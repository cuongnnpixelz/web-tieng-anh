#!/usr/bin/env python3
"""Reconstruct Part 6 passage structure from Tesseract TSV geometry & structural cues.

Preserves 100% of non-whitespace text characters and all 4 blank blocks (id, questionId,
inlineLabel, order). Extracts email/memo `meta` headers, `url` bars, centered `heading`s,
address headers, paragraph breaks, `list` items, and `signature` blocks, and refines
generic `kind: "text"` into specific DauTOEIC-style document frames.
"""

from __future__ import annotations

import argparse
import difflib
import importlib.util
import json
import os
import re
import sys
from pathlib import Path

# Load shared geometry helpers from part7-layout-reconstruct.py
_p7_path = Path(__file__).with_name("part7-layout-reconstruct.py")
_spec = importlib.util.spec_from_file_location("part7_layout_reconstruct", _p7_path)
assert _spec and _spec.loader
_p7 = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_p7)

WORD_RE = _p7.WORD_RE
EMAIL_HEADER_RE = _p7.EMAIL_HEADER_RE
BULLET_RE = _p7.BULLET_RE
SIGNATURE_OPEN_RE = _p7.SIGNATURE_OPEN_RE
DATELINE_RE = _p7.DATELINE_RE
norm_token = _p7.norm_token
parse_tsv_lines = _p7.parse_tsv_lines
segment_lines_into_paragraphs = _p7.segment_lines_into_paragraphs

URL_ONLY_RE = re.compile(r"^(?:https?://|www\.)\S+$", re.IGNORECASE)
SALUTATION_RE = re.compile(
    r"^(Dear\s+[^,:\n]{1,60}[,:]|To\s+Whom\s+It\s+May\s+Concern[,:]|Hello\s+[^,:\n]{1,40}[,:]|Hi\s+[^,:\n]{1,40}[,:])\s*",
    re.IGNORECASE,
)
EMAIL_KV_LINE_RE = re.compile(
    r"^(To|From|Date|Subject|Sent|Cc|Bcc|Re)\s*:\s*(.+)$", re.IGNORECASE
)
BLANK_DASH_RE = re.compile(r"^[-_–—]{3,}$")
BLANK_NUM_RE = re.compile(r"^(?:1[34]\d)\.?$")
ADDRESS_LINE_RE = re.compile(
    r"^\d{1,5}\s+[A-Z]|[A-Z][a-z]+,?\s+[A-Z]{2,3}\s+\d{4,5}\b|\b(?:Australia|Canada|USA|UK|United States|Germany|France|Japan|Korea)\s*$"
)
SIG_FULL_RE = re.compile(
    r"^(Sincerely|Best regards|Kind regards|Warm regards|Regards|Thank you|Thanks|Yours truly|Respectfully|Cordially|Warmly|Best),?\s*(.*)$",
    re.IGNORECASE | re.DOTALL,
)
BYLINE_RE = re.compile(r"^By\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,3}\b")
NOTICE_CUE_RE = re.compile(
    r"\b(notice|attention|announcement|reminder|important information|policy|please note|effective|beginning\s+[A-Z][a-z]+)\b",
    re.IGNORECASE,
)
AD_CUE_RE = re.compile(
    r"\b(discount|% off|sale|grand opening|free|order now|visit us|call today|transform any|services|available now|special offer)\b",
    re.IGNORECASE,
)


def strip_ws(blocks: list[dict]) -> str:
    return re.sub(r"\s+", "", "".join(b["text"] for b in blocks if b["kind"] == "text"))


def make_id(base: str, idx: int, used: set[str]) -> str:
    clean = re.sub(r"[^A-Za-z0-9_-]", "-", base)[:54].strip("-") or "p6"
    cand = f"{clean}-{idx}"
    n = idx
    while cand in used:
        n += 1
        cand = f"{clean}-{n}"
    used.add(cand)
    return cand


def clean_inline_newlines(text: str) -> str:
    """Collapse stray OCR line breaks inside a single prose paragraph."""
    return re.sub(r"[ \t]*\n+[ \t]*", " ", text)


