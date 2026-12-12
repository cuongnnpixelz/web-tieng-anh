# Quản lý ngân hàng đề Reading

## Truy cập và kết nối PostgreSQL

Mở **Quản lý ngân hàng đề** ngay trên Dashboard local. Website dùng một hồ sơ cá nhân do server quản lý cho cả soạn đề và học tập. Đường kết nối học tập và soạn đề dùng hai role PostgreSQL riêng để payload làm bài chỉ chứa dữ liệu cần làm bài.

Nếu chưa có login PostgreSQL cho ứng dụng, mở `psql` với tài khoản quản trị của **instance local** rồi tạo từng login một lần. `\password` sẽ hỏi mật khẩu trực tiếp.

```sql
CREATE ROLE toeic_app LOGIN IN ROLE reading_app;
CREATE ROLE toeic_author LOGIN IN ROLE reading_author;
CREATE ROLE toeic_worker LOGIN IN ROLE reading_session_worker;
\password toeic_app
\password toeic_author
\password toeic_worker
```

Dùng chuỗi kết nối dạng `postgresql://toeic_app:<mật-khẩu-đã-mã-hóa-URL>@127.0.0.1:54322/postgres` cho `DATABASE_APP_URL`. Dùng cùng host, cổng và database với login `toeic_author` cho `DATABASE_AUTHOR_URL`, và `toeic_worker` cho `DATABASE_WORKER_URL` nếu chạy worker. [Quy trình khởi động và học tập](USER_GUIDE_VI.md)

## Soạn đề và xuất bản

- Chọn **Tạo đề mới**. Nhập tên đề và bộ đề. Mã được tạo từ tên và có thể sửa trước khi tạo. Hoặc mở một phiên bản, chọn **Mở trình soạn** hoặc **Nhân bản đề**. Có thể tạo hoặc cập nhật bộ đề trong danh sách kho.
- Part 5 dùng câu riêng với bốn phương án và đáp án. Part 6 tạo nhóm, một đoạn và bốn câu. Chèn đúng một ô trống cho từng câu. Part 7 dùng nhóm có từ một đến ba đoạn. Các đoạn và khối có thể đổi vị trí.
- Điền lời giải, dịch câu, giải thích và dịch lựa chọn, ngữ pháp hoặc từ vựng khi có. Bảng dùng dấu `|` giữa các ô và mỗi hàng trên một dòng. Tải ảnh PNG, JPEG hoặc WebP tối đa 5 MiB, chọn từ danh sách và nhập mô tả ảnh.
- Chọn câu trong nhóm, bôi đen văn bản rồi bấm **Dùng phần bôi đen làm dẫn chứng** hoặc nhấn Ctrl+Enter. Sửa văn bản sẽ bỏ các vùng chọn cũ của khối đó trong bản nháp. Bôi đen lại để xác nhận vị trí mới.
- Chọn **Kiểm tra để lưu bản nháp**, đọc báo cáo, sửa lỗi và **Lưu bản nháp**. Tiếp tục **Xác thực bản nháp → Xem trước phiên bản → Xuất bản**. Trình soạn cũng có hai chế độ xem trước làm bài và lời giải. Xem trước không tạo phiên thi.
- Sau khi chữa bài, dùng **Ghi chú câu cần sửa** và mở trình soạn từ câu tương ứng. Bản công bố mới tiếp tục dùng phiên bản riêng. **Lưu trữ phiên bản** ẩn phiên bản xuất bản khỏi kho, các lượt đã tạo vẫn ghim phiên bản cũ.

## Excel, JSON và ảnh

Tải [Part 5](../../templates/part5.xlsx), [Part 6](../../templates/part6.xlsx), [Part 7](../../templates/part7.xlsx), [Full Reading](../../templates/full-reading.xlsx) hoặc [JSON](../../templates/reading-import-example.json) ngay trong **Nhập gói Reading**.

Mẫu chứa ví dụ DEMO. Thay nội dung mẫu bằng đề của bạn trước khi nhập vào kho học cá nhân. Các bài DEMO dùng cho kiểm thử nên nằm trong database riêng. [JSON Schema](../../contracts/reading-import.schema.json)

- Excel có `ThongTin`, `CauHoi` và `DoanVan` khi cần. Giữ nguyên tiêu đề cột, điền các mã tham chiếu ngắn. Đáp án dùng A–D. Với Part 6, viết `[mã câu]` vào đúng chỗ trống trong đoạn. Full Reading cần đủ 30/16/54 câu và dùng 75 phút.
- Nhập tệp XLSX thuần tối đa 2 MiB. Trình nhập báo worksheet, dòng và cột khi có thể định vị. Dùng trình soạn để bổ sung khối bảng, ảnh hoặc dẫn chứng sau khi nhập. Import JSON nhận đủ cấu trúc canonical.
- **Năm đề thi**: nhập năm gốc trong trình soạn, `test.examYear` trong JSON, hoặc thêm dòng `NamDeThi` vào worksheet `ThongTin` của Excel. Năm là số nguyên 1900–9999; bỏ trống nếu chưa biết. Kho đề lọc theo năm này, độc lập với ngày xuất bản lên website.
- **Xuất JSON** chứa dữ liệu đề của phiên bản được chọn. **Xuất JSON kèm ảnh** mang ảnh đã xác minh checksum, giới hạn phần ảnh thô 6 MiB. Khi nhập lại vào cùng kho để tạo bản sao, đổi mã đề hoặc dùng **Nhân bản đề**.
- Kho ảnh hiển thị số phiên bản tham chiếu. Xóa ảnh chỉ được thực hiện khi không còn tham chiếu từ phiên bản và gói đang chờ lưu.
- Với Full Reading đã xuất bản, chỉ nhập bảng quy đổi có nguồn được PO xác nhận. Cần 101 giá trị cho điểm thô 0–100, không giảm dần, mỗi giá trị từ 5 đến 495 theo bội số 5. Kết quả cũ giữ bảng đã dùng.

[Kế hoạch sao lưu và khôi phục](BACKUP_RESTORE_GUIDE_VI.md).
