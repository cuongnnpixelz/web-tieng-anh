// Read-only repeated live catalog fingerprint and catalog write-lock detection.
// No SQL text, credentials or exam content are emitted.
import pg from 'pg';
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { digest } from './cr10-ocr-lib.mjs';
process.loadEnvFile('.env.local');
const address=new URL(process.env.CR10_MAINTENANCE_DATABASE_URL||process.env.DATABASE_AUTHOR_URL);
assert(['127.0.0.1','localhost','[::1]'].includes(address.hostname));
const db=new pg.Client({connectionString:address.href,application_name:'cr10_ocr_stability',statement_timeout:30000});
await db.connect();
try {
 const observations=[];
 for(let i=0;i<3;i++) {
  if(i)await delay(5000);
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  await db.query("SET LOCAL reading.personal_access='on'");
  const rows=(await db.query(`SELECT t.slug,v.id,p.payload FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id JOIN reading.content_packages p ON p.version_id=v.id WHERE v.status='published' ORDER BY t.slug`)).rows;
  const counts=(await db.query('SELECT count(*)::int AS versions FROM reading.test_versions')).rows[0];
  const writers=(await db.query(`SELECT DISTINCT a.pid,a.application_name,a.state FROM pg_locks l JOIN pg_class c ON c.oid=l.relation JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_stat_activity a ON a.pid=l.pid WHERE n.nspname='reading' AND c.relname IN ('tests','test_versions','content_packages') AND l.mode IN ('RowExclusiveLock','ShareRowExclusiveLock','ExclusiveLock','AccessExclusiveLock') AND l.granted AND a.pid<>pg_backend_pid()`)).rows;
  observations.push({capturedAt:new Date().toISOString(),tests:rows.length,versions:counts.versions,catalogFingerprint:digest(rows.map(r=>({slug:r.slug,versionId:r.id,payload:r.payload}))),catalogWriters:writers});
  await db.query('ROLLBACK');
 }
 const stable=new Set(observations.map(o=>o.catalogFingerprint+'/'+o.versions)).size===1;
 const noActiveWriter=observations.every(o=>o.catalogWriters.length===0);
 const suffix=process.argv.includes('--final')?'final':'prepublication';
 const result={status:stable&&noActiveWriter?'STABLE_NO_CATALOG_WRITE_LOCKS':'CATALOG_BUSY',database:decodeURIComponent(address.pathname.slice(1)),observations,stable,noActiveWriter,scope:'Repeated observations and optimistic version/revision/payload checks protect this release; no claim that future writers cannot start.'};
 await writeFile('artifacts/CR10/ocr-'+suffix+'-stability.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result,null,2));
 assert(stable&&noActiveWriter,'Catalog writer activity detected; do not publish');
} finally { await db.end(); }