def pick_tsv_path(entry: dict | None) -> str | None:
    if not entry:
        return None
    tsvs = entry.get("tsv") or []
    if isinstance(tsvs, str):
        tsvs = [tsvs]
    for p in tsvs:
        if p and os.path.exists(p):
            return p
    return None


def split_meta_prefix(text: str) -> tuple[list[str], str]:
    """Extract consecutive leading To/From/Date/Subject/Cc/Bcc/Re lines from a block.

    Returns (list_of_header_lines, remaining_text).
    Only extracts when >= 2 header lines are found (e.g. email or memo header).
    """
    lines = [ln.strip() for ln in re.split(r"\r?\n+", text) if ln.strip()]
    if len(lines) < 2:
        # Handle single-line packed headers like "To: ... From: ... Date: ... Subject: ..."
        packed = list(re.finditer(r"(?<!\S)(To|From|Date|Subject|Sent|Cc|Bcc|Re)\s*:", text, re.IGNORECASE))
        if len(packed) < 2 or packed[0].start() > 2:
            return [], text
        headers = []
        for idx, m in enumerate(packed):
            end = packed[idx + 1].start() if idx + 1 < len(packed) else len(text)
            seg = text[m.start():end].strip()
            if idx == len(packed) - 1:
                # Split trailing salutation or sentence start from Subject line if present
                sal = re.search(r"\s+(Dear\s+[^,]+,|Hello\s+[^,]+,|Hi\s+[^,]+,|To\s+Whom\s+It\s+May\s+Concern[,:])", seg)
                if sal:
                    headers.append(seg[:sal.start()].strip())
                    rem = seg[sal.start():].lstrip()
                    return headers, rem
                return [], text
            headers.append(seg)
        return headers, ""

    header_end = 0
    while header_end < len(lines) and EMAIL_KV_LINE_RE.match(lines[header_end]):
        header_end += 1
    if header_end < 2:
        return [], text

    # Map back into exact character slice of `text` so we preserve original remainder cleanly
    pos = 0
    for k in range(header_end):
        found = text.find(lines[k], pos)
        if found < 0:
            return [], text
        pos = found + len(lines[k])
    rem = text[pos:].lstrip(" \t\r\n")
    return lines[:header_end], rem


def split_salutation_prefix(text: str) -> tuple[str | None, str]:
    m = SALUTATION_RE.match(text.lstrip())
    if not m:
        return None, text
    lead_len = len(text) - len(text.lstrip())
    sal = text[lead_len : lead_len + m.end()].strip()
    rem = text[lead_len + m.end() :].lstrip(" \t\r\n")
    return sal, rem


def split_signature_suffix(text: str) -> tuple[str, list[str]]:
    """Split a trailing closing signature (e.g. 'Thank you,\\n\\nNew Haven...') from body."""
    parts = [p.strip() for p in re.split(r"\n\s*\n+", text) if p.strip()]
    if len(parts) < 2:
        return text, []
    # Scan from the end for a signature opener within the last 3 paragraphs
    start = max(0, len(parts) - 3)
    for idx in range(start, len(parts)):
        if SIGNATURE_OPEN_RE.match(parts[idx]) and len(parts[idx]) <= 45:
            # Verify subsequent parts are short (names/titles)
            tail = parts[idx:]
            if all(len(x) <= 70 for x in tail):
                body = "\n\n".join(parts[:idx]).strip()
                return body, tail
    return text, []


