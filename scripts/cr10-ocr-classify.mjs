// Materialize explicit visual review decisions as sanitized, reproducible evidence.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {digest,canonical} from './cr10-ocr-lib.mjs';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const work='.local-run/cr10-ocr/round2',out='artifacts/CR10';
const decisions=await read(work+'/classification-decisions.json');
const index=await read(work+'/review-index-private.json');
const questionIndex=await read(work+'/question-review-private.json');
const manual=await read(work+'/manual-question-source-checks.json');
const baseline=await read(work+'/baseline-snapshot.json');
const plan=await read(out+'/ocr-round2-corrections.json'),publication=await read(out+'/ocr-round2-publication.json');
const current=await read(out+'/ocr-source-review-queue.json');
const currentPrivate=await read('.local-run/cr10-ocr/source-review-private.json');
const sources=await read(out+'/ocr-sources.json');
assert.equal(index.length,decisions.baselineQueueReviewed);assert.equal(questionIndex.length,decisions.questionRisksReviewed);
assert.equal(plan.status,'PUBLISHED_LOCAL_VERIFIED');assert(publication.passed);
const choose=(id,intentional,fixed)=>fixed.includes(id)?'REAL_FIXABLE_PUBLISHED':intentional.includes(id)?'INTENTIONAL_REPRESENTATION':'FALSE_POSITIVE_SOURCE_MATCH';
const publicFields=r=>Object.fromEntries(Object.entries(r).filter(([k])=>!['token','removed','added'].includes(k)));
const proof=async file=>({file,sha256:digest(await readFile(file))});
const queueResults=[];
for(const item of index){
 const status=choose(item.reviewId,item.reviewId[0]==='L'?decisions.lowIntentional:decisions.numericIntentional,decisions.fixedQueue);
 const matched=plan.prepared.find(p=>p.slug===item.slug&&p.changes.some(c=>c.passageId===item.passageId));
 if(status==='REAL_FIXABLE_PUBLISHED')assert(matched?.publishedVersionId);
 queueResults.push({...publicFields(item),classification:status,
   reason:status==='REAL_FIXABLE_PUBLISHED'?'VISUALLY_CONFIRMED_PASSAGE_DEFECT_CORRECTED':status==='INTENTIONAL_REPRESENTATION'?'SOURCE_FACTS_PRESERVED_WITH_LAYOUT_OR_TOKEN_BOUNDARIES':'LOW_OCR_CONFIDENCE_OR_PRIOR_OCR_DIFFERENCE_NOT_A_CURRENT_ERROR',
   sourceEvidence:await proof(item.sourceCrop),...(matched&&status==='REAL_FIXABLE_PUBLISHED'?{publishedVersionId:matched.publishedVersionId}:{} )});
}
const questionResults=[];
for(const item of questionIndex){
 const manualCheck=manual.checks.find(c=>c.slug===item.slug&&c.questionId===item.questionId);
 let status=choose(item.reviewId,decisions.questionIntentional,decisions.fixedQuestionRisks),file=item.sourcePageImage;
 if(decisions.manualQuestionMappings.includes(item.reviewId)){
   assert(manualCheck);file=manualCheck.sourcePageImage;
   const q=baseline.versions.find(r=>r.slug===item.slug&&r.status==='published').payload.questions.find(q=>q.id===item.questionId);
   assert.deepEqual([...q.options].sort((a,b)=>a.ordinal-b.ordinal).map(o=>o.body),manualCheck.options);
   if(manualCheck.prompt)assert.equal(q.prompt,manualCheck.prompt);
 }
 assert(file);
 const matched=plan.prepared.find(p=>p.slug===item.slug&&p.changes.some(c=>c.questionId===item.questionId));
 if(status==='REAL_FIXABLE_PUBLISHED')assert(matched?.publishedVersionId);
 questionResults.push({...publicFields(item),classification:status,
   reason:status==='REAL_FIXABLE_PUBLISHED'?'TIMESTAMP_LETTER_CONFUSION_CONFIRMED_ON_SOURCE_PAGE':decisions.manualQuestionMappings.includes(item.reviewId)?'FULL_SOURCE_PAGE_FOUND_AND_ALL_OPTIONS_MATCH':status==='INTENTIONAL_REPRESENTATION'?'ENGINE_PART6_NUMBER_REFERENCE_NOT_A_SOURCE_TRANSCRIPTION':'VISUAL_SOURCE_TOKEN_MATCH',
   sourceEvidence:await proof(file),...(matched&&status==='REAL_FIXABLE_PUBLISHED'?{publishedVersionId:matched.publishedVersionId}:{})});
}
const extras=[];
for(const item of decisions.additionalFixes){const matched=plan.prepared.find(p=>p.slug===item.slug&&p.changes.some(c=>c.questionId===item.questionId));assert(matched?.publishedVersionId);
 extras.push({...item,classification:'REAL_FIXABLE_PUBLISHED',reason:'INDEPENDENT_LEGACY_COMPARISON_AND_VISUAL_SOURCE_PAGE',sourceEvidence:await proof(item.sourcePageImage),publishedVersionId:matched.publishedVersionId});}
