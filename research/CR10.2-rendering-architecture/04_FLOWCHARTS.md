# 04 — Bộ 10 Sơ đồ Kiến trúc & Quy trình (Flowcharts)

Tất cả 10 sơ đồ dưới đây được xuất đồng bộ sang **3 định dạng** tại [diagrams/](diagrams/):
- Mermaid (`.mmd`) — hiển thị trực tiếp bên dưới.
- SVG (`.svg`) — đồ họa vector độc lập.
- Draw.io (`.drawio`) — tệp XML mở trực tiếp trên `app.diagrams.net` hoặc VS Code Draw.io.

---

## 1. Rendering Architecture Comparison
> File: [01_rendering_architecture_comparison.mmd](diagrams/01_rendering_architecture_comparison.mmd) · [SVG](diagrams/01_rendering_architecture_comparison.svg) · [Draw.io](diagrams/01_rendering_architecture_comparison.drawio)

```mermaid
flowchart TD
    IN(["Input TOEIC Reading<br/>(Text / Table / Chart / Scan)"])
    A0["Option A: Structured HTML<br/>JSON Blocks -> p / table / mark"]
    B0["Option B: Image + OCR Layer<br/>img + absolute span[transparent]"]
    C0["Option C: Hybrid Rendering<br/>HTML Text/Table + OcrImageOverlay"]
    A1["Reflow & Font Scale: Tot<br/>Evidence/Dict: Chuan offset"]
    B1["Reflow: Kem (zoom anh)<br/>Evidence/Dict: Le thuoc bbox OCR"]
    C1["Reflow: Tot cho text/table<br/>Bieu do/Scan giu goc + tra tu"]
    A2["Rui ro: Mat do hoa/so do<br/>neu chi OCR thuan"]
    B2["Rui ro: Nang bang thong,<br/>kho doc mobile 390px"]
    C2(["De xuat: Giu DB reading.*<br/>Chi bo sung ocrOverlay cho anh"])
    IN -->|"100% chuyen chu"| A0
    IN -->|"100% giu anh scan"| B0
    IN -->|"Ket hop theo loai"| C0
    A0 --> A1
    B0 --> B1
    C0 --> C1
    A1 --> A2
    B1 --> B2
    C1 -->|"Khuyen nghi"| C2
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class IN slate;
    class A0 info;
    class B0 warn;
    class C0 primary;
    class A1 info;
    class B1 warn;
    class C1 primary;
    class A2 danger;
    class B2 danger;
    class C2 primary;
```

---

## 2. PDF Type Detection
> File: [02_pdf_type_detection.mmd](diagrams/02_pdf_type_detection.mmd) · [SVG](diagrams/02_pdf_type_detection.svg) · [Draw.io](diagrams/02_pdf_type_detection.drawio)

```mermaid
flowchart TD
    PDF(["Input PDF File<br/>(PyMuPDF / pdfinfo)"])
    META["Doc tung trang:<br/>Dem char text stream & image bbox"]
    D1{"Co text stream<br/>>= 30 chars/trang?"}
    D2{"Co anh raster<br/>chiem >= 50% trang?"}
    NAT(["Native Digital PDF<br/>(Text/Vector sach)"])
    HYB(["Hybrid / Sandwich PDF<br/>(Co lop anh + lop text)"])
    SCN(["Scanned Image PDF<br/>(VD: 23 PDF ETS local, 0 char)"])
    R_NAT["Tach layout & text vector<br/>truc tiep (PyMuPDF blocks)"]
    R_HYB["Kiem tra do chinh xac lop text<br/>hay re-OCR PP-Structure"]
    R_SCN["Rasterize 300 DPI + Deskew<br/>-> Dua vao OCR & DLA"]
    PDF --> META
    META --> D1
    D1 -->|"Co"| D2
    D1 -->|"Khong (0 text)"| SCN
    D2 -->|"Co"| HYB
    D2 -->|"Khong"| NAT
    NAT --> R_NAT
    HYB --> R_HYB
    SCN --> R_SCN
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class PDF slate;
    class META info;
    class D1 warn;
    class D2 info;
    class NAT primary;
    class HYB purple;
    class SCN danger;
    class R_NAT primary;
    class R_HYB purple;
    class R_SCN danger;
```

---

## 3. OCR & Document Layout Analysis
> File: [03_ocr_layout_analysis.mmd](diagrams/03_ocr_layout_analysis.mmd) · [SVG](diagrams/03_ocr_layout_analysis.svg) · [Draw.io](diagrams/03_ocr_layout_analysis.drawio)

