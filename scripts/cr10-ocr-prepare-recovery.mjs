// Offline, source-bound recovery of the two regressions detected during concurrent publication.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import {digest} from './cr10-ocr-lib.mjs';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const root='.local-run/cr10-ocr',work=root+'/round4';
assert(!existsSync(work+'/release-state.json'),'Recovery release already started; do not overwrite it.');
const state=await read('artifacts/CR10/ocr-current-state.json');
assert.equal(state.confirmedRegressions,2);assert.equal(state.unresolvedChangedCorrections,0);
const snapshot=await read(root+'/snapshot.json');
const rows=snapshot.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
const fingerprint=digest(rows.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
assert.equal(fingerprint,state.current.catalogFingerprint);
const original=await read(root+'/round2/reviewed-corrections.json');
const prompt=original.changes.find(c=>c.slug==='ets-2024-reading-test-01'&&c.questionId==='q-167');
const date=original.changes.find(c=>c.slug==='ets-2025-reading-test-01'&&c.passageId==='p-147-1');
const q=rows.find(r=>r.slug===prompt.slug).payload.questions.find(q=>q.id===prompt.questionId);
assert.equal(q.prompt.split(prompt.find).length,2);
const passage=rows.find(r=>r.slug===date.slug).payload.passages.find(p=>p.id===date.passageId);
for(const edit of date.replaceTextBlocks){
 const actual=passage.blocks.find(b=>b.id===edit.blockId)?.text;
 assert.equal(actual,edit.text.split('\n').filter(line=>!line.startsWith('Date:')).join('\n'));
}
for(const c of state.correctionChecks.filter(c=>c.status==='CONFIRMED_SOURCE_CORRECTION_REGRESSED'))assert.equal(digest(await readFile(c.sourceCrop)),c.sourceCropSha256);
const changes=[prompt,{slug:date.slug,passageId:date.passageId,kind:'editBlocks',code:'SOURCE_CONFIRMED_DATE_FIELD_REGRESSION',deleteBlockIds:[],replacements:[],replaceTextBlocks:date.replaceTextBlocks}];
const sources=await read('artifacts/CR10/ocr-sources.json');sources.catalogFingerprint=fingerprint;
await mkdir(work,{recursive:true});
for(const [name,value] of [['baseline-snapshot.json',snapshot],['baseline-sources.json',sources],['reviewed-corrections.json',{
 format:original.format,catalogFingerprint:fingerprint,reviewMethod:'Both original source images visually rechecked; restore exact previously reviewed prompt token and missing metadata field. No other content changes.',changes}]])
 await writeFile(work+'/'+name,JSON.stringify(value,null,2)+'\n');
console.log(JSON.stringify({status:'PREPARED_OFFLINE',round:'round4',tests:2,passages:1,prompts:1,catalogFingerprint:fingerprint},null,2));
