# CR10 — Reading Practice & Mock Feature Parity

Ngày 13/12/2026, Asia/Saigon. **Trạng thái: đang chạy hai vòng nghiệm thu production cuối.** Báo cáo này thay phạm vi CR10 cũ; không mở Listening hoặc các module học tiếng Anh tổng quát.

## Kết quả triển khai

- Kho đề giữ metadata năm/bộ/Test và tìm/lọc, thêm trạng thái chưa bắt đầu/đang làm, tiếp tục đúng phiên và chuyển phiên đã khóa tới trạng thái chấm. Kết quả gần nhất giữ accuracy theo projection hiện hữu; không giả ID kết quả hoặc tạo bảng quy đổi điểm.
- Part6–7 hiện toàn nhóm bên cạnh đoạn văn, có tùy chọn từng câu. Blank-click, navigator và phím tắt đồng bộ câu đang chọn. Kiểm nhóm dùng tuần tự cùng đường ACK/revision/idempotency; hiện đáp án ngay là opt-in. Câu đã kiểm tra vẫn khóa lựa chọn.
- Thống nhất số câu hiển thị Reading101–200 ở phòng làm/chữa, navigator, Result, ghi chú và nhãn Admin/preview. Formatter không đổi ordinal nguồn, vị trí lưu/chấm, ID, URL position hoặc đáp án. Nhãn inline đã ở101–200 không bị cộng lại.
- Giữ cỡ chữ/vùng đọc rộng/tập trung; bổ sung toàn màn hình và progress semantic. Sửa focus radio, legend ẩn gây cuộn trắng, paragraph bị nối chữ, marker tối và header tablet theo lỗi tái hiện từ browser/ảnh.
- Kế thừa dictionary/giỏ từ CR09. Ghi chú, bookmark và tô sáng/gạch chân mới lưu trên thiết bị theo version/câu, tra lại ở Câu đã lưu và xuất JSON. Sổ server hiện hữu không bị thay thế. Link mở phiên đã hoàn thành chuyển tới Review đúng câu.
- Review giữ đúng/sai/trống, Part, bản dịch, lưu câu/từ, luyện lại sai/toàn đề; bổ sung nhóm câu và công cụ ghi chú. Dẫn chứng AI hỗ trợ text và từng caption/header/cell trong bảng với anchor đã xác minh.
- AI giữ cache-first, khóa đáp án chuẩn và các giới hạn hiện hữu. Phản hồi mới phải đủ bước/mẹo/dịch câu/phương án/đoạn phù hợp; thiếu vào needs_review. Cache cũ hợp lệ tiếp tục dùng nguyên, không tự gọi lại để bổ sung trường.
- Mock chặn feedback và đường lấy lời giải ngoài phòng thi: Practice/Result/AI Studio/dictionary, Admin source/export/preview/report/validation và ảnh không thuộc phiên. Các guard được kiểm trước và sau thao tác dữ liệu để không trả đáp án qua race với Mock mới.

Không đổi dependency/tech stack, migration, timer/scoring/session contracts hoặc reset DB. Không gọi provider thật/trả phí, tạo AI hàng loạt, commit hay push.

## Nghiên cứu và kế thừa

[Nghiên cứu mới](../../research/CR10-feature-parity/01_REFERENCE_RESEARCH.md) ghi các mẫu Chrome đã đăng nhập và computed layout/Network có bằng chứng. [Ma trận](../../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md) phân biệt COMPLETE/KEEP_DEFAULT/BLOCKED với VERIFIED theo phạm vi nghiệm thu; các ô UNKNOWN của đối thủ không được xem là thiếu chức năng. [Kế hoạch](../../research/CR10-feature-parity/03_IMPLEMENTATION_PLAN.md) và [hướng dẫn sử dụng](../user-guide/CR10_READING_PRACTICE_GUIDE.md).

CR09 tiếp tục cung cấp dictionary/cache/giỏ từ. Rà CR09.1 dựa trên package/runtime/version thực tế và nguồn local; không dùng tên milestone để suy ra đã soát mọi ký tự.

## Nội dung và bảo toàn dữ liệu

