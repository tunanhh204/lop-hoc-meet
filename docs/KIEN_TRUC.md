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

Cột thêm vào bảng cũ: `classes.owner_id`, `student_devices.device_id`, `students.keep_hash`, `class_sessions.ends_at, focus, focus_rev, focus_cfg, break_until`.
