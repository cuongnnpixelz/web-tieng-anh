# CR10 — Báo cáo đối soát OCR hiện tại

Ngày: 13/12/2026 (Asia/Saigon).

## Kết quả hiện tại

**PASS_CURRENT_CATALOG_DETECTED_RISKS** trên database local `reading_cr05_engine_final`: **27 đề, 190 phiên bản** (27 published, 163 archived), **2.518 câu, 10.072 lựa chọn, 483 nhóm và 689 đoạn**.

Fingerprint catalog:

```text
9c5453c5450bce7e2c7a2c8e1cddff27d0d33d9da299f1eba1b560e2abb39d43
```

Kiểm schema, cấu trúc và phép chiếu runtime toàn catalog đạt. **Hồi quy đã xác nhận: 0; lỗi đã xác nhận chưa sửa: 0; rủi ro chưa phân loại: 0.**

[Kiểm chứng hiện tại](../../artifacts/CR10/ocr-verification.json) · [Trạng thái catalog](../../artifacts/CR10/ocr-current-state.json) · [Tổng hợp release](../../artifacts/CR10/ocr-release-summary.json)

## Hiệu chỉnh đã xuất bản

Tổng cộng **25 vị trí hiệu chỉnh phân biệt: 22 đoạn và 3 prompt**, trên **18 đề**. Worker đã xuất bản **25 phiên bản kế nhiệm** qua Admin theo cơ chế supersede. Đây là hai chỉ tiêu khác nhau; không cộng các lần phục hồi hồi quy thành lỗi mới và không cộng phiên bản do writer khác tạo vào số xuất bản của worker.

- Hai đợt đầu sửa21 vị trí phân biệt:18 đoạn và3 prompt.
- Round3 phục hồi một prompt bị phiên bản kế nhiệm đưa lỗi trở lại.
- Round4 phục hồi hai vị trí cũ: ETS2024 Test01 `q-167` và ETS2025 Test01 `p-147-1`. Gói được tạo lại trên catalog184 phiên bản ổn định, giữ các chỉnh sửa và định dạng mới. Sau xuất bản:186 phiên bản.
- Round5 sửa thêm bốn đoạn có ảnh nguồn xác nhận bằng năm phép thay thế tối thiểu. Sau xuất bản:190 phiên bản.

| Đề | Đoạn round5 | Hiệu chỉnh có căn cứ nguồn |
| --- | --- | --- |
| ETS2024 Test06 | `p-161-1` | Khôi phục ngày bị thiếu và sửa một chỗ dính từ |
| ETS2024 Test08 | `p-172-1` | Sửa chữ số ngày đăng bị OCR sai |
| ETS2024 Test09 | `p-186-3` | Bỏ chữ rác sau chữ ký không có trong nguồn |
| ETS2025 Test03 | `p-164-1` | Khôi phục trường chủ đề và ngày bị mất |

Round4 và round5 giữ nguyên lựa chọn, khóa đáp án, media, nhóm và nội dung ngoài các vị trí được xác nhận bằng nguồn. Round5 không sửa prompt. Gói chứa nội dung đề chỉ nằm trong `.local-run/cr10-ocr/` bị Git bỏ qua; artifact theo dõi chỉ chứa ID, đường dẫn, số liệu và hash.

## Ràng buộc nguồn và hàng đợi rủi ro

Đã ràng buộc lại **150 mục nguồn và141 mục prompt/options lịch sử** sang phiên bản hiện tại bằng ID, hash trường/đoạn, vị trí token khi còn tồn tại và checksum nguồn. Token đã được sửa hoặc thay cách biểu diễn có quyết định riêng; không giữ nguyên offset cũ để chứng nhận phiên bản mới.

Đã xem **46 sheet nguồn/current và ba crop bổ sung**. Quét câu hỏi mới có139 cảnh báo thuộc phạm vi đã rà; bốn mapping thủ công bằng trang nguồn được kiểm lại. **2.400 câu non-DEMO có nguồn tương ứng** (2.396 mapping tự động và4 mapping phục hồi);118 câu còn lại là DEMO tự biên soạn.

