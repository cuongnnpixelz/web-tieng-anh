// Authorized local OCR content release. No migrations, resets, provider requests,
// product-source edits, remote DBs or Git operations. Sensitive state stays ignored.
import pg from 'pg';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { canonical, digest } from './cr10-ocr-lib.mjs';

if(existsSync('.env.local'))process.loadEnvFile('.env.local');
const round=process.env.CR10_OCR_ROUND||'';if(round&&!/^round\d+$/.test(round))throw Error('Use a numbered local correction round.');
const artifact=name=>'artifacts/CR10/ocr'+(round?'-'+round:'')+'-'+name+'.json';
const phase=process.argv[2],privateRoot=path.resolve('.local-run/cr10-ocr',round),stateFile=path.join(privateRoot,'release-state.json');
const read=async file=>JSON.parse(await readFile(file,'utf8'));
const plan=await read(artifact('corrections'));
const config=new URL(process.env.DATABASE_AUTHOR_URL);
if(!['127.0.0.1','localhost','[::1]'].includes(config.hostname))throw Error('Local PostgreSQL required.');
const liveName=decodeURIComponent(config.pathname.slice(1));
// Established local native maintenance connection used by cr09-backup.mjs and
// text-all/verify.mjs. No password guessing or role/policy changes are performed.
const maintenance=new URL(process.env.CR10_MAINTENANCE_DATABASE_URL||config.href);
if(!process.env.CR10_MAINTENANCE_DATABASE_URL){maintenance.username='postgres';maintenance.password='';}
if(!['127.0.0.1','localhost','[::1]'].includes(maintenance.hostname))throw Error('Local maintenance connection required.');
const urlFor=(database,kind='maintenance')=>{const u=new URL(kind==='maintenance'?maintenance.href:process.env[kind]);u.pathname='/'+database;return u.href;};
const connect=async(database,kind)=>{const db=new pg.Client({connectionString:urlFor(database,kind),connectionTimeoutMillis:5000,statement_timeout:60000});await db.connect();return db;};
const save=async state=>writeFile(stateFile,JSON.stringify(state,null,2)+'\n');
const pgEnv={...process.env,PGHOST:maintenance.hostname.replace(/^\[|\]$/g,''),PGPORT:maintenance.port||'5432',PGUSER:decodeURIComponent(maintenance.username),PGPASSWORD:decodeURIComponent(maintenance.password)};
async function command(executable,args,env,log){
  const child=spawn(executable,args,{env,windowsHide:true,stdio:['ignore','pipe','pipe']});let output='';
  child.stdout.on('data',b=>{output+=b;});child.stderr.on('data',b=>{output+=b;});
  const code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});
  await writeFile(log,output);if(code!==0)throw Error('Subprocess failed; inspect private log '+path.basename(log));
}
const executable=name=>path.join(process.env.READING_POSTGRES_BIN,name+(process.platform==='win32'?'.exe':''));
const historyTables=['exam_sessions','session_questions','user_answers','question_flags','exam_submissions','exam_results','part_results','question_results','practice_checks','saved_questions','user_vocabulary','wrong_answer_records'];
async function history(db){
  const result={};for(const table of historyTables){const {rows}=await db.query('SELECT row_to_json(t) AS row FROM reading.'+table+' t');const sorted=rows.map(r=>canonical(r.row)).sort();result[table]={rows:sorted.length,sha256:digest(sorted)};}return result;
}
async function catalog(db){return (await db.query(`SELECT t.slug,v.id AS version_id,v.test_id,v.revision,v.status,v.version_no,p.payload
  FROM reading.tests t JOIN reading.test_versions v ON v.test_id=t.id JOIN reading.content_packages p ON p.version_id=v.id
  WHERE v.status='published' ORDER BY t.slug`)).rows;}
