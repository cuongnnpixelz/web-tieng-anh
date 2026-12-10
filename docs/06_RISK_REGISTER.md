# 06 — Risk Register (CR-02)

> Trạng thái: **ACTIVE** — kế thừa `PRE-00`, `TASK 00`, `TASK 01` và bổ sung rủi ro kiến trúc Data-Driven của `CR-01`.
> Thang mức độ: `Low` · `Medium` · `High` · `Critical`.

---

## 1. Rủi ro Sản phẩm, Kiến trúc Data-Driven & Vận hành

| Mã | Nhóm rủi ro | Mô tả chi tiết | P | I | Mức độ | Biện pháp phòng ngừa & Giảm thiểu | Giai đoạn xử lý |
| :-- | :--- | :--- | :-: | :-: | :-: | :--- | :--- |
| `R-01` | **Nguồn dữ liệu đề thi & bản quyền** | Theo `CR-01`, giai đoạn phát triển dùng 100% `DEMO / TEST DATA` tự tạo nên **không còn chặn tiến độ code**. Tuy nhiên khi mở public thật, nếu nhập nội dung chưa có bản quyền vẫn rủi ro pháp lý nghiêm trọng. | Trung bình | Nghiêm trọng | **Medium** *(Dev)* / **Critical** *(Prod)* | Cấm chép nội dung từ 2 site tham khảo; gắn nhãn `DEMO / TEST DATA` cho mọi dữ liệu phát triển; xây nút Unpublish/Archive nhanh ở `M18` khi mở vận hành thật. | `M00`, `M18`, `TASK 15R` |
| `R-02` | Audio egress và băng thông | Phát audio dài hoặc nhiều phiên đồng thời tăng tải và chi phí. | Cao | Cao | High | Khi mở Listening, đo bitrate/cache/preload và egress. | Phase 2 · L2-02/L2-06 |
| `R-03` | Hiệu năng Full Reading 100 câu | Passage dài, ảnh/bảng và nhiều câu cùng lúc có thể gây giật trên mobile. | Trung bình | Cao | High | Đo 100 câu và nhóm dài theo NFR-01/04; giữ vùng đọc, tối ưu render/media và keyboard focus. | 04R, 07R, 13R |
| `R-04` | **Tính chính xác chấm điểm & quy đổi điểm** | Sai lệch logic chấm câu Reading bốn đáp án hoặc công thức quy đổi điểm ước tính. | Trung bình | Cao | **High** | Tách rõ điểm thô (chính xác 100%, TDD) và bảng quy đổi lưu trong DB có phiên bản; hiển thị miễn trừ *"Điểm ước tính tham khảo"*. | `M11`, `TASK 13R` |
| `R-05` | **Bảo mật đáp án & chống cào đề** | API phát đề lộ `correct_option` hoặc `explanation` xuống client trước khi nộp. | Cao | Nghiêm trọng | **Critical** | Bắt buộc có lớp DTO Sanitizer (`M24`) cắt đáp án, lời giải, bản dịch và chỉ dấu dẫn chứng khi `attempt` chưa `submitted`; RLS & chống IDOR. | `M24`, `M07`, `M11`, `TASK 13R` |
| `R-06` | **Mất dữ liệu bài thi đang làm dở** | Rớt mạng, hết pin, reload tab giữa Full Reading 75 phút. | Cao | Nghiêm trọng | **Critical** | `M10` lưu kép `IndexedDB/localStorage` + đồng bộ server idempotent (`client_seq`), tự khôi phục khi quay lại. | `M10`, `TASK 13R` |
| `R-07` | **Khả năng mở rộng (Scalability)** | Auto-save liên tục của nhiều người thi cùng lúc gây nghẽn DB. | Trung bình | Cao | **Medium** | Batch/debounce 5–15 s + flush khi chuyển Part/blur tab; upsert idempotent; pre-aggregate thống kê cho `M16`. | `TASK 05R`, `M10`, `M16` |
| `R-08` | **Chi phí vận hành vượt ngân sách** | Lưu lượng DB/storage/serverless vượt gói dự kiến của PO. | Trung bình | Cao | **High** | Ước tính chi phí theo mốc người dùng ở `TASK 05R`; không dùng API từ điển/AI trả phí ở `M14`; cài billing alert ở `TASK 15R`. | `TASK 05R`, `15R` |
| `R-15` | **Sai lệch lịch sử khi cập nhật đề thi (`CR-01`)** | Admin sửa đáp án hoặc xóa câu hỏi ở đề đã có người làm khiến lịch sử `M15` và bài chữa `M12` cũ bị sai lệch hoặc lỗi tham chiếu. | Cao | Nghiêm trọng | **High** | Bắt buộc kiến trúc **Exam Versioning bất biến (`M18`)**: `Attempt` gắn chặt `test_version_id`; mọi sửa đổi sau xuất bản sinh `v(n+1)` mới, giữ nguyên bản cũ. | `TASK 05R`, `M00`, `M18`, `M11` |
| `R-16` | Đa hình Reading và khả năng mở rộng | Nhóm có passage nhiều loại, phải thêm Listening về sau và giữ dữ liệu cũ. | Cao | Cao | High | Kiểm thứ tự, tham chiếu, câu độc lập/nhóm và hợp đồng Section/Part ở 05R. Xác minh lỗi import Part 6–7 trước publish. | 05R, 07R, 12R, 13R |
| `R-17` | DEMO thiếu độ phủ hoặc lẫn nội dung thật | Fixture thiếu 100 câu, ảnh/bảng hoặc văn bản đa tài liệu có thể bỏ sót lỗi. | Trung bình | Trung bình | Medium | Kiểm Full Reading 30/16/54, Mini/Practice, gói lỗi, và nhãn/cờ DEMO trước phát hành. | 06R, 12R, 13R, 15R |
| `R-18` | Autoplay Listening và sai lệch giờ | Tự phát có thể bị chặn ở Phase 2; lệch giờ ảnh hưởng deadline Reading. | Cao | Cao | Medium | Reading tính theo deadline và xử lý khóa sớm khi khôi phục; autoplay/audio recovery thuộc Phase 2. | 08R/13R; L2-02 |
| `R-19` | **Xung đột nhiều tab & xóa dữ liệu cục bộ chế độ Guest (`TASK 02.2`)** | Guest làm bài trên `IndexedDB` bị mất nếu xóa cache trình duyệt, hoặc mở cùng bài thi ở 2 tab gây ghi đè `revision`. | Trung bình | Cao | **Medium** | Dùng `BroadcastChannel` khóa tab phụ + kiểm soát `revision` đơn điệu; thông báo rõ phạm vi lưu cục bộ cho Guest và khuyến khích đồng bộ tài khoản. | `M10`, `TASK 13R` |
| `R-20` | **Thiếu lời giải / transcript / bảng quy đổi khi khung web ra mắt (`TASK 02.3`)** | Theo `CR-01`, đề mẫu hoặc đề mới nhập ban đầu có thể chưa có `explanation`, `transcript`, `translation` hoặc `ScoreConversionTable`. | Cao | Trung bình | **Medium** | Tách trường bắt buộc (đáp án, câu hỏi, media) khỏi trường làm giàu tùy chọn; Review hiển thị placeholder an toàn & Scoring fallback sang điểm thô + `%`. | `M11`, `M12`, `M22` |
| `R-21` | Trộn chuỗi điểm khác phạm vi | Dùng điểm Mini/Practice/retry hoặc tổng L&R trong chuỗi Reading. | Trung bình | Cao | Medium | Chuỗi 5–495 chỉ Full Reading đủ bảng, thống kê riêng theo mode; giữ chuỗi tổng L&R riêng ở Phase 2. | 09R, 11R, 13R |

