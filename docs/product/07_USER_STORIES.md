# 07 — User Stories

AC mô tả kết quả có thể kiểm thử. TC là ca kiểm thử dự kiến ở 13R.

## US-01 — Application Shell

**Feature:** FR-01 · **Priority:** P0.

> As a Guest,  
> I want điều hướng và hiểu trạng thái của trang,  
> So that biết khi nào có thể thao tác hoặc thử lại.

- **Preconditions:** Trang công khai hoặc phiên hợp lệ.
- **Main Flow:** Header, navigation, footer và sidebar theo ngữ cảnh.
- **Alternative Flow:** Hiển thị loading đến khi nhận phản hồi, empty khi tải thành công nhưng không có dữ liệu, error có thử lại và 404 có lối về.
- **AC-01 / TC-FR-01.** Given các điều kiện trên, **When** một yêu cầu tải kéo dài rồi trả lỗi và người dùng bấm Thử lại với phản hồi thành công nhưng rỗng, **Then** trang lần lượt hiện loading, lỗi có Thử lại và empty sau phản hồi thành công.
- **Dependencies:** Không có FR tiền đề.

## US-02 — Authentication

**Feature:** FR-02 · **Priority:** P0.

> As a Guest,  
> I want đăng ký, đăng nhập và quản lý phiên đăng nhập,  
> So that truy cập dữ liệu cá nhân an toàn.

- **Preconditions:** Guest hoặc Learner có phiên hiện hành.
- **Main Flow:** Đăng ký, đăng nhập, đăng xuất, khôi phục mật khẩu và quản lý hồ sơ, thiết lập, phiên đăng nhập; kiểm quyền và quyền sở hữu ở máy chủ.
- **Alternative Flow:** Phiên hết hạn cần xác thực lại; hết hạn tài khoản không xóa đáp án cục bộ đang chờ đồng bộ của chủ sở hữu.
- **AC-02 / TC-FR-02.** Given các điều kiện trên, **When** người dùng đăng xuất và mở trực tiếp URL kết quả cá nhân, **Then** hệ thống yêu cầu xác thực và không trả dữ liệu kết quả riêng.
- **Dependencies:** FR-01.

## US-03 — Personal Dashboard

**Feature:** FR-03 · **Priority:** P1.

> As a Learner,  
> I want thấy bài đang làm và tiến độ cơ bản,  
> So that tiếp tục luyện ngay khi quay lại.

- **Preconditions:** Learner có hoặc chưa có lịch sử.
- **Main Flow:** Hiện lượt gần đây, điểm Reading hợp lệ gần nhất/cao nhất, mục tiêu và bài đang làm dở.
- **Alternative Flow:** Thiếu Full Reading đủ bảng quy đổi thì báo chưa có điểm so với mục tiêu và vẫn hiện kết quả thô.
- **AC-03 / TC-FR-03.** Given các điều kiện trên, **When** có một phiên dở và một Practice đã nộp, Learner mở Dashboard, **Then** số bài đã nộp là một, liên kết tiếp tục mở đúng phiên dở.
- **Dependencies:** FR-02, FR-10, FR-16.

## US-04 — Test Library

**Feature:** FR-04 · **Priority:** P0.

> As a Guest,  
> I want tìm bộ đề và xem cấu trúc trước khi chọn,  
> So that bắt đầu bài phù hợp với nhu cầu.

- **Preconditions:** Có phiên bản Published được cấp quyền, hoặc kho rỗng.
- **Main Flow:** Đọc danh mục bộ đề/bài thi động; tìm theo tên, lọc theo bộ đề/loại/độ khó/trạng thái, sắp xếp, phân trang và xem chi tiết số câu, Part, thời lượng, quyền truy cập.
- **Alternative Flow:** Guest chỉ thấy tiến độ trên trình duyệt của mình; phân biệt thiếu quyền, kho rỗng, không có kết quả lọc và lỗi tải.
- **AC-04 / TC-FR-04.** Given các điều kiện trên, **When** Admin xuất bản đề hợp lệ và Guest được cấp quyền tìm theo tên đề, **Then** kho hiện đúng đề và chi tiết của version vừa xuất bản.
- **Dependencies:** FR-01, FR-23.

