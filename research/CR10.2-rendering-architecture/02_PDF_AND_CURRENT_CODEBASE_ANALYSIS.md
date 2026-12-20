# 02 — Phân tích PDF Đầu vào & Đối chiếu Mã nguồn Dự án Hiện tại

---

## 1. Phân tích PDF đầu vào (Input PDF Analysis)

### 1.1. Thực trạng các file PDF hiện có trong workspace (`VERIFIED`)

Theo kết quả kiểm tra bằng `PyMuPDF` (`fitz`) trong [ocr-source-checks.json](../../artifacts/CR10/ocr-source-checks.json) và [cr10-ocr-source-audit.py](../../scripts/cr10-ocr-source-audit.py):
- Toàn bộ **23 file PDF ETS local** (gồm ETS 2023 Test 01–10, ETS 2024 Test 01–10, và các đề ETS 2025) đều có **`pagesWithExtractableText: 0`** trên tổng số 29–31 trang/đề.
- Đây là **PDF thuần ảnh quét (Scanned Image PDF)** — không có text stream, không có font glyph map, không có layout vector.

### 1.2. Phân tách rõ phương pháp đối thủ vs suy luận vs đề xuất

| Góc nhìn | Phương pháp | Mức độ chắc chắn | Căn cứ |
| :--- | :--- | :--- | :--- |
| **Đối thủ thực sự dùng khi hiển thị** | **Structured HTML Rendering** (`<p>`, `<span>`, `<table>`, `<article>`). Đậu & Bye phủ `<svg>` Annotator; Pro tô `<mark>` inline. | `VERIFIED` | DOM Inspector, Computed CSS, Selection/Range, và Network metadata (`html_template`, `segments`, `get_mock_passages_by_test_parts`). |
| **Đối thủ dùng công cụ OCR/PDF nào ở backend** | Không xác minh được (không khẳng định đối thủ dùng PaddleOCR, Tesseract hay PDF.js ở backend). | `UNKNOWN` / `INFERRED` | Không có quyền truy cập pipeline admin/server của đối thủ; chỉ suy luận rằng dữ liệu HTML sạch của họ được số hóa/biên tập trước ở backend. |
| **Dự án hiện tại đang dùng** | **Tesseract OCR cục bộ** (sinh `.tsv`, `.clean.tsv`, `.v3.tsv`) + rà soát bằng `cr10-ocr-audit.mjs` & `cr10-ocr-source-audit.py` + chuyển thành JSON `blocks` (`text`, `table`, `blank`, `image`) nhập qua Admin `supersede`. | `VERIFIED` | `READING_ALL_TEXT_CONVERSION_REPORT.md`, `cr10-ocr-lib.mjs`, `cr10-ocr-source-audit.py`. |
| **Đề xuất cho dự án khi nhận PDF mới** | **Pipeline 2 nhánh theo PDF Type Detection**: *(1)* Native/Hybrid PDF dùng `PyMuPDF` tách vector + kiểm tra text layer; *(2)* Scan PDF dùng **Document Layout Analysis (`PaddleOCR PP-Structure`)** + **`PP-OCRv4` / `SLANet`** (hoặc `OCRmyPDF` sandwich cho bước lưu trữ/đối chiếu), xuất ra **Hybrid JSON (`Structured HTML` + `OcrImageOverlay`)**. | `PROPOSED` | Khắc phục trực tiếp lỗi mất cột/mất bảng của Tesseract thuần và giải quyết bài toán biểu đồ/ảnh scan có thể tra từ. |

### 1.3. Vai trò các công cụ tham chiếu trong hệ sinh thái (`PDF.js`, `PaddleOCR`, `OCRmyPDF`)

