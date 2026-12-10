# 04 — Kiểm chứng Chrome DevTools MCP

- **Công cụ**: `chrome-devtools` MCP Server (`chrome-devtools-mcp@1.15.0`, điều khiển Chrome `158.0.8127.108`, cờ bảo mật `--no-usage-statistics --no-performance-crux`)
- **Phân loại kết quả**: **`PASS`** (Đạt 7/7 năng lực kiểm chứng chuyên sâu)

---

## 1. Kết quả kiểm thử 7 năng lực yêu cầu

| # | Năng lực kiểm chứng | Công cụ MCP đã gọi | Bằng chứng thực tế thu được | Đánh giá |
| :-: | :--- | :--- | :--- | :-: |
| 1 | **Đọc DOM & CSS** | `take_snapshot` + `get_css_styles` (`uid="1_16"`, thẻ `h1.type-h1.mt-3` trên Đậu English) | Trích xuất chính xác cả Computed Styles (`font-family: "Be Vietnam Pro", ...`, `font-size: 36px`, `font-weight: 700`, `color: rgb(31, 41, 55)`, `text-wrap-style: balance`) lẫn chuỗi quy tắc CSS cascade trong `index-CVn2hHXa.css` kèm giá trị biến CSS đã giải (`hsl(var(--foreground)) /* hsl(215 28% 17%) */`). | **PASS** |
| 2 | **Đọc Console Log** | `list_console_messages` | Đậu English: 4 bản ghi (`0 error`, `1 warn` meta tag, `2 issue` deprecated feature, `1 info` PWA `beforeinstallpromptevent`). ByeTOEIC: 7 bản ghi (`3 error` HTTP 401, `2 warn` meta/preload, `3 issue` bao gồm cảnh báo ảnh lazy-load thiếu kích thước tường minh). | **PASS** |
| 3 | **Quan sát Network Request** | `list_network_requests` (phân trang) | Liệt kê 153 requests trên Đậu English với mã `reqid` để tra cứu chi tiết từng request khi cần. | **PASS** |
| 4 | **Xác định tài nguyên JS, CSS, ảnh, audio** | `evaluate_script` (`performance.getEntriesByType('resource')` + `querySelectorAll('audio')`) | **Đậu English** (`136` resources): `script: 101`, `fetch: 15`, `css: 10`, `img: 3`, `link: 3`, `xhr: 1`, `other: 3`, `audioElementsInDom: 0`.<br>**ByeTOEIC** (`85` resources): `fetch: 31`, `other: 33`, `xhr: 9`, `link: 6`, `script: 3`, `img: 3`, `audioElementsInDom: 0`. *(Hợp lý: trang danh sách kho đề chưa nạp thẻ `<audio>` cho đến khi vào phòng thi).* | **PASS** |
| 5 | **Phân tích thời gian tải trang** | `evaluate_script` (Navigation Timing Level 2) | **Đậu English**: `TTFB = 291 ms`, `domInteractive = 524 ms`, `domContentLoaded = 609 ms`, `loadEvent = 612 ms`, HTML `transferBytes = 8,103 B`.<br>**ByeTOEIC**: `TTFB = 112 ms`, `domInteractive = 861 ms`, `domContentLoaded = 2,154 ms`, `loadEvent = 2,265 ms`, HTML `transferBytes = 15,622 B`. | **PASS** |
| 6 | **Kiểm tra lỗi Frontend** | Kết hợp Console + DevTools Issues + Network | Xác nhận Đậu English không có lỗi runtime JS/HTTP ở trang kho đề; phát hiện ByeTOEIC gọi 3 RPC yêu cầu đăng nhập ngay khi chưa đăng nhập gây lỗi `401` trên Console và có cảnh báo CLS do ảnh lazy-load thiếu `width/height`. | **PASS** |
| 7 | **Thu thập thông tin hiệu năng (CWV Trace)** | `performance_start_trace` (`reload: true, autoStop: true`) | **Đậu English**: `LCP = 1,918 ms` (`TTFB 305 ms` + `Render delay 1,613 ms` do chờ React SPA render), `CLS = 0.01`, `LegacyJavaScript = 10.5 kB`.<br>**ByeTOEIC**: `LCP = 1,948 ms` (`TTFB 103 ms` + `Load delay 1,715 ms` + `Load 67 ms` + `Render 63 ms`), `CLS = 0.03`; có các bộ phân tích `LCPBreakdown`, `LCPDiscovery`, `DOMSize`, `NetworkDependencyTree`. Dữ liệu CrUX hiển thị `n/a` đúng cấu hình tắt gửi URL ra ngoài (`--no-performance-crux`). | **PASS** |

---

## 2. Ảnh chụp màn hình bằng chứng

- Đậu English (Desktop): [05_devtools_dauenglish_desktop.jpg](../screenshots/05_devtools_dauenglish_desktop.jpg) (`77,654 B`)
- ByeTOEIC (Desktop): [06_devtools_byetoeic_desktop.jpg](../screenshots/06_devtools_byetoeic_desktop.jpg) (`78,986 B`)

---

## 3. Hạn chế phát hiện & Cách xử lý

- **Giới hạn ghi file trực tiếp của `take_screenshot`**: Khi truyền `filePath: "d:\\TOEIC-PRACTICE\\..."`, server `chrome-devtools-mcp` báo `Access denied: path ... is not within any of the configured workspace roots` do cơ chế sandbox đường dẫn mặc định của MCP server.
- **Cách xử lý**: Bỏ tham số `filePath` khi gọi `take_screenshot`; Antigravity tự động lưu ảnh trả về vào thư mục `.system_generated/steps/<id>/media_0.jpg`, sau đó agent chỉ việc `Copy-Item` sang `D:\TOEIC-PRACTICE\research\screenshots\`.
