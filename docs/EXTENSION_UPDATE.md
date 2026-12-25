# Cập nhật extension

## Học sinh (Load unpacked)

1. Trang vào lớp báo **Đã có phiên bản mới!**, em bấm **Cập nhật ngay** để tải ZIP.
2. Giải nén, chép đè lên thư mục extension cũ, chọn **Thay thế**. **Đừng gỡ rồi cài lại.**
3. Bấm **Tôi đã cập nhật**. Extension tự nạp lại, trang kiểm tra phiên bản thật rồi đưa em vào lớp tiếp.

Nâng từ bản 2.x: sau bước 2, vào `chrome://extensions` bấm mũi tên tròn ở thẻ Lớp học Meet, rồi mới bấm **Tôi đã cập nhật** (bản 2.x chưa biết tự nạp lại).

Lỡ gỡ rồi cài lại: em vẫn là học sinh cũ nếu trước đó đã đồng ý bằng bản 3.0 trên cùng trình duyệt (trang lớp giữ một khoá khôi phục). Từ bản 2.x thì không có khoá này, sẽ hiện thành một em mới và cô thấy nhãn **Trùng tên** để xoá dòng thừa.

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
