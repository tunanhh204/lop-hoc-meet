# Cài extension cho học sinh

## Cách 1: Load unpacked (đang dùng)

1. Học sinh mở link lớp cô gửi. Chưa có extension thì trang hiện nút **Cài đặt tiện ích**.
2. Tải file ZIP, giải nén ra thư mục `tien-ich-lop-hoc-meet`, để ở chỗ cố định. Chrome chạy extension từ chính thư mục này nên không được xoá.
3. Vào `chrome://extensions`, bật **Chế độ dành cho nhà phát triển**, bấm **Tải tiện ích đã giải nén**, chọn thư mục đó.
4. Quay lại trang link lớp. Trang tự nhận ra extension.

Cài một lần, dùng cho mọi lớp và mọi buổi. Tắt "Chế độ dành cho nhà phát triển" thì Chrome tắt luôn extension.

## Cách 2: Chrome Web Store (nên chuyển sang khi có thể)

Lợi: học sinh bấm một nút là xong, Chrome tự cập nhật, không cần chế độ nhà phát triển. Cần: tài khoản nhà phát triển Chrome Web Store (trả phí một lần), trang chính sách quyền riêng tư, và chờ Google duyệt.

1. Chạy `npm run build`, giải nén `server/tien-ich.zip`, nén lại **nội dung bên trong** thư mục rồi tải lên cửa hàng.
2. Chọn chế độ hiển thị **Unlisted** để chỉ ai có link mới thấy.
3. Mục giải thích quyền, ghi như bảng dưới.
4. Duyệt xong: vào trang admin → **Phiên bản extension**, điền link cửa hàng và ID, tích "Bản này đã tải được từ link trên".

| Quyền | Vì sao cần |
| --- | --- |
| `tabs` | Biết tab đang mở có thuộc danh sách cô cho phép không. So ngay trên máy, không gửi địa chỉ đi |
| `declarativeNetRequest` | Chặn trang ngoài danh sách khi chế độ tập trung bật. Chỉ là luật tạm, hết buổi gỡ sạch |
| `offscreen` | Giữ luồng chia sẻ màn hình mà không mở cửa sổ riêng |
| `notifications` | Báo khi được nhắc, khi vừa bị chụp màn hình, khi hết buổi |
| `alarms`, `storage` | Tự gỡ giới hạn đúng giờ, nhớ lựa chọn của em |
| `meet.google.com` | Hiện thanh trạng thái và đọc tên ở màn chuẩn bị vào phòng |

## Cách 3: Máy do trường quản trị

Xem [CHROME_ENTERPRISE_SETUP.md](CHROME_ENTERPRISE_SETUP.md).

## Đổi địa chỉ máy chủ

Địa chỉ nằm ở `extension/config.js` và mục `content_scripts` trong `extension/manifest.json`. Sửa cả hai rồi chạy `npm run build`.
