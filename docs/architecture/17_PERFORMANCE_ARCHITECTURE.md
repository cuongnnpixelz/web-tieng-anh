# 17 — Hiệu năng và ngân sách đo

Kế thừa [NFR](../product/03_NON_FUNCTIONAL_REQUIREMENTS.md). Chưa có benchmark production. Dùng Full Reading DEMO 100 câu, passage dài đơn/kép/ba và ảnh/bảng, viewport 360×800 và 1280×800, Chromium và Safari/iOS nếu có, 10 Mbps/2 Mbps RTT 100ms, ít nhất 30 lượt cho p95 và tách cold/warm.

| Chỉ tiêu | Ngân sách và cách đạt |
| --- | --- |
| Kho và chi tiết | LCP p75 ≤2,5 s, INP p75 ≤200 ms. SSR projection metadata, cursor keyset 25 (max 50), cache public unauthenticated ngắn có invalidate publish và no-store khi có session cá nhân. |
| Phòng thi | p95 chuyển câu đã nạp ≤250 ms, chọn đáp án ≤100 ms. Manifest nhỏ, cửa sổ nhóm liền kề, DOM update theo câu, không tải cả bank/Review và tránh render 100 passage đồng thời. Đề xuất manifest ≤35 KiB gzip, mỗi response cửa sổ ≤80 KiB gzip không tính ảnh. |
| Nộp/kết quả | p95 nộp/chấm ≤3 s online, render kết quả sau chấm ≤1 s; burst NFR-06 ≤5 s. Fast path post-lock scoring idempotent nếu đủ thời gian, worker retry bền; đo từ confirm tới Completed. |
| DB và autosave | Chỉ ghi draft local ngay, batch server tối đa một đợt/10s khi thao tác liên tục; immediate flush khi submit. Index ready/due và result history. EXPLAIN ANALYZE trên staging với dữ liệu đại diện; theo dõi pool, p95 query và lock contention. |
| Ảnh/bundle | Đặt kích thước/hệ số hình, lazy-load ngoài viewport, tối ưu asset ở ingest/adapter. Đề xuất initial JS route exam ≤180 KiB gzip, tách Admin/editor/parser ra khỏi bundle học viên, cảnh báo hồi quy >15%. |

Ở 13R chạy 100 phiên thi trong 30 phút và 25 lượt nộp cùng 10s theo NFR-06, đo lỗi server <1%, không mất ACK và không trùng kết quả. Dashboard có keyset và time window, ưu tiên index/aggregate SQL trước precompute. Không chia dịch vụ vì mục tiêu hiệu năng khi thiếu số liệu.
