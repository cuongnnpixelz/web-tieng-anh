// Reproducible offline audit; input stays in ignored local storage. Public output
// contains identifiers, hashes, counts and locations, never source text/answers.
import { readFile, writeFile, mkdir, stat, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { auditPackage, canonical, digest } from './cr10-ocr-lib.mjs';

const sourcePath='.local-run/cr10-ocr/snapshot.json', out='artifacts/CR10';
const read=async f=>JSON.parse(await readFile(f,'utf8'));
const snapshot=await read(sourcePath);
if(snapshot.format!=='cr10-local-snapshot-v1'||snapshot.transaction.read_only!=='on'||!snapshot.versions.length)throw Error('A nonempty read-only CR10 snapshot is required.');
const rows=snapshot.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
if(new Set(rows.map(r=>r.slug)).size!==rows.length)throw Error('Multiple published versions of one test; resolve catalog selection explicitly.');
const schema=await read('contracts/reading-import.schema.json');
const ajv=new Ajv2020({allErrors:true});ajv.addFormat('uuid',/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
const validate=ajv.compile(schema);
const priorManifest=await read('docs/implementation/READING_ALL_TEXT_CONVERSION_MANIFEST.json');
const inventory=await read('.local-run/text-all/inventory.json');
const alias=existsSync('artifacts/CR10/ocr-source-aliases.json')?await read('artifacts/CR10/ocr-source-aliases.json'):null;
const findings=[],tests=[],sources=[],changes=[],privateCandidates=[];
const total={};
for(const row of rows){
  const result=auditPackage(row,snapshot.runtime);
  if(!validate(row.payload))for(const e of validate.errors??[])result.findings.push({slug:row.slug,versionId:row.version_id,code:'SCHEMA_'+e.keyword.toUpperCase(),severity:'error',fieldPath:e.instancePath});
  tests.push({slug:row.slug,versionId:row.version_id,versionNumber:row.version_no,publishedAt:row.published_at,
    demo:row.payload.test.isDemo,examYear:row.payload.test.examYear??null,payloadSha256:digest(row.payload),...result.counts});
  for(const [key,value] of Object.entries(result.counts))total[key]=(total[key]??0)+value;
  findings.push(...result.findings);
  const prior=priorManifest.tests.find(t=>t.slug===row.slug);
  const originalPath='.local-run/text-all/'+row.slug+'.source.json';
  const original=existsSync(originalPath)?await read(originalPath):null;
  const cq=q=>({id:q.id,ordinal:q.ordinal,part:q.part,groupId:q.groupId??null,prompt:q.prompt,options:q.options.map(o=>({ordinal:o.ordinal,body:o.body})),correctOption:q.correctOption});
  const oldMap=new Map((original?.questions??[]).map(q=>[q.id,cq(q)]));
  const changedQuestions=row.payload.questions.filter(q=>oldMap.has(q.id)&&canonical(cq(q))!==canonical(oldMap.get(q.id))).map(q=>({questionId:q.id,
    changedFields:Object.keys(cq(q)).filter(k=>canonical(cq(q)[k])!==canonical(oldMap.get(q.id)[k]))}));
  changes.push({slug:row.slug,publishedVersionId:row.version_id,conversionManifestVersionId:prior?.versionId??null,
    newerThanConversionManifest:!!prior&&row.version_id!==prior.versionId,
    originalQuestionSource:original?originalPath:null,comparedQuestions:oldMap.size,changedQuestions});
  const match=/^ets-(\d{4})-reading-test-(\d+)$/.exec(row.slug);
  let pdf=null;
  if(match){const y=Number(match[1]),n=Number(match[2]);pdf=y===2024?`.local-run/import-2024/test-${n}.pdf`:y===2023?`.local-run/cr08/${n===1?'pilot':`2023-${n}`}.pdf`:`.local-run/cr08/${n===1?'pilot25':`2025-${n}`}.pdf`;}
  const records=inventory.filter(r=>r.slug===row.slug);
  const knownOriginal=new Set(records.map(r=>r.passage));
  const passages=[];
  for(const p of row.payload.passages){
    const r=records.find(r=>r.passage===p.id);
    const stem=r?.stem.replaceAll('\\','/');
    const jpg=stem?stem+'.jpg':null;
    const tsv=stem?['.clean.tsv','.v3.tsv','.v6.tsv','.tsv'].map(s=>stem+s).filter(existsSync):[];
    passages.push({passageId:p.id,groupId:p.groupId,part:row.payload.groups.find(g=>g.id===p.groupId)?.part,
      sourceCrop:jpg&&existsSync(jpg)?jpg:null,tsv,
      sourceImageRetained:p.blocks.some(b=>b.kind==='image'),
      priorConverted:!knownOriginal.has(p.id)});
  }
  if(alias?.sourceTest===row.slug){
    pdf=alias.pdf;
    for(const p of passages){const mapped=alias.mappings.find(m=>m.passageId===p.passageId);if(mapped){p.sourceCrop=mapped.sourceCrop;p.tsv=mapped.tsv;p.mappedSourcePassageId=mapped.mappedPassageId;}}
  }
  const pdfAvailable=pdf&&existsSync(pdf);
  sources.push({slug:row.slug,pdf:pdfAvailable?pdf:null,pdfSha256:pdfAvailable?digest(await readFile(pdf)):null,
    pdfBytes:pdfAvailable?(await stat(pdf)).size:0,originalPackage:original?originalPath:null,
    passages,sourceStatus:row.payload.test.isDemo?'DEMO_SELF_AUTHORED':alias?.sourceTest===row.slug?'LOCAL_SOURCE_IDENTITY_RECOVERED':pdfAvailable?'LOCAL_PDF_AVAILABLE':'LOCAL_PDF_NOT_IDENTIFIED'});
  for(const f of result.findings.filter(f=>f.severity==='candidate')){
    const parts=f.fieldPath.split('/').slice(1);let value=row.payload;for(const p of parts)value=value[p];
    const cp=Array.from(value.normalize('NFC'));
    privateCandidates.push({...f,token:cp.slice(f.offset,f.offset+f.length).join(''),context:cp.slice(Math.max(0,f.offset-40),f.offset+f.length+40).join('')});
  }
}
const by=(list,key)=>Object.fromEntries([...new Set(list.map(r=>r[key]))].sort().map(k=>[k,list.filter(r=>r[key]===k).length]));
const catalogFingerprint=digest(rows.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
const groupTotals=predicate=>tests.filter(predicate).reduce((all,t)=>{for(const key of Object.keys(total))all[key]=(all[key]??0)+t[key];return all;},{});
const summary={format:'cr10-ocr-audit-v1',snapshotCapturedAt:snapshot.capturedAt,catalogFingerprint,
  scope:'Every currently published catalog package; archived versions retained only for provenance. No runtime writes or provider calls.',
  transaction:snapshot.transaction,tests:tests.length,versionsAvailable:snapshot.versions.length,
  versionStatuses:by(snapshot.versions,'status'),totals:total,
  ets:{tests:tests.filter(t=>t.slug.startsWith('ets-')).length,totals:groupTotals(t=>t.slug.startsWith('ets-'))},
  other:{tests:tests.filter(t=>!t.slug.startsWith('ets-')).length,totals:groupTotals(t=>!t.slug.startsWith('ets-'))},
  findingSeverities:by(findings,'severity'),findingCodes:by(findings,'code'),
  sources:{localPdfs:new Set(sources.filter(s=>s.pdf).map(s=>s.pdf)).size,localPdfReferences:sources.filter(s=>s.pdf).length,sourceCrops:sources.flatMap(s=>s.passages).filter(p=>p.sourceCrop).length,
    passagesWithTsv:sources.flatMap(s=>s.passages).filter(p=>p.tsv.length).length,
    status:by(sources,'sourceStatus')},
  newerThanConversionManifest:changes.filter(c=>c.newerThanConversionManifest).length,
  originalQuestionsCompared:changes.reduce((s,c)=>s+c.comparedQuestions,0),
  originalQuestionChanges:changes.reduce((s,c)=>s+c.changedQuestions.length,0),
  limits:['Automated structure/range checks do not certify semantic evidence relevance or every OCR character.',
    'OCR heuristics generate review candidates, not confirmed defects.',
    'PDFs/TSVs describe provenance and are not silently treated as exact transcripts.',
    'This audit command only reads its local read-only snapshot; separate CR10 release commands performed the authorized local publications and rollback scoring documented in ocr-publication*.json / ocr-round*-publication.json. Browser E2E is reported separately; no AI/provider calls are made by these OCR tools.']};
await mkdir(out,{recursive:true});
const outputs={'ocr-summary.json':summary,'ocr-catalog.json':{catalogFingerprint,tests},
  'ocr-findings.json':{catalogFingerprint,findings},'ocr-sources.json':{catalogFingerprint,sources},
  'ocr-version-comparison.json':{catalogFingerprint,changes}};
for(const [file,value] of Object.entries(outputs))await writeFile(path.join(out,file),JSON.stringify(value,null,2)+'\n');
await writeFile('.local-run/cr10-ocr/candidate-contexts.json',JSON.stringify(privateCandidates,null,2)+'\n');
const csvHeader=['slug','versionId','demo','questions','options','groups','passages','part5','part6','part7','textBlocks','tableBlocks','imageBlocks','blankBlocks','richTextBlocks','spans','evidence'];
await writeFile(path.join(out,'ocr-catalog.csv'),csvHeader.join(',')+'\n'+tests.map(t=>csvHeader.map(k=>t[k]??'').join(',')).join('\n')+'\n');
// Hash only the sanitized artifacts. Contents containing test text remain ignored.
const files=(await readdir(out)).filter(f=>/^ocr-(summary|catalog|findings|sources|version-comparison)\.(json|csv)$/.test(f)).sort();
await writeFile(path.join(out,'ocr-artifact-hashes.json'),JSON.stringify({catalogFingerprint,files:await Promise.all(files.map(async file=>({file,sha256:digest(await readFile(path.join(out,file)))})))},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
