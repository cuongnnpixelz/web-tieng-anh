import { createHash } from 'node:crypto';
export const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']' :
  value && typeof value === 'object' ? '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}' : JSON.stringify(value);
export const digest = value => createHash('sha256').update(typeof value === 'string' || value instanceof Uint8Array ? value : canonical(value)).digest('hex');
export const cpLength = text => Array.from(text.normalize('NFC')).length;
export function contentId(version, kind, source) {
  const h = digest([version, kind, source].join(':'));
  return [h.slice(0,8),h.slice(8,12),'8'+h.slice(13,16),'8'+h.slice(17,20),h.slice(20,32)].join('-');
}
export const normalizeText = s => s.normalize('NFC').replace(/\s+/gu, ' ').trim();
export function textFields(content) {
  const fields = [];
  const add = (path, text, refs) => { if (typeof text === 'string') fields.push({ path, text, ...refs }); };
  content.questions.forEach((q, qi) => {
    for (const key of ['prompt', 'explanation', 'grammar', 'translationVi', 'explanationTranslationVi']) add(`/questions/${qi}/${key}`, q[key], { questionId:q.id });
    q.options.forEach((o, oi) => { for (const key of ['body','explanation','translationVi']) add(`/questions/${qi}/options/${oi}/${key}`,o[key],{questionId:q.id,option:o.ordinal}); });
  });
  content.passages.forEach((p, pi) => {
    for (const list of ['blocks', 'translationVi']) (p[list] ?? []).forEach((b, bi) => {
      const refs={ passageId:p.id,blockId:b.id,groupId:p.groupId };
      const root=`/passages/${pi}/${list}/${bi}`;
      add(root+'/text', b.text, refs); add(root+'/caption', b.caption, refs); add(root+'/alt', b.alt, refs);
      b.headers?.forEach((s,i)=>add(root+'/headers/'+i,s,refs));
      b.rows?.forEach((r,ri)=>r.forEach((s,ci)=>add(root+`/rows/${ri}/${ci}`,s,refs)));
    });
  });
  return fields;
}

// These rules identify candidates only. A matching token never justifies a rewrite.
export function scanText(text) {
  const rules = [
    ['REPLACEMENT_CHARACTER', /\uFFFD/gu],
    ['CONTROL_CHARACTER', /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu],
    ['OCR_LETTER_DIGIT_MIX', /\b(?:[A-Za-z]{2,}[01][A-Za-z]+|[01][A-Za-z]{3,}|[A-Za-z]{3,}[01])\b/gu],
    ['OCR_ISOLATED_BAR', /[|¦]/gu],
    ['OCR_PUNCTUATION_LETTER', /[.,;:!?][Il](?=[A-Z][a-z])/gu],
    ['OCR_TIMESTAMP_SUFFIX', /\b\d{1,2}:\d{2}\s+[ap]\.(?!m(?:\.|\b))[a-z]\.?/giu],
    ['UNCONVERTED_BLANK_TOKEN', /\[\[\d+\]\]/gu],
    ['PAGE_INSTRUCTION_RESIDUE', /\b(?:GO ON TO THE NEXT PAGE|STOP\. THIS IS THE END|Questions?\s+\d+\s*[-–]\s*\d+\s+refer)\b/giu],
    ['POSSIBLE_QUESTION_CROP_RESIDUE', /(?:^|\n)\s*(?:1[4-9]\d|200)[.)]\s+(?:What|Why|How|According|When|Who|Where|Which)\b/gu],
    ['LITERAL_MARKUP', /<\/?(?:b|i|u|br|p|div|table|strong|em)(?=[\s/>])[^>]*>/giu],
  ];
  return rules.flatMap(([code,re])=>Array.from(text.matchAll(re),m=>({code,offset:cpLength(text.slice(0,m.index)),length:cpLength(m[0])})));
}

