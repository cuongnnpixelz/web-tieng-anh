# Kiểm toán hệ thống Reading — TASK 13R

Ngày 10/12/2026. Đối chiếu CR-02, CR-03, PRD Reading, ADR-001, migration, API và kết quả chạy. Git workspace chưa có baseline commit để so diff theo lịch sử. Kiểm toán dùng mã tại chỗ và bản ghi chạy trước/sau, trên database mới áp dụng migration theo thứ tự.

| Nhóm | UI, backend và dữ liệu đã đối chiếu | Trạng thái |
| --- | --- | --- |
| Sử dụng cá nhân | Đăng nhập, Dashboard, quản lý đề và đăng xuất dùng cùng UUID. API kiểm Owner trước khi chọn role DB. Guest bị từ chối truy cập dữ liệu Reading. | PARTIAL · Còn nghiệm thu Supabase thật. |
| Kho và cấu hình | Tìm kiếm, lọc, sắp xếp và đọc từ projection Published. Kho trống mở được trước lần nhập đầu. Kho tự nhận V1 và V2 sau xuất bản. | PASS |
| Phòng thi, timer và tự lưu | Kiểm Full 30/16/54 trong 75 phút, Practice, Part 5–7, ACK, reload, IndexedDB offline, quyền ghi hai tab, revision và timeout. | PASS cho các ca đã chạy. Sleep của hệ điều hành chưa chạy. |
| Nộp và chấm | PostgreSQL xác nhận retry worker, giới hạn deadline và điểm theo manifest. Fixture Full cho 78/17/5, Practice cho 15/3/2. | PASS |
| Review | Dữ liệu ghim version, cửa sổ theo nhóm, bản dịch, dẫn chứng Unicode, từ vựng và câu lưu. V1 vẫn đọc được ảnh và lời giải sau khi V2 xuất bản. | PASS |
| Dashboard và sổ ôn | API và DB lưu mục tiêu, lịch sử, thống kê, sổ sai, câu lưu và từ vựng theo actor. Ca 11R kiểm thống kê theo tổng số câu và luồng luyện lại. | PASS |
| Quản lý đề | Trình soạn ghi bản nháp qua pipeline. Kiểm Part 5 trên mobile, sửa đề nhập, upload, chọn ảnh, vùng chọn, validate, preview và publish. Kiểm lưu trữ và bảng quy đổi ở DB. | PASS trong phạm vi các ca đã chạy. |
| Excel/JSON | Tải bốn XLSX và nhập qua API. Retry với cùng khóa giữ cùng job. Luồng Full mới nhập JSON, sửa qua UI và nhập lại gói kèm ảnh thành V2. | PASS |
| Sao lưu và khôi phục | Backup schema Reading và ảnh, restore vào database riêng. Đối chiếu digest 18 bảng, 6 ảnh và đọc Review V1 từ role app. | PASS |
| Listening, Hosting và thương mại | Ngoài phạm vi Reading cá nhân. | OUT OF SCOPE |

## Mã nguồn, ranh giới và phân quyền

- Code Review Graph và kiểm tra mã theo luồng đọc/ghi xác nhận biên giữa server component, Exam DTO, Review DTO và Content Management. Dữ liệu DEMO ở fixture và template. Sản phẩm đọc nội dung từ PostgreSQL. Một số controller dài ở phòng thi và trình soạn tiếp tục được dùng vì các luồng trọng yếu đã có kiểm thử hồi quy.
- Schema tái tạo được từ 9 migration trên PostgreSQL 17.7. Có 46 bảng, 72 khóa ngoại gồm 41 khóa ngoại ghép, 88 index và 31 bảng bật RLS. Các role app, author và worker được kiểm trực tiếp với quyền riêng. [Bằng chứng quyền và schema](../../artifacts/13R/database-authorization.json)
- Role app bị từ chối đọc đáp án gốc, ghi trực tiếp điểm hoặc lưu trữ phiên bản. Role author đọc đáp án để soạn và được phép lưu trữ. Worker có quyền xử lý hết hạn. Các ca tích hợp kiểm khóa ngoại của question/version, passage/group, manifest, khóa kết quả và ảnh ghim theo phiên bản.
- Các ca HTTP và Chromium kiểm 401/403, đăng xuất, token hết hiệu lực theo dịch vụ Auth thử nghiệm, HTML/RSC/Exam API trước khi nộp, khóa phiên và ảnh không hợp lệ. Quét bundle kiểm dấu hiệu cấu hình dành cho server.
- Clean install dùng Node 24.11.0, npm 11.6.1 và lockfile. npm cài với strict peer deps và báo 0 lỗ hổng tại thời điểm chạy. Đối chiếu 25 gói trực tiếp với lockfile. Giấy phép các gói trực tiếp là MIT hoặc Apache-2.0. TASK 13R giữ nguyên dependency. [Phiên bản và giấy phép](../../artifacts/13R/dependencies.json) · [Kết quả npm audit](../../artifacts/13R/dependency-audit.log)

[Kết quả kiểm thử](13R_FINAL_TEST_REPORT.md) · [Các lỗi và sửa chữa](13R_BUG_FIX_REPORT.md)
