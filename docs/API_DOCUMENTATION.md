# API

Giữ quy ước có sẵn của dự án: đường `/api/s/*` cho extension học sinh, `/api/c/*` và `/api/t/*` cho trang của cô, `/api/*` còn lại cho tài khoản.

- **Học sinh**: `Authorization: Bearer <mã 64 ký tự>`, lấy khi đồng ý ở link lớp. Database chỉ lưu dạng băm.
- **Cô giáo**: cookie `lh` (HttpOnly, SameSite=Strict). Lệnh POST phải xuất phát từ chính trang web.
- Mọi đường `/api/c/*` có `code` (mã phòng) hoặc `id` (học sinh) đều được kiểm tra quyền với lớp ngay ở cửa vào.
- Lỗi trả `{ "error": "câu tiếng Việt" }` kèm mã HTTP. `stop: true`: extension dừng hẳn. `update`: thông tin phiên bản cần cập nhật.

## Đối chiếu với danh sách trong yêu cầu

| Yêu cầu | Đường thật |
| --- | --- |
| `extension/register`, `check-version`, `report-version`, `version` | `POST /api/s/version` |
| `extension/connect`, `heartbeat`, `status`, `config`, `focus/status`, `focus/events` | `POST /api/s/hb` (một nhịp tim mang đủ, đỡ gọi nhiều lần) |
| `extension/update-status` | `POST /api/s/update` |
| `admin/extension/releases` GET, POST, PUT | `GET /api/c/releases`, `POST /api/c/release` (có `id` là sửa) |
| `releases/:id/publish`, `version-policy` | `POST /api/c/release-act` |
| `teacher/extension/versions` | `GET /api/c/list` (mục `dev`) |
| `teacher/extension/request-update`, `remind-update` | `POST /api/c/version-check`, `POST /api/c/update-remind` |
| `focus/start`, `stop`, `pause`, `resume` | `POST /api/c/focus` |
| `focus/allowlist` GET, POST, DELETE | `GET /api/c/focus`, `POST /api/c/site`, `POST /api/c/site-remove` |
| `break/request` | `POST /api/s/request` |
| `break/approve`, `reject`, `end` | `POST /api/c/leave`, `POST /api/c/break` |
| `uninstall/request`, `verify-code`, `status` | `POST /api/s/uninstall-request`, `uninstall-code`, `uninstall` |
| `uninstall/generate-code` | `POST /api/c/uninstall-code` |
| `uninstall/approve`, `reject`, `revoke` | `POST /api/c/unlock` |
| `uninstall/history` | `GET /api/c/uninstall` |

## Học sinh (`/api/s/`)

| Đường | Gửi | Nhận |
| --- | --- | --- |
| `POST terms` | | Điều khoản và ba mục đồng ý |
| `POST class` | `c`, `k` (chữ ký trong link) | Tên lớp, môn, cô, thời lượng, giới hạn, website |
| `POST enroll` | `c`, `k`, `contentId`, `choices{study,capture,focus}`, `keep?` | `token`, `keep`. Bản 2.x: trang gửi khoá mới trong `choices.keep` vì bản đó không trả `keep` về trang |
| `POST restore` | `c`, `k`, `keep` | `token`, `keep` mới. Nối lại em cũ sau khi cài lại extension, không ghi thêm lần đồng ý. 404: không có khoá này; 409: phải đồng ý lại |
| `POST state` | `code?`, `c?`+`k?` (ghi em vào lớp mới) | Trạng thái đồng ý, buổi đang mở, `out` |
| `POST version` | `ext{id,v,it,md}`, `c?` | `status`, `block`, `latest`, `minimum`, `required`, `notes`, `updateUrl` |
| `POST hb` | `code`, `meet`, `away`, `total`, `sharing`, `ext`, `n`, `f{rev,state,full}`, `ev[]`, `ack[]` | `session`, `capture`, `paused`, `focus{rev,state,until,cfg,sites…}`, `cmds[]` |
| `GET stream?code=` | | SSE, mỗi tin `data:` là một tiếng gõ cửa |
| `POST focus` | `ok` | Đồng ý hoặc từ chối chế độ tập trung |
| `POST request`, `request-cancel` | `code`, `kind: break\|leave`, `reason`, `minutes` | |
| `POST exit` | `code`, `on`, `reason` | Thoát khẩn cấp, hoặc quay lại lớp khi `on=false` |
| `POST withdraw` | `purposes[]` | Số ảnh đã xoá |
| `POST permit`, `shot` | Xin phép chụp, gửi ảnh | Máy chủ kiểm tra lại cả hai lần |
| `POST uninstall`, `uninstall-request`, `uninstall-code` | `ext`; `reason`; `code` | Trạng thái quyền gỡ. Mã sai kèm `why: wrong\|expired\|used\|revoked\|none` |
| `POST update` | `status`, `error?` | |
| `POST name`, `photo` | Tên, ảnh đọc từ Meet | |

