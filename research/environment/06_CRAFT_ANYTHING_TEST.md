# 06 — Kiểm chứng Craft Anything (`storytold/craft-anything`)

- **Repository**: https://github.com/storytold/craft-anything
- **Phiên bản upstream đã khảo sát**: `v0.7.0` (Dual-license `MIT OR Apache-2.0`, trạng thái upstream: **Early Alpha**)
- **Phân loại kết quả**: **`NOT REQUIRED`** *(Kết quả tải gói portable ở PRE-00: **`FAIL`**, đã loại trừ theo quyết định `D-PRE-02`)*

---

## 1. Kiểm chứng thực tế trên máy Host (TASK 01)

Thực thi kiểm tra trực tiếp trên Windows (`win32 x64`):
- `Get-Command craft-anything*` → `False` (không có binary CLI trên `PATH`).
- `Test-Path "C:\Users\ACER\.local\tools\craft-anything"` → `False` (thư mục tải dở ở PRE-00 đã được dọn sạch sau khi phát hiện không khớp băm `SHA-256`).
- Không có mục `craft-anything` trong `C:\Users\ACER\.gemini\config\mcp_config.json`.

---

## 2. Đánh giá 5 khía cạnh yêu cầu & Nguyên nhân không cài đặt

| Khía cạnh | Kết quả đánh giá kỹ thuật |
| :--- | :--- |
| **1. CLI và MCP** | Theo tài liệu chính thức `v0.7.0`, gói CLI rời (`craft-anything-cli-0.7.0-*.zip`) **chỉ được phát hành cho macOS universal**. Bản tự biên dịch từ mã nguồn yêu cầu `Rust >= 1.97`, hiện máy host chưa cài Rust/Cargo. Khi thử tải gói GUI `craft-anything-0.7.0-windows-x64-portable.zip` (`73.7 MB`) ở PRE-00, kết nối bị ngắt giữa chừng (`wsarecv: connection aborted`) và mã băm SHA-256 không khớp (`8e09a21a...` so với `f42ee5bd...`), nên đã hủy để đảm bảo an toàn. |
| **2. Tích hợp Antigravity** | Hỗ trợ chuẩn MCP chung (`craft-anything-cli mcp`), nhưng luồng điều phối xây dựng của nó được thiết kế xoay quanh `Claude Code` / các harness giao thức ACP, chưa kiểm chứng thực tế với Antigravity trên Windows. |
| **3. Quan sát bố cục & hành vi website** | Trùng lặp 100% với tổ hợp **Antigravity Browser Agent + Playwright MCP + Chrome DevTools MCP** (đã đạt `PASS` toàn diện ở các báo cáo `02`, `03`, `04`). |
| **4. Thu thập thông tin UI/UX** | Các số liệu màu sắc, font chữ, khoảng cách, responsive breakpoints và accessibility tree đã được trích xuất chính xác trực tiếp qua `chrome-devtools` (`get_css_styles`, `take_snapshot`) và `playwright` (`browser_snapshot`, `browser_resize`). |
| **5. Chế độ Clean Room** | Triết lý Clean Room của Craft Anything (*chỉ quan sát giao diện hiển thị, bố cục đo đạc, màu/font/menu từ góc nhìn người dùng; không đọc/sao chép mã nguồn hay tài nguyên gốc*) là một nguyên tắc rất tốt, và **chúng ta áp dụng nguyên tắc Clean Room này bằng quy trình và Workspace Rules (`AGENTS.md`)** mà không cần phụ thuộc vào binary early-alpha của Craft Anything. |

---

## 3. Kết luận ảnh hưởng tới giai đoạn nghiên cứu

- **Mức độ ảnh hưởng tới `TASK 02` & `TASK 03`**: **Không ảnh hưởng (`0%`)**.
- Tổ hợp **Browser Agent + Playwright MCP + Chrome DevTools MCP + Webanalyze + REA** đã phủ kín từ nghiên cứu Clean Room UI/UX đến đo hiệu năng và kiểm chứng bằng chứng kỹ thuật có khử nhạy cảm.
