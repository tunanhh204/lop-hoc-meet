# Lớp học Meet: ghi chú cho Claude Code

Trả lời bằng tiếng Việt, câu ngắn, ít từ chuyên môn. Chữ trong phần mềm cũng là tiếng Việt, xưng hô "cô" và "em".

## Dự án là gì

Máy chủ Node.js không framework (`server/`, thư viện duy nhất là `pg`), PostgreSQL, realtime bằng SSE, trang của cô là HTML thuần. Extension Chrome MV3 cho học sinh ở `extension/`, phát bằng file ZIP trên trang web, không lên cửa hàng. **Đọc trước: `docs/TIEN_DO.md` (đang ở đâu, còn gì, nhánh nào).** Cần hiểu sâu thì đọc `docs/KIEN_TRUC.md`, `docs/HUONG_DAN_SU_DUNG.md`, `docs/CHANGELOG.md`.

Phong cách code có sẵn: file phẳng một cấp, dòng dài, chú thích tiếng Việt ngắn nói lý do. Giữ như vậy.

## Quy tắc chủ dự án đã chốt

- Không deploy, không push, không gộp vào `main` khi chủ dự án chưa nói rõ "deploy" cho đúng thay đổi đó.
- Không gõ hộ mật khẩu, khoá API, mã bí mật vào bất kỳ ô nào; không ghi bí mật vào mã nguồn, log hay câu trả lời. Khoá bị lộ thì phải tạo lại.
- Không xoá chức năng cũ, không làm mất dữ liệu, không migration phá huỷ, không đổi framework hay database, không đổi giao diện không liên quan, không để nút chỉ có vỏ.
- Đã bỏ hẳn luồng phụ huynh. Học sinh tích đồng ý là đủ.
- Tên học sinh lấy tự động từ Meet, không có ô nhập tay.
- Không trả phí, không đưa lên cửa hàng ứng dụng. Phần mềm và extension tải từ trang web, bản mới thì báo trong phần mềm.
- Học sinh vào lớp bằng máy tính. Hỗ trợ nhiều trình duyệt cùng nhân Chrome, không chỉ một loại. Riêng bài thi thì em của lớp làm được trên mọi máy, kể cả điện thoại, và cô vẫn phải theo dõi được.
- Không hiện ô nhập KEY ra giao diện. Quyền: admin (`ADMIN_EMAIL`) > người quản lý > cô giáo. Chế độ bảo trì chỉ admin bật tắt; người khác chỉ thấy trang "đang cập nhật".
- Giám sát học sinh phải công khai: luôn có thanh trạng thái, có thông báo khi chụp, chỉ trong giờ học, chỉ với em đã đồng ý, luôn có Thoát khẩn cấp. Không che giấu extension, không vượt quyền Chrome, không vượt hộp thoại chia sẻ màn hình, không ghi lịch sử duyệt web hay phím gõ.
- Ảnh bài viết tay của em được gửi cho AI của Cloudflare đọc (chủ dự án đồng ý 02/01/2027), chỉ gói miễn phí. Em phải thấy dòng báo trước khi gửi ảnh, cô bấm thì mới gửi, AI chỉ gợi ý điểm. Ảnh đề thì vẫn không gửi đi đâu.
- Kho GitHub đang công khai. Không commit email người thật, khoá, file ký, link lớp có chữ ký.

## Lệnh

```bash
npm install && npm i --no-save playwright-core
npm run test:unit                          # không cần database
npm test && npm run test:upgrade && npm run test:ui    # cần TEST_DATABASE_URL
TEST_PG=postgres://... npm run test:e2e    # chỉ chạy trên Linux có Xvfb, openbox, xdotool, imagemagick
npm run build                              # sau khi sửa extension/
```

Tạo database để thử trên Claude Code web, làm trong cùng một lần chạy lệnh với các bài thử:

```bash
service postgresql start; MK=$(openssl rand -hex 8); su postgres -c "psql -qc \"ALTER USER postgres PASSWORD '$MK'\""
export TEST_DATABASE_URL=postgres://postgres:$MK@127.0.0.1:5432/postgres
```

- Mỗi file thử tự tạo một database tên `thu_*` rồi xoá. Không bao giờ trỏ vào máy chủ database thật.
- Chrome và Playwright được tự tìm. Để ở chỗ khác thì đặt `CHROME=` và `PLAYWRIGHT=`.
- Chạy lần lượt, đừng chạy hai bộ cùng lúc: máy chậm thì vài bài trượt vì hết giờ chờ.
- `test:upgrade` cần lịch sử git đầy đủ (lấy bản cũ từ commit `ceebe3d`). Thiếu thì chạy `git fetch --unshallow`.
- Claude Code web không vào được Render và không thấy trang thật. Deploy là việc của chủ dự án, các bước ở `docs/DEPLOYMENT.md`.

## Dễ sai

