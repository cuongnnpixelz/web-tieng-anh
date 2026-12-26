import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  fullReady,
  parseStart,
  type ManifestEntry,
  type TestSummary,
} from "@/features/reading/contract";
import {
  move,
  progress,
  setAnswer,
  setFlag,
  windowKey,
} from "@/features/reading/exam-state";
import {
  imageSource,
  StructuredContent,
} from "@/features/reading/structured-content";

const id = "00000000-0000-4000-8000-000000000001";
const base = { testId: id, versionId: id };
describe("Reading mode and manifest", () => {
  it("accepts the allowed mode fields and canonicalizes Part ordering", () => {
    expect(parseStart({ ...base, mode: "full_reading" })).toEqual({
      ...base,
      mode: "full_reading",
    });
    expect(
      parseStart({ ...base, mode: "mini_reading", presetId: id })?.mode,
    ).toBe("mini_reading");
    expect(
      parseStart({
        ...base,
        mode: "practice",
        partNumbers: [7, 5],
        durationMinutes: null,
      }),
    ).toEqual({
      ...base,
      mode: "practice",
      partNumbers: [5, 7],
      durationMinutes: null,
    });
  });
  it("rejects tampered duration, manifest, mixed modes and duplicate Parts", () => {
    expect(
      parseStart({ ...base, mode: "full_reading", durationMinutes: 10 }),
    ).toBeNull();
    expect(
      parseStart({
        ...base,
        mode: "practice",
        partNumbers: [5],
        durationMinutes: 75,
      }),
    ).toBeNull();
    expect(
      parseStart({
        ...base,
        mode: "practice",
        partNumbers: [5, 5],
        durationMinutes: 15,
      }),
    ).toBeNull();
    expect(
      parseStart({ ...base, mode: "full_reading", questionIds: [id] }),
    ).toBeNull();
  });
  it("only offers Full Reading for the standard profile", () => {
    const metadata = {
      kind: "full_reading",
      questionCount: 100,
      durationMinutes: 75,
      partCounts: { 5: 30, 6: 16, 7: 54 },
    } as TestSummary;
    expect(fullReady(metadata)).toBe(true);
    expect(
      fullReady({ ...metadata, partCounts: { 5: 29, 6: 17, 7: 54 } }),
    ).toBe(false);
  });
});

