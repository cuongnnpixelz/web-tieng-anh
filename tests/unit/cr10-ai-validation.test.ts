import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  verifyExplanation,
  type AiExplanation,
  type AiSource,
} from "@/features/reading/ai-content";
import {
  explanationPrompt,
  generateExplanation,
  providerConfig,
} from "@/features/reading/ai-providers";

const source: AiSource = {
  versionId: "DEMO-version",
  questionId: "DEMO-question",
  part: 7,
  prompt: "DEMO: Where is the meeting?",
  correctOption: 2,
  options: [1, 2, 3, 4].map((ordinal) => ({
    ordinal: ordinal as 1 | 2 | 3 | 4,
    body: `DEMO ${ordinal}`,
  })),
  passages: [
    {
      id: "passage",
      blocks: [{ id: "text", kind: "text", text: "DEMO: Meet in Room B." }],
    },
  ],
};
const explanation = (): AiExplanation => ({
  questionType: "DEMO",
  explanation: "Dẫn chứng tự viết.",
  optionExplanations: source.options.map(({ ordinal }) => ({
    ordinal,
    text: "Giải thích thử.",
  })),
  suggestedAnswer: 2,
  verificationStatus: "proposed",
  grammar: "",
  translation: "",
  vocabulary: [],
  evidence: [{ passageId: "passage", blockId: "text", quote: "Room B" }],
  paraphrase: "",
});

