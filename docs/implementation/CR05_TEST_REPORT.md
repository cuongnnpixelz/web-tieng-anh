# CR-05 — Báo cáo kiểm thử

Môi trường dùng Next.js production, Windows, Chromium 159 và PostgreSQL 17 local. Dữ liệu DEMO được nhập trên database kiểm thử riêng.

## Hồi quy chức năng

| Kiểm tra | Kết quả |
| --- | --- |
| Build, typecheck, lint, quét bundle client | Pass. Quét 21 tệp client. |
| Unit và integration | 61 pass, 1 bỏ qua. Ca bỏ qua là benchmark quy mô 100–10.000 câu. |
| E2E Direct Access | 2 pass. Dashboard trực tiếp ở desktop/mobile, route Auth cũ trả 404. |
| E2E kho trống và quản lý đề | 1 pass. XLSX/JSON, upload, validate, publish, lọc năm, tiến độ theo đề, mở Practice đúng Part, phiên bản V1/V2 và ảnh. |
| E2E học tập | 4 pass. Lưu mục tiêu, lịch sử, thống kê, sổ câu sai, từ vựng, biên tập và Full Reading hết giờ. |
| E2E Reading Engine | 8 pass. Part 5–7, gồm nhóm đơn/đôi/ba, Mini, timer, tự lưu, xung đột tab, tiếp tục, nộp, chấm, Review, bản dịch và dẫn chứng. Đã dùng bàn phím để đóng danh sách câu và kiểm tra trả focus. |

## Hình ảnh và thao tác

Chụp 37 cặp ở các viewport 1920 × 1080, 1366 × 768, 768 × 1024, 390 × 844 và 360 × 800. Bộ ảnh gồm Dashboard, kho, cấu hình, Part 7, chữa đề, kết quả và quản lý đề trên cả năm viewport, thêm Part 5 và 6 ở laptop. Layout trước/sau đều qua phép đo không tràn ngang ở cấp trang. Bảng dài vẫn cuộn ở vùng bảng. Đồng hồ và danh sách phiên đang làm cập nhật theo thời điểm chụp.

- **Part 7 ở 1366 × 768.** Khung passage tăng từ 546 lên 598 px ở cỡ mặc định. Chế độ tập trung mở rộng thêm khung đọc và đưa danh sách câu vào hộp thoại. [Trước](../../artifacts/CR05/before/exam-part7-1366x768.png) · [Sau](../../artifacts/CR05/after/exam-part7-1366x768.png) · [Tập trung](../../artifacts/CR05/after/exam-focus-1366x768.png)
- **Chữa đề ở 1366 × 768.** Điểm bắt đầu hai khung đọc chuyển từ khoảng y=506 lên y=260. Thử cuộn khung câu hỏi xác nhận khung passage giữ vị trí. Nút dẫn chứng đưa focus đến đúng đoạn tô sáng. [Trước](../../artifacts/CR05/before/review-1366x768.png) · [Sau](../../artifacts/CR05/after/review-1366x768.png) · [Dark Mode](../../artifacts/CR05/after/review-dark-1366x768.png)
- **Tương phản.** Bốn cặp màu đại diện của chữ, tiêu đề, nút chính và mục điều hướng hiện tại đạt tối thiểu 7,92:1 ở bản sáng và 8,70:1 ở bản tối. Đây là phép đo lấy mẫu, cùng kiểm tra Tab, Escape, modal, cỡ chữ và focus. [Dữ liệu kiểm tra](../../artifacts/CR05/after/visual-checks.json)
- **Độ phản hồi.** Trên Chromium ở 1366 × 768, 30 thao tác đo nóng cho p95 chọn đáp án 1,9 ms và chuyển câu 16,9 ms. Chuyển câu ở Review đã cache có p95 17,7 ms. Chấm và trả kết quả 30 lượt Full Reading có p95 44 ms qua HTTP loopback.

[Ảnh trước](../../artifacts/CR05/before/) · [Ảnh sau](../../artifacts/CR05/after/) · [Giao diện tham khảo](../design/CR05_REFERENCE_UI_ANALYSIS.md)