- **`mozilla/pdf.js`**: Chia 3 lớp tách biệt (Core Web Worker → Display Canvas Layer → Transparent `.textLayer` dùng CSS `transform: matrix(...)` → Interactive `.annotationLayer`). Phù hợp để xem PDF nguyên bản, nhưng nếu dùng trực tiếp làm giao diện thi TOEIC sẽ **mất khả năng responsive reflow** trên mobile `390px` và **không giữ được cấu trúc khối ngữ nghĩa** (email, chat, bảng, chỗ trống Part 6 bấm được). Tuy nhiên, kỹ thuật **Transparent Text Layer theo tọa độ** của `PDF.js` rất hữu ích khi áp dụng thu gọn lên **ảnh biểu đồ / sơ đồ đơn lẻ** (`OcrImageBlock`).
- **`PaddlePaddle/PaddleOCR` (`PP-Structure`)**: Cung cấp **Document Layout Analysis (DLA)** (phát hiện `text`, `title`, `table`, `figure`), **Table Recognition (`SLANet`)** sinh trực tiếp cấu trúc bảng HTML/cell bbox, và **Multi-column Reading Order Recovery**. Đây là mảnh ghép còn thiếu lớn nhất so với pipeline Tesseract TSV phẳng hiện tại của dự án.
- **`ocrmypdf/OCRmyPDF`**: Dùng Tesseract để tạo **Sandwich PDF** (giữ nguyên lớp ảnh gốc ở dưới + chèn lớp chữ vô hình `Text Rendering Mode 3` khớp tọa độ ở trên), đồng thời hỗ trợ deskew/clean (`unpaper`). Hữu ích làm bước tiền xử lý chuẩn hóa hoặc tạo bản PDF tra cứu lưu trữ cho Admin, hơn là làm engine render trực tiếp cho người học.

---

## 2. Đối chiếu toàn diện với Mã nguồn Dự án Hiện tại

Đã đọc và kiểm chứng trực tiếp: [structured-content.tsx](../../src/features/reading/structured-content.tsx), [evidence.ts](../../src/features/reading/evidence.ts), [ai-content.ts](../../src/features/reading/ai-content.ts), [exam-controller.tsx](../../src/features/reading/exam-controller.tsx), [exam-panels.tsx](../../src/features/reading/exam-panels.tsx), [review-controller.tsx](../../src/features/reading/review-controller.tsx), [study-notes.tsx](../../src/features/reading/study-notes.tsx), [study-notebook.tsx](../../src/features/reading/study-notebook.tsx), [use-text-selection.ts](../../src/features/dictionary/use-text-selection.ts), [dictionary-provider.tsx](../../src/features/dictionary/dictionary-provider.tsx), [dictionary-service.ts](../../src/features/dictionary/dictionary-service.ts), [dictionary-popup.tsx](../../src/features/dictionary/dictionary-popup.tsx), [word-highlight.tsx](../../src/features/dictionary/word-highlight.tsx), [content-contract.ts](../../src/features/imports/content-contract.ts), [content-validation.ts](../../src/features/imports/content-validation.ts), [content-write.ts](../../src/features/imports/content-write.ts), [content-service.ts](../../src/features/imports/content-service.ts), [content-media.ts](../../src/features/imports/content-media.ts), [xlsx-import.ts](../../src/features/imports/xlsx-import.ts), [cr10-ocr-audit.mjs](../../scripts/cr10-ocr-audit.mjs), [cr10-ocr-lib.mjs](../../scripts/cr10-ocr-lib.mjs), [cr10-ocr-source-audit.py](../../scripts/cr10-ocr-source-audit.py), và các migration `reading.*`.

### 2.1. Điểm giống và Điểm khác biệt với 3 website

- **Điểm giống (`VERIFIED`)**:
  1. Đều render đề Reading bằng **Structured HTML** (`<p>`, `<span>`, `<table>`, `<strong>`, `<em>`, `<u>`), hỗ trợ responsive reflow `390px` và split-pane desktop.
  2. Đều dùng `Selection` / `Range` trên DOM text node để kích hoạt Smart Dictionary popup.
  3. Đều hỗ trợ tô sáng/gạch chân cá nhân và dẫn chứng câu hỏi trong chế độ học/chữa.
