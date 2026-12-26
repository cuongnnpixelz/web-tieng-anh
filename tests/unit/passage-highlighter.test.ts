import { describe, expect, it } from "vitest";
import { computeToolbarPosition } from "@/features/reading/passage-highlighter";

describe("computeToolbarPosition", () => {
  const viewport = { left: 0, top: 0, width: 1280, height: 800 };
  const toolbar = { width: 180, height: 40 };

  it("places toolbar above the selected range by default to avoid overlapping Dictionary Tra below", () => {
    const pos = computeToolbarPosition(
      { left: 300, top: 200, right: 420, bottom: 224 },
      toolbar,
      viewport,
    );
    expect(pos.top).toBe(152); // 200 - 40 - 8
    expect(pos.left).toBe(270); // centered over [300..420] = 360 - 90
  });

  it("falls back below selection when near top edge of viewport", () => {
    const pos = computeToolbarPosition(
      { left: 300, top: 20, right: 420, bottom: 44 },
      toolbar,
      viewport,
    );
    expect(pos.top).toBe(52); // 44 + 8
  });

  it("clamps horizontally within viewport bounds with 8px margin", () => {
    const leftEdge = computeToolbarPosition(
      { left: 5, top: 200, right: 40, bottom: 220 },
      toolbar,
      viewport,
    );
    expect(leftEdge.left).toBe(8);

    const rightEdge = computeToolbarPosition(
      { left: 1220, top: 200, right: 1275, bottom: 220 },
      toolbar,
      viewport,
    );
    expect(rightEdge.left).toBe(1092); // 1280 - 180 - 8
  });

  it("clamps vertically inside viewport when selection fills tall screen", () => {
    const pos = computeToolbarPosition(
      { left: 100, top: 10, right: 200, bottom: 790 },
      toolbar,
      viewport,
    );
    expect(pos.top).toBeGreaterThanOrEqual(8);
    expect(pos.top).toBeLessThanOrEqual(800 - 40 - 8);
  });
});