- Mục Bài thi: file đề đọc trong trình duyệt của cô (`server/exam-*.js`), máy chủ chỉ nhận kết quả. Đáp án ở cột riêng, không được lọt sang trang học sinh.
- Đọc đề: không bao giờ được lấy lời giải làm câu hỏi. Sửa `exam-split.js`, `exam-tex.js` thì chạy `npm run test:unit`, và thử thêm file Word, vì hai loại dùng chung cách tách câu.
- Câu gõ dính sau câu trước do `inner()` trong `exam-split.js` tách, xuống dòng trong file LaTeX do `lines()` trong `exam-tex.js`. Chỉ nhận khi đúng số kế tiếp và có dấu hiệu rõ, nới ra là "xem Câu 4" bị cắt thành câu mới.
- Chú thích cuối trang: lời đi kèm số trong `{ fn }`, riêng LaTeX là ký tự `\ue003số\ue004`; `footnotes()` trong `exam-split.js` đưa lời về đúng đoạn. Dòng nằm sau chữ HẾT chỉ lấy khi chắc là chú thích, lấy bừa là lọt đáp án ra đề.
- Quét ảnh đề (`exam-scan.js`) chạy trong trình duyệt của cô, ảnh không được gửi đi đâu. Đổi file nào trong `server/lib/quet/1/` thì chép sang thư mục số mới, sửa `DIR` và `KEEP` trong `exam-scan-worker.js`, vì trình duyệt giữ bản cũ cả năm. Sửa cách tách dòng thì chạy `npm run test:unit` và thử lại vài ảnh chụp thật.
- Mở ảnh trong trang của cô thì gọi `bitmap()` ở `exam-tool.js`, đừng gọi thẳng `createImageBitmap`: iPhone có lúc từ chối. Điện thoại chỉ được dùng một thợ đọc và 1 GB bộ nhớ. Muốn thử bộ máy Safari trên Linux thì cài `libwebkit2gtk-4.1-0` và `webkit2gtk-driver`.
- Số nhỏ trong ảnh (CH₃, 10⁸, cm³) nhận ra bằng vị trí và cỡ nét, ở `tiny()` trong `exam-scan.js`. Sửa chỗ này thì thử lại đề Hoá, Lý lẫn chữ Việt có dấu, vì mẩu vỡ của chữ và dấu thanh trông rất giống số nhỏ.
- Công thức máy không chắc thì giữ hình cắt từ ảnh, đừng hạ ngưỡng này: hiện sai công thức nguy hiểm hơn hiện hình.
- Đổi cách chấm (`exam-grade.js`, `exam-formula.js`) thì tăng `VER` để bài cũ được chấm lại. Không đụng điểm cô đã chốt (`manual`). Phép tính trong đáp án là bước hay là câu trả lời do `traLoi()` ở `exam-formula.js` phân biệt, nhầm là chia điểm sai. Sửa xong thì so lại với bản cũ trên lời giải thật, chép đúng đáp án phải luôn đủ điểm.
- AI đọc ảnh (`exam-ai.js`): lần hỏi để đọc không được kèm đề hay đáp án, thấy rồi thì AI "đọc" ra đúng số của đáp án. Thấy cả phép tính thì AI cũng tự tính rồi chép số đúng thay cho số em viết sai, nên kết quả sau mỗi dấu bằng phải được đọc riêng (`results()` ở `exam-tool.js`, `check()` ở `exam-ai.js`), không được gửi kèm phép tính; soát hụt thì phải nói, đừng im lặng. Nhận xét của AI không được lọt sang trang của em. Thử bằng AI giả `test/ai-gia.js`, không gọi Cloudflare thật trong bài thử. Loại AI bị Cloudflare bỏ thì đổi `AI_MODEL`, xem danh sách ở trang Workers AI changelog.
- Nội dung câu hỏi hiện bằng `ExamView`, không dùng `innerHTML`.
- Trang của cô có `zoom` trong CSS, tính toạ độ và `vh` phải chia lại.
- Extension 3.0 không cần sửa cho phần bài thi: nút Làm bài đi qua danh sách "Trang cô cho phép". Extension so cả phần sau dấu `?`, nên `sites()` trong `exam.js` phải kèm cả link chữ ký cũ.
- Làm bài trên máy khác (`exam-live.js`): em được nhận ra bằng khoá trong trình duyệt, không có ô nhập tên. Mỗi lúc chỉ một trang giữ bài; đổi máy thì `rev` nhảy một bậc để bản nháp cũ không đè lên. Sửa chỗ này thì thử cả cảnh mất mạng rồi đổi máy.
- Điện thoại: sang app khác là trang bị ngủ, mở máy ảnh cũng làm trang bị ẩn. Đừng tính nhầm là rời trang hay mất kết nối.
- Đường truyền trực tiếp của trang cô (`live()` trong `dashboard.html`): máy chủ trả lời lỗi thì trình duyệt đóng hẳn `EventSource`, phải tự mở cái mới. Render trả lời lỗi như vậy mỗi lần khởi động lại.
- Nhận tin gửi lên thì phải ghép đủ gói rồi mới đổi ra chữ (`body()` trong `server.js`), không thì chữ có dấu bị vỡ thành "��".
- Chú thích `//` ở giữa một dòng dài sẽ nuốt mất phần code phía sau. Dùng `/* */`.
