// Batch snapshot & validation runner for Part 7 layout reconstruction.
// Usage:
//   node scripts/part7-layout-batch.mjs snapshot
//   node scripts/part7-layout-batch.mjs prepare .local-run/part7-layout/single
import pg from "pg";
import Ajv2020 from "ajv/dist/2020.js";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { auditPackage, canonical, digest } from "./cr10-ocr-lib.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const mode = process.argv[2];
const args = process.argv.slice(3);
const allowBlanks = args.includes("--allow-blanks");
const positionalDir = args.find((a) => !a.startsWith("--"));
const targetDir = path.resolve(positionalDir || ".local-run/part7-layout/single");
const snapDir = path.resolve(".local-run/part7-layout/snapshots");

function getMaintenanceUrl() {
  const authorUrl = new URL(process.env.DATABASE_AUTHOR_URL);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(authorUrl.hostname)) {
    throw new Error("Local PostgreSQL required.");
  }
  const maintenance = new URL(
    process.env.CR10_MAINTENANCE_DATABASE_URL || authorUrl.href,
  );
  if (!process.env.CR10_MAINTENANCE_DATABASE_URL) {
    maintenance.username = "postgres";
    maintenance.password = "";
  }
  return maintenance.href;
}

async function fetchPublishedCatalog() {
  const db = new pg.Client({
    connectionString: getMaintenanceUrl(),
    connectionTimeoutMillis: 5000,
    statement_timeout: 30000,
  });
  await db.connect();
  try {
    const { rows } = await db.query(
      `SELECT t.slug, v.id AS version_id, v.revision, v.version_no, p.payload,
              COALESCE((
                SELECT array_agg(DISTINCT er.passage_id::text)
                FROM reading.evidence_refs er
                WHERE er.version_id = v.id
              ), ARRAY[]::text[]) AS anchored_db_ids
       FROM reading.tests t
       JOIN reading.test_versions v ON v.test_id = t.id AND v.status = 'published'
       JOIN reading.content_packages p ON p.version_id = v.id
       ORDER BY t.slug`,
    );
    return rows;
  } finally {
    await db.end();
  }
}

if (mode === "snapshot") {
  await mkdir(snapDir, { recursive: true });
  const rows = await fetchPublishedCatalog();
  for (const row of rows) {
    // Also detect payload-level anchored passageIds from questions[].evidence
    const anchored = new Set();
    for (const q of row.payload.questions ?? []) {
      for (const e of q.evidence ?? []) {
        if (e.passageId) anchored.add(e.passageId);
      }
    }
    const out = {
      slug: row.slug,
      versionId: row.version_id,
      revision: row.revision,
      versionNo: row.version_no,
      anchoredPassageIds: [...anchored].sort(),
      payload: row.payload,
    };
    await writeFile(
      path.join(snapDir, `${row.slug}.json`),
      JSON.stringify(out, null, 2) + "\n",
      "utf8",
    );
  }
  console.log(JSON.stringify({ snapshotted: rows.length, snapDir }));
} else if (mode === "prepare") {
  const rows = await fetchPublishedCatalog();
  const bySlug = new Map(rows.map((r) => [r.slug, r]));
  const schema = JSON.parse(
    await readFile("contracts/reading-import.schema.json", "utf8"),
  );
  const ajv = new Ajv2020({ allErrors: true });
  ajv.addFormat("uuid", /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
  const validate = ajv.compile(schema);

  const stripWs = (blocks) =>
    blocks
      .filter((b) => b.kind === "text")
      .map((b) => b.text)
      .join("")
      .replace(/\s+/g, "");

  const files = (await readdir(targetDir))
    .filter((f) => f.endsWith(".layout.json"))
    .sort();

  const prepared = [];
  for (const file of files) {
    const spec = JSON.parse(await readFile(path.join(targetDir, file), "utf8"));
    const row = bySlug.get(spec.slug);
    if (!row) throw new Error(`Published test not found: ${spec.slug}`);

    const content = structuredClone(row.payload);
    let updatedCount = 0;

    for (const update of spec.passages) {
      const passage = content.passages.find((p) => p.id === update.passageId);
      if (!passage) throw new Error(`${spec.slug}: missing passage ${update.passageId}`);
      if (passage.blocks.some((b) => b.kind === "image")) {
        throw new Error(`${spec.slug}/${update.passageId}: contains image`);
      }
      if (!allowBlanks && passage.blocks.some((b) => b.kind === "blank")) {
        throw new Error(`${spec.slug}/${update.passageId}: contains blank`);
      }
      if (allowBlanks) {
        const blanksBefore = passage.blocks
          .filter((b) => b.kind === "blank")
          .map(({ id, questionId, inlineLabel }) => ({ id, questionId, inlineLabel }));
        const blanksAfter = update.blocks
          .filter((b) => b.kind === "blank")
          .map(({ id, questionId, inlineLabel }) => ({ id, questionId, inlineLabel }));
        if (canonical(blanksBefore) !== canonical(blanksAfter)) {
          throw new Error(`${spec.slug}/${update.passageId}: blank integrity mismatch`);
        }
      }
      if (stripWs(passage.blocks) !== stripWs(update.blocks)) {
        throw new Error(`${spec.slug}/${update.passageId}: text integrity mismatch`);
      }
      const tablesBefore = passage.blocks.filter((b) => b.kind === "table");
      const tablesAfter = update.blocks.filter((b) => b.kind === "table");
      if (canonical(tablesBefore) !== canonical(tablesAfter)) {
        throw new Error(`${spec.slug}/${update.passageId}: table integrity mismatch`);
      }
      if (update.kind) passage.kind = update.kind;
      passage.blocks = structuredClone(update.blocks);
      updatedCount += 1;
    }

    content.version = {
      id: row.version_id,
      revision: row.revision,
      mode: "supersede",
    };

    if (
      canonical(content.questions) !== canonical(row.payload.questions) ||
      canonical(content.groups) !== canonical(row.payload.groups) ||
      canonical(content.media) !== canonical(row.payload.media) ||
      canonical(content.miniPresets) !== canonical(row.payload.miniPresets)
    ) {
      throw new Error(`${spec.slug}: non-passage section altered`);
    }

    if (!validate(content)) {
      throw new Error(
        `${spec.slug}: schema invalid: ` +
          validate.errors.map((e) => `${e.instancePath} ${e.message}`).join("; "),
      );
    }

    const audit = auditPackage({ ...row, payload: content });
    const errors = audit.findings.filter((f) => f.severity === "error");
    if (errors.length > 0) {
      throw new Error(`${spec.slug}: auditPackage errors: ${JSON.stringify(errors)}`);
    }

    const outFile = path.join(targetDir, `${spec.slug}.json`);
    const serialized = JSON.stringify(content, null, 2) + "\n";
    await writeFile(outFile, serialized, "utf8");
    prepared.push({
      slug: spec.slug,
      updatedPassages: updatedCount,
      file: outFile,
      sha256: digest(serialized),
    });
  }

  console.log(
    JSON.stringify(
      {
        preparedTests: prepared.length,
        totalPassages: prepared.reduce((n, p) => n + p.updatedPassages, 0),
        tests: prepared.map(({ slug, updatedPassages }) => ({ slug, updatedPassages })),
      },
      null,
      2,
    ),
  );
} else {
  console.error("Usage: node scripts/part7-layout-batch.mjs <snapshot|prepare> [dir]");
  process.exit(1);
}
