# Báo cáo kiểm thử cuối — TASK 13R

Ngày 10/12/2026. Dữ liệu kiểm thử là DEMO. Migration chạy trên database mới dành riêng cho kiểm thử. Các ca có đăng nhập dùng dịch vụ Auth loopback thử nghiệm và ảnh trong thư mục riêng. Mã sản phẩm, database role, đường dẫn UI/API và pipeline xuất bản chạy thật.

| Nhóm | Kết quả quan sát |
| --- | --- |
| Clean install, Typecheck, Lint, Build | PASS · npm ci với strict peer deps, kiểm TypeScript, ESLint và Next production build đều qua. |
| Development server | PASS · Next dev trả 200 với form đăng nhập. |
| Unit, native PostgreSQL và integration | PASS · 61/61 trên 10 file. Chạy cả benchmark 10.000 câu, native HTTP, rollback/retry import, quyền DB, chấm Full/Practice/Mini, xung đột ghi và tính bất biến. |
| Chromium Foundation | PASS · 2/2 khi chạy riêng với cấu hình Auth trống. |
| Chromium Owner | PASS · 4/4 khi chạy riêng với UUID thử nghiệm mới. Bao phủ luồng học, sổ ôn, tạo bản nháp Part 5 trên mobile, nhập Excel và Full Reading hết hạn. |
| Chromium Reading Regression | PASS · 8/8 ca riêng biệt qua lượt hồi quy và lượt chạy lại responsive. Kiểm năm viewport 1920×1080, 1366×768, 768×1024, 390×844, 360×800. Drawer đóng bằng Escape và trả focus về nút mở. |
| Kho trống và zero-code Full | PASS · Lần chạy thành công bắt đầu từ 0 đề và 0 kết quả. Tải lại cả bốn mẫu XLSX, tạo bộ đề, nhập mới JSON Full, sửa lời giải trong editor, xuất bản, làm bài, autosave, reload, nộp/chấm, Review, lịch sử, thống kê, sổ sai và luyện lại. |
| Versioning và xuất/nhập | PASS · Nhập lại gói JSON có ảnh thành V2, sửa đáp án, validate và publish. Phiên mới nhận V2. Kết quả, lời giải và ảnh V1 giữ nguyên. |
| Bảo mật ứng dụng local | PASS · API từ chối khách, từ chối Origin sai, kiểm logout và phiên hết hiệu lực giả lập, lỗi ảnh, rollback media, trường đáp án trong HTML/RSC/Exam API và quyền role. Quét 22 tài nguyên JS cho dấu hiệu server-only. |
| Sao lưu và restore | PASS · Tạo database restore mới. So SHA‑256 dữ liệu của 18 bảng và kiểm SHA‑256 của 6 ảnh. Bản khôi phục có 12 version, 353 câu và đáp án, 54 phiên, 43 kết quả, 23 mục sai, một câu lưu và một từ đã lưu. Role ứng dụng đọc đúng Review V1 và catalog V2 trên bản restore. |
| Supabase Auth/Storage thật | NOT RUN · Supabase CLI không tìm thấy Docker/Podman. Kiểm cấu hình local thấy signup và anonymous sign-in tắt. Runtime sẽ cần kiểm riêng trước khi nghiệm thu tuyệt đối. |
| Sleep máy Windows, Safari/iOS, tải đồng thời | NOT RUN · Kịch bản Chromium có mất mạng, tải lại, đổi giờ giả lập, nhiều tab, và deadline tăng tốc bằng fixture. |

Lượt gộp các project ghi nhận bốn lỗi kịch bản. Hai ca Foundation nhận cấu hình Auth của Native, một selector trùng nhãn ở Dashboard, và ca lịch sử trống kế thừa dữ liệu của cùng UUID từ ca trước. Foundation và Owner chạy với môi trường riêng, selector được chỉnh và ca responsive chạy lại thành công. [Lượt gộp chẩn đoán](../../artifacts/13R/final-browser.log)

## Bằng chứng

- [Build](../../artifacts/13R/build.log) · [Typecheck](../../artifacts/13R/typecheck.log) · [Lint](../../artifacts/13R/lint.log) · [Dev smoke](../../artifacts/13R/dev-smoke.json)
- [Unit và Integration](../../artifacts/13R/final-unit-integration.log) · [Quyền database](../../artifacts/13R/database-authorization.json) · [Quét bundle](../../artifacts/13R/security.log)
- [Full zero-code](../../artifacts/13R/zero-code.json) · [Ca Chromium kho trống](../../artifacts/13R/zero-code-playwright/index.html) · [Kho trống](../../artifacts/13R/screenshots/empty-library.png) · [Review V1](../../artifacts/13R/screenshots/full-review-version-1.png)
- [Foundation](../../artifacts/13R/foundation-playwright/index.html) · [Owner](../../artifacts/13R/owner-playwright/index.html) · [Responsive](../../artifacts/13R/responsive-playwright/index.html) · [Part 7 laptop](../../artifacts/13R/screenshots/07-part7-double-1366.png) · [Part 7 mobile](../../artifacts/13R/screenshots/08-part7-triple-360x800.png)
- [Xác minh dữ liệu và ảnh sau restore](../../artifacts/13R/restore.json)
- [Tình trạng runtime Supabase](../../artifacts/13R/supabase-runtime.log) · [Báo cáo hiệu năng](13R_PERFORMANCE_REPORT.md)
