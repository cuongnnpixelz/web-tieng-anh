import "server-only";
import { randomUUID } from "node:crypto";
import type { Asset } from "./content-contract";
import { rejectMutation } from "@/features/reading/http";
import { assertStudyAllowed, withExam } from "@/features/reading/server";
import {
  imageByteLimit,
  registerImage,
  removeImage,
  serveAsset,
} from "./content-media";
import { withContentDb } from "./content-runtime";
import { exportContent, restoreContentBundle } from "./content-portable";
import { parseWorkbook, workbookLimit, workbookType } from "./xlsx-import";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  ContentError,
  importReport,
  importSource,
  previewImport,
  publishVersion,
  rateLimit,
  saveDraft,
  stageImport,
  validateVersion,
  versionPreview,
} from "./content-service";

const jsonLimit = 10 * 1024 * 1024;
const noStore = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const success = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: noStore });
const notFound = () =>
  new ContentError(404, "NOT_FOUND", "Không tìm thấy nội dung.");
const badRequest = () =>
  new ContentError(400, "INVALID_REQUEST", "Dữ liệu gửi lên không hợp lệ.");
const isUuid = (value?: string | null) =>
  !!value && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
function fail(error: unknown) {
  let failure: ContentError;
  if (error instanceof ContentError) failure = error;
  else {
    const code = (error as { code?: string } | null)?.code;
    if (code === "23503" || code === "23514" || code === "23505")
      failure = new ContentError(
        409,
        "CONTENT_CONFLICT",
        "Dữ liệu không còn phù hợp với phiên bản hiện hành.",
      );
    else {
      console.error("Reading content operation failed", { code });
      failure = new ContentError(
        503,
        "CONTENT_UNAVAILABLE",
        "Nội dung tạm thời chưa sẵn sàng.",
      );
    }
  }
  return Response.json(
    { code: failure.code, message: failure.message, requestId: randomUUID() },
    {
      status: failure.status,
      headers:
        failure.status === 429 ? { ...noStore, "Retry-After": "60" } : noStore,
    },
  );
}

async function readBytes(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit)
    throw new ContentError(
      413,
      "PAYLOAD_TOO_LARGE",
      "Tệp vượt quá giới hạn dung lượng.",
    );
  if (!request.body) throw badRequest();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ContentError(
          413,
          "PAYLOAD_TOO_LARGE",
          "Tệp vượt quá giới hạn dung lượng.",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (!size) throw badRequest();
  return Buffer.concat(chunks, size);
}

function jsonBody(bytes: Uint8Array, contentType: string): unknown {
  if (contentType !== "application/json")
    throw new ContentError(415, "JSON_REQUIRED", "Dùng tệp JSON UTF-8.");
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw new ContentError(400, "INVALID_JSON", "Tệp JSON UTF-8 không hợp lệ.");
  }
}

