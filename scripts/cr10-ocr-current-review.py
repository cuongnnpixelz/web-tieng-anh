"""Private source/current review sheets; no OCR, provider or content export."""
import json, pathlib, textwrap
from PIL import Image, ImageDraw, ImageFont
ROOT=pathlib.Path(__file__).resolve().parents[1]
WORK=ROOT/'.local-run/cr10-ocr/current'
WORK.mkdir(parents=True,exist_ok=True)
def read(f): return json.loads((ROOT/f).read_text(encoding='utf-8'))
classification=read('artifacts/CR10/ocr-source-classification.json')
oldkeys={(r['slug'],r['passageId'],r['code'],r.get('tsv',''),str(r.get('box',[]))) for r in classification['currentRawQueue']['records']}
risks=read('.local-run/cr10-ocr/source-review-private.json')
new=[r for r in risks if (r['slug'],r['passageId'],r['code'],r.get('tsv',''),str(r.get('box',[]))) not in oldkeys]
sources={s['slug']:s for s in read('artifacts/CR10/ocr-sources.json')['sources']}
now={r['slug']:r['payload'] for r in read('.local-run/cr10-ocr/snapshot.json')['versions'] if r['status']=='published'}
regex=read('artifacts/CR10/ocr-findings.json')['findings']
targets={}
for r in new+regex:
 key=(r['slug'],r['passageId']); targets.setdefault(key,[]).append(r)
for r in classification['baselineQueue']['records']:
 if r['reviewId'] in ['N008','N010','N012','N023']: targets.setdefault((r['slug'],r['passageId']),[]).append(r)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',19)
small=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',17)
index=[]
for i,((slug,pid),records) in enumerate(targets.items()):
 passage=next(p for p in now[slug]['passages'] if p['id']==pid)
 source=next(p for p in sources[slug]['passages'] if p['passageId']==pid)
 crop=source['sourceCrop']; assert crop
 img=Image.new('RGB',(1800,1800),'white'); draw=ImageDraw.Draw(img)
 draw.text((12,8),f"C{i:03} {slug} {pid}",font=font,fill='black')
 scan=Image.open(ROOT/crop).convert('RGB'); scan.thumbnail((1780,1120)); img.paste(scan,(10,45))
 lines=[]
 for r in records:
  if r.get('fieldPath'):
   v=now[slug]
   for k in r['fieldPath'].strip('/').split('/'): v=v[int(k)] if isinstance(v,list) else v[k]
   cp=list(v); start=r['offset']; context=''.join(cp[max(0,start-80):start+r['length']+80]); lines.append(r['code']+': '+context.replace('\n',' / '))
  elif 'token' in r: lines.append('Current token: '+r['token'])
  elif 'removed' in r:
   lines.append('Numeric comparison removed='+str(r['removed'])+' added='+str(r['added']))
 plain='\n'.join(b['text'] if b['kind']=='text' else ' / '.join([b.get('caption',''),*b['headers'],*[' | '.join(row) for row in b['rows']]]) if b['kind']=='table' else '' for b in passage['blocks'])
 lines.append('CURRENT: '+plain)
 y=1180
 for line in lines:
  for piece in textwrap.wrap(line,175,replace_whitespace=True) or ['']:
   draw.text((12,y),piece,font=small,fill='black'); y+=22
 if y>1790:
  # Keep a separate full text file when a source paragraph exceeds a sheet.
  (WORK/f'C{i:03}.txt').write_text('\n'.join(lines),encoding='utf-8')
 file=f'.local-run/cr10-ocr/current/C{i:03}.jpg';img.save(ROOT/file,quality=94)
 index.append({'reviewId':f'C{i:03}','slug':slug,'passageId':pid,'sourceCrop':crop,'sheet':file})
(WORK/'source-current-review-index.json').write_text(json.dumps(index,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'sheets':len(index),'newRawWarnings':len(new),'directory':str(WORK)}))
