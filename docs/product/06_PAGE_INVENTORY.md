# 06 — Page Inventory

Danh mục màn hình và đích điều hướng dùng cho TASK 04R; cấu hình hoặc kết quả có thể là màn hình độc lập hoặc bước trong cùng luồng. Quyền ký hiệu G (Guest), L (Learner), A (Administrator). G* giới hạn theo đề được cấp quyền và phiên thuộc trình duyệt hiện tại; tác vụ cá nhân trong Review yêu cầu Learner. LR-07 và các trang dưới đây thuộc phạm vi Reading MVP. Hành vi Listening thuộc Phase 2.

## Public

| ID | Trang | Quyền | Mục đích | Dữ liệu | Hành động | Trạng thái | Trang liên quan | Nghiệm thu | FR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PUB-01 | Home | G,L,A | Giới thiệu luyện Reading | Part 5–7, các chế độ và điểm vào DEMO | Mở kho/đăng nhập | Sẵn sàng, lỗi điều hướng | PUB-02, PUB-05 | Liên kết mở kho Reading theo quyền. | FR-01 |
| PUB-02 | Login | G | Xác thực tài khoản | Trường đăng nhập, lý do phiên hết hạn | Đăng nhập, mở trang khôi phục | Chờ, thành công, dữ liệu sai, hết hạn | PUB-03, PUB-04, LR-01 | Thông tin hợp lệ đưa người dùng về đích được cấp quyền. | FR-02 |
| PUB-03 | Register | G | Tạo tài khoản Learner | Thông tin đăng ký và phản hồi xác minh nếu áp dụng | Gửi đăng ký, quay lại Login | Trống, lỗi hợp lệ, chờ xác minh, thành công | PUB-02 | Đăng ký hợp lệ tạo quyền Learner, không cấp quyền Admin. | FR-02 |
| PUB-04 | Forgot Password | G | Khôi phục quyền đăng nhập | Email, trạng thái yêu cầu, bước đặt lại | Gửi yêu cầu, đặt lại qua token, về Login | Chờ, link hợp lệ, hết hạn hoặc đã dùng | PUB-02 | Token hợp lệ dùng một lần; phản hồi yêu cầu không tiết lộ email tồn tại. | FR-02 |
| PUB-05 | Test Library | G,L,A | Tìm đề trong bộ sưu tập | Bộ đề, bài Published, nhãn DEMO, trạng thái theo quyền | Tìm, lọc, sắp xếp, phân trang, mở bài | Loading, kho rỗng, lọc rỗng, lỗi, có dữ liệu | PUB-06, LR-06 | Đề vừa publish xuất hiện theo quyền và lọc đúng. | FR-04 |
| PUB-06 | Test Detail | G,L,A | Xem cấu trúc và quyền làm bài | Nhãn, Part, thời lượng, loại đề, trạng thái | Chọn chế độ, tiếp tục, về kho | Published, không khả dụng, không có quyền, lỗi tải | PUB-05, LR-02, LR-03 | Chi tiết khớp version hiển thị, nút bắt đầu thực thi quyền tương ứng. | FR-04, FR-05 |
| PUB-07 | Not Found | G,L,A | Thoát đường dẫn không hợp lệ | Trạng thái 404 và liên kết an toàn | Về Home hoặc Kho đề | 404 | PUB-01, PUB-05 | Đường dẫn sai hiện 404 và lối về có thể dùng bàn phím. | FR-01 |

## Learner

