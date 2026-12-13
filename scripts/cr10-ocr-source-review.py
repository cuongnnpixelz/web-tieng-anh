"""Generate complete private review index and numeric/source comparison sheets.
Source prose and pixels remain in ignored .local-run; tracked output is sanitized.
"""
import hashlib
import json
import pathlib
import re
import textwrap
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parents[1]
WORK = ROOT / '.local-run/cr10-ocr/round2'


def read(file):
    return json.loads((ROOT / file).read_text(encoding='utf-8'))


def text(p):
    parts = []
    for b in p['blocks']:
        if b['kind'] == 'text':
            parts.append(b['text'])
        elif b['kind'] == 'table':
            parts.extend([b.get('caption', ''), *b['headers']])
            parts.extend(' | '.join(row) for row in b['rows'])
    return '\n'.join(parts)


def main():
    entries = read('.local-run/cr10-ocr/round2/baseline-private-queue.json')
    snapshot = read('.local-run/cr10-ocr/round2/baseline-snapshot.json')
    sources = read('.local-run/cr10-ocr/round2/baseline-sources.json')['sources']
    source_map = {(s['slug'], p['passageId']): p['sourceCrop'] for s in sources for p in s['passages']}
    current = {(r['slug'], p['id']): p for r in snapshot['versions'] if r['status'] == 'published' for p in r['payload']['passages']}
    groups = {'L': [r for r in entries if r['code'] == 'SOURCE_LOW_CONFIDENCE_TOKEN_REMAINS'],
              'N': [r for r in entries if r['code'] == 'NUMERIC_DIFFERENCE_FROM_PRIOR_OCR']}
    index = []
    font_path = pathlib.Path('C:/Windows/Fonts/arial.ttf')
    font = ImageFont.truetype(str(font_path), 19) if font_path.exists() else ImageFont.load_default()
    for prefix, rows in groups.items():
        for i, r in enumerate(rows):
            crop = source_map[(r['slug'], r['passageId'])]
            index.append({'reviewId': f'{prefix}{i:03}', **r, 'sourceCrop': crop,
                          'sourceCropSha256': hashlib.sha256((ROOT / crop).read_bytes()).hexdigest()})
        if prefix == 'L':
            continue
        for start in range(0, len(rows), 4):
            sheet = Image.new('RGB', (2200, 2500), 'white')
            draw = ImageDraw.Draw(sheet)
            for i, r in enumerate(rows[start:start + 4]):
                x, y = i % 2 * 1100, i // 2 * 1250
                draw.text((x + 5, y + 4), f"N{start+i:03} {r['slug']} / {r['passageId']}", font=font, fill='black')
                details = f"Prior OCR numeric delta: removed {r['removed']}; added {r['added']}"
                for line in textwrap.wrap(details, 100):
                    draw.text((x + 5, y + 30), line, font=font, fill='black')
                    y += 24
                im = Image.open(ROOT / source_map[(r['slug'], r['passageId'])]).convert('RGB')
                im.thumbnail((1080, 950))
                sheet.paste(im, (x + 5, y + 60))
                # Numeric context, not a full transcription, remains private.
                content = text(current[(r['slug'], r['passageId'])])
                contexts = [content[max(0, m.start()-35):m.end()+35].replace('\n', ' ') for m in re.finditer(r'\d+(?:[.:/-]\d+)*', content)]
                context = ' || '.join(contexts)
                cy = y + 65 + im.height
                for line in textwrap.wrap('Current: ' + context, 108):
                    if cy > (i // 2 + 1) * 1250 - 25:
                        break
                    draw.text((x + 5, cy), line, font=font, fill='black')
                    cy += 23
            sheet.save(WORK / f'numeric-source-review-{start//4+1}.jpg', quality=95)
    (WORK / 'review-index-private.json').write_text(json.dumps(index, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    sanitized = [{k: v for k, v in r.items() if k not in ['token', 'removed', 'added']} for r in index]
    (ROOT / 'artifacts/CR10/ocr-review-index.json').write_text(json.dumps({'entries': sanitized}, indent=2)+'\n', encoding='utf-8')
    print(json.dumps({'lowConfidence': len(groups['L']), 'numeric': len(groups['N']), 'indexed': len(index)}, indent=2))


if __name__ == '__main__':
    main()
