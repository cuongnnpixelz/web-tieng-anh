import { randomUUID } from "node:crypto";
import { isPosition, isUuid } from "@/features/reading/contract";
import { body, rejectMutation } from "@/features/reading/http";
import { resultData } from "@/features/reading/result-server";
import { sessionData, withExam } from "@/features/reading/server";
import {
  availableProviders,
  budget,
  checkProvider,
  isProvider,
  providerConfig,
  ProviderError,
} from "@/features/reading/ai-providers";
import { isSoftEvidenceOnlyIssue } from "@/features/reading/ai-content";
import {
  aiDb,
  loadAiQuestion,
  loadCachedPassageTranslations,
  mergeExplanationPassages,
  promotePendingExplanation,
  readExplanation,
  reviewExplanation,
  runExplanation,
} from "@/features/reading/ai-server";

const send = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

const errors: Record<string, string> = {
  AI_BLOCKED_DURING_MOCK: "Lời giải AI đang tắt trong lúc thi thử.",
  ASSISTANCE_BLOCKED_DURING_MOCK: "Lời giải đang tắt trong lúc thi thử.",
  NOT_FOUND: "Không tìm thấy câu hỏi có quyền xem lời giải.",
  INVALID_REQUEST: "Yêu cầu không hợp lệ.",
  PROVIDER_DISABLED: "Provider chưa được bật hoặc chưa có cấu hình.",
  INVALID_KEY: "API key không hợp lệ hoặc thiếu quyền.",
  QUOTA: "Provider đã báo hết hạn mức. Hàng loạt sẽ tạm dừng.",
  RATE_LIMIT: "Đã đạt giới hạn yêu cầu mỗi phút.",
  INSUFFICIENT_BALANCE: "Tài khoản provider không đủ số dư.",
  BUDGET: "Ngân sách hoặc cấu hình giá không cho phép gọi provider.",
  TIMEOUT: "Provider phản hồi quá thời gian chờ.",
  NETWORK_ERROR: "Không kết nối được với provider.",
  MODEL_UNAVAILABLE: "Model chưa khả dụng hoặc không hỗ trợ cấu hình này.",
  INVALID_JSON: "Provider trả lời ngoài cấu trúc yêu cầu.",
  ANSWER_MISMATCH: "Đáp án đề xuất khác đáp án gốc.",
  INVALID_OPTIONS: "Phân tích phải có đủ bốn phương án.",
  INVALID_PASSAGE_TRANSLATIONS:
    "Bản dịch phải thuộc đoạn văn gốc và không trùng đoạn.",
  INVALID_ENRICHMENT: "Các bước giải và mẹo làm bài không được để trống.",
  INVALID_EVIDENCE: "Dẫn chứng phải khớp duy nhất trong khối gốc.",
  MISSING_EVIDENCE: "Part 7 cần ít nhất một dẫn chứng hợp lệ.",
  INPUT_TOO_LARGE: "Nội dung vượt giới hạn gửi AI.",
  OFFICIAL: "Câu này đã có lời giải biên soạn.",
  NOT_EDITABLE: "Chưa có bản nháp để sửa hoặc tác vụ vẫn đang chạy.",
  INTERRUPTED: "Tác vụ trước bị gián đoạn. Hãy thử lại.",
  PROVIDER_ERROR: "Provider chưa xử lý được yêu cầu.",
};
function onError(error: unknown) {
  const raw =
    error instanceof ProviderError
      ? error.code
      : ((error as { code?: string } | null)?.code ??
        (error instanceof Error ? error.message : ""));
  const code = Object.hasOwn(errors, raw) ? raw : "PROVIDER_ERROR";
  const retryAfterSeconds =
    error instanceof ProviderError ? error.retryAfterSeconds : undefined;
  const message =
    code === "QUOTA" && retryAfterSeconds
      ? `Provider tạm hết hạn mức phút. Vui lòng thử lại sau ${retryAfterSeconds} giây.`
      : errors[code];
  return Response.json(
    {
      code,
      message,
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    },
    {
      status:
        code === "AI_BLOCKED_DURING_MOCK" ||
        code === "ASSISTANCE_BLOCKED_DURING_MOCK"
          ? 403
          : code === "NOT_FOUND"
            ? 404
            : code === "QUOTA" || code === "RATE_LIMIT"
              ? 429
              : 400,
      headers: {
        "Cache-Control": "private, no-store",
        ...(retryAfterSeconds !== undefined
          ? { "Retry-After": String(retryAfterSeconds) }
          : {}),
      },
    },
  );
}

