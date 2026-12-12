# Kiểm tra cách hiển thị lời giải trên ba website

Ngày kiểm tra: 12/12/2026 (Asia/Saigon). Phạm vi: yêu cầu trực tiếp của PO về lời giải có sẵn; không khảo sát toàn bộ kho nội dung hoặc triển khai sản phẩm.

## Quan sát trực tiếp

Kiểm tra bằng Computer Use trên Chrome, qua các phiên đã đăng nhập sẵn. Chỉ ghi lại hành vi chức năng; không sao chép đề hoặc lời giải vào dự án.

| Website | Thao tác đã kiểm tra | Kết quả quan sát |
| --- | --- | --- |
| [Đậu English](https://dauenglish.com/mock-test) | Mở Luyện tập Test 1, chọn Part 5, bắt đầu và chọn một đáp án. | Phản hồi hiện ngay; có giải thích từng bước, dịch câu, dịch phương án và từ vựng. Không cần thao tác tạo lời giải AI. |
| [ByeTOEIC](https://byetoeic.com/mock-test) | Mở Luyện tập Test 1, chọn Part 5, tiếp tục đến câu chưa kiểm tra, chọn đáp án rồi bấm Kiểm tra. | Hiện bản dịch, giải thích cấu trúc và lý do chọn/loại phương án, cùng từ vựng. Không cần thao tác tạo lời giải AI. |
| [ProTOEIC](https://protoeic.com/mock-test) | Từ dashboard vào Đề thi thử, mở lịch sử của Test 1 năm 2020, mở kết quả có sẵn rồi Xem lại bài thi. | Nhóm Part 6 đầu tiên hiển thị giải thích dưới từng câu khi tải trang xem lại. Có điều khiển Song ngữ và Dẫn chứng; chưa thử bật các điều khiển này. Không cần thao tác tạo lời giải AI. |

Hai website đầu đã ghi nhận thêm một câu trả lời luyện tập trong tài khoản hiện có. ProTOEIC chỉ mở kết quả và bài chữa đã có; không tạo lượt thi mới.

## Kết luận và giới hạn

- **Đã xác nhận:** cả ba cung cấp lời giải trực tiếp trong những luồng đã kiểm tra; người dùng không phải bấm tạo lời giải AI riêng cho các mẫu này.
- **Suy luận phù hợp hành vi:** trải nghiệm giống lời giải được chuẩn bị sẵn theo câu hỏi.
- **Chưa xác nhận:** nội dung được viết thủ công, sinh AI từ trước, lấy từ cache hay sinh ngầm lúc yêu cầu; không quan sát backend hoặc network nên không kết luận cơ chế lưu trữ/tạo nội dung.
- Chưa kiểm toàn bộ đề, mọi Part hoặc luồng thi thử mới trên cả ba trang. Không suy rộng rằng mọi câu đều có lời giải.
- Nhãn AI của tiện ích trình duyệt xuất hiện ngoài ứng dụng; không dùng nhãn đó làm bằng chứng website tự sinh lời giải.

## Giới hạn công cụ

Công cụ đọc web báo lỗi giải mã phản hồi mạng. Browser host không khả dụng nên dùng Chrome qua giao diện Windows. Một thao tác chuyển tab bị timeout; đã khôi phục kết nối và kiểm chứng trang ProTOEIC sau đó. Kết quả trên dựa vào giao diện đọc được trực tiếp, không chỉ dựa vào mô tả quảng cáo.

Hồ sơ audit ngày 09/12/2026 là quan sát lịch sử. Bản này bổ sung bằng chứng hành vi của phiên kiểm tra ngày 12/12/2026, không thay đổi phạm vi triển khai hoặc quyết định stage gate.
