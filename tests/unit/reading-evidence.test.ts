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

  it("merges rich formatting spans with evidence highlights using NFC offsets", () => {
    const chunks = markedText(
      "To: Sam😀",
      [{ ...ref, id: "ev1", passageId: "p1", blockId: "b1", start: 4, end: 8 }],
      [
        { start: 0, end: 3, bold: true },
        { start: 4, end: 7, italic: true, underline: true },
      ],
    );
    expect(chunks).toEqual([
      { start: 0, text: "To:", ids: [], bold: true, italic: false, underline: false },
      { start: 3, text: " ", ids: [], bold: false, italic: false, underline: false },
      { start: 4, text: "Sam", ids: ["ev1"], bold: false, italic: true, underline: true },
      { start: 7, text: "😀", ids: ["ev1"], bold: false, italic: false, underline: false },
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
