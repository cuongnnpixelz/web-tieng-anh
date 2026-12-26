import "server-only";
import { randomUUID } from "node:crypto";
import { withContentDb } from "@/features/imports/content-runtime";
import {
  canonicalJson,
  sha256,
  type Query,
} from "@/features/imports/content-write";
import {
  explanationKey,
  isAutoApproveEnabled,
  promptVersion,
  reserveExplanationCost,
  resolveExplanationState,
} from "./ai-policy";
import {
  verifyExplanation,
  type AiSource,
  type VerifiedExplanation,
} from "./ai-content";
import {
  budget,
  explanationPrompt,
  generateExplanation,
  providerConfig,
  ProviderError,
  type ProviderId,
} from "./ai-providers";

export const aiDb = <T>(work: (query: Query) => Promise<T>) =>
  withContentDb("author", async (query) => {
    // Reuse the actor lock shared with exam_start: changing browser scope must
    // never unlock assistance while a Full/Mini mock is still answerable.
    const assertAllowed = async () => {
      try {
        await query("SELECT reading.dictionary_assert_allowed()");
      } catch (error) {
        if ((error as { code?: string })?.code === "P0903")
          throw new Error("AI_BLOCKED_DURING_MOCK");
        throw error;
      }
    };
    await assertAllowed();
    const value = await work(query);
    await assertAllowed();
    return value;
  });

export async function loadAiQuestion(
  query: Query,
  versionId: string,
  questionId: string,
) {
  const {
    rows: [row],
  } = await query<{ source: AiSource; official: boolean }>(
    `
    SELECT jsonb_build_object('versionId',q.version_id,'questionId',q.id,
      'part',q.part_no,'prompt',q.prompt,'correctOption',k.correct_option,
      'options',(SELECT jsonb_agg(jsonb_build_object('ordinal',o.ordinal,'body',o.body) ORDER BY o.ordinal)
        FROM reading.answer_options o WHERE (o.version_id,o.question_id)=(q.version_id,q.id)),
      'passages',coalesce((SELECT jsonb_agg(jsonb_build_object('id',p.id,'title',p.title,'blocks',p.blocks) ORDER BY p.ordinal)
        FROM reading.passages p WHERE (p.version_id,p.group_id)=(q.version_id,q.group_id)),'[]')
      ) AS source,
      (nullif(btrim(e.explanation),'') IS NOT NULL OR nullif(btrim(e.explanation_translation_vi),'') IS NOT NULL) AS official
    FROM reading.questions q JOIN reading.test_versions v ON v.id=q.version_id
    JOIN reading.answer_keys k ON (k.version_id,k.question_id)=(q.version_id,q.id)
    LEFT JOIN reading.question_explanations e ON (e.version_id,e.question_id)=(q.version_id,q.id)
    WHERE q.version_id=$1 AND q.id=$2 AND q.part_no IN (5,6,7) AND v.status IN ('published','archived')`,
    [versionId, questionId],
  );
  if (!row) throw new Error("NOT_FOUND");
  return { ...row, key: explanationKey(row.source) };
}

type Entry = {
  expired?: boolean;
  state: "running" | "pending_review" | "needs_review" | "approved" | "failed";
  draft: VerifiedExplanation | null;
  approved: VerifiedExplanation | null;
  issues: string[];
};

export async function readExplanation(
  query: Query,
  key: string,
  source: AiSource,
) {
  const entry = (
    await query<Entry>(
      "SELECT state,draft,approved,issues,(state='running' AND updated_at<now()-interval '2 minutes') AS expired FROM reading.ai_explanations WHERE cache_key=$1",
      [key],
    )
  ).rows[0];
  if (!entry) return entry;
  // Persisted flags are not validation. Recompute against the pinned answer
  // and passages before publishing either a cached approval or a pending draft.
  const validate = (value: VerifiedExplanation | null) => {
    if (!value) return null;
    try {
      return verifyExplanation(source, value.content);
    } catch {
      return null;
    }
  };
  const approved = validate(entry.approved);
  const draft = validate(entry.draft);
  const approvedInvalid =
    (entry.approved !== null && (!approved || approved.issues.length > 0)) ||
    (entry.state === "approved" && !approved);
  const draftInvalid =
    entry.state === "pending_review" && (!draft || draft.issues.length > 0);
  return {
    ...entry,
    approved: approved && !approved.issues.length ? approved : null,
    draft,
    ...(approvedInvalid || draftInvalid
      ? {
          state: "needs_review" as const,
          issues: [
            ...new Set([
              ...entry.issues,
              ...(approved?.issues ?? []),
              ...(draft?.issues ?? []),
              "INVALID_CACHED_EXPLANATION",
            ]),
          ],
        }
      : {}),
  };
}