async function matchSources(db){
  const current=await catalog(db);assert.equal(digest(current.map(r=>({slug:r.slug,versionId:r.version_id,payload:r.payload}))),plan.catalogFingerprint,'Catalog fingerprint changed');
  for(const p of plan.prepared){const r=current.find(r=>r.slug===p.slug);assert.equal(r.version_id,p.sourceVersionId);assert.equal(r.revision,p.sourceRevision);assert.equal(digest(r.payload),p.sourcePayloadSha256);
    assert.equal(digest(await readFile(p.privatePackage)),p.packageSha256);
    for(const c of p.changes){assert.equal(digest(await readFile(c.sourceCrop)),c.sourceCropSha256);assert.equal(digest(await readFile(c.sourcePdf)),c.sourcePdfSha256);}}
  return current;
}
async function importAll(origin,label){
  const env={...process.env,APP_ORIGIN:origin,READING_IMPORT_ORIGIN:origin,AI_ALLOW_CONTENT:'0',AI_GROQ_ENABLED:'0',AI_GEMINI_ENABLED:'0',AI_DEEPSEEK_ENABLED:'0',DICTIONARY_AI_ENABLED:'0'};
  await command(process.execPath,['scripts/import-reading-bundles.mjs','--publish',...plan.prepared.map(p=>p.privatePackage)],env,path.join(privateRoot,label+'-admin-import.log'));
  const receipts=[];for(const p of plan.prepared)receipts.push(await read(p.privatePackage+'.receipt.json'));
  await writeFile(path.join(privateRoot,label+'-receipts.json'),JSON.stringify(receipts,null,2)+'\n');return receipts;
}
async function verifyPublished(database,beforeHistory,sourceCatalog){
  const owner=await connect(database),actor=await connect(database,'DATABASE_APP_URL');
  const scalar=async(name,args)=>(await actor.query('SELECT reading.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') value',args)).rows[0].value;
  try{
    const current=await catalog(owner),scores=[];
    for(const p of plan.prepared){
      const r=current.find(r=>r.slug===p.slug),before=sourceCatalog.find(r=>r.slug===p.slug),expected=await read(p.privatePackage);
      assert.notEqual(r.version_id,p.sourceVersionId);assert.equal(r.version_no,p.sourceVersionNumber+1);
      assert.deepEqual(r.payload.questions,expected.questions);assert.deepEqual(r.payload.passages,expected.passages);
      const permitted=new Set(p.changes.filter(c=>c.questionId).map(c=>c.questionId));
      const priorPrompts=r.payload.questions.map(q=>permitted.has(q.id)?{...q,prompt:before.payload.questions.find(old=>old.id===q.id).prompt}:q);
      assert.deepEqual(priorPrompts,before.payload.questions);
      const old=(await owner.query('SELECT p.payload,v.status FROM reading.content_packages p JOIN reading.test_versions v ON v.id=p.version_id WHERE p.version_id=$1',[p.sourceVersionId])).rows[0];
      assert.equal(old.status,'archived');assert.equal(digest(old.payload),p.sourcePayloadSha256);
      const keys=(await owner.query('SELECT q.ordinal,k.correct_option FROM reading.questions q JOIN reading.answer_keys k ON (k.version_id,k.question_id)=(q.version_id,q.id) WHERE q.version_id=$1 ORDER BY q.ordinal',[r.version_id])).rows;
      assert.equal(keys.length,100);for(const q of expected.questions)assert.equal(keys.find(k=>k.ordinal===q.ordinal).correct_option,q.correctOption);
      await actor.query('BEGIN');
      try{
        await actor.query("SET LOCAL reading.personal_access='on'");await scalar('initialize_personal_actor',[null]);
        const session=await scalar('exam_start',[{testId:r.test_id,versionId:r.version_id,mode:'full_reading'},randomUUID()]);
        const writer=randomUUID();await scalar('exam_writer',[session,writer,'claim']);
        const window=await scalar('exam_content_window',[session,47]);assert(window.questions.length);assert(!/"(?:correctOption|explanation)"\s*:/.test(JSON.stringify(window)));
        const sync=await scalar('exam_sync',[session,writer,0,randomUUID(),{changes:keys.map(k=>({position:k.ordinal,option:k.correct_option}))}]);
        await scalar('exam_submit',[session,writer,sync.revision,randomUUID()]);
        const claim=(await actor.query('SELECT * FROM reading.exam_claim_score($1,false)',[session])).rows[0];assert.equal(await scalar('exam_score_claim',[session,claim.token]),'completed');
        const result=await scalar('exam_result',[session]);assert.equal(result.counts.correct,100);assert.equal(result.counts.incorrect,0);assert.equal(result.counts.unanswered,0);
        assert((await scalar('exam_review_window',[session,47])).items.length);
        scores.push({slug:r.slug,versionId:r.version_id,correct:100,total:100});
      }finally{await actor.query('ROLLBACK');}
    }
    for(const r of sourceCatalog.filter(r=>!plan.prepared.some(p=>p.slug===r.slug))){const now=current.find(c=>c.slug===r.slug);assert.equal(now.version_id,r.version_id);assert.equal(digest(now.payload),digest(r.payload));}
    assert.deepEqual(await history(owner),beforeHistory,'Persisted history changed');
    const allOld=(await owner.query('SELECT version_id,payload FROM reading.content_packages WHERE version_id=ANY($1::uuid[])',[sourceCatalog.map(r=>r.version_id)])).rows;
    assert.equal(allOld.length,sourceCatalog.length);for(const old of allOld)assert.equal(digest(old.payload),digest(sourceCatalog.find(r=>r.version_id===old.version_id).payload));
    return {database,tests:scores.length,scores,historyUnchanged:true,pinnedSourcePackagesUnchanged:true,unmodifiedCatalogTestsUnchanged:true,rollbackScoring:true};
  }finally{await actor.end();await owner.end();}
}

try{
  if(phase==='prepare'){
    if(existsSync(stateFile))throw Error('A release state already exists; use it rather than overwriting backups.');
    const id=Date.now(),backup=path.resolve('.local-run/cr10-backups/before-ocr-'+id),copyName='reading_cr10_ocr_'+id;
    await mkdir(path.join(backup,'media'),{recursive:true});const db=await connect(liveName);
    let state;
    try{
      await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const current=await matchSources(db),before=await history(db);
      const {rows:[snap]}=await db.query('SELECT pg_export_snapshot() AS snapshot');
      await command(executable('pg_dump'),['--format=custom','--no-password','--snapshot='+snap.snapshot,'--file='+path.join(backup,'reading.dump'),'--dbname='+liveName],pgEnv,path.join(backup,'pg_dump.log'));
      const media=(await db.query("SELECT object_key,sha256 FROM reading.media_assets WHERE scan_state='accepted' ORDER BY object_key")).rows;
      for(const m of media){if(!/^[a-f0-9-]{36}\.(png|jpeg|webp)$/.test(m.object_key))throw Error('Unexpected media key');const from=path.join(process.env.READING_MEDIA_DIR,m.object_key),to=path.join(backup,'media',m.object_key);assert.equal(digest(await readFile(from)),m.sha256);await copyFile(from,to);assert.equal(digest(await readFile(to)),m.sha256);}
      const dumpHash=digest(await readFile(path.join(backup,'reading.dump')));
      state={format:'cr10-ocr-release-v1',liveDatabase:liveName,copyDatabase:copyName,backup,backupDumpSha256:dumpHash,mediaFiles:media.length,media,
        sourceCatalog:current,beforeHistory:before,origin:'http://127.0.0.1:3177',copyMedia:path.join(tmpdir(),copyName+'-media'),catalogFingerprint:plan.catalogFingerprint};
      await writeFile(path.join(backup,'manifest.json'),JSON.stringify({database:liveName,dumpSha256:dumpHash,media},null,2)+'\n');
      await db.query('ROLLBACK');
    }finally{await db.end();}
    const admin=await connect('postgres');try{assert(/^reading_cr10_ocr_\d+$/.test(copyName));await admin.query('CREATE DATABASE '+copyName);}finally{await admin.end();}
    await command(executable('pg_restore'),['--no-password','--exit-on-error','--dbname='+copyName,path.join(backup,'reading.dump')],pgEnv,path.join(backup,'pg_restore.log'));
    await mkdir(state.copyMedia,{recursive:true});for(const m of state.media)await copyFile(path.join(backup,'media',m.object_key),path.join(state.copyMedia,m.object_key));
    const copied=await connect(copyName);try{await matchSources(copied);assert.deepEqual(await history(copied),state.beforeHistory);}finally{await copied.end();}
    state.backupRestoredAndVerified=true;await save(state);
    console.log(JSON.stringify({phase,database:liveName,copyDatabase:copyName,backup,mediaFiles:state.mediaFiles,dumpSha256:state.backupDumpSha256,restoredAndVerified:true},null,2));
  }else if(phase==='new-copy'){
    const state=await read(stateFile);assert(state.backupRestoredAndVerified&&!state.published&&!state.copyValidation?.passed);
    assert.equal(digest(await readFile(path.join(state.backup,'reading.dump'))),state.backupDumpSha256);
    const name='reading_cr10_ocr_'+Date.now(),admin=await connect('postgres');
    try{assert(/^reading_cr10_ocr_\d+$/.test(name));await admin.query('CREATE DATABASE '+name);}finally{await admin.end();}
    await command(executable('pg_restore'),['--no-password','--exit-on-error','--dbname='+name,path.join(state.backup,'reading.dump')],pgEnv,path.join(privateRoot,'new-copy-pg_restore.log'));
    const copied=await connect(name);try{await matchSources(copied);assert.deepEqual(await history(copied),state.beforeHistory);}finally{await copied.end();}
    state.previousCopies=[...(state.previousCopies??[]),state.copyDatabase];state.copyDatabase=name;await save(state);
    console.log(JSON.stringify({copyDatabase:name,backup:state.backup,retainedPreviousCopies:state.previousCopies.length,resetOrDeletion:false}));
  }else if(phase==='serve-copy'){
    const state=await read(stateFile);assert(state.backupRestoredAndVerified);
    const env={...process.env,APP_ORIGIN:state.origin,READING_MEDIA_DIR:state.copyMedia,AI_ALLOW_CONTENT:'0',AI_GROQ_ENABLED:'0',AI_GEMINI_ENABLED:'0',AI_DEEPSEEK_ENABLED:'0',DICTIONARY_AI_ENABLED:'0'};
    for(const key of ['DATABASE_APP_URL','DATABASE_AUTHOR_URL','DATABASE_WORKER_URL'])if(env[key])env[key]=urlFor(state.copyDatabase,key);
    const frozen=await read('artifacts/CR10/browser/frozen-build.json');
    const buildRoot=path.resolve(frozen.root),frozenBase=path.resolve('.local-run/cr10-builds');
    const childPath=path.relative(frozenBase,buildRoot);
    assert(childPath&&!childPath.startsWith('..')&&!path.isAbsolute(childPath),'Frozen app must be inside the dedicated frozen-build directory');
    assert.equal((await readFile(path.join(buildRoot,'.next/BUILD_ID'),'utf8')).trim(),frozen.buildId);
    const {artifactFingerprint}=await import('./cr10-frozen-build.mjs');
    assert.equal(await artifactFingerprint(buildRoot),frozen.sha256,'Frozen artifact changed');
    const child=spawn(process.execPath,[path.resolve('node_modules/next/dist/bin/next'),'start',buildRoot,'--hostname','127.0.0.1','--port','3177'],{env,windowsHide:true,stdio:'inherit'});
    process.stdin.setEncoding('utf8');
    process.stdin.on('data',data=>{if(data.trim()==='stop')child.kill('SIGTERM');});
    child.on('exit',()=>process.stdin.pause());
    const stop=()=>child.kill();process.on('SIGINT',stop);process.on('SIGTERM',stop);child.on('exit',code=>{process.exitCode=code??0;});
  }else if(phase==='test-copy'){
    const state=await read(stateFile);assert(state.backupRestoredAndVerified);
    const db=await connect(state.copyDatabase),app=await connect(state.copyDatabase,'DATABASE_APP_URL');
    try{
      await matchSources(db);
      await app.query('BEGIN');await app.query("SET LOCAL reading.personal_access='on'");await app.query('SELECT reading.initialize_personal_actor(NULL)');
      const sentinels=[];
      // Practice sentinels exercise the same immutable version pinning without
      // holding open a Mock attempt that correctly blocks Admin assistance APIs.
      for(const p of plan.prepared){const r=state.sourceCatalog.find(r=>r.slug===p.slug);const {rows:[v]}=await app.query('SELECT reading.exam_start($1,$2) AS id',[{testId:r.test_id,versionId:r.version_id,mode:'practice',partNumbers:[5,6,7]},randomUUID()]);sentinels.push({id:v.id,versionId:r.version_id,slug:r.slug});}
      await app.query('COMMIT');const expectedHistory=await history(db);
      await importAll(state.origin,'copy');
      const verification=await verifyPublished(state.copyDatabase,expectedHistory,state.sourceCatalog);
      await app.query('BEGIN');await app.query("SET LOCAL reading.personal_access='on'");
      for(const s of sentinels){const {rows:[r]}=await app.query('SELECT reading.exam_session_state($1) AS state',[s.id]);assert.equal(r.state.versionId,s.versionId);const {rows:[w]}=await app.query('SELECT reading.exam_content_window($1,47::smallint) AS content',[s.id]);assert(w.content.questions.length);}
      await app.query('ROLLBACK');
      state.copyValidation={...verification,sentinelSessionsPinned:sentinels.length,passed:true};await save(state);
      await writeFile(artifact('copy-validation'),JSON.stringify(state.copyValidation,null,2)+'\n');console.log(JSON.stringify(state.copyValidation,null,2));
    }finally{await app.end();await db.end();}
  }else if(phase==='publish-local'){
    const state=await read(stateFile);assert(state.copyValidation?.passed);assert.equal(state.liveDatabase,liveName);assert(!state.published);
    assert.equal(digest(await readFile(path.join(state.backup,'reading.dump'))),state.backupDumpSha256);
    const db=await connect(liveName);try{await matchSources(db);assert.deepEqual(await history(db),state.beforeHistory);}finally{await db.end();}
    const origin=new URL(process.env.APP_ORIGIN);assert(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
    // Read the intended HTTP application's source view before sending mutations.
    for(const p of plan.prepared){const response=await fetch(new URL('/api/v1/admin/versions/'+p.sourceVersionId+'/source',origin));assert(response.ok);const value=await response.json();const actual=value.data??value;const expected=structuredClone(state.sourceCatalog.find(r=>r.slug===p.slug).payload);delete expected.version;assert.equal(digest(actual),digest(expected),'HTTP app is not serving expected source content');}
    const receipts=await importAll(origin.origin,'local');state.published=true;state.localReceipts=receipts;await save(state);
    const verification=await verifyPublished(liveName,state.beforeHistory,state.sourceCatalog);state.localValidation={...verification,passed:true};await save(state);
    const result={...state.localValidation,status:'PUBLISHED_LOCAL_VERIFIED',backup:state.backup,backupDumpSha256:state.backupDumpSha256,backupMediaFiles:state.mediaFiles,copyDatabase:state.copyDatabase,historyTableChecks:state.beforeHistory,
      published:receipts.map(r=>({versionId:r.versionId,testId:r.testId,fingerprint:r.fingerprint,status:r.status})),sourceCatalogFingerprint:state.catalogFingerprint};
    await writeFile(artifact('publication'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
  }else throw Error('Use prepare, new-copy, serve-copy, test-copy, or publish-local.');
}catch(error){console.error('CR10 release stopped: '+error.message);process.exitCode=1;}
