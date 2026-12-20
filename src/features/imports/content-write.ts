import { createHash, randomUUID } from "node:crypto";
import type { Asset, ContentPackage } from "./content-contract";

export type Query = <T = Record<string, unknown>>(
  sql: string,
  values?: unknown[],
) => Promise<{ rows: T[] }>;

export function sha256(input: string | Uint8Array) {
  return createHash("sha256").update(input).digest("hex");
}

export function canonicalJson(value: unknown): string {
  if (Array.isArray(value))
    return "[" + value.map(canonicalJson).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return (
      "{" +
      Object.keys(record)
        .sort()
        .map((key) => JSON.stringify(key) + ":" + canonicalJson(record[key]))
        .join(",") +
      "}"
    );
  }
  return JSON.stringify(value);
}

function contentId(version: string, kind: string, source: string) {
  const hash = sha256([version, kind, source].join(":"));
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    "8" + hash.slice(13, 16),
    "8" + hash.slice(17, 20),
    hash.slice(20, 32),
  ].join("-");
}

export async function knownAssets(query: Query, input: unknown) {
  const media = (input as { media?: unknown[] } | null)?.media;
  const ids = Array.isArray(media)
    ? media.slice(0, 100).flatMap((entry) => {
        const id = (entry as { uploadId?: unknown } | null)?.uploadId;
        return typeof id === "string" &&
          /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
          ? [id]
          : [];
      })
    : [];
  if(ids.length)await query(
    "SELECT pg_advisory_xact_lock(hashtextextended('media:' || id::text,0)) FROM (SELECT DISTINCT unnest($1::uuid[]) AS id ORDER BY id) locked",
    [ids],
  );
  const result = await query<Asset>(
    `SELECT id, sha256, object_key AS "objectKey", content_type AS "contentType", byte_size AS "byteSize"
      FROM reading.media_assets WHERE id = ANY($1::uuid[]) AND scan_state = 'accepted'`,
    [ids],
  );
  return new Map(result.rows.map((row) => [row.id, row]));
}

export async function clearDraft(query: Query, version: string) {
  for (const table of [
    "mini_preset_questions",
    "mini_presets",
    "vocabulary_entries",
    "evidence_refs",
    "passage_translations",
    "option_explanations",
    "question_explanations",
    "answer_keys",
    "answer_options",
    "questions",
    "passage_assets",
    "passages",
    "version_assets",
    "question_groups",
    "parts",
    "sections",
    "content_packages",
  ]) {
    await query("DELETE FROM reading." + table + " WHERE version_id = $1", [
      version,
    ]);
  }
}