- **Điểm khác biệt (`VERIFIED`)**:
  1. **Highlight cá nhân**: Đậu & Bye dùng **SVG overlay (`pointer-events-none`)** phủ lên container HTML; Pro dùng **inline `<mark>`**; dự án hiện tại dùng **CSS Custom Highlight API (`CSS.highlights`: `study-highlight`, `study-underline`, `dictionary-*`)** giúp **không làm vỡ cấu trúc DOM text node** và **tự động đi theo text khi reflow/đổi cỡ chữ**.
  2. **Kiểm soát an toàn XSS & Schema**: Dự án hiện tại chặn triệt để raw HTML (`UNSAFE_TEXT` trong `content-validation.ts` dòng 13–14) và ép mọi nội dung đi qua `Block` JSON có schema chặt + `version_id` bất biến; trong khi Đậu (`lesson-html-container`) và Bye (`html_template`) dùng HTML template trực tiếp cho từng bài đọc.
  3. **Chế độ Mock nghiêm túc**: Dự án khóa hoàn toàn từ điển, đáp án, lời giải và dẫn chứng ở cả tầng HTTP lẫn PostgreSQL (`reading.dictionary_assert_allowed()`, mã lỗi `P0903`).

### 2.2. Nguyên nhân gốc rễ các vấn đề hiện tại (`VERIFIED` trong mã nguồn)

#### A. Nguyên nhân mất bố cục (Layout Loss)
1. **Thiếu bước Document Layout Analysis (DLA) tự động trước import**: PDF ETS đầu vào có `pagesWithExtractableText: 0`. Pipeline Tesseract TSV cũ chỉ xuất văn bản tuyến tính nên dễ trộn 2 cột cạnh nhau hoặc làm phẳng bảng biểu thành các dòng text rời rạc (trong 23 đề ETS chỉ có 10 `table` HTML, 27 đoạn/bảng phải sửa tay lại theo `READING_ALL_TEXT_CONVERSION_REPORT.md`).
2. **Hạn chế trong `StructuredContent.tsx` (dòng 66–96, 202–254)**:
   - `groupBlocks()` chỉ gộp chuỗi `text + blank + text` cho Part 6; mọi `text` block khác bị tách thành `<p>` riêng biệt.
   - Chưa có block/container ngữ nghĩa cho **Email header grid** (hiện ghép vào `role: "meta"` một khối `pre-wrap`), **Chat bubble alignment** (trái/phải người nói), hay **tách khung từng tài liệu con** trong Double/Triple Passage trên cùng một `passage` (chỉ có đường kẻ `dividerBefore` nét đứt).

#### B. Nguyên nhân OCR sai
1. **Đặc thù scan & Tesseract**: Nhầm lẫn các ký tự hình dạng gần giống sau dấu câu hoặc trong số liệu: `I`/`l`/`1`/`|` (`OCR_PUNCTUATION_LETTER`, `OCR_ISOLATED_BAR`, `OCR_LETTER_DIGIT_MIX`), hậu tố thời gian (`OCR_TIMESTAMP_SUFFIX`), cắt ảnh lề thiếu (như 2 nhóm ETS 2024 Test 06), hoặc sót câu hỏi/chỉ dẫn trang vào ảnh đoạn đọc (`POSSIBLE_QUESTION_CROP_RESIDUE`, `PAGE_INSTRUCTION_RESIDUE` trong `cr10-ocr-lib.mjs` dòng 31–43).
2. **Thiếu lớp OCR phụ trợ cho 3 ảnh sơ đồ/minh họa còn giữ lại**: `ETS 2023 Test 02 p-191-1`, `Test 04 p-191-1`, `Test 05 p-151-1` vẫn là `image` block thuần, không kèm chữ.

#### C. Nguyên nhân Highlight, Dẫn chứng (Evidence) và Smart Dictionary bị lỗi
1. **Bug chênh lệch giữa `content-validation.ts` và `evidence.ts` / `ai-content.ts` đối với Bảng (`table`)**:
   - `evidence.ts` (dòng 36–57) và `ai-content.ts` (dòng 190–205) **đã hỗ trợ** dẫn chứng trong ô bảng qua `field: "table:header:c"`, `"table:r:c"`, `"table:caption"`.
   - Nhưng `content-validation.ts` dòng 373 lại kiểm tra `block?.kind !== "text"` khi import JSON! Do đó dẫn chứng biên soạn đặt vào ô bảng bị validator chặn lúc nhập đề.
