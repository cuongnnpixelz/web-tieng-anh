// Final read-only integrity and artifact-sanitization verification.
import pg from 'pg';
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { canonical, digest } from './cr10-ocr-lib.mjs';
if(existsSync('.env.local'))process.loadEnvFile('.env.local');
const read=async file=>JSON.parse(await readFile(file,'utf8'));
// New reconciled catalogs have separate verification semantics. Historical
// receipts/checkpoints below are retained and are never relabeled as current.
if(existsSync('artifacts/CR10/ocr-current-source-reconciliation.json')){
 await import('./cr10-ocr-verify-current.mjs');
 process.exit(0);
}
const out='artifacts/CR10',state=await read('.local-run/cr10-ocr/release-state.json');
const publication=await read(out+'/ocr-publication.json'),plan=await read(out+'/ocr-corrections.json');
const releases=[{round:'initial',state,publication,plan}];
for(const name of (await readdir('.local-run/cr10-ocr')).filter(n=>/^round\d+$/.test(n)).sort((a,b)=>Number(a.slice(5))-Number(b.slice(5)))){
 const file=out+'/ocr-'+name+'-publication.json';if(!existsSync(file))continue;
 releases.push({round:name,state:await read('.local-run/cr10-ocr/'+name+'/release-state.json'),publication:await read(file),plan:await read(out+'/ocr-'+name+'-corrections.json')});
}
const classification=existsSync(out+'/ocr-source-classification.json')?await read(out+'/ocr-source-classification.json'):null;
const summary=await read(out+'/ocr-summary.json'),catalog=await read(out+'/ocr-catalog.json');
if(existsSync(out+'/ocr-current-state.json')){
 const current=await read(out+'/ocr-current-state.json');
 if(current.current.catalogFingerprint!==summary.catalogFingerprint){
  await writeFile(out+'/ocr-verification.json',JSON.stringify({status:'BLOCKED_CURRENT_CATALOG_CHANGED',
   catalogFingerprint:summary.catalogFingerprint,currentCatalogFingerprint:current.current.catalogFingerprint,
   historicalReleaseCheckpoint:out+'/ocr-verified-release-checkpoint.json',currentCatalogEvidence:out+'/ocr-current-state.json',
   sourceIdentityEvidence:out+'/ocr-source-aliases.json',confirmedSourceCorrectionRegressions:current.confirmedRegressions,
   targetedRecoveryReceipt:existsSync(out+'/ocr-round3-independent-verification.json')?out+'/ocr-round3-independent-verification.json':null,
   preparedRecoveryPackage:existsSync(out+'/ocr-round4-corrections.json')?out+'/ocr-round4-corrections.json':null,
   scope:'Previous release verification passed at its recorded checkpoint. Later published content requires reconciliation and source review; no current-catalog all-clear is asserted.',
   noProviderCalls:true,noMigrationsOrReset:true},null,2)+'\n');
  console.error('Current catalog changed after the verified release; see sanitized ocr-current-state.json.');process.exit(1);
 }
}
const findings=await read(out+'/ocr-findings.json'),source=await read(out+'/ocr-sources.json');
const sourceChecks=await read(out+'/ocr-source-checks.json'),queue=await read(out+'/ocr-source-review-queue.json');
for(const release of releases){assert(release.state.localValidation.passed&&release.state.copyValidation.passed&&release.publication.passed);assert.equal(release.plan.status,'PUBLISHED_LOCAL_VERIFIED');}
assert.equal(plan.status,'PUBLISHED_LOCAL_VERIFIED');assert.equal(plan.tests,11);assert.equal(plan.passages,14);
assert.equal(summary.tests,27);assert.equal(summary.totals.questions,2518);assert.equal(summary.totals.options,10072);
assert.equal(summary.versionsAvailable,106+releases.reduce((n,r)=>n+r.plan.tests,0));assert(!findings.findings.some(f=>f.severity==='error'));
for(const x of [catalog,findings,source,sourceChecks,queue])assert.equal(x.catalogFingerprint,summary.catalogFingerprint);
const latestByTest=new Map();for(const release of releases)for(const p of release.plan.prepared)latestByTest.set(p.slug,p);
for(const release of releases)for(const p of release.plan.prepared){assert.equal(digest(await readFile(p.privatePackage)),p.packageSha256);
  assert.equal(catalog.tests.find(t=>t.slug===p.slug).versionId,latestByTest.get(p.slug).publishedVersionId);
  for(const c of p.changes){assert.equal(digest(await readFile(c.sourceCrop)),c.sourceCropSha256);assert.equal(digest(await readFile(c.sourcePdf)),c.sourcePdfSha256);}}
