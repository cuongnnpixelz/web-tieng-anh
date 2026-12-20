# CR10 — Reading Practice & Mock Feature Parity

Ngày 13/12/2026, Asia/Saigon. **Hoàn tất triển khai và kiểm chứng local: hai vòng production cuối PASS liên tiếp sau toàn bộ sửa đổi; catalog hiện hành PASS theo phạm vi rủi ro phát hiện.** Báo cáo này thay phạm vi CR10 cũ; không mở Listening hoặc các module học tiếng Anh tổng quát và không tự phê duyệt gate khác.

## Kết quả triển khai

- Kho đề giữ metadata năm/bộ/Test và tìm/lọc, thêm trạng thái chưa bắt đầu/đang làm, tiếp tục đúng phiên và chuyển phiên đã khóa tới trạng thái chấm. Kết quả gần nhất giữ accuracy theo projection hiện hữu; không giả ID kết quả hoặc tạo bảng quy đổi điểm.
- Part6–7 hiện toàn nhóm bên cạnh đoạn văn, có tùy chọn từng câu. Blank-click, navigator và phím tắt đồng bộ câu đang chọn. Kiểm nhóm dùng tuần tự cùng đường ACK/revision/idempotency; hiện đáp án ngay là opt-in. Câu đã kiểm tra vẫn khóa lựa chọn.
- Thống nhất số câu hiển thị Reading101–200 ở phòng làm/chữa, navigator, Result, ghi chú và nhãn Admin/preview. Formatter không đổi ordinal nguồn, vị trí lưu/chấm, ID, URL position hoặc đáp án. Nhãn inline đã ở101–200 không bị cộng lại.
- Giữ cỡ chữ/vùng đọc rộng/tập trung; bổ sung toàn màn hình và progress semantic. Sửa focus radio, legend ẩn gây cuộn trắng, paragraph bị nối chữ, marker tối và header tablet theo lỗi tái hiện từ browser/ảnh.
- Kế thừa dictionary/giỏ từ CR09. Ghi chú, bookmark và tô sáng/gạch chân mới lưu trên thiết bị theo version/câu, tra lại ở Câu đã lưu và xuất JSON. Sổ server hiện hữu không bị thay thế. Link mở phiên đã hoàn thành chuyển tới Review đúng câu.
- Review giữ đúng/sai/trống, Part, bản dịch, lưu câu/từ, luyện lại sai/toàn đề; bổ sung nhóm câu và công cụ ghi chú. Dẫn chứng AI hỗ trợ text và từng caption/header/cell trong bảng với anchor đã xác minh.
- AI giữ cache-first, khóa đáp án chuẩn và các giới hạn hiện hữu. Phản hồi mới phải đủ bước/mẹo/dịch câu/phương án/đoạn phù hợp; thiếu vào needs_review. Cache cũ hợp lệ tiếp tục dùng nguyên, không tự gọi lại để bổ sung trường.
- Mock chặn feedback và đường lấy lời giải ngoài phòng thi: Practice/Result/AI Studio/dictionary, Admin source/export/preview/report/validation và ảnh không thuộc phiên. Các guard được kiểm trước và sau thao tác dữ liệu để không trả đáp án qua race với Mock mới.

Không đổi dependency/tech stack, migration, timer/scoring/session contracts hoặc reset DB. Không gọi provider thật/trả phí hoặc tạo AI hàng loạt. Phiên thực hiện này không commit/push; khi tiếp tục đã thấy commit `40ac3b4` do tiến trình/phiên khác tạo, giữ nguyên làm mốc đối chiếu.

## Nghiên cứu và kế thừa

[Nghiên cứu mới](../../research/CR10-feature-parity/01_REFERENCE_RESEARCH.md) ghi các mẫu Chrome đã đăng nhập và computed layout/Network có bằng chứng. [Ma trận](../../research/CR10-feature-parity/02_FEATURE_PARITY_MATRIX.md) phân biệt COMPLETE/KEEP_DEFAULT/BLOCKED với VERIFIED theo phạm vi nghiệm thu; các ô UNKNOWN của đối thủ không được xem là thiếu chức năng. [Kế hoạch](../../research/CR10-feature-parity/03_IMPLEMENTATION_PLAN.md) và [hướng dẫn sử dụng](../user-guide/CR10_READING_PRACTICE_GUIDE.md).

CR09 tiếp tục cung cấp dictionary/cache/giỏ từ. Rà CR09.1 dựa trên package/runtime/version thực tế và nguồn local; không dùng tên milestone để suy ra đã soát mọi ký tự.

## Nội dung và bảo toàn dữ liệu

Audit tất cả **27 đề Published, 2.518 câu, 10.072 lựa chọn**, gồm 23 đề ETS, ba đề DEMO và một đề non-DEMO riêng. Kiểm schema, keys/options, groups, blanks/inline labels, Single/Double/Triple, rich spans, evidence và phép chiếu runtime, không chỉ ETS2024 Test4.

Hai đợt đầu sửa18 đoạn và ba prompt; sau khôi phục hai vị trí bị publisher khác hồi quy, đợt cuối sửa thêm bốn đoạn có nguồn. Tổng **25 vị trí riêng biệt:22 đoạn và ba prompt trên18 đề**;25 successor publications gồm cả các lần khôi phục, không tính thành25 lỗi mới. Không sửa lựa chọn hoặc khóa chuẩn. Mỗi đợt có backup DB/media và thử bản sao trước publication, so fingerprint và lịch sử/phiên ghim sau publication. Các lần chấm kiểm dùng transaction rollback, không đưa điểm thử vào lịch sử cá nhân. [Báo cáo OCR](CR10_OCR_AUDIT.md) · [tổng hợp](../../artifacts/CR10/ocr-release-summary.json) · [kiểm chứng hiện hành](../../artifacts/CR10/ocr-verification.json).

