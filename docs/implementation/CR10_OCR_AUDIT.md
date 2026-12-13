# CR10 — Kiểm toán OCR và cấu trúc toàn bộ catalog

Ngày: 13/12/2026 (Asia/Saigon). Phạm vi worker: công cụ `scripts/cr10-ocr-*`, báo cáo này và bằng chứng tổng hợp `artifacts/CR10/ocr*`. Không sửa mã giao diện, bảo mật, migration hay provider. Theo chỉ thị tiếp nối của PO, phạm vi được mở thêm sao lưu, thử trên DB sao chép và xuất bản các hiệu chỉnh có nguồn qua Admin local; không cần một bước phê duyệt mới.

## Kết luận và giới hạn nghiệm thu

**Cập nhật sau checkpoint: writer khác đang xuất bản đồng thời và ghi đè bản sửa.** Kiểm chứng hai đợt dưới đây áp dụng snapshot 124 phiên bản lúc 09:59 ngày 13/12/2026. Worker phát hiện hồi quy ETS 2024 Test 01 `q-167`, đã backup/thử copy/xuất bản lại an toàn ở đợt ba; sau đó writer khác lại kế nhiệm version này và phục hồi lỗi. Snapshot mới có **167 phiên bản, 24 đề khác version so với checkpoint cũ**; schema/cấu trúc/runtime toàn bộ vẫn không có lỗi cấu trúc. Kiểm giữ 21 hiệu chỉnh riêng biệt: **6 không đổi, 13 giữ hiệu chỉnh nhưng khác định dạng, 2 hồi quy có nguồn** (`q-167` nêu trên và trường ngày của ETS 2025 Test 01 `p-147-1`), không còn vị trí hiệu chỉnh chưa phân loại. [Trạng thái hiện tại](../../artifacts/CR10/ocr-current-state.json) ghi ID/trường/hash. [Kiểm chứng toàn catalog](../../artifacts/CR10/ocr-verification.json) là `BLOCKED_CURRENT_CATALOG_CHANGED`; [PASS checkpoint cũ](../../artifacts/CR10/ocr-verified-release-checkpoint.json) và [PASS độc lập đợt ba](../../artifacts/CR10/ocr-round3-independent-verification.json) là bằng chứng lịch sử, không chứng nhận version kế nhiệm. Không tuyên bố source queue của các phiên bản do tiến trình khác xuất bản đã được ràng buộc lại.

Đã kiểm kê toàn bộ **27 đề đang xuất bản**, gồm **2.518 câu, 10.072 lựa chọn, 483 nhóm và 689 đoạn**. Kiểm tự động toàn bộ schema, cấu trúc và phép chiếu dữ liệu runtime không phát hiện lỗi cấu trúc ở snapshot trước hiệu chỉnh. Điều này **không đồng nghĩa OCR đúng từng ký tự**: đối chiếu ảnh nguồn đã xác định 14 đoạn cần hiệu chỉnh trên 11 đề, trong đó có lỗi thứ tự cột trong chat và chữ viết tay OCR sai.

**Hai đợt đã xuất bản local 18 phiên bản kế nhiệm trên 15 đề, hiệu chỉnh 18 đoạn và 3 prompt**, sau backup và thử trên DB sao chép. Cả bản sao và DB local đều đạt tổng 18 lượt chấm 100/100 bằng transaction rollback; lịch sử không đổi tại checkpoint đó. Gói có nguồn tại `.local-run/cr10-ocr/corrections/` và `.local-run/cr10-ocr/round2/corrections/`; không chứa nội dung đề trong artifact theo dõi Git. [Tổng hợp hai đợt](../../artifacts/CR10/ocr-release-summary.json) và [kiểm chứng checkpoint](../../artifacts/CR10/ocr-verified-release-checkpoint.json) là bằng chứng tổng; [biên nhận đợt đầu](../../artifacts/CR10/ocr-publication.json) và [biên nhận đợt hai](../../artifacts/CR10/ocr-round2-publication.json) ghi từng phiên bản.

