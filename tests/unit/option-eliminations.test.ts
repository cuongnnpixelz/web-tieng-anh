import { describe, expect, it } from "vitest";
import {
  clearOptionElimination,
  eliminationStorageKey,
  loadEliminations,
  saveEliminations,
  toggleElimination,
} from "@/features/reading/option-eliminations";

describe("option-eliminations", () => {
  it("toggles an option on and off for a question", () => {
    const added = toggleElimination({}, "q1", 2);
    expect(added.q1).toEqual([2]);
    const removed = toggleElimination(added, "q1", 2);
    expect(removed.q1).toBeUndefined();
  });

  it("refuses to strike through the currently selected option", () => {
    const unchanged = toggleElimination({}, "q1", 3, 3);
    expect(unchanged).toEqual({});
  });

  it("clears strike when an eliminated option is subsequently selected", () => {
    const struck = toggleElimination({}, "q1", 1);
    const cleared = clearOptionElimination(struck, "q1", 1);
    expect(cleared.q1).toBeUndefined();
  });

  it("keeps other eliminated options when clearing or toggling one option", () => {
    const both = toggleElimination(toggleElimination({}, "q1", 1), "q1", 3);
    expect(both.q1).toEqual([1, 3]);
    const remaining = clearOptionElimination(both, "q1", 1);
    expect(remaining.q1).toEqual([3]);
  });

  it("recovers safely from malformed JSON, invalid values, and storage write errors", () => {
    expect(loadEliminations({ getItem: () => "bad" }, "s1")).toEqual({});
    expect(
      loadEliminations(
        {
          getItem: () => JSON.stringify({ q1: [1, 5, "x", 2, 2], q2: [] }),
        },
        "s1",
      ),
    ).toEqual({ q1: [1, 2] });
    expect(
      saveEliminations(
        {
          setItem: () => {
            throw new Error("denied");
          },
        },
        "s1",
        { q1: [1] },
      ),
    ).toBe(false);
    expect(eliminationStorageKey("s1")).toBe("reading-eliminations:v1:s1");
  });
});
