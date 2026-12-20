# CR10.2 — Nghiên cứu Kiến trúc Hiển thị PDF, OCR & Highlight TOEIC Reading

> **Trạng thái**: `WAITING_FOR_APPROVAL` (Chỉ nghiên cứu, phân tích, thiết kế sơ đồ và đề xuất phương án; không sửa mã nguồn sản phẩm, database, cache hoặc cấu hình; không commit/push).  
> **Ngày thực hiện**: 2026-12-15 (`Asia/Ho_Chi_Minh`) · **Rà soát đối chiếu mã nguồn mới nhất**: 2026-12-19 (`VERIFIED`).  
> **Phạm vi**: Đối chiếu trực tiếp 3 website ([Đậu English](https://dauenglish.com), [ByeTOEIC](https://byetoeic.com), [ProTOEIC](https://protoeic.com)) trên phiên Chrome đã đăng nhập với dự án hiện tại (`D:\TOEIC-PRACTICE`), đề xuất kiến trúc chuyển đổi PDF scan và hiển thị/tương tác Part 5–7.

---

## 1. Quy ước phân loại kết luận

- **`VERIFIED`**: Đã kiểm chứng trực tiếp qua DOM Inspector, Computed CSS, Accessibility Snapshot, Selection/Range API, Network metadata được phép, hoặc đọc trực tiếp mã nguồn/artifact trong workspace.
- **`INFERRED`**: Suy luận kỹ thuật có căn cứ từ các bằng chứng `VERIFIED`, nhưng chưa nhìn thấy trực tiếp mã nguồn server của đối thủ.
- **`UNKNOWN`**: Chưa đủ dữ liệu kiểm chứng trong tập mẫu đã quan sát (không suy đoán).
- **`BLOCKED`**: Bị chặn bởi điều khoản, paywall hoặc cơ chế bảo vệ (không ghi nhận trang bị chặn trong phiên kiểm thử này; toàn bộ thao tác tuân thủ không khai thác API riêng, không vượt bảo vệ, không sao chép ngân hàng đề).

---

## 2. Tóm tắt kết quả cốt lõi

1. **Cả 3 website đối thủ đều dùng `Structured HTML Rendering`** (`VERIFIED`) cho Part 5, Part 6 và toàn bộ các mẫu Part 7 đã kiểm tra (Email/Thư, Tin nhắn, Hóa đơn/Biên lai, Quảng cáo, Bảng biểu, Double/Triple Passage). Không website nào dùng PDF Viewer (`PDF.js` `.textLayer` / `.annotationLayer`), `<canvas>` PDF, hay ảnh scan toàn trang phủ lớp chữ OCR `position: absolute`.
   - **Đậu English**: `Structured HTML` (`.lesson-html-container.html-responsive-content`) + lớp phủ `<svg class="absolute inset-0 h-full w-full pointer-events-none">` cho Annotator (lưu server qua `user_annotations`).
   - **ByeTOEIC**: `Structured HTML` (`html_template` + `segments`) + lớp phủ `<svg class="absolute inset-0 h-full w-full pointer-events-none">` cho Annotator + nút chỉnh cỡ chữ (`Giảm / Đặt lại / Tăng`).
   - **ProTOEIC**: `Structured HTML` (`<article>`, `<section>`, `<p>`, `<span>`, `<table>`) + tô dẫn chứng và từ vựng trực tiếp bằng `<mark>` đa màu (`data-system-highlight="true"`, `data-linked="true"`).
2. **Dự án hiện tại (`D:\TOEIC-PRACTICE`)** đã chuyển 618/621 đoạn ETS sang `Structured HTML` (`StructuredContent.tsx` + `CSS.highlights` + `<mark data-evidence>`), chỉ còn 3 đoạn giữ `image` thuần (`ETS 2023 Test 02 p-191-1`, `Test 04 p-191-1`, `Test 05 p-151-1`). Toàn bộ 23 PDF ETS đầu vào đều là **scan ảnh thuần (`pagesWithExtractableText: 0`)** (`VERIFIED` qua `ocr-source-checks.json`).
3. **Khuyến nghị kiến trúc: Phương án C — Hybrid Rendering (`Structured HTML` + `OcrImageOverlay`)**, nâng cấp ngay trên nền tảng hiện có (tái sử dụng ~80% DB/Engine) mà **không phải viết lại toàn bộ hệ thống**:
   - Văn bản, email, tin nhắn, bảng biểu chuẩn hóa → giữ **Structured HTML** (bổ sung `kv_meta`, `chat_thread`, `document_card` + sửa bug validator cho `table` evidence + hỗ trợ selection xuyên block/blank).
   - Ảnh minh họa, sơ đồ, biểu đồ hoặc PDF scan chưa biên tập → dùng **Image + OCR Text Layer** (`OcrImageBlock` với `ocrSpans[]` tọa độ `%`) để vừa giữ nguyên đồ họa gốc vừa **tra từ Smart Dictionary và tô dẫn chứng theo bounding box** được ngay trên ảnh.

---

## 3. Danh mục tài liệu trong thư mục

| Tài liệu | Nội dung chính |
| :--- | :--- |
| [01_WEBSITE_RENDERING_AUDIT.md](01_WEBSITE_RENDERING_AUDIT.md) | Bảng so sánh chi tiết 3 website qua DOM, CSS, Selection, Highlight, Font size, Evidence, Responsive & Network metadata |
| [02_PDF_AND_CURRENT_CODEBASE_ANALYSIS.md](02_PDF_AND_CURRENT_CODEBASE_ANALYSIS.md) | Phân tích PDF đầu vào, đối chiếu mã nguồn hiện tại (`OCR`, `Import`, `StructuredContent`, `Evidence`, `Dictionary`, `StudyNotes`) & nguyên nhân gốc rễ |
| [03_ARCHITECTURE_OPTIONS_AND_RECOMMENDATION.md](03_ARCHITECTURE_OPTIONS_AND_RECOMMENDATION.md) | So sánh 3 phương án (A: Structured HTML, B: Image + OCR Text Layer, C: Hybrid Rendering), đánh giá DB/chi phí và đề xuất |
| [04_FLOWCHARTS.md](04_FLOWCHARTS.md) | Tổng hợp 10 sơ đồ Mermaid bắt buộc kèm liên kết tới file `.mmd`, `.svg`, `.drawio` trong `diagrams/` |
| [demo-hybrid-sample.json](demo-hybrid-sample.json) | Dữ liệu mẫu tự tạo (`DEMO / TEST DATA`) minh họa khối `table`, `text`, và `image + ocrSpans[]` |
| [diagrams/](diagrams/) | Thư mục chứa đầy đủ 10 bộ sơ đồ × 3 định dạng (`.mmd`, `.svg`, `.drawio`) = 30 tệp |