export async function promotePendingExplanation(
  query: Query,
  key: string,
  entry: Entry | undefined,
) {
  if (
    !entry ||
    !isAutoApproveEnabled() ||
    (entry.state !== "pending_review" && entry.state !== "needs_review") ||
    !entry.draft ||
    entry.draft.issues.length > 0
  ) {
    return entry;
  }
  const {
    rows: [updated],
  } = await query<Entry>(
    `UPDATE reading.ai_explanations
    SET state='approved', draft=$2, approved=$2, issues='{}'::text[], updated_at=now()
    WHERE cache_key=$1 AND state IN ('pending_review','needs_review') AND draft IS NOT NULL
      AND draft->'content'=$2::jsonb->'content'
    RETURNING state,draft,approved,issues`,
    [key, entry.draft],
  );
  return updated ?? entry;
}

export async function reviewExplanation(
  versionId: string,
  questionId: string,
  input: unknown,
  approve: boolean,
) {
  return aiDb(async (query) => {
    const { source, key, official } = await loadAiQuestion(
      query,
      versionId,
      questionId,
    );
    if (official) throw new Error("OFFICIAL");
    const verified = verifyExplanation(source, input);
    if (approve && verified.issues.length) throw new Error(verified.issues[0]);
    const { rows } = await query<Entry>(
      `UPDATE reading.ai_explanations SET draft=$2,
      approved=CASE WHEN $3 THEN $2 ELSE approved END, issues=$4,
      state=CASE WHEN $3 THEN 'approved' WHEN cardinality($4::text[])>0 THEN 'needs_review' ELSE 'pending_review' END,
      updated_at=now() WHERE cache_key=$1 AND state<>'running' RETURNING state,draft,approved,issues`,
      [key, verified, approve, verified.issues],
    );
    if (!rows[0]) throw new Error("NOT_EDITABLE");
    return rows[0];
  });
}

export function passageCacheKey(passage: AiSource["passages"][number]) {
  return sha256(canonicalJson({ passage, language: "vi", promptVersion }));
}

export async function loadCachedPassageTranslations(
  query: Query,
  source: AiSource,
) {
  const result = new Map<string, string>();
  const officialIds = new Set<string>();
  if (source.part === 5 || !source.passages.length) {
    return { translations: result, officialIds };
  }
  const passageIds = source.passages.map((p) => p.id);
  const officialRows = await query<{ passage_id: string }>(
    `SELECT passage_id FROM reading.passage_translations
     WHERE version_id=$1 AND passage_id=ANY($2::uuid[]) AND jsonb_array_length(blocks)>0`,
    [source.versionId, passageIds],
  );
  for (const row of officialRows.rows) officialIds.add(row.passage_id);

  const keyToPassageId = new Map<string, string>();
  for (const passage of source.passages) {
    if (!officialIds.has(passage.id)) {
      keyToPassageId.set(passageCacheKey(passage), passage.id);
    }
  }
  if (keyToPassageId.size > 0) {
    const cachedRows = await query<{
      cache_key: string;
      translation_vi: string;
    }>(
      `SELECT cache_key, translation_vi FROM reading.ai_passage_translations
       WHERE cache_key=ANY($1::text[])`,
      [[...keyToPassageId.keys()]],
    );
    for (const row of cachedRows.rows) {
      const pid = keyToPassageId.get(row.cache_key);
      if (pid && row.translation_vi.trim()) {
        result.set(pid, row.translation_vi);
      }
    }
  }

  // Fallback for legacy group explanations cached before passage-level caching.
  const missingIds = passageIds.filter(
    (id) => !officialIds.has(id) && !result.has(id),
  );
  if (missingIds.length > 0) {
    const siblingRows = await query<{
      payload: VerifiedExplanation | null;
    }>(
      `SELECT COALESCE(e.approved, e.draft) AS payload
       FROM reading.ai_explanations e
       JOIN reading.questions q ON (q.version_id, q.id) = (e.version_id, e.question_id)
       WHERE q.version_id=$1
         AND q.group_id=(SELECT group_id FROM reading.questions WHERE version_id=$1 AND id=$2)
         AND COALESCE(e.approved, e.draft) IS NOT NULL
         AND e.state IN ('approved', 'pending_review')
       ORDER BY q.ordinal ASC`,
      [source.versionId, source.questionId],
    );
    for (const row of siblingRows.rows) {
      const list = row.payload?.content?.passageTranslations;
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (
          item?.passageId &&
          item.translationVi?.trim() &&
          missingIds.includes(item.passageId) &&
          !result.has(item.passageId)
        ) {
          result.set(item.passageId, item.translationVi);
        }
      }
    }
  }
  return { translations: result, officialIds };
}