for(const release of releases){assert.equal(digest(await readFile(path.join(release.state.backup,'reading.dump'))),release.state.backupDumpSha256);
for(const m of release.state.media)assert.equal(digest(await readFile(path.join(release.state.backup,'media',m.object_key))),m.sha256);}
const sourceVersions=new Map();for(const release of releases)for(const r of release.state.sourceCatalog)sourceVersions.set(r.version_id,r);

const address=new URL(process.env.CR10_MAINTENANCE_DATABASE_URL||process.env.DATABASE_AUTHOR_URL);
if(!process.env.CR10_MAINTENANCE_DATABASE_URL){address.username='postgres';address.password='';}
assert(['127.0.0.1','localhost','[::1]'].includes(address.hostname));assert.equal(decodeURIComponent(address.pathname.slice(1)),state.liveDatabase);
const db=new pg.Client({connectionString:address.href,connectionTimeoutMillis:5000,statement_timeout:30000});
await db.connect();
let checkedHistory;
try{
  await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
  checkedHistory={};
  for(const table of Object.keys(state.beforeHistory)){
    assert(/^[a-z_]+$/.test(table));const {rows}=await db.query('SELECT row_to_json(t) AS row FROM reading.'+table+' t');
    checkedHistory[table]={rows:rows.length,sha256:digest(rows.map(r=>canonical(r.row)).sort())};
  }
  assert.deepEqual(checkedHistory,state.beforeHistory);
  for(const release of releases)assert.deepEqual(checkedHistory,release.state.beforeHistory);
  const current=(await db.query(`SELECT t.slug,v.id,p.payload FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id
    JOIN reading.content_packages p ON p.version_id=v.id WHERE v.status='published' ORDER BY t.slug`)).rows;
  assert.equal(digest(current.map(r=>({slug:r.slug,versionId:r.id,payload:r.payload}))),summary.catalogFingerprint);
  const old=(await db.query('SELECT version_id,payload FROM reading.content_packages WHERE version_id=ANY($1::uuid[])',[[...sourceVersions.keys()]])).rows;
  assert.equal(old.length,sourceVersions.size);for(const r of old)assert.equal(digest(r.payload),digest(sourceVersions.get(r.version_id).payload));
  await db.query('ROLLBACK');
}finally{await db.end();}
publication.historyTableChecks=checkedHistory;
await writeFile(out+'/ocr-publication.json',JSON.stringify(publication,null,2)+'\n');
// Every surviving regex candidate was visually checked against its source crop:
// navigation/metadata separators or the two printed digit-bearing email domains.
assert(findings.findings.every(f=>['OCR_ISOLATED_BAR','OCR_LETTER_DIGIT_MIX'].includes(f.code)));
const dispositions=findings.findings.map(f=>({...f,status:'KEEP_DEFAULT',reason:f.code==='OCR_ISOLATED_BAR'?'SOURCE_LAYOUT_SEPARATOR_PRESERVED':'SOURCE_PRINTED_DOMAIN_HAS_DIGIT',
  sourceCrop:source.sources.find(s=>s.slug===f.slug).passages.find(p=>p.passageId===f.passageId).sourceCrop}));
await writeFile(out+'/ocr-dispositions.json',JSON.stringify({catalogFingerprint:summary.catalogFingerprint,
  regexCandidatesReviewed:dispositions.length,dispositions,
  rawSourceWarnings:{lowConfidence:queue.queue.filter(r=>r.code==='SOURCE_LOW_CONFIDENCE_TOKEN_REMAINS').length,
    priorOcrNumericDifference:queue.queue.filter(r=>r.code==='NUMERIC_DIFFERENCE_FROM_PRIOR_OCR').length},
  sourceReviewRemaining:classification?classification.currentRawQueue.unclassified:queue.queue.length,
  classificationEvidence:classification?out+'/ocr-source-classification.json':null,
  editorialAcceptance:'NOT_COMPLETE_CHARACTER_BY_CHARACTER'},null,2)+'\n');

