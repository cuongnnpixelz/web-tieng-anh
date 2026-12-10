# Cải tiến đề xuất

## Làm bài có thể khôi phục

1. **Đưa Tiếp tục vào chi tiết đề và kho.** Khi có phiên hợp lệ, CTA mở đúng phiên/version. Khi người học muốn bắt đầu lại, hiển thị hành động riêng. Thẻ chỉ cần hành động chính, nhãn trạng thái và metadata. Lịch sử đầy đủ, sổ ôn và tác vụ theo đề có thể đặt ở chi tiết hoặc menu phụ. Điểm vào hoạt động theo đề lấy cảm hứng từ tín hiệu công khai của Đậu English. [Audit Đậu English](01_DAUENGLISH_FUNCTIONAL_AUDIT.md) · [A-01](04_PROJECT_GAP_ANALYSIS.md)
2. **Bảo toàn thao tác khi mất mạng hoặc thoát.** Draft local giữ ý định chưa xác nhận theo session. Trạng thái lưu phân biệt đã ghi trên thiết bị, đã được server chấp nhận và cần thử lại. Nếu đồng bộ lỗi lúc thoát, cho người học thử lại hoặc xác nhận rời với draft còn lưu. Với phiên có giờ, phần được chấm là đáp án server đã nhận hợp lệ trước deadline. [A-02 và A-03](04_PROJECT_GAP_ANALYSIS.md) · [Quyết định về deadline](../../docs/08_DECISION_LOG.md)
3. **Giữ cấu hình rõ ràng.** Hiện mode, Part, số câu và thời lượng trước khi bắt đầu. Cách tách lựa chọn mode và Part là điểm đáng học từ bản công khai cũ của ByeTOEIC. Các mốc giờ hiện tại đã được server kiểm. Chỉ bổ sung giờ tự nhập với giới hạn và ca biên đã được PO chốt theo OD-02. [Audit ByeTOEIC](02_BYETOEIC_FUNCTIONAL_AUDIT.md) · [OD-02](../../docs/product/12_OPEN_DECISIONS.md)

## Đọc và điều hướng

- Giữ cùng một renderer cho ba Part và cùng cấu trúc hiển thị passage trong Review. Desktop giữ cuộn passage độc lập. Mobile giữ navigator dạng dialog, nút nhảy văn bản và vùng chạm từ 44 px. Dùng fixture đủ dài để kiểm dòng đọc, cuộn bảng, focus và tốc độ chuyển câu. Chỉ thử resize khi người học thực sự phải điều chỉnh rộng/hẹp để đối chiếu. [Handoff Part 7](../../docs/design/reading/07_PART_7_INTERFACE_SPEC.md) · [A-08 và A-09](04_PROJECT_GAP_ANALYSIS.md)
- Cho người dùng kiểm soát phím ký tự đơn hoặc giới hạn chúng trong vùng làm bài đang focus. Gắn ngôn ngữ phù hợp cho prompt/passages và kiểm với screen reader. Giữ phương án tab/arrow tiêu chuẩn, nhãn cờ và câu hiện tại, cùng khả năng đóng dialog bằng Escape. [Handoff responsive](../../docs/design/reading/10_RESPONSIVE_AND_ACCESSIBILITY.md) · [Kết quả 07R](../../docs/implementation/07R_TEST_REPORT.md)
- Dùng lại baseline 07R để tìm hồi quy nội bộ. Khoảng p95 2,5 ms khi chọn và 20,4 ms khi chuyển câu phản ánh thao tác hiển thị đã nạp trên máy thử. Trong 13R, đo cả mạng giới hạn, thời gian nhận ACK, nội dung dài, trình duyệt mobile và lượt cold/warm riêng. [Số đo 07R](../../artifacts/07R/performance.json)

## Hoàn tất vòng luyện

- **Nộp và kết quả trước khi chữa.** Xác nhận câu chưa trả lời khi nộp tay, ghi snapshot và chấm một lần theo version. Trả điểm thô, phần trăm, số đúng/sai/trống và breakdown từng Part. Chỉ hiển thị điểm Reading ước tính khi bảng đã duyệt phù hợp với Full Reading. [A-04](04_PROJECT_GAP_ANALYSIS.md) · [BR-10–BR-12](../../docs/product/04_BUSINESS_RULES.md)
- **Chữa trước khi mở rộng sổ học tập.** Mở Review theo owner sau chấm. Dùng dữ liệu theo version cho lời giải, phương án sai, dịch và dẫn chứng. Nút lưu sai/từ lấy ngữ cảnh từ Review, sau đó nối sổ và lượt luyện lại riêng. [A-05 và A-07](04_PROJECT_GAP_ANALYSIS.md)
- **Đưa gợi ý vào sau lịch sử và định nghĩa chỉ số.** Tách từng mode. Dựa trên số lần luyện, Part yếu từ mẫu tối thiểu và mục tiêu đã nhập ở hồ sơ. Khi chưa đủ dữ liệu, hiển thị trạng thái giải thích ngắn và một đường vào kho đề. [A-06](04_PROJECT_GAP_ANALYSIS.md)

## Ngoài điều kiện phát hành Reading hiện tại

Phản hồi đúng/sai ngay khi đang làm bài, kho đề thương mại bên thứ ba, AI trả phí, cổng thanh toán và các luồng ngoài Reading không tạo điều kiện nghiệm thu 07R–13R. Giữ policy chữa sau nộp, hợp đồng import hiện tại và nội dung tự tạo. Lọc độ khó cần metadata do PO duyệt. Tác vụ xóa lịch sử cần quyết định retention và phục hồi trước khi mở UI. [Reading First Scope](../../docs/product/READING_FIRST_SCOPE.md) · [OD-04, OD-05 và OD-07](../../docs/product/12_OPEN_DECISIONS.md)
