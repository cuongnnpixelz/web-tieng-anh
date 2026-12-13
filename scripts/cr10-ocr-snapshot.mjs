// Local catalog export only. No DDL, writes, runtime functions or provider calls.
import pg from 'pg';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const target = process.env.CR10_AUDIT_DATABASE_URL || process.env.READING_BACKUP_DATABASE_URL || process.env.DATABASE_AUTHOR_URL;
if (!target) throw new Error('Configure a local audit, backup, or author database URL.');
const address = new URL(target);
if (!['postgres:', 'postgresql:'].includes(address.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(address.hostname))
  throw new Error('CR10 export only accepts a local PostgreSQL connection.');
const directory = path.resolve('.local-run/cr10-ocr');
await mkdir(directory, { recursive: true });
const client = new pg.Client({ connectionString: target, connectionTimeoutMillis: 5000,
  statement_timeout: 30000, application_name: 'cr10_read_only_ocr_audit' });
let transaction = false;
try {
  await client.connect();
  await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  transaction = true;
  // Same transaction-local personal-workspace flag as the application's local
  // access mode. It neither initializes an actor nor changes credentials/roles.
  await client.query("SET LOCAL reading.personal_access = 'on'");
  const { rows: [mode] } = await client.query("SELECT current_setting('transaction_read_only') AS read_only, current_setting('transaction_isolation') AS isolation");
  if (mode.read_only !== 'on') throw new Error('Read-only transaction was not established.');
  const { rows: versions } = await client.query(`
    SELECT t.id AS test_id, t.slug, v.id AS version_id, v.status,
      v.revision, v.version_no, v.published_at, v.supersedes_id, p.payload
    FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id
      JOIN reading.content_packages p ON p.version_id=v.id
    ORDER BY t.slug, v.id`);
  const { rows: [visibility] } = await client.query(`SELECT
    (SELECT count(*)::int FROM reading.tests) AS tests,
    (SELECT count(*)::int FROM reading.test_versions) AS versions,
    (SELECT count(*)::int FROM reading.test_versions WHERE status='published') AS published,
    (SELECT count(*)::int FROM reading.content_packages) AS packages`);
  if (versions.length !== visibility.versions || versions.filter(v => v.status === 'published').length !== visibility.published)
    throw Object.assign(new Error('Incomplete content package coverage.'), { code: 'INCOMPLETE_CONTENT_PACKAGES' });
  if (!versions.length) throw Object.assign(new Error('Empty catalog: check read visibility and selected database.'), { code: 'EMPTY_OR_INVISIBLE_CATALOG' });
  const latestIds = versions.filter(v => v.status === 'published').map(v => v.version_id);
  const runtime = {};
  // Export only content projections; exclude actors, attempts, results and caches.
  for (const table of ['questions', 'answer_options', 'answer_keys', 'passages', 'evidence_refs', 'question_groups']) {
    runtime[table] = (await client.query('SELECT * FROM reading.' + table + ' WHERE version_id=ANY($1::uuid[]) ORDER BY version_id', [latestIds])).rows;
  }
  const { rows: tables } = await client.query(`SELECT table_name, column_name
    FROM information_schema.columns WHERE table_schema='reading'
    AND table_name IN ('questions','answer_keys','evidence_anchors','passages','passage_blocks','test_versions','content_packages')
    ORDER BY table_name, ordinal_position`);
  await client.query('ROLLBACK'); transaction = false;
  const snapshot = { format: 'cr10-local-snapshot-v1', capturedAt: new Date().toISOString(),
    transaction: mode, visibility, versions, runtime, schema: tables };
  const bytes = JSON.stringify(snapshot, null, 2) + '\n';
  await writeFile(path.join(directory, 'snapshot.json'), bytes);
  const digest = createHash('sha256').update(bytes).digest('hex');
  console.log(JSON.stringify({ localSnapshot: '.local-run/cr10-ocr/snapshot.json', sha256: digest,
    readOnly: mode, versions: versions.length, published: versions.filter(v => v.status === 'published').length,
    statuses: Object.fromEntries([...new Set(versions.map(v => v.status))].map(s => [s, versions.filter(v => v.status === s).length])),
    schema: tables.reduce((all, c) => { (all[c.table_name] ??= []).push(c.column_name); return all; }, {}) }, null, 2));
} catch (error) {
  // PostgreSQL errors may embed input/connection details; never echo them.
  console.error('CR10 local read-only export failed; code=' + (error.code || 'LOCAL_EXPORT_ERROR'));
  process.exitCode = 1;
} finally {
  if (transaction) await client.query('ROLLBACK').catch(() => {});
  await client.end().catch(() => {});
}