`meet`: `visible` đang ở Meet, `allowed` ở trang cô cho phép, `hidden` sang tab khác, `unfocused` rời cửa sổ, `closed` đã đóng phòng.

### Làm bài thi

Không cần extension. Mỗi yêu cầu gửi `c`, `k` (chữ ký trong link) và `keep`: khoá nằm trong trình duyệt của em sau khi vào lớp, hoặc khoá của máy nối thêm. Một máy có nhiều em thì `keep` là danh sách khoá, máy chủ trả `ai[{i,name}]` để trang hỏi là em nào. Link bài thi có chữ ký riêng, không dùng để vào lớp được; chữ ký của link lớp vẫn được nhận. Máy chưa nối thì trả 401 kèm `join: 1`.

| Đường | Gửi | Nhận |
| --- | --- | --- |
| `POST exam-list` | | Các bài của lớp, điểm nếu cô cho xem |
| `POST exam-open` | `x` | Thông tin bài, đã làm chưa, kết quả nếu đã nộp |
| `POST exam-start` | `x` | Đề (không có đáp án), hạn nộp, bài đang làm dở, `seat` (chỗ ngồi làm bài), `moved` nếu vừa đổi máy |
| `POST exam-save` | `x`, `a`, `d` (chỗ ngồi), `rev`, `ans`, `away{n,sec,l[[lúc rời, giây, câu, tắt trang]]}` | `deadline`, `over` khi hết giờ. `rev` cũ hơn bản đã lưu thì bỏ qua. Bài đang mở ở máy khác thì 409 kèm `moved`, ở tab khác thì thêm `tab: 1` |
| `POST exam-ping` | `a`, `t` (vé), `d`, `st: here\|away\|photo`, `s`, `no`, `n`, `an`, `as` | 10 giây một lần và ngay khi rời trang. Trả `deadline`, `moved`, hoặc `done` |
| `POST exam-move` | `t?` | Lấy mã để nối máy khác: `so` (6 số), `url` (để làm mã QR), 10 phút, dùng một lần. Gửi lại `t` để biết máy nào đã nối |
| `POST exam-join` | `key` (khoá mới do máy tự tạo), `so` hoặc `t` | Nối máy này với em đã lấy mã |
| `POST exam-ask` | `key`, `off?` | Xin cô: `so` là số hiện trên máy; `yes` khi cô cho vào, `no` khi cô từ chối |
| `POST exam-forget` | `key` | Gỡ em khỏi máy này |
| `POST exam-submit` | như trên, `auto?` | Kết quả. Nộp trễ tối đa 2 giờ nếu do mất mạng, có ghi số giây trễ |
| `POST exam-photo`, `exam-photos`, `exam-photo-remove` | `q`, `img`; `id` | Ảnh bài viết tay của từng câu |
| `POST exam-qr`, `exam-phone` | `q`; `t`, `img?` | Mã 20 phút để gửi ảnh từ điện thoại vào đúng một câu |
| `GET exam-img`, `exam-shot` | `i`, `t` (vé của bài làm) | Hình trong đề, ảnh bài làm |

## Cô giáo (`/api/c/`)

| Đường | Gửi |
| --- | --- |
| `POST session` | `code`, `action: start\|end\|update`, `paused?` |
| `POST focus` | `code`, `action: on\|off\|pause\|resume\|auto`, `ids?` (trống là cả lớp) |
| `POST focus-cfg` | `code`, `cfg` |
| `GET focus?code=` | Cài đặt, website, mẫu có sẵn, bản yêu cầu |
| `POST site`, `site-remove` | `code`, `url` hoặc `preset`, `minutes?`, `ids?`; sửa: `id`, `enabled` |
| `POST break` | `code`, `minutes` (0 là kết thúc), `ids?` |
| `POST leave` | `code`, `id`, `ok`, `minutes?` |
| `POST unlock` | `code`, `action: allow\|reject\|revoke`, `ids?`, `minutes?` |
| `POST uninstall-code`, `uninstall-code-revoke` | `code`, `id` |
| `GET uninstall?code=` | Máy, yêu cầu, mã |
| `POST update-remind`, `version-check` | `code`, `ids?` |
| `GET log?code=&id=` | Nhật ký lớp hoặc một em |
| `GET classes`, `GET class`, `POST class`, `class-remove`, `class-link`, `class-name` | Quản lý lớp, có `owner_id` |
| `GET list`, `history`, `images`, `image`, `avatar`, `export`; `POST remove`, `image-delete` | Như trước |