**Đã phân loại đủ toàn bộ 150 mục nguồn và 141 mục rủi ro câu hỏi mở rộng; không còn mục chưa phân loại hoặc lỗi đã xác nhận chưa sửa trong phạm vi này.** Phân loại này tách biệt với việc biên tập thủ công từng ký tự của toàn kho — chưa tuyên bố hoàn thành việc đó. Nguồn nội dung của `test-1-rc` đã được xác định bằng so sánh với toàn bộ 23 đề ETS và ảnh/PDF local; không đổi metadata năm hay khóa. Browser/visual regression do parent thực hiện riêng, không được tính là đã chạy trong báo cáo worker này.

## CR09.1 thực tế và nguồn kế thừa

Đã đọc `07_PROJECT_PROGRESS.md`, `08_DECISION_LOG.md`, ma trận công cụ, báo cáo/manifest chuyển toàn bộ đoạn Reading, báo cáo nhập ETS 2024, CR08 và các script conversion local. Không tìm thấy báo cáo/nghiệm thu riêng mang tên CR09.1 trong tài liệu hiện có; không tự gắn nhãn COMPLETE.

Snapshot trước CR10 có **106 phiên bản: 27 published và 79 archived**. Cả 23 đề ETS đang dùng phiên bản khác, mới hơn version trong `READING_ALL_TEXT_CONVERSION_MANIFEST.json`. Ngoài ra `test-1-rc` đang ở V2 và đã có rich text. Mã nguồn ở commit `b4b4dca` cũng có hợp đồng rich blocks/spans; đây là bằng chứng khả năng hỗ trợ, không phải bằng chứng toàn bộ OCR đã được biên tập.

Trước CR10, đối chiếu 2.518 câu với `.source.json` trước conversion cho thấy **253 câu khác prompt và/hoặc body lựa chọn; không đổi khóa**. Đợt hai sửa thêm ba prompt có ảnh nguồn, nên số hiện hành là **256 câu khác bản trước conversion**, vẫn không đổi khóa. Phát biểu “câu hỏi giữ nguyên” trong báo cáo conversion cũ chỉ mô tả đợt đó. [ocr-version-comparison.json](../../artifacts/CR10/ocr-version-comparison.json) ghi ID/tên trường, không chép câu hỏi.

Trạng thái có thể chứng minh: **đã quan sát thay đổi nội dung/rich text trên toàn catalog ETS; chưa có bằng chứng nghiệm thu biên tập CR09.1 trên toàn kho**.

## Số liệu trước hiệu chỉnh CR10

| Chỉ tiêu | Toàn catalog | ETS 2023–2025 |
| --- | ---: | ---: |
| Đề | 27 | 23 |
| Câu | 2.518 | 2.300 |
| Lựa chọn | 10.072 | 9.200 |
| Part 5 / Part 6 / Part 7 | 754 / 408 / 1.356 | 690 / 368 / 1.242 |
| Nhóm / đoạn | 483 / 689 | 437 / 621 |
| Khối chữ / bảng / ảnh | 1.844 / 71 / 3 | 1.682 / 66 / 3 |
| Chỗ trống có cấu trúc | 408 | 368 |
| Nhãn inline ETS | 368 | 368 |
| Khối chữ có thuộc tính rich text | 1.775 | 1.672 |
| Khoảng định dạng Unicode | 932 | 905 |
| Dẫn chứng đã nhập | 10 | 7 |
| Câu có dẫn chứng | 6 | 4 |
| Câu có lời giải đã nhập | 12 | 8 |

Ba đề DEMO tự biên soạn có 118 câu; `test-1-rc` là đề non-DEMO 100 câu chưa rõ năm/PDF gốc. Không gọi bốn đề này đều là DEMO. Tổng hợp ở bảng chỉ tính nội dung package; không đồng nhất với số lời giải AI đã cache trong các bảng bổ sung.

