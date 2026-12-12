# CR-08 — ETS Reading 2023 và 2025

## Giai đoạn 8 đã nghiệm thu ngày 2026-12-11

- Đã xuất bản **ETS 2023 Test 01–10** và **ETS 2025 Test 01–03**, tổng 1.300 câu và 1.300 đáp án. Thư mục 2025 có ba test đã xác định được cả đề lẫn bảng đáp án gốc. Mỗi đề có 100 câu Part 5–7 và thời lượng 75 phút.
- PostgreSQL xác minh đủ 1.300 đáp án với dữ liệu nguồn đã trích, 13 lượt chấm thử đều 100/100 và 351 ảnh khớp checksum. Lượt chấm thử chạy trong transaction rollback. Playwright kiểm điều hướng theo năm ở viewport 390 px, cấu hình 100 câu/75 phút và số thẻ 2023/2024/2025 lần lượt 10/10/3.
- Bản sao lưu trước và sau nhập ở `D:/TOEIC-BACKUPS/before-cr08-20261211` và `D:/TOEIC-BACKUPS/after-cr08-20261211`. Không có thay đổi schema hoặc mã sản phẩm trong CR-08.
- Công việc thực thi lặp lại dùng Tesseract và script local. Luna xử lý kiểm kê, OCR mẫu, batch OCR 2025 và sửa các lỗi OCR cụ thể từ nguồn. Sol phân tích bố cục, đối chiếu khóa đáp án, rà vùng cắt, quyết định các trường hợp mơ hồ và nghiệm thu. Không gọi API trả phí.
- Part 6–7 giữ ảnh từ nguồn để bảo toàn bảng/định dạng. Các lỗi OCR phát hiện đã được sửa theo ảnh hoặc lượt OCR bổ sung. Chưa đối soát thủ công từng ký tự của 1.300 câu. ETS 2025 Test 1 có trang nguồn trùng câu 153–155, chỉ giữ một bản.
- Nếu bổ sung đề sau này, Luna Low/Medium kiểm kê và chạy OCR/import theo mẫu đã qua kiểm chứng. Chuyển Sol khi bố cục hoặc đáp án chưa xác định, dữ liệu xung đột hoặc hai lần sửa có kiểm soát chưa giải quyết được lỗi. Khi chuyển, ghi số test, trang/câu, tệp, lệnh và kết quả thử vào checkpoint này.

## Nguồn, lệnh và dữ liệu bàn giao

- Giai đoạn 1 hoàn tất. Agent Planck được tạo với `gpt-6-luna`, reasoning Low, để kiểm kê. Agent chính chạy `gpt-6.2-sol`. Mức reasoning của agent chính không được xác nhận từ công cụ.
- Có thể dùng lại Tesseract, `.local-run/import-2024/{ocr,columns,parse,merge,pack}.py` và `scripts/import-reading-bundles.mjs`. Các script Python cũ gắn với số trang, bố cục và tên bộ 2024. CR-08 dùng thư mục làm việc riêng `.local-run/cr08`.
- ETS 2023 có 10 PDF RC trong [thư mục Reading](https://drive.google.com/drive/folders/1XLN5RVKSoGKSAt2nVm_Pn7CqKBqbUhKW). Đã tải đủ 10 PDF. Test 1 là scan 31 trang. Trang 2–4 là Part 5, trang 5–8 là Part 6, trang 9–31 là Part 7. Luna xử lý OCR pilot. Sol kiểm và sửa bốn câu Part 6 có lỗi tách cột, xác nhận 27 ảnh đoạn đọc và đối chiếu đáp án độc lập.
- [Tài liệu đáp án Reading 2023](https://drive.google.com/file/d/1Aowljp_A7IKQHvWGhEPLwZYAnZRhvqXg/view) cho 1.000 cặp số câu và đáp án theo 10 chuỗi liên tiếp 101–200. Có [ảnh đáp án độc lập Test 1](https://drive.google.com/file/d/1oyIJH3mtusw3MeGRug8icXb5CBgInF7Y/view) để đối chiếu toàn bộ pilot.
- [Nguồn 2025](https://drive.google.com/drive/folders/1SA16B_k5wHztWVGFAlrqNUffVNFfm1Yr) có ba PDF đã tải. RC Test 1 ở trang 14–42, đáp án trang 43. RC Test 2–3 ở trang 14–41, đáp án trang 42. Đã chép theo các hàng 101–200 và rà điểm OCR xung đột. Lưu khóa RC ở `.local-run/cr08/answers-2025.json`.
- Pilot đã sao lưu tại `D:/TOEIC-BACKUPS/before-cr08-20261211` rồi nhập qua Admin, trạng thái Published. Link kho [Năm 2023](http://127.0.0.1:3000/reading?year=2023). `node .local-run/cr08/verify-2023.mjs` xác minh 100/100 đáp án, chấm 100/100 và checksum 27 ảnh. Lượt chấm thử rollback.
- Tệp trong `.local-run/cr08` gồm nguồn PDF, `parse.py`, `merge.py`, `pilot-pack.py`, `batch-layout.py`, `2025-keys.py`, `verify-2023.mjs`, gói và receipt pilot. Đã chạy `parse.py 1`, `merge.py 1`, `pilot-pack.py`, `node scripts/import-reading-bundles.mjs --publish .local-run/cr08/ets-2023-test-01.json`.
- Batch 2023 chạy `ocr23.py` và `columns23.py`. Lượt OCR đầu kết thúc sớm, đã chạy lại theo nhóm tám trang, tái dùng TSV đã có. Batch 2025 dùng OCR toàn trang và từng cột. Log sửa lỗi OCR ở `.local-run/cr08/fix_2025_ocr_gaps.log`. Cả hai bộ dùng `parse.py`, `merge.py`, `batch-layout.py` và `build-bundle.py` với phần đối chiếu trực quan ranh giới.
- Gói JSON, receipt, ảnh và đáp án làm việc nằm trong `.local-run/cr08`. Lệnh nhập dùng `node scripts/import-reading-bundles.mjs --publish <gói>`. Lệnh nghiệm thu gồm `node .local-run/cr08/verify-2023.mjs`, `node .local-run/cr08/verify-2025.mjs` và `node .local-run/cr08/check-catalog.mjs`. Đã chạy đều thành công.
