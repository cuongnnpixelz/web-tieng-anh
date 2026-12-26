#!/usr/bin/env python3
"""Reconstruct Part 7 paragraph blocks from Tesseract TSV vertical/horizontal geometry.

Reads existing published passage text (preserving 100% of non-whitespace characters)
and splits flat body blocks into structured blocks (heading, subheading, body, list,
signature) using visual line geometry from the passage's .v3.tsv file.
"""

from __future__ import annotations

import csv
import difflib
import json
import os
import re
import statistics
import sys
from pathlib import Path

WORD_RE = re.compile(r"\S+")
NORM_RE = re.compile(r"[^a-z0-9]+")
BULLET_RE = re.compile(r"^(?:[•▪●○◦·*]|\-(?!\s*\[\d+\]))\s+")
SIGNATURE_OPEN_RE = re.compile(
    r"^(sincerely|best regards|kind regards|warm regards|regards|thank you|thanks|yours truly|respectfully|cordially|warmly|management,|human resources|customer service)",
    re.IGNORECASE,
)
EMAIL_HEADER_RE = re.compile(r"^(to|from|date|subject|sent|cc|bcc)\s*:", re.IGNORECASE)
DATELINE_RE = re.compile(r"^[A-Z][A-Z\s.,'-]{2,30}\(\d{1,2}\s+[A-Z][a-z]+|\([A-Z][a-z]+\s+\d{1,2}\)\s*[—–-]")


def norm_token(tok: str) -> str:
    return NORM_RE.sub("", tok.lower())


def parse_tsv_lines(tsv_path: str) -> tuple[list[dict], int, int]:
    """Parse a Tesseract TSV into visually grouped horizontal lines."""
    words = []
    page_w, page_h = 0, 0
    with open(tsv_path, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f, delimiter="\t")
        for row in reader:
            try:
                level = int(row["level"])
                left = int(row["left"])
                top = int(row["top"])
                width = int(row["width"])
                height = int(row["height"])
                conf = float(row["conf"])
            except (KeyError, ValueError, TypeError):
                continue
            if level == 1:
                page_w = max(page_w, width)
                page_h = max(page_h, height)
                continue
            if level != 5:
                continue
            text = (row.get("text") or "").strip()
            if not text or width < 3 or height < 6:
                continue
            # Filter huge border artifacts (full-box lines misread as '|' or '_')
            if height > 140 or (width > page_w * 0.85 and len(text) <= 3):
                continue
            if conf < 0:
                continue
            words.append(
                {
                    "text": text,
                    "left": left,
                    "top": top,
                    "right": left + width,
                    "bottom": top + height,
                    "width": width,
                    "height": height,
                    "conf": conf,
                    "block": int(row["block_num"]),
                    "par": int(row["par_num"]),
                    "line": int(row["line_num"]),
                }
            )
    if not words:
        return [], page_w, page_h

    # Sort words by top then left, and group into visual lines by vertical overlap
    words.sort(key=lambda w: (w["top"], w["left"]))
    lines: list[dict] = []
    for w in words:
        placed = False
        for ln in reversed(lines[-6:]):
            # Check vertical overlap or close vertical center
            v_overlap = min(ln["bottom"], w["bottom"]) - max(ln["top"], w["top"])
            min_h = max(1, min(ln["height"], w["height"]))
            center_diff = abs((ln["top"] + ln["bottom"]) / 2 - (w["top"] + w["bottom"]) / 2)
            if v_overlap >= 0.4 * min_h or center_diff <= 0.45 * min_h:
                ln["words"].append(w)
                ln["left"] = min(ln["left"], w["left"])
                ln["right"] = max(ln["right"], w["right"])
                ln["top"] = min(ln["top"], w["top"])
                ln["bottom"] = max(ln["bottom"], w["bottom"])
                ln["height"] = ln["bottom"] - ln["top"]
                placed = True
                break
        if not placed:
            lines.append(
                {
                    "left": w["left"],
                    "right": w["right"],
                    "top": w["top"],
                    "bottom": w["bottom"],
                    "height": w["height"],
                    "words": [w],
                }
            )

    lines.sort(key=lambda ln: ln["top"])
    for ln in lines:
        ln["words"].sort(key=lambda w: w["left"])
        ln["width"] = ln["right"] - ln["left"]
        ln["text"] = " ".join(w["text"] for w in ln["words"])
    return lines, page_w, page_h


