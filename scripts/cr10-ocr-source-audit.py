"""Offline source prioritization. TSVs/old OCR are evidence aids, not ground truth.
Run with the workspace's Python 3.12; no OCR or network/provider invocation.
"""
import collections
import csv
import hashlib
import json
import pathlib
import re
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'artifacts/CR10'
PRIVATE = ROOT / '.local-run/cr10-ocr'


def read(file):
    return json.loads((ROOT / file).read_text(encoding='utf-8'))


def words(text):
    return re.findall(r"[\w]+(?:[.'’-][\w]+)*", unicodedata.normalize('NFC', text).lower())


def passage_text(passage):
    result = []
    for b in passage['blocks']:
        if b['kind'] == 'text':
            result.append(b['text'])
        elif b['kind'] == 'table':
            result.extend([b.get('caption', ''), *b['headers']])
            result.extend(cell for row in b['rows'] for cell in row)
    return '\n'.join(result)


def main():
    snapshot = read('.local-run/cr10-ocr/snapshot.json')
    manifest = read('artifacts/CR10/ocr-sources.json')
    current = {r['slug']: r for r in snapshot['versions'] if r['status'] == 'published'}
    counters = collections.Counter()
    queue, private, records, pdfs = [], [], [], []
    try:
        import pymupdf as fitz
    except ImportError:
        fitz = None
    for source in manifest['sources']:
        row = current[source['slug']]
        now = {p['id']: p for p in row['payload']['passages']}
        old_file = ROOT / '.local-run/text-all/drafts' / (source['slug'] + '.json')
        old = {p['id']: p for p in json.loads(old_file.read_text(encoding='utf-8'))['passages']} if old_file.exists() else {}
        if source['pdf']:
            file = ROOT / source['pdf']
            entry = {'slug': source['slug'], 'file': source['pdf'], 'sha256': hashlib.sha256(file.read_bytes()).hexdigest()}
            if fitz:
                with fitz.open(file) as document:
                    entry['pages'] = len(document)
                    # Counts only; PDF text is never exported.
                    entry['pagesWithExtractableText'] = sum(bool(p.get_text().strip()) for p in document)
            pdfs.append(entry)
        for passage in source['passages']:
            pid = passage['passageId']
            text = passage_text(now[pid])
            tokens = set(words(text))
            best = {}
            files_read = 0
            for file in passage['tsv']:
                with (ROOT / file).open(encoding='utf-8', newline='') as handle:
                    for t in csv.DictReader(handle, delimiter='\t', quoting=csv.QUOTE_NONE):
                        if t.get('level') != '5' or not t.get('text', '').strip():
                            continue
                        counters['tsvWordObservations'] += 1
                        token = t['text'].strip('.,;:!?()[]{}<>"“”').lower()
                        confidence = float(t['conf'])
                        if token not in best or confidence > best[token]['confidence']:
                            best[token] = {'confidence': confidence, 'file': file, 'box': [int(t[k]) for k in ['left', 'top', 'width', 'height']]}
                files_read += 1
            low = [(t, meta) for t, meta in best.items() if t in tokens and len(t) >= 4 and re.search('[a-z0-9]', t) and 0 <= meta['confidence'] < 60]
            for token, meta in low:
                item = {'slug': source['slug'], 'versionId': row['version_id'], 'passageId': pid,
                        'code': 'SOURCE_LOW_CONFIDENCE_TOKEN_REMAINS', 'severity': 'source_review',
                        'confidence': round(meta['confidence'], 2), 'tsv': meta['file'], 'box': meta['box']}
                queue.append(item)
                private.append({**item, 'token': token})
            comparison = None
            if pid in old:
                a, b = collections.Counter(words(passage_text(old[pid]))), collections.Counter(words(text))
                removed, added = a - b, b - a
                # Keep numeric-bearing tokens separate: dates, values and insertion
                # markers deserve source review. Changed OCR isn't a confirmed error.
                removed_numeric = {t: n for t, n in removed.items() if re.search(r'\d', t)}
                added_numeric = {t: n for t, n in added.items() if re.search(r'\d', t)}
                comparison = {'baseline': str(old_file.relative_to(ROOT)).replace('\\', '/'),
                              'removedTokens': sum(removed.values()), 'addedTokens': sum(added.values()),
                              'removedNumericTokens': sum(removed_numeric.values()), 'addedNumericTokens': sum(added_numeric.values())}
                if removed_numeric or added_numeric:
                    item = {'slug': source['slug'], 'versionId': row['version_id'], 'passageId': pid,
                            'code': 'NUMERIC_DIFFERENCE_FROM_PRIOR_OCR', 'severity': 'source_review', **comparison}
                    queue.append(item)
                    private.append({**item, 'removed': removed_numeric, 'added': added_numeric})
            records.append({'slug': source['slug'], 'passageId': pid, 'tsvFilesRead': files_read,
                            'bestConfidenceBelow60StillPresent': len(low), 'priorOcrComparison': comparison})
            counters['passagesVisited'] += 1
            counters['tsvFilesRead'] += files_read
            counters['passagesComparedToPriorOcr'] += comparison is not None
    queue.sort(key=lambda q: (q['slug'], q['passageId'], q['code'], q.get('confidence', -1), q.get('box', [])))
    counts = collections.Counter(q['code'] for q in queue)
    report = {'catalogFingerprint': manifest['catalogFingerprint'], 'counters': dict(counters),
              'reviewCounts': dict(counts), 'pdfReaderAvailable': fitz is not None, 'pdfs': pdfs, 'passages': records,
              'limits': 'Prior OCR and confidence can identify review priorities only. Differences do not authorize text changes; require visual source confirmation.'}
    (OUT / 'ocr-source-checks.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
    (OUT / 'ocr-source-review-queue.json').write_text(json.dumps({'catalogFingerprint': manifest['catalogFingerprint'], 'queue': queue}, indent=2) + '\n', encoding='utf-8')
    (PRIVATE / 'source-review-private.json').write_text(json.dumps(private, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'counters': dict(counters), 'reviewCounts': dict(counts), 'pdfsInspected': len(pdfs), 'pdfReaderAvailable': fitz is not None}, indent=2))


if __name__ == '__main__':
    main()
