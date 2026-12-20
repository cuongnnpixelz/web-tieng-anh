#!/usr/bin/env python3
"""Offline PDF -> Reading Import JSON + Hybrid OCR Overlay pipeline (CR10.2)."""

from __future__ import annotations

import argparse
import csv
import hashlib
import importlib.util
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pymupdf  # PyMuPDF >= 2.x

DEFAULT_TESSERACT = r"C:\Program Files\Tesseract-OCR\tesseract.exe"
VALID_ID_RE = re.compile(r"[^A-Za-z0-9_-]+")
CONTROL_CHARS_RE = re.compile(r"[\u0000-\u0008\u000b\u000c\u000e-\u001f]")


def sanitize_id(raw: str, prefix: str = "id") -> str:
    cleaned = VALID_ID_RE.sub("-", raw.strip()).strip("-_")
    if not cleaned or not cleaned[0].isalnum():
        cleaned = f"{prefix}-{cleaned}" if cleaned else prefix
    return cleaned[:64]


def sanitize_slug(raw: str) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    return (cleaned or "pdf-import")[:80]


def sanitize_text(raw: str) -> str:
    # Strip ASCII control characters and unsafe HTML-like tags so import UNSAFE_TEXT passes cleanly.
    text = CONTROL_CHARS_RE.sub("", raw)
    text = re.sub(r"<\s*/?\s*([a-z][^<>]*)>", r"[\1]", text, flags=re.IGNORECASE)
    return text.strip()


def resolve_tesseract_exe() -> str | None:
    env_exe = os.environ.get("TESSERACT_EXE")
    if env_exe and Path(env_exe).is_file():
        return env_exe
    found = shutil.which("tesseract")
    if found:
        return found
    if Path(DEFAULT_TESSERACT).is_file():
        return DEFAULT_TESSERACT
    return None


def has_paddleocr() -> bool:
    return importlib.util.find_spec("paddleocr") is not None


def has_ocrmypdf() -> bool:
    return importlib.util.find_spec("ocrmypdf") is not None or shutil.which("ocrmypdf") is not None


_PADDLE_OCR_INSTANCE: Any = None


def _get_paddleocr_engine() -> Any:
    global _PADDLE_OCR_INSTANCE
    if _PADDLE_OCR_INSTANCE is not None:
        return _PADDLE_OCR_INSTANCE
    os.environ.setdefault("DISABLE_MODEL_SOURCE_CHECK", "True")
    from paddleocr import PaddleOCR  # type: ignore

    try:
        _PADDLE_OCR_INSTANCE = PaddleOCR(
            lang="en",
            use_doc_orientation_classify=False,
            use_doc_unwarping=False,
            use_textline_orientation=False,
        )
    except TypeError:
        _PADDLE_OCR_INSTANCE = PaddleOCR(use_angle_cls=False, lang="en", show_log=False)
    return _PADDLE_OCR_INSTANCE