```mermaid
flowchart TD
    IMG(["Anh trang PDF 300 DPI<br/>(Deskew + Denoise + Crop)"])
    DLA["Layout Detection (PP-Structure /<br/>DocLayout-YOLO / Heuristic)"]
    ORD["Sap xep Reading Order<br/>(Multi-column XY-cut + doc boundary)"]
    CLS{"Phan loai vung<br/>(Region Type)"}
    TXT["Text / Email Header / Chat<br/>-> PaddleOCR PP-OCRv4"]
    TBL["Table / Receipt / Schedule<br/>-> SLANet -> headers + rows"]
    FIG["Chart / Map / Diagram<br/>-> Crop anh + OCR nhan bbox"]
    BLK["Part 6 Blank & [1]-[4]<br/>Gan blank(questionId, inlineLabel)"]
    QC["Confidence & Regex Gate<br/>(Phat hien I/l/1, so lieu, thieu le)"]
    JSON(["Xuat Canonical JSON v1<br/>+ Normalized OCR BBox"])
    IMG --> DLA
    DLA --> ORD
    ORD --> CLS
    CLS -->|"text / title / header"| TXT
    CLS -->|"table"| TBL
    CLS -->|"figure / chart"| FIG
    TXT --> BLK
    BLK --> QC
    TBL --> QC
    FIG -->|"media + ocrSpans"| JSON
    QC -->|"Pass / Review Flag"| JSON
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class IMG slate;
    class DLA info;
    class ORD info;
    class CLS warn;
    class TXT primary;
    class TBL purple;
    class FIG warn;
    class BLK primary;
    class QC danger;
    class JSON primary;
```

---

## 4. Structured HTML Rendering
> File: [04_structured_html_rendering.mmd](diagrams/04_structured_html_rendering.mmd) · [SVG](diagrams/04_structured_html_rendering.svg) · [Draw.io](diagrams/04_structured_html_rendering.drawio)

```mermaid
flowchart TD
    DB[("PostgreSQL reading.passages<br/>blocks JSONB + passage_translations")]
    VAL["Server exam_blocks() + Contract<br/>(text, table, blank, image)"]
    GRP["StructuredContent.tsx<br/>groupBlocks() ghep text + blank"]
    SW{"Re nhanh theo block.kind"}
    RT["text + spans[] + Evidence<br/>markedText() -> span / mark"]
    TB["table + table-scroll<br/>th/td + data-dictionary-field"]
    BL["blank (Part 6)<br/>button.blank-jump / filled span"]
    CSS["CSS Typography + Reflow<br/>(font-size, pre-wrap, dark/light)"]
    UI(["Native Selection, CSS.highlights,<br/>Evidence scrollIntoView"])
    DB --> VAL
    VAL --> GRP
    GRP --> SW
    SW -->|"kind=text"| RT
    SW -->|"kind=table"| TB
    SW -->|"kind=blank"| BL
    RT --> CSS
    TB --> CSS
    BL --> CSS
    CSS --> UI
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class DB slate;
    class VAL info;
    class GRP info;
    class SW warn;
    class RT primary;
    class TB primary;
    class BL purple;
    class CSS info;
    class UI primary;
```

---

## 5. Image + OCR Text Layer
> File: [05_image_ocr_text_layer.mmd](diagrams/05_image_ocr_text_layer.mmd) · [SVG](diagrams/05_image_ocr_text_layer.svg) · [Draw.io](diagrams/05_image_ocr_text_layer.drawio)

```mermaid
flowchart TD
    SRC(["Asset Anh / Scan PNG/WebP<br/>+ OCR JSON (norm x,y,w,h %)"])
    WRAP["div.ocr-stage<br/>(position: relative; aspect-ratio)"]
    L1["Layer 1: img / canvas<br/>(width: 100%; height: auto)"]
    L2["Layer 2: div.ocr-text-layer<br/>(position: absolute; inset: 0)"]
    SPN["Moi tu/dong = span<br/>left/top/width/height % + scaleX<br/>color: transparent; user-select: text"]
    L3["Layer 3: div.overlay-layer<br/>Evidence bbox + Annotator SVG"]
    SEL["User boi den tren anh<br/>-> Browser chon span trong Layer 2"]
    ACT(["Range.getBoundingClientRect()<br/>-> Mo Smart Dictionary & Highlight"])
    SRC --> WRAP
    WRAP -->|"Visual"| L1
    WRAP -->|"Text Overlay"| L2
    WRAP -->|"Highlights"| L3
    L2 --> SPN
    L1 --> SEL
    SPN -->|"Khong lech toa do"| SEL
    L3 --> ACT
    SEL --> ACT
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class SRC slate;
    class WRAP info;
    class L1 warn;
    class L2 info;
    class SPN purple;
    class L3 primary;
    class SEL info;
    class ACT primary;
```

