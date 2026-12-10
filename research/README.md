# Research Workspace — TOEIC Listening & Reading Platform

> Thư mục lưu trữ toàn bộ bằng chứng kiểm chứng môi trường, phân tích website tham khảo, khảo sát mã nguồn mở và đối sánh sản phẩm.
> Cập nhật: **2026-12-09 (`TASK 02.4 — History, Analytics & Research Consolidation`)**.

## 1. Cấu trúc thư mục `research/`

```text
research/
├── README.md                          # Chỉ mục nghiên cứu & quy tắc thu thập bằng chứng (file này)
├── environment/                       # [TASK 01] 11 báo cáo kiểm chứng thực tế hệ sinh thái công cụ nghiên cứu
├── 02.1-test-library-and-exam-engine/ # [TASK 02.1] 10 báo cáo + 4 screenshots (Test Library, Config, Test Engine, 7-Part Renderer)
├── 02.2-audio-timer-session/          # [TASK 02.2] 12 báo cáo (Audio Engine, Timer Engine, Session Engine, Edge Cases)
├── 02.3-scoring-and-review/           # [TASK 02.3] 14 báo cáo (Submission, Scoring, Conversion, Review, Wrong Answers, Vocab, Reporting)
├── 02.4-history-analytics/            # [TASK 02.4] 9 báo cáo (History, Dashboard, Analytics, Progress, Recommendations, Admin/Import)
├── final/                             # [TASK 02.4 Consolidation] 10 báo cáo tổng hợp toàn giai đoạn nghiên cứu & PRD Input
├── dauenglish/                        # [TASK 02] Lưu trữ bổ sung (nếu cần)
├── byetoeic/                          # [TASK 03] Lưu trữ bổ sung (nếu cần)
├── repositories/                      # [TASK 04] Khảo sát repository mã nguồn mở & ma trận giấy phép (chưa chạy)
├── technical/                         # Tổng hợp kiến trúc kỹ thuật & mẫu thiết kế rút ra từ nghiên cứu
├── comparison/                        # [TASK 05] Đối sánh trực tiếp Đậu English vs. ByeTOEIC & đề xuất cải tiến
└── screenshots/                       # Ảnh chụp màn hình `TASK 01`
```

## 2. Danh mục báo cáo `TASK 01` (`research/environment/`)

1. [01_ENVIRONMENT_VERIFICATION.md](environment/01_ENVIRONMENT_VERIFICATION.md) — Tổng quan môi trường, đối chiếu tài liệu kế thừa & kết quả tổng hợp.
2. [02_BROWSER_AGENT_TEST.md](environment/02_BROWSER_AGENT_TEST.md) — Kiểm chứng Antigravity Browser Agent (8/8 năng lực trên cả 2 website).
3. [03_PLAYWRIGHT_MCP_TEST.md](environment/03_PLAYWRIGHT_MCP_TEST.md) — Kiểm chứng Playwright MCP (DOM snapshot, interaction, network, responsive).
4. [04_CHROME_DEVTOOLS_TEST.md](environment/04_CHROME_DEVTOOLS_TEST.md) — Kiểm chứng Chrome DevTools MCP (CSS cascade, console, network, CWV trace).
5. [05_REA_TEST.md](environment/05_REA_TEST.md) — Kiểm chứng REA MCP & CLI (Evidence capture, redaction, bundle export/readback).
6. [06_CRAFT_ANYTHING_TEST.md](environment/06_CRAFT_ANYTHING_TEST.md) — Kiểm chứng trạng thái Craft Anything & phương án thay thế Clean Room.
7. [07_WEBANALYZE_TEST.md](environment/07_WEBANALYZE_TEST.md) — Kiểm chứng Webanalyze CLI & phân biệt nhận diện trực tiếp vs. suy luận.
8. [08_WEBSITE_ACCESS_TEST.md](environment/08_WEBSITE_ACCESS_TEST.md) — Kiểm chứng khả năng truy cập & ranh giới xác thực của Đậu English và ByeTOEIC.
9. [09_TOOL_CAPABILITY_MATRIX.md](environment/09_TOOL_CAPABILITY_MATRIX.md) — Ma trận năng lực, độ chồng lấp và phân loại `PASS/PARTIAL/FAIL/NOT REQUIRED`.
10. [10_RESEARCH_TOOL_STRATEGY.md](environment/10_RESEARCH_TOOL_STRATEGY.md) — Chiến lược phối hợp công cụ Chính / Bổ trợ & quy tắc đạo đức cho `TASK 02–04`.
11. [11_RESEARCH_READINESS_REPORT.md](environment/11_RESEARCH_READINESS_REPORT.md) — Báo cáo đánh giá mức độ sẵn sàng chuyển sang `TASK 02` (Gate `G1`).

## 3. Quy tắc đạo đức & bảo mật bằng chứng (Research Protocol)

- **Không vượt rào xác thực**: Khi gặp màn hình/hộp thoại yêu cầu đăng nhập, paywall (`PRO`), hoặc phản hồi `HTTP 401`, dừng ngay và ghi nhận ranh giới; nếu cần khảo sát sâu hơn phải do Product Owner đăng nhập thủ công.
- **Không giải/vượt CAPTCHA**: Tuyệt đối không can thiệp bất kỳ cổng chống bot / Cloudflare Turnstile nào.
- **Không sao chép tài sản trí tuệ**: Không tải hoặc lưu hàng loạt câu hỏi, đoạn văn, file audio, hình ảnh đề thi có bản quyền. Chỉ chụp ảnh bố cục giao diện và ghi nhận cấu trúc chức năng/UX.
- **Khử nhạy cảm (Sanitization)**: Mọi log Console và Network lưu vào Markdown phải loại bỏ cookie, token, session ID, Cloudflare ray/challenge token.
