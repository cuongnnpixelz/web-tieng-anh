# Ma trận đối chiếu chức năng Reading Part 5–7

**Cách đọc bằng chứng.** Cột website tham khảo chỉ dùng dấu hiệu công khai từ TASK 02, ghi là **Công khai cũ**, hoặc **NV** cho **NOT VERIFIED** trong tài khoản. Dấu hiệu công khai về nút hay mô tả không xác nhận chức năng thực tế. Các trạng thái trong cột TOEIC-PRACTICE dựa trên mã hiện tại, test trực tiếp của audit hoặc suite 07R đã ghi nhận. **PLANNED** là hạng mục đã có trong roadmap. Mức P0–P2 bên dưới là đề xuất trong phạm vi Reading.

## A–B · Kho đề và cấu hình

| Feature | Đậu English | ByeTOEIC | TOEIC-PRACTICE | Khoảng thiếu | Ưu tiên | Task xử lý |
| --- | --- | --- | --- | --- | --- | --- |
| Nhóm bộ đề, thẻ đề, metadata và cấu trúc Part | Công khai cũ: bộ đề, thẻ nhiều hành động, bảng cấu trúc | Công khai cũ: nhóm danh mục, breadcrumb, thẻ gọn | **IMPLEMENTED** · Catalog, thẻ đề và chi tiết từ bản Published | Giữ metadata và hành động chính nổi bật | P2 | 13R · kiểm hồi quy |
| Tìm, lọc, sắp xếp và phân trang | Công khai cũ: chuyển bộ đề; NV về bộ lọc cá nhân | Công khai cũ: lọc nhóm; NV về tìm/lọc riêng tư | **PARTIAL** · Tìm theo tên, lọc bộ/loại/Part, sort theo ngày và cursor | Thiếu lọc trạng thái và độ khó có nguồn dữ liệu; đánh giá thứ tự ưu tiên theo lượt | P1 | 08R · trạng thái; 12R · xem xét độ khó |
| Bài đang dở và tiếp tục từ kho/chi tiết | Công khai cũ: nhãn trạng thái và lối vào lịch sử | Công khai cũ: nhãn chưa luyện | **PARTIAL** · Reload đúng URL có thể nạp phiên và trạng thái đã lưu | Thiếu điểm vào tìm lại phiên, xử lý phiên hết hạn và ưu tiên đúng chủ sở hữu | P0 | 08R |
| Full Reading | Công khai cũ: nút Thi thử; NV phiên Reading riêng | Công khai cũ: chế độ luyện thi; NV phiên Reading riêng | **IMPLEMENTED** · 100 câu, 75 phút và manifest từ server | Giữ quy tắc cấu trúc 30/16/54 khi xuất bản phiên bản mới | P2 | 13R · kiểm hồi quy |
| Practice một/nhiều Part, có giờ/không giờ | Công khai cũ: nút Luyện tập; NV các thiết lập thực tế | Công khai cũ: bộ chọn Part và giờ tự đặt ở luyện thi | **IMPLEMENTED** · Part khả dụng, tùy chọn không giờ và thời lượng server chấp nhận | Giờ tự đặt ngoài mốc hiện tại là lựa chọn sản phẩm cần PO quyết định theo OD-02 | P2 | 08R · nếu PO duyệt |
| Mini Reading có preset | NV | NV | **IMPLEMENTED** · Tập câu và thời lượng từ preset Published | Giữ trọn nhóm và quyền nhìn thấy version | P2 | 13R · kiểm hồi quy |

## C–E · Trải nghiệm làm Part 5–7

| Feature | Đậu English | ByeTOEIC | TOEIC-PRACTICE | Khoảng thiếu | Ưu tiên | Task xử lý |
| --- | --- | --- | --- | --- | --- | --- |
| Part 5, bốn phương án, đổi/bỏ và chuyển câu | NV | NV | **IMPLEMENTED** · Câu độc lập, chọn/đổi/bỏ và điều hướng một engine | Bổ sung kiểm cho nội dung dài và bàn phím chuyên biệt | P1 | 07R bổ sung, 13R |
| Part 6, nhóm, marker và giữ vị trí cuộn | NV | NV | **IMPLEMENTED** · Highlight marker đang làm và giữ panel trong nhóm | Kiểm nhảy xa trên đoạn dài và focus khi dùng reader | P1 | 13R |
| Part 7 Single, Double, Triple và đối chiếu | NV | NV | **IMPLEMENTED** · Các văn bản xếp theo thứ tự, nút nhảy, panel cuộn độc lập trên desktop | Đo thao tác khi quay lại nhóm dài để quyết định có giữ vị trí đã đọc theo nhóm | P2 | 07R bổ sung hoặc 13R |
| Kéo chỉnh chiều rộng split view | NV | NV | **NOT REQUIRED** · Tỷ lệ theo breakpoint đáp ứng handoff hiện tại | Chỉ xem xét nếu khảo sát cho thấy tốn công khi đối chiếu văn bản dài | P2 | 13R · khảo sát |
| Bảng dài và ảnh trong passage | NV | NV | **PARTIAL** · Bảng cuộn đã thử; quyền phiên/media có test SQL; ảnh thật còn chờ Storage | Chạy đủ ca tải ảnh hợp lệ, fallback và từ chối ảnh ngoài manifest trên Supabase | P0 | 07R nghiệm thu, 13R |
| Responsive, tiếng đọc, touch và phím tắt | NV | NV | **NEEDS IMPROVEMENT** · Năm viewport, dialog và nút ≥44 px đã thử | Phím ký tự đơn chưa có chế độ giới hạn/tắt; cần đánh dấu ngôn ngữ và kiểm với screen reader | P1 | 07R bổ sung, 13R |

