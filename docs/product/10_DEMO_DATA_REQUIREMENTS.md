# 10 — DEMO Data Requirements

Bộ fixture tự tạo hoặc có quyền sử dụng, tiếng Anh và có nguồn tài nguyên. Gắn nhãn DEMO/TEST DATA trong Admin, kho, phiên, kết quả và manifest. Dữ liệu sai chỉ để kiểm thử. M00 triển khai theo 06R và 12R; 13R chạy các ca nghiệm thu.

| Part | Câu | Phương án | Nội dung |
| --- | ---: | ---: | --- |
| 5 | 30 | 4 | Hoàn thành câu độc lập và có key cố định. |
| 6 | 16 | 4 | Bốn nhóm bốn câu, một passage chung mỗi nhóm, có điền từ/cụm từ/câu. |
| 7 | 54 | 4 | Văn bản đơn, kép, ba; có nhóm dài, hình ảnh, bảng biểu và tài liệu có thứ tự. |
| **Full Reading Test** | **100** | | **75 phút**. |

Một Collection chứa Full Reading v1. Kèm Mini Reading có preset thời lượng và tập câu giữ trọn nhóm, Practice một/nhiều Part có/không giờ, và dữ liệu retry. Có giải thích từng phương án, ngữ pháp/từ vựng, dịch câu/passage và tham chiếu dẫn chứng hợp lệ minh họa highlight. Có biến thể thiếu enrichment và bảng quy đổi, cùng v2 sửa đáp án hoặc passage để kiểm phiên bản.

| Ca | Fixture và kết quả kỳ vọng |
| --- | --- |
| TC-DEMO-01 | Full Reading đúng 100 câu/75 phút và phân bổ 30/16/54. Mini/Practice giữ nhóm và thứ tự. |
| TC-DEMO-02 | Vector Full Reading đúng hết 100, trống hết 100, và hỗn hợp 50 đúng/25 sai/25 trống. Manifest ghi lựa chọn và kết quả kỳ vọng từng Part. Practice một đúng/một sai/một trống cho 1/3 và không tính câu ngoài phạm vi. |
| TC-DEMO-03 | Bảng Reading minh họa đủ raw 0–100, đúng miền 5–495, có version và nhãn ước tính. Bảng thiếu/không hợp lệ trả điểm thô; thiếu dịch/lời giải chỉ cảnh báo; highlight chỉ khi có dẫn chứng hợp lệ. |
| TC-DEMO-04 | Gói Excel/JSON lỗi gồm ID/thứ tự trùng, tổng sai, nhóm Part 6 sai số câu, Part 7 lỗi số hoặc thứ tự passage, sai số lựa chọn, key không thuộc options và thiếu asset bắt buộc. Báo vị trí từng lỗi, không ghi dở dang và chặn publish. |
| TC-DEMO-05 | v1 ghim trong phiên dở/đã chấm khi v2 được publish. Kiểm đáp án, passage, dẫn chứng, media và bảng quy đổi của kết quả v1. |
| TC-DEMO-06 | Hai Full Reading có quy đổi, một Mini, một Practice, một retry và một phiên dở. Kiểm xu hướng chỉ có hai điểm Full Reading, kiểm timeout, khôi phục và thử lại nộp. |

TC-E2E-01 dùng một Full Reading DEMO mới khác fixture khởi tạo để chứng minh import → validate → preview → publish → làm/nộp/chữa mà không sửa hoặc triển khai lại mã. DEMO Listening và Full L&R 200 câu giữ trong [Phase 2](LISTENING_PHASE_2_BACKLOG.md).
