# Đậu English — Functional audit cho Reading

## Phạm vi và điều kiện truy cập

Ngày 09/12/2026, trang điều khoản công khai được kiểm tra ở bản hiển thị trong Chrome. Bản hiển thị ghi cập nhật ngày 23/10/2026. Mục 3 cấm công cụ tự động truy cập hoặc thu thập dữ liệu và hạn chế sao chép nội dung đề. Tệp robots cũng loại trừ các đường dẫn phòng thi `/mock-test/` và `/mock-test-practice/` cho crawler mặc định. [Điều khoản sử dụng](https://dauenglish.com/dieu-khoan-su-dung) · [robots.txt](https://dauenglish.com/robots.txt)

Phiên audit chỉ đọc điều khoản công khai. Việc quan sát sau đăng nhập, tạo lượt làm hoặc nộp bài trên Đậu English chưa thực hiện. Bảng sau dùng quan sát **công khai, trước đăng nhập** đã lưu từ TASK 02.1–02.4. Tính hiện hành của giao diện đó và hành vi sau khi bấm vào các chức năng riêng tư vẫn **NOT VERIFIED**.

## Bằng chứng theo nhóm người dùng

| Nhóm | Tín hiệu công khai đã ghi nhận trước đây | Cần xác minh sau đăng nhập |
| --- | --- | --- |
| A · Kho đề | Cụm chuyển bộ đề, trạng thái chưa luyện, thao tác thi/luyện và trang chi tiết có bảng cấu trúc. Thẻ đề hiển thị lối vào lịch sử, ôn câu sai, ghi chú và từ vựng. | Trạng thái dở/đã làm, tìm kiếm và bộ lọc riêng tư, thứ tự ưu tiên và lịch sử theo đề. |
| B · Cấu hình | Thi thử và Luyện tập có điểm vào tách biệt. Nghiên cứu cũ dừng tại luồng yêu cầu đăng nhập. | Chọn một/nhiều Part 5–7, tùy chọn thời lượng và các tuỳ chọn theo người dùng. |
| C–E · Part 5–7 | Chi tiết đề cung cấp kỳ vọng về cấu trúc theo Part. | Phương án, cờ, phím tắt, marker, Single/Double/Triple Passage, split view, resize, cuộn, bảng và ảnh. |
| F · Quản lý lượt làm | Trạng thái công khai cho biết có theo dõi việc luyện. | Đồng hồ, lưu và khôi phục, rời phòng thi, cảnh báo còn câu trống, nộp và timeout. |
| G · Kết quả và chữa | Hồ sơ cũ ghi nhận mô tả điểm sau nộp, giải thích/bản dịch và nút luyện lại câu sai trên thẻ. | Số đúng/sai/trống, điểm theo Part, giải thích phương án sai, dẫn chứng, tra từ và hành vi lưu/luyện lại. |
| H · Quản lý học tập | Có điểm vào lịch sử và tiến độ. | Dashboard riêng tư, lọc lịch sử, mục tiêu, Analytics theo Part và gợi ý luyện. |

[Bằng chứng kho đề và cấu hình](../02.1-test-library-and-exam-engine/01_WEBSITE_COMPARISON.md) · [Bằng chứng công khai về chấm và chữa](../02.3-scoring-and-review/01_WEBSITE_COMPARISON.md) · [Bằng chứng lịch sử](../02.4-history-analytics/01_HISTORY_REQUIREMENTS.md)

Hai ý tưởng có thể đánh giá từ giao diện công khai là cấu trúc đề có thể quét nhanh trước khi bắt đầu và lối vào hoạt động gần nhất đặt cùng ngữ cảnh của đề. Các biểu tượng phụ dày trên mỗi thẻ là điểm cần cân nhắc về khả năng tìm thấy tác vụ chính và thao tác trên mobile. Mức độ hữu ích thực tế chưa được đo trên tài khoản.

## Bằng chứng bổ sung

Nếu chủ tài khoản có ghi chú được phép chia sẻ, ưu tiên mô tả từng thao tác bằng lời của mình, loại phiên và màn hình desktop/mobile. Ảnh, nếu được phép, chỉ giữ vùng điều khiển đã che thông tin tài khoản, điểm cá nhân, nội dung đề, giải thích, ảnh và tài nguyên được bảo vệ. Dùng lượt đã có sẵn để mô tả nút tiếp tục hoặc màn hình chữa.
