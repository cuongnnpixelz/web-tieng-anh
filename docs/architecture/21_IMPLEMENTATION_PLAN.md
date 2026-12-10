# 21 — Lộ trình theo module

Theo [Roadmap Reading](../product/READING_IMPLEMENTATION_ROADMAP.md), mỗi lát cắt có test/cổng PO. 05R bàn giao tài liệu, 06R chỉ mở khi được yêu cầu.

| Thứ tự | Đầu ra và điều kiện chuyển |
| --- | --- |
| 06R Foundation | Pin tech stack được duyệt; scaffold, SSR/API, test harness, schema/migrations trên local được ủy quyền ở task đó, actor/Auth, CSS token 04R. Seed DEMO qua cùng normalizer/validator/publish use case (CLI phát triển, không sao chép fixture client). |
| 12R lát cắt đầu | Một upload XLSX/JSON hoặc fixture chuẩn đi qua validate, preview, Draft, Published. Route tối giản cho đường xuất bản, worker bền, lỗi field map. Bắt buộc có đề Published data-driven trước kiểm 07R. |
| 07R | Library/Config, manifest pin, renderer cả Part 5–7, timer display adapter, selection/flags/navigation. |
| 08R | Deadline/elapsed, local draft/ACK, idempotent batch, multi-tab và restore, lock deadline. |
| 09R | Submit và worker scoring có một kết quả, versioned conversion optional. |
| 10R | Review, giải thích, dịch, dẫn chứng; kiểm vertical slice import → publish → exam → submit → score → review, kể cả key không có trong payload thi. |
| 11R | History, dashboard, Analytics, sổ sai/từ, retry và mục tiêu Reading. |
| 12R hoàn thiện | Mapping/rollback gói, media quarantine, version workflow đầy đủ, quản trị/báo lỗi. |
| 13R | Contract, security, benchmark, regression v1/v2 và Zero-Code Reading Onboarding. |
| 14R, 15R | Nội dung do PO bổ sung; sau đó triển khai, backup/restore, ngân sách và giám sát khi được duyệt. |

Không đợi Admin hoàn thiện để chạy engine: 06R seed dữ liệu tách rời qua application contract, 12R sớm chứng minh dùng được từ đường import, 10R hoàn tất lát cắt End-to-End. Khi một gate sau 05R chưa duyệt, ghi backlog thay vì bắt đầu phần đó.