Sau hai đợt tại checkpoint: **124 phiên bản (27 published, 97 archived)**; số câu/lựa chọn/nhóm/đoạn/ảnh/blank không đổi. Có 1.869 text blocks, 72 bảng, 1.800 rich text blocks và 934 spans; cả 27 package khớp phép chiếu runtime và không có lỗi cấu trúc. [ocr-summary.json](../../artifacts/CR10/ocr-summary.json) và [ocr-catalog.csv](../../artifacts/CR10/ocr-catalog.csv) chứa số liệu checkpoint; số liệu snapshot mới nằm trong `ocr-current-state.json`. Fingerprint trước CR10: `b5425540a645e64bc7fa634210ee23d78e2dabcb005a20cb8aa8ffc2783e4f23`; sau hai đợt: `a1c8bfda28203dd5ad7998ae5b868c91d5a8f574eb3187fd943c36b6e7094beb`.

## Nguồn local và mức bao phủ

- **23 PDF riêng đọc được**, đối chiếu hash/số trang bằng PyMuPDF, hỗ trợ 24 đề non-DEMO (một đề legacy cùng nội dung): `.local-run/import-2024/test-{1..10}.pdf`; `.local-run/cr08/pilot.pdf`, `2023-{2..10}.pdf`, `pilot25.pdf`, `2025-{2..3}.pdf`.
- **618 ảnh cắt và 618 đoạn có TSV** trong inventory conversion; ba đoạn ETS đã chuyển ở pilot không nằm trong inventory OCR batch này, nhưng nội dung hiện hành vẫn được kiểm cấu trúc và có PDF của đề tương ứng.
- Đợt đầu đọc **1.763 TSV / 249.647 quan sát token**. Sau khôi phục nguồn legacy, 645 đoạn có crop/TSV; đọc 1.840 tham chiếu TSV / 259.241 quan sát token (gồm các tham chiếu dùng chung) và so sánh 621 đoạn ETS với OCR cũ. Không coi OCR cũ là bản chép chuẩn.
- Ba ảnh mang dữ kiện tiếp tục được giữ: ETS 2023 Test 02 `p-191-1`, Test 04 `p-191-1`, Test 05 `p-151-1`. Không ép chuyển các hình này sang chữ.
- `test-1-rc`: đã khôi phục liên kết nguồn, xem mục dưới. Ba đoạn ETS pilot không có crop trong inventory batch vẫn có PDF cấp đề và đã được kiểm cấu trúc.

### Xác định nguồn `test-1-rc`

[ocr-source-aliases.json](../../artifacts/CR10/ocr-source-aliases.json) ghi phép so fingerprint câu hỏi/lựa chọn/khóa với **cả 23 đề ETS**, không dựa vào title. Trước sửa, chỉ ETS 2024 Test 01 khớp 400/400 lựa chọn và 100/100 khóa theo cùng ordinal/Part; 83/84 prompt ngoài Part 6 khớp sau chuẩn hóa case/dấu. Prompt khác duy nhất được đối chiếu ảnh nguồn, chứng minh bản ETS có lỗi nhận dạng tên riêng; đã sửa ở đợt hai. Sau sửa, fingerprint chuẩn hóa của toàn bộ câu/lựa chọn/khóa khớp duy nhất ETS 2024 Test 01; 84/84 prompt ngoài Part 6 khớp. Prompt Part 6 do engine tạo để tham chiếu blank được loại khỏi phép so văn bản; không loại các lựa chọn hay khóa.

Đã ánh xạ cả 27 đoạn theo nhóm câu/ordinal và thứ tự tài liệu; so sánh word-set từng đoạn đạt tối thiểu 0,91011. Đã xem trực tiếp câu đầu và bốn lựa chọn trên trang PDF 2, xác nhận khớp cả hai package; xem thêm nguồn câu khác nhau và các cảnh báo legacy. Dữ liệu này xác nhận cùng nội dung đề, không phải chứng chỉ soát từng ký tự mọi đoạn.

Parent cung cấp Drive candidate `TEST 1 RC_.pdf`, ID `1WnJrSms2S-AxRT-fKhmbEBqO3zJqeYum`. File local `.local-run/import-2024/test-1.pdf` có đúng **19.452.799 byte**, SHA-256 `70cbd8e099d8539e05c92b6ebc3732c7228a717d972b7e24507b071a39956020`, MD5 `c7f0a70f2e094ca56f83caa06c6788af`. Kích thước khớp metadata parent cung cấp; chưa có checksum remote nên không tuyên bố hai file giống từng byte. Không cần tải thêm để xác nhận nguồn nội dung hiện có; không đổi năm, title hay khóa của legacy.

