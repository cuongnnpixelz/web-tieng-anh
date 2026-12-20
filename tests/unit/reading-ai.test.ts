import { describe, expect, it, vi } from "vitest";
import {
  explanationKey,
  isAutoApproveEnabled,
  reserveExplanationCost,
  resolveExplanationState,
} from "../../src/features/reading/ai-policy";
import {
  generateExplanation,
  groqReasoningParams,
  parseDurationSeconds,
  providerConfig,
  ProviderError,
} from "../../src/features/reading/ai-providers";

vi.mock("server-only", () => ({}));
import {
  verifyExplanation,
  type AiExplanation,
  type AiSource,
} from "../../src/features/reading/ai-content";

const source: AiSource = {
  versionId: "version",
  questionId: "question",
  part: 7,
  prompt: "Where?",
  options: [
    { ordinal: 1, body: "North" },
    { ordinal: 2, body: "South" },
    { ordinal: 3, body: "East" },
    { ordinal: 4, body: "West" },
  ],
  correctOption: 1,
  passages: [
    {
      id: "p1",
      blocks: [{ id: "block", kind: "text", text: "📚 Cafe\u0301. North." }],
    },
  ],
};
const example: AiExplanation = {
  questionType: "detail",
  explanation: "Xem dẫn chứng.",
  grammar: "",
  translation: "",
  vocabulary: [],
  paraphrase: "",
  suggestedAnswer: 1,
  verificationStatus: "proposed",
  optionExplanations: source.options.map(({ ordinal }) => ({
    ordinal,
    text: "Một phương án.",
  })),
  evidence: [{ passageId: "p1", blockId: "block", quote: "Café. North." }],
};