2. **AI Evidence Mapping cứng nhắc (`ai-content.ts` dòng 207–220)**:
   - Tìm khớp chính xác `text.indexOf(normalized)` trong phạm vi **1 block/cell đơn lẻ** và đòi hỏi `matches.length === 1`. Nếu AI trích câu vắt qua 2 `<p>` block, hoặc câu/cụm xuất hiện 2 lần, hoặc khác xuống dòng (`\n` vs space), toàn bộ `evidenceOffsets` bị đánh lỗi `INVALID_EVIDENCE` và bị ẩn sạch (`aiEvidence` dòng 13 trả `[]`).
3. **Smart Dictionary gãy khi bôi đen qua chỗ trống Part 6 hoặc xuyên block**:
   - `use-text-selection.ts` dòng 35–37 kiểm tra `for (const control of root.querySelectorAll(ignored)) if (range.intersectsNode(control)) return null;`. Vì `Blank` trong `structured-content.tsx` dòng 38 render thành `<button class="blank-marker">`, việc bôi đen cụm từ đi ngang chỗ trống Part 6 sẽ chạm `<button>` và **bị hủy selection**!
   - `dictionary-service.ts` dòng 146–174 đối chiếu chuỗi chọn vào từng `field` đơn lẻ trong `sourceFields()`. Bôi đen xuyên 2 `<p>` block hoặc xuyên bảng làm `resolveDictionarySource()` trả `422 TEXT_OUTSIDE_SOURCE`.
4. **StudyNotes Annotator (`study-notes.tsx` dòng 118–148, 182)**:
   - Ép `source === sourceFor(range.endContainer)` (chỉ tô sáng/gạch chân được trong **1 block/1 ô bảng đơn lẻ**, không bôi đen xuyên 2 đoạn).
   - Dùng UTF-16 `.length` (`range.toString().length`, `source.textContent?.slice(clip.start, clip.end)`) thay vì code point NFC như `Evidence` và `Dictionary`.
5. **Bất lực trên `image` block**: Cả `Evidence`, `Smart Dictionary`, lẫn `StudyNotes` đều bỏ qua `kind: "image"` vì `<img>` không chứa text node.

---

## 3. Khả năng giữ ảnh nhưng vẫn tra từ được & Cải thiện không viết lại engine

### 3.1. Giữ nguyên ảnh nhưng vẫn tra từ được: **HOÀN TOÀN KHẢ THI**
- Bằng cách thêm metadata **`ocrOverlay` (tọa độ `%` theo `width`/`height` gốc của ảnh)** cho `image` block và render một `<div class="ocr-text-layer">` phủ khớp `<img>` (`position: relative` bọc ngoài; các `<span>` con `position: absolute`, `left/top/width/height` theo `%`, `color: transparent`, `user-select: text`).
- Vì các `<span>` là **DOM text node thực sự**, `useTextSelection`, `WordHighlights`, `StudyNotes`, và `resolveDictionarySource` hoạt động ngay trên chữ của ảnh mà không cần sửa cơ chế `Selection`/`Range`.

### 3.2. Cải thiện mà không viết lại toàn bộ engine: **KHẢ THI (~80% tái sử dụng)**
1. **Database (`reading.*`)**: Giữ nguyên toàn bộ bảng `test_versions`, `passages`, `questions`, `exam_sessions`, `practice_checks`, `ai_explanations`, `dictionary_*`. Chỉ cần mở rộng hàm SQL `reading.exam_blocks()` giữ thêm field tùy chọn `ocrOverlay` trong JSONB `blocks` của `image` (non-breaking migration).
2. **Renderer (`structured-content.tsx`)**: Giữ nguyên `StructuredContent` (`text`, `table`, `blank`), chỉ thêm component `<OcrImageStage>` cho `image` có `ocrOverlay` và lớp `<mark>`/`<div>` bbox cho dẫn chứng trên ảnh.
3. **Validator & Selection**: Sửa 3 điểm cục bộ tại `content-validation.ts` (cho phép `table` evidence), `use-text-selection.ts` (bỏ qua `<button class="blank-marker">` khi kiểm tra giao cắt), và `study-notes.tsx` (hỗ trợ multi-anchor khi bôi đen xuyên block).

