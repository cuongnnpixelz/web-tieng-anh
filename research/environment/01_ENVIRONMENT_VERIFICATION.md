# 01 — Tổng quan Kiểm chứng Môi trường Nghiên cứu (`TASK 01`)

- **Ngày thực hiện**: 2026-12-09 (UTC+7)
- **Môi trường**: Google Antigravity `1.5.27` · Windows (`win32 x64`) · Workspace `D:\TOEIC-PRACTICE`
- **Mục tiêu**: Xác minh bằng thực nghiệm toàn bộ công cụ nghiên cứu web trên hai mục tiêu `https://dauenglish.com/mock-test` và `https://byetoeic.com/mock-test` ở mức không xâm nhập trước khi bước vào `TASK 02`.

---

## 1. Rà soát & Đối chiếu tài liệu kế thừa (`PRE-00` & `TASK 00`)

Đã đọc và đối chiếu toàn bộ `README.md`, `docs/00` → `docs/09`, `docs/tools/*` và `AGENTS.md`. Ghi nhận **3 điểm cập nhật/điều chỉnh nhỏ** để đồng bộ hoàn toàn trước khi thực thi:

1. **Chuẩn hóa cấu trúc thư mục `research/`**: Trong `docs/03_MASTER_PLAN.md` và `docs/04_TASK_BREAKDOWN.md` (TASK 00), tên file đầu ra của TASK 01 và thư mục TASK 04 (`research/repos/`) còn ở dạng phác thảo. Yêu cầu chính thức của PO tại TASK 01 §IX đã chuẩn hóa thành 7 thư mục (`environment/`, `dauenglish/`, `byetoeic/`, `repositories/`, `technical/`, `comparison/`, `screenshots/`) và 11 báo cáo chuyên biệt trong `research/environment/`. Cấu trúc mới này được áp dụng làm chuẩn chính thức (`D-T01-01`).
2. **Trạng thái nạp MCP trong phiên làm việc**: Các MCP mới đăng ký ở PRE-00 (`playwright`, `chrome-devtools`, `codegraph`) cùng `rea` đã được Antigravity nạp đầy đủ vào danh mục lazy-loaded MCP của phiên hiện tại (`C:\Users\ACER\.gemini\antigravity\mcp\`) và gọi trực tiếp thành công qua `call_mcp_tool`.
3. **Trạng thái `Craft Anything`**: Đã được loại trừ/không cài đặt ở PRE-00 (`D-PRE-02`). Trong TASK 01, công cụ này vẫn được kiểm tra xác nhận trạng thái thực tế trên máy và lập báo cáo riêng tại [06_CRAFT_ANYTHING_TEST.md](06_CRAFT_ANYTHING_TEST.md) để đảm bảo tính minh bạch.

---

## 2. Phiên bản công cụ thực tế được kiểm chứng

| Nhóm | Công cụ | Phiên bản xác thực | Giao thức tích hợp | Phân loại TASK 01 |
| :--- | :--- | :--- | :--- | :-: |
| Built-in Agent | **Antigravity Browser Agent** (`browser`) | Antigravity `1.5.27` (`Model: flash`) | Subagent (`invoke_subagent`) + `BROWSER_HOST_FACTS` | **PASS** |
| MCP Server | **Playwright MCP** | `@playwright/mcp@0.0.86` (Server `1.66.0-alpha`) | MCP Stdio (`25` tools) | **PASS** |
| MCP Server | **Chrome DevTools MCP** | `chrome-devtools-mcp@1.15.0` (Chrome `158.0.8127.108`) | MCP Stdio (`33` tools, tắt telemetry & CrUX) | **PASS** |
| MCP + CLI | **REA** (`morluto/rea`) | `rea-agents@6.7.0` (Skill `v42`) | MCP Stdio (`207` tools) + Node CLI `rea.mjs` | **PASS** |
| Desktop/CLI/MCP | **Craft Anything** (`storytold/craft-anything`) | Upstream `v0.7.0` (Chưa cài trên host) | Đã loại trừ từ PRE-00 (`D-PRE-02`) | **NOT REQUIRED** *(PRE-00 download `FAIL`)* |
| CLI | **Webanalyze** (`rverton/webanalyze`) | Release `v0.4.6` (banner CLI `v0.3.9`) | Binary CLI + `technologies.json` (`2.13 MB`) | **PARTIAL** |
| Skill Plugin | **Superpowers** (`obra/superpowers`) | `7.0.2-agy.a9b6a98c` | Antigravity Plugin (`15` skills, kích hoạt chọn lọc 3 skill) | **PASS** |
| MCP + CLI | **CodeGraph** (`colbymchenry/codegraph`) | `1.6.7` | MCP Stdio (`codegraph_explore`) + CLI | **NOT REQUIRED** *(dành cho `TASK 04/08`)* |

---

## 3. Kiểm chứng nhóm Skill `Superpowers` (Mục V.7)

Chỉ kích hoạt đúng **3 Skill** phù hợp với nhiệm vụ kiểm chứng và lập kế hoạch của TASK 01 (không bật tràn lan các skill UI/DB/Frontend):

| Skill | File xác thực | Dung lượng | Ứng dụng thực tế ngay trong TASK 01 | Kết quả |
| :--- | :--- | :---: | :--- | :-: |
| `verification-before-completion` | `plugins\superpowers\skills\verification-before-completion\SKILL.md` | `3,646 B` | Bắt buộc kiểm tra file ảnh chụp thực tế trên đĩa sau mỗi lệnh MCP; nhờ đó phát hiện Playwright MCP lưu đường dẫn tương đối theo CWD riêng thay vì `D:\TOEIC-PRACTICE`. | **PASS** |
| `systematic-debugging` | `plugins\superpowers\skills\systematic-debugging\SKILL.md` | `9,530 B` | Chẩn đoán chính xác 2 lỗi thực thi: (1) `chrome-devtools` `take_screenshot` từ chối `filePath` ngoài root của tiến trình MCP → chuyển sang chụp trả về resource inline; (2) PowerShell 5.1 làm mất dấu nháy JSON khi gọi `rea.mjs inspect-evidence-bundle` → gọi qua `execFileSync`. | **PASS** |
| `writing-plans` | `plugins\superpowers\skills\writing-plans\SKILL.md` | `10,335 B` | Định hình cấu trúc bước kiểm chứng có điều kiện hoàn thành rõ ràng và thiết kế chiến lược phối hợp công cụ cho `TASK 02–04` tại [10_RESEARCH_TOOL_STRATEGY.md](10_RESEARCH_TOOL_STRATEGY.md). | **PASS** |
