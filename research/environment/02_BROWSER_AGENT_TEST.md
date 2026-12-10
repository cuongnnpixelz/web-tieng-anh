# 02 — Kiểm chứng Antigravity Browser Agent

- **Công cụ**: Built-in `browser` subagent (`Model: "flash"`)
- **Phân loại kết quả**: **`PASS`** (Đạt 8/8 năng lực trên cả hai website)
- **Xác thực từ Host (`BROWSER_HOST_FACTS`)**:
  - Phiên 1 (`subagent=58fd20a9-b5ca-403b-9754-624853c21bfb`): `visited_origins: https://dauenglish.com` · `blocked_origins: none`
  - Phiên 2 (`subagent=751203bf-abdd-4827-8b7e-72e2a0a7b031`): `visited_origins: https://byetoeic.com` · `blocked_origins: none`

---

## 1. Kết quả kiểm thử 8 năng lực yêu cầu

| # | Năng lực kiểm chứng | Kết quả trên Đậu English (`dauenglish.com/mock-test`) | Kết quả trên ByeTOEIC (`byetoeic.com/mock-test`) | Đánh giá |
| :-: | :--- | :--- | :--- | :-: |
| 1 | **Mở website** | Tải thành công `HTTP 200`, tiêu đề *"Đề thi thử TOEIC online — Chấm điểm và giải thích chi tiết"*, không dính CAPTCHA. | Tải thành công `HTTP 200`, tiêu đề *"Đề thi thử TOEIC — 75+ mock test theo chuẩn ETS \| ByeTOEIC"*, không dính CAPTCHA. | **PASS** |
| 2 | **Điều hướng trang** | Chuyển mượt từ `/mock-test` sang trang chi tiết đề `/de-thi-thu/max-toeic-1-test-1`. | Chuyển mượt từ `/mock-test` sang trang chi tiết đề `/mock-test/5459ecfe-21f8-4ae3-9bc5-6252390b45e6`. | **PASS** |
| 3 | **Nhấn nút (Click)** | Nhấn nút lọc bộ đề, tab kỹ năng, và nút *"Luyện tập từng phần"* (mở modal đăng nhập và dừng đúng quy định). | Đóng modal khuyến mãi *"1212 Siêu Sale"*, nhấn bộ lọc *"2021 (5)"*, mở modal *"Chọn chế độ"*. | **PASS** |
| 4 | **Đọc nội dung hiển thị** | Đọc chính xác cấu trúc header, 3 tab (`Nghe Đọc`, `Nói Viết`, `Tiến độ`), 6 bộ đề (mỗi bộ 10 đề), nhãn độ khó/PRO, bảng cấu trúc 7 Part. | Đọc chính xác tổng số `115 đề thi`, 13 nhóm bộ đề, thông tin thẻ đề (`200 câu`, `120 phút`), hướng dẫn 5 mục và thông báo lỗi trong modal. | **PASS** |
| 5 | **Cuộn trang (Scroll)** | Cuộn xuống cuối danh sách tới `Test 10` + footer `"Đậu TOEIC"` và cuộn ngược về đầu trang. | Cuộn trong vùng cuộn nội bộ (inner scroll container) tới `Test 10` và quay lại tiêu đề `h1` bằng `scrollIntoViewIfNeeded()`. | **PASS** |
| 6 | **Chụp ảnh màn hình** | Lưu bằng chứng được Host xác nhận, đã sao chép sang [01_browser_agent_dauenglish_mobile.png](../screenshots/01_browser_agent_dauenglish_mobile.png) (`78,745 B`). | Lưu bằng chứng được Host xác nhận, đã sao chép sang [02_browser_agent_byetoeic_mobile.png](../screenshots/02_browser_agent_byetoeic_mobile.png) (`67,525 B`). | **PASS** |
| 7 | **Thay đổi viewport** | Đổi `1280x800` → `375x812`: menu thu gọn thành nút hamburger, danh sách đề xếp 1 cột dọc, không tràn ngang (`body` rộng `360px`). | Đổi `1280x800` → `375x812`: ẩn sidebar trái, hiện thanh `"Mobile navigation"` cố định dưới đáy, thẻ đề xếp 1 cột gọn. | **PASS** |
| 8 | **Tương tác thành phần động** | Chọn pill `"Max TOEIC 1 (10)"` cập nhật `aria-pressed="true"`, query URL `?set=...` và lưới 10 thẻ đề; đổi tab `"Nói Viết"` ↔ `"Nghe Đọc"`. | Đóng popup modal động; chọn pill `"2021 (5)"` đổi trạng thái active và lọc lưới từ 10 thẻ xuống 5 thẻ; tích chọn checkbox Part 1 trong modal (`"6 câu · Đã chọn 1 part"`). | **PASS** |

---

## 2. Nhận xét kỹ thuật & Hạn chế cần lưu ý

1. **Ưu điểm vượt trội**: Toàn bộ quá trình duyệt, cuộn, đổi kích thước và chụp màn hình diễn ra trong ngữ cảnh riêng của subagent (`Model: flash`), không làm phình token ở phiên điều phối chính và có cơ chế chống giả mạo bằng chứng qua `BROWSER_HOST_FACTS`.
2. **Lưu ý khi dùng ở TASK 02–03**:
   - Với các trang dùng vùng cuộn lồng nhau (inner scroll container như ByeTOEIC), phím `Home`/`PageDown` ở cấp `window` có thể không cuộn danh sách bên trong — nên chỉ định cuộn theo phần tử (`scrollIntoViewIfNeeded` hoặc container scroll).
   - Nếu chạy nhiều Browser Agent, nên chạy tuần tự từng luồng khi có bước thay đổi kích thước viewport để tránh ảnh hưởng chéo khung hiển thị.