So lại **cả 23 candidate hiện tại**: chỉ ETS 2024 Test 01 khớp đủ 400 lựa chọn/100 khóa, 83/84 prompt ngoài Part 6; prompt khác là hồi quy `q-167`. Ngay sau đợt ba từng đạt **84/84 prompt ngoài Part 6, 400/400 lựa chọn và 100/100 khóa**, rồi writer khác tái đưa lỗi vào version kế nhiệm. Manifest giữ riêng `verifiedReleaseContentIdentity` (khớp đầy đủ tại checkpoint) và `currentContentIdentity`, không đổi lịch sử bằng chứng.

Đợt ba phục hồi đúng một prompt ở `.local-run/cr10-ocr/round3/corrections/`, manifest [ocr-round3-corrections.json](../../artifacts/CR10/ocr-round3-corrections.json) có trạng thái `PUBLISHED_LOCAL_VERIFIED`. Đã xem lại nguồn PDF trang 16, khớp source/package fingerprint và backup trước import. Backup `.local-run/cr10-backups/before-ocr-1797131934243/`, dump SHA-256 `f5c0f3a7f7be5778b0c05774b889843c4bd2b6c85b254a36df2ea50648932e46`, đủ 621 media; copy `reading_cr10_ocr_1797131934243`. Cả copy/local qua Admin validate/publish, chấm 100/100 rollback, giữ pin phiên Practice tạo trước publish và history 81 phiên/45 kết quả. Version local mới `1e733fb5-6caf-4dd9-89ab-2b7348f27b34`; không đổi lựa chọn/khóa/media/nhóm hay các đề khác trong đợt này. [Biên nhận local](../../artifacts/CR10/ocr-round3-publication.json), [kiểm copy](../../artifacts/CR10/ocr-round3-copy-validation.json) và [kiểm độc lập READ ONLY](../../artifacts/CR10/ocr-round3-independent-verification.json) chứng minh 27 package nguồn, 621 media backup và 12 bảng history giữ nguyên. Server copy 3177 đã dừng.

Tổng worker đã xuất bản **19 successor trên 15 đề**: 18 đoạn, ba prompt riêng biệt và một lần phục hồi lại prompt bị tiến trình sau ghi trở về trước sửa. Không cộng đợt xuất bản của tiến trình khác vào số sửa của worker. `ocr-release-summary.json` giữ tổng hai đợt tại checkpoint; bằng chứng bổ sung đợt ba được liên kết riêng. Lần `round4 prepare` bị fingerprint guard chặn **trước pg_dump/import/live writes** vì catalog tiếp tục đổi từ snapshot 150 lên 167 version. Worker giữ nguyên guard, không cố cập nhật published rows để thắng writer khác.

Đã xem lại cả hai ảnh nguồn; [gói phục hồi hợp nhất](../../artifacts/CR10/ocr-round4-corrections.json) chuẩn bị offline trên fingerprint snapshot 167: hai đề, một prompt và một trường metadata, schema/cấu trúc đạt, lựa chọn/khóa/media/nhóm giữ nguyên. Package chứa nội dung chỉ ở `.local-run/cr10-ocr/round4/corrections/`. Parent cần dừng/hoàn tất writer khác trước khi chạy runner dưới; đây là điều phối kỹ thuật để không tái ghi đè, **không phải yêu cầu phê duyệt mới**. Nếu catalog đã đổi, lấy snapshot mới rồi chạy `cr10-ocr-current-state.mjs` và `cr10-ocr-prepare-recovery.mjs` trước khi tạo lại correction manifest; các script từ chối ghi đè release-state đã bắt đầu.

