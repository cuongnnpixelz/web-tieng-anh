# CR09 — Network/API có bằng chứng

Ngày 12/12/2026. Công cụ đã cài: Chrome DevTools MCP 1.15.0, Playwright MCP và @playwright/test. Không cài lại. MCP autoConnect ban đầu thất bại do Chrome chưa bật remote debugging; sau khi PO bật đã kết nối được tab 3/9/5. Đã dùng list_pages, select_page, take_snapshot, list_network_requests, get_network_request, list_console_messages và take_screenshot. Không lưu HAR, cookies, Authorization hoặc token. Chỉ lưu metadata được cho phép và cây tên trường/kiểu; không lưu response nội dung từ điển.

| Website | VERIFIED request từ thao tác UI | Response/giới hạn |
|---|---|---|
| Đậu TOEIC | POST backend Supabase `/functions/v1/dictionary-lookup`; payload keys `word,pick_sense,context`; reviewed sau reload và tra lại có hai request, status 200. | Body quan sát là object có `t:number,m:number`; không giải mã hoặc phân tích ngược lớp bảo vệ. Schema nghĩa thực và AI provider UNKNOWN. |
| ByeTOEIC | POST cùng domain `/rest/v1/rpc/vocab_lookup`, payload `p_word,p_context`, status 200; từ trong popup có context. | Body `{encrypted:boolean,data:string}`. Không giải mã. Backend/RPC được xác minh; loại database phía sau chỉ INFERRED từ cấu trúc REST/RPC, không truy cập DB. Provider UNKNOWN. |
| ProTOEIC | GET `/api/vocabulary/dictionary/lookup?word=equipment`, 200; source `LOCAL`, found true, có word/IPA/audio/meanings/phrases/synonyms/word_family. booking lookup 200 found false, source LOCAL, rồi GET `https://translate.googleapis.com/translate_a/single?client=gtx...` 200. | Google Translate domain/endpoint VERIFIED, không đồng nghĩa sử dụng Google Cloud Translation trả phí hay Gemini. Backend implementation/database vendor UNKNOWN. Không dùng endpoint gtx này trong sản phẩm. |

## Cache và phát âm

- ProTOEIC: tra lại booking không thấy thêm request backend lookup trong cửa sổ quan sát nhưng có thêm request Google. INFERRED: có cache trong ứng dụng cho lookup local; chưa xác minh TTL/lớp lưu. Google response có `cache-control:no-cache,no-store,max-age=0,must-revalidate`. Backend lookup có ETag, chưa đủ chứng minh database cache.
- Đậu: tra lại cùng từ vẫn có request 200, không thể kết luận backend có/không cache. Bye: chưa có đủ lần đo để kết luận cache. Cả ba: phân biệt cache theo context UNKNOWN; payload chứa context không chứng minh cache key có context.
- Pro audio: GET `cdn.protoeic.com/vocab-audio/equipment-us.mp3` status 206. Bye audio: đường storage pronunciation chuyển 302 sang `cdn.byetoeic.com/pronunciation/v2/...mp3` 200. Tải audio VERIFIED; không suy luận nguồn tạo giọng. Đậu US/UK chỉ xác nhận nút UI, chưa xác minh đường audio.
- IPA của Pro nằm trong response backend. Nguồn xuất xứ IPA/CEFR thực của cả ba UNKNOWN. Không gán provider AI dựa vào nhãn AI, chất lượng nội dung hoặc tiện ích eJOY cài trên Chrome.
- UI Bye mẫu technical support công bố 100 lượt AI/ngày của gói tài khoản hiện tại. Không thử hết hạn mức. Các quota/credits khác UNKNOWN.

## Timing, console, transport

Một số request cũ trước reload bị công cụ ghi pending; chỉ dùng request mới sau reload có status hoàn tất cho kết luận. Không có timing ổn định từ Resource Timing cho request tra cứu trong phiên, nên không xuất số latency. Không có bằng chứng riêng về SSE/WebSocket trong luồng tra từ đã thử; không suy rộng website không sử dụng chúng. Trang Đậu sau reload không có service worker controller tại thời điểm quan sát; các trang còn lại UNKNOWN. Console Đậu có lỗi kết nối extension, không quy thành lỗi dictionary.

## Những gì được áp dụng vào dự án

Mẫu thiết kế hợp pháp: local-first, cache phân lớp, cache ngữ cảnh riêng, API server giữ secret, popup theo lựa chọn, bộ từ/flashcard và audio có nguồn. Không tái sử dụng API nội bộ, không tải kho độc quyền hoặc tái sử dụng endpoint Google không chính thức.
