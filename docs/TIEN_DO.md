# Tiến độ

Cập nhật 02/01/2027. Ai làm tiếp thì đọc [CLAUDE.md](../CLAUDE.md) trước (quy tắc đã chốt), rồi đọc trang này.

## Đang ở đâu

| Nhánh | Là gì |
| --- | --- |
| `main` | Bản đang chạy trên Render: 3.0.0, trang tải phần mềm máy tính 0.2.1, và **bài thi trực tuyến** (deploy 30/12/2026, sửa phần đọc đề LaTeX, đáp án, cách chấm tự luận và thêm quét ảnh đề cùng ngày; 01/01/2027 làm bài trên mọi máy, cô theo dõi trực tiếp). Bản 02/01/2027 đã gộp vào đây: sửa đọc đề Văn (câu dính nhau, chú thích cuối trang, bài đọc trong PDF) và màn hình chấm bài chụp ảnh. Làm tiếp thì tạo nhánh mới từ đây |

## Bài thi trực tuyến

**Yêu cầu:** cô tải file đề lên (Word, Excel, LaTeX và càng nhiều loại càng tốt), phần mềm đọc được, học sinh làm bài ngay trên web. Máy chấm trắc nghiệm và tự luận theo đáp án cô tải lên. "Dịch file đề" hiểu theo cả hai nghĩa, đã làm cả hai: đổi mã LaTeX thành đề hiện được, và dịch Việt - Anh.

| Phần | Ở đâu |
| --- | --- |
| Đọc file: Word mới và cũ, PDF, Excel, PowerPoint, LaTeX, OpenOffice, RTF, web, Markdown, ảnh, Moodle XML, GIFT; công thức Word và MathType; hình WMF, EMF | `server/exam-read.js`, `exam-math.js`, `exam-tex.js`, `exam-pdf.js`, `exam-old.js`, `exam-quiz.js`, `exam-gdi.js` |
| Quét ảnh đề, PDF bản quét: làm sạch ảnh, tìm dòng, đọc chữ và công thức, ghép thành đề. Chạy trong trình duyệt của cô | `server/exam-scan.js`, `exam-scan-worker.js`, bộ quét ở `server/lib/quet/1/` |
| Tách câu, nhận đáp án đánh dấu, đọc file đáp án, đáp án gõ tay | `server/exam-split.js` |
| Làm bài trên điện thoại, máy khác; cô theo dõi trực tiếp; nhật ký rời trang | `server/exam-live.js`, `migrations/005_may_lam_bai.sql` (chỉ thêm) |
| Máy chủ: lưu đề, nhận bài, giờ làm, ảnh, chấm lại | `server/exam.js`, `exam-grade.js`, `migrations/004_bai_thi.sql` (chỉ thêm bảng) |
| So công thức trong đáp án với bài làm | `server/exam-formula.js` |
| Trang của cô: tải đề, soát, giao, chấm, kết quả, Excel, dịch | `server/exam-ui.js`, `exam-tool.js`, mục "Bài thi" trong `dashboard.html` |
| Trang học sinh, trang gửi ảnh bằng điện thoại | `server/exam.html`, `exam-photo.html` |
| Nối với lớp: nút Làm bài trên thanh ở Meet, trang vào lớp hỏi làm bài hay vào Meet | `server/focus.js`, `join.html`. Extension 3.0 không phải cập nhật |

**Cách làm đã chọn, đừng đổi khi chưa hỏi:**
- File đề đọc trong trình duyệt của cô, vì máy chủ miễn phí quá yếu.
- Câu tự luận máy chỉ **gợi ý** điểm, cô bấm Chốt.
- Kết quả đúng mà thiếu bước thì không trừ điểm, chỉ nhắc cô. Đổi cách chấm thì tăng `VER` trong `exam-grade.js` để bài cũ được chấm lại.
- PDF có công thức thì cắt mỗi câu thành hình để không sai. Ảnh và PDF bản quét thì quét thành chữ, luôn kèm ảnh gốc từng câu để cô so; máy không tách được câu nào thì mới giữ nguyên trang.
- Em làm bài trên máy khác thì nối bằng mã hoặc cô cho vào, không có ô nhập tên. Người chưa từng vào lớp thì chưa có tên để cô chọn.
- Quét ảnh không dùng dịch vụ ngoài: không mất phí, không gửi đề của cô đi đâu. Mô hình tự dạy thêm từ bộ PaddleOCR (giấy phép Apache 2.0), ghi công ở `server/lib/quet/1/GIAY_PHEP.txt`.

### Chữ viết tay trong ảnh bài làm: chưa làm, chờ chủ dự án chọn

Bộ quét hiện có chỉ học chữ in. Thử trên một ảnh bài làm thật (02/01/2027) thì ra toàn ký hiệu vô nghĩa. Đã tìm hiểu:

