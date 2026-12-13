// Offline preparation only. Intentionally imports no DB client or HTTP adapter.
// Reviewed text lives in ignored local files; this script embeds no exam content.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import Ajv2020 from 'ajv/dist/2020.js';
import { auditPackage, canonical, cpLength, digest } from './cr10-ocr-lib.mjs';
const read=async file=>JSON.parse(await readFile(file,'utf8'));
const round=process.env.CR10_OCR_ROUND||'';
if(round&&!/^round\d+$/.test(round))throw Error('Use a numbered local correction round.');
const work=round?'.local-run/cr10-ocr/'+round:'.local-run/cr10-ocr';
const artifact=name=>'artifacts/CR10/ocr'+(round?'-'+round:'')+'-'+name+'.json';
const snapshot=await read(round?work+'/baseline-snapshot.json':existsSync(work+'/pre-publication-snapshot.json')?work+'/pre-publication-snapshot.json':work+'/snapshot.json');
const manifest=await read(round?work+'/baseline-sources.json':existsSync(work+'/pre-publication-sources.json')?work+'/pre-publication-sources.json':'artifacts/CR10/ocr-sources.json');
const reviewedPath=work+'/reviewed-corrections.json';
const reviewed=await read(reviewedPath);
if(reviewed.format!=='cr10-reviewed-local-corrections-v1')throw Error('Expected reviewed local correction specification.');
const rows=snapshot.versions.filter(r=>r.status==='published').sort((a,b)=>a.slug.localeCompare(b.slug));
const fingerprint=digest(rows.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload})));
if(fingerprint!==reviewed.catalogFingerprint||fingerprint!==manifest.catalogFingerprint)throw Error('Catalog changed; re-review corrections against current content.');
const schema=await read('contracts/reading-import.schema.json');
const ajv=new Ajv2020({allErrors:true});ajv.addFormat('uuid',/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i);
const validate=ajv.compile(schema);
const directory=work+'/corrections';await mkdir(directory,{recursive:true});
const prepared=[];
for(const slug of [...new Set(reviewed.changes.map(c=>c.slug))].sort()){
  const row=rows.find(r=>r.slug===slug);if(!row)throw Error('Reviewed test no longer published.');
  const content=structuredClone(row.payload), changes=[];
  for(const change of reviewed.changes.filter(c=>c.slug===slug)){
    if(change.kind==='replaceQuestionText'){
      if(change.field!=='prompt')throw Error('Only explicitly reviewed prompt changes are supported.');
      const q=content.questions.find(q=>q.id===change.questionId);if(!q)throw Error('Question not found.');
      const before=q.prompt,parts=before.split(change.find);if(parts.length!==2)throw Error('Expected one exact prompt replacement.');
      q.prompt=parts.join(change.replacement);const source=manifest.sources.find(s=>s.slug===slug);
      if(!source?.pdf||!change.sourceCrop)throw Error('Question correction requires a reviewed source page and PDF.');
      changes.push({questionId:q.id,field:'prompt',code:change.code,kind:change.kind,edits:1,beforeTextSha256:digest(before),afterTextSha256:digest(q.prompt),
        sourceCrop:change.sourceCrop,sourceCropSha256:digest(await readFile(change.sourceCrop)),sourcePdf:source.pdf,sourcePdfSha256:source.pdfSha256});
      continue;
    }
    const p=content.passages.find(p=>p.id===change.passageId);if(!p)throw Error('Reviewed passage not found.');
    // Existing anchors need separate semantic re-confirmation after text changes.
    if(content.questions.some(q=>q.evidence?.some(e=>e.passageId===p.id)))throw Error('Correction touches anchored passage; re-anchor explicitly before preparing.');
    const source=manifest.sources.find(s=>s.slug===slug);
    const crop=source?.passages.find(s=>s.passageId===p.id)?.sourceCrop;
    if(!crop||!source.pdf)throw Error('A correction must have an available local source image and PDF.');
    const before=structuredClone(p.blocks);
    let edits=0;
    if(change.kind==='replaceBlocks'){
      if(p.blocks.some(b=>b.kind==='blank'||b.kind==='image'))throw Error('A full text correction cannot remove blank markers or source images.');
      p.blocks=structuredClone(change.blocks);edits=1;
    }else if(change.kind==='editBlocks'){
      for(const id of change.deleteBlockIds){const b=p.blocks.find(b=>b.id===id);if(b?.kind!=='text')throw Error('Only source-confirmed text residue blocks may be removed.');p.blocks=p.blocks.filter(b=>b.id!==id);edits++;}
      for(const edit of change.replaceTextBlocks??[]){const b=p.blocks.find(b=>b.id===edit.blockId);if(b?.kind!=='text')throw Error('Expected reviewed text block.');b.text=edit.text;delete b.spans;edits++;}
      for(const edit of change.replacements){const b=p.blocks.find(b=>b.id===edit.blockId);if(b?.kind!=='text')throw Error('Expected reviewed residue location.');const parts=b.text.split(edit.find);if(parts.length!==2)throw Error('Expected one residue occurrence.');const start=cpLength(parts[0]),end=start+cpLength(edit.find),delta=cpLength(edit.replacement)-cpLength(edit.find);
        for(const s of b.spans??[]){if(s.end<=start)continue;if(s.start>=end){s.start+=delta;s.end+=delta;}else if(s.start<=start&&s.end>=end)s.end+=delta;else throw Error('Residue edit partially crosses a span.');}
        b.text=parts.join(edit.replacement);edits++;}
    }else if(change.kind==='replaceToken'){
      const escaped=change.find.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
      const pattern=new RegExp('(?<![\\p{L}\\p{N}_])'+escaped+'(?![\\p{L}\\p{N}_])','giu');
      for(const b of p.blocks.filter(b=>b.kind==='text')){
        const matches=Array.from(b.text.matchAll(pattern));
        // Change offsets in descending order so every source position stays valid.
        for(const m of matches.reverse()){
          const start=cpLength(b.text.slice(0,m.index)),end=start+cpLength(m[0]),delta=cpLength(change.replacement)-(end-start);
          for(const s of b.spans??[]){
            if(s.end<=start)continue;
            if(s.start>=end){s.start+=delta;s.end+=delta;}
            else if(s.start<=start&&s.end>=end)s.end+=delta;
            else throw Error('Token overlaps only part of a rich span; manually re-anchor.');
          }
          b.text=b.text.slice(0,m.index)+change.replacement+b.text.slice(m.index+m[0].length);edits++;
        }
      }
      if(edits!==1)throw Error(`Expected exactly one reviewed token location; found ${edits}.`);
    }else throw Error('Unsupported correction kind.');
    changes.push({passageId:p.id,code:change.code,kind:change.kind,edits,
      beforeBlocksSha256:digest(before),afterBlocksSha256:digest(p.blocks),
      sourceCrop:crop,sourceCropSha256:digest(await readFile(crop)),sourcePdf:source.pdf,sourcePdfSha256:source.pdfSha256,
      beforeBlockCount:before.length,afterBlockCount:p.blocks.length});
  }
  content.version={id:row.version_id,revision:row.revision,mode:'supersede'};
  if(!validate(content))throw Error('Prepared package failed import schema: '+validate.errors.map(e=>e.keyword+' '+e.instancePath).join('; '));
  const result=auditPackage({...row,payload:content});
  if(result.findings.some(f=>f.severity==='error'))throw Error('Prepared package failed structure checks.');
  const permittedPrompts=new Set(changes.filter(c=>c.questionId).map(c=>c.questionId));
  const restoredQuestions=content.questions.map(q=>permittedPrompts.has(q.id)?{...q,prompt:row.payload.questions.find(old=>old.id===q.id).prompt}:q);
  if(canonical(restoredQuestions)!==canonical(row.payload.questions))throw Error('Correction altered unreviewed question data/options/keys.');
  if(canonical(content.media)!==canonical(row.payload.media)||canonical(content.groups)!==canonical(row.payload.groups)||canonical(content.miniPresets)!==canonical(row.payload.miniPresets))throw Error('Correction changed unrelated content.');
  const modified=new Set(changes.map(c=>c.passageId));
  if(content.passages.some(p=>!modified.has(p.id)&&canonical(p)!==canonical(row.payload.passages.find(old=>old.id===p.id))))throw Error('An unreviewed passage changed.');
  const file=path.join(directory,slug+'.json').replaceAll('\\','/'),bytes=JSON.stringify(content,null,2)+'\n';
  await writeFile(file,bytes);
  prepared.push({slug,sourceVersionId:row.version_id,sourceRevision:row.revision,sourceVersionNumber:row.version_no,
    sourcePayloadSha256:digest(row.payload),mode:'supersede',privatePackage:file,packageSha256:digest(bytes),
    questionsUnchanged:permittedPrompts.size===0,reviewedPromptChanges:permittedPrompts.size,unreviewedQuestionsUnchanged:true,optionsAndKeysUnchanged:true,mediaAndGroupsUnchanged:true,unreviewedPassagesUnchanged:true,
    anchoredPassagesChanged:false,schemaValid:true,structuralErrors:0,changes});
}
const report={format:'cr10-content-correction-plan-v1',catalogFingerprint:fingerprint,status:'PREPARED_OFFLINE_NOT_IMPORTED_NOT_PUBLISHED',
  reviewedSpecificationSha256:digest(await readFile(reviewedPath)),tests:prepared.length,
  passages:prepared.reduce((n,p)=>n+p.changes.filter(c=>c.passageId).length,0),questionTextCorrections:prepared.reduce((n,p)=>n+p.changes.filter(c=>c.questionId).length,0),
  verification:'Import JSON Schema and offline structure checks passed. Admin/API validation and publication have not run.',
  preconditions:['Re-export the current catalog read-only and match sourceVersionId, revision and sourcePayloadSha256 before importing.',
    'Review the private packages beside the identified source crops/PDFs.',
    'Use the existing Admin supersede/import validation workflow under the current user authorization after backup/copy checks; never update published rows in place.'],
  prepared};
