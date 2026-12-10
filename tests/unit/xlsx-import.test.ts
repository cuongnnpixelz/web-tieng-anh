import { readFile } from "node:fs/promises";
import { expect, it } from "vitest";
import { parseWorkbook } from "@/features/imports/xlsx-import";
import { validateContent } from "@/features/imports/content-validation";

for (const [name, count] of [
  ["part5", 2],
  ["part6", 4],
  ["part7", 3],
  ["full-reading", 100],
] as const) {
  it("normalizes and validates " + name + " Excel template", async () => {
    const { payload, locate } = await parseWorkbook(
      await readFile("templates/" + name + ".xlsx"),
    );
    expect(payload.questions).toHaveLength(count);
    const checked = validateContent(payload, new Map());
    expect(checked.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(checked.package?.test.kind).toBe(
      count === 100 ? "full_reading" : "practice_set",
    );
    payload.questions[0].correctOption = 0;
    const issue = validateContent(payload, new Map()).issues.find(
      (i) => i.fieldPath === "/questions/0/correctOption",
    );
    expect(issue && locate(issue).message).toContain("cột DapAn");
  });
}
it("rejects malformed XLSX bytes", async () => {
  await expect(parseWorkbook(Buffer.from("not a workbook"))).rejects.toThrow();
});
