# Nghiệm thu cuối bộ khung Reading — TASK 13R

**Kết luận · CONDITIONAL PASS.** Bộ khung đã chạy qua các luồng thêm đề, học và khôi phục trên môi trường thử local. Nghiệm thu Supabase Auth và Storage thật chưa thực hiện vì máy thiếu runtime container. Kết quả áp dụng cho bản build, PostgreSQL native, dịch vụ Auth thử nghiệm và lưu ảnh local đã kiểm.

## Kết quả

- **Luồng học tập.** Kho đề, Full Reading 100 câu/75 phút, Practice Part 5–7, Mini, timer, tự lưu, khôi phục, nộp/chấm, Review, lịch sử, thống kê và sổ ôn đã được thực thi qua trình duyệt hoặc integration. Hai fixture chấm chuẩn là Full 78 đúng/17 sai/5 bỏ trống và Practice 15 đúng/3 sai/2 bỏ trống.
- **Luồng soạn đề.** Owner tạo bộ đề, nhập Excel/JSON, sửa câu hỏi, thêm ảnh và dẫn chứng, xem trước, publish và nhập lại gói kèm ảnh. Môi trường không có ngân hàng đề vẫn khởi động và thêm được một Full Reading kỹ thuật mới. Cùng bản build phục vụ cả V1 và V2. Phiên mới nhận V2, phiên đã chấm giữ dữ liệu V1.
- **Sửa lỗi và bảo mật.** CSRF giữ token còn hạn, import rollback thu hồi ảnh đã ghi và retry ảnh đã xóa trả 410. Kiểm Owner ở server, role PostgreSQL giới hạn, nội dung trước khi nộp và biến cấu hình trong bundle. Chưa phát hiện lỗi P0 qua các luồng local đã chạy. [Chi tiết lỗi](13R_BUG_FIX_REPORT.md)
- **Hiệu năng.** Phòng thi đạt các ngân sách đã đo về tương tác, manifest, cửa sổ câu và bundle. Trên kho synthetic 10.000 câu, p95 truy vấn catalog tuần tự là 3,95 ms ở lượt sau. Số câu SQL đọc/ghi profile Owner đã tồn tại giảm từ ba còn một. [Số liệu trước và sau](13R_PERFORMANCE_REPORT.md)
- **Sao lưu.** Bản restore thử khớp digest 18 bảng và SHA‑256 của sáu ảnh. Role app mở lại Review của V1 và tìm thấy V2 trong catalog. [Quy trình và bài thử khôi phục](13R_FINAL_TEST_REPORT.md)

## Khởi động và tự bổ sung đề

Sau khi cấu hình biến môi trường, UUID Owner, login PostgreSQL và thư mục ảnh theo hướng dẫn, các lệnh khởi động local là:

```powershell
npm.cmd ci --strict-peer-deps
npm.cmd run db:start
npm.cmd run dev
```

Sau khi đăng nhập, mở **Quản lý ngân hàng đề** → tải mẫu hoặc soạn → nhập và sửa nội dung → lưu bản nháp → xác thực → xem trước → xuất bản. [Hướng dẫn Windows và cách học](../user-guide/USER_GUIDE_VI.md) · [Hướng dẫn quản lý đề](../user-guide/CONTENT_MANAGEMENT_GUIDE_VI.md)

Lượt chạy còn thiếu gồm Supabase Auth/Storage thật, Sleep Windows, Safari/iOS và đo tải đồng thời. TASK 13R giữ phạm vi bộ khung Reading cá nhân. Giai đoạn tiếp theo cần chỉ thị của Product Owner.
