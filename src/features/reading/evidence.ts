import type { TextSpan } from "@/features/imports/content-contract";
import type { ExamPassage } from "./contract";
import type { Evidence } from "./result-contract";
import type { VerifiedExplanation } from "./ai-content";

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

export function evidenceFor(
  passages: ExamPassage[],
  refs: Evidence[],
  versionId: string,
) {
  const texts = new Map<string, number>();
  for (const passage of passages) {
    for (const block of passage.blocks) {
      if (block.kind === "text")
        texts.set(
          passage.id + "/" + block.id + "/",
          Array.from(block.text.normalize("NFC")).length,
        );
      if (block.kind === "table") {
        const prefix = passage.id + "/" + block.id + "/";
        if (block.caption)
          texts.set(
            prefix + "table:caption",
            Array.from(block.caption.normalize("NFC")).length,
          );
        block.headers.forEach((text, column) =>
          texts.set(
            prefix + `table:header:${column}`,
            Array.from(text.normalize("NFC")).length,
          ),
        );
        block.rows.forEach((row, index) =>
          row.forEach((text, column) =>
            texts.set(
              prefix + `table:${index}:${column}`,
              Array.from(text.normalize("NFC")).length,
            ),
          ),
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