```powershell
# Terminal A — chỉ sau khi writer khác đã dừng/hoàn tất.
$env:CR10_OCR_ROUND='round4'
node scripts/cr10-ocr-release.mjs prepare
if ($LASTEXITCODE -ne 0) { throw 'Backup/copy preparation failed; stop.' }
# prepare tạo backup DB + toàn bộ media trong .local-run/cr10-backups/ và DB copy mới;
# đọc đường dẫn/count trong state, báo parent DB/backup trước publish.

# Terminal B — cùng biến CR10_OCR_ROUND, server copy ở cổng 3177.
$env:CR10_OCR_ROUND='round4'
node scripts/cr10-ocr-release.mjs serve-copy

# Terminal A — test-copy phải exit 0 trước publish-local.
node scripts/cr10-ocr-release.mjs test-copy
if ($LASTEXITCODE -ne 0) { throw 'Copy validation failed; do not publish.' }
node scripts/cr10-ocr-release.mjs publish-local
if ($LASTEXITCODE -ne 0) { throw 'Publication failed; inspect local receipts.' }
node scripts/cr10-ocr-verify-round.mjs
```

Runner từ chối nguồn/fingerprint khác manifest; không chạy lại `prepare` nếu đã có release-state. Dừng server copy sau kiểm chứng, giữ DB/backup. Không suy rộng việc sửa hồi quy thành nghiệm thu các thay đổi đồng thời khác.

[ocr-sources.json](../../artifacts/CR10/ocr-sources.json) ghi đường dẫn, checksum và vị trí; [ocr-source-checks.json](../../artifacts/CR10/ocr-source-checks.json) ghi số trang/TSV và chênh lệch tổng hợp. Không sao chép đề hay ảnh vào tài liệu này.

## Các kiểm tra đã triển khai

1. Schema import hiện hành; ID và thứ tự không trùng; chuỗi câu liên tục; Full Reading 100 câu/75 phút với 30/16/54 câu theo Part; ID ETS ánh xạ ordinal + 100.
2. Bốn lựa chọn A–D duy nhất, không rỗng, khóa đáp án thuộc lựa chọn. So sánh package với bảng `questions`, `answer_options`, `answer_keys` thực sự dùng bởi engine.
3. Nhóm đúng Part, không rỗng; Part 6 có bốn câu/một đoạn; mỗi câu có đúng một blank cùng nhóm, thứ tự blank tăng, nhãn inline khớp; Part 7 có một/hai/ba tài liệu với thứ tự hợp lệ. Kiểm các marker chèn câu `[1]…[4]`.
4. Bảng đúng chiều rộng và căn cột; text không rỗng; ảnh trỏ media đã khai báo; rich spans có khoảng code point sau NFC hợp lệ. So sánh cả blocks runtime, gồm ánh xạ UUID blank/media, với package.
5. Dẫn chứng trỏ text block cùng nhóm, khoảng ký tự hợp lệ và không trùng; so sánh với `evidence_refs`, bao gồm cờ `needs_review`. Chỉ kiểm dẫn chứng đã tồn tại; không tạo dẫn chứng hay bản dịch còn thiếu.
6. Dấu hiệu OCR: ký tự thay thế/control, lẫn chữ–số, dấu phân cách, markup thật, marker chưa chuyển và dòng chỉ dẫn/tràn câu hỏi từ crop. Chặn nhầm email trong ngoặc nhọn bằng kiểm thử riêng.
7. Đọc mọi nguồn TSV có sẵn, lấy độ tin cậy cao nhất của cùng token qua các biến thể; ưu tiên token dưới 60 còn hiện trong bản mới. So sánh token có số với OCR cũ để tìm vị trí cần đối chiếu.

Kết quả trước hiệu chỉnh: **0 lỗi schema/cấu trúc/range/runtime projection**. Sáu cảnh báo regex được đối chiếu ảnh: bốn dấu phân cách dùng cho navigation/metadata và hai tên miền thật chứa chữ số; giữ nguyên. Độ tin cậy OCR không đủ để quyết định thay chữ.

## Hiệu chỉnh xác định được từ nguồn

Đã xem trực tiếp ảnh nguồn cho mọi vị trí dưới đây; checksum ảnh/PDF và before/after blocks nằm trong manifest. Các sheet review nằm trong thư mục bị Git bỏ qua.

