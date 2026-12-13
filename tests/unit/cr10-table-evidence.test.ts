import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { evidenceFor } from "@/features/reading/evidence";
import { StructuredContent } from "@/features/reading/structured-content";
import type { ExamPassage } from "@/features/reading/contract";
import type { Evidence } from "@/features/reading/result-contract";

const passages: ExamPassage[] = [
  {
    id: "DEMO-p",
    order: 1,
    kind: "schedule",
    title: "DEMO schedule",
    blocks: [
      {
        id: "DEMO-table",
        kind: "table",
        caption: "DEMO schedule",
        headers: ["Room", "Time"],
        rows: [
          ["Room B", "10:00"],
          ["Room C", "11:00"],
        ],
      },
    ],
  },
];
const anchor: Evidence = {
  id: "DEMO-e",
  versionId: "v1",
  passageId: "DEMO-p",
  blockId: "DEMO-table",
  field: "table:0:0",
  start: 0,
  end: 6,
  needsReview: false,
};
describe("CR10 table evidence rendering", () => {
  it("marks only the verified table field and keeps table text selectable", () => {
    const refs = evidenceFor(passages, [anchor], "v1");
    expect(refs.valid).toHaveLength(1);
    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: passages[0].blocks,
        highlights: refs.valid,
      }),
    );
    expect(html).toContain('data-evidence="DEMO-e">Room B</mark>');
    expect(html.match(/data-evidence=/g)).toHaveLength(1);
    expect(html).toContain('data-dictionary-field="table:0:0"');
    expect(html).toContain("Room C");
  });
  it("rejects missing or out-of-range cells, stale versions and invalid offsets", () => {
    const bad = [
      { ...anchor, field: undefined },
      { ...anchor, field: "table:7:0" },
      { ...anchor, field: "table:0:1", end: 6 },
      { ...anchor, start: -1 },
      { ...anchor, versionId: "v0" },
    ];
    expect(evidenceFor(passages, bad, "v1")).toEqual({
      valid: [],
      invalidCount: 5,
    });
  });
});
