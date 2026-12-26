# CR09 — Quan sát chức năng tra từ

Ngày 12/12/2026, Chrome đang đăng nhập, Chrome DevTools MCP 1.15.0 autoConnect. Chỉ quan sát thao tác UI thông thường, không gọi lại API nội bộ để khai thác dữ liệu. Nhãn VERIFIED chỉ áp dụng mẫu đã quan sát, không bao trùm toàn bộ website.

| Website | VERIFIED trong phiên này | Điểm cần lưu ý |
|---|---|---|
| Đậu TOEIC | Practice Part 5: chọn `reviewed`, popup hiển thị từ gốc `review`, nhãn AI, nghĩa theo câu, US/UK, cụm từ, nghĩa khác, họ từ, mẹo TOEIC; nút Từ/Cụm/Câu, flashcard và giỏ theo đề/Part. Tra lại sau đóng vẫn phát sinh request. | Nhãn AI không xác minh được provider. Chưa thử lưu vào tài khoản hoặc tiêu credits. |
| ByeTOEIC | Practice Part 5: `promptly` có IPA, CEFR, nghĩa theo câu, nghĩa khác, collocations, synonyms/antonyms, họ từ, từ dễ nhầm và mẹo TOEIC. Có bộ từ tùy chọn, thêm/sửa. `technical support` không có nghĩa sẵn và có nút Tra bằng AI. | UI ghi gói hiện tại có 100 lượt AI/ngày, mỗi lần bấm dùng một lượt. Không kích hoạt tác vụ tiêu credits. Phát âm tải audio CDN. |
| ProTOEIC | Review Part 6: `equipment` có dữ liệu LOCAL. `booking` không có LOCAL và dùng Google. Popup có tab Nghĩa/Cụm từ/Ví dụ/Đồng nghĩa/Họ từ, nghĩa cá nhân và học phần. Có điều khiển highlight nhiều màu. | Tab Cụm từ của mẫu equipment rỗng. Nghĩa booking hiển thị không tự nhiên; không dùng chất lượng mẫu này để suy rộng toàn hệ thống. |