| Đề | Đoạn | Loại lỗi có căn cứ |
| --- | --- | --- |
| ETS 2023 Test 02 | `p-151-1` | Tên trong chữ ký OCR sai |
| ETS 2023 Test 04 | `p-158-1` | Tên trong chữ ký OCR sai |
| ETS 2023 Test 08 | `p-176-1` | Ký tự email OCR sai |
| ETS 2023 Test 10 | `p-172-1` | Ký tự email OCR sai |
| ETS 2024 Test 02 | `p-181-2`, `p-196-2` | Chữ ký; trường và phần ghi chú biểu mẫu |
| ETS 2024 Test 03 | `p-196-2` | Nội dung viết tay bị OCR sai |
| ETS 2024 Test 04 | `p-155-1` | Tên trong chữ ký OCR sai |
| ETS 2024 Test 05 | `p-176-2` | Hình trang trí bị OCR thành chữ, thứ tự nav/heading |
| ETS 2024 Test 09 | `p-158-1` | Tiêu đề OCR sai |
| ETS 2025 Test 01 | `p-151-1`, `p-186-2`, `p-186-3` | Rác viền scan ở hai đoạn; nội dung thư OCR sai |
| ETS 2025 Test 02 | `p-172-1` | Thứ tự cột/tên người/thông điệp chat OCR sai |

Mọi package dùng `version.mode='supersede'`, ghim source version/revision/hash. **Trong đợt đầu**, toàn bộ câu hỏi giữ nguyên. Cả hai đợt giữ nguyên lựa chọn, khóa, media, nhóm, mini preset và các đoạn ngoài vị trí đã rà. Không đoạn đã hiệu chỉnh nào có evidence anchor cần chuyển; với token thay độ dài, rich spans được dịch chuyển hoặc bị chặn khi giao cắt một phần. Đoạn dựng lại dùng block text/table có cấu trúc, giữ tên/thời điểm/thứ tự phát biểu từ ảnh. Bản chép và JSON package chỉ ở `.local-run/cr10-ocr/`.

### Đợt hai — sau phân loại toàn bộ hàng đợi

| Đề | Vị trí | Hiệu chỉnh xác định từ ảnh nguồn |
| --- | --- | --- |
| ETS 2023 Test 06 | `p-157-1` | Loại chữ rác sinh từ viền/biểu tượng điện thoại, giữ lời chat |
| ETS 2023 Test 08 | `p-164-1` | Loại block chữ rác từ khung điện thoại |
| ETS 2023 Test 09 | `p-155-1` | Khôi phục thứ tự hai cột của bài đọc |
| ETS 2025 Test 01 | `p-147-1` | Bỏ ký tự khung lẫn metadata, khôi phục ngày bị thiếu từ nguồn |
| ETS 2023 Test 03 | `q-153` | Sửa hậu tố giờ bị OCR sai chữ |
| ETS 2023 Test 04 | `q-154` | Sửa hậu tố giờ bị OCR sai chữ |
| ETS 2024 Test 01 | `q-167` | Sửa tên riêng theo ảnh câu hỏi, đối chiếu với bản legacy |

Đợt hai thay đúng ba prompt đã khai báo; toàn bộ lựa chọn/khóa và các câu ngoài vị trí đã rà giữ nguyên. Invariant kiểm cả package kỳ vọng và phép chiếu runtime; không giữ assertion “mọi câu hỏi không đổi” vốn chỉ đúng với đợt đầu.

## Sao lưu, thử trên bản sao và xuất bản local

