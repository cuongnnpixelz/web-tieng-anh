import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  parseStudyEntry,
  readStudyNotebook,
  studyEntryHref,
  StudyNotebook,
  StudyNotebookEntries,
} from "@/features/reading/study-notebook";

const version = "00000000-0000-4000-8000-000000000001";
const question = "00000000-0000-4000-8000-000000000002";
const session = "00000000-0000-4000-8000-000000000003";
const otherVersion = "00000000-0000-4000-8000-000000000004";
const key = `reading-study:v1:${version}:${question}`;
const value = {
  note: "DEMO note",
  saved: true,
  clips: [
    { id: "demo", quote: "DEMO quote", style: "underline", start: 0, end: 10 },
  ],
  ordinal: 131,
  href: `/results/${session}/review?position=31`,
  title: "DEMO Reading",
  updatedAt: "2026-12-13T03:00:00.000Z",
};
const parse = (data: unknown) => parseStudyEntry(key, JSON.stringify(data));

describe("CR10 device notebook data boundary", () => {
  it("retains note/bookmark/quotes and optional context, with identity taken from the versioned key", () => {
    expect(
      parse({ ...value, versionId: "untrusted", questionId: "untrusted" }),
    ).toMatchObject({
      versionId: version,
      questionId: question,
      note: value.note,
      saved: true,
      ordinal: 131,
      href: value.href,
      title: value.title,
      updatedAt: value.updatedAt,
      clips: [{ quote: "DEMO quote", style: "underline" }],
    });
    const legacy = parse({ note: "DEMO legacy", saved: false, clips: [] });
    expect(legacy?.href).toBeUndefined();
    expect(legacy?.note).toBe("DEMO legacy");
  });

  it("rejects malformed keys/payloads and skips cleared records", () => {
    for (const invalid of [
      "{}",
      "null",
      "[]",
      "not json",
      JSON.stringify({ ...value, saved: "true" }),
      JSON.stringify({ ...value, clips: null }),
    ])
      expect(parseStudyEntry(key, invalid)).toBeNull();
    for (const invalidKey of [
      "other:" + version + ":" + question,
      `reading-study:v2:${version}:${question}`,
      `reading-study:v1:bad:${question}`,
      key + ":extra",
    ])
      expect(parseStudyEntry(invalidKey, JSON.stringify(value))).toBeNull();
    expect(parse({ note: "  ", saved: false, clips: [] })).toBeNull();
    expect(parseStudyEntry(key, "x".repeat(512_001))).toBeNull();
  });

  it("bounds stored text and quote lists, removes invalid clips and invalid optional metadata", () => {
    const parsed = parse({
      ...value,
      note: "a".repeat(5000),
      title: "b".repeat(200),
      clips: [
        null,
        {},
        { quote: "bad", style: "script" },
        { quote: "c".repeat(3000), style: "highlight" },
      ],
      ordinal: "131",
      href: "javascript:alert(1)",
      updatedAt: "2026-02-30T03:00:00.000Z",
    });
    expect(parsed?.note).toHaveLength(4000);
    expect(parsed?.title).toHaveLength(150);
    expect(parsed?.clips).toHaveLength(1);
    expect(parsed?.clips[0].quote).toHaveLength(2000);
    expect(parsed?.ordinal).toBeUndefined();
    expect(parsed?.href).toBeUndefined();
    expect(parsed?.updatedAt).toBeUndefined();
    expect(
      parse({
        ...value,
        clips: Array.from({ length: 150 }, () => value.clips[0]),
      })?.clips,
    ).toHaveLength(100);
  });

  it("allowlists only exact local session/review paths and positions 1–100", () => {
    for (const href of [
      `/exam/${session}`,
      `/exam/${session}?position=1`,
      `/exam/${session}?position=100`,
      `/results/${session}/review`,
      value.href,
    ])
      expect(studyEntryHref(href)).toBe(href);
    for (const href of [
      undefined,
      5,
      "javascript:alert(1)",
      `https://evil.test/exam/${session}`,
      `//evil.test/exam/${session}`,
      `/EXAM/${session}`,
      `/exam/${session}/`,
      `/exam/${session}?position=0`,
      `/exam/${session}?position=101`,
      `/exam/${session}?position=01`,
      `/exam/${session}?position=1&next=https://evil.test`,
      `/exam/${session}#x`,
      `/exam/${session}\n`,
      `/results/${session}`,
      "/exam/not-a-uuid",
    ])
      expect(studyEntryHref(href)).toBeUndefined();
  });

  it("scans only its own storage namespace, skips corrupt records, keeps old content separate and never writes", () => {
    const records = new Map([
      ["unrelated", "not read"],
      [key, JSON.stringify(value)],
      [
        `reading-study:v1:${otherVersion}:${question}`,
        JSON.stringify({ ...value, updatedAt: "2026-12-13T04:00:00.000Z" }),
      ],
      [`reading-study:v1:${version}:${session}`, "broken"],
    ]);
    const getItem = vi.fn((name: string) => records.get(name) ?? null);
    const setItem = vi.fn();
    const storage = {
      length: records.size,
      key: (index: number) => [...records.keys()][index],
      getItem,
      setItem,
    };
    const snapshot = readStudyNotebook(storage);
    expect(snapshot.unavailable).toBe(false);
    expect(snapshot.entries.map((entry) => entry.versionId)).toEqual([
      otherVersion,
      version,
    ]);
    expect(getItem).not.toHaveBeenCalledWith("unrelated");
    expect(setItem).not.toHaveBeenCalled();
    expect(records.get(key)).toBe(JSON.stringify(value));
  });

  it("reports unavailable storage instead of treating access denial as an empty success", () => {
    const snapshot = readStudyNotebook({
      get length(): number {
        throw new Error("Blocked");
      },
      key: () => null,
      getItem: () => null,
    });
    expect(snapshot).toEqual({ entries: [], unavailable: true });
  });
});

