# 09 — Ma trận Năng lực, Tương thích & Độ chồng lấp Công cụ

## 1. Phân loại trạng thái nghiệm thu (Theo tiêu chuẩn mục X)

| Công cụ | Phiên bản | Phân loại | Đậu English | ByeTOEIC | Tóm tắt bằng chứng kiểm chứng |
| :--- | :--- | :-: | :-: | :-: | :--- |
| **Antigravity Browser Agent** | `1.5.27` (`flash`) | **`PASS`** | Tốt nhất (UI/UX) | Tốt nhất (UI/UX) | 8/8 thao tác thành công; xác thực qua `BROWSER_HOST_FACTS` và ảnh chụp `01`, `02`. |
| **Playwright MCP** | `0.0.86` | **`PASS`** | Rất tốt | Rất tốt | 7/7 thao tác thành công; cây accessibility YAML sạch, bắt đủ network & console, ảnh chụp `03`, `04`. |
| **Chrome DevTools MCP** | `1.15.0` | **`PASS`** | Tốt nhất (Kỹ thuật/Perf) | Tốt nhất (Kỹ thuật/Perf) | 7/7 thao tác chuyên sâu: giải biến CSS cascade, Navigation Timing, CWV Trace (`LCP`, `CLS`), ảnh chụp `05`, `06`. |
| **REA** (`rea-agents`) | `6.7.0` | **`PASS`** | Tốt (Evidence ledger) | Tốt (Evidence ledger) | MCP + CLI thông suốt; xuất/đọc gói Evidence `431,984 B` (`ev_2426ff25...`, `ev_b40db906...`) tự động băm SHA-256 cookie/storage. |
| **Webanalyze** | `v0.4.6` (`v0.3.9`) | **`PARTIAL`** | Chỉ tầng HTTP/CDN | Chỉ tầng HTTP/CDN | Exit `0`, nhận diện đúng `Cloudflare`, `HSTS`, `HTTP/3`; không tự đọc được stack bên trong React SPA. |
| **Superpowers** | `7.0.2-agy` | **`PASS`** | Áp dụng quy trình | Áp dụng quy trình | Kích hoạt đúng 3 skill `verification-before-completion`, `systematic-debugging`, `writing-plans`. |
| **Craft Anything** | `v0.7.0` | **`NOT REQUIRED`** | Không dùng | Không dùng | Không cài trên máy (`D-PRE-02`: early alpha, thiếu CLI rời cho Windows, lỗi tải ở PRE-00); không ảnh hưởng nghiên cứu. |
| **CodeGraph** | `1.6.7` | **`NOT REQUIRED`** | Không áp dụng cho web ngoài | Không áp dụng cho web ngoài | Đã cài & sẵn sàng nhưng chỉ dùng cho mã nguồn local ở `TASK 04` (nếu cần) và `TASK 08–09`. |

---

## 2. Ma trận năng lực chi tiết & Phát hiện trùng lặp chức năng

Ký hiệu: `★★★` = Công cụ tối ưu nhất (Chính) · `★★☆` = Hỗ trợ tốt (Bổ trợ) · `★☆☆` = Hạn chế / Tốn token · `—` = Không hỗ trợ.

| Nhiệm vụ nghiên cứu | Browser Agent | Playwright MCP | Chrome DevTools MCP | REA | Webanalyze | Nhận xét trùng lặp |
| :--- | :-: | :-: | :-: | :-: | :-: | :--- |
| Duyệt luồng UI & tương tác người dùng dài | `★★★` | `★★☆` | `★★☆` | `★☆☆` | `—` | **Trùng lặp cao** giữa 3 công cụ đầu → chọn **Browser Agent** làm chính để cô lập token khỏi phiên chính. |
| Đọc cấu trúc ngữ nghĩa DOM / A11y Tree | `★★☆` | `★★★` | `★★☆` | `★★☆` | `—` | **Playwright MCP** cho snapshot YAML gọn và chọn được theo vùng (`target` + `depth`). |
| Đo Computed CSS, Font, Design Tokens | `★☆☆` | `★☆☆` | `★★★` | `—` | `—` | **Chrome DevTools MCP** (`get_css_styles`) độc tôn nhờ giải trực tiếp chuỗi kế thừa và biến `var(--*)`. |
| Bắt gói tin Network, Audio, Header, Status | `★☆☆` | `★★☆` | `★★★` | `★★☆` | `—` | **Trùng lặp** giữa Playwright và DevTools → ưu tiên **Chrome DevTools MCP** khi phân tích sâu API/Audio. |
| Đo tải trang & Core Web Vitals (`LCP`, `CLS`) | `—` | `—` | `★★★` | `—` | `—` | Chỉ **Chrome DevTools MCP** có `performance_start_trace` & ` performance_analyze_insight`. |
| Kiểm tra đa kích thước màn hình (Responsive) | `★★★` | `★★★` | `★★☆` | `★☆☆` | `—` | Dùng **Browser Agent** khi đang duyệt UI, hoặc **Playwright MCP** khi cần kiểm tra cây a11y mobile. |
| Nhận diện nhanh hạ tầng Server/CDN/Security | `—` | `—` | `★★☆` | `★☆☆` | `★★★` | **Webanalyze** tốn ~0 token và chạy dưới 2 giây cho tầng HTTP header. |
| Lưu bằng chứng kỹ thuật có băm SHA-256 & khử cookie | `—` | `—` | `—` | `★★★` | `—` | Thế mạnh riêng của **REA** khi cần hồ sơ bằng chứng bất biến, tự băm giá trị nhạy cảm. |