def segment_lines_into_paragraphs(lines: list[dict]) -> list[dict]:
    """Group visual lines into paragraphs using vertical gaps, centering, bullets, and indents."""
    if not lines:
        return []

    heights = [ln["height"] for ln in lines if 10 <= ln["height"] <= 80]
    med_h = statistics.median(heights) if heights else 28.0

    # Compute inter-line vertical gaps (top_i - bottom_{i-1}) and pitches (top_i - top_{i-1})
    pitches = []
    gaps = []
    for i in range(1, len(lines)):
        pitch = lines[i]["top"] - lines[i - 1]["top"]
        gap = lines[i]["top"] - lines[i - 1]["bottom"]
        if 0 < pitch < med_h * 4:
            pitches.append(pitch)
        if -med_h * 0.3 <= gap < med_h * 4:
            gaps.append(gap)

    # Normal single-spaced pitch is around the 35th percentile of pitches
    if pitches:
        sp = sorted(pitches)
        normal_pitch = sp[max(0, int(len(sp) * 0.35))]
    else:
        normal_pitch = med_h * 1.35

    if gaps:
        sg = sorted(gaps)
        normal_gap = sg[max(0, int(len(sg) * 0.35))]
    else:
        normal_gap = med_h * 0.35

    # Content horizontal bounds (excluding single-word/centered outliers)
    wide_lines = [ln for ln in lines if len(ln["words"]) >= 4]
    ref_lines = wide_lines if len(wide_lines) >= 2 else lines
    content_left = min(ln["left"] for ln in ref_lines)
    content_right = max(ln["right"] for ln in ref_lines)
    content_w = max(1, content_right - content_left)
    content_center = (content_left + content_right) / 2

    def is_centered(ln: dict) -> bool:
        ln_center = (ln["left"] + ln["right"]) / 2
        return (
            ln["width"] < content_w * 0.86
            and abs(ln_center - content_center) < content_w * 0.08
            and (ln["left"] - content_left) > content_w * 0.05
        )

    def is_bullet(ln: dict) -> bool:
        return bool(BULLET_RE.match(ln["text"].strip()))

    paragraphs: list[dict] = []
    current = {"lines": [lines[0]], "centered": is_centered(lines[0]), "bullet": is_bullet(lines[0])}

    for i in range(1, len(lines)):
        prev = lines[i - 1]
        cur = lines[i]
        pitch = cur["top"] - prev["top"]
        gap = cur["top"] - prev["bottom"]
        cur_centered = is_centered(cur)
        cur_bullet = is_bullet(cur)

        # Paragraph break conditions:
        # 1. Clear vertical blank-line gap (pitch > 1.32 * normal_pitch OR gap > max(normal_gap + 0.45*med_h, 0.72*med_h))
        big_gap = pitch > normal_pitch * 1.32 or gap > max(normal_gap + med_h * 0.45, med_h * 0.72)
        # 2. Transition between centered heading and normal body, or two separate centered lines
        center_change = cur_centered != current["centered"] or (cur_centered and current["centered"] and len(current["lines"]) >= 1)
        # 3. Bullet list boundary
        bullet_change = cur_bullet or (current["bullet"] and not cur_bullet and (cur["left"] - content_left) < med_h * 0.9)
        # 4. Indented first line of a new paragraph (when previous line ended a sentence)
        prev_short_or_end = prev["text"].rstrip().endswith((".", "!", "?", "”", '"')) or (content_right - prev["right"]) > content_w * 0.22
        first_line_indent = (
            not cur_centered
            and not cur_bullet
            and not current["bullet"]
            and (cur["left"] - content_left) > med_h * 1.1
            and (cur["left"] - prev["left"]) > med_h * 0.8
            and prev_short_or_end
        )

        if big_gap or center_change or bullet_change or first_line_indent:
            paragraphs.append(current)
            current = {"lines": [cur], "centered": cur_centered, "bullet": cur_bullet}
        else:
            current["lines"].append(cur)

    paragraphs.append(current)
    return paragraphs


