import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DictionaryEntry } from "@/features/dictionary/dictionary-contract";

const harness = vi.hoisted(() => ({
  active: false,
  blockAfterGenerate: false,
  blockAfterCacheRead: false,
  generated: 0,
  queries: [] as string[],
  entry: null as DictionaryEntry | null,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/features/reading/server", () => ({
  examWindow: vi.fn(),
  sessionData: vi.fn(),
}));
vi.mock("@/features/reading/result-server", () => ({ resultData: vi.fn() }));
vi.mock("@/features/reading/ai-providers", () => ({
  isProvider: (id: unknown) => id === "mock",
  providerConfig: () => ({
    id: "mock",
    model: "DEMO",
    enabled: true,
    free: true,
    rate: 120,
  }),
}));
vi.mock("@/features/imports/content-runtime", () => ({
  withContentDb: async (
    _mode: unknown,
    work: (
      query: (sql: string) => Promise<{ rows: unknown[] }>,
      actor: string,
    ) => Promise<unknown>,
  ) =>
    work(async (sql: string) => {
      harness.queries.push(sql);
      if (sql.includes("dictionary_assert_allowed")) {
        if (harness.active)
          throw Object.assign(new Error("DICTIONARY_BLOCKED_DURING_MOCK"), {
            code: "P0903",
          });
        return { rows: [{ actor: "00000000-0000-4000-8000-000000000901" }] };
      }
      if (sql.includes("SELECT entry FROM reading.dictionary_word_lookups")) {
        if (harness.blockAfterCacheRead) {
          harness.active = true;
          return { rows: [{ entry: harness.entry }] };
        }
        return { rows: [] };
      }
      if (sql.includes("SELECT payload FROM reading.dict_")) {
        if (harness.blockAfterCacheRead) {
          harness.active = true;
          return { rows: [{ payload: harness.entry }] };
        }
        return { rows: [] };
      }
      if (sql.includes("count(*) FILTER"))
        return { rows: [{ minute: "0", day: "0", tokens: "0" }] };
      if (
        sql.startsWith("INSERT INTO reading.dict_") ||
        sql.startsWith("INSERT INTO reading.dictionary_word_lookups")
      )
        return { rows: [{ cache_key: "DEMO", normalized: "demo" }] };
      return { rows: [] };
    }, "00000000-0000-4000-8000-000000000901"),
}));
vi.mock("@/features/dictionary/dictionary-ai", () => ({
  generateDictionaryEntry: vi.fn(async () => {
    harness.generated++;
    if (harness.blockAfterGenerate) harness.active = true;
    return {
      entry: harness.entry,
      inputTokens: 100,
      outputTokens: 80,
      provider: "mock",
      model: "DEMO",
    };
  }),
}));
import { lookupDictionary } from "@/features/dictionary/dictionary-service";

describe("CR09 service assistance delivery guards (mocked provider and DB)", () => {
  beforeEach(() => {
    harness.active = false;
    harness.blockAfterGenerate = false;
    harness.blockAfterCacheRead = false;
    harness.generated = 0;
    harness.queries.length = 0;
    harness.entry = {
      term: "DEMO",
      lemma: "demo",
      partOfSpeech: "noun",
      meaningVi: "Dữ liệu thử",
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
      toeicTip: "DEMO",
      source: "ai",
    };
    vi.stubEnv("DICTIONARY_PROVIDER", "mock");
    vi.stubEnv("DICTIONARY_AI_ENABLED", "1");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  const request = {
    text: "DEMO",
    scope: { scope: "library" as const },
    generate: true,
  };

  it("rejects forged library scope before cache access or provider work during a mock", async () => {
    harness.active = true;
    await expect(lookupDictionary(request)).rejects.toMatchObject({
      message: "DICTIONARY_BLOCKED_DURING_MOCK",
    });
    expect(harness.generated).toBe(0);
    expect(harness.queries).toEqual([
      "SELECT reading.dictionary_assert_allowed()",
    ]);
  });

  it("never returns provider content when a strict mock starts during generation", async () => {
    harness.blockAfterGenerate = true;
    await expect(lookupDictionary(request)).rejects.toMatchObject({
      message: "DICTIONARY_BLOCKED_DURING_MOCK",
    });
    expect(harness.generated).toBe(1);
    expect(
      harness.queries.some(
        (sql) =>
          (sql.startsWith("UPDATE reading.dict_") &&
            sql.includes("SET payload=")) ||
          (sql.startsWith("UPDATE reading.dictionary_word_lookups") &&
            sql.includes("SET entry=")),
      ),
    ).toBe(false);
    expect(
      harness.queries.some((sql) => sql.includes("state='completed'")),
    ).toBe(false);
  });

  it("rechecks the actor before delivering a cache hit after a mock starts", async () => {
    harness.blockAfterCacheRead = true;
    await expect(lookupDictionary(request)).rejects.toMatchObject({
      message: "DICTIONARY_BLOCKED_DURING_MOCK",
    });
    expect(harness.generated).toBe(0);
    expect(
      harness.queries.filter((sql) => sql.includes("dictionary_assert_allowed"))
        .length,
    ).toBeGreaterThan(1);
  });
});
