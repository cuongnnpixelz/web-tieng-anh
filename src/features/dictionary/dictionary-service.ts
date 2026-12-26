import "server-only";
import { randomUUID } from "node:crypto";
import { withContentDb } from "@/features/imports/content-runtime";
import {
  canonicalJson,
  sha256,
  type Query,
} from "@/features/imports/content-write";
import { examWindow, sessionData } from "@/features/reading/server";
import { resultData } from "@/features/reading/result-server";
import { isUuid, type ExamWindow } from "@/features/reading/contract";
import { isProvider, providerConfig } from "@/features/reading/ai-providers";
import { generateDictionaryEntry } from "./dictionary-ai";
import {
  conservativeLemma,
  dictionaryKind,
  normalizeDictionaryText,
  parseLookupRequest,
  parseDictionaryScope as parseScope,
  parseVocabularyAction,
  scheduleReview,
  type DictionaryEntry,
  type DictionaryScope,
  type DictionarySource,
  type LookupRequest,
  type LookupResponse,
  type VocabularyAction,
  type VocabularyItem,
  type VocabularyResponse,
} from "./dictionary-contract";

export class DictionaryFault extends Error {
  constructor(
    public code: string,
    public status = 400,
  ) {
    super(code);
  }
}
const bad = () => {
  throw new DictionaryFault("INVALID_REQUEST");
};
function bounded(value: unknown, max = 2000, required = true) {
  if (typeof value !== "string") {
    if (!required && value === undefined) return "";
    return bad();
  }
  const text = normalizeDictionaryText(value);
  if (
    Array.from(text).length > max ||
    (required && !/[\p{L}\p{N}]/u.test(text))
  )
    return bad();
  return text;
}
export function parseDictionaryScope(value: unknown): DictionaryScope {
  const parsed = parseScope(value);
  return parsed ?? bad();
}
export function parseDictionaryLookup(value: unknown): LookupRequest {
  return parseLookupRequest(value) ?? bad();
}
export const dictionaryDb = <T>(
  work: (query: Query, actor: string) => Promise<T>,
) =>
  withContentDb("author", async (query, actor) => {
    await query("SELECT reading.dictionary_assert_allowed()");
    return work(query, actor);
  });
async function scopeContent(scope: DictionaryScope) {
  return withContentDb("app", async (query) => {
    await query("SELECT reading.dictionary_assert_allowed()");
    if (scope.scope === "library") return null;
    if (scope.scope === "practice") {
      const session = await sessionData(query, scope.id!);
      if (!session || !["practice", "wrong_retry"].includes(session.mode))
        throw new DictionaryFault("DICTIONARY_BLOCKED_DURING_MOCK", 403);
      const content = await examWindow(query, scope.id!, scope.position!);
      if (!content) throw new DictionaryFault("NOT_FOUND", 404);
      return {
        content,
        versionId: session.versionId,
        entry: session.manifest.find((q) => q.position === scope.position),
      };
    }
    const review = await resultData(query, "review", scope.id!, scope.position);
    const result = await resultData(query, "result", scope.id!);
    if (!review || !result) throw new DictionaryFault("NOT_FOUND", 404);
    return {
      content: review.content,
      versionId: result.versionId,
      entry: review.content.questions.find(
        (q) => q.position === scope.position,
      ),
    };
  });
}
type Field = {
  text: string;
  questionId: string | null;
  passageId: string | null;
  blockId: string | null;
  field: string;
};
function sourceFields(content: ExamWindow): Field[] {
  const fields: Field[] = [];
  for (const q of content.questions) {
    fields.push({
      text: q.prompt,
      questionId: q.id,
      passageId: null,
      blockId: null,
      field: "prompt",
    });
    for (const o of q.options)
      fields.push({
        text: o.body,
        questionId: q.id,
        passageId: null,
        blockId: null,
        field: "option:" + o.ordinal,
      });
  }
  for (const p of content.passages)
    for (const b of p.blocks) {
      const base = { questionId: null, passageId: p.id, blockId: b.id };
      if (b.kind === "text")
        fields.push({ ...base, text: b.text, field: "text" });
      if (b.kind === "table") {
        if (b.caption)
          fields.push({ ...base, text: b.caption, field: "table:caption" });
        b.headers.forEach((text, column) =>
          fields.push({ ...base, text, field: `header:${column}` }),
        );
        b.rows.forEach((row, index) =>
          row.forEach((text, column) =>
            fields.push({ ...base, text, field: `cell:${index}:${column}` }),
          ),
        );
        fields.push({
          ...base,
          text: [...b.headers, ...b.rows.flat()].join(" "),
          field: "table",
        });
      }
      if (b.kind === "image" && b.ocrOverlay?.spans?.length) {
        for (const span of b.ocrOverlay.spans)
          fields.push({ ...base, text: span.text, field: `ocr:${span.id}` });
      }
    }
  return fields;
}