def align_paragraphs_to_text(db_text: str, paragraphs: list[dict]) -> list[tuple[str, dict]]:
    """Map visual TSV paragraphs onto exact character slices of db_text."""
    db_matches = list(WORD_RE.finditer(db_text))
    if not db_matches or len(paragraphs) <= 1:
        return [(db_text, {"centered": False, "bullet": False})]

    db_norms = [norm_token(m.group(0)) for m in db_matches]
    # Build flat TSV token list with paragraph index per token
    tsv_norms = []
    tsv_para_idx = []
    for p_idx, para in enumerate(paragraphs):
        for ln in para["lines"]:
            for w in ln["words"]:
                nt = norm_token(w["text"])
                if nt:
                    tsv_norms.append(nt)
                    tsv_para_idx.append(p_idx)

    if not tsv_norms:
        return [(db_text, {"centered": False, "bullet": False})]

    # Align normalized word sequences
    matcher = difflib.SequenceMatcher(None, db_norms, tsv_norms, autojunk=False)
    # Map each db word index to a paragraph index
    db_to_para: list[int | None] = [None] * len(db_matches)
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            db_to_para[block.a + k] = tsv_para_idx[block.b + k]

    # Interpolate any unmatched db words (punctuation/OCR diffs) from nearest neighbor.
    # If an unmatched token is a leading dash/bullet before a new paragraph, attach it to the NEXT paragraph.
    for i in range(len(db_to_para) - 1):
        if db_to_para[i] is None and db_to_para[i + 1] is not None:
            tok = db_matches[i].group(0)
            nxt_tok = db_matches[i + 1].group(0)
            if tok in ("—", "–", "-", "•", "▪", "●", "○", "*") and (
                nxt_tok.startswith("[") or tok in ("•", "▪", "●", "○")
            ):
                db_to_para[i] = db_to_para[i + 1]

    # Forward fill then backward fill
    last_p = None
    for i in range(len(db_to_para)):
        if db_to_para[i] is not None:
            last_p = db_to_para[i]
        elif last_p is not None:
            db_to_para[i] = last_p
    next_p = None
    for i in range(len(db_to_para) - 1, -1, -1):
        if db_to_para[i] is not None:
            next_p = db_to_para[i]
        elif next_p is not None:
            db_to_para[i] = next_p

    if any(p is None for p in db_to_para):
        return [(db_text, {"centered": False, "bullet": False})]

    # Enforce monotonicity so minor OCR misalignments don't oscillate paragraphs
    # (keep running max only when supported by at least 2 tokens or end of text)
    for i in range(1, len(db_to_para)):
        if db_to_para[i] < db_to_para[i - 1]:
            db_to_para[i] = db_to_para[i - 1]

    # Group contiguous db words by paragraph index
    segments: list[tuple[str, dict]] = []
    start_w = 0
    for i in range(1, len(db_to_para) + 1):
        if i == len(db_to_para) or db_to_para[i] != db_to_para[start_w]:
            c_start = db_matches[start_w].start()
            c_end = db_matches[i - 1].end()
            seg_text = db_text[c_start:c_end].strip()
            p_meta = paragraphs[db_to_para[start_w]]
            if seg_text:
                segments.append((seg_text, p_meta))
            start_w = i

    return segments


