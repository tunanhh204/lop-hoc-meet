# Lớp học Meet 🎀 – giám sát có đồng ý

## Cài đặt (làm một lần)
1. Tạo database PostgreSQL trống (ví dụ Neon), lấy chuỗi kết nối.
2. Trên Render, đặt các biến sau. Thiếu một biến thì lớp vẫn chạy nhưng **không chụp ảnh em nào**.

| Biến | Ý nghĩa |
| --- | --- |
| `TEACHER_KEY` | Mật khẩu của cô, nên dài |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `CONSENT_SECRET` | Khoá bảo vệ bằng chứng, từ 16 ký tự. **Giữ cố định**: đổi khoá thì kiểm tra toàn vẹn báo không đạt và mã chưa dùng bị hỏng |
| `TEACHER_NAME`, `TEACHER_CONTACT` | Điền vào chỗ [tên cô, số liên hệ] trong điều khoản |
| `RESEND_API_KEY`, `MAIL_FROM` | Không bắt buộc. Có thì tự gửi link và mã cho phụ huynh dùng email |

Bảng dữ liệu tự tạo khi máy chủ khởi động.

3. Sửa địa chỉ máy chủ trong `extension/config.js`, rồi đăng thư mục `extension/` lên Chrome Web Store.

## Dùng hằng ngày
- **Lần đầu:** cô thêm học sinh, bấm "Tạo link", gửi riêng cho phụ huynh. Phụ huynh tích chọn, nhận mã. Em nhập mã trong tiện ích rồi tự tích chọn.
- **Mỗi buổi:** cô nhập mã phòng Meet, bấm "Bắt đầu buổi". Em vào Meet, bấm "Chia sẻ toàn màn hình". Hết giờ cô bấm "Kết thúc buổi học" (quên thì tự đóng sau 4 giờ).
- Cho mở tài liệu thì bấm "Tạm ngưng chụp".

## Quy tắc chụp
Máy chủ kiểm tra trước khi cấp giấy phép và kiểm tra lại khi nhận ảnh: buổi đang mở, em đang chia sẻ và đã rời Meet, phụ huynh và học sinh đều đồng ý mục chụp, còn hiệu lực, chưa rút lại. Tối đa 6 ảnh mỗi em mỗi buổi. Không kiểm tra được thì không chụp.

## Thời hạn
Link xác nhận 7 ngày · mã 24 giờ · đồng ý 365 ngày · ảnh và nhật ký chụp 7 ngày. Sửa `server/terms.json` thì phiên bản điều khoản tự đổi và mọi người phải xác nhận lại.

## Sao lưu
Bản sao lưu do nhà cung cấp database giữ. Ảnh đã xoá có thể còn trong bản sao lưu cho tới khi hết thời hạn của gói đang dùng; cần kiểm tra thời hạn đó. "Xuất lịch sử xác nhận" tải bằng chứng về máy, không kèm ảnh.

## Kiểm thử
`TEST_DATABASE_URL=postgres://... npm test` – chỉ dùng database trống để thử.

## Trang `/join`
Vẫn dùng được, chỉ báo em có đang chia sẻ hay không. Không còn gửi hình màn hình.
