import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

// This suite never reads native DB URLs, opens a socket, or invokes a provider.
// All records below are self-authored DEMO data in one ephemeral WASM instance.
const alice = "00000000-0000-4000-8000-000000000901";
const bob = "00000000-0000-4000-8000-000000000902";
const tokenA = "00000000-0000-4000-8000-000000000903";
const tokenB = "00000000-0000-4000-8000-000000000904";
let db: PGlite;
let actorA: string;
let actorB: string;
let versionId: string;

async function asRole(role: "reading_app" | "reading_author", subject = alice) {
  await db.exec("SET LOCAL ROLE " + role);
  await db.query("SELECT set_config('reading.auth_subject',$1,true)", [
    subject,
  ]);
}
async function deny(sql: string, values: unknown[], code: string) {
  await db.exec("SAVEPOINT expected_denial");
  try {
    await expect(db.query(sql, values)).rejects.toMatchObject({ code });
  } finally {
    await db.exec("ROLLBACK TO expected_denial; RELEASE expected_denial");
  }
}
async function cache(
  action: string,
  key: string,
  token: string | null = null,
  payload: unknown = null,
  kind = "lexical",
) {
  return (
    await db.query<{ value: { status: string; payload?: unknown } | null }>(
      "SELECT reading.dictionary_cache($1,$2,$3,$4,$5,'mock','DEMO',100) AS value",
      [action, kind, key, token, payload],
    )
  ).rows[0].value;
}
async function insertStrictMock() {
  return (
    await db.query<{ id: string }>(
      "INSERT INTO reading.exam_sessions(actor_id,version_id,mode,started_at,deadline_at) VALUES($1,$2,'full_reading',now(),now()+interval '75 minutes') RETURNING id",
      [actorA, versionId],
    )
  ).rows[0].id;
}

