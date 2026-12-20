# 03 — Thiết kế Phương án & So sánh Kiến trúc

---

## 1. So sánh Ba Kiến trúc Hiển thị

### Kiến trúc A: Structured HTML Rendering (Thuần HTML có cấu trúc)
Toàn bộ nội dung đề (văn bản, email, chat, hóa đơn, bảng) được chuẩn hóa qua pipeline OCR + DLA thành `Block` JSON (`text`, `table`, `blank`, `image` chỉ giữ khi thực sự là hình vẽ).
- **Ưu điểm**: Nhẹ nhất, tải nhanh, chữ sắc nét mọi mức zoom, đổi cỡ chữ mượt (`16px` → `20px`), responsive `390px` hoàn hảo, bôi đen tra từ & CSS Custom Highlight API chuẩn 100%, AI Evidence mapping theo code point chính xác tuyệt đối, tương thích 100% database `reading.*` hiện tại.
- **Nhược điểm**: Yêu cầu khâu chuyển đổi đầu vào (OCR + Layout Analysis + kiểm duyệt) phải chuẩn xác; nếu giữ 100% chỉ text sẽ mất thông tin trực quan của biểu đồ/bản đồ/sơ đồ nếu không giữ ảnh đi kèm.

### Kiến trúc B: Image + OCR Text Layer (Giữ nguyên ảnh scan + lớp chữ phủ trong suốt)
Render trang/đoạn đọc bằng `<img>` (hoặc `<canvas>` PDF.js) kèm `<div class="ocr-text-layer">` chứa các `<span>` đặt bằng `position: absolute` (tọa độ `%` từ bbox OCR).
- **Ưu điểm**: Bảo toàn 100% bố cục in gốc (logo, khung viền, cột báo, biểu đồ, bảng phức tạp) với công sức biên tập tối thiểu; vẫn cho phép người dùng bôi đen chữ vô hình để tra từ hoặc tô dẫn chứng theo bbox.
- **Nhược điểm**:
  1. **Responsive kém trên mobile `390px`**: Ảnh chữ 2 cột bị thu nhỏ làm cỡ chữ thực tế trên điện thoại bé xíu (người dùng phải pinch-zoom ngang dọc).
  2. **Không đổi được cỡ chữ** (`Tăng/Giảm cỡ chữ` không reflow được ảnh).
  3. **Bôi đen/Highlight phụ thuộc 100% vào độ chính xác của bbox OCR**: nếu bbox lệch dòng, đọc thứ tự cột sai hoặc OCR nhận nhầm `I`/`l`/`1`, thao tác bôi đen sẽ nhảy cóc và tra từ sai từ.
  4. **Dung lượng nặng & tốn băng thông/storage**: mỗi bài Part 7 tải nhiều ảnh độ phân giải cao (200–500 KB/ảnh × 27 đoạn/đề) thay vì vài KB JSON.

### Kiến trúc C: Hybrid Rendering (Khuyến nghị)
Kết hợp ưu thế của A và B ngay trên cùng một `StructuredContent` engine:
1. **Mặc định dùng Structured HTML** cho toàn bộ văn bản đọc, email, tin nhắn, bài báo, bảng biểu, lịch trình, chỗ trống Part 6 đã qua DLA + kiểm định.
2. **Dùng Image + OCR Text Layer (`OcrImageBlock`)** có chọn lọc cho:
   - Các khối **biểu đồ, sơ đồ quy trình, bản đồ, voucher/ảnh có chữ đồ họa** (ví dụ 3 đoạn giữ ảnh ETS 2023 và các biểu đồ cột/tròn Part 7).
   - **Trạng thái chuyển tiếp (Fast Import)**: khi người dùng vừa tải lên một PDF scan mới muốn học/làm bài ngay lập tức trong lúc chờ kiểm định/biên tập sang Structured HTML.

---

## 2. Bảng Đánh giá Tổng hợp (8 Tiêu chí)