## US-05 — Exam Configuration

**Feature:** FR-05 · **Priority:** P0.

> As a Guest,  
> I want chọn Full, Mini hoặc Practice và cấu hình thời gian,  
> So that làm bài đúng điều kiện luyện tập.

- **Preconditions:** Đề Published đủ quyền và có cấu hình hỗ trợ.
- **Main Flow:** Chọn Full Reading 100 câu/75 phút, Mini Reading preset hoặc Practice một/nhiều Part 5–7 có hoặc không giới hạn giờ.
- **Alternative Flow:** Từ chối cấu hình thiếu Part, thời lượng không hợp lệ hoặc preset không còn dùng được; đề đã đổi version vẫn cho khôi phục phiên cũ đúng quyền.
- **AC-05 / TC-FR-05.** Given các điều kiện trên, **When** Guest chọn Practice với hai Part hợp lệ rồi bắt đầu, **Then** phiên ghim đúng version và chỉ gồm câu thuộc hai Part theo thứ tự gốc.
- **Dependencies:** FR-04, FR-10.

## US-06 — Test Engine

**Feature:** FR-06 · **Priority:** P0.

> As a Learner,  
> I want chọn đáp án, đánh dấu và điều hướng trong một phòng thi chung,  
> So that hoàn thành đúng phạm vi bài luyện.

- **Preconditions:** Phiên ở trạng thái đang làm và người dùng có quyền ghi.
- **Main Flow:** Khởi tạo câu hiện tại, chọn/đổi/bỏ đáp án, đánh dấu, chuyển câu/Part theo chính sách và hiện tiến trình đã trả lời trên tổng câu trong phạm vi.
- **Alternative Flow:** Điều hướng không hợp lệ giữ nguyên câu hiện tại; phiên đã khóa chỉ cho xem trạng thái nộp.
- **AC-06 / TC-FR-06.** Given các điều kiện trên, **When** Learner đổi đáp án, đánh dấu rồi chuyển đi và quay lại câu, **Then** câu hiện lựa chọn mới nhất và cờ đánh dấu.
- **Dependencies:** FR-05, FR-07, FR-08, FR-09, FR-10.

## US-07 — Question Renderer

**Feature:** FR-07 · **Priority:** P0.

> As a Learner,  
> I want xem đúng câu hỏi và tài nguyên theo Part,  
> So that đọc hoặc nghe đủ ngữ cảnh trước khi trả lời.

- **Preconditions:** Có snapshot phiên bản và nhóm câu hợp lệ.
- **Main Flow:** Render Part 5 câu độc lập, Part 6 passage chung và Part 7 nhóm văn bản đơn/kép/ba với bốn lựa chọn.
- **Alternative Flow:** Ảnh tải lỗi có trạng thái và cách thử lại. Phiên thi không hiện dữ liệu chữa đề.
- **AC-07 / TC-FR-07.** Given một bài Reading có đủ Part 5–7, **When** Learner mở nhóm Part 7 ba văn bản, **Then** giao diện hiển thị đúng thứ tự văn bản và bốn lựa chọn mỗi câu, chia đôi desktop và xếp dọc mobile.
- **Dependencies:** FR-19, FR-22.

## US-08 — Audio Engine

**Feature:** FR-08 · **Phân kỳ:** [Phase 2](LISTENING_PHASE_2_BACKLOG.md) · Ca kiểm thử Listening.

> As a Learner,  
> I want nghe đúng audio theo câu/nhóm và chế độ,  
> So that luyện Listening trong điều kiện dự kiến.

