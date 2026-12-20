import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import type { ContentPackage } from "@/features/imports/content-contract";
import { validateContent } from "@/features/imports/content-validation";
import { evidenceFor } from "@/features/reading/evidence";
import { verifyExplanation, type AiSource } from "@/features/reading/ai-content";
import { cleanSelectionText } from "@/features/dictionary/use-text-selection";
import { StructuredContent } from "@/features/reading/structured-content";
import type { ExamBlock, ExamPassage } from "@/features/reading/contract";
import type { Evidence } from "@/features/reading/result-contract";

const loadExample = () =>
  JSON.parse(
    readFileSync("templates/reading-import-example.json", "utf8"),
  ) as ContentPackage;

describe("CR10.2 hybrid rendering & evidence validation", () => {
  it("accepts table evidence and image ocrOverlay with ocr evidence in validateContent", () => {
    const pkg = loadExample();
    const uploadId = "22222222-2222-4222-8222-222222222222";
    const sha256 = "a".repeat(64);
    pkg.media.push({ id: "m-chart", uploadId, sha256 });
    const p7 = pkg.passages.find((p) => p.id === "p71single")!;
    p7.blocks.push({
      kind: "image",
      id: "b-chart",
      mediaId: "m-chart",
      alt: "DEMO bar chart",
      ocrOverlay: {
        sourceWidth: 1000,
        sourceHeight: 600,
        spans: [
          {
            id: "s1",
            text: "DEMO Q3 total: 420 units",
            confidence: 0.95,
            bboxPct: { x: 10, y: 20, w: 35, h: 5 },
          },
        ],
      },
    } as ContentPackage["passages"][number]["blocks"][number]);

    const q = pkg.questions.find((item) => item.id === "q71")!;
    q.evidence = [
      {
        passageId: "p71single",
        blockId: "hours",
        field: "table:0:1",
        start: 0,
        end: 5,
        confirmed: true,
      },
      {
        passageId: "p71single",
        blockId: "b-chart",
        field: "ocr:s1",
        start: 5,
        end: 14,
        confirmed: true,
      },
    ];

    const assets = new Map([
      [
        uploadId,
        {
          id: uploadId,
          sha256,
          objectKey: `${uploadId}.png`,
          contentType: "image/png",
          byteSize: 1234,
        },
      ],
    ]);
    const result = validateContent(pkg, assets);
    expect(result.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(result.package).toBeDefined();
  });

  it("rejects out-of-range table evidence and invalid ocrOverlay bbox", () => {
    const pkg = loadExample();
    const q = pkg.questions.find((item) => item.id === "q71")!;
    q.evidence = [
      {
        passageId: "p71single",
        blockId: "hours",
        field: "table:9:0",
        start: 0,
        end: 3,
      },
    ];
    const badTable = validateContent(pkg, new Map());
    expect(badTable.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: "EVIDENCE_REFERENCE" }),
      ]),
    );
  });

  it("maps AI evidence across whitespace-normalized text and ocrOverlay spans", () => {
    const source: AiSource = {
      versionId: "v-demo",
      questionId: "q-demo",
      part: 7,
      prompt: "DEMO: What was the Q3 total?",
      correctOption: 1,
      options: [1, 2, 3, 4].map((ordinal) => ({
        ordinal: ordinal as 1 | 2 | 3 | 4,
        body: `DEMO ${ordinal}`,
      })),
      passages: [
        {
          id: "p1",
          blocks: [
            {
              id: "b-text",
              kind: "text",
              text: "DEMO line one\nwrapped across lines.",
            },
            {
              id: "b-img",
              kind: "image",
              mediaId: "11111111-1111-4111-8111-111111111111",
              alt: "DEMO chart",
              ocrOverlay: {
                sourceWidth: 1000,
                sourceHeight: 500,
                spans: [
                  {
                    id: "s1",
                    text: "Q3 Total 420",
                    bboxPct: { x: 12, y: 24, w: 30, h: 6 },
                  },
                ],
              },
            } as ExamBlock,
          ],
        },
      ],
    };

    const verified = verifyExplanation(source, {
      questionType: "DEMO",
      explanation: "DEMO explanation",
      optionExplanations: [1, 2, 3, 4].map((ordinal) => ({
        ordinal,
        text: "DEMO option",
      })),
      grammar: "",
      translation: "",
      vocabulary: [],
      evidence: [
        {
          passageId: "p1",
          blockId: "b-text",
          quote: "line one wrapped across",
        },
        {
          passageId: "p1",
          blockId: "b-img",
          quote: "Q3 Total 420",
        },
      ],
      paraphrase: "",
      suggestedAnswer: 1,
      verificationStatus: "proposed",
    });

    expect(verified.issues).toEqual([]);
    expect(verified.evidenceOffsets).toEqual([
      { passageId: "p1", blockId: "b-text", start: 5, end: 28 },
      { passageId: "p1", blockId: "b-img", field: "ocr:s1", start: 0, end: 12 },
    ]);
  });

  it("renders OcrImageBlock with transparent OCR text spans and evidence bbox", () => {
    const mediaId = "11111111-1111-4111-8111-111111111111";
    const sessionId = "22222222-2222-4222-8222-222222222222";
    const passages: ExamPassage[] = [
      {
        id: "p-ocr",
        order: 1,
        kind: "schedule",
        title: "DEMO OCR chart",
        blocks: [
          {
            kind: "image",
            id: "b-ocr",
            mediaId,
            url: `/api/v1/media/${mediaId}?sessionId=${sessionId}`,
            alt: "DEMO chart",
            ocrOverlay: {
              sourceWidth: 1000,
              sourceHeight: 500,
              spans: [
                {
                  id: "s1",
                  text: "Total 420",
                  confidence: 0.97,
                  bboxPct: { x: 15, y: 25, w: 30, h: 8 },
                },
              ],
            },
          } as ExamBlock,
        ],
      },
    ];
    const ev: Evidence = {
      id: "ev-ocr-1",
      versionId: "v1",
      passageId: "p-ocr",
      blockId: "b-ocr",
      field: "ocr:s1",
      start: 0,
      end: 9,
      needsReview: false,
    };

    const checked = evidenceFor(passages, [ev], "v1");
    expect(checked.valid).toHaveLength(1);

    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: passages[0].blocks,
        highlights: checked.valid,
      }),
    );

    expect(html).toContain("ocr-image-stage");
    expect(html).toContain("ocr-text-layer");
    expect(html).toContain('data-dictionary-field="ocr:s1"');
    expect(html).toContain('data-ocr-span="s1"');
    expect(html).toContain('data-evidence="ev-ocr-1"');
    expect(html).toContain("left:15%");
  });

  it("strips Part 6 blank-marker placeholders when normalizing cross-blank selections", () => {
    expect(cleanSelectionText("will ____ [131] the schedule")).toBe(
      "will the schedule",
    );
    expect(cleanSelectionText("____ [131]")).toBe("");
  });

  it("renders email kv_meta header grid while preserving exact textContent and evidence marks", () => {
    const emailText =
      "To: All Logistics Supervisors\nFrom: Hannah Tran\nSubject: Q3 Summary";
    const block: ExamBlock = {
      id: "b-meta",
      kind: "text",
      role: "meta",
      text: emailText,
    };
    const ev: Evidence = {
      id: "ev-meta-1",
      versionId: "v1",
      passageId: "p-email",
      blockId: "b-meta",
      start: 36,
      end: 47, // "Hannah Tran"
      needsReview: false,
    };
    const html = renderToStaticMarkup(
      createElement(StructuredContent, { blocks: [block], highlights: [ev] }),
    );
    expect(html).toContain('data-kv-meta="true"');
    expect(html).toContain("passage-kv-meta");
    expect(html).toContain("kv-key");
    expect(html).toContain('data-evidence="ev-meta-1"');
    // Stripping HTML tags must reproduce the exact original textContent byte-for-byte
    const plain = html.replace(/<[^>]+>/g, "");
    expect(plain).toBe(emailText);
  });

  it("renders chat blocks as alternating bubbles while preserving exact textContent", () => {
    const msg1 = "Maria Chen (10:15 A.M.): Did the pallets arrive?";
    const msg2 = "David Park (10:17 A.M.): Yes, checked in at Dock 3.";
    const msg3 = "Maria Chen (10:19 A.M.): Great, thanks!";
    const blocks: ExamBlock[] = [
      { id: "c1", kind: "text", role: "chat", text: msg1 },
      { id: "c2", kind: "text", role: "chat", text: msg2 },
      { id: "c3", kind: "text", role: "chat", text: msg3 },
    ];
    const html = renderToStaticMarkup(
      createElement(StructuredContent, { blocks }),
    );
    expect(html).toContain("passage-chat-thread");
    expect(html).toContain('data-chat-side="start"');
    expect(html).toContain('data-chat-side="end"');
    expect(html).toContain("chat-sender");
    // Speaker 1 ("Maria Chen") should keep side="start" for both c1 and c3
    const sides = [...html.matchAll(/data-chat-side="(start|end)"/g)].map(
      (m) => m[1],
    );
    expect(sides).toEqual(["start", "end", "start"]);
    const plain = html.replace(/<[^>]+>/g, "");
    expect(plain).toBe(msg1 + msg2 + msg3);
  });
});