export async function adminContent(request: Request, segments: string[]) {
  try {
    if (request.method !== "GET") {
      const rejected = await rejectMutation(request);
      if (rejected) return rejected;
    }
    const [resource, id, action] = segments;
    if (segments.length > 3 || (id && !isUuid(id))) throw notFound();
    // Author data and free-text reports can disclose answers even when a
    // preview omits correctOption. Guard both reads and import/draft responses.
    // Publishing/archiving returns version metadata and keeps running sessions
    // pinned to their original version, so those operations remain available.
    const assistance =
      ["imports", "corrections", "templates"].includes(resource) ||
      (resource === "versions" &&
        ["source", "export", "preview", "validate"].includes(action ?? "")) ||
      (resource === "media" && !!id && request.method === "GET");
    const db = <T>(work: Parameters<typeof withContentDb<T>>[1]) =>
      withContentDb("author", async (query, actor, onRollback) => {
        if (assistance) await assertStudyAllowed(query);
        const value = await work(query, actor, onRollback);
        if (assistance) await assertStudyAllowed(query);
        return value;
      });
    const url = new URL(request.url);
    if (request.method === "GET") {
      if (resource === "templates" && id) throw notFound();
      if (resource === "templates" && !id) {
        const file = url.searchParams.get("file") ?? "";
        if (
          ![
            "part5.xlsx",
            "part6.xlsx",
            "part7.xlsx",
            "full-reading.xlsx",
            "reading-import-example.json",
          ].includes(file)
        )
          throw notFound();
        return await db(async () => {
          const bytes = await readFile(join(process.cwd(), "templates", file));
          return new Response(new Uint8Array(bytes), {
            headers: {
              ...noStore,
              "Content-Type": file.endsWith(".xlsx")
                ? workbookType
                : "application/json",
              "Content-Disposition": 'attachment; filename="' + file + '"',
            },
          });
        });
      }
      if (resource === "corrections" && !id)
        return success({
          items: (
            await db((query) =>
              query(`
          SELECT r.id,r.description,r.version_id AS "versionId",v.test_id AS "testId",r.question_id AS "questionId",q.ordinal
          FROM reading.question_reports r JOIN reading.test_versions v ON v.id=r.version_id
          JOIN reading.questions q ON (q.version_id,q.id)=(r.version_id,r.question_id)
          WHERE r.status='open' ORDER BY r.created_at DESC LIMIT 50`),
            )
          ).rows,
        });
      if (resource === "media" && !id)
        return success({
          items: (
            await db((query) =>
              query(`
          SELECT a.id AS "uploadId",a.sha256,a.content_type AS "contentType",
            (SELECT count(*)::int FROM reading.version_assets v WHERE v.asset_id=a.id) AS "referenceCount"
          FROM reading.media_assets a WHERE a.scan_state='accepted' ORDER BY a.created_at DESC LIMIT 100`),
            )
          ).rows,
        });
      if (resource === "imports" && id && action === "source") {
        const value = await db((query, actor) =>
          importSource(query, actor, id),
        );
        if (!value) throw notFound();
        return success(value);
      }
      if (
        resource === "versions" &&
        id &&
        (action === "source" || action === "export")
      ) {
        const value = await db((query) =>
          exportContent(
            query,
            id,
            action === "export" && url.searchParams.get("media") === "1",
          ),
        );
        if (action === "source") return success(value);
        return Response.json(value, {
          headers: {
            ...noStore,
            "Content-Disposition":
              'attachment; filename="reading-' + id + '.json"',
          },
        });
      }
      if (resource === "imports" && id && action === "preview")
        return success(
          await db((query, actor) => previewImport(query, actor, id)),
        );
      if (resource === "imports" && id && action === "issues") {
        const report = await db((query, actor) =>
          importReport(query, actor, id),
        );
        const offset = Number(url.searchParams.get("cursor") ?? 0);
        const limit = Number(url.searchParams.get("limit") ?? 25);
        if (
          !Number.isSafeInteger(offset) ||
          offset < 0 ||
          !Number.isInteger(limit) ||
          limit < 1 ||
          limit > 50
        )
          throw badRequest();
        const severity = url.searchParams.get("severity");
        if (severity !== null && severity !== "warning" && severity !== "error")
          throw badRequest();
        const issues = severity
          ? report.issues.filter((issue) => issue.severity === severity)
          : report.issues;
        return success({
          items: issues.slice(offset, offset + limit),
          nextCursor:
            offset + limit < issues.length ? String(offset + limit) : null,
        });
      }
      if (resource === "imports" && id && !action)
        return success(
          await db((query, actor) => importReport(query, actor, id)),
        );
      if (resource === "versions" && id && action === "preview")
        return success(await db((query) => versionPreview(query, id)));
      if (resource === "media" && id && !action) {
        return await db(async (query) => {
          const {
            rows: [asset],
          } = await query<Asset>(
            `
          SELECT id, object_key AS "objectKey", content_type AS "contentType", byte_size AS "byteSize", sha256
          FROM reading.media_assets WHERE id=$1 AND scan_state='accepted'`,
            [id],
          );
          return serveAsset(asset);
        });
      }
      if (!id && resource === "collections")
        return success({
          items: (
            await db((query) =>
              query(
                "SELECT id, slug, title, description FROM reading.test_collections ORDER BY slug LIMIT 100",
              ),
            )
          ).rows,
        });
      if (!id && resource === "tests")
        return success({
          items: (
            await db((query) =>
              query(
                'SELECT id, slug, collection_id AS "collectionId" FROM reading.tests WHERE archived_at IS NULL ORDER BY slug LIMIT 100',
              ),
            )
          ).rows,
        });
      if (id && resource === "tests" && action === "versions")
        return success({
          items: (
            await db((query) =>
              query(
                `SELECT id, title, status, revision, version_no AS "versionNo",
          test_id AS "testId" FROM reading.test_versions WHERE test_id=$1 ORDER BY version_no DESC LIMIT 100`,
                [id],
              ),
            )
          ).rows,
        });
      throw notFound();
    }
    const key = request.headers.get("idempotency-key") ?? "";
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) throw badRequest();
    const type =
      request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ??
      "";
    const allowed = await db((query, actor) =>
      rateLimit(query, actor, "mutation", 30),
    );
    if (!allowed)
      throw new ContentError(
        429,
        "RATE_LIMITED",
        "Tạm dừng và thử lại sau một phút.",
      );
    if (resource === "imports" && !id) {
      const target = url.searchParams.get("testId");
      if (target !== null && !isUuid(target)) throw badRequest();
      if (type !== "application/json" && type !== workbookType)
        throw new ContentError(
          415,
          "IMPORT_FORMAT",
          "Dùng tệp JSON UTF-8 hoặc XLSX.",
        );
      const bytes = await readBytes(
        request,
        type === workbookType ? workbookLimit : jsonLimit,
      );
      const workbook =
        type === workbookType
          ? await parseWorkbook(bytes).catch((error) => {
              throw new ContentError(
                422,
                "INVALID_WORKBOOK",
                error instanceof Error
                  ? error.message
                  : "Workbook không hợp lệ.",
              );
            })
          : undefined;
      const input = workbook?.payload ?? jsonBody(bytes, type);
      const result = await db(async (query, actor, onRollback) => {
        if (
          target &&
          !(
            await query(
              "SELECT 1 FROM reading.tests WHERE id=$1 AND archived_at IS NULL",
              [target],
            )
          ).rows.length
        )
          throw notFound();
        const content = await restoreContentBundle(
          query,
          actor,
          key,
          input,
          onRollback,
        );
        return stageImport(query, actor, key, bytes, content, target, workbook);
      });
      return success(result, 201);
    }
    if (resource === "imports" && id && action === "draft")
      return success(
        await db((query, actor) => saveDraft(query, actor, id)),
        201,
      );
    if (resource === "uploads" && !id) {
      const bytes = await readBytes(request, imageByteLimit);
      return success(
        await db((query, actor, onRollback) =>
          registerImage(query, actor, key, bytes, type, onRollback),
        ),
        201,
      );
    }
    if (resource === "media" && id && action === "remove") {
      const value = await db((query) =>
        query<{ key: string | null }>(
          "SELECT reading.personal_remove_media($1) AS key",
          [id],
        ),
      );
      const key = value.rows[0].key;
      if (!key)
        throw new ContentError(
          409,
          "MEDIA_IN_USE",
          "Ảnh đang được dùng trong phiên bản hoặc gói nhập, hoặc đã được xóa.",
        );
      await removeImage(key);
      return success({ accepted: true });
    }
    if (resource === "collections" && !id) {
      const input = jsonBody(await readBytes(request, 4096), type) as {
        slug?: unknown;
        title?: unknown;
        description?: unknown;
      } | null;
      if (
        typeof input?.slug !== "string" ||
        typeof input.title !== "string" ||
        (input.description !== undefined &&
          typeof input.description !== "string")
      )
        throw badRequest();
      const value = await db((query) =>
        query("SELECT reading.personal_collection($1,$2,$3) AS id", [
          input.slug,
          input.title,
          input.description ?? "",
        ]),
      );
      return success(value.rows[0]);
    }
    if (resource === "corrections" && id && !action) {
      const input = jsonBody(await readBytes(request, 4096), type) as {
        questionId?: string;
        note?: string;
      } | null;
      if (
        !isUuid(input?.questionId) ||
        typeof input?.note !== "string" ||
        !input.note.trim() ||
        input.note.length > 2000
      )
        throw badRequest();
      const note = input.note.trim();
      const value = await db((query) =>
        query<{ ok: boolean }>(
          "SELECT reading.personal_correction($1,$2,$3) AS ok",
          [id, input.questionId, note],
        ),
      );
      if (!value.rows[0].ok) throw notFound();
      return success({ accepted: true });
    }
    if (resource === "tests" && id && action === "conversion") {
      const input = jsonBody(await readBytes(request, 8192), type) as {
        source?: string;
        points?: number[];
      } | null;
      if (
        typeof input?.source !== "string" ||
        !Array.isArray(input.points) ||
        input.points.length !== 101 ||
        !input.points.every(
          (n, i) =>
            Number.isInteger(n) &&
            n >= 5 &&
            n <= 495 &&
            n % 5 === 0 &&
            (i === 0 || n >= input.points![i - 1]),
        )
      )
        throw badRequest();
      const value = await db((query) =>
        query<{ id: string | null }>(
          "SELECT reading.personal_conversion($1,$2,$3) AS id",
          [id, input.source, input.points],
        ),
      );
      if (!value.rows[0].id) throw notFound();
      return success(value.rows[0]);
    }
    if (
      resource === "versions" &&
      id &&
      (action === "validate" || action === "publish" || action === "archive")
    ) {
      const body = jsonBody(await readBytes(request, 4096), type) as {
        revision?: number;
      } | null;
      const revision = body?.revision;
      if (
        typeof revision !== "number" ||
        !Number.isInteger(revision) ||
        revision < 1 ||
        revision > 2147483647
      )
        throw badRequest();
      if (action === "validate")
        return success(
          await db((query, actor) =>
            validateVersion(query, actor, id, revision),
          ),
        );
      if (action === "archive") {
        const value = await db((query) =>
          query<{ ok: boolean }>(
            "SELECT reading.personal_archive($1,$2) AS ok",
            [id, revision],
          ),
        );
        if (!value.rows[0].ok) throw notFound();
        return success({ accepted: true });
      }
      return success(
        await db((query, actor) =>
          publishVersion(query, actor, id, revision, key),
        ),
      );
    }
    throw notFound();
  } catch (error) {
    return fail(error);
  }
}

