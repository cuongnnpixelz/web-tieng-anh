# Yêu cầu và nghiệm thu Reading MVP

Áp dụng [FR](02_FUNCTIONAL_REQUIREMENTS.md), [quy tắc nghiệp vụ](04_BUSINESS_RULES.md), [NFR](03_NON_FUNCTIONAL_REQUIREMENTS.md) và [quyền](05_USER_ROLES_AND_PERMISSIONS.md). Mã FR, BR, US và M được giữ ổn định để truy vết. Các ca R-AC dưới đây là yêu cầu nghiệm thu, chưa chạy.

## Chế độ và renderer

| Chế độ | Phạm vi và thời gian | Kết quả |
| --- | --- | --- |
| Full Reading Test | 100 câu, 75 phút, một Section Reading. Không tạm dừng, hết hạn khóa và tự nộp. | Điểm thô, độ chính xác, kết quả theo Part. Điểm Reading ước tính 5–495 khi bảng hợp lệ. |
| Practice | Một hoặc nhiều Part 5–7 có sẵn, giữ thứ tự và trọn ngữ cảnh nhóm. Đếm ngược nếu có giờ hoặc đếm thời gian luyện nếu không giới hạn. | Điểm thô và thống kê trong phạm vi đã chọn. |
| Mini Reading | Preset Admin xuất bản từ dữ liệu, xác định sẵn thời lượng và tập câu theo thứ tự, chọn trọn nhóm. Chính sách thời gian theo Mini Test đã đặc tả. | Điểm thô theo preset. |
| Luyện lại câu sai | Phiên riêng, giữ ngữ cảnh và version gốc. | Kết quả riêng, điểm bài gốc bất biến. |

Part 5 có câu hoàn thành độc lập và bốn lựa chọn. Part 6 có bốn nhóm bốn câu ở Full Reading, một passage dùng chung mỗi nhóm, hỗ trợ điền từ, cụm từ hoặc câu. Part 7 gồm nhóm văn bản đơn/kép/ba, có thể gồm đoạn dài, email, thông báo, quảng cáo, form, bảng và ảnh. Part 6–7 dùng chung renderer ngữ cảnh, có bốn lựa chọn mỗi câu. Bố cục chia đôi trên màn rộng, xếp dọc trên màn nhỏ, chuyển câu có thể dùng bàn phím và giữ điểm đọc của passage khi phù hợp.

## Hợp đồng dữ liệu và quy tắc kết quả

- **Nội dung.** Test Collection → Test → Test Version → Section → Part. Part chứa Question độc lập hoặc Question Group. Group chứa danh sách Passage theo thứ tự và câu dùng chung ngữ cảnh. Passage hỗ trợ nội dung văn bản, bảng và Media Asset. Question gắn Answer Option, Answer Key, Question Explanation, Translation và Evidence Reference; Translation có thể ở cấp câu hoặc passage. Evidence Reference trỏ nội dung theo version để highlight đúng ngữ cảnh.
- **Lần làm.** Exam Session ghim Test Version và cấu hình đã chọn. User Answer gắn phiên/câu, Exam Result và Part Result đọc snapshot đã khóa. Wrong Answer Record và Vocabulary Bookmark giữ nguồn phù hợp. Các quy tắc xác nhận lưu, revision, thời hạn và retry nộp kế thừa BR-02/08–10. Quyền Owner theo [CR-03](PERSONAL_USE_SCOPE.md).
- **Chấm.** Chấm xác định theo key phía máy chủ. Tổng đúng + sai + trống bằng số câu trong phạm vi. Chỉ Full Reading 100 câu mới đủ điều kiện áp dụng bảng Reading đã duyệt. Bảng thiếu hoặc không hợp lệ thì giữ điểm thô và phần trăm. Ghi nguồn, nhãn ước tính và version bảng khi áp dụng. Điểm ước tính không phải điểm chính thức.
- **Chữa và thống kê.** Khi nộp/chấm xong mới mở đáp án và enrichment theo quyền. Hiển thị giải thích từng phương án, ngữ pháp, từ vựng, dịch câu/passage, dẫn chứng và highlight khi dữ liệu hợp lệ. Khuyết từng trường thì hiển thị trạng thái thiếu tương ứng. Dashboard/Analytics có Reading gần nhất, cao nhất, mục tiêu, đúng/sai/trống, độ chính xác, thời gian, Part 5–7 và biểu đồ theo lịch sử. Chuỗi điểm ước tính chỉ chứa Full Reading có quy đổi. Mini, Practice và retry có phạm vi và số liệu riêng.
- **Mở rộng.** Section/Part, cấu hình đề, media và thứ tự hiển thị là dữ liệu. Bổ sung Listening và Audio Asset về sau phải giữ các ID, lời giải, kết quả và version Reading hiện có. 05R đặc tả schema vật lý, API và giới hạn import dựa trên hợp đồng này.

## Nghiệm thu Phase 1

| ID | Luồng | Điều kiện đạt | Truy vết |
| --- | --- | --- | --- |
| R-AC-01 | Bắt đầu luyện | Owner đăng nhập và chọn đề Published. Cấu hình Full Reading, Practice một/nhiều Part có/không giờ và Mini. Kho hiện đề theo quyền, đề vắng và cấu hình sai có phản hồi thích hợp. | FR-01/02/04/05 |
| R-AC-02 | Làm, lưu và tiếp tục | Render Part 5–7 đúng nhóm, bốn lựa chọn, câu, ảnh/bảng và văn bản 1–3 tài liệu. Chuyển câu, đổi đáp án, đánh dấu, kiểm thời gian, reload/mất mạng ngắn rồi khôi phục đúng tiến trình và phiên bản. Thử bàn phím, desktop chia đôi và mobile xếp dọc. | FR-06/07/09/10, NFR-02/04 |
| R-AC-03 | Nộp, điểm và chữa | Xác nhận nộp tay có số câu bỏ trống. Hết giờ khóa và tự nộp. Retry trả cùng kết quả. Đối chiếu vector điểm thô, ca bảng Reading hợp lệ/thiếu/sai, lọc chữa theo Part và trạng thái, highlight dẫn chứng và thiếu enrichment an toàn. | FR-11/12/13, TC-DEMO-02/03 |
| R-AC-04 | Ôn và tiến độ | Luyện lại câu sai tạo phiên riêng, lưu câu/từ, báo lỗi theo quyền. History mở đúng bài đã nộp, Dashboard/Analytics chỉ tổng hợp dữ liệu Reading đúng phạm vi và chế độ, xu hướng 5–495 lấy Full Reading hợp lệ. | FR-03/14–17/24 |
| R-AC-05 | Admin và onboarding | Tạo bộ/đề Draft, nhập câu/passage/key/lời giải, import Excel/JSON, kiểm tra lỗi và cảnh báo, preview, publish rồi làm/nộp/chữa đề mới. Một gói lỗi không ghi dở dang. Bản cập nhật giữ lịch sử cũ. Đề hợp lệ xuất hiện mà không sửa mã nguồn hay triển khai lại. | FR-18–23, TC-E2E-01 |

Bộ [DEMO](10_DEMO_DATA_REQUIREMENTS.md) là dữ liệu nghiệm thu cho 13R. TASK 14R chuẩn bị nội dung do PO có quyền sử dụng theo tiến độ và trước khi mở công khai nội dung thật.
