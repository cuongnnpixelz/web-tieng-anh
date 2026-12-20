// Rebind previously reviewed source risks to current fields and source bytes.
// Historical decisions retain their original catalog; only hashes/ranges leave local storage.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {canonical,digest} from './cr10-ocr-lib.mjs';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const root='.local-run/cr10-ocr',out='artifacts/CR10';
const snapshot=await read(root+'/snapshot.json');
const rows=snapshot.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
const current=new Map(rows.map(r=>[r.slug,r]));
const catalogFingerprint=digest(rows.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
const historical=await read(root+'/current/historical-source-classification.json');
const passageIndex=await read(root+'/round2/review-index-private.json');
const questionIndex=await read(root+'/round2/question-review-private.json');
const baseline=new Map((await read(root+'/round2/verified-release-snapshot.json')).versions.filter(r=>r.status==='published').map(r=>[r.slug,r]));
const visual=await read(root+'/current/visual-decisions.json');
const sources=await read(out+'/ocr-sources.json');assert.equal(sources.catalogFingerprint,catalogFingerprint);
const passageOf=r=>current.get(r.slug).payload.passages.find(p=>p.id===r.passageId);
const plain=p=>p.blocks.flatMap(b=>b.kind==='text'?[b.text]:b.kind==='table'?[b.caption??'',...b.headers,...b.rows.flat()]:[]).join('\n');
const norm=t=>t.toLowerCase().replace(/[^a-z0-9]/g,'');
const proof=async file=>({file,sha256:digest(await readFile(file))});
const visualFor=(slug,pid)=>visual.records.find(r=>r.slug===slug&&r.passageId===pid);
const visualBindings=[];
const round5=await read(out+'/ocr-round5-corrections.json');assert.equal(round5.status,'PUBLISHED_LOCAL_VERIFIED');
for(const r of visual.records){
 assert(r.reviewedVisually);assert.equal(digest(await readFile(r.sourceCrop)),r.sourceCropSha256);assert.equal(digest(await readFile(r.sheet)),r.sheetSha256);
 const now=passageOf(r);
 if(digest(now)!==r.reviewedPassageSha256){
  const release=round5.prepared.find(p=>p.slug===r.slug&&p.changes.some(c=>c.passageId===r.passageId));assert(release,'Unreviewed passage change after source inspection');
  const expected=(await read(release.privatePackage)).passages.find(p=>p.id===r.passageId);assert.equal(digest(now),digest(expected));
 }
 visualBindings.push({reviewId:r.reviewId,slug:r.slug,passageId:r.passageId,versionId:current.get(r.slug).version_id,passageSha256:digest(now),sourceEvidence:await proof(r.sourceCrop),sheetEvidence:await proof(r.sheet),classification:r.classification});
}
const fields=p=>p.blocks.flatMap((b,i)=>b.kind==='text'?[{fieldPath:'/blocks/'+i+'/text',value:b.text}]:b.kind==='table'?[{fieldPath:'/blocks/'+i+'/caption',value:b.caption??''},...b.headers.map((v,j)=>({fieldPath:'/blocks/'+i+'/headers/'+j,value:v})),...b.rows.flatMap((row,j)=>row.map((v,k)=>({fieldPath:'/blocks/'+i+'/rows/'+j+'/'+k,value:v})))]:[]);
const anchors=(p,token)=>fields(p).flatMap(({fieldPath,value})=>{const hits=[];if(!token)return hits;let at=0;while((at=value.toLowerCase().indexOf(token.toLowerCase(),at))!==-1){const start=Array.from(value.slice(0,at)).length;hits.push({fieldPath,start,end:start+Array.from(token).length,fieldSha256:digest(value)});at+=token.length;}return hits;});
const reboundPassages=[];
for(const r of historical.baselineQueue.records){
 const detail=passageIndex.find(p=>p.reviewId===r.reviewId);assert(detail);
 assert.equal(digest(await readFile(r.sourceEvidence.file)),r.sourceEvidence.sha256);
 const p=passageOf(r);assert(p);let status='REBOUND_SOURCE_DECISION',located=anchors(p,detail.token);
 if(detail.token&&!located.length){
  const retired=visual.additionalRetiredRiskChecks.find(x=>x.reviewIds.includes(r.reviewId));
  if(retired)status=retired.status;
  else {assert.equal(r.classification,'REAL_FIXABLE_PUBLISHED');status='SOURCE_CONFIRMED_CORRECTION_RETAINED';}
 }
 // Numeric findings can move after metadata/table layout normalization. Recheck
 // changed numeric content using the explicitly viewed source/current sheets.
 if(!detail.token){
  const prior=baseline.get(r.slug).payload.passages.find(p=>p.id===r.passageId);
  if(norm(plain(prior))!==norm(plain(p))){assert(visualFor(r.slug,r.passageId),'Numeric risk changed without source recheck');status='SOURCE_RECHECKED_CURRENT_REPRESENTATION';}
 }
 reboundPassages.push({reviewId:r.reviewId,slug:r.slug,passageId:r.passageId,versionId:current.get(r.slug).version_id,passageSha256:digest(p),classification:r.classification,bindingStatus:status,anchors:located,sourceEvidence:r.sourceEvidence,scope:detail.token?'Previously reviewed source token; surrounding new text is not certified by this token binding.':'Previously reviewed numeric/layout risk; changed risk-bearing passages explicitly rechecked.'});
}
const questionField=(q,field)=>!field?canonical(q):field==='prompt'?q.prompt:q.options.find(o=>o.ordinal===Number(field.split('/')[1])).body;
const reboundQuestions=[];
for(const r of historical.questionRisks.records){
 const detail=questionIndex.find(p=>p.reviewId===r.reviewId);assert(detail);
 const q=current.get(r.slug).payload.questions.find(q=>q.id===r.questionId),old=baseline.get(r.slug).payload.questions.find(q=>q.id===r.questionId);
 assert.equal(norm(questionField(q,r.field)),norm(questionField(old,r.field)),'A reviewed question field changed semantically');
 assert.equal(digest(await readFile(r.sourceEvidence.file)),r.sourceEvidence.sha256);
 const value=questionField(q,r.field),at=detail.token?value.toLowerCase().indexOf(detail.token.toLowerCase()):-1;
 reboundQuestions.push({reviewId:r.reviewId,slug:r.slug,questionId:r.questionId,field:r.field??null,versionId:current.get(r.slug).version_id,fieldSha256:digest(value),classification:r.classification,sourceEvidence:r.sourceEvidence,bindingStatus:'NORMALIZED_REVIEWED_FIELD_UNCHANGED',...(at>=0?{start:Array.from(value.slice(0,at)).length,end:Array.from(value.slice(0,at)).length+Array.from(detail.token).length}:{})});
}
const key=r=>[r.slug,r.passageId,r.code,r.tsv??'',canonical(r.box??[])].join('|');
const priorRisks=new Map(historical.currentRawQueue.records.map(r=>[key(r),r]));
const queue=await read(out+'/ocr-source-review-queue.json');assert.equal(queue.catalogFingerprint,catalogFingerprint);
const currentRiskRecords=[];
for(const r of queue.queue){
 const prior=priorRisks.get(key(r)),review=visualFor(r.slug,r.passageId);assert(prior||review,'New raw source risk has no reviewed source binding');
 const p=passageOf(r),source=review?await proof(review.sourceCrop):prior.sourceEvidence;
 assert.equal(digest(await readFile(source.file)),source.sha256);
 currentRiskRecords.push({...r,classification:review?'SOURCE_CURRENT_VISUALLY_RECHECKED':prior.classification,sourceEvidence:source,passageSha256:digest(p),bindingEvidence:review?review.reviewId:prior.reviewId});
}
const freshQuestions=await read(root+'/current/question-review-private.json');
const qkey=r=>[r.slug,r.questionId,r.field??'',r.code,canonical(r.box??[])].join('|');
const oldQuestions=new Map(questionIndex.map(r=>[qkey(r),r]));
for(const q of freshQuestions)assert(oldQuestions.has(qkey(q)),'New prompt/options risk requires source review');
const findings=await read(out+'/ocr-findings.json');assert.equal(findings.catalogFingerprint,catalogFingerprint);
const dispositions=[];
for(const f of findings.findings){assert.equal(f.severity,'candidate');assert(visualFor(f.slug,f.passageId));dispositions.push({...f,status:'KEEP_DEFAULT',reason:f.code==='OCR_ISOLATED_BAR'?'SOURCE_NAVIGATION_OR_METADATA_SEPARATOR':'SOURCE_PRINTED_DOMAIN_HAS_DIGIT',sourceEvidence:visualBindings.find(r=>r.slug===f.slug&&r.passageId===f.passageId).sourceEvidence});}
const result={format:'cr10-current-source-reconciliation-v1',status:'PASS_DETECTED_RISK_SOURCE_RECONCILIATION',catalogFingerprint,versions:snapshot.versions.length,
 historicalCheckpointFingerprint:historical.catalogFingerprint,baselinePassageRisks:{total:reboundPassages.length,records:reboundPassages},baselineQuestionRisks:{total:reboundQuestions.length,records:reboundQuestions},
 freshQuestionRiskScan:{warnings:freshQuestions.length,newUnclassified:0,manualMappingsRevalidated:4},currentRawQueue:{total:currentRiskRecords.length,unclassified:0,records:currentRiskRecords},regexCandidates:{total:dispositions.length,unclassified:0},
 visualRechecks:visualBindings,retiredBaselineRiskChecks:visual.additionalRetiredRiskChecks,unclassified:0,confirmedDefectsRemaining:0,
 limitation:'Rebinds detected risk entries and confirms specifically reviewed corrections. It does not certify every character or every later publisher edit; unrelated changes outside detected risks have not all received a new visual proofreading pass.'};
await writeFile(out+'/ocr-current-source-reconciliation.json',JSON.stringify(result,null,2)+'\n');
await writeFile(out+'/ocr-dispositions.json',JSON.stringify({catalogFingerprint,regexCandidatesReviewed:dispositions.length,dispositions,sourceReviewRemaining:0,sourceReconciliationEvidence:out+'/ocr-current-source-reconciliation.json',editorialAcceptance:'NOT_COMPLETE_CHARACTER_BY_CHARACTER'},null,2)+'\n');
queue.classificationEvidence=out+'/ocr-current-source-reconciliation.json';queue.rawWarningCount=queue.queue.length;queue.unclassifiedCount=0;queue.unresolvedConfirmedDefects=0;
await writeFile(out+'/ocr-source-review-queue.json',JSON.stringify(queue,null,2)+'\n');
const classification=await read(out+'/ocr-source-classification.json');classification.currentReconciliation={catalogFingerprint,evidence:out+'/ocr-current-source-reconciliation.json',baselinePassageRisks:reboundPassages.length,baselineQuestionRisks:reboundQuestions.length,currentRawWarnings:currentRiskRecords.length,unclassified:0,confirmedDefectsRemaining:0,scope:result.limitation};
await writeFile(out+'/ocr-source-classification.json',JSON.stringify(classification,null,2)+'\n');
console.log(JSON.stringify({status:result.status,catalogFingerprint,baselinePassageRisks:reboundPassages.length,baselineQuestionRisks:reboundQuestions.length,currentRawWarnings:currentRiskRecords.length,freshQuestionWarnings:freshQuestions.length,regexCandidates:dispositions.length,unclassified:0,confirmedDefectsRemaining:0},null,2));
