# Hiệu năng Reading local — TASK 13R

## Phòng thi Full Reading

Bản build production trên Windows, Chromium 159, PostgreSQL 17.7 loopback. Lấy 30 mẫu chọn đáp án và chuyển câu trong nhóm đã tải ở viewport 1366×768. Tải lạnh là một lần reload với cache trình duyệt tắt, 10 Mbps tải xuống, 2 Mbps tải lên và RTT 100 ms. Các kích thước dưới đây là gzip.

| Chỉ số | Trước | Sau | Ngân sách kiến trúc |
| --- | ---: | ---: | ---: |
| p95 chọn đáp án | 2,7 ms | 2,5 ms | ≤100 ms |
| p95 chuyển câu đã tải | 16,4 ms | 16,5 ms | ≤250 ms |
| Manifest | 3.769 B | 3.769 B | ≤35 KiB |
| Cửa sổ câu lớn nhất | 714 B | 713 B | ≤80 KiB |
| JS khởi đầu ở route Exam | 153.471 B | 153.471 B | ≤180 KiB |
| Reload đến câu đầu | 497 ms | 517 ms | Một mẫu ở mỗi lượt |

Ca Review đo p95 chuyển câu đã tải 18,1 → 17,8 ms và nhảy dẫn chứng 0,3 → 0,4 ms. Không có bằng chứng cải thiện có ý nghĩa về thời gian tương tác giữa hai lần đo. Thay đổi hiệu năng xác minh được là một SELECT thay cho hai INSERT và một SELECT trên mỗi lượt đọc hồ sơ Owner đã có. Mức giảm này tính trên các câu SQL đọc/ghi hồ sơ, chưa bao gồm guard role và transaction.

Lượt đo HTTP sau thay đổi chấm 30 bài Full có p95 từ submit đến completed là 73 ms, đọc kết quả 32 ms và đọc Review 49 ms. Lượt đo trước bị giới hạn tạo phiên nên không có bộ 30 mẫu để so trực tiếp. Một lần đo riêng từ nút xác nhận đến kết quả hiển thị ghi 972 ms trước và 518 ms sau. [Log phép đo HTTP](../../artifacts/13R/final-browser.log)

## Kho đề synthetic

Cùng truy vấn PostgreSQL, 30 mẫu tuần tự mỗi mốc, tối đa 12 dòng. Thời gian xuất bản được gom theo số đề tăng thêm để đạt mốc. Dữ liệu do fixture kỹ thuật sinh.

| Quy mô | Xuất bản trước | Xuất bản sau | p95 catalog trước | p95 catalog sau |
| ---: | ---: | ---: | ---: | ---: |
| 100 câu | 0,60 s | 0,57 s | 2,91 ms | 3,08 ms |
| 1.000 câu | 4,51 s | 5,24 s | 3,72 ms | 4,55 ms |
| 10.000 câu | 43,54 s | 41,46 s | 4,58 ms | 3,95 ms |

Không thay index hoặc thêm cache dựa trên dao động đo local. Không dùng số liệu truy vấn catalog làm đại diện cho LCP/INP của trang hoặc khả năng chịu tải đồng thời. Các ngân sách tương tác, manifest, window và bundle đã được kiểm. Safari/iOS, LCP/INP p75 nhiều lần trên kho và kiểm tải đồng thời chưa có kết quả trong gói nghiệm thu này.

[Benchmark trình duyệt trước](../../artifacts/13R/performance-before.json) · [Benchmark trình duyệt sau](../../artifacts/13R/performance.json) · [Benchmark synthetic sau](../../artifacts/13R/final-unit-integration.log)
