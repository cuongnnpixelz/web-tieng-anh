import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { ContentPackage } from "@/features/imports/content-contract";
import { writeDraft, type Query } from "@/features/imports/content-write";
import {
  publishVersion,
  validateVersion,
} from "@/features/imports/content-service";
vi.mock("server-only", () => ({}));
const cookieState = vi.hoisted(() => ({ value: "" }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => ({ value: cookieState.value }) }),
}));
vi.mock("@/features/imports/content-runtime", () => ({
  withContentDb: async (
    mode: "app" | "author",
    work: (query: Query, actor: string, onRollback: () => void) => unknown,
  ) => {
    const previous = (
      await db.query<{ role: string }>("SELECT current_user AS role")
    ).rows[0].role;
    await db.exec("SET LOCAL ROLE reading_" + mode);
    try {
      return await work(query, actorId, () => {});
    } finally {
      await db.exec("SET LOCAL ROLE " + previous);
    }
  },
}));
import {
  loadAiQuestion,
  promotePendingExplanation,
  readExplanation,
} from "@/features/reading/ai-server";
import { examRoute, resultRoute } from "@/features/reading/http";
import { resultData } from "@/features/reading/result-server";
import { sessionData } from "@/features/reading/server";
import { lookupDictionary } from "@/features/dictionary/dictionary-service";
import { vocabularyRoute } from "@/features/dictionary/dictionary-http";
import { issueCsrfToken } from "@/features/identity/server/csrf";
import { adminContent, publishedMedia } from "@/features/imports/content-http";

// Only ephemeral WASM PostgreSQL and self-authored DEMO data. No native DB URL,
// sockets, live content, migrations on user databases, or provider requests.
const owner = "00000000-0000-4000-8000-000000001020";
const stranger = "00000000-0000-4000-8000-000000001021";
const secret = "CR10_PRIVATE_DEMO_ASSISTANCE";
let db: PGlite;
let versionId: string;
let testId: string;
let actorId: string;
let sessionId: string;
let scoped = false;
const query: Query = async <T>(sql: string, values?: unknown[]) => {
  if (scoped) await db.exec("SAVEPOINT cr10_statement");
  try {
    const result = await db.query<T>(sql, values);
    if (scoped) await db.exec("RELEASE cr10_statement");
    return { rows: result.rows };
  } catch (error) {
    if (scoped)
      await db.exec("ROLLBACK TO cr10_statement; RELEASE cr10_statement");
    throw error;
  }
};
const scalar = async <T>(sql: string, values: unknown[] = []) =>
  (await db.query<{ value: T }>(sql, values)).rows[0].value;

