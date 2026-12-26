import { describe, expect, it } from "vitest";
import {
  addPassageHighlight,
  findOverlappingHighlights,
  highlightStorageKey,
  loadPassageHighlights,
  removePassageHighlight,
  savePassageHighlights,
  type PassageHighlight,
} from "@/features/reading/passage-highlights";

const sampleAnchor = {
  quote: "quarterly report",
  start: 10,
  end: 26,
  unit: "cp" as const,
  block: "b-1",
  field: "text",
  question: "",
  passage: "p-1",
};

describe("passage-highlights store", () => {
  it("adds a highlight and replaces style when re-applied to the exact same anchor", () => {
    const first = addPassageHighlight([], sampleAnchor, "yellow", "h1");
    expect(first).toHaveLength(1);
    expect(first[0]?.style).toBe("yellow");

    const updated = addPassageHighlight(first, sampleAnchor, "pink", "h2");
    expect(updated).toHaveLength(1);
    expect(updated[0]?.style).toBe("pink");
  });

  it("finds overlapping highlights in the same container and removes by id", () => {
    const list = addPassageHighlight([], sampleAnchor, "green", "h1");
    const overlaps = findOverlappingHighlights(list, {
      ...sampleAnchor,
      quote: "report",
      start: 20,
      end: 26,
    });
    expect(overlaps.map((h) => h.id)).toEqual(["h1"]);

    const otherPassage = findOverlappingHighlights(list, {
      ...sampleAnchor,
      passage: "p-2",
    });
    expect(otherPassage).toEqual([]);

    expect(removePassageHighlight(list, "h1")).toEqual([]);
  });

  it("caps stored highlights at 200 items", () => {
    let list: PassageHighlight[] = [];
    for (let i = 0; i < 210; i++) {
      list = addPassageHighlight(
        list,
        { ...sampleAnchor, start: i * 5, end: i * 5 + 4, quote: `w${i}` },
        "yellow",
        `id-${i}`,
      );
    }
    expect(list).toHaveLength(200);
    expect(list.at(-1)?.id).toBe("id-209");
  });

  it("recovers safely from malformed JSON, invalid entries, and quota errors in storage", () => {
    const broken = { getItem: () => "{not-json" };
    expect(loadPassageHighlights(broken, "v1")).toEqual([]);

    const partial = {
      getItem: () =>
        JSON.stringify([
          {
            ...sampleAnchor,
            id: "ok",
            style: "yellow",
          },
          {
            ...sampleAnchor,
            id: "bad-style",
            style: "blue",
          },
          {
            ...sampleAnchor,
            id: "bad-range",
            start: 10,
            end: 5,
            style: "pink",
          },
        ]),
    };
    const loaded = loadPassageHighlights(partial, "v1");
    expect(loaded.map((item) => item.id)).toEqual(["ok"]);

    const throwing = {
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(savePassageHighlights(throwing, "v1", [])).toBe(false);
    expect(highlightStorageKey("v1")).toBe("reading-highlights:v1:v1");
  });
});
