# 02 — Feature Backlog

> Trạng thái: **CR-02 — Reading First; tiếp tục áp dụng Framework First – Content Later**.
> [FR/RTM](product/08_REQUIREMENTS_TRACEABILITY_MATRIX.md) truy vết phạm vi CR-02. P0/P1 và nhãn MVP áp dụng cho Reading; các mục chuyển kỳ có ID L2 ở [Listening Phase 2](product/LISTENING_PHASE_2_BACKLOG.md).

## F1 — Khung & Kho đề (`M01`, `M02`, `M04`, `M05`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F1.1 | Application Shell & Navigation responsive | MVP | `M01`, `M02` | |
| F1.2 | Danh sách bộ đề & bài thi (đọc động từ DB) | MVP | `M05` | Không hardcode danh sách đề |
| F1.3 | Phân loại đề (Full / Mini / Practice Part, bộ đề, độ khó) | MVP | `M05` | |
| F1.4 | Tìm kiếm, bộ lọc & phân trang | MVP | `M05` | |
| F1.5 | Trạng thái đề: chưa làm / đang làm dở / đã làm (+ điểm gần nhất) | MVP | `M05` | |
| F1.6 | Dashboard học viên (tóm tắt tiến độ, bài làm dở, lối tắt ôn câu sai) | MVP | `M04` | |
| F1.7 | Gợi ý đề tiếp theo theo điểm yếu | P2 | `M04` | Mở rộng sau MVP |
| F1.8 | Bookmark bộ đề yêu thích | P3 | `M05` | Mở rộng |

## F2 — Hệ thống luyện đề (`M06` – `M10`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F2.1 | Full Reading 100 câu/75 phút, Mini Reading preset, Practice 1/nhiều Part 5–7 | MVP | `M06` | Full L&R ở L2-04 |
| F2.2 | Test Engine Part 5–7, passage đơn/kép/ba, ảnh/bảng, bốn lựa chọn | MVP | `M07` | Part 1–4 ở L2-01 |
| F2.3 | Bảng điều hướng câu hỏi & Đánh dấu câu hỏi (Flag) | MVP | `M07` | |
| F2.4 | Audio Engine, player, preload, timestamp và khôi phục audio | Phase 2 | `M08` | L2-02 |
| F2.5 | Timer Engine: đếm ngược theo `deadline_at` (chống drift tab nền/sleep), đếm xuôi Practice, cảnh báo & auto-submit 1 lần | MVP | `M09` | Tự động nộp khi hết giờ (`TASK 02.2`) |
| F2.6 | Session Persistence: tự động lưu kép (`IndexedDB` + server sync theo `revision`), hỗ trợ Guest local + multi-tab lock & khôi phục | MVP | `M10` | Cập nhật `TASK 02.1` & `02.2` (`D-T02.1-01`) |
| F2.7 | Nộp bài, cảnh báo bỏ trống và xử lý idempotent | P0 | `M11` (đọc M10) | FR-11 |
| F2.8 | Phím tắt bàn phím & chỉnh cỡ chữ Reading | P2 | `M07` | Tối ưu trải nghiệm thêm sau |
| F2.9 | Chế độ làm bài offline toàn phần (PWA) | P3 | `M10` | Mở rộng |

## F3 — Hệ thống chấm điểm (`M11`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F3.1 | Chấm điểm tự động phía server gắn với `test_version` (tách `Correct`/`Incorrect`/`Unanswered`/`NotApplicable`, quy tắc riêng Full/Practice/Mini) | MVP | `M11` | Không lộ đáp án trước khi nộp (`TASK 02.3`) |
| F3.2 | Reading ước tính 5–495 theo bảng phù hợp có version, hoặc điểm thô | MVP | `M11` | Tổng điểm L&R ở L2-05 |
| F3.3 | Đúng/sai/trống, độ chính xác, thời gian và thống kê Part 5–7 | MVP | `M11` | Listening ở L2-05 |
| F3.4 | Phân tích theo thẻ dạng câu hỏi (nếu dữ liệu đề có gắn tag) | P2 | `M11`, `M16` | |

## F4 — Chữa đề & Ghi nhớ (`M12`, `M13`, `M14`, `M23`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F4.1 | Review Reading: đáp án, giải thích phương án, ngữ pháp, từ vựng, bản dịch | MVP | `M12` | Transcript Listening ở L2-03 |
| F4.2 | Nghe lại audio theo câu/nhóm trong Review | Phase 2 | `M08`, `M12` | L2-03 |
| F4.3 | Sổ câu sai (`Wrong Answer Notebook`): lưu tự động/thủ công & **Luyện lại câu sai** | MVP | `M13` | |
| F4.4 | Từ vựng từ câu hoặc passage, nghĩa và ghi chú | MVP | `M14` | Nguồn transcript mở rộng ở Phase 2 |
| F4.5 | Báo lỗi nội dung đề (`Reporting System`) | MVP | `M23` | Đẩy về hàng đợi Admin |
| F4.6 | Highlight dẫn chứng Reading khi có tham chiếu hợp lệ | MVP | `M12` | FR-13 |

