# Đề xuất ưu tiên Reading sau khi đối chiếu ba website — 20/12/2026

Đối chiếu trang công khai ngày 20/12 với [ma trận CR10](CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md) và [kiểm định CR10.2](CR10.2-rendering-architecture/01_WEBSITE_RENDERING_AUDIT.md). Các quan sát trong tài khoản thuộc lần kiểm định trước. Phạm vi lần này gồm luồng học, chữa bài và ôn tập.

| Website | Bằng chứng | Đề xuất cho TOEIC Practice |
| --- | --- | --- |
| Đậu English | Hướng dẫn mô tả chữa theo nguyên nhân sai, lưu từ gặp khi làm bài và ôn từ trong ngữ cảnh theo đề/Part. [Chữa đề](https://dauenglish.com/tai-lieu-toeic/cach-chua-de-toeic) · [Học từ vựng](https://dauenglish.com/tai-lieu-toeic/quy-trinh-hoc-tu-vung-toeic) | Trong Review, cho người học ghi nhanh lý do sai và dùng liên kết nguồn đã có để quay lại ngữ cảnh khi ôn từ. |
| ByeTOEIC | Trang Reading công khai có bài đọc ngắn, tìm kiếm, lọc cấp độ và lối vào theo từng bài. [Luyện đọc](https://byetoeic.com/reading) | Khi có đủ metadata đã biên soạn, cho luyện một nhóm Part 6 hoặc một cụm tài liệu Part 7 theo lỗi hoặc dạng bài. |
| ProTOEIC | Trang giới thiệu công bố việc hẹn ôn câu sai và câu đã lưu bằng FSRS. Trang Reading công khai mô tả chọn đề hoặc từng Part 5–7. [Giới thiệu](https://protoeic.com/) · [Reading](https://protoeic.com/reading) | Thử một lịch ôn đơn giản cho câu sai, rồi dùng dữ liệu sử dụng để quyết định có cần FSRS. Cách lên lịch trong tài khoản ProTOEIC chưa được kiểm thử lại trong đợt này. |

## Hiện trạng dự án

- Dashboard đã có mục tiêu Reading, số câu sai cần ôn, thống kê theo Part và gợi ý. Sổ câu sai hỗ trợ luyện lại và sắp theo tần suất. Giỏ từ hỗ trợ lọc đến hạn, theo đề và Part. [Dashboard](../src/app/dashboard/page.tsx) · [Sổ câu sai](../src/features/learning/model.ts) · [Giỏ từ](../src/features/dictionary/vocabulary-basket.tsx)
- Review đã có lọc câu sai/bỏ trống, lưu từ và dẫn chứng Part 7. Mã nguồn mới đã có thay đổi thao tác tra từ và bỏ tự tô từ đã lưu. Các trang Dashboard, Sổ câu sai và Giỏ từ trên cổng 3000 trả 200. Nhật ký ngày 19/12 ghi nhận bản mới từng build nhưng khởi động lại bị chặn. Phiên này chưa xác nhận phiên bản source đang được cổng 3000 phục vụ. [Tiến độ](../docs/07_PROJECT_PROGRESS.md)

## Thứ tự đề xuất

1. Xác minh và chạy đúng bản Reading mới nhất khi triển khai đợt kế tiếp. Kiểm tra một lượt Review Part 7 trên desktop và điện thoại thật, gồm nhấn giữ để chọn chữ, tra, lưu theo đề/Part và mở lại mục từ.
2. Đặt **Ôn hôm nay** ở đầu Dashboard, dùng hai lối vào hiện có cho câu sai và từ đến hạn. Từ Kết quả, mở thẳng Review đã lọc sai/bỏ trống và cho bắt đầu lượt ôn ngắn. Đề xuất bắt đầu với tối đa 5 câu và 5 từ. Lượt ôn câu có thể chọn 5 câu, còn Part 6–7 giữ đủ ngữ cảnh nhóm tương ứng. Chỉ bổ sung lịch câu sai đơn giản nếu cần mốc hẹn trong bản thử.
3. Thêm thẻ lý do sai do người học tự chọn trong Review. Các lựa chọn ban đầu có thể là từ vựng, ngữ pháp, bỏ sót dẫn chứng, bẫy diễn đạt lại và thiếu thời gian. Sau khi có dữ liệu, dùng lỗi lặp để đề xuất một buổi luyện ngắn theo đúng Part hoặc dạng bài. Chỉ triển khai lọc cấp độ khi có metadata đáng tin cậy.

Tiêu chí bản thử là mở lượt ôn từ Dashboard trong một thao tác, sau khi nộp có thể đến đúng nhóm sai/bỏ trống và vẫn truy được ngữ cảnh nguồn khi ôn. Theo dõi trong hai tuần số lượt ôn hoàn tất, tỷ lệ đúng ở lần làm lại và số câu tiếp tục sai. Mốc thời gian và kích thước lượt ôn là giả định để thử. Đây là đề xuất cho PO, chưa phải thay đổi phạm vi được duyệt.
