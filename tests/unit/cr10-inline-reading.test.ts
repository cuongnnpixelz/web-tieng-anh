import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StructuredContent } from "@/features/reading/structured-content";
import type { ExamBlock } from "@/features/reading/contract";

describe("CR10 inline Reading boundaries", () => {
  it("keeps adjacent paragraphs apart while joining fragments across a blank", () => {
    const blocks: ExamBlock[] = [
      { id: "intro", kind: "text", text: "DEMO. A separate paragraph." },
      { id: "before", kind: "text", text: "Please arrive" },
      { id: "blank", kind: "blank", questionId: "q", inlineLabel: 131 },
      { id: "after", kind: "text", text: "for the opening." },
      { id: "next", kind: "text", text: "DEMO. Another paragraph." },
    ];
    const original = JSON.stringify(blocks);
    const html = renderToStaticMarkup(
      createElement(StructuredContent, { blocks }),
    );
    expect(html.match(/<p /g)).toHaveLength(3);
    expect(html).toContain(
      'data-dictionary-block="before">Please arrive</span> <span',
    );
    expect(html).toContain(
      '</span> <span data-dictionary-block="after">for the opening.',
    );
    expect(JSON.stringify(blocks)).toBe(original);
  });
  it("keeps punctuation beside filled blanks without duplicating a period", () => {
    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: [
          { id: "before", kind: "text", text: "DEMO: We look forward to " },
          { id: "blank", kind: "blank", questionId: "q", inlineLabel: 131 },
          { id: "after", kind: "text", text: ". Welcome!" },
        ],
        filledBlanks: new Map([["q", "A. seeing you."]]),
      }),
    );
    expect(html).toContain(
      '>A. seeing you</span><span data-dictionary-block="after">. Welcome!',
    );
    expect(html).not.toContain("you..");
  });
});
