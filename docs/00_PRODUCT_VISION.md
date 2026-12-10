# 00 — Product Vision

> Trạng thái: **v0.2 (CR-01 — Framework First, Content Later)** — kế thừa `TASK 00` và `TASK 01`.
> Tên sản phẩm: **chưa chốt** (placeholder: `TOEIC Practice`). Xem `08_DECISION_LOG.md` → `D-PO-01`.

## 1. Tầm nhìn

Xây dựng một website **chuyên luyện đề TOEIC Listening & Reading** với **kiến trúc hướng dữ liệu (Data-Driven Architecture)**: tách biệt hoàn toàn mã nguồn xử lý nghiệp vụ khỏi nội dung đề thi, giúp người học mô phỏng sát trải nghiệm thi thật, biết chính xác mình sai ở đâu, luyện lại đúng chỗ yếu — và giúp quản trị viên bổ sung bộ đề mới bất kỳ lúc nào mà **không cần sửa mã nguồn**.

> Một câu: *"Bộ khung luyện đề chuẩn chỉnh, tách rời dữ liệu — làm đề như thi thật, chữa đề sâu, bổ sung đề không cần chạm code."*

## 2. Vấn đề cần giải quyết

| # | Vấn đề cốt lõi | Bằng chứng / Định hướng xử lý |
| :-: | :--- | :--- |
| P1 | Thiếu trải nghiệm làm đề L&R sát thi thật (đồng hồ, audio liên tục, 7 Part cấu trúc đơn & nhóm). | Xác minh cơ chế trên 2 site tham khảo ở TASK 02–03 |
| P2 | Mất bài làm khi mất mạng, reload hoặc đóng tab giữa chừng. | Giải quyết bằng `M10 Session Persistence` (lưu kép local + server) |
| P3 | Chữa đề thiếu giải thích, thiếu transcript/bản dịch, khó lưu & luyện lại câu sai/từ vựng. | Giải quyết bằng `M12 Review Engine`, `M13`, `M14` |
| P4 | Không đo được tiến bộ theo từng Part và theo thời gian. | Giải quyết bằng `M15 Test History`, `M16 Analytics Dashboard` |
| P5 | Trải nghiệm trên điện thoại kém (audio, chọn đáp án, đọc đoạn văn dài Part 6–7). | Giải quyết bằng `M02 Design System`, `M07 Test Engine` mobile-first |
| P6 | Nội dung đề thi gắn cứng vào code hoặc sửa đề làm sai lệch lịch sử kết quả cũ. | Giải quyết bằng **Data-Driven Architecture** + **Exam Versioning** (`M18`–`M22`) |

## 3. Người dùng mục tiêu (Personas)

| Persona | Mô tả | Nhu cầu chính |
| :--- | :--- | :--- |
| **Học viên tự luyện** (chính) | Sinh viên / người đi làm luyện TOEIC Listening & Reading. | Full Test, Mini Test, Practice theo Part, chấm điểm ước tính, chữa đề chi tiết, sổ câu sai, sổ từ vựng, thống kê. |
| **Quản trị nội dung (Admin/Editor)** | Người nhập, kiểm duyệt và xuất bản bộ đề thực tế sau khi khung hoàn chỉnh. | Import hàng loạt, kiểm tra dữ liệu hợp lệ tự động, quản lý audio/ảnh/transcript/lời giải, quản lý phiên bản đề. |

## 4. Giá trị cốt lõi (Value Proposition)

1. **Framework First – Content Later**: Hoàn thiện toàn bộ 24 module nghiệp vụ trước bằng bộ dữ liệu mẫu tự tạo (`DEMO / TEST DATA`), sẵn sàng nạp kho đề thật qua Admin bất kỳ lúc nào.
2. **Data-Driven & Zero-Code Extensibility**: Không hardcode đề thi, câu hỏi, đáp án, media hay lời giải; thêm đề mới qua Admin tự động chạy trọn vẹn mọi tính năng.
3. **Lịch sử bất biến theo phiên bản đề**: Cập nhật đề/đáp án tạo phiên bản mới mà không làm sai lệch điểm số và bài chữa cũ.
4. **Không mất bài làm**: Đồng hồ chuẩn và lưu tiến trình kép giúp khôi phục bài thi dở an toàn.
5. **Nhanh, gọn, đa thiết bị**: Tối ưu cho cả mobile và desktop, không quảng cáo gây nhiễu khi làm bài.

