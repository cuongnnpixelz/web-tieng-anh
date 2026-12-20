// Compare a later local snapshot with the independently verified release checkpoint.
// Only identifiers, field paths, counts and hashes leave ignored local storage.
import {readFile,writeFile,readdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {canonical,digest,auditPackage} from './cr10-ocr-lib.mjs';
import Ajv2020 from 'ajv/dist/2020.js';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const root='.local-run/cr10-ocr',out='artifacts/CR10';
const checkpoint=await read(root+'/round2/verified-release-snapshot.json');
const latest=await read(root+'/snapshot.json');
const published=s=>s.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
const fingerprint=s=>digest(published(s).map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
const previous=new Map(published(checkpoint).map(r=>[r.slug,r]));
const current=new Map(published(latest).map(r=>[r.slug,r]));
assert.equal(previous.size,current.size);
const ajv=new Ajv2020({allErrors:true});ajv.addFormat('uuid',/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
const validate=ajv.compile(await read('contracts/reading-import.schema.json'));
const totals={},structure=[];
for(const row of current.values()){
 const checked=auditPackage(row,latest.runtime);
 for(const [k,v] of Object.entries(checked.counts))totals[k]=(totals[k]??0)+v;
 structure.push(...checked.findings.filter(f=>f.severity==='error'));
 if(!validate(row.payload))for(const e of validate.errors)structure.push({slug:row.slug,code:'SCHEMA_'+e.keyword,fieldPath:e.instancePath});
}
const differences=(a,b,p='')=>{
 if(canonical(a)===canonical(b))return [];
 if(Array.isArray(a)&&Array.isArray(b)){
  if(a.length!==b.length)return [p+'/length'];
  return a.flatMap((v,i)=>differences(v,b[i],p+'/'+i));
 }
 if(a&&b&&typeof a==='object'&&typeof b==='object')return [...new Set([...Object.keys(a),...Object.keys(b)])].sort().flatMap(k=>differences(a[k]??null,b[k]??null,p+'/'+k));
 return [p];
};
const changed=[...current.values()].filter(r=>previous.get(r.slug).version_id!==r.version_id).map(r=>({slug:r.slug,
 checkpointVersionId:previous.get(r.slug).version_id,currentVersionId:r.version_id,
 changedFieldPaths:differences(previous.get(r.slug).payload,r.payload)}));
const checks=[];
for(const file of (await readdir(out)).filter(f=>/^ocr(?:-round\d+)?-corrections\.json$/.test(f))){
 const plan=await read(out+'/'+file);
 if(plan.status!=='PUBLISHED_LOCAL_VERIFIED')continue;
 for(const item of plan.prepared){
  const expected=await read(item.privatePackage),now=current.get(item.slug).payload;
  for(const c of item.changes){
   const question=c.questionId;
   const actual=question?now.questions.find(q=>q.id===question)?.prompt:now.passages.find(p=>p.id===c.passageId)?.blocks;
   const corrected=question?expected.questions.find(q=>q.id===question)?.prompt:expected.passages.find(p=>p.id===c.passageId)?.blocks;
   const checkpointActual=question?previous.get(item.slug).payload.questions.find(q=>q.id===question)?.prompt:previous.get(item.slug).payload.passages.find(p=>p.id===c.passageId)?.blocks;
   const specRound=file.match(/^ocr-(round\d+)-/u)?.[1];
   const specification=await read(root+(specRound?'/'+specRound:'')+'/reviewed-corrections.json');
   const spec=specification.changes.find(x=>x.slug===item.slug&&(question?x.questionId===question:x.passageId===c.passageId));
   const plain=v=>typeof v==='string'?v:v.flatMap(b=>b.kind==='text'?[b.text]:b.kind==='table'?[b.caption??'',...b.headers,...b.rows.flat()]:[]).join('\n');
   const norm=t=>t.toLowerCase().replace(/[^a-z0-9]/g,'');
   let retained=canonical(actual)===canonical(checkpointActual),regressed=false;
   if(!retained&&['replaceToken','replaceQuestionText'].includes(spec.kind)){
    const oldPresent=plain(actual).toLowerCase().includes(spec.find.toLowerCase());
    retained=!oldPresent&&plain(actual).toLowerCase().includes(spec.replacement.toLowerCase());regressed=oldPresent;
   }
   if(!retained&&!regressed&&norm(plain(actual))===norm(plain(corrected)))retained=true;
   if(!retained&&!regressed&&spec.kind==='editBlocks'){
    for(const edit of spec.replaceTextBlocks??[]){
     const now=actual.find(b=>b.id===edit.blockId)?.text;
     const withoutDate=edit.text.split('\n').filter(line=>!line.startsWith('Date:')).join('\n');
     if(now===withoutDate&&now!==edit.text)regressed=true;
    }
   }
   checks.push({slug:item.slug,...(question?{questionId:question}:{passageId:c.passageId}),correctionReceipt:out+'/'+file,
    currentMatchesReceipt:canonical(actual)===canonical(corrected),currentMatchesVerifiedCheckpoint:canonical(actual)===canonical(checkpointActual),
    currentSha256:digest(actual),verifiedCheckpointSha256:digest(checkpointActual),
    status:regressed?'CONFIRMED_SOURCE_CORRECTION_REGRESSED':canonical(actual)===canonical(checkpointActual)?'UNCHANGED_SINCE_VERIFIED_CHECKPOINT':retained?'SOURCE_CORRECTION_RETAINED_WITH_FORMAT_CHANGES':'LATER_CONTENT_CHANGE_REQUIRES_SOURCE_RECHECK',
    ...(regressed?{sourceCrop:c.sourceCrop,sourceCropSha256:c.sourceCropSha256}:{} )});
  }
 }
}
const q167=checks.find(c=>c.slug==='ets-2024-reading-test-01'&&c.questionId==='q-167');
const baseline=published(await read(root+'/round2/baseline-snapshot.json')).find(r=>r.slug===q167.slug);
q167.currentEqualsPreCorrection=canonical(current.get(q167.slug).payload.questions.find(q=>q.id===q167.questionId).prompt)===canonical(baseline.payload.questions.find(q=>q.id===q167.questionId).prompt);
if(q167.currentEqualsPreCorrection){q167.status='CONFIRMED_SOURCE_CORRECTION_REGRESSED';q167.sourceCrop='.local-run/import-2024/test-1/p16.jpg';q167.sourceCropSha256=digest(await readFile(q167.sourceCrop));}
const drift=fingerprint(checkpoint)!==fingerprint(latest);
let sourceReconciliation=null;
try{const r=await read(out+'/ocr-current-source-reconciliation.json');if(r.catalogFingerprint===fingerprint(latest))sourceReconciliation=r;}catch(e){if(e.code!=='ENOENT')throw e;}
const reconciled=sourceReconciliation?.status==='PASS_DETECTED_RISK_SOURCE_RECONCILIATION'&&sourceReconciliation.unclassified===0&&!checks.some(c=>['CONFIRMED_SOURCE_CORRECTION_REGRESSED','LATER_CONTENT_CHANGE_REQUIRES_SOURCE_RECHECK'].includes(c.status));
const report={format:'cr10-current-catalog-state-v1',status:reconciled?'CURRENT_CATALOG_RECONCILED_DETECTED_RISKS':drift?'CURRENT_CATALOG_CHANGED_AFTER_VERIFIED_RELEASE':'MATCHES_VERIFIED_RELEASE',checkpointComparisonStatus:drift?'DIFFERS_FROM_HISTORICAL_CHECKPOINT':'MATCHES_HISTORICAL_CHECKPOINT',
 checkpoint:{capturedAt:checkpoint.capturedAt,versions:checkpoint.versions.length,catalogFingerprint:fingerprint(checkpoint)},
 current:{capturedAt:latest.capturedAt,versions:latest.versions.length,catalogFingerprint:fingerprint(latest),totals,structuralErrors:structure.length,structuralFindings:structure},
 additionalVersions:latest.versions.length-checkpoint.versions.length,changedPublishedTests:changed.length,changed,
 correctionChecks:checks,confirmedRegressions:new Set(checks.filter(c=>c.status==='CONFIRMED_SOURCE_CORRECTION_REGRESSED').map(c=>c.slug+'/'+(c.questionId??c.passageId))).size,
 unresolvedChangedCorrections:new Set(checks.filter(c=>c.status==='LATER_CONTENT_CHANGE_REQUIRES_SOURCE_RECHECK').map(c=>c.slug+'/'+(c.questionId??c.passageId))).size,
 sourceReconciliation:sourceReconciliation?{evidence:out+'/ocr-current-source-reconciliation.json',unclassified:sourceReconciliation.unclassified,confirmedDefectsRemaining:sourceReconciliation.confirmedDefectsRemaining,originalRisksRebound:291}:null,
 originalDistinctCorrections:new Set(checks.filter(c=>/ocr-(?:round2-)?corrections\.json$/.test(c.correctionReceipt)).map(c=>c.slug+'/'+(c.questionId??c.passageId))).size,
 distinctCorrectionLocations:new Set(checks.map(c=>c.slug+'/'+(c.questionId??c.passageId))).size,
 scope:reconciled?sourceReconciliation.limitation:'Prior Admin/copy/local receipts remain historical evidence. Later mutations require separate source reconciliation; no current source all-clear is asserted.',
 noDatabaseWrites:true,noProviderCalls:true};
await writeFile(out+'/ocr-current-state.json',JSON.stringify(report,null,2)+'\n');
for(const file of ['ocr-summary.json','ocr-release-summary.json','ocr-source-classification.json']){
 const artifact=await read(out+'/'+file);
 artifact.currentCatalogScope={status:report.status,evidence:out+'/ocr-current-state.json',
  scope:report.scope,sourceReconciliation:report.sourceReconciliation,
  currentCatalogFingerprint:report.current.catalogFingerprint,confirmedRegressions:report.confirmedRegressions};
 await writeFile(out+'/'+file,JSON.stringify(artifact,null,2)+'\n');
}
for(const file of (await readdir(out)).filter(f=>/^ocr-round\d+-independent-verification\.json$/.test(f))){
 const artifact=await read(out+'/'+file);
 artifact.currentCatalogScope={evidence:out+'/ocr-current-state.json',scope:'PASS records the read-only check at the release checkpoint. Current version state is reported separately.',
  targets:artifact.targets.map(t=>({slug:t.slug,receiptVersionId:t.versionId,currentVersionId:current.get(t.slug)?.version_id,
   receiptVersionState:t.versionId===current.get(t.slug)?.version_id?'CURRENT_PUBLISHED':'SUPERSEDED_BY_LATER_VERSION'}))};
 await writeFile(out+'/'+file,JSON.stringify(artifact,null,2)+'\n');
}
console.log(JSON.stringify({status:report.status,additionalVersions:report.additionalVersions,changedPublishedTests:changed.length,confirmedRegressions:report.confirmedRegressions,currentFingerprint:report.current.catalogFingerprint},null,2));