def preserve_address_lines(text: str, tsv_para: dict | None) -> str:
    """If a paragraph looks like a multi-line postal address, preserve its newlines."""
    if not tsv_para or len(tsv_para["lines"]) < 2 or len(tsv_para["lines"]) > 6:
        return clean_inline_newlines(text)
    line_texts = [ln["text"].strip() for ln in tsv_para["lines"]]
    # Exclude leading heading line if `text` starts at line 1 (e.g. company name already a heading block)
    first_norm = norm_token(text.split()[0]) if text.split() else ""
    start_i = 0
    for idx, lt in enumerate(line_texts):
        lt_words = lt.split()
        if lt_words and norm_token(lt_words[0]) == first_norm:
            start_i = idx
            break
    line_texts = line_texts[start_i:]
    if len(line_texts) < 2:
        return clean_inline_newlines(text)
    # Check if at least two lines look like street/city/country and lines are short
    if all(len(lt) <= 45 for lt in line_texts) and sum(bool(ADDRESS_LINE_RE.search(lt)) for lt in line_texts) >= 2:
        out_parts = []
        cursor = 0
        for i, lt in enumerate(line_texts):
            if i == 0:
                continue
            first_word = lt.split()[0]
            nf = norm_token(first_word)
            if not nf:
                continue
            m_pos = -1
            for wm in WORD_RE.finditer(text, cursor):
                if norm_token(wm.group(0)) == nf:
                    m_pos = wm.start()
                    break
            if m_pos > cursor:
                out_parts.append(text[cursor:m_pos].rstrip())
                cursor = m_pos
            else:
                return clean_inline_newlines(text)
        out_parts.append(text[cursor:].rstrip())
        return "\n".join(clean_inline_newlines(p) for p in out_parts if p)
    return clean_inline_newlines(text)


def extract_tsv_blank_paragraphs(paragraphs: list[dict], expected_labels: list[int]) -> dict[int, int]:
    """Find which TSV paragraph contains each blank label (e.g. 131..134)."""
    label_set = set(expected_labels)
    found: dict[int, int] = {}
    for p_idx, para in enumerate(paragraphs):
        for ln in para["lines"]:
            for w in ln["words"]:
                wt = w["text"].strip().rstrip(".")
                if wt.isdigit():
                    num = int(wt)
                    if num in label_set and num not in found:
                        found[num] = p_idx
    return found


