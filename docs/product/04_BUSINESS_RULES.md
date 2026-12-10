# 04 — Business Rules

Ký hiệu **Đề xuất OD** là hành vi tạm dùng để thiết kế và viết ca thử. Các lựa chọn, căn cứ và hạn chốt nằm trong [Open Decisions](12_OPEN_DECISIONS.md).

## Chế độ làm bài Phase 1

| Chế độ | Phạm vi | Thời gian | Chấm và chữa |
| --- | --- | --- | --- |
| Full Reading Test | Part 5–7, 100 câu | 75 phút, không tạm dừng, hết giờ tự nộp | Sau nộp, có thể có điểm Reading ước tính 5–495 nếu đủ điều kiện. |
| Mini Reading | Preset Reading xuất bản, theo thứ tự và giữ trọn nhóm | Đếm ngược theo preset, không tạm dừng, tự nộp | Sau nộp, điểm thô trong phạm vi preset. |
| Practice có giờ | Một hoặc nhiều Part 5–7 hiện có | Tùy chọn theo giới hạn cấu hình, cố định khi bắt đầu, tự nộp theo OD-02 | Sau nộp, điểm thô trong phạm vi bài. |
| Practice không giới hạn | Một hoặc nhiều Part 5–7 hiện có | Đếm thời gian đã luyện, hỗ trợ tạm nghỉ, nộp tay | Sau nộp, điểm thô trong phạm vi bài. |
| wrong_retry | Câu trong sổ sai hoặc đã lưu, kèm ngữ cảnh nhóm gốc | Mặc định không giới hạn theo OD-02 | Kết quả riêng, giữ kết quả gốc. |

## Sổ quy tắc

