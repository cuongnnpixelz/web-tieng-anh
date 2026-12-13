// Recover source identity using content comparisons; never infer a year from date.
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {digest} from './cr10-ocr-lib.mjs';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const snapshot=await read('.local-run/cr10-ocr/round2/baseline-snapshot.json');
const rows=snapshot.versions.filter(r=>r.status==='published');
const a=rows.find(r=>r.slug==='test-1-rc'),b=rows.find(r=>r.slug==='ets-2024-reading-test-01');
const source=(await read('.local-run/cr10-ocr/round2/baseline-sources.json')).sources.find(s=>s.slug===b.slug);
const norm=t=>t.toLowerCase().replace(/[^a-z0-9]/g,'');
const signature=c=>[...c.questions].sort((x,y)=>x.ordinal-y.ordinal).map(q=>({ordinal:q.ordinal,part:q.part,prompt:q.part===6?null:norm(q.prompt),
  options:[...q.options].sort((x,y)=>x.ordinal-y.ordinal).map(o=>({ordinal:o.ordinal,normalizedBody:norm(o.body)})),answerOrdinal:q.correctOption}));
const compareAll=all=>{const legacy=all.find(r=>r.slug===a.slug),sig=digest(signature(legacy.payload));return all.filter(r=>r.slug.startsWith('ets-')).map(r=>{
 const qs=new Map(r.payload.questions.map(q=>[q.ordinal,q]));let prompts=0,options=0,keys=0;
 for(const q of legacy.payload.questions){const other=qs.get(q.ordinal);if(!other)continue;if(q.part!==6&&norm(q.prompt)===norm(other.prompt))prompts++;
 keys+=Number(q.correctOption===other.correctOption);for(const o of q.options)options+=Number(norm(o.body)===norm(other.options.find(x=>x.ordinal===o.ordinal)?.body??''));}
 const candidateFingerprint=digest(signature(r.payload));return {slug:r.slug,versionId:r.version_id,matchingNonPart6Prompts:prompts,matchingOptions:options,matchingKeys:keys,
   normalizedQuestionOptionKeyFingerprint:candidateFingerprint,exactNormalizedIdentity:candidateFingerprint===sig};}).sort((x,y)=>y.matchingOptions-x.matchingOptions||y.matchingNonPart6Prompts-x.matchingNonPart6Prompts);};
const words=p=>new Set(p.blocks.flatMap(b=>b.kind==='text'?[b.text]:b.kind==='table'?[b.caption??'',...b.headers,...b.rows.flat()]:[]).join(' ').toLowerCase().match(/[a-z]{3,}/g)??[]);
const byOrd=new Map(b.payload.questions.map(q=>[q.ordinal,q]));
let options=0,keys=0,prompts=0;const promptDifferences=[];
for(const q of a.payload.questions){const other=byOrd.get(q.ordinal);assert(other&&other.part===q.part);
  assert.equal(q.correctOption,other.correctOption);keys++;
  for(const o of q.options){assert.equal(norm(o.body),norm(other.options.find(x=>x.ordinal===o.ordinal).body));options++;}
  if(q.part!==6){if(norm(q.prompt)===norm(other.prompt))prompts++;else promptDifferences.push({legacyQuestionId:q.id,mappedQuestionId:other.id,ordinal:q.ordinal});}
}
assert.equal(options,400);assert.equal(keys,100);assert.equal(prompts,83);assert.equal(promptDifferences.length,1);
const first=(c,g)=>Math.min(...c.questions.filter(q=>q.groupId===g).map(q=>q.ordinal));
const mappings=[];
for(const p of a.payload.passages){
 const start=first(a.payload,p.groupId),match=b.payload.passages.find(other=>other.order===p.order&&first(b.payload,other.groupId)===start);assert(match);
 const x=words(p),y=words(match),intersection=[...x].filter(w=>y.has(w)).length,jaccard=intersection/new Set([...x,...y]).size;
 assert(jaccard>.8,'Passage source identity requires visual investigation');
 const local=source.passages.find(s=>s.passageId===match.id);assert(local.sourceCrop);
 mappings.push({passageId:p.id,mappedPassageId:match.id,groupFirstOrdinal:start,order:p.order,wordSetSimilarity:Number(jaccard.toFixed(5)),sourceCrop:local.sourceCrop,tsv:local.tsv});
}
assert.equal(mappings.length,27);
const report={format:'cr10-source-alias-v1',sourceTest:'test-1-rc',sourceVersion:a.version_id,mappedTest:b.slug,mappedVersion:b.version_id,
  sourceStatus:'LOCAL_SOURCE_IDENTITY_RECOVERED',pdf:source.pdf,pdfSha256:source.pdfSha256,
  evidence:{questionsInSameOrderAndPart:100,matchingOptionBodiesIgnoringCaseAndPunctuation:options,matchingAnswerKeys:keys,
    matchingNonPart6Prompts:prompts,nonPart6PromptsCompared:84,promptDifferences,passagesMapped:27,
    minimumPassageWordSetSimilarity:Math.min(...mappings.map(m=>m.wordSetSimilarity))},
  mappings,limitation:'Legacy original upload file is not retained. Local ETS 2024 Test 01 PDF supports the same exam content. Metadata/year is not changed by this source recovery.'};
