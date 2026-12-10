# 19 — Kế hoạch kiểm thử

| Tầng | Bằng chứng cần có ở 06R–13R |
| --- | --- |
| Unit | Mode policy (Full 100/75, Practice subset/untimed, Mini trọn nhóm), trạng thái timer với fake clock, text/block/evidence Unicode, import normalize, scoring đúng/sai/trống và key version. Vector 4 câu: 2 đúng/1 sai/1 trống → 50%. |
| Integration + database | Transaction publish clone/rollback/cạnh tranh, composite FK phiên/câu/key, quyền DB, chốt submitted snapshot, worker lease và retry. Chạy 30 lần các ca near-deadline theo NFR-02; không mất ACK, không chấm trùng. |
| API contract | Validate request/response theo OpenAPI, lỗi và Retry-After, pagination stable, hash idempotency, filter owner, revision, không có trường key/translation/evidence trong DTO thi. Kiểm route admin và media scoped. |
| Import | Excel/JSON đồng nhất fingerprint; gói ngắn hợp lệ, 100 câu đủ 30/16/54, thiếu option, key trỏ sai, Part 6 thiếu marker, Part 7 passage sai thứ tự, asset pending, lỗi theo worksheet/dòng, preview stale, duplicate không tạo Draft mới. |
| E2E | Zero-code demo import/publish → Library → Full Practice/Mini → F5/reload và multi-tab → nộp/chấm/chữa, publish v2 khi còn v1 và bảo toàn lịch sử; test Guest chưa login và Learner; đổi đồng hồ, sleep giả lập, offline trước hạn rồi online sau hạn, mất ACK và retry cũ. |
| Accessibility | Tab/radio labels, đọc passage split/stack, focus restore, timer announcements theo ngưỡng, reduced-motion. Chromium và thiết bị mobile/Safari khi có; đối chiếu ảnh 04R. |
| Security và load | Role/owner matrix, CSRF/session cookies, upload sai kiểu, kiểm log/DTO, thử phiên cùng deadline và 100 phiên/25 nộp theo [NFR](../product/03_NON_FUNCTIONAL_REQUIREMENTS.md). |

Vitest và Playwright là ứng viên, kiểm DB integration trên môi trường phát triển dùng dữ liệu DEMO mới sau khi 06R được mở. 05R chỉ kiểm schema/static coverage. Tách artifact của 04R khỏi test production, không ghi kết quả test giả.
