# Deploy lên Render

## Trước khi deploy

1. `npm run build` rồi `npm test`.
2. Sao lưu database: trên Neon, tạo một **branch** từ nhánh chính (mất vài giây), hoặc `pg_dump "$DATABASE_URL" > sao-luu.sql`.
3. Chọn lúc không có buổi học. Có thể bật **Chế độ bảo trì** trước.

## Deploy

1. Gộp nhánh `meet-focus` vào `main` và đẩy lên GitHub.
2. Render → service `lop-hoc-meet` → **Manual Deploy** → **Deploy latest commit**.
3. Đợi trạng thái **Live**. Máy chủ tự thêm bảng và cột mới (`server/migrations/003_meet_focus.sql`): chỉ thêm, không sửa, không xoá.
4. Mở `/teacher`, vào một lớp, thử bấm **Bắt đầu buổi**. Tắt bảo trì.

Không cần thêm biến môi trường nào.

## Ngay sau khi lên 3.0

- Điều khoản học sinh đã đổi (thêm mục chế độ tập trung) nên **mỗi em phải mở lại link lớp và tích lại một lần**. Cô gửi lại link vào nhóm.
- Extension 2.4 vẫn vào lớp được cho tới khi admin công bố bản tối thiểu 3.0.0.
- Em nào lên 3.0 thì xoá thẻ 2.4 rồi kéo thả file mới, chỉ lần này. Trang vào lớp dẫn từng bước và nối lại đúng em cũ. Xem [EXTENSION_UPDATE.md](EXTENSION_UPDATE.md).

## Quay lại bản cũ

1. Render → **Events** → chọn lần deploy trước → **Rollback**. Bản 2.4 chạy được trên database đã nâng cấp, không cần gỡ gì.
2. Em đã tích điều khoản mới sẽ phải tích lại theo điều khoản cũ.
3. Chỉ khi muốn xoá hẳn dữ liệu của phần mới: sao lưu, rồi chạy tay `server/migrations/003_meet_focus.down.sql`.

## Giới hạn của gói Render miễn phí

- 512 MB RAM và 0,1 CPU. Render có thể khởi động lại máy chủ miễn phí bất cứ lúc nào.
- Không ai truy cập khoảng 15 phút thì máy chủ ngủ. Lần mở đầu tiên chờ chừng một phút. Trong giờ học nhịp báo của extension giữ máy chủ thức.
- Chỉ một máy chủ chạy (trạng thái đang học nằm trong RAM). Khởi động lại giữa buổi thì các máy tự nối lại và số liệu được nạp lại từ database. **Không bật nhiều máy chủ song song** khi chưa chuyển phần RAM sang nơi dùng chung.
- Kết quả thử tải ở [TEST_REPORT.md](TEST_REPORT.md).
