# 07 — Kiểm chứng Webanalyze (`rverton/webanalyze`)

- **Repository**: https://github.com/rverton/webanalyze
- **Phiên bản**: Release `v0.4.6` (banner CLI in `v0.3.9`), bộ định nghĩa `technologies.json` (`2,128,190 bytes` từ `enthec/webappanalyzer`)
- **Đường dẫn thực thi**: `C:\Users\ACER\.local\bin\webanalyze\webanalyze.exe`
- **Phân loại kết quả**: **`PARTIAL`** *(CLI chạy ổn định `exit 0` và nhận diện đúng tầng HTTP/CDN/Bảo mật; hạn chế không tự thực thi JavaScript trên các trang SPA render phía client)*

---

## 1. Bằng chứng thực thi CLI trên hai website

Lệnh thực thi:
```powershell
.\webanalyze.exe -host "https://dauenglish.com/mock-test" -crawl 0 -output json
.\webanalyze.exe -host "https://byetoeic.com/mock-test" -crawl 0 -output json
```
Cả hai lệnh đều trả về mã thoát `0`. Kết quả JSON (đã ẩn mã `cf-ray` định danh phiên):

| Website | Công nghệ nhận diện bởi Webanalyze | Trường khớp (Match Signal) | Phiên bản |
| :--- | :--- | :--- | :---: |
| **Đậu English** (`/mock-test`) | `Cloudflare` (CDN) | Header `Server: cloudflare`, `cf-cache-status: DYNAMIC` | — |
| | `HSTS` (Security) | Header `Strict-Transport-Security: max-age=31536000` | — |
| | `HTTP/3` (Network) | Header `Alt-Svc: h3` | — |
| **ByeTOEIC** (`/mock-test`) | `Cloudflare` (CDN) | Header `Server: cloudflare`, `cf-cache-status: DYNAMIC` | — |
| | `HSTS` (Security) | Header `Strict-Transport-Security: max-age=2592000; includeSubDomains` | — |
| | `HTTP/3` (Network) | Header `Alt-Svc: h3` | — |

---

## 2. Phân biệt Nhận diện Trực tiếp vs. Suy luận / Kiểm chứng chéo

Theo yêu cầu mục V.6, bảng dưới đây tách bạch rõ những gì **Webanalyze nhận diện trực tiếp**, những gì **quan sát trực tiếp qua Browser/Network**, và những gì chỉ là **suy luận kỹ thuật**:

| Thành phần kỹ thuật | Đậu English | ByeTOEIC | Phân loại bằng chứng | Nguồn công cụ xác nhận |
| :--- | :--- | :--- | :--- | :--- |
| CDN / Edge Proxy: **Cloudflare + HTTP/3 + HSTS** | Có (`max-age=1 năm`) | Có (`max-age=30 ngày, includeSubDomains`) | **Nhận diện trực tiếp (Observed)** | `webanalyze.exe` (HTTP response headers) |
| Kiến trúc tải trang: **Client-rendered SPA** | HTML gốc chỉ ~`8.1 KB`, tải ~101 JS chunks tại `/assets/*-<hash>.js` | HTML gốc ~`15.6 KB`, tải các chunk `/assets/index-*.js`, `react-vendor-*.js` | **Quan sát trực tiếp (Observed)** | `chrome-devtools` & `playwright` Network |
| Frontend Library: **React** + **Bundler dạng Vite/Rollup** | Suy luận mạnh từ mẫu chunk `/assets/index-<hash>.js`, CSS tokens shadcn/Tailwind (`hsl(var(--foreground))`) | Quan sát trực tiếp tên bundle `react-vendor-Bs2fwzZ8.js`, `query-vendor-DYGkA3Jj.js`, `i18n-vendor-9-pyhQuI.js` | **ByeTOEIC: Trực tiếp qua tên bundle**<br>**Đậu English: Suy luận có căn cứ (Inferred)** | `playwright` / `chrome-devtools` / `rea` |
| Quản lý cache dữ liệu: **TanStack Query (React Query)** | Khóa `localStorage` `rq:last-good:["platform-modules"]` | Bundle `query-vendor-DYGkA3Jj.js` | **Suy luận độ tin cậy cao (Inferred)** | `rea` (storage keys) & `playwright` (network) |
| Đa ngôn ngữ: **i18next / JSON locales** | Không thấy tải `/locales/*.json` riêng ở `/mock-test` | Tải trực tiếp 28 file `/locales/vi/*.json?v=...` + `i18n-vendor` | **Quan sát trực tiếp (Observed)** | `playwright` Network |
| Backend-as-a-Service: **Supabase (PostgREST / Auth / Storage / Functions)** | Gọi trực tiếp `https://<project>.supabase.co/rest/v1/rpc/...` | Gọi qua reverse-proxy cùng tên miền `/rest/v1/...`, `/auth/v1/settings`, `/storage/v1/object/public/...`, `/functions/v1/analytics/collect` | **Quan sát trực tiếp (Observed)** | `playwright` & `chrome-devtools` Network |

---

## 3. Hạn chế của Webanalyze & Vai trò đúng

- **Nguyên nhân không thấy React/Supabase trong Webanalyze**: `webanalyze` chỉ gửi HTTP GET tĩnh tới tài liệu HTML ban đầu (không chạy JS engine). Với các ứng dụng Vite/React SPA đặt sau Cloudflare chỉ trả khung `<div id="root"></div>` tối giản, các dấu vết framework chỉ xuất hiện sau khi trình duyệt thực thi JS và gọi API.
- **Vai trò ở `TASK 02.11` & `TASK 03.11`**: Dùng `webanalyze.exe` làm bước quét nhanh đầu tiên (< 2 giây) cho tầng HTTP/Header/Server/Security, sau đó đối chiếu với danh sách tài nguyên Network từ `chrome-devtools` / `playwright` để có bức tranh tech stack hoàn chỉnh.
