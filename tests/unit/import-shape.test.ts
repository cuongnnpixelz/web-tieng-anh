import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { validateImportShape } from "@/features/imports/validate-package";

describe("06R.2 input contract, shape only", () => {
  const demo = JSON.parse(
    readFileSync("templates/reading-import-example.json", "utf8"),
  ) as unknown;
  it("accepts the versioned DEMO fixture", () => {
    expect(validateImportShape(demo)).toEqual({ ok: true });
  });
  it("rejects an incomplete package and an unsupported schema version", () => {
    expect(validateImportShape({ schemaVersion: 1, questions: [] }).ok).toBe(
      false,
    );
    expect(
      validateImportShape({ ...(demo as object), schemaVersion: 99 }).ok,
    ).toBe(false);
  });
});
