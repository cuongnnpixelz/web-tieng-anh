// All fixture prose below is self-authored DEMO / TEST DATA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { auditPackage, scanText, cpLength, contentId, digest } from './cr10-ocr-lib.mjs';
function fixture(){
  return {slug:'demo-audit',version_id:'00000000-0000-4000-8000-000000000010',payload:{
    schemaVersion:1,test:{title:'DEMO / TEST DATA',kind:'practice_set',isDemo:true},media:[],miniPresets:[],
    groups:[{id:'g',part:7,order:1}],passages:[{id:'p',groupId:'g',order:1,kind:'text',title:'DEMO / TEST DATA',
      blocks:[{id:'b',kind:'text',text:'Cafe\u0301 🧪 demo.',spans:[{start:5,end:6,underline:true}]}]}],
    questions:[{id:'q',ordinal:1,part:7,groupId:'g',prompt:'Self-authored DEMO prompt?',options:[1,2,3,4].map(i=>({ordinal:i,body:'DEMO option '+i})),correctOption:1,
      evidence:[{passageId:'p',blockId:'b',start:5,end:6,confirmed:true}]}]}};
}
test('NFC code point spans and evidence accept an astral character and reject UTF-16 overrun',()=>{
  const row=fixture();assert.equal(cpLength(row.payload.passages[0].blocks[0].text),12);
  assert.equal(auditPackage(row).findings.length,0);
  row.payload.questions[0].evidence[0].end=13;
  row.payload.passages[0].blocks[0].spans[0].start=-1;
  const codes=auditPackage(row).findings.map(f=>f.code);
  assert(codes.includes('EVIDENCE_REFERENCE'));assert(codes.includes('RICH_SPAN_RANGE'));
});
test('Part 6 audit rejects missing, duplicate and cross-group markers',()=>{
  const row=fixture();row.payload.groups[0].part=6;row.payload.questions[0].part=6;
  assert(auditPackage(row).findings.some(f=>f.code==='BLANK_COUNT'));
  row.payload.passages[0].blocks.push({id:'gap',kind:'blank',questionId:'q'});
  assert(!auditPackage(row).findings.some(f=>f.code==='BLANK_COUNT'));
  row.payload.passages[0].blocks.push({id:'gap2',kind:'blank',questionId:'q'});
  row.payload.questions[0].groupId='other';
  const codes=auditPackage(row).findings.map(f=>f.code);assert(codes.includes('BLANK_COUNT'));assert(codes.includes('BLANK_SCOPE'));
});
test('choice, table, group and ordinal defects remain independently visible',()=>{
  const row=fixture();row.payload.questions[0].options[3]={ordinal:2,body:'DEMO option 2'};
  row.payload.questions[0].correctOption=9;
  row.payload.passages[0].blocks.push({id:'t',kind:'table',headers:['DEMO','TEST DATA'],rows:[['one']],columnAlign:['left']});
  const codes=auditPackage(row).findings.map(f=>f.code);
  for(const c of ['CHOICE_ORDINALS','DUPLICATE_CHOICE','ANSWER_REFERENCE','TABLE_WIDTH','TABLE_ALIGN_WIDTH'])assert(codes.includes(c));
});
test('literal HTML rule keeps bracketed email and catches actual formatting markup',()=>{
  assert(!scanText('DEMO <p.author@example.com>').some(f=>f.code==='LITERAL_MARKUP'));
  assert(scanText('DEMO <p>text</p>').some(f=>f.code==='LITERAL_MARKUP'));
  assert(scanText('DEMO inv0ice').some(f=>f.code==='OCR_LETTER_DIGIT_MIX'));
});
test('runtime projection audit catches missing rows and text/key divergence',()=>{
  const row=fixture(),q=row.payload.questions[0],p=row.payload.passages[0];
  const qid=contentId(row.version_id,'question',q.id),gid=contentId(row.version_id,'group','g');
  const runtime={questions:[{version_id:row.version_id,id:qid,prompt:q.prompt,ordinal:1,part_no:7,group_id:gid}],
    answer_options:q.options.map(o=>({version_id:row.version_id,question_id:qid,ordinal:o.ordinal,body:o.body})),
    answer_keys:[{version_id:row.version_id,question_id:qid,correct_option:1}],
    passages:[{version_id:row.version_id,id:contentId(row.version_id,'passage','p'),group_id:gid,ordinal:1,blocks:p.blocks}],
    evidence_refs:[{version_id:row.version_id,question_id:qid,passage_id:contentId(row.version_id,'passage','p'),block_key:'b',start_cp:5,end_cp:6,needs_review:false}]};
  assert.equal(auditPackage(row,runtime).findings.length,0);
  runtime.answer_options[0].body='Modified DEMO';runtime.answer_keys[0].correct_option=2;
  runtime.passages=[];runtime.evidence_refs[0].needs_review=true;
  const codes=auditPackage(row,runtime).findings.map(f=>f.code);
  for(const c of ['RUNTIME_COUNT_MISMATCH','RUNTIME_CHOICE_MISMATCH','RUNTIME_ANSWER_MISMATCH','RUNTIME_PASSAGE_MISMATCH','EVIDENCE_NEEDS_REVIEW'])assert(codes.includes(c));
});
test('byte hashes use the original bytes, not object serialization',()=>{
  assert.equal(digest(Buffer.from('abc')), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
test('timestamp suffix risk detects OCR letters while preserving normal time and email syntax',()=>{
  assert(scanText('DEMO at 1:39 p.u.').some(f=>f.code==='OCR_TIMESTAMP_SUFFIX'));
  assert(scanText('DEMO at 9:47 a.v.').some(f=>f.code==='OCR_TIMESTAMP_SUFFIX'));
  assert(!scanText('DEMO at 1:39 P.M. <p.author@example.com>').some(f=>f.code==='OCR_TIMESTAMP_SUFFIX'));
  assert(!scanText('DEMO [11:23 A.M]').some(f=>f.code==='OCR_TIMESTAMP_SUFFIX'));
});