describe("CR10 AI structured output boundary", () => {
  const complete = (): AiExplanation => ({
    ...explanation(),
    translation: "Bản dịch câu hỏi DEMO.",
    analysisSteps: ["Đọc dẫn chứng."],
    testTips: ["Đối chiếu thông tin."],
    optionTranslations: source.options.map(({ ordinal }) => ({
      ordinal,
      translationVi: "Phương án DEMO.",
    })),
    passageTranslations: source.passages.map(({ id }) => ({
      passageId: id,
      translationVi: "Đoạn văn DEMO.",
    })),
  });
  it("requires new-generation completeness while accepting the same legacy cache", () => {
    const legacy = explanation();
    expect(verifyExplanation(source, legacy).issues).toEqual([]);
    expect(
      verifyExplanation(source, legacy, { requireCompleteness: true }).issues,
    ).toContain("INCOMPLETE_EXPLANATION");
    expect(
      verifyExplanation(source, complete(), { requireCompleteness: true })
        .issues,
    ).toEqual([]);
  });
  it.each([
    "analysisSteps",
    "testTips",
    "optionTranslations",
    "passageTranslations",
  ] as const)("withholds new output missing %s", (field) => {
    const input = complete();
    delete input[field];
    expect(
      verifyExplanation(source, input, { requireCompleteness: true }).issues,
    ).toContain("INCOMPLETE_EXPLANATION");
  });
  it("requires translations for every Part 6/7 source passage but none for Part 5", () => {
    const multi = {
      ...source,
      part: 6 as const,
      passages: [...source.passages, { ...source.passages[0], id: "second" }],
    };
    expect(
      verifyExplanation(multi, complete(), { requireCompleteness: true })
        .issues,
    ).toContain("INCOMPLETE_EXPLANATION");
    expect(
      verifyExplanation(
        multi,
        {
          ...complete(),
          passageTranslations: [
            { passageId: "passage", translationVi: "DEMO" },
            { passageId: "second", translationVi: "DEMO" },
          ],
        },
        { requireCompleteness: true },
      ).issues,
    ).toEqual([]);
    const input = complete();
    delete input.passageTranslations;
    input.evidence = [];
    expect(
      verifyExplanation({ ...source, part: 5, passages: [] }, input, {
        requireCompleteness: true,
      }).issues,
    ).toEqual([]);
  });
  it("withholds empty new steps, tips and question translations", () => {
    for (const change of [
      { analysisSteps: [] },
      { testTips: [] },
      { translation: " \t " },
    ])
      expect(
        verifyExplanation(
          source,
          { ...complete(), ...change },
          { requireCompleteness: true },
        ).issues,
      ).toContain("INCOMPLETE_EXPLANATION");
  });
  it.each([5, 6, 7] as const)(
    "generates a structurally complete Part %i mock without network access",
    async (part) => {
      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockRejectedValue(new Error("NETWORK_FORBIDDEN_IN_TEST"));
      try {
        const input = {
          ...source,
          part,
          ...(part === 5 ? { passages: [] } : {}),
        };
        const generated = await generateExplanation(
          providerConfig("mock"),
          input,
          explanationPrompt(input),
        );
        expect(
          verifyExplanation(input, JSON.parse(generated.text), {
            requireCompleteness: true,
          }).issues,
        ).toEqual([]);
        expect(fetch).not.toHaveBeenCalled();
      } finally {
        fetch.mockRestore();
      }
    },
  );
  const tableSource: AiSource = {
    ...source,
    passages: [
      {
        id: "passage",
        blocks: [
          {
            id: "table",
            kind: "table",
            caption: "DEMO schedule",
            headers: ["Office", "Location"],
            rows: [
              ["North", "📚 Cafe\u0301 Room B"],
              ["South", "Room C"],
            ],
          },
        ],
      },
    ],
  };
  const tableExplanation = (quote: string): AiExplanation => ({
    ...explanation(),
    evidence: [{ passageId: "passage", blockId: "table", quote }],
  });
  it("validates table evidence with canonical cell fields and NFC code-point offsets", () => {
    expect(
      verifyExplanation(tableSource, tableExplanation("Café Room B")),
    ).toMatchObject({
      issues: [],
      evidenceOffsets: [
        {
          passageId: "passage",
          blockId: "table",
          field: "table:0:1",
          start: 2,
          end: 13,
        },
      ],
    });
  });
  it.each([
    ["Office", "table:header:0"],
    ["DEMO schedule", "table:caption"],
  ])("validates the %s table field", (quote, field) => {
    expect(
      verifyExplanation(tableSource, tableExplanation(quote)),
    ).toMatchObject({
      issues: [],
      evidenceOffsets: [{ field, start: 0, end: Array.from(quote).length }],
    });
  });
  it("rejects table evidence that repeats across cells or crosses a cell boundary", () => {
    expect(
      verifyExplanation(tableSource, tableExplanation("Room")).issues,
    ).toContain("INVALID_EVIDENCE");
    expect(
      verifyExplanation(tableSource, tableExplanation("North 📚")).issues,
    ).toContain("INVALID_EVIDENCE");
  });
  it("accepts old cached payloads and validated optional CR10 enrichments", () => {
    expect(verifyExplanation(source, explanation()).issues).toEqual([]);
    const input = {
      ...explanation(),
      analysisSteps: ["Đọc câu hỏi.", "Đối chiếu dẫn chứng."],
      testTips: ["Tìm vị trí trong đoạn văn."],
      optionTranslations: source.options.map(({ ordinal }) => ({
        ordinal,
        translationVi: "Phương án thử.",
      })),
      passageTranslations: [
        { passageId: "passage", translationVi: "DEMO: Họp ở phòng B." },
      ],
    };
    expect(verifyExplanation(source, input)).toMatchObject({
      content: input,
      issues: [],
    });
  });
  it("quarantines duplicate or foreign passage translations", () => {
    expect(
      verifyExplanation(source, {
        ...explanation(),
        passageTranslations: [{ passageId: "foreign", translationVi: "DEMO" }],
      }).issues,
    ).toContain("INVALID_PASSAGE_TRANSLATIONS");
    expect(
      verifyExplanation(source, {
        ...explanation(),
        passageTranslations: [0, 1].map(() => ({
          passageId: "passage",
          translationVi: "DEMO",
        })),
      }).issues,
    ).toContain("INVALID_PASSAGE_TRANSLATIONS");
  });
  it("quarantines duplicate option translations and blank steps", () => {
    expect(
      verifyExplanation(source, {
        ...explanation(),
        optionTranslations: [0, 1, 2, 3].map(() => ({
          ordinal: 1,
          translationVi: "DEMO",
        })),
      }).issues,
    ).toContain("INVALID_OPTIONS");
    expect(
      verifyExplanation(source, { ...explanation(), analysisSteps: ["  "] })
        .issues,
    ).toContain("INVALID_ENRICHMENT");
  });
  it("requires structured translation fields and bounds optional enrichments", () => {
    expect(() =>
      verifyExplanation(source, {
        ...explanation(),
        optionTranslations: [{ ordinal: 1, translationVi: "DEMO" }],
      }),
    ).toThrow("INVALID_JSON");
    expect(() =>
      verifyExplanation(source, {
        ...explanation(),
        testTips: Array(9).fill("DEMO"),
      }),
    ).toThrow("INVALID_JSON");
  });
  it("grounds the provider prompt in the imported key and requests optional enrichments", () => {
    const prompt = explanationPrompt(source);
    expect(prompt).toContain("correctOption là khóa đáp án chuẩn đã nhập");
    for (const field of [
      "analysisSteps",
      "testTips",
      "optionTranslations",
      "passageTranslations",
    ])
      expect(prompt).toContain(field);
  });
  it("quarantines whitespace-only option analyses", () => {
    const input = explanation();
    input.optionExplanations[2].text = " \n\t ";
    expect(verifyExplanation(source, input).issues).toContain(
      "INVALID_OPTIONS",
    );
  });
  it("rejects injected scoring fields outside the structured schema", () => {
    expect(() =>
      verifyExplanation(source, {
        ...explanation(),
        correctOption: 4,
        score: 495,
      }),
    ).toThrow("INVALID_JSON");
  });
  it("does not let a disagreeing AI answer alter the imported key", () => {
    const input = explanation();
    input.suggestedAnswer = 4;
    expect(verifyExplanation(source, input).issues).toContain(
      "ANSWER_MISMATCH",
    );
    expect(source.correctOption).toBe(2);
  });
  it("quarantines ambiguous evidence rather than inventing offsets", () => {
    const repeated = {
      ...source,
      passages: [
        {
          id: "passage",
          blocks: [
            { id: "text", kind: "text" as const, text: "Room B and Room B" },
          ],
        },
      ],
    };
    expect(verifyExplanation(repeated, explanation())).toMatchObject({
      issues: ["INVALID_EVIDENCE", "MISSING_EVIDENCE"],
      evidenceOffsets: [],
    });
  });

  it("allows omitting passageTranslations when coveredPassageIds already covers the passage", () => {
    const input = complete();
    input.passageTranslations = [];
    expect(
      verifyExplanation(source, input, {
        requireCompleteness: true,
        coveredPassageIds: new Set(["passage"]),
      }).issues,
    ).toEqual([]);
    expect(
      explanationPrompt(source, { skipPassageTranslationIds: ["passage"] }),
    ).toContain("đặt passageTranslations là []");
  });
});
