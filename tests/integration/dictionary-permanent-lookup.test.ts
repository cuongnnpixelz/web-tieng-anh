import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { DictionaryEntry } from "@/features/dictionary/dictionary-contract";
import type { ExamWindow } from "@/features/reading/contract";

const state = vi.hoisted(() => ({
  db: null as PGlite | null,
  currentSubject: "00000000-0000-4000-8000-000000000911",
  currentActorId: "",
  actors: new Map<string, string>(),
  sessions: new Map<
    string,
    { versionId: string; part: number; window: ExamWindow }
  >(),
  generatedCalls: [] as { text: string; context: string; kind: string }[],
  nextBehavior: null as
    | ((input: {
        text: string;
        context: string;
        kind: string;
      }) => Promise<DictionaryEntry>)
    | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/features/reading/server", () => ({
  sessionData: vi.fn(async (_query: unknown, id: string) => {
    const s = state.sessions.get(id);
    if (!s) return null;
    return {
      id,
      mode: "practice",
      versionId: s.versionId,
      manifest: [{ position: 1, part: s.part }],
    };
  }),
  examWindow: vi.fn(async (_query: unknown, id: string) => {
    return state.sessions.get(id)?.window ?? null;
  }),
}));
vi.mock("@/features/reading/result-server", () => ({ resultData: vi.fn() }));
vi.mock("@/features/reading/ai-providers", () => ({
  isProvider: (id: unknown) => id === "mock",
  providerConfig: () => ({
    id: "mock",
    model: "DEMO-MODEL",
    enabled: true,
    free: true,
    rate: 120,
    maxTokens: 1500,
    timeout: 5000,
  }),
}));
vi.mock("@/features/imports/content-runtime", () => ({
  withContentDb: async <T>(
    mode: "app" | "author",
    work: (
      query: <R>(sql: string, params?: unknown[]) => Promise<{ rows: R[] }>,
      actor: string,
    ) => Promise<T>,
  ) => {
    const db = state.db!;
    return db.transaction(async (tx) => {
      await tx.exec(
        mode === "author"
          ? "SET LOCAL ROLE reading_author"
          : "SET LOCAL ROLE reading_app",
      );
      await tx.query("SELECT set_config('reading.auth_subject',$1,true)", [
        state.currentSubject,
      ]);
      const actor = state.actors.get(state.currentSubject) ?? "";
      return work(
        async <R>(sql: string, params?: unknown[]) =>
          tx.query<R>(sql, params) as Promise<{ rows: R[] }>,
        actor,
      );
    });
  },
}));
vi.mock("@/features/dictionary/dictionary-ai", () => ({
  generateDictionaryEntry: vi.fn(
    async (input: { text: string; context: string; kind: string }) => {
      state.generatedCalls.push(input);
      const entry: DictionaryEntry = state.nextBehavior
        ? await state.nextBehavior(input)
        : {
            term: input.text,
            lemma: input.text.toLowerCase(),
            partOfSpeech: input.kind === "word" ? "verb" : "",
            meaningVi: `AI(${state.generatedCalls.length}): ${input.text}`,
            otherMeanings: [],
            ipaUs: null,
            ipaUk: null,
            cefr: null,
            collocations: [],
            examples: [],
            synonyms: [],
            antonyms: [],
            wordFamily: [],
            confusables: [],
            toeicTip: "",
            source: "ai",
          };
      return {
        entry,
        inputTokens: 50,
        outputTokens: 40,
        provider: "mock",
        model: "DEMO-MODEL",
      };
    },
  ),
}));

import {
  lookupDictionary,
  mutateVocabulary,
} from "@/features/dictionary/dictionary-service";

const subjectA = "00000000-0000-4000-8000-000000000911";
const subjectB = "00000000-0000-4000-8000-000000000912";
const sessionAId = "00000000-0000-4000-8000-000000000921";
const sessionBId = "00000000-0000-4000-8000-000000000922";

let versionA = "";
let versionB = "";

function makeWindow(
  questionId: string,
  prompt: string,
  part = 5,
): ExamWindow {
  return {
    groupId: null,
    questions: [
      {
        id: questionId,
        position: 1,
        ordinal: 1,
        part: part as 5 | 6 | 7,
        prompt,
        options: [],
      },
    ],
    passages: [],
  };
}

