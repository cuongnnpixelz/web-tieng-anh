import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Query } from "@/features/imports/content-write";
import type { AiExplanation, AiSource } from "@/features/reading/ai-content";

const harness = vi.hoisted(() => ({
  active: false,
  startDuringGeneration: false,
  startDuringRead: false,
  official: false,
  entry: undefined as unknown,
  queries: [] as string[],
  source: null as unknown,
  session: null as unknown,
  result: null as unknown,
  generated: null as unknown,
  saved: null as unknown,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/features/imports/content-runtime", () => ({
  withContentDb: async (_mode: unknown, work: (query: Query) => unknown) =>
    work((async (sql: string, values?: unknown[]) => {
      harness.queries.push(sql);
      if (sql.includes("dictionary_assert_allowed")) {
        if (harness.active)
          throw Object.assign(new Error("DICTIONARY_BLOCKED_DURING_MOCK"), {
            code: "P0903",
          });
        return { rows: [] };
      }
      if (sql.includes("AS source"))
        return {
          rows: [{ source: harness.source, official: harness.official }],
        };
      if (sql.startsWith("SELECT state,draft,approved")) {
        if (harness.startDuringRead) harness.active = true;
        return { rows: harness.entry ? [harness.entry] : [] };
      }
      if (sql.includes("SET state='approved', draft=$2"))
        return {
          rows: [
            {
              state: "approved",
              draft: values?.[1],
              approved: values?.[1],
              issues: [],
            },
          ],
        };
      if (sql.includes("exam_session_state"))
        return { rows: [{ value: harness.session }] };
      if (sql.includes("exam_result_questions"))
        return { rows: [{ value: [{ position: 1, questionId }] }] };
      if (sql.includes("exam_result("))
        return { rows: [{ value: harness.result }] };
      if (sql.includes("count(*)::int AS total"))
        return { rows: [{ total: 0 }] };
      if (sql.includes("SET state='failed',issues=ARRAY['INTERRUPTED']"))
        return { rows: [] };
      if (sql.includes("RETURNING cache_key")) {
        if (sql.includes("SET state=$3,draft=$4")) harness.saved = values?.[3];
        return { rows: [{ cache_key: "DEMO" }] };
      }
      return { rows: [] };
    }) as Query),
}));
vi.mock("@/features/reading/ai-providers", async (original) => ({
  ...(await original<typeof import("@/features/reading/ai-providers")>()),
  providerConfig: vi.fn((_provider: string, model?: string) => {
    if (model === "removed-model") throw new Error("MODEL_UNAVAILABLE");
    return {
      enabled: true,
      free: true,
      maxTokens: 512,
      extraReservedTokens: 0,
      rate: 5,
      model: "DEMO",
    };
  }),
  generateExplanation: vi.fn(async () => {
    if (harness.startDuringGeneration) harness.active = true;
    return {
      text: JSON.stringify(harness.generated ?? example),
      input: 100,
      output: 100,
    };
  }),
}));
vi.mock("@/features/reading/http", async (original) => ({
  ...(await original<typeof import("@/features/reading/http")>()),
  // Route tests isolate scope authorization. CSRF is a separate HTTP boundary.
  rejectMutation: vi.fn(async () => null),
}));

import { GET, POST } from "@/app/api/v1/ai-explanations/route";
import {
  aiDb,
  readExplanation,
  runExplanation,
} from "@/features/reading/ai-server";
import {
  generateExplanation,
  providerConfig,
} from "@/features/reading/ai-providers";
import { verifyExplanation } from "@/features/reading/ai-content";