def run_paddleocr_ocr(image_bytes: bytes, page_num: int) -> tuple[list[dict[str, Any]], int, int]:
    from PIL import Image

    with Image.open(io.BytesIO(image_bytes)) as img:
        width, height = img.size
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            img.save(tmp_path, format="PNG")
            engine = _get_paddleocr_engine()
            positioned_spans: list[tuple[tuple[float, float, float, float], dict[str, Any]]] = []

            if hasattr(engine, "predict"):
                results = engine.predict(tmp_path)
                for res in results or []:
                    data = res.json if hasattr(res, "json") and isinstance(res.json, dict) else (
                        res if isinstance(res, dict) else {}
                    )
                    payload = data.get("res", data) if isinstance(data, dict) else {}
                    texts = payload.get("rec_texts") or []
                    scores = payload.get("rec_scores") or []
                    polys = payload.get("rec_polys") or payload.get("dt_polys") or []
                    for text_raw, score_raw, poly in zip(texts, scores, polys):
                        text = sanitize_text(str(text_raw or ""))
                        conf = float(score_raw or 0.0)
                        if not text or conf < 0.25:
                            continue
                        xs = [float(pt[0]) for pt in poly]
                        ys = [float(pt[1]) for pt in poly]
                        if not xs or not ys:
                            continue
                        bbox = (min(xs), min(ys), max(xs), max(ys))
                        positioned_spans.append(
                            (
                                bbox,
                                {
                                    "text": text[:1000],
                                    "confidence": round(max(0.0, min(1.0, conf)), 3),
                                    "bboxPct": normalize_bbox_pct(bbox, float(width), float(height)),
                                },
                            )
                        )
            else:
                raw = engine.ocr(tmp_path, cls=False) or []
                for page_lines in raw:
                    for item in page_lines or []:
                        if not isinstance(item, (list, tuple)) or len(item) < 2:
                            continue
                        poly, text_info = item[0], item[1]
                        if not isinstance(text_info, (list, tuple)) or len(text_info) < 2:
                            continue
                        text = sanitize_text(str(text_info[0] or ""))
                        conf = float(text_info[1] or 0.0)
                        if not text or conf < 0.25:
                            continue
                        xs = [float(pt[0]) for pt in poly]
                        ys = [float(pt[1]) for pt in poly]
                        if not xs or not ys:
                            continue
                        bbox = (min(xs), min(ys), max(xs), max(ys))
                        positioned_spans.append(
                            (
                                bbox,
                                {
                                    "text": text[:1000],
                                    "confidence": round(max(0.0, min(1.0, conf)), 3),
                                    "bboxPct": normalize_bbox_pct(bbox, float(width), float(height)),
                                },
                            )
                        )
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

    ordered_spans = xy_cut_sort_blocks(positioned_spans, float(width))
    spans = [
        {"id": f"s{page_num}_{idx}", **entry[1]}
        for idx, entry in enumerate(ordered_spans, start=1)
    ]
    return spans, width, height


def run_ocr_spans(
    image_bytes: bytes, page_num: int, ocr_engine: str = "auto"
) -> tuple[list[dict[str, Any]], int, int, str]:
    if ocr_engine in ("auto", "paddleocr") and has_paddleocr():
        try:
            spans, width, height = run_paddleocr_ocr(image_bytes, page_num)
            if spans:
                return spans, width, height, "paddleocr"
        except Exception:
            if ocr_engine == "paddleocr":
                raise
    spans, width, height = run_tesseract_tsv(image_bytes, page_num)
    return spans, width, height, "tesseract"