## F · Phiên, lưu và nộp

| Feature | Đậu English | ByeTOEIC | TOEIC-PRACTICE | Khoảng thiếu | Ưu tiên | Task xử lý |
| --- | --- | --- | --- | --- | --- | --- |
| Phiên ghim version, sở hữu phiên và quyền ảnh | NV | NV | **IMPLEMENTED** ở code/SQL và luồng Guest; **NOT VERIFIED** cho E2E Learner qua Supabase | Hoàn tất ca đăng nhập, phân quyền, ảnh private và giữ phiên khi publish mới | P0 | 07R nghiệm thu, 13R |
| Đồng hồ, tiến độ và cảnh báo | NV | Công khai cũ: biết cấu hình giờ trước khi vào; NV đồng hồ live | **PARTIAL** · Deadline, số câu đã trả lời và chặn ghi quá hạn | Đồng bộ lại đồng hồ sau background/reload, cảnh báo theo mốc và pause/resume untimed | P0 | 08R |
| Lưu, khôi phục và làm lại | NV | NV | **PARTIAL** · Lưu trực tiếp, ACK và reload với URL cũ | Draft offline, reconcile revision, một tab ghi, tìm lại phiên và tách lượt làm lại | P0 | 08R |
| Thoát an toàn | NV | NV | **NEEDS IMPROVEMENT** · Chờ queue rồi chuyển trang, kể cả khi write thất bại | Giữ cảnh báo chưa xác nhận hoặc giữ draft trước khi rời phòng thi | P0 | 08R |
| Nộp, cảnh báo bỏ trống, và xử lý timeout | Công khai cũ: mô tả có điểm sau nộp; NV hành vi | Công khai cũ: mô tả chấm tự động; NV hành vi | **PLANNED** · Nút nộp vô hiệu hóa; có chặn ghi theo deadline | Xác nhận câu trống, snapshot, một lần nộp logic, timeout và ACK kéo dài | P0 | 08R → 09R |

## G–H · Kết quả, chữa và quản lý học tập

| Feature | Đậu English | ByeTOEIC | TOEIC-PRACTICE | Khoảng thiếu | Ưu tiên | Task xử lý |
| --- | --- | --- | --- | --- | --- | --- |
| Điểm thô, đúng/sai/trống, thời gian và phân tích từng Part | Công khai cũ: lối vào điểm; NV kết quả | Công khai cũ: tuyên bố chấm; NV kết quả | **PLANNED** · Schema kết quả có sẵn | Scoring server, lưu kết quả, breakdown và màn hình kết quả | P0 | 09R |
| Quy đổi Reading hợp lệ | NV | NV | **PLANNED** · Có schema bảng version | 5–495 ước tính chỉ khi Full Reading có bảng hợp lệ; fallback điểm thô | P1 | 09R |
| Review, lời giải, phương án sai, dịch và dẫn chứng | Công khai cũ: mô tả có giải thích/dịch | Công khai cũ: mô tả giải thích trong Practice | **PARTIAL** · Đường nhập và dữ liệu có; UI/API theo kết quả chưa có | Mở sau Completed theo owner, tái dùng renderer, fallback thiếu mục và kiểm offset dẫn chứng | P0 | 10R |
| Lưu câu, tra từ và luyện lại câu sai | Công khai cũ: lối vào từ vựng, ghi chú và luyện lại | Công khai cũ: dấu hiệu khu từ vựng riêng | **PLANNED** · Schema có sẵn một phần | Sổ sai/từ, nút lưu trong Review và lượt retry giữ ngữ cảnh gốc | P1 | 10R → 11R |
| Lịch sử, dashboard, Analytics theo Part, đề xuất | Công khai cũ: lối vào tiến độ/lịch sử | Công khai cũ: trạng thái thẻ; NV dashboard | **PLANNED** · Shell hiển thị trạng thái đang chuẩn bị | Lịch sử owner-only, phân tách mode, trend và đề xuất có đủ dữ liệu | P1 | 11R |
| Mục tiêu điểm Reading | NV | NV | **PARTIAL** · Trường cấu hình mục tiêu trong hồ sơ | Dùng mục tiêu đã lưu trong dashboard và nối với kết quả có đủ điều kiện | P1 | 11R |
| Báo lỗi câu và quy trình xử lý | NV | NV | **MISSING** ở luồng người học và triage Admin | Ghim báo lỗi theo version/câu, theo dõi và phản hồi | P2 | 12R |
| Phản hồi đúng/sai trước nộp | NV | Công khai cũ: mô tả phản hồi tức thì; NV hành vi | **NOT REQUIRED** với MVP | Giữ key/lời giải phía server đến sau nộp và chấm | — | Phạm vi hiện tại |
| Listening, tổng 990, tiếp cận Speaking/Writing | Ngoài audit | Ngoài audit | **NOT REQUIRED** cho Reading Phase 1 | Listening/tổng 990 thuộc Phase 2; Speaking/Writing ngoài phạm vi | — | Phase 2 theo CR-02 |

[Audit Đậu English](01_DAUENGLISH_FUNCTIONAL_AUDIT.md) · [Audit ByeTOEIC](02_BYETOEIC_FUNCTIONAL_AUDIT.md) · [PRD](../../docs/product/02_FUNCTIONAL_REQUIREMENTS.md) · [Kết quả kiểm 07R](../../docs/implementation/07R_TEST_REPORT.md) · [Phân tích khoảng thiếu](04_PROJECT_GAP_ANALYSIS.md)
