# Máy do trường quản trị (Chrome Enterprise)

## Nói thẳng trước

- Trên **Chrome cá nhân**, học sinh luôn tự gỡ được extension ở `chrome://extensions`. Không phần mềm nào khoá được việc này một cách hợp lệ, và phần mềm này không giả vờ khoá.
- Muốn học sinh **không tự gỡ được**, máy hoặc tài khoản Chrome phải do tổ chức quản trị. Google gọi việc này là "force install". Theo tài liệu, người dùng không gỡ và không tắt được qua giao diện Chrome; Google cũng ghi rõ đây là mức cố gắng tốt nhất, vì hệ điều hành có thể cho sửa từ bên ngoài.
- Phần mềm **chưa tự đổi chính sách** trên Google Admin. Việc đó cần tổ chức có Google Workspace hoặc Chrome Enterprise Core và một tài khoản dịch vụ được uỷ quyền. Dự án chưa có nên chưa viết phần này, để không có tính năng chỉ trông như chạy.

## Phần mềm đang làm được gì

| Bước | Ai làm | Phần mềm |
| --- | --- | --- |
| Nhận biết máy bị quản trị | Chrome | `chrome.management.getSelf()`: `installType = admin`, `mayDisable = false` |
| Em xin gỡ, cô duyệt hoặc đưa mã | Học sinh, cô | Có đủ, chạy thật |
| Đổi chính sách | Quản trị viên của trường | Hiện "Chờ đồng bộ chính sách", nhắc rõ phải chờ quản trị viên |
| Báo "được phép gỡ" | Chrome | Chỉ báo khi Chrome trên máy em trả lời đã gỡ được |
| Ghi "đã gỡ" | Chrome | Chỉ ghi khi Chrome mở trang báo gỡ của phần mềm |

Kết thúc buổi học, tắt máy, mở lại Chrome hay hết ngày đều không làm đổi chính sách cài đặt.

## Cách bật force install

### A. Google Admin Console

1. Đưa extension lên Chrome Web Store (Unlisted hoặc Private cho tổ chức).
2. Đăng nhập `admin.google.com` bằng tài khoản quản trị viên.
3. Vào **Thiết bị → Chrome → Ứng dụng và tiện ích** (nếu dùng quản lý trình duyệt đám mây: **Trình duyệt Chrome → Ứng dụng và tiện ích**), chọn thẻ **Người dùng và trình duyệt**.
4. Chọn đơn vị tổ chức của lớp ở cột trái. Nên thử với một đơn vị nhỏ trước.
5. Thêm extension bằng ID, chọn **Force install** ở mục chính sách cài đặt, bấm **Lưu**.

### B. Windows trong miền Active Directory

Chính sách `ExtensionInstallForcelist`, mỗi dòng có dạng:

```
<ID extension>;https://clients2.google.com/service/update2/crx
```

Extension ngoài Chrome Web Store chỉ ép cài được trên Windows khi máy đã vào miền Active Directory, Azure AD hoặc đăng ký Chrome Enterprise Core.

## Cho một em gỡ

1. Cô duyệt trên trang quản lý. Trạng thái là **Chờ đồng bộ chính sách**.
2. Quản trị viên chuyển em sang đơn vị không ép cài, hoặc đổi chính sách của đơn vị đó.
3. Máy em nhận chính sách. Theo tài liệu của Google, extension bị bỏ khỏi danh sách ép cài thì **Chrome tự gỡ luôn**. Nếu Chrome giữ lại, extension báo được phép gỡ và em bấm gỡ.

Khi Chrome tự gỡ theo chính sách, trang báo gỡ có thể không mở. Phần mềm sẽ ghi "mất kết nối" chứ không đoán là "đã gỡ".

## Nếu sau này muốn tự động

Chrome Policy API có lệnh đổi kiểu cài đặt theo đơn vị tổ chức:

```
POST https://chromepolicy.googleapis.com/v1/customers/<mã khách hàng>/policies/orgunits:batchModify
{ "requests": [{ "policyTargetKey": { "targetResource": "orgunits/<mã đơn vị>", "additionalTargetKeys": { "app_id": "chrome:<ID extension>" } },
  "policyValue": { "policySchema": "chrome.users.apps.InstallType", "value": { "appInstallType": "ALLOWED" } }, "updateMask": { "paths": "appInstallType" } }] }
```

Chính sách áp theo **đơn vị tổ chức hoặc nhóm**, không theo từng máy lẻ, nên cho một em gỡ nghĩa là đưa em sang đơn vị khác. Chỗ nối vào code: hàm `unlock` trong `server/focus.js`, ngay sau khi ghi trạng thái `POLICY_SYNC_PENDING`. Khoá của tài khoản dịch vụ phải để trong biến môi trường và chỉ admin dùng, không trao cho tài khoản cô giáo.

## Tài liệu gốc

- https://chromeenterprise.google/policies/extension-install-forcelist/
- https://chromeenterprise.google/policies/extension-settings/
- https://support.google.com/chrome/a/answer/6306504
- https://developers.google.com/chrome/policy/guides/app-samples
- https://developer.chrome.com/docs/extensions/reference/api/management
