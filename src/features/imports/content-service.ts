import { randomUUID } from "node:crypto";
import type { ContentPackage, Issue } from "./content-contract";
import { validateContent } from "./content-validation";
import {
  canonicalJson,
  clearDraft,
  knownAssets,
  sha256,
  writeDraft,
  type Query,
} from "./content-write";

export class ContentError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

const conflict = () =>
  new ContentError(
    409,
    "VERSION_CHANGED",
    "Đề hoặc bản nháp đã thay đổi. Hãy kiểm tra phiên bản hiện hành.",
  );
const missing = () =>
  new ContentError(404, "NOT_FOUND", "Không tìm thấy nội dung.");
const invalid = () =>
  new ContentError(422, "VALIDATION_FAILED", "Gói nhập có lỗi validation.");

const versionColumns =
  'id, test_id AS "testId", version_no AS "versionNo", revision, status, title';
export type VersionSummary = {
  id: string;
  testId: string;
  versionNo: number;
  revision: number;
  title: string;
  status: "draft" | "validating" | "ready" | "published" | "archived";
};
type ImportRow = {
  id: string;
  source_format: "json" | "xlsx";
  status: "invalid" | "preview_ready" | "draft_saved";
  payload: ContentPackage | null;
  report: Issue[];
  package_fingerprint: string | null;
  request_sha256: string;
  target_test_id: string | null;
  draft_version_id: string | null;
  draft_revision: number | null;
};

async function audit(
  query: Query,
  actor: string,
  action: string,
  targetType: string,
  target: string,
) {
  await query(
    "INSERT INTO reading.audit_events(actor_id,action,target_type,target_id,request_id) VALUES ($1,$2,$3,$4,$5)",
    [actor, action, targetType, target, randomUUID()],
  );
}

export async function rateLimit(
  query: Query,
  actor: string,
  operation: string,
  limit: number,
) {
  const { rows } = await query<{ hits: number }>(
    `
    INSERT INTO reading.author_rate_limits(actor_id,operation,minute,hits)
    VALUES ($1,$2,date_trunc('minute',now()),1)
    ON CONFLICT (actor_id,operation) DO UPDATE SET minute = excluded.minute,
      hits = CASE WHEN author_rate_limits.minute = excluded.minute THEN author_rate_limits.hits + 1 ELSE 1 END
    RETURNING hits`,
    [actor, operation],
  );
  return rows[0].hits <= limit;
}

function reportFor(row: ImportRow) {
  return {
    id: row.id,
    status: row.status,
    issues: row.report,
    draftVersionId: row.draft_version_id,
    fingerprint: row.package_fingerprint,
    repairable: row.source_format === "xlsx" && row.payload !== null,
  };
}

