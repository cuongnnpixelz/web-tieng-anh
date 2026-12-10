# 03 — Kiểm chứng Playwright MCP

- **Công cụ**: `playwright` MCP Server (`@playwright/mcp@0.0.86`, engine `Playwright 1.66.0-alpha-2026-11-18`, Chromium `v1255`)
- **Phân loại kết quả**: **`PASS`** (Đạt 7/7 năng lực kiểm chứng)

---

## 1. Kết quả thực thi trực tiếp trên hai website

| Hạng mục | Lệnh MCP đã gọi | Kết quả quan sát thực tế | Trạng thái |
| :--- | :--- | :--- | :-: |
| **Browser Navigation** | `browser_navigate` tới cả 2 URL `/mock-test` | Điều hướng thành công `HTTP 200` trên cả Đậu English và ByeTOEIC, tự động chờ tải trang ổn định. | **PASS** |
| **DOM / A11y Snapshot** | `browser_snapshot` (`depth: 4`, và nhắm mục tiêu `target: "e73"`) | Trích xuất cây ngữ nghĩa YAML cực gọn với mã tham chiếu (`ref=e109`, `ref=f3e434`), phân tách rõ `banner`, `tablist`, `tabpanel`, `dialog`, `navigation "Mobile navigation"`. | **PASS** |
| **Screenshot** | `browser_take_screenshot` (`scale: "css"`) | Chụp thành công giao diện desktop Đậu English ([03_playwright_dauenglish_desktop.png](../screenshots/03_playwright_dauenglish_desktop.png), `135,405 B`) và giao diện mobile `375x812` ByeTOEIC ([04_playwright_byetoeic_mobile.png](../screenshots/04_playwright_byetoeic_mobile.png), `53,290 B`). | **PASS** |
| **Click & Interaction** | `browser_click` trên `e109` (`Max TOEIC 1 (10)`) và `f3e434` (`Đóng` dialog) | Trên Đậu English: URL đổi tức thì sang `?set=c43507d7-bcb0-44c0-9338-79697a5f161a`; trên ByeTOEIC: đóng sạch hộp thoại khuyến mãi modal. | **PASS** |
| **Đọc trạng thái giao diện** | `browser_snapshot` trước/sau thao tác | Nhận diện chính xác thuộc tính trạng thái `[selected]`, `[pressed]`, `[active]`, `[level=1..3]` và nội dung văn bản. | **PASS** |
| **Quan sát Network Request** | `browser_network_requests` (`static: true`) | Ghi nhận **142 requests** trên Đậu English và **95 requests** (stt `145..239`) trên ByeTOEIC kèm phương thức HTTP và mã trạng thái (`200`, `204`, `302`, `401`). | **PASS** |
| **Kiểm tra Responsive** | `browser_resize` (`1280x800` → `375x812`) + `browser_snapshot` | Trên ByeTOEIC `375x812`, cây accessibility chuyển sang hiển thị `navigation "Mobile navigation"` gồm 19 liên kết điều hướng di động. | **PASS** |
| **Dọn dẹp tài nguyên** | `browser_close` | Đóng hoàn toàn trình duyệt và toàn bộ tab sau phiên kiểm thử. | **PASS** |

---

## 2. Bằng chứng Console & Network đã khử nhạy cảm (Sanitized)

### A. Đậu English (`https://dauenglish.com/mock-test`)
- **Console**: `0 errors, 1 warning` (`<meta name="apple-mobile-web-app-capable" content="yes"> is deprecated`).
- **Mẫu Network tiêu biểu (đã ẩn mã định danh dự án & ray token)**:
  - Tài nguyên SPA Vite: `GET /assets/index-Ch_DT_Ix.js [200]`, `GET /assets/vendor-DaJHBGc9.js [200]`, `GET /assets/index-CVn2hHXa.css [200]`, `GET /assets/MockTestHome-DsbHI1c-.js [200]`, `GET /assets/MockTestModeSelector-DdYO86DT.js [200]`.
  - Tên chunk gợi ý kiến trúc âm thanh & cache: `prefetchAudioBatch-Ce6T0sES.js`, `audioBlobLoader-Y1-Zk3qX.js`, `frozenContentCache-UFy-zkpC.js`, `GuestPartPreview-CSBj3QB5.js`.
  - API dữ liệu kho đề công khai (Supabase PostgREST):
    - `POST https://<redacted-project>.supabase.co/rest/v1/rpc/list_public_mock_test_sets => [200]`
    - `POST https://<redacted-project>.supabase.co/rest/v1/rpc/list_public_mock_tests => [200]`
    - `GET https://<redacted-project>.supabase.co/rest/v1/mock_test_popularity_cache?select=test_id,attempt_count => [200]`

### B. ByeTOEIC (`https://byetoeic.com/mock-test`)
- **Console**: `3 errors, 2 warnings`:
  - `3x [ERROR] Failed to load resource: the server responded with a status of 401 ()` tại `/rest/v1/rpc/arena_list_modes` (1 lần) và `/rest/v1/rpc/get_my_plan` (2 lần) khi truy cập chưa đăng nhập.
  - `[WARNING]` thẻ `<meta name="apple-mobile-web-app-capable">` lỗi thời & ảnh `byetoeicbet-512.webp` preload chưa dùng ngay.
- **Mẫu Network tiêu biểu**:
  - Tài nguyên SPA Vite: `GET /assets/index-CN2njJSG.js [200]`, `GET /assets/react-vendor-Bs2fwzZ8.js [200]`, `GET /assets/query-vendor-DYGkA3Jj.js [200]`, `GET /assets/i18n-vendor-9-pyhQuI.js [200]`, `GET /assets/MockTestHomePage-Cr1bJOk7.js [200]`, `GET /assets/MockTestModeDialog-ChdQqtpo.js [200]`.
  - Đa ngôn ngữ `i18next`: tải 28 file JSON ngôn ngữ tĩnh `GET /locales/vi/*.json?v=44343b5773db [200]`.
  - API Supabase qua reverse-proxy cùng tên miền:
    - `GET /rest/v1/mock_test_sets?select=*&is_hidden=eq.false&order=order_index.asc => [200]`
    - `GET /rest/v1/mock_tests?select=*&is_hidden=eq.false&order=order_index.asc => [200]`
    - `POST /rest/v1/rpc/arena_list_modes => [401]` · `POST /rest/v1/rpc/get_my_plan => [401]`

---

## 3. Hạn chế phát hiện & Cách xử lý

- **Đường dẫn tương đối khi lưu file**: Khi gọi `browser_take_screenshot` với `filename` tương đối (`research/screenshots/...`), tiến trình MCP phân giải đường dẫn theo thư mục làm việc của tiến trình MCP thay vì `D:\TOEIC-PRACTICE`, và tự sinh thư mục tạm `.playwright-mcp`.
- **Cách xử lý**: Luôn truyền **đường dẫn tuyệt đối** hoặc không truyền `filename` khi chỉ cần đọc snapshot trực tiếp, đồng thời dọn sạch `.playwright-mcp` sau phiên làm việc.