report.baselineCandidateComparisons=compareAll(rows);assert.equal(report.baselineCandidateComparisons.length,23);
const latest=(await read('.local-run/cr10-ocr/snapshot.json')).versions.filter(r=>r.status==='published');
const verified=(await read('.local-run/cr10-ocr/round2/verified-release-snapshot.json')).versions.filter(r=>r.status==='published');
report.verifiedReleaseCandidateComparisons=compareAll(verified);
const verifiedIdentities=report.verifiedReleaseCandidateComparisons.filter(r=>r.exactNormalizedIdentity);
assert.equal(verifiedIdentities.length,1);assert.equal(verifiedIdentities[0].slug,b.slug);
report.verifiedReleaseContentIdentity=verifiedIdentities[0];
report.currentCandidateComparisons=compareAll(latest);
report.currentLegacyNormalizedFingerprint=digest(signature(latest.find(r=>r.slug===a.slug).payload));
const identities=report.currentCandidateComparisons.filter(r=>r.exactNormalizedIdentity);
const sourceMatches=report.currentCandidateComparisons.filter(r=>r.matchingOptions===400&&r.matchingKeys===100);
assert.equal(sourceMatches.length,1);assert.equal(sourceMatches[0].slug,b.slug);
report.currentContentIdentity={...sourceMatches[0],exactNormalizedIdentity:identities.some(r=>r.slug===b.slug),normalization:'Question order/Part, all 400 option bodies and all 100 answer ordinals; case/punctuation ignored, Part 6 generated prompt wording excluded. All 23 ETS candidate fingerprints compared.',
  scope:'Verified release checkpoint establishes exact normalized identity. Current catalog may contain later successor prompt corrections; current comparison records any differences without changing legacy metadata or keys.'};
const pdfBytes=await readFile(source.pdf);
report.localFileIdentity={file:source.pdf,bytes:pdfBytes.length,sha256:digest(pdfBytes),md5:createHash('md5').update(pdfBytes).digest('hex')};
report.parentProvidedDriveCandidate={id:'1WnJrSms2S-AxRT-fKhmbEBqO3zJqeYum',name:'TEST 1 RC_.pdf',bytes:19452799,parent:'152bvAQxQPnG_UJAMCZv1nO9gyUSc3yjI',metadataAuthority:'Parent task/user supplied',sameByteSize:pdfBytes.length===19452799,remoteChecksumAvailable:false,
  identityLimit:'Equal byte size and matching exam content support provenance; remote byte-for-byte identity cannot be asserted without a remote checksum.'};
const firstQuestion=await read('.local-run/cr10-ocr/round2/legacy-source-first-question.json');
for(const slug of [a.slug,b.slug]){const q=latest.find(r=>r.slug===slug).payload.questions.find(q=>q.ordinal===firstQuestion.ordinal);
 assert.equal(norm(q.prompt),norm(firstQuestion.prompt));assert.deepEqual(q.options.map(o=>norm(o.body)),firstQuestion.options.map(norm));}
report.visualFirstQuestionVerification={ordinal:firstQuestion.ordinal,pdfPageOneBased:firstQuestion.pdfPageOneBased,sourcePageImage:firstQuestion.sourcePageImage,
  sourcePageImageSha256:digest(await readFile(firstQuestion.sourcePageImage)),reviewCrop:firstQuestion.reviewCrop,reviewCropSha256:digest(await readFile(firstQuestion.reviewCrop)),
  promptMatchesBothPackages:true,allFourChoicesMatchBothPackages:true,sourceImageVisuallyInspected:true};
await writeFile('artifacts/CR10/ocr-source-aliases.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.sourceStatus,candidatesCompared:report.currentCandidateComparisons.length,currentIdentity:report.currentContentIdentity,localFileIdentity:report.localFileIdentity,remoteByteIdentityConfirmed:false},null,2));
