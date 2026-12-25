# Cài extension cho học sinh

Một gói cài dùng chung cho mọi trình duyệt cùng nhân Chromium trên máy tính.

| Trình duyệt | Dùng được | Đã thử tới đâu |
| --- | --- | --- |
| Chrome 116 trở lên | Có | Thử thật (Chrome for Testing 159, Linux): cài, nâng bản, cả bộ bài thử |
| Brave | Có | Thử thật (Brave 1.102.72, Linux): cài bằng kéo thả, nâng bản, cả bộ bài thử chế độ tập trung |
| Cốc Cốc, Opera, Edge | Có, theo thiết kế | Cùng nhân Chromium. Mới thử phần trang web chỉ đúng cách cài, **chưa** chạy extension thật trên ba trình duyệt này |
| Firefox, Safari | Không | Thiếu các API extension cần dùng. Trang vào lớp chỉ em mở sang trình duyệt khác |
| Điện thoại, máy tính bảng | Không | Trang vào lớp báo em dùng máy tính |

Trang vào lớp tự nhận trình duyệt và chỉ đúng cách cài (hàm `browser()` trong `server/ui.js`). Trình duyệt cũ hơn 116, kể cả Chrome 109 trên Windows 7, được báo cập nhật trước.

## Cách 1: Kéo thả file ZIP (đang dùng, miễn phí)

1. Học sinh mở link lớp cô gửi. Chưa có extension thì trang hiện nút **Cài đặt tiện ích**. Bấm nút là file tải về và các bước hiện ra, kèm một khung nhỏ nổi trên cùng để em vừa làm vừa đọc.
2. Mở `chrome://extensions` (Edge: `edge://extensions`), bật **Chế độ dành cho nhà phát triển**.
3. Kéo `tien-ich-lop-hoc-meet.zip` từ biểu tượng tải xuống thả vào giữa trang. **Không cần giải nén.**
4. Trình duyệt tự đưa em về trang link lớp để đồng ý và vào học.

Cài một lần, dùng cho mọi lớp và mọi buổi. Trình duyệt giữ bản sao riêng nên xoá file đã tải cũng không sao. Tắt "Chế độ dành cho nhà phát triển" thì trình duyệt tắt luôn extension.

Kéo thả không được thì giải nén, bấm **Tải tiện ích đã giải nén** rồi chọn thư mục. Cách này thì không được xoá thư mục. Trên Edge và Opera, trang tiện ích do hãng tự làm nên trang vào lớp mở sẵn cả cách này.

Vì sao kéo thả được: các file nằm ngay ở gốc ZIP (có thư mục bọc ngoài là trình duyệt từ chối), và `extension/manifest.json` có dòng `key` nên mã nhận dạng giống nhau trên mọi máy. Thả bản mới vào là thay bản cũ, dữ liệu còn nguyên. **Không đổi dòng `key`**: đổi là mọi máy phải gỡ và cài lại.

## Cách 2: Chrome Web Store

Lợi: học sinh bấm một nút là xong, tự cập nhật, không cần chế độ nhà phát triển. Dùng được cho Chrome, Cốc Cốc, Brave, và cho Edge sau khi em cho phép cài từ cửa hàng khác. Cần: tài khoản nhà phát triển (trả phí một lần), trang chính sách quyền riêng tư, và chờ Google duyệt.

1. Chép thư mục `extension/` ra chỗ khác, **xoá dòng `key`** trong `manifest.json` (cửa hàng không nhận dòng này), nén nội dung bên trong rồi tải lên.
2. Chọn chế độ hiển thị **Unlisted** để chỉ ai có link mới thấy.
3. Mục giải thích quyền, ghi như bảng dưới.
4. Duyệt xong: vào trang admin → **Phiên bản extension**, điền link cửa hàng và ID cửa hàng cấp, tích "Bản này đã tải được từ link trên".

ID ở cửa hàng khác ID của bản kéo thả, nên mỗi em phải xoá bản cũ một lần. Em đã đồng ý rồi thì trang tự nối lại đúng em, không phải tích lại.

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