type CatalogRow = { id: string; publishedAt?: string };
export async function catalog(
  request: Request,
  kind: "collections" | "tests",
  id?: string,
  action?: string,
) {
  try {
    if (id && !isUuid(id)) throw notFound();
    if (id && action === "content") {
      const result = await withContentDb("app", (query) =>
        query<{ value: unknown }>(
          "SELECT reading.read_published_content($1) AS value",
          [id],
        ),
      );
      if (!result.rows[0]?.value) throw notFound();
      return success(result.rows[0].value);
    }
    if (action) throw notFound();
    const params = new URL(request.url).searchParams;
    const collection = params.get("collectionId");
    if (collection !== null && !isUuid(collection)) throw badRequest();
    const q = params.get("q")?.trim() || null;
    const part = params.get("part");
    const type = params.get("kind");
    if (
      (q && [...q].length > 80) ||
      (part !== null && !["5", "6", "7"].includes(part)) ||
      (type !== null && type !== "full_reading" && type !== "practice_set")
    )
      throw badRequest();
    const limit = id ? 1 : Number(params.get("limit") ?? 25);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw badRequest();
    let cursor: CatalogRow | undefined;
    const encoded = params.get("cursor");
    if (encoded) {
      try {
        if (encoded.length > 1000) throw badRequest();
        const data = JSON.parse(
          Buffer.from(encoded, "base64url").toString("utf8"),
        );
        if (
          !isUuid(data.id) ||
          data.kind !== kind ||
          data.collection !== collection ||
          data.q !== q ||
          data.part !== part ||
          data.type !== type ||
          (kind === "tests" &&
            (typeof data.publishedAt !== "string" ||
              !Number.isFinite(Date.parse(data.publishedAt))))
        )
          throw badRequest();
        cursor = data;
      } catch {
        throw badRequest();
      }
    }
    const { rows } = await withContentDb("app", (query) =>
      query<{ value: CatalogRow }>(
        "SELECT value FROM reading.list_content($1,$2,$3,$4,$5,$6,$7,$8,$9) AS value",
        [
          kind,
          id ?? null,
          collection,
          id ? 1 : limit + 1,
          cursor?.publishedAt ?? null,
          cursor?.id ?? null,
          q,
          part,
          type,
        ],
      ),
    );
    if (id) {
      if (!rows[0]) throw notFound();
      return success(rows[0].value);
    }
    const items = rows.slice(0, limit).map((row) => row.value);
    const last = items.at(-1);
    return success({
      items,
      nextCursor:
        rows.length > limit && last
          ? Buffer.from(
              JSON.stringify({
                id: last.id,
                publishedAt: last.publishedAt,
                kind,
                collection,
                q,
                part,
                type,
              }),
            ).toString("base64url")
          : null,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function publishedMedia(request: Request, id: string) {
  try {
    const params = new URL(request.url).searchParams;
    const version = params.get("versionId");
    const session = params.get("sessionId");
    if (session !== null) {
      if (version !== null || !isUuid(id) || !isUuid(session)) throw notFound();
      const { rows } = await withExam((query) =>
        query<{ value: Asset | null }>(
          "SELECT reading.exam_media($1,$2) AS value",
          [session, id],
        ),
      );
      return await serveAsset(rows[0]?.value);
    }
    if (!isUuid(id) || !isUuid(version)) throw notFound();
    return await withContentDb("app", async (query) => {
      // Exam images use sessionId and the manifest-scoped SQL branch above.
      // A generic version URL must not expose unrelated author assets in Mock.
      await assertStudyAllowed(query);
      const result = await query<{ value: Asset | null }>(
        "SELECT reading.read_content_asset($1,$2) AS value",
        [version, id],
      );
      const response = await serveAsset(result.rows[0]?.value);
      await assertStudyAllowed(query);
      return response;
    });
  } catch (error) {
    return fail(error);
  }
}
