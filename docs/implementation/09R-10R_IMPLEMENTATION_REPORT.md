# TASK 09R–10R — Nộp bài, chấm điểm và chữa đề Reading

## Phạm vi đã triển khai

| Module | Hành vi |
| --- | --- |
| Submission | Hộp thoại kiểm tổng số, số đã làm, bỏ trống, đánh dấu, thời gian còn lại và trạng thái lưu. Tab giữ lease gửi nốt batch, chờ ACK rồi nộp bằng revision đã xác nhận. Mất mạng hoặc xung đột giữ nguyên bản nháp để người dùng xử lý. |
| Deadline và hàng đợi | Cùng khóa hàng phiên được dùng bởi autosave, nộp tay và timeout. Máy chủ xét hạn sau khi khóa. Worker 08R quét phiên quá hạn, ghi snapshot logic và chấm cả lượt đã đóng trình duyệt. Cửa sổ đang mở chuyển sang trạng thái chấm/kết quả và báo nếu thiết bị còn thay đổi chưa xác nhận. |
| Scoring | SQL chấm theo manifest và key của version đã ghim. Correct, incorrect và unanswered cộng đúng tổng. Accuracy dùng tổng số câu. Full, Practice, Mini và wrong retry đi qua cùng phép chấm. Thời lượng dùng active segments, với bài timeout giới hạn tới deadline. |
| Result | Trang kết quả hiện điểm thô, tỷ lệ, thời lượng, kết quả theo Part, cờ và đường dẫn theo câu. Có trạng thái chờ chấm, đang chấm và chấm thất bại. Làm lại tạo phiên mới cùng version và cấu hình của lượt gốc. |
| Review | DTO riêng chỉ cấp cho chủ kết quả đã hoàn thành. Dùng cùng renderer structured blocks cho Part 5–7. Part 6 hiển thị passage gốc hoặc điền đáp án đã được phép xem, chỉ ra chỗ trống của câu đang chữa. Part 7 có vùng đọc/câu hỏi cuộn riêng trên desktop, điều hướng trên mobile, hỗ trợ 1–3 văn bản, bảng và block ảnh bảo vệ theo phiên. |
| Enrichment | Lời giải, ngữ pháp, dịch và từ vựng đọc từ PostgreSQL. Có bản dịch từng câu, lựa chọn, lời giải và passage khi dữ liệu có. Review giữ cache bộ dữ liệu theo nhóm, lọc theo trạng thái/cờ/Part và bấm đến dẫn chứng. Unicode NFC với khoảng code point `[start,end)`. Tham chiếu sai version, sai block, vượt biên hoặc đang chờ xác minh ghi nhận bằng ID kỹ thuật và hiển thị thông báo. |
| Ôn tập | Ghi câu sai cho tài khoản theo actor + version + question trong cùng transaction chấm. Bỏ trống ở `question_results`. Luyện lại lấy các câu sai của kết quả gốc, giữ ngữ cảnh passage và có manifest riêng. Guest sử dụng xem kết quả, chữa và làm lại đề. Review trả ID từ vựng theo version để nối với `user_vocabulary` ở 11R. |

## Dữ liệu, API và phục hồi

- [Migration Scoring](../../supabase/migrations/20261210100000_reading_scoring.sql) dùng khóa chính của `exam_submissions` và `exam_results`, idempotency theo actor/phiên, lease có token và phép ghi kết quả/lượt/câu sai trong một transaction. Fast path dùng cùng cơ chế claim với worker. Job lỗi rollback kết quả và backoff, lease quá hạn có thể claim lại. Sau 5 lần thử tự động, chủ lượt có thể yêu cầu chấm lại cùng snapshot.
- [Migration Review](../../supabase/migrations/20261210100500_reading_review.sql) bổ sung projection owner-only, repeat và các trường enrichment tuỳ chọn. Dữ liệu đã nhập tiếp tục dùng được. App role gọi function có kiểm tra quyền. Worker role chỉ được gọi function hàng đợi. Dùng bảng và versioning hiện có.
- Quy đổi tách từ bảng `conversion_*`, chỉ áp dụng Full Reading có 100 câu với version được duyệt vào lúc khóa. Kiểm đủ 101 mốc và thứ tự điểm đơn điệu. Ưu tiên đề → bộ đề → bảng mặc định đã duyệt. Kết quả giữ ID version, nguồn và điểm đã tính. Bảng đã duyệt chỉ có thể retire. Không có bảng thật được cấu hình trong phạm vi này.
- [OpenAPI](../../contracts/openapi.yaml) mô tả submit, poll submission/scoring, result, parts, questions, review theo cửa sổ nhóm, explanation và repeat. [HTTP handlers](../../src/features/reading/http.ts) kiểm CSRF/shape và dùng response riêng tư. [Review controller](../../src/features/reading/review-controller.tsx) dùng renderer [StructuredContent](../../src/features/reading/structured-content.tsx).

## Nghiệm thu và phụ thuộc

Xem số đo, kiểm bảo mật, ảnh thực tế và ca còn chờ trong [báo cáo kiểm thử](09R-10R_TEST_REPORT.md). Trước khi đóng nghiệm thu, cần chạy luồng Learner đăng nhập bằng Supabase local và xác nhận bằng chứng Auth/Storage còn thiếu. Analytics, giao diện sổ câu sai, lưu từ vựng và tính năng học tập tiếp theo thuộc 11R khi PO mở giai đoạn.