def run_ocrmypdf_sandwich(input_pdf: Path, output_pdf: Path) -> bool:
    if not has_ocrmypdf():
        return False
    output_pdf.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run(
        [
            sys.executable,
            "-m",
            "ocrmypdf",
            "--skip-text",
            "--deskew",
            "--optimize",
            "1",
            str(input_pdf),
            str(output_pdf),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    return proc.returncode == 0 and output_pdf.is_file()


@dataclass
class PageClassification:
    page_number: int
    page_type: str  # "native_digital" | "hybrid_sandwich" | "scanned_image"
    char_count: int
    image_area_ratio: float
    has_invisible_text: bool


def classify_pdf_page(page: pymupdf.Page, page_number: int) -> PageClassification:
    rect = page.rect
    page_area = max(rect.width * rect.height, 1.0)
    raw_dict = page.get_text("rawdict")

    char_count = 0
    has_invisible_text = False
    image_area = 0.0

    for block in raw_dict.get("blocks", []):
        btype = block.get("type")
        if btype == 0:  # text
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    flags = span.get("flags", 0)
                    # PyMuPDF text span flags / opacity or Tr=3 invisible OCR glyph check
                    if span.get("alpha", 255) == 0:
                        has_invisible_text = True
                    for ch in span.get("chars", []):
                        c = ch.get("c", "")
                        if c and not c.isspace():
                            char_count += 1
        elif btype == 1:  # image
            bbox = block.get("bbox", (0, 0, 0, 0))
            w = max(0.0, bbox[2] - bbox[0])
            h = max(0.0, bbox[3] - bbox[1])
            image_area += min(page_area, w * h)

    # Also detect PDF invisible text rendering mode ("3 Tr") in content stream if present.
    if not has_invisible_text and char_count > 0:
        try:
            xrefs = page.get_contents()
            for xref in xrefs:
                stream = page.parent.xref_stream(xref)
                if stream and (b" 3 Tr" in stream or b"\n3 Tr" in stream or b"\r3 Tr" in stream):
                    has_invisible_text = True
                    break
        except Exception:
            pass

    image_area_ratio = min(1.0, image_area / page_area)
    if char_count < 40 and (image_area_ratio >= 0.05 or char_count == 0):
        page_type = "scanned_image"
    elif has_invisible_text or image_area_ratio >= 0.72:
        page_type = "hybrid_sandwich"
    else:
        page_type = "native_digital"

    return PageClassification(
        page_number=page_number,
        page_type=page_type,
        char_count=char_count,
        image_area_ratio=round(image_area_ratio, 4),
        has_invisible_text=has_invisible_text,
    )


def xy_cut_sort_blocks(
    items: list[tuple[tuple[float, float, float, float], Any]],
    page_width: float,
    column_gap_ratio: float = 0.04,
) -> list[tuple[tuple[float, float, float, float], Any]]:
    """Recursive vertical XY-cut to preserve multi-column TOEIC Double/Triple Passage reading order."""
    if len(items) <= 1:
        return items

    # Project x-intervals to see if a clean vertical gutter splits items into left/right columns.
    mid_gap = page_width * column_gap_ratio
    sorted_by_x0 = sorted(items, key=lambda entry: entry[0][0])
    max_x1 = sorted_by_x0[0][0][2]
    split_x: float | None = None
    for idx in range(1, len(sorted_by_x0)):
        x0 = sorted_by_x0[idx][0][0]
        if x0 - max_x1 >= mid_gap:
            # Verify both left and right sides actually carry substantive width
            left = [it for it in items if it[0][2] <= x0]
            right = [it for it in items if it[0][0] >= x0]
            if left and right:
                split_x = x0
                break
        max_x1 = max(max_x1, sorted_by_x0[idx][0][2])

    if split_x is not None:
        left = [it for it in items if it[0][2] <= split_x]
        right = [it for it in items if it[0][0] >= split_x]
        return xy_cut_sort_blocks(left, page_width, column_gap_ratio) + xy_cut_sort_blocks(
            right, page_width, column_gap_ratio
        )

    return sorted(items, key=lambda entry: (round(entry[0][1], 1), round(entry[0][0], 1)))


def bbox_intersects(a: tuple[float, float, float, float], b: tuple[float, float, float, float]) -> bool:
    return not (a[2] <= b[0] or a[0] >= b[2] or a[3] <= b[1] or a[1] >= b[3])


def normalize_bbox_pct(
    bbox: tuple[float, float, float, float], width: float, height: float
) -> dict[str, float]:
    x0, y0, x1, y1 = bbox
    x = max(0.0, min(99.5, (x0 / max(width, 1.0)) * 100.0))
    y = max(0.0, min(99.5, (y0 / max(height, 1.0)) * 100.0))
    w = max(0.2, min(100.0 - x, ((x1 - x0) / max(width, 1.0)) * 100.0))
    h = max(0.2, min(100.0 - y, ((y1 - y0) / max(height, 1.0)) * 100.0))
    return {
        "x": round(x, 3),
        "y": round(y, 3),
        "w": round(w, 3),
        "h": round(h, 3),
    }


def run_tesseract_tsv(image_bytes: bytes, page_num: int) -> tuple[list[dict[str, Any]], int, int]:
    from PIL import Image

    exe = resolve_tesseract_exe()
    with Image.open(io.BytesIO(image_bytes)) as img:
        width, height = img.size
        if not exe:
            return [], width, height
        with tempfile.NamedTemporaryFile(suffix=".png", delete=False) as tmp:
            tmp_path = tmp.name
        try:
            img.save(tmp_path, format="PNG")
            proc = subprocess.run(
                [exe, tmp_path, "stdout", "--psm", "6", "tsv"],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                check=False,
            )
            if proc.returncode != 0 or not proc.stdout.strip():
                return [], width, height
        finally:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass

    lines_map: dict[tuple[int, int, int], list[dict[str, Any]]] = {}
    reader = csv.DictReader(io.StringIO(proc.stdout), delimiter="\t")
    for row in reader:
        text = sanitize_text(row.get("text") or "")
        if not text:
            continue
        try:
            conf = float(row.get("conf") or -1)
            left = float(row.get("left") or 0)
            top = float(row.get("top") or 0)
            w = float(row.get("width") or 0)
            h = float(row.get("height") or 0)
            block_num = int(row.get("block_num") or 0)
            par_num = int(row.get("par_num") or 0)
            line_num = int(row.get("line_num") or 0)
        except ValueError:
            continue
        if conf < 25 or w <= 0 or h <= 0:
            continue
        key = (block_num, par_num, line_num)
        lines_map.setdefault(key, []).append(
            {"text": text, "conf": conf, "x0": left, "y0": top, "x1": left + w, "y1": top + h}
        )

    positioned_spans: list[tuple[tuple[float, float, float, float], dict[str, Any]]] = []
    for _key, words in sorted(lines_map.items()):
        words_sorted = sorted(words, key=lambda it: it["x0"])
        joined = sanitize_text(" ".join(w["text"] for w in words_sorted))
        if not joined:
            continue
        avg_conf = sum(w["conf"] for w in words_sorted) / len(words_sorted)
        bbox = (
            min(w["x0"] for w in words_sorted),
            min(w["y0"] for w in words_sorted),
            max(w["x1"] for w in words_sorted),
            max(w["y1"] for w in words_sorted),
        )
        positioned_spans.append(
            (
                bbox,
                {
                    "text": joined[:1000],
                    "confidence": round(max(0.0, min(1.0, avg_conf / 100.0)), 3),
                    "bboxPct": normalize_bbox_pct(bbox, float(width), float(height)),
                },
            )
        )
    ordered_spans = xy_cut_sort_blocks(positioned_spans, float(width))
    spans = [
        {"id": f"s{page_num}_{idx}", **entry[1]}
        for idx, entry in enumerate(ordered_spans, start=1)
    ]
    return spans, width, height


def register_png_asset(
    png_bytes: bytes,
    asset_name: str,
    media_dir: Path,
    media_list: list[dict[str, Any]],
) -> str:
    media_dir.mkdir(parents=True, exist_ok=True)
    digest = hashlib.sha256(png_bytes).hexdigest()
    upload_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"cr10.2-media:{digest}"))
    media_id = sanitize_id(asset_name, "m")
    file_path = media_dir / f"{media_id}.png"
    file_path.write_bytes(png_bytes)
    media_list.append(
        {
            "id": media_id,
            "uploadId": upload_id,
            "sha256": digest,
            "fileName": file_path.name,
        }
    )
    return media_id


