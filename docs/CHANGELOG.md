# Thay đổi

## Điểm gợi ý câu tự luận sát hơn khi em tính sai (02/01/2027)

Áp dụng cho cả bài gõ chữ và bài chụp ảnh. Bài cũ được tính lại điểm gợi ý, điểm cô đã chốt giữ nguyên.

### Sửa
- **Câu trả lời bị coi là bước phụ.** Đáp án ghi "Số bạn đạt chỉ tiêu là: 6+5 = 11 (học sinh)" thì 11 là câu trả lời, trước đây máy chỉ chia cho 0,06 điểm. Giờ ý nào nêu tên rồi ra một con số, mà số đó không dùng lại ở phía sau, thì tính như một kết quả.
- **Kết quả viết xuống dòng dưới bị bỏ qua.** Em ghi "18/50 · 100%" rồi xuống dòng "= 38%" thì trước đây máy thấy phép tính có giá trị đúng nên cho đủ điểm.
- **Con số đúng nằm tình cờ ở chỗ khác.** Em ghi "18 : 50 = 38%", câu sau có "36 bạn" thì trước đây máy tưởng em có ghi 36%.

## AI không sửa hộ số em tính sai; trang theo dõi tự nối lại (02/01/2027)

### Sửa
- **AI chép số đúng thay cho số em viết sai.** Thử thật: em ghi "= 38%", AI thấy cả phép tính thì tự tính rồi chép thành "= 36%" và cho đủ điểm. Giờ máy cắt riêng phần sau mỗi dấu bằng cho AI đọc thêm một lần. Hai lần ra hai số khác nhau thì máy lấy số đọc riêng, và hiện đúng mẩu ảnh đó ở ô **Cô nhìn kỹ chỗ này**.
- AI nói "đủ" mà số đọc riêng khác đáp án thì ý đó ghi "cô xem ảnh" và không được gợi ý trọn điểm.
- Máy soát được mấy kết quả thì nói mấy. Không soát được thì có dòng nhắc cô nhìn kỹ.
- **Em tính sai một bước mà máy vẫn gợi ý trọn điểm** (bài gõ chữ cũng bị). Đáp án "N = 50, 6+5 = 11", em ghi "N = 50, 6+5 = 13" thì trước đây máy coi là thiếu bước nên không trừ. Giờ ghi phép tính đó mà ra số khác thì ý đó không được trọn điểm; chỉ không ghi bước thì vẫn không trừ. Bài cũ được tính lại điểm gợi ý, điểm cô đã chốt giữ nguyên.
- **Trang của cô không tự nối lại sau khi máy chủ khởi động lại.** Trang ghi "Mất kết nối, đang nối lại…" mãi, danh sách em đứng yên tới khi cô tải lại trang. Giờ tự nối lại được.

### Đổi
- Nút **Đọc lại kỹ hơn** đổi tên thành **Đọc lại bằng AI khác**: thử thật thì loại AI kia không đọc kỹ hơn, chỉ là một loại khác để so.

## AI đọc ảnh bài viết tay (02/01/2027)

