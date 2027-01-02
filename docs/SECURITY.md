# Bảo mật và quyền riêng tư

## Học sinh được bảo vệ thế nào

- Ba mục đồng ý **tách riêng**: giám sát, chụp màn hình, chế độ tập trung. Em từ chối hoặc rút lại từng mục được, có hiệu lực ngay.
- Trong giờ học luôn có thanh trạng thái trên Meet, chữ REC ở biểu tượng, và thông báo mỗi lần bị chụp. Extension không ẩn mình.
- **Thoát khẩn cấp** luôn có, chạy cả khi mất mạng: gỡ giới hạn trên máy trước, báo cô sau. Cô không kéo em vào lại được, chỉ em tự quay lại.
- Chỉ hoạt động khi cô đang mở buổi. Hết buổi extension không gửi gì về máy chủ (đã kiểm tra bằng cách đếm yêu cầu mạng).
- Địa chỉ trang em mở được so ngay trên máy, **không gửi đi, không lưu**. Không ghi phím gõ, mật khẩu, nội dung biểu mẫu, âm thanh.
- Tab em mở từ trước không bị đóng, không bị chuyển trang.

## Không bao giờ nhốt em trong trình duyệt

| Tình huống | Điều xảy ra |
| --- | --- |
| Cô tắt, cô kết thúc buổi, em rút đồng ý | Gỡ ngay |
| Hết giờ buổi học (tối đa 4 giờ) | Tự gỡ theo giờ lưu trên máy em, không cần máy chủ |
| Mất kết nối máy chủ 3 phút | Tự gỡ |
| Đóng trình duyệt | Mở lại là sạch. Brave tự mở lại tab cũ, nên còn buổi học và còn phòng Meet thì nối tiếp ngay |
| Nền extension bị Chrome tắt | Chuông 30 giây vẫn kiểm tra hạn |

## Phía máy chủ

- Quyền với lớp kiểm tra ở một chỗ cho mọi đường. Cô khác gọi thẳng API cũng bị từ chối.
- Mã gỡ 6 chữ số: sinh bằng `crypto.randomInt`, dùng một lần, gắn đúng em và đúng máy, mặc định 10 phút, sai 5 lần là khoá, chỉ lưu dạng băm có khoá (HMAC).
- Mã đăng nhập của học sinh, khoá khôi phục, mã kích hoạt: chỉ lưu dạng băm.
- Khoá khôi phục giúp em cài lại extension trên cùng trình duyệt mà vẫn là em cũ. Khoá 192 bit, nằm trong bộ nhớ của trang lớp trên máy em, dùng một lần rồi đổi. Nối lại chỉ dùng lần đồng ý **còn hiệu lực** của em và không ghi thêm lần nào. Em đã rút đồng ý, điều khoản đã đổi, quá hạn, hoặc cô đã xoá em thì phải đồng ý lại từ đầu. Máy dùng chung một trình duyệt thì hai em cũng dùng chung khoá này, giống như dùng chung extension.
- Chống gửi lại: giấy phép chụp dùng một lần, sự kiện có mã riêng, nhịp tim có số thứ tự.
- Giới hạn tần suất theo em, theo lớp, theo địa chỉ mạng (chỉ đếm lần sai).
- Cookie HttpOnly, SameSite=Strict; lệnh từ trang khác bị chặn; đường của cô không mở CORS.
- Không tin số liệu máy em tự khai: kẹp thời gian, lọc loại sự kiện, giới hạn số lượng.
- Extension không chứa mật khẩu hay khoá bí mật, không tải mã từ xa.

## Bài thi

