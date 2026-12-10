# 05 — Tiêu chí nghiệm thu Reading

Chỉ đánh dấu nghiệm thu khi có bằng chứng và PO duyệt gate. [Báo cáo TASK 03](product/13_PRD_ACCEPTANCE_REPORT.md) lưu các mốc trước CR-02. [Báo cáo CR-02](product/CHANGE_REQUEST_02_REPORT.md) ghi điều kiện mở 04R.

| Mốc | Tiêu chí |
| --- | --- |
| 04R | Có thiết kế và prototype luồng Learner/Admin Reading. Kiểm bàn phím, responsive, chia đôi desktop và xếp dọc mobile với Part 6–7 dài. |
| 05R | Có hợp đồng model/API, deadline, bảo mật/quyền, version bất biến, Import Excel/JSON và validation. Chứng minh mô hình có thể bổ sung Listening mà bảo toàn dữ liệu Reading; ADR-001 cần PO duyệt. |
| 06R–10R và lát cắt 12R | Có Foundation và dữ liệu tách rời, publish DEMO, render, autosave/khôi phục, nộp idempotent, chấm điểm và Review đúng version. |
| 11R và 12R hoàn thiện | Thống kê/lịch sử/sổ ôn Reading, CMS và báo lỗi đủ chức năng, Admin tạo đề, import, kiểm, preview, publish qua UI. |
| 13R | R-AC-01–05, AC-FINAL-01, NFR-01–06 và hồi quy quyền/version đạt. Kèm bằng chứng test; đề DEMO công khai rõ nhãn. |
| 14R–15R | PO xác nhận nội dung công khai có quyền sử dụng, UAT, cấu hình triển khai, HTTPS, backup/restore, monitoring và runbook. |

## Tiêu chuẩn kiến trúc và dữ liệu

1. **AC-ARCH-DD-01.** Xác minh mã nguồn ứng dụng không chứa dữ liệu đề, đáp án, bộ đề, media URL, lời giải hay bảng quy đổi gắn cứng.
2. **AC-ARCH-DD-02.** Publish v2 khi có phiên v1. Phiên đang làm và điểm/lịch sử/chữa đề của v1 giữ đúng câu, key, passage và version bảng.
3. **AC-ARCH-DD-03.** [DEMO Reading](product/10_DEMO_DATA_REQUIREMENTS.md) đủ Full Reading 100 câu/75 phút, Part 5–7 (30/16/54), Mini/Practice, văn bản 1–3 tài liệu, ảnh/bảng, dữ liệu đúng/sai và nhãn DEMO.

## AC-FINAL-01 — Zero-Code Reading Onboarding

Chạy [R-AC-01–05](product/READING_MVP_REQUIREMENTS.md#nghiệm-thu-phase-1) và TC-E2E-01 trên một Full Reading Test mới, khác fixture khởi tạo. Admin tạo hoặc import từ Excel/JSON, sửa lỗi, validate, preview và publish. Learner đăng nhập, chọn đề, cấu hình, làm Part 5–7, lưu/khôi phục, nộp đúng một lần, xem điểm, chữa, luyện lại rồi xem lịch sử và thống kê. Kiểm đường Guest hợp lệ, timeout, quyền, phiên bản cũ và thiếu enrichment/bảng quy đổi. Đề mới hoạt động ngay sau publish, không cần sửa mã hay triển khai lại.

Listening, audio, Full L&R và điểm tổng 990 có tiêu chí riêng khi mở [Phase 2](product/LISTENING_PHASE_2_BACKLOG.md).

## Bằng chứng nghiệm thu hồ sơ 05R

[Báo cáo 05R](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md) truy vết ma trận stack, nguồn repo, sáu sơ đồ, schema/ERD, OpenAPI, import, engineering và chi phí. Kiểm tĩnh hợp đồng và fixture đã thực hiện; kiểm DB/hiệu năng/restore là ca triển khai, chưa chạy. Điều kiện qua gate là PO duyệt ADR-001 và phạm vi 06R.