Audit tất cả **27 đề Published, 2.518 câu, 10.072 lựa chọn**, gồm 23 đề ETS, ba đề DEMO và một đề non-DEMO riêng. Kiểm schema, keys/options, groups, blanks/inline labels, Single/Double/Triple, rich spans, evidence và phép chiếu runtime, không chỉ ETS2024 Test4.

Hai đợt đầu đã xuất bản **18 hiệu chỉnh đoạn và ba hiệu chỉnh chữ câu hỏi trên 15 đề riêng biệt** qua bản kế nhiệm; không sửa lựa chọn hoặc khóa chuẩn. Có backup DB/media và thử bản sao trước publication, so fingerprint và lịch sử/phiên ghim sau publication. Các lần chấm kiểm dùng transaction rollback, không đưa điểm thử vào lịch sử cá nhân. Số liệu cuối và việc xác minh nguồn bổ sung xem [báo cáo OCR](CR10_OCR_AUDIT.md), [đợt đầu](../../artifacts/CR10/ocr-verification.json), [đợt hai](../../artifacts/CR10/ocr-round2-publication.json).

Đã phân loại150 mục nguồn và141 rủi ro prompt/options, không còn mục chưa phân loại hay lỗi đã xác nhận chưa sửa trong phạm vi này. Đã khôi phục nguồn của đề legacy `test-1-rc` bằng nội dung đối chiếu với23 đề ETS; không đổi metadata năm hoặc khóa. Giữ ba hình thực sự mang dữ kiện. Kiểm cấu trúc/heuristic và các vị trí đã xem nguồn không phải chứng nhận thủ công mọi ký tự của toàn bộ kho.

## Nghiệm thu production

Build ứng dụng hiện tại: `_5LTrX2-4hbEUHZlwuyVz`. TypeScript, lint và production build đã đạt trước khi tạo baseline. Quét client bundle đạt22 assets, không phát hiện marker server-only. Bản này có formatter số hiển thị101–200; lượt kiểm trước sửa số chỉ là chẩn đoán.

**Hai vòng cuối: PENDING.** Runner giữ nguyên build ID và hash manifest16 ảnh đã xem, không tự cập nhật snapshot trong final rounds. Mỗi vòng gồm native Playwright, toàn bộ Vitest với native PostgreSQL/HTTP được bật, typecheck, lint, sáu kiểm thử audit OCR và client-bundle security. Runner dừng nếu có ca thất bại hoặc bỏ qua.

Bằng chứng: [browser](CR10_BROWSER_TESTS.md), [security/AI](CR10_SECURITY_AUDIT.md), [catalog/results/notes](CR10_CATALOG_RESULTS.md), [visual review](../../artifacts/CR10/browser/visual-review.json). Các lượt thăm dò/baseline không được tính là hai vòng cuối.

## Giới hạn có ý nghĩa khi sử dụng

- Cache/provider thật và chất lượng sư phạm/ngôn ngữ không được chứng nhận bằng test mock. Lời giải/bản dịch chưa có vẫn cần nguồn hợp lệ hoặc yêu cầu AI theo quota; không tự tạo toàn bộ kho.
- Ghi chú mới là dữ liệu của trình duyệt. File JSON xuất ra là bản dự phòng; chưa có giao diện nhập lại. Backup PostgreSQL/media không bao gồm localStorage.
- Các nguồn non-DEMO đã có mapping; audit cấu trúc và toàn bộ risk queue đã xử lý. Chưa chứng nhận soát thủ công mọi ký tự; không thay chữ bằng suy đoán.
- Kiểm desktop/tablet/mobile là viewport Chromium với dữ liệu DEMO; không suy rộng thành mọi thiết bị thật hoặc mọi dạng tài liệu nhập có thể có.
- Filesystem và kết nối DB trực tiếp của Owner, cũng như nội dung đã tải trước khi mở Mock, nằm ngoài ranh giới HTTP của ứng dụng cá nhân.

Code-review graph được refresh với repo root tuyệt đối, không lỗi indexing. Một lệnh focused-review MCP bị hạ tầng từ chối do chính sách approval; đã tiếp tục bằng source/diff và reviewer tĩnh độc lập. Review tĩnh độc lập đã đọc exam/group/check/AI wiring/deep-link, không thấy lỗi còn lại trong phần đã đọc; không dùng kết luận từng phần đó thay browser/security acceptance.
