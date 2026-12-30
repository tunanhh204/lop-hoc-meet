# Lớp học Meet: ghi chú cho Claude Code

Trả lời bằng tiếng Việt, câu ngắn, ít từ chuyên môn. Chữ trong phần mềm cũng là tiếng Việt, xưng hô "cô" và "em".

## Dự án là gì

Máy chủ Node.js không framework (`server/`, thư viện duy nhất là `pg`), PostgreSQL, realtime bằng SSE, trang của cô là HTML thuần. Extension Chrome MV3 cho học sinh ở `extension/`, phát bằng file ZIP trên trang web, không lên cửa hàng. Đọc trước: `docs/KIEN_TRUC.md`, `docs/HUONG_DAN_SU_DUNG.md`, `docs/CHANGELOG.md`.

Phong cách code có sẵn: file phẳng một cấp, dòng dài, chú thích tiếng Việt ngắn nói lý do. Giữ như vậy.

## Quy tắc chủ dự án đã chốt

- Không deploy, không push, không gộp vào `main` khi chủ dự án chưa nói rõ "deploy" cho đúng thay đổi đó.
- Không gõ hộ mật khẩu, khoá API, mã bí mật vào bất kỳ ô nào; không ghi bí mật vào mã nguồn, log hay câu trả lời. Khoá bị lộ thì phải tạo lại.
- Không xoá chức năng cũ, không làm mất dữ liệu, không migration phá huỷ, không đổi framework hay database, không đổi giao diện không liên quan, không để nút chỉ có vỏ.
- Đã bỏ hẳn luồng phụ huynh. Học sinh tích đồng ý là đủ.
- Tên học sinh lấy tự động từ Meet, không có ô nhập tay.
- Không trả phí, không đưa lên cửa hàng ứng dụng. Phần mềm và extension tải từ trang web, bản mới thì báo trong phần mềm.
- Học sinh dùng máy tính. Hỗ trợ nhiều trình duyệt cùng nhân Chrome, không chỉ một loại.
- Không hiện ô nhập KEY ra giao diện. Quyền: admin (`ADMIN_EMAIL`) > người quản lý > cô giáo. Chế độ bảo trì chỉ admin bật tắt; người khác chỉ thấy trang "đang cập nhật".
- Giám sát học sinh phải công khai: luôn có thanh trạng thái, có thông báo khi chụp, chỉ trong giờ học, chỉ với em đã đồng ý, luôn có Thoát khẩn cấp. Không che giấu extension, không vượt quyền Chrome, không vượt hộp thoại chia sẻ màn hình, không ghi lịch sử duyệt web hay phím gõ.
- Kho GitHub đang công khai. Không commit email người thật, khoá, file ký, link lớp có chữ ký.

## Lệnh

```bash
npm install
export TEST_DATABASE_URL=postgres://...    # database TRỐNG, chỉ để thử, mỗi file thử một database mới
npm run test:unit                          # không cần database
npm test && npm run test:upgrade && npm run test:ui
TEST_PG=postgres://... npm run test:e2e    # chỉ chạy trên Linux có Xvfb, openbox, xdotool
npm run build                              # sau khi sửa extension/
```

Đặt `CHROME=` và `PLAYWRIGHT=` để chỉ chỗ Chromium và Playwright. Không bao giờ trỏ vào database thật.

## Dễ sai

- Mục Bài thi: file đề đọc trong trình duyệt của cô (`server/exam-*.js`), máy chủ chỉ nhận kết quả. Đáp án ở cột riêng, không được lọt sang trang học sinh.
- Nội dung câu hỏi hiện bằng `ExamView`, không dùng `innerHTML`.
- Trang của cô có `zoom` trong CSS, tính toạ độ và `vh` phải chia lại.
- Extension 3.0 không cần sửa cho phần bài thi: nút Làm bài đi qua danh sách "Trang cô cho phép".
- Chú thích `//` ở giữa một dòng dài sẽ nuốt mất phần code phía sau. Dùng `/* */`.