describe("CR10 Mock confidentiality and canonical scoring on isolated PGlite", () => {
  beforeAll(async () => {
    db = new PGlite();
    for (const file of readdirSync("supabase/migrations")
      .filter((name) => name.endsWith(".sql"))
      .sort())
      await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
    actorId = await scalar<string>(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES('administrator',$1) RETURNING id AS value",
      [owner],
    );
    await db.query(
      "INSERT INTO reading.actors(kind,auth_user_id) VALUES('learner',$1)",
      [stranger],
    );
    await db.query("SELECT set_config('reading.auth_subject',$1,false)", [
      owner,
    ]);
    const collectionId = await scalar<string>(
      "INSERT INTO reading.test_collections(slug,title) VALUES('cr10-security-demo','DEMO') RETURNING id AS value",
    );
    testId = await scalar<string>(
      "INSERT INTO reading.tests(collection_id,slug) VALUES($1,'cr10-security-demo') RETURNING id AS value",
      [collectionId],
    );
    versionId = await scalar<string>(
      "INSERT INTO reading.test_versions(test_id,version_no,title,kind,is_demo,duration_minutes,access_tier) VALUES($1,1,'CR10 DEMO','full_reading',true,75,'public') RETURNING id AS value",
      [testId],
    );
    const fixture = JSON.parse(
      readFileSync("tests/fixtures/reading-full-demo.json", "utf8"),
    ) as ContentPackage;
    fixture.miniPresets = [
      {
        id: "mini",
        label: "DEMO Mini",
        minutes: 15,
        questionIds: fixture.questions.slice(0, 5).map((q) => q.id),
      },
    ];
    for (const question of fixture.questions) {
      question.explanation = secret;
      question.translationVi = secret;
      question.options.forEach((option) => {
        option.explanation = secret;
        option.translationVi = secret;
      });
    }
    fixture.passages.forEach((passage) => {
      passage.translationVi = [
        { id: "translation", kind: "text", text: secret },
      ];
    });
    await writeDraft(query, versionId, 1, fixture, new Map());
    await validateVersion(query, actorId, versionId, 1);
    await publishVersion(query, actorId, versionId, 1, "cr10-demo-publish");
  });
  beforeEach(async () => {
    await db.exec("BEGIN; SET LOCAL ROLE reading_app");
    scoped = true;
    await db.query("SELECT set_config('reading.auth_subject',$1,true)", [
      owner,
    ]);
    sessionId = await scalar<string>(
      "SELECT reading.exam_start($1,$2) AS value",
      [{ testId, versionId, mode: "full_reading" }, randomUUID()],
    );
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    scoped = false;
    await db.exec("ROLLBACK; RESET ROLE");
  });
  afterAll(async () => {
    await db?.close();
  });

  it("does not serialize answer keys, explanations or translations in any Full Reading content window", async () => {
    const state = await scalar<{
      manifest: { position: number }[];
      checked: unknown[];
      practicePassageTranslations: unknown[];
    }>("SELECT reading.exam_session_state($1) AS value", [sessionId]);
    expect(state.manifest).toHaveLength(100);
    expect(state.checked).toEqual([]);
    expect(state.practicePassageTranslations).toEqual([]);
    expect(JSON.stringify(state)).not.toContain(secret);
    for (const { position } of state.manifest) {
      const window = await scalar(
        "SELECT reading.exam_content_window($1,$2::smallint) AS value",
        [sessionId, position],
      );
      expect(window).not.toBeNull();
      expect(JSON.stringify(window)).not.toMatch(
        /correctOption|suggestedAnswer|explanation|translationVi|evidenceOffsets/,
      );
      expect(JSON.stringify(window)).not.toContain(secret);
    }
  });

  it("rejects checking and all result projections before Full Reading submission", async () => {
    expect(
      await scalar(
        "SELECT reading.exam_check_answer($1,$2,0,$3,1::smallint,1::smallint) AS value",
        [sessionId, randomUUID(), randomUUID()],
      ),
    ).toEqual({ error: "CHECK_ONLY_IN_PRACTICE" });
    for (const name of [
      "exam_result",
      "exam_result_parts",
      "exam_result_questions",
    ])
      expect(
        await scalar(`SELECT reading.${name}($1) AS value`, [sessionId]),
      ).toBeNull();
    expect(
      await scalar(
        "SELECT reading.exam_review_window($1,1::smallint) AS value",
        [sessionId],
      ),
    ).toBeNull();
  });

  it("applies the same protection to Mini Reading", async () => {
    await db.exec("RESET ROLE");
    const presetId = await scalar<string>(
      "SELECT id AS value FROM reading.mini_presets WHERE version_id=$1",
      [versionId],
    );
    await db.exec("SET LOCAL ROLE reading_app");
    const mini = await scalar<string>(
      "SELECT reading.exam_start($1,$2) AS value",
      [{ testId, versionId, mode: "mini_reading", presetId }, randomUUID()],
    );
    const state = await scalar<{
      checked: unknown[];
      practicePassageTranslations: unknown[];
    }>("SELECT reading.exam_session_state($1) AS value", [mini]);
    expect(state.checked).toEqual([]);
    expect(state.practicePassageTranslations).toEqual([]);
    expect(
      await scalar(
        "SELECT reading.exam_check_answer($1,$2,0,$3,1::smallint,1::smallint) AS value",
        [mini, randomUUID(), randomUUID()],
      ),
    ).toEqual({ error: "CHECK_ONLY_IN_PRACTICE" });
    expect(
      await scalar(
        "SELECT reading.exam_review_window($1,1::smallint) AS value",
        [mini],
      ),
    ).toBeNull();
  });

  it("denies another actor's session and content window", async () => {
    await db.query("SELECT set_config('reading.auth_subject',$1,true)", [
      stranger,
    ]);
    expect(
      await scalar("SELECT reading.exam_session_state($1) AS value", [
        sessionId,
      ]),
    ).toBeNull();
    expect(
      await scalar(
        "SELECT reading.exam_content_window($1,1::smallint) AS value",
        [sessionId],
      ),
    ).toBeNull();
  });

  it("blocks author source/export/preview, import reports, corrections and Admin media during Mock", async () => {
    const unknown = randomUUID();
    for (const segments of [
      ["versions", versionId, "source"],
      ["versions", versionId, "export"],
      ["versions", versionId, "preview"],
      ["imports", unknown, "source"],
      ["imports", unknown, "preview"],
      ["imports", unknown],
      ["imports", unknown, "issues"],
      ["corrections"],
      ["media", unknown],
      ["templates"],
    ]) {
      const suffix =
        segments[0] === "templates"
          ? "?file=reading-import-example.json"
          : "?media=1";
      const response = await adminContent(
        new Request(
          "http://127.0.0.1/api/v1/admin/" + segments.join("/") + suffix,
        ),
        segments,
      );
      expect(response.status).toBe(403);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const body = await response.text();
      expect(body).not.toContain(secret);
      expect(body).not.toMatch(
        /correctOption|suggestedAnswer|optionExplanations|"translationVi"/,
      );
    }
  });

  it("keeps safe Admin metadata available and denies generic version media but not session media policy", async () => {
    const response = await adminContent(
      new Request("http://127.0.0.1/api/v1/admin/tests"),
      ["tests"],
    );
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain(secret);
    const asset = randomUUID();
    const generic = await publishedMedia(
      new Request(
        `http://127.0.0.1/api/v1/media/${asset}?versionId=${versionId}`,
      ),
      asset,
    );
    expect(generic.status).toBe(403);
    // Non-manifest assets are rejected; this branch does not disable actual exam images.
    const scopedMedia = await publishedMedia(
      new Request(
        `http://127.0.0.1/api/v1/media/${asset}?sessionId=${sessionId}`,
      ),
      asset,
    );
    expect(scopedMedia.status).toBe(404);
  });

  it("returns no answer/AI/translation keys from learner GET endpoints during Mock", async () => {
    for (const action of [undefined, "content", "submission", "scoring"]) {
      const segments = action ? [sessionId, action] : [sessionId];
      const response = await examRoute(
        new Request(
          `http://127.0.0.1/api/v1/exam-sessions/${segments.join("/")}?position=1`,
        ),
        segments,
      );
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      const text = await response.text();
      expect(text).not.toContain(secret);
      expect(text).not.toMatch(
        /correctOption|suggestedAnswer|optionExplanations|evidenceOffsets|"translationVi"/,
      );
    }
    const resumable = await examRoute(
      new Request("http://127.0.0.1/api/v1/exam-sessions/resumable"),
      ["resumable"],
    );
    expect(resumable.status).toBe(200);
    expect(await resumable.text()).not.toMatch(
      /correctOption|suggestedAnswer|optionExplanations|evidenceOffsets/,
    );
    for (const action of [undefined, "parts", "questions", "review"]) {
      const segments = action ? [sessionId, action] : [sessionId];
      const response = await resultRoute(
        new Request(`http://127.0.0.1/api/v1/results/${segments.join("/")}`),
        segments,
      );
      expect(response.status).toBe(
        action === "questions" || action === "review" ? 403 : 404,
      );
      expect(await response.text()).not.toContain(secret);
    }
  });

  it("keeps bootstrap, writer, autosave, flags, check and submit responses free of answer keys", async () => {
    const origin = "http://127.0.0.1:3000";
    const demoSecret = "cr10-self-authored-test-csrf-0000000000000000";
    vi.stubEnv("APP_ORIGIN", origin);
    vi.stubEnv("CSRF_SECRET", demoSecret);
    const csrf = issueCsrfToken(demoSecret);
    cookieState.value = csrf.cookie;
    const assertSafe = async (response: Response, status: number) => {
      expect(response.status).toBe(status);
      const text = await response.text();
      expect(text).not.toContain(secret);
      expect(text).not.toMatch(
        /correctOption|suggestedAnswer|optionExplanations|evidenceOffsets|"translationVi"/,
      );
    };
    await assertSafe(
      await examRoute(new Request(origin + "/api/v1/exam-sessions/csrf"), [
        "csrf",
      ]),
      200,
    );
    // Bootstrap reused the same valid cookie/token.
    const writerId = randomUUID();
    const mutate = (
      action: string,
      input: unknown,
      method = "PUT",
      extra?: string,
    ) => {
      const segments = [sessionId, action, ...(extra ? [extra] : [])];
      return examRoute(
        new Request(origin + "/api/v1/exam-sessions/" + segments.join("/"), {
          method,
          headers: {
            Host: "127.0.0.1:3000",
            Origin: origin,
            "Content-Type": "application/json",
            "X-CSRF-Token": csrf.token,
            "Idempotency-Key": randomUUID(),
          },
          body: JSON.stringify(input),
        }),
        segments,
      );
    };
    await assertSafe(
      await mutate("writer", { writerId, action: "claim" }),
      200,
    );
    await assertSafe(
      await mutate(
        "answers",
        { writerId, baseRevision: 0, changes: [{ position: 1, option: 1 }] },
        "PUT",
        "batch",
      ),
      200,
    );
    await assertSafe(
      await mutate("flags", {
        writerId,
        baseRevision: 1,
        position: 1,
        flagged: true,
      }),
      200,
    );
    await assertSafe(
      await mutate("progress", { writerId, baseRevision: 2, position: 2 }),
      200,
    );
    await assertSafe(
      await mutate(
        "check-answer",
        { writerId, baseRevision: 3, position: 1, option: 1 },
        "POST",
      ),
      403,
    );
    await assertSafe(
      await mutate("submit", { writerId, baseRevision: 3 }, "POST"),
      202,
    );
    await assertSafe(await mutate("scoring", {}, "POST"), 202);
  });

  it.each(["library", "practice", "result"] as const)(
    "blocks dictionary %s scope against a real active Mock policy",
    async (scope) => {
      await expect(
        lookupDictionary({
          text: "DEMO",
          scope: { scope, id: sessionId, position: 1 },
          generate: false,
        }),
      ).rejects.toMatchObject({ message: "DICTIONARY_BLOCKED_DURING_MOCK" });
      const params =
        scope === "library"
          ? "scope=library"
          : `scope=${scope}&id=${sessionId}&position=1`;
      const response = await vocabularyRoute(
        new Request(`http://127.0.0.1/api/v1/vocabulary?${params}`),
      );
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain(secret);
    },
  );

  it("blocks old Practice feedback even when addressed by its own valid session ID", async () => {
    await db.exec("RESET ROLE");
    const practice = await scalar<string>(
      "INSERT INTO reading.exam_sessions(actor_id,version_id,mode) VALUES($1,$2,'practice') RETURNING id AS value",
      [actorId, versionId],
    );
    await db.exec("SET LOCAL ROLE reading_app");
    await expect(sessionData(query, practice)).rejects.toMatchObject({
      code: "ASSISTANCE_BLOCKED_DURING_MOCK",
      status: 403,
    });
    const response = await examRoute(
      new Request(`http://127.0.0.1/api/v1/exam-sessions/${practice}`),
      [practice],
    );
    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain(secret);
  });

  it("scores from imported canonical keys even when an approved AI cache disagrees", async () => {
    await db.exec("RESET ROLE");
    await db.query(
      `INSERT INTO reading.ai_explanations(cache_key,version_id,question_id,state,approved)
      SELECT repeat('a',64),q.version_id,q.id,'approved','{"content":{"suggestedAnswer":4},"issues":[]}'::jsonb
      FROM reading.questions q WHERE q.version_id=$1 ORDER BY ordinal LIMIT 1`,
      [versionId],
    );
    await db.query(
      `INSERT INTO reading.user_answers(session_id,version_id,question_id,option_no,accepted_at)
      SELECT m.session_id,m.version_id,m.question_id,CASE WHEN m.position=1 THEN 1 ELSE 4 END,now()
      FROM reading.session_questions m WHERE session_id=$1 AND position<=2`,
      [sessionId],
    );
    const lockedAt = new Date().toISOString();
    await db.query(
      "UPDATE reading.exam_sessions SET status='locked',locked_at=$2 WHERE id=$1",
      [sessionId, lockedAt],
    );
    await db.query(
      "INSERT INTO reading.exam_submissions(session_id,revision,cause,locked_at) VALUES($1,0,'manual',$2)",
      [sessionId, lockedAt],
    );
    await db.exec("SET LOCAL ROLE reading_app");
    const claim = (
      await db.query<{ id: string; token: string }>(
        "SELECT * FROM reading.exam_claim_score($1,false)",
        [sessionId],
      )
    ).rows[0];
    expect(
      await scalar("SELECT reading.exam_score_claim($1,$2) AS value", [
        claim.id,
        claim.token,
      ]),
    ).toBe("completed");
    expect(
      await scalar("SELECT reading.exam_result($1) AS value", [sessionId]),
    ).toMatchObject({
      counts: { correct: 1, incorrect: 1, unanswered: 98, total: 100 },
    });
    const review = await scalar<{
      items: { correctOption: number; explanation: string }[];
    }>("SELECT reading.exam_review_window($1,1::smallint) AS value", [
      sessionId,
    ]);
    expect(review.items[0]).toMatchObject({
      correctOption: 1,
      explanation: secret,
    });
    // An old completed result must not become a second-tab answer oracle.
    await scalar("SELECT reading.exam_start($1,$2) AS value", [
      { testId, versionId, mode: "full_reading" },
      randomUUID(),
    ]);
    for (const projection of ["review", "questions"] as const)
      await expect(
        resultData(
          query,
          projection,
          sessionId,
          projection === "review" ? 1 : undefined,
        ),
      ).rejects.toMatchObject({
        code: "ASSISTANCE_BLOCKED_DURING_MOCK",
        status: 403,
      });
    const questionId = await scalar<string>(
      "SELECT (reading.exam_content_window($1,1::smallint)->'questions'->0->>'id') AS value",
      [sessionId],
    );
    for (const segments of [
      [sessionId, "questions"],
      [sessionId, "review"],
      [sessionId, "questions", questionId, "explanation"],
    ]) {
      const response = await resultRoute(
        new Request("http://127.0.0.1/api/v1/results/" + segments.join("/")),
        segments,
      );
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain(secret);
    }
  });

  it("promotes the freshly validated draft atomically instead of trusting stored evidence offsets", async () => {
    await db.exec("RESET ROLE");
    const questionId = await scalar<string>(
      "SELECT id AS value FROM reading.questions WHERE version_id=$1 ORDER BY ordinal LIMIT 1",
      [versionId],
    );
    const { source, key } = await loadAiQuestion(query, versionId, questionId);
    const content = {
      questionType: "DEMO",
      explanation: "Dữ liệu thử tự viết.",
      optionExplanations: source.options.map(({ ordinal }) => ({
        ordinal,
        text: "DEMO",
      })),
      suggestedAnswer: source.correctOption,
      verificationStatus: "proposed",
      grammar: "",
      translation: "",
      vocabulary: [],
      evidence: [],
      paraphrase: "",
    };
    await db.query(
      "INSERT INTO reading.ai_explanations(cache_key,version_id,question_id,state,draft) VALUES($1,$2,$3,'pending_review',$4)",
      [
        key,
        versionId,
        questionId,
        {
          content,
          issues: [],
          evidenceOffsets: [
            { passageId: "forged", blockId: "forged", start: 10, end: 20 },
          ],
        },
      ],
    );
    vi.stubEnv("AI_AUTO_APPROVE", "1");
    try {
      const entry = await readExplanation(query, key, source);
      const approved = await promotePendingExplanation(query, key, entry);
      expect(approved?.state).toBe("approved");
      expect(approved?.approved?.evidenceOffsets).toEqual([]);
      const stored = await scalar<{ approved: { evidenceOffsets: unknown[] } }>(
        "SELECT jsonb_build_object('approved',approved) AS value FROM reading.ai_explanations WHERE cache_key=$1",
        [key],
      );
      expect(stored.approved.evidenceOffsets).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
