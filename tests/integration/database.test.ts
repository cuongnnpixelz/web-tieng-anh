import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const migrations = readdirSync("supabase/migrations")
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync("supabase/migrations/" + file, "utf8"));

const alice = "00000000-0000-4000-8000-000000000101";
const bob = "00000000-0000-4000-8000-000000000102";
let db: PGlite;

async function becomeApp(subject?: string) {
  await db.exec("SET ROLE reading_app");
  if (subject)
    await db.query("SELECT set_config('reading.auth_subject', $1, false)", [
      subject,
    ]);
}

describe("disposable PostgreSQL engine — Foundation migrations", () => {
  beforeEach(async () => {
    db = new PGlite();
    for (const migration of migrations) await db.exec(migration);
  });
  afterEach(async () => db.close());

  it("recreates the reviewed schema from migrations on a clean instance", async () => {
    const result = await db.query<{ count: number }>(
      "SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'reading' AND table_type = 'BASE TABLE'",
    );
    expect(result.rows[0]?.count).toBe(63);
    expect(
      (await db.query<{ name: string }>(
        "SELECT to_regclass('reading.ai_passage_translations')::text AS name",
      )).rows[0]?.name,
    ).toBe("reading.ai_passage_translations");
    expect(
      (await db.query<{ name: string }>(
        "SELECT to_regclass('reading.practice_checks')::text AS name",
      )).rows[0]?.name,
    ).toBe("reading.practice_checks");
  });

  it("creates a single personal actor on an empty database", async () => {
    await becomeApp();
    await db.exec("SET reading.personal_access = 'on'");
    const first = await db.query<{ id: string }>("SELECT reading.initialize_personal_actor(NULL) AS id");
    expect(first.rows[0]).toMatchObject({ id: expect.any(String) });
    expect(await db.query("SELECT reading.initialize_personal_actor(NULL) AS id"))
      .toMatchObject({ rows: first.rows });
    await expect(db.query("SELECT * FROM reading.answer_keys")).rejects.toMatchObject({ code: "42501" });
    await expect(db.query("DELETE FROM reading.personal_workspace")).rejects.toMatchObject({ code: "42501" });
    await db.exec("RESET ROLE");
    expect((await db.query("SELECT id, auth_user_id FROM reading.actors")).rows)
      .toEqual([{ ...first.rows[0], auth_user_id: null }]);
  });

  it("requires a specific legacy UUID when two Owners are eligible", async () => {
    const old = await db.query(
      "INSERT INTO reading.actors(auth_user_id,kind) VALUES ($1,'administrator'),($2,'administrator') RETURNING id",
      [alice, bob],
    );
    await becomeApp();
    await db.exec("SET reading.personal_access = 'on'");
    await expect(db.query("SELECT reading.initialize_personal_actor(NULL)"))
      .rejects.toMatchObject({ code: "P0409" });
    expect((await db.query("SELECT reading.initialize_personal_actor($1) AS id", [bob])).rows)
      .toEqual([old.rows[1]]);
  });

  it("limits the identity runtime to its current subject and permitted profile columns", async () => {
    await db.query(
      "INSERT INTO reading.actors (auth_user_id, kind) VALUES ($1, 'learner'), ($2, 'administrator')",
      [alice, bob],
    );
    await db.exec(
      "INSERT INTO reading.profiles (actor_id, display_name) SELECT id, 'Profile' FROM reading.actors",
    );
    await becomeApp();
    expect((await db.query("SELECT id FROM reading.actors")).rows).toHaveLength(
      0,
    );
    await becomeApp(alice);
    expect(
      (await db.query("SELECT auth_user_id, kind FROM reading.actors")).rows,
    ).toEqual([{ auth_user_id: alice, kind: "learner" }]);
    expect(
      (await db.query("SELECT display_name FROM reading.profiles")).rows,
    ).toHaveLength(1);
    await db.query(
      "INSERT INTO reading.actors (auth_user_id, kind) VALUES ($1, 'learner') ON CONFLICT (auth_user_id) DO NOTHING",
      [alice],
    );
    expect(
      (
        await db.query(
          "UPDATE reading.profiles SET display_name = $1 RETURNING display_name",
          ["My profile"],
        )
      ).rows,
    ).toEqual([{ display_name: "My profile" }]);
    expect(
      (
        await db.query(
          "UPDATE reading.profiles p SET display_name = 'Forbidden' FROM reading.actors a WHERE p.actor_id = a.id AND a.auth_user_id = $1 RETURNING p.display_name",
          [bob],
        )
      ).rows,
    ).toHaveLength(0);
    await expect(
      db.query("UPDATE reading.actors SET kind = 'administrator'"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query(
        "INSERT INTO reading.actors (auth_user_id, kind) VALUES ($1, 'administrator')",
        [alice],
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query(
        "INSERT INTO reading.actors (auth_user_id, kind) VALUES ($1, 'learner')",
        [bob],
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("withholds answer keys, explanations and administrative writes even from the BFF role", async () => {
    await becomeApp(alice);
    await expect(
      db.query("SELECT * FROM reading.answer_keys"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("SELECT * FROM reading.question_explanations"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("UPDATE reading.test_versions SET status = 'published'"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("SELECT guest_token_hash FROM reading.actors"),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("withholds the schema from provider-facing roles without a runtime grant", async () => {
    await db.exec("CREATE ROLE authenticated NOLOGIN; SET ROLE authenticated");
    await expect(
      db.query("SELECT * FROM reading.answer_keys"),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      db.query("SELECT id FROM reading.actors"),
    ).rejects.toMatchObject({ code: "42501" });
  });
});