---

## 4. Đối chiếu Trạng thái Mã nguồn Hiện hành (`VERIFIED` ngày 2026-12-19)

Kiểm tra trực tiếp working tree hiện tại cho thấy đợt triển khai **CR10.2 ngày 2026-12-15** đã hiện thực phần lớn khung Hybrid Rendering ở local (chưa áp dụng migration lên server `:3000` đang chạy và chưa commit/push), đồng thời vẫn còn một số khoảng trống mở cần PO quyết định:

| Hạng mục | Trạng thái 2026-12-19 (`VERIFIED`) | Tệp kiểm chứng |
| :--- | :--- | :--- |
| **Hybrid `OcrImageStage` + `.ocr-text-layer`** | **Đã có trong mã nguồn**: `image` block hỗ trợ `ocrOverlay` (`sourceWidth`, `sourceHeight`, `spans[].bboxPct`), render lớp chữ `transparent` kèm `<mark data-evidence>` theo `field: "ocr:<spanId>"`. | [structured-content.tsx](../../src/features/reading/structured-content.tsx#L263-L317) |
| **Validator & Evidence cho `table:*` và `ocr:*`** | **Đã khắc phục**: `content-validation.ts` đã gọi `resolveBlockFieldText(block, ref.field)`, đồng bộ với `evidence.ts` và `ai-content.ts`. | [content-validation.ts](../../src/features/imports/content-validation.ts#L406-L420), [evidence.ts](../../src/features/reading/evidence.ts#L23-L60) |
| **Selection xuyên `.blank-marker` Part 6** | **Đã khắc phục**: `use-text-selection.ts` đổi selector loại trừ sang `button:not(.blank-marker)` và strip `.blank-marker` trước khi chuẩn hóa `term`/`context`. | [use-text-selection.ts](../../src/features/dictionary/use-text-selection.ts#L13-L62) |
| **StudyNotes xuyên block** | **Đã nâng cấp một phần**: `resolveClipContainer()` hỗ trợ gom `sharedBlock` (`__block__`) và `sharedPassage` (`__passage__`); tuy nhiên cần lưu ý đồng bộ chuẩn offset code point NFC so với UTF-16 `.length`. | [study-notes.tsx](../../src/features/reading/study-notes.tsx#L26-L79) |
| **Nút chỉnh cỡ chữ Reading** | **Đã có**: 4 mức cỡ chữ (`compact`/`standard`/`large`/`xlarge`) tại `reading-font-control.tsx`. | [reading-font-control.tsx](../../src/features/reading/reading-font-control.tsx) |
| **Pipeline `PDF -> Canonical JSON`** | **Đã có khung offline**: `scripts/pdf-to-package/pipeline.py` đã cài `classify_pdf_page()` (`native_digital` / `hybrid_sandwich` / `scanned_image`), XY-cut và trích xuất bảng PyMuPDF. **Khoảng trống còn mở**: Python 3.12 local hiện **chưa cài `paddleocr` và `ocrmypdf`** (`pypdf=True`, `fitz=True`, `tesseract.exe` sẵn có), nên nhánh OCR scan hiện đang fallback về Tesseract TSV. | [pipeline.py](../../scripts/pdf-to-package/pipeline.py#L49-L120) |
| **Semantic Layout Wrappers (`kv_meta`, `chat_thread`, `document_card`)** | **Chưa bổ sung**: `structured-content.tsx` vẫn gom email header vào `role: "meta"` phẳng và ngăn tài liệu bằng `dividerBefore`. | [structured-content.tsx](../../src/features/reading/structured-content.tsx#L136-L173) |
| **Migration DB Hybrid** | **Đã có file SQL, chưa rollout lên `:3000`**: `20261215120000_reading_hybrid_ocr_overlay.sql` (cột nullable `evidence_refs.field`, cập nhật `reading.exam_blocks`). | [20261215120000_reading_hybrid_ocr_overlay.sql](../../supabase/migrations/20261215120000_reading_hybrid_ocr_overlay.sql) |