| Phạm vi hiện tại | Số mục | Chưa phân loại |
| --- | ---: | ---: |
| Mục nguồn lịch sử đã ràng buộc lại | 150 | 0 |
| Mục prompt/options lịch sử đã ràng buộc lại | 141 | 0 |
| Cảnh báo nguồn thô hiện tại | 166 | 0 |
| Cảnh báo regex hiện tại | 68 | 0 |

166 cảnh báo thô gồm125 token và41 khác biệt số liệu so với OCR cũ. 68 cảnh báo regex gồm66 dấu phân cách layout/metadata và2 tên miền có chữ số. Đây là **cảnh báo đã phân loại, không phải số lỗi còn lại**. OCR cũ và độ tin cậy token chỉ dùng để tìm vị trí cần xem nguồn.

[Đối soát nguồn hiện tại](../../artifacts/CR10/ocr-current-source-reconciliation.json) · [Hàng đợi](../../artifacts/CR10/ocr-source-review-queue.json) · [Quyết định regex](../../artifacts/CR10/ocr-dispositions.json) · [Phân loại lịch sử và liên kết hiện tại](../../artifacts/CR10/ocr-source-classification.json)

Nguồn local gồm23 PDF riêng hỗ trợ24 đề non-DEMO;645 đoạn có crop/TSV,1.840 tham chiếu TSV và259.241 quan sát token. Nguồn nội dung `test-1-rc` được khôi phục bằng so sánh với cả23 đề ETS và PDF local cùng đề. Hiện khớp400 lựa chọn,100 khóa và84/84 prompt ngoài Part6 với ETS2024 Test01 sau chuẩn hóa. Không thay metadata năm; chưa khẳng định file Drive giống từng byte khi thiếu checksum remote.

[Manifest nguồn](../../artifacts/CR10/ocr-sources.json) · [Kiểm nguồn](../../artifacts/CR10/ocr-source-checks.json) · [Nguồn legacy](../../artifacts/CR10/ocr-source-aliases.json)

## Backup, kiểm bản sao và giữ lịch sử

Mỗi đợt xuất bản dùng backup database và đủ621 media, restore sang database riêng, rồi chạy Admin import/validate/publish trên bản sao trước khi xuất bản local. Không reset hoặc chạy migration.

| Đợt | Backup local | DB sao chép | Kiểm copy/local |
| --- | --- | --- | --- |
| Round4 | `.local-run/cr10-backups/before-ocr-1797149640364/` | `reading_cr10_ocr_1797149640364` | Mỗi bên2×100/100;2 sentinel giữ pin nguồn |
| Round5 | `.local-run/cr10-backups/before-ocr-1797150030930/` | `reading_cr10_ocr_1797150030930` | Mỗi bên4×100/100;4 sentinel giữ pin nguồn |

SHA-256 dump round4: `4e5fb932eb1412308b4b4147d5efb5b0975ea95419bdba24c2d35931a4717710`.

SHA-256 dump round5: `fc724285d8bd8b5baf5f3e2844e19a56cd847d83e857827f5bd968887d11f79a`.

**82 phiên và45 kết quả, cùng fingerprint của12 bảng lịch sử, giữ nguyên so với backup ngay trước round4 và round5.** Checkpoint cũ81 phiên/45 kết quả là mốc lịch sử riêng; không sửa lịch sử để làm khớp số cũ và không tuyên bố hash của82 hàng bằng hash của81 hàng.

Kiểm cuối xác nhận **85 package nguồn qua các đợt giữ nguyên payload** và đủ **621 media live/backup** đúng checksum. Các phiên đang làm và kết quả cũ tiếp tục dùng phiên bản đã ghim. Lượt chấm kiểm chứng local chạy trong transaction rollback.

## Kiểm chứng READ ONLY và bàn giao

Hai lần kiểm độc lập lúc **15:27:04 và15:27:33 ngày13/12/2026** dùng `REPEATABLE READ READ ONLY`, đều đạt trên cùng fingerprint190 phiên bản, hồi quy0 và rủi ro chưa phân loại0. Ba quan sát bổ sung từ15:27:33 đến15:27:43 cùng fingerprint, không thấy catalog write lock. Những lần parent chạy sau được ghi riêng theo timestamp/fingerprint trong file checks.