---

## 6. Hybrid Rendering
> File: [06_hybrid_rendering.mmd](diagrams/06_hybrid_rendering.mmd) · [SVG](diagrams/06_hybrid_rendering.svg) · [Draw.io](diagrams/06_hybrid_rendering.drawio)

```mermaid
flowchart TD
    PSG[("Passage JSONB Blocks<br/>(Versioned trong PostgreSQL)")]
    CHK{"Kiem tra block.kind"}
    TXT["text / kv_meta / chat<br/>-> Structured HTML Flow"]
    TBL["table / receipt / schedule<br/>-> Semantic HTML table + scroll"]
    IMG{"image (Chart / Diagram / Scan)<br/>Co ocrSpans[]?"}
    IMGO["OcrImageBlock:<br/>img + transparent OCR span %<br/>+ bbox highlight"]
    IMGP["Plain figure + img<br/>+ alt text mo ta"]
    UNI(["Unified Interaction Surface<br/>(Selection + CSS.highlights + Evidence)"])
    PSG --> CHK
    CHK -->|"text / blank"| TXT
    CHK -->|"table"| TBL
    CHK -->|"image"| IMG
    IMG -->|"Co ocrSpans"| IMGO
    IMG -->|"Anh trang tri / thieu OCR"| IMGP
    TXT --> UNI
    TBL --> UNI
    IMGO --> UNI
    IMGP --> UNI
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class PSG slate;
    class CHK warn;
    class TXT primary;
    class TBL primary;
    class IMG info;
    class IMGO purple;
    class IMGP warn;
    class UNI primary;
```

---

## 7. Highlight & Text Selection
> File: [07_highlight_text_selection.mmd](diagrams/07_highlight_text_selection.mmd) · [SVG](diagrams/07_highlight_text_selection.svg) · [Draw.io](diagrams/07_highlight_text_selection.drawio)

```mermaid
flowchart TD
    EVT(["PointerUp / SelectionChange<br/>(Debounce 280ms)"])
    VAL["Kiem tra Range hop le<br/>Trong reading root & != UI controls"]
    CROSS{"Range co xuyen block<br/>hoac blank-marker?"}
    SINGLE["Single-block Anchor<br/>(passageId, blockId, field, startCp, endCp)"]
    MULTI["Multi-block / Blank-skip Anchor<br/>(Gom danh sach sub-anchors / bo blank)"]
    ACT{"Nguoi dung chon hanh dong"}
    DICT["Dictionary Highlight<br/>DB reading.dictionary_highlights<br/>-> CSS.highlights ('dictionary-*')"]
    NOTE["StudyNotes Annotator<br/>Highlight / Underline<br/>-> CSS.highlights ('study-*')"]
    EVD["System / AI Evidence<br/>-> mark[data-evidence] + bbox div"]
    EVT --> VAL
    VAL --> CROSS
    CROSS -->|"Khong"| SINGLE
    CROSS -->|"Co (cai tien)"| MULTI
    SINGLE --> ACT
    MULTI --> ACT
    ACT -->|"Luu tu / To mau"| DICT
    ACT -->|"To sang / Gach chan"| NOTE
    ACT -->|"Chua bai / Kiem tra"| EVD
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class EVT slate;
    class VAL info;
    class CROSS warn;
    class SINGLE primary;
    class MULTI purple;
    class ACT info;
    class DICT info;
    class NOTE purple;
    class EVD primary;
```

---

## 8. Smart Dictionary Integration
> File: [08_smart_dictionary_integration.mmd](diagrams/08_smart_dictionary_integration.mmd) · [SVG](diagrams/08_smart_dictionary_integration.svg) · [Draw.io](diagrams/08_smart_dictionary_integration.drawio)

```mermaid
flowchart TD
    SEL(["Chon tu / cum / cau<br/>(HTML text node hoac OCR span %)"])
    GUARD{"Kiem tra Mode Guard<br/>(Mock active -> chan 403)"}
    BLK(["Khoa popup & API<br/>(DICTIONARY_BLOCKED_DURING_MOCK)"])
    POST["POST /api/v1/dictionary/lookup<br/>(term, context, scope)"]
    RES["resolveDictionarySource()<br/>Khop text / table / ocrSpans<br/>-> Unicode CP + Fingerprint"]
    CACHE{"Tra Local Vocab -> PG Cache<br/>(dict_lexical / context / translation)"}
    HIT["Tra ket qua Cache ngay<br/>(~20ms)"]
    LLM["Goi AI Provider (Groq/Gemini)<br/>+ Luu Cache v2"]
    POP(["DictionaryPopup<br/>Nghia, Cum tu, Luu so, CSS.highlights"])
    SEL --> GUARD
    GUARD -->|"Mock Full/Mini"| BLK
    GUARD -->|"Practice / Review / Vocab"| POST
    POST --> RES
    RES --> CACHE
    CACHE -->|"Hit"| HIT
    CACHE -->|"Miss"| LLM
    HIT --> POP
    LLM --> POP
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class SEL slate;
    class GUARD danger;
    class BLK danger;
    class POST info;
    class RES info;
    class CACHE warn;
    class HIT primary;
    class LLM purple;
    class POP primary;
```

