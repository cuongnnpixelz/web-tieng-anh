import Ajv from "ajv";
import type { Block, Part } from "@/features/imports/content-contract";
import type { Option } from "./contract";

export type AiSource = {
  versionId: string;
  questionId: string;
  part: Part;
  prompt: string;
  options: { ordinal: Option; body: string }[];
  correctOption: Option;
  passages: { id: string; title?: string | null; blocks: Block[] }[];
};

export type AiExplanation = {
  questionType: string;
  explanation: string;
  optionExplanations: { ordinal: Option; text: string }[];
  grammar: string;
  translation: string;
  vocabulary: { term: string; meaningVi: string }[];
  evidence: { passageId: string; blockId: string; quote: string }[];
  paraphrase: string;
  suggestedAnswer: Option;
  verificationStatus: "proposed";
  analysisSteps?: string[];
  testTips?: string[];
  optionTranslations?: { ordinal: Option; translationVi: string }[];
  passageTranslations?: { passageId: string; translationVi: string }[];
};

export type VerifiedExplanation = {
  content: AiExplanation;
  evidenceOffsets: {
    passageId: string;
    blockId: string;
    field?: string;
    start: number;
    end: number;
  }[];
  issues: string[];
};

const str = { type: "string" };
const option = { type: "integer", minimum: 1, maximum: 4 };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const coreExplanationSchema = object({
  questionType: str,
  explanation: { ...str, minLength: 1 },
  optionExplanations: {
    type: "array",
    minItems: 4,
    maxItems: 4,
    items: object({ ordinal: option, text: str }),
  },
  grammar: str,
  translation: str,
  vocabulary: {
    type: "array",
    maxItems: 20,
    items: object({ term: str, meaningVi: str }),
  },
  evidence: {
    type: "array",
    maxItems: 12,
    items: object({
      passageId: str,
      blockId: str,
      quote: { ...str, minLength: 1 },
    }),
  },
  paraphrase: str,
  suggestedAnswer: option,
  verificationStatus: { type: "string", enum: ["proposed"] },
});

// Optional enrichments preserve the existing cache contract. A valid older
// explanation must remain usable without another provider request.
export const explanationSchema = {
  ...coreExplanationSchema,
  properties: {
    ...coreExplanationSchema.properties,
    analysisSteps: {
      type: "array",
      maxItems: 12,
      items: { ...str, minLength: 1 },
    },
    testTips: { type: "array", maxItems: 8, items: { ...str, minLength: 1 } },
    optionTranslations: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: object({
        ordinal: option,
        translationVi: { ...str, minLength: 1 },
      }),
    },
    passageTranslations: {
      type: "array",
      maxItems: 3,
      items: object({
        passageId: str,
        translationVi: { ...str, minLength: 1 },
      }),
    },
  },
};

const validate = new Ajv().compile<AiExplanation>(explanationSchema);

export function verifyExplanation(
  source: AiSource,
  input: unknown,
  { requireCompleteness = false }: { requireCompleteness?: boolean } = {},
): VerifiedExplanation {
  if (
    !validate(input) ||
    !input.explanation.trim() ||
    JSON.stringify(input).length > 32000
  )
    throw new Error("INVALID_JSON");
  const issues: string[] = [];
  // New provider output must supply the requested learning content. Cached
  // legacy payloads use the default structural/canonical checks only.
  if (
    requireCompleteness &&
    (!input.analysisSteps?.length ||
      !input.testTips?.length ||
      !input.optionTranslations ||
      !input.translation.trim() ||
      !input.questionType.trim() ||
      (source.part !== 5 &&
        (!source.passages.length ||
          source.passages.some(
            (passage) =>
              !input.passageTranslations?.some(
                (translation) => translation.passageId === passage.id,
              ),
          ))))
  )
    issues.push("INCOMPLETE_EXPLANATION");
  if (input.suggestedAnswer !== source.correctOption)
    issues.push("ANSWER_MISMATCH");
  if (
    new Set(input.optionExplanations.map(({ ordinal }) => ordinal)).size !==
      4 ||
    input.optionExplanations.some(({ text }) => !text.trim())
  )
    issues.push("INVALID_OPTIONS");
  if (
    input.optionTranslations &&
    (new Set(input.optionTranslations.map(({ ordinal }) => ordinal)).size !==
      4 ||
      input.optionTranslations.some(
        ({ translationVi }) => !translationVi.trim(),
      ))
  )
    issues.push("INVALID_OPTIONS");
  if (
    input.passageTranslations &&
    (new Set(input.passageTranslations.map(({ passageId }) => passageId))
      .size !== input.passageTranslations.length ||
      input.passageTranslations.some(
        ({ passageId, translationVi }) =>
          !translationVi.trim() ||
          !source.passages.some((passage) => passage.id === passageId),
      ))
  )
    issues.push("INVALID_PASSAGE_TRANSLATIONS");
  if (
    [...(input.analysisSteps ?? []), ...(input.testTips ?? [])].some(
      (text) => !text.trim(),
    )
  )
    issues.push("INVALID_ENRICHMENT");
  const evidenceOffsets: VerifiedExplanation["evidenceOffsets"] = [];
  for (const { passageId, blockId, quote } of input.evidence) {
    const block = source.passages
      .find((p) => p.id === passageId)
      ?.blocks.find((b) => b.id === blockId);
    const normalized = quote.normalize("NFC");
    const fields: { text: string; field?: string }[] =
      block?.kind === "text"
        ? [{ text: block.text }]
        : block?.kind === "table"
          ? [
              ...(block.caption
                ? [{ text: block.caption, field: "table:caption" }]
                : []),
              ...block.headers.map((text, column) => ({
                text,
                field: `table:header:${column}`,
              })),
              ...block.rows.flatMap((row, index) =>
                row.map((text, column) => ({
                  text,
                  field: `table:${index}:${column}`,
                })),
              ),
            ]
          : [];
    const matches = fields.flatMap(({ text: raw, field }) => {
      const text = raw.normalize("NFC");
      const offset = normalized.trim() ? text.indexOf(normalized) : -1;
      if (offset < 0) return [];
      const match = { text, field, offset };
      // Repetition within a cell is as ambiguous as repetition across cells.
      return text.indexOf(normalized, offset + 1) < 0
        ? [match]
        : [match, match];
    });
    if (matches.length !== 1) {
      issues.push("INVALID_EVIDENCE");
      continue;
    }
    const { text, field, offset } = matches[0];
    const start = Array.from(text.slice(0, offset)).length;
    evidenceOffsets.push({
      passageId,
      blockId,
      ...(field ? { field } : {}),
      start,
      end: start + Array.from(normalized).length,
    });
  }
  if (source.part === 7 && !evidenceOffsets.length)
    issues.push("MISSING_EVIDENCE");
  return { content: input, evidenceOffsets, issues: [...new Set(issues)] };
}
