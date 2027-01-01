# Sự kiện realtime

## Cách hoạt động

```
Trang của cô  --POST lệnh-->  Máy chủ  --"gõ cửa" (SSE)-->  Extension
      ^                          |                              |
      +------ SSE trạng thái ----+<------ nhịp tim (HTTP) ------+
```

- Máy chủ giữ **trạng thái mong muốn** của từng em kèm số thứ tự `rev`, tăng mỗi lần cô đổi gì đó.
- Kênh SSE tới extension chỉ "gõ cửa". Extension gửi nhịp tim để lấy trạng thái mới nhất. Vì vậy mất tin, trùng tin hay tới sai thứ tự đều không sao.
- Nhịp tim: 8 giây một lần, gửi ngay khi em rời hoặc quay lại Meet. Ngoài buổi học không gửi.

| Yêu cầu | Cách làm |
| --- | --- |
| Đã nhận lệnh | Extension gửi lại `f.rev` |
| Đã thực thi lệnh | Extension gửi `f.state` là trạng thái **thật** trên máy. Chưa khớp thì cô thấy "Đang áp dụng" |
| Lệnh một lần (nhắc nhở, kiểm tra phiên bản) | Gửi lại tới khi nhận `ack`, tối đa 2 phút. Extension nhớ mã lệnh nên không làm hai lần |
| Tin tới sai thứ tự | Nhịp tim có số `n` tăng dần, tin cũ bị bỏ. Lệnh có `rev` nhỏ hơn bị bỏ |
| Sự kiện gửi lại | Mỗi sự kiện có mã riêng, database bỏ qua mã đã có |
| Mất mạng | Thử lại sau 2, 4, 8, 16, tối đa 30 giây, có lệch ngẫu nhiên. Quá 3 phút thì tự gỡ mọi giới hạn |
| Nền extension bị Chrome tắt | Trạng thái ở `chrome.storage.session`, luật chặn do Chrome giữ, chuông 30 giây kiểm tra hạn |
| Đóng rồi mở Chrome | Không còn giới hạn nào. Hỏi máy chủ, còn buổi học mới bật lại |

## Lúc làm bài thi

Trang làm bài không cần extension, nên chạy được trên mọi máy. Trang báo `exam-ping` 10 giây một lần, và báo ngay khi em rời trang hay quay lại. Máy chủ giữ trong RAM (`server/exam-live.js`) và gửi kèm luồng SSE của lớp, mục `thi`:

- `live[]`: bài đang làm. `st` là `here` (đang ở trang), `away` (đã rời), `photo` (đang chụp bài làm), `lost` (quá 30 giây không có tin). `since` là lúc bắt đầu trạng thái đó.
- `asks[]`: máy đang xin vào, gồm số hiện trên máy em và loại máy.

Điện thoại sang app khác thì bị ngủ, không gửi tin nữa: vẫn tính là `away`, không thành `lost`. Lúc bắt đầu rời được ghi ngay trên máy em, nên em tắt hẳn trang rồi mở lại vẫn tính đủ. Máy chủ khởi động lại thì lần báo kế tiếp dựng lại trạng thái.

## Trạng thái chế độ tập trung

`INACTIVE`, `WAITING_CONSENT`, `REQUESTED` (đã gửi, máy em chưa xác nhận), `ACTIVE`, `PAUSED`, `BREAK`, `EXPIRED`, `ENDED`, `EMERGENCY_EXIT`. Riêng trên máy em có thêm `OFFLINE` khi tự gỡ vì mất kết nối.

## Trạng thái quyền gỡ

`UNMANAGED`, `MANAGED_REQUIRED`, `PENDING_APPROVAL` (gồm cả "vừa gửi yêu cầu"), `POLICY_SYNC_PENDING`, `UNINSTALL_ALLOWED`, `REJECTED`, `EXPIRED`, `REVOKED`, `REMOVED_CONFIRMED`. Hai bộ trạng thái tách rời: kết thúc buổi học không đụng tới quyền gỡ.

## Đối chiếu với danh sách sự kiện trong yêu cầu

| Nhóm | Nằm ở đâu |
| --- | --- |
| `TAB_CHANGED`, `NEW_TAB_DETECTED`, `NEW_WINDOW_DETECTED`, `MEET_CLOSED`, `MEET_RETURNED`, `WINDOW_FOCUS_LOST`, `WINDOW_FOCUS_RESTORED`, `FULLSCREEN_EXITED`, `WEBSITE_BLOCKED`, `FOCUS_ENABLED/DISABLED/EXPIRED`, `BREAK_ENDED`, `EMERGENCY_EXIT` | Bảng `focus_events` (thêm `ROOM_CHANGED`, `FOCUS_OFFLINE`, `REJOINED`) |
| `FOCUS_ENABLED/DISABLED/PAUSED/RESUMED` do cô, `SESSION_STARTED/ENDED`, `ALLOWLIST_UPDATED`, `BREAK_APPROVED/REJECTED`, `UNINSTALL_*`, `EXTENSION_UPDATE_REQUESTED`, `EXTENSION_RELEASE_PUBLISHED`, `EXTENSION_VERSION_POLICY_CHANGED`, `EXTENSION_VERSION_CHECK` | Bảng `audit_logs` |
| `EXTENSION_VERSION_REPORTED/VALID/MISMATCH`, `UPDATE_AVAILABLE/REQUIRED` | Cột `version_status` của `extension_devices`, tính mỗi lần extension báo phiên bản |
| `EXTENSION_UPDATE_STARTED/PENDING/FAILED/COMPLETED` | Bảng `extension_update_logs` |
| `EXTENSION_CONNECTED/DISCONNECTED`, `HEARTBEAT` | Nhịp tim, hiện ở nhật ký buổi học. Quá 25 giây không có tin là mất kết nối |
| `FOCUS_REQUESTED`, `COMMAND_ACKNOWLEDGED` | Suy ra từ `rev` và `state`, không lưu từng dòng |
| `FOCUS_ACCEPTED/DECLINED` | Sổ đồng ý `consent_records`, mục `focus` |
| `BREAK_REQUESTED`, `UNINSTALL_REQUESTED` | Bảng `leave_requests`, `uninstall_requests` |
| `UNINSTALL_PERMISSION_EXPIRED` | Tính theo giờ khi đọc, không cần tiến trình riêng |
| `POLICY_SYNC_PENDING/COMPLETED` | Trạng thái quyền gỡ, đổi khi Chrome báo `mayDisable`. `POLICY_SYNC_FAILED` chưa có vì phần mềm chưa tự đổi chính sách |
