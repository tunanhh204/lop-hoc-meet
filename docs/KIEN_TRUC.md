# Kiến trúc

Giữ nguyên nền có sẵn: Node.js không framework, PostgreSQL, realtime bằng SSE, trang của cô là HTML thuần.

```mermaid
flowchart LR
  T[Trang của cô<br>/teacher] -- lệnh, HTTP --> S[Máy chủ<br>server/]
  S -- trạng thái, SSE --> T
  E[Extension<br>trên máy em] -- nhịp tim 8 giây, HTTP --> S
  S -- gõ cửa, SSE --> E
  E -- thanh trạng thái, luật chặn --> M[Google Meet<br>và các tab]
  S --- D[(PostgreSQL)]
```

## Buổi học đi qua những đâu

```mermaid
sequenceDiagram
  participant C as Cô
  participant S as Máy chủ
  participant H as Học sinh (extension)
  C->>S: Bắt đầu buổi, chép link lớp
  H->>S: Mở link: kiểm tra extension và phiên bản
  H->>S: Đọc giới hạn, tích đồng ý
  H->>S: Vào đúng phòng Meet, gửi nhịp tim
  C->>S: Bật tập trung (rev tăng)
  S-->>H: Gõ cửa
  H->>S: Hỏi trạng thái, áp dụng, báo "đang bật"
  S-->>C: Hiện "Đang bật"
  C->>S: Kết thúc buổi
  S-->>H: Gỡ hết giới hạn, dừng chia sẻ, về trạng thái chờ
```

## Trạng thái tập trung của một em

Tính lại từ đầu mỗi lần hỏi bằng một hàm thuần (`server/focus-state.js`), nên không có lệnh nào "bị lỡ".

```mermaid
stateDiagram-v2
  [*] --> INACTIVE
  INACTIVE --> WAITING_CONSENT: cô bật, em chưa đồng ý
  INACTIVE --> ACTIVE: cô bật
  WAITING_CONSENT --> ACTIVE: em đồng ý
  ACTIVE --> PAUSED: cô tạm dừng
  PAUSED --> ACTIVE: cô tiếp tục
  ACTIVE --> BREAK: cho nghỉ
  BREAK --> ACTIVE: hết giờ nghỉ
  ACTIVE --> EMERGENCY_EXIT: em thoát khẩn cấp
  EMERGENCY_EXIT --> ACTIVE: em tự quay lại
  ACTIVE --> INACTIVE: cô tắt
  ACTIVE --> EXPIRED: hết giờ
  ACTIVE --> ENDED: cô kết thúc buổi
```

## Hai loại khoá tách rời

| | Chế độ tập trung | Quyền gỡ extension |
| --- | --- | --- |
| Bảng | `class_sessions`, `session_members` | `extension_devices`, `uninstall_*` |
| Kết thúc buổi | Tắt | Không đổi |
| Ai quyết định cuối | Máy chủ | Chrome trên máy em (`mayDisable`) |

## File

| File | Việc |
| --- | --- |
| `server/server.js` | Khởi động, tệp tĩnh, SSE của cô |
| `server/consent.js` | Lớp, học sinh, đồng ý, ảnh, nhịp tim |
| `server/focus.js` | Tập trung, website, nghỉ, phiên bản, quyền gỡ, nhật ký |
| `server/focus-state.js`, `server/version.js` | Hàm thuần: trạng thái, so phiên bản |
| `server/auth.js` | Tài khoản và vai trò |
| `server/dashboard.html`, `focus-ui.js`, `focus-ui.css` | Trang của cô và admin |
| `server/join.html`, `guide.html`, `removed.html` | Vào lớp, hướng dẫn, trang sau khi gỡ |
| `server/exam.js`, `exam-grade.js` | Bài thi: lưu đề, nhận bài làm; chấm. `VER` trong `exam-grade.js` là phiên bản cách chấm, ghi kèm từng bài (`marks["#"]`); bài có phiên bản cũ được chấm lại, trừ điểm cô đã chốt |
| `server/exam-live.js` | Làm bài trên máy khác: nối máy bằng mã, xin cô, mỗi lúc một máy; trạng thái trực tiếp và nhật ký rời trang |
| `server/exam-formula.js` | So công thức theo nghĩa. Đổi LaTeX và chữ gõ về một dạng, cắt thành từng mẩu công thức, dựng cây, rồi tính thử với vài bộ số để biết hai vế có bằng nhau. Dựng lại thành LaTeX để hiện chỗ còn thiếu |
| `server/files.js` | Phát tệp tĩnh của phần bài thi, có nén |
| `server/exam-ui.js`, `exam-tool.js`, `exam-ui.css` | Mục Bài thi trong trang của cô |
| `server/exam-read.js`, `exam-math.js`, `exam-split.js`, `exam-tex.js`, `exam-pdf.js` | Đọc file, đổi công thức sang LaTeX, tách câu và ghép đáp án. Chạy trong trình duyệt của cô, Node dùng lại để thử. `exam-tex.js` thay lệnh tự đặt bằng nội dung, chạy bộ đếm và rẽ nhánh theo thứ tự, rồi mới đổi ra chữ |
| `server/exam-old.js`, `exam-quiz.js`, `exam-gdi.js` | Chỉ nạp khi cần: file Office đời cũ; Moodle XML, GIFT; hình WMF, EMF |
| `server/exam-view.js`, `exam.css` | Hiện câu hỏi: chữ, công thức, bảng, hình. Dùng chung cho cô và học sinh |
| `server/exam-scan.js`, `exam-scan-worker.js`, `lib/quet/` | Quét ảnh đề trong trình duyệt của cô: phần xử lý hình, thợ đọc chạy nền, mô hình đọc chữ và công thức |
| `server/exam.html`, `exam-photo.html` | Trang làm bài, trang gửi ảnh bằng điện thoại |
| `server/lib/` | Thư viện mở để sẵn tại chỗ: KaTeX (MIT), pdf.js (Apache 2.0), qrcode-generator (MIT) |
| `extension/background.js` | Nền: nhận lệnh, gửi nhịp tim, thoát khẩn cấp |
| `extension/focus.js`, `sites.js` | Tab, cửa sổ, luật chặn website |
| `extension/update.js` | Phiên bản và cập nhật |
| `extension/offscreen.js` | Chạy ẩn: đếm giờ rời Meet, chụp khi đủ điều kiện |
| `extension/bar.js`, `name.js` | Thanh trên Meet, đọc tên |
| `extension/popup.*`, `page.*`, `uninstall.*` | Bảng ở biểu tượng, trang thông báo, trang xin gỡ |

