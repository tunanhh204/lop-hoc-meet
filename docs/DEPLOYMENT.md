# Deploy lên Render

## Trước khi deploy

1. `npm run build` rồi `npm test`.
2. Sao lưu database: trên Neon, tạo một **branch** từ nhánh chính (mất vài giây), hoặc `pg_dump "$DATABASE_URL" > sao-luu.sql`.
3. Chọn lúc không có buổi học. Có thể bật **Chế độ bảo trì** trước.

## Deploy

1. Gộp nhánh cần đưa lên vào `main` và đẩy lên GitHub.
2. Render → service `lop-hoc-meet` → **Manual Deploy** → **Deploy latest commit**.
3. Đợi trạng thái **Live**. Máy chủ tự thêm bảng và cột mới (`server/migrations/003_meet_focus.sql`): chỉ thêm, không sửa, không xoá.
4. Mở `/teacher`, vào một lớp, thử bấm **Bắt đầu buổi**. Tắt bảo trì.

Không cần thêm biến môi trường nào.

Phần bài thi thêm bốn bảng mới (`server/migrations/004_bai_thi.sql`), không đụng bảng cũ, không cần cập nhật extension. Biến tuỳ chọn `EXAM_PHOTO_MB` (mặc định 150) là tổng dung lượng ảnh bài viết tay được giữ; Neon miễn phí có khoảng 500 MB cho cả database.

Phần làm bài trên máy khác thêm một bảng và hai cột (`server/migrations/005_may_lam_bai.sql`), máy chủ tự thêm khi khởi động. Không cần cập nhật extension. Link bài thi đã gửi vẫn chạy. Quay lại bản cũ thì link bài thi tạo bằng bản mới không mở được, phải sao chép lại link.

Phần AI đọc ảnh bài viết tay thêm hai bảng và một cột (`server/migrations/006_doc_anh.sql`), máy chủ tự thêm khi khởi động. Không cần cập nhật extension. Chưa làm mục dưới đây thì phần này tắt, mọi thứ chạy như trước.

## Bật AI đọc ảnh bài viết tay

Làm một lần, khoảng 10 phút. Không cần thẻ ngân hàng.

1. Tạo tài khoản ở `dash.cloudflare.com`, hoặc đăng nhập tài khoản có sẵn. Giữ gói **Workers Free**, đừng nâng lên Workers Paid: ở gói miễn phí, hết lượt thì AI chỉ dừng lại tới 7 giờ sáng hôm sau, không tính tiền.
2. Tìm mục **Workers AI** → **Use REST API**.
3. Bấm **Create a Workers AI API Token** → **Create API Token** → **Copy API Token**. Khoá chỉ hiện một lần.
4. Cùng trang đó có **Account ID**, bấm để chép.
5. Render → dịch vụ `lop-hoc-meet` → **Environment** → thêm hai biến rồi lưu. Render tự chạy lại.

| Biến | Giá trị |
| --- | --- |
| `CLOUDFLARE_ACCOUNT_ID` | Account ID ở bước 4 |
| `CLOUDFLARE_API_TOKEN` | Khoá ở bước 3. Chỉ dán vào Render, không gửi cho ai, không dán vào chat |

Kiểm tra: mở bài làm có ảnh, thấy nút **AI đọc ảnh** là đã bật. Báo "Khoá hoặc mã tài khoản Cloudflare chưa đúng" thì xem lại hai biến.

Tắt: xoá một trong hai biến. Chữ AI đã đọc vẫn còn, không ảnh nào được gửi thêm. Khoá bị lộ thì xoá khoá đó trên Cloudflare rồi tạo khoá mới.

Cloudflare đổi loại AI thì đặt `AI_MODEL` (đọc thường và so) hoặc `AI_MODEL_KY` (nút Đọc lại bằng AI khác) thành tên loại mới, không cần sửa mã.

## Ngay sau khi lên 3.0

- Điều khoản học sinh đã đổi (thêm mục chế độ tập trung) nên **mỗi em phải mở lại link lớp và tích lại một lần**. Cô gửi lại link vào nhóm.
- Extension 2.4 vẫn vào lớp được cho tới khi admin công bố bản tối thiểu 3.0.0.
- Em nào lên 3.0 thì xoá thẻ 2.4 rồi kéo thả file mới, chỉ lần này. Trang vào lớp dẫn từng bước và nối lại đúng em cũ. Xem [EXTENSION_UPDATE.md](EXTENSION_UPDATE.md).

## Phát hành bản mới của phần mềm máy tính

1. Tăng số phiên bản trong `desktop/windows/ban.go`, chạy `desktop/build.sh` để có `desktop/dist/lop-hoc-meet.exe`.
2. Ký và chép vào thư mục server: `node scripts/phat-hanh-phan-mem.js desktop/dist/lop-hoc-meet.exe <file khóa> "Có gì mới"`.
3. Chạy `npm run test:unit`, commit `server/phan-mem.exe` và `server/phan-mem.json`, rồi deploy như bình thường.

Deploy xong là trang `/phan-mem` phát bản mới và các máy đã cài tự báo. Không cần làm gì thêm.

**File khóa** là bí mật, do chủ phần mềm giữ. Không đưa lên GitHub, không đưa lên Render, không gửi cho ai. Có nó mới ký được bản cập nhật; mất nó thì các máy đã cài không nhận bản mới nữa, phải tải lại từ trang web. Mã nguồn phần mềm máy tính (`desktop/`) hiện chưa đưa lên kho này vì kho đang công khai.

## Quay lại bản cũ

1. Render → **Events** → chọn lần deploy trước → **Rollback**. Bản 2.4 chạy được trên database đã nâng cấp, không cần gỡ gì.
2. Em đã tích điều khoản mới sẽ phải tích lại theo điều khoản cũ.
3. Chỉ khi muốn xoá hẳn dữ liệu của phần mới: sao lưu, rồi chạy tay `server/migrations/003_meet_focus.down.sql`. Riêng phần bài thi thì chạy `004_bai_thi.down.sql`: xoá hết đề, bài làm và điểm.

## Giới hạn của gói Render miễn phí

- 512 MB RAM và 0,1 CPU. Render có thể khởi động lại máy chủ miễn phí bất cứ lúc nào.
- Không ai truy cập khoảng 15 phút thì máy chủ ngủ. Lần mở đầu tiên chờ chừng một phút. Trong giờ học nhịp báo của extension giữ máy chủ thức.
- Chỉ một máy chủ chạy (trạng thái đang học nằm trong RAM). Khởi động lại giữa buổi thì các máy tự nối lại và số liệu được nạp lại từ database. **Không bật nhiều máy chủ song song** khi chưa chuyển phần RAM sang nơi dùng chung.
- Kết quả thử tải ở [TEST_REPORT.md](TEST_REPORT.md).