const versionId = "00000000-0000-4000-8000-000000001010";
const questionId = "00000000-0000-4000-8000-000000001011";
const sessionId = "00000000-0000-4000-8000-000000001012";
const source: AiSource = {
  versionId,
  questionId,
  part: 5,
  prompt: "DEMO: Select a direction.",
  correctOption: 1,
  passages: [],
  options: [1, 2, 3, 4].map((ordinal) => ({
    ordinal: ordinal as 1 | 2 | 3 | 4,
    body: `DEMO ${ordinal}`,
  })),
};
const example: AiExplanation = {
  questionType: "DEMO",
  explanation: "Dữ liệu kiểm thử tự viết.",
  optionExplanations: source.options.map(({ ordinal }) => ({
    ordinal,
    text: "DEMO",
  })),
  suggestedAnswer: 1,
  verificationStatus: "proposed",
  grammar: "",
  translation: "",
  vocabulary: [],
  evidence: [],
  paraphrase: "",
};
const cached = () => ({
  state: "approved",
  approved: verifyExplanation(source, structuredClone(example)),
  draft: null,
  issues: [],
});
const post = (input: unknown) =>
  POST(
    new Request("http://127.0.0.1/api/v1/ai-explanations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    }),
  );

describe("CR10 AI authorization, cache-first and canonical validation (no DB/network)", () => {
  beforeEach(() => {
    harness.active = false;
    harness.startDuringGeneration = false;
    harness.startDuringRead = false;
    harness.official = false;
    harness.entry = undefined;
    harness.generated = null;
    harness.saved = null;
    harness.queries.length = 0;
    harness.source = structuredClone(source);
    harness.session = {
      mode: "practice",
      versionId,
      checked: [{ position: 1, questionId }],
    };
    harness.result = { versionId };
    vi.clearAllMocks();
    vi.stubEnv("AI_AUTO_APPROVE", "1");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(
      new Error("NETWORK_FORBIDDEN_IN_TEST"),
    );
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it.each(["full_reading", "mini_reading"])(
    "rejects forged Practice scope for a %s session",
    async (mode) => {
      harness.session = {
        mode,
        versionId,
        checked: [{ position: 1, questionId }],
      };
      const response = await post({
        scope: "practice",
        action: "generate",
        id: sessionId,
        position: 1,
      });
      expect(response.status).toBe(404);
      expect(generateExplanation).not.toHaveBeenCalled();
      expect(harness.queries.some((sql) => sql.includes("AS source"))).toBe(
        false,
      );
    },
  );

  it("withholds Result scope until the server has a completed result", async () => {
    harness.result = null;
    const response = await GET(
      new Request(
        `http://127.0.0.1/api/v1/ai-explanations?scope=result&id=${sessionId}&position=1`,
      ),
    );
    expect(response.status).toBe(404);
    expect(generateExplanation).not.toHaveBeenCalled();
  });

  it.each(["practice", "result", "studio"])(
    "blocks %s generation while a strict mock is active",
    async (scope) => {
      harness.active = true;
      const response = await post({
        scope,
        action: "generate",
        provider: "mock",
        versionId,
        questionId,
        id: sessionId,
        position: 1,
      });
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({
        code:
          scope === "studio"
            ? "AI_BLOCKED_DURING_MOCK"
            : "ASSISTANCE_BLOCKED_DURING_MOCK",
      });
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(generateExplanation).not.toHaveBeenCalled();
      expect(harness.queries.some((sql) => sql.includes("AS source"))).toBe(
        false,
      );
    },
  );

  it("blocks Studio GET cached explanations without loading source or cache", async () => {
    harness.active = true;
    harness.entry = cached();
    const response = await GET(
      new Request(
        `http://127.0.0.1/api/v1/ai-explanations?scope=studio&versionId=${versionId}&questionId=${questionId}`,
      ),
    );
    expect(response.status).toBe(403);
    expect(harness.queries).toEqual([
      "SELECT reading.dictionary_assert_allowed()",
    ]);
    expect(await response.text()).not.toContain(example.explanation);
  });

  it("uses an approved cache before validating a removed provider model", async () => {
    harness.entry = cached();
    await expect(
      runExplanation(
        versionId,
        questionId,
        "mock",
        false,
        undefined,
        "removed-model",
      ),
    ).resolves.toMatchObject({
      status: "approved",
      explanation: { content: example },
    });
    expect(providerConfig).not.toHaveBeenCalled();
    expect(generateExplanation).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uses official explanations before provider configuration", async () => {
    harness.official = true;
    await expect(
      runExplanation(
        versionId,
        questionId,
        "mock",
        false,
        undefined,
        "removed-model",
      ),
    ).resolves.toEqual({ status: "official" });
    expect(providerConfig).not.toHaveBeenCalled();
  });

  it("revalidates cached content rather than trusting clean stored issues", async () => {
    const entry = cached();
    entry.approved.content.suggestedAnswer = 4;
    harness.entry = entry;
    await expect(
      runExplanation(versionId, questionId, "mock"),
    ).resolves.toEqual({ status: "needs_review" });
    expect(generateExplanation).not.toHaveBeenCalled();
    expect(source.correctOption).toBe(1);
  });

  it("does not auto-promote a forged clean pending draft", async () => {
    const entry = cached();
    entry.approved.content.suggestedAnswer = 3;
    harness.entry = {
      ...entry,
      state: "pending_review",
      approved: null,
      draft: entry.approved,
    };
    await expect(
      runExplanation(versionId, questionId, "mock"),
    ).resolves.toEqual({ status: "needs_review" });
    expect(
      harness.queries.some((sql) => sql.includes("SET state='approved'")),
    ).toBe(false);
  });

  it("recomputes cached evidence offsets from canonical text", async () => {
    const entry = cached();
    entry.approved.evidenceOffsets = [
      { passageId: "forged", blockId: "forged", start: 9, end: 99 },
    ];
    harness.entry = entry;
    const result = await aiDb((query) =>
      readExplanation(query, "DEMO", source),
    );
    expect(result?.approved?.evidenceOffsets).toEqual([]);
  });

  it("promotes a validated pending cache without calling a provider", async () => {
    const entry = cached();
    harness.entry = {
      ...entry,
      state: "pending_review",
      approved: null,
      draft: entry.approved,
    };
    await expect(
      runExplanation(versionId, questionId, "mock"),
    ).resolves.toMatchObject({
      status: "approved",
      explanation: { content: example },
    });
    expect(generateExplanation).not.toHaveBeenCalled();
  });

  it("does not duplicate an active generation", async () => {
    harness.entry = {
      state: "running",
      approved: null,
      draft: null,
      issues: [],
    };
    // A non-expired claim returns no rows from the conditional expiry update.
    const response = await runExplanation(versionId, questionId, "mock");
    expect(response.status).toBe("running");
    expect(generateExplanation).not.toHaveBeenCalled();
  });

  it("rechecks policy before delivering a cache hit", async () => {
    harness.entry = cached();
    harness.startDuringRead = true;
    await expect(runExplanation(versionId, questionId, "mock")).rejects.toThrow(
      "AI_BLOCKED_DURING_MOCK",
    );
    expect(generateExplanation).not.toHaveBeenCalled();
  });

  it("quarantines newly generated legacy-shaped output even with auto-approval enabled", async () => {
    await expect(
      runExplanation(versionId, questionId, "mock"),
    ).resolves.toEqual({ status: "needs_review", code: undefined });
    expect(harness.saved).toMatchObject({ issues: ["INCOMPLETE_EXPLANATION"] });
    expect(generateExplanation).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("auto-approves newly generated complete output", async () => {
    harness.generated = {
      ...example,
      translation: "DEMO",
      analysisSteps: ["Bước DEMO"],
      testTips: ["Mẹo DEMO"],
      optionTranslations: source.options.map(({ ordinal }) => ({
        ordinal,
        translationVi: "DEMO",
      })),
    };
    await expect(
      runExplanation(versionId, questionId, "mock"),
    ).resolves.toMatchObject({
      status: "approved",
      explanation: { issues: [] },
    });
    expect(generateExplanation).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("withholds provider output if a mock starts while generation is in flight", async () => {
    harness.startDuringGeneration = true;
    await expect(runExplanation(versionId, questionId, "mock")).rejects.toThrow(
      "AI_BLOCKED_DURING_MOCK",
    );
    expect(generateExplanation).toHaveBeenCalledTimes(1);
    expect(
      harness.queries.some((sql) => sql.includes("SET state=$3,draft=$4")),
    ).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });
});
