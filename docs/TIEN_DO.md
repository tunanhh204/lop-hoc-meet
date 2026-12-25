# Tiến độ và nghiệm thu

Cập nhật 25/12/2026. Mã nguồn ở nhánh `meet-focus`. **Chưa deploy.**

`[x]` đã làm và đã thử · `[~]` làm một phần · `[ ]` chưa làm

## Theo giai đoạn

- [x] **1. Phân tích**: đọc toàn bộ mã nguồn, database, API, realtime, tài liệu Chrome chính thức
- [x] **2. Thiết kế**: [KIEN_TRUC.md](KIEN_TRUC.md), [API_DOCUMENTATION.md](API_DOCUMENTATION.md), [REALTIME_EVENTS.md](REALTIME_EVENTS.md)
- [x] **3. Backend**: đăng ký máy, buổi học, phiên bản, tập trung, website, nghỉ, realtime, quyền gỡ, nhật ký
- [x] **4. Extension 3.0**: Manifest V3, tập trung, website, thanh trên Meet, cập nhật, trang xin gỡ
- [x] **5. Trang của cô**: bảng học sinh, điều khiển, yêu cầu, mã gỡ, nhật ký
- [x] **6. Trang học sinh vào lớp**: kiểm tra extension, phiên bản, hướng dẫn, đồng ý
- [x] **7. Trang admin**: phiên bản, thống kê, nhật ký quản trị
- [~] **8. Chrome Enterprise**: nhận biết máy được quản trị, luồng xin và duyệt, tài liệu cấu hình. Chưa tự đổi chính sách vì chưa có tổ chức quản trị để nối và thử
- [~] **9. Kiểm thử**: 153 bài tự động đều đạt, thử tải tới 300 em. Chưa thử trong cuộc gọi Meet thật, chưa thử trên Windows, macOS, Cốc Cốc, Edge và Opera
- [x] **10. Đóng gói**: ZIP extension, tài liệu, checklist này

## Khác với yêu cầu, và lý do

| Yêu cầu | Đã làm | Vì sao |
| --- | --- | --- |
| Vai trò phụ huynh | Không làm | Bạn đã quyết định bỏ hẳn luồng này |
| Cô duyệt học sinh | Không có bước duyệt | Bạn đã chọn học sinh tích đồng ý là đủ |
| Tên đường API | Giữ kiểu đặt tên của dự án | Yêu cầu cho phép. Có bảng đối chiếu |
| Extension chia nhiều thư mục | Để phẳng một cấp | Trình duyệt chỉ nhận ZIP kéo thả khi các file nằm ngay ở gốc |
| Bảng `installation_policies` riêng | Gộp vào `extension_devices`; thêm bảng `class_students` | Mỗi máy chỉ có một tình trạng cài đặt. Một em cần thuộc được nhiều lớp |
| WebSocket | SSE và HTTP | Đang chạy tốt, yêu cầu cho phép giữ |

## Nghiệm thu (Phần 28)

Dấu ⚠ là đã đạt trên trang Meet giả lập, bạn cần xem lại trên Meet thật.

- [x] Website hiện tại vẫn hoạt động bình thường
- [x] Giáo viên đăng nhập được
- [x] Giáo viên tạo và mở lớp được
- [x] Giáo viên bắt đầu buổi học được
- [x] Website phát hiện extension
- [x] Website xác định phiên bản extension
- [x] Website thông báo phiên bản mới
- [x] Website yêu cầu cập nhật khi cần thiết
- [x] Admin quản lý chính sách phiên bản
- [x] Học sinh tham gia đúng phòng Meet ⚠
- [x] Chế độ tập trung hoạt động ⚠
- [x] Giới hạn website hoạt động
- [x] Phát hiện chuyển tab
- [x] Phát hiện cửa sổ mới trong phạm vi Chrome
- [x] Giáo viên điều khiển realtime
- [x] Giáo viên mở khoá từng học sinh
- [x] Giáo viên mở khoá toàn lớp
- [x] Nghỉ giải lao
- [x] Nhắc nhở
- [x] Hệ thống giám sát cũ không bị lỗi ⚠
- [x] Hệ thống chụp màn hình cũ không bị lỗi ⚠
- [x] Học sinh gửi yêu cầu gỡ
- [x] Giáo viên tạo mã xác nhận
- [x] Học sinh xác minh mã
- [x] Giáo viên phê duyệt từ xa
- [~] Chính sách gỡ được thực thi trên môi trường được hỗ trợ: Chrome cá nhân đạt; máy do trường quản trị chưa có để thử
- [x] Kết thúc buổi trả lại trình duyệt bình thường
- [x] Không giám sát ngoài giờ học
- [x] Quy tắc hết hạn được gỡ sạch
- [x] Xử lý mất mạng an toàn
- [x] API được phân quyền
- [x] Dữ liệu cũ được bảo toàn: đã diễn tập trên database thử, database thật chỉ nâng khi bạn cho deploy
- [x] Extension được đóng gói
- [x] Có tài liệu cài đặt
- [x] Có tài liệu cập nhật phiên bản
- [~] Dùng được trên nhiều trình duyệt (yêu cầu thêm): Chrome và Brave đã chạy thật; Cốc Cốc, Edge, Opera cùng nhân nhưng chưa chạy thật
- [x] Cài không cần giải nén (yêu cầu thêm)
- [x] Có báo cáo kiểm thử
- [x] Build thành công

## Việc còn lại, cần bạn

1. Thử trên một máy với phòng Meet thật, theo [các bước này](HUONG_DAN_SU_DUNG.md#thử-trước-với-một-máy). Cần deploy trước.
2. Cho phép deploy. Nên chọn lúc không có lớp.
3. Gửi lại link lớp. Mỗi em tích lại một lần, rồi làm theo trang: xoá thẻ 2.4, thả file mới.
4. Khi cả lớp đã lên 3.0: công bố bản tối thiểu 3.0.0.
5. Tạo lại Google Client Secret đã bị lộ trước đây.
