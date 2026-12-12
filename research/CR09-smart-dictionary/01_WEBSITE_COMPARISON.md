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
