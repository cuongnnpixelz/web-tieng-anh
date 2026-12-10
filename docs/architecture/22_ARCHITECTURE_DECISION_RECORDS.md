# 22 — Architecture Decision Records

| ADR | Quyết định | Trạng thái và hệ quả |
| --- | --- | --- |
| ADR-001 | Đề xuất Next.js/TypeScript + Supabase PostgreSQL/Auth/Storage, Vercel Pro web, modular monolith. | **Proposed — chờ PO duyệt**. Có đường Node self-host và private contracts. Cần spike pool/auth/worker, không pin package tại 05R. |
| ADR-002 | PostgreSQL quan hệ + JSON block AST cho nội dung Reading. | Proposed. Cần versioned validator và evidence Unicode; giảm coupling editor. |
| ADR-003 | Server deadline, IDB hybrid, revision và khóa transaction. | Quy tắc PO xác nhận: timed chỉ chấm delta server đã nhận hợp lệ; triển khai cụ thể proposed. Mất mạng cần phân biệt local/ACK; ít nhất một worker retry. |
| ADR-004 | Cookie cùng origin, quyền owner, Guest chuyển tài khoản sau MVP. | Hoãn chuyển đã xác nhận. Thiết kế auth/email, TTL và retention proposed. |
| ADR-005 | Immutable test version và score table version, REST strict projection. | Proposed, kế thừa CR-01. Tăng lưu trữ nhưng bảo toàn lịch sử; production grants và sanitization qua test. |
| ADR-006 | Excel/JSON một pipeline, ngân sách 50 USD/tháng tính riêng tên miền. | Mục tiêu giá đã xác nhận, deployment và thresholds proposed. Kịch bản tải cao đo trước chốt. |

Mốc **Approved** cần PO ghi nhận thuật ngữ và ngày. Việc bàn giao tài liệu không suy ra duyệt mockup 04R, G2.4/G3 hoặc ADR. Danh sách cần duyệt: stack/chi phí overage, retention/backup RPO/RTO, auth channel và Admin MFA, giới hạn Practice/import và default rate limits. Không chạy migration, không provisioning, không chuyển 06R tự động.