def infer_passage_kind(text: str) -> str:
    low = text.lower()
    if ("from:" in low and "subject:" in low) or ("to:" in low and "date:" in low and "from:" in low):
        return "email"
    if len(re.findall(r"\b\d{1,2}:\d{2}\s*(?:a\.?m\.?|p\.?m\.?)\b", low)) >= 2:
        return "chat"
    if "invoice" in low or "receipt" in low or "subtotal" in low:
        return "invoice"
    if "schedule" in low or "itinerary" in low:
        return "schedule"
    if "notice" in low or "attention:" in low:
        return "notice"
    return "article"


KV_META_LINE_RE = re.compile(
    r"^(To|From|Date|Sent|Subject|Cc|Bcc|Re|Attn|Attention|Location|Time|Phone|Email|Website|Address|Order|Invoice)\s*:",
    re.IGNORECASE,
)


def is_meta_header_block(text: str) -> bool:
    lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    if len(lines) < 2:
        return False
    hits = sum(1 for ln in lines if KV_META_LINE_RE.match(ln))
    return hits >= 2 and hits / len(lines) >= 0.5


def extract_native_page_blocks(
    page: pymupdf.Page,
    page_num: int,
    media_dir: Path,
    media_list: list[dict[str, Any]],
    ocr_engine: str = "auto",
) -> list[dict[str, Any]]:
    positioned: list[tuple[tuple[float, float, float, float], dict[str, Any]]] = []
    table_rects: list[tuple[float, float, float, float]] = []

    try:
        tables = page.find_tables()
        for t_idx, table in enumerate(tables.tables, start=1):
            rows_raw = table.extract() or []
            cleaned_rows = [
                [sanitize_text(cell or "") for cell in row]
                for row in rows_raw
                if any((cell or "").strip() for cell in row)
            ]
            if len(cleaned_rows) < 2:
                continue
            max_w = max(len(r) for r in cleaned_rows)
            non_empty_cols = [
                c_idx
                for c_idx in range(max_w)
                if any(c_idx < len(r) and r[c_idx].strip() for r in cleaned_rows)
            ]
            if not non_empty_cols:
                continue
            pruned_rows = [
                [r[c_idx] if c_idx < len(r) else "" for c_idx in non_empty_cols]
                for r in cleaned_rows
            ]
            headers = [
                (cell or f"Col {i+1}")[:200]
                for i, cell in enumerate(pruned_rows[0][:12])
            ]
            width = len(headers)
            body_rows = [
                [(cell)[:300] for cell in (row + [""] * width)[:width]]
                for row in pruned_rows[1:81]
            ]
            tb = tuple(float(v) for v in table.bbox)
            table_rects.append(tb)
            positioned.append(
                (
                    tb,
                    {
                        "id": sanitize_id(f"p{page_num}_tbl{t_idx}"),
                        "kind": "table",
                        "headers": headers,
                        "rows": body_rows,
                    },
                )
            )
    except Exception:
        pass

    text_dict = page.get_text("dict")
    text_idx = 0
    img_idx = 0
    for block in text_dict.get("blocks", []):
        bbox = tuple(float(v) for v in block.get("bbox", (0, 0, 0, 0)))
        btype = block.get("type")
        if btype == 0:
            if any(bbox_intersects(bbox, tr) for tr in table_rects):
                continue
            lines_out: list[str] = []
            max_font = 0.0
            has_bold = False
            for line in block.get("lines", []):
                parts = []
                for span in line.get("spans", []):
                    stext = span.get("text", "")
                    if stext.strip():
                        parts.append(stext)
                        max_font = max(max_font, float(span.get("size", 0)))
                        if span.get("flags", 0) & 16:
                            has_bold = True
                joined_line = " ".join(parts).strip()
                if joined_line:
                    lines_out.append(joined_line)
            merged = sanitize_text("\n".join(lines_out))
            if not merged:
                continue
            text_idx += 1
            block_obj: dict[str, Any] = {
                "id": sanitize_id(f"p{page_num}_t{text_idx}"),
                "kind": "text",
                "text": merged,
            }
            if is_meta_header_block(merged):
                block_obj["role"] = "meta"
            elif max_font >= 14.5 or (has_bold and len(merged) <= 90 and "\n" not in merged):
                block_obj["role"] = "heading"
            positioned.append((bbox, block_obj))
        elif btype == 1:
            clip = pymupdf.Rect(bbox)
            if clip.width < 24 or clip.height < 24:
                continue
            img_idx += 1
            pix = page.get_pixmap(dpi=200, clip=clip)
            png_bytes = pix.tobytes("png")
            spans, sw, sh, used_engine = run_ocr_spans(
                png_bytes, page_num * 100 + img_idx, ocr_engine=ocr_engine
            )
            media_id = register_png_asset(
                png_bytes, f"m_p{page_num}_img{img_idx}", media_dir, media_list
            )
            img_block: dict[str, Any] = {
                "id": sanitize_id(f"p{page_num}_img{img_idx}"),
                "kind": "image",
                "mediaId": media_id,
                "alt": f"Extracted figure {img_idx} on page {page_num}",
            }
            if spans:
                img_block["ocrOverlay"] = {
                    "sourceWidth": sw,
                    "sourceHeight": sh,
                    "engine": used_engine,
                    "spans": spans,
                }
            positioned.append((bbox, img_block))

    ordered = xy_cut_sort_blocks(positioned, float(page.rect.width))
    return [entry[1] for entry in ordered]


