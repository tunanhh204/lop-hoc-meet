# Lớp học Meet 🎀

Giúp cô giáo theo dõi và giữ lớp Google Meet tập trung, có sự đồng ý của học sinh. Gồm trang web cho cô và một extension cho học sinh, dùng được trên Chrome, Cốc Cốc, Edge, Brave và Opera trên máy tính. Cô không cần cài gì.

- Cô: https://lop-hoc-meet.onrender.com/teacher
- Học sinh: link lớp cô gửi

## Làm được gì

- Nhiều lớp, mỗi lớp một phòng Meet; mỗi lớp có cô phụ trách.
- Thấy ngay em nào đang học, rời Meet, mất kết nối, đang nghỉ.
- Chế độ tập trung: giữ em ở phòng Meet, chỉ mở trang cô cho phép. Bật cho cả lớp hoặc từng em.
- Nghỉ giải lao, xin rời lớp, nhắc nhở, thoát khẩn cấp.
- Chụp màn hình khi em rời Meet, chỉ với em đã đồng ý mục này.
- Quản lý phiên bản extension và quyền gỡ extension.
- Bài thi trực tuyến: tải file đề (Word, PDF, Excel, LaTeX…), em làm trên web, máy chấm trắc nghiệm và gợi ý điểm tự luận theo đáp án của cô.

## Chạy nhanh

```bash
npm install
cp .env.example .env     # điền giá trị thật
set -a; . ./.env; set +a
npm start                # http://localhost:8080/teacher
```

Sửa gì trong `extension/` thì chạy `npm run build` để đóng gói lại `server/tien-ich.zip`.

## Tài liệu

| Cần gì | Xem |
| --- | --- |
| Dùng hằng ngày | [Hướng dẫn sử dụng](docs/HUONG_DAN_SU_DUNG.md) |
| Cài phần mềm | [INSTALLATION](docs/INSTALLATION.md) |
| Cài và cập nhật extension | [EXTENSION_SETUP](docs/EXTENSION_SETUP.md) · [EXTENSION_UPDATE](docs/EXTENSION_UPDATE.md) |
| Công bố phiên bản | [VERSION_MANAGEMENT](docs/VERSION_MANAGEMENT.md) |
| Máy do trường quản trị | [CHROME_ENTERPRISE_SETUP](docs/CHROME_ENTERPRISE_SETUP.md) |
| Deploy, quay lại bản cũ | [DEPLOYMENT](docs/DEPLOYMENT.md) |
| Kiến trúc, API, realtime | [KIEN_TRUC](docs/KIEN_TRUC.md) · [API](docs/API_DOCUMENTATION.md) · [REALTIME](docs/REALTIME_EVENTS.md) |
| Bảo mật, thời hạn lưu | [SECURITY](docs/SECURITY.md) |
| Kiểm thử, tiến độ, thay đổi | [TEST_REPORT](docs/TEST_REPORT.md) · [TIEN_DO](docs/TIEN_DO.md) · [CHANGELOG](docs/CHANGELOG.md) |

## Biến môi trường

Mẫu đầy đủ ở [.env.example](.env.example). Thiếu một trong bốn biến `DATABASE_URL`, `CONSENT_SECRET`, `TEACHER_NAME`, `TEACHER_CONTACT` thì phần đồng ý, tập trung và chụp ảnh không chạy.

| Biến | Ý nghĩa |
| --- | --- |
| `DATABASE_URL` | PostgreSQL. Bảng tự tạo khi khởi động |
| `CONSENT_SECRET` | Khoá bảo vệ bằng chứng, link lớp và mã gỡ. **Giữ cố định** |
| `TEACHER_KEY` | Mã kích hoạt dự phòng của admin, dùng lại được. Đổi thì mọi máy phải đăng nhập lại |
| `ADMIN_EMAIL` | Tài khoản có quyền admin |
| `TEACHER_NAME`, `TEACHER_CONTACT` | Điền vào điều khoản học sinh đọc |
| `BREVO_API_KEY`, `MAIL_FROM` | Gửi email quên mật khẩu |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Đăng nhập bằng Google. Redirect URI: `<địa chỉ trang>/api/google/callback` |
| `EXAM_PHOTO_MB` | Tuỳ chọn. Tổng dung lượng ảnh bài viết tay, mặc định 150 MB |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Tuỳ chọn. Bật AI đọc ảnh bài viết tay, cách lấy ở [DEPLOYMENT](docs/DEPLOYMENT.md). Thiếu một biến thì phần này tắt |

## Tài khoản

- **Admin** tạo mã mời ở Tài khoản → Tạo mã kích hoạt. Mã dùng một lần, hết hạn sau 24 giờ. Người quản lý cũng tạo được mã cho cô giáo.
- Người bị gỡ bị đăng xuất ngay. Lớp của người đó chuyển cho admin.
- Mất hết lối vào: đổi `TEACHER_KEY` trên Render rồi kích hoạt lại bằng giá trị mới.

## Quy tắc chụp

Máy chủ kiểm tra trước khi cấp giấy phép và kiểm tra lại khi nhận ảnh: buổi đang mở, em đang chia sẻ và đã rời Meet, em đồng ý mục chụp, còn hiệu lực, chưa rút, không trong giờ nghỉ. Tối đa 6 ảnh mỗi em mỗi buổi. Không kiểm tra được thì không chụp. Ảnh tự xoá sau 7 ngày, đồng ý có hiệu lực 365 ngày.

Sửa `server/terms.json` thì phiên bản điều khoản tự đổi và **mọi em phải tích lại**.