function compositeSourceFields(content: ExamWindow): Field[] {
  const fields: Field[] = [];
  for (const p of content.passages) {
    const joined = p.blocks
      .flatMap((b) =>
        b.kind === "text"
          ? [b.text]
          : b.kind === "table"
            ? [...b.headers, ...b.rows.flat()]
            : b.kind === "image" && b.ocrOverlay?.spans?.length
              ? b.ocrOverlay.spans.map((s) => s.text)
              : [],
      )
      .join(" ");
    if (joined)
      fields.push({
        questionId: null,
        passageId: p.id,
        blockId: null,
        field: "passage",
        text: joined,
      });
    for (const b of p.blocks) {
      if (b.kind === "image" && b.ocrOverlay?.spans?.length) {
        fields.push({
          questionId: null,
          passageId: p.id,
          blockId: b.id,
          field: "ocr",
          text: b.ocrOverlay.spans.map((s) => s.text).join(" "),
        });
      }
    }
  }
  return fields;
}
export async function resolveDictionarySource(request: LookupRequest) {
  const scoped = await scopeContent(request.scope);
  if (!scoped)
    return { source: null, context: request.context ?? "", versionId: null };
  const term = normalizeDictionaryText(request.text);
  const lowerTerm = term.toLocaleLowerCase();
  const filterMatches = (list: Field[]) =>
    list
      .map((f) => ({ ...f, text: normalizeDictionaryText(f.text) }))
      .filter((f) => f.text.toLocaleLowerCase().includes(lowerTerm));
  let candidates = filterMatches(sourceFields(scoped.content));
  if (!candidates.length)
    candidates = filterMatches(compositeSourceFields(scoped.content));
  const context = normalizeDictionaryText(request.context ?? "");
  const contextual = context
    ? candidates.filter((f) => f.text.includes(context))
    : [];
  const exactContext = context
    ? candidates.filter((f) => f.text === context)
    : [];
  const exact = candidates.filter((f) => f.text === term);
  const preferred = exactContext.length
    ? exactContext
    : contextual.length
      ? contextual
      : exact.length
        ? exact
        : candidates;
  if (preferred.length > 1 && new Set(preferred.map((f) => f.text)).size > 1)
    throw new DictionaryFault("AMBIGUOUS_SOURCE", 422);
  const field = preferred[0];
  if (!field) throw new DictionaryFault("TEXT_OUTSIDE_SOURCE", 422);
  const start = field.text
    .toLocaleLowerCase()
    .indexOf(term.toLocaleLowerCase());
  const source: DictionarySource = {
    scope: request.scope,
    versionId: scoped.versionId,
    questionId: field.questionId,
    passageId: field.passageId,
    blockId: field.blockId,
    field: field.field,
    startCp: Array.from(field.text.slice(0, start)).length,
    endCp: Array.from(field.text.slice(0, start + term.length)).length,
    quote: field.text.slice(start, start + term.length),
    fingerprint: sha256(canonicalJson({ version: scoped.versionId, ...field })),
  };
  const meta = await dictionaryDb(
    async (query) =>
      (
        await query<{ title: string; testId: string; year: string | null }>(
          "SELECT v.title,v.test_id AS \"testId\",p.payload->'test'->>'examYear' AS year FROM reading.test_versions v LEFT JOIN reading.content_packages p ON p.version_id=v.id WHERE v.id=$1",
          [scoped.versionId],
        )
      ).rows[0],
  );
  Object.assign(source, {
    testTitle: meta?.title ?? "",
    testId: meta?.testId,
    examYear: meta?.year ? Number(meta.year) : null,
    part: scoped.entry?.part ?? null,
  });
  const questionContext = field.field.startsWith("option:")
    ? (scoped.content.questions.find((q) => q.id === field.questionId)
        ?.prompt ?? "")
    : "";
  return {
    source,
    context: (
      questionContext +
      " " +
      field.text.slice(Math.max(0, start - 450), start + term.length + 450)
    )
      .trim()
      .slice(0, 2000),
    versionId: scoped.versionId,
  };
}
function localEntry(
  term: string,
  row: {
    term: string;
    meaning_vi: string;
    part_of_speech: string | null;
    example: string | null;
    context: string | null;
  },
): DictionaryEntry {
  return {
    term,
    lemma: row.term,
    meaningVi: row.meaning_vi,
    partOfSpeech: row.part_of_speech ?? "",
    otherMeanings: [],
    ipaUs: null,
    ipaUk: null,
    cefr: null,
    collocations: [],
    examples: row.example ? [{ en: row.example, vi: "" }] : [],
    synonyms: [],
    antonyms: [],
    wordFamily: [],
    confusables: [],
    toeicTip: "",
    source: "local",
  };
}
export async function lookupDictionary(
  request: LookupRequest,
): Promise<LookupResponse> {
  const resolved = await resolveDictionarySource(request);
  const provider = isProvider(process.env.DICTIONARY_PROVIDER)
    ? process.env.DICTIONARY_PROVIDER
    : isProvider(process.env.AI_DEFAULT_PROVIDER)
      ? process.env.AI_DEFAULT_PROVIDER
      : "groq";
  const config = providerConfig(provider);
  const actorId = await dictionaryDb(async (_query, actor) => actor);
  const kind = request.kind ?? dictionaryKind(request.text);
  const isWord = kind === "word";
  const normalized = conservativeLemma(request.text);
  const key = isWord
    ? sha256(
        canonicalJson({
          actorId,
          normalized,
          kind: "word",
        }),
      )
    : sha256(
        canonicalJson({
          actorId,
          text: request.text,
          context: resolved.context,
          source: resolved.source?.fingerprint ?? null,
          kind,
          provider,
          model: config.model,
          prompt: "dictionary-v2",
        }),
      );
  const ready = (
    entry: DictionaryEntry,
    cacheHit: boolean,
  ): LookupResponse => ({
    status: "ready",
    entry,
    cacheHit,
    source: resolved.source,
  });
  const recordHit = () =>
    dictionaryDb(async (query, actor) => {
      await query(
        "INSERT INTO reading.dictionary_usage(id,actor_id,cache_key,provider,model,state,reserved_tokens) VALUES($1,$2,$3,$4,$5,'cache_hit',0)",
        [randomUUID(), actor, key, provider, config.model],
      );
    });
  const existing = await dictionaryDb(async (query, actor) => {
    const saved = (
      await query<{ entry: DictionaryEntry; meaning_vi: string; term: string }>(
        "SELECT entry,meaning_vi,term FROM reading.dictionary_words WHERE actor_id=$1 AND normalized=$2 AND meaning_vi<>''",
        [actor, normalized],
      )
    ).rows[0];
    if (saved)
      return {
        entry: saved.entry
          ? { ...saved.entry, meaningVi: saved.meaning_vi }
          : localEntry(request.text, {
              ...saved,
              part_of_speech: null,
              example: null,
              context: null,
            }),
        cacheHit: false,
      };
    if (isWord) {
      const permanent = (
        await query<{ entry: DictionaryEntry }>(
          "SELECT entry FROM reading.dictionary_word_lookups WHERE actor_id=$1 AND normalized=$2 AND entry IS NOT NULL",
          [actor, normalized],
        )
      ).rows[0];
      if (permanent) return { entry: permanent.entry, cacheHit: true };
    }
    const row = (
      await query<{
        term: string;
        meaning_vi: string;
        part_of_speech: string | null;
        example: string | null;
        context: string | null;
      }>(
        "SELECT e.term,e.meaning_vi,e.part_of_speech,e.example,e.context FROM reading.vocabulary_entries e JOIN reading.test_versions v ON v.id=e.version_id WHERE ($1::uuid IS NULL OR e.version_id=$1) AND v.status IN ('published','archived') AND lower(e.term)=lower($2) AND nullif(btrim(e.meaning_vi),'') IS NOT NULL ORDER BY v.published_at DESC NULLS LAST,e.id LIMIT 1",
        [resolved.versionId, request.text],
      )
    ).rows[0];
    if (row) return { entry: localEntry(request.text, row), cacheHit: false };
    if (!isWord) {
      const cached = (
        await query<{ payload: DictionaryEntry }>(
          "SELECT payload FROM reading.dict_translation_cache WHERE cache_key=$1 AND payload IS NOT NULL AND expires_at>now()",
          [key],
        )
      ).rows[0];
      if (cached) return { entry: cached.payload, cacheHit: true };
    }
    return null;
  });
  if (existing) {
    await recordHit();
    return ready(existing.entry, existing.cacheHit);
  }
  if (!request.generate)
    return {
      status: "not_found",
      entry: null,
      cacheHit: false,
      source: resolved.source,
    };
  if (
    process.env.DICTIONARY_AI_ENABLED === "0" ||
    !config.enabled ||
    !config.free
  )
    throw new DictionaryFault("PROVIDER_DISABLED", 503);
  const claim = randomUUID();
  const usageId = randomUUID();
  const claimed = await dictionaryDb(async (query, actor) => {
    await query("SELECT pg_advisory_xact_lock(1842830771)");
    if (isWord) {
      const existingWord = (
        await query<{ entry: DictionaryEntry }>(
          "SELECT entry FROM reading.dictionary_word_lookups WHERE actor_id=$1 AND normalized=$2 AND entry IS NOT NULL",
          [actor, normalized],
        )
      ).rows[0];
      if (existingWord) return { existing: existingWord.entry };
    }
    const {
      rows: [usage],
    } = await query<{ minute: string; day: string; tokens: string }>(
      `SELECT count(*) FILTER(WHERE created_at>now()-interval '1 minute')::text AS minute,count(*)::text AS day,coalesce(sum(coalesce(input_tokens,0)+coalesce(output_tokens,reserved_tokens)),0)::text AS tokens FROM (SELECT created_at,input_tokens,output_tokens,reserved_tokens FROM reading.dictionary_usage WHERE created_at>now()-interval '1 day' AND provider=$1 AND state<>'cache_hit' UNION ALL SELECT created_at,input_tokens,output_tokens,CASE WHEN state='running' THEN 5000 ELSE 0 END FROM reading.ai_explanation_usage WHERE created_at>now()-interval '1 day' AND provider=$1 AND state<>'cache_hit') u`,
      [provider],
    );
    if (
      Number(usage.minute) >= config.rate ||
      Number(usage.day) >= 500 ||
      Number(usage.tokens) + 5000 > 180000
    )
      throw new DictionaryFault("RATE_LIMIT", 429);
    const { rows } = isWord
      ? await query(
          `INSERT INTO reading.dictionary_word_lookups(actor_id,normalized,term,provider,model,claim_id,claimed_at)
           VALUES($1,$2,$3,$4,$5,$6,now())
           ON CONFLICT(actor_id,normalized) DO UPDATE
             SET term=excluded.term,provider=excluded.provider,model=excluded.model,claim_id=excluded.claim_id,claimed_at=now(),updated_at=now()
             WHERE reading.dictionary_word_lookups.entry IS NULL
               AND (reading.dictionary_word_lookups.claimed_at IS NULL OR reading.dictionary_word_lookups.claimed_at<now()-interval '45 seconds')
           RETURNING normalized`,
          [actor, normalized, request.text, provider, config.model, claim],
        )
      : await query(
          `INSERT INTO reading.dict_translation_cache(cache_key,claim_id,claimed_at,expires_at)
           VALUES($1,$2,now(),now()+interval '30 days')
           ON CONFLICT(cache_key) DO UPDATE
             SET payload=NULL,claim_id=$2,claimed_at=now(),updated_at=now()
             WHERE (dict_translation_cache.payload IS NULL OR dict_translation_cache.expires_at<=now())
               AND (dict_translation_cache.claimed_at IS NULL OR dict_translation_cache.claimed_at<now()-interval '45 seconds')
           RETURNING cache_key`,
          [key, claim],
        );
    if (!rows.length) throw new DictionaryFault("LOOKUP_RUNNING", 409);
    await query(
      "INSERT INTO reading.dictionary_usage(id,actor_id,cache_key,provider,model,state,reserved_tokens) VALUES($1,$2,$3,$4,$5,'running',5000)",
      [usageId, actor, key, provider, config.model],
    );
    return { existing: null as DictionaryEntry | null };
  });
  if (claimed.existing) {
    await recordHit();
    return ready(claimed.existing, true);
  }
  try {
    const generated = await generateDictionaryEntry(
      { text: request.text, context: resolved.context, kind },
      provider,
    );
    const entry = { ...generated.entry, term: request.text };
    await dictionaryDb(async (query, actor) => {
      if (isWord) {
        await query(
          "UPDATE reading.dictionary_word_lookups SET entry=$3,claim_id=NULL,claimed_at=NULL,updated_at=now() WHERE actor_id=$1 AND normalized=$2 AND claim_id=$4 AND entry IS NULL",
          [actor, normalized, entry, claim],
        );
      } else {
        await query(
          "UPDATE reading.dict_translation_cache SET payload=$3,claim_id=NULL,claimed_at=NULL,updated_at=now(),expires_at=now()+interval '30 days' WHERE cache_key=$1 AND claim_id=$2",
          [key, claim, entry],
        );
      }
      await query(
        "UPDATE reading.dictionary_usage SET state='completed',input_tokens=$2,output_tokens=$3 WHERE id=$1",
        [usageId, generated.inputTokens, generated.outputTokens],
      );
    });
    return ready(entry, false);
  } catch (error) {
    await dictionaryDb(async (query, actor) => {
      if (isWord) {
        await query(
          "DELETE FROM reading.dictionary_word_lookups WHERE actor_id=$1 AND normalized=$2 AND claim_id=$3 AND entry IS NULL",
          [actor, normalized, claim],
        );
      } else {
        await query(
          "UPDATE reading.dict_translation_cache SET claim_id=NULL,claimed_at=NULL WHERE cache_key=$1 AND claim_id=$2",
          [key, claim],
        );
      }
      await query(
        "UPDATE reading.dictionary_usage SET state='failed' WHERE id=$1",
        [usageId],
      );
    });
    throw error;
  }
}

