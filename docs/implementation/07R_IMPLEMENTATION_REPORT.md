# TASK 07R — Production UI & Reading Test Engine

Kho đề và phòng thi production chạy trên dữ liệu PostgreSQL. Luồng Guest đã nghiệm thu qua Chromium. TASK 07R còn chờ xác minh lượt Learner đăng nhập bằng Supabase và ảnh qua Storage local.

## Bàn giao theo lát cắt

| Lát cắt | Thành phần đã triển khai |
| --- | --- |
| A · Design system và shell | Giữ token cobalt, nền giấy và serif của 04R. Dùng lại button, input, select, checkbox, radio, tabs, badge, tooltip, toast, card, skeleton và dialog. Header dùng menu tài khoản có trạng thái đăng nhập và menu trên màn nhỏ. Các tính năng học tập chưa có hiển thị là đang chuẩn bị. |
| B · Homepage và catalog | `/`, `/reading` và `/reading/[id]` lấy metadata Published từ PostgreSQL. Có danh sách bộ đề, search theo tên, lọc Part/loại/bộ đề, sort và cursor. Cấu hình lấy số câu, Part, phiên bản và preset từ database. |
| C · Session | `20261209231000_reading_exam.sql` thêm projection và các thao tác phiên giới hạn quyền. Phiên ghim test version, mode, manifest theo vị trí, giờ bắt đầu và deadline. Guest dùng cookie HttpOnly và digest HMAC. Learner dùng identity hiện có. |
| D–F · Part 5–7 | Một controller điều phối câu độc lập hay nhóm đọc. Part 6 highlight marker của câu đang xem. Part 7 giữ thứ tự Single/Double/Triple, passage panel và cuộn độc lập trên desktop, điều hướng đoạn văn trên mobile. Renderer text/table/image/blank dùng chung với Admin Preview. |
| G · Tương tác | Chọn, đổi, bỏ đáp án, cờ độc lập, phím A–D/F/[ ], điều hướng câu/Part, tiến độ và drawer navigator tối đa 100 câu. Client cập nhật lựa chọn và phân biệt thao tác đang ghi với ACK của PostgreSQL. |
| H · Kiểm chứng | Import Workshop DEMO qua cùng use case 06R.2. Test trình duyệt xác minh đề tự xuất hiện, mở được phiên và hiển thị nội dung. [Báo cáo kiểm thử](07R_TEST_REPORT.md) |

## Hợp đồng và giới hạn bàn giao

- `src/features/reading` chứa hợp đồng mode/manifest, truy vấn catalog, API session, controller và renderer. `/api/v1/exam-sessions` đọc và ghi theo chủ phiên. Tải nhóm hiện hành và làm ấm tối đa hai nhóm kề. Nội dung phiên luôn lấy bản ghim, kể cả khi version đó đã Archived.
- Full Reading dùng 100 câu trong 75 phút. Practice chọn một hoặc nhiều Part, không giới hạn hoặc chọn mốc 15/30/45/60/90/120 phút. Mini Reading lấy nhóm và thời lượng từ preset Published. Trạng thái khóa khi hết hạn được kiểm ở database. Nộp bài, tự nộp, đồng bộ đa tab, chấm điểm và review nằm ở các task tiếp theo.
- HTTP, phép đọc media theo manifest và quyền mở đề theo access tier được kiểm ở server. Renderer dùng văn bản React đã escape và chỉ nhận ảnh qua route nội bộ đúng phạm vi.
- Ứng dụng giữ nguyên Supabase Auth và Storage. PostgreSQL native 17.7 dùng để xác minh SQL và luồng Guest. Docker/Podman chưa sẵn sàng trên máy, nên chưa chạy ca Learner và ảnh thực tế trên stack Supabase. Chờ nghiệm thu 07R và chỉ thị PO trước khi mở giai đoạn sau.

[Trang chủ](../../artifacts/07R/screenshots/01-home-1366.png) · [Kho đề](../../artifacts/07R/screenshots/02-library-1366.png) · [Phòng thi Part 7](../../artifacts/07R/screenshots/08-part7-triple-1366x768.png) · [Navigator 100 câu](../../artifacts/07R/screenshots/11-full-navigator-390.png)