Nguồn: [Đậu TOEIC](https://dauenglish.com/mock-test), [ByeTOEIC](https://byetoeic.com/mock-test), [ProTOEIC](https://protoeic.com/mock-test). Bằng chứng kỹ thuật tại `network-sanitized.json` và báo cáo 02. Ảnh popup tại `screenshots/`; chỉ chụp vùng từ điển để tránh thông tin tài khoản và nội dung đề.

## Phạm vi chưa xác minh

Tập mẫu thực dùng: reviewed, promptly, technical support, equipment, booking; không cố tìm đủ mọi từ trong brief nếu không có ở đoạn đang mở. Charge/in charge of/submit an application, từ hiếm, nhiều ngữ cảnh khác nhau, selection xuyên bảng, transcript, toàn bộ Practice/Mock/Review và thao tác mobile chạm thật: UNKNOWN. Thử viewport 390px trên ProTOEIC làm tải lại giao diện, trang không tràn ngang nhưng popup cũ bị đóng; không coi là kiểm chứng popup mobile. Không đo độ chính xác từ điển bằng vài mẫu.

## Hướng thiết kế rút ra

Ưu tiên nghĩa theo ngữ cảnh và nguồn dữ liệu rõ ràng; popup không chiếm toàn trang ở desktop, có tab và màn hình nhỏ cuộn được. Lưu từ tùy ý, chọn bộ từ, phát âm có trạng thái khi thiếu giọng đọc. Không sao chép nội dung từ điển, câu hỏi hoặc phong cách thương hiệu của đối thủ. Tính năng Listening chờ giai đoạn được mở.

## Đối chiếu trực tiếp trên Chrome — 20/12/2026

Đã thử bấm đúp một từ, bôi một cụm rồi bấm Tra, và quan sát nút lưu trong Practice Part 5 của cả hai web. Mỗi web dùng một mẫu từ và một mẫu cụm khác nhau.

- **ByeTOEIC** hiển thị ngay nghĩa tiếng Việt trong câu, kèm Anh–Việt, phiên âm, US/UK và CEFR trong mẫu từ. Hàng chọn bộ từ, Sửa và Thêm nằm ở chân popup. Mẫu cụm cần bấm thêm Tra bằng AI để lấy nghĩa.
- **Đậu TOEIC** mở flashcard ở mặt tiếng Anh trong mẫu từ và cụm. Đã bấm lật thẻ từ để xem nghĩa tiếng Việt. Nút thêm thẻ nằm trong thẻ và đích lưu hiển thị theo đề/Test/Part. Mẫu cụm tải được kết quả ngay sau khi bấm Tra.
- ByeTOEIC thuận tiện hơn khi cần đọc nhanh nghĩa tiếng Việt. Đậu TOEIC thuận tiện hơn khi muốn tự nhớ nghĩa và gom thẻ theo bài. Chưa gửi thao tác lưu thật, chạy lượt AI tính hạn mức hoặc thử trên điện thoại. Các mẫu khác nhau không đủ để so sánh độ phủ từ điển.

## Thiết kế lại popup TOEIC Practice — 20/12/2026

- Dùng REA 6.7.0 qua CDP để quan sát trang hướng dẫn từ vựng công khai của Đậu TOEIC và kho đề công khai của ByeTOEIC. Chrome DevTools xác nhận lại hướng dẫn thao tác của Đậu TOEIC. Đánh giá nội dung popup của cả hai web dựa trên phiên Practice đã thử trực tiếp ở mục trên.
- Bản TOEIC Practice đưa nghĩa theo ngữ cảnh lên đầu, giữ bộ chọn giỏ và nút lưu trong hàng chân popup, đồng thời ghi nguồn đề và Part ngay phía trên. Chọn một nghĩa khác để dùng khi lưu hoặc bấm lại để trở về nghĩa chính. Các nút này dùng dữ liệu và quy trình của dự án.
- Chrome DevTools xác nhận mở popup desktop trong Practice DEMO. 13 ca Chromium kiểm tra tra từ, chọn nghĩa lưu, thanh lưu trên màn hình 390 px, giỏ từ, tô sáng, Review, lỗi dịch vụ và quy tắc trong thi thử. Dữ liệu kiểm thử dùng AI mô phỏng.

## Luồng popup theo ByeTOEIC — 20/12/2026

- REA quan sát kho đề công khai qua CDP. Phiên riêng hiện yêu cầu đăng nhập, nên đối chiếu nội dung popup với mẫu Practice CR09 đã quan sát trong phiên có quyền truy cập. Nút **Sửa** trên ByeTOEIC được quan sát trong mẫu trước, còn thao tác sửa và lưu được kiểm thử trên DEMO của TOEIC Practice. Quy trình đo dùng [hướng dẫn Chrome DevTools](../environment/04_CHROME_DEVTOOLS_TEST.md).
- Bản triển khai dùng một vùng cuộn theo thứ tự nghĩa trong câu, nghĩa khác, cụm từ, đồng nghĩa/trái nghĩa, họ từ, từ dễ nhầm, mẹo TOEIC và ví dụ. Hàng chọn bộ, Sửa, Thêm luôn hiển thị. Part đứng trước tên đề để vẫn đọc được khi tên đề dài trên màn hình nhỏ.
- Lần tra đầu đọc dữ liệu cục bộ và cache. Nút **Tra bằng AI** hiện khi không có kết quả. Chỉ thao tác bấm nút mới gửi yêu cầu tạo nghĩa. Có thể chọn nghĩa khác hoặc tự nhập nghĩa trước khi thêm vào giỏ. Khi thêm trùng, giỏ ghi nhận bộ từ và nguồn mới theo cơ chế lưu hiện có. Nghĩa đã lưu có thể chỉnh trong Giỏ từ vựng.