def extract_ocr_page_blocks(
    page: pymupdf.Page,
    page_num: int,
    page_type: str,
    media_dir: Path,
    media_list: list[dict[str, Any]],
    ocr_engine: str = "auto",
) -> tuple[list[dict[str, Any]], str]:
    pix = page.get_pixmap(dpi=200)
    png_bytes = pix.tobytes("png")
    width, height = pix.width, pix.height
    spans: list[dict[str, Any]] = []
    engine = "tesseract"

    if page_type == "hybrid_sandwich":
        # Prefer verified vector/OCR word layer from PDF first; fall back to Tesseract if empty.
        words = page.get_text("words")
        if words:
            engine = "pdf-sandwich"
            lines_map: dict[tuple[int, int], list[tuple[float, float, float, float, str]]] = {}
            for w in words:
                x0, y0, x1, y1, word_txt, block_no, line_no, _ = w
                cleaned = sanitize_text(str(word_txt))
                if not cleaned:
                    continue
                lines_map.setdefault((int(block_no), int(line_no)), []).append(
                    (float(x0), float(y0), float(x1), float(y1), cleaned)
                )
            pw = max(float(page.rect.width), 1.0)
            ph = max(float(page.rect.height), 1.0)
            for idx, (_k, wlist) in enumerate(sorted(lines_map.items()), start=1):
                wlist.sort(key=lambda item: item[0])
                line_text = sanitize_text(" ".join(item[4] for item in wlist))
                if not line_text:
                    continue
                bbox = (
                    min(item[0] for item in wlist),
                    min(item[1] for item in wlist),
                    max(item[2] for item in wlist),
                    max(item[3] for item in wlist),
                )
                spans.append(
                    {
                        "id": f"s{page_num}_{idx}",
                        "text": line_text[:1000],
                        "bboxPct": normalize_bbox_pct(bbox, pw, ph),
                    }
                )

    if not spans:
        spans, width, height, engine = run_ocr_spans(
            png_bytes, page_num, ocr_engine=ocr_engine
        )

    media_id = register_png_asset(png_bytes, f"m_p{page_num}_scan", media_dir, media_list)
    img_block: dict[str, Any] = {
        "id": sanitize_id(f"p{page_num}_scan"),
        "kind": "image",
        "mediaId": media_id,
        "alt": f"Scanned page {page_num}",
    }
    if spans:
        img_block["ocrOverlay"] = {
            "sourceWidth": width,
            "sourceHeight": height,
            "engine": engine,
            "spans": spans,
        }
    return [img_block], engine