| Tiêu chí | A. Structured HTML | B. Image + OCR Text Layer | C. Hybrid Rendering *(Đề xuất)* |
| :--- | :--- | :--- | :--- |
| **1. Độ chính xác chữ** | Rất cao *(sau kiểm định)* | Phụ thuộc trực tiếp OCR thô; sai sót hiện hữu ở lớp ẩn làm tra từ sai | **Rất cao** *(text đã kiểm định + ảnh giữ nguyên số liệu gốc trên biểu đồ)* |
| **2. Bảo toàn bố cục** | Cao nếu có DLA + block `kv_meta`/`chat`/`table` | Tuyệt đối theo bản in gốc, nhưng dính nhiễu/lề scan | **Tối ưu**: văn bản sạch + đồ họa nguyên bản |
| **3. Tốc độ & Băng thông** | **Rất nhanh** (~10–40 KB JSON/nhóm) | Chậm & nặng (tải ảnh 150–600 KB/đoạn, tăng egress) | **Nhanh**: 95%+ là JSON nhẹ, chỉ tải ảnh khi có hình/biểu đồ |
| **4. Responsive (`390px`) & Font size** | **Xuất sắc**: tự xuống dòng, đổi cỡ chữ không vỡ | **Kém**: thu nhỏ ảnh gây khó đọc trên mobile, không đổi cỡ chữ | **Xuất sắc** cho phần đọc; biểu đồ cho phép zoom/pan + fallback bảng tùy chọn |
| **5. Highlight & Text Selection** | **Chuẩn xác**: `CSS.highlights` bền vững khi reflow | Dễ nhảy vùng chọn nếu OCR lệch cột; highlight theo bbox dễ lệch khi resize nếu không dùng `%` | **Chuẩn xác** trên HTML; bbox `%` ổn định trên `OcrImageBlock` |
| **6. Dẫn chứng (Evidence)** | Chính xác tới từng Unicode code point trong `text` & `table` | Chỉ khoanh vùng bbox trên ảnh; khó khớp offset ngữ nghĩa nếu OCR lỗi | Hỗ trợ **cả hai**: code point cho HTML/table và `bboxPct` cho ảnh biểu đồ |
| **7. Chi phí vận hành** | Chi phí OCR một lần lúc import (0đ nếu chạy local `PaddleOCR`/`Tesseract`), runtime cực rẻ | Tốn storage & egress phục vụ hàng trăm ảnh/phiên thi | **Tối ưu chi phí**: giữ giới hạn \$0–\$50/tháng (`D-05R-01`), chạy OCR offline/local |
| **8. Tương thích DB hiện tại (`reading.*`)** | **100%** (đang chạy sẵn) | Cần schema/component mới cho toàn bộ tọa độ trang, phá vỡ `evidence_refs` hiện tại | **98% tương thích ngược**: giữ nguyên mọi bảng `reading.*`, chỉ mở rộng field tùy chọn `ocrOverlay` trong JSONB `blocks` |

---

## 3. Khuyến nghị Triển khai theo Giai đoạn (Chờ Phê duyệt PO)

1. **Giai đoạn 1 — Khắc phục ngay không đổi Schema DB (Quick Wins)**:
   - Sửa `content-validation.ts` cho phép `evidence` trỏ vào `table` block (`table:row:col`) — đồng bộ với `evidence.ts` và `ai-content.ts`.
   - Nâng cấp `use-text-selection.ts` cho phép bôi đen xuyên `<button class="blank-marker">` của Part 6 (bỏ qua text marker khi trích xuất `term`) và nâng cấp `ai-content.ts` thêm fallback khớp whitespace/đa dòng khi tìm dẫn chứng.
   - Bổ sung nút chỉnh cỡ chữ (`Nhỏ / Chuẩn / Lớn / Rất lớn`) như ByeTOEIC ngay trong `exam-controller.tsx` / `review-controller.tsx`.
2. **Giai đoạn 2 — Nâng cấp Pipeline Nhập PDF (`PaddleOCR PP-Structure` + `PyMuPDF`)**:
   - Xây dựng công cụ chuyển đổi offline `scripts/pdf-to-package/` tích hợp `PDF Type Detection` → `PP-Structure` (tách cột, nhận diện `table`, crop `figure` kèm `ocrOverlay`) → tự động tạo gói JSON v1 + báo cáo độ tin cậy.
3. **Giai đoạn 3 — Kích hoạt `OcrImageBlock` cho Hybrid Rendering**:
   - Mở rộng `reading.exam_blocks()` giữ `ocrOverlay` (`spans[]` với `bboxPct`) trên `image` block và nâng cấp `StructuredContent.tsx` render `<OcrImageStage>` (lớp chữ `transparent` chọn từ + lớp `<div class="evidence-bbox">` tô dẫn chứng trên biểu đồ).
