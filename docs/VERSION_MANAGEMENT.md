# Quản lý phiên bản extension

Trang admin: bấm ảnh đại diện → **Tài khoản** → **Phiên bản extension**. Chỉ tài khoản admin thấy mục này.

## Hai việc khác nhau

| Việc | Làm ở đâu |
| --- | --- |
| **Phát hành extension** (học sinh tải được bản mới) | Deploy code có ZIP mới, hoặc đưa lên Chrome Web Store |
| **Công bố chính sách** (trang web yêu cầu bản nào) | Trang admin |

Luôn phát hành trước, công bố sau. Phần mềm chặn việc bắt buộc một bản mà học sinh chưa tải được: với trang tải của mình thì so với phiên bản trong ZIP, với link cửa hàng thì admin phải tích xác nhận.

## Các mục

| Mục | Ý nghĩa |
| --- | --- |
| Phiên bản mới nhất | Máy cũ hơn thấy thông báo có bản mới |
| Phiên bản tối thiểu | Thấp hơn thì phải cập nhật mới vào lớp được |
| Bắt buộc cập nhật | Mọi máy phải lên bản mới nhất |
| Yêu cầu đúng phiên bản | Chỉ nhận "Phiên bản yêu cầu". Không tự hạ phiên bản trên máy em |
| ID extension | Chỉ đối chiếu với bản cài từ cửa hàng hoặc do quản trị cài. Bản kéo thả từ 3.0 có ID giống nhau trên mọi máy, bản 2.x thì mỗi máy một ID |
| Thời điểm áp dụng | Hẹn giờ có hiệu lực |

## Cách so sánh

So từng số: `1.10.0 > 1.9.0`, `2.0.0 > 1.9.9`, `1.2 = 1.2.0`.

| Kết quả | Vào lớp được không |
| --- | --- |
| `UP_TO_DATE`, mới hơn bản đang công bố | Được |
| `UPDATE_AVAILABLE` | Được, có nút Để sau |
| `UPDATE_REQUIRED`, `VERSION_MISMATCH`, `INVALID_EXTENSION_ID` | Không |
| `UNKNOWN_VERSION` (bản 2.x) | Được nếu chưa đặt bản tối thiểu hay bắt buộc |
| Không hỏi được máy chủ | Báo lỗi kết nối, **không** nói extension cũ |

Chính sách chỉ kiểm tra lúc em **vào** buổi học. Em đang học không bị ngắt dù admin vừa đổi.

## Lần đầu lên 3.0

Chưa công bố gì thì bản 2.x vẫn vào lớp được, nhưng không có chế độ tập trung. Khi cả lớp sẵn sàng: nhập `3.0.0` vào cả "mới nhất" và "tối thiểu" rồi bấm **Công bố**. Từ lúc đó trang vào lớp dẫn từng em dùng 2.x: tích đồng ý, xoá thẻ cũ, thả file mới.

ID và số phiên bản do máy học sinh tự khai, chỉ để tính tương thích, không phải bằng chứng extension chưa bị sửa.
