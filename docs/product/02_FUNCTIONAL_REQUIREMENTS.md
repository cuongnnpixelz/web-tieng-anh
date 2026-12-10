# 02 — Functional Requirements

Trạng thái: đặc tả cập nhật CR-02, chờ G3. Phase 1 là Reading. Ưu tiên là đề xuất phân kỳ theo [MVP Scope](09_MVP_SCOPE.md). Mã M là module triển khai CR-01; một FR có thể dùng nhiều module. Phụ thuộc FR phản ánh luồng và giao diện hợp tác giữa các chức năng. Thứ tự xây dựng theo hợp đồng trong [Roadmap](11_IMPLEMENTATION_ROADMAP.md). BR là [quy tắc nghiệp vụ](04_BUSINESS_RULES.md).

## FR-01 — Application Shell

- **Module / ưu tiên:** M01,M02 · P0.
- **Hành vi:** Header, navigation, footer và sidebar theo ngữ cảnh. Nội dung phòng thi ưu tiên thao tác làm bài.
- **Ngoại lệ:** Hiển thị loading đến khi nhận phản hồi, empty khi tải thành công nhưng không có dữ liệu, error có thử lại và 404 có lối về.
- **Phụ thuộc chức năng:** —.
- **Quy tắc / nghiệm thu:** BR-01 · AC-01 tại [US-01](07_USER_STORIES.md#us-01--application-shell).

## FR-02 — Authentication

- **Module / ưu tiên:** M03,M24 · P0.
- **Hành vi:** Đăng ký, đăng nhập, đăng xuất, khôi phục mật khẩu và quản lý hồ sơ, thiết lập, phiên đăng nhập; kiểm quyền và quyền sở hữu ở máy chủ.
- **Ngoại lệ:** Phiên hết hạn cần xác thực lại; hết hạn tài khoản không xóa đáp án cục bộ đang chờ đồng bộ của chủ sở hữu.
- **Phụ thuộc chức năng:** FR-01.
- **Quy tắc / nghiệm thu:** BR-02 · AC-02 tại [US-02](07_USER_STORIES.md#us-02--authentication).

## FR-03 — Personal Dashboard

- **Module / ưu tiên:** M04 · P1.
- **Hành vi:** Hiển thị kết quả Reading gần nhất, điểm Reading ước tính gần nhất/cao nhất khi đủ điều kiện, mục tiêu Reading, lượt gần đây, bài dở, thống kê Part 5–7 và lối tắt tiếp tục/ôn tập. Biểu đồ Reading lấy dữ liệu FR-17.
- **Ngoại lệ:** Thiếu điểm Full Reading đủ quy đổi thì hiển thị trạng thái thiếu dữ liệu cho mục tiêu; kết quả thô vẫn xem được.
- **Phụ thuộc chức năng:** FR-02, FR-10, FR-16, FR-17.
- **Quy tắc / nghiệm thu:** BR-19, BR-20 · AC-03 tại [US-03](07_USER_STORIES.md#us-03--personal-dashboard).

## FR-04 — Test Library

- **Module / ưu tiên:** M05 · P0.
- **Hành vi:** Đọc danh mục bộ đề/bài thi động; tìm theo tên, lọc theo bộ đề/loại/độ khó/trạng thái, sắp xếp, phân trang và xem chi tiết số câu, Part, thời lượng, quyền truy cập. Ưu tiên trạng thái đang làm dở, sau đó đã làm rồi chưa làm.
- **Ngoại lệ:** Guest chỉ thấy tiến độ trên trình duyệt của mình; phân biệt thiếu quyền, kho rỗng, không có kết quả lọc và lỗi tải.
- **Phụ thuộc chức năng:** FR-01, FR-23.
- **Quy tắc / nghiệm thu:** BR-01, BR-02, BR-17 · AC-04 tại [US-04](07_USER_STORIES.md#us-04--test-library).

## FR-05 — Exam Configuration

- **Module / ưu tiên:** M06 · P0.
- **Hành vi:** Chọn Full Reading Test 100 câu/75 phút, Mini Reading theo preset hoặc Practice một/nhiều Part 5–7, có giờ hoặc không giới hạn. Xem phạm vi/thời lượng trước khi bắt đầu, tiếp tục phiên cũ hoặc làm lại bằng phiên mới.
- **Ngoại lệ:** Từ chối cấu hình thiếu Part, thời lượng không hợp lệ hoặc preset không còn dùng được; đề đã đổi version vẫn cho khôi phục phiên cũ đúng quyền.
- **Phụ thuộc chức năng:** FR-04, FR-10.
- **Quy tắc / nghiệm thu:** BR-02, BR-03, BR-04, BR-05, BR-09 · AC-05 tại [US-05](07_USER_STORIES.md#us-05--exam-configuration).

## FR-06 — Test Engine

- **Module / ưu tiên:** M07 · P0.
- **Hành vi:** Một Test Engine điều phối renderer, Answer Manager, Navigation Manager, timer, session và nộp. Hỗ trợ chọn/đổi/bỏ đáp án, đánh dấu, chuyển câu/Part và xem tiến trình theo phạm vi phiên.
- **Ngoại lệ:** Điều hướng không hợp lệ giữ nguyên câu hiện tại; phiên đã khóa chỉ cho xem trạng thái nộp.
- **Phụ thuộc chức năng:** FR-05, FR-07, FR-09, FR-10.
- **Quy tắc / nghiệm thu:** BR-05, BR-08, BR-09, BR-10 · AC-06 tại [US-06](07_USER_STORIES.md#us-06--test-engine).

## FR-07 — Question Renderer

- **Module / ưu tiên:** M07,M12 · P0.
- **Hành vi:** Render Part 5 hoàn thành câu, Part 6 điền từ/cụm từ/câu trong passage dùng chung và Part 7 nhóm văn bản đơn/kép/ba; bốn lựa chọn mỗi câu. Hỗ trợ văn bản dài, email, thông báo, quảng cáo, form, bảng và ảnh; chia đôi desktop, xếp dọc mobile. Render Part 1–4 thuộc Phase 2.
- **Ngoại lệ:** Ảnh lỗi có thông báo/thử lại; payload thi đã loại dữ liệu chữa đề.
- **Phụ thuộc chức năng:** FR-19, FR-22.
- **Quy tắc / nghiệm thu:** BR-06, BR-13 · AC-07 tại [US-07](07_USER_STORIES.md#us-07--question-renderer).

## FR-08 — Audio Engine

- **Module / phân kỳ:** M08 · Phase 2 · [L2-02](LISTENING_PHASE_2_BACKLOG.md).
- **Hành vi:** Điều khiển phát/tạm dừng/tiếp tục, âm lượng, tốc độ và tua theo chế độ. Hỗ trợ tệp riêng hoặc mốc đoạn, hàng đợi tuần tự, dùng chung track, tải trước giới hạn một mục kế, khôi phục mốc phát khi hợp lệ.
- **Ngoại lệ:** Buffering có trạng thái, autoplay bị chặn cần thao tác người dùng; lỗi tải có retry tại mốc được phép và dừng track cũ khi đổi nhóm.
- **Phụ thuộc chức năng:** FR-07, FR-10, FR-20.
- **Quy tắc / nghiệm thu:** BR-07, BR-08, BR-09 · AC-08 tại [US-08](07_USER_STORIES.md#us-08--audio-engine).

## FR-09 — Timer Engine

- **Module / ưu tiên:** M09 · P0.
- **Hành vi:** Đếm ngược từ deadline, đếm xuôi thời gian luyện không giới hạn, cảnh báo gần hạn, khôi phục sau tải lại và phát tín hiệu hết hạn. Full Reading dùng một mốc 75 phút; chuyển Section L&R thuộc Phase 2.
- **Ngoại lệ:** Mất mạng, treo tab hoặc reload không mở lại thời gian. Phiên quá hạn chuyển sang trạng thái khóa trước khi retry nộp.
- **Phụ thuộc chức năng:** FR-05, FR-10, FR-11.
- **Quy tắc / nghiệm thu:** BR-03, BR-04, BR-08, BR-09, BR-10 · AC-09 tại [US-09](07_USER_STORIES.md#us-09--timer-engine).

## FR-10 — Session Engine

- **Module / ưu tiên:** M10 · P0.
- **Hành vi:** Tự lưu đáp án, cờ, vị trí, cấu hình, timer, trạng thái và test_version. Guest lưu cục bộ; Learner có bộ đệm cục bộ và đồng bộ theo revision, kiểm soát tab ghi. Khôi phục phiên nghe thuộc Phase 2.
- **Ngoại lệ:** Tab phụ chỉ đọc hoặc nhận quyền theo quy tắc; thao tác chưa đồng bộ có trạng thái rõ, dữ liệu stale không ghi đè.
- **Phụ thuộc chức năng:** FR-02, FR-23.
- **Quy tắc / nghiệm thu:** BR-02, BR-08, BR-09, BR-10, BR-17 · AC-10 tại [US-10](07_USER_STORIES.md#us-10--session-engine).

## FR-11 — Submission Manager

- **Module / ưu tiên:** M11 · P0.
- **Hành vi:** Nộp tay hiển thị đếm câu bỏ trống và xác nhận; hết giờ khóa ngay. Đóng băng snapshot hợp lệ, gắn khóa idempotency và mở kết quả khi chấm hoàn tất.
- **Ngoại lệ:** Hủy xác nhận giữ phiên đang làm nếu còn hạn; retry giữ nguyên snapshot/khóa; lỗi có trạng thái chờ và không cho chỉnh sau khi khóa.
- **Phụ thuộc chức năng:** FR-09, FR-10, FR-12.
- **Quy tắc / nghiệm thu:** BR-08, BR-09, BR-10 · AC-11 tại [US-11](07_USER_STORIES.md#us-11--submission-manager).

## FR-12 — Scoring Engine

- **Module / ưu tiên:** M11 · P0.
- **Hành vi:** Chấm xác định đúng/sai/bỏ trống/ngoài phạm vi, tổng hợp theo Part, độ chính xác và thời gian. Chỉ Full Reading đủ điều kiện áp dụng bảng Reading 5–495 đã duyệt và có version. Admin quản lý phiên bản bảng. Mini, Practice và retry dùng điểm thô.
- **Ngoại lệ:** Thiếu bảng áp dụng hoặc không đủ phạm vi thì xuất điểm thô; dữ liệu đáp án không toàn vẹn chuyển lỗi có thể xử lý, không suy đoán bằng AI.
- **Phụ thuộc chức năng:** FR-10, FR-19, FR-23.
- **Quy tắc / nghiệm thu:** BR-11, BR-12, BR-18 · AC-12 tại [US-12](07_USER_STORIES.md#us-12--scoring-engine).

## FR-13 — Review Engine

- **Module / ưu tiên:** M12 · P0.
- **Hành vi:** Hiện lựa chọn đã chọn, đáp án, đúng/sai/trống và lọc Part/cờ. Hỗ trợ giải thích từng phương án, ngữ pháp, từ vựng, dịch câu và passage, dẫn chứng và highlight khi có tham chiếu hợp lệ. Cho phép lưu câu, lưu từ và báo lỗi theo quyền.
- **Ngoại lệ:** Mục tùy chọn vắng có trạng thái riêng và vẫn hiển thị đáp án. Từ chối mở bài chưa chấm hoặc không thuộc người dùng.
- **Phụ thuộc chức năng:** FR-07, FR-12.
- **Quy tắc / nghiệm thu:** BR-02, BR-06, BR-13 · AC-13 tại [US-13](07_USER_STORIES.md#us-13--review-engine).

## FR-14 — Wrong Answer Notebook

- **Module / ưu tiên:** M13 · P1.
- **Hành vi:** Tự ghi nhận câu sai một lần mỗi kết quả, lưu thủ công và lọc theo Part/đề/tình trạng. Tạo wrong_retry giữ ngữ cảnh và cập nhật trạng thái ôn tập.
- **Ngoại lệ:** Câu lưu thủ công chưa sai có bộ đếm bằng 0; câu v1 giữ ngữ cảnh v1 khi đề lên v2.
- **Phụ thuộc chức năng:** FR-12, FR-13.
- **Quy tắc / nghiệm thu:** BR-14, BR-19 · AC-14 tại [US-14](07_USER_STORIES.md#us-14--wrong-answer-notebook).

## FR-15 — Vocabulary Bookmark

- **Module / ưu tiên:** M14 · P1.
- **Hành vi:** Lưu từ/cụm từ gắn câu hoặc passage, nhập nghĩa và ghi chú, xem/lọc/sửa/xóa mục cá nhân.
- **Ngoại lệ:** Nếu nguồn chưa có nghĩa, cho nhập thủ công; đề lên bản mới vẫn giữ nguồn đã lưu.
- **Phụ thuộc chức năng:** FR-02, FR-13.
- **Quy tắc / nghiệm thu:** BR-13, BR-19 · AC-15 tại [US-15](07_USER_STORIES.md#us-15--vocabulary-bookmark).

## FR-16 — Test History

- **Module / ưu tiên:** M15 · P1.
- **Hành vi:** Liệt kê trạng thái, chế độ, version, thời gian và điểm; lọc theo khoảng thời gian/chế độ, phân trang, xem kết quả, chữa đề, tiếp tục hoặc làm lại.
- **Ngoại lệ:** Kết quả phiên Archived vẫn mở đúng bản; thao tác ẩn khỏi lịch sử cá nhân nếu triển khai giữ kết quả gốc theo chính sách còn mở.
- **Phụ thuộc chức năng:** FR-10, FR-12, FR-13.
- **Quy tắc / nghiệm thu:** BR-09, BR-10, BR-17, BR-19 · AC-16 tại [US-16](07_USER_STORIES.md#us-16--test-history).

## FR-17 — Analytics

- **Module / ưu tiên:** M16 · P1 (Reading MVP).
- **Hành vi:** Tổng hợp điểm Reading gần nhất/cao nhất, mục tiêu, biểu đồ tiến độ, đúng/sai/trống, độ chính xác, thời gian luyện, số lượt/câu và thống kê Part 5–7. Tách Full Reading, Practice, Mini Reading và wrong_retry.
- **Ngoại lệ:** Thiếu dữ liệu thì báo chưa đủ mẫu. Chuỗi 5–495 chỉ dùng Full Reading đã quy đổi. Số liệu và điều khiển Listening thuộc Phase 2.
- **Phụ thuộc chức năng:** FR-12, FR-14, FR-16.
- **Quy tắc / nghiệm thu:** BR-11, BR-12, BR-20 · AC-17 tại [US-17](07_USER_STORIES.md#us-17--analytics).

## FR-18 — Admin Dashboard

- **Module / ưu tiên:** M17,M24 · P1.
- **Hành vi:** Hiện tổng quan đề và version theo trạng thái, lượt thi và hàng đợi báo lỗi; dẫn tới CMS, xuất bản, quản lý tài khoản và triage. Cho xem hồ sơ vận hành tối thiểu, khóa/mở khóa tài khoản và lưu dấu vết.
- **Ngoại lệ:** Số liệu chưa tải hiển thị riêng với 0; từ chối truy cập admin với Guest/Learner.
- **Phụ thuộc chức năng:** FR-02, FR-19, FR-23, FR-24.
- **Quy tắc / nghiệm thu:** BR-02, BR-17, BR-21 · AC-18 tại [US-18](07_USER_STORIES.md#us-18--admin-dashboard).

## FR-19 — Content Management

- **Module / ưu tiên:** M18,M19 · P0.
- **Hành vi:** Quản lý Collection, Test, Test Version, Section, Part, Question Group, Question, Option, Answer Key, Passage có thứ tự, Explanation, Translation và Evidence Reference. Có Question Editor Part 5 và Passage Editor Part 6–7. Sửa Draft, clone Published khi cần sửa nội dung đã xuất bản.
- **Ngoại lệ:** Các trường bắt buộc được chỉ rõ. Phiên bản đang Published/Archived chỉ đọc.
- **Phụ thuộc chức năng:** FR-02, FR-20, FR-23.
- **Quy tắc / nghiệm thu:** BR-06, BR-16, BR-17 · AC-19 tại [US-19](07_USER_STORIES.md#us-19--content-management).

## FR-20 — Media Management

- **Module / ưu tiên:** M20 · P0.
- **Hành vi:** Tải và quản lý ảnh Reading, kiểm loại tệp/kích thước/metadata, gắn vào câu, nhóm hoặc passage, xem nơi đang dùng. Bảng biểu là nội dung có thứ tự trong passage. Quản lý audio thuộc Phase 2.
- **Ngoại lệ:** Tệp lỗi không tạo asset dùng được; ngăn xóa hoặc ghi đè asset đang được một version hoặc kết quả tham chiếu.
- **Phụ thuộc chức năng:** FR-02.
- **Quy tắc / nghiệm thu:** BR-06, BR-15, BR-17 · AC-20 tại [US-20](07_USER_STORIES.md#us-20--media-management).

## FR-21 — Import Engine

- **Module / ưu tiên:** M21 · P0.
- **Hành vi:** Import Excel/JSON chứa metadata, câu/nhóm/passage, đáp án, enrichment và tham chiếu media. Dry-run báo lỗi dòng/trường và trùng lặp, xem trước đề, lưu nguyên tử vào Draft. Retry cùng yêu cầu trả lại cùng kết quả import.
- **Ngoại lệ:** Gói lỗi chặn bị từ chối nguyên vẹn, preview lỗi thời cần chạy lại trước xác nhận.
- **Phụ thuộc chức năng:** FR-19, FR-20, FR-22.
- **Quy tắc / nghiệm thu:** BR-15, BR-16 · AC-21 tại [US-21](07_USER_STORIES.md#us-21--import-engine).

## FR-22 — Data Validation

- **Module / ưu tiên:** M22 · P0.
- **Hành vi:** Kiểm Full Reading 100 câu theo phân bổ 30/16/54, thời lượng, thứ tự, nhóm Part 6–7, lựa chọn, đáp án, passage, ảnh/bảng, tham chiếu và preset; issue có mức độ, vị trí, hướng dẫn sửa.
- **Ngoại lệ:** Thiếu key/asset bắt buộc hoặc cấu trúc passage sai chặn publish. Thiếu bản dịch/lời giải/bảng quy đổi tùy chọn chỉ cảnh báo.
- **Phụ thuộc chức năng:** FR-19, FR-20.
- **Quy tắc / nghiệm thu:** BR-06, BR-15, BR-16, BR-18 · AC-22 tại [US-22](07_USER_STORIES.md#us-22--data-validation).

## FR-23 — Publishing & Versioning

- **Module / ưu tiên:** M18,M22,M24 · P0.
- **Hành vi:** Theo vòng Draft → Validating → Ready → Published → Archived, cho xem trước snapshot trước khi publish và kiểm lại revision/tham chiếu. Phiên bản hiện hành cập nhật nhất quán để bài mới xuất hiện ở kho.
- **Ngoại lệ:** Sửa Draft đã Ready đưa về Draft; lỗi xuất bản giữ bản hiện hành cũ; Archived không cấp lượt mới theo phiên bản đó.
- **Phụ thuộc chức năng:** FR-19, FR-22.
- **Quy tắc / nghiệm thu:** BR-16, BR-17, BR-18 · AC-23 tại [US-23](07_USER_STORIES.md#us-23--publishing--versioning).

## FR-24 — Question Reporting

- **Module / ưu tiên:** M23 · P1.
- **Hành vi:** Chọn lỗi câu, đáp án, ảnh/bảng, passage, bản dịch, dẫn chứng hoặc lời giải; gửi mô tả, gắn version/câu và xem trạng thái. Admin phân loại, xử lý và liên kết bản sửa.
- **Ngoại lệ:** Retry không tạo báo cáo trùng cho cùng yêu cầu; báo cáo giữ version gốc khi đề sửa hoặc Archive.
- **Phụ thuộc chức năng:** FR-02, FR-13, FR-23.
- **Quy tắc / nghiệm thu:** BR-02, BR-17, BR-21 · AC-24 tại [US-24](07_USER_STORIES.md#us-24--question-reporting).