describe("CR09 dictionary SQL security on isolated PGlite", () => {
  beforeAll(async () => {
    db = new PGlite();
    for (const name of readdirSync("supabase/migrations")
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      await db.exec(readFileSync("supabase/migrations/" + name, "utf8"));
    }
    const actors = await db.query<{ id: string }>(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES('administrator',$1),('learner',$2) RETURNING id",
      [alice, bob],
    );
    actorA = actors.rows[0].id;
    actorB = actors.rows[1].id;
    const collection = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.test_collections(slug,title) VALUES('cr09-sql-security-demo','DEMO') RETURNING id",
      )
    ).rows[0].id;
    const test = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.tests(collection_id,slug) VALUES($1,'cr09-sql-security-demo') RETURNING id",
        [collection],
      )
    ).rows[0].id;
    versionId = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.test_versions(test_id,version_no,title,kind,is_demo) VALUES($1,1,'DEMO','full_reading',true) RETURNING id",
        [test],
      )
    ).rows[0].id;
  });
  beforeEach(async () => {
    await db.exec("BEGIN");
  });
  afterEach(async () => {
    await db.exec("ROLLBACK; RESET ROLE");
  });
  afterAll(async () => {
    await db?.close();
  });

  it("enables RLS on every new table and withholds direct tables and cache RPC from app", async () => {
    const rows = (
      await db.query<{ relname: string; relrowsecurity: boolean }>(
        "SELECT relname,relrowsecurity FROM pg_class WHERE relnamespace='reading'::regnamespace AND relkind='r' AND (relname LIKE 'dictionary_%' OR relname LIKE 'dict_%_cache')",
      )
    ).rows;
    expect(rows).toHaveLength(11);
    expect(rows.every((row) => row.relrowsecurity)).toBe(true);
    await asRole("reading_app");
    await deny("SELECT * FROM reading.dictionary_words", [], "42501");
    await deny("SELECT * FROM reading.dictionary_word_sources", [], "42501");
    await deny("SELECT * FROM reading.dictionary_word_lookups", [], "42501");
    await deny("SELECT * FROM reading.dict_context_cache", [], "42501");
    await deny("SELECT * FROM reading.answer_keys", [], "42501");
    await deny(
      "SELECT reading.dictionary_cache('get','lexical',$1,NULL,NULL,'mock','DEMO',100)",
      ["a".repeat(64)],
      "42501",
    );
  });

  it("filters foreign words and prevents changing their ownership", async () => {
    await db.query(
      "INSERT INTO reading.dictionary_words(actor_id,term,normalized) VALUES($1,'DEMO private A','demo a'),($2,'DEMO private B','demo b')",
      [actorA, actorB],
    );
    await asRole("reading_author");
    expect(
      (await db.query("SELECT term FROM reading.dictionary_words")).rows,
    ).toEqual([{ term: "DEMO private A" }]);
    await deny(
      "INSERT INTO reading.dictionary_words(actor_id,term,normalized) VALUES($1,'forged DEMO','forged')",
      [actorB],
      "42501",
    );
    await deny(
      "UPDATE reading.dictionary_words SET actor_id=$1",
      [actorB],
      "42501",
    );
    expect(
      (
        await db.query(
          "UPDATE reading.dictionary_words SET note='foreign write' WHERE actor_id=$1 RETURNING id",
          [actorB],
        )
      ).rows,
    ).toHaveLength(0);
  });

  it("rejects cross-owner collection membership and highlight word references", async () => {
    const foreignWord = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.dictionary_words(actor_id,term,normalized) VALUES($1,'DEMO foreign','foreign') RETURNING id",
        [actorB],
      )
    ).rows[0].id;
    const ownCollection = (
      await db.query<{ id: string }>(
        "INSERT INTO reading.dictionary_collections(actor_id,name) VALUES($1,'DEMO owner collection') RETURNING id",
        [actorA],
      )
    ).rows[0].id;
    await asRole("reading_author");
    await deny(
      "INSERT INTO reading.dictionary_memberships(actor_id,word_id,collection_id) VALUES($1,$2,$3)",
      [actorA, foreignWord, ownCollection],
      "23503",
    );
    await deny(
      "INSERT INTO reading.dictionary_highlights(actor_id,term,source,word_id) VALUES($1,'DEMO',$2,$3)",
      [actorA, { quote: "DEMO" }, foreignWord],
      "23503",
    );
  });

  it("blocks an actor globally during a strict mock, including direct author reads and writes", async () => {
    await db.query(
      "INSERT INTO reading.dictionary_words(actor_id,term,normalized) VALUES($1,'DEMO saved','demo')",
      [actorA],
    );
    await db.query(
      "INSERT INTO reading.dict_lexical_cache(cache_key,payload,expires_at) VALUES($1,$2,now()+interval '1 day')",
      ["d".repeat(64), { term: "DEMO cached" }],
    );
    const sessionId = await insertStrictMock();
    await asRole("reading_app");
    expect(
      (
        await db.query<{ blocked: boolean }>(
          "SELECT reading.dictionary_mock_active() AS blocked",
        )
      ).rows[0].blocked,
    ).toBe(true);
    await deny("SELECT reading.dictionary_assert_allowed()", [], "P0903");
    await asRole("reading_author");
    await deny("SELECT * FROM reading.dictionary_words", [], "P0903");
    await deny(
      "INSERT INTO reading.dictionary_words(actor_id,term,normalized) VALUES($1,'DEMO bypass','bypass')",
      [actorA],
      "P0903",
    );
    await deny("SELECT * FROM reading.dict_lexical_cache", [], "P0903");
    await deny("SELECT * FROM reading.dictionary_word_lookups", [], "P0903");
    await asRole("reading_app", bob);
    expect(
      (
        await db.query<{ blocked: boolean }>(
          "SELECT reading.dictionary_mock_active() AS blocked",
        )
      ).rows[0].blocked,
    ).toBe(false);
    await db.exec("RESET ROLE");
    await db.query(
      "UPDATE reading.exam_sessions SET status='locked',locked_at=now() WHERE id=$1",
      [sessionId],
    );
    await asRole("reading_app");
    expect(
      (
        await db.query<{ actor: string }>(
          "SELECT reading.dictionary_assert_allowed() AS actor",
        )
      ).rows[0].actor,
    ).toBe(actorA);
  });

  it("deduplicates a cache lease and separates lexical, contextual and translation stores", async () => {
    await asRole("reading_author");
    const key = "a".repeat(64);
    expect(await cache("get", key)).toBeNull();
    expect(await cache("claim", key, tokenA)).toEqual({ status: "claimed" });
    expect(await cache("claim", key, tokenB)).toEqual({ status: "busy" });
    expect(
      await cache("complete", key, tokenA, {
        term: "DEMO",
        meaningVi: "Dữ liệu thử",
      }),
    ).toEqual({ status: "ready" });
    expect(await cache("get", key)).toEqual({
      status: "ready",
      payload: { term: "DEMO", meaningVi: "Dữ liệu thử" },
    });
    expect(await cache("get", key, null, null, "contextual")).toBeNull();
    expect(await cache("get", key, null, null, "translation")).toBeNull();
  });

  it("prevents an expired claimant overwriting the current cache lease", async () => {
    await asRole("reading_author");
    const key = "b".repeat(64);
    expect(await cache("claim", key, tokenA)).toEqual({ status: "claimed" });
    await db.query(
      "UPDATE reading.dict_lexical_cache SET claimed_at=clock_timestamp()-interval '21 seconds' WHERE cache_key=$1",
      [key],
    );
    expect(await cache("claim", key, tokenB)).toEqual({ status: "claimed" });
    expect(
      await cache("complete", key, tokenA, { term: "stale DEMO" }),
    ).toEqual({ status: "stale" });
    expect(
      await cache("complete", key, tokenB, { term: "current DEMO" }),
    ).toEqual({ status: "ready" });
    expect((await cache("get", key))?.payload).toEqual({
      term: "current DEMO",
    });
  });

  it("rejects dynamic SQL identifiers supplied as cache kinds", async () => {
    await asRole("reading_author");
    await deny(
      "SELECT reading.dictionary_cache('get',$1,$2,NULL,NULL,'mock','DEMO',100)",
      ["lexical; DROP TABLE reading.dictionary_words", "c".repeat(64)],
      "P0922",
    );
    expect(
      (
        await db.query<{ name: string }>(
          "SELECT to_regclass('reading.dictionary_words')::text AS name",
        )
      ).rows[0].name,
    ).toBe("reading.dictionary_words");
  });

  it("isolates permanent word lookups per actor via RLS", async () => {
    await db.query(
      "INSERT INTO reading.dictionary_word_lookups(actor_id,normalized,term,entry) VALUES($1,'apply','Apply',$3),($2,'apply','apply',$4)",
      [
        actorA,
        actorB,
        { term: "Apply", meaningVi: "nộp đơn (A)", source: "ai" },
        { term: "apply", meaningVi: "áp dụng (B)", source: "ai" },
      ],
    );
    await asRole("reading_author");
    expect(
      (
        await db.query<{ term: string; meaning: string }>(
          "SELECT term, entry->>'meaningVi' AS meaning FROM reading.dictionary_word_lookups",
        )
      ).rows,
    ).toEqual([{ term: "Apply", meaning: "nộp đơn (A)" }]);
    await deny(
      "INSERT INTO reading.dictionary_word_lookups(actor_id,normalized,term,entry) VALUES($1,'forged','forged',$2)",
      [actorB, { term: "forged", meaningVi: "x", source: "ai" }],
      "42501",
    );
    await deny(
      "UPDATE reading.dictionary_word_lookups SET actor_id=$1",
      [actorB],
      "42501",
    );
  });

  it("backfills legacy word cache entries into dictionary_word_lookups choosing oldest per actor", async () => {
    const upgradeDb = new PGlite();
    try {
      const migrations = readdirSync("supabase/migrations")
        .filter((name) => name.endsWith(".sql"))
        .sort();
      const target = "20261222100000_dictionary_word_lookups.sql";
      for (const name of migrations) {
        if (name === target) break;
        await upgradeDb.exec(readFileSync("supabase/migrations/" + name, "utf8"));
      }
      const actors = await upgradeDb.query<{ id: string }>(
        "INSERT INTO reading.actors(kind,auth_user_id) VALUES('administrator',$1),('learner',$2) RETURNING id",
        [alice, bob],
      );
      const a1 = actors.rows[0].id;
      const a2 = actors.rows[1].id;
      const kOld = "1".repeat(64);
      const kNew = "2".repeat(64);
      const kApplied = "3".repeat(64);
      const kActorB = "4".repeat(64);
      const kOrphan = "5".repeat(64);
      const kFailed = "6".repeat(64);
      const kPhrase = "7".repeat(64);
      // Oldest Apply (>30 days expired) in context cache + newer apply in lexical cache
      await upgradeDb.query(
        "INSERT INTO reading.dict_context_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-10-01T00:00:00Z','2026-10-31T00:00:00Z')",
        [kOld, { term: "Apply", meaningVi: "nộp đơn (cũ nhất)", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_lexical_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-12-01T00:00:00Z','2026-12-31T00:00:00Z')",
        [kNew, { term: "apply", meaningVi: "áp dụng (mới hơn)", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_context_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-11-01T00:00:00Z','2026-12-01T00:00:00Z')",
        [kApplied, { term: "applied", meaningVi: "đã nộp đơn", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_context_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-11-15T00:00:00Z','2026-12-15T00:00:00Z')",
        [kActorB, { term: "apply", meaningVi: "áp dụng (hồ sơ B)", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_lexical_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-11-10T00:00:00Z','2026-12-10T00:00:00Z')",
        [kOrphan, { term: "orphan", meaningVi: "không có nhật ký", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_lexical_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-11-10T00:00:00Z','2026-12-10T00:00:00Z')",
        [kFailed, { term: "failedword", meaningVi: "chỉ có lượt lỗi", source: "ai" }],
      );
      await upgradeDb.query(
        "INSERT INTO reading.dict_translation_cache(cache_key,payload,updated_at,expires_at) VALUES($1,$2,'2026-11-10T00:00:00Z','2026-12-10T00:00:00Z')",
        [kPhrase, { term: "apply for", meaningVi: "nộp đơn xin", source: "ai" }],
      );
      await upgradeDb.query(
        `INSERT INTO reading.dictionary_usage(actor_id,cache_key,provider,model,state,created_at) VALUES
          ($1,$3,'groq','model-old','completed','2026-10-01T00:00:00Z'),
          ($1,$4,'groq','model-new','completed','2026-12-01T00:00:00Z'),
          ($1,$5,'groq','model-old','completed','2026-11-01T00:00:00Z'),
          ($2,$6,'groq','model-b','completed','2026-11-15T00:00:00Z'),
          ($1,$7,'groq','model-fail','failed','2026-11-10T00:00:00Z'),
          ($1,$8,'groq','model-phrase','completed','2026-11-10T00:00:00Z')`,
        [a1, a2, kOld, kNew, kApplied, kActorB, kFailed, kPhrase],
      );
      await upgradeDb.exec(
        readFileSync("supabase/migrations/" + target, "utf8"),
      );
      const migrated = (
        await upgradeDb.query<{
          actor_id: string;
          normalized: string;
          term: string;
          meaning: string;
          model: string;
        }>(
          "SELECT actor_id, normalized, term, entry->>'meaningVi' AS meaning, model FROM reading.dictionary_word_lookups ORDER BY actor_id, normalized",
        )
      ).rows;
      expect(migrated).toEqual(
        [
          {
            actor_id: a1,
            normalized: "applied",
            term: "applied",
            meaning: "đã nộp đơn",
            model: "model-old",
          },
          {
            actor_id: a1,
            normalized: "apply",
            term: "Apply",
            meaning: "nộp đơn (cũ nhất)",
            model: "model-old",
          },
          {
            actor_id: a2,
            normalized: "apply",
            term: "apply",
            meaning: "áp dụng (hồ sơ B)",
            model: "model-b",
          },
        ].sort((x, y) =>
          (x.actor_id + x.normalized).localeCompare(y.actor_id + y.normalized),
        ),
      );
    } finally {
      await upgradeDb.close();
    }
  });

  it("does not resolve a disabled actor or take identity from caller-controlled search_path", async () => {
    await db.query("UPDATE reading.actors SET disabled_at=now() WHERE id=$1", [
      actorA,
    ]);
    await asRole("reading_app");
    await db.exec("SET LOCAL search_path=pg_temp,public");
    await deny("SELECT reading.dictionary_assert_allowed()", [], "P0901");
  });
});