- **Preconditions:** Track và media đã được kiểm tra, nguồn phát sẵn sàng hoặc đang tải.
- **Main Flow:** Điều khiển phát/tạm dừng/tiếp tục, âm lượng, tốc độ và tua theo chế độ.
- **Alternative Flow:** Buffering có trạng thái, autoplay bị chặn cần thao tác người dùng; lỗi tải có retry tại mốc được phép và dừng track cũ khi đổi nhóm.
- **AC-08 / TC-FR-08.** Given các điều kiện trên, **When** Learner điều hướng giữa hai câu chung track trong Full Test, **Then** chỉ một track phát tiếp và các thao tác tua/nghe lại bị khóa.
- **Dependencies:** FR-07, FR-10, FR-20.

## US-09 — Timer Engine

**Feature:** FR-09 · **Priority:** P0.

> As a Learner,  
> I want thấy thời gian còn lại hoặc đã luyện,  
> So that canh thời gian và biết khi nào bài được nộp.

- **Preconditions:** Cấu hình phiên ghi rõ deadline hoặc chế độ không giới hạn.
- **Main Flow:** Đếm ngược từ deadline hoặc đếm thời gian luyện không giới hạn. Full Reading kết thúc ở phút 75; hết hạn phát tín hiệu khóa và tự nộp.
- **Alternative Flow:** Mất mạng, treo tab hoặc reload không mở lại thời gian. Phiên quá hạn chuyển sang trạng thái khóa trước khi retry nộp.
- **AC-09 / TC-FR-09.** Given Full Reading đã quá deadline 75 phút, **When** Learner quay lại, **Then** đáp án bị khóa ngay và sau xử lý chỉ có một kết quả timeout.
- **Dependencies:** FR-05, FR-10, FR-11.

## US-10 — Session Engine

**Feature:** FR-10 · **Priority:** P0.

> As a Learner,  
> I want khôi phục phiên đang làm dù tải lại hay mất mạng,  
> So that giữ phần bài đã được lưu.

- **Preconditions:** Đã có phiên và còn quyền khôi phục.
- **Main Flow:** Tự lưu đáp án, cờ, vị trí, cấu hình, deadline, trạng thái và test_version.
- **Alternative Flow:** Tab phụ chỉ đọc hoặc nhận quyền theo quy tắc; thao tác chưa đồng bộ có trạng thái rõ, dữ liệu stale không ghi đè.
- **AC-10 / TC-FR-10.** Given các điều kiện trên, **When** Learner tải lại sau khi lưu đáp án và cờ, rồi một tab cũ gửi revision trước đó, **Then** câu và cờ được phục hồi, máy chủ từ chối revision lỗi thời.
- **Dependencies:** FR-02, FR-23.

## US-11 — Submission Manager

**Feature:** FR-11 · **Priority:** P0.

> As a Learner,  
> I want xác nhận nộp và thử lại khi mất kết nối,  
> So that nhận một kết quả duy nhất.

- **Preconditions:** Phiên có thể nộp hoặc đã khóa vì hết giờ.
- **Main Flow:** Nộp tay hiển thị đếm câu bỏ trống và xác nhận; hết giờ khóa ngay.
- **Alternative Flow:** Hủy xác nhận giữ phiên đang làm nếu còn hạn; retry giữ nguyên snapshot/khóa; lỗi có trạng thái chờ và không cho chỉnh sau khi khóa.
- **AC-11 / TC-FR-11.** Given các điều kiện trên, **When** hai yêu cầu nộp đến cùng lúc và một yêu cầu được retry sau lỗi mạng, **Then** chỉ một kết quả được lưu, các lần retry nhận lại cùng ID.
- **Dependencies:** FR-09, FR-10, FR-12.

## US-12 — Scoring Engine

**Feature:** FR-12 · **Priority:** P0.

> As a Learner,  
> I want xem điểm theo Part, Section và phạm vi bài,  
> So that biết chính xác phần đã làm.

