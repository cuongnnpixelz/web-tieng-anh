"""Build ignored visual review sheets; never put source pixels/text in artifacts."""
import json
import pathlib
from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[1]
PRIVATE = ROOT / '.local-run/cr10-ocr'


def main():
    queue = json.loads((PRIVATE / 'source-review-private.json').read_text(encoding='utf-8'))
    queue = [r for r in queue if r['code'] == 'SOURCE_LOW_CONFIDENCE_TOKEN_REMAINS']
    sources = json.loads((ROOT / 'artifacts/CR10/ocr-sources.json').read_text(encoding='utf-8'))['sources']
    crops = {(s['slug'], p['passageId']): p['sourceCrop'] for s in sources for p in s['passages']}
    for start in range(0, len(queue), 40):
        subset = queue[start:start + 40]
        sheet = Image.new('RGB', (1800, ((len(subset) + 3) // 4) * 130), '#eeeeee')
        draw = ImageDraw.Draw(sheet)
        for i, r in enumerate(subset):
            x, y = (i % 4) * 450, (i // 4) * 130
            draw.text((x + 4, y + 2), f"{start + i}: {r['slug'][4:]} / {r['passageId']}", fill='black')
            draw.text((x + 4, y + 18), f"Current token: {r['token']} / confidence {r['confidence']}", fill='black')
            image = Image.open(ROOT / crops[(r['slug'], r['passageId'])]).convert('RGB')
            bx, by, bw, bh = r['box']
            crop = image.crop((max(0, bx - 100), max(0, by - 12), min(image.width, bx + bw + 120), min(image.height, by + bh + 12)))
            crop.thumbnail((440, 88))
            sheet.paste(crop, (x + 4, y + 36))
        sheet.save(PRIVATE / f'low-confidence-review-{start // 40 + 1}.jpg', quality=94)
    print(f'Created {(len(queue) + 39) // 40} private source review sheets for {len(queue)} tokens.')


if __name__ == '__main__':
    main()