describe("permanent word lookups on PGlite PostgreSQL", () => {
  beforeAll(async () => {
    const db = new PGlite();
    state.db = db;
    for (const name of readdirSync("supabase/migrations")
      .filter((n) => n.endsWith(".sql"))
      .sort()) {
      await db.exec(readFileSync("supabase/migrations/" + name, "utf8"));
    }
    const actors = await db.query<{ id: string }>(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES('administrator',$1),('learner',$2) RETURNING id",
      [subjectA, subjectB],
    );
    state.actors.set(subjectA, actors.rows[0].id);
    state.actors.set(subjectB, actors.rows[1].id);
    const col = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.test_collections(slug,title) VALUES('perm-demo','DEMO') RETURNING id",
      )
    ).rows[0].id;
    const testA = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.tests(collection_id,slug) VALUES($1,'perm-test-a') RETURNING id",
        [col],
      )
    ).rows[0].id;
    const testB = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.tests(collection_id,slug) VALUES($1,'perm-test-b') RETURNING id",
        [col],
      )
    ).rows[0].id;
    versionA = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.test_versions(test_id,version_no,title,kind,is_demo) VALUES($1,1,'DEMO Exam A','full_reading',true) RETURNING id",
        [testA],
      )
    ).rows[0].id;
    versionB = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.test_versions(test_id,version_no,title,kind,is_demo) VALUES($1,1,'DEMO Exam B','full_reading',true) RETURNING id",
        [testB],
      )
    ).rows[0].id;
    await db.query(
      "INSERT INTO reading.sections(version_id,code,ordinal) VALUES($1,'reading',1)",
      [versionB],
    );
    await db.query(
      "INSERT INTO reading.parts(version_id,section_code,part_no,title) VALUES($1,'reading',5,'Part 5')",
      [versionB],
    );
    const qB = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.questions(version_id,part_no,ordinal,prompt) VALUES($1,5,1,'These rules apply to all employees and localonly items.') RETURNING id",
        [versionB],
      )
    ).rows[0].id;
    await db.query(
      "INSERT INTO reading.vocabulary_entries(version_id,question_id,term,meaning_vi,part_of_speech) VALUES($1,$2,'apply','nghĩa có sẵn đề B','verb'),($1,$2,'localonly','chỉ có trong đề B','noun')",
      [versionB, qB],
    );
    await db.query(
      "INSERT INTO reading.validation_reports(version_id,revision,error_count,warning_count) VALUES($1,1,0,0),($2,1,0,0)",
      [versionA, versionB],
    );
    await db.query(
      "UPDATE reading.test_versions SET status='validating' WHERE id IN ($1,$2)",
      [versionA, versionB],
    );
    await db.query(
      "UPDATE reading.test_versions SET status='ready' WHERE id IN ($1,$2)",
      [versionA, versionB],
    );
    await db.query(
      "UPDATE reading.test_versions SET status='published',published_at=now() WHERE id IN ($1,$2)",
      [versionA, versionB],
    );
    state.sessions.set(sessionAId, {
      versionId: versionA,
      part: 5,
      window: makeWindow(
        "00000000-0000-4000-8000-000000000931",
        "Apply for the position before Friday. She applied yesterday. Please confirm your booking today.",
        5,
      ),
    });
    state.sessions.set(sessionBId, {
      versionId: versionB,
      part: 7,
      window: makeWindow(
        "00000000-0000-4000-8000-000000000932",
        "These rules apply to all employees and localonly items. Please confirm your booking today.",
        7,
      ),
    });
  });

  beforeEach(async () => {
    state.currentSubject = subjectA;
    state.generatedCalls.length = 0;
    state.nextBehavior = null;
    vi.stubEnv("DICTIONARY_PROVIDER", "mock");
    vi.stubEnv("DICTIONARY_AI_ENABLED", "1");
    await state.db!.exec(
      "TRUNCATE reading.dictionary_word_lookups, reading.dictionary_words, reading.dictionary_usage, reading.dict_translation_cache, reading.exam_sessions CASCADE",
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  afterAll(async () => {
    await state.db?.close();
  });

  it("reuses first AI word lookup across exams, casing, changed context, and >30 days while showing current source", async () => {
    const scopeA = {
      scope: "practice" as const,
      id: sessionAId,
      position: 1,
    };
    const scopeB = {
      scope: "practice" as const,
      id: sessionBId,
      position: 1,
    };

    const miss = await lookupDictionary({
      text: "Apply",
      scope: scopeA,
      kind: "word",
      generate: false,
    });
    expect(miss.status).toBe("not_found");
    expect(miss.source?.testTitle).toBe("DEMO Exam A");

    const first = await lookupDictionary({
      text: "Apply",
      scope: scopeA,
      kind: "word",
      generate: true,
    });
    expect(first.status).toBe("ready");
    expect(first.cacheHit).toBe(false);
    expect(first.entry?.meaningVi).toBe("AI(1): Apply");
    expect(first.source?.testTitle).toBe("DEMO Exam A");
    expect(state.generatedCalls).toHaveLength(1);

    // Simulate > 30 days passing
    await state.db!.query(
      "UPDATE reading.dictionary_word_lookups SET created_at = now() - interval '90 days', updated_at = now() - interval '90 days'",
    );

    // Look up lowercase 'apply' in Exam B (different context, and Exam B even has a local vocabulary_entries row!)
    const second = await lookupDictionary({
      text: "apply",
      scope: scopeB,
      kind: "word",
      generate: false,
    });
    expect(second.status).toBe("ready");
    expect(second.cacheHit).toBe(true);
    expect(second.entry?.meaningVi).toBe("AI(1): Apply");
    expect(second.source?.testTitle).toBe("DEMO Exam B");
    expect(second.source?.part).toBe(7);
    expect(state.generatedCalls).toHaveLength(1);

    // 'applied' is normalized separately from 'apply'
    const appliedMiss = await lookupDictionary({
      text: "applied",
      scope: scopeA,
      kind: "word",
      generate: false,
    });
    expect(appliedMiss.status).toBe("not_found");
    const appliedAi = await lookupDictionary({
      text: "applied",
      scope: scopeA,
      kind: "word",
      generate: true,
    });
    expect(appliedAi.status).toBe("ready");
    expect(appliedAi.entry?.meaningVi).toBe("AI(2): applied");
    expect(state.generatedCalls).toHaveLength(2);

    // Verify AI call counter (state <> 'cache_hit') did not increment on reuse
    const aiCount = (
      await state.db!.query<{ c: string }>(
        "SELECT count(*)::text AS c FROM reading.dictionary_usage WHERE state <> 'cache_hit'",
      )
    ).rows[0].c;
    expect(Number(aiCount)).toBe(2);

    // Word without basket or permanent lookup still falls back to vocabulary_entries
    const localFallback = await lookupDictionary({
      text: "localonly",
      scope: scopeB,
      kind: "word",
      generate: false,
    });
    expect(localFallback.status).toBe("ready");
    expect(localFallback.entry?.source).toBe("local");
    expect(localFallback.entry?.meaningVi).toBe("chỉ có trong đề B");
  });

  it("prioritizes edited meaning in Giỏ từ over permanent AI lookup", async () => {
    const scopeA = { scope: "practice" as const, id: sessionAId, position: 1 };
    const scopeB = { scope: "practice" as const, id: sessionBId, position: 1 };

    await lookupDictionary({
      text: "Apply",
      scope: scopeA,
      kind: "word",
      generate: true,
    });
    const saved = await mutateVocabulary(
      { action: "save", text: "Apply", meaningVi: "nghĩa AI ban đầu", scope: scopeA },
      "req-1",
    );
    await mutateVocabulary(
      {
        action: "update",
        id: saved.id,
        meaningVi: "nghĩa đã chỉnh trong Giỏ từ",
        scope: scopeA,
      },
      "req-2",
    );

    const reused = await lookupDictionary({
      text: "apply",
      scope: scopeB,
      kind: "word",
      generate: false,
    });
    expect(reused.status).toBe("ready");
    expect(reused.entry?.meaningVi).toBe("nghĩa đã chỉnh trong Giỏ từ");
    expect(reused.source?.testTitle).toBe("DEMO Exam B");
    expect(state.generatedCalls).toHaveLength(1);
  });

  it("isolates permanent lookups between two profiles", async () => {
    state.currentSubject = subjectA;
    const resA = await lookupDictionary({
      text: "Schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    expect(resA.entry?.meaningVi).toBe("AI(1): Schedule");

    state.currentSubject = subjectB;
    const missB = await lookupDictionary({
      text: "schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: false,
    });
    expect(missB.status).toBe("not_found");

    const resB = await lookupDictionary({
      text: "schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    expect(resB.entry?.meaningVi).toBe("AI(2): schedule");
    expect(state.generatedCalls).toHaveLength(2);
  });

  it("deduplicates concurrent AI word lookups via unique (actor_id, normalized) key", async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started!: () => void;
    const onStart = new Promise<void>((resolve) => {
      started = resolve;
    });
    state.nextBehavior = async (input) => {
      started();
      await gate;
      return {
        term: input.text,
        lemma: "schedule",
        partOfSpeech: "verb",
        meaningVi: "lên lịch đồng thời",
        otherMeanings: [],
        ipaUs: null,
        ipaUk: null,
        cefr: null,
        collocations: [],
        examples: [],
        synonyms: [],
        antonyms: [],
        wordFamily: [],
        confusables: [],
        toeicTip: "",
        source: "ai",
      };
    };

    const req1 = lookupDictionary({
      text: "Schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    await onStart;
    const req2 = lookupDictionary({
      text: "schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    await expect(req2).rejects.toMatchObject({
      code: "LOOKUP_RUNNING",
      status: 409,
    });
    release();
    const res1 = await req1;
    expect(res1.status).toBe("ready");
    expect(res1.entry?.meaningVi).toBe("lên lịch đồng thời");
    expect(state.generatedCalls).toHaveLength(1);
  });

  it("does not persist failed AI lookups and allows retry", async () => {
    state.nextBehavior = async () => {
      throw new Error("NETWORK_ERROR");
    };
    await expect(
      lookupDictionary({
        text: "Schedule",
        scope: { scope: "library" },
        kind: "word",
        generate: true,
      }),
    ).rejects.toThrow("NETWORK_ERROR");

    const rowsAfterFail = (
      await state.db!.query("SELECT * FROM reading.dictionary_word_lookups")
    ).rows;
    expect(rowsAfterFail).toHaveLength(0);

    state.nextBehavior = null;
    const retry = await lookupDictionary({
      text: "Schedule",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    expect(retry.status).toBe("ready");
    expect(retry.entry?.meaningVi).toBe("AI(2): Schedule");
    expect(state.generatedCalls).toHaveLength(2);
  });

  it("keeps phrases and sentences on contextual cache and blocks lookups during strict mock", async () => {
    const phrase1 = await lookupDictionary({
      text: "confirm your booking",
      context: "context one",
      scope: { scope: "library" },
      kind: "phrase",
      generate: true,
    });
    expect(phrase1.status).toBe("ready");
    expect(phrase1.cacheHit).toBe(false);

    const phraseSame = await lookupDictionary({
      text: "confirm your booking",
      context: "context one",
      scope: { scope: "library" },
      kind: "phrase",
      generate: false,
    });
    expect(phraseSame.status).toBe("ready");
    expect(phraseSame.cacheHit).toBe(true);

    const phraseDifferentContext = await lookupDictionary({
      text: "confirm your booking",
      context: "context two",
      scope: { scope: "library" },
      kind: "phrase",
      generate: false,
    });
    expect(phraseDifferentContext.status).toBe("not_found");

    const sentence = await lookupDictionary({
      text: "Please confirm your booking today.",
      context: "context one",
      scope: { scope: "library" },
      kind: "sentence",
      generate: true,
    });
    expect(sentence.status).toBe("ready");
    expect(sentence.cacheHit).toBe(false);

    const wordRows = (
      await state.db!.query("SELECT * FROM reading.dictionary_word_lookups")
    ).rows;
    expect(wordRows).toHaveLength(0);

    // Save a permanent word, then start a strict mock -> must be blocked
    await lookupDictionary({
      text: "Apply",
      scope: { scope: "library" },
      kind: "word",
      generate: true,
    });
    await state.db!.query(
      "INSERT INTO reading.exam_sessions(actor_id,version_id,mode,started_at,deadline_at) VALUES($1,$2,'full_reading',now(),now()+interval '75 minutes')",
      [state.actors.get(subjectA), versionA],
    );
    await expect(
      lookupDictionary({
        text: "apply",
        scope: { scope: "library" },
        kind: "word",
        generate: false,
      }),
    ).rejects.toMatchObject({ message: "DICTIONARY_BLOCKED_DURING_MOCK" });
  });
});
