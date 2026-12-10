# 11 — Báo cáo Đánh giá Mức độ Sẵn sàng Nghiên cứu (`Gate G1`)

- **Giai đoạn**: Kết thúc `TASK 01 — Research Environment Verification`
- **Ngày đánh giá**: 2026-12-09
- **Kết luận tổng thể**: **SẴN SÀNG (`READY FOR TASK 02`)** — chờ Product Owner phê duyệt `Gate G1` và chọn phương án quyền truy cập đăng nhập cho các chuyên đề bên trong phòng thi.

---

## 1. Đối chiếu Tiêu chí Nghiệm thu `TASK 01` (`AC-T01-*` & Mục X)

| Tiêu chí nghiệm thu | Trạng thái | Bằng chứng xác thực |
| :--- | :-: | :--- |
| Mọi công cụ đều được phân loại `PASS / PARTIAL / FAIL / NOT TESTED / NOT REQUIRED` kèm bằng chứng thực tế | **ĐẠT** | `Browser Agent`: `PASS` · `Playwright MCP`: `PASS` · `Chrome DevTools MCP`: `PASS` · `REA`: `PASS` · `Superpowers`: `PASS` · `Webanalyze`: `PARTIAL` · `Craft Anything`: `NOT REQUIRED` (`PRE-00 FAIL`) · `CodeGraph`: `NOT REQUIRED` ở pha nghiên cứu web. Chi tiết tại [09_TOOL_CAPABILITY_MATRIX.md](09_TOOL_CAPABILITY_MATRIX.md). |
| Xác định rõ khả năng truy cập & điểm chặn đăng nhập của từng website | **ĐẠT** | Cả hai site truy cập công khai `HTTP 200` tới Kho đề & Chi tiết đề, không bị chặn CAPTCHA; cả hai đều yêu cầu đăng nhập khi bắt đầu vào phòng làm bài. Chi tiết tại [08_WEBSITE_ACCESS_TEST.md](08_WEBSITE_ACCESS_TEST.md). |
| Xác định công cụ hoạt động tốt nhất với từng website, công cụ chưa tương thích & trùng lặp | **ĐẠT** | **Browser Agent** (tốt nhất cho UI/UX & luồng tương tác) + **Chrome DevTools MCP** (tốt nhất cho CSS, Network, Audio, Performance) + **Playwright MCP** (bổ trợ A11y DOM snapshot). Đã khoanh vùng trùng lặp và loại trừ `Craft Anything`. |
| Lưu đầy đủ bằng chứng đã khử nhạy cảm (Screenshots, Snapshots, Console, Network, MCP/CLI, Versions) | **ĐẠT** | 6 ảnh chụp giao diện thực tế trong `research/screenshots/` (`01`..`06`) + log Console/Network/Timing/CWV/Evidence ID đã loại bỏ hoàn toàn cookie, token và dữ liệu đề thi. |
| Tuân thủ toàn bộ ràng buộc mục XI (không code, không vượt auth/paywall, không cào đề, không tự qua TASK 02) | **ĐẠT** | `src/`, `design/`, `tests/` hoàn toàn trống; dừng ngay tại modal đăng nhập (Đậu English) và phản hồi `401` (ByeTOEIC). |

---

## 2. Tóm tắt các hạn chế nhỏ & Biện pháp kiểm soát đã xác lập

1. **Ranh giới đăng nhập phòng thi trên cả 2 website**: Đề xuất PO đăng nhập thủ công vào trình duyệt tích hợp của Antigravity khi bắt đầu các chuyên đề trong phòng thi của `TASK 02` (Đậu English) và `TASK 03` (ByeTOEIC).
2. **`Webanalyze` không thực thi JS của SPA**: Bổ sung bước đối chiếu danh mục bundle/API từ `chrome-devtools` / `playwright` ở chuyên đề `.11` (Tổng hợp kỹ thuật).
3. **Quản lý đường dẫn ảnh chụp MCP**:
   - Với `playwright` MCP: luôn dùng đường dẫn tuyệt đối hoặc dọn thư mục tạm sau khi chụp.
   - Với `chrome-devtools` MCP: không truyền `filePath` ngoài sandbox, nhận ảnh qua resource inline rồi sao chép vào `research/screenshots/`.
4. **Truyền tham số JSON cho `rea.mjs` CLI trên Windows**: Gọi trực tiếp qua `rea` MCP hoặc qua `execFileSync` trong Node để tránh PowerShell 5.1 làm mất dấu nháy kép.

---

## 3. Điều kiện chuyển sang `TASK 02 — Phân tích Đậu English`

1. Product Owner phê duyệt báo cáo `TASK 01` (**Gate `G1`**).
2. Product Owner xác nhận lựa chọn cho các chuyên đề bên trong phòng làm bài (`02.03` → `02.09`):
   - **Lựa chọn 1 (Khuyến nghị)**: Cho phép tạm dừng để PO đăng nhập thủ công một tài khoản miễn phí hợp lệ trên trình duyệt Antigravity khi cần quan sát bên trong phòng làm bài Đậu English.
   - **Lựa chọn 2**: Chỉ phân tích trong phạm vi truy cập khách (unauthenticated) và ghi nhận *"Không quan sát được"* cho các màn hình sau đăng nhập.
3. Product Owner ra lệnh bắt đầu **TASK 02**.
