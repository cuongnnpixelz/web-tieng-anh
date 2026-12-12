import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ContentPackage } from "@/features/imports/content-contract";
import { validateContent } from "@/features/imports/content-validation";
import { canonicalJson } from "@/features/imports/content-write";

const load = (file: string) =>
  JSON.parse(readFileSync(file, "utf8")) as ContentPackage;
const compact = () => load("templates/reading-import-example.json");
const full = () => load("tests/fixtures/reading-full-demo.json");
const validate = (data: unknown) => validateContent(data, new Map());

describe("canonical Reading validation", () => {
  it("normalizes NFC, answer letters and ordering while preserving passage formatting", () => {
    const input = compact();
    const changed = input.questions[0] as unknown as { correctOption: string };
    changed.correctOption = " b ";
    const block = input.passages[0].blocks[0];
    if (block.kind !== "text") throw new Error("Expected text block");
    block.text = "  Cafe\u0301\n\n  opens soon.";
    input.questions.reverse();
    const result = validate(input);
    expect(result.package?.questions[0].correctOption).toBe(2);
    expect(
      result.package?.passages.find((p) => p.id === "p6")?.blocks[0],
    ).toMatchObject({ text: "  Café\n\n  opens soon." });
    expect(canonicalJson(result.package)).toBe(
      canonicalJson(validate(result.package).package),
    );
  });

  it("accepts the four passage profiles, table, valid enrichment and Full Reading", () => {
    const demo = validate(compact());
    expect(demo.package?.questions).toHaveLength(9);
    expect(demo.issues.every((issue) => issue.severity === "warning")).toBe(
      true,
    );
    expect(validate(full()).package?.questions).toHaveLength(100);
  });

  it("preserves email headers and inline blank labels while rejecting markup", () => {
    const data = compact();
    const passage = data.passages.find((item) => item.id === "p6")!;
    const text = passage.blocks.find((block) => block.kind === "text")!;
    const blank = passage.blocks.find((block) => block.kind === "blank")!;
    text.text = "To: Alex <alex@example.com>\n\nWe ";
    blank.inlineLabel = 131;
    const result = validate(data);
    expect(
      result.package?.passages.find((item) => item.id === "p6")?.blocks,
    ).toEqual(passage.blocks);
    text.text += "<img src=x onerror=alert(1)>";
    expect(validate(data).issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "UNSAFE_TEXT" }),
      ]),
    );
  });

  const invalidCases: Array<[string, (data: ContentPackage) => void]> = [
    [
      "SCHEMA_REQUIRED",
      (data) => {
        Reflect.deleteProperty(data.questions[0], "correctOption");
      },
    ],
    [
      "SCHEMA_MINITEMS",
      (data) => {
        data.questions[0].options.pop();
      },
    ],
    [
      "QUESTION_GROUP",
      (data) => {
        data.questions[2].groupId = "unknown";
      },
    ],
    [
      "PASSAGE_COUNT",
      (data) => {
        data.passages = data.passages.filter((p) => p.groupId !== "g6");
      },
    ],
    [
      "MARKER_SCOPE",
      (data) => {
        data.passages[0].blocks[2] = {
          id: "b1",
          kind: "blank",
          questionId: "q7",
        };
      },
    ],
    [
      "MARKER_COUNT",
      (data) => {
        data.passages[0].blocks.push({
          id: "copy",
          kind: "blank",
          questionId: "q61",
        });
      },
    ],
    [
      "EVIDENCE_REFERENCE",
      (data) => {
        data.questions.at(-1)!.evidence![0].end = 999;
      },
    ],
    [
      "MEDIA_UNAVAILABLE",
      (data) => {
        data.media.push({
          id: "image",
          uploadId: "00000000-0000-4000-8000-000000000000",
          sha256: "a".repeat(64),
        });
      },
    ],
    [
      "DUPLICATE",
      (data) => {
        data.questions[1].id = data.questions[0].id;
      },
    ],
    [
      "SCHEMA_ENUM",
      (data) => {
        data.version = {
          id: "00000000-0000-4000-8000-000000000000",
          revision: 1,
          mode: "replace",
        };
        Reflect.set(data.version, "mode", "overwrite");
      },
    ],
    [
      "FULL_READING_PROFILE",
      (data) => {
        data.test.kind = "full_reading";
      },
    ],
    [
      "UNSAFE_TEXT",
      (data) => {
        data.questions[0].prompt = "<script>alert(1)</script>";
      },
    ],
    [
      "ANSWER_REFERENCE",
      (data) => {
        data.questions[0].options[1].ordinal = 1;
      },
    ],
    [
      "PART5_BLANK",
      (data) => {
        data.questions[0].prompt = "The first question lacks a blank.";
      },
    ],
  ];
  it.each(invalidCases)(
    "blocks fixture %s with a field path",
    (code, mutate) => {
      const data = compact();
      mutate(data);
      const result = validate(data);
      expect(result.package).toBeUndefined();
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          code,
          fieldPath: expect.stringMatching(/^\//),
          severity: "error",
        }),
      );
    },
  );

  it("checks evidence offsets after NFC using Unicode code points", () => {
    const data = compact();
    const passage = data.passages.find((p) => p.id === "p73")!;
    passage.blocks = [{ kind: "text", id: "text1", text: "e\u0301😀x" }];
    data.questions.at(-1)!.evidence = [
      { passageId: "p73", blockId: "text1", start: 1, end: 3 },
    ];
    expect(validate(data).package).toBeDefined();
    data.questions.at(-1)!.evidence![0].end = 4;
    expect(validate(data).issues).toContainEqual(
      expect.objectContaining({ code: "EVIDENCE_REFERENCE" }),
    );
  });

  it("accepts rich passage kinds, text roles/spans, and receipt/kv table options", () => {
    const data = compact();
    const passage = data.passages.find((p) => p.id === "p72")!;
    passage.kind = "receipt";
    passage.blocks = [
      {
        kind: "text",
        id: "meta1",
        role: "meta",
        align: "left",
        text: "Total: £4.86",
        spans: [{ start: 0, end: 6, bold: true }],
      },
      {
        kind: "table",
        id: "tbl1",
        variant: "receipt",
        hideHeaders: true,
        columnAlign: ["left", "right"],
        headers: ["Item", "Price"],
        rows: [["VAT Inclusive", "£0.81"], ["Total", "£4.86"]],
      },
    ];
    expect(validate(data).package).toBeDefined();
  });

  it("rejects out-of-range text spans and mismatched table columnAlign length", () => {
    const data = compact();
    const passage = data.passages.find((p) => p.id === "p73")!;
    passage.blocks = [
      {
        kind: "text",
        id: "meta1",
        text: "Hello",
        spans: [{ start: 0, end: 99, bold: true }],
      },
    ];
    expect(validate(data).issues).toContainEqual(
      expect.objectContaining({ code: "TEXT_SPAN_RANGE" }),
    );

    const data2 = compact();
    const p2 = data2.passages.find((p) => p.id === "p73")!;
    p2.blocks = [
      {
        kind: "table",
        id: "tbl1",
        headers: ["A", "B"],
        rows: [["1", "2"]],
        columnAlign: ["left"],
      },
    ];
    expect(validate(data2).issues).toContainEqual(
      expect.objectContaining({ code: "TABLE_ALIGN_WIDTH" }),
    );
  });
});
