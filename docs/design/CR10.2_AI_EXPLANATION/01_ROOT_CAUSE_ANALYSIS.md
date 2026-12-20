# CR10.2 — Nguyên nhân lỗi lời giải và hướng khắc phục

Ngày 13/12/2026, Asia/Saigon. Đây là báo cáo chẩn đoán theo yêu cầu hiện tại. Đã đọc payload lời giải lưu trong PostgreSQL và đối chiếu với khóa, đoạn và bảng đúng phiên bản bằng transaction `REPEATABLE READ READ ONLY`. Payload lưu cho bản nháp không đồng nhất với toàn bộ phản hồi HTTP thô. Đợt khảo sát này chưa hoàn tất bộ hồ sơ và các bản xuất sơ đồ trong brief đầy đủ.

## Kết quả xác minh

| Câu | Kết quả | Nguyên nhân |
| --- | --- | --- |
| ETS 2023 Test 05 V8, câu 149 | Khóa C khớp. Cả hai `passageId` và `blockId` tồn tại, mỗi trích dẫn nằm trọn trong block đích. | Trích dẫn 1 đổi xuống dòng thành khoảng trắng. Trích dẫn 2 có cùng khác biệt và dùng `‑` (U+2011) thay cho `-` (U+002D). Sau NFC và gộp khoảng trắng, số khớp lần lượt là 1 và 0. Sau khi quy đổi thêm dấu gạch nối được phép, mỗi trích dẫn khớp duy nhất trong block đích. Validator hiện chỉ so NFC trong từng trường. Hai trích dẫn đều trượt kiểm tra hiện tại nên trả `INVALID_EVIDENCE`, rồi `MISSING_EVIDENCE` vì còn 0 anchor hợp lệ. |
| ETS 2023 Test 05 V8, câu 148 | `approved`, `issues=[]`. Khóa và trích dẫn hợp lệ. | Lời giải phương án A nói tên Palomino không xuất hiện, trong khi metadata hóa đơn ghi ông là khách hàng. Suy luận đúng là dòng giao hàng hỗ trợ phương án C, còn hóa đơn không xác lập quan hệ đồng nghiệp. Phần ngữ pháp gọi “According to the invoice” là mệnh đề phụ và gọi *who* là liên từ. Đây là cụm giới từ chỉ nguồn thông tin và đại từ nghi vấn. Nhãn `Part 7` quá rộng. Bản dịch chỉ bao phủ tiêu đề và metadata, bỏ bảng hóa đơn 7 hàng. |