---

## 9. AI Evidence Mapping
> File: [09_ai_evidence_mapping.mmd](diagrams/09_ai_evidence_mapping.mmd) · [SVG](diagrams/09_ai_evidence_mapping.svg) · [Draw.io](diagrams/09_ai_evidence_mapping.drawio)

```mermaid
flowchart TD
    SRC(["AiSource: Passages<br/>(text, table, ocrSpans) + Question"])
    GEN["AI Explanation Output<br/>(evidence: passageId, blockId, quote)"]
    NORM["Chuan hoa NFC + Whitespace<br/>Quet text, table:* & ocrSpans"]
    MATCH{"Khop duy nhat trong<br/>block / cell / ocrSpan?"}
    FUZZ["Fallback: Fuzzy / Multi-line<br/>match + context window"]
    MISS["Danh dau INVALID_EVIDENCE<br/>-> state = needs_review"]
    OFF["Tinh Unicode code points<br/>[start, end] hoac bbox [x,y,w,h]"]
    RND(["evidenceFor() + StructuredContent<br/>Render mark[data-evidence] / bbox<br/>+ jumpToEvidence() scroll"])
    SRC --> GEN
    GEN --> NORM
    NORM --> MATCH
    MATCH -->|"Duy nhat (==1)"| OFF
    MATCH -->|"0 hoac >1"| FUZZ
    FUZZ -->|"Tim thay"| OFF
    FUZZ -->|"That bai"| MISS
    OFF --> RND
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class SRC slate;
    class GEN info;
    class NORM info;
    class MATCH warn;
    class FUZZ purple;
    class MISS danger;
    class OFF primary;
    class RND primary;
```

---

## 10. Recommended Import Pipeline
> File: [10_recommended_import_pipeline.mmd](diagrams/10_recommended_import_pipeline.mmd) · [SVG](diagrams/10_recommended_import_pipeline.svg) · [Draw.io](diagrams/10_recommended_import_pipeline.drawio)

```mermaid
flowchart TD
    IN(["PDF / Scan / XLSX Input"])
    DET["Stage 1: PDF Type Detection<br/>(Native vs Hybrid vs Scan)"]
    EXT["Stage 2: Layout + OCR Extraction<br/>(PP-Structure + PP-OCRv4 / PyMuPDF)"]
    BUILD["Stage 3: Canonical Package Builder<br/>Sinh text/table/blank/image+ocrSpans"]
    GATE{"Stage 4: Auto Audit Gate<br/>(validateContent + OCR Regex + Confidence)"}
    REV["Human-in-the-loop Review UI<br/>Doi chieu anh goc vs HTML/OCR"]
    PUB["Stage 5: Admin Import & Publish<br/>(mode=supersede, giu version cu)"]
    DB[("PostgreSQL reading.*<br/>content_packages + media_assets")]
    IN --> DET
    DET --> EXT
    EXT --> BUILD
    BUILD --> GATE
    GATE -->|"Canh bao / Conf < 80%"| REV
    REV -->|"Da duyet"| PUB
    GATE -->|"0 loi / 100% pass"| PUB
    PUB -->|"Transaction + Checksum"| DB
    classDef default fill:#f8fafc,stroke:#475569,color:#0f172a,stroke-width:1.5px;
    classDef primary fill:#ecfdf5,stroke:#059669,color:#064e3b,stroke-width:1.5px;
    classDef info fill:#eff6ff,stroke:#2563eb,color:#1e3a8a,stroke-width:1.5px;
    classDef warn fill:#fffbeb,stroke:#d97706,color:#78350f,stroke-width:1.5px;
    classDef danger fill:#fef2f2,stroke:#dc2626,color:#7f1d1d,stroke-width:1.5px;
    classDef purple fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:1.5px;
    classDef slate fill:#e2e8f0,stroke:#334155,color:#0f172a,stroke-width:1.5px;
    class IN slate;
    class DET info;
    class EXT info;
    class BUILD purple;
    class GATE warn;
    class REV danger;
    class PUB primary;
    class DB primary;
```