if(existsSync(artifact('publication'))){
  const published=await read(artifact('publication'));
  if(published.sourceCatalogFingerprint===fingerprint&&published.passed){
    report.status='PUBLISHED_LOCAL_VERIFIED';report.publicationEvidence=artifact('publication');
    report.verification='Existing Admin import/validate/publish completed on an isolated restored copy and the local personal DB. Successor content, unchanged options/keys, rollback scoring and pinned historical packages passed; see copyValidationEvidence and publicationEvidence. This does not certify manual proofreading of every character.';
    report.copyValidationEvidence=artifact('copy-validation');
    report.localReceiptScope='All prepared packages in this correction round; source fingerprints and backup matched before publication.';
    for(const item of report.prepared)item.publishedVersionId=published.scores.find(s=>s.slug===item.slug)?.versionId;
    if(existsSync('.local-run/cr10-ocr/snapshot.json')){
      const current=await read('.local-run/cr10-ocr/snapshot.json');
      for(const item of report.prepared){item.currentVersionId=current.versions.find(t=>t.slug===item.slug&&t.status==='published')?.version_id;item.receiptVersionState=item.currentVersionId===item.publishedVersionId?'CURRENT_PUBLISHED':'SUPERSEDED_BY_LATER_VERSION';}
      report.currentCatalogEvidence='Latest ignored local read-only snapshot; sanitized comparison in artifacts/CR10/ocr-current-state.json when different from the audit checkpoint.';
      report.receiptVersionNote='Receipt versions document this completed release. A receipt version may now be superseded by a later OCR round; currentVersionId identifies the latest catalog version.';
    }
  }
}
await writeFile(artifact('corrections'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:report.status,tests:report.tests,passages:report.passages,reviewedPromptCorrections:report.questionTextCorrections,offlineValidation:'PASS',optionsAndKeys:'UNCHANGED'},null,2));
