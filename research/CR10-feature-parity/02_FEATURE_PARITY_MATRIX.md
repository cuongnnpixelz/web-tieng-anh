# CR10 — Feature Parity Matrix

Nghiệm thu tích hợp đã qua hai vòng production cuối liên tiếp sau mọi sửa đổi: mỗi vòng28 Playwright,260 Vitest không bỏ qua,7 kiểm thử audit OCR, typecheck/lint, kiểm22 tài nguyên client và READ ONLY toàn catalog190 phiên bản; so16 ảnh chuẩn không cập nhật. [Bằng chứng và giới hạn](../../docs/implementation/CR10_BROWSER_TESTS.md). `COMPLETE` là chức năng đã tồn tại/đã triển khai; `VERIFIED` chỉ áp dụng phạm vi test/nguồn nêu trong từng dòng. `KEEP_DEFAULT` giữ quy tắc đúng hiện có. `BLOCKED` chỉ dùng khi có trở ngại cụ thể.

Ký hiệu tham khảo: **M** = quan sát mới ngày 13/12; **H** = bằng chứng CR09 ngày 12/12; **?** = chưa kiểm chứng. Chi tiết/mẫu và giới hạn ở [nghiên cứu](01_REFERENCE_RESEARCH.md). Không coi `?` là không có tính năng.

