import type { ExamPassage } from "./contract";
import type { Evidence } from "./result-contract";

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
          passage.id + "/" + block.id,
          Array.from(block.text.normalize("NFC")).length,
        );
    }
  }
  const valid = refs.filter((ref) => {
    const length = texts.get(ref.passageId + "/" + ref.blockId);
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

export function markedText(text: string, refs: Evidence[]) {
  const codePoints = Array.from(text.normalize("NFC"));
  const boundaries = [
    ...new Set([
      0,
      codePoints.length,
      ...refs.flatMap(({ start, end }) => [start, end]),
    ]),
  ].sort((a, b) => a - b);
  return boundaries.slice(1).map((end, index) => {
    const start = boundaries[index];
    return {
      start,
      text: codePoints.slice(start, end).join(""),
      ids: refs
        .filter((ref) => ref.start <= start && ref.end >= end)
        .map((ref) => ref.id),
    };
  });
}