async function savePassageTranslations(
  query: Query,
  source: AiSource,
  translations:
    | readonly { passageId: string; translationVi: string }[]
    | undefined,
  provider: string,
  model: string,
) {
  if (!translations?.length) return;
  const byId = new Map(source.passages.map((p) => [p.id, p]));
  for (const item of translations) {
    const passage = byId.get(item.passageId);
    if (!passage || !item.translationVi.trim()) continue;
    await query(
      `INSERT INTO reading.ai_passage_translations(cache_key,version_id,passage_id,translation_vi,provider,model,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,now())
       ON CONFLICT (cache_key) DO UPDATE
       SET translation_vi=EXCLUDED.translation_vi,provider=EXCLUDED.provider,model=EXCLUDED.model,updated_at=now()`,
      [
        passageCacheKey(passage),
        source.versionId,
        passage.id,
        item.translationVi,
        provider,
        model,
      ],
    );
  }
}

export function mergeExplanationPassages(
  explanation: VerifiedExplanation | null | undefined,
  source: AiSource,
  cached: ReadonlyMap<string, string>,
): VerifiedExplanation | null {
  if (!explanation) return null;
  if (source.part === 5 || !source.passages.length) return explanation;
  const own = new Map(
    (explanation.content.passageTranslations ?? []).map((t) => [
      t.passageId,
      t.translationVi,
    ]),
  );
  const merged = source.passages
    .map((p) => ({
      passageId: p.id,
      translationVi: cached.get(p.id) ?? own.get(p.id) ?? "",
    }))
    .filter((t) => t.translationVi.trim().length > 0);
  if (!merged.length) return explanation;
  return {
    ...explanation,
    content: {
      ...explanation.content,
      passageTranslations: merged,
    },
  };
}

