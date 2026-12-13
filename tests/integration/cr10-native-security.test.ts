import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ContentPackage } from "@/features/imports/content-contract";

// Explicit opt-in only. Credentials stay in memory and are never logged.
// Creates unique DEMO fixtures through HTTP, never resets/deletes data.
const envFile = process.env.CR10_NATIVE_ENV_FILE;
const origin = process.env.CR10_NATIVE_ORIGIN ?? "http://127.0.0.1:3160";
let owner: Client;
let csrf = "";
let cookie = "";
let mockId: string | undefined;
const sentinel = "CR10_NATIVE_PRIVATE_DEMO_" + randomUUID();

async function api(path: string, method = "GET", body?: unknown) {
  return fetch(origin + "/api/v1/" + path, {
    method,
    redirect: "error",
    headers: {
      Cookie: cookie,
      ...(method === "GET"
        ? {}
        : {
            Origin: origin,
            "X-CSRF-Token": csrf,
            "Content-Type": "application/json",
            "Idempotency-Key": randomUUID(),
          }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function json<T>(
  path: string,
  method = "GET",
  body?: unknown,
  status = 200,
): Promise<T> {
  const response = await api(path, method, body);
  expect(response.status, method + " " + path).toBe(status);
  return response.json() as Promise<T>;
}
async function deny(path: string, method = "GET", body?: unknown) {
  const response = await api(path, method, body);
  expect(response.status, method + " " + path).toBe(403);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const data = await response.text();
  expect(data).not.toContain(sentinel);
  expect(data).not.toMatch(
    /correctOption|suggestedAnswer|optionExplanations|"translationVi"|"approved"|"draft"/,
  );
}
async function finish(id: string) {
  const state = await json<{ status: string; revision: number }>(
    "exam-sessions/" + id,
  );
  if (state.status !== "in_progress" && state.status !== "paused") return;
  const writerId = randomUUID();
  await json(`exam-sessions/${id}/writer`, "PUT", {
    writerId,
    action: "takeover",
  });
  await json(
    `exam-sessions/${id}/submit`,
    "POST",
    { writerId, baseRevision: state.revision },
    202,
  );
}

describe.skipIf(!envFile)(
  "CR10 native isolated HTTP security (explicit opt-in)",
  () => {
    beforeAll(async () => {
      const config = JSON.parse(readFileSync(envFile!, "utf8")) as {
        dbName: string;
        owner: string;
      };
      const dbUrl = new URL(config.owner);
      if (
        !config.dbName.startsWith("reading_cr10_") ||
        decodeURIComponent(dbUrl.pathname.slice(1)) !== config.dbName ||
        !["127.0.0.1", "localhost", "[::1]"].includes(dbUrl.hostname) ||
        !/^http:\/\/(127\.0\.0\.1|localhost):3160$/.test(origin)
      )
        throw new Error(
          "Native security tests require the dedicated CR10 loopback database and server3160",
        );
      owner = new Client({ connectionString: config.owner });
      await owner.connect();
      expect(
        (
          await owner.query<{ name: string }>(
            "SELECT current_database() AS name",
          )
        ).rows[0].name,
      ).toBe(config.dbName);
      const active = await owner.query<{ count: number }>(
        "SELECT count(*)::int AS count FROM reading.exam_sessions WHERE mode IN ('full_reading','mini_reading') AND status IN ('in_progress','paused','locked')",
      );
      expect(
        active.rows[0].count,
        "Coordinate the shared actor's Mock window first",
      ).toBe(0);
      const response = await api("exam-sessions/csrf");
      expect(response.status).toBe(200);
      csrf = (await response.json()).csrfToken;
      cookie = response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
    }, 30000);
    afterAll(async () => {
      try {
        if (mockId) await finish(mockId);
      } finally {
        await owner?.end();
      }
    });

    it("guards Admin/import/media and old learner scopes during Mock and restores access after submission", async () => {
      const suffix = randomUUID();
      const fixture = JSON.parse(
        readFileSync("tests/fixtures/reading-full-demo.json", "utf8"),
      ) as ContentPackage;
      fixture.collection = {
        slug: "demo-cr10-security-" + suffix,
        title: "CR10 security DEMO",
      };
      fixture.test.slug = "demo-cr10-security-" + suffix;
      fixture.test.title = "CR10 native security DEMO " + suffix;
      fixture.questions[0].explanation = sentinel;
      fixture.questions[0].translationVi = sentinel;
      fixture.passages[0].translationVi = [
        { id: "native-translation", kind: "text", text: sentinel },
      ];
      const image = await sharp({
        create: { width: 12, height: 12, channels: 3, background: "white" },
      })
        .png()
        .toBuffer();
      const uploaded = await fetch(origin + "/api/v1/admin/uploads", {
        method: "POST",
        headers: {
          Cookie: cookie,
          Origin: origin,
          "X-CSRF-Token": csrf,
          "Idempotency-Key": randomUUID(),
          "Content-Type": "image/png",
        },
        body: new Uint8Array(image),
      });
      if (uploaded.status !== 201) {
        const failure = (await uploaded.json()) as { code?: string };
        throw new Error(
          "Native DEMO media upload failed: HTTP " +
            uploaded.status +
            " / " +
            (failure.code ?? "UNKNOWN"),
        );
      }
      const asset = (await uploaded.json()) as {
        uploadId: string;
        sha256: string;
      };
      fixture.media.push({
        id: "native-image",
        uploadId: asset.uploadId,
        sha256: asset.sha256,
      });
      fixture.passages[0].blocks.push({
        id: "native-image-block",
        kind: "image",
        mediaId: "native-image",
        alt: "Self-authored blank DEMO image",
      });
      const job = await json<{ id: string }>(
        "admin/imports",
        "POST",
        fixture,
        201,
      );
      const draft = await json<{ id: string; testId: string }>(
        `admin/imports/${job.id}/draft`,
        "POST",
        {},
        201,
      );
      await json(`admin/versions/${draft.id}/validate`, "POST", {
        revision: 1,
      });
      await json(`admin/versions/${draft.id}/publish`, "POST", { revision: 1 });

      for (const path of [
        `admin/imports/${job.id}/source`,
        `admin/versions/${draft.id}/source`,
        `admin/versions/${draft.id}/export?media=1`,
      ]) {
        const response = await api(path);
        expect(response.status).toBe(200);
        expect(await response.text()).toContain(sentinel);
      }
      expect(
        (await api(`media/${asset.uploadId}?versionId=${draft.id}`)).status,
      ).toBe(200);
      expect((await api(`admin/media/${asset.uploadId}`)).status).toBe(200);
      const practice = await json<{ id: string }>(
        "exam-sessions",
        "POST",
        {
          testId: draft.testId,
          versionId: draft.id,
          mode: "practice",
          partNumbers: [5],
          durationMinutes: null,
        },
        201,
      );
      await finish(practice.id);
      expect((await api(`results/${practice.id}/review`)).status).toBe(200);

      // The real session start must serialize with assistance delivery on the
      // actor mutex. This transaction changes no application rows.
      await owner.query("BEGIN");
      await owner.query("SET LOCAL reading.personal_access='on'");
      await owner.query("SELECT reading.dictionary_assert_allowed()");
      let starting: Promise<{ id: string }>;
      let blocked = false;
      try {
        starting = json<{ id: string }>(
          "exam-sessions",
          "POST",
          {
            testId: draft.testId,
            versionId: draft.id,
            mode: "full_reading",
          },
          201,
        );
        for (let index = 0; index < 30 && !blocked; index++) {
          await owner.query("SELECT pg_stat_clear_snapshot()");
          const waits = await owner.query<{ blocked: boolean }>(
            "SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid() AND pg_backend_pid()=ANY(pg_blocking_pids(pid))) AS blocked",
          );
          blocked = waits.rows[0].blocked;
          if (!blocked)
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
      } finally {
        await owner.query("COMMIT");
      }
      const mock = await starting!;
      mockId = mock.id;
      try {
        expect(
          blocked,
          "HTTP Mock creation must wait for the assistance actor lock",
        ).toBe(true);
        const checkState = await json<{
          status: string;
          manifest: { questionId: string }[];
        }>(`exam-sessions/${mock.id}`);
        expect(checkState.status).toBe("in_progress");
        expect(checkState.manifest).toHaveLength(100);
        expect(JSON.stringify(checkState)).not.toMatch(
          /correctOption|suggestedAnswer|optionExplanations|"translationVi"/,
        );
        for (const path of [
          `admin/versions/${draft.id}/source`,
          `admin/versions/${draft.id}/export`,
          `admin/versions/${draft.id}/export?media=1`,
          `admin/versions/${draft.id}/preview`,
          `admin/imports/${job.id}`,
          `admin/imports/${job.id}/source`,
          `admin/imports/${job.id}/preview`,
          `admin/imports/${job.id}/issues`,
          "admin/corrections",
          "admin/templates?file=reading-import-example.json",
          `admin/media/${asset.uploadId}`,
          `media/${asset.uploadId}?versionId=${draft.id}`,
          `exam-sessions/${practice.id}`,
          `results/${practice.id}/questions`,
          `results/${practice.id}/review`,
          `results/${practice.id}/questions/${checkState.manifest[0].questionId}/explanation`,
          `ai-explanations?scope=studio&versionId=${draft.id}&questionId=${checkState.manifest[0].questionId}`,
          `ai-explanations?scope=result&id=${practice.id}&position=1`,
          "vocabulary?scope=library",
          `vocabulary?scope=result&id=${practice.id}&position=1`,
        ])
          await deny(path);
        await deny(`admin/imports/${job.id}/draft`, "POST", {});
        await deny("admin/imports", "POST", fixture);
        await deny(`admin/versions/${draft.id}/validate`, "POST", {
          revision: 1,
        });
        await deny("dictionary/lookup", "POST", {
          text: "DEMO",
          scope: { scope: "library" },
          generate: false,
        });
        expect(
          (await api(`media/${asset.uploadId}?sessionId=${mock.id}`)).status,
        ).toBe(200);
        expect(
          (await api(`media/${randomUUID()}?sessionId=${mock.id}`)).status,
        ).toBe(404);
        expect((await api("admin/tests")).status).toBe(200);
        // Idempotent publish returns metadata only; the current session stays pinned.
        const published = await json<{ id: string }>(
          `admin/versions/${draft.id}/publish`,
          "POST",
          { revision: 1 },
        );
        expect(published.id).toBe(draft.id);
        expect(JSON.stringify(published)).not.toContain(sentinel);
        expect(
          (await json<{ versionId: string }>(`exam-sessions/${mock.id}`))
            .versionId,
        ).toBe(draft.id);
      } finally {
        await finish(mock.id);
      }
      mockId = undefined;
      for (const path of [
        `admin/versions/${draft.id}/source`,
        `admin/imports/${job.id}/source`,
        `admin/media/${asset.uploadId}`,
        `media/${asset.uploadId}?versionId=${draft.id}`,
        `results/${mock.id}/review`,
      ])
        expect((await api(path)).status, path).toBe(200);
      const result = await json<{
        counts: { total: number; unanswered: number };
      }>(`results/${mock.id}`);
      expect(result.counts).toMatchObject({ total: 100, unanswered: 100 });
      const rows = await owner.query<{ version_id: string; status: string }>(
        "SELECT version_id,status FROM reading.exam_sessions WHERE id=$1",
        [mock.id],
      );
      expect(rows.rows).toEqual([
        { version_id: draft.id, status: "completed" },
      ]);
    }, 180000);
  },
);