describe("AI explanation verification", () => {
  it("changes the cache identity for a new version, answer or passage", () => {
    const key = explanationKey(source);
    expect(explanationKey(structuredClone(source))).toBe(key);
    expect(explanationKey({ ...source, versionId: "new" })).not.toBe(key);
    expect(explanationKey({ ...source, correctOption: 2 })).not.toBe(key);
    expect(explanationKey({ ...source, passages: [] })).not.toBe(key);
  });

  it("refuses a paid reservation at zero budget and includes outstanding spend", () => {
    const config = {
      free: false,
      inputPrice: 1,
      outputPrice: 1,
      maxTokens: 1000,
    };
    expect(() => reserveExplanationCost(config, 1000, 0, 0)).toThrow("BUDGET");
    expect(() => reserveExplanationCost(config, 1000, 0.003, 0.002)).toThrow(
      "BUDGET",
    );
    expect(reserveExplanationCost({ ...config, free: true }, 1000, 0, 0)).toBe(
      0,
    );
  });

  it("reports quota after one mocked HTTP attempt", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("", { status: 429 }));
    try {
      await expect(
        generateExplanation(
          { ...providerConfig("groq"), model: "test" },
          source,
          "{}",
        ),
      ).rejects.toThrow("QUOTA");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    } finally {
      fetchMock.mockRestore();
    }
  });
  it("calculates NFC code-point offsets with an astral character before the quote", () => {
    expect(verifyExplanation(source, example)).toMatchObject({
      issues: [],
      evidenceOffsets: [{ start: 2, end: 14 }],
    });
  });

  it("flags answer disagreement and rejects a fictional quote", () => {
    expect(
      verifyExplanation(source, {
        ...example,
        suggestedAnswer: 4,
        evidence: [{ passageId: "p1", blockId: "block", quote: "Fiction" }],
      }),
    ).toMatchObject({
      issues: ["ANSWER_MISMATCH", "INVALID_EVIDENCE", "MISSING_EVIDENCE"],
      evidenceOffsets: [],
    });
  });

  it("rejects malformed responses and checks that every option is distinct", () => {
    expect(() => verifyExplanation(source, {})).toThrow("INVALID_JSON");
    expect(
      verifyExplanation(source, {
        ...example,
        optionExplanations: [0, 1, 2, 3].map(() => ({
          ordinal: 1,
          text: "Duplicate",
        })),
      }).issues,
    ).toContain("INVALID_OPTIONS");
  });

  it("auto-approves clean explanations only when AI_AUTO_APPROVE=1", () => {
    expect(isAutoApproveEnabled({ AI_AUTO_APPROVE: "1" })).toBe(true);
    expect(isAutoApproveEnabled({ AI_AUTO_APPROVE: "0" })).toBe(false);
    expect(isAutoApproveEnabled({})).toBe(false);
    expect(resolveExplanationState([], true)).toBe("approved");
    expect(resolveExplanationState([], false)).toBe("pending_review");
    expect(resolveExplanationState(["ANSWER_MISMATCH"], true)).toBe(
      "needs_review",
    );
  });

  it("parses retry-after durations and applies Groq reasoning_effort params", () => {
    expect(parseDurationSeconds("14")).toBe(14);
    expect(parseDurationSeconds("14.2s")).toBe(15);
    expect(parseDurationSeconds("1m5s")).toBe(65);
    expect(parseDurationSeconds("500ms")).toBe(1);
    expect(groqReasoningParams("qwen/qwen3.8-27b")).toEqual({
      reasoning_effort: "none",
    });
    expect(groqReasoningParams("openai/gpt-oss-120b")).toEqual({
      reasoning_effort: "low",
    });
    expect(groqReasoningParams("llama-3.3-70b-versatile")).toEqual({});
  });

  it("falls back to secondary Groq models on 429/400 and preserves retryAfterSeconds", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("", { status: 429, headers: { "retry-after": "18" } }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: JSON.stringify(example) } }],
            usage: { prompt_tokens: 100, completion_tokens: 80 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    try {
      const result = await generateExplanation(
        {
          ...providerConfig("groq"),
          key: "test-key",
          model: "qwen/qwen3.8-27b",
          models: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b"],
        },
        source,
        "{}",
      );
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(result.model).toBe("openai/gpt-oss-120b");
    } finally {
      fetchMock.mockRestore();
    }

    const quotaMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response("", { status: 429, headers: { "retry-after": "22" } }),
      )
      .mockResolvedValueOnce(
        new Response("", {
          status: 429,
          headers: { "x-ratelimit-reset-tokens": "9.4s" },
        }),
      );
    try {
      let caught: unknown;
      try {
        await generateExplanation(
          {
            ...providerConfig("groq"),
            key: "test-key",
            model: "qwen/qwen3.8-27b",
            models: ["qwen/qwen3.8-27b", "openai/gpt-oss-120b"],
          },
          source,
          "{}",
        );
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(ProviderError);
      expect((caught as ProviderError).code).toBe("QUOTA");
      expect((caught as ProviderError).retryAfterSeconds).toBe(10);
    } finally {
      quotaMock.mockRestore();
    }
  });

  it("matches evidence across curly quotes and typographic dashes", () => {
    const curlySource: AiSource = {
      ...source,
      passages: [
        {
          id: "p1",
          blocks: [
            {
              id: "block",
              kind: "text",
              text: "We’ll launch “Project Alpha” — starting Friday.",
            },
          ],
        },
      ],
    };
    const verified = verifyExplanation(curlySource, {
      ...example,
      evidence: [
        {
          passageId: "p1",
          blockId: "block",
          quote: `We'll launch "Project Alpha" - starting Friday.`,
        },
      ],
    });
    expect(verified.issues).toEqual([]);
    expect(verified.evidenceOffsets).toHaveLength(1);
  });

  it("matches ordered verbatim fragments when an AI quote joins sentences with ellipsis", () => {
    const longSource: AiSource = {
      ...source,
      passages: [
        {
          id: "p1",
          blocks: [
            {
              id: "block",
              kind: "text",
              text: "Tillford Press announced the launch of its new imprint. It plans to expand quickly and will also publish calendars and greeting cards.",
            },
          ],
        },
      ],
    };
    const verified = verifyExplanation(longSource, {
      ...example,
      evidence: [
        {
          passageId: "p1",
          blockId: "block",
          quote:
            "Tillford Press announced the launch ... will also publish calendars and greeting cards.",
        },
      ],
    });
    expect(verified.issues).toEqual([]);
    expect(verified.evidenceOffsets).toHaveLength(2);
  });
});
