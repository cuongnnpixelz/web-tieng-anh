# CR10 — Kế hoạch thực thi và nghiệm thu

Brief CR10 mới là chỉ thị PO cho Audit → Research → Plan → Implement → Test → Double-check → Fix → Re-test trong phạm vi Reading. Không chuyển stack, reset DB, gọi provider trả phí hoặc push main.

1. **Audit:** đọc tiến độ/quyết định/matrix; kiểm git local, source/schema/API, index graph explicit repo root. Tách module đã đủ khỏi khoảng thiếu.
2. **Research:** dùng tab Chrome hiện tại, quan sát kho/cấu hình/nhóm Part 6–7 và metadata Network; lưu mẫu cấu trúc, không thu đề độc quyền.
3. **Implement:** giữ engine; sửa catalog/status/resume/configuration; hiện nhóm và check nhóm; công cụ đọc/ghi chú/annotator; AI enrichments/evidence; chặn Mock cross-scope.
4. **Content:** snapshot toàn catalog READ ONLY; đối chiếu nguồn local; chuẩn bị supersede packages; backup DB+media; validate/publish/scoring trên bản sao; fingerprint guard trước local publish; kiểm lịch sử/keys/phiên ghim sau publish.
5. **Test:** Vitest unit+WASM PostgreSQL, native PostgreSQL integration, Playwright ứng dụng/database thật với DEMO và mock providers; viewport desktop/tablet/mobile sáng/tối; kiểm overflow/pageerrors/selection/annotations/timer/lease/scoring/recovery; visual snapshot regression; TypeScript/lint/build/client-bundle security.
6. **Double-check:** rà ảnh và các đường dữ liệu độc lập, sửa lỗi xác định rồi thử lại. Chỉ bắt đầu hai vòng cuối khi source ổn định và có production baseline được xem.
7. **Handover:** chốt ma trận theo bằng chứng, ghi giới hạn nguồn/provider, cập nhật progress/decision. Không dùng hai lượt lặp một ca hẹp làm hai vòng nghiệm thu toàn diện.

Các worker có phạm vi file tách biệt: catalog/results; security/AI backend; OCR; native browser acceptance. Parent tích hợp exam/review/tools, nghiên cứu, kiểm ảnh, báo cáo và final checks. Các cập nhật tiếp theo là sửa lỗi có bằng chứng hoặc hoàn tất phần đã giao, không mở milestone ngoài CR10.
