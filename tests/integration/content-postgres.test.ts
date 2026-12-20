import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { Client, Pool, type QueryResultRow } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ContentPackage } from "@/features/imports/content-contract";
import {
  previewImport,
  publishVersion,
  saveDraft,
  stageImport,
  validateVersion,
} from "@/features/imports/content-service";
import type { Query } from "@/features/imports/content-write";
import type { Session } from "@/features/reading/contract";
import type {
  Result,
  PartResult,
  ReviewWindow,
  SubmissionStatus,
} from "@/features/reading/result-contract";

const connection = process.env.E2E_CONTENT_PG_OWNER_URL;
const subject = randomUUID();
const learner = randomUUID();
const dbName = "content_test_" + randomUUID().replaceAll("-", "");
const adminRole = "reading_author";
let pool: Pool;
let actorId: string;
let maintenance: Client;
let created = false;

function sample(file = "templates/reading-import-example.json") {
  return JSON.parse(readFileSync(file, "utf8")) as ContentPackage;
}

async function run<T>(
  role: string,
  user: string,
  work: (query: Query) => Promise<T>,
) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (role === adminRole) await client.query("SET LOCAL ROLE reading_author");
    if (role === "reading_app")
      await client.query("SET LOCAL ROLE reading_app");
    if (role === "reading_session_worker")
      await client.query("SET LOCAL ROLE reading_session_worker");
    await client.query("SELECT set_config('reading.auth_subject',$1,true)", [
      user,
    ]);
    const query: Query = async <R>(sql: string, values?: unknown[]) => {
      const result = await client.query<R & QueryResultRow>(sql, values);
      return { rows: result.rows };
    };
    const result = await work(query);
    await client.query("COMMIT");
    return result;
  } catch (failure) {
    await client.query("ROLLBACK");
    throw failure;
  } finally {
    client.release();
  }
}
const author = <T>(work: (query: Query) => Promise<T>) =>
  run(adminRole, subject, work);
const app = <T>(work: (query: Query) => Promise<T>, user = "") =>
  run("reading_app", user, work);
const owner = <T>(work: (query: Query) => Promise<T>) => run("", "", work);
const stage = (data: ContentPackage, key = randomUUID()) =>
  author((query) =>
    stageImport(
      query,
      actorId,
      key,
      Buffer.from(JSON.stringify(data)),
      data,
      null,
    ),
  );
const save = (id: string) => author((query) => saveDraft(query, actorId, id));
const check = (id: string, revision: number) =>
  author((query) => validateVersion(query, actorId, id, revision));
const publish = (id: string, revision: number, key = randomUUID()) =>
  author((query) => publishVersion(query, actorId, id, revision, key));

function exam<T>(name: string, values: unknown[], user: string = learner) {
  return app(async (query) => {
    const placeholders = values.map((_, index) => "$" + (index + 1)).join(",");
    const {
      rows: [row],
    } = await query<{ value: T }>(
      "SELECT reading." + name + "(" + placeholders + ") AS value",
      values,
    );
    return row.value;
  }, user);
}

async function openFixture(data: ContentPackage) {
  const file = await stage(data);
  expect(file.status).not.toBe("invalid");
  const draft = await save(file.id);
  await check(draft.id, draft.revision);
  await publish(draft.id, draft.revision);
  return { testId: draft.testId, versionId: draft.id };
}

async function openExam(setup: object) {
  const id = await exam<string>("exam_start", [setup, randomUUID()]);
  const writer = randomUUID();
  await exam("exam_writer", [id, writer, "claim"]);
  return { id, writer };
}

function freeze(
  id: string,
  writer: string,
  revision: number,
  key = randomUUID(),
) {
  return exam<SubmissionStatus>("exam_submit", [id, writer, revision, key]);
}

async function claim(id: string, retry = false, user = learner) {
  const {
    rows: [row],
  } = await app(
    (query) =>
      query<{ id: string; token: string }>(
        "SELECT * FROM reading.exam_claim_score($1,$2)",
        [id, retry],
      ),
    user,
  );
  return row;
}

async function score(id: string) {
  const job = await claim(id);
  expect(job).toBeDefined();
  expect(await exam("exam_score_claim", [id, job.token])).toBe("completed");
  return exam<Result>("exam_result", [id]);
}

