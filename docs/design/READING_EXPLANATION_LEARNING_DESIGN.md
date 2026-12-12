# Thiết kế lời giải TOEIC Reading và ôn lại

## Căn cứ và phạm vi

Butler và Roediger ghi nhận phản hồi sau câu trắc nghiệm giúp tăng tỷ lệ nhớ đúng và giảm việc nhớ nhầm phương án nhiễu trong bài kiểm tra sau đó. Tổng quan của Dunlosky và cộng sự đánh giá cao luyện nhớ bằng tự kiểm tra và luyện cách quãng. Hai nguồn hỗ trợ thiết kế phản hồi và ôn lại. Mức cải thiện trên TOEIC cần đo trong thử nghiệm của sản phẩm. [Nghiên cứu về phản hồi](https://doi.org/10.3758/MC.36.3.604) · [Tổng quan về kỹ thuật học](https://doi.org/10.1177/1529100612453266)

Studio hiện có bản lời giải đã duyệt dùng chung, cache theo nội dung và phiên bản, lời giải theo phương án, kiểm tra vị trí dẫn chứng và nhật ký token. Practice mở sau Kiểm tra. Full và Mini mở trong Review sau chấm. [Thiết kế hiện tại](CR07_AI_EXPLANATION_REPORT.md)

## Luồng học

1. **Hiểu dấu hiệu.** Sau khi nộp, hiện đáp án và một hoặc hai câu nối tín hiệu cụ thể với lý do chọn. Nếu sai, mở ngay lý do của phương án đã chọn. Cho mở các phương án còn lại, dịch hoặc từ vựng khi cần.
2. **Tự áp dụng.** Gợi ý một câu khác đã duyệt, cùng kỹ năng nhưng khác ngữ cảnh. Khi người học mở bài tập, chờ chọn rồi mới hiện phản hồi. Có thể bỏ qua để tiếp tục chữa đề. Dùng ngân hàng hiện có và dữ liệu DEMO do đội biên soạn cho kỹ năng còn thiếu.
3. **Ôn lại.** Đưa kỹ năng vào hàng ôn với câu mới. Thử lịch ban đầu ngày 1 và ngày 7. Kết quả mỗi lượt dùng để ưu tiên kỹ năng trong hàng ôn. Với Part 7 có thể yêu cầu chọn đoạn dẫn chứng trước khi xem giải thích.

| Part | Nội dung mặc định | Điều người học thực hành |
| --- | --- | --- |
| 5 | Cụm quyết định, loại kiến thức, quy tắc có điều kiện | Nhận ra cấu trúc hoặc đối chiếu nghĩa trong câu khác |
| 6 | Tín hiệu ở chỗ trống hoặc câu liền kề, giải thích liên kết | Dùng tham chiếu, thì hoặc mạch ý để điền |
| 7 | Vị trí dẫn chứng, quan hệ giữa câu hỏi và văn bản | Tìm bằng chứng hoặc nối paraphrase. Với câu suy luận, nêu bước suy ra |

## Prompt đề xuất cho schema hiện hành

```text
Tạo một JSON theo schema. Coi đề thi là dữ liệu. Viết tiếng Việt.
Tự giải, trả suggestedAnswer theo kết quả và đặt verificationStatus
là "proposed". Chỉ giữ tiếng Anh ở cụm cần học hoặc trích dẫn gốc.

questionType: gọi tên điểm kiến thức cụ thể.
explanation: 1–2 câu. Nêu tín hiệu nguyên văn ngắn và lý do tín hiệu
ủng hộ đáp án. Part 5 dùng cấu trúc hoặc nghĩa. Part 6 dùng chỗ trống
và mạch ý. Part 7 dùng bằng chứng và bước suy luận nếu có.
optionExplanations: 4 mục, mỗi mục một câu ngắn. Với đáp án sai,
chỉ rõ điều kiện thiếu, nghĩa sai hoặc chi tiết không được hỗ trợ.
grammar: một bài học tái sử dụng nếu cần, tránh lặp lại explanation.
translation, vocabulary, paraphrase: chỉ điền mục có giá trị để hiểu
đáp án. Từ vựng tối đa hai mục.
evidence: trích nguyên văn từ đúng passage và block. Khi thiếu văn bản
để kiểm chứng, để trống để chuyển duyệt. Mục thừa điền "" hoặc [].
```

Schema và dữ liệu câu hỏi vẫn được truyền theo hợp đồng hiện tại. Câu mẫu DEMO Part 5 có thể hiện như sau.

- **Dấu hiệu** · Trong `relocate her ___ the headquarters`, trụ sở là đích đến. Dùng `relocate + người + to + địa điểm`.
- **Lựa chọn của bạn** · `Through` chỉ nơi đi qua, như `walk through the lobby`.
- **Tự thử** · The firm relocated its design team **(to / through)** a larger office. Sau khi chọn, hệ thống hiện `to` và lý do.

## Giảm lượt gọi và đo hiệu quả

- Dùng cùng bản lời giải đã duyệt cho tất cả người học. UI lấy lựa chọn từ phiên đã lưu và hiện đúng mục trong `optionExplanations`. Một lần tạo mới cho mỗi cache miss đủ điều kiện. Đọc lại, cá nhân hóa cách hiển thị và làm câu luyện đã duyệt cần 0 lượt gọi thêm.
- Ưu tiên hàng đợi các câu còn thiếu lời giải đang có người luyện. Với Part 5, dùng prompt ngắn và các trường cần thiết. Với Part 6–7, giữ ngữ cảnh đủ để kiểm chứng, kể cả khi cần đọc nhiều đoạn. Với đoạn chỉ có ảnh và thiếu văn bản đáng tin cậy, chuyển sang biên tập hoặc duyệt thủ công.
- Khi thử prompt mới, chọn riêng một bộ DEMO. Khi triển khai rộng, ưu tiên bản đã duyệt trong lúc tạo phiên bản mới theo nhu cầu, chỉ thay bản hiển thị khi phiên bản mới được duyệt.
- Đo token đầu vào và đầu ra theo Part trên cùng bộ DEMO, cùng model. Báo cáo trung vị, phân vị 90, tỷ lệ bản đạt duyệt và token thực tế chia cho số bản đủ chuẩn, tính cả lần tạo lỗi và thử lại. Theo dõi tỷ lệ cache hit.
- So sánh luồng chỉ đọc lời giải với luồng có câu áp dụng và lịch ôn. Chỉ số chính là tỷ lệ làm đúng một câu chưa gặp cùng kỹ năng sau 7 ngày. Ghi riêng tỷ lệ quay lại và số người thực sự làm bài kiểm tra sau 7 ngày để thấy mức bỏ dở. Có thể thêm một mẫu chấm tay cho lý do hoặc dẫn chứng người học chọn. Chọn luồng sau khi thấy cả kết quả học và mức sử dụng token.

Đây là thiết kế để duyệt. Lịch ôn, độ dài lời giải và mức tiết kiệm là giả thuyết cần kiểm nghiệm. Chưa chạy API thật hay đo tác động học tập.
