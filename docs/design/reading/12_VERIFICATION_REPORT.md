# 12 — Báo cáo kiểm chứng TASK 04R

**2026-12-09 · Playwright với Chromium 159.0.8154.6.** Chạy trực tiếp từ file trên Windows, mỗi viewport trong browser context riêng. Lệnh `node .\design\reading-prototype\verify.cjs` tái tạo ảnh và [kết quả JSON](../../../design/reading-screenshots/verification.json). Báo cáo này xác nhận hành vi bản mẫu và không thay thế nghiệm thu TASK 13R.

| Ca | Đã kiểm chứng | Kết quả / ảnh thật |
| --- | --- | --- |
| V-01 Kho → cấu hình | Mở trang chủ, đến kho, tìm kiếm, loading, empty, error/thử lại, mở chi tiết. Full Reading có 100 vị trí, 12 câu nội dung và đồng hồ 75 phút chạy. | PASS · [Trang chủ](../../../design/reading-screenshots/01-home-laptop.png) · [Kho](../../../design/reading-screenshots/02-library-laptop.png) · [Cấu hình](../../../design/reading-screenshots/03-config-full.png) · [Lỗi kho](../../../design/reading-screenshots/10-library-error.png) |
| V-02 Làm Part 5 và lưu | Chọn Practice Part 5, phím A/B đổi đáp án, F đánh dấu, mũi tên chuyển câu, quay lại; reload giữ cờ và đáp án. | PASS · [Part 5](../../../design/reading-screenshots/04-exam-part5.png) |
| V-03 Làm Part 6–7 | Part 6 nhấn đúng chỗ trống; Part 7 có 1, 2 và 3 văn bản, có bảng, giữ vị trí đọc khi chuyển câu trong cùng nhóm trên desktop. | PASS · [Part 6](../../../design/reading-screenshots/05-exam-part6-laptop.png) · [Part 7](../../../design/reading-screenshots/06-exam-triple-laptop.png) |
| V-04 Nộp, kết quả và Review | Lỗi gửi khóa đáp án, retry tạo đúng một kết quả, tính 1 đúng/1 trống ở Part 5. Mini Reading 8 câu tự nộp khi mở lại sau hạn. Review theo Part/trạng thái, dẫn chứng, lưu từ/câu; lịch sử và Analytics đọc kết quả DEMO. | PASS · [Kết quả](../../../design/reading-screenshots/08-result.png) · [Review](../../../design/reading-screenshots/09-review-evidence.png) |
| V-05 Quản trị | Tạo Draft, nhập Part 5 và nhóm Part 7 hai văn bản, nhập key, validate, preview và publish vào kho. Upload JSON thật; Excel mô phỏng; gói sai có hai lỗi chặn, gói hợp lệ lưu Draft rồi publish. | PASS · [Dashboard](../../../design/reading-screenshots/11-admin-dashboard.png) · [Editor](../../../design/reading-screenshots/12-admin-question-editor.png) · [Lỗi import](../../../design/reading-screenshots/13-import-blocked.png) · [Preview](../../../design/reading-screenshots/14-import-preview.png) |
| V-06 Accessibility cơ bản | Tab tới skip link, phím tắt phòng thi, Escape đóng bảng câu mobile; kiểm 11 cặp chữ/nền token ≥4,5:1. Console và pageerror cuối cùng đều 0. | PASS trong phạm vi đo. |

| Viewport | Phòng thi | Overflow / vùng chạm | Ảnh |
| --- | --- | --- | --- |
| 1920×1080 | Split | Không tràn ngang; phương án 49 px, nút nộp 44 px | [1920](../../../design/reading-screenshots/07-triple-1920x1080.png) |
| 1366×768 | Split | Không tràn ngang; 49/44 px | [1366](../../../design/reading-screenshots/07-triple-1366x768.png) |
| 768×1024 | Split + dialog bảng câu | Không tràn ngang; 49/44 px | [768](../../../design/reading-screenshots/07-triple-768x1024.png) |
| 390×844 | Xếp dọc + dialog | Không tràn ngang; 49/44 px, bảng câu 100 vị trí | [390](../../../design/reading-screenshots/07-triple-390x844.png) · [Admin mobile](../../../design/reading-screenshots/15-admin-mobile-390.png) |
| 360×800 | Xếp dọc + dialog | Không tràn ngang; 49/44 px | [360](../../../design/reading-screenshots/07-triple-360x800.png) |

**Công cụ thực tế.** UI/UX Pro Max (đọc skill và chạy truy vấn design system), Playwright CLI/Node API qua Chromium cài sẵn (kiểm tương tác, viewport, Console, ảnh), Code Review Graph MCP (lập chỉ mục JavaScript), cùng kiểm ảnh trực quan. Console và layout được đo bằng Playwright.

**Giới hạn còn lại.** Full Reading hiển thị đủ 100 vị trí, 12 vị trí có nội dung và được chấm. Chỉ có điểm thô vì không có bảng quy đổi được duyệt. Tài khoản, quyền Admin, khôi phục và chấm là mô phỏng phía trình duyệt. Excel dùng fixture và ảnh dùng tham chiếu manifest. Chưa đánh giá screen reader, trình duyệt khác, thiết bị vật lý, chỉ số tải production, xung đột nhiều tab hoặc đồng bộ đa thiết bị. Việc duyệt mẫu 04R và cho phép mở 05R thuộc Product Owner.