- DB đích: `reading_cr05_engine_final`, PostgreSQL loopback port 56404. Tài khoản runtime không đổi; kết nối maintenance local theo cùng quy ước các script CR09/verification đã có, không sửa role/policy.
- Backup đầy đủ database dạng custom dump với exported snapshot `REPEATABLE READ READ ONLY`; copy và kiểm checksum **621 media đã đăng ký accepted**. Thư mục: `.local-run/cr10-backups/before-ocr-1797129117853/`. Hash dump: `ba18e7ea10aa35afb5a37289075b46c88df8371e4eb73e5f7a4c1efaad88ddc5`.
- Khôi phục vào DB riêng `reading_cr10_ocr_1797129117853`, không reset/migration. Media bản sao nằm dưới Windows temp riêng, không dùng thư mục media của parent browser tests.
- Server copy port 3177; dùng `scripts/import-reading-bundles.mjs --publish` qua Admin hiện có, tắt provider trong tiến trình thử. Tạo 11 phiên trước publish để kiểm pinning; tất cả vẫn đọc version nguồn sau publish. Lịch sử đã có giữ nguyên.
- 11/11 gói trên bản sao qua Admin/import/validate/publish; 11/11 chấm **100/100** trong transaction rollback và mở được Review. Không lộ khóa/lời giải trong content window Full ở vị trí kiểm. 16 đề ngoài phạm vi không đổi.
- Trước xuất bản local: kiểm lại toàn catalog/source payload/revision, hash package, ảnh/PDF, backup và history; đọc source qua HTTP local để đối chiếu ứng dụng đích. Sau xuất bản: kiểm successor, nội dung, khóa, chấm rollback, toàn bộ fingerprint bảng lịch sử và package nguồn đã ghim. Bằng chứng thực tế được ghi trong `ocr-publication.json`; không coi bước chuẩn bị thay thế kết quả này.

Xuất bản đã thực hiện trên DB đích và bản sao. **81 phiên và 45 kết quả đã có giữ nguyên** cùng toàn bộ 12 fingerprint bảng lịch sử. Riêng đợt đầu: 27 package nguồn giữ nguyên payload, 16 đề ngoài phạm vi giữ version cũ. Kiểm cuối độc lập dùng `READ ONLY`, xác minh backup/media/source/current catalog. Server thử 3177 đã dừng, giữ DB sao chép/backup; không tác động server/browser test của parent.

Đợt hai dùng backup mới `.local-run/cr10-backups/before-ocr-1797130458503/` (621 media), dump SHA-256 `7d13eb56382523646d3e3ccee34cb08a86a0fc3783d57eb541bdd08c6e418d5c`; bản sao kiểm thành công `reading_cr10_ocr_1797130641762`. 7/7 đề đạt 100/100 trên cả copy/local, bảy phiên Practice tạo trước publish giữ pin nguồn. Lần thử copy đầu bị guard Admin chặn vì sentinel Mock còn mở; không ghi live. Giữ bản sao đó và phục hồi backup sang DB mới, dùng sentinel Practice cùng cơ chế ghim version; không sửa/bỏ qua guard. Full Reading scoring chạy sau publish trong transaction rollback. Sau hai đợt, giữ nguyên 38 package nguồn phân biệt qua các mốc và history 81 phiên/45 kết quả; 12 đề không thuộc cả hai đợt giữ version gốc. Biên nhận đợt đầu có thể đã được phiên bản đợt hai kế nhiệm; manifest ghi riêng `receiptVersionState` và `currentVersionId`.

Kiểm lịch sử gồm toàn hàng của `exam_sessions`, `session_questions`, `user_answers`, `question_flags`, `exam_submissions`, `exam_results`, `part_results`, `question_results`, `practice_checks`, `saved_questions`, `user_vocabulary`, `wrong_answer_records`. Chỉ hash/count được đưa vào artifact tổng hợp. Các phiên bản nguồn chuyển trạng thái archived nhưng payload không bị sửa; phiên/lịch sử tiếp tục ghim đúng version.

## Tái lập và phần còn lại

Các lệnh audit không gọi provider. Chạy từ `D:/TOEIC-PRACTICE`:

```powershell
node scripts/cr10-ocr-snapshot.mjs
node scripts/cr10-ocr-audit.mjs
& 'C:/Users/ACER/AppData/Local/Programs/Python/Python312/python.exe' scripts/cr10-ocr-source-audit.py
node --test scripts/cr10-ocr-audit.test.mjs
node scripts/cr10-ocr-current-state.mjs
node scripts/cr10-ocr-source-alias.mjs
node scripts/cr10-ocr-verify.mjs # currently exits 1 for the concurrent-catalog blocker
node scripts/cr10-ocr-artifacts.mjs
```