- **Preconditions:** Có snapshot nộp và đáp án phía máy chủ đúng version.
- **Main Flow:** Chấm xác định đúng/sai/bỏ trống/ngoài phạm vi, tổng hợp số câu và độ chính xác; áp dụng bảng quy đổi đủ điều kiện và hiển thị nhãn ước tính.
- **Alternative Flow:** Thiếu bảng áp dụng hoặc không đủ phạm vi thì xuất điểm thô; dữ liệu đáp án không toàn vẹn chuyển lỗi có thể xử lý, không suy đoán bằng AI.
- **AC-12 / TC-FR-12.** Given một Practice ba câu, **When** nộp một đúng, một sai và một trống, **Then** hiển thị đủ ba trạng thái và độ chính xác 1/3. Với Full Reading, thử cả bảng 5–495 hợp lệ và bảng vắng hoặc không hợp lệ.
- **Dependencies:** FR-10, FR-19, FR-23.

## US-13 — Review Engine

**Feature:** FR-13 · **Priority:** P0.

> As a Learner,  
> I want chữa theo đáp án, bản dịch và dẫn chứng Reading,  
> So that hiểu vì sao mình làm sai.

- **Preconditions:** Phiên Completed thuộc người xem hoặc Guest có quyền phiên.
- **Main Flow:** Hiện lựa chọn, key, giải thích từng phương án, ngữ pháp, từ vựng, dịch câu/passage và highlight khi có dẫn chứng hợp lệ.
- **Alternative Flow:** Mục tùy chọn vắng có trạng thái riêng và vẫn hiển thị đáp án. Từ chối mở bài chưa chấm hoặc không thuộc người dùng.
- **AC-13 / TC-FR-13.** Given các điều kiện trên, **When** Learner lọc câu sai và mở một câu thiếu bản dịch, **Then** lựa chọn của Learner và đáp án đúng còn hiển thị, mục dịch báo chưa có dữ liệu.
- **Dependencies:** FR-07, FR-12.

## US-14 — Wrong Answer Notebook

**Feature:** FR-14 · **Priority:** P1.

> As a Learner,  
> I want lọc và luyện lại câu sai hoặc câu đã lưu,  
> So that theo dõi số lần sai và trạng thái ôn tập.

- **Preconditions:** Có kết quả hoặc câu đã lưu qua Review.
- **Main Flow:** Tự ghi nhận câu sai một lần mỗi kết quả, lưu thủ công và lọc theo Part/đề/tình trạng.
- **Alternative Flow:** Câu lưu thủ công chưa sai có bộ đếm bằng 0; câu v1 giữ ngữ cảnh v1 khi đề lên v2.
- **AC-14 / TC-FR-14.** Given các điều kiện trên, **When** sự kiện cùng kết quả được xử lý lại rồi Learner trả lời đúng câu đó ở một lượt retry, **Then** bộ đếm sai gốc không tăng trùng, trạng thái ôn cập nhật và điểm gốc giữ nguyên.
- **Dependencies:** FR-12, FR-13.

## US-15 — Vocabulary Bookmark

**Feature:** FR-15 · **Priority:** P1.

> As a Learner,  
> I want lưu từ, nghĩa, ngữ cảnh và ghi chú,  
> So that ôn lại từ từng gặp trong đề.

- **Preconditions:** Đã đăng nhập và đang xem dữ liệu chữa đề hợp lệ.
- **Main Flow:** Lưu từ/cụm từ từ câu hoặc passage, ghi nghĩa, ngữ cảnh và ghi chú.
- **Alternative Flow:** Nếu nguồn chưa có nghĩa, cho nhập thủ công; đề lên bản mới vẫn giữ nguồn đã lưu.
- **AC-15 / TC-FR-15.** Given Learner có quyền chữa, **When** lưu từ từ passage, sửa ghi chú và tải lại, **Then** danh sách còn từ, nguồn, nghĩa, ngữ cảnh và ghi chú mới.
- **Dependencies:** FR-02, FR-13.

## US-16 — Test History

**Feature:** FR-16 · **Priority:** P1.

> As a Learner,  
> I want tìm lịch sử theo thời gian và chế độ,  
> So that mở lại kết quả hoặc tiếp tục bài dở.

