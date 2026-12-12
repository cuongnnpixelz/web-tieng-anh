# CR-06 — Practice Mode & Mock Test Mode Test Report

> Ngày kiểm thử: **2026-12-10**

## 1. Kiểm thử tự động (Typecheck, Lint, Unit, Build)
| Kiểm tra | Lệnh | Kết quả |
| --- | --- | --- |
| TypeScript | `npx tsc --noEmit` | **PASS** (0 lỗi) |
| ESLint | `npm.cmd run lint` | **PASS** (0 lỗi) |
| Unit Tests | `npx vitest run tests/unit` | **PASS** (8 files, 43/43 tests) |
| Production Build | `npm.cmd run build` | **PASS** |

## 2. Kiểm thử E2E Playwright & API trên `http://127.0.0.1:3000`
Thực hiện trên PostgreSQL 17.7 local (`reading_cr05_engine_final`) và Next.js 16.5.1 production server:
- **Practice trước kiểm tra**: chọn đáp án, nút **Kiểm tra** hoạt động, không lộ đáp án/màu/lời giải (`01-practice-before-check.png`).
- **Practice trả lời đúng** (`TEST 1 RC` câu 101): tô xanh lá, hiện `Chính xác`, khóa lựa chọn (`02-practice-correct.png`).
- **Practice trả lời sai & thiếu lời giải** (`TEST 1 RC` câu 102): tô đỏ đáp án chọn, xanh lá đáp án đúng, hiện `Chưa đúng` và thông báo `"Chưa có lời giải cho câu này."` (`03-practice-incorrect.png`).
- **Reload & điều hướng**: tải lại trang và chuyển câu vẫn giữ trạng thái khóa và lời giải đã kiểm tra.
- **Practice Part 7 có dẫn chứng** (`demo-10r-reading-review` câu 9): highlight `11` thẻ `<mark data-evidence>` trong PassagePanel (`04-practice-part7-evidence.png`).
- **Mock Test đang làm** (`TEST 1 RC` Full Reading): không có nút Kiểm tra, không lộ màu/lời giải, đổi đáp án tự do trước khi nộp (`05-mock-test-in-progress.png`).
- **Bảo mật API**: gọi `POST /api/v1/exam-sessions/{mockId}/check-answer` trong Mock Test bị từ chối với HTTP `403` (`CHECK_ONLY_IN_PRACTICE`).
- **Mock Test xác nhận & sau nộp**: hộp thoại hiển thị tổng câu, đã trả lời, bỏ trống, đánh dấu, thời gian còn lại (`06-mock-test-submit-dialog.png`); sau nộp chuyển sang kết quả và mở Review Engine (`07-mock-test-after-submit.png`).
- **Analytics tách biệt**: `/api/v1/analytics/progress` trả về `practice_stats` riêng biệt (`checked: 14`, `correct: 5`, `incorrect: 9`), 0 lỗi console/pageerror.

## 3. Ảnh kiểm thử thực tế (`artifacts/CR06/`)
- [01-practice-before-check.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/01-practice-before-check.png)
- [02-practice-correct.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/02-practice-correct.png)
- [03-practice-incorrect.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/03-practice-incorrect.png)
- [04-practice-part7-evidence.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/04-practice-part7-evidence.png)
- [05-mock-test-in-progress.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/05-mock-test-in-progress.png)
- [06-mock-test-submit-dialog.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/06-mock-test-submit-dialog.png)
- [07-mock-test-after-submit.png](file:///d:/TOEIC-PRACTICE/artifacts/CR06/07-mock-test-after-submit.png)
