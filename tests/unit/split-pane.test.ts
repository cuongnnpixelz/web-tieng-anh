import { describe, expect, it } from "vitest";
import {
  SPLIT_DEFAULT,
  SPLIT_MAX,
  SPLIT_MIN,
  SPLIT_STORAGE_KEY,
  clampSplitRatio,
  readSplitRatio,
  stepSplitRatio,
  writeSplitRatio,
} from "@/features/reading/split-pane";

describe("split-pane helpers", () => {
  it("clamps ratio strictly between 35 and 70", () => {
    expect(clampSplitRatio(10)).toBe(SPLIT_MIN);
    expect(clampSplitRatio(95)).toBe(SPLIT_MAX);
    expect(clampSplitRatio(52.4)).toBe(52.4);
    expect(clampSplitRatio(Number.NaN)).toBe(SPLIT_DEFAULT);
    expect(clampSplitRatio(Number.POSITIVE_INFINITY)).toBe(SPLIT_DEFAULT);
  });

  it("handles keyboard resizing and reset keys", () => {
    expect(stepSplitRatio(55, "ArrowLeft")).toBe(53);
    expect(stepSplitRatio(55, "ArrowRight")).toBe(57);
    expect(stepSplitRatio(35, "ArrowLeft")).toBe(35);
    expect(stepSplitRatio(70, "ArrowRight")).toBe(70);
    expect(stepSplitRatio(55, "Home")).toBe(35);
    expect(stepSplitRatio(55, "End")).toBe(70);
    expect(stepSplitRatio(64, "Enter")).toBe(55);
    expect(stepSplitRatio(55, "a")).toBeNull();
  });

  it("reads and writes localStorage safely with fallback to default", () => {
    expect(SPLIT_STORAGE_KEY).toBe("reading-split-ratio:v1");
    expect(readSplitRatio({ getItem: () => "62" })).toBe(62);
    expect(readSplitRatio({ getItem: () => "999" })).toBe(70);
    expect(readSplitRatio({ getItem: () => "abc" })).toBe(SPLIT_DEFAULT);
    expect(readSplitRatio({ getItem: () => null })).toBe(SPLIT_DEFAULT);
    expect(
      writeSplitRatio(
        {
          setItem: () => {
            throw new Error("blocked");
          },
        },
        60,
      ),
    ).toBe(false);
  });
});