export async function stageImport(
  query: Query,
  actor: string,
  key: string,
  source: Uint8Array,
  input: unknown,
  target: string | null,
  workbook?: { locate: (issue: Issue) => Issue },
) {
  await query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    actor + ":" + key,
  ]);
  const sourceHash = sha256(source);
  const requestHash = sha256(sourceHash + ":" + (target ?? ""));
  const {
    rows: [existing],
  } = await query<ImportRow>(
    "SELECT * FROM reading.import_jobs WHERE actor_id = $1 AND idempotency_key = $2",
    [actor, key],
  );
  if (existing) {
    if (existing.request_sha256 !== requestHash)
      throw new ContentError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Khóa yêu cầu đã được dùng cho dữ liệu khác.",
      );
    return reportFor(existing);
  }
  const result = validateContent(input, await knownAssets(query, input));
  if (
    result.package &&
    !target &&
    !(result.package.collection && result.package.test.slug)
  ) {
    result.issues.push({
      code: "IMPORT_TARGET_REQUIRED",
      severity: "error",
      fieldPath: "/test/slug",
      message: "Chưa xác định bộ đề và đề thi.",
      suggestedFix: "Chọn đề có sẵn hoặc khai báo collection và test.slug.",
    });
  }
  const payload = result.issues.some((issue) => issue.severity === "error")
    ? undefined
    : result.package;
  const fingerprint = payload ? sha256(canonicalJson(payload)) : null;
  const id = randomUUID();
  const {
    rows: [row],
  } = await query<ImportRow>(
    `INSERT INTO reading.import_jobs
    (id,actor_id,source_format,source_sha256,package_fingerprint,object_key,target_test_id,status,payload,report,idempotency_key,request_sha256)
    VALUES ($1,$2,$12,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
    [
      id,
      actor,
      sourceHash,
      fingerprint,
      "inline:" + id,
      target,
      payload ? "preview_ready" : "invalid",
      payload ? JSON.stringify(payload) : workbook ? JSON.stringify(input) : null,
      JSON.stringify(workbook ? result.issues.map(workbook.locate) : result.issues),
      key,
      requestHash,
      workbook ? "xlsx" : "json",
    ],
  );
  await audit(query, actor, "import.preview", "import_job", id);
  return reportFor(row);
}

async function job(query: Query, actor: string, id: string, lock = false) {
  const {
    rows: [row],
  } = await query<ImportRow>(
    "SELECT * FROM reading.import_jobs WHERE id = $1 AND actor_id = $2" +
      (lock ? " FOR UPDATE" : ""),
    [id, actor],
  );
  if (!row) throw missing();
  return row;
}

export async function importSource(query: Query, actor: string, id: string) {
  return (await job(query, actor, id)).payload;
}

function preview(data: ContentPackage) {
  return {
    title: data.test.title,
    kind: data.test.kind,
    durationMinutes: data.test.durationMinutes,
    groups: data.groups,
    passages: data.passages.map(
      ({ id, groupId, order, kind, title, blocks }) => ({
        id,
        groupId,
        order,
        kind,
        title,
        blocks: blocks.map((block) =>
          block.kind === "image"
            ? {
                ...block,
                mediaId: data.media.find((item) => item.id === block.mediaId)!
                  .uploadId,
              }
            : block,
        ),
      }),
    ),
    questions: data.questions.map(
      ({ id, part, groupId, ordinal, prompt, options }) => ({
        id,
        part,
        groupId,
        ordinal,
        prompt,
        options: options.map(({ ordinal, body }) => ({ ordinal, body })),
      }),
    ),
  };
}
export type ContentPreview = ReturnType<typeof preview>;

export async function previewImport(query: Query, actor: string, id: string) {
  const row = await job(query, actor, id);
  if (!row.payload || row.status === "invalid") throw invalid();
  return preview(row.payload);
}

export async function importReport(query: Query, actor: string, id: string) {
  return reportFor(await job(query, actor, id));
}

export async function getVersion(query: Query, id: string) {
  const {
    rows: [version],
  } = await query<VersionSummary>(
    "SELECT " + versionColumns + " FROM reading.test_versions WHERE id = $1",
    [id],
  );
  if (!version) throw missing();
  return version;
}

export async function versionPreview(query: Query, id: string) {
  const {
    rows: [row],
  } = await query<{ payload: ContentPackage }>(
    "SELECT payload FROM reading.content_packages WHERE version_id = $1",
    [id],
  );
  if (!row) throw missing();
  return preview(row.payload);
}

async function lockTest(query: Query, id: string) {
  const {
    rows: [locked],
  } = await query<{ locked: boolean }>(
    "SELECT reading.lock_content_test($1) AS locked",
    [id],
  );
  if (!locked.locked) throw missing();
}

async function repeatDraft(
  query: Query,
  versionId: string,
  revision: number | null,
) {
  const version = await getVersion(query, versionId);
  if (revision !== version.revision) throw conflict();
  return version;
}

export async function saveDraft(query: Query, actor: string, jobId: string) {
  const row = await job(query, actor, jobId, true);
  if (row.draft_version_id)
    return repeatDraft(query, row.draft_version_id, row.draft_revision);
  if (!row.payload || row.status !== "preview_ready") throw invalid();
  const content = row.payload;
  const assets = await knownAssets(query, content);
  const { package: checked } = validateContent(content, assets);
  if (!checked) throw invalid();
  let testId = row.target_test_id;
  if (!testId) {
    const result = await query<{ id: string | null }>(
      "SELECT reading.ensure_import_target($1,$2) AS id",
      [JSON.stringify(content.collection), content.test.slug],
    );
    testId = result.rows[0].id;
    if (!testId) throw conflict();
  }
  await lockTest(query, testId);
  const {
    rows: [target],
  } = await query<{ slug: string; collection_slug: string }>(
    `SELECT t.slug, c.slug AS collection_slug FROM reading.tests t
      JOIN reading.test_collections c ON c.id = t.collection_id WHERE t.id = $1`,
    [testId],
  );
  if (
    (content.test.slug && content.test.slug !== target.slug) ||
    (content.collection && content.collection.slug !== target.collection_slug)
  )
    throw conflict();
  const {
    rows: [match],
  } = await query<ImportRow>(
    "SELECT draft_version_id,draft_revision FROM reading.import_jobs WHERE target_test_id = $1 AND package_fingerprint = $2 AND status = 'draft_saved'",
    [testId, row.package_fingerprint],
  );
  if (match?.draft_version_id) {
    const version = await repeatDraft(
      query,
      match.draft_version_id,
      match.draft_revision,
    );
    return version;
  }
  const {
    rows: [current],
  } = await query<{ id: string; revision: number }>(
    "SELECT id, revision FROM reading.test_versions WHERE test_id = $1 AND status = 'published'",
    [testId],
  );
  const base = content.version;
  let previous:
    | {
        id: string;
        payload: ContentPackage;
        flaggedEvidence: ReadonlySet<string>;
      }
    | undefined;
  let versionId: string;
  let revision: number;
  if (base) {
    const sourceVersion = await getVersion(query, base.id);
    if (
      sourceVersion.testId !== testId ||
      sourceVersion.revision !== base.revision
    )
      throw conflict();
    const prior = await query<{ payload: ContentPackage }>(
      "SELECT payload FROM reading.content_packages WHERE version_id = $1",
      [base.id],
    );
    if (prior.rows[0]) {
      const flagged = await query<{ key: string }>(
        "SELECT concat_ws(':',question_id,passage_id,block_key) AS key FROM reading.evidence_refs WHERE version_id=$1 AND needs_review",
        [base.id],
      );
      previous = {
        id: base.id,
        payload: prior.rows[0].payload,
        flaggedEvidence: new Set(flagged.rows.map((row) => row.key)),
      };
    }
  }
  const metadata = [
    content.test.title,
    content.test.kind,
    content.test.accessTier,
    content.test.isDemo,
    content.test.durationMinutes ?? null,
  ];
  if (base?.mode === "replace") {
    const changed = await query<{ revision: number }>(
      `UPDATE reading.test_versions SET
      title=$2, kind=$3, access_tier=$4, is_demo=$5, duration_minutes=$6,
      status='draft', revision=revision+1 WHERE id=$1 AND revision=$7 AND status IN ('draft','ready') RETURNING revision`,
      [base.id, ...metadata, base.revision],
    );
    if (!changed.rows[0]) throw conflict();
    versionId = base.id;
    revision = changed.rows[0].revision;
    await clearDraft(query, versionId);
  } else {
    if (
      base?.id !== current?.id ||
      (base && base.revision !== current?.revision)
    )
      throw conflict();
    const {
      rows: [inserted],
    } = await query<{ id: string; revision: number }>(
      `INSERT INTO reading.test_versions
      (test_id,version_no,title,kind,access_tier,is_demo,duration_minutes,supersedes_id)
      VALUES ($1,(SELECT coalesce(max(version_no),0)+1 FROM reading.test_versions WHERE test_id=$1),
        $2,$3,$4,$5,$6,$7) RETURNING id,revision`,
      [testId, ...metadata, current?.id ?? null],
    );
    versionId = inserted.id;
    revision = inserted.revision;
  }
  await writeDraft(query, versionId, revision, content, assets, previous);
  await query(
    `UPDATE reading.import_jobs SET target_test_id=$2,draft_version_id=$3,draft_revision=$4,
    base_version_id=$5,base_revision=$6,status='draft_saved' WHERE id=$1`,
    [
      jobId,
      testId,
      versionId,
      revision,
      base?.id ?? null,
      base?.revision ?? null,
    ],
  );
  await audit(query, actor, "import.save_draft", "test_version", versionId);
  return getVersion(query, versionId);
}

export async function validateVersion(
  query: Query,
  actor: string,
  id: string,
  expected: number,
) {
  const initial = await getVersion(query, id);
  await lockTest(query, initial.testId);
  const version = await getVersion(query, id);
  if (
    version.revision !== expected ||
    !["draft", "ready"].includes(version.status)
  )
    throw conflict();
  if (version.status === "ready") {
    const { rows } = await query<{ issue_detail: Issue }>(
      "SELECT issue_detail FROM reading.validation_issues WHERE version_id = $1 AND revision = $2 ORDER BY ordinal",
      [id, expected],
    );
    return { version, issues: rows.map((row) => row.issue_detail) };
  }
  const {
    rows: [row],
  } = await query<{ payload: ContentPackage }>(
    "SELECT payload FROM reading.content_packages WHERE version_id = $1 AND revision = $2",
    [id, expected],
  );
  if (!row) throw conflict();
  await query(
    "UPDATE reading.test_versions SET status='validating' WHERE id=$1",
    [id],
  );
  const result = validateContent(
    row.payload,
    await knownAssets(query, row.payload),
  );
  const errors = result.issues.filter(
    (issue) => issue.severity === "error",
  ).length;
  await query(
    `INSERT INTO reading.validation_reports(version_id,revision,error_count,warning_count)
    VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`,
    [id, expected, errors, result.issues.length - errors],
  );
  for (const [index, issue] of result.issues.entries())
    await query(
      `INSERT INTO reading.validation_issues
      (version_id,revision,ordinal,severity,code,field_path,message,issue_detail)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING`,
      [
        id,
        expected,
        index + 1,
        issue.severity,
        issue.code,
        issue.fieldPath,
        issue.message,
        JSON.stringify(issue),
      ],
    );
  await query("UPDATE reading.test_versions SET status=$2 WHERE id=$1", [
    id,
    errors ? "draft" : "ready",
  ]);
  await audit(query, actor, "version.validate", "test_version", id);
  return { version: await getVersion(query, id), issues: result.issues };
}

export async function publishVersion(
  query: Query,
  actor: string,
  id: string,
  expected: number,
  key: string,
) {
  await query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
    actor + ":publish:" + key,
  ]);
  const fingerprint = Buffer.from(sha256(id + ":" + expected), "hex");
  const {
    rows: [prior],
  } = await query<{ request_hash: Buffer; result_meta: VersionSummary }>(
    "SELECT request_hash,result_meta FROM reading.idempotency_records WHERE actor_id=$1 AND operation='publish_version' AND request_key=$2",
    [actor, key],
  );
  if (prior) {
    if (!prior.request_hash.equals(fingerprint))
      throw new ContentError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Khóa yêu cầu đã được dùng cho dữ liệu khác.",
      );
    return prior.result_meta;
  }
  const {
    rows: [result],
  } = await query<{ ok: boolean }>(
    "SELECT reading.publish_content($1,$2,$3) AS ok",
    [id, expected, randomUUID()],
  );
  if (!result.ok) throw conflict();
  const version = await getVersion(query, id);
  await query(
    `INSERT INTO reading.idempotency_records(actor_id,operation,request_key,request_hash,response_status,response_ref,result_meta,expires_at)
    VALUES ($1,'publish_version',$2,$3,200,$4,$5,now() + interval '7 days')`,
    [actor, key, fingerprint, id, JSON.stringify(version)],
  );
  return version;
}
