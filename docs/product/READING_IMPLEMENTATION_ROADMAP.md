# Lộ trình triển khai Reading

Giữ mã task theo CR-02. Từng task cần phê duyệt theo stage gate. Thứ tự dưới đây phát hành một lát cắt Admin → Published → Exam → Result → Review sớm, sau đó hoàn thiện các nhánh còn lại. Các mã M là gói trách nhiệm từ CR-01, có thể được dùng ở nhiều task.

| Task | Phạm vi và đầu ra | Phụ thuộc |
| --- | --- | --- |
| CR-02 | Đồng bộ PRD, backlog, phạm vi Reading, ca nghiệm thu và kế hoạch. | Quyết định PO và hồ sơ TASK 00–03. |
| TASK 04R | UI/UX Reading, design system, prototype Reading/luồng Admin; ưu tiên Part 5–7, bàn phím và responsive. | PO xác nhận G2.4, duyệt hoặc xác nhận trạng thái G3 và mở 04R. |
| TASK 05R | Kiến trúc, mô hình dữ liệu và API; ghi ADR-001 sau khi PO duyệt. Đặc tả test_version, dữ liệu media, quyền, deadline, logging và hợp đồng import/validation. | 04R và các quyết định liên quan từ [OD](12_OPEN_DECISIONS.md). 05R kế nhiệm phạm vi kiến trúc của TASK 07 cũ. |
| TASK 06R | Application Foundation, shell/design system, auth/quyền, hợp đồng dữ liệu và fixture DEMO tách rời. | 05R. M00–M03, M24. |
| TASK 12R · lát cắt sớm | Đường Admin tối thiểu nhận gói DEMO, ghi Draft, validate, preview, publish một bản hợp lệ. M18/M19/M20/M21/M22 ở mức cần để có một đề Reading trên kho. | 06R. Dùng snapshot/version thật của khung dữ liệu để 07R lấy bản Published. |
| TASK 07R | Kho và chi tiết Reading, cấu hình, Test Engine, renderer Part 5–7, Answer Manager, Navigation Manager. | 06R và lát cắt publish của 12R. M05–M07. |
| TASK 08R | Timer, Session, autosave/khôi phục, revision, khóa đáp án khi hết hạn. | 07R. M09/M10. |
| TASK 09R | Nộp idempotent và chấm, bảng quy đổi Reading có version, kết quả theo Part. | 08R và key đúng version qua 12R. M11. |
| TASK 10R | Review, enrichment và evidence, fallback dữ liệu thiếu; nghiệm thu lát cắt import → làm → nộp → chữa bằng DEMO. | 09R, dùng lại renderer 07R. M12. |
| TASK 11R | Dashboard, History, Analytics, Wrong Answer Notebook, Vocabulary Bookmark và luồng luyện lại. | 10R và dữ liệu kết quả 09R. M04, M13–M16. |
| TASK 12R · CR-03 | Một Owner, soạn đề và dẫn chứng, ảnh/bảng, nhập Excel/JSON, xuất nội dung và phiên bản, sao lưu/khôi phục local. | Lát cắt sớm của 12R, kết quả/chữa từ 09R–11R và [phạm vi sử dụng cá nhân](PERSONAL_USE_SCOPE.md). |
| TASK 13R | Integration Testing & Optimization, kiểm chức năng, responsive/bàn phím, hiệu năng, quyền và Zero-Code Onboarding. | 07R–12R hoàn tất. R-AC-01–05, TC-E2E-01, NFR và fixture DEMO. |
| TASK 14R | Reading Content: PO chuẩn bị/nhập và kiểm tra nội dung có quyền. | 13R xác minh pipeline bằng DEMO. Chuẩn bị hồ sơ nguồn nội dung có thể chạy song song. |
| TASK 15R | Reading Deployment: triển khai, backup/restore, monitoring, runbook và UAT phát hành Reading. | 13R đạt và PO xác nhận phạm vi nội dung công khai từ 14R. |
| Phase 2 | Listening Integration theo backlog, xác minh tương thích dữ liệu Reading. | PO phê duyệt sau Phase 1. |

**Lý do đưa một phần 12R lên trước 07R.** CR-01 yêu cầu runtime đọc nội dung Published thay vì dữ liệu gắn trong mã. Lát cắt 12R cung cấp nguồn đề thật cho khung runtime ngay từ đầu. UI quản trị đầy đủ, tất cả biến thể import và các công cụ vận hành vẫn thuộc 12R hoàn thiện.
