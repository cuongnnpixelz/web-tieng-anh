import pg from "pg";
import { existsSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const connectionString = process.env.DATABASE_WORKER_URL;
if (!connectionString) throw new Error("DATABASE_WORKER_URL is required.");
if (
  !["127.0.0.1", "localhost", "[::1]"].includes(
    new URL(connectionString).hostname,
  )
) {
  throw new Error(
    "This development runner requires a loopback PostgreSQL connection.",
  );
}
const client = new pg.Client({ connectionString, statement_timeout: 10000 });
const stop = new AbortController();
process.once("SIGINT", () => stop.abort());
process.once("SIGTERM", () => stop.abort());
const once = process.argv.includes("--once");
await client.connect();
try {
  const {
    rows: [role],
  } =
    await client.query(`SELECT NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb)
    AND pg_has_role(current_user,'reading_session_worker','USAGE')
    AND NOT pg_has_role(current_user,'reading_app','USAGE')
    AND NOT pg_has_role(current_user,'reading_author','USAGE')
    AND NOT has_column_privilege(current_user,'reading.answer_keys','correct_option','SELECT') AS ok
    FROM pg_catalog.pg_roles WHERE rolname=current_user`);
  if (!role?.ok)
    throw new Error("Use a restricted reading_session_worker login.");
  do {
    const {
      rows: [result],
    } = await client.query(
      "SELECT reading.exam_expire_due($1) AS locked",
      [40],
    );
    let handled = 0;
    while (handled < 40 && !stop.signal.aborted) {
      const {
        rows: [claim],
      } = await client.query("SELECT * FROM reading.worker_claim_score()");
      if (!claim) break;
      const {
        rows: [job],
      } = await client.query(
        "SELECT reading.worker_score_claim($1,$2) AS state",
        [claim.id, claim.token],
      );
      handled++;
      if (job.state !== "completed")
        console.warn("Reading scoring job:", job.state);
    }
    if (once || result.locked || handled)
      console.log(
        "Timed sessions locked:",
        result.locked,
        "Scoring jobs handled:",
        handled,
      );
    if (!once)
      await wait(result.locked === 40 || handled === 40 ? 250 : 1000, null, {
        signal: stop.signal,
      }).catch((error) => {
        if (error.name !== "AbortError") throw error;
      });
  } while (!once && !stop.signal.aborted);
} finally {
  await client.end();
}