def build_blocks_for_passage(passage: dict, tsv_path: str) -> tuple[str, list[dict], bool]:
    """Return (new_kind, new_blocks, changed) for a single passage."""
    orig_blocks = passage["blocks"]
    orig_kind = passage["kind"]

    # Skip chat/schedule/receipt or passages containing blank/image
    if orig_kind in ("chat", "schedule", "receipt"):
        return orig_kind, orig_blocks, False
    if any(b.get("kind") in ("blank", "image") for b in orig_blocks):
        return orig_kind, orig_blocks, False

    # Only reconstruct if there is a flat body block (>180 chars with 0 newlines, or single block with >1 visual para)
    body_blocks = [b for b in orig_blocks if (b.get("role") or "body") == "body"]
    if len(body_blocks) != 1:
        return orig_kind, orig_blocks, False
    target = body_blocks[0]
    if len(target.get("text", "")) < 120:
        return orig_kind, orig_blocks, False
    # If already has multiple newlines and isn't a single flat block, skip unless it has embedded bullets/heading
    if target["text"].count("\n") >= 2 and not target["text"].startswith("NOTICE "):
        return orig_kind, orig_blocks, False

    lines, _, _ = parse_tsv_lines(tsv_path)
    if len(lines) < 2:
        return orig_kind, orig_blocks, False

    # Filter out email header lines from TSV if passage already has a separate meta block
    has_meta = any(b.get("role") == "meta" for b in orig_blocks)
    if has_meta:
        # Remove leading TSV lines matching To:/From:/Date:/Subject: or *E-mail*
        filtered = []
        started_body = False
        for ln in lines:
            t = ln["text"].strip()
            if not started_body and (
                EMAIL_HEADER_RE.match(t)
                or re.match(r"^\*?e-?mail\*?$", t, re.I)
                or re.match(r"^questions?\s+\d+", t, re.I)
            ):
                continue
            started_body = True
            filtered.append(ln)
        lines = filtered

    # Also filter out any leading "Questions 155-157 refer to..." line or trailing questions
    clean_lines = []
    for ln in lines:
        t = ln["text"].strip()
        if re.match(r"^questions?\s+\d+\s*[-–—]\s*\d+", t, re.I):
            continue
        if re.match(r"^\d{3}\.\s+", t):
            break
        clean_lines.append(ln)
    lines = clean_lines
    if len(lines) < 2:
        return orig_kind, orig_blocks, False

    paragraphs = segment_lines_into_paragraphs(lines)
    if len(paragraphs) <= 1:
        return orig_kind, orig_blocks, False

    segments = align_paragraphs_to_text(target["text"], paragraphs)
    if len(segments) <= 1:
        return orig_kind, orig_blocks, False

    # Merge consecutive bullet segments into a single list block joined by \n
    merged: list[tuple[str, dict]] = []
    for seg_text, meta in segments:
        is_b = meta.get("bullet") or bool(BULLET_RE.match(seg_text))
        if is_b and merged and merged[-1][1].get("is_list"):
            merged[-1] = (merged[-1][0] + "\n" + seg_text, merged[-1][1])
        else:
            merged.append((seg_text, {**meta, "is_list": is_b}))

    if len(merged) <= 1:
        return orig_kind, orig_blocks, False

    # Build replacement blocks
    pid = passage["id"]
    existing_ids = {b["id"] for b in orig_blocks if b is not target}
    new_blocks: list[dict] = []
    seq = 1
    orig_spans = target.get("spans") or []

    # Track character offsets of each merged segment in target["text"] to preserve spans
    search_pos = 0
    for b in orig_blocks:
        if b is not target:
            new_blocks.append(b)
            continue

        # Assign roles to merged segments
        total_segs = len(merged)
        for idx, (seg_text, meta) in enumerate(merged):
            role = "body"
            align = None
            if meta.get("is_list"):
                role = "list"
            elif idx == 0 and meta.get("centered") and len(seg_text) <= 85:
                role = "heading"
                align = "center"
            elif idx == 1 and meta.get("centered") and len(seg_text) <= 120 and new_blocks and new_blocks[-1].get("role") == "heading":
                role = "subheading"
                align = "center"
            elif idx >= total_segs - 2 and len(seg_text) <= 65 and (
                SIGNATURE_OPEN_RE.match(seg_text)
                or (idx == total_segs - 1 and total_segs >= 3 and len(seg_text) <= 45 and not seg_text.endswith(".") and (orig_kind in ("email", "letter", "memo", "notice") or SIGNATURE_OPEN_RE.match(merged[idx - 1][0])))
            ):
                role = "signature"

            while f"{pid}-b-{seq}" in existing_ids:
                seq += 1
            blk_id = f"{pid}-b-{seq}"
            existing_ids.add(blk_id)
            blk: dict = {
                "id": blk_id,
                "kind": "text",
                "role": role,
                "text": seg_text,
            }
            if align:
                blk["align"] = align

            # Preserve any existing spans inside this segment
            if orig_spans and "\n" not in seg_text:
                found_at = target["text"].find(seg_text, search_pos)
                if found_at >= 0:
                    seg_end = found_at + len(seg_text)
                    search_pos = seg_end
                    seg_spans = []
                    for sp in orig_spans:
                        if sp["start"] >= found_at and sp["end"] <= seg_end:
                            seg_spans.append({**sp, "start": sp["start"] - found_at, "end": sp["end"] - found_at})
                    if seg_spans:
                        blk["spans"] = seg_spans

            new_blocks.append(blk)
            seq += 1

    # Verify 100% non-whitespace text preservation
    strip_ws = lambda blks: re.sub(r"\s+", "", "".join(b["text"] for b in blks if b.get("kind") == "text"))
    if strip_ws(orig_blocks) != strip_ws(new_blocks):
        return orig_kind, orig_blocks, False

    # Refine passage kind if generic "text"
    new_kind = orig_kind
    if orig_kind == "text":
        first_txt = merged[0][0].strip()
        if re.match(r"^(NOTICE|ANNOUNCEMENT|REMINDER|ATTENTION|IMPORTANT NOTICE)\b", first_txt, re.I):
            new_kind = "notice"
        elif DATELINE_RE.match(first_txt):
            new_kind = "article"
        elif any(b.get("role") == "signature" and SIGNATURE_OPEN_RE.match(b["text"]) for b in new_blocks):
            if any(re.match(r"^Dear\s+", b["text"]) for b in new_blocks):
                new_kind = "letter"

    return new_kind, new_blocks, True