export async function runExplanation(
  versionId: string,
  questionId: string,
  provider: ProviderId,
  regenerate = false,
  sections?: string[],
  model?: string,
  retry = false,
) {
  const id = randomUUID();
  const claim = await aiDb(async (query) => {
    const { source, key, official } = await loadAiQuestion(
      query,
      versionId,
      questionId,
    );
    if (official) return { status: "official" } as const;
    await query("SELECT pg_advisory_xact_lock(1842830771)");
    const rawEntry = await readExplanation(query, key, source);
    const entry = !regenerate
      ? await promotePendingExplanation(query, key, rawEntry)
      : rawEntry;
    if (
      entry &&
      !regenerate &&
      (entry.approved || entry.state === "approved")
    ) {
      await query(
        `INSERT INTO reading.ai_explanation_usage(id,cache_key,provider,model,state)
        SELECT $1,$2,provider,model,'cache_hit' FROM reading.ai_explanation_usage
        WHERE cache_key=$2 AND state='completed' ORDER BY created_at DESC LIMIT 1`,
        [id, key],
      );
      const { translations: cachedPassages } =
        await loadCachedPassageTranslations(query, source);
      return {
        status: "approved",
        explanation: mergeExplanationPassages(
          entry.approved,
          source,
          cachedPassages,
        ),
      } as const;
    }
    if (entry?.state === "running") {
      const expired = await query(
        `UPDATE reading.ai_explanations SET state='failed',issues=ARRAY['INTERRUPTED'],
        claim_id=NULL,updated_at=now() WHERE cache_key=$1 AND updated_at<now()-interval '2 minutes' RETURNING cache_key`,
        [key],
      );
      if (expired.rows.length) {
        await query(
          `UPDATE reading.ai_explanation_usage SET state='failed',error_code='INTERRUPTED'
          WHERE cache_key=$1 AND state='running'`,
          [key],
        );
        return { status: "failed", code: "INTERRUPTED" } as const;
      }
      return { status: "running" } as const;
    }
    if (
      entry &&
      !regenerate &&
      (entry.state === "pending_review" ||
        (entry.state === "needs_review" && !retry))
    )
      return { status: entry.state } as const;
    if (entry?.state === "failed" && !regenerate && !retry)
      return {
        status: "failed",
        code: entry.issues[0] ?? "PROVIDER_ERROR",
      } as const;
    // Provider/model configuration is irrelevant when usable content exists.
    const config = providerConfig(provider, model);
    if (!config.enabled) throw new Error("PROVIDER_DISABLED");
    const { translations: cachedPassages, officialIds } =
      await loadCachedPassageTranslations(query, source);
    const coveredPassageIds = new Set<string>([
      ...officialIds,
      ...cachedPassages.keys(),
    ]);
    const prompt =
      explanationPrompt(source, {
        skipPassageTranslationIds: [...coveredPassageIds],
      }) +
      (sections
        ? "\nInclude only these optional enrichment fields: " +
          JSON.stringify(sections) +
          ". Always keep the required explanation, options, answer, question translation, analysisSteps, testTips, optionTranslations, translations for any uncached source passage in Parts 6/7, and any mandatory evidence."
        : "");
    const inputBound = Buffer.byteLength(prompt) + 1024;
    if (inputBound > 32000) throw new Error("INPUT_TOO_LARGE");
    const reservation = {
      ...config,
      maxTokens: config.maxTokens + config.extraReservedTokens,
    };
    let reserve = reserveExplanationCost(reservation, inputBound, budget(), 0);
    if (!config.free) {
      const {
        rows: [total],
      } = await query<{ spent: string }>(`SELECT coalesce(sum(
         coalesce(actual_cost,estimated_cost,reserved_cost)),0)::text AS spent
         FROM reading.ai_explanation_usage WHERE created_at >=
          date_trunc('month', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh'`);
      reserve = reserveExplanationCost(
        reservation,
        inputBound,
        budget(),
        Number(total.spent),
      );
    }
    const {
      rows: [recent],
    } = await query<{ total: number }>(
      `SELECT count(*)::int AS total
      FROM reading.ai_explanation_usage WHERE provider=$1 AND state<>'cache_hit'
      AND created_at > now()-interval '1 minute'`,
      [provider],
    );
    if (recent.total >= config.rate) throw new Error("RATE_LIMIT");
    await query(
      `INSERT INTO reading.ai_explanations(cache_key,version_id,question_id,state,claim_id)
      VALUES ($1,$2,$3,'running',$4) ON CONFLICT (cache_key) DO UPDATE
      SET state='running',claim_id=$4,updated_at=now()`,
      [key, versionId, questionId, id],
    );
    await query(
      `INSERT INTO reading.ai_explanation_usage(id,cache_key,provider,model,state,reserved_cost,retry_count)
      VALUES ($1,$2,$3,$4,'running',$5,$6)`,
      [
        id,
        key,
        provider,
        config.model,
        reserve,
        entry?.state === "failed" ? 1 : 0,
      ],
    );
    return { source, key, prompt, config, coveredPassageIds, cachedPassages };
  });
  if ("status" in claim) return claim;
  const config = claim.config;

  let usage: Awaited<ReturnType<typeof generateExplanation>> | undefined;
  let verified: VerifiedExplanation | undefined;
  let code: string | undefined;
  let retryAfterSeconds: number | undefined;
  try {
    usage = await generateExplanation(config, claim.source, claim.prompt);
    let data: unknown;
    try {
      data = JSON.parse(usage.text);
    } catch {
      throw new ProviderError("INVALID_JSON");
    }
    verified = verifyExplanation(claim.source, data, {
      requireCompleteness: true,
      coveredPassageIds: claim.coveredPassageIds,
    });
  } catch (error) {
    if (error instanceof ProviderError) {
      code = error.code;
      retryAfterSeconds = error.retryAfterSeconds;
    } else {
      code = error instanceof Error ? error.message : "PROVIDER_ERROR";
    }
  }
  const status = code
    ? "failed"
    : resolveExplanationState(verified?.issues ?? []);
  const approvedDraft = status === "approved" ? (verified ?? null) : null;
  const cost = config.free
    ? 0
    : usage?.input != null && usage.output != null
      ? (usage.input * config.inputPrice + usage.output * config.outputPrice) /
        1000000
      : null;
  await aiDb(async (query) => {
    const { rows } = await query(
      `UPDATE reading.ai_explanations
      SET state=$3,draft=$4,approved=COALESCE($5,approved),issues=$6,claim_id=NULL,updated_at=now()
      WHERE cache_key=$1 AND claim_id=$2 RETURNING cache_key`,
      [
        claim.key,
        id,
        status,
        verified ?? null,
        approvedDraft,
        verified?.issues ?? (code ? [code] : []),
      ],
    );
    if (rows.length) {
      await query(
        `UPDATE reading.ai_explanation_usage SET state=$2,model=$3,input_tokens=$4,
      output_tokens=$5,cached_tokens=$6,estimated_cost=$7,error_code=$8 WHERE id=$1`,
        [
          id,
          code ? "failed" : "completed",
          usage?.model ?? config.model,
          usage?.input ?? null,
          usage?.output ?? null,
          usage?.cached ?? null,
          cost,
          code ?? null,
        ],
      );
      if (
        !code &&
        verified &&
        (status === "approved" || status === "pending_review")
      ) {
        await savePassageTranslations(
          query,
          claim.source,
          verified.content.passageTranslations,
          config.id,
          usage?.model ?? config.model,
        );
      }
    }
  });
  const mergedApproved = mergeExplanationPassages(
    approvedDraft,
    claim.source,
    claim.cachedPassages,
  );
  return {
    status,
    code,
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    ...(mergedApproved ? { explanation: mergedApproved } : {}),
  };
}