Catalog hiện hành có190 phiên bản,27 Published, fingerprint `9c5453c5450bce7e2c7a2c8e1cddff27d0d33d9da299f1eba1b560e2abb39d43`. Hai lần READ ONLY độc lập sau sửa đạt `PASS_CURRENT_CATALOG_DETECTED_RISKS`:0 lỗi cấu trúc,0 hồi quy đã xác nhận,0 rủi ro chưa phân loại,0 lỗi đã xác nhận còn mở. Khóa,85 package nguồn đã ghim,621 media và12 fingerprint bảng lịch sử so với backup trước đợt cuối được giữ nguyên;82 phiên/45 kết quả hiện hành. PASS124-version/81-session cũ chỉ là checkpoint lịch sử.

Đã gắn lại150 mục nguồn và141 rủi ro prompt/options với version/field/hash hiện hành;166 cảnh báo nguồn thô và68 ứng viên regex đã có quyết định, không phải166/68 lỗi còn lại. Các token đã xem không tự chứng nhận toàn bộ chữ bao quanh do publisher khác sửa. Đã khôi phục nguồn của đề legacy `test-1-rc` bằng đối chiếu với23 đề ETS; không đổi metadata năm hoặc khóa. Giữ ba hình thực sự mang dữ kiện. Kiểm cấu trúc/heuristic và các vị trí đã xem nguồn không phải chứng nhận thủ công mọi ký tự của toàn bộ kho. [Ràng buộc nguồn hiện hành](../../artifacts/CR10/ocr-current-source-reconciliation.json).

## Nghiệm thu production

Artifact nghiệm thu hiện tại: `piwj66xcQKi-fQ1rXpZIJ`, đã sao chép riêng dưới `.local-run/cr10-builds/` và ghi hash ở [frozen-build.json](../../artifacts/CR10/browser/frozen-build.json). Build dùng chung từng thay bởi tiến trình chưa xác định; các lượt đó không được tính đạt. Bản tách riêng so lại16 ảnh chuẩn đã xem, không cập nhật ảnh:28/28 browser đạt. Nó giữ formatter101–200 và cùng source hiện tại. Hai vòng cuối kiểm cả hash artifact/source/manifest; native HTTP và bundle scanner dùng đúng bản tách riêng.

**Hai vòng cuối PASS liên tiếp sau toàn bộ sửa đổi**, lần lượt171,021s và152,052s. Mỗi vòng đạt **28/28 Playwright,260/260 Vitest không bỏ qua,7/7 kiểm thử audit OCR, typecheck/lint và quét22 tài nguyên client**, cộng READ ONLY toàn catalog/nguồn/history/backup (`CR10_FINAL_CATALOG=1`). Native PostgreSQL/HTTP và benchmark được bật;16 ảnh chuẩn so không cập nhật. Cả hai giữ nguyên hash artifact/source/manifest và fingerprint catalog190 phiên bản; teardown thành công. [Hai vòng cuối](../../artifacts/CR10/browser/final-rounds.json) · [Tổng kiểm chứng cuối](../../artifacts/CR10/final-validation.json).

Cặp trước đợt sửa OCR cuối nằm ở `browser/pre-round5-clean-pair/`. Các lượt lỗi build dùng chung, ghi PNG và selector ghi chú khớp cả textarea/đoạn hiển thị chỉ là chẩn đoán; sau sửa selector đã chạy lại đủ hai vòng, không tính các cặp lỗi làm nghiệm thu.

Website cá nhân cùng build vượt thêm12 kiểm tra read-only kho đề/Câu đã lưu/lịch sử ở desktop/tablet/mobile, sáng/tối; không page error, tràn ngang hoặc request provider từ client. [Bằng chứng](../../artifacts/CR10/production/read-only-smoke.json).

Bằng chứng: [browser](CR10_BROWSER_TESTS.md), [security/AI](CR10_SECURITY_AUDIT.md), [catalog/results/notes](CR10_CATALOG_RESULTS.md), [visual review](../../artifacts/CR10/browser/visual-review.json). Các lượt thăm dò/baseline không được tính là hai vòng cuối.

## Giới hạn có ý nghĩa khi sử dụng

- Cache/provider thật và chất lượng sư phạm/ngôn ngữ không được chứng nhận bằng test mock. Lời giải/bản dịch chưa có vẫn cần nguồn hợp lệ hoặc yêu cầu AI theo quota; không tự tạo toàn bộ kho.
- Ghi chú mới là dữ liệu của trình duyệt. File JSON xuất ra là bản dự phòng; chưa có giao diện nhập lại. Backup PostgreSQL/media không bao gồm localStorage.
- Các nguồn non-DEMO đã có mapping; audit cấu trúc và toàn bộ risk queue đã xử lý. Chưa chứng nhận soát thủ công mọi ký tự; không thay chữ bằng suy đoán.
- Kiểm desktop/tablet/mobile là viewport Chromium với dữ liệu DEMO; không suy rộng thành mọi thiết bị thật hoặc mọi dạng tài liệu nhập có thể có.
- Filesystem và kết nối DB trực tiếp của Owner, cũng như nội dung đã tải trước khi mở Mock, nằm ngoài ranh giới HTTP của ứng dụng cá nhân.

Code-review graph được refresh với repo root tuyệt đối, không lỗi indexing. Một lệnh focused-review MCP bị hạ tầng từ chối do chính sách approval; đã tiếp tục bằng source/diff và reviewer tĩnh độc lập. Review tĩnh độc lập đã đọc exam/group/check/AI wiring/deep-link, không thấy lỗi còn lại trong phần đã đọc; không dùng kết luận từng phần đó thay browser/security acceptance.