export async function writeDraft(
  query: Query,
  version: string,
  revision: number,
  data: ContentPackage,
  assets: ReadonlyMap<string, Asset>,
  prior?: {
    id: string;
    payload: ContentPackage;
    flaggedEvidence: ReadonlySet<string>;
  },
) {
  const id = (type: string, key: string) => contentId(version, type, key);
  await query(
    "INSERT INTO reading.sections(version_id,code,ordinal) VALUES ($1,'reading',1)",
    [version],
  );
  for (const part of new Set(data.questions.map((question) => question.part)))
    await query("INSERT INTO reading.parts VALUES ($1,$2,'reading',$3)", [
      version,
      part,
      "Part " + part,
    ]);
  for (const group of data.groups)
    await query(
      "INSERT INTO reading.question_groups(version_id,id,part_no,ordinal) VALUES ($1,$2,$3,$4)",
      [version, id("group", group.id), group.part, group.order],
    );
  const media = new Map(
    data.media.map((item) => [item.id, assets.get(item.uploadId)!]),
  );
  for (const asset of media.values())
    await query(
      "INSERT INTO reading.version_assets(version_id, asset_id) VALUES ($1,$2)",
      [version, asset.id],
    );
  for (const passage of data.passages) {
    const passageId = id("passage", passage.id);
    const groupId = id("group", passage.groupId);
    const blocks = passage.blocks.map((block) => {
      if (block.kind === "blank")
        return { ...block, questionId: id("question", block.questionId) };
      if (block.kind === "image")
        return { ...block, mediaId: media.get(block.mediaId)!.id };
      return block;
    });
    await query("INSERT INTO reading.passages VALUES ($1,$2,$3,$4,$5,$6,$7)", [
      version,
      passageId,
      groupId,
      passage.order,
      passage.kind,
      passage.title,
      JSON.stringify(blocks),
    ]);
    for (const block of blocks)
      if (block.kind === "image")
        await query(
          "INSERT INTO reading.passage_assets VALUES ($1,$2,$3,$4,$5)",
          [version, groupId, passageId, block.id, block.mediaId],
        );
    if (passage.translationVi)
      await query(
        "INSERT INTO reading.passage_translations VALUES ($1,$2,$3)",
        [version, passageId, JSON.stringify(passage.translationVi)],
      );
  }
  for (const question of data.questions) {
    const questionId = id("question", question.id);
    const groupId = question.groupId ? id("group", question.groupId) : null;
    await query(
      `INSERT INTO reading.questions(version_id,id,part_no,group_id,ordinal,prompt,completion_kind)
      VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        version,
        questionId,
        question.part,
        groupId,
        question.ordinal,
        question.prompt,
        question.completionKind ?? null,
      ],
    );
    for (const option of question.options) {
      await query("INSERT INTO reading.answer_options VALUES ($1,$2,$3,$4)", [
        version,
        questionId,
        option.ordinal,
        option.body,
      ]);
      if (option.explanation || option.translationVi)
        await query(
          `INSERT INTO reading.option_explanations
            (version_id,question_id,option_no,explanation,translation_vi) VALUES ($1,$2,$3,$4,$5)`,
          [
            version,
            questionId,
            option.ordinal,
            option.explanation ?? null,
            option.translationVi ?? null,
          ],
        );
    }
    await query("INSERT INTO reading.answer_keys VALUES ($1,$2,$3)", [
      version,
      questionId,
      question.correctOption,
    ]);
    if (
      question.explanation ||
      question.grammar ||
      question.translationVi ||
      question.explanationTranslationVi
    )
      await query(
        `INSERT INTO reading.question_explanations
          (version_id,question_id,explanation,grammar,translation_vi,explanation_translation_vi) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          version,
          questionId,
          question.explanation ?? null,
          question.grammar ?? null,
          question.translationVi ?? null,
          question.explanationTranslationVi ?? null,
        ],
      );
    for (const ref of question.evidence ?? []) {
      const oldPassage = prior?.payload.passages.find(
        (passage) => passage.id === ref.passageId,
      );
      const newPassage = data.passages.find(
        (passage) => passage.id === ref.passageId,
      );
      const priorKey =
        prior &&
        [
          contentId(prior.id, "question", question.id),
          contentId(prior.id, "passage", ref.passageId),
          ref.blockId,
        ].join(":");
      const needsReview =
        ref.confirmed !== true &&
        !!oldPassage &&
        (data.version?.mode === "supersede" ||
          !!(priorKey && prior?.flaggedEvidence.has(priorKey)) ||
          canonicalJson(oldPassage.blocks) !==
            canonicalJson(newPassage!.blocks));
      await query(
        `INSERT INTO reading.evidence_refs
        (version_id,question_id,group_id,passage_id,block_key,field,start_cp,end_cp,needs_review)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          version,
          questionId,
          groupId,
          id("passage", ref.passageId),
          ref.blockId,
          ref.field ?? null,
          ref.start,
          ref.end,
          needsReview,
        ],
      );
    }
    for (const word of question.vocabulary ?? [])
      await query(
        `INSERT INTO reading.vocabulary_entries
          (version_id,id,question_id,term,meaning_vi,part_of_speech,example,context) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          version,
          randomUUID(),
          questionId,
          word.term,
          word.meaningVi ?? null,
          word.partOfSpeech ?? null,
          word.example ?? null,
          word.context ?? null,
        ],
      );
  }
  for (const preset of data.miniPresets) {
    const presetId = id("preset", preset.id);
    await query("INSERT INTO reading.mini_presets VALUES ($1,$2,$3,$4)", [
      version,
      presetId,
      preset.label,
      preset.minutes,
    ]);
    for (const questionId of preset.questionIds)
      await query(
        "INSERT INTO reading.mini_preset_questions VALUES ($1,$2,$3)",
        [version, presetId, id("question", questionId)],
      );
  }
  await query("INSERT INTO reading.content_packages VALUES ($1,$2,$3)", [
    version,
    revision,
    JSON.stringify(data),
  ]);
}