describe("CR10 device notebook presentation", () => {
  it("normalizes only the displayed number while retaining the stored ordinal and link", () => {
    for (const ordinal of [31, 131]) {
      const entry = parse({ ...value, ordinal });
      if (!entry) throw new Error("Expected DEMO entry");
      const html = renderToStaticMarkup(
        createElement(StudyNotebookEntries, { entries: [entry] }),
      );
      expect(html).toContain("Câu 131");
      expect(html).toContain(`href="${value.href}"`);
      expect(entry.ordinal).toBe(ordinal);
    }
  });

  it("renders an SSR-safe device label and loading state before browser storage is available", () => {
    const html = renderToStaticMarkup(createElement(StudyNotebook));
    expect(html).toContain("Chỉ lưu trong trình duyệt trên thiết bị này");
    expect(html).toContain("máy chủ được hiển thị riêng");
    expect(html).toContain("Đang đọc ghi chú trên thiết bị");
    expect(html).toContain("Có ghi chú");
    expect(html).toContain("Đã lưu câu");
  });

  it("escapes stored content, labels quote style and shows the exact safe deep link and version", () => {
    const entry = parse({
      ...value,
      note: '<script>alert("DEMO")</script>',
      title: "<img src=x onerror=alert(1)>",
      clips: [{ quote: "<b>DEMO quote</b>", style: "underline" }],
    });
    if (!entry) throw new Error("Expected DEMO entry");
    const html = renderToStaticMarkup(
      createElement(StudyNotebookEntries, { entries: [entry] }),
    );
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
    expect(html).toContain("&lt;b&gt;DEMO quote&lt;/b&gt;");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Gạch chân");
    expect(html).toContain("Ghi chú gắn với phiên bản đề tại thời điểm lưu.");
    expect(html).not.toContain(version);
    expect(html).not.toContain(question);
    expect(html).toContain("Câu 131");
    expect(html).toContain(`href="${value.href}"`);
    expect(html).toMatch(/datetime="2026-12-13T03:00:00.000Z"/i);
  });

  it("filters saved questions and written notes independently, retaining quote-only items in all", () => {
    const entries = [
      parse({ note: "", saved: true, clips: [], title: "DEMO saved" }),
      parse({
        note: "DEMO written",
        saved: false,
        clips: [],
        title: "DEMO noted",
      }),
      parse({ note: "", saved: false, clips: value.clips, title: "DEMO clip" }),
    ]
      .filter((entry) => entry !== null)
      .map((entry, index) => ({ ...entry, key: entry.key + index }));
    const saved = renderToStaticMarkup(
      createElement(StudyNotebookEntries, { entries, filter: "saved" }),
    );
    expect(saved).toContain("DEMO saved");
    expect(saved).not.toContain("DEMO noted");
    expect(saved).not.toContain("DEMO clip");
    const notes = renderToStaticMarkup(
      createElement(StudyNotebookEntries, { entries, filter: "note" }),
    );
    expect(notes).toContain("DEMO written");
    expect(notes).not.toContain("DEMO saved");
    expect(
      renderToStaticMarkup(createElement(StudyNotebookEntries, { entries })),
    ).toContain("3 mục trên thiết bị");
  });

  it("keeps legacy entries readable without fabricating a link and explains empty filters", () => {
    const legacy = parse({ note: "DEMO legacy", saved: false, clips: [] });
    if (!legacy) throw new Error("Expected legacy entry");
    const html = renderToStaticMarkup(
      createElement(StudyNotebookEntries, { entries: [legacy] }),
    );
    expect(html).toContain("Mục này chưa có liên kết vị trí");
    expect(html).not.toContain('href="');
    expect(
      renderToStaticMarkup(
        createElement(StudyNotebookEntries, {
          entries: [legacy],
          filter: "saved",
        }),
      ),
    ).toContain("Không có mục phù hợp");
    expect(
      renderToStaticMarkup(
        createElement(StudyNotebookEntries, { entries: [] }),
      ),
    ).toContain("Chưa có câu hỏi");
  });
});