type Target = { versionId: string; questionId: string };
async function learnerTarget(
  scope: unknown,
  id: unknown,
  position: unknown,
): Promise<Target> {
  if (!isUuid(id) || !isPosition(position)) throw new Error("INVALID_REQUEST");
  return withExam(async (query) => {
    if (scope === "practice") {
      const session = await sessionData(query, id);
      const item = session?.checked?.find(
        (check) => check.position === position,
      );
      if (session?.mode === "practice" && item)
        return { versionId: session.versionId, questionId: item.questionId };
    }
    if (scope === "result") {
      const result = await resultData(query, "result", id);
      const item =
        result &&
        (await resultData(query, "questions", id))?.find(
          (q) => q.position === position,
        );
      if (result && item)
        return { versionId: result.versionId, questionId: item.questionId };
    }
    throw new Error("NOT_FOUND");
  });
}
async function status(target: Target, studio: boolean) {
  return aiDb(async (query) => {
    const { key, official, source } = await loadAiQuestion(
      query,
      target.versionId,
      target.questionId,
    );
    if (official) return { status: "official" };
    const rawEntry = await readExplanation(query, key, source);
    const entry = !studio
      ? await promotePendingExplanation(query, key, rawEntry)
      : rawEntry;
    if (entry?.approved && !studio)
      await query(
        `INSERT INTO reading.ai_explanation_usage(id,cache_key,provider,model,state)
        SELECT $1,$2,provider,model,'cache_hit' FROM reading.ai_explanation_usage
        WHERE cache_key=$2 AND state='completed' ORDER BY created_at DESC LIMIT 1`,
        [randomUUID(), key],
      );
    const fallbackDraft =
      !studio &&
      !entry?.approved &&
      entry?.draft &&
      isSoftEvidenceOnlyIssue(entry.draft.issues)
        ? entry.draft
        : null;
    const { translations: cachedPassages } =
      entry?.approved || fallbackDraft || (studio && entry?.draft)
        ? await loadCachedPassageTranslations(query, source)
        : { translations: new Map<string, string>() };
    return {
      status:
        entry?.approved && !studio
          ? "approved"
          : entry?.expired
            ? "failed"
            : (entry?.state ?? "missing"),
      explanation: mergeExplanationPassages(
        entry?.approved ?? fallbackDraft,
        source,
        cachedPassages,
      ),
      ...(fallbackDraft ? { issues: fallbackDraft.issues } : {}),
      ...(studio
        ? {
            draft: mergeExplanationPassages(
              entry?.draft,
              source,
              cachedPassages,
            ),
            issues: entry?.issues ?? [],
          }
        : {}),
    };
  });
}

function target(input: Record<string, unknown>): Target {
  if (!isUuid(input.versionId) || !isUuid(input.questionId))
    throw new Error("INVALID_REQUEST");
  return { versionId: input.versionId, questionId: input.questionId };
}

