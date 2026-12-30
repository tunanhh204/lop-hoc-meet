# Cài đặt phần mềm

Dành cho người quản trị. Học sinh chỉ cần xem trang `/cai-dat` trên website.

## 1. Cần có

- Node.js 18 trở lên
- PostgreSQL (đang dùng Neon)
- Máy tính có Chrome, Cốc Cốc, Edge, Brave hoặc Opera (bản 116 trở lên) để dùng extension

## 2. Chạy trên máy của bạn

```bash
npm install
cp .env.example .env          # điền giá trị thật vào .env
set -a; . ./.env; set +a      # Windows: đặt biến môi trường bằng tay
npm start
```

Mở `http://localhost:8080/teacher`, bấm **Kích hoạt tài khoản**, nhập email admin và giá trị `TEACHER_KEY`.

Database tự tạo bảng khi máy chủ khởi động. Chạy lại nhiều lần không mất dữ liệu.

## 3. Các lệnh

| Lệnh | Việc |
| --- | --- |
| `npm start` | Chạy máy chủ |
| `npm run build` | Đóng gói `extension/` thành `server/tien-ich.zip`. **Chạy mỗi khi sửa extension** |
| `npm test` | Thử hàm lõi, đọc file đề, tài khoản, đồng ý, bài thi, API (cần `TEST_DATABASE_URL`) |
| `npm run test:upgrade` | Diễn tập nâng từ 2.4 lên 3.0 rồi lùi lại, trên cùng một database |
| `npm run test:ui` | Thử trang của cô, trang vào lớp khi giả dạng từng trình duyệt, và bài thi từ tải đề tới chấm. Cần Chrome và `npm i --no-save playwright-core` |
| `npm run test:e2e` | Thử extension trên Chrome thật (Linux), gồm cả kéo thả bằng chuột. Đặt `CHROME=` để thử trình duyệt khác cùng nhân |
| `npm run test:load` | Thử tải tại chỗ |

`TEST_DATABASE_URL` là địa chỉ một máy chủ PostgreSQL chỉ để thử, tài khoản phải tạo được database. Mỗi file thử tự tạo một database tên `thu_*` rồi xoá. **Không bao giờ** trỏ vào máy chủ đang dùng thật.

## 4. Phân quyền

| Vai trò | Làm được gì |
| --- | --- |
| Admin (`ADMIN_EMAIL`) | Mọi lớp, tài khoản, phân quyền, phiên bản extension, bảo trì, nhật ký quản trị |
| Người quản lý | Mọi lớp, tạo mã mời cô giáo, đổi cô phụ trách lớp |
| Cô giáo | Lớp mình phụ trách và lớp "dùng chung" |
| Học sinh | Không cần tài khoản, vào bằng link lớp |

Lớp tạo từ trước bản 3.0 chưa có người phụ trách nên là "dùng chung", mọi tài khoản vẫn thấy như cũ. Muốn giao cho một cô: trang chủ → **Chỉnh sửa** lớp → **Cô phụ trách**.
