import type { TextSpan } from "@/features/imports/content-contract";
import type { ExamPassage, ExamQuestion } from "./contract";
import type { Evidence } from "./result-contract";
import type { VerifiedExplanation } from "./ai-content";
import { readingNumber } from "./question-number";

export type EvidenceQuestion = {
  number: number;
  color: number;
  questionId?: string;
};
export type PassageEvidence = Evidence & { question?: EvidenceQuestion };

export function questionEvidence(
  questions: ExamQuestion[],
  visibleRefs: (question: ExamQuestion) => Evidence[],
): PassageEvidence[] {
  return [...questions]
    .sort((a, b) => a.position - b.position)
    .flatMap((question, index) => {
      const refs = visibleRefs(question);
      if (question.part !== 6 && question.part !== 7) return refs;
      const label = {
        number: readingNumber(question.ordinal),
        color: index % 5,
        questionId: question.id,
      };
      return refs.map((ref) => ({ ...ref, question: label }));
    });
}

export const aiEvidenceId = (position: number, index: number) =>
  `ai-${position}-${index}`;
export function aiEvidence(
  value: VerifiedExplanation,
  versionId: string,
  position: number,
): Evidence[] {
  return value.issues.length
    ? []
    : value.evidenceOffsets.map((ref, index) => ({
        ...ref,
        id: aiEvidenceId(position, index),
        versionId,
        needsReview: false,
      }));
}

export function blockTextFields(
  block: ExamPassage["blocks"][number] | { kind: string; text?: string; caption?: string; headers?: string[]; rows?: string[][]; ocrOverlay?: { spans?: { id: string; text: string }[] } },
): { field: string; text: string }[] {
  if (block.kind === "text" && typeof block.text === "string")
    return [{ field: "", text: block.text }];
  if (block.kind === "table") {
    const fields: { field: string; text: string }[] = [];
    if (block.caption)
      fields.push({ field: "table:caption", text: block.caption });
    block.headers?.forEach((text, column) =>
      fields.push({ field: `table:header:${column}`, text }),
    );
    block.rows?.forEach((row, index) =>
      row.forEach((text, column) =>
        fields.push({ field: `table:${index}:${column}`, text }),
      ),
    );
    return fields;
  }
  if (block.kind === "image" && block.ocrOverlay?.spans?.length) {
    return block.ocrOverlay.spans.map((span) => ({
      field: `ocr:${span.id}`,
      text: span.text,
    }));
  }
  return [];
}

export function resolveBlockFieldText(
  block: Parameters<typeof blockTextFields>[0] | undefined,
  field?: string,
): string | null {
  if (!block) return null;
  if (block.kind === "text") return field ? null : (block.text ?? null);
  if (!field) return null;
  const hit = blockTextFields(block).find((entry) => entry.field === field);
  return hit ? hit.text : null;
}

export function evidenceFor<T extends Evidence>(
  passages: ExamPassage[],
  refs: T[],
  versionId: string,
) {
  const texts = new Map<string, number>();
  for (const passage of passages) {
    for (const block of passage.blocks) {
      const prefix = passage.id + "/" + block.id + "/";
      for (const entry of blockTextFields(block)) {
        texts.set(
          prefix + entry.field,
          Array.from(entry.text.normalize("NFC")).length,
        );
      }
    }
  }
  const valid = refs.filter((ref) => {
    const length = texts.get(
      ref.passageId + "/" + ref.blockId + "/" + (ref.field ?? ""),
    );
    return (
      !ref.needsReview &&
      ref.versionId === versionId &&
      length !== undefined &&
      Number.isInteger(ref.start) &&
      Number.isInteger(ref.end) &&
      ref.start >= 0 &&
      ref.start < ref.end &&
      ref.end <= length
    );
  });
  return { valid, invalidCount: refs.length - valid.length };
}

export function markedText(
  text: string,
  refs: Evidence[],
  spans: TextSpan[] = [],
) {
  const codePoints = Array.from(text.normalize("NFC"));
  const boundaries = [
    ...new Set([
      0,
      codePoints.length,
      ...refs.flatMap(({ start, end }) => [start, end]),
      ...spans.flatMap(({ start, end }) => [
        Math.max(0, Math.min(codePoints.length, start)),
        Math.max(0, Math.min(codePoints.length, end)),
      ]),
    ]),
  ].sort((a, b) => a - b);
  return boundaries.slice(1).map((end, index) => {
    const start = boundaries[index];
    const activeSpans = spans.filter(
      (span) => span.start <= start && span.end >= end,
    );
    return {
      start,
      text: codePoints.slice(start, end).join(""),
      ids: refs
        .filter((ref) => ref.start <= start && ref.end >= end)
        .map((ref) => ref.id),
      bold: activeSpans.some((span) => span.bold),
      italic: activeSpans.some((span) => span.italic),
      underline: activeSpans.some((span) => span.underline),
    };
  });
}
