# 10 — Chiến lược Phối hợp Công cụ Nghiên cứu (`TASK 02` – `TASK 04`)

> Quy định rõ **1 Công cụ Chính (Primary)** và **Công cụ Bổ trợ (Supporting)** cho từng nhóm nhiệm vụ trong mục VII để tránh gọi trùng lặp gây lãng phí token/quota.

---

## 1. Bảng phân công Công cụ Chính & Bổ trợ cho 10 Nhiệm vụ Nghiên cứu

| # | Nhiệm vụ | Công cụ Chính (Primary) | Công cụ Bổ trợ (Supporting — chỉ gọi khi cần kiểm chứng chéo) | Quy tắc chống lãng phí Token |
| :-: | :--- | :--- | :--- | :--- |
| 1 | **Nghiên cứu UI/UX & Luồng nghiệp vụ** | **Antigravity Browser Agent** (`Model: "flash"`) | `ui-ux-pro-max` / `web-design-guidelines` (đánh giá mẫu thiết kế sau khi có dữ liệu) | Giao trọn một chuyên đề UI cho Browser Agent tóm tắt kết quả về phiên chính; không mở song song Playwright MCP để xem lại cùng một màn hình. |
| 2 | **Kiểm thử tương tác (Click, Filter, Modal, Form)** | **Antigravity Browser Agent** | **Playwright MCP** (`browser_click` + `browser_snapshot` khi cần kiểm chứng thuộc tính ARIA `pressed`/`selected`/`disabled`) | Chỉ dùng Playwright MCP khi cần kiểm tra trạng thái cây DOM chính xác ở mức phần tử. |
| 3 | **Phân tích DOM / CSS & Hệ thống màu/chữ** | **Chrome DevTools MCP** (`take_snapshot` + `get_css_styles`) | **Playwright MCP** (`browser_snapshot` giới hạn `depth` và `target`) | Chỉ truyền đúng `uid` của thành phần tiêu biểu (tiêu đề, nút đáp án, thẻ câu hỏi, thanh đồng hồ) vào `get_css_styles`, không đọc toàn trang. |
| 4 | **Phân tích Network (API pattern, Audio streaming, Auto-save)** | **Chrome DevTools MCP** (`list_network_requests` lọc theo `resourceTypes`: `media`, `fetch`, `xhr`) | **Playwright MCP** (`browser_network_requests` với `filter` regex) | Luôn lọc theo `resourceTypes` hoặc `pageSize` nhỏ (`20–30`), tuyệt đối không đổ toàn bộ nội dung body đề thi vào hội thoại. |
| 5 | **Phân tích JavaScript (Cấu trúc module/state công khai)** | **Chrome DevTools MCP** (danh mục script chunks & `evaluate_script` kiểm tra thông số runtime công khai) | **REA** (`analyze_web_bundle` / `capture_browser_scenario` khi cần đồ thị chunk & storage keys đã khử nhạy cảm) | **Không** dịch ngược hay sao chép mã nguồn độc quyền; chỉ ghi nhận kiến trúc cấp cao (ví dụ cách chia lazy chunks, cơ chế preload audio, cách lưu cache). |
| 6 | **Phân tích Hiệu năng (TTFB, LCP, CLS, INP)** | **Chrome DevTools MCP** (`performance_start_trace` + Navigation Timing) | `vercel-react-best-practices` (đối chiếu nguyên nhân nghẽn render SPA) | Chạy đúng 1 lượt trace chuẩn trên mỗi màn hình trọng yếu (Kho đề, Phòng thi). |
| 7 | **Phân tích Responsive (`375px` / `768px` / `1280px`)** | **Antigravity Browser Agent** (kiểm tra thị giác + bố cục cuộn) | **Playwright MCP** (`browser_resize` + `browser_snapshot` kiểm tra mobile nav) | Gộp kiểm tra desktop → mobile ngay trong cùng một lượt chạy của Browser Agent. |
| 8 | **Thu thập & Khử nhạy cảm Bằng chứng** | **Antigravity Browser Agent** (`BROWSER_HOST_FACTS` screenshots) & **Chrome DevTools MCP** (inline screenshot) | **REA** (`capture_browser_scenario` + `export_evidence_bundle` khi cần băm SHA-256 bất biến) | Chỉ lưu 1–2 ảnh chụp tiêu biểu cho mỗi chuyên đề vào `research/screenshots/`; xóa ngay thư mục tạm sau khi trích xuất. |
| 9 | **Phân tích ngược hành vi hợp lệ (Clean-Room Behavior Analysis)** | **Chrome DevTools MCP** (quan sát chuỗi sự kiện Storage + Network khi chọn đáp án/lưu tạm/đếm giờ) | **REA** (`capture_browser_scenario` ghi chuỗi sự kiện có thứ tự `sequence`) | Chỉ quan sát hành vi của tài khoản hợp lệ do PO đăng nhập; mô tả lại bằng sơ đồ trạng thái độc lập (Clean Room), không chép code. |
| 10 | **Tổng hợp Tài liệu Nghiên cứu** | Built-in `write_file` / `edit_file` + Skill `verification-before-completion` | Skill `writing-guidelines` (rà soát độ rõ ràng) | Ghi kết quả ngay sau mỗi chuyên đề vào `research/dauenglish/` và `research/byetoeic/` để các task sau đọc lại file Markdown mà không quét lại web. |

---

## 2. Phương án xử lý luồng Yêu cầu Đăng nhập cho `TASK 02` & `TASK 03`

Do cả hai website đều khóa phòng làm bài sau bước đăng nhập (xem [08_WEBSITE_ACCESS_TEST.md](08_WEBSITE_ACCESS_TEST.md)):
1. **Phương án A (Chỉ khảo sát vùng công khai)**: Thực hiện trọn vẹn các mục công khai (`.01`, `.02`, `.10`, `.11`) và ghi rõ *"Không quan sát được ở chế độ chưa đăng nhập"* cho các mục trong phòng thi. *(Không đủ dữ liệu sâu về Audio Engine, Timer/Auto-save và Chữa đề).*
2. **Phương án B (Khuyến nghị — PO đăng nhập thủ công trên trình duyệt Antigravity)**:
   - Agent mở trang `/login` trên trình duyệt tích hợp của Antigravity và **tạm dừng**, mời PO trực tiếp đăng nhập bằng tài khoản miễn phí hợp lệ của PO trên khung Browser của Antigravity.
   - Sau khi PO xác nhận đã đăng nhập, Browser Agent tiếp tục khảo sát giao diện phòng thi ở phạm vi đề miễn phí (chỉ quan sát UX, đồng hồ, cơ chế phát audio, auto-save, màn hình kết quả/chữa đề; **không** sao chép nội dung đề thi và **không** đọc/lưu mật khẩu hay session token của PO).
