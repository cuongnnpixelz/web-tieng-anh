# 08 — Question, Passage và Evidence

| Định dạng | Ưu điểm | Hạn chế |
| --- | --- | --- |
| Plain text | Dễ nhập và an toàn khi render như text | Thiếu bảng, ảnh, anchor và marker có ID. |
| Markdown | Dễ biên tập nội dung đơn giản | Render, HTML tùy biến và offset evidence cần hợp đồng riêng. |
| Rich text editor document | Biên tập trực quan | Tăng coupling vào editor và migration. |
| Sanitized HTML | Có thể tích hợp với nguồn legacy | Sanitizer và anchor phức tạp; dễ mở rộng bề mặt XSS. |
| **Structured JSON block** | Allowlist, dễ ánh xạ Excel/JSON và anchor bền | Cần typed renderer và adapter editor. Chọn cho 05R. |

Passage lưu block array cục bộ theo passage, mỗi block có `id/kind` và trường theo kind. `text` là plain Unicode, bảng gồm headers/rows đủ cột, ảnh dùng asset ID + alt, `blank` tham chiếu câu thuộc cùng nhóm. Renderer escape text, không nhận raw HTML, link không tin cậy, remote URL hoặc DOM script qua import. Translation optional chứa block text/table. Passage category bao gồm text, email, notice, advertisement, article, schedule, form. Marker có thể xen giữa các block text; phần hiển thị layout của đoạn có marker dựa trên renderer, không nhúng đáp án vào marker.

| Part | Bắt buộc | Tùy chọn |
| --- | --- | --- |
| 5 | Câu độc lập, prompt có chỗ trống theo nội dung, 4 option phân biệt, key đúng một option | Dịch, giải thích, từ loại/ngữ pháp, từ vựng. |
| 6 | Nhóm bốn câu, một passage theo thứ tự, đúng một marker cho từng câu, 4 option và key | Dịch passage/câu, lời giải theo ngữ cảnh, evidence text block. |
| 7 | Nhóm có 1–3 passage theo thứ tự, ≥1 câu trong nhóm, 4 option và key | Ảnh/bảng, dịch, lời giải, dẫn chứng, từ vựng. |

Evidence gồm passage ID cùng nhóm, block ID kiểu text và khoảng code point `[start,end)` trên đúng dữ liệu version. Normalize NFC **trước** khi sinh offset, validate vượt biên hoặc block không hợp lệ, map sang chỉ số UTF-16 khi render JS. Khi clone và sửa văn bản, đánh dấu evidence liên quan cần xác nhận lại; không bắt buộc enhancement nếu chưa có. Tái dùng projection public cho thi và hiển thị passage Review; lớp Review bổ sung marker đã điền, option rationale, dịch và highlight. [Schema nhập](../../contracts/reading-import.schema.json) · [Mẫu](../../templates/reading-import-example.json).
