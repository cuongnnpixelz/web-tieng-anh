import { validateImportShape } from "./validate-package";
import type { Asset, Block, ContentPackage, Issue } from "./content-contract";
import { resolveBlockFieldText } from "../reading/evidence";

const editableLabels = new Set([
  "title",
  "slug",
  "prompt",
  "body",
  "term",
  "label",
  "alt",
]);
const unsafeText =
  /<\s*\/?\s*[a-z][^<>]*>|(?:javascript|vbscript)\s*:|\bon[a-z]+\s*=\s*["']|[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff]/iu;
const bracketedEmail = /<([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})>/gi;
const urlLike = /\b(?:https?:\/\/|www\.)\S+/gi;
const corruptedQuestionMark =
  /\uFFFD|[A-Za-zÀ-ỹ]\?[A-Za-zÀ-ỹ]|\?{2,}/u;
export function hasCorruptedEncoding(value: string): boolean {
  if (value.includes("\uFFFD")) return true;
  const cleaned = value.replace(urlLike, " ");
  return corruptedQuestionMark.test(cleaned);
}
const escapePointer = (key: string) =>
  key.replaceAll("~", "~0").replaceAll("/", "~1");

function normalize(value: unknown, key = "", option = false): unknown {
  if (typeof value === "string") {
    const text = value.normalize("NFC");
    if ((key === "ordinal" && option) || key === "correctOption") {
      const index = ["A", "B", "C", "D"].indexOf(text.trim().toUpperCase());
      if (index >= 0) return index + 1;
    }
    if (key === "sha256" || key === "uploadId") return text.toLowerCase();
    return editableLabels.has(key) ? text.trim() : text;
  }
  if (Array.isArray(value))
    return value.map((item) => normalize(item, key, key === "options"));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([field, item]) => [
        field,
        key === "version" && field === "id" && typeof item === "string"
          ? item.toLowerCase()
          : normalize(item, field, option),
      ]),
    );
  return value;
}