## F5 — Lịch sử & Thống kê (`M15`, `M16`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F5.1 | Lịch sử làm bài (giữ nguyên kết quả đúng theo `test_version` & `score_conversion_version` lúc thi; lọc/tìm kiếm/tiếp tục/xóa lịch sử cá nhân) | MVP | `M15` | Cập nhật `TASK 02.4` |
| F5.2 | Analytics Reading: gần nhất/cao nhất, mục tiêu, biểu đồ, thời gian và Part 5–7 | MVP | `M16`, `M04` | Tách theo mode, chuỗi 5–495 chỉ Full Reading đủ quy đổi |
| F5.3 | Recommendation Engine dựa trên 8 quy tắc nghiệp vụ (không dùng AI trả phí) & Spaced repetition | P2 / P3 | `M16`, `M13`, `M14` | Cập nhật `TASK 02.4` |

## F6 — Hệ thống Quản trị & Dữ liệu (`M17` – `M22`, `M23`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| F6.1 | Admin Dashboard (tổng quan đề, phiên bản, lượt thi, hàng đợi báo lỗi) | MVP | `M17` | |
| F6.2 | Quản lý bộ đề và version (Draft → Validating → Ready → Published → Archived) | P0 | `M18` | FR-19, FR-23 |
| F6.3 | Editor Part 5, Passage Editor Part 6–7, nhóm, câu, key, bản dịch và lời giải | MVP | `M19` | L2-01/03 cho Part 1–4 và transcript |
| F6.4 | Quản lý ảnh và nội dung bảng, dùng tham chiếu dữ liệu | MVP | `M20` | Audio ở L2-02/03 |
| F6.5 | Import Excel/JSON và tham chiếu media vào Draft | P0 | `M21` | FR-21; CSV tại OD-09 |
| F6.6 | Data Validation Engine (kiểm tra đủ Part, số câu, đáp án hợp lệ, media tồn tại trước xuất bản) | MVP | `M22` | Chặn xuất bản nếu lỗi cấu trúc |
| F6.7 | Quản lý xử lý báo lỗi nội dung từ người học | MVP | `M23`, `M17` | |
| F6.8 | DEMO Full Reading 100 câu (30/16/54), Practice và Mini Reading | MVP | `M00` | DEMO L&R 200 câu ở L2-04 |

## X — Bảo mật & Tài khoản (`M03`, `M24`)

| ID | Chức năng | Ưu tiên | Module | Ghi chú `CR-01` |
| :-- | :--- | :-: | :-: | :--- |
| X1 | Authentication (Đăng ký, đăng nhập, phiên) | MVP | `M03` | |
| X1b | Chế độ làm bài Guest / Không cần đăng nhập (`D-T02.1-01`: làm `DEMO`/đề công khai ngay, lưu tiến trình cục bộ + tùy chọn đồng bộ khi đăng nhập) | MVP | `M03`, `M06`, `M10` | Cập nhật theo `TASK 02.1` (`D-T02.1-01`) |
| X2 | Kiểm quyền, chủ sở hữu, đáp án trước nộp và giới hạn thao tác | P0 | `M24` | Ba nhóm quyền trong PRD; Editor tại OD-05 |
| X3 | Responsive đa thiết bị & Accessibility WCAG 2.2 AA luồng thi | MVP | `M02`, `M07` | |
| X4 | Trang thông tin & miễn trừ điểm ước tính | MVP | `M01` | |


Truy vết bổ sung: FR-12 quản lý bảng quy đổi qua M11/M18; FR-18 quản lý người dùng qua M17/M03/M24.

## Trạng thái thiết kế 04R

[Prototype Reading](../design/reading-prototype/index.html) đã mô phỏng F1–F6 trong phạm vi CR-02: kho, Full/Practice/Mini, Part 5–7, lưu phiên, chấm/chữa, lịch sử/thống kê, sổ ôn và luồng Admin/Import. X1/X2 về tài khoản và bảo mật production tiếp tục thuộc 05R/06R. Excel dùng fixture; JSON đọc tệp. Trạng thái triển khai sản phẩm và ưu tiên CR-02 giữ nguyên. [Bằng chứng 04R](design/reading/12_VERIFICATION_REPORT.md).

## Trạng thái thiết kế 05R

Có đặc tả exam manifest, deadline, revision và khóa nộp cho F2.5–F2.7; scoring/version của F3; CMS/import/validate và media F6; Auth/ownership X1–X2. Mục chuyển Guest sang tài khoản hoãn sau MVP. Cập nhật chính sách timed: đáp án cục bộ chưa được server tiếp nhận hợp lệ trước deadline không tính vào điểm. Thứ tự thực hiện và trạng thái triển khai giữ nguyên gate. [05R](architecture/23_ARCHITECTURE_ACCEPTANCE_REPORT.md).