[Các lần kiểm READ ONLY](../../artifacts/CR10/ocr-final-read-only-checks.json) · [Kiểm ổn định catalog](../../artifacts/CR10/ocr-final-stability.json)

Lệnh kiểm hiện hành:

```powershell
node scripts/cr10-ocr-verify-current.mjs
```

`node scripts/cr10-ocr-verify.mjs` cũng chuyển sang nhánh current khi có reconciliation. Lệnh chỉ đọc DB và ghi bằng chứng tổng hợp. Bảy kiểm thử audit DEMO đạt; kiểm cú pháp script, diff và artifact không chứa nội dung đề/credential đã đạt. Parent tạo lại hash artifact sau hai vòng kiểm tổng hợp cuối.

Server copy3177 đã dừng. Các lần thử dùng frozen build root trong `artifacts/CR10/browser/frozen-build.json`; không chạy build hay sửa `.next`, không tác động3160 hoặc tiến trình3000. Frozen artifact giữ hash `37426cf82bc5e351da5ded4e822e379d3b2c3960f0e392a003020ba3c3db4ced`. Không sửa mã sản phẩm/contracts/migrations/package/Next config; không gọi provider/paid API hoặc push.

## Biên nhận lịch sử

Các liên kết dưới ghi kết quả tại từng thời điểm; receipt đã bị kế nhiệm không được đổi nghĩa thành chứng nhận phiên bản hiện tại. Trạng thái BLOCKED/CURRENT_CATALOG_CHANGED của các mốc124/167 đã được xử lý bằng round4/round5 và reconciliation hiện tại.

| Mốc | Biên nhận | Kiểm bản sao / độc lập |
| --- | --- | --- |
| Đợt đầu | [Publication](../../artifacts/CR10/ocr-publication.json) | [Copy](../../artifacts/CR10/ocr-copy-validation.json) |
| Round2 | [Publication](../../artifacts/CR10/ocr-round2-publication.json) | [Copy](../../artifacts/CR10/ocr-round2-copy-validation.json) |
| Checkpoint124 | [PASS lịch sử giữ riêng](../../artifacts/CR10/ocr-verified-release-checkpoint.json) | Không thay bằng số liệu catalog190 |
| Round3 | [Publication](../../artifacts/CR10/ocr-round3-publication.json) | [READ ONLY](../../artifacts/CR10/ocr-round3-independent-verification.json) |
| Round4 | [Publication](../../artifacts/CR10/ocr-round4-publication.json) | [Copy](../../artifacts/CR10/ocr-round4-copy-validation.json) · [READ ONLY](../../artifacts/CR10/ocr-round4-independent-verification.json) |
| Round5 | [Publication](../../artifacts/CR10/ocr-round5-publication.json) | [Copy](../../artifacts/CR10/ocr-round5-copy-validation.json) · [READ ONLY](../../artifacts/CR10/ocr-round5-independent-verification.json) |

## Giới hạn kết luận

**Chưa nghiệm thu thủ công từng ký tự của toàn bộ câu hỏi, lựa chọn và đoạn đọc**, hoặc từng chỉnh sửa ngoài vùng rủi ro do writer khác tạo. PASS hiện tại xác nhận cấu trúc toàn catalog, các vị trí sửa có nguồn và ràng buộc/phân loại rủi ro đã phát hiện. Không đồng nghĩa mọi nội dung đều hoàn hảo.

Ba ảnh có dữ kiện tiếp tục được giữ nguyên. Không tạo lời giải, bản dịch hoặc dẫn chứng hàng loạt; kiểm dẫn chứng cấu trúc không thay thế đánh giá ý nghĩa. Browser/visual và hai vòng kiểm tổng hợp sau round5 do parent quản lý riêng, cùng cập nhật progress/matrix/báo cáo chính. Báo cáo OCR này không tự đóng gate CR10.
