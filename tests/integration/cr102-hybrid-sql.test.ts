import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const migrations = readdirSync("supabase/migrations")
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync("supabase/migrations/" + file, "utf8"));

describe("CR10.2 hybrid OCR overlay & table/ocr evidence SQL contract", () => {
  let db: PGlite;
  beforeEach(async () => {
    db = new PGlite();
    for (const migration of migrations) await db.exec(migration);
  });
  afterEach(async () => db.close());

  it("preserves ocrOverlay on image blocks in reading.exam_blocks and supports field on evidence_refs", async () => {
    const versionId = "11111111-1111-4111-8111-111111111111";
    const mediaId = "22222222-2222-4222-8222-222222222222";
    const blocks = [
      {
        id: "img-1",
        kind: "image",
        mediaId,
        alt: "DEMO chart",
        ocrOverlay: {
          sourceWidth: 1000,
          sourceHeight: 500,
          spans: [
            {
              id: "s1",
              text: "Revenue 420",
              bboxPct: { x: 10, y: 20, w: 30, h: 5 },
            },
          ],
        },
      },
    ];
    const res = await db.query<{ value: unknown[] }>(
      "SELECT reading.exam_blocks($1::jsonb, $2::uuid) AS value",
      [JSON.stringify(blocks), versionId],
    );
    expect(res.rows[0]?.value[0]).toMatchObject({
      id: "img-1",
      kind: "image",
      ocrOverlay: blocks[0].ocrOverlay,
    });

    const cols = await db.query<{ column_name: string }>(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = 'reading' AND table_name = 'evidence_refs' AND column_name = 'field'",
    );
    expect(cols.rows).toHaveLength(1);

    const fnDefs = await db.query<{ name: string; src: string }>(
      `SELECT proname AS name, prosrc AS src FROM pg_proc
       WHERE pronamespace = 'reading'::regnamespace
         AND proname IN ('content_links_valid', 'exam_question_explanation', 'exam_review_window')`,
    );
    const byName = new Map(fnDefs.rows.map((r) => [r.name, r.src]));
    expect(byName.get("content_links_valid")).toContain("ocr:");
    expect(byName.get("content_links_valid")).toContain("table:");
    expect(byName.get("exam_question_explanation")).toContain("e.field");
    expect(byName.get("exam_review_window")).toContain("e.field");
  });
});