- Đáp án, lời giải, thang điểm nằm ở cột riêng trong database. Máy chủ chỉ gửi cho học sinh khi cô chọn cho xem **và** bài đã đóng. Trang làm bài không chứa đáp án dưới bất kỳ dạng nào.
- Giờ làm tính theo máy chủ. Em chỉnh đồng hồ máy cũng không thêm được giờ.
- Em chỉ làm được bài của lớp mình, mỗi bài một lần, trừ khi cô cho làm lại.
- Trang ghi từng lần em rời trang làm bài, câu đang xem, loại máy và lần đổi máy. Em được báo trước khi bấm Bắt đầu, và trong lúc làm luôn thấy dòng **Cô theo dõi**. Không chụp màn hình, không ghi phím.
- Máy nối thêm có khoá riêng, máy chủ chỉ lưu mã băm. Khoá này chỉ dùng cho bài thi, không vào lớp và không điều khiển extension được. Cô xoá em khỏi lớp thì khoá hết tác dụng. Không dùng 200 ngày thì tự xoá.
- Mã nối máy: 6 số, sống 10 phút, dùng một lần. Gõ sai 30 lần từ một mạng hoặc 80 lần trong một lớp thì phải đợi 10 phút.
- Link bài thi không mở được trang vào lớp. Người lạ có link thì chỉ xin được, cô không chọn tên thì không vào được. Link lớp thì khác: ai có link lớp vẫn tự vào lớp được, vì đã chốt là không cần cô duyệt.
- Nội dung đề và bài làm hiện bằng chữ thuần, không chạy mã lạ dù file đề có cài sẵn.
- File đề đọc trong trình duyệt của cô, không gửi cho dịch vụ nào khác. Bộ dịch là của Chrome, Edge, chạy trên máy cô.
- Mã QR gửi ảnh sống 20 phút và chỉ gửi được vào đúng một câu của đúng một em.
- **AI đọc ảnh bài viết tay** (chỉ khi đã bật): cô bấm thì ảnh bài làm của em được gửi cho AI của Cloudflare để chép thành chữ, kèm các mẩu cắt từ chính ảnh đó để đọc lại kết quả; rồi chữ đó, đề và đáp án được gửi thêm một lần để so. Phần mềm không gửi tên em, lớp hay trường; nhưng em viết tên trong ảnh thì AI thấy. Trang làm bài báo cho em biết trước khi gửi ảnh, em không muốn thì gõ bài. Theo tài liệu của Cloudflare, họ không dùng nội dung này để dạy AI.
- Khoá Cloudflare chỉ nằm trong biến môi trường của Render. Không hiện ra trang, không ghi vào nhật ký. Nhật ký máy chủ chỉ ghi mã lỗi, không ghi bài làm.
- Chữ trong ảnh không điều khiển được AI chấm: AI được dặn coi đó là bài làm, kết quả chỉ là gợi ý, và cách so công thức sẵn có được dùng để đối chiếu.

## Thời hạn lưu

| Dữ liệu | Giữ |
| --- | --- |
| Ảnh chụp, nhật ký chụp, sự kiện tập trung | 7 ngày |
| Số liệu từng buổi, yêu cầu nghỉ | 30 ngày |
| Mã gỡ (dạng băm) | 30 ngày sau khi hết hạn |
| Nhật ký cập nhật | 90 ngày |
| Nhật ký thao tác, yêu cầu gỡ đã xử lý | 180 ngày |
| Đề thi, bài làm, điểm | Tới khi cô xoá bài. Lớp bị xoá hoặc em bị xoá khỏi danh sách thì tự xoá sau 30 ngày |
| Ảnh bài viết tay | 30 ngày |
| Chữ AI chép từ ảnh, nhận xét của AI | Cùng bài làm |
| Máy nối thêm để làm bài | 200 ngày kể từ lần dùng cuối |
| Bằng chứng đồng ý | Giữ, chỉ ghi thêm, có chuỗi băm chống sửa |

Em rút mục giám sát: xoá ngay ảnh, ảnh đại diện và sự kiện của em.

## Điều phần mềm không làm được

- Chrome không cho chặn hẳn Ctrl+T, Ctrl+N, Alt+Tab, Windows+D, Task Manager, ứng dụng khác, trình duyệt khác hay cửa sổ ẩn danh. Phần mềm phát hiện, phản ứng và báo cô.
- Khi cửa sổ Meet mất tiêu điểm, phần mềm chỉ biết "em rời cửa sổ", không biết em dùng gì.
- Trên máy cá nhân, em luôn gỡ hoặc tắt extension được.
- ID và phiên bản do máy em tự khai, không chứng minh extension chưa bị sửa.
- Chrome bắt buộc em tự chọn màn hình để chia sẻ mỗi buổi. Phần mềm mở sẵn hộp chọn, không bỏ qua được.

## Việc cần làm định kỳ

- Lộ khoá nào thì tạo lại khoá đó, không chỉ xoá chỗ bị lộ.
- `CONSENT_SECRET` giữ cố định. Đổi là link lớp cũ hỏng, mã gỡ chưa dùng hỏng và bằng chứng cũ báo không khớp.
- Sao lưu database trước mỗi lần deploy.
