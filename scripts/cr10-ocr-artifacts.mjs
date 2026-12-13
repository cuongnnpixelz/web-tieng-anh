// Sanitize and seal aggregate evidence even when live verification is blocked.
// Never scans or copies private exam packages into the public artifact directory.
import {readFile,readdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {digest} from './cr10-ocr-lib.mjs';
const out='artifacts/CR10';
const files=(await readdir(out)).filter(f=>/^ocr.*\.(json|csv)$/.test(f)&&f!=='ocr-artifact-hashes.json').sort();
const forbidden=new Set(['text','prompt','body','correctOption','correct_option','token','context','payload','blocks','replacement','find','removed','added']);
function sanitized(value){
 if(typeof value==='string')assert(!/(?:postgres(?:ql)?:\/\/|\bsk-[a-zA-Z0-9]{16,}|\bgsk_[a-zA-Z0-9]{16,})/.test(value),'Potential credential in aggregate evidence');
 if(value&&typeof value==='object')for(const [key,child] of Object.entries(value)){assert(!forbidden.has(key),'Content-bearing aggregate field: '+key);sanitized(child);}
}
for(const f of files.filter(f=>f.endsWith('.json')))sanitized(JSON.parse(await readFile(out+'/'+f,'utf8')));
const summary=JSON.parse(await readFile(out+'/ocr-summary.json','utf8'));
await writeFile(out+'/ocr-artifact-hashes.json',JSON.stringify({catalogFingerprint:summary.catalogFingerprint,
 scope:'Each artifact identifies its checkpoint. Current-catalog drift is recorded separately; hashes do not assert current publication acceptance.',
 files:await Promise.all(files.map(async file=>({file,sha256:digest(await readFile(out+'/'+file))})))},null,2)+'\n');
console.log(JSON.stringify({sanitizedJsonFiles:files.filter(f=>f.endsWith('.json')).length,hashedFiles:files.length},null,2));
