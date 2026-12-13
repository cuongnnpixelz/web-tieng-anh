# CR10 — Feature Parity Matrix

Trạng thái nghiệm thu tích hợp còn chờ hai vòng cuối; cập nhật bằng chứng ở báo cáo bàn giao. `COMPLETE` là chức năng đã tồn tại/đã triển khai nhưng chưa đồng nghĩa nghiệm thu toàn diện. `KEEP_DEFAULT` giữ quy tắc đúng hiện có. `BLOCKED` chỉ dùng khi có trở ngại cụ thể. `VERIFIED` chỉ chốt theo phạm vi kiểm chứng có dẫn chứng.

Ký hiệu tham khảo: **M** = quan sát mới ngày 13/12; **H** = bằng chứng CR09 ngày 12/12; **?** = chưa kiểm chứng. Chi tiết/mẫu và giới hạn ở [nghiên cứu](01_REFERENCE_RESEARCH.md). Không coi `?` là không có tính năng.

| Chức năng | Đậu | Bye | Pro | Local | Thực hiện/bằng chứng |
|---|---|---|---|---|---|
| Phân loại năm/bộ/Test, tìm/lọc | M | M | M | COMPLETE | Metadata Published, filter/cursor giữ đúng bộ lọc. |
| Chưa làm/đang làm/hoàn thành | H | H | M | COMPLETE | Thêm trạng thái đang làm/chưa bắt đầu, ưu tiên phiên active. |
| Số câu/thời gian và phiên bản | M | M | M | KEEP_DEFAULT | Dữ liệu Admin, không hardcode danh sách đề. |
| Kết quả lần gần nhất | M | M | M | COMPLETE | Accuracy hiện hữu; link kết quả chính xác phụ thuộc projection an toàn. |
| Tiếp tục, làm lại, chọn mode | M | M | M | COMPLETE | Link phiên hiện có; locked chuyển trạng thái chấm; retry giữ quy tắc server. |
| Practice Part, thời gian tùy chọn | M | M | M | COMPLETE | Giữ cấu hình và thời gian không giới hạn mặc định. |
| Luyện từng câu/nhóm | M | M | M | COMPLETE | Part 6–7 hiện nhóm mặc định, có chuyển từng câu. |
| Kiểm tra từng câu/cả nhóm | H | M | ? | COMPLETE | Dùng SessionSync ACK/revision, khóa lựa chọn sau check. |
| Hiện đáp án ngay tùy chọn | M | H | ? | COMPLETE | Opt-in, chống gọi lặp và dừng khi offline/locked. |
| Đồng hồ Practice | H | H | M | KEEP_DEFAULT | Timer server, pause chỉ khi quy tắc hiện hữu cho phép. |
| Smart dictionary, giỏ từ | H | H | H | COMPLETE | Kế thừa CR09; Mock guard cả API/SQL. |
| Bản dịch câu/phương án/đoạn | H | H | H | COMPLETE | Nguồn biên soạn hoặc cache AI hợp lệ; không dựng bản dịch giả khi thiếu. |
| Dẫn chứng văn bản/bảng | H | H | H | COMPLETE | Anchor version/passage/block/field, xác minh NFC/code point. |
| Tô sáng, gạch chân, annotator | M | H | H | COMPLETE | Device-local theo version/câu; CSS Highlights giữ text/evidence DOM. |
| Ghi chú cá nhân/lưu câu | M | M | H | COMPLETE | Practice device-local; Review/sổ server hiện hữu; vị trí lưu được ghi rõ. |
| Đánh dấu xem lại | M | H | H | KEEP_DEFAULT | Theo phiên và autosave hiện hữu. |
| Cỡ chữ, chiều rộng, toàn màn hình | H | M | M | COMPLETE | Giữ đọc rộng/tập trung, thêm Fullscreen API với fallback. |
| Phím tắt | ? | ? | ? | COMPLETE | A–D/F/[/] khi làm; [/] khi chữa; bỏ qua input/popup/dialog. |
| Full Reading và Mini | M | M | M | KEEP_DEFAULT | Full100/75, Mini theo preset đã xuất bản. |
| Progress, navigator, timeout | H | H | M | KEEP_DEFAULT | Thêm progress semantic; giữ timer/scoring/session engine. |
| Lưu/khôi phục, lease/revision/offline | ? | ? | M | KEEP_DEFAULT | Không thay sync contract, kiểm hồi quy native. |
| Xác nhận nộp, tự nộp, chấm server | H | H | M | KEEP_DEFAULT | Không AI-scoring; answer key theo version đã ghim. |
| Mock không lộ đáp án/lời giải/dịch | ? | ? | M-UI | COMPLETE | Kiểm dữ liệu HTTP/SQL và guard cross-scope; không suy từ UI đối thủ. |
| Part5 bốn đáp án/đúng-sai/lời giải | H | H | H | KEEP_DEFAULT | Giữ feedback hiện hữu dưới từng câu. |
| Part6 nhóm4/trái-phải/blank đồng bộ | M | M | M | COMPLETE | Nhóm, blank-click, cuộn/focus câu tương ứng. |
| Part7 Single/Double/Triple | H | H | M-mẫu | COMPLETE | Structured text/table/rich blocks, nhóm câu bên phải. |
| Email/bảng/lịch/chat/hóa đơn | H | H | H | COMPLETE | Giữ renderer cấu trúc hiện hữu; OCR sửa theo nguồn local. |
| Số câu ETS101–200 | H | H | M | COMPLETE | Formatter hiển thị dùng chung: ordinal1–100 thành101–200, nhãn inline131 giữ131; dữ liệu/vị trí/ID không đổi. |
| AI dạng câu/steps/đúng-sai/ngữ pháp | H | H | H | COMPLETE | Mở rộng optional schema, giữ cache hợp lệ cũ. |
| AI dịch/paraphrase/từ/mẹo/evidence | H | H | H | COMPLETE | Structured validation, UI, table field evidence. |
| AI cache-first/dedupe/timeout/quota/budget | ? | ? | ? | COMPLETE | Không đổi canonical keys; không provider thật/hàng loạt trong nghiệm thu. |
| Result đúng/sai/trống/time/theo Part | H | H | H | KEEP_DEFAULT | Giữ kết quả tính server và test projection. |
| Điểm Reading | H | H | H | KEEP_DEFAULT | Chỉ bảng quy đổi đã nhập/nguồn phù hợp; thiếu thì thông báo. |
| Review lọc sai/trống/toàn bộ | H | H | H | COMPLETE | Giữ bộ lọc, nhóm chỉ hiện các câu khớp trong nhóm đang đọc. |
| Review dịch/AI/evidence/ghi chú/lưu từ | H | H | H | COMPLETE | Tái sử dụng công cụ và cache; không gọi AI bulk tự động. |
| Luyện lại câu sai/làm lại đề | H | H | H | KEEP_DEFAULT | Giữ engine/version/sổ câu sai hiện hữu. |
| Audit toàn kho OCR/cấu trúc | — | — | — | COMPLETE | 27 Published packages, choices/keys/blanks/groups/ranges/runtime; không chỉ một Test. |
| Sửa OCR có thể xác minh | — | — | — | COMPLETE | Hai đợt:18 đoạn/3 prompt trên15 đề; backup/copy/publish/keys/scoring/pinning có bằng chứng. |
| Phân loại nguồn và rủi ro OCR | — | — | — | COMPLETE | Đủ150 mục nguồn và141 rủi ro prompt/options; zero chưa phân loại/lỗi đã xác nhận còn mở. test-1-rc đã khôi phục nguồn. Không đồng nghĩa soát thủ công mọi ký tự. |
| Listening/FSRS/Tutor/cộng đồng/thanh toán | — | — | — | KEEP_DEFAULT | Ngoài CR10, không mở rộng hoặc xóa module hiện hữu. |

Ma trận không tuyên bố website local tốt hơn mọi phương diện so với đối thủ. Các trạng thái COMPLETE phải được đối chiếu với kết quả final rounds và các giới hạn nội dung/provider trong báo cáo cuối.