export function validateContent(
  input: unknown,
  assets: ReadonlyMap<string, Asset>,
) {
  const issues: Issue[] = [];
  let visited = 0;
  const report = (
    code: string,
    fieldPath: string,
    message: string,
    suggestedFix: string,
    refs: Pick<Issue, "questionRef" | "groupRef"> = {},
    severity: Issue["severity"] = "error",
  ) => {
    if (
      issues.length < 2000 ||
      (severity === "error" &&
        !issues.some((issue) => issue.severity === "error"))
    )
      issues.push({
        code,
        severity,
        fieldPath,
        message,
        suggestedFix,
        ...refs,
      });
  };
  function inspect(value: unknown, path: string, depth: number) {
    if (++visited > 150_000) {
      if (visited === 150_001)
        report(
          "PACKAGE_COMPLEXITY",
          path,
          "Gói có quá nhiều trường dữ liệu.",
          "Chia nội dung thành các đề và kiểm tra giới hạn schema.",
        );
      return;
    }
    if (depth > 24) {
      report(
        "TOO_DEEP",
        path,
        "Dữ liệu lồng quá sâu.",
        "Kiểm tra cấu trúc gói JSON.",
      );
      return;
    }
    if (typeof value === "string") {
      if (unsafeText.test(value.replace(bracketedEmail, "$1")))
        report(
          "UNSAFE_TEXT",
          path,
          "Nội dung chứa markup hoặc ký tự không an toàn.",
          "Dùng văn bản thuần và structured block.",
        );
      else if (hasCorruptedEncoding(value))
        report(
          "ENCODING_CORRUPTED_TEXT",
          path,
          "Nội dung có dấu hiệu hỏng mã hóa tiếng Việt (chứa '?' thay cho chữ có dấu hoặc ký tự thay thế Unicode).",
          "Lưu và gửi dữ liệu theo chuẩn UTF-8 rồi kiểm tra lại các ký tự tiếng Việt có dấu.",
        );
    } else if (value && typeof value === "object")
      for (const [key, item] of Object.entries(value)) {
        inspect(item, path + "/" + escapePointer(key), depth + 1);
        if (visited > 150_000) break;
      }
  }
  inspect(input, "", 0);
  if (issues.length) return { issues };
  const candidate = normalize(input);
  const shape = validateImportShape(candidate);
  if (!shape.ok) {
    for (const error of shape.issues) {
      const field =
        error.params.missingProperty ?? error.params.additionalProperty;
      const path =
        error.instancePath +
        (typeof field === "string" ? "/" + escapePointer(field) : "");
      const [, list, index] = path.split("/");
      const item = (candidate as Record<string, unknown[]> | null)?.[list]?.[
        Number(index)
      ] as { id?: string; groupId?: string } | undefined;
      report(
        "SCHEMA_" + error.keyword.toUpperCase(),
        path,
        error.message ?? "Trường không hợp lệ.",
        "Đối chiếu trường này với mẫu và JSON Schema.",
        {
          questionRef: list === "questions" ? item?.id : undefined,
          groupRef: list === "groups" ? item?.id : item?.groupId,
        },
      );
    }
    return { issues };
  }
  const data = candidate as ContentPackage;
  function unique<T>(
    list: T[],
    key: (item: T) => string | number,
    path: string,
    field = "id",
  ) {
    const seen = new Set<string | number>();
    list.forEach((item, i) => {
      const value = key(item);
      if (seen.has(value))
        report(
          "DUPLICATE",
          path + "/" + i + "/" + field,
          "Giá trị định danh hoặc thứ tự bị trùng.",
          "Dùng một giá trị duy nhất trong phạm vi này.",
        );
      seen.add(value);
    });
  }
  unique(data.questions, (q) => q.id, "/questions");
  unique(data.groups, (g) => g.id, "/groups");
  unique(data.passages, (p) => p.id, "/passages");
  unique(data.media, (m) => m.id, "/media");
  unique(data.media, (m) => m.uploadId, "/media", "uploadId");
  unique(data.miniPresets, (p) => p.id, "/miniPresets");
  const questions = new Map(data.questions.map((q) => [q.id, q]));
  const groups = new Map(data.groups.map((g) => [g.id, g]));
  const passages = new Map(data.passages.map((p) => [p.id, p]));
  const media = new Map(data.media.map((m) => [m.id, m]));
  const markerCounts = new Map<string, number>();
  const usedAssets = new Set<string>();

  data.media.forEach((mediaItem, i) => {
    if (assets.get(mediaItem.uploadId)?.sha256 !== mediaItem.sha256)
      report(
        "MEDIA_UNAVAILABLE",
        "/media/" + i + "/uploadId",
        "Không tìm thấy ảnh đã xác thực với checksum này.",
        "Tải ảnh lên và dùng ID cùng SHA-256 được cấp.",
      );
  });
  function checkBlocks(
    blocks: Block[],
    path: string,
    groupId: string,
    translation = false,
  ) {
    unique(blocks, (block) => block.id, path);
    blocks.forEach((block, i) => {
      const prefix = path + "/" + i;
      if (block.kind === "text" && !block.text.trim())
        report(
          "EMPTY_TEXT",
          prefix + "/text",
          "Block văn bản đang trống.",
          "Nhập nội dung văn bản.",
          { groupRef: groupId },
        );
      if (block.kind === "text" && block.spans?.length) {
        const length = Array.from(block.text.normalize("NFC")).length;
        block.spans.forEach((span, si) => {
          if (span.start < 0 || span.end > length || span.start >= span.end)
            report(
              "TEXT_SPAN_RANGE",
              prefix + "/spans/" + si,
              "Đoạn định dạng vượt quá độ dài văn bản.",
              "Dùng vị trí ký tự Unicode hợp lệ trong block.text.",
              { groupRef: groupId },
            );
        });
      }
      if (
        block.kind === "table" &&
        block.rows.some((row) => row.length !== block.headers.length)
      )
        report(
          "TABLE_WIDTH",
          prefix + "/rows",
          "Số ô khác số cột.",
          "Dùng cùng số cột trên mọi hàng.",
          { groupRef: groupId },
        );
      if (
        block.kind === "table" &&
        block.columnAlign &&
        block.columnAlign.length !== block.headers.length
      )
        report(
          "TABLE_ALIGN_WIDTH",
          prefix + "/columnAlign",
          "Số căn lề cột không khớp số cột.",
          "Dùng cùng số cột với headers.",
          { groupRef: groupId },
        );
      if (!translation && block.kind === "blank") {
        const question = questions.get(block.questionId);
        if (!question || question.groupId !== groupId || question.part !== 6)
          report(
            "MARKER_SCOPE",
            prefix + "/questionId",
            "Marker trỏ sai câu hoặc nhóm.",
            "Tham chiếu câu Part 6 trong cùng nhóm.",
            { groupRef: groupId, questionRef: block.questionId },
          );
        else
          markerCounts.set(
            question.id,
            (markerCounts.get(question.id) ?? 0) + 1,
          );
      }
      if (!translation && block.kind === "image") {
        usedAssets.add(block.mediaId);
        if (!media.has(block.mediaId))
          report(
            "MEDIA_REFERENCE",
            prefix + "/mediaId",
            "Ảnh chưa khai báo trong gói.",
            "Khai báo ảnh với ID upload và SHA-256.",
            { groupRef: groupId },
          );
        if (block.ocrOverlay) {
          unique(
            block.ocrOverlay.spans,
            (span) => span.id,
            prefix + "/ocrOverlay/spans",
            "id",
          );
          block.ocrOverlay.spans.forEach((span, si) => {
            const { x, y, w, h } = span.bboxPct;
            if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > 100.01 || y + h > 100.01)
              report(
                "OCR_BBOX_RANGE",
                prefix + "/ocrOverlay/spans/" + si + "/bboxPct",
                "Tọa độ OCR vượt quá khung ảnh (0-100%).",
                "Kiểm tra bboxPct sao cho x+w <= 100 và y+h <= 100.",
                { groupRef: groupId },
              );
          });
        }
      }
    });
  }
  data.passages.forEach((p, i) => {
    if (!groups.has(p.groupId))
      report(
        "PASSAGE_GROUP",
        "/passages/" + i + "/groupId",
        "Nhóm của passage không tồn tại.",
        "Dùng ID nhóm trong cùng gói.",
        { groupRef: p.groupId },
      );
    checkBlocks(p.blocks, "/passages/" + i + "/blocks", p.groupId);
    if (p.translationVi)
      checkBlocks(
        p.translationVi,
        "/passages/" + i + "/translationVi",
        p.groupId,
        true,
      );
  });
  data.media.forEach((item, i) => {
    if (!usedAssets.has(item.id))
      report(
        "UNUSED_MEDIA",
        "/media/" + i,
        "Ảnh chưa được sử dụng.",
        "Thêm block ảnh hoặc bỏ khai báo ảnh khỏi gói.",
      );
  });
  const ordered = [...data.questions].sort((a, b) => a.ordinal - b.ordinal);
  const prompts = new Set<string>();
  data.questions.forEach((q, i) => {
    const path = "/questions/" + i;
    const refs = { questionRef: q.id, groupRef: q.groupId };
    const prompt = q.prompt.toLowerCase();
    if (prompts.has(prompt))
      report(
        "DUPLICATE_PROMPT",
        path + "/prompt",
        "Nội dung câu có dấu hiệu trùng.",
        "Kiểm tra lại câu hỏi.",
        refs,
        "warning",
      );
    prompts.add(prompt);
    if (q.part === 5 && !/_{2,}/.test(q.prompt))
      report(
        "PART5_BLANK",
        path + "/prompt",
        "Câu Part 5 thiếu chỗ trống.",
        "Đánh dấu chỗ trống bằng ___.",
        refs,
      );
    if (q.groupId && groups.get(q.groupId)?.part !== q.part)
      report(
        "QUESTION_GROUP",
        path + "/groupId",
        "Nhóm không tồn tại hoặc sai Part.",
        "Dùng ID nhóm thuộc đúng Part.",
        refs,
      );
    if (q.completionKind && q.part !== 6)
      report(
        "COMPLETION_PART",
        path + "/completionKind",
        "Loại điền khuyết chỉ áp dụng cho Part 6.",
        "Bỏ trường này khỏi câu.",
        refs,
      );
    if (q.part === 6 && markerCounts.get(q.id) !== 1)
      report(
        "MARKER_COUNT",
        path + "/id",
        "Câu Part 6 phải có đúng một marker.",
        "Kiểm tra marker trong passage của nhóm.",
        refs,
      );
    if (
      new Set(q.options.map((o) => o.ordinal)).size !== 4 ||
      new Set(q.options.map((o) => o.body.replace(/\s+/g, " ").toLowerCase()))
        .size !== 4
    )
      report(
        "OPTIONS_DUPLICATE",
        path + "/options",
        "Phương án hoặc mã A–D bị trùng.",
        "Khai báo bốn phương án khác nhau.",
        refs,
      );
    if (!q.options.some((o) => o.ordinal === q.correctOption))
      report(
        "ANSWER_REFERENCE",
        path + "/correctOption",
        "Đáp án không thuộc câu.",
        "Dùng mã một phương án đã khai báo.",
        refs,
      );
    unique(
      q.vocabulary ?? [],
      (item) => item.term,
      path + "/vocabulary",
      "term",
    );
    unique(
      q.evidence ?? [],
      (item) =>
        JSON.stringify([
          item.passageId,
          item.blockId,
          item.field ?? null,
          item.start,
          item.end,
        ]),
      path + "/evidence",
      "blockId",
    );
    q.evidence?.forEach((ref, j) => {
      const passage = passages.get(ref.passageId);
      const block = passage?.blocks.find((b) => b.id === ref.blockId);
      const targetText = resolveBlockFieldText(block, ref.field);
      if (
        !passage ||
        passage.groupId !== q.groupId ||
        targetText === null ||
        ref.end <= ref.start ||
        ref.end > [...targetText.normalize("NFC")].length
      )
        report(
          "EVIDENCE_REFERENCE",
          path + "/evidence/" + j,
          "Passage, block, field hoặc khoảng ký tự không hợp lệ.",
          "Chọn text/table/ocr field hợp lệ cùng nhóm và khoảng code point sau NFC.",
          refs,
        );
    });
    for (const [field, missing] of Object.entries({
      explanation: !q.explanation,
      translationVi: !q.translationVi,
      vocabulary: !q.vocabulary?.length,
      evidence: q.part !== 5 && !q.evidence?.length,
    })) {
      if (missing)
        report(
          "ENRICHMENT_MISSING",
          path + "/" + field,
          "Thiếu nội dung bổ sung.",
          "Có thể bổ sung khi biên tập.",
          refs,
          "warning",
        );
    }
  });
  ordered.forEach((q, i) => {
    if (q.ordinal !== i + 1 || (i > 0 && ordered[i - 1].part > q.part))
      report(
        "QUESTION_ORDER",
        "/questions/" + data.questions.indexOf(q) + "/ordinal",
        "Số thứ tự câu không liên tiếp hoặc sai trình tự Part.",
        "Đánh số từ 1 theo thứ tự Part 5, 6, 7.",
        { questionRef: q.id },
      );
  });
  let single = 0;
  let multiple = 0;
  for (const part of [6, 7]) {
    const groupList = data.groups
      .filter((g) => g.part === part)
      .sort((a, b) => a.order - b.order);
    let lastQuestion = 0;
    groupList.forEach((group, i) => {
      const groupIndex = data.groups.indexOf(group);
      const path = "/groups/" + groupIndex;
      const refs = { groupRef: group.id };
      const groupPassages = data.passages
        .filter((p) => p.groupId === group.id)
        .sort((a, b) => a.order - b.order);
      const groupQuestions = ordered.filter((q) => q.groupId === group.id);
      if (
        group.order !== i + 1 ||
        groupQuestions.some((q, j) =>
          j
            ? q.ordinal !== groupQuestions[j - 1].ordinal + 1
            : q.ordinal <= lastQuestion,
        )
      )
        report(
          "GROUP_ORDER",
          path + "/order",
          "Câu trong nhóm phải liền nhau và theo đúng thứ tự nhóm.",
          "Sắp lại số thứ tự nhóm và câu.",
          refs,
        );
      lastQuestion = groupQuestions.at(-1)?.ordinal ?? lastQuestion;
      if (
        groupPassages.some((p, index) => p.order !== index + 1) ||
        (part === 6
          ? groupPassages.length !== 1
          : groupPassages.length < 1 || groupPassages.length > 3)
      )
        report(
          "PASSAGE_COUNT",
          path,
          "Số lượng hoặc thứ tự passage không hợp lệ.",
          "Dùng một passage cho Part 6 và một đến ba passage cho Part 7.",
          refs,
        );
      if (part === 6 ? groupQuestions.length !== 4 : groupQuestions.length < 1)
        report(
          "GROUP_QUESTION_COUNT",
          path,
          "Số lượng câu trong nhóm không hợp lệ.",
          "Dùng bốn câu cho Part 6 và ít nhất một câu cho Part 7.",
          refs,
        );
      if (part === 7 && groupPassages.length === 1)
        single += groupQuestions.length;
      if (part === 7 && groupPassages.length > 1)
        multiple += groupQuestions.length;
    });
  }
  if (
    data.test.kind === "full_reading" &&
    (data.test.durationMinutes !== 75 ||
      [5, 6, 7].some(
        (part, i) =>
          ordered.filter((q) => q.part === part).length !== [30, 16, 54][i],
      ) ||
      single !== 29 ||
      multiple !== 25)
  )
    report(
      "FULL_READING_PROFILE",
      "/test/kind",
      "Đề chưa đạt cấu trúc Full Reading.",
      "Dùng 75 phút, 30/16/54 câu và Part 7 chia 29 Single/25 Multiple.",
    );
  data.miniPresets.forEach((preset, i) => {
    const included = new Set(preset.questionIds);
    if (
      preset.questionIds.some((id) => !questions.has(id)) ||
      ordered.some(
        (q) =>
          included.has(q.id) &&
          q.groupId &&
          ordered.some(
            (other) => other.groupId === q.groupId && !included.has(other.id),
          ),
      )
    )
      report(
        "PRESET_SCOPE",
        "/miniPresets/" + i + "/questionIds",
        "Preset tham chiếu sai câu hoặc cắt nhóm.",
        "Dùng ID câu trong gói và giữ nguyên nhóm.",
      );
  });
  if (issues.some((issue) => issue.severity === "error")) return { issues };
  return {
    package: {
      ...data,
      questions: ordered.map((q) => ({
        ...q,
        options: [...q.options].sort((a, b) => a.ordinal - b.ordinal),
      })),
      groups: [...data.groups].sort(
        (a, b) => a.part - b.part || a.order - b.order,
      ),
      passages: [...data.passages].sort((a, b) =>
        a.groupId < b.groupId
          ? -1
          : a.groupId > b.groupId
            ? 1
            : a.order - b.order,
      ),
    },
    issues,
  };
}