| Chức năng | Đậu | Bye | Pro | Local | Thực hiện/bằng chứng |
|---|---|---|---|---|---|
| Phân loại năm/bộ/Test, tìm/lọc | M | M | M | COMPLETE | Metadata Published, filter/cursor giữ đúng bộ lọc. |
| Chưa làm/đang làm/hoàn thành | H | H | M | VERIFIED | Unit catalog và browser completed filter; thêm trạng thái đang làm/chưa bắt đầu, ưu tiên phiên active. |
| Số câu/thời gian và phiên bản | M | M | M | KEEP_DEFAULT | Dữ liệu Admin, không hardcode danh sách đề. |
| Kết quả lần gần nhất | M | M | M | COMPLETE | Accuracy hiện hữu; link kết quả chính xác phụ thuộc projection an toàn. |
| Tiếp tục, làm lại, chọn mode | M | M | M | COMPLETE | Link phiên hiện có; locked chuyển trạng thái chấm; retry giữ quy tắc server. |
| Practice Part, thời gian tùy chọn | M | M | M | COMPLETE | Giữ cấu hình và thời gian không giới hạn mặc định. |
| Luyện từng câu/nhóm | M | M | M | VERIFIED | Native browser Part6/7; hiện nhóm mặc định, có chuyển từng câu. |
| Kiểm tra từng câu/cả nhóm | H | M | ? | VERIFIED | Native browser/SQL; SessionSync ACK/revision, khóa lựa chọn sau check và retry không nhân đôi. |
| Hiện đáp án ngay tùy chọn | M | H | ? | VERIFIED | Browser opt-in/offline/reconnect; chống gọi lặp và dừng khi offline/locked. |
| Đồng hồ Practice | H | H | M | KEEP_DEFAULT | Timer server, pause chỉ khi quy tắc hiện hữu cho phép. |
| Smart dictionary, giỏ từ | H | H | H | COMPLETE | Kế thừa CR09; Mock guard cả API/SQL. |
| Bản dịch câu/phương án/đoạn | H | H | H | COMPLETE | Nguồn biên soạn hoặc cache AI hợp lệ; không dựng bản dịch giả khi thiếu. |
| Dẫn chứng văn bản/bảng | H | H | H | COMPLETE | Anchor version/passage/block/field, xác minh NFC/code point. |
| Tô sáng, gạch chân, annotator | M | H | H | VERIFIED | Browser reload/version anchors; device-local theo version/câu, CSS Highlights giữ text/evidence DOM. |
| Ghi chú cá nhân/lưu câu | M | M | H | VERIFIED | Native persistence và notebook component/storage-denied/mobile; Practice device-local, Review/sổ server hiện hữu. |
| Đánh dấu xem lại | M | H | H | KEEP_DEFAULT | Theo phiên và autosave hiện hữu. |
| Cỡ chữ, chiều rộng, toàn màn hình | H | M | M | COMPLETE | Giữ đọc rộng/tập trung, thêm Fullscreen API với fallback. |
| Phím tắt | ? | ? | ? | COMPLETE | A–D/F/[/] khi làm; [/] khi chữa; bỏ qua input/popup/dialog. |
| Full Reading và Mini | M | M | M | KEEP_DEFAULT | Full100/75, Mini theo preset đã xuất bản. |
| Progress, navigator, timeout | H | H | M | KEEP_DEFAULT | Thêm progress semantic; giữ timer/scoring/session engine. |
| Lưu/khôi phục, lease/revision/offline | ? | ? | M | KEEP_DEFAULT | Không thay sync contract, kiểm hồi quy native. |
| Xác nhận nộp, tự nộp, chấm server | H | H | M | KEEP_DEFAULT | Không AI-scoring; answer key theo version đã ghim. |
| Mock không lộ đáp án/lời giải/dịch | ? | ? | M-UI | VERIFIED | Native browser/HTTP/SQL, toàn100 content windows và cross-scope/Admin/media; ranh giới filesystem/DB Owner nằm ngoài HTTP. |
| Part5 bốn đáp án/đúng-sai/lời giải | H | H | H | KEEP_DEFAULT | Giữ feedback hiện hữu dưới từng câu. |
| Part6 nhóm4/trái-phải/blank đồng bộ | M | M | M | VERIFIED | Browser nhóm, blank-click, radio focus; visual desktop/tablet/mobile sáng/tối. |
| Part7 Single/Double/Triple | H | H | M-mẫu | VERIFIED | Native browser đủ1/2/3 đoạn, group checks và16 visual views chung Part6–7; dữ liệu DEMO. |
| Email/bảng/lịch/chat/hóa đơn | H | H | H | COMPLETE | Giữ renderer cấu trúc hiện hữu; OCR sửa theo nguồn local. |
| Số câu ETS101–200 | H | H | M | VERIFIED | Unit toàn1–200, UI và native browser; ordinal1–100 thành101–200, nhãn inline131 giữ131; dữ liệu/vị trí/ID không đổi. |
| AI dạng câu/steps/đúng-sai/ngữ pháp | H | H | H | COMPLETE | Mở rộng optional schema, giữ cache hợp lệ cũ. |
| AI dịch/paraphrase/từ/mẹo/evidence | H | H | H | COMPLETE | Structured validation, UI, table field evidence. |
| AI cache-first/dedupe/timeout/quota/budget | ? | ? | ? | COMPLETE | Không đổi canonical keys; không provider thật/hàng loạt trong nghiệm thu. |
| Result đúng/sai/trống/time/theo Part | H | H | H | KEEP_DEFAULT | Giữ kết quả tính server và test projection. |
| Điểm Reading | H | H | H | KEEP_DEFAULT | Chỉ bảng quy đổi đã nhập/nguồn phù hợp; thiếu thì thông báo. |
| Review lọc sai/trống/toàn bộ | H | H | H | COMPLETE | Giữ bộ lọc, nhóm chỉ hiện các câu khớp trong nhóm đang đọc. |
| Review dịch/AI/evidence/ghi chú/lưu từ | H | H | H | COMPLETE | Tái sử dụng công cụ và cache; không gọi AI bulk tự động. |
| Luyện lại câu sai/làm lại đề | H | H | H | KEEP_DEFAULT | Giữ engine/version/sổ câu sai hiện hữu. |
| Audit toàn kho OCR/cấu trúc | — | — | — | VERIFIED | 27 Published/2.518 câu/10.072 lựa chọn, snapshot190 versions; schema/keys/blanks/groups/runtime READ ONLY,0 lỗi cấu trúc. |
| Sửa OCR có thể xác minh | — | — | — | VERIFIED | 22 đoạn/3 prompt riêng biệt trên18 đề, gồm4 đoạn sửa bổ sung cuối; hai hồi quy đã khôi phục.0 lỗi xác nhận còn mở trong phạm vi phát hiện, không chứng nhận mọi ký tự. |
| Phân loại nguồn và rủi ro OCR | — | — | — | VERIFIED | 150 mục nguồn/141 rủi ro prompt được gắn lại với bản hiện hành;166 cảnh báo thô/68 regex có quyết định.0 chưa phân loại; nguồn legacy khôi phục. [Phạm vi nguồn](../../artifacts/CR10/ocr-current-source-reconciliation.json). |
| Listening/FSRS/Tutor/cộng đồng/thanh toán | — | — | — | KEEP_DEFAULT | Ngoài CR10, không mở rộng hoặc xóa module hiện hữu. |

Ma trận không tuyên bố website local tốt hơn mọi phương diện so với đối thủ. Các trạng thái VERIFIED chứng nhận hành vi trong phạm vi kiểm chứng, không tự chứng nhận chất lượng ngôn ngữ provider thật hoặc mọi dữ liệu nhập. Các trạng thái COMPLETE phải được đọc cùng kết quả final rounds và các giới hạn trong báo cáo cuối.