if __name__ == "__main__":
    import argparse
    from collections import Counter

    parser = argparse.ArgumentParser()
    parser.add_argument("--input-dir", default=".local-run/part7-layout/snapshots")
    parser.add_argument("--out-dir", default=".local-run/part7-layout/single")
    parser.add_argument("--scope", choices=["single", "double", "triple"], default="single")
    parser.add_argument("--skip", nargs="*", default=[])
    args = parser.parse_args()

    target_count = {"single": 1, "double": 2, "triple": 3}[args.scope]
    manifest = json.load(open(".local-run/cr10-ocr/pre-publication-sources.json", encoding="utf-8"))
    source_by_slug = {s["slug"]: s for s in manifest["sources"]}

    os.makedirs(args.out_dir, exist_ok=True)
    in_dir = Path(args.input_dir)
    if not in_dir.exists():
        print(f"Input dir not found: {in_dir}", file=sys.stderr)
        sys.exit(1)

    total_tests = 0
    total_passages = 0
    report = []

    for snap_file in sorted(in_dir.glob("*.json")):
        snap = json.load(open(snap_file, encoding="utf-8"))
        slug = snap["slug"]
        if slug.startswith("demo-") or slug in args.skip:
            continue
        src = source_by_slug.get(slug)
        if not src:
            continue
        tsv_map = {}
        for sp in src["passages"]:
            tsvs = [t for t in sp.get("tsv", []) if t and os.path.exists(t)]
            if tsvs:
                tsv_map[sp["passageId"]] = tsvs[0]

        payload = snap["payload"]
        anchored = set(snap.get("anchoredPassageIds", []))
        g7 = {g["id"] for g in payload["groups"] if g["part"] == 7}
        gc = Counter(p["groupId"] for p in payload["passages"])

        updates = []
        for p in payload["passages"]:
            if p["groupId"] not in g7 or gc[p["groupId"]] != target_count:
                continue
            if p["id"] in anchored:
                continue
            tsv = tsv_map.get(p["id"])
            if not tsv:
                continue
            nk, nb, ch = build_blocks_for_passage(p, tsv)
            if ch:
                updates.append({"passageId": p["id"], "kind": nk, "blocks": nb})

        if updates:
            total_tests += 1
            total_passages += len(updates)
            out_file = Path(args.out_dir) / f"{slug}.layout.json"
            with open(out_file, "w", encoding="utf-8") as f:
                json.dump({"slug": slug, "passages": updates}, f, ensure_ascii=False, indent=2)
                f.write("\n")
            report.append({"slug": slug, "updatedPassages": len(updates)})

    print(json.dumps({"scope": args.scope, "tests": total_tests, "passages": total_passages, "details": report}, indent=2))
