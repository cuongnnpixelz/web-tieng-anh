# 10 — Responsive và Accessibility

| Kích thước | Bố cục kỳ vọng |
| --- | --- |
| 1920×1080, 1366×768 | Container giới hạn độ rộng, passage/câu hỏi cuộn độc lập, bảng câu cố định bên phải trong workbench. |
| 768×1024 | Passage/câu hỏi còn hai panel, mở bảng câu bằng dialog để tăng chiều rộng. |
| 390×844, 360×800 | Passage và câu hỏi xếp dọc, jump hai chiều, timer và hành động nộp ở header; Form/Admin một cột, bảng cuộn trong container. |

Hỗ trợ skip link, focus visible, label/legend, text trạng thái, native dialog, Escape, cuộn bàn phím ở passage, thẻ ngôn ngữ Anh cho văn bản mẫu và reduced motion. Mục tiêu vùng chạm ≥44 px cho phương án, thao tác nộp và bảng câu trên tablet/mobile; bảng câu desktop dùng ô gọn. Độ tương phản được đo ở các cặp màu chức năng, phạm vi kiểm nghiệm ở [báo cáo](12_VERIFICATION_REPORT.md).

Playwright chạy viewport mô phỏng trong Chromium. Accessibility cơ bản kiểm qua bàn phím, tên điều khiển và tương phản token. Kiểm chứng reader và thiết bị thật ở giai đoạn tích hợp.
