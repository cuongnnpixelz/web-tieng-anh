# TASK 11R — Dashboard, lịch sử, thống kê và sổ ôn tập

Dashboard đọc dữ liệu của tài khoản hiện tại. Mục tổng quan hiển thị điểm Reading gần nhất/cao nhất khi có quy đổi, mục tiêu, số lượt, số câu và thời gian theo phiên. Có lối vào kho theo Part, phiên đang làm dở, kết quả gần đây và nội dung vừa lưu. Mục tiêu tiếp tục dùng API hồ sơ với thang 5–495, bước 5.

Lịch sử dùng cursor theo thời điểm bắt đầu và ID phiên. Bộ lọc hỗ trợ tên đề, khoảng ngày, bộ đề, chế độ, Part và trạng thái. Kết quả và Review mở theo phiên gốc. Tiếp tục dùng lại phiên đó. Làm lại dùng manifest và phiên bản đã ghim, tạo lượt mới.

Analytics tính ở PostgreSQL từ kết quả đã hoàn thành. Có lọc chế độ và khoảng ngày, nhóm ngày/tuần/tháng theo múi giờ Việt Nam, dữ liệu hoạt động và biểu đồ Reading ước tính, độ chính xác chung và từng Part. Bảng hoạt động hiện tối đa 12 kỳ gần nhất và biểu đồ tối đa 24 kỳ có dữ liệu. Tổng hợp bao phủ toàn bộ khoảng được chọn. Biểu đồ cần ít nhất hai kỳ có dữ liệu. So sánh các kỳ đã kết thúc cần ít nhất 15 câu ở mỗi kỳ. Thời gian sử dụng `exam_results.duration_ms` đã chốt theo phiên.

| Chỉ số | Cách tính |
| --- | --- |
| Lượt hoàn thành, câu trong phạm vi | Số kết quả đã chốt và tổng số câu trong manifest tương ứng |
| Đã trả lời | Tổng số câu đúng và sai |
| Độ chính xác có trọng số | 100 × tổng đúng / tổng câu trong phạm vi |
| Trung bình theo lượt | Trung bình các tỷ lệ đúng / tổng của từng lượt |
| Điểm Reading | Điểm ước tính đã lưu ở kết quả Full Reading đủ điều kiện |
| Số liệu mặc định | Full Reading, Mini và Practice. Chọn chế độ Luyện lại câu sai để xem số liệu ôn tập |

Sổ câu sai giữ bản ghi theo actor, version và câu từ 09R–10R. Lần sai đầu/cuối và lựa chọn được truy từ kết quả gốc. Trạng thái ôn lấy từ lượt luyện gần nhất. Một lượt đúng ghi “Đã trả lời đúng”. Có thể luyện theo bộ lọc hoặc chọn câu trong từng phiên bản. Phiên luyện sử dụng engine hiện có, giữ passage và chỉ tính câu trong manifest. Mỗi phiên luyện dùng một version. Câu hỏi đã lưu và từ vựng được lưu chủ động từ Review. Sổ từ có ghi chú riêng, đánh dấu đã học, lọc và nguồn ngữ cảnh từ phiên gốc.

Gợi ý dùng quy tắc theo dữ liệu. Chưa có bài thì đề xuất một lượt đầu tiên. Part dưới 60% chỉ được ưu tiên khi có ít nhất 15 câu. Quy tắc cũng xét câu sai nhiều lần, số câu cần ôn, hoạt động Full Reading và khoảng cách đến mục tiêu đã có điểm ước tính.

## Điểm vào kỹ thuật

- [Migration 11R](../../supabase/migrations/20261210110000_reading_learning.sql) tái sử dụng bảng hiện có, bổ sung nguồn bookmark và thời điểm đã học. Hai index hỗ trợ truy lịch sử sai và phiên luyện lại theo version/câu.
- [Learning components](../../src/features/learning/components.tsx) và [Dashboard](../../src/app/dashboard/page.tsx) dùng hệ thống giao diện Reading. [Review](../../src/features/reading/review-controller.tsx) lưu bằng API hiện có, với kiểm tra kết quả và câu thuộc manifest.
- [OpenAPI](../../contracts/openapi.yaml) ghi các operation history, dashboard, progress, parts, recommendations, notebook và tạo practice. Mutation dùng CSRF. Tạo practice dùng idempotency key.
- Trạng thái nghiệm thu và số đo ở [báo cáo kiểm thử](11R_TEST_REPORT.md). E2E Supabase Auth/Storage local còn phụ thuộc runtime container. TASK 12R chờ PO.
