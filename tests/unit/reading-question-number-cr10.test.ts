import { describe, expect, it } from "vitest";
import { readingNumber } from "@/features/reading/question-number";

describe("Reading learner question numbers", () => {
  it("maps the complete source ordinal range to ETS 101–200", () => {
    expect(readingNumber(1)).toBe(101);
    expect(readingNumber(30)).toBe(130);
    expect(readingNumber(31)).toBe(131);
    expect(readingNumber(46)).toBe(146);
    expect(readingNumber(47)).toBe(147);
    expect(readingNumber(100)).toBe(200);
    for (let n = 1; n <= 100; n++) expect(readingNumber(n)).toBe(n + 100);
  });

  it("is idempotent for source ordinals and existing ETS inline labels", () => {
    for (let n = 1; n <= 200; n++)
      expect(readingNumber(readingNumber(n))).toBe(readingNumber(n));
    expect(readingNumber(131)).toBe(131);
    expect(readingNumber(200)).toBe(200);
  });

  it("preserves zero, out-of-range, fractional and non-finite values", () => {
    for (const n of [
      -Infinity,
      -1,
      -0,
      0,
      0.5,
      1.5,
      99.5,
      100.5,
      201,
      Number.MAX_SAFE_INTEGER,
      Infinity,
      NaN,
    ])
      expect(readingNumber(n)).toBe(n);
  });
});
