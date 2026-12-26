import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { evidenceFor, markedText, questionEvidence } from "@/features/reading/evidence";
import { ActiveQuestion, SelectQuestion, StructuredContent } from "@/features/reading/structured-content";
import type { ExamBlock, ExamPassage, ExamQuestion } from "@/features/reading/contract";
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

  it("keeps Part 6 and Part 7 question colors and questionIds when earlier questions are hidden", () => {
    const first: ExamQuestion = {
      id: "question-1",
      position: 1,
      ordinal: 53,
      part: 7,
      prompt: "DEMO",
      options: [],
    };
    const second = { ...first, id: "question-2", position: 2, ordinal: 154 };
    const part6 = { ...first, id: "question-p6", part: 6 as const, ordinal: 131 };
    const part5 = { ...first, id: "question-p5", part: 5 as const, ordinal: 101 };
    const [onlySecond] = questionEvidence([second, first], (item) =>
      item.id === second.id ? [ref] : [],
    );
    expect(onlySecond.question).toEqual({
      number: 154,
      color: 1,
      questionId: "question-2",
    });
    expect(questionEvidence([first, second], () => [ref])[0].question).toEqual({
      number: 153,
      color: 0,
      questionId: "question-1",
    });
    expect(questionEvidence([part6], () => [ref])[0].question).toEqual({
      number: 131,
      color: 0,
      questionId: "question-p6",
    });
    expect(questionEvidence([part5], () => [ref])).toEqual([ref]);
  });

  it("renders clickable inline evidence badge buttons with active state without altering text offsets", () => {
    const html = renderToStaticMarkup(
      createElement(
        SelectQuestion.Provider,
        { value: () => {} },
        createElement(
          ActiveQuestion.Provider,
          { value: "q-151" },
          createElement(StructuredContent, {
            blocks: [{ kind: "text", id: "text", text: "Come to Virens" }],
            highlights: [
              {
                ...ref,
                start: 0,
                end: 14,
                question: { number: 151, color: 0, questionId: "q-151" },
              },
            ],
          }),
        ),
      ),
    );
    expect(html).toContain('<button type="button" class="evidence-question-badge"');
    expect(html).toContain('aria-label="Đến dẫn chứng câu 151"');
    expect(html).toContain('data-evidence-question="151"');
    expect(html).toContain('data-active="true"');
    expect(html.replace(/<[^>]+>/g, "")).toBe("Come to Virens");
  });

  it("labels overlapping excerpts without inserting characters into the passage", () => {
    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: [{
          kind: "text",
          id: "text",
          text: "A😀e\u0301Z finish now",
          spans: [{ start: 1, end: 2, bold: true }],
        }],
        highlights: [
          { ...ref, question: { number: 153, color: 0 } },
          { ...ref, id: "second", start: 2, end: 4, question: { number: 154, color: 1 } },
          { ...ref, id: "later", start: 5, end: 11, question: { number: 153, color: 0 } },
        ],
      }),
    );
    expect(html).toContain('data-evidence="first second"');
    expect(html).toContain('data-evidence-question="153" data-evidence-color="0"');
    expect(html).toContain('data-evidence-question="154" data-evidence-color="1"');
    expect(html.match(/data-evidence-question="153"/g)).toHaveLength(3);
    expect(html.match(/data-evidence-question="154"/g)).toHaveLength(1);
    expect(html.replace(/<[^>]+>/g, "")).toBe("A😀éZ finish now");
  });

  it("renders labels for table cells and keeps OCR labels outside the text layer spans", () => {
    const mediaId = "11111111-1111-4111-8111-111111111111";
    const blocks: ExamBlock[] = [
      { kind: "table", id: "table", headers: ["Place"], rows: [["Hall"]] },
      {
        kind: "image",
        id: "image",
        mediaId,
        url: `/api/v1/media/${mediaId}?sessionId=22222222-2222-4222-8222-222222222222`,
        alt: "DEMO chart",
        ocrOverlay: {
          sourceWidth: 800,
          sourceHeight: 400,
          spans: [{
            id: "line",
            text: "Total 12",
            confidence: 1,
            bboxPct: { x: 22, y: 24, w: 24, h: 5 },
          }],
        },
      },
    ];
    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks,
        highlights: [
          { ...ref, id: "cell", blockId: "table", field: "table:0:0", start: 0, end: 4, question: { number: 153, color: 0 } },
          { ...ref, id: "line", blockId: "image", field: "ocr:line", start: 0, end: 8, question: { number: 154, color: 1 } },
        ],
      }),
    );
    expect(html).toMatch(/data-dictionary-field="table:0:0"[^>]*>.*data-evidence-question="153"/);
    expect(html).toContain('data-evidence="line" data-evidence-color="1">Total 12</mark></span></span><span class="ocr-evidence-badges"');
    expect(html).toMatch(/class="ocr-evidence-badges"[^>]*><span[^>]*data-evidence-question="154"/);
    expect(html.replace(/<[^>]+>/g, "")).toBe("PlaceHallTotal 12");
  });
});
