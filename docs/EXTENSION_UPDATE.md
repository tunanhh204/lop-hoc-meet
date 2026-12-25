# Cập nhật extension

## Học sinh đang dùng bản 3 trở lên

1. Trang vào lớp báo **Đã có phiên bản mới!**, em bấm **Cập nhật ngay** để tải file.
2. Mở trang tiện ích, kéo file thả vào giữa trang. Bản mới tự thay bản cũ. Không gỡ, không giải nén.
3. Trình duyệt tự đưa em về trang lớp, trang kiểm tra phiên bản thật rồi cho em vào lớp tiếp.

Em cài bằng thư mục đã giải nén thì vẫn chép đè thư mục cũ rồi bấm **Tôi đã cập nhật** như trước. Hoặc kéo thả file mới cũng được, vì hai cách cho cùng một mã nhận dạng.

## Học sinh đang dùng bản 2.x (một lần duy nhất)

Bản 2.x không có mã nhận dạng cố định nên không thay thẳng được. Trang vào lớp dẫn em đúng thứ tự:

1. Tích đồng ý điều khoản mới ngay trên bản 2.x.
2. Bấm **Cập nhật ngay**, mở trang tiện ích, bấm **Xoá** ở thẻ bản cũ.
3. Kéo file mới thả vào. Trang nối lại đúng em cũ và vào Meet luôn, không bắt tích lại.

Quên xoá bản cũ thì trang nhắc xoá trước, vì để hai bản cùng chạy sẽ thành hai học sinh.

Trang nhận ra em cũ bằng một khoá khôi phục nằm trong bộ nhớ của trình duyệt (xem [SECURITY.md](SECURITY.md)). Em đổi sang máy khác, trình duyệt khác, hoặc xoá dữ liệu trình duyệt thì thành một dòng mới, cô thấy nhãn **Trùng tên** để xoá dòng thừa.

## Người phát triển ra bản mới

1. Sửa code trong `extension/`, tăng `version` trong `extension/manifest.json`.
2. `npm run build` rồi `npm test` (có bài thử kiểm tra ZIP khớp với `extension/`).
3. Đưa code lên, deploy theo [DEPLOYMENT.md](DEPLOYMENT.md). Lúc này trang tải đã phát bản mới.
4. Vào trang admin công bố phiên bản, xem [VERSION_MANAGEMENT.md](VERSION_MANAGEMENT.md).

## Extension xử lý thế nào

- Không bao giờ nạp lại khi đang trong buổi học. Bản mới chờ tới khi hết buổi.
- Bản từ cửa hàng: dùng `runtime.requestUpdateCheck()` và `onUpdateAvailable`. Chrome có thể trả lời "chưa có" hoặc "hỏi quá nhiều", extension nói đúng như vậy chứ không báo thành công.
- Máy chủ chỉ ghi "đã cập nhật" khi thấy đúng phiên bản mới đang chạy.
- Không tải và chạy mã từ máy chủ.