- **Preconditions:** Learner có quyền sở hữu các phiên đang truy vấn.
- **Main Flow:** Liệt kê trạng thái, chế độ, version, thời gian và điểm; lọc theo khoảng thời gian/chế độ, phân trang, xem kết quả, chữa đề, tiếp tục hoặc làm lại.
- **Alternative Flow:** Kết quả phiên Archived vẫn mở đúng bản; thao tác ẩn khỏi lịch sử cá nhân nếu triển khai giữ kết quả gốc theo chính sách còn mở.
- **AC-16 / TC-FR-16.** Given các điều kiện trên, **When** Learner mở lần làm v1 sau khi v2 được publish, **Then** Review hiển thị câu và điểm v1.
- **Dependencies:** FR-10, FR-12, FR-13.

## US-17 — Analytics

**Feature:** FR-17 · **Priority:** P1 (Reading MVP).

> As a Learner,  
> I want xem độ chính xác và xu hướng theo chế độ,  
> So that chọn phần cần luyện với dữ liệu đủ tin cậy.

- **Preconditions:** Có dữ liệu kết quả thuộc người xem.
- **Main Flow:** Xem lịch sử, biểu đồ, mục tiêu và thống kê Part 5–7; tách theo chế độ.
- **Alternative Flow:** Thiếu dữ liệu thì báo chưa đủ mẫu; Mini, Practice và retry có phân tích riêng.
- **AC-17 / TC-FR-17.** Given có hai lần Full Reading đủ quy đổi và một lần Practice, **When** mở biểu đồ Reading 5–495, **Then** chỉ có hai điểm Full Reading.
- **Dependencies:** FR-12, FR-14, FR-16.

## US-18 — Admin Dashboard

**Feature:** FR-18 · **Priority:** P1.

> As a Administrator,  
> I want thấy trạng thái kho đề, người dùng và báo lỗi,  
> So that ưu tiên công việc cần xử lý.

- **Preconditions:** Phiên Administrator hợp lệ.
- **Main Flow:** Hiện tổng quan đề và version theo trạng thái, lượt thi và hàng đợi báo lỗi; dẫn tới CMS, xuất bản, quản lý tài khoản và triage.
- **Alternative Flow:** Số liệu chưa tải hiển thị riêng với 0; từ chối truy cập admin với Guest/Learner.
- **AC-18 / TC-FR-18.** Given các điều kiện trên, **When** Admin mở Dashboard khi có một báo cáo Open, **Then** hàng đợi hiện báo cáo và liên kết mở đúng version/câu.
- **Dependencies:** FR-02, FR-19, FR-23, FR-24.

## US-19 — Content Management

**Feature:** FR-19 · **Priority:** P0.

> As a Administrator,  
> I want soạn bộ đề, câu hỏi và dữ liệu chữa đề từ Admin,  
> So that bổ sung nội dung khi có quyền sử dụng.

- **Preconditions:** Đã xác thực Administrator, có quyền sửa bản nháp.
- **Main Flow:** Soạn câu Part 5 và passage/nhóm Part 6–7, đáp án và enrichment ở bản Draft.
- **Alternative Flow:** Các trường bắt buộc được chỉ rõ. Phiên bản đang Published/Archived chỉ đọc.
- **AC-19 / TC-FR-19.** Given các điều kiện trên, **When** Admin clone v1 và sửa đáp án ở v2 Draft, **Then** đáp án v1 và lượt thi cũ giữ nguyên.
- **Dependencies:** FR-02, FR-20, FR-23.

## US-20 — Media Management

**Feature:** FR-20 · **Priority:** P0.

> As a Administrator,  
> I want tải và gắn ảnh vào câu, nhóm hoặc passage qua tham chiếu,  
> So that dùng lại đúng tài nguyên theo câu hoặc nhóm.

- **Preconditions:** Administrator có quyền và tệp nằm trong chính sách upload.
- **Main Flow:** Tải ảnh Reading, kiểm nội dung tệp, gắn asset và xem danh sách tham chiếu.
- **Alternative Flow:** Tệp lỗi không tạo asset dùng được; asset đang tham chiếu không được xóa.
- **AC-20 / TC-FR-20.** Given ảnh đang dùng trong passage của bản Archived, **When** Admin yêu cầu xóa ảnh, **Then** hệ thống từ chối và bài chữa vẫn tải ảnh.
- **Dependencies:** FR-02.