def convert_pdf_to_package(
    pdf_path: Path,
    out_dir: Path,
    *,
    title: str | None = None,
    slug: str | None = None,
    kind: str = "practice_set",
    is_demo: bool = True,
    classify_only: bool = False,
    ocr_engine: str = "auto",
    sandwich_out: Path | None = None,
) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    media_dir = out_dir / "media"

    working_pdf = pdf_path
    sandwich_created = False
    if sandwich_out is not None and not classify_only:
        sandwich_created = run_ocrmypdf_sandwich(pdf_path, sandwich_out)
        if sandwich_created:
            working_pdf = sandwich_out

    doc = pymupdf.open(str(working_pdf))
    classifications: list[PageClassification] = []
    passages: list[dict[str, Any]] = []
    groups: list[dict[str, Any]] = []
    questions: list[dict[str, Any]] = []
    media_entries: list[dict[str, Any]] = []
    page_reports: list[dict[str, Any]] = []

    for idx, page in enumerate(doc, start=1):
        cls = classify_pdf_page(page, idx)
        classifications.append(cls)
        if classify_only:
            page_reports.append(
                {
                    "page": cls.page_number,
                    "pageType": cls.page_type,
                    "charCount": cls.char_count,
                    "imageAreaRatio": cls.image_area_ratio,
                    "hasInvisibleText": cls.has_invisible_text,
                }
            )
            continue

        if cls.page_type == "native_digital":
            blocks = extract_native_page_blocks(
                page, idx, media_dir, media_entries, ocr_engine=ocr_engine
            )
            engine = "pymupdf"
        else:
            blocks, engine = extract_ocr_page_blocks(
                page, idx, cls.page_type, media_dir, media_entries, ocr_engine=ocr_engine
            )

        if not blocks:
            blocks = [
                {
                    "id": f"p{idx}_empty",
                    "kind": "text",
                    "text": f"Page {idx} contained no extractable text.",
                }
            ]

        group_id = f"g{idx}"
        passage_id = f"p{idx}"
        joined_preview = " ".join(
            b.get("text", "")
            for b in blocks
            if b.get("kind") == "text"
        )
        groups.append({"id": group_id, "part": 7, "order": idx})
        passages.append(
            {
                "id": passage_id,
                "groupId": group_id,
                "order": 1,
                "kind": infer_passage_kind(joined_preview),
                "title": f"Page {idx}",
                "blocks": blocks,
            }
        )
        questions.append(
            {
                "id": f"q{idx}",
                "part": 7,
                "groupId": group_id,
                "ordinal": idx,
                "prompt": f"DEMO scaffold question for page {idx} (replace during review).",
                "options": [
                    {"ordinal": 1, "body": "Option A"},
                    {"ordinal": 2, "body": "Option B"},
                    {"ordinal": 3, "body": "Option C"},
                    {"ordinal": 4, "body": "Option D"},
                ],
                "correctOption": 1,
            }
        )
        ocr_spans_count = sum(
            len(b.get("ocrOverlay", {}).get("spans", []))
            for b in blocks
            if b.get("kind") == "image"
        )
        page_reports.append(
            {
                "page": cls.page_number,
                "pageType": cls.page_type,
                "charCount": cls.char_count,
                "imageAreaRatio": cls.image_area_ratio,
                "hasInvisibleText": cls.has_invisible_text,
                "engine": engine,
                "blockCount": len(blocks),
                "ocrSpanCount": ocr_spans_count,
            }
        )

    doc.close()

    stem_slug = sanitize_slug(slug or pdf_path.stem)
    if classify_only:
        report = {
            "sourcePdf": str(pdf_path),
            "pageCount": len(classifications),
            "pages": page_reports,
        }
        (out_dir / f"{stem_slug}.report.json").write_text(
            json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        return report

    package_media = [
        {"id": m["id"], "uploadId": m["uploadId"], "sha256": m["sha256"]}
        for m in media_entries
    ]
    package = {
        "schemaVersion": 1,
        "test": {
            "title": sanitize_text(title or f"DEMO — {pdf_path.stem}")[:200],
            "slug": stem_slug,
            "kind": kind,
            "accessTier": "public",
            "isDemo": is_demo,
        },
        "groups": groups,
        "passages": passages,
        "questions": questions,
        "media": package_media,
        "miniPresets": [],
    }
    pkg_path = out_dir / f"{stem_slug}.reading-import.json"
    pkg_path.write_text(
        json.dumps(package, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    report = {
        "sourcePdf": str(pdf_path),
        "sandwichPdf": str(sandwich_out) if sandwich_created and sandwich_out else None,
        "availableEngines": {
            "pymupdf": True,
            "paddleocr": has_paddleocr(),
            "ocrmypdf": has_ocrmypdf(),
            "tesseract": bool(resolve_tesseract_exe()),
        },
        "packagePath": str(pkg_path),
        "pageCount": len(classifications),
        "mediaFiles": [
            {"id": m["id"], "file": m["fileName"], "uploadId": m["uploadId"], "sha256": m["sha256"]}
            for m in media_entries
        ],
        "pages": page_reports,
    }
    (out_dir / f"{stem_slug}.report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return report


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Convert a TOEIC Reading PDF into CR10.2 Canonical JSON v1.")
    parser.add_argument("pdf", type=Path, help="Path to input PDF")
    parser.add_argument("--out", type=Path, required=True, help="Output directory for JSON, report, and media/")
    parser.add_argument("--title", type=str, default=None, help="Package test.title")
    parser.add_argument("--slug", type=str, default=None, help="Package test.slug")
    parser.add_argument("--kind", choices=["full_reading", "practice_set"], default="practice_set")
    parser.add_argument("--ocr-engine", choices=["auto", "paddleocr", "tesseract"], default="auto")
    parser.add_argument("--sandwich-out", type=Path, default=None, help="Optional OCRmyPDF sandwich output path")
    parser.add_argument("--classify-only", action="store_true", help="Only classify pages without generating package")
    args = parser.parse_args(argv)

    if not args.pdf.is_file():
        print(f"Input PDF not found: {args.pdf}", file=sys.stderr)
        return 2

    report = convert_pdf_to_package(
        args.pdf,
        args.out,
        title=args.title,
        slug=args.slug,
        kind=args.kind,
        classify_only=args.classify_only,
        ocr_engine=args.ocr_engine,
        sandwich_out=args.sandwich_out,
    )
    print(json.dumps(report, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
