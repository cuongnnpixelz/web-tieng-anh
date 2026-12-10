import { describe, expect, it } from "vitest";
import { evidenceFor, markedText } from "@/features/reading/evidence";
import type { ExamPassage } from "@/features/reading/contract";
import type { Evidence } from "@/features/reading/result-contract";

describe("version-scoped Reading evidence", () => {
  const passages: ExamPassage[] = ["a", "b"].map((id, order) => ({
    id,
    order,
    title: id,
    kind: "text",
    blocks: [{ id: "text", kind: "text", text: "A😀e\u0301Z" }],
  }));
  const ref: Evidence = {
    id: "first",
    passageId: "a",
    blockId: "text",
    versionId: "v1",
    start: 1,
    end: 3,
    needsReview: false,
  };
  it("uses NFC code points and preserves overlapping reference IDs", () => {
    const chunks = markedText("A😀e\u0301Z", [
      ref,
      { ...ref, id: "second", start: 2, end: 4 },
    ]);
    expect(chunks.map(({ text, ids }) => [text, ids])).toEqual([
      ["A", []],
      ["😀", ["first"]],
      ["é", ["first", "second"]],
      ["Z", ["second"]],
    ]);
  });
  it("accepts multiple passages and rejects off-scope and invalid ranges", () => {
    const next = { ...ref, id: "next", passageId: "b" };
    expect(
      evidenceFor(
        passages,
        [
          ref,
          next,
          { ...ref, end: 5 },
          { ...ref, start: -1 },
          { ...ref, versionId: "v2" },
          { ...ref, needsReview: true },
          { ...ref, blockId: "missing" },
        ],
        "v1",
      ),
    ).toEqual({ valid: [ref, next], invalidCount: 5 });
  });
});
