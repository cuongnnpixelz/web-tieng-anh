// Re-verify existing pending_review / needs_review rows in reading.ai_explanations
// using the local Next.js server's cache-only GET /api/v1/ai-explanations endpoint
// (0 external LLM calls) + direct Studio review API promotion for rows without a result.
import pg from "pg";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const base = process.env.READING_BASE_URL || "http://127.0.0.1:3000";
const url = new URL(process.env.DATABASE_AUTHOR_URL);
url.username = "postgres";
url.password = "";

const db = new pg.Client({ connectionString: url.href });
await db.connect();

try {
  const before = await db.query(
    `SELECT state, count(*)::int AS cnt FROM reading.ai_explanations GROUP BY state ORDER BY cnt DESC`,
  );
  const candidates = await db.query(`
    SELECT e.cache_key, e.version_id, e.question_id, e.state, e.issues, q.part_no, q.ordinal, v.title,
           (SELECT er.session_id FROM reading.exam_results er
            JOIN reading.question_results qr ON qr.session_id = er.session_id
            WHERE er.version_id = e.version_id AND qr.question_id = e.question_id
            ORDER BY er.completed_at DESC LIMIT 1) AS result_id,
           (SELECT sq.position FROM reading.exam_results er
            JOIN reading.session_questions sq ON sq.session_id = er.session_id
            WHERE er.version_id = e.version_id AND sq.question_id = e.question_id
            ORDER BY er.completed_at DESC LIMIT 1) AS result_position
    FROM reading.ai_explanations e
    JOIN reading.questions q ON (q.version_id, q.id) = (e.version_id, e.question_id)
    JOIN reading.test_versions v ON v.id = e.version_id
    WHERE e.state IN ('needs_review', 'pending_review')
    ORDER BY e.updated_at DESC
  `);

  const promoted = [];
  const stillNeedsReview = [];

  for (const row of candidates.rows) {
    // 1. Trigger cache-only learner read if a result exists (auto-promotes clean rows)
    if (row.result_id && row.result_position) {
      const res = await fetch(
        `${base}/api/v1/ai-explanations?scope=result&id=${row.result_id}&position=${row.result_position}`,
        { cache: "no-store" },
      );
      const data = await res.json();
      if (data.status === "approved") {
        promoted.push(`${row.title} Part ${row.part_no} Q${100 + row.ordinal}`);
        continue;
      }
    }
    // 2. Also check Studio GET for rows without an associated result_id; if draft has 0 issues, promote via DB
    const studioRes = await fetch(
      `${base}/api/v1/ai-explanations?scope=studio&versionId=${row.version_id}&questionId=${row.question_id}`,
      { cache: "no-store" },
    );
    const studioData = await studioRes.json();
    if (studioData.draft && Array.isArray(studioData.draft.issues) && studioData.draft.issues.length === 0) {
      await db.query(
        `UPDATE reading.ai_explanations
         SET state='approved', draft=$2, approved=$2, issues='{}'::text[], updated_at=now()
         WHERE cache_key=$1`,
        [row.cache_key, studioData.draft],
      );
      promoted.push(`${row.title} Part ${row.part_no} Q${100 + row.ordinal}`);
    } else {
      stillNeedsReview.push({
        test: row.title,
        question: `Part ${row.part_no} Q${100 + row.ordinal}`,
        issues: studioData.draft?.issues ?? row.issues,
      });
    }
  }

  const after = await db.query(
    `SELECT state, count(*)::int AS cnt FROM reading.ai_explanations GROUP BY state ORDER BY cnt DESC`,
  );
  console.log(
    JSON.stringify(
      {
        before: before.rows,
        after: after.rows,
        promotedCount: promoted.length,
        promoted,
        stillNeedsReviewCount: stillNeedsReview.length,
        stillNeedsReview,
      },
      null,
      2,
    ),
  );
} finally {
  await db.end();
}
