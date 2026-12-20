#!/usr/bin/env python3
"""Unit tests for CR10.2 offline PDF -> Canonical JSON pipeline using synthetic DEMO PDFs."""

import sys
import tempfile
import unittest
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parent))
import pipeline  # noqa: E402


def build_native_multicolumn_table_pdf(path: Path) -> None:
    doc = pymupdf.open()
    page = doc.new_page(width=595, height=842)
    # Left column heading + text
    page.insert_text((45, 70), "DEMO Left Column Notice", fontsize=16)
    page.insert_text((45, 100), "DEMO left paragraph sentence one.", fontsize=11)
    # Right column heading + text (clear vertical gutter > 40pt)
    page.insert_text((340, 70), "DEMO Right Column Memo", fontsize=16)
    page.insert_text((340, 100), "DEMO right paragraph sentence two.", fontsize=11)

    # Real drawn table grid in bottom half
    shape = page.new_shape()
    x0, y0, col_w, row_h = 45, 220, 120, 30
    for r in range(4):
        shape.draw_line((x0, y0 + r * row_h), (x0 + 2 * col_w, y0 + r * row_h))
    for c in range(3):
        shape.draw_line((x0 + c * col_w, y0), (x0 + c * col_w, y0 + 3 * row_h))
    shape.finish(width=1, color=(0, 0, 0))
    shape.commit()
    rows = [["Room", "Capacity"], ["DEMO Room A", "25"], ["DEMO Room B", "40"]]
    for r_idx, row in enumerate(rows):
        for c_idx, cell in enumerate(row):
            page.insert_text((x0 + c_idx * col_w + 8, y0 + r_idx * row_h + 20), cell, fontsize=11)
    doc.save(str(path))
    doc.close()


def render_demo_scan_png(path: Path, lines: list[str]) -> None:
    img = Image.new("RGB", (1200, 600), color="white")
    draw = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 36)
    except OSError:
        font = ImageFont.load_default()
    y = 70
    for line in lines:
        draw.text((80, y), line, fill="black", font=font)
        y += 80
    img.save(str(path), format="PNG")


def build_scanned_only_pdf(pdf_path: Path, png_path: Path) -> None:
    render_demo_scan_png(
        png_path,
        [
            "DEMO INVOICE 2026",
            "Total Amount Due: $420",
            "Please remit payment by Friday.",
        ],
    )
    doc = pymupdf.open()
    page = doc.new_page(width=600, height=300)
    page.insert_image(page.rect, filename=str(png_path))
    doc.save(str(pdf_path))
    doc.close()


def build_hybrid_sandwich_pdf(pdf_path: Path, png_path: Path) -> None:
    render_demo_scan_png(
        png_path,
        ["DEMO SANDWICH SCHEDULE", "Morning briefing starts at 09:00"],
    )
    doc = pymupdf.open()
    page = doc.new_page(width=600, height=300)
    page.insert_image(page.rect, filename=str(png_path))
    # Invisible OCR text layer (render_mode=3)
    page.insert_text((45, 50), "DEMO SANDWICH SCHEDULE", fontsize=14, render_mode=3)
    page.insert_text((45, 95), "Morning briefing starts at 09:00", fontsize=12, render_mode=3)
    doc.save(str(pdf_path))
    doc.close()


class PdfPipelineTests(unittest.TestCase):
    def test_native_multicolumn_and_table_extraction(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            pdf_path = tmp_dir / "demo-native.pdf"
            out_dir = tmp_dir / "out"
            build_native_multicolumn_table_pdf(pdf_path)

            report = pipeline.convert_pdf_to_package(
                pdf_path, out_dir, slug="demo-native", title="DEMO Native PDF"
            )
            self.assertEqual(report["pages"][0]["pageType"], "native_digital")
            pkg = pipeline.json.loads(Path(report["packagePath"]).read_text(encoding="utf-8"))
            blocks = pkg["passages"][0]["blocks"]

            # Expect table extracted as structured table block
            tables = [b for b in blocks if b["kind"] == "table"]
            self.assertEqual(len(tables), 1)
            self.assertEqual(tables[0]["headers"], ["Room", "Capacity"])
            self.assertIn(["DEMO Room A", "25"], tables[0]["rows"])

            # Expect XY-cut left column blocks appear before right column blocks
            texts = [b["text"] for b in blocks if b["kind"] == "text"]
            left_idx = next(i for i, t in enumerate(texts) if "Left Column" in t)
            right_idx = next(i for i, t in enumerate(texts) if "Right Column" in t)
            self.assertLess(left_idx, right_idx)

    def test_scanned_pdf_triggers_ocr_overlay(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            png_path = tmp_dir / "scan.png"
            pdf_path = tmp_dir / "demo-scan.pdf"
            out_dir = tmp_dir / "out"
            build_scanned_only_pdf(pdf_path, png_path)

            report = pipeline.convert_pdf_to_package(
                pdf_path, out_dir, slug="demo-scan", title="DEMO Scanned PDF", ocr_engine="tesseract"
            )
            self.assertEqual(report["pages"][0]["pageType"], "scanned_image")
            self.assertIn("availableEngines", report)
            pkg = pipeline.json.loads(Path(report["packagePath"]).read_text(encoding="utf-8"))
            img_block = pkg["passages"][0]["blocks"][0]
            self.assertEqual(img_block["kind"], "image")
            self.assertIn("ocrOverlay", img_block)
            spans = img_block["ocrOverlay"]["spans"]
            self.assertGreaterEqual(len(spans), 1)
            joined = " ".join(s["text"] for s in spans)
            self.assertIn("420", joined)
            for s in spans:
                bbox = s["bboxPct"]
                self.assertGreaterEqual(bbox["x"], 0)
                self.assertGreaterEqual(bbox["y"], 0)
                self.assertLessEqual(bbox["x"] + bbox["w"], 100.01)
                self.assertLessEqual(bbox["y"] + bbox["h"], 100.01)

    def test_semantic_meta_and_chat_inference(self) -> None:
        email_meta = "To: Operations Team\nFrom: Hannah Tran\nDate: October 14\nSubject: Q3 Audit"
        self.assertTrue(pipeline.is_meta_header_block(email_meta))
        self.assertEqual(pipeline.infer_passage_kind(email_meta), "email")
        chat_sample = "Maria (10:15 A.M.): Did it arrive?\nDavid (10:18 A.M.): Yes, just now."
        self.assertEqual(pipeline.infer_passage_kind(chat_sample), "chat")

    def test_hybrid_sandwich_detection_and_overlay(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            png_path = tmp_dir / "sandwich.png"
            pdf_path = tmp_dir / "demo-sandwich.pdf"
            out_dir = tmp_dir / "out"
            build_hybrid_sandwich_pdf(pdf_path, png_path)

            report = pipeline.convert_pdf_to_package(
                pdf_path, out_dir, slug="demo-sandwich", title="DEMO Sandwich PDF"
            )
            self.assertEqual(report["pages"][0]["pageType"], "hybrid_sandwich")
            pkg = pipeline.json.loads(Path(report["packagePath"]).read_text(encoding="utf-8"))
            img_block = pkg["passages"][0]["blocks"][0]
            self.assertEqual(img_block["kind"], "image")
            spans = img_block["ocrOverlay"]["spans"]
            self.assertGreaterEqual(len(spans), 2)
            self.assertIn("SANDWICH", " ".join(s["text"] for s in spans))


if __name__ == "__main__":
    unittest.main()
