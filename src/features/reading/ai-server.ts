import "server-only";
import { randomUUID } from "node:crypto";
import { withContentDb } from "@/features/imports/content-runtime";
import type { Query } from "@/features/imports/content-write";
import {
  explanationKey,
  isAutoApproveEnabled,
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
    entry.state !== "pending_review" ||
    !entry.draft ||
    entry.issues.length > 0
  ) {
    return entry;
  }
  const {
    rows: [updated],
  } = await query<Entry>(
    `UPDATE reading.ai_explanations
    SET state='approved', draft=$2, approved=$2, updated_at=now()
    WHERE cache_key=$1 AND state='pending_review' AND draft IS NOT NULL AND cardinality(issues)=0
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
      return { status: "approved", explanation: entry.approved } as const;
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
    const prompt =
      explanationPrompt(source) +
      (sections
        ? "\nInclude only these optional enrichment fields: " +
          JSON.stringify(sections) +
          ". Always keep the required explanation, options, answer, question translation, analysisSteps, testTips, optionTranslations, translations for every source passage in Parts 6/7, and any mandatory evidence."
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
    return { source, key, prompt, config };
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
    if (rows.length)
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
  });
  return {
    status,
    code,
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    ...(approvedDraft ? { explanation: approvedDraft } : {}),
  };
}