`verifyExplanation` kiểm khóa, schema, tính có mặt của các trường và khả năng định vị trích dẫn. Một chuỗi `translationVi` không rỗng với `passageId` đúng qua điều kiện độ đầy đủ dù bỏ sót toàn bộ bảng. Việc anchor đúng cũng chỉ chứng minh trích dẫn tồn tại. [Validator](../../../src/features/reading/ai-content.ts#L116)

`runExplanation` trả thẳng `pending_review` hoặc `needs_review` khi gọi lại bình thường, trước nhánh provider. `retry` chỉ mở lại nhánh `failed`. Vì vậy câu 149 không tự thoát trạng thái cũ dù người học gọi lại. Cần phân biệt trạng thái bản mới cần duyệt với khả năng tiếp tục dùng bản duyệt cũ hợp lệ khi tạo lại. [Luồng server](../../../src/features/reading/ai-server.ts#L181)

## Toàn bộ bản ghi lỗi tại thời điểm khảo sát

35 bản ghi cache đã lưu gồm 18 `approved`, 3 `pending_review`, 13 `needs_review`, 1 `failed` và 0 `running`. `missing` được suy ra khi không có bản ghi nên không có số hàng. Có 5/14 bản ghi lỗi trên phiên bản Published và 9/14 trên phiên bản Archived. Mọi bản ghi lỗi đều gắn với Groq `openai/gpt-oss-20b` trong log lượt gọi gần nhất không phải cache hit.

| Part | Mã lỗi trên bản ghi hiện tại | Số bản ghi | Đề và phiên bản |
| --- | --- | ---: | --- |
| 7 | `MISSING_EVIDENCE` | 7 | ETS 2023 T10 V1 ×3, V2 ×1. ETS 2024 T09 V1, T10 V1. ETS 2025 T03 V2. |
| 7 | `INVALID_EVIDENCE` + `MISSING_EVIDENCE` | 2 | ETS 2023 T05 V8. ETS 2025 T02 V4. |
| 7 | `INCOMPLETE_EXPLANATION` | 3 | ETS 2024 T07 V8, câu 159, 169, 171. |
| 7 | `INVALID_JSON` | 1 | ETS 2024 T07 V8, câu 160. |
| 6 | `INVALID_EVIDENCE` | 1 | ETS 2025 T03 V1. |

Bảy bản nháp `MISSING_EVIDENCE` có mảng trích dẫn rỗng. Bản nháp ETS 2025 T02 có một trích dẫn khớp duy nhất sau chuẩn hóa khoảng trắng trong chính block đích. Bản Part 6 vẫn chưa khớp sau các phép chuẩn hóa đã thử. Cả ba bản thiếu nội dung đều có anchor hợp lệ và chỉ thiếu bản dịch của đoạn bắt buộc theo chính sách tạo mới hiện tại. Tất cả 13 bản nháp lỗi còn lưu có đáp án AI khớp khóa. Bản `INVALID_JSON` hiện không có nháp để khẳng định JSON sai cú pháp, sai schema hay bị cắt. Mã lỗi này gom nhiều nguyên nhân trong mã hiện tại.

Log lượt gọi có 34 `completed`, 13 `cache_hit`, 7 `INVALID_JSON` và 4 `QUOTA`. `completed` chỉ cho biết lượt gọi hoàn tất, có thể vẫn lưu `needs_review`. Các số trên mô tả mẫu local của một model, chưa đủ để kết luận model khác sẽ tốt hơn.

## Phương án đề xuất

| Phương án | Đánh đổi |
| --- | --- |
| A. Chỉ sửa validator | Sửa được các lỗi định dạng có đối chiếu. Chi phí API bằng 0 cho phần này, thay đổi nhỏ và dễ tương thích cache. Bản nháp thiếu dẫn chứng và lỗi chất lượng như câu 148 vẫn cần xử lý riêng. |
| **B. Khôi phục cục bộ, kiểm theo mức độ, sửa từng phần khi cần** | Tận dụng engine và cache hiện tại. Khôi phục các trích dẫn xác định được mà không gọi AI. Khi thực sự cần, gửi riêng phần thiếu trong một lượt có giới hạn. Cần kiểm kỹ offset, cạnh tranh ghi và tín hiệu chất lượng. |
| C. Tách toàn bộ thành nhiều lượt AI | Có thể cô lập từng nhiệm vụ, nhưng tăng lượt gọi, token, độ trễ và công chuyển cache. Chỉ xem xét nếu benchmark cho thấy B không đáp ứng được mục tiêu. |

1. **Xác minh và sửa anchor bằng code.** Thử khớp NFC trong anchor khai báo trước, rồi thử gộp whitespace và NBSP, sau đó ánh xạ hẹp dấu nháy cong và dấu gạch nối U+2010/U+2011. Giữ map từ mỗi ký tự chuẩn hóa về khoảng code point trong nguồn NFC mà renderer dùng. Khi tìm lại block, chỉ dò các đoạn đã ghim của cùng nhóm và nhận một kết quả duy nhất. Trả lại nguyên văn cùng offset ở từng trường. Chỉ cho phép dẫn chứng nhiều span khi khớp duy nhất qua các block chữ liền kề trong cùng đoạn. Ô bảng có anchor riêng, không nối các ô thành một câu. Trùng lặp, mất nguồn và không khớp sẽ chuyển Studio hoặc yêu cầu sửa evidence. Không dùng NFKC toàn cục hay fuzzy matching làm căn cứ duyệt.
2. **Tách lỗi ngăn hiển thị, lỗi sửa được và cảnh báo.** Sai khóa, mâu thuẫn nguồn đã phát hiện, hoặc Part 7 thiếu dẫn chứng xác minh được chặn lời giải. Thiếu mẹo, từ vựng hoặc bản dịch có thể gắn nhãn chưa hoàn chỉnh nếu phần giải thích chính đủ căn cứ. Với bản dịch bảng, yêu cầu ánh xạ theo block và từng ô để đo được độ bao phủ. Nhãn câu dùng dạng cụ thể theo Part. Với câu 148, sửa phần giải thích A và ngữ pháp, dùng nhãn “Suy luận vai trò từ hóa đơn”, bổ sung bản dịch bảng và đưa bản sửa qua Studio. Quy tắc có thể kiểm khóa, anchor, độ bao phủ và một số sự kiện cấu trúc như tên hoặc số liệu. Đánh giá quan hệ ngữ nghĩa và chất lượng dịch vẫn cần mẫu người duyệt.
3. **Khôi phục bản nháp hiện có trước khi gọi AI.** Dùng cache đã duyệt và còn hợp lệ trước. Với nháp như câu 149, một lượt xác minh cục bộ có thể khôi phục hai anchor. Chỉ ghi bản sửa khi phiên bản, fingerprint và revision nháp còn khớp. Với nháp thiếu dữ liệu, giới hạn một lượt sửa phần lỗi trên cùng model và trong quota đã cấp. `QUOTA`/429 dùng thời điểm được phép thử lại, tránh tự lặp. Nếu không còn ngân sách hoặc lỗi lại, hiển thị lý do và chuyển Studio. Giữ policy khóa trợ giúp trong Mock tại mọi điểm đọc và ghi.
4. **Giảm lặp bản dịch.** Giai đoạn đầu giữ khóa lời giải theo câu và version. Evidence đã xác minh lưu cùng nội dung lời giải, kèm phiên bản validator. Tách cache dịch đoạn ở bước sau nếu benchmark cho thấy lặp đáng kể. Khóa theo hash nội dung có thứ tự, cấu trúc bảng, ngôn ngữ đích, phiên bản prompt/schema và version nguồn. Dùng claim chống dịch trùng. Kế thừa cache từ vựng riêng hiện có. Tính năng hỏi tiếp nằm ngoài bản sửa lỗi này.

```mermaid
flowchart TD
    A[Đọc bản đang lưu theo phiên bản đề] --> B{Bản duyệt còn hợp lệ?}
    B -- Có --> C[Hiển thị lời giải đã duyệt]
    B -- Không --> D[Kiểm khóa và thử khôi phục bằng code]
    D --> E{Phần cốt lõi đủ căn cứ?}
    E -- Có --> F[Hiển thị phần hợp lệ và ghi rõ mục còn thiếu]
    E -- Không --> G{Lỗi sửa được bằng một lượt và còn ngân sách?}
    G -- Có --> H[Gửi riêng phần cần sửa rồi kiểm lại một lần]
    G -- Không --> I[Chuyển Studio kèm lý do]
    H --> J{Qua xác minh?}
    J -- Có --> F
    J -- Không --> I
```

## Nghiệm thu đề xuất

- Replay câu 149 V8 bằng nháp đã lưu. Khôi phục 2 anchor đúng nguyên văn và offset, khóa C, 0 lượt provider.
- Replay câu 148 V8. Bản sửa xác định đúng khách hàng, quan hệ suy luận, loại câu và cụm ngữ pháp. Bản dịch bao phủ 7 hàng. Người duyệt kiểm chất lượng bản sửa.
- Replay cả 14 bản ghi lỗi và bộ mẫu tự soạn Parts 5–7 gồm bảng, Unicode, Single/Double/Triple. Kiểm từ chối anchor trùng, đáp án sai và dẫn chứng không có trong nguồn.
- Kiểm cache đã duyệt cũ, phiên bản nguồn thay đổi, claim đồng thời, retry hết ngân sách, Studio, API/UI khi Mock đang mở. Đo tỷ lệ khôi phục không gọi API, tỷ lệ từ chối sai, bao phủ dịch, p95 và token trước khi cân nhắc đổi model.

Việc sửa sản phẩm chờ lệnh `APPROVED CR10.2` theo brief. Lần khảo sát này không thay đổi mã sản phẩm, database, cache hay cấu hình provider.
