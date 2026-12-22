# Lớp học Meet 🎀 – cô giáo giám sát, học sinh chỉ bấm link

## Cô giáo (bạn setup một lần)
1. `cd server && TEACHER_KEY=matkhaucua_co node server.js` (cần địa chỉ HTTPS công khai: VPS, hoặc cloudflared/ngrok).
2. Cô mở `https://<máy chủ>/teacher`, nhập mật khẩu, nhập mã phòng Meet, bấm "Tạo link", sao chép link gửi nhóm lớp.
3. Màn hình học sinh hiện dạng lưới; bấm vào ảnh để phóng to, bấm "Nhắc em" để gửi lời nhắc.

## Học sinh (không cài gì)
Bấm link → ghi tên → tích đồng ý → bấm "Bắt đầu học" → chọn "Toàn bộ màn hình" → bấm "Vào Meet".
Trình duyệt luôn hiện thanh "đang chia sẻ màn hình" nên các em biết mình đang được xem. Ngừng chia sẻ là cô không xem được nữa và hệ thống báo cho cô.

## Ghi chú
- Ảnh chỉ lưu trong bộ nhớ máy chủ (ảnh mới nhất mỗi em), tắt máy chủ là mất.
- Thư mục `extension/` là bản nâng cao tuỳ chọn (đọc tên tab), không bắt buộc.