| ID | Trang | Quyền | Mục đích | Dữ liệu | Hành động | Trạng thái | Trang liên quan | Nghiệm thu | FR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| LR-01 | Personal Dashboard | L | Xem việc cần tiếp tục và kết quả nhanh | Lượt gần đây, phiên dở, tổng số bài, mục tiêu | Tiếp tục, xem lịch sử, chọn đề | Người mới, bài dở, đã có kết quả, thiếu điểm quy đổi | LR-03, LR-06, LR-07 | Thẻ bài dở mở đúng session và hiển thị đúng số lượt đã nộp. | FR-03 |
| LR-02 | Exam Configuration | G*,L | Chọn Full Reading, Mini Reading hoặc Practice | Part 5–7, preset, thời lượng và phiên dở | Cấu hình, bắt đầu, tiếp tục/làm lại | Có phiên dở, cấu hình lỗi, mất quyền, đang tạo | PUB-06, LR-03 | Phiên ghim version và phạm vi hợp lệ; chặn Practice chưa chọn Part. | FR-05 |
| LR-03 | Exam Interface | G*,L | Làm bài Reading | Câu, nhóm/passage, ảnh/bảng, lựa chọn, timer, palette, trạng thái lưu | Đổi đáp án, đánh dấu, điều hướng, nộp | Loading, offline, chỉ đọc, quá hạn, đang nộp | LR-02, LR-04 | Hết giờ khóa nhập và chỉ có một kết quả. Part 6–7 chia đôi desktop, xếp dọc mobile. | FR-06/07/09–11 |
| LR-04 | Reading Result | G*,L | Xem kết quả đúng phạm vi | Điểm thô, đúng/sai/trống, Part, thời gian, điểm Reading 5–495 nếu đủ điều kiện | Chữa, lịch sử, làm lại | Chờ chấm, có kết quả, thiếu bảng, từ chối quyền | LR-05, LR-06, LR-02 | Chỉ Full Reading đủ điều kiện hiển thị điểm ước tính có nhãn. | FR-11/12 |
| LR-05 | Reading Review | G*,L | Chữa bài sau nộp | Lựa chọn, key, giải thích từng phương án, ngữ pháp/từ, dịch và dẫn chứng | Lọc, highlight, lưu câu/từ, báo lỗi | Chưa chấm, thiếu enrichment, media lỗi, đủ dữ liệu | LR-04, LR-08, LR-09, AD-10 | Có thể chữa khi thiếu bản dịch; highlight khi có evidence hợp lệ. | FR-13/24 |
| LR-06 | Test History | L | Xem và tìm lại các lần làm | Mốc thời gian, mode, version, trạng thái và điểm | Lọc, phân trang, mở kết quả, chữa, tiếp tục hoặc làm lại | Trống, lỗi, đang làm dở, đã nộp | LR-02, LR-03, LR-04, LR-05 | Mở lần làm cũ sau khi publish v2 vẫn chữa theo v1. | FR-16 |
| LR-07 | Analytics | L | Xem tiến độ Reading | Kết quả gần nhất/cao nhất, mục tiêu, biểu đồ, Part 5–7, độ chính xác, thời gian | Lọc thời gian/mode, mở lịch sử và kho | Trống, ít mẫu, đủ mẫu, lỗi | LR-01, LR-06, PUB-05 | Chuỗi 5–495 chỉ chứa Full Reading có bảng quy đổi hợp lệ. | FR-17 |
| LR-08 | Wrong Answer Notebook | L | Ôn lại câu sai và câu đã lưu | Câu, version, Part, số lần sai, tiến độ ôn | Lọc, lưu/bỏ lưu thủ công, luyện lại | Trống, có dữ liệu, lỗi tạo phiên | LR-05, LR-03 | Retry chỉ lấy câu và ngữ cảnh phù hợp, giữ kết quả gốc. | FR-14 |
| LR-09 | Vocabulary Notebook | L | Quản lý từ đã lưu trong đề | Từ, nghĩa, nguồn, ngữ cảnh và ghi chú | Lọc, mở nguồn, sửa, xóa mục | Trống, có dữ liệu, lỗi cập nhật | LR-05, LR-01 | Lưu và sửa ghi chú rồi tải lại vẫn thấy nội dung mới. | FR-15 |
| LR-10 | Profile | L; A (cá nhân) | Quản lý thông tin cá nhân | Thông tin tài khoản được phép sửa và điểm mục tiêu | Xem, chỉnh sửa, lưu | Chưa có mục tiêu, hợp lệ, lỗi, đã lưu | LR-01, LR-11 | Sửa hồ sơ chỉ cập nhật tài khoản hiện tại. | FR-02, FR-03 |
| LR-11 | Settings | L; A (cá nhân) | Quản lý thiết lập và bảo mật tài khoản | Thiết lập, trạng thái phiên đăng nhập | Đổi thiết lập, đổi mật khẩu theo phương thức, đăng xuất | Đã lưu, lỗi, cần xác thực lại | LR-10, PUB-02 | Đăng xuất thu hồi phiên hiện hành; thông tin riêng tư không còn truy cập. | FR-02 |

## Admin

