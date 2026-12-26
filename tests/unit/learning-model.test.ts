import { describe, expect, it } from "vitest";
import {
  filtersFrom,
  pct,
  recommendations,
  type Analytics,
} from "@/features/learning/model";
const empty: Analytics = {
  counts: {
    total: 0,
    correct: 0,
    incorrect: 0,
    unanswered: 0,
    accuracyPct: null,
  },
  attempts: 0,
  duration_ms: 0,
  average: null,
  best: null,
  answered: 0,
  goal: null,
  latest_score: null,
  best_score: null,
  score_points: 0,
  full_attempts: 0,
  pending_wrong: 0,
  repeated_wrong: 0,
  parts: [],
  activity: [],
};
describe("Reading learner analytics", () => {
  it("keeps a missing accuracy distinct from an observed zero", () => {
    expect(pct(empty.counts.accuracyPct)).toBe("—");
    expect(pct(0)).toBe("0%");
    expect(recommendations(empty)[0].href).toContain("full_reading");
  });
  it("validates calendar dates, cursors, mode and status", () => {
    const parse = (value: string) => filtersFrom(new URLSearchParams(value));
    expect(parse("from=2026-02-29")).toBeNull();
    expect(parse("from=2026-12-11&to=2026-12-10")).toBeNull();
    expect(parse("mode=listening")).toBeNull();
    expect(parse("cursorAt=2026-12-10T11%3A10%3A00Z")).toBeNull();
    expect(parse("mode=wrong_retry&from=2026-12-11&bucket=day")).toEqual({
      mode: "wrong_retry",
      from: "2026-12-11",
      bucket: "day",
    });
  });
  it("uses the approved 15-question threshold and a real Reading score for goal recommendations", () => {
    const part = (total: number) => [
      {
        part: 5,
        attempts: 1,
        counts: {
          total,
          correct: 0,
          incorrect: 0,
          unanswered: total,
          accuracyPct: 0,
        },
        latest: 0,
      },
    ];
    expect(
      recommendations({
        ...empty,
        attempts: 1,
        full_attempts: 1,
        parts: part(14),
      }),
    ).toEqual([]);
    expect(
      recommendations({
        ...empty,
        attempts: 1,
        full_attempts: 1,
        parts: part(15),
      })[0].href,
    ).toBe("/reading?part=5");
    expect(
      recommendations({
        ...empty,
        attempts: 1,
        full_attempts: 1,
        goal: 400,
        latest_score: 380,
      })[0].text,
    ).toContain("20 điểm");
    expect(
      recommendations({ ...empty, attempts: 1, full_attempts: 1, goal: 400 }),
    ).toEqual([]);
  });

  it("accepts valid error causes and rejects unknown causes in filtersFrom", () => {
    expect(filtersFrom(new URLSearchParams("cause=paraphrase_trap"))).toEqual({
      cause: "paraphrase_trap",
    });
    expect(filtersFrom(new URLSearchParams("cause=vocab&part=7"))).toEqual({
      cause: "vocab",
      part: "7",
    });
    expect(filtersFrom(new URLSearchParams("cause=unknown_reason"))).toBeNull();
  });
});
