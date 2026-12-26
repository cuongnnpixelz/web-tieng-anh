import Ajv from "ajv";
import type { Block, Part } from "@/features/imports/content-contract";
import type { Option } from "./contract";
import { blockTextFields } from "./evidence";
import type { AiVocabularyItem } from "./ai-vocabulary";

export {
  mergeVocabularyItems,
  vocabularyTermKey,
  type AiVocabularyItem,
} from "./ai-vocabulary";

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
  vocabulary: AiVocabularyItem[];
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
    // Metadata enrichment is optional so cached legacy explanations
    // ({ term, meaningVi }) stay valid without another provider request.
    items: {
      type: "object",
      properties: {
        term: str,
        meaningVi: str,
        partOfSpeech: str,
        ipa: str,
        cefrLevel: str,
      },
      required: ["term", "meaningVi"],
      additionalProperties: false,
    },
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

type EvidenceMatch = {
  field?: string;
  start: number;
  end: number;
};

function normalizePunctuationChar(ch: string) {
  if (ch === "“" || ch === "”" || ch === "„" || ch === "‟") return '"';
  if (ch === "‘" || ch === "’" || ch === "‚" || ch === "‛") return "'";
  if (
    ch === "\u2010" ||
    ch === "\u2011" ||
    ch === "\u2012" ||
    ch === "\u2013" ||
    ch === "\u2014" ||
    ch === "\u2015" ||
    ch === "\u2212"
  )
    return "-";
  return ch;
}

const INVISIBLE_CHAR_RE = /[\u00AD\u200B-\u200D\uFEFF]/;

function findNormalizedMatch(
  rawText: string,
  normalizedQuote: string,
  field?: string,
): EvidenceMatch[] {
  const text = rawText.normalize("NFC");
  if (!normalizedQuote.trim()) return [];
  const exactOffset = text.indexOf(normalizedQuote);
  if (exactOffset >= 0) {
    const start = Array.from(text.slice(0, exactOffset)).length;
    const match = {
      field,
      start,
      end: start + Array.from(normalizedQuote).length,
    };
    return text.indexOf(normalizedQuote, exactOffset + 1) < 0
      ? [match]
      : [match, match];
  }
  const collapsedQuote = Array.from(
    normalizedQuote
      .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, "")
      .replace(/[\s\u00A0\u202F]+/g, " ")
      .trim(),
  )
    .map(normalizePunctuationChar)
    .join("");
  if (!collapsedQuote) return [];
  let collapsed = "";
  const origStarts: number[] = [];
  const origEnds: number[] = [];
  let inWhitespace = false;
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i)!;
    const width = cp > 0xffff ? 2 : 1;
    const ch = text.slice(i, i + width);
    if (INVISIBLE_CHAR_RE.test(ch)) {
      i += width;
      continue;
    }
    if (/[\s\u00A0\u202F]/.test(ch)) {
      if (collapsed.length > 0) {
        if (!inWhitespace) {
          collapsed += " ";
          origStarts.push(i);
          origEnds.push(i + width);
          inWhitespace = true;
        } else {
          origEnds[origEnds.length - 1] = i + width;
        }
      }
    } else {
      collapsed += normalizePunctuationChar(ch);
      origStarts.push(i);
      origEnds.push(i + width);
      inWhitespace = false;
    }
    i += width;
  }
  const idx = collapsed.indexOf(collapsedQuote);
  if (idx < 0) {
    if (/(?:\.\.\.|…)/.test(collapsedQuote)) {
      const parts = collapsedQuote
        .split(/\s*(?:\.\.\.|…)\s*/)
        .map((part) => part.trim())
        .filter((part) => part.length >= 10);
      if (parts.length >= 2) {
        const partMatches: EvidenceMatch[] = [];
        let cursor = 0;
        for (const part of parts) {
          const pIdx = collapsed.indexOf(part, cursor);
          if (pIdx < 0 || collapsed.indexOf(part, pIdx + 1) >= 0) return [];
          const origStart = origStarts[pIdx];
          const origEnd = origEnds[pIdx + part.length - 1];
          partMatches.push({
            field,
            start: Array.from(text.slice(0, origStart)).length,
            end: Array.from(text.slice(0, origEnd)).length,
          });
          cursor = pIdx + part.length;
        }
        return partMatches;
      }
    }
    return [];
  }
  const origStart = origStarts[idx];
  const origEnd = origEnds[idx + collapsedQuote.length - 1];
  const start = Array.from(text.slice(0, origStart)).length;
  const end = Array.from(text.slice(0, origEnd)).length;
  const match = { field, start, end };
  return collapsed.indexOf(collapsedQuote, idx + 1) < 0
    ? [match]
    : [match, match];
}

function splitMultiCellQuote(quote: string): string[] {
  const trimmed = quote.trim();
  const quotedCells = [...trimmed.matchAll(/"([^"]+)"/g)].map((m) =>
    m[1].trim(),
  );
  if (quotedCells.length >= 2) return quotedCells.filter(Boolean);
  if (trimmed.includes("|")) {
    const pipeCells = trimmed
      .split("|")
      .map((s) => s.trim())
      .filter(Boolean);
    if (pipeCells.length >= 2) return pipeCells;
  }
  return [];
}