### Bài thi

File đề đọc ngay trong trình duyệt của cô, máy chủ chỉ nhận câu hỏi đã tách và hình đã nén.

| Đường | Gửi |
| --- | --- |
| `GET exams?class=`, `exam?x=` | Danh sách bài của lớp; một bài kèm đáp án |
| `POST exam-save` | `x?`, `class`, `title`, `minutes`, `opens_at`, `closes_at`, `settings{sq,so,show,tf,tu}`, `content{parts,ctxs,pages,qs}`, `answers`. Trả `id`, `need[]` là các hình cần tải lên, `regraded` là số bài vừa chấm lại |
| `POST exam-image` | `x`, `i`, `data` |
| `POST exam-state` | `x`, `act: open\|close`, `closes_at?` |
| `POST exam-copy`, `exam-delete` | `x`, `class`; `x` |
| `GET exam-results?x=`, `exam-paper?a=`, `exam-photo?p=`, `exam-link?x=` | Kết quả cả lớp, bài của một em, ảnh, link |
| `POST exam-mark` | `a`, `marks{câu: {p, note?}}` |
| `POST exam-read` | `a`, `q`, `p` (mã ảnh), `pics?` (ảnh đã cắt dải), `kq?` (tối đa 3 ảnh xếp các mẩu "= kết quả"), `hang?` (chỗ của từng mẩu: `[x, y, rộng, cao, thứ tự đọc]`), `hong?: 1` (trang không cắt được mẩu), `ky?` (loại AI khác), `ok?` (cô đã báo em). AI đọc một ảnh, có `kq` thì đọc riêng rồi đối chiếu. Chỗ lệch nằm ở `reads[câu].l` của `exam-paper`, số đã soát ở `so`, chưa soát được thì `x`. 409 `hoi`: ảnh gửi trước khi có dòng báo; 429 `het`: hết lượt trong ngày; 502 `khoa`: khoá Cloudflare có vấn đề |
| `POST exam-judge` | `a`, `q`. So chữ đã đọc với đáp án, trả điểm gợi ý mới. Không đổi điểm cô đã chốt |
| `POST exam-approve` | `x`. Chốt điểm máy gợi ý, trừ bài có ảnh hoặc có ý ngược |
| `POST exam-accept` | `x`, `q`, `v`. Coi thêm một câu trả lời là đúng và chấm lại cả lớp |
| `POST exam-redo`, `exam-extra` | `a`; `a`, `minutes` |
| `POST exam-let` | `class`, `a` (mã yêu cầu), `sid` hoặc `no: true`. Cho một máy vào làm bài với tên em đã chọn, hoặc từ chối |
| `POST exam-unlink` | `class`, `sid`. Gỡ mọi máy nối thêm của em |
| `GET exam-log?a=` | Nhật ký làm bài: từng lần rời trang, từng lần đổi máy |

`GET /api/t/stream?code=` là SSE trạng thái lớp. `POST /api/t/remind?code=` gửi `ids` hoặc `id: "all"`.

## Admin

| Đường | Gửi |
| --- | --- |
| `GET releases` | Lịch sử, bản đang áp dụng, thống kê |
| `POST release` | `version`, `minimum_version`, `required_version`, `extension_id`, `notes[]`, `update_url`, `dist_ok`, `force_update`, `exact_required`, `released_on` |
| `POST release-act` | `id`, `act: publish\|force-on\|force-off\|postpone\|resume\|restore\|delete`, `at?` |
| `POST release-check` | Yêu cầu mọi máy đang học kiểm tra lại |
| `GET audit` | 200 thao tác gần nhất |
| `POST maintenance` | `on` |

## Trang công khai

`/thi` làm bài thi (cô xem thử bằng `/thi?xem=<mã bài>`), `/thi-anh` trang gửi ảnh trên điện thoại. `/join` vào lớp, `/cai-dat` hướng dẫn, `/tai-tien-ich` file ZIP, `/da-go?d=` trang Chrome tự mở sau khi gỡ.

Phần mềm máy tính (`server/phan-mem.js`): `/phan-mem` trang tải, `/tai-phan-mem` file cài cho Windows, `GET /api/phan-mem` trả `{ windows: { version, size, sha256, notes, sig, signer, date } }` hoặc `{ windows: null }` nếu chưa phát hành. Phần mềm trong máy hỏi đường này để biết có bản mới. File cài không khớp với `phan-mem.json` thì máy chủ không phát.