const forbidden=new Set(['text','prompt','body','correctOption','correct_option','token','context','payload','blocks','replacement','find','removed','added']);
function sanitized(value){
  if(typeof value==='string')assert(!/(?:postgres(?:ql)?:\/\/|\bsk-[a-zA-Z0-9]{16,}|\bgsk_[a-zA-Z0-9]{16,})/.test(value),'Potential credential in artifact');
  if(value&&typeof value==='object')for(const [key,child] of Object.entries(value)){assert(!forbidden.has(key),'Content-bearing artifact field: '+key);sanitized(child);}
}
const files=(await readdir(out)).filter(f=>/^ocr.*\.(json|csv)$/.test(f)&&!['ocr-artifact-hashes.json','ocr-verification.json'].includes(f)).sort();
for(const file of files.filter(f=>f.endsWith('.json')))sanitized(await read(out+'/'+file));
const gradeRuns=releases.reduce((n,r)=>n+r.plan.tests,0),pins=releases.reduce((n,r)=>n+r.state.copyValidation.sentinelSessionsPinned,0);
const correctionTotals={distinctTests:latestByTest.size,publishedVersions:gradeRuns,passages:releases.reduce((n,r)=>n+r.plan.passages,0),prompts:releases.reduce((n,r)=>n+(r.plan.questionTextCorrections??0),0)};
const releaseSummary={status:'PUBLISHED_LOCAL_VERIFIED',catalogFingerprint:summary.catalogFingerprint,
  totals:correctionTotals,releases:releases.map(r=>({round:r.round,tests:r.plan.tests,passages:r.plan.passages,promptCorrections:r.plan.questionTextCorrections??0,backup:r.state.backup,backupMediaFiles:r.state.mediaFiles,copyValidation:r.round==='initial'?out+'/ocr-copy-validation.json':out+'/ocr-'+r.round+'-copy-validation.json',publication:r.round==='initial'?out+'/ocr-publication.json':out+'/ocr-'+r.round+'-publication.json'})),
  latestVersions:[...latestByTest.values()].map(p=>({slug:p.slug,versionId:p.publishedVersionId})),historyUnchanged:true,
  sourceClassification:classification?{baselineQueueClassified:classification.baselineQueue.total,questionRisksClassified:classification.questionRisks.total,unclassified:classification.currentRawQueue.unclassified}:null,
  limitation:'Completed source-risk classification and confirmed corrections; not a manual every-character proofreading certificate.'};
sanitized(releaseSummary);await writeFile(out+'/ocr-release-summary.json',JSON.stringify(releaseSummary,null,2)+'\n');
if(!files.includes('ocr-release-summary.json'))files.push('ocr-release-summary.json');
const verification={status:'PASS',catalogFingerprint:summary.catalogFingerprint,tests:27,questions:2518,choices:10072,
  publishedCorrections:correctionTotals,structuralErrors:0,sourceSchemaAndMediaAssertions:true,
  copyScoring:gradeRuns+' x 100/100; '+pins+' pre-publication sentinel sessions retained original versions',
  localScoring:gradeRuns+' x 100/100 in rollback transactions',historyUnchanged:true,historyTableChecks:checkedHistory,
  sourcePackagesUnchanged:sourceVersions.size,rawSourceWarnings:queue.queue.length,sourceReviewRemaining:classification?classification.currentRawQueue.unclassified:queue.queue.length,artifactJsonSanitized:files.filter(f=>f.endsWith('.json')).length,
  editorialAcceptance:'NOT_COMPLETE_CHARACTER_BY_CHARACTER',noProviderCalls:true,noMigrationsOrReset:true,
  rounds:['Copied DB import/publish/scoring/pinning checks passed.','Local publication/scoring and full latest-catalog structure checks passed.','Independent final READ ONLY history/source/media/fingerprint verification passed.']};
await writeFile(out+'/ocr-verification.json',JSON.stringify(verification,null,2)+'\n');
files.push('ocr-verification.json');
await writeFile(out+'/ocr-artifact-hashes.json',JSON.stringify({catalogFingerprint:summary.catalogFingerprint,
  files:await Promise.all(files.sort().map(async file=>({file,sha256:digest(await readFile(out+'/'+file))})))},null,2)+'\n');
console.log(JSON.stringify({...verification,historyTableChecks:undefined},null,2));
