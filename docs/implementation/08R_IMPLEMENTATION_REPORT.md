# TASK 08R — Timer, Session & Auto Save Engine

## Phần triển khai

- **Phiên và deadline.** Migration `20261209235500_reading_session_sync.sql` bổ sung thời điểm lưu và lease ghi trên `exam_sessions`. Phiên giữ nguyên actor, test version và manifest từ 07R. Tạo phiên chuyển thẳng vào `in_progress`; Practice không giới hạn dùng `paused` khi tạm dừng. Phiên hết giờ chuyển `locked` và có bản ghi chờ xử lý trong `exam_submissions`. Kết quả `completed` thuộc luồng chấm tiếp theo.
- **Đồng hồ.** Server cấp deadline và giờ hiện tại; bộ hiển thị dùng mốc server cùng đồng hồ đơn điệu, cộng trừ sai khác theo mẫu request. Tái lấy mốc khi focus, hiện lại tab, kết nối lại và phát hiện lệch. Cảnh báo Full/Mini/Practice có giờ lần lượt ở 5/3/1 phút. Practice không giới hạn đếm thời gian hoạt động và dừng đếm khi pause.
- **Auto Save.** `src/features/reading/session-sync.ts` và `drafts.ts` ghi IndexedDB theo actor/session, rồi đồng bộ batch chỉ chứa trường thay đổi. Debounce 650 ms sau khi ngừng thao tác, có mốc flush tối đa 10 giây khi nhập liên tục. Hàng đợi giữ một batch đang gửi, retry exponential có jitter đến 30 giây và giữ nguyên khóa idempotency cho batch đã chốt. UI phân biệt đang ghi thiết bị, đã lưu trên thiết bị, đang đồng bộ, đã ACK, offline, lỗi hoặc xung đột.
- **Quyền ghi và revision.** Batch được kiểm owner, lease, revision, trạng thái, manifest, option và deadline trong một transaction. Lease server 20 giây, gia hạn khi tab đang hoạt động. Web Locks bảo vệ việc dùng lại ID writer và BroadcastChannel cập nhật quyền giữa các tab. Chuyển quyền do người dùng yêu cầu. Lease có thế hệ riêng để một tab nhận phản hồi trễ không ghi đè draft của tab mới.
- **Recovery.** Kho đề, chi tiết và Dashboard hiển thị các phiên gần đây theo quyền, có thể mở đúng version đã ghim và xem tiến độ đã ACK. Khi revision thay đổi, các trường không chồng lấn được nhập lại vào bản máy chủ. Tranh chấp cùng trường yêu cầu người dùng chọn. Thoát có cảnh báo nếu còn bản nháp chưa đồng bộ. Đăng xuất xóa vùng draft của actor và ngắt tab đang làm.
- **Timeout và handoff.** Đọc phiên và worker nhẹ đều có thể khóa phiên quá hạn. Worker chỉ có quyền quét/khóa, dùng `FOR UPDATE SKIP LOCKED` và chạy local theo yêu cầu. Cùng transaction giữ snapshot theo deadline và tạo tối đa một yêu cầu nộp. UI cho biết đang chờ xử lý; chấm điểm và nộp thủ công thuộc 09R.

## Phạm vi đã xác minh

Tái sử dụng PostgreSQL local và suite Chromium với Guest. Phần Auth Learner qua Supabase, ảnh private và đổi tài khoản end-to-end vẫn cần Docker hoặc Podman. Các chức năng sau đăng nhập của hai website tham khảo tiếp tục mang trạng thái NOT VERIFIED từ 07R-AUDIT. Không có thay đổi phạm vi nghiên cứu trong 08R.

Khi offline, người học tiếp tục với nội dung đã tải. Nếu tải lại trình duyệt trong lúc mất mạng hoàn toàn, trang cần kết nối để tải lại snapshot và nội dung. Draft IndexedDB vẫn giữ phần đã lưu. Bài có thời hạn chỉ tính các đáp án máy chủ đã chấp nhận trước deadline. Điều kiện chuyển 09R là PO duyệt handoff và tiếp nhận các ca Auth còn chờ. [Báo cáo kiểm thử](08R_TEST_REPORT.md)