describe.skipIf(!connection)("Reading pipeline on native PostgreSQL", () => {
  beforeAll(async () => {
    const url = new URL(connection!);
    if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
      throw new Error("Use a disposable loopback PostgreSQL instance.");
    maintenance = new Client({ connectionString: url.href });
    await maintenance.connect();
    await maintenance.query('CREATE DATABASE "' + dbName + '"');
    created = true;
    url.pathname = "/" + dbName;
    pool = new Pool({ connectionString: url.href });
    for (const name of readdirSync("supabase/migrations")
      .filter((file) => file.endsWith(".sql") && file !== "20261210130000_direct_personal_access.sql")
      .sort())
      await pool.query(readFileSync("supabase/migrations/" + name, "utf8"));
    const result = await pool.query<{ id: string }>(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES ('administrator',$1) RETURNING id",
      [subject],
    );
    actorId = result.rows[0].id;
    await pool.query(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES ('learner',$1)",
      [learner],
    );
  }, 30000);

  afterAll(async () => {
    await pool?.end();
    if (created) await maintenance.query('DROP DATABASE "' + dbName + '"');
    await maintenance?.end();
  });

  it("stages invalid input, keeps Preview answer-free, saves atomically, publishes DEMOs and retries safely", async () => {
    const invalid = sample();
    invalid.questions[0].options.pop();
    const badJob = await stage(invalid);
    expect(badJob.status).toBe("invalid");
    await expect(save(badJob.id)).rejects.toMatchObject({ status: 422 });
    expect((await pool.query("SELECT id FROM reading.tests")).rowCount).toBe(0);
    for (const [file, count] of [
      ["templates/reading-import-example.json", 9],
      ["tests/fixtures/reading-full-demo.json", 100],
    ] as const) {
      const data = sample(file);
      const key = randomUUID();
      const imported = await stage(data, key);
      expect(imported.status).toBe("preview_ready");
      expect((await stage(data, key)).id).toBe(imported.id);
      await expect(
        stage({ ...data, test: { ...data.test, title: "changed" } }, key),
      ).rejects.toMatchObject({ status: 409 });
      const preview = await author((query) =>
        previewImport(query, actorId, imported.id),
      );
      expect(preview.questions).toHaveLength(count);
      expect(JSON.stringify(preview)).not.toMatch(
        /correctOption|explanation|translationVi|evidence/,
      );
      const duplicate = await stage(data);
      const [a, b] = await Promise.all([save(imported.id), save(duplicate.id)]);
      expect(a).toEqual(b);
      expect(a.status).toBe("draft");
      expect(
        (
          await app((query) =>
            query("SELECT reading.read_published_content($1) AS value", [
              a.testId,
            ]),
          )
        ).rows[0].value,
      ).toBeNull();
      await expect(publish(a.id, a.revision)).rejects.toMatchObject({
        status: 409,
      });
      const validated = await check(a.id, a.revision);
      expect(validated.version.status).toBe("ready");
      const publishKey = randomUUID();
      const [first, next] = await Promise.all([
        publish(a.id, a.revision, publishKey),
        publish(a.id, a.revision, publishKey),
      ]);
      expect(first).toEqual(next);
      expect(first.status).toBe("published");
      const {
        rows: [proof],
      } = await pool.query<{
        question_count: string;
        key_count: string;
        version_count: string;
      }>(
        `SELECT (SELECT count(*) FROM reading.questions WHERE version_id=$1) AS question_count,
        (SELECT count(*) FROM reading.answer_keys WHERE version_id=$1) AS key_count,
        (SELECT count(*) FROM reading.test_versions WHERE test_id=$2) AS version_count`,
        [a.id, a.testId],
      );
      expect(proof).toEqual({
        question_count: String(count),
        key_count: String(count),
        version_count: "1",
      });
      expect(await save((await stage(data, key)).id)).toEqual(first);
      const {
        rows: [result],
      } = await app((query) =>
        query<{ value: { questions: unknown[] } }>(
          "SELECT reading.read_published_content($1) AS value",
          [a.testId],
        ),
      );
      expect(result.value.questions).toHaveLength(count);
      expect(JSON.stringify(result.value)).not.toMatch(
        /correctOption|explanation|translationVi|evidence|objectKey/,
      );
      console.info("PostgreSQL Published DEMO", data.test.slug, a.id, proof);
    }
  });

  it("rolls back a partial write and retries with the same staged job", async () => {
    const data = sample();
    data.test.slug = "rollback-demo";
    const imported = await stage(data);
    await expect(
      author((query) =>
        saveDraft(
          (sql, params) => {
            if (sql.startsWith("INSERT INTO reading.answer_keys"))
              throw new Error("Injected database failure");
            return query(sql, params);
          },
          actorId,
          imported.id,
        ),
      ),
    ).rejects.toThrow("Injected database failure");
    expect(
      (
        await pool.query(
          "SELECT id FROM reading.tests WHERE slug='rollback-demo'",
        )
      ).rowCount,
    ).toBe(0);
    expect((await save(imported.id)).revision).toBe(1);
  });

  it("invalidates a report on replacement, archives the old version, protects answers and blocks cross-version references", async () => {
    const data = sample();
    data.test.slug = "version-demo";
    const initial = await save((await stage(data)).id);
    await check(initial.id, initial.revision);
    const replacement = structuredClone(data);
    replacement.test.accessTier = "account";
    replacement.version = { id: initial.id, revision: 1, mode: "replace" };
    const edited = await save((await stage(replacement)).id);
    expect(edited).toMatchObject({
      id: initial.id,
      revision: 2,
      status: "draft",
    });
    await expect(publish(initial.id, 1)).rejects.toMatchObject({ status: 409 });
    await check(edited.id, 2);
    await publish(edited.id, 2);
    const listSql = "SELECT reading.read_published_content($1) AS value";
    expect(
      (await app((query) => query(listSql, [initial.testId]))).rows[0].value,
    ).toBeNull();
    expect(
      (await app((query) => query(listSql, [initial.testId]), learner)).rows[0]
        .value,
    ).not.toBeNull();

    const next = structuredClone(data);
    next.version = { id: edited.id, revision: 2, mode: "supersede" };
    const draft = await save((await stage(next)).id);
    const {
      rows: [question],
    } = await pool.query<{ id: string }>(
      "SELECT id FROM reading.questions WHERE version_id=$1 LIMIT 1",
      [initial.id],
    );
    await expect(
      owner((query) =>
        query("INSERT INTO reading.answer_options VALUES($1,$2,4,'other')", [
          draft.id,
          question.id,
        ]),
      ),
    ).rejects.toMatchObject({ code: "23503" });
    const summary = await pool.query(
      "SELECT needs_review FROM reading.evidence_refs WHERE version_id = $1",
      [draft.id],
    );
    expect(summary.rows).toContainEqual({ needs_review: true });
    await check(draft.id, 1);
    next.version = { id: draft.id, revision: 1, mode: "replace" };
    const revised = await save((await stage(next)).id);
    expect(revised.revision).toBe(2);
    const carried = await pool.query(
      "SELECT needs_review FROM reading.evidence_refs WHERE version_id = $1",
      [draft.id],
    );
    expect(carried.rows).toContainEqual({ needs_review: true });
    await check(draft.id, 2);
    await publish(draft.id, 2);
    const archived = await pool.query(
      "SELECT status FROM reading.test_versions WHERE id=$1",
      [initial.id],
    );
    expect(archived.rows).toEqual([{ status: "archived" }]);
    await expect(
      owner((query) =>
        query(
          "UPDATE reading.answer_keys SET correct_option=1 WHERE version_id=$1",
          [initial.id],
        ),
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      app(
        (query) => query("SELECT correct_option FROM reading.answer_keys"),
        learner,
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      app(
        (query) => query("SELECT payload FROM reading.content_packages"),
        learner,
      ),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      run(adminRole, learner, (query) =>
        query("SELECT reading.publish_content($1,1,$2)", [
          draft.id,
          randomUUID(),
        ]),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("keeps referenced media immutable and scopes disclosure to its Published version", async () => {
    const data = sample();
    data.test.slug = "media-demo";
    const id = randomUUID();
    const sha256 = "a".repeat(64);
    await pool.query(
      `INSERT INTO reading.media_assets(id,object_key,media_kind,content_type,byte_size,sha256,scan_state)
      VALUES($1,$2,'image','image/png',12,$3,'accepted')`,
      [id, id + ".png", sha256],
    );
    data.media.push({ id: "img", uploadId: id, sha256 });
    data.passages[0].blocks.push({
      id: "photo",
      kind: "image",
      mediaId: "img",
      alt: "Library doorway",
    });
    const version = await save((await stage(data)).id);
    const lookup = "SELECT reading.read_content_asset($1,$2) AS value";
    expect(
      (await app((query) => query(lookup, [version.id, id]))).rows[0].value,
    ).toBeNull();
    await check(version.id, 1);
    await publish(version.id, 1);
    expect(
      (await app((query) => query(lookup, [version.id, id]))).rows[0].value,
    ).toMatchObject({ id, sha256 });
    const startPractice = async (parts: number[]) =>
      (
        await app(
          (query) =>
            query<{ id: string }>("SELECT reading.exam_start($1,$2) AS id", [
              {
                testId: version.testId,
                versionId: version.id,
                mode: "practice",
                partNumbers: parts,
                durationMinutes: null,
              },
              randomUUID(),
            ]),
          learner,
        )
      ).rows[0].id;
    const assetInSession = (sessionId: string, user: string) =>
      app(
        (query) =>
          query("SELECT reading.exam_media($1,$2) AS value", [sessionId, id]),
        user,
      );
    const withImage = await startPractice([6]);
    const withoutImage = await startPractice([5]);
    expect(
      (await assetInSession(withImage, learner)).rows[0].value,
    ).toMatchObject({ id });
    expect((await assetInSession(withImage, subject)).rows[0].value).toBeNull();
    expect(
      (await assetInSession(withoutImage, learner)).rows[0].value,
    ).toBeNull();
    await expect(
      owner((query) =>
        query("DELETE FROM reading.media_assets WHERE id=$1", [id]),
      ),
    ).rejects.toMatchObject({ code: "23514" });
    await expect(
      owner((query) =>
        query(
          "UPDATE reading.media_assets SET object_key='changed' WHERE id=$1",
          [id],
        ),
      ),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("pins the exam manifest, enforces the selected Parts and isolates learner and guest sessions", async () => {
    const data = sample();
    data.test.slug = "exam-07r-integration";
    const first = await save((await stage(data)).id);
    await check(first.id, 1);
    await publish(first.id, 1);
    const base = { testId: first.testId, versionId: first.id };
    const start = (configuration: object, user = learner, key = randomUUID()) =>
      app(
        (query) =>
          query<{ id: string }>("SELECT reading.exam_start($1,$2) AS id", [
            configuration,
            key,
          ]),
        user,
      );
    await expect(
      start({ ...base, mode: "full_reading" }),
    ).rejects.toMatchObject({ message: "MODE_CONFIGURATION_INVALID" });
    await expect(
      start({
        ...base,
        mode: "practice",
        partNumbers: [6, 6],
        durationMinutes: 15,
      }),
    ).rejects.toMatchObject({ message: "MODE_CONFIGURATION_INVALID" });
    const options = {
      ...base,
      mode: "practice",
      partNumbers: [5, 6, 7],
      durationMinutes: 15,
    };
    const requestKey = randomUUID();
    const {
      rows: [{ id }],
    } = await start(options, learner, requestKey);
    expect((await start(options, learner, requestKey)).rows[0].id).toBe(id);
    const session = async (actor = learner) =>
      (
        await app(
          (query) =>
            query<{
              value: {
                versionId: string;
                answers: object;
                flags: number[];
                selectedParts: number[];
              } | null;
            }>("SELECT reading.exam_session_state($1) AS value", [id]),
          actor,
        )
      ).rows[0].value;
    expect(await session(subject)).toBeNull();
    expect(await session()).toMatchObject({
      versionId: first.id,
      selectedParts: [5, 6, 7],
    });
    const windowAt = (position: number) =>
      app(
        (query) =>
          query<{
            value: { questions: unknown[]; passages: unknown[] } | null;
          }>("SELECT reading.exam_content_window($1,$2) AS value", [
            id,
            position,
          ]),
        learner,
      );
    for (const [position, questions, passages] of [
      [1, 1, 0],
      [3, 4, 1],
      [7, 1, 1],
      [8, 1, 2],
      [9, 1, 3],
    ]) {
      const window = (await windowAt(position)).rows[0].value!;
      expect(window.questions).toHaveLength(questions);
      expect(window.passages).toHaveLength(passages);
      expect(JSON.stringify(window)).not.toMatch(
        /correctOption|explanation|translationVi|evidence/,
      );
    }
    expect((await windowAt(10)).rows[0].value).toBeNull();
    const writer = randomUUID();
    const other = randomUUID();
    const write = async (
      changes: object[],
      revision: number,
      actor = learner,
      writerId = writer,
      key = randomUUID(),
      rest: Record<string, unknown> = {},
    ) =>
      (
        await app(
          (query) =>
            query<{ value: unknown }>(
              "SELECT reading.exam_sync($1,$2,$3,$4,$5) AS value",
              [id, writerId, revision, key, { changes, ...rest }],
            ),
          actor,
        )
      ).rows[0].value;
    const acquire = async (writerId: string, operation: string) =>
      (
        await app(
          (query) =>
            query<{ value: unknown }>(
              "SELECT reading.exam_writer($1,$2,$3) AS value",
              [id, writerId, operation],
            ),
          learner,
        )
      ).rows[0].value;
    expect(await acquire(writer, "claim")).toMatchObject({
      owned: true,
      epoch: 1,
    });
    expect(await acquire(other, "claim")).toMatchObject({ owned: false });
    expect(await write([{ position: 1, option: 1 }], 0, subject)).toBeNull();
    await expect(
      write(
        [
          { position: 1, option: 2 },
          { position: 10, option: 1 },
        ],
        0,
      ),
    ).rejects.toMatchObject({
      message: "QUESTION_OUTSIDE_MANIFEST",
    });
    expect(await session()).toMatchObject({ answers: {}, revision: 0 });
    await expect(write([{ position: 1, option: 5 }], 0)).rejects.toMatchObject({
      message: "INVALID_OPTION",
    });
    const key = randomUUID();
    const changes = [
      { position: 1, option: 2, flagged: true },
      { position: 2, option: 1 },
    ];
    const ack = await write(changes, 0, learner, writer, key, { cursor: 2 });
    expect(
      await write(changes, 0, learner, writer, key, { cursor: 2 }),
    ).toEqual(ack);
    await expect(
      write(changes, 0, learner, writer, key, { cursor: 3 }),
    ).rejects.toMatchObject({ message: "IDEMPOTENCY_MISMATCH" });
    expect(await write([{ position: 1, option: 1 }], 0)).toMatchObject({
      error: "REVISION_CONFLICT",
      revision: 1,
    });
    expect(await session()).toMatchObject({
      answers: { 1: 2, 2: 1 },
      flags: [1],
      cursorPosition: 2,
    });
    expect(await acquire(other, "takeover")).toMatchObject({
      owned: true,
      epoch: 2,
    });
    expect(await write([{ position: 1, option: null }], 1)).toMatchObject({
      error: "WRITER_CONFLICT",
    });
    expect(await write(changes, 0, learner, other, key, { cursor: 2 })).toEqual(
      ack,
    );
    expect(
      await write(
        [
          { position: 1, option: null },
          { position: 2, option: null },
        ],
        1,
        learner,
        other,
      ),
    ).toMatchObject({ revision: 2 });
    expect(await session()).toMatchObject({ answers: {}, flags: [1] });

    const changed = structuredClone(data);
    changed.version = { id: first.id, revision: 1, mode: "supersede" };
    changed.questions[0].prompt =
      "The replacement passage is ___ than the old one.";
    const replacement = await save((await stage(changed)).id);
    await check(replacement.id, 1);
    await publish(replacement.id, 1);
    expect(await session()).toMatchObject({ versionId: first.id });
    expect(JSON.stringify((await windowAt(1)).rows[0].value)).not.toContain(
      "replacement passage",
    );
    await expect(start(options)).rejects.toMatchObject({
      message: "VERSION_CHANGED",
    });
    await pool.query(
      "UPDATE reading.exam_sessions SET started_at=now()-interval '20 minutes', active_segment_started_at=now()-interval '20 minutes', deadline_at=now()-interval '5 minutes' WHERE id=$1",
      [id],
    );
    const [late] = await Promise.all([
      write([{ position: 1, option: 1 }], 2, learner, other),
      run("reading_session_worker", "", (query) =>
        query("SELECT reading.exam_expire_due(20)"),
      ),
      session(),
    ]);
    expect(late).toMatchObject({
      error: expect.stringMatching(/^SESSION_(LOCKED|EXPIRED)$/),
    });
    expect(await session()).toMatchObject({
      status: "locked",
      answers: {},
      submission: { state: "queued", cause: "deadline" },
    });
    expect(
      (
        await pool.query(
          "SELECT 1 FROM reading.exam_submissions WHERE session_id=$1",
          [id],
        )
      ).rowCount,
    ).toBe(1);
    await expect(
      run("reading_session_worker", "", (query) =>
        query("SELECT * FROM reading.answer_keys"),
      ),
    ).rejects.toMatchObject({ code: "42501" });

    const {
      rows: [guest],
    } = await app(async (query) => {
      await query("SELECT set_config('reading.guest_digest',$1,true)", [
        "a".repeat(64),
      ]);
      return query<{ id: string }>("SELECT reading.exam_start($1,$2) AS id", [
        {
          ...base,
          versionId: replacement.id,
          mode: "practice",
          partNumbers: [7],
          durationMinutes: null,
        },
        randomUUID(),
      ]);
    });
    expect(guest.id).toBeDefined();
    expect(
      (
        await app((query) =>
          query("SELECT reading.exam_session_state($1) AS value", [guest.id]),
        )
      ).rows[0].value,
    ).toBeNull();
  });

  it("keeps the first Practice check, preserves atomic batches and honors pause", async () => {
    const data = sample();
    data.test.slug = "demo-cr062-practice";
    const fixture = await openFixture(data);
    const { id, writer } = await openExam({
      ...fixture,
      mode: "practice",
      partNumbers: [5],
      durationMinutes: null,
    });
    const state = () => exam<Session>("exam_session_state", [id]);
    const sync = (revision: number, patch: object) =>
      exam<Session>("exam_sync", [id, writer, revision, randomUUID(), patch]);
    const saved = await sync((await state()).revision, {
      changes: [{ position: 2, option: 2 }],
    });
    expect((await state()).checked).toEqual([]);
    const paused = await sync(saved.revision, { transition: "pause" });
    expect(
      await exam("exam_check_answer", [
        id,
        writer,
        paused.revision,
        randomUUID(),
        2,
        2,
      ]),
    ).toEqual({ error: "SESSION_PAUSED" });
    const resumed = await sync(paused.revision, { transition: "resume" });
    const args = [id, writer, resumed.revision, randomUUID(), 2, 2];
    const firstCheck = await exam("exam_check_answer", args);
    expect(firstCheck).toMatchObject({
      check: {
        position: 2,
        selectedOption: 2,
        correctOption: 1,
        firstAttemptCorrect: false,
      },
    });
    expect(await exam("exam_check_answer", args)).toEqual(firstCheck);
    const before = await state();
    expect(
      await sync(before.revision, {
        changes: [
          { position: 1, option: 1, flagged: true },
          { position: 2, option: null },
        ],
        cursor: 2,
      }),
    ).toEqual({ error: "ANSWER_LOCKED" });
    expect(await state()).toMatchObject({
      revision: before.revision,
      answers: { 2: 2 },
      flags: [],
      cursorPosition: 1,
      checked: before.checked,
    });
    expect((await state()).answers[1]).toBeUndefined();
    const flagged = await sync(before.revision, {
      changes: [{ position: 2, flagged: true }],
    });
    expect(flagged.revision).toBe(before.revision + 1);
    expect((await state()).flags).toEqual([2]);
    expect(await exam("learning_analytics", [{}])).toMatchObject({
      practice_stats: { checked: 1, incorrect: 1 },
    });
  });

  it("scores the known 100-question vector, locks duplicates and pins approved conversion", async () => {
    const data = sample("tests/fixtures/reading-full-demo.json");
    data.test.slug = "demo-09r-scoring-full";
    const setup = { ...(await openFixture(data)), mode: "full_reading" };
    const { id, writer } = await openExam(setup);
    const rawOnly = await openExam(setup);
    await freeze(rawOnly.id, rawOnly.writer, 0);
    expect(await score(rawOnly.id)).toMatchObject({
      counts: {
        total: 100,
        correct: 0,
        incorrect: 0,
        unanswered: 100,
        accuracyPct: 0,
      },
      estimatedReading: null,
      conversionVersionId: null,
    });
    const conversion = await pool.query<{ id: string }>(
      `
      WITH options AS (INSERT INTO reading.conversion_tables(test_id,label) VALUES($1,'DEMO conversion') RETURNING id)
      INSERT INTO reading.conversion_versions(table_id,version_no,source_note)
      SELECT id,1,'DEMO conversion for integration tests' FROM options RETURNING id`,
      [setup.testId],
    );
    const version = conversion.rows[0].id;
    await pool.query(
      `INSERT INTO reading.conversion_points SELECT $1,n,
      CASE WHEN n<50 THEN 5 WHEN n<78 THEN 250 WHEN n<100 THEN 410 ELSE 495 END FROM generate_series(0,100) n`,
      [version],
    );
    await pool.query(
      "UPDATE reading.conversion_versions SET approved_at=clock_timestamp() WHERE id=$1",
      [version],
    );
    await expect(
      pool.query(
        "UPDATE reading.conversion_points SET scaled=415 WHERE conversion_version_id=$1 AND raw=78",
        [version],
      ),
    ).rejects.toThrow("APPROVED_CONVERSION_IMMUTABLE");
    const changes = data.questions.slice(0, 95).map((question, index) => ({
      position: index + 1,
      option:
        index < 78 ? question.correctOption : (question.correctOption % 4) + 1,
      ...(index === 78 ? { flagged: true } : {}),
    }));
    const patch = { changes, cursor: 79 };
    expect(
      await exam("exam_sync", [id, writer, 0, randomUUID(), patch]),
    ).toMatchObject({ revision: 1 });
    expect(await exam("exam_review_window", [id, 79])).toBeNull();
    expect(await exam("exam_result_questions", [id])).toBeNull();
    await expect(freeze(id, randomUUID(), 1)).rejects.toThrow(
      "WRITER_CONFLICT",
    );
    await expect(freeze(id, writer, 0)).rejects.toThrow("REVISION_CONFLICT");
    const key = randomUUID();
    const locks = await Promise.all([
      freeze(id, writer, 1, key),
      freeze(id, writer, 1, key),
      freeze(id, writer, 1),
    ]);
    expect(locks).toEqual(
      locks.map(() =>
        expect.objectContaining({
          sessionId: id,
          status: "locked",
          revision: 2,
          accepted: 95,
        }),
      ),
    );
    await expect(freeze(id, writer, 3, key)).rejects.toThrow(
      "IDEMPOTENCY_MISMATCH",
    );
    expect(
      await exam("exam_sync", [id, writer, 2, randomUUID(), patch]),
    ).toMatchObject({ error: "SESSION_LOCKED" });
    expect(await exam("exam_submission_status", [id], subject)).toBeNull();
    expect(await claim(id, false, subject)).toBeUndefined();
    const first = await claim(id);
    expect(await exam("exam_submission_status", [id])).toMatchObject({
      status: "scoring",
    });
    expect(await Promise.all([claim(id), claim(id)])).toEqual([
      undefined,
      undefined,
    ]);
    expect(await exam("exam_review_window", [id, 79])).toBeNull();
    expect(await exam("exam_score_claim", [id, first.token], subject)).toBe(
      "skipped",
    );
    expect(
      await Promise.all([
        exam("exam_score_claim", [id, first.token]),
        exam("exam_score_claim", [id, first.token]),
      ]),
    ).toEqual(expect.arrayContaining(["completed", "skipped"]));
    await pool.query(
      "UPDATE reading.conversion_versions SET retired_at=clock_timestamp() WHERE id=$1",
      [version],
    );
    const result = await exam<Result>("exam_result", [id]);
    expect(result).toMatchObject({
      versionId: setup.versionId,
      conversionVersionId: version,
      estimatedReading: 410,
      counts: {
        total: 100,
        correct: 78,
        incorrect: 17,
        unanswered: 5,
        accuracyPct: 78,
      },
    });
    expect(await exam<PartResult[]>("exam_result_parts", [id])).toMatchObject([
      { part: 5, counts: { correct: 30, total: 30 } },
      { part: 6, counts: { correct: 16, total: 16 } },
      {
        part: 7,
        counts: { correct: 32, incorrect: 17, unanswered: 5, total: 54 },
      },
    ]);
    const counts = await pool.query(
      `SELECT (SELECT count(*)::int FROM reading.exam_submissions WHERE session_id=$1) submissions,
      (SELECT count(*)::int FROM reading.exam_results WHERE session_id=$1) results,
      (SELECT sum(occurrence_count)::int FROM reading.wrong_answer_records WHERE last_result_id=$1) wrong`,
      [id],
    );
    expect(counts.rows[0]).toEqual({ submissions: 1, results: 1, wrong: 17 });
    for (const projection of [
      "exam_result",
      "exam_result_parts",
      "exam_result_questions",
      "exam_review_window",
    ])
      expect(
        await exam(
          projection,
          projection === "exam_review_window" ? [id, 79] : [id],
          subject,
        ),
      ).toBeNull();
    const wrong = await exam<string>("exam_repeat", [id, true, randomUUID()]);
    const retried = await exam<Session>("exam_session_state", [wrong]);
    expect(retried).toMatchObject({
      mode: "wrong_retry",
      versionId: setup.versionId,
      deadlineAt: null,
      answers: {},
    });
    expect(retried.manifest).toHaveLength(17);
    expect(
      JSON.stringify(await exam("exam_content_window", [wrong, 1])),
    ).not.toMatch(/correctOption|explanation/);
    expect(await exam<Result>("exam_result", [id])).toEqual(result);
    await expect(
      app(
        (query) => query("UPDATE reading.exam_results SET correct=0"),
        learner,
      ),
    ).rejects.toMatchObject({ code: "42501" });
  }, 25000);

  it("scores a 20-question Practice and keeps explanations pinned after publishing a new version", async () => {
    const data = sample("tests/fixtures/reading-full-demo.json");
    data.test = {
      ...data.test,
      slug: "demo-10r-practice-20",
      kind: "practice_set",
    };
    delete data.test.durationMinutes;
    data.questions = data.questions.slice(0, 20);
    data.groups = [];
    data.passages = [];
    Object.assign(data.questions[0], {
      explanation: "DEMO original rationale",
      explanationTranslationVi: "Lời giải DEMO đã dịch",
      vocabulary: [
        {
          term: "workshop",
          meaningVi: "buổi thực hành",
          partOfSpeech: "noun",
          example: "The workshop starts today.",
          context: "DEMO context",
        },
      ],
    });
    data.questions[0].options[0].translationVi =
      "Phương án DEMO bằng tiếng Việt";
    const pinned = await openFixture(data);
    const { id, writer } = await openExam({
      ...pinned,
      mode: "practice",
      partNumbers: [5],
      durationMinutes: null,
    });
    const changes = data.questions.slice(0, 18).map((q, index) => ({
      position: index + 1,
      option: index < 15 ? q.correctOption : (q.correctOption % 4) + 1,
    }));
    await exam("exam_sync", [id, writer, 0, randomUUID(), { changes }]);
    await freeze(id, writer, 1);
    expect(await score(id)).toMatchObject({
      estimatedReading: null,
      counts: {
        correct: 15,
        incorrect: 3,
        unanswered: 2,
        total: 20,
        accuracyPct: 75,
      },
    });
    expect(await exam("exam_result_parts", [id])).toMatchObject([
      { part: 5, counts: { total: 20, accuracyPct: 75 } },
    ]);
    data.version = { id: pinned.versionId, revision: 1, mode: "supersede" };
    data.questions[0].explanation = "DEMO replacement rationale";
    data.questions[0].correctOption = 3;
    await openFixture(data);
    const review = await exam<ReviewWindow>("exam_review_window", [id, 1]);
    expect(review.items[0]).toMatchObject({
      correctOption: changes[0].option,
      explanation: "DEMO original rationale",
      explanationTranslationVi: "Lời giải DEMO đã dịch",
      optionExplanations: [
        expect.objectContaining({
          translationVi: "Phương án DEMO bằng tiếng Việt",
        }),
      ],
      vocabulary: [
        expect.objectContaining({
          partOfSpeech: "noun",
          context: "DEMO context",
        }),
      ],
    });
    const redoKey = randomUUID();
    const redo = await exam<string>("exam_repeat", [id, false, redoKey]);
    expect(await exam("exam_repeat", [id, false, redoKey])).toBe(redo);
    expect(await exam<Session>("exam_session_state", [redo])).toMatchObject({
      versionId: pinned.versionId,
      answers: {},
      mode: "practice",
    });

    const opened = await exam<Session>("exam_session_state", [redo]);
    const newWriter = randomUUID();
    await exam("exam_writer", [redo, newWriter, "claim"]);
    await exam("exam_sync", [
      redo,
      newWriter,
      0,
      randomUUID(),
      {
        changes: opened.manifest.map((item) => ({
          position: item.position,
          option: (changes[0].option % 4) + 1,
        })),
      },
    ]);
    await freeze(redo, newWriter, 1);
    const result = await score(redo);
    expect(result.counts).toEqual({
      total: 20,
      correct: 0,
      incorrect: 20,
      unanswered: 0,
      accuracyPct: 0,
    });
    const perfect = await exam<string>("exam_repeat", [
      id,
      false,
      randomUUID(),
    ]);
    await exam("exam_writer", [perfect, newWriter, "claim"]);
    await exam("exam_sync", [
      perfect,
      newWriter,
      0,
      randomUUID(),
      {
        changes: opened.manifest.map((item) => ({
          position: item.position,
          option: changes[0].option,
        })),
      },
    ]);
    await freeze(perfect, newWriter, 1);
    expect((await score(perfect)).counts).toEqual({
      total: 20,
      correct: 20,
      incorrect: 0,
      unanswered: 0,
      accuracyPct: 100,
    });
  }, 25000);

  it("expires a closed timed session, rejects late writes and retries a failed scoring transaction", async () => {
    const data = sample();
    data.test.slug = "demo-09r-timed-retry";
    const pinned = await openFixture(data);
    const { id, writer } = await openExam({
      ...pinned,
      mode: "practice",
      partNumbers: [5, 7],
      durationMinutes: 15,
    });
    await exam("exam_sync", [
      id,
      writer,
      0,
      randomUUID(),
      { changes: [{ position: 1, option: 1 }] },
    ]);
    await pool.query(
      `UPDATE reading.exam_sessions SET started_at=now()-interval '16 minutes',
      active_segment_started_at=now()-interval '16 minutes',deadline_at=now()-interval '1 minute' WHERE id=$1`,
      [id],
    );
    const worker = (query: Query) =>
      query("SELECT reading.exam_expire_due(40)");
    await Promise.all([
      run("reading_session_worker", "", worker),
      run("reading_session_worker", "", worker),
    ]);
    expect(await freeze(id, writer, 1)).toMatchObject({
      status: "locked",
      cause: "deadline",
      accepted: 1,
    });
    expect(
      await exam("exam_sync", [
        id,
        writer,
        1,
        randomUUID(),
        { changes: [{ position: 1, option: 2 }] },
      ]),
    ).toMatchObject({ error: "SESSION_LOCKED" });
    // Force a DB write failure inside the result transaction. The queue and accepted snapshot must survive.
    await pool.query(`CREATE FUNCTION reading.reject_test_result() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'TEST_FAILURE'; END $$;
      CREATE TRIGGER reject_test_result BEFORE INSERT ON reading.part_results
      FOR EACH ROW EXECUTE FUNCTION reading.reject_test_result()`);
    try {
      const job = await claim(id);
      expect(await exam("exam_score_claim", [id, job.token])).toBe(
        "retry_scheduled",
      );
      expect(await exam("exam_result", [id])).toBeNull();
      expect(await claim(id)).toBeUndefined();
      await pool.query(
        "UPDATE reading.exam_submissions SET attempts=5 WHERE session_id=$1",
        [id],
      );
      expect(await exam("exam_submission_status", [id])).toMatchObject({
        status: "scoring_failed",
      });
    } finally {
      await pool.query(
        "DROP TRIGGER reject_test_result ON reading.part_results; DROP FUNCTION reading.reject_test_result()",
      );
    }
    const retry = await claim(id, true);
    await pool.query(
      "UPDATE reading.exam_submissions SET lease_until=now()-interval '1 second', next_attempt_at=now() WHERE session_id=$1",
      [id],
    );
    let workerJob: { id: string; token: string } | undefined;
    for (let i = 0; i < 8 && workerJob?.id !== id; i++) {
      const {
        rows: [next],
      } = await run("reading_session_worker", "", (query) =>
        query<{ id: string; token: string }>(
          "SELECT * FROM reading.worker_claim_score()",
        ),
      );
      if (!next) break;
      workerJob = next;
      expect(
        await run("reading_session_worker", "", (query) =>
          query("SELECT reading.worker_score_claim($1,$2) AS state", [
            next.id,
            next.token,
          ]),
        ),
      ).toMatchObject({ rows: [{ state: "completed" }] });
    }
    expect(workerJob?.id).toBe(id);
    expect(await exam("exam_score_claim", [id, retry.token])).toBe("skipped");
    expect(await exam("exam_result", [id])).toMatchObject({
      durationMs: 900000,
      estimatedReading: null,
      counts: { incorrect: 1, unanswered: 4, correct: 0 },
    });
    await expect(
      app(
        (query) => query("SELECT * FROM reading.worker_claim_score()"),
        learner,
      ),
    ).rejects.toMatchObject({ code: "42501" });
  }, 25000);

  it("serializes a save against manual submit and scores Mini using its preset manifest", async () => {
    const data = sample();
    data.test.slug = "demo-09r-mini";
    const pinned = await openFixture(data);
    const preset = await pool.query<{ id: string }>(
      "SELECT id FROM reading.mini_presets WHERE version_id=$1",
      [pinned.versionId],
    );
    const { id, writer } = await openExam({
      ...pinned,
      mode: "mini_reading",
      presetId: preset.rows[0].id,
    });
    const written = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const pendingSave = app(async (query) => {
      await query("SELECT reading.exam_sync($1,$2,0,$3,$4)", [
        id,
        writer,
        randomUUID(),
        { changes: [{ position: 1, option: data.questions[0].correctOption }] },
      ]);
      written.resolve();
      await release.promise;
    }, learner);
    await Promise.race([written.promise, pendingSave]);
    const concurrent = expect(freeze(id, writer, 0)).rejects.toThrow(
      "REVISION_CONFLICT",
    );
    await delay(20);
    release.resolve();
    await Promise.all([concurrent, pendingSave]);
    expect(await freeze(id, writer, 1)).toMatchObject({
      accepted: 1,
      revision: 2,
    });
    expect(await score(id)).toMatchObject({
      mode: "mini_reading",
      estimatedReading: null,
      counts: {
        total: data.miniPresets[0].questionIds.length,
        correct: 1,
        incorrect: 0,
      },
    });
  });

  it("uses completed Reading data for 11R analytics, owns bookmarks and corrects a notebook retry", async () => {
    const user = randomUUID(),
      other = randomUUID();
    await pool.query(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES('learner',$1),('learner',$2)",
      [user, other],
    );
    const runExam = <T>(name: string, ...args: unknown[]) =>
      exam<T>(name, args, user);
    const full = sample("tests/fixtures/reading-full-demo.json");
    full.test.slug = "demo-11r-history-full";
    const practice = structuredClone(full);
    practice.test = {
      ...practice.test,
      kind: "practice_set",
      slug: "demo-11r-history-practice",
    };
    delete practice.test.durationMinutes;
    practice.groups = [];
    practice.passages = [];
    practice.questions = practice.questions.slice(0, 20);
    practice.questions[15].vocabulary = [
      {
        term: "fixture",
        meaningVi: "dữ liệu kiểm thử",
        example: "A fixture for the notebook.",
      },
    ];
    const f = await openFixture(full),
      p = await openFixture(practice);
    async function complete(
      id: string,
      answers: { position: number; option: number }[],
    ) {
      const writer = randomUUID();
      await runExam("exam_writer", id, writer, "claim");
      await runExam("exam_sync", id, writer, 0, randomUUID(), {
        changes: answers,
      });
      await runExam("exam_submit", id, writer, 1, randomUUID());
      const job = await claim(id, false, user);
      expect(await runExam("exam_score_claim", id, job.token)).toBe(
        "completed",
      );
    }
    const fullId = await runExam<string>(
      "exam_start",
      { ...f, mode: "full_reading" },
      randomUUID(),
    );
    await complete(
      fullId,
      full.questions.slice(0, 95).map((q, i) => ({
        position: i + 1,
        option: i < 78 ? q.correctOption : (q.correctOption % 4) + 1,
      })),
    );
    const practiceId = await runExam<string>(
      "exam_start",
      { ...p, mode: "practice", partNumbers: [5], durationMinutes: null },
      randomUUID(),
    );
    await complete(
      practiceId,
      practice.questions.slice(0, 18).map((q, i) => ({
        position: i + 1,
        option: i < 15 ? q.correctOption : (q.correctOption % 4) + 1,
      })),
    );
    const original = await runExam<Result>("exam_result", practiceId);
    expect(await runExam("learning_analytics", {})).toMatchObject({
      attempts: 1,
      answered: 95,
      average: 78,
      counts: {
        total: 100,
        correct: 78,
        incorrect: 17,
        unanswered: 5,
        accuracyPct: 78,
      },
    });
    expect(
      await runExam("learning_analytics", { mode: "practice" }),
    ).toMatchObject({
      attempts: 1,
      counts: { total: 20, accuracyPct: 75 },
      parts: [{ part: 5, counts: { total: 20 } }],
    });
    expect(await exam("learning_analytics", [{}], other)).toMatchObject({
      attempts: 0,
      counts: { accuracyPct: null },
      parts: [],
    });
    expect(await exam("learning_analytics", [{}], "")).toBeNull();
    expect(
      await runExam("learning_history", {
        mode: "practice",
        part: "5",
        status: "completed",
      }),
    ).toMatchObject({
      items: [{ id: practiceId, status: "completed", parts: [5] }],
    });
    const states = await runExam<{
      items: {
        id: string;
        version_id: string;
        review_status: string;
        occurrence_count: number;
      }[];
    }>("learning_notebook", "wrong-answers", { part: "5" });
    expect(states.items).toHaveLength(3);
    const item = (await runExam<Session>("exam_session_state", practiceId))
      .manifest[15];
    const review = await runExam<ReviewWindow>(
      "exam_review_window",
      practiceId,
      16,
    );
    const entry = review.items[0].vocabulary[0].id;
    for (let i = 0; i < 2; i++) {
      expect(
        await runExam(
          "learning_bookmark",
          practiceId,
          item.questionId,
          "saved-questions",
          "save",
          {},
        ),
      ).toEqual({ saved: true });
      expect(
        await runExam(
          "learning_bookmark",
          practiceId,
          entry,
          "vocabulary",
          "save",
          {},
        ),
      ).toEqual({ saved: true });
    }
    expect(
      await runExam(
        "learning_bookmark",
        practiceId,
        entry,
        "vocabulary",
        "update",
        { note: "<b>personal note</b>", studied: true },
      ),
    ).toEqual({ saved: true });
    expect(
      await runExam("learning_notebook", "vocabulary", { studied: "true" }),
    ).toMatchObject({
      items: [{ id: entry, note: "<b>personal note</b>", studied: true }],
    });
    expect(
      await exam(
        "learning_bookmark",
        [practiceId, entry, "vocabulary", "remove", {}],
        other,
      ),
    ).toBeNull();
    expect(
      await exam("learning_notebook", ["vocabulary", {}], other),
    ).toMatchObject({ items: [] });
    expect(await runExam("learning_review_marks", practiceId)).toEqual({
      questions: [item.questionId],
      vocabulary: [entry],
    });
    const earlierStart = await runExam<string>(
      "exam_start",
      { ...p, mode: "practice", partNumbers: [5], durationMinutes: null },
      randomUUID(),
    );
    const key = randomUUID();
    expect(
      await exam(
        "learning_retry",
        [p.versionId, [item.questionId], {}, key],
        other,
      ),
    ).toBeNull();
    expect(
      await runExam("learning_retry", f.versionId, [item.questionId], {}, key),
    ).toBeNull();
    const retry = await runExam<string>(
      "learning_retry",
      p.versionId,
      [item.questionId],
      {},
      key,
    );
    expect(
      await runExam("learning_retry", p.versionId, [item.questionId], {}, key),
    ).toBe(retry);
    expect(
      await runExam("learning_notebook", "wrong-answers", {
        part: "5",
        review: "reviewing",
      }),
    ).toMatchObject({ items: [{ id: item.questionId }] });
    expect(
      JSON.stringify(await runExam("exam_content_window", retry, 1)),
    ).not.toMatch(/correctOption|explanation|vocabulary/);
    await complete(retry, [
      { position: 1, option: practice.questions[15].correctOption },
    ]);
    expect(
      await runExam("learning_notebook", "wrong-answers", {
        part: "5",
        review: "corrected",
      }),
    ).toMatchObject({
      items: [{ id: item.questionId, occurrence_count: 1 }],
    });
    expect(await runExam("learning_analytics", {})).toMatchObject({
      attempts: 1,
      counts: { accuracyPct: 78 },
    });
    expect(
      await runExam("learning_analytics", { mode: "wrong_retry" }),
    ).toMatchObject({ attempts: 1, counts: { accuracyPct: 100 } });
    expect(await runExam("exam_result", practiceId)).toEqual(original);
    await complete(earlierStart, [
      { position: 16, option: (practice.questions[15].correctOption % 4) + 1 },
    ]);
    expect(
      await runExam("learning_notebook", "wrong-answers", {
        part: "5",
        review: "more",
      }),
    ).toMatchObject({
      items: [
        {
          id: item.questionId,
          occurrence_count: 2,
          source_result_id: earlierStart,
        },
      ],
    });
    expect(
      await runExam(
        "learning_bookmark",
        practiceId,
        item.questionId,
        "saved-questions",
        "remove",
        {},
      ),
    ).toEqual({ saved: false });
    expect(
      await runExam(
        "learning_bookmark",
        practiceId,
        entry,
        "vocabulary",
        "remove",
        {},
      ),
    ).toEqual({ saved: false });
    await pool.query(
      "UPDATE reading.exam_results SET completed_at='2026-12-10 17:00:00+00' WHERE session_id=$1",
      [fullId],
    );
    expect(
      await runExam("learning_analytics", {
        mode: "full_reading",
        from: "2026-12-11",
        to: "2026-12-11",
        bucket: "day",
      }),
    ).toMatchObject({ attempts: 1, activity: [{ bucket: "2026-12-11" }] });
    expect(
      await runExam("learning_analytics", {
        mode: "full_reading",
        from: "2026-12-10",
        to: "2026-12-10",
      }),
    ).toMatchObject({ attempts: 0 });
    for (const table of [
      "saved_questions",
      "user_vocabulary",
      "wrong_answer_records",
    ])
      await expect(
        app((query) => query("SELECT * FROM reading." + table), user),
      ).rejects.toMatchObject({ code: "42501" });
  }, 25000);

  it("owns collection edits and archives content without altering a pinned exam",async()=>{
    const data=sample();
    data.test.slug="demo-personal-archive";
    const fixture=await openFixture(data);
    const {id}=await openExam({...fixture,mode:"practice",partNumbers:[5],durationMinutes:null});
    const collection=await author(query=>query("SELECT reading.personal_collection($1,$2,$3) AS id",
      ["personal-integration","Bộ DEMO riêng","Kiểm thử quản lý nội dung"]));
    expect(collection.rows[0].id).toBeTruthy();
    await expect(app(query=>query("SELECT reading.personal_archive($1,1)",[fixture.versionId]),learner))
      .rejects.toMatchObject({code:"42501"});
    const archived=await author(query=>query<{done:boolean}>("SELECT reading.personal_archive($1,1) AS done",[fixture.versionId]));
    expect(archived.rows[0].done).toBe(true);
    expect(await exam("exam_content_window",[id,1])).toMatchObject({questions:[expect.objectContaining({position:1})]});
    await expect(openExam({...fixture,mode:"practice",partNumbers:[5],durationMinutes:null})).rejects.toThrow("NOT_FOUND");
    const full=sample("tests/fixtures/reading-full-demo.json");
    full.test.slug="demo-personal-conversion";
    const target=await openFixture(full);
    const values=Array.from({length:101},(_,i)=>i<30?5:i<65?180:i<100?320:495);
    const table=()=>author(query=>query<{id:string}>("SELECT reading.personal_conversion($1,$2,$3) AS id",
      [target.testId,"DEMO conversion for verification",values]));
    const first=await table();
    expect(first.rows[0].id).toBeTruthy();
    expect((await table()).rows).toEqual(first.rows);
    await expect(author(query=>query("SELECT reading.personal_conversion($1,$2,$3)",
      [target.testId,"DEMO invalid conversion",values.slice(1)]))).rejects.toMatchObject({code:"23514"});
  },25000);

  it.skipIf(process.env.E2E_12R_BENCHMARK!=="1")(
    "measures catalog paging after publishing 100, 1,000 and 10,000 synthetic questions",
    async()=>{
      const data=sample("tests/fixtures/reading-full-demo.json");
      let created=0;
      for(const target of [1,10,100]){
        const start=performance.now();
        while(created<target){
          data.test.slug="demo-12r-perf-"+created;
          data.test.title="DEMO benchmark 12R "+created;
          await openFixture(data);
          created++;
        }
        const elapsed=Math.round(performance.now()-start);
        const matched=await pool.query<{n:number}>(`SELECT count(*)::int AS n FROM reading.questions q
          JOIN reading.test_versions v ON v.id=q.version_id JOIN reading.tests t ON t.id=v.test_id
          WHERE t.slug LIKE 'demo-12r-perf-%' AND v.status='published'`);
        expect(matched.rows[0].n).toBe(target*100);
        const samples=await app(async query=>{
          const timings:number[]=[];
          for(let i=0;i<30;i++){
            const started=performance.now();
            const page=await query("SELECT item FROM reading.reading_catalog(NULL,NULL,'benchmark 12R',NULL,NULL,false,12,NULL,NULL) AS item");
            expect(page.rows).toHaveLength(Math.min(target,12));
            timings.push(performance.now()-started);
          }
          return timings;
        },learner);
        console.info("12R synthetic catalog",{questions:100*target,publishBatchMs:elapsed,catalogP95Ms:samples.sort((a,b)=>a-b)[28]});
      }
    },180000,
  );

  it.skipIf(process.env.E2E_CONTENT_NATIVE_HTTP !== "1")(
    "serves actual catalog and Published Content HTTP responses using a restricted PostgreSQL login",
    async () => {
      const data = sample();
      data.test.slug = "http-demo";
      data.test.title = "DEMO — HTTP projection";
      const version = await save((await stage(data)).id);
      await check(version.id, 1);
      await publish(version.id, 1);

      const pending = await openExam({
        testId: version.testId,
        versionId: version.id,
        mode: "practice",
        partNumbers: [5],
        durationMinutes: null,
      });
      const old = await pool.query<{ id: string }>(
        "SELECT id FROM reading.actors WHERE auth_user_id=$1",
        [learner],
      );
      const personalId = old.rows[0].id;
      await pool.query(
        "INSERT INTO reading.profiles(actor_id, display_name, reading_goal) VALUES ($1, 'Existing learner', 405) ON CONFLICT(actor_id) DO UPDATE SET reading_goal=405",
        [personalId],
      );
      const countActors = async () =>
        (await pool.query("SELECT count(*)::int AS total FROM reading.actors")).rows[0].total;
      const actorCount = await countActors();
      const tables = [
        "test_versions", "exam_sessions", "user_answers", "exam_results",
        "part_results", "question_results", "wrong_answer_records", "saved_questions",
        "user_vocabulary", "profiles",
      ];
      const snapshot = async () => Promise.all(tables.map(async (table) => {
        const result = await pool.query(
          "SELECT count(*)::int AS count, md5(string_agg(records::text, '' ORDER BY records::text)) AS hash FROM reading." + table + " AS records",
        );
        return result.rows[0];
      }));
      const before = await snapshot();
      await pool.query(readFileSync(
        "supabase/migrations/20261210130000_direct_personal_access.sql", "utf8",
      ));
      const reserve = createServer();
      reserve.listen(0, "127.0.0.1");
      await once(reserve, "listening");
      const address = reserve.address();
      if (!address || typeof address === "string")
        throw new Error("Loopback port unavailable.");
      reserve.close();
      await once(reserve, "close");
      const login = "reading_test_" + randomUUID().replaceAll("-", "");
      const password = randomUUID().replaceAll("-", "");
      const url = new URL(connection!);
      url.pathname = "/" + dbName;
      url.username = login;
      url.password = password;
      // The generated role name and password are lowercase hex with a fixed identifier prefix.
      await maintenance.query(
        "CREATE ROLE " +
          login +
          " LOGIN IN ROLE reading_app PASSWORD '" +
          password +
          "'",
      );
      const origin = "http://127.0.0.1:" + address.port;
      const web = spawn(
        process.execPath,
        [
          "node_modules/next/dist/bin/next",
          "start",
          ...(process.env.CR10_BUILD_ROOT ? [process.env.CR10_BUILD_ROOT] : []),
          "--hostname",
          "127.0.0.1",
          "--port",
          String(address.port),
        ],
        {
          stdio: "ignore",
          windowsHide: true,
          env: {
            ...process.env,
            DATABASE_APP_URL: url.href,
            APP_ORIGIN: origin,
            LEGACY_OWNER_AUTH_USER_ID: learner,
          },
        },
      );
      const exit = once(web, "exit");
      try {
        let ready = false;
        for (let retry = 0; retry < 30 && web.exitCode === null; retry++) {
          ready =
            (
              await fetch(origin, { signal: AbortSignal.timeout(1000) }).catch(
                () => undefined,
              )
            )?.ok ?? false;
          if (ready) break;
          await delay(250);
        }
        expect(ready).toBe(true);
        const me = () => fetch(origin + "/api/v1/me").then((response) => response.json());
        const contexts = await Promise.all([me(), me(), me()]);
        for (const profile of contexts)
          expect(profile).toMatchObject({ actorId: personalId, profile: { readingGoal: 405 } });
        expect(await countActors()).toBe(actorCount);
        expect(await snapshot()).toEqual(before);
        const restored = await fetch(origin + "/api/v1/exam-sessions/" + pending.id);
        expect(await restored.json()).toMatchObject({
          id: pending.id, actorId: personalId, versionId: version.id,
        });
        const history = await fetch(origin + "/api/v1/history?status=completed");
        expect((await history.json()).items.length).toBeGreaterThan(0);
        const catalog = await fetch(origin + "/api/v1/tests?q=http&part=5");
        expect(catalog.status).toBe(200);
        expect(await catalog.text()).toContain(data.test.title);
        const result = await fetch(
          origin + "/api/v1/tests/" + version.testId + "/content",
        );
        expect(result.status).toBe(200);
        const exam = await result.text();
        expect(exam).not.toMatch(
          /correctOption|explanation|translationVi|evidence|objectKey/,
        );
        const admin = await fetch(origin + "/api/v1/admin/collections");
        expect(admin.status).toBe(503);
        expect(await admin.text()).not.toContain(data.test.title);
      } finally {
        if (web.exitCode === null) web.kill();
        await exit;
        await maintenance.query("DROP ROLE " + login);
      }
    },
    25000,
  );
  it("filters by source exam year without exposing answer-bearing packages", async () => {
    const data = sample();
    data.collection = { slug: "year-source", title: "Year source DEMO" };
    data.test.slug = "year-source";
    data.test.accessTier = "public";
    data.test.examYear = 2024;
    const version = await openFixture(data);
    const catalog = (year: number | null) => app((query) => query<{ item: { id: string; examYear: number } }>(
      "SELECT item FROM reading.reading_library($1,NULL,NULL,NULL,NULL,false,12,NULL,NULL,$2) item",
      [version.testId, year],
    ));
    expect((await catalog(2024)).rows[0].item.examYear).toBe(2024);
    expect((await catalog(2026)).rows).toEqual([]);
    const years = await app((query) => query<{ year: number }>("SELECT year FROM reading.reading_library_years() year"));
    expect(years.rows.map((row) => row.year)).toContain(2024);
    await expect(app((query) => query("SELECT payload FROM reading.content_packages"))).rejects.toThrow();
    const unknown = sample();
    unknown.collection = { slug: "year-unknown", title: "Unknown year DEMO" };
    unknown.test.slug = "year-unknown";
    unknown.test.accessTier = "public";
    const old = await openFixture(unknown);
    const result = await app((query) => query<{ item: { examYear: null } }>(
      "SELECT item FROM reading.reading_library($1,NULL,NULL,NULL,NULL,false,12,NULL,NULL,NULL) item", [old.testId],
    ));
    expect(result.rows[0].item.examYear).toBeNull();
  });

});
