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
};

export type VerifiedExplanation = {
  content: AiExplanation;
  evidenceOffsets: {
    passageId: string;
    blockId: string;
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
export const explanationSchema = object({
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

const validate = new Ajv().compile<AiExplanation>(explanationSchema);

export function verifyExplanation(
  source: AiSource,
  input: unknown,
): VerifiedExplanation {
  if (
    !validate(input) ||
    !input.explanation.trim() ||
    JSON.stringify(input).length > 32000
  )
    throw new Error("INVALID_JSON");
  const issues: string[] = [];
  if (input.suggestedAnswer !== source.correctOption)
    issues.push("ANSWER_MISMATCH");
  if (
    new Set(input.optionExplanations.map(({ ordinal }) => ordinal)).size !== 4
  )
    issues.push("INVALID_OPTIONS");
  const evidenceOffsets: VerifiedExplanation["evidenceOffsets"] = [];
  for (const { passageId, blockId, quote } of input.evidence) {
    const block = source.passages
      .find((p) => p.id === passageId)
      ?.blocks.find((b) => b.id === blockId);
    const normalized = quote.normalize("NFC");
    const text = block?.kind === "text" ? block.text.normalize("NFC") : "";
    const offset = normalized.trim() ? text.indexOf(normalized) : -1;
    if (offset < 0 || text.indexOf(normalized, offset + 1) >= 0) {
      issues.push("INVALID_EVIDENCE");
      continue;
    }
    const start = Array.from(text.slice(0, offset)).length;
    evidenceOffsets.push({
      passageId,
      blockId,
      start,
      end: start + Array.from(normalized).length,
    });
  }
  if (source.part === 7 && !evidenceOffsets.length)
    issues.push("MISSING_EVIDENCE");
  return { content: input, evidenceOffsets, issues: [...new Set(issues)] };
}