const manifest: ManifestEntry[] = [
  { position: 1, ordinal: 31, part: 6, groupId: "group", questionId: "one" },
  { position: 2, ordinal: 32, part: 6, groupId: "group", questionId: "two" },
  { position: 3, ordinal: 47, part: 7, groupId: "other", questionId: "three" },
];
describe("exam interactions", () => {
  it("shares a window inside a group and refuses navigation outside the manifest", () => {
    expect(windowKey(manifest[0])).toBe(windowKey(manifest[1]));
    expect(move(manifest, 1, "previous")).toBeUndefined();
    expect(move(manifest, 2, "next")).toBe(3);
    expect(move(manifest, 2, 6)).toBe(1);
    expect(move(manifest, 2, 5)).toBeUndefined();
    expect(move(manifest, 3, "next")).toBeUndefined();
  });
  it("jumps by passage group and lands on the first question when byGroup is enabled", () => {
    const fullManifest: ManifestEntry[] = [
      { position: 1, ordinal: 30, part: 5, groupId: null, questionId: "q130" },
      { position: 2, ordinal: 31, part: 6, groupId: "g6-1", questionId: "q131" },
      { position: 3, ordinal: 32, part: 6, groupId: "g6-1", questionId: "q132" },
      { position: 4, ordinal: 33, part: 6, groupId: "g6-1", questionId: "q133" },
      { position: 5, ordinal: 34, part: 6, groupId: "g6-1", questionId: "q134" },
      { position: 6, ordinal: 35, part: 6, groupId: "g6-2", questionId: "q135" },
      { position: 7, ordinal: 36, part: 6, groupId: "g6-2", questionId: "q136" },
      { position: 8, ordinal: 47, part: 7, groupId: "g7-1", questionId: "q147" },
      { position: 9, ordinal: 48, part: 7, groupId: "g7-1", questionId: "q148" },
    ];
    // Part 5 -> Part 6 first question, and Part 6 -> Part 5
    expect(move(fullManifest, 1, "next", { byGroup: true })).toBe(2);
    expect(move(fullManifest, 2, "previous", { byGroup: true })).toBe(1);
    expect(move(fullManifest, 4, "previous", { byGroup: true })).toBe(1);

    // Group-to-group forward from first or middle question
    expect(move(fullManifest, 2, "next", { byGroup: true })).toBe(6);
    expect(move(fullManifest, 4, "next", { byGroup: true })).toBe(6);
    expect(move(fullManifest, 6, "next", { byGroup: true })).toBe(8);
    expect(move(fullManifest, 8, "next", { byGroup: true })).toBeUndefined();
    expect(move(fullManifest, 9, "next", { byGroup: true })).toBeUndefined();

    // Group-to-group backward always lands on the first question of the previous group
    expect(move(fullManifest, 8, "previous", { byGroup: true })).toBe(6);
    expect(move(fullManifest, 9, "previous", { byGroup: true })).toBe(6);
    expect(move(fullManifest, 7, "previous", { byGroup: true })).toBe(2);
    expect(move(fullManifest, 1, "previous", { byGroup: true })).toBeUndefined();

    // Falls back to single-question stepping when byGroup is false
    expect(move(fullManifest, 2, "next", { byGroup: false })).toBe(3);
    expect(move(fullManifest, 7, "previous", { byGroup: false })).toBe(6);
  });
  it("changes or clears one answer without affecting others or flags", () => {
    const A = setAnswer({ 1: 2, 3: 1 }, 1, 4);
    const F = setFlag(new Set<number>(), 1, true);
    const B = setAnswer(A, 1, null);
    expect(A).toEqual({ 1: 4, 3: 1 });
    expect(B).toEqual({ 3: 1 });
    expect(F.has(1)).toBe(true);
    expect(setFlag(F, 1, false).has(1)).toBe(false);
    expect(progress(manifest, B)).toMatchObject({
      answered: 1,
      unanswered: 2,
      parts: {
        5: { total: 0 },
        6: { total: 2, answered: 0 },
        7: { total: 1, answered: 1 },
      },
    });
  });
  it("escapes plain text, uses table semantics and refuses external image URLs", () => {
    const block = {
      kind: "image",
      id: "image",
      mediaId: id,
      alt: "Image",
      url: "https://example.com/image.png",
    } as const;
    expect(imageSource(block, false)).toBeNull();
    expect(
      imageSource(
        { ...block, url: "/api/v1/media/" + id + "?sessionId=" + id },
        false,
      ),
    ).toContain(id);
    const rendered = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: [
          { kind: "text", id: "text", text: "<script>example</script>" },
          {
            kind: "table",
            id: "table",
            headers: ["Header"],
            rows: [["Value"]],
          },
          block,
        ],
      }),
    );
    expect(rendered).toContain("&lt;script&gt;");
    expect(rendered).toContain('scope="col"');
    expect(rendered).not.toContain("example.com");
  });

  it("uses ETS labels for a source blank and preserves an existing ETS inline label", () => {
    const blocks = [
      {
        kind: "blank",
        id: "demo-blank",
        questionId: "demo-question",
        inlineLabel: 3,
      },
      {
        kind: "blank",
        id: "ets-blank",
        questionId: "ets-question",
        inlineLabel: 131,
      },
    ] as const;
    const original = JSON.stringify(blocks);
    const html = renderToStaticMarkup(
      createElement(StructuredContent, { blocks: [...blocks] }),
    );
    expect(html).toContain('aria-label="Chỗ trống 103"');
    expect(html).toContain("____ [103]");
    expect(html).toContain('aria-label="Chỗ trống 131"');
    expect(html).toContain("____ [131]");
    expect(html).not.toContain("____ [231]");
    expect(JSON.stringify(blocks)).toBe(original);
  });

  it("starts a new paragraph before a blank when the preceding text ends with a newline and marks filled blanks", () => {
    const html = renderToStaticMarkup(
      createElement(StructuredContent, {
        blocks: [
          { kind: "text", id: "t1", role: "body", text: "First paragraph ends.\n" },
          { kind: "blank", id: "b1", questionId: "q134", inlineLabel: 134 },
          { kind: "text", id: "t2", role: "body", text: "opens the next paragraph." },
        ],
        filledBlanks: new Map([["q134", "A. Should"]]),
      }),
    );
    expect(html).toContain("</p><p class=\"passage-text\">");
    expect(html).toContain('data-filled="true"');
    expect(html).toContain("A. Should");
  });
});
