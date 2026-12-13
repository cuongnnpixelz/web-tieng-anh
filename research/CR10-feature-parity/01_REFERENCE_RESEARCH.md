# CR10 — Nghiên cứu luồng luyện/thi/chữa Reading

Ngày 13/12/2026, Asia/Saigon. Phạm vi mới trong brief CR10 thay thế phạm vi CR10 trước đó: Reading Part 5–7, Practice, Full/Mini Mock, Result/Review và công cụ trực tiếp phục vụ làm/chữa đề. Không mở Listening hoặc nền tảng học tổng quát.

## Phương pháp và nguồn

- Chrome DevTools CLI/MCP đã cài, bản CLI báo 1.12.0, kết nối Chrome hiện tại đã đăng nhập. Browser host tích hợp không khả dụng; autoConnect/daemon ban đầu timeout, sau đó kết nối DevTools đang có và các thao tác CLI hoạt động. Không cài lại công cụ hoặc mở profile mới.
- Đọc DOM, computed CSS và điều khiển thông thường. Network chỉ đọc method, path và HTTP status; không lưu cookies, headers, payload, câu hỏi, đáp án hoặc nội dung độc quyền. Không gọi lại API riêng của các website.
- Không kiểm kê số đề/câu của các website. Các con số trong hồ sơ OCR thuộc dữ liệu local của người dùng.
- Dùng bằng chứng CR09 ngày 12/12 về từ điển/lời giải làm lịch sử, tách khỏi quan sát mới. Không suy ra provider AI/cache/backend chỉ từ UI.
- Các trang: [Đậu TOEIC](https://dauenglish.com/mock-test), [ByeTOEIC](https://byetoeic.com/mock-test), [ProTOEIC](https://protoeic.com/mock-test).

## Quan sát mới có thể kiểm chứng

| Luồng | Đậu TOEIC | ByeTOEIC | ProTOEIC |
|---|---|---|---|
| Kho và cấu hình | Bộ đề, Test, Điểm số, Thi thử/Luyện tập; hộp chọn Luyện thi/Luyện tập và Part. | Bộ đề/năm, lịch sử, câu sai; Test mở trang chi tiết, Practice mở hộp chọn Part và làm lại Part. | Bộ lọc năm, tìm kiếm, dạng lưới/danh sách, tiến độ/lịch sử; thẻ Test mở cấu hình Full/Reading/Tùy chọn/thời gian. |
| Practice Part 6 | Đã mở mẫu chỉ Part 6; có điều khiển Annotator, ghi chú PRO, hiện đáp án ngay, đánh dấu xem lại. | Đã mở mẫu chỉ Part 6 từ trang chi tiết; có nhóm lựa chọn, Kiểm tra, cỡ chữ tăng/giảm/đặt lại, sổ ghi chú và điều hướng. | Mẫu mới mở trong phòng Reading Mock; không coi đây là kiểm chứng Practice của Pro. |
| Bố cục Part 6–7 | Mẫu Part 6 hiển thị nhóm câu; computed layout không tràn ngang ở desktop đã quan sát. | Mẫu Part 6 có bốn bộ lựa chọn; không tràn ngang ở desktop đã quan sát. | Đã chuyển Part 6 và Part 7 bằng navigator ETS. Hai vùng flex theo hàng; bên câu có toàn nhóm (mẫu Part 6 bốn câu, mẫu Part 7 hai câu), vùng đọc/câu cuộn riêng. |
| Mock đang làm | Chưa mở Mock mới trong đợt này. | Chưa mở Mock mới trong đợt này. | Đã mở cấu hình chỉ Reading; điều khiển thoát, toàn màn hình, nộp, navigator, trước/kế. Không thấy nút lời giải/dịch/kiểm tra trong mẫu Mock. Không kiểm chứng an toàn backend của đối thủ. |
| Lưu tiến độ/Network | Không suy đoán cơ chế server từ UI. | Đã xem metadata request; không đủ bằng chứng mới để kết luận implementation lưu phiên. | Quan sát POST `/api/mock-test/attempts/{id}/save` trả 201 cùng heartbeat; đã dùng **Lưu & thoát** và trở lại kho. Chỉ xác minh endpoint/hành vi UI; không suy ra schema hoặc toàn bộ chính sách khôi phục. |
| Result/Review và từ điển | Lời giải Practice/Review và popup đã có bằng chứng CR09. | Lời giải Practice/Review và popup đã có bằng chứng CR09. | Lời giải Review Part 6 và popup đã có bằng chứng CR09. Không thử toàn bộ lịch sử hoặc phát sinh kết quả mới chỉ để minh họa. |

Metadata bố cục đã lưu: [Pro Part 6](../../artifacts/CR10/pro-part6-layout.json), [Pro Part 7](../../artifacts/CR10/pro-part7-layout.json), [Đậu Practice](../../artifacts/CR10/dau-practice-layout.json), [Bye Practice](../../artifacts/CR10/bye-part6-layout.json). Đây là mẫu desktop, không phải chứng nhận toàn site/mobile.

Lịch sử: [kiểm chứng lời giải](../authenticated-audit/07_EXPLANATION_AVAILABILITY_CHECK.md), [CR09 UI](../CR09-smart-dictionary/01_WEBSITE_COMPARISON.md), [CR09 Network](../CR09-smart-dictionary/02_NETWORK_API_ANALYSIS.md).

## Quyết định áp dụng

1. Giữ nhận diện xanh và stack local. Dùng hai vùng đọc/câu, hiển thị nhóm mặc định cho Part 6–7; có tùy chọn từng câu, chỗ trống bấm được và navigator thống nhất số câu đã nhập.
2. Practice dùng cùng ACK/revision/idempotency cho kiểm tra từng câu/cả nhóm. Hiện đáp án ngay là tùy chọn rõ ràng; không tự chạy AI cả nhóm.
3. Giữ Mock nghiêm túc, bảo vệ cả đường lấy dữ liệu ở ngoài phòng thi. Provider/cache không quyết định khóa đáp án hay điểm số.
4. Giữ CR09 dictionary/giỏ từ; bổ sung ghi chú, bookmark và annotator theo phiên bản trên thiết bị, công khai vị trí lưu. Review vẫn có sổ lưu server hiện hữu.
5. Giữ nội dung đúng, đồ họa cần thiết và phiên bản đã ghim. Chỉ sửa OCR có nguồn local xác minh.

## Giới hạn công cụ/kiểm chứng

Các URL skill `frontend-design`, `webapp-testing` và tài liệu Floating UI được thử mở bằng web tool hai lượt nhưng công cụ trả `network error: error decoding response body`. Không coi là đã đọc các nguồn đó hoặc tự cài dependency từ ngoài. Dùng skill UI/UX Pro Max local, công cụ kiểm thử Playwright/Vitest sẵn có; giữ popup CR09 và kiểm hồi quy thay vì thay thư viện chỉ vì có URL trong brief.

Không chứng nhận mọi tính năng, tốc độ, quota, phương thức cache hay độ chính xác nội dung của ba website từ các mẫu trên. Các ô không có quan sát là UNKNOWN, không mặc định là thiếu.