## 5. Mục tiêu sản phẩm & thước đo thành công (KPIs MVP)

| Mục tiêu | KPI | Ngưỡng nghiệm thu MVP |
| :--- | :--- | :--- |
| **Zero-Code Content Extensibility** | Số dòng code phải sửa khi import & xuất bản Full Reading Test mới qua Admin | **0 dòng code** (100% qua Admin/Import Engine) |
| Độ tin cậy dữ liệu mẫu (`DEMO`) | Mức độ phủ cấu trúc TOEIC Reading của bộ `DEMO / TEST DATA` | Full Reading 100 câu/75 phút, Part 5–7, câu bốn lựa chọn, nhóm chung 1–3 văn bản, Mini Reading và Practice |
| Bảo toàn bài thi | Tỷ lệ bài thi bị mất câu trả lời đã lưu | **0** lỗi mất câu trả lời |
| Chính xác chấm điểm | Sai lệch chấm đúng/sai theo phiên bản đề | **0** sai lệch (100% unit/integration test pass) |
| Hiệu năng | LCP trang làm bài trên mô phỏng mobile | ≤ 2.5 s (Core Web Vitals "Good") |

## 6. Mục tiêu / Phi mục tiêu / Anti-goals

- **Mục tiêu**: Bộ khung hoàn chỉnh website luyện đề TOEIC L&R gồm 24 module (`M01`–`M24`), vận hành đầy đủ bằng dữ liệu mẫu `DEMO / TEST DATA`.
- **Phi mục tiêu**: Khóa học tiếng Anh, Speaking & Writing, luyện giao tiếp, mạng xã hội, diễn đàn, nền tảng học tiếng Anh tổng hợp.
- **Anti-goals**:
  - Hardcode bất kỳ câu hỏi, đáp án, bộ đề, đường dẫn audio/ảnh hoặc lời giải nào trong mã nguồn.
  - Sao chép trái phép đề/audio/hình ảnh/mã nguồn từ `dauenglish.com`, `byetoeic.com` hoặc ETS.
  - Đáp án lộ ra phía client trước khi nộp bài.
  - Sửa đề thi làm sai lệch kết quả/lịch sử của các lượt thi trước đó.
  - Tuyên bố "điểm TOEIC chính thức" — điểm chỉ là **ước tính**.

## 7. Nguyên tắc phát triển bắt buộc

Framework First – Content Later · Data-Driven Architecture (Zero Hardcode) · Research First (Focused on UX & Architecture) · Design Before Implementation · Evidence-based Decisions · Modular Architecture · Security by Design · Mobile Responsive · Performance First · TDD khi phù hợp · Không sao chép trái phép · Không vượt rào kiểm soát truy cập · Không tự chuyển task khi chưa được duyệt.


## Cập nhật TASK 03

[PRD](product/01_PRODUCT_REQUIREMENTS_DOCUMENT.md) cụ thể hóa vòng chọn đề, cấu hình, làm, nộp, chấm, chữa, ôn và theo dõi. Guest làm đề được cấp quyền; Learner theo dõi lịch sử cá nhân; PO đưa đề mới lên kho qua Admin. Đối chiếu tiêu chí thành công và tải đề xuất tại [NFR](product/03_NON_FUNCTIONAL_REQUIREMENTS.md).


**CR-02.** Phase 1 phát hành Reading; Listening thuộc Phase 2. Xem [phạm vi Reading](product/READING_FIRST_SCOPE.md).