function findTableRowMatches(
  block: Block,
  normalizedQuote: string,
): EvidenceMatch[] {
  if (block.kind !== "table") return [];
  const parts = splitMultiCellQuote(normalizedQuote);
  if (parts.length < 2) return [];
  const candidateRows: { field: string; text: string }[][] = [];
  if (block.headers?.length) {
    candidateRows.push(
      block.headers.map((text, col) => ({
        field: `table:header:${col}`,
        text,
      })),
    );
  }
  block.rows?.forEach((row, rowIndex) => {
    candidateRows.push(
      row.map((text, col) => ({
        field: `table:${rowIndex}:${col}`,
        text,
      })),
    );
  });
  const matchingRows: EvidenceMatch[][] = [];
  for (const cells of candidateRows) {
    const rowMatches: EvidenceMatch[] = [];
    const usedFields = new Set<string>();
    let allMatched = true;
    for (const part of parts) {
      const hits = cells
        .filter((cell) => !usedFields.has(cell.field))
        .flatMap((cell) => findNormalizedMatch(cell.text, part, cell.field));
      if (hits.length !== 1) {
        allMatched = false;
        break;
      }
      usedFields.add(hits[0].field!);
      rowMatches.push(hits[0]);
    }
    if (allMatched && rowMatches.length >= 2) {
      matchingRows.push(rowMatches);
    }
  }
  return matchingRows.length === 1 ? matchingRows[0] : [];
}

function matchBlockEvidence(block: Block, normalizedQuote: string) {
  const fields = blockTextFields(block).map((entry) => ({
    text: entry.text,
    field: entry.field || undefined,
  }));
  const direct = fields.flatMap(({ text: raw, field }) =>
    findNormalizedMatch(raw, normalizedQuote, field),
  );
  const hasEllipsis = /(?:\.\.\.|…)/.test(normalizedQuote);
  if (direct.length && (hasEllipsis || direct.length === 1)) {
    return direct;
  }
  if (!direct.length && block.kind === "table") {
    return findTableRowMatches(block, normalizedQuote);
  }
  return [];
}

export function isSoftEvidenceOnlyIssue(issues: readonly string[]): boolean {
  return (
    issues.length > 0 &&
    issues.every(
      (issue) =>
        issue === "MISSING_EVIDENCE" ||
        issue === "INVALID_EVIDENCE" ||
        issue === "INCOMPLETE_EXPLANATION",
    )
  );
}

export function verifyExplanation(
  source: AiSource,
  input: unknown,
  {
    requireCompleteness = false,
    coveredPassageIds,
  }: {
    requireCompleteness?: boolean;
    coveredPassageIds?: ReadonlySet<string>;
  } = {},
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
              !coveredPassageIds?.has(passage.id) &&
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
    const normalized = quote.normalize("NFC");
    const targetPassage = source.passages.find((p) => p.id === passageId);
    const targetBlock = targetPassage?.blocks.find((b) => b.id === blockId);

    // 1. Try the declared passageId + blockId first.
    let resolvedPassageId = passageId;
    let resolvedBlockId = blockId;
    let matches = targetBlock ? matchBlockEvidence(targetBlock, normalized) : [];

    // 2. Fallback: search sibling blocks in the same passage, then all passages.
    if (!matches.length) {
      const searchPassages = targetPassage
        ? [targetPassage, ...source.passages.filter((p) => p.id !== passageId)]
        : source.passages;
      const candidates: {
        passageId: string;
        blockId: string;
        matches: EvidenceMatch[];
      }[] = [];
      for (const passage of searchPassages) {
        for (const block of passage.blocks) {
          if (block.kind === "blank") continue;
          const found = matchBlockEvidence(block, normalized);
          if (found.length) {
            candidates.push({
              passageId: passage.id,
              blockId: block.id,
              matches: found,
            });
          }
        }
        if (candidates.length) break;
      }
      if (candidates.length === 1) {
        resolvedPassageId = candidates[0].passageId;
        resolvedBlockId = candidates[0].blockId;
        matches = candidates[0].matches;
      }
    }

    if (!matches.length) {
      // Part 5/6 do not require passage evidence; ignore blank-* or non-passage quotes.
      if (
        source.part !== 7 &&
        (targetBlock?.kind === "blank" || blockId.startsWith("blank-"))
      ) {
        continue;
      }
      issues.push("INVALID_EVIDENCE");
      continue;
    }
    for (const { field, start, end } of matches) {
      evidenceOffsets.push({
        passageId: resolvedPassageId,
        blockId: resolvedBlockId,
        ...(field ? { field } : {}),
        start,
        end,
      });
    }
  }
  if (source.part === 7 && !evidenceOffsets.length)
    issues.push("MISSING_EVIDENCE");
  return { content: input, evidenceOffsets, issues: [...new Set(issues)] };
}
