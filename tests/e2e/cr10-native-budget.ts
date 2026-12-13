import { readFile } from "node:fs/promises";
import { Client } from "pg";

// Observe the real 12-start/minute policy; wait instead of weakening it or
// changing timestamps. Leave room for tests that create a retry session.
export async function waitForNativeStartBudget() {
  const config = JSON.parse(
    await readFile(
      process.env.CR10_ENV_FILE ?? ".local-run/cr10-test-env.json",
      "utf8",
    ),
  ) as { dbName: string; owner: string };
  const url = new URL(config.owner);
  if (
    !/^reading_cr10_\d+$/.test(config.dbName) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    url.pathname !== "/" + config.dbName
  )
    throw Error("Isolated CR10 budget check requires its dedicated database");
  while (true) {
    const db = new Client({ connectionString: config.owner });
    await db.connect();
    let usage: { count: number; wait_ms: number };
    try {
      usage = (
        await db.query<{ count: number; wait_ms: number }>(
          "SELECT count(*)::int AS count, greatest(0,extract(epoch FROM min(started_at)+interval '61 seconds'-clock_timestamp())*1000)::float8 AS wait_ms FROM reading.exam_sessions WHERE started_at>now()-interval '1 minute'",
        )
      ).rows[0];
    } finally {
      await db.end();
    }
    if (usage.count < 10) return;
    const delay = Math.min(60000, Math.max(500, Math.ceil(usage.wait_ms)));
    console.log(
      `CR10 respecting native session quota: waiting ${Math.ceil(delay / 1000)}s`,
    );
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
