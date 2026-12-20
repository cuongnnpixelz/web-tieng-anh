"""Audit prompts/options against available source OCR metadata without rewriting.
Every confidence warning is a review candidate, never an automatic correction.
"""
import collections
import csv
import hashlib
import json
import pathlib
import re
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
import sys
CURRENT = '--current' in sys.argv
WORK = ROOT / ('.local-run/cr10-ocr/current' if CURRENT else '.local-run/cr10-ocr/round2')
WORK.mkdir(parents=True, exist_ok=True)


def read(file):
    return json.loads((ROOT / file).read_text(encoding='utf-8'))


def tokens(text):
    return set(re.findall(r"[\w]+(?:[.'’-][\w]+)*", text.lower()))


def main():
    snapshot = read('.local-run/cr10-ocr/snapshot.json' if CURRENT else '.local-run/cr10-ocr/round2/baseline-snapshot.json')
    cache, warnings, coverage = {}, [], []
    for row in (r for r in snapshot['versions'] if r['status'] == 'published'):
        slug, content = row['slug'], row['payload']
        if not slug.startswith('ets-') and slug!='test-1-rc':
            coverage.append({'slug': slug, 'questions': len(content['questions']), 'sourceStatus': 'DEMO_SELF_AUTHORED' if content['test']['isDemo'] else 'SOURCE_UNAVAILABLE'})
            continue
        year, number = (2024,1) if slug=='test-1-rc' else (int(slug[4:8]),int(slug[-2:]))
        base = '.local-run/import-2024' if year == 2024 else '.local-run/cr08'
        index = 250 + number if year == 2025 else number
        merged = read(f'{base}/merged-{index}.json')['questions']
        inspected = 0
        for q in content['questions']:
            record = merged.get(str(q['ordinal']+100))
            if not record:
                warnings.append({'slug': slug, 'questionId': q['id'], 'code': 'QUESTION_SOURCE_MAPPING_UNAVAILABLE'})
                continue
            page = record['page']
            file = f'{base}/test-{index}/p{page:02}.tsv'
            image_file = f'{base}/test-{index}/p{page:02}.jpg'
            if file not in cache:
                with (ROOT / file).open(encoding='utf-8', newline='') as handle:
                    raw = [r for r in csv.DictReader(handle, delimiter='\t', quoting=csv.QUOTE_NONE) if r['level'] == '5' and r.get('text', '').strip()]
                w, h = Image.open(ROOT / image_file).size
                for t in raw:
                    for k in ['left','top','width','height']:
                        t[k] = int(t[k])
                anchors = [t['left'] for t in raw if re.fullmatch(r'(?:1\d\d|200)[.,]', t['text']) and w*.4<t['left']<w*.6]
                split = min(anchors)-15 if anchors else w*.5
                cache[file] = raw, w, h, split
            raw, w, h, split = cache[file]
            side = record.get('side')
            if side is None:
                candidates = [t for t in raw if re.fullmatch(str(q['ordinal']+100)+r'[.,]?',t['text'])]
                candidates.sort(key=lambda t:(not bool(re.search(r'[.,]$',t['text'])),abs(t['top']-record.get('y',t['top']))))
                if not candidates:
                    warnings.append({'slug':slug,'questionId':q['id'],'code':'QUESTION_SOURCE_MAPPING_UNAVAILABLE'})
                    continue
                side=int(candidates[0]['left']>=split)
            col = [t for t in raw if (t['left'] >= split) == bool(side)]
            starts = [t for t in col if re.fullmatch(str(q['ordinal']+100)+r'[.,]?', t['text'])]
            y0 = min((t['top'] for t in starts), default=record.get('y', 0))
            following = [t['top'] for t in col if t['top'] > y0+20 and re.fullmatch(r'(?:1\d\d|200)[.,]', t['text'])]
            y1 = min(following, default=int(h*.94))
            region = [t for t in col if y0-8 <= t['top'] < y1]
            best = {}
            for t in region:
                token = t['text'].strip('.,;:!?()[]{}<>"“”').lower()
                conf = float(t['conf'])
                if token not in best or conf > best[token]['confidence']:
                    best[token] = {'confidence': conf, 'box':[t[k] for k in ['left','top','width','height']]}
            fields = [('prompt', q['prompt'])] + [(f'options/{o["ordinal"]}', o['body']) for o in q['options']]
            for field, value in fields:
                for token in sorted(tokens(value)):
                    found = best.get(token)
                    if found and len(token)>=3 and re.search('[a-z0-9]', token) and 0<=found['confidence']<60:
                        warnings.append({'slug':slug,'versionId':row['version_id'],'questionId':q['id'],'field':field,
                            'code':'QUESTION_SOURCE_LOW_CONFIDENCE_TOKEN_REMAINS','confidence':round(found['confidence'],2),
                            'sourcePageImage':image_file,'sourceTsv':file,'box':found['box'],'token':token})
            inspected += 1
        coverage.append({'slug':slug,'questions':len(content['questions']),'questionsSourceInspected':inspected,'sourceStatus':'LOCAL_SOURCE_MAPPED'})
    for i, r in enumerate(warnings):
        r['reviewId'] = f'Q{i:03}'
    (WORK/'question-review-private.json').write_text(json.dumps(warnings,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',17)
    for start in range(0,len(warnings),40):
        subset=warnings[start:start+40]
        sheet=Image.new('RGB',(2000,((len(subset)+3)//4)*150),'#eee');draw=ImageDraw.Draw(sheet)
        for i,r in enumerate(subset):
            x,y=i%4*500,i//4*150
            draw.text((x+3,y+2),f"{r['reviewId']} {r['slug'][4:]} {r['questionId']} {r.get('field','')}",font=font,fill='black')
            if 'token' not in r:
                continue
            draw.text((x+3,y+23),f"Current: {r['token']}  confidence {r['confidence']}",font=font,fill='black')
            im=Image.open(ROOT/r['sourcePageImage']).convert('RGB');bx,by,bw,bh=r['box']
            crop=im.crop((max(0,bx-100),max(0,by-12),min(im.width,bx+bw+140),min(im.height,by+bh+12)))
            crop.thumbnail((490,95));sheet.paste(crop,(x+3,y+47))
        sheet.save(WORK/f'question-source-review-{start//40+1}.jpg',quality=94)
    public=[{k:v for k,v in r.items() if k!='token'} for r in warnings]
    result={'questionsAudited':sum(r['questions'] for r in coverage),'questionsMappedToLocalSource':sum(r.get('questionsSourceInspected',0) for r in coverage),
            'sourcePagesRead':len(cache),'riskWarnings':len(warnings),'coverage':coverage,'warnings':public,
            'scope':'Prompt and option structure/heuristics cover entire current catalog; source TSV risk scan covers every mapped ETS question. No source text is exported.'}
    artifact = 'ocr-current-question-source-audit.json' if CURRENT else 'ocr-question-source-audit.json'
    (ROOT/'artifacts/CR10'/artifact).write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:result[k] for k in ['questionsAudited','questionsMappedToLocalSource','sourcePagesRead','riskWarnings']},indent=2))


if __name__=='__main__':
    main()