`cr10-ocr-review-images.py` và `cr10-ocr-source-review.py` tạo sheet trong thư mục local bị bỏ qua; `cr10-ocr-question-source-audit.py` mở rộng cảnh báo prompt/options. `cr10-ocr-classify.mjs` xuất quyết định đã rà thành artifact không chứa đề. `cr10-ocr-corrections.mjs` chuẩn bị từ bản rà local; package không được sinh bằng OCR/AI suy đoán. Runner có các pha `prepare`, `new-copy`, `serve-copy`, `test-copy`, `publish-local`, yêu cầu state/fingerprint phù hợp và từ chối ghi đè backup/release đã tồn tại. Đợt bổ sung dùng biến `CR10_OCR_ROUND=round2`; không chạy lại publish đã hoàn tất.

Hàng đợi sau đợt đầu có 150 mục. Đã xem cả bốn sheet token, sáu sheet số liệu và các trang/crop cần kiểm riêng. [ocr-source-classification.json](../../artifacts/CR10/ocr-source-classification.json) ghi quyết định từng mục:

| Phạm vi | Cảnh báo giả, nguồn khớp | Biểu diễn có chủ ý | Lỗi đã sửa/xuất bản | Chưa phân loại |
| --- | ---: | ---: | ---: | ---: |
| 150 mục nguồn đợt đầu | 129 | 17 | 4 | 0 |
| 141 cảnh báo prompt/options mở rộng | 133 | 6 | 2 | 0 |

Ngoài các hàng đợi trên, so khớp legacy phát hiện thêm một lỗi tên riêng đã sửa. 141 cảnh báo câu hỏi gồm tám cảnh báo bổ sung từ legacy (mốc trước đó là 133); đã xem đủ bốn sheet và trang nguồn cho bốn câu mất tọa độ trong báo cáo cũ. Tất cả lựa chọn/prompt cần đối chiếu trực tiếp của bốn câu này khớp nguồn. 2.396 câu non-DEMO có mapping tự động cộng bốn mapping phục hồi bằng trang nguồn = **2.400 câu non-DEMO có nguồn tương ứng**; 118 câu còn lại là DEMO tự biên soạn. Không có mục AMBIGUOUS/SOURCE_UNAVAILABLE còn mở trong hàng đợi này.

Sau khôi phục nguồn legacy và sửa ngày thiếu, máy vẫn sinh **154 cảnh báo thô** (129 token, 25 khác biệt số). Đã ánh xạ tất cả sang quyết định nguồn, gồm bốn token legacy được xem thêm và ngày vừa khôi phục từ ảnh. **154 không phải số việc còn lại: chưa phân loại = 0, lỗi đã xác nhận chưa sửa = 0**. Ba ảnh có dữ kiện giữ nguyên; tái dựng hoàn toàn thành text được đánh dấu `BLOCKED_VISUAL_INFORMATION_REQUIRES_ORIGINAL_GRAPHIC`, không ép OCR thay hình. 12 cảnh báo regex cuối đều `KEEP_DEFAULT`: dấu phân cách layout/metadata hoặc tên miền thật có số.

Bảy kiểm thử audit dùng DEMO / TEST DATA tự biên soạn đều đạt: NFC/code point khác UTF-16, khoảng span/evidence, blank scope/count, choice/table, HTML/email, runtime, checksum và hậu tố timestamp OCR (giữ cú pháp giờ hợp lệ có/không dấu chấm cuối). Kiểm copy, sau xuất bản và `READ ONLY` độc lập cuối đều đạt. Những kiểm này và phân loại đầy đủ các cảnh báo **không thay thế rà từng ký tự hay browser acceptance**.

Khoảng trống nội dung tách khỏi lỗi OCR: phần lớn câu chưa có evidence/lời giải/bản dịch được nhập trực tiếp; không tự tạo hàng loạt, không suy ra AI cache không có lời giải. Bản đã lưu cũ và câu hỏi đúng giữ nguyên. Nguồn legacy đã khôi phục bằng bằng chứng nội dung; metadata năm và khóa vẫn giữ nguyên.

Worker bàn giao nội dung và bằng chứng cho parent cập nhật `07_PROJECT_PROGRESS.md`/`08_DECISION_LOG.md` chung, tránh sửa chồng hai tài liệu đang được điều phối. Không đóng gate CR10 hoặc công nhận nghiệm thu toàn diện chỉ từ kiểm toán này.