function item(row: Record<string, unknown>): VocabularyItem {
  const timestamp = (value: unknown) =>
    value instanceof Date ? value.toISOString() : String(value);
  return {
    id: String(row.id),
    term: String(row.term),
    lemma: (row.entry as DictionaryEntry | null)?.lemma ?? String(row.term),
    meaningVi: String(row.meaning_vi ?? ""),
    note: String(row.note ?? ""),
    partOfSpeech: (row.entry as DictionaryEntry | null)?.partOfSpeech ?? "",
    entry: row.entry as DictionaryEntry | null,
    source: row.source as DictionarySource | null,
    collectionIds: (row.collection_ids ?? []) as string[],
    savedAt: timestamp(row.saved_at),
    updatedAt: timestamp(row.updated_at),
    dueAt: timestamp(row.due_at),
    intervalDays: Number(row.interval_days),
    repetitions: Number(row.repetitions),
    lapses: Number(row.lapses),
    ease: Number(row.ease),
    revision: Number(row.revision),
    studied: Boolean(row.studied),
  };
}
export async function vocabularyData(
  scope: DictionaryScope,
  filters: Record<string, string> = {},
): Promise<VocabularyResponse> {
  await scopeContent(scope);
  return dictionaryDb(async (query, actor) => {
    const limit = Math.min(50, Math.max(1, Number(filters.limit) || 50));
    const offset = Math.max(0, Number(filters.cursor) || 0);
    if (!Number.isSafeInteger(offset) || offset > 100000) return bad();
    if (filters.collectionId && !isUuid(filters.collectionId)) return bad();
    const sourceTest = filters.sourceTest || null;
    const sourcePart = filters.sourcePart || null;
    if (sourceTest && sourceTest !== "unclassified" && !isUuid(sourceTest))
      return bad();
    if (
      sourcePart &&
      (!sourceTest ||
        sourceTest === "unclassified" ||
        !/^[1-7]$/.test(sourcePart))
    )
      return bad();
    const base = [
      actor,
      (filters.q ?? "").slice(0, 200),
      filters.collectionId || null,
      filters.due === "true",
      filters.year || null,
      filters.test || null,
      filters.part || null,
      sourceTest,
      sourcePart,
    ];
    const wordSource = "s.actor_id=w.actor_id AND s.word_id=w.id";
    const where = `w.actor_id=$1 AND ($2='' OR strpos(lower(term),lower($2))>0) AND ($3::uuid IS NULL OR EXISTS(SELECT 1 FROM reading.dictionary_memberships m WHERE m.word_id=w.id AND m.actor_id=$1 AND m.collection_id=$3)) AND (NOT $4 OR due_at<=now()) AND ($5::text IS NULL OR source->>'examYear'=$5) AND ($6::text IS NULL OR source->>'testTitle'=$6 OR source->>'versionId'=$6) AND ($7::text IS NULL OR source->>'part'=$7)
      AND CASE WHEN $8::text IS NULL THEN true
        WHEN $8='unclassified' THEN NOT EXISTS(SELECT 1 FROM reading.dictionary_word_sources s WHERE ${wordSource})
        ELSE EXISTS(SELECT 1 FROM reading.dictionary_word_sources s WHERE ${wordSource} AND s.test_id=NULLIF($8,'unclassified')::uuid AND ($9::smallint IS NULL OR s.part=$9))
      END`;
    const { rows } = await query<Record<string, unknown>>(
      `SELECT w.*,ARRAY(SELECT collection_id FROM reading.dictionary_memberships m WHERE m.word_id=w.id AND m.actor_id=$1) AS collection_ids FROM reading.dictionary_words w WHERE ${where} ORDER BY saved_at DESC,id DESC LIMIT $10 OFFSET $11`,
      [...base, limit + 1, offset],
    );
    const count = (
      await query<{ total: string }>(
        `SELECT count(*)::text AS total FROM reading.dictionary_words w WHERE ${where}`,
        base,
      )
    ).rows[0];
    const collections = (
      await query<{ id: string; name: string; createdAt: string }>(
        `SELECT id,name,created_at AS "createdAt" FROM reading.dictionary_collections WHERE actor_id=$1 ORDER BY name,id LIMIT 100`,
        [actor],
      )
    ).rows;
    const highlights = (
      await query<{
        id: string;
        term: string;
        color: string;
        source: DictionarySource;
        wordId: string | null;
        createdAt: string;
      }>(
        `SELECT id,term,color,source,word_id AS "wordId",created_at AS "createdAt" FROM reading.dictionary_highlights WHERE actor_id=$1 AND ($2::text IS NULL OR source->'scope'->>'id'=$2) ORDER BY created_at DESC LIMIT 200`,
        [actor, scope.id ?? null],
      )
    ).rows;
    let sourceGroups: VocabularyResponse["sourceGroups"];
    if (scope.scope === "library" && filters.sourceGroups === "true") {
      const groups = await query<{
        test_id: string;
        title: string;
        part: number | null;
        total: number;
      }>(
        `SELECT test_id, max(test_title) AS title, part, count(DISTINCT word_id)::int AS total
         FROM reading.dictionary_word_sources WHERE actor_id=$1
         GROUP BY GROUPING SETS ((test_id), (test_id, part))
         ORDER BY test_id, part NULLS FIRST`,
        [actor],
      );
      const tests = new Map<
        string,
        NonNullable<typeof sourceGroups>["tests"][number]
      >();
      for (const row of groups.rows) {
        if (row.part === null)
          tests.set(row.test_id, {
            id: row.test_id,
            title: row.title,
            total: row.total,
            parts: [],
          });
        else
          tests
            .get(row.test_id)
            ?.parts.push({ part: row.part, total: row.total });
      }
      const unclassified = await query<{ total: number }>(
        `SELECT count(*)::int AS total FROM reading.dictionary_words w
         WHERE w.actor_id=$1 AND NOT EXISTS(SELECT 1 FROM reading.dictionary_word_sources s WHERE ${wordSource})`,
        [actor],
      );
      sourceGroups = {
        tests: [...tests.values()].sort((a, b) =>
          a.title.localeCompare(b.title, "vi"),
        ),
        unclassified: unclassified.rows[0].total,
      };
    }
    return {
      items: rows.slice(0, limit).map(item),
      collections,
      highlights,
      nextCursor: rows.length > limit ? String(offset + limit) : null,
      total: Number(count.total),
      ...(sourceGroups && { sourceGroups }),
    };
  });
}
export async function mutateVocabulary(
  input: Record<string, unknown>,
  requestKey: string,
) {
  input = parseVocabularyAction(input) ?? bad();
  const scope = parseDictionaryScope(input.scope);
  await scopeContent(scope);
  const action = input.action as VocabularyAction["action"];
  if (
    ![
      "save",
      "update",
      "remove",
      "collection",
      "membership",
      "review",
      "highlight",
      "remove-highlight",
    ].includes(action)
  )
    return bad();
  let resolved: Awaited<ReturnType<typeof resolveDictionarySource>> | undefined;
  let savedEntry: DictionaryEntry | null = null;
  if (action === "save" || action === "highlight")
    resolved = await resolveDictionarySource({
      text: bounded(input.text),
      context: bounded(input.context, 2000, false),
      scope,
    });
  if (action === "save")
    savedEntry = (
      await lookupDictionary({
        text: bounded(input.text),
        context: bounded(input.context, 2000, false),
        scope,
        generate: false,
      })
    ).entry;
  return dictionaryDb(async (query, actor) => {
    const own = async (id: unknown) => {
      if (!isUuid(id)) return bad();
      const row = (
        await query<Record<string, unknown>>(
          "SELECT * FROM reading.dictionary_words WHERE id=$1 AND actor_id=$2 FOR UPDATE",
          [id, actor],
        )
      ).rows[0];
      if (!row) throw new DictionaryFault("NOT_FOUND", 404);
      return row;
    };
    const collection = async (id: unknown) => {
      if (!isUuid(id)) return bad();
      if (
        !(
          await query(
            "SELECT id FROM reading.dictionary_collections WHERE id=$1 AND actor_id=$2",
            [id, actor],
          )
        ).rows.length
      )
        throw new DictionaryFault("NOT_FOUND", 404);
    };
    let id = "";
    if (action === "save") {
      const term = bounded(input.text);
      const meaning = bounded(input.meaningVi, 2000, false);
      const note = bounded(input.note, 2000, false);
      const entry = savedEntry;
      const row = (
        await query<{ id: string }>(
          `INSERT INTO reading.dictionary_words(actor_id,term,normalized,meaning_vi,note,entry,source) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(actor_id,normalized) DO UPDATE SET updated_at=now() RETURNING id`,
          [
            actor,
            term,
            conservativeLemma(term),
            meaning || entry?.meaningVi || "",
            note,
            entry,
            resolved?.source ?? null,
          ],
        )
      ).rows[0];
      id = row.id;
      const source = resolved?.source;
      if (source?.testId && source.part && source.testTitle) {
        await query(
          `INSERT INTO reading.dictionary_word_sources(actor_id,word_id,test_id,part,test_title)
           VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,
          [actor, id, source.testId, source.part, source.testTitle],
        );
      }
      if (input.collectionId) {
        await collection(input.collectionId);
        await query(
          "INSERT INTO reading.dictionary_memberships(actor_id,word_id,collection_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
          [actor, id, input.collectionId],
        );
      }
    } else if (action === "collection") {
      if (input.remove === true) {
        await collection(input.id);
        id = String(input.id);
        await query(
          "DELETE FROM reading.dictionary_collections WHERE id=$1 AND actor_id=$2",
          [id, actor],
        );
      } else {
        const name = bounded(input.name, 80);
        if (input.id) {
          await collection(input.id);
          const duplicate = await query(
            "SELECT id FROM reading.dictionary_collections WHERE actor_id=$1 AND name=$2 AND id<>$3",
            [actor, name, input.id],
          );
          if (duplicate.rows.length)
            throw new DictionaryFault("REVISION_CONFLICT", 409);
          id = String(input.id);
          await query(
            "UPDATE reading.dictionary_collections SET name=$3 WHERE id=$1 AND actor_id=$2",
            [id, actor, name],
          );
        } else {
          id = (
            await query<{ id: string }>(
              "INSERT INTO reading.dictionary_collections(actor_id,name) VALUES($1,$2) ON CONFLICT(actor_id,name) DO UPDATE SET name=excluded.name RETURNING id",
              [actor, name],
            )
          ).rows[0].id;
        }
      }
    } else if (action === "highlight") {
      if (!resolved?.source)
        throw new DictionaryFault("TEXT_OUTSIDE_SOURCE", 422);
      const color = input.color ?? "yellow";
      if (!["yellow", "green", "blue", "pink"].includes(String(color)))
        return bad();
      if (input.wordId) await own(input.wordId);
      id = (
        await query<{ id: string }>(
          "INSERT INTO reading.dictionary_highlights(id,actor_id,term,color,source,word_id) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(actor_id,term,source) DO UPDATE SET color=excluded.color RETURNING id",
          [
            randomUUID(),
            actor,
            bounded(input.text),
            color,
            resolved.source,
            input.wordId ?? null,
          ],
        )
      ).rows[0].id;
    } else if (action === "remove-highlight") {
      if (!isUuid(input.id)) return bad();
      id = input.id;
      await query(
        "DELETE FROM reading.dictionary_highlights WHERE id=$1 AND actor_id=$2",
        [id, actor],
      );
    } else {
      const row = await own(input.id);
      id = String(row.id);
      if (action === "remove")
        await query(
          "DELETE FROM reading.dictionary_words WHERE id=$1 AND actor_id=$2",
          [id, actor],
        );
      if (action === "membership") {
        await collection(input.collectionId);
        if (input.remove === true)
          await query(
            "DELETE FROM reading.dictionary_memberships WHERE word_id=$1 AND actor_id=$2 AND collection_id=$3",
            [id, actor, input.collectionId],
          );
        else
          await query(
            "INSERT INTO reading.dictionary_memberships(actor_id,word_id,collection_id) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
            [actor, id, input.collectionId],
          );
      }
      if (action === "update") {
        if (input.revision !== undefined && input.revision !== row.revision)
          throw new DictionaryFault("REVISION_CONFLICT", 409);
        if (input.studied !== undefined && typeof input.studied !== "boolean")
          return bad();
        await query(
          "UPDATE reading.dictionary_words SET meaning_vi=coalesce($3,meaning_vi),note=coalesce($4,note),studied=coalesce($5,studied),revision=revision+1,updated_at=now() WHERE id=$1 AND actor_id=$2",
          [
            id,
            actor,
            input.meaningVi === undefined
              ? null
              : bounded(input.meaningVi, 2000, false),
            input.note === undefined ? null : bounded(input.note, 2000, false),
            input.studied ?? null,
          ],
        );
      }
      if (action === "review") {
        if (
          !Number.isInteger(input.grade) ||
          Number(input.grade) < 0 ||
          Number(input.grade) > 3 ||
          !Number.isInteger(input.revision) ||
          !/^[a-z0-9._:-]{1,128}$/i.test(requestKey)
        )
          return bad();
        const payloadHash = sha256(
          canonicalJson({ id, grade: input.grade, revision: input.revision }),
        );
        const duplicate = (
          await query<{ payload_hash: string; word_id: string }>(
            "SELECT payload_hash,word_id FROM reading.dictionary_review_log WHERE actor_id=$1 AND request_key=$2",
            [actor, requestKey],
          )
        ).rows[0];
        if (
          duplicate &&
          (duplicate.payload_hash !== payloadHash || duplicate.word_id !== id)
        )
          throw new DictionaryFault("REVISION_CONFLICT", 409);
        if (!duplicate) {
          if (input.revision !== row.revision)
            throw new DictionaryFault("REVISION_CONFLICT", 409);
          const next = scheduleReview(
            {
              intervalDays: Number(row.interval_days),
              repetitions: Number(row.repetitions),
              lapses: Number(row.lapses),
              ease: Number(row.ease),
            },
            input.grade as 0 | 1 | 2 | 3,
          );
          await query(
            "INSERT INTO reading.dictionary_review_log(actor_id,word_id,request_key,payload_hash) VALUES($1,$2,$3,$4)",
            [actor, id, requestKey, payloadHash],
          );
          await query(
            "UPDATE reading.dictionary_words SET interval_days=$3,repetitions=$4,lapses=$5,ease=$6,due_at=$7,studied=true,revision=revision+1,updated_at=now() WHERE id=$1 AND actor_id=$2",
            [
              id,
              actor,
              next.intervalDays,
              next.repetitions,
              next.lapses,
              next.ease,
              next.dueAt,
            ],
          );
        }
      }
    }
    return { accepted: true as const, id };
  });
}