Tắt sẵn. Chỉ bật khi chủ dự án dán khoá Cloudflare vào Render, xem [DEPLOYMENT](DEPLOYMENT.md#bật-ai-đọc-ảnh-bài-viết-tay).

### Thêm
- Màn hình chấm có nút **AI đọc ảnh**: AI chép chữ viết tay trong ảnh ra thành chữ và công thức, rồi so từng ý với đáp án. Mỗi ý ghi đủ, một phần, sai hay chưa thấy, kèm lí do. Điểm chỉ là gợi ý, cô vẫn bấm **Chốt**.
- Chữ AI chép hiện ngay cạnh ảnh để cô so. Hai cách so nói ngược nhau thì có dòng nhắc cô xem lại ảnh.
- AI gợi ý một lời nhận xét, cô bấm một nút để đưa vào ô nhận xét rồi sửa. Cô không bấm thì em không thấy.
- Mục Kết quả có nút **AI đọc hết** cho cả lớp: chạy lần lượt từng câu, có thanh tiến độ, có nút Dừng, cô mở bài khác để chấm thì vẫn chạy tiếp.
- **Đọc lại kỹ hơn** dùng loại AI mạnh hơn, tốn nhiều lượt hơn.
- Trang làm bài và trang chụp bằng điện thoại báo cho em biết ảnh được AI đọc. Ảnh gửi trước khi có dòng báo này thì trang hỏi cô đã báo em chưa rồi mới đọc.

### Đổi
- Màn hình chấm: phần so với đáp án đứng yên bên cạnh khi cô cuộn xem ảnh dài.
- Bảng kết quả: bài chỉ có ảnh mà chưa đọc thì ghi "bài chụp ảnh", không ghi "gợi ý 0" nữa.

Đã thử trên một ảnh bài làm thật: con số và công thức đúng hết, sai vài chữ. Chưa thử bài làm sai, nên cô vẫn phải nhìn ảnh rồi mới chốt.

## Đọc đề Văn, chấm bài chụp ảnh (02/01/2027)

### Sửa
- Câu gõ nối ngay sau câu trước thì bị dính vào câu trước. Ví dụ trong file LaTeX, "Câu 4 (1,0 điểm)" nằm liền sau câu 3 mà không chừa dòng trống. Nay tách đúng, kể cả tên phần như "II. VIẾT" và câu trắc nghiệm viết liền trên một dòng. Chỗ chỉ nhắc tới câu khác như "xem Câu 4" thì không bị cắt.
- Lời chú thích cuối trang bị mất, chỉ còn lại số nhỏ như "rạ¹". Nay lời chú thích nằm ngay dưới đoạn có số đó. Áp dụng cho LaTeX, Word mới và cũ, RTF, OpenOffice, và cả lời cô gõ tay sau chữ HẾT.
- File không có lời chú thích cho số nhỏ thì mục Sửa đề nhắc cô.
- Đề PDF có bài đọc nằm ngay dưới tên phần thì bị mất cả bài đọc. Nay giữ đủ.
- Bài chụp ảnh: máy không đọc được mà vẫn điền sẵn số 0 vào ô điểm, cô bấm Chốt ngay là em bị 0. Nay ô điểm để trống, chưa nhập thì không chốt.

### Đổi
- Màn hình chấm: ảnh bài làm hiện to, đủ cả ảnh, nằm cạnh đáp án. Trước đây chỉ là hình nhỏ bị cắt bớt. Câu nhắc nói rõ là máy chưa đọc được chữ viết tay.

## Làm bài thi trên mọi máy, cô vẫn theo dõi được (01/01/2027)

### Thêm
- Em của lớp làm bài được trên điện thoại, máy khác, trình duyệt khác. Máy mới nối một lần: quét mã hoặc gõ 6 số lấy từ máy vẫn dùng vào lớp, hoặc bấm **Xin cô cho vào** để cô chọn tên rồi cho vào.
- Cô theo dõi trực tiếp ở mục Kết quả: em đang ở trang, đang rời trang bao lâu, mất kết nối, đang ở câu mấy, dùng máy gì. Danh sách lớp cũng ghi em nào đang làm bài.
- **Nhật ký làm bài** của từng em: từng lần rời trang, tắt trang, đổi máy. Xuất Excel có thêm cột Máy làm bài.
- Đang làm dở thì chuyển sang máy khác được, bài mang theo đủ. Mỗi lúc chỉ một máy (và một tab) làm bài, nên hai nơi không ghi đè bài của nhau.
- Hai em dùng chung một máy: trang hỏi là em nào.

### Sửa
- Em tắt hẳn trang rồi mở lại thì trước đây không bị tính là rời trang. Nay tính đủ cả lúc trang bị tắt.
- Link bài thi có chữ ký riêng, không mở được trang vào lớp nữa. Trước đây người ngoài có link bài thi là tự vào lớp được.
- Cô bấm **Thêm 5 phút** hay **Đóng bài** mà em đang không gõ gì thì trang của em không biết. Nay biết trong vòng 10 giây.
- Trên điện thoại: thanh trên cùng gọn lại, bảng số câu thu được, nút chụp ảnh mở thẳng máy ảnh, màn hình được giữ sáng lúc làm bài (tự tắt màn hình sẽ bị tính nhầm là rời trang).
- iPhone từ chối cách mở ảnh thường dùng thì ảnh bài viết tay vẫn gửi được.

## Chữ có dấu bị vỡ khi lưu đề (01/01/2027)

### Sửa
- Đề tải lên đôi khi có một chữ hiện thành "��", ví dụ "Vườn" thành "V��ờn". Nguyên nhân: đề dài tới máy chủ thành nhiều gói, gói cắt trúng giữa một chữ có dấu thì máy chủ ghép sai. Lỗi ở chỗ nhận tin chung nên bài tự luận dài của học sinh cũng có thể bị. Nay ghép đủ gói rồi mới đổi ra chữ.
- Đề đã lưu từ trước mà có chữ vỡ thì mục Sửa đề chỉ đúng câu, đúng đoạn để cô gõ lại.

## Quét ảnh đề Hoá, Lý, Sinh (30/12/2026)

### Sửa
- Công thức hoá học trong ảnh bị đọc sai mà không báo: "CH₃COOH" thành "CH,COOH", "C₆H₁₂O₆" thành "CHO". Nay từ nào có số nhỏ dính vào thì để bộ đọc công thức lo.
- "3,00.10⁸" bị đọc thành "3,00.108", "2π cm" thành "2u cm", "4π rad/s" mất chữ π, "20 Ω" thành "20 O", "5 μF" thành "5 uF".
- Máy so công thức đọc ra với hình trên ảnh: thấy số mũ, chỉ số hay dấu trừ nhỏ mà kết quả không có thì đọc lại, vẫn lệch thì giữ hình cắt từ ảnh chứ không hiện sai.
- Số kèm đơn vị như "9 s", "0,2 kg", "200 cm³" hiện bằng chữ, ít bị giữ thành hình hơn.
- Chữ thừa do ảnh nhoè ("12rcm") được bỏ khi chính máy cũng phân vân.

## Quét ảnh đề trên iPhone (30/12/2026)

### Sửa
- Tải ảnh đề bằng iPhone bị báo "Trình duyệt không đọc được loại ảnh này" dù ảnh bình thường. Nay cách mở ảnh thường dùng mà hỏng thì trang mở bằng cách khác. iPhone đưa ảnh HEIC cũng mở được, vì Safari tự đọc được loại này.
- Trên điện thoại, bộ quét chỉ dùng một thợ đọc và xin 1 GB bộ nhớ thay vì 4 GB, đọc xong thì trả lại ngay. Màn hình được giữ sáng trong lúc quét.
- Ảnh được mở thử trước khi tải bộ quét 26 MB, hỏng thì báo ngay. Lời báo nói rõ vì sao và có mã lỗi để dễ tìm chỗ sửa.
- Trang bị điện thoại tải lại giữa chừng thì lần mở sau có lời giải thích.
- Dòng "Câu I (2,0 điểm)" bị dấu đỏ đè lên làm mất trọn câu 1 mà không báo gì. Nay máy tìm lại chỗ câu bắt đầu, đặt đúng số và nhắc cô xem lại câu đó.
- Trên điện thoại, nút Hỗ trợ không còn đè lên lời báo.

## Quét ảnh đề: đọc đúng chỉ số dưới (30/12/2026)

### Sửa
- "x₁ và x₂" trong ảnh chụp bằng điện thoại bị đọc thành "x, và x," mà trang không báo gì. Nay chữ có chỉ số nhỏ bên dưới luôn để bộ đọc công thức lo.
- "đường tròn", "giá trị" bị nhoè ở chữ "tr" hay thành "đường ườn", "giá ưị". Nay máy nhìn từ đứng cạnh để sửa lại.
- Chữ mảnh bị chữ bên cạnh lấn mất ("Giả định rằng" thành "Giả định ằng") được tìm lại.

## Quét ảnh đề thành câu hỏi (30/12/2026)

### Mới
- **Tải ảnh đề lên là ra từng câu.** Trước đây ảnh chỉ được giữ nguyên trang kèm phiếu trả lời. Nay máy đọc chữ tiếng Việt, đọc công thức, cắt hình vẽ, rồi tách câu, chia ý, lấy số điểm ghi trong đề và thời gian làm bài.
- Đọc được ảnh chụp bằng điện thoại: có bóng tối, chụp trên mặt bàn, hơi nghiêng, giấy cong, xoay ngang hoặc lộn ngược. Dấu đỏ của trường đè lên chữ được lọc bỏ.
- **PDF bản quét** và nhiều ảnh cùng lúc cũng được đọc như vậy. Ảnh đáp án dùng được ở mục Đáp án.
- Đề Tiếng Anh giữ được phần gạch chân và chỗ trống `______`; phương án gạch chân sẵn trong ảnh được hiểu là đáp án.
- Dưới mỗi câu quét được có **Ảnh gốc** để cô so. Chữ nào máy đọc chưa chắc thì trang ghi rõ. Công thức nào máy không đọc nổi thì giữ thành hình, không đoán bừa.
- Đề Word có hai chỗ gạch chân rời nhau không còn bị nối thành một.
- Cột bên phải có nút **Giữ nguyên cả trang** nếu cô thích cách cũ, và **Quét thành chữ và công thức** để quay lại.

### Cách chạy
- Việc quét chạy ngay trong trình duyệt của cô: không mất phí, không cần khoá, ảnh đề không gửi đi đâu, kể cả máy chủ của mình.
- Lần đầu trình duyệt tải bộ quét về máy (khoảng 26 MB), các lần sau dùng lại. Máy chủ chỉ phát file.

### Chưa làm được
- Chữ viết tay. Bảng số liệu và hình vẽ được giữ thành hình. Ảnh quá mờ thì vẫn giữ nguyên trang như trước.

## Chấm tự luận: so công thức theo nghĩa (30/12/2026)

### Sửa
- **Làm đúng mà bị trừ điểm.** Đáp án viết `\dfrac52`, em gõ `5/2`, máy lấy chữ "dfrac52" làm từ khoá nên báo thiếu. Nay máy đọc công thức rồi so giá trị: `\dfrac52`, `\frac{5}{2}`, `5/2`, `2,5` là một; `\in` và ∈, `\mathbb N` và ℕ, dấu − và - cũng vậy.
- **Làm sai mà vẫn được điểm.** Trước đây dấu âm bị bỏ qua, nên `x = 5/2` thay cho `x = -5/2`, `x > 6` thay cho `x < 6`, cặp `(1;3)` thay cho `(3;1)` vẫn được 0,75 trên 1.
- Dòng **Chưa thấy** hiện công thức đã dựng, không còn mã LaTeX.
- Câu **trả lời ngắn** có đáp án viết LaTeX cũng bị lỗi này, đã sửa cùng cách.
- Đáp án viết một dòng `a) … b) … c) …` được tách thành từng ý. Dấu trừ đầu dòng `-5/2` không bị coi là gạch đầu dòng.

### Đổi
- Kết quả đúng mà em không ghi bước trung gian thì không trừ điểm; trang chấm ghi thêm **Em không ghi bước** để cô quyết định. Nếu cô ghi điểm riêng cho bước đó trong thang điểm thì vẫn trừ.
- Làm cách khác mà đúng vẫn được điểm: đặt ẩn tên khác, lập phương trình kiểu khác nhưng nghiệm thoả mãn.
- Chép lại đề, hoặc dừng ở biểu thức chưa rút gọn, thì chưa có điểm kết quả.
- Đáp án không ghi thang điểm: ý có kết quả nặng hơn câu dẫn.

### Bài đã chấm
- Bài cũ được tính lại điểm gợi ý khi máy chủ khởi động hoặc khi cô mở kết quả. Điểm cô đã chốt giữ nguyên. Bài cô đã chốt đủ mọi câu thì để yên cả bài.

## Đọc đề LaTeX và đáp án chắc hơn (30/12/2026)

### Sửa
- **Đề LaTeX tự đặt lệnh đánh số câu** (`\newcounter`, `\thecau`…) bị mất số câu, nên phần mềm lấy lời giải ở cuối file làm đề. Nay đếm đúng như LaTeX.
- **Không bao giờ lấy lời giải làm đề.** Phần đề không tách được câu thì phần mềm báo, không tự dùng phần đáp án. Tải nhầm file đáp án làm đề cũng được nhắc.
- Bảng đáp án dọc `Câu | Đáp án` bị hiểu nhầm thành Đúng/Sai (cả file Word).
- Đề có dòng `Đáp án:` để trống dưới mỗi câu bị mất các câu phía sau.
- Đáp án là công thức nằm trong bảng bị mất. Hình trong file đáp án không hiện.
- Bài "Tính: a) b) c) d)" không còn bị đoán là câu đúng sai.

### Mới
- LaTeX: môi trường và danh sách tự đặt, số câu nối tiếp, tự chia cột phương án, công tắc hiện lời giải, phương án tô màu, đề và đáp án là hai file `.tex`.
- Phần "II. LÀM VĂN" không ghi số câu thành một câu tự luận. Bảng hướng dẫn chấm nằm ngay trong file đề được ghép vào từng câu.
- Tiếng Anh: tên phần `I. Choose the best answer`, phương án chữ thường `a. b. c. d.`, câu True/False từng câu một.
- Phương án viết `(A) (B) (C) (D)`; đáp án ghi `(Đáp án: B)` ngay sau câu, hoặc ghi cùng dòng với tên phần.

## Bài thi trực tuyến (30/12/2026)

### Mới
- Mục **Bài thi** trong mỗi lớp. Cô tải file đề lên, phần mềm tách thành từng câu để học sinh làm trên web.
- **Đọc được:** Word (.docx, .doc), PDF, Excel (.xlsx, .xls, .csv), PowerPoint, LaTeX (.tex, hoặc .zip kèm hình), OpenOffice, RTF, trang web, Markdown, chữ thuần, ảnh chụp đề, Moodle XML, GIFT. Công thức Word, MathType và LaTeX hiện đúng dạng toán. Hình WMF, EMF vẽ lại được.
- **Bốn loại câu:** chọn một đáp án, đúng sai bốn ý (chấm như Bộ GD hoặc chia đều), trả lời ngắn, tự luận.
- **Đáp án** lấy từ chỗ đánh dấu trong đề (gạch chân, tô màu, in đậm), từ lời giải ghi dưới câu, từ file đáp án tải riêng, hoặc cô gõ nhanh `1A 2B 3C`. File nhiều mã đề thì chọn mã.
- **Chấm:** ba loại đầu máy chấm ngay. Tự luận máy so từng ý với đáp án rồi gợi ý điểm, cô là người chốt.
- **Dịch đề** Việt sang Anh hoặc ngược lại bằng bộ dịch có sẵn trong Chrome, Edge. Công thức giữ nguyên, trả lại được bản cũ.
- Em đang trong Meet thấy nút **Làm bài** ngay trên thanh Lớp học. Không cần cập nhật extension.
- Bài tự lưu, mất mạng vẫn làm tiếp, hết giờ tự nộp. Bài viết tay thì chụp bằng điện thoại qua mã QR.
- Kết quả theo từng em, theo từng câu; chấp nhận thêm câu trả lời và chấm lại cả lớp; xuất Excel.

### Đổi
- Mở link lớp khi cô đang giao bài: trang hỏi em làm bài hay vào Meet.

## Phần mềm máy tính 0.2.1 (26/12/2026) · bản thử

- Trang `/phan-mem` để tải file cài cho Windows. Chưa gắn vào trang vào lớp, vì phần mềm chưa nối với lớp học.
- Phần mềm tự hỏi trang web khi mở lên và 4 giờ một lần. Có bản mới thì báo trong cửa sổ và cạnh đồng hồ, bấm Cập nhật là thay xong, mã gỡ giữ nguyên.
- Bản cập nhật phải có chữ ký đúng mới được cài.

## 3.0.0 (deploy 26/12/2026)

### Mới
- **Chế độ tập trung.** Cô bật cho cả lớp hoặc từng em. Extension giữ em ở phòng Meet, đóng tab và cửa sổ trống vừa mở, chặn trang ngoài danh sách. Tab em mở từ trước không bị đóng.
- **Website được phép.** Có sẵn Google Drive, Docs, Sheets, Forms, Classroom, YouTube; thêm trang khác bằng tay; cho cả lớp hoặc một em; đặt số phút.
- **Nghỉ giải lao và xin rời lớp.** Em xin ngay trên thanh ở Meet, cô trả lời một cú bấm.
- **Thoát khẩn cấp** thay cho "Dừng ngay": gỡ mọi giới hạn trước, báo cô sau, chạy cả khi mất mạng.
- **Quản lý phiên bản extension** cho admin: công bố, bản tối thiểu, bắt buộc, hẹn giờ, khôi phục, thống kê.
- **Quản lý quyền gỡ**: em xin, cô duyệt từ xa hoặc đưa mã 6 số dùng một lần. Tách hẳn khỏi buổi học.
- **Nhật ký** thao tác của cô và admin, lưu trong database.
- **Lớp có cô phụ trách.** Lớp cũ chưa gán ai vẫn dùng chung như trước.
- Trang vào lớp mới: nhận biết extension, phiên bản, hướng dẫn cập nhật, cho em đọc giới hạn trước khi đồng ý.
- Hộp chọn màn hình của trình duyệt tự hiện khi vào lớp, em không phải bấm "Chia sẻ" trên thanh.
- **Cài bằng kéo thả.** Em thả file vừa tải vào trang tiện ích là xong, không giải nén. Lần sau thả bản mới vào là thay bản cũ, không mất gì. Cài xong trình duyệt tự đưa em về trang lớp.
- **Dùng được trên Chrome, Cốc Cốc, Edge, Brave, Opera.** Trang vào lớp nhận ra trình duyệt và chỉ đúng cách cài. Firefox, Safari, điện thoại hay trình duyệt quá cũ thì trang chỉ em đổi sang thứ dùng được.

### Đổi
- Đồng ý tách thành ba mục riêng: giám sát, chụp màn hình, chế độ tập trung. **Mỗi em phải tích lại một lần.**
- Buổi học có thời lượng, mặc định 4 giờ, tự đóng khi hết giờ.
- Máy chủ khởi động lại giữa buổi không mất số liệu.
- Giới hạn đăng ký tính theo lớp, không theo địa chỉ mạng, để cả lớp ngồi chung một mạng vẫn vào được.
- Extension thêm hai quyền: `tabs` và `declarativeNetRequest`.
- Từ 2.x lên 3.0 phải xoá thẻ cũ một lần rồi mới thả file mới. Em tích đồng ý trước khi xoá thì trang nối lại đúng em cũ, không bắt tích lại.

### Sửa
- Buổi quá giờ không tự đóng nếu máy chủ vừa khởi động lại.
- Trang của cô tràn ngang trên máy tính bảng.
- Lệnh gửi từ trang web khác bằng cookie của cô bị chặn.

## 2.4.0
- Bỏ bước cô duyệt và luồng phụ huynh: học sinh đồng ý là được ghi nhận.
- Tên học sinh lấy từ Meet, bỏ ô nhập tay.

## Trước đó
- 2.3: nhiều lớp, mỗi lớp một phòng Meet. Chế độ bảo trì. Phân quyền admin, người quản lý, cô giáo.
- 2.0: đồng ý điện tử có bằng chứng, chụp màn hình khi rời Meet.
