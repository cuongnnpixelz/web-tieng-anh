import "server-only";
import { Pool, type QueryResultRow } from "pg";
import { localUrl } from "@/server/env";
import { ContentError } from "./content-service";
import type { Query } from "./content-write";

const pools = new Map<"app" | "author", Pool>();
export type OnRollback = (cleanup: () => Promise<void>) => void;

export async function withContentDb<T>(
  mode: "app" | "author",
  work: (query: Query, actor: string, onRollback: OnRollback) => Promise<T>,
) {
  const url =
    mode === "author"
      ? process.env.DATABASE_AUTHOR_URL
      : process.env.DATABASE_APP_URL;
  if (!url || !localUrl(url, ["postgres:", "postgresql:"]))
    throw new ContentError(
      503,
      "CONTENT_UNAVAILABLE",
      "Kết nối nội dung chưa được cấu hình.",
    );
  let pool = pools.get(mode);
  if (!pool) {
    pool = new Pool({
      connectionString: url,
      max: 4,
      connectionTimeoutMillis: 4000,
      statement_timeout: 10000,
    });
    pool.on("error", () =>
      console.error("Reading content database pool connection lost."),
    );
    pools.set(mode, pool);
  }
  const client = await pool.connect();
  const rollbackActions: (() => Promise<void>)[] = [];
  let commitStarted = false;
  let destroy = false;
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '5s'");
    const {
      rows: [guard],
    } = await client.query<{ ok: boolean }>(
      `
      SELECT NOT (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolreplication)
        AND pg_has_role(current_user, $1, 'USAGE')
        AND NOT pg_has_role(current_user, $2, 'USAGE')
        AND NOT has_column_privilege(current_user, 'reading.actors', 'kind', 'UPDATE')
        AND has_column_privilege(current_user, 'reading.answer_keys', 'correct_option','SELECT') = $3 AS ok
      FROM pg_catalog.pg_roles WHERE rolname = current_user`,
      [
        "reading_" + mode,
        mode === "author" ? "reading_app" : "reading_author",
        mode === "author",
      ],
    );
    if (!guard?.ok)
      throw new ContentError(
        503,
        "DATABASE_ROLE_INVALID",
        "Kết nối PostgreSQL phải dùng quyền giới hạn.",
      );
    await client.query("SET LOCAL reading.personal_access = 'on'");
    const {
      rows: [{ id: actor }],
    } = await client.query<{ id: string | null }>(
      "SELECT reading.initialize_personal_actor($1) AS id",
      [process.env.LEGACY_OWNER_AUTH_USER_ID || process.env.OWNER_AUTH_USER_ID || null],
    );
    if (!actor)
      throw new ContentError(503, "PERSONAL_ACTOR_UNAVAILABLE", "Hồ sơ cá nhân chưa sẵn sàng.");
    const query: Query = async <R>(sql: string, values?: unknown[]) => {
      const result = await client.query<R & QueryResultRow>(sql, values);
      return { rows: result.rows };
    };
    const value = await work(query, actor, (cleanup) =>
      rollbackActions.push(cleanup),
    );
    commitStarted = true;
    await client.query("COMMIT");
    return value;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      destroy = true;
    }
    // Once COMMIT was sent, the outcome may be unknown if the connection dropped.
    // Keep the objects in that case so a committed version cannot lose its media.
    if (!commitStarted) {
      const cleanup = await Promise.allSettled(
        rollbackActions.map((action) => action()),
      );
      if (cleanup.some((result) => result.status === "rejected"))
        console.error("Reading media cleanup failed after database rollback.");
    }
    throw error;
  } finally {
    client.release(destroy);
  }
}