Extension để các file phẳng một cấp như bản cũ thay vì chia nhiều thư mục như gợi ý, để học sinh chép đè khi cập nhật không bị sót. File ZIP cũng phẳng như vậy: trình duyệt chỉ nhận ZIP kéo thả khi `manifest.json` nằm ngay ở gốc.

## Database: đối chiếu với đề xuất

Chỉ thêm, không sửa, không xoá: `server/migrations/003_meet_focus.sql`. Chạy lại nhiều lần được. Gỡ bằng `003_meet_focus.down.sql`.

| Đề xuất | Bảng thật |
| --- | --- |
| `extension_devices`, `installation_policies` | `extension_devices` (gộp, vì mỗi máy chỉ có một tình trạng) |
| `extension_sessions` | `session_members` |
| `focus_policies` | `focus_policies` (theo lớp) và bản chụp cài đặt trong `class_sessions` |
| `focus_events` | `focus_events` |
| `allowed_websites` | `allowed_sites` |
| `break_requests` | `leave_requests` (gồm cả xin rời lớp) |
| `uninstall_requests`, `uninstall_tokens` | Cùng tên |
| `extension_releases`, `extension_update_logs`, `audit_logs` | Cùng tên |
| | `class_students`: một em học nhiều lớp |

Bài thi (`server/migrations/004_bai_thi.sql`): `exams` (đề, đáp án ở cột riêng), `exam_images`, `exam_attempts` (bài làm, điểm máy, điểm cô chốt), `exam_photos`. Thêm ở `005_may_lam_bai.sql`: `exam_devices` (máy nối thêm của từng em), cột `exam_attempts.devs` (đã làm trên máy nào) và `away_log` (từng lần rời trang). Thêm ở `006_doc_anh.sql`: `exam_reads` (chữ AI chép từ ảnh, nhận xét từng ý), `ai_usage` (lượt AI dùng mỗi ngày), cột `exam_photos.told` (em đã thấy dòng báo ảnh được AI đọc).

AI đọc ảnh bài viết tay: trang của cô cắt ảnh thành các dải ngang (`strips()` trong `exam-tool.js`, vì AI thu nhỏ ảnh trước khi xem) và cắt riêng phần sau mỗi dấu bằng (`results()`) → máy chủ gửi cho Cloudflare hai lần cùng lúc, một lần chép cả bài, một lần chỉ đọc các mẩu kết quả (`exam-ai.js`) → đối chiếu bằng `check()`, lệch thì lấy số đọc riêng và ghi lại chỗ lệch → lưu vào `exam_reads` → `grade()` trong `exam-grade.js` ghép chữ này với bài gõ rồi chấm gợi ý như thường, có nhận xét từng ý của AI thì theo nhận xét đó. `sig` là dấu của đáp án và bài làm lúc so: đổi một trong hai thì nhận xét cũ tự hết hiệu lực.

Đề được đọc trong trình duyệt của cô vì máy chủ miễn phí chỉ có 0,1 CPU và 512 MB RAM; file nặng không làm chậm lớp đang học.

Nội dung câu hỏi lưu thành chữ có đánh dấu: `$…$` là công thức LaTeX, `<b> <i> <u> <sub> <sup>`, `[[hinh:<mã>:<rộng>]]`, và bảng `[[bang]] … [[/bang]]`.

Cột thêm vào bảng cũ: `classes.owner_id`, `student_devices.device_id`, `students.keep_hash`, `class_sessions.ends_at, focus, focus_rev, focus_cfg, break_until`.
