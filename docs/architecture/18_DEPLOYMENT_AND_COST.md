# 18 — Deployment, chi phí và khả năng di chuyển

**Giả định 09/12/2026.** 4 phiên/MAU/tháng, 35 request ứng dụng/phiên (kể cả khoảng 20 đợt ghi trong phiên hoạt động), 0,8 MB egress ứng dụng + 2 MB ảnh/phiên; DB tăng 25 KB/phiên, giữ trực tuyến 12 tháng, cộng 0,2 GB baseline (GB thập phân). Ảnh do PO bổ sung, kịch bản tăng nguồn nội dung độc lập với MAU. Peak đồng thời là giả định, không suy từ MAU.

| Kịch bản | Phiên / tháng | Requests / tháng | DB tới tháng 12 | Asset lưu | Egress ứng dụng + Storage | Peak thi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 MAU | 400 | 14.000 | 0,32 GB | 1 GB | 0,32 + 0,8 GB | 5 |
| 1.000 MAU | 4.000 | 140.000 | 1,4 GB | 5 GB | 3,2 + 8 GB | 25 |
| 10.000 MAU | 40.000 | 1.400.000 | 12,2 GB | 20 GB | 32 + 80 GB | 100 |

**Giá niêm yết xác minh 2026-12-09.** Vercel Pro một seat triển khai $20/tháng kèm $20 usage credit theo trang giá; request, CPU, wall time, transfer và số seat có thể tính thêm. Supabase Pro từ $25/tháng: 100.000 MAU, 8 GB disk/project, 250 GB egress và 100 GB file, daily backup 7 ngày, benchmark đọc quota từng loại egress. Trang giá minh họa $10 compute credit đối với một Micro. Render pricing niêm yết $7/tháng Starter web 512 MiB và $6/tháng Basic PostgreSQL 256 MiB; Cloudflare R2 Standard có thông báo chuyển $0,015 sang $0,0185/GB-tháng cho khách mới từ 01/01/2027, cần kiểm chính sách chuyển giá từng tài khoản. [Vercel Pro](https://vercel.com/docs/plans/pro-plan) · [Supabase Pricing](https://supabase.com/pricing) · [Render Pricing](https://render.com/pricing) · [R2 Pricing](https://developers.cloudflare.com/r2/pricing/).

| Option | 100 MAU | 1.000 MAU | 10.000 MAU và điều kiện tăng |
| --- | --- | --- | --- |
| A · Vercel Pro + Supabase Pro | **$45 phí nền** nếu một seat, một Micro | **$45 phí nền** với giả định giữ compute và usage như trên | **≥$45,53** phí nền + disk minh họa max(12,2−8,0)×0,125; compute/query concurrency, request và active CPU chưa được quy ra tiền. Cần đo rồi xác nhận nâng gói trước khi hứa dưới $50. |
| B · Render static frontend + NestJS Starter + Basic PG + R2 | **$13** là mức tối thiểu riêng web+DB; thêm static transfer, storage/operations và Auth/email | **≥$13**, benchmark để xác định gói thực | Basic PG 256 MiB không được coi là đủ 100 concurrent; web $25 cộng Basic PG $6 tạo sàn **$31** trước nâng DB, Auth/email/storage. Giá gói DB đủ tải chờ benchmark. |
| C · Nuxt Node trên Render Starter + Supabase Pro | **$32** phí nền với 1 web + 1 Micro | **≥$32** nếu SSR/worker chưa cần scale | Ví dụ web $25 + Supabase $25 + disk ≈ $0,53 thành **≥$50,53** trước compute/worker/egress tăng. C có thể chọn hosting tương thích khác sau đo đạc. |

Công thức đầy đủ = phí nền + disk/compute + overage web và egress từng nền tảng + SMTP/monitoring/log drain + worker + backup bổ sung. Không cộng lại credit đã tính trong phí nền. Không cam kết các mốc là bill. Thông tin bandwidth chỉ là workload giả định; kiểm vùng Vercel/DB, wall time, request rate, media egress origin/cache, thuế và backup riêng. Với 50 USD chưa tính domain, A chỉ có $5 dư địa trước extras; đa seat, staging paid, thêm worker, paid SMTP/telemetry hoặc compute upgrade có thể vượt ngay. Xác nhận phí bổ sung trước phát hành; không dựa vào free tier cho production. Domain tính riêng theo PO.

**Chiến lược.** Node runtime gần DB, pooled connections theo serverless và DSN role riêng. Job scan do scheduler có secret/worker bền ở DB; cần đo import vài MiB, chuyển runner ra Node job nếu runtime timeout. Backup DB hàng ngày theo plan, object storage có inventory và bản copy nếu chính sách yêu cầu, chạy restore drill tính cả asset/version; RPO 24h/RTO 4h là mục tiêu đề xuất. Structured log có requestId và actor băm; giới hạn retention, báo job backlog, failed submit và cảnh báo spend 80%/100% ở mức cho phép. Di chuyển web sang Node/container, export PostgreSQL/migration scripts, map identity riêng và copy objects bằng manifest checksum. Lock-in chính là auth sessions/provider IDs và signed URLs, adapter không để lộ chúng thành domain IDs.
