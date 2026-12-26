// Offline Part 7 layout preparation script.
// Reads the current published payload from local PostgreSQL, applies a reviewed
// layout spec from .local-run/part7-layout/<slug>.layout.json, verifies 100%
// non-whitespace text preservation, schema validity, and auditPackage checks,
// then writes a supersede bundle ready for scripts/import-reading-bundles.mjs.
import pg from "pg";
import Ajv2020 from "ajv/dist/2020.js";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { auditPackage, canonical, digest } from "./cr10-ocr-lib.mjs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const slug = process.argv[2] || "ets-2024-reading-test-07";
const workDir = path.resolve(".local-run/part7-layout");
await mkdir(workDir, { recursive: true });

const specPath = path.join(workDir, `${slug}.layout.json`);
const outPath = path.join(workDir, `${slug}.json`);
const spec = JSON.parse(await readFile(specPath, "utf8"));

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

const db = new pg.Client({
  connectionString: maintenance.href,
  connectionTimeoutMillis: 5000,
  statement_timeout: 30000,
});
await db.connect();

let row;
try {
  const { rows } = await db.query(
    `SELECT t.slug, v.id AS version_id, v.revision, v.version_no, p.payload
     FROM reading.tests t
     JOIN reading.test_versions v ON v.test_id = t.id AND v.status = 'published'
     JOIN reading.content_packages p ON p.version_id = v.id
     WHERE t.slug = $1
     LIMIT 1`,
    [slug],
  );
  row = rows[0];
  if (!row) throw new Error(`Published test not found for slug: ${slug}`);
} finally {
  await db.end();
}

const stripWs = (blocks) =>
  blocks
    .filter((b) => b.kind === "text")
    .map((b) => b.text)
    .join("")
    .replace(/\s+/g, "");

const content = structuredClone(row.payload);
const summary = [];

for (const update of spec.passages) {
  const passage = content.passages.find((p) => p.id === update.passageId);
  if (!passage) {
    throw new Error(`Passage not found: ${update.passageId}`);
  }
  if (passage.blocks.some((b) => b.kind === "blank" || b.kind === "image")) {
    throw new Error(
      `Passage ${update.passageId} contains blank/image blocks; handle explicitly.`,
    );
  }
  const beforeText = stripWs(passage.blocks);
  const afterText = stripWs(update.blocks);
  if (beforeText !== afterText) {
    throw new Error(
      `Text integrity mismatch in ${update.passageId}: before=${beforeText.length} chars, after=${afterText.length} chars`,
    );
  }
  const beforeKind = passage.kind;
  const beforeCount = passage.blocks.length;
  if (update.kind) passage.kind = update.kind;
  passage.blocks = structuredClone(update.blocks);
  summary.push({
    passageId: update.passageId,
    kind: `${beforeKind} -> ${passage.kind}`,
    blocks: `${beforeCount} -> ${passage.blocks.length}`,
  });
}

content.version = {
  id: row.version_id,
  revision: row.revision,
  mode: "supersede",
};

// Verify untouched sections are byte-for-byte identical.
if (
  canonical(content.questions) !== canonical(row.payload.questions) ||
  canonical(content.groups) !== canonical(row.payload.groups) ||
  canonical(content.media) !== canonical(row.payload.media) ||
  canonical(content.miniPresets) !== canonical(row.payload.miniPresets)
) {
  throw new Error("Layout update unexpectedly altered non-passage sections.");
}

const schema = JSON.parse(
  await readFile("contracts/reading-import.schema.json", "utf8"),
);
const ajv = new Ajv2020({ allErrors: true });
ajv.addFormat(
  "uuid",
  /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i,
);
const validate = ajv.compile(schema);
if (!validate(content)) {
  throw new Error(
    "Schema validation failed: " +
      validate.errors.map((e) => `${e.instancePath} ${e.message}`).join("; "),
  );
}

const audit = auditPackage({ ...row, payload: content });
const errors = audit.findings.filter((f) => f.severity === "error");
if (errors.length > 0) {
  throw new Error(
    "auditPackage found errors: " + JSON.stringify(errors, null, 2),
  );
}

const serialized = JSON.stringify(content, null, 2) + "\n";
await writeFile(outPath, serialized, "utf8");
console.log(
  JSON.stringify(
    {
      slug,
      sourceVersionId: row.version_id,
      sourceVersionNo: row.version_no,
      outputFile: outPath,
      sha256: digest(serialized),
      updatedPassages: summary,
      auditWarnings: audit.findings.filter((f) => f.severity !== "error")
        .length,
    },
    null,
    2,
  ),
);