export async function GET(request: Request) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  try {
    if (params.scope !== "studio")
      return send(
        await status(
          await learnerTarget(params.scope, params.id, Number(params.position)),
          false,
        ),
      );
    if (params.versionId && params.questionId)
      return send(await status(target(params), true));
    return send(
      await aiDb(async (query) => {
        const tests = await query(
          `SELECT v.id,v.title FROM reading.test_versions v WHERE v.status='published' ORDER BY v.title`,
        );
        const questions = isUuid(params.versionId)
          ? await query(
              `SELECT q.id,q.ordinal,q.part_no AS part,q.prompt,
        (nullif(btrim(e.explanation),'') IS NOT NULL OR nullif(btrim(e.explanation_translation_vi),'') IS NOT NULL) AS official
        FROM reading.questions q LEFT JOIN reading.question_explanations e ON
        (e.version_id,e.question_id)=(q.version_id,q.id)
        WHERE q.version_id=$1 AND q.part_no IN (5,6,7) ORDER BY q.ordinal`,
              [params.versionId],
            )
          : null;
        const usage =
          await query(`SELECT period,bucket,provider,model,count(*) FILTER (WHERE state='cache_hit')::int AS hits,
        count(*) FILTER (WHERE state<>'cache_hit')::int AS misses,sum(retry_count)::int AS retries,
        count(*) FILTER (WHERE state='failed')::int AS failures,
        sum(input_tokens)::text AS input,sum(output_tokens)::text AS output,sum(cached_tokens)::text AS cached,
        sum(estimated_cost)::text AS estimate,sum(actual_cost)::text AS actual
        FROM reading.ai_explanation_usage CROSS JOIN LATERAL (VALUES
        ('day',date_trunc('day',created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),
        ('month',date_trunc('month',created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)) dates(period,bucket)
        GROUP BY period,bucket,provider,model ORDER BY bucket DESC,period LIMIT 120`);
        const batches =
          await query(`SELECT id,cursor,paused,provider,jsonb_array_length(targets) AS total
        FROM reading.ai_explanation_batches ORDER BY updated_at DESC LIMIT 30`);
        return {
          tests: tests.rows,
          questions: questions?.rows ?? [],
          usage: usage.rows,
          batches: batches.rows,
          providers: availableProviders(),
          budget: budget(),
        };
      }),
    );
  } catch (error) {
    return onError(error);
  }
}

function selectedSections(input: unknown) {
  return Array.isArray(input)
    ? [
        "grammar",
        "translation",
        "vocabulary",
        "paraphrase",
        "analysisSteps",
        "testTips",
        "optionTranslations",
        "passageTranslations",
      ].filter((field) => input.includes(field))
    : undefined;
}

async function createBatch(
  targets: Target[],
  provider: string,
  sections?: string[],
  model?: string,
) {
  if (!targets.length || targets.length > 100)
    throw new Error("INVALID_REQUEST");
  const id = randomUUID();
  await aiDb((query) =>
    query(
      `INSERT INTO reading.ai_explanation_batches(id,targets,provider,sections,model)
    VALUES ($1,$2,$3,$4,$5)`,
      [
        id,
        JSON.stringify(targets),
        provider,
        sections && JSON.stringify(sections),
        model ?? null,
      ],
    ),
  );
  return { id };
}

type Batch = {
  targets: Target[];
  provider: string;
  cursor: number;
  sections: string[] | null;
  model: string | null;
};
async function processBatch(id: string) {
  const claimId = randomUUID();
  const claim = await aiDb(
    async (query) =>
      (
        await query<Batch>(
          `UPDATE reading.ai_explanation_batches
    SET claim_id=$2,updated_at=now() WHERE id=$1 AND NOT paused AND cursor<jsonb_array_length(targets)
    AND (claim_id IS NULL OR updated_at<now()-interval '2 minutes')
    RETURNING targets,provider,cursor,sections,model`,
          [id, claimId],
        )
      ).rows[0],
  );
  if (!claim || !isProvider(claim.provider)) return { status: "idle" };
  let advance = false;
  let status = "paused";
  try {
    const item = claim.targets[claim.cursor];
    const outcome = await runExplanation(
      item.versionId,
      item.questionId,
      claim.provider,
      false,
      claim.sections ?? undefined,
      claim.model ?? undefined,
      true,
    );
    if (outcome.status === "failed")
      throw new ProviderError(
        outcome.code ?? "PROVIDER_ERROR",
        "retryAfterSeconds" in outcome ? outcome.retryAfterSeconds : undefined,
      );
    advance = outcome.status !== "running";
    status =
      advance && claim.cursor + 1 >= claim.targets.length
        ? "completed"
        : advance
          ? "ready"
          : "busy";
    return { status };
  } finally {
    await aiDb((query) =>
      query(
        `UPDATE reading.ai_explanation_batches SET cursor=cursor+$3,
      paused=paused OR $4,claim_id=NULL,updated_at=now() WHERE id=$1 AND claim_id=$2`,
        [id, claimId, advance ? 1 : 0, status === "paused"],
      ),
    );
  }
}

