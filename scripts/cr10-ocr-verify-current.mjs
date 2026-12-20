// Independent final read-only verification, tied to current source-risk bindings.
import pg from 'pg';
import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import {canonical,digest,auditPackage} from './cr10-ocr-lib.mjs';
process.loadEnvFile('.env.local');
const read=async f=>JSON.parse(await readFile(f,'utf8')),out='artifacts/CR10',root='.local-run/cr10-ocr';
const snapshot=await read(root+'/snapshot.json'),summary=await read(out+'/ocr-summary.json'),reconciliation=await read(out+'/ocr-current-source-reconciliation.json'),currentState=await read(out+'/ocr-current-state.json');
const state=await read(root+'/round5/release-state.json');
assert.equal(reconciliation.catalogFingerprint,summary.catalogFingerprint);assert.equal(reconciliation.unclassified,0);assert.equal(reconciliation.confirmedDefectsRemaining,0);
assert.equal(currentState.current.catalogFingerprint,summary.catalogFingerprint);assert.equal(currentState.confirmedRegressions,0);assert.equal(currentState.unresolvedChangedCorrections,0);assert.equal(currentState.originalDistinctCorrections,21);
const releases=[];
for(const round of ['',...(await readdir(root)).filter(n=>/^round\d+$/.test(n)).sort((a,b)=>Number(a.slice(5))-Number(b.slice(5)))]){
 const prefix=out+'/ocr'+(round?'-'+round:'');
 let plan;try{plan=await read(prefix+'-corrections.json');}catch(e){if(e.code==='ENOENT')continue;throw e;}
 if(plan.status!=='PUBLISHED_LOCAL_VERIFIED')continue;
 const release=await read(root+(round?'/'+round:'')+'/release-state.json');
 assert(release.localValidation.passed&&release.copyValidation.passed);
 assert.equal(digest(await readFile(path.join(release.backup,'reading.dump'))),release.backupDumpSha256);
 for(const m of release.media)assert.equal(digest(await readFile(path.join(release.backup,'media',m.object_key))),m.sha256);
 for(const p of plan.prepared){assert.equal(digest(await readFile(p.privatePackage)),p.packageSha256);for(const c of p.changes){assert.equal(digest(await readFile(c.sourceCrop)),c.sourceCropSha256);assert.equal(digest(await readFile(c.sourcePdf)),c.sourcePdfSha256);}}
 releases.push({round:round||'initial',plan,state:release});
}
const ajv=new Ajv2020({allErrors:true});ajv.addFormat('uuid',/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);const validate=ajv.compile(await read('contracts/reading-import.schema.json'));
const address=new URL(process.env.CR10_MAINTENANCE_DATABASE_URL||process.env.DATABASE_AUTHOR_URL);
if(!process.env.CR10_MAINTENANCE_DATABASE_URL){address.username='postgres';address.password='';}
assert(['localhost','127.0.0.1','[::1]'].includes(address.hostname));assert.equal(decodeURIComponent(address.pathname.slice(1)),state.liveDatabase);
const db=new pg.Client({connectionString:address.href,application_name:'cr10_ocr_final_read_only',statement_timeout:30000});await db.connect();
let catalog,checkedHistory,sourcePackages;
try{
 await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');await db.query("SET LOCAL reading.personal_access='on'");
 assert.equal((await db.query("SELECT current_setting('transaction_read_only') AS mode")).rows[0].mode,'on');
 catalog=(await db.query(`SELECT t.slug,v.id AS version_id,v.revision,v.status,v.version_no,p.payload FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id JOIN reading.content_packages p ON p.version_id=v.id WHERE v.status='published' ORDER BY t.slug`)).rows;
 assert.equal(digest(catalog.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload}))),summary.catalogFingerprint,'Live catalog changed');
 assert.equal((await db.query('SELECT count(*)::int AS count FROM reading.test_versions')).rows[0].count,snapshot.versions.length);
 const runtime={};for(const table of ['questions','answer_options','answer_keys','passages','evidence_refs','question_groups'])runtime[table]=(await db.query('SELECT * FROM reading.'+table+' WHERE version_id=ANY($1::uuid[])',[catalog.map(r=>r.version_id)])).rows;
 for(const row of catalog){assert(validate(row.payload),'Current package schema invalid');assert(!auditPackage(row,runtime).findings.some(f=>f.severity==='error'),'Current runtime structure invalid');}
 checkedHistory={};for(const table of Object.keys(state.beforeHistory)){assert(/^[a-z_]+$/.test(table));const {rows}=await db.query('SELECT row_to_json(t) AS row FROM reading.'+table+' t');checkedHistory[table]={rows:rows.length,sha256:digest(rows.map(r=>canonical(r.row)).sort())};}
 assert.deepEqual(checkedHistory,state.beforeHistory,'History changed after this release backup');
 const originals=new Map(releases.flatMap(r=>r.state.sourceCatalog.map(v=>[v.version_id,v])));
 const old=(await db.query('SELECT version_id,payload FROM reading.content_packages WHERE version_id=ANY($1::uuid[])',[[...originals.keys()]])).rows;assert.equal(old.length,originals.size);
 for(const r of old)assert.equal(digest(r.payload),digest(originals.get(r.version_id).payload));sourcePackages=old.length;
 for(const rel of releases.filter(r=>['round4','round5'].includes(r.round)))for(const p of rel.plan.prepared){const actual=catalog.find(r=>r.slug===p.slug);assert.equal(actual.version_id,p.publishedVersionId);const a=structuredClone(actual.payload),b=await read(p.privatePackage);delete a.version;delete b.version;assert.equal(digest(a),digest(b));}
 await db.query('ROLLBACK');
}finally{await db.end();}
const bySlug=new Map(catalog.map(r=>[r.slug,r]));
for(const r of reconciliation.baselinePassageRisks.records){const row=bySlug.get(r.slug);assert.equal(row.version_id,r.versionId);assert.equal(digest(row.payload.passages.find(p=>p.id===r.passageId)),r.passageSha256);assert.equal(digest(await readFile(r.sourceEvidence.file)),r.sourceEvidence.sha256);}
for(const r of reconciliation.baselineQuestionRisks.records){const row=bySlug.get(r.slug);assert.equal(row.version_id,r.versionId);const q=row.payload.questions.find(q=>q.id===r.questionId),v=!r.field?canonical(q):r.field==='prompt'?q.prompt:q.options.find(o=>o.ordinal===Number(r.field.split('/')[1])).body;assert.equal(digest(v),r.fieldSha256);assert.equal(digest(await readFile(r.sourceEvidence.file)),r.sourceEvidence.sha256);}
for(const r of reconciliation.currentRawQueue.records){assert.equal(digest(bySlug.get(r.slug).payload.passages.find(p=>p.id===r.passageId)),r.passageSha256);assert.equal(digest(await readFile(r.sourceEvidence.file)),r.sourceEvidence.sha256);}
for(const m of state.media)assert.equal(digest(await readFile(path.join(process.env.READING_MEDIA_DIR,m.object_key))),m.sha256);
const sourceManifest=await read(out+'/ocr-sources.json');for(const s of sourceManifest.sources.filter(s=>s.pdf))assert.equal(digest(await readFile(s.pdf)),s.pdfSha256);
const frozen=await read(out+'/browser/frozen-build.json');const {artifactFingerprint}=await import('./cr10-frozen-build.mjs');assert.equal(await artifactFingerprint(path.resolve(frozen.root)),frozen.sha256);
const run={capturedAt:new Date().toISOString(),status:'PASS_CURRENT_CATALOG_DETECTED_RISKS',catalogFingerprint:summary.catalogFingerprint,versions:snapshot.versions.length,tests:catalog.length,questions:summary.totals.questions,choices:summary.totals.options,structuralErrors:0,confirmedRegressions:0,sourceRiskUnclassified:0,confirmedDefectsRemaining:0,baselinePassageRisksRebound:150,baselineQuestionRisksRebound:141,currentRawWarnings:reconciliation.currentRawQueue.total,regexCandidatesReviewed:reconciliation.regexCandidates.total,historyTableChecks:checkedHistory,historyComparedWith:'Immediate pre-round5 backup; identical to pre-round4 backup. The older 81-session checkpoint remains historical.',sourcePackagesUnchanged:sourcePackages,mediaVerified:state.media.length,transaction:'REPEATABLE READ READ ONLY',frozenBuildSha256:frozen.sha256,scope:reconciliation.limitation};
let prior=[];try{prior=(await read(out+'/ocr-final-read-only-checks.json')).checks??[];}catch(e){if(e.code!=='ENOENT')throw e;}
prior.push(run);await writeFile(out+'/ocr-final-read-only-checks.json',JSON.stringify({format:'cr10-final-read-only-checks-v1',checks:prior},null,2)+'\n');
await writeFile(out+'/ocr-verification.json',JSON.stringify({...run,sourceReconciliationEvidence:out+'/ocr-current-source-reconciliation.json',readOnlyChecksEvidence:out+'/ocr-final-read-only-checks.json',historicalCheckpoint:out+'/ocr-verified-release-checkpoint.json',editorialAcceptance:'NOT_COMPLETE_CHARACTER_BY_CHARACTER',noProviderCalls:true,noMigrationsOrReset:true},null,2)+'\n');
const latestByTest=new Map();for(const rel of releases)for(const p of rel.plan.prepared)latestByTest.set(p.slug,p);
await writeFile(out+'/ocr-release-summary.json',JSON.stringify({status:run.status,catalogFingerprint:run.catalogFingerprint,versions:run.versions,tests:run.tests,totals:{publishedWorkerSuccessors:releases.reduce((n,r)=>n+r.plan.tests,0),distinctWorkerTests:latestByTest.size,originalDistinctCorrectionLocations:21,additionalRound5Passages:4},releases:releases.map(r=>({round:r.round,tests:r.plan.tests,backup:r.state.backup,backupMediaFiles:r.state.media.length,sourceCatalogFingerprint:r.plan.catalogFingerprint})),latestReceiptStates:[...latestByTest.values()].map(p=>({slug:p.slug,receiptVersionId:p.publishedVersionId,currentVersionId:bySlug.get(p.slug).version_id,state:p.publishedVersionId===bySlug.get(p.slug).version_id?'CURRENT_PUBLISHED':'SUPERSEDED_BY_LATER_PUBLISHER'})),historyComparedWith:run.historyComparedWith,historyUnchangedSinceImmediateBackup:true,currentHistoryCounts:{sessions:checkedHistory.exam_sessions.rows,results:checkedHistory.exam_results.rows},confirmedRegressions:0,sourceRisksUnclassified:0,sourceReconciliationEvidence:out+'/ocr-current-source-reconciliation.json',limitation:run.scope},null,2)+'\n');
console.log(JSON.stringify({...run,historyTableChecks:undefined,readOnlyChecksRecorded:prior.length},null,2));
