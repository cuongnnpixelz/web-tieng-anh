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
  mergeVocabularyItems,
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

  it("renders question translation switch collapsed by default when translation exists", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ExplanationText } = await import(
      "../../src/features/reading/ai-ui"
    );
    const html = renderToStaticMarkup(
      createElement(ExplanationText, {
        content: {
          ...example,
          translation: "Ở đâu?",
          optionTranslations: [
            { ordinal: 1, translationVi: "Hướng Bắc" },
            { ordinal: 2, translationVi: "Hướng Nam" },
            { ordinal: 3, translationVi: "Hướng Đông" },
            { ordinal: 4, translationVi: "Hướng Tây" },
          ],
        },
      }),
    );
    expect(html).toContain('role="switch"');
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain("Dịch câu hỏi");
    expect(html).not.toContain("Ở đâu?");
    expect(html).not.toContain("Hướng Bắc");
  });

  it("renders DauTOEIC-style Paraphrase pill box and strips duplicate prefix", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ExplanationText } = await import(
      "../../src/features/reading/ai-ui"
    );
    const html = renderToStaticMarkup(
      createElement(ExplanationText, {
        content: {
          ...example,
          paraphrase:
            'Paraphrase: "log in from any device" (đăng nhập từ bất kỳ thiết bị nào) ~ "Log in with a secure code" (đăng nhập bằng mã bảo mật)',
        },
      }),
    );
    expect(html).toContain("ai-paraphrase-box");
    expect(html).toContain('<span class="ai-paraphrase-badge">Paraphrase:</span>');
    expect(html).not.toContain("Paraphrase: Paraphrase:");
    expect(html).toContain("log in from any device");
  });

  it("matches non-breaking hyphens, multi-cell table rows, sibling blockIds, Part 6 blank quotes, and omits passageTranslations from INCOMPLETE_EXPLANATION", () => {
    const richSource: AiSource = {
      ...source,
      passages: [
        {
          id: "p1",
          blocks: [
            { id: "b1", kind: "text", text: "It may just need a tune-up." },
            { id: "b2", kind: "text", text: "Please avoid using sharp objects." },
            {
              id: "tasks",
              kind: "table",
              headers: ["Client", "Venue", "Items"],
              rows: [
                ["Longview Accounting", "Kenbridge Hotel", "Napkins, tablecloths"],
                ["North Corp", "City Hall", "Chairs"],
              ],
            },
          ],
        },
      ],
    };

    // 1. Non-breaking hyphen U+2011 matches ASCII hyphen
    const hyphen = verifyExplanation(richSource, {
      ...example,
      evidence: [
        { passageId: "p1", blockId: "b1", quote: "It may just need a tune\u2011up." },
      ],
    });
    expect(hyphen.issues).toEqual([]);
    expect(hyphen.evidenceOffsets).toHaveLength(1);

    // 2. Multi-cell CSV table row quote matches individual cells in that row
    const tableRow = verifyExplanation(richSource, {
      ...example,
      evidence: [
        {
          passageId: "p1",
          blockId: "tasks",
          quote: '"Longview Accounting","Kenbridge Hotel","Napkins, tablecloths"',
        },
      ],
    });
    expect(tableRow.issues).toEqual([]);
    expect(tableRow.evidenceOffsets).toHaveLength(3);

    // 3. Wrong blockId auto-resolves uniquely to sibling block b2
    const sibling = verifyExplanation(richSource, {
      ...example,
      evidence: [
        {
          passageId: "p1",
          blockId: "wrong-id",
          quote: "Please avoid using sharp objects.",
        },
      ],
    });
    expect(sibling.issues).toEqual([]);
    expect(sibling.evidenceOffsets[0].blockId).toBe("b2");

    // 4. Part 6 blank-* quote is ignored cleanly instead of INVALID_EVIDENCE
    const part6Source: AiSource = {
      ...source,
      part: 6,
      passages: [
        {
          id: "p6",
          blocks: [
            { id: "blank-132", kind: "blank", questionId: "q1", inlineLabel: 132 },
          ],
        },
      ],
    };
    const p6 = verifyExplanation(part6Source, {
      ...example,
      evidence: [
        { passageId: "p6", blockId: "blank-132", quote: "The plan must be active." },
      ],
    });
    expect(p6.issues).toEqual([]);

    // 5. Legacy/cached verification (default requireCompleteness=false) accepts valid explanation without passageTranslations
    const completeWithoutPt = verifyExplanation(richSource, {
      ...example,
      translation: "Ở đâu?",
      analysisSteps: ["Bước 1"],
      testTips: ["Mẹo 1"],
      optionTranslations: [
        { ordinal: 1, translationVi: "A" },
        { ordinal: 2, translationVi: "B" },
        { ordinal: 3, translationVi: "C" },
        { ordinal: 4, translationVi: "D" },
      ],
      evidence: [
        { passageId: "p1", blockId: "b1", quote: "It may just need a tune-up." },
      ],
    });
    expect(completeWithoutPt.issues).toEqual([]);
  });

  it("merges shared group vocabulary case-insensitively and keeps the richest metadata", () => {
    const merged = mergeVocabularyItems([
      [
        { term: "Invoice", meaningVi: "hóa đơn" },
        { term: "remit", meaningVi: "", ipa: "/rɪˈmɪt/" },
        { term: "due date", meaningVi: "ngày đến hạn", partOfSpeech: "phr" },
      ],
      [
        {
          term: " invoice ",
          meaningVi: "hóa đơn thanh toán",
          partOfSpeech: "n",
          ipa: "/ˈɪnvɔɪs/",
          cefrLevel: "B2",
        },
        {
          term: "REMIT",
          meaningVi: "thanh toán",
          partOfSpeech: "v",
          cefrLevel: "C1",
        },
        { term: "   ", meaningVi: "bỏ qua", partOfSpeech: "n" },
      ],
    ]);
    expect(merged).toHaveLength(3);
    expect(merged[0]).toEqual({
      term: "Invoice",
      meaningVi: "hóa đơn",
      partOfSpeech: "n",
      ipa: "/ˈɪnvɔɪs/",
      cefrLevel: "B2",
    });
    expect(merged[1]).toEqual({
      term: "remit",
      meaningVi: "thanh toán",
      partOfSpeech: "v",
      ipa: "/rɪˈmɪt/",
      cefrLevel: "C1",
    });
    expect(merged[2]).toEqual({
      term: "due date",
      meaningVi: "ngày đến hạn",
      partOfSpeech: "phr",
    });
  });

  it("keeps cached legacy vocabulary valid and accepts enriched profile metadata", () => {
    const legacy = verifyExplanation(source, {
      ...example,
      vocabulary: [{ term: "invoice", meaningVi: "hóa đơn" }],
    });
    expect(legacy.issues).toEqual([]);
    expect(legacy.content.vocabulary[0]).toEqual({
      term: "invoice",
      meaningVi: "hóa đơn",
    });

    const enriched = verifyExplanation(source, {
      ...example,
      vocabulary: [
        {
          term: "invoice",
          meaningVi: "hóa đơn",
          partOfSpeech: "n",
          ipa: "/ˈɪnvɔɪs/",
          cefrLevel: "B2",
        },
      ],
    });
    expect(enriched.issues).toEqual([]);
    expect(enriched.content.vocabulary[0]).toMatchObject({
      term: "invoice",
      partOfSpeech: "n",
      ipa: "/ˈɪnvɔɪs/",
      cefrLevel: "B2",
    });

    expect(() =>
      verifyExplanation(source, {
        ...example,
        vocabulary: [
          { term: "invoice", meaningVi: "hóa đơn", unknown: "x" },
        ],
      }),
    ).toThrow("INVALID_JSON");
  });

  it("renders the recommended vocabulary card for Part 5 and keeps the compact list for Part 7", async () => {
    const { createElement } = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { ExplanationText } = await import(
      "../../src/features/reading/ai-ui"
    );
    const vocabulary = [
      {
        term: "invoice",
        meaningVi: "hóa đơn",
        partOfSpeech: "n",
        ipa: "/ˈɪnvɔɪs/",
        cefrLevel: "B2",
      },
      {
        term: "remit",
        meaningVi: "thanh toán",
        partOfSpeech: "v",
        ipa: "/rɪˈmɪt/",
        cefrLevel: "C1",
      },
    ];
    const dictionaryScope = {
      scope: "result" as const,
      id: "result-id",
      position: 87,
    };
    const part5 = renderToStaticMarkup(
      createElement(ExplanationText, {
        content: { ...example, vocabulary },
        part: 5,
        dictionaryScope,
      }),
    );
    expect(part5).toContain("ai-vocab-card");
    expect(part5).toContain("Từ vựng nên học");
    expect(part5).toContain("2 từ");
    expect(part5).toContain("+ Thêm tất cả (2)");
    expect(part5).toContain("Chi tiết");
    expect(part5).toContain("invoice");
    expect(part5).toContain("hóa đơn");
    expect(part5).toContain("B2");
    expect(part5).toContain("role=\"switch\"");
    expect(part5).toContain('aria-checked="true"');
    expect(part5).not.toContain("ai-vocabulary-list");

    const part7 = renderToStaticMarkup(
      createElement(ExplanationText, {
        content: { ...example, vocabulary },
        part: 7,
        dictionaryScope,
      }),
    );
    expect(part7).toContain("ai-vocabulary-list");
    expect(part7).toContain("invoice");
    expect(part7).not.toContain("ai-vocab-card");
  });
});