---

## 2. Rủi ro Môi trường & Quy trình (`PRE-00`, `TASK 00`, `TASK 01`)

| Mã | Nhóm | Hiện trạng / Mô tả | Mức ảnh hưởng | Biện pháp xử lý |
| :-- | :--- | :--- | :-: | :--- |
| `R-09` | PRE-00: Python PATH stub | `python` mặc định trỏ tới Microsoft Store stub. | **Low** | Luôn gọi `C:\Users\ACER\AppData\Local\Programs\Python\Python312\python.exe` hoặc `py`. |
| `R-10` | PRE-00/T01: Công cụ & MCP | `Craft Anything` loại trừ (`NOT REQUIRED`); `Webanalyze` là `PARTIAL` (chỉ HTTP header); khác biệt đường dẫn screenshot MCP đã có workaround. | **Low** | Tuân thủ `research/environment/10_RESEARCH_TOOL_STRATEGY.md`. |
| `R-11` | Nghiên cứu website | Phòng thi và kết quả sau đăng nhập chưa quan sát trực tiếp. | **Medium** | D-T02.1-01 xác nhận giới hạn public; kiểm chứng luồng dự án bằng DEMO ở 04R–13R. |
| `R-12` | Quản lý phiên bản | `D:\TOEIC-PRACTICE` chưa khởi tạo `.git`. | **Medium** | Chờ PO duyệt `D-PO-10` để chạy `git init`. |
| `R-13` | Giấy phép OSS | Sao chép nhầm mã nguồn có license xung đột nếu khảo sát OSS ở 05R. | **Medium** | Bắt buộc kiểm tra `LICENSE_MATRIX.md`. |
| `R-14` | Phình phạm vi | Mở rộng ngoài 24 module và phạm vi L&R. | **Medium** | Mọi thay đổi ngoài `01_PROJECT_SCOPE.md` phải qua `08_DECISION_LOG.md` & PO duyệt. |