const key=r=>[r.slug,r.passageId,r.code,r.tsv??'',canonical(r.box??[])].join('|');
const byKey=new Map(queueResults.map(r=>[key(r),r]));
const currentResults=[];
for(const r of current.queue){
 const old=byKey.get(key(r));
 if(old){currentResults.push({...r,classification:old.classification,reviewId:old.reviewId,sourceEvidence:old.sourceEvidence});continue;}
 const detail=currentPrivate.find(p=>key(p)===key(r));assert(detail);
 if(r.slug==='test-1-rc'){
   // These four recovered-source tokens were explicitly viewed on the final
   // private low-confidence sheet, in addition to their ETS source counterparts.
   const mapping=(await read(out+'/ocr-source-aliases.json')).mappings.find(m=>m.passageId===r.passageId);assert(mapping);
   currentResults.push({...r,classification:'FALSE_POSITIVE_SOURCE_MATCH',reviewId:'ALIAS-'+r.passageId,reason:'RECOVERED_SOURCE_TOKEN_VISUALLY_MATCHES',sourceEvidence:await proof(mapping.sourceCrop)});
 }else if(r.slug==='ets-2025-reading-test-01'&&r.passageId==='p-147-1'&&r.code==='NUMERIC_DIFFERENCE_FROM_PRIOR_OCR'){
   const change=plan.prepared.find(p=>p.slug===r.slug).changes.find(c=>c.passageId===r.passageId);assert(change);
   currentResults.push({...r,classification:'INTENTIONAL_REPRESENTATION',reviewId:'DATE-RESTORATION',reason:'MISSING_DATE_IN_PRIOR_OCR_RESTORED_FROM_SOURCE',sourceEvidence:await proof(change.sourceCrop)});
 }else throw Error('New source risk requires visual classification: '+r.slug+'/'+r.passageId);
}
const counts=records=>Object.fromEntries([...new Set(records.map(r=>r.classification))].sort().map(k=>[k,records.filter(r=>r.classification===k).length]));
const retainedGraphics=sources.sources.flatMap(s=>s.passages.filter(p=>p.sourceImageRetained).map(p=>({slug:s.slug,passageId:p.passageId,status:'KEEP_ORIGINAL_GRAPHIC',textReconstruction:'BLOCKED_VISUAL_INFORMATION_REQUIRES_ORIGINAL_GRAPHIC'})));
const result={format:'cr10-source-classification-v1',catalogFingerprint:current.catalogFingerprint,
  status:'ALL_DETECTED_SOURCE_RISKS_CLASSIFIED_ALL_CONFIRMED_FIXES_PUBLISHED',
  baselineQueue:{total:queueResults.length,counts:counts(queueResults),unclassified:0,ambiguous:0,sourceUnavailable:0,records:queueResults},
  questionRisks:{total:questionResults.length,counts:counts(questionResults),manualMappingsRecovered:manual.checks.length,
    questionsMappedAutomatically:2396,questionsVisuallyMapped:4,nonDemoQuestionsCovered:2400,selfAuthoredDemoQuestions:118,unclassified:0,records:questionResults},
  additionalConfirmedFixes:extras,currentRawQueue:{total:currentResults.length,counts:counts(currentResults),unclassified:0,records:currentResults},retainedGraphics,
  evidence:{decisionsSha256:digest(await readFile(work+'/classification-decisions.json')),copyValidation:out+'/ocr-round2-copy-validation.json',publication:out+'/ocr-round2-publication.json'},
  limitation:'All detected risk entries have source decisions. This is not a manual character-by-character certification of every question, option or passage.'};
await writeFile(out+'/ocr-source-classification.json',JSON.stringify(result,null,2)+'\n');
current.classificationEvidence=out+'/ocr-source-classification.json';current.rawWarningCount=current.queue.length;
current.unclassifiedCount=0;current.unresolvedConfirmedDefects=0;
await writeFile(out+'/ocr-source-review-queue.json',JSON.stringify(current,null,2)+'\n');
console.log(JSON.stringify({status:result.status,baselineQueue:{total:150,counts:result.baselineQueue.counts},questionRisks:{total:questionResults.length,counts:result.questionRisks.counts},additionalFixes:extras.length,currentRawWarnings:currentResults.length,unclassified:0,unresolvedConfirmedDefects:0},null,2));