| Cách | Được | Vướng |
| --- | --- | --- |
| AI đọc ảnh của Cloudflare (Workers AI) | Miễn phí mỗi ngày một lượng, ước chừng đủ hơn trăm ảnh; đọc cả chữ lẫn công thức | Ảnh của em phải gửi ra ngoài; chưa biết đọc chữ Việt viết tay tốt tới đâu, phải thử |
| Google Cloud Vision | Miễn phí 1.000 ảnh mỗi tháng | Phải khai thẻ; ảnh gửi ra ngoài; Google ghi chữ Việt viết tay là "thử nghiệm" |
| Gemini API | | Điều khoản cấm dùng cho phần mềm mà người dưới 18 tuổi có thể vào. Không dùng |
| AI có sẵn trong Chrome | Chạy trên máy cô | Không hỗ trợ tiếng Việt, cần máy mạnh |
| VietOCR dạy thêm chữ viết tay | Chạy trên máy cô, ảnh không đi đâu, miễn phí | Chỉ đọc từng dòng chữ, không đọc công thức. Chưa thử được trên ảnh thật |
| Em gõ thêm kết quả từng ý dưới ảnh | Chắc chắn, không cần đọc ảnh | Em phải gõ thêm vài con số |

Làm cách nào gửi ảnh ra ngoài thì trang làm bài phải ghi cho em biết. Chữ máy đọc được phải hiện cạnh ảnh để cô so, không tự chốt điểm.

### Còn lại, theo thứ tự

1. Chủ dự án thử quét vài đề thật chụp bằng điện thoại. Chỗ nào máy hay đọc sai thì gửi lại ảnh đó để dạy thêm.
2. Chủ dự án thử với một đề thật của cô giáo: tải đề, soát, giao bài, làm thử, chấm. Sửa những chỗ đọc chưa đúng.
3. Bấm thử nút dịch trên Chrome hoặc Edge thật. Chrome 159 trên máy chủ dự án báo có bộ dịch Việt - Anh, lần đầu phải tải về.
4. Thử làm trọn một bài bằng điện thoại thật: nối máy, rời trang, chụp bài viết tay, nộp. Mới thử trên điện thoại giả lập và bộ máy Safari trên Linux.

### Chưa kiểm được

- Bộ dịch thật của Chrome và Edge: mới thử bằng bản giả. Cần bấm thử trên Chrome từ bản 138 hoặc Edge từ bản 148.
- Phòng Google Meet thật, camera điện thoại thật, Windows thật, Cốc Cốc.

### Chưa làm được

- Đọc chữ viết tay trong ảnh. Bảng số liệu trong ảnh: giữ thành hình. Hình vẽ bằng TikZ trong LaTeX: trang báo đúng câu để cô dán hình vào.
- Chấm tự luận bằng AI: chưa làm, vì cần khoá API riêng và phải gửi bài của học sinh ra ngoài.
- Máy không hiểu lập luận. Bài chứng minh hình học chỉ so được các quan hệ và từ khoá, cô vẫn phải đọc.

## Chờ chủ dự án

- Thử bản 3.0 trên một máy với phòng Meet thật, theo [các bước này](HUONG_DAN_SU_DUNG.md#thử-trước-với-một-máy).
- Gửi lại link lớp để mỗi em tích lại một lần. Khi cả lớp đã lên 3.0 thì công bố bản tối thiểu 3.0.0.
- Chạy thử phần mềm Windows 0.2.1 trên máy thật và gửi lại kết quả. Có kết quả rồi mới nối phần mềm với lớp học.
- Có máy Mac thật thì mới làm được bản cài cho Mac.

## Bản 3.0 (deploy 26/12/2026)

`[x]` đã làm và đã thử · `[~]` làm một phần · `[ ]` chưa làm

### Theo giai đoạn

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

### Khác với yêu cầu, và lý do

| Yêu cầu | Đã làm | Vì sao |
| --- | --- | --- |
| Vai trò phụ huynh | Không làm | Bạn đã quyết định bỏ hẳn luồng này |
| Cô duyệt học sinh | Không có bước duyệt | Bạn đã chọn học sinh tích đồng ý là đủ |
| Tên đường API | Giữ kiểu đặt tên của dự án | Yêu cầu cho phép. Có bảng đối chiếu |
| Extension chia nhiều thư mục | Để phẳng một cấp | Trình duyệt chỉ nhận ZIP kéo thả khi các file nằm ngay ở gốc |
| Bảng `installation_policies` riêng | Gộp vào `extension_devices`; thêm bảng `class_students` | Mỗi máy chỉ có một tình trạng cài đặt. Một em cần thuộc được nhiều lớp |
| WebSocket | SSE và HTTP | Đang chạy tốt, yêu cầu cho phép giữ |

### Nghiệm thu (Phần 28)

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
- [x] Dữ liệu cũ được bảo toàn: đã diễn tập trên database thử, database thật đã nâng khi deploy ngày 26/12/2026
- [x] Extension được đóng gói
- [x] Có tài liệu cài đặt
- [x] Có tài liệu cập nhật phiên bản
- [~] Dùng được trên nhiều trình duyệt (yêu cầu thêm): Chrome và Brave đã chạy thật; Cốc Cốc, Edge, Opera cùng nhân nhưng chưa chạy thật
- [x] Cài không cần giải nén (yêu cầu thêm)
- [x] Có báo cáo kiểm thử
- [x] Build thành công