export function auditPackage(row, runtime = {}) {
  const c=row.payload, findings=[];
  const report=(code,severity,refs={})=>findings.push({slug:row.slug,versionId:row.version_id,code,severity,...refs});
  const counts={questions:c.questions.length,options:0,groups:c.groups.length,passages:c.passages.length,
    part5:0,part6:0,part7:0,textBlocks:0,tableBlocks:0,imageBlocks:0,blankBlocks:0,
    richTextBlocks:0,spans:0,evidence:0,confirmedEvidence:0,questionsWithEvidence:0,
    translatedPassages:0,questionsWithExplanation:0,questionsWithTranslation:0,characters:0,
    singleGroups:0,doubleGroups:0,tripleGroups:0,labeledBlanks:0,insertionMarkerPassages:0};
  const unique=(items,key,code,refs={})=>{const seen=new Set();for(const item of items){const v=item[key];if(seen.has(v))report(code,'error',refs);seen.add(v);}};
  unique(c.questions,'id','DUPLICATE_QUESTION_ID'); unique(c.questions,'ordinal','DUPLICATE_QUESTION_ORDINAL');
  unique(c.groups,'id','DUPLICATE_GROUP_ID'); unique(c.passages,'id','DUPLICATE_PASSAGE_ID');
  const qs=new Map(c.questions.map(q=>[q.id,q])), gs=new Map(c.groups.map(g=>[g.id,g])), ps=new Map(c.passages.map(p=>[p.id,p]));
  const blanks=new Map(), media=new Set(c.media.map(m=>m.id));
  for(const p of c.passages){
    if(!gs.has(p.groupId))report('PASSAGE_GROUP','error',{passageId:p.id});
    if(p.translationVi?.length)counts.translatedPassages++;
    const insertionMarkers=p.blocks.filter(b=>b.kind==='text').flatMap(b=>Array.from(b.text.matchAll(/\[([1-9])\]/g),m=>Number(m[1])));
    if(insertionMarkers.length){counts.insertionMarkerPassages++;if(c.test.isDemo!==true&&(insertionMarkers.length!==4||insertionMarkers.some((n,i)=>n!==i+1)))report('INSERTION_MARKER_SEQUENCE','candidate',{passageId:p.id,markerCount:insertionMarkers.length});}
    for(const [list,blocks] of [['blocks',p.blocks],['translationVi',p.translationVi??[]]]){
      unique(blocks,'id','DUPLICATE_BLOCK_ID',{passageId:p.id});
      for(const b of blocks){
        const refs={passageId:p.id,blockId:b.id,groupId:p.groupId};
        if(list==='blocks'){
          if(b.kind==='text')counts.textBlocks++;
          if(b.kind==='table')counts.tableBlocks++;
          if(b.kind==='image')counts.imageBlocks++;
          if(b.kind==='blank')counts.blankBlocks++;
        }
        if(b.kind==='text'){
          if(!b.text.trim())report('EMPTY_TEXT_BLOCK','error',refs);
          if(list==='blocks'&&(b.role||b.align||b.bold||b.italic||b.underline||b.spans?.length))counts.richTextBlocks++;
          counts.spans+=(b.spans??[]).length;
          for(const [i,s] of (b.spans??[]).entries())if(!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.start<0||s.start>=s.end||s.end>cpLength(b.text))report('RICH_SPAN_RANGE','error',{...refs,spanIndex:i});
        }
        if(b.kind==='table'){
          if(!b.headers.length||b.rows.some(r=>r.length!==b.headers.length))report('TABLE_WIDTH','error',refs);
          if(b.columnAlign&&b.columnAlign.length!==b.headers.length)report('TABLE_ALIGN_WIDTH','error',refs);
        }
        if(b.kind==='image'&&!media.has(b.mediaId))report('IMAGE_MEDIA_REFERENCE','error',refs);
        if(b.kind==='blank'&&list==='blocks'){
          blanks.set(b.questionId,(blanks.get(b.questionId)??0)+1);
          if(b.inlineLabel!==undefined)counts.labeledBlanks++;
          const q=qs.get(b.questionId);
          if(!q||q.part!==6||q.groupId!==p.groupId)report('BLANK_SCOPE','error',refs);
          if(b.inlineLabel!==undefined&&/^q-\d+$/.test(q?.id??'')&&b.inlineLabel!==Number(q.id.slice(2)))report('BLANK_LABEL','error',refs);
        }
      }
    }
  }
  const ordered=[...c.questions].sort((a,b)=>a.ordinal-b.ordinal);
  if(ordered.some((q,i)=>q.ordinal!==i+1))report('QUESTION_SEQUENCE','error');
  if(c.test.kind==='full_reading'&&(counts.questions!==100||c.test.durationMinutes!==75))report('FULL_READING_SHAPE','error');
  for(const q of c.questions){
    const refs={questionId:q.id,groupId:q.groupId,ordinal:q.ordinal};
    counts['part'+q.part]++; counts.options+=q.options.length;
    if(q.explanation)counts.questionsWithExplanation++; if(q.translationVi)counts.questionsWithTranslation++;
    if(q.part===5){if(q.groupId)report('PART5_GROUP','error',refs);if(!/_{2,}/.test(q.prompt))report('PART5_BLANK','error',refs);}
    else if(!q.groupId||gs.get(q.groupId)?.part!==q.part)report('QUESTION_GROUP','error',refs);
    if(q.part===6&&(blanks.get(q.id)??0)!==1)report('BLANK_COUNT','error',{...refs,count:blanks.get(q.id)??0});
    if(q.options.length!==4||[...q.options].sort((a,b)=>a.ordinal-b.ordinal).some((o,i)=>o.ordinal!==i+1))report('CHOICE_ORDINALS','error',refs);
    if(q.options.some(o=>!o.body.trim()))report('EMPTY_CHOICE','error',refs);
    if(new Set(q.options.map(o=>normalizeText(o.body).toLowerCase())).size!==q.options.length)report('DUPLICATE_CHOICE','error',refs);
    if(!q.options.some(o=>o.ordinal===q.correctOption))report('ANSWER_REFERENCE','error',refs);
    if(!q.prompt.trim())report('EMPTY_PROMPT','error',refs);
    if(row.slug.startsWith('ets-')&&q.id!==`q-${q.ordinal+100}`)report('ETS_NUMBER_MAPPING','error',refs);
    if(q.evidence?.length)counts.questionsWithEvidence++;
    const evidenceSeen=new Set();
    for(const [i,e] of (q.evidence??[]).entries()){
      counts.evidence++; if(e.confirmed===true)counts.confirmedEvidence++;
      const p=ps.get(e.passageId),b=p?.blocks.find(b=>b.id===e.blockId);
      if(!p||p.groupId!==q.groupId||b?.kind!=='text'||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<0||e.start>=e.end||e.end>cpLength(b?.text??''))report('EVIDENCE_REFERENCE','error',{...refs,evidenceIndex:i});
      const k=canonical(e);if(evidenceSeen.has(k))report('DUPLICATE_EVIDENCE','error',{...refs,evidenceIndex:i});evidenceSeen.add(k);
    }
  }
  if(c.test.kind==='full_reading'&&(counts.part5!==30||counts.part6!==16||counts.part7!==54))report('FULL_PART_DISTRIBUTION','error');
  for(const g of c.groups){
    const q=c.questions.filter(q=>q.groupId===g.id),p=c.passages.filter(p=>p.groupId===g.id);
    if(!q.length||!p.length)report('EMPTY_GROUP','error',{groupId:g.id});
    if(g.part===6&&(q.length!==4||p.length!==1))report('PART6_GROUP_SHAPE','error',{groupId:g.id,questionCount:q.length,passageCount:p.length});
    if(g.part===6){const order=[...p].sort((a,b)=>a.order-b.order).flatMap(p=>p.blocks.filter(b=>b.kind==='blank').map(b=>qs.get(b.questionId)?.ordinal));
      if(order.some((n,i)=>i>0&&n<=order[i-1]))report('BLANK_SEQUENCE','error',{groupId:g.id});}
    if(g.part===7){if(p.length===1)counts.singleGroups++;else if(p.length===2)counts.doubleGroups++;else if(p.length===3)counts.tripleGroups++;else report('PART7_DOCUMENT_COUNT','error',{groupId:g.id,count:p.length});}
    unique(p,'order','PASSAGE_ORDER_DUPLICATE',{groupId:g.id});
    if([...p].sort((a,b)=>a.order-b.order).some((x,i)=>x.order!==i+1))report('PASSAGE_ORDER_GAP','error',{groupId:g.id});
    const ord=q.map(q=>q.ordinal).sort((a,b)=>a-b);if(ord.some((o,i)=>i>0&&o!==ord[i-1]+1))report('GROUP_QUESTION_SEQUENCE','error',{groupId:g.id});
  }
  for(const field of textFields(c)){
    counts.characters+=cpLength(field.text);
    const candidates=scanText(field.text).filter(f=>!['POSSIBLE_QUESTION_CROP_RESIDUE','UNCONVERTED_BLANK_TOKEN'].includes(f.code)||field.path.startsWith('/passages/'));
    for(const f of candidates)report(f.code,'candidate',{fieldPath:field.path,questionId:field.questionId,passageId:field.passageId,blockId:field.blockId,option:field.option,offset:f.offset,length:f.length});
  }
  // Compare stored package to the normalized content actually consumed by runtime.
  if(runtime.questions){
    const own=table=>runtime[table].filter(r=>r.version_id===row.version_id);
    const rq=new Map(own('questions').map(r=>[r.id,r]));
    const ro=new Map(own('answer_options').map(r=>[r.question_id+':'+r.ordinal,r]));
    const rk=new Map(own('answer_keys').map(r=>[r.question_id,r]));
    const rp=new Map(own('passages').map(r=>[r.id,r]));
    const re=own('evidence_refs');
    if(rq.size!==c.questions.length||ro.size!==counts.options||rk.size!==c.questions.length||rp.size!==c.passages.length||re.length!==counts.evidence)report('RUNTIME_COUNT_MISMATCH','error');
    for(const q of c.questions){const id=contentId(row.version_id,'question',q.id),r=rq.get(id);
      if(!r||r.prompt!==q.prompt||r.ordinal!==q.ordinal||r.part_no!==q.part||r.group_id!==(q.groupId?contentId(row.version_id,'group',q.groupId):null))report('RUNTIME_QUESTION_MISMATCH','error',{questionId:q.id});
      for(const o of q.options)if(ro.get(id+':'+o.ordinal)?.body!==o.body)report('RUNTIME_CHOICE_MISMATCH','error',{questionId:q.id,option:o.ordinal});
      if(rk.get(id)?.correct_option!==q.correctOption)report('RUNTIME_ANSWER_MISMATCH','error',{questionId:q.id});
      for(const [i,e] of (q.evidence??[]).entries()){
        const r=re.find(r=>r.question_id===id&&r.passage_id===contentId(row.version_id,'passage',e.passageId)&&r.block_key===e.blockId&&r.start_cp===e.start&&r.end_cp===e.end);
        if(!r)report('RUNTIME_EVIDENCE_MISMATCH','error',{questionId:q.id,evidenceIndex:i});
        else if(r.needs_review)report('EVIDENCE_NEEDS_REVIEW','review',{questionId:q.id,evidenceIndex:i});
      }
    }
    for(const p of c.passages){const r=rp.get(contentId(row.version_id,'passage',p.id));
      const blocks=p.blocks.map(b=>b.kind==='blank'?{...b,questionId:contentId(row.version_id,'question',b.questionId)}:b.kind==='image'?{...b,mediaId:c.media.find(m=>m.id===b.mediaId)?.uploadId}:b);
      const stored=r?.blocks;
      if(!r||canonical(blocks)!==canonical(stored)||r.group_id!==contentId(row.version_id,'group',p.groupId)||r.ordinal!==p.order)report('RUNTIME_PASSAGE_MISMATCH','error',{passageId:p.id});
    }
  }
  return { counts, findings };
}