export async function POST(request: Request) {
  const rejected = await rejectMutation(request);
  if (rejected) return rejected;
  try {
    const input = await body(request);
    if (!input) throw new Error("INVALID_REQUEST");
    const { scope, action, provider, id } = input;
    if (scope === "studio") {
      if (action === "step" || action === "pause" || action === "resume") {
        if (!isUuid(id)) throw new Error("INVALID_REQUEST");
        if (action === "step") return send(await processBatch(id));
        await aiDb((query) =>
          query(
            "UPDATE reading.ai_explanation_batches SET paused=$2 WHERE id=$1",
            [id, action === "pause"],
          ),
        );
        return send({ status: action });
      }
      if (action === "save" || action === "approve") {
        const { versionId, questionId } = target(input);
        return send(
          await reviewExplanation(
            versionId,
            questionId,
            input.content,
            action === "approve",
          ),
        );
      }
      if (!isProvider(provider)) throw new Error("INVALID_REQUEST");
      const model =
        typeof input.model === "string" && input.model
          ? input.model
          : undefined;
      if (action === "connection") {
        await checkProvider(providerConfig(provider, model));
        return send({ status: "connected" });
      }
      if (
        action === "batch" &&
        input.confirm === true &&
        Array.isArray(input.targets)
      )
        return send(
          await createBatch(
            input.targets.map((item) => {
              if (!item || typeof item !== "object")
                throw new Error("INVALID_REQUEST");
              return target(item);
            }),
            provider,
            selectedSections(input.sections),
            providerConfig(provider, model).model,
          ),
        );
      if (
        action !== "generate" &&
        !(action === "regenerate" && input.confirm === true)
      )
        throw new Error("INVALID_REQUEST");
      const { versionId, questionId } = target(input);
      const outcome = await runExplanation(
        versionId,
        questionId,
        provider,
        action === "regenerate",
        selectedSections(input.sections),
        model,
        input.retry === true,
      );
      if (outcome.status === "failed")
      throw new ProviderError(
        outcome.code ?? "PROVIDER_ERROR",
        "retryAfterSeconds" in outcome ? outcome.retryAfterSeconds : undefined,
      );
      return send(outcome);
    }
    const chosen = isProvider(process.env.AI_DEFAULT_PROVIDER)
      ? process.env.AI_DEFAULT_PROVIDER
      : "groq";
    if (
      scope === "result" &&
      action === "batch" &&
      input.confirm === true &&
      isUuid(id)
    ) {
      const targets = await withExam(async (query) => {
        const result = await resultData(query, "result", id);
        if (!result) throw new Error("NOT_FOUND");
        const questions = (await resultData(query, "questions", id)) ?? [];
        return questions
          .filter((q) => input.selection === "all" || q.state === "incorrect")
          .map((q) => ({
            versionId: result.versionId,
            questionId: q.questionId,
          }));
      });
      return send(await createBatch(targets, chosen));
    }
    if (action !== "generate") throw new Error("INVALID_REQUEST");
    const { versionId, questionId } = await learnerTarget(
      scope,
      id,
      input.position,
    );
    const outcome = await runExplanation(
      versionId,
      questionId,
      chosen,
      false,
      undefined,
      undefined,
      input.retry === true,
    );
    if (outcome.status === "failed")
      throw new ProviderError(
        outcome.code ?? "PROVIDER_ERROR",
        "retryAfterSeconds" in outcome ? outcome.retryAfterSeconds : undefined,
      );
    return send(outcome);
  } catch (error) {
    return onError(error);
  }
}
