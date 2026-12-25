# Lớp học Meet 🎀 – giám sát có đồng ý

## Cài đặt (làm một lần)
1. Tạo database PostgreSQL trống (ví dụ Neon), lấy chuỗi kết nối.
2. Trên Render, đặt các biến sau. Thiếu một biến thì lớp vẫn chạy nhưng **không chụp ảnh em nào**.

| Biến | Ý nghĩa |
| --- | --- |
| `TEACHER_KEY` | Mã kích hoạt cho tài khoản đầu tiên, nên dài. Đổi thì mọi máy phải đăng nhập lại |
| `BREVO_API_KEY`, `MAIL_FROM` | Để "Quên mật khẩu" gửi được email. `MAIL_FROM` là địa chỉ gửi đã xác minh trên Brevo. |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `CONSENT_SECRET` | Khoá bảo vệ bằng chứng, từ 16 ký tự. **Giữ cố định**: đổi khoá thì kiểm tra toàn vẹn báo không đạt và link lớp cũ hết tác dụng |
| `TEACHER_NAME`, `TEACHER_CONTACT` | Điền vào chỗ [tên cô, số liên hệ] trong điều khoản |

Bảng dữ liệu tự tạo khi máy chủ khởi động.

3. Sửa địa chỉ máy chủ trong `extension/config.js`, rồi đăng thư mục `extension/` lên Chrome Web Store.

## Dùng hằng ngày
- **Cô:** nhập mã phòng Meet, bấm "Chép link gửi lớp", gửi vào nhóm, bấm "Bắt đầu buổi". Hết giờ bấm "Kết thúc buổi" (quên thì tự đóng sau 4 giờ).
- **Học sinh:** bấm link là vào Meet. Lần đầu phải có tiện ích và tích đủ điều khoản. Tên lấy từ màn chuẩn bị vào phòng của Meet; không đọc được thì cô thấy "Học sinh chưa có tên". Mỗi buổi em bấm "Chia sẻ màn hình" một lần trên thanh đó. Thanh luôn hiện khi đang giám sát và có nút "Dừng ngay"; không còn cửa sổ riêng.
- **Không còn bước duyệt (từ 2.4):** em tích đồng ý ở link lớp là được ghi nhận ngay. Phần mềm không hỏi phụ huynh nữa, nên cô tự xin và giữ lại sự đồng ý của phụ huynh. Em nào phụ huynh đã từ chối hoặc rút lại ở bản cũ thì vẫn không bị ghi nhận hoặc chụp.

## Quy tắc chụp
Máy chủ kiểm tra trước khi cấp giấy phép và kiểm tra lại khi nhận ảnh: buổi đang mở, em đang chia sẻ và đã rời Meet, học sinh đồng ý mục chụp, phụ huynh chưa từng từ chối, còn hiệu lực, chưa rút lại. Tối đa 6 ảnh mỗi em mỗi buổi. Không kiểm tra được thì không chụp.

## Thời hạn
Đồng ý 365 ngày · ảnh và nhật ký chụp 7 ngày. Sửa `server/terms.json` thì phiên bản điều khoản tự đổi và mọi người phải xác nhận lại.

## Sao lưu
Bản sao lưu do nhà cung cấp database giữ. Ảnh đã xoá có thể còn trong bản sao lưu cho tới khi hết thời hạn của gói đang dùng; cần kiểm tra thời hạn đó. "Xuất lịch sử xác nhận" tải bằng chứng về máy, không kèm ảnh.

## Kiểm thử
`TEST_DATABASE_URL=postgres://... npm test` – chỉ dùng database trống để thử.

## Tài khoản vào trang quản lý
Học sinh không cần tài khoản. Mỗi người quản lý có một tài khoản riêng và thấy chung lớp, học sinh, ảnh.
- **Người đầu tiên:** bấm "Kích hoạt tài khoản", nhập email và mã kích hoạt là giá trị `TEACHER_KEY`. Hoặc bấm "Đăng nhập bằng Google" rồi nhập mã đó.
- **Người tiếp theo:** người đang có tài khoản bấm ảnh đại diện → "Quản lý tài khoản" → "Tạo mã kích hoạt". Mã dùng một lần, hết hạn sau 24 giờ.
- **Gỡ người không dùng nữa:** cũng ở "Quản lý tài khoản". Người bị gỡ bị đăng xuất ngay. Mọi tài khoản có quyền như nhau.
- **Quên mật khẩu:** cần `BREVO_API_KEY` và `MAIL_FROM`.
- **Mất hết lối vào:** đổi `TEACHER_KEY` trên Render. Giá trị mới thành một mã kích hoạt dùng một lần; mọi máy phải đăng nhập lại.
- **Google:** cần `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` (Google Cloud → OAuth client loại Web, redirect URI `<địa chỉ trang>/api/google/callback`).