| ID | Điều kiện áp dụng | Quy tắc và kết quả mong đợi |
| --- | --- | --- |
| BR-01 | Tải trang, kho đề hoặc chi tiết | Kho chỉ truy vấn phiên bản hiện hành Published theo quyền. Loading kết thúc trước khi xác định empty/error. Trang không tồn tại có 404; yêu cầu vượt quyền không trả dữ liệu bảo vệ. |
| BR-02 | Truy cập trang, phiên, kết quả hay Admin | Kiểm quyền kèm quyền sở hữu ở máy chủ. Guest làm đề DEMO/công khai được cấp quyền và lưu tiến trình cục bộ theo D-T02.1-01; xác minh quyền phiên ẩn danh trước chấm/chữa (OD-01). Administrator có quyền vận hành Admin. |
| BR-03 | Cấu hình Full Reading Test | Kiểm đúng 100 câu và 75 phút, Part 5 có 30 câu, Part 6 có 4 nhóm mỗi nhóm 4 câu, Part 7 có 54 câu. Một deadline cho Section Reading từ lúc bắt đầu, nộp trước hạn cần xác nhận. Full L&R và chuyển Section thuộc Phase 2. |
| BR-04 | Cấu hình Practice hoặc Mini Reading | Practice chọn ít nhất một Part khả dụng trong 5–7, loại lựa chọn trùng, giữ thứ tự đề và trọn nhóm, thời lượng tùy chọn thuộc giới hạn cấu hình. Mini Reading lấy tập câu và thời lượng từ preset đã xuất bản, kiểm trọn mỗi nhóm. Khi tạo phiên lưu cấu hình cố định. OD-02. |
| BR-05 | Bắt đầu, tiếp tục hoặc làm lại | Bắt đầu ghim test_version và tập câu đã chọn; resume phục hồi cùng phiên/cấu hình; làm lại tạo lần làm riêng, mặc định bản đang Published nếu đủ quyền (OD-02). Tiến trình tính theo số câu có đáp án trong phạm vi. |
| BR-06 | Đọc cấu trúc và render câu Reading | Câu thuộc đúng Part/nhóm, ordinal duy nhất và hợp lệ, mỗi câu bốn lựa chọn. Part 5 là câu hoàn thành độc lập; Part 6 dùng một passage mỗi nhóm; Part 7 có 1–3 văn bản tùy nhóm. Tài nguyên, bảng, hình và dẫn chứng dùng tham chiếu có thứ tự của version. |
| BR-07 | Phát Listening hoặc nghe lại trong Review · Phase 2 | Chỉ một track hoạt động; chuyển câu cùng nhóm không bắt đầu lại, đổi track dừng track cũ. Thi phát theo thứ tự và chính sách một lượt, Review/Practice cho tua và phát lại. Autoplay chờ tương tác khi bị chặn; lỗi hiện rõ và retry từ mốc hợp lệ. |
| BR-08 | Phiên Reading có giờ hoặc reload/mất mạng | Tính từ deadline, cảnh báo một lần mỗi ngưỡng: đề xuất Full Reading 5 phút, Mini 3 phút, Practice 1 phút hoặc ngay khi giới hạn ngắn hơn. Dùng mốc máy chủ khi khả dụng. Xử lý hết hạn trước thao tác khôi phục. Tạm nghỉ Practice không giờ dừng đếm thời gian đã luyện. OD-02, OD-03. |
| BR-09 | Có thay đổi hoặc khôi phục phiên | Lưu cục bộ trước khi báo đã lưu trên thiết bị; Learner đẩy thay đổi theo revision và chỉ báo đã đồng bộ khi nhận xác nhận. Một tab có quyền ghi; phát hiện revision cũ và giữ thay đổi chưa xác nhận ở trạng thái dễ nhận biết. Áp dụng OD-01/OD-03 cho quyền Guest, dữ liệu xung đột và đồng bộ qua tài khoản. |
| BR-10 | Người làm xác nhận nộp hoặc timer hết hạn | Cảnh báo câu trống khi nộp tay, timeout bỏ qua xác nhận và khóa đáp án. Snapshot bất biến từ dữ liệu đủ điều kiện tại thời điểm khóa, một kết quả cho một session, retry giữ khóa nộp. Mất mạng chuyển chờ nộp; nhận kết quả mới mở chữa. Chính sách phần trả lời chưa đồng bộ của phiên có giờ: OD-03. |
| BR-11 | Snapshot nộp hợp lệ | So key đúng test_version ở máy chủ. Đúng + sai + trống bằng số câu trong phạm vi; độ chính xác = đúng / số câu trong phạm vi, mẫu số 0 hiển thị chưa có dữ liệu. Tổng hợp theo Part và Reading, ghi thời gian làm. |
| BR-12 | Hiển thị điểm Reading ước tính | Chỉ Full Reading 100 câu dùng bảng Reading hợp lệ, đã duyệt, có version; ưu tiên đề, rồi bộ đề, rồi bảng mặc định được phép (OD-06). Thang 5–495 theo bội số 5. Giữ nhãn ước tính và version bảng; thiếu bảng trả điểm thô và phần trăm. Mini, Practice và retry chỉ điểm thô. Điểm tổng 990 thuộc Phase 2. |
| BR-13 | Mở Result/Review | Chỉ sau chấm và theo quyền phiên. Payload làm bài loại key, lời giải, bản dịch, chỉ dấu dẫn chứng và dữ liệu riêng có thể lộ đáp án. Review hiện dữ liệu của câu trong phạm vi, highlight khi dẫn chứng hợp lệ và báo thiếu từng mục enrichment khi cần. OD-04. |
| BR-14 | Ghi nhận câu sai hoặc luyện lại | Gộp theo người học, version và câu; một kết quả chỉ tăng bộ đếm một lần cho câu sai. Câu bỏ trống có thể được lưu thủ công. Retry có attempt riêng dùng ngữ cảnh gốc, cập nhật trạng thái ôn và không sửa điểm gốc. |
| BR-15 | Upload hoặc dry-run/import | Chỉ Admin, kiểm nội dung tệp, kích thước và tham chiếu media. Preview bất biến theo nội dung gói và revision đích; lỗi dữ liệu chặn ghi cả gói, retry không tạo Draft trùng. Import chỉ lưu Draft. |
| BR-16 | Kiểm tra Draft | Cấu trúc sai, ID/thứ tự trùng, option/key không hợp lệ, media/passage cần thiết thiếu hoặc reference hỏng là lỗi chặn. Thiếu enrichment hoặc bảng quy đổi tùy chọn là cảnh báo. Draft valid chuyển Ready cho đúng revision. |
| BR-17 | Publish, Archive hoặc tạo phiên | Draft → Validating → Ready → Published → Archived; lỗi chặn trả về Draft, chỉnh Ready đưa về Draft. Publish kiểm lại revision và thay bản hiện hành nhất quán. Archive chặn phiên mới với bản đó, giữ tài nguyên phục vụ các phiên và bài chữa đã ghim. Sửa nội dung Published tạo Draft phiên bản mới. |
| BR-18 | Bảng Reading hoặc tài nguyên thay đổi | Bảng Reading có đủ raw 0–100, miền 5–495 và tính đơn điệu (điểm quy đổi không giảm khi số câu đúng tăng) trước kích hoạt. Giữ snapshot/version đã dùng. Media còn tham chiếu không xóa/ghi đè; dùng asset mới cho bản sửa. |
| BR-19 | Xem dữ liệu cá nhân, sổ và lịch sử | Áp dụng quyền sở hữu theo người dùng; Guest chỉ xem/tải lại phiên cục bộ theo phạm vi đã cấp. Lịch sử lấy trạng thái và kết quả có thật, giữ version gốc. Việc ẩn lịch sử/xử lý dữ liệu thuộc OD-07. |
| BR-20 | Tính thống kê Reading | Tách Full Reading, Mini Reading, Practice và wrong_retry. Chuỗi 5–495 chỉ dùng Full Reading đủ quy đổi, cần ít nhất hai điểm để vẽ xu hướng. Thống kê Part 5–7; khi gắn nhãn Part yếu cần ít nhất 15 câu theo D-T02.4-01. |
| BR-21 | Tạo, xem hoặc xử lý báo lỗi | Báo cáo gắn tác giả, loại lỗi, test_version/câu và trạng thái. Tác giả xem tiến trình của mình, Admin xử lý qua Open → Đang xử lý → Đã xử lý/Bác bỏ theo đề xuất OD-07. Ghi lý do khi kết thúc và liên kết bản sửa nếu có. |

Phiên làm bài: Configured → InProgress → Locked/Submitting → Completed. Gián đoạn mạng là trạng thái đồng bộ của phiên, giữ nguyên deadline. Review đọc kết quả Completed; retry nộp là hành động trên cùng phiên. Trạng thái nội bộ và chính sách chi tiết được đặc tả ở 05R, triển khai ở 08R–10R.