## US-21 — Import Engine

**Feature:** FR-21 · **Priority:** P0.

> As a Administrator,  
> I want nhập Excel hoặc JSON, xem trước và đọc lỗi theo trường,  
> So that tạo bản nháp mới mà không sửa code.

- **Preconditions:** Có gói đúng quyền, phiên Administrator và phiên bản định dạng nhận diện được.
- **Main Flow:** Đọc metadata, câu/nhóm/đáp án, enrichment và tham chiếu media.
- **Alternative Flow:** Gói lỗi chặn bị từ chối nguyên vẹn, preview lỗi thời cần chạy lại trước xác nhận.
- **AC-21 / TC-FR-21.** Given các điều kiện trên, **When** Admin preview và xác nhận gói có ID trùng và key không thuộc options, **Then** lỗi chỉ rõ cả hai vị trí và không tạo Draft.
- **Dependencies:** FR-19, FR-20, FR-22.

## US-22 — Data Validation

**Feature:** FR-22 · **Priority:** P0.

> As a Administrator,  
> I want phân biệt lỗi chặn và cảnh báo trong đề,  
> So that chỉ xuất bản đề có thể luyện và chấm.

- **Preconditions:** Có Draft hoặc dữ liệu dry-run.
- **Main Flow:** Kiểm phân bổ 30/16/54, nhóm, đáp án, passage, ảnh/bảng và tham chiếu.
- **Alternative Flow:** Thiếu key hay media bắt buộc chặn publish; thiếu dịch, lời giải hoặc bảng quy đổi tùy chọn chỉ cảnh báo.
- **AC-22 / TC-FR-22.** Given thiếu ảnh bắt buộc và bản dịch, **When** kiểm tra, **Then** ảnh là lỗi chặn, dịch là cảnh báo và chỉ Ready sau khi lỗi chặn được sửa.
- **Dependencies:** FR-19, FR-20.

## US-23 — Publishing & Versioning

**Feature:** FR-23 · **Priority:** P0.

> As a Administrator,  
> I want xuất bản, lưu trữ và cập nhật đề theo version,  
> So that bảo toàn lượt thi và kết quả cũ.

- **Preconditions:** Administrator, snapshot Ready hợp lệ và quyền xuất bản.
- **Main Flow:** Theo vòng Draft → Validating → Ready → Published → Archived, kiểm lại snapshot và tham chiếu khi publish, chuyển phiên bản hiện hành nhất quán rồi cập nhật kho đề.
- **Alternative Flow:** Sửa Draft đã Ready đưa về Draft; lỗi xuất bản giữ bản hiện hành cũ; Archived không cấp lượt mới theo phiên bản đó.
- **AC-23 / TC-FR-23.** Given các điều kiện trên, **When** Admin xuất bản v2 trong khi Learner còn làm v1, **Then** lượt mới ghim v2 còn lượt v1 tiếp tục, chấm và chữa theo v1.
- **Dependencies:** FR-19, FR-22.

## US-24 — Question Reporting

**Feature:** FR-24 · **Priority:** P1.

> As a Learner,  
> I want báo lỗi và theo dõi phản hồi của Admin,  
> So that biết lỗi nội dung đã được xử lý hay chưa.

- **Preconditions:** Learner có quyền Review câu được báo.
- **Main Flow:** Gửi lỗi câu, key, passage, ảnh/bảng, dẫn chứng, bản dịch hoặc lời giải gắn với version.
- **Alternative Flow:** Retry không tạo báo cáo trùng cho cùng yêu cầu; báo cáo giữ version gốc khi đề sửa hoặc Archive.
- **AC-24 / TC-FR-24.** Given báo lỗi bản dịch ở v1, **When** Admin đánh dấu Đã xử lý, **Then** tác giả thấy trạng thái mới và báo cáo vẫn trỏ v1.
- **Dependencies:** FR-02, FR-13, FR-23.
