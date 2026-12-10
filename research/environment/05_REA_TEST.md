# 05 — Kiểm chứng REA (`morluto/rea`)

- **Repository**: https://github.com/morluto/rea
- **Phiên bản**: `rea-agents@6.7.0` (Skill `reverse-engineer-anything` `v42`, `207` MCP tools / `153` CLI commands)
- **Phân loại kết quả**: **`PASS`**

---

## 1. Kết quả kiểm chứng theo 6 tiêu chí yêu cầu

| # | Hạng mục kiểm tra | Phương thức thực hiện | Kết quả & Bằng chứng | Trạng thái |
| :-: | :--- | :--- | :--- | :-: |
| 1 | **MCP & CLI đã hoạt động chưa** | MCP `binary_session {}` + CLI `rea.mjs doctor --client antigravity --skill --json` | Cả MCP và CLI đều hoạt động ổn định (`"healthy": true`, cấu hình khớp hoàn toàn với Antigravity). | **PASS** |
| 2 | **Antigravity gọi trực tiếp REA** | `call_mcp_tool` trên server `rea` (`capture_browser_scenario`, `get_evidence_bundle`, `export_evidence_bundle`) | Antigravity gọi thành công toàn bộ chuỗi tool qua MCP Stdio không gặp lỗi timeout hay schema. | **PASS** |
| 3 | **Phân tích website & JS công khai** | Chạy `capture_browser_scenario` (chế độ `launch` Chrome headless `158.0.8127.108`, chờ `1500 ms` không xâm nhập) trên cả 2 website | Thu thập đầy đủ cây accessibility, danh mục script chunks được tải, chuỗi sự kiện network (`422` events trên Đậu English; `284` events trên ByeTOEIC) và danh mục khóa lưu trữ cục bộ. | **PASS** |
| 4 | **Tạo bằng chứng kỹ thuật chuẩn hóa** | Kiểm tra cấu trúc bản ghi Evidence của REA | Sinh mã định danh bất biến có băm SHA-256:<br>- Đậu English: `ev_2426ff25b66b7e298f8d88f0b37392b841c25cbabbd4e386f30e0001ea9c31b3` (accessibility SHA-256 `b525c494...`, `8,486 B`).<br>- ByeTOEIC: `ev_b40db906cf97f36d81d26f2cab5086f3d1c2996fcf0b85e3f58228142cc37dff` (accessibility SHA-256 `c462ee7a...`, `5,777 B`).<br>**Tự động khử nhạy cảm**: mọi giá trị cookie (`cf_clearance`) và `localStorage`/`sessionStorage` đều được băm SHA-256 (`value_state: "hashed"`), không lộ dữ liệu thô. | **PASS** |
| 5 | **Lưu và đọc lại kết quả phân tích** | MCP `export_evidence_bundle` → CLI `rea.mjs inspect-evidence-bundle` (`detail: "summary"`) | Xuất thành công gói bằng chứng `431,984 bytes` (`2` bản ghi, `0` lỗi) ra thư mục scratch của phiên và dùng CLI đọc ngược lại khớp 100% cả 2 mã `evidence_id`. | **PASS** |
| 6 | **Xác định giới hạn với website động** | Đối chiếu schema `inspect_web_page`, `analyze_web_bundle` và kết quả thực thi `capture_browser_scenario` | Ghi nhận rõ 4 giới hạn kỹ thuật bên dưới để vận dụng đúng ở `TASK 02–03`. | **PASS** |

---

## 2. Phát hiện kỹ thuật đáng chú ý từ bằng chứng REA (Mức thông tin công khai)

Chỉ với một bước quan sát thụ động `1.5s`, danh mục tên khóa `localStorage`/`sessionStorage` (giá trị đã được REA băm SHA-256) cho thấy rõ cách hai nền tảng tổ chức trạng thái phía client:
- **Đậu English**: có các khóa `rq:last-good:["platform-modules"]` (dấu hiệu sử dụng cache bền vững của TanStack Query), `sw_killed_v1`, `app_boot_version`, `dau-toeic-sound-enabled`, `dict-auto-lookup-enabled`.
- **ByeTOEIC**: có các khóa `byetoeic.lang`, `byetoeic.branding`, `byetoeic.fontScale` (hỗ trợ chỉnh cỡ chữ), `byetoeic.analytics.anon`, và `sessionStorage` `byetoeic_fp`.

---

## 3. Các giới hạn của REA đối với Website động (SPA) & Lưu ý sử dụng

1. **Yêu cầu cổng CDP cho nhóm tool phân tích tĩnh bundle (`inspect_web_page`, `analyze_web_bundle`)**: Các tool này không tự mở trình duyệt mà yêu cầu truyền `cdp_endpoint` (`http://127.0.0.1:PORT`) và `target_id` của một phiên Chrome đang mở sẵn cổng remote debugging. Nếu không mở Chrome kèm `--remote-debugging-port`, phải dùng `capture_browser_scenario` (`mode: "launch"`).
2. **Mặc định chặn Service Worker trong `capture_browser_scenario`**: Cấu hình mặc định của REA đặt `service_workers: "block"` để đảm bảo tính tất định khi tái hiện; nếu cần khảo sát cơ chế PWA/offline cache ở TASK 02/03 thì phải truyền rõ `service_workers: "allow"`.
3. **Không dùng để duyệt luồng tương tác UI dài**: `capture_browser_scenario` yêu cầu khai báo trước mảng `actions` cứng và tạo gói JSON lớn (`~200–250 KB`/lượt), tốn ngữ cảnh hơn nhiều so với Browser Agent hoặc Playwright MCP khi khám phá giao diện.
4. **Lưu ý PowerShell 5.1 khi gọi REA CLI**: PowerShell 5.1 tự tước dấu nháy kép khi truyền chuỗi JSON vào `node.exe rea.mjs`. Khi cần chạy CLI trên Windows, hãy gọi qua script Node (`child_process.execFileSync`) hoặc dùng trực tiếp `rea` MCP tool.
