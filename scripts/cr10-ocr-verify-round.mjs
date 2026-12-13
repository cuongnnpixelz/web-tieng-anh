// Independent, read-only verification of a completed numbered local release.
import pg from 'pg';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {canonical,digest} from './cr10-ocr-lib.mjs';
if(existsSync('.env.local'))process.loadEnvFile('.env.local');
const round=process.env.CR10_OCR_ROUND;assert(/^round\d+$/.test(round??''));
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const prefix='artifacts/CR10/ocr-'+round;
const state=await read('.local-run/cr10-ocr/'+round+'/release-state.json');
const plan=await read(prefix+'-corrections.json');
assert(state.copyValidation.passed&&state.localValidation.passed&&plan.status==='PUBLISHED_LOCAL_VERIFIED');
assert.equal(digest(await readFile(path.join(state.backup,'reading.dump'))),state.backupDumpSha256);
for(const m of state.media)assert.equal(digest(await readFile(path.join(state.backup,'media',m.object_key))),m.sha256);
for(const p of plan.prepared){assert.equal(digest(await readFile(p.privatePackage)),p.packageSha256);
 for(const c of p.changes){assert.equal(digest(await readFile(c.sourceCrop)),c.sourceCropSha256);assert.equal(digest(await readFile(c.sourcePdf)),c.sourcePdfSha256);}}
const address=new URL(process.env.CR10_MAINTENANCE_DATABASE_URL||process.env.DATABASE_AUTHOR_URL);
if(!process.env.CR10_MAINTENANCE_DATABASE_URL){address.username='postgres';address.password='';}
assert(['localhost','127.0.0.1','[::1]'].includes(address.hostname));assert.equal(decodeURIComponent(address.pathname.slice(1)),state.liveDatabase);
const db=new pg.Client({connectionString:address.href,connectionTimeoutMillis:5000,statement_timeout:30000});
await db.connect();
try{
 await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 const checkedHistory={};
 for(const table of Object.keys(state.beforeHistory)){
  assert(/^[a-z_]+$/.test(table));const {rows}=await db.query('SELECT row_to_json(t) AS row FROM reading.'+table+' t');
  checkedHistory[table]={rows:rows.length,sha256:digest(rows.map(r=>canonical(r.row)).sort())};
 }
 assert.deepEqual(checkedHistory,state.beforeHistory);
 const source=(await db.query('SELECT version_id,payload FROM reading.content_packages WHERE version_id=ANY($1::uuid[])',[state.sourceCatalog.map(r=>r.version_id)])).rows;
 assert.equal(source.length,state.sourceCatalog.length);
 for(const r of source)assert.equal(digest(r.payload),digest(state.sourceCatalog.find(s=>s.version_id===r.version_id).payload));
 const targets=[];
 for(const p of plan.prepared){
  const {rows:[r]}=await db.query("SELECT v.id,p.payload FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id JOIN reading.content_packages p ON p.version_id=v.id WHERE t.slug=$1 AND v.status='published'",[p.slug]);
  assert.equal(r.id,p.publishedVersionId);
  const actual=structuredClone(r.payload),expected=await read(p.privatePackage);delete actual.version;delete expected.version;
  assert.equal(digest(actual),digest(expected));
  for(const q of actual.questions)assert.equal(q.correctOption,expected.questions.find(e=>e.id===q.id).correctOption);
  targets.push({slug:p.slug,versionId:r.id,payloadSha256:digest(r.payload),allKeysUnchanged:true});
 }
 await db.query('ROLLBACK');
 const result={status:'PASS_TARGETED_RELEASE',round,database:state.liveDatabase,targets,backup:state.backup,
  backupDumpSha256:state.backupDumpSha256,backupMediaFilesVerified:state.media.length,sourcePackagesUnchanged:source.length,
  historyTableChecks:checkedHistory,copyScores:state.copyValidation.scores,localScores:state.localValidation.scores,
  prePublicationSentinelSessionsPinned:state.copyValidation.sentinelSessionsPinned,
  transaction:'REPEATABLE READ READ ONLY',scope:'This completed release only; later changes outside its targets require separate catalog/source reconciliation.'};
 await writeFile(prefix+'-independent-verification.json',JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({status:result.status,round,tests:targets.length,sourcePackagesUnchanged:source.length,backupMediaFilesVerified:state.media.length,historyTablesUnchanged:Object.keys(checkedHistory).length},null,2));
}finally{await db.end();}
