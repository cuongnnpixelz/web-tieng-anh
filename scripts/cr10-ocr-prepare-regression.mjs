// Rebase only the source-confirmed q167 regression onto the latest local snapshot.
// Does not connect to PostgreSQL, publish, or modify any existing release state.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {digest} from './cr10-ocr-lib.mjs';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const root='.local-run/cr10-ocr',work=root+'/round3';
assert(!existsSync(work+'/release-state.json'),'Do not rebase a started release.');
const state=await read('artifacts/CR10/ocr-current-state.json');
assert.equal(state.confirmedRegressions,1);
const correction=state.correctionChecks.find(c=>c.status==='CONFIRMED_SOURCE_CORRECTION_REGRESSED');
const reviewed=await read(root+'/round2/reviewed-corrections.json');
const change=reviewed.changes.find(c=>c.slug===correction.slug&&c.questionId===correction.questionId);
assert(change&&change.kind==='replaceQuestionText');
assert.equal(digest(await readFile(change.sourceCrop)),correction.sourceCropSha256);
const snapshot=await read(root+'/snapshot.json');
const rows=snapshot.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
const fingerprint=digest(rows.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
assert.equal(fingerprint,state.current.catalogFingerprint);
const q=rows.find(r=>r.slug===change.slug).payload.questions.find(q=>q.id===change.questionId);
assert.equal(digest(q.prompt),correction.currentSha256);
assert.equal(q.prompt.split(change.find).length,2);
const sources=await read('artifacts/CR10/ocr-sources.json');sources.catalogFingerprint=fingerprint;
sources.scope='Source file mapping reused after fingerprint rebase; only the specifically reviewed question is prepared.';
await mkdir(work,{recursive:true});
await writeFile(work+'/baseline-snapshot.json',JSON.stringify(snapshot,null,2)+'\n');
await writeFile(work+'/baseline-sources.json',JSON.stringify(sources,null,2)+'\n');
await writeFile(work+'/reviewed-corrections.json',JSON.stringify({format:reviewed.format,catalogFingerprint:fingerprint,
 reviewMethod:'Original PDF page visually rechecked; exact previous source-confirmed replacement, rebased after later publication restored the pre-correction prompt.',changes:[change]},null,2)+'\n');
console.log(JSON.stringify({status:'REGRESSION_REBASED_OFFLINE',round:'round3',tests:1,promptCorrections:1,catalogFingerprint:fingerprint},null,2));