def reconstruct_passage(passage: dict, tsv_path: str | None) -> tuple[dict, bool, list[str]]:
    """Return (update_spec, changed, notes)."""
    orig_blocks = passage["blocks"]
    orig_kind = passage.get("kind", "text")
    used_ids: set[str] = {b["id"] for b in orig_blocks if "id" in b}
    notes: list[str] = []

    blanks_before = [
        {"id": b["id"], "questionId": b["questionId"], "inlineLabel": b.get("inlineLabel")}
        for b in orig_blocks
        if b["kind"] == "blank"
    ]
    if len(blanks_before) == 0:
        return {"passageId": passage["id"], "kind": orig_kind, "blocks": orig_blocks}, False, ["no-blanks"]

    # Optional TSV geometry
    tsv_paras: list[dict] = []
    if tsv_path:
        lines, _, _ = parse_tsv_lines(tsv_path)
        if lines:
            tsv_paras = segment_lines_into_paragraphs(lines)

    # Build flat list of words across all text blocks for TSV alignment
    flat_words: list[dict] = []
    for b_idx, blk in enumerate(orig_blocks):
        if blk["kind"] != "text":
            continue
        for m in WORD_RE.finditer(blk["text"]):
            flat_words.append(
                {
                    "b_idx": b_idx,
                    "start": m.start(),
                    "end": m.end(),
                    "text": m.group(0),
                    "norm": norm_token(m.group(0)),
                }
            )

    # Map each flat word to a TSV paragraph index (skipping TSV blank dashes/numbers)
    word_to_para: list[int | None] = [None] * len(flat_words)
    if tsv_paras and flat_words:
        tsv_norms: list[str] = []
        tsv_pidx: list[int] = []
        for p_idx, para in enumerate(tsv_paras):
            for ln in para["lines"]:
                for w in ln["words"]:
                    wt = w["text"].strip()
                    if BLANK_DASH_RE.match(wt) or BLANK_NUM_RE.match(wt):
                        continue
                    nt = norm_token(wt)
                    if nt:
                        tsv_norms.append(nt)
                        tsv_pidx.append(p_idx)
        db_norms = [fw["norm"] for fw in flat_words]
        matcher = difflib.SequenceMatcher(None, db_norms, tsv_norms, autojunk=False)
        for mb in matcher.get_matching_blocks():
            for k in range(mb.size):
                word_to_para[mb.a + k] = tsv_pidx[mb.b + k]
        # Fill gaps forward then backward
        last_p = None
        for i in range(len(word_to_para)):
            if word_to_para[i] is not None:
                last_p = word_to_para[i]
            elif last_p is not None:
                word_to_para[i] = last_p
        next_p = None
        for i in range(len(word_to_para) - 1, -1, -1):
            if word_to_para[i] is not None:
                next_p = word_to_para[i]
            elif next_p is not None:
                word_to_para[i] = next_p

    # Group flat word indices by original block index
    block_words: dict[int, list[int]] = {}
    for i, fw in enumerate(flat_words):
        block_words.setdefault(fw["b_idx"], []).append(i)

    # Locate TSV paragraph of each blank label
    expected_labels = [b["inlineLabel"] for b in blanks_before if b["inlineLabel"] is not None]
    blank_tsv_para = extract_tsv_blank_paragraphs(tsv_paras, expected_labels) if tsv_paras else {}

    # Rebuild blocks while keeping blank anchors strictly in place
    new_blocks: list[dict] = []
    out_seq = 0
    extracted_meta = False

    def add_text(text: str, role: str = "body", align: str | None = None, base_id: str | None = None, preserve_nl: bool = False):
        nonlocal out_seq
        t = text if preserve_nl else text.strip()
        if not t:
            return
        if base_id and base_id not in {b["id"] for b in new_blocks}:
            bid = base_id
        else:
            out_seq += 1
            bid = make_id(f"{passage['id']}-p6", out_seq, used_ids)
        blk: dict = {"id": bid, "kind": "text", "role": role, "text": t}
        if align:
            blk["align"] = align
        new_blocks.append(blk)

    # Pre-check if multiple leading text blocks (before first blank) are email/memo headers
    first_blank_idx = next((i for i, b in enumerate(orig_blocks) if b["kind"] == "blank"), len(orig_blocks))
    leading_header_lines: list[str] = []
    consumed_leading = 0
    for i in range(first_blank_idx):
        b = orig_blocks[i]
        if b["kind"] != "text":
            break
        txt = b["text"].strip()
        if EMAIL_KV_LINE_RE.match(txt) and "\n" not in txt:
            leading_header_lines.append(txt)
            consumed_leading = i + 1
        else:
            break
    if len(leading_header_lines) >= 2:
        add_text("\n".join(leading_header_lines), role="meta", preserve_nl=True)
        extracted_meta = True
        notes.append("merged-meta-blocks")
    else:
        consumed_leading = 0

    for b_idx, blk in enumerate(orig_blocks):
        if b_idx < consumed_leading:
            continue
        if blk["kind"] == "blank":
            new_blocks.append(dict(blk))
            continue
        if blk["kind"] != "text":
            new_blocks.append(dict(blk))
            continue

        text = blk["text"]
        orig_role = blk.get("role", "body")
        orig_align = blk.get("align")

        # Keep existing heading/url/subheading unless it's actually a URL
        if orig_role in ("heading", "subheading", "url"):
            stripped = text.strip()
            if URL_ONLY_RE.match(stripped):
                add_text(stripped, role="url", base_id=blk["id"])
                if orig_role != "url":
                    notes.append("url-role")
            else:
                add_text(clean_inline_newlines(stripped), role=orig_role, align=orig_align, base_id=blk["id"])
            continue

        # Step 1: Extract leading To:/From:/Date:/Subject: block if not already done
        if not extracted_meta and b_idx < first_blank_idx:
            hdrs, rem = split_meta_prefix(text)
            if hdrs:
                add_text("\n".join(hdrs), role="meta", preserve_nl=True)
                extracted_meta = True
                notes.append("extracted-meta")
                text = rem
                if not text.strip():
                    continue
                # Extract salutation right after header
                sal, rem2 = split_salutation_prefix(text)
                if sal:
                    add_text(sal, role="body")
                    notes.append("split-salutation")
                    text = rem2
                if not text.strip():
                    continue

        # Step 2: Split trailing signature block(s) if no TSV overrides
        sig_blocks: list[str] = []
        if b_idx > first_blank_idx or (b_idx == len(orig_blocks) - 1):
            text, sig_blocks = split_signature_suffix(text)
            if sig_blocks:
                notes.append("split-signature")

        # Step 3: Split remaining text by TSV paragraphs (preferred) or explicit \n\n
        w_indices = block_words.get(b_idx, [])
        did_tsv_split = False
        if (
            tsv_paras
            and w_indices
            and len(orig_blocks[b_idx]["text"]) == len(text)
            and all(word_to_para[wi] is not None for wi in w_indices)
        ):
            # Group contiguous words sharing the same TSV paragraph index
            runs: list[tuple[int, int, int]] = []  # (para_idx, start_char, end_char)
            cur_p = word_to_para[w_indices[0]]
            cur_start = flat_words[w_indices[0]]["start"]
            cur_end = flat_words[w_indices[0]]["end"]
            for wi in w_indices[1:]:
                p = word_to_para[wi]
                fw = flat_words[wi]
                if p != cur_p:
                    runs.append((cur_p, cur_start, cur_end))
                    cur_p = p
                    cur_start = fw["start"]
                    cur_end = fw["end"]
                else:
                    cur_end = fw["end"]
            runs.append((cur_p, cur_start, cur_end))

            if len(runs) > 1:
                # Merge back false splits caused by blank-number boxes shifting a line's top box
                merged_runs: list[tuple[int, int, int]] = [runs[0]]
                for r in runs[1:]:
                    prev_p, prev_s, prev_e = merged_runs[-1]
                    cur_p, cur_s, cur_e = r
                    prev_end_ch = text[prev_s:prev_e].rstrip()
                    cur_start_ch = text[cur_s:cur_e].lstrip()
                    gap_ok = True
                    if prev_p < len(tsv_paras) and cur_p < len(tsv_paras):
                        prev_bottom = tsv_paras[prev_p]["lines"][-1]["bottom"]
                        cur_top = tsv_paras[cur_p]["lines"][0]["top"]
                        prev_h = max(12, tsv_paras[prev_p]["lines"][-1]["height"])
                        # Require either genuine blank-line vertical gap OR sentence/header punctuation + lowercase check
                        ends_sentence = bool(re.search(r'[.!?:;,"\')\]”]$', prev_end_ch)) or len(prev_end_ch) <= 45
                        starts_lower = bool(cur_start_ch) and cur_start_ch[0].islower()
                        if starts_lower and (cur_top - prev_bottom) < prev_h * 1.15:
                            gap_ok = False
                        elif not ends_sentence and (cur_top - prev_bottom) < prev_h * 0.95:
                            gap_ok = False
                    if gap_ok:
                        merged_runs.append(r)
                    else:
                        merged_runs[-1] = (cur_p, prev_s, cur_e)
                runs = merged_runs

            if len(runs) > 1:
                did_tsv_split = True
                notes.append(f"tsv-split:{len(runs)}")
                prev_was_blank_inline = (
                    b_idx > 0
                    and orig_blocks[b_idx - 1]["kind"] == "blank"
                    and not (new_blocks and new_blocks[-1]["kind"] == "text" and new_blocks[-1]["text"].endswith("\n"))
                )
                for r_idx, (p_idx, s_pos, e_pos) in enumerate(runs):
                    # Extend slice slightly to keep adjacent punctuation glued
                    raw_start = 0 if r_idx == 0 else runs[r_idx - 1][2]
                    raw_end = len(text) if r_idx == len(runs) - 1 else e_pos
                    chunk = text[raw_start:raw_end].strip() if r_idx == 0 else text[s_pos:raw_end].strip()
                    if not chunk:
                        continue
                    para_obj = tsv_paras[p_idx] if p_idx < len(tsv_paras) else None
                    # Preserve postal address newlines
                    rendered = preserve_address_lines(chunk, para_obj)
                    role = "body"
                    align = None
                    if para_obj and para_obj.get("centered") and len(chunk) <= 90:
                        role = "subheading" if b_idx > 0 or r_idx > 0 else "heading"
                        align = "center"
                    elif BULLET_RE.match(chunk) and not (r_idx == 0 and prev_was_blank_inline):
                        role = "list"
                    elif SIGNATURE_OPEN_RE.match(chunk) and len(chunk) <= 45 and b_idx >= len(orig_blocks) - 2:
                        role = "signature"
                    elif URL_ONLY_RE.match(chunk):
                        role = "url"
                    add_text(rendered, role=role, align=align, preserve_nl="\n" in rendered)
            elif len(runs) == 1:
                did_tsv_split = True
                p_idx = runs[0][0]
                para_obj = tsv_paras[p_idx] if p_idx < len(tsv_paras) else None
                rendered = preserve_address_lines(text.strip(), para_obj)
                if rendered != text.strip():
                    notes.append("address-or-nl-clean")
                add_text(
                    rendered,
                    role="body",
                    base_id=blk["id"] if not extracted_meta and not sig_blocks else None,
                    preserve_nl="\n" in rendered,
                )

        if not did_tsv_split:
            # Fallback: split on explicit double newlines if present
            prev_was_blank_inline = b_idx > 0 and orig_blocks[b_idx - 1]["kind"] == "blank"
            raw_parts = [p.strip() for p in re.split(r"\n\s*\n+", text) if p.strip()]
            if len(raw_parts) > 1:
                notes.append(f"nl-split:{len(raw_parts)}")
            for p_i, part in enumerate(raw_parts):
                role = "body"
                if BULLET_RE.match(part) and not (p_i == 0 and prev_was_blank_inline):
                    role = "list"
                elif URL_ONLY_RE.match(part):
                    role = "url"
                elif p_i == 0 and b_idx == 0 and not extracted_meta:
                    sal, rem = split_salutation_prefix(part)
                    if sal and rem:
                        add_text(sal, role="body")
                        add_text(clean_inline_newlines(rem), role="body")
                        continue
                # Preserve single newlines only in multi-line address-like chunks
                lines_in_part = [ln.strip() for ln in part.splitlines() if ln.strip()]
                if len(lines_in_part) >= 2 and all(len(ln) <= 45 for ln in lines_in_part) and sum(bool(ADDRESS_LINE_RE.search(ln)) for ln in lines_in_part) >= 2:
                    add_text("\n".join(lines_in_part), role=role, preserve_nl=True)
                else:
                    add_text(
                        clean_inline_newlines(part),
                        role=role,
                        base_id=blk["id"] if len(raw_parts) == 1 and not extracted_meta and not sig_blocks else None,
                    )

        # Check if the NEXT block is a blank that starts a new paragraph in the TSV
        if b_idx + 1 < len(orig_blocks) and orig_blocks[b_idx + 1]["kind"] == "blank":
            nxt_label = orig_blocks[b_idx + 1].get("inlineLabel")
            if nxt_label in blank_tsv_para and w_indices:
                last_wi = w_indices[-1]
                prev_p = word_to_para[last_wi]
                nxt_p = blank_tsv_para[nxt_label]
                # Confirm blank strictly begins a later paragraph AND is the first word on its line
                if prev_p is not None and nxt_p > prev_p and new_blocks and new_blocks[-1]["kind"] == "text":
                    new_blocks[-1]["text"] = new_blocks[-1]["text"].rstrip() + "\n"
                    notes.append(f"break-before-blank:{nxt_label}")

        # Append extracted trailing signature blocks
        for sb in sig_blocks:
            add_text(clean_inline_newlines(sb), role="signature")

    # Propagate signature role to short trailing lines right after a signature opener
    seen_sig = False
    for b in new_blocks:
        if b["kind"] != "text":
            seen_sig = False
            continue
        if b["role"] == "signature":
            seen_sig = True
        elif seen_sig and b["role"] == "body" and len(b["text"]) <= 70:
            b["role"] = "signature"
        else:
            seen_sig = False

    # Refine document `kind` for generic "text" or mismatched URL passages
    full_text = " ".join(b["text"] for b in new_blocks if b["kind"] == "text")
    has_meta = any(b.get("role") == "meta" for b in new_blocks)
    has_url = any(b.get("role") == "url" for b in new_blocks)
    new_kind = orig_kind
    if has_meta:
        meta_text = " ".join(b["text"] for b in new_blocks if b.get("role") == "meta")
        if "@" in meta_text:
            new_kind = "email"
        elif new_kind == "text":
            new_kind = "memo"
    elif has_url:
        new_kind = "webpage"
    elif orig_kind == "text":
        if re.search(r"\bMEMO(RANDUM)?\b", full_text[:80], re.IGNORECASE):
            new_kind = "memo"
        elif SALUTATION_RE.match(full_text.lstrip()) or re.search(r"\bSincerely,\b", full_text):
            new_kind = "letter"
        elif BYLINE_RE.search(full_text[:120]) or DATELINE_RE.search(full_text[:140]):
            new_kind = "article"
        elif NOTICE_CUE_RE.search(full_text[:180]):
            new_kind = "notice"
        elif AD_CUE_RE.search(full_text):
            new_kind = "advertisement"

    if new_kind != orig_kind:
        notes.append(f"kind:{orig_kind}->{new_kind}")

    # Strict integrity checks before accepting
    before_ws = strip_ws(orig_blocks)
    after_ws = strip_ws(new_blocks)
    if before_ws != after_ws:
        return {"passageId": passage["id"], "kind": orig_kind, "blocks": orig_blocks}, False, [
            f"INTEGRITY_FAIL: len {len(before_ws)} vs {len(after_ws)}"
        ]

    blanks_after = [
        {"id": b["id"], "questionId": b["questionId"], "inlineLabel": b.get("inlineLabel")}
        for b in new_blocks
        if b["kind"] == "blank"
    ]
    if blanks_before != blanks_after:
        return {"passageId": passage["id"], "kind": orig_kind, "blocks": orig_blocks}, False, ["BLANK_INTEGRITY_FAIL"]

    changed = (new_kind != orig_kind) or (json.dumps(new_blocks, ensure_ascii=False) != json.dumps(orig_blocks, ensure_ascii=False))
    return {"passageId": passage["id"], "kind": new_kind, "blocks": new_blocks}, changed, notes


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--slug", help="Process only one ETS test slug (for pilot)")
    parser.add_argument("--out-dir", default=".local-run/part6-layout")
    args = parser.parse_args()

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    snap_dir = Path(".local-run/part7-layout/snapshots")
    sources = json.loads(Path(".local-run/cr10-ocr/pre-publication-sources.json").read_text(encoding="utf-8"))["sources"]
    src_by_slug = {
        s["slug"]: {p["passageId"]: p for p in s.get("passages", [])}
        for s in sources
        if s["slug"].startswith("ets-")
    }

    slugs = [args.slug] if args.slug else sorted(src_by_slug.keys())
    summary = {"tests": 0, "passagesTotal": 0, "passagesChanged": 0, "integrityFails": [], "details": []}

    for slug in slugs:
        snap_file = snap_dir / f"{slug}.json"
        if not snap_file.exists():
            print(f"SKIP missing snapshot: {slug}", file=sys.stderr)
            continue
        snap = json.loads(snap_file.read_text(encoding="utf-8"))
        payload = snap["payload"]
        p6_gids = {g["id"] for g in payload["groups"] if g["part"] == 6}
        p_sources = src_by_slug.get(slug, {})

        updates = []
        test_changed = 0
        for p in payload["passages"]:
            if p["groupId"] not in p6_gids:
                continue
            summary["passagesTotal"] += 1
            tsv = pick_tsv_path(p_sources.get(p["id"]))
            spec, changed, notes = reconstruct_passage(p, tsv)
            if any("FAIL" in n for n in notes):
                summary["integrityFails"].append({"slug": slug, "passageId": p["id"], "notes": notes})
                continue
            if changed:
                updates.append(spec)
                test_changed += 1
                summary["passagesChanged"] += 1
            summary["details"].append(
                {"slug": slug, "passageId": p["id"], "tsv": bool(tsv), "changed": changed, "kind": spec["kind"], "blocks": len(spec["blocks"]), "notes": notes}
            )

        if updates:
            summary["tests"] += 1
            layout_out = out_dir / f"{slug}.layout.json"
            layout_out.write_text(json.dumps({"slug": slug, "passages": updates}, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    (out_dir / "summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({
        "tests": summary["tests"],
        "passagesTotal": summary["passagesTotal"],
        "passagesChanged": summary["passagesChanged"],
        "integrityFails": summary["integrityFails"],
    }, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