## 3. Rủi ro cập nhật từ TASK 03

| Mã | Rủi ro | P | I | Kiểm soát đề xuất / giai đoạn |
| --- | --- | --- | --- | --- |
| R-22 | Chấm cục bộ cho Guest có thể lộ đáp án. | Trung bình | Nghiêm trọng | Quyền phiên ẩn danh và chấm server; chờ nộp khi offline. OD-01, TASK 05R–13R. |
| R-23 | Dữ liệu đồng bộ trễ sau hạn hoặc xung đột phiên nhiều tab. | Cao | Cao | Chốt snapshot hợp lệ, thông báo phần chưa đồng bộ, kiểm revision và retry. OD-03, TASK 05R–13R. |
| R-24 | Nhầm phạm vi và thứ tự 04R–15R với roadmap cũ. | Trung bình | Cao | Phân biệt lịch sử và kế hoạch CR-02; trạng thái hoàn tất tài liệu không thay phê duyệt gate. |
| R-25 | Runtime vô tình đọc dữ liệu DEMO gắn cứng nếu 12R bắt đầu quá muộn. | Trung bình | Cao | Đưa lát cắt import → validate → preview → publish lên trước 07R; kiểm đề mới chạy qua TC-E2E-01. |

## 4. Kiến trúc 05R

| Mã | Rủi ro | Kiểm soát đề xuất / bằng chứng cần có |
| --- | --- | --- |
| R-26 | P95 import XLSX vượt giới hạn Node Function hoặc bộ nhớ | Parse bounded worker, job bền/lease/retry; khảo sát streaming parser/license và test file sai kiểu/kích thước. |
| R-27 | Phí web, email, staging hoặc worker vượt 50 USD | Dư địa $5 ở mức phí nền A; đo đủ ba kịch bản, bật cảnh báo spend và trình PO trước nâng gói. |
| R-28 | AST evidence offset sai Unicode hoặc stale sau sửa passage | Normalize NFC trước tính code-point range, test tiếng Việt và điều chỉnh evidence khi tạo version. |
| R-29 | SQL nháp hoặc policy có lỗi khi triển khai thực | 06R kiểm parser/migration local được ủy quyền, 13R test role/grant/RLS và transaction trên DB staging. |

[Kiến trúc bảo mật](architecture/16_SECURITY_ARCHITECTURE.md) · [Chi phí](architecture/18_DEPLOYMENT_AND_COST.md).