| ID | Trang | Quyền | Mục đích | Dữ liệu | Hành động | Trạng thái | Trang liên quan | Nghiệm thu | FR |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AD-01 | Admin Dashboard | A | Điều phối công việc quản trị | Đề, version, lượt làm, báo lỗi và trạng thái | Mở các trang quản lý | Loading, trống, lỗi, có dữ liệu | AD-02, AD-03, AD-07, AD-10, AD-11 | Learner không đọc được dữ liệu tổng quan Admin. | FR-18 |
| AD-02 | Test Collections | A | Quản lý bộ đề | Metadata bộ đề, bài liên kết và trạng thái | Tạo, sửa, xem bộ; lưu trữ nếu hợp lệ | Trống, trùng định danh, đang được tham chiếu | AD-03, AD-04 | Tạo bộ mới bằng Admin, bộ xuất hiện khi có bài Published đủ quyền. | FR-19 |
| AD-03 | Tests | A | Tìm bài và phiên bản để quản lý | Bộ đề, version, hiện hành, trạng thái | Lọc, tạo, mở editor, clone, Archive | Danh sách rỗng, lỗi, phiên bản bị khóa | AD-02, AD-04, AD-08 | Danh sách phân biệt version hiện hành và Draft. | FR-19, FR-23 |
| AD-04 | Test Editor | A | Soạn metadata, Part và cấu hình đề | Metadata, version, nhóm, preset, cảnh báo | Sửa Draft, clone, kiểm tra, publish hoặc Archive | Draft, Validating, Ready, Published, Archived | AD-03, AD-05, AD-08 | Sửa Ready trở thành Draft, bản Published gốc bất biến. | FR-19, FR-23 |
| AD-05 | Question / Passage Editor | A | Soạn câu Part 5 và passage/nhóm Part 6–7 | Passage theo thứ tự, lựa chọn, key, ảnh/bảng, giải thích, bản dịch, evidence | Thêm/sửa, gắn media, lưu Draft và xem trước | Trống, lỗi trường, đang lưu, chỉ đọc | AD-04, AD-06, AD-08 | Sai cấu trúc nhóm, lựa chọn hoặc key chặn publish. | FR-19/22 |
| AD-06 | Media Management | A | Quản lý tệp và nơi dùng | Loại tệp, metadata, tình trạng và danh sách tham chiếu | Upload, xem thử, gắn, xóa nếu được phép | Tải lên, tệp lỗi, đang dùng, sẵn sàng | AD-05, AD-07 | Xóa tài nguyên đang dùng bị chặn. | FR-20 |
| AD-07 | Import Center | A | Xem trước và nhập gói Reading | Định dạng, kết quả dry-run, lỗi dòng/trường, cảnh báo, đích nhập | Upload Excel/JSON, dry-run, preview, xác nhận lưu Draft, thử lại | Đang đọc, lỗi chặn, cảnh báo, đã nhập | AD-03, AD-06, AD-08 | Gói hợp lệ chỉ tạo Draft; gói lỗi không ghi dở dang. | FR-21 |
| AD-08 | Validation Center | A | Kiểm tra cấu trúc và điều kiện publish | Revision, issue theo mức độ và vị trí | Chạy kiểm tra lại, mở trường lỗi, mở trang publish | Validating, lỗi chặn, cảnh báo, Ready | AD-04, AD-05, AD-07 | Hiện đúng vị trí lỗi và chỉ cho Ready khi hết lỗi chặn. | FR-22, FR-23 |
| AD-09 | Score Conversion Management | A | Quản lý bảng quy đổi có version | Phạm vi áp dụng, bảng Reading 5–495, nguồn, version và trạng thái | Nhập/sửa Draft, kiểm tra, kích hoạt, lưu trữ | Thiếu dòng, không hợp lệ, sẵn sàng, hoạt động | AD-03, AD-08, LR-04 | Kích hoạt bảng mới giữ nguyên điểm đã công bố. | FR-12 |
| AD-10 | Question Reports | A | Xử lý và theo dõi lỗi đề | Người gửi, loại lỗi, version/câu, tiến trình | Lọc, xem ngữ cảnh, cập nhật, liên kết bản sửa | Open, đang xử lý, đã xử lý, bác bỏ | AD-01, AD-05, LR-05 | Đổi trạng thái hiển thị cho tác giả theo quyền, giữ ID version gốc. | FR-24 |
| AD-11 | User Management | A | Vận hành tài khoản theo quyền | Danh sách tối thiểu, vai trò, tình trạng và nhật ký thao tác | Tìm, xem, khóa/mở khóa theo chính sách | Trống, lỗi, đang khóa, hoạt động | AD-01, LR-11 | Khóa tài khoản ngăn các thao tác yêu cầu xác thực sau khi quyền bị thu hồi. | FR-02, FR-18 |

Người gửi báo lỗi theo dõi báo cáo của mình từ Review hoặc liên kết thuộc tài khoản. Admin mở trước hết luồng quản trị; vai trò tối thiểu chưa cấp quyền đọc dữ liệu học viên bất kỳ.
