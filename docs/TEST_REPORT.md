# Báo cáo kiểm thử 3.0

Ngày 25/12/2026. Môi trường: Linux, Chrome for Testing 159, Brave 1.102.72 (nhân Chromium 160), Node 22, PostgreSQL 16.

## Điểm gợi ý khi em tính sai (02/01/2027)

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, đọc đề, chấm, quét ảnh (`test:unit`), thêm 2 bài | 75/75 |
| Bài thi API, nối máy, AI đọc ảnh (`exam`, `exam-live`, `exam-ai`) | 44/44 |
| Bài thi, AI đọc ảnh trên trình duyệt (`exam-ui`, `exam-ai-ui`) | 26/26 |
| Nâng cấp từ bản cũ (`upgrade`) | 6/6 |

Làm thêm bằng tay:
- **1.236 lời giải** trong 142 file đề mẫu, chấm bằng cách cũ và cách mới. Chép đúng lời giải thì vẫn đủ điểm như cũ (1.236/1.236 với LaTeX, 1.230/1.236 khi gõ thẳng). Chép đề, chép lời giải câu khác, đổi số: gần như không đổi.
- Các câu Toán 9, Lý, Hoá đã dựng từ trước: không câu nào đổi điểm.
- Dựng lại đúng hai câu của lần thử AI thật: câu 1 từ 0,75 xuống 0,5; câu 2 giữ 0,25, hết chỗ cho nhầm điểm.

## Đọc riêng từng kết quả; trang của cô tự nối lại (02/01/2027)

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, đọc đề, chấm, quét ảnh (`test:unit`), thêm 3 bài | 73/73 |
| AI đọc ảnh, API (`exam-ai`), thêm 1 bài | 14/14 |
| AI đọc ảnh trên trình duyệt (`exam-ai-ui`), thêm 2 bài | 7/7 |
| Trang của cô, trang vào lớp (`ui`, `browser`), thêm 1 bài | 28/28 |
| Bài thi API, nối máy (`exam`, `exam-live`) | 30/30 |
| Bài thi trên trình duyệt (`exam-ui`) | 19/19 |
| Tài khoản, đồng ý, tập trung, nâng cấp | 75/75 |
| Extension thật trong Meet giả lập, phần bài thi (`e2e-thi`) | 3/3 |

Làm thêm bằng tay:
- **Tìm kết quả viết tay trong ảnh**: ảnh bài làm thật ở 6 cảnh (nguyên bản, nén, nghiêng 4° và ngược 5°, tối nửa trang, thu nhỏ) đều tìm đủ 3/3. 120 trang giả chữ viết tay trên giấy trắng, giấy kẻ, ô li: 1.040/1.042, không cắt nhầm chỗ nào.
- **Đối chiếu hai lần đọc**: giả lập 20.000 bài, 110.000 kết quả, có mẩu cắt sót và cắt thừa. Số bị AI sửa hộ thì bắt được 95%, báo oan dưới 0,2%.
- Cố ý phá 4 chỗ (trang chỉ có một hai kết quả, đưa cả phép tính đi, im lặng khi không cắt được, tin số AI chép cả dòng): lần nào bài thử cũng báo hỏng.
- Bài thử "máy chủ trả lời lỗi 503 lúc khởi động lại" chạy trên trang cũ thì trượt, trên trang mới thì đạt. Lỗi này gặp thật trên trang đang chạy.

**Thử với AI thật** sau khi deploy: ảnh có hai số sai thì bắt được cả hai; trang chữ viết tay giả có 10 phép tính thì kết luận đúng cả 10, không báo oan. Chi tiết ở [TIEN_DO](TIEN_DO.md).

## AI đọc ảnh bài viết tay (02/01/2027)

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, đọc đề, chấm, quét ảnh (`test:unit`), thêm 1 bài | 70/70 |
| AI đọc ảnh, API (`exam-ai`), **mới** | 13/13 |
| AI đọc ảnh trên trình duyệt (`exam-ai-ui`), **mới** | 5/5 |
| Bài thi API, nối máy (`exam`, `exam-live`) | 30/30 |
| Bài thi trên trình duyệt (`exam-ui`) | 19/19 |
| Tài khoản, đồng ý, tập trung, nâng cấp | 75/75 |
| Trang của cô, trang vào lớp (`ui`, `browser`) | 27/27 |
| Extension thật trong Meet giả lập, phần bài thi (`e2e-thi`) | 3/3 |

Làm thêm bằng tay:
- Cắt dải trên một ảnh bài làm thật, để thẳng, nghiêng 4° và nghiêng ngược 3°: không chữ nào bị xẻ đôi.
- Cố ý phá 4 chỗ (đưa đáp án vào lúc đọc ảnh, bỏ bước hỏi cô về ảnh cũ, để lọt nhận xét của AI sang trang của em, dùng nhận xét cũ khi đáp án đã đổi): lần nào bài thử cũng báo hỏng.

**Thử với AI thật** trên trang thật, sau khi bật: một ảnh bài làm Toán 9, đi trọn vòng từ lúc em nộp tới lúc có điểm gợi ý. Con số và công thức đúng hết, sai vài chữ, điểm gợi ý khớp điểm chấm tay. Ảnh thứ hai có hai số sai thì AI chỉ bắt được một, xem mục trên và [TIEN_DO](TIEN_DO.md). Chưa thử chữ xấu, ảnh mờ, ảnh xoay ngang, môn Văn.

## Đọc đề Văn, chấm bài chụp ảnh (02/01/2027)

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, đọc đề, chấm, quét ảnh (`test:unit`), thêm 3 bài | 69/69 |
| Bài thi trên trình duyệt (`exam-ui`), thêm 1 bài | 19/19 |
| Bài thi API, nối máy (`exam`, `exam-live`) | 30/30 |
| Tài khoản, đồng ý, tập trung, nâng cấp | 75/75 |
| Trang của cô, trang vào lớp (`ui`, `browser`) | 27/27 |
| Extension thật trong Meet giả lập, phần bài thi (`e2e-thi`) | 3/3 |

Làm thêm bằng tay:
- **255 file đề mẫu** (LaTeX, Word, Excel…, 3.125 câu) đọc trước và sau khi sửa: không file nào đổi kết quả ngoài ý muốn.
- **28 file PDF** trong trình duyệt thật: 7 file có thêm bài đọc trước đây bị mất, khớp với bản Word cùng đề; 21 file giữ nguyên.
- **43 cảnh dễ nhầm**: nhắc tới "Câu 4" giữa câu văn, dòng thang điểm, số mũ cm², đồng vị ¹⁴C, đáp án nằm ngay sau chữ HẾT. Không cảnh nào cắt nhầm câu hay lọt đáp án ra đề.
- Ba bài thử mới chạy trên mã cũ thì trượt, trên mã mới thì đạt.

Chưa thử trên đúng file .tex đề Văn 9 của chủ dự án, mới dựng lại một file giống cấu trúc đó.

## Làm bài thi trên mọi máy (01/01/2027)

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, đọc đề, chấm, quét ảnh (`test:unit`) | 66/66 |
| Bài thi, API (`exam`), thêm bài "gói tin cắt đôi chữ có dấu" | 16/16 |
| Nối máy, xin cô, một máy một lúc, theo dõi, nhật ký (`exam-live`), **mới** | 14/14 |
| Bài thi trên trình duyệt (`exam-ui`), thêm 4 bài | 18/18 |
| Tài khoản, đồng ý, tập trung, nâng cấp | 75/75 |
| Trang của cô, trang vào lớp (`ui`, `browser`) | 27/27 |
| Extension thật trong Meet giả lập (`e2e`, `e2e-thi`) | 27/27 |

Làm thêm bằng tay:
- **Diễn tập deploy**: bản đang chạy có em làm dở, lên bản mới, quay lại bản cũ, lên lại, trên cùng một database. Bài dở không mất, trang cũ đang mở vẫn lưu được, link cũ vẫn mở được bài.
- **Bộ máy Safari** (WebKitGTK, khai là iPhone): xin vào, làm bài, rời trang, tắt trang rồi mở lại, gửi ảnh bài viết tay, nộp, gõ 6 số. Đạt.
- **Mất mạng rồi đổi máy**: bài sửa sau cùng thắng; bản nháp chưa ai sửa đè thì còn nguyên.
- **60 em làm cùng lúc**, hai trang của cô đang mở: 20 giây tốn 0,6 giây CPU, trả lời giữa 4 ms, chậm nhất 16 ms.

Chưa thử trên điện thoại thật. Chỗ cần xem nhất: điện thoại sang app khác thì cô có thấy **Đang rời trang** ngay không, và mở link từ trong Zalo.

**Chữ vỡ "��".** Chủ dự án tải đề LaTeX, chữ "Vườn" thành "V��ờn". Cắt gói tin đúng giữa chữ "ư" thì máy chủ cũ ra y hệt; bản sửa ra đúng. Đã rà cả 3 đề trên trang thật: chỉ một đề bị, một chữ.

## Bài thi trực tuyến (30/12/2026)

Chạy lại ngày 30/12/2026 (Linux, Node 22, PostgreSQL 16, Chromium thật):

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi, phần mềm máy tính (`unit`, `phan-mem`) | 15/15 |
| Đọc file đề, tách câu, chấm (`exam-read`), **mới** | 16/16 |
| Các kiểu soạn LaTeX, phân biệt đề với đáp án (`exam-tex`), **mới** | 13/13 |
| So công thức khi chấm tự luận (`exam-formula`), **mới** | 10/10 |
| Quét ảnh đề (`exam-scan`), **mới** | 12/12 |
| Bài thi, API (`exam`), **mới** | 15/15 |
| Bài thi trên trình duyệt, từ tải đề tới chấm (`exam-ui`), **mới** | 14/14 |
| Bài thi với extension thật trong Meet giả lập (`e2e-thi`), **mới** | 3/3 |
| Tài khoản, đồng ý, tập trung, nâng cấp (`auth`, `consent`, `focus`, `upgrade`) | 75/75 |
| Trang của cô, trang vào lớp (`ui`, `browser`) | 27/27 |
| Extension trên Chrome (`e2e`, `e2e-update`, `e2e-24`, `e2e-keo`, `e2e-edge`) | 41/41 |

Khi chạy nhiều bộ cùng lúc trên một máy, bộ kéo thả (`e2e-keo`) hai lần trượt một bài vì chờ tải file quá 12 giây, và bộ `ui` một lần trượt một bài vì dòng bảng vừa vẽ lại. Chạy riêng thì đạt hết. Đừng chạy các bộ song song.

**Lỗi gặp khi thử thật (30/12, 14:22).** File LaTeX đầu tiên chủ dự án tải lên tự đặt lệnh đánh số câu. Phần mềm mất số câu, lấy 7 lời giải làm 7 câu hỏi. 55 đề LaTeX thử trước đó đều dùng gói `ex_test` nên không lộ ra. Đã sửa cùng ngày:

- Soạn 34 file LaTeX và 8 file Word, cố ý theo những kiểu trình bày dễ đọc sai. Bản cũ ra sai số câu ở 18 file LaTeX và 5 file Word. Bản sửa đúng số câu cả 42 file.
- Chạy cả hai bản trên 194 file có sẵn (phần lớn là đề thật): số câu và đáp án y hệt nhau. 12 file khác ở chữ đậm và khoảng trắng.
- 2.555 lần đưa file bị cắt ngang, mất ngoặc: không lần nào văng lỗi, lâu nhất 38 ms.
- 13 bài của `exam-tex` chạy trên bản cũ đều trượt.
- Bộ thử extension (41 bài) không chạy lại vì extension không đổi.

**Lỗi chấm tự luận chủ dự án báo (30/12, 15:08).** Câu 3 làm đúng "x = 3 hoặc x = -5/2" chỉ được 0,75/1đ, "Chưa thấy: dfrac 52". Dựng lại được đúng lỗi, rồi kiểm thêm:

- Bài sai dấu cũng được 0,75, vì cách cũ bỏ qua dấu âm. Đổi mã LaTeX thành chữ là chưa đủ, phải so giá trị.
- Bảy câu tự luận của đề đó, 35 bài đúng gõ theo nhiều kiểu: 34 bài được trọn điểm, một bài 0,75 vì thiếu điều kiện x, y ∈ ℕ*.
- 1.244 lời giải thật trong các đề mẫu, gõ lại bằng chữ thường: trọn điểm 1.238 (bản cũ 963). Chép lại nguyên đề mà được từ nửa điểm trở lên: 29 (bản cũ 119).
- Hơn 10.000 công thức máy dựng lại cho dòng "Chưa thấy" đều hiện được. Ba công thức lạ hiện bằng chữ.
- 6.376 bài gõ lung tung, có bài dài 20.000 ký tự: không lỗi. Chậm nhất 0,8 giây, bài thường 3 ms.
- Môn chỉ có chữ (Văn, Sử, Sinh, Anh): 205 lượt chấm, 200 lượt y hệt bản cũ, 5 lượt khác là đáp án có số hoặc công thức.
- Diễn tập đổi bản trên cùng database: gợi ý cũ được tính lại, điểm cô đã chốt không đổi, quay về bản cũ vẫn mở được.

**Quét ảnh đề (30/12, chiều tối).** Chủ dự án gửi ảnh đề thi vào lớp 10 Hà Nội 2023 - 2024, phần mềm cũ chỉ giữ nguyên trang. Đã làm bộ quét chạy trong trình duyệt và thử:

- Ảnh đề đó: đủ 5 câu, đúng điểm từng câu (2; 2; 2,5; 3; 0,5) và 120 phút. So từng dòng bằng mắt với ảnh: chữ và công thức đúng hết, kể cả chỗ con dấu đỏ đè lên. Trên Chrome có một công thức góc máy không đủ chắc nên giữ thành hình, đúng như thiết kế.
- Cùng đề đó giả làm ảnh điện thoại: có bóng, mặt bàn lấm tấm, nghiêng, giấy cong, xoay ngang, lộn ngược. Cả 5 ảnh ra đủ 5 câu.
- 34 trang đề tự dựng bằng nhiều phông chữ rồi cố ý làm mờ, nhiễu, nén: chữ thường đúng khoảng 99%. Chữ nằm trong bảng thì không tính vì bảng giữ thành hình.
- 588 công thức trên 22 trang trong số đó: 92,7% đúng từng ký hiệu. Khi máy báo chắc trên 90% (493 công thức) thì đúng 99%. Dưới 70% thì trang giữ hình cắt từ ảnh.
- PDF bản quét 5 trang: đủ 37 câu, cắt được hình chóp và bảng số liệu, lời giải tách khỏi đề.
- Đáp án chụp ảnh, kiểu bảng và kiểu `1.A 2.C`: 10/10 và 20/20.
- Cùng đề đó, ảnh lưu lại ở cỡ khác (21 giờ): lộ ra 3 chỗ sai là "x₁, x₂" thành "x,", "đường tròn" thành "đường ườn", "rằng" mất chữ "r". Đã sửa, tải lại bằng Chrome thật thì khớp ảnh gốc. So bản trước với bản sửa trên 34 trang mẫu và 13 ảnh (kể cả ảnh này): không từ nào đang đúng bị đổi thành sai.
- Trên điện thoại (21 giờ 30): chủ dự án tải ảnh bằng iPhone thì bị báo không đọc được loại ảnh. Chưa có iPhone thật nên thử bằng WebKitGTK 2.52, cùng bộ máy với Safari, màn hình cỡ điện thoại. Giả lập trình duyệt từ chối mở ảnh thì bản cũ hiện đúng câu báo đó, bản sửa quét ra đủ 5 câu. Đã thử thêm: chỉ cho 1 GB bộ nhớ, ảnh 12 MP chụp ngang, ảnh HEIC, ảnh hỏng, ảnh trống, máy không chạy được bộ quét. **Chưa thử trên iPhone thật.**
- Các môn khác (22 giờ): dựng trang đề Hoá, Lý, Sinh, Văn, Sử - Địa bằng ba phông chữ rồi làm nhoè, nghiêng, tối góc cho giống ảnh chụp. Văn, Sử, Địa đọc đúng gần hết, đoạn đọc hiểu được giữ. Hoá, Lý lúc đầu sai chỉ số mà không báo; đã sửa, đọc lại thì đúng hoặc giữ thành hình. Trên 34 trang mẫu, số từ đọc đúng giữ nguyên (không thấp hơn trước). **Chưa thử với ảnh chụp đề Hoá, Lý thật.**
- Bộ quét không tải được, hoặc ảnh không phải đề: giữ nguyên trang như bản cũ, không báo lỗi khó hiểu, không bịa ra câu.
- Lúc quét, trình duyệt không gửi ảnh lên máy chủ (đo lượng dữ liệu gửi đi trong bài thử).

Lỗi tự tìm ra khi thử và đã sửa: mặt bàn gỗ nâu đỏ bị tưởng là con dấu nên mất dấu thanh; phông mặc định của LaTeX nét quá mảnh, chỉ đọc đúng 41% số từ; dấu nặng, dấu "−", "=" nhạt bị bỏ; dấu "≥" mất gạch dưới.

**Thời gian quét:** 30 đến 60 giây một trang đề Toán trên máy thử yếu, chỉ có 2 nhân. Máy từ 4 nhân chạy nhiều phần cùng lúc nên sẽ nhanh hơn, nhưng chưa đo trên máy thật.

**File đề đã đọc thử.** 55 đề LaTeX thật đang công khai trên GitHub (1.169 câu, không công thức nào lỗi), 15 file Word thật của giáo viên, 2 đề PDF thật (22/22 câu mỗi đề, đề có file đáp án thì ghép đủ 22), 43 công thức MathType, 84 hình WMF, EMF trong bộ thử của LibreOffice so bằng mắt với hình LibreOffice vẽ. Các file này chỉ dùng để thử, không đưa vào kho. File mẫu tự soạn nằm ở `test/de-mau/`.

**Tải.** 100 em cùng mở bài 40 câu: 0,4 giây. Lưu bài mỗi 5 giây: trả lời giữa 4 ms, CPU 3% một nhân, RAM 104 MB. Cùng nộp một lúc: 0,3 giây. Đo khi máy chủ và database nằm chung một máy; trên Render sẽ chậm hơn.

**Nâng cấp từ bản đang chạy.** Chạy bản `main` với lớp, học sinh và một buổi học đang mở, đổi sang bản có bài thi rồi quay lại bản cũ, trên cùng một database thử. Số lớp, số em, số lần đồng ý không đổi. Máy em cũ tự nối tiếp, không phải tích lại.

**Chưa thử được:** bộ dịch thật của Chrome, Edge (mới thử bằng bản giả), camera điện thoại thật, phòng Meet thật, Windows thật, Cốc Cốc.

**Không làm được:** đọc chữ viết tay trong ảnh đề; tách bảng số liệu trong ảnh thành chữ (giữ thành hình); hiện hình vẽ TikZ trong LaTeX và hình chỉ chứa lệnh EMF+ (hiếm gặp). Trang báo đúng câu để cô dán hình.

## Đọc trước

**Chưa có trường hợp nào của bản 3.0 được thử trong một cuộc gọi Google Meet thật.** Môi trường thử không có tài khoản Google, nên trang Meet là trang giả lập. Extension, trình duyệt, máy chủ và database trong bài thử đều là thật. Cũng chưa thử trên Windows và macOS, và **chưa chạy extension trên Cốc Cốc, Edge, Opera** vì ba trình duyệt này không tải về được trong môi trường thử. Cô nên thử với một hai máy trước khi dùng cho cả lớp, theo các bước ở [HUONG_DAN_SU_DUNG.md](HUONG_DAN_SU_DUNG.md#thử-trước-với-một-máy).

| Nhãn | Nghĩa |
| --- | --- |
| **Chrome** | Tự động, extension thật chạy trên Chrome thật, bấm phím và chuột thật. Trang Meet giả lập |
| **Trang** | Tự động, trang web mở trên Chrome thật |
| **Giả dạng** | Tự động, Chrome thật khai tên trình duyệt khác. Chỉ chứng minh trang web chỉ đúng cách làm |
| **API** | Tự động, máy chủ và PostgreSQL thật, bài thử đóng vai extension |
| **Mock** | Điều kiện chưa có thật nên được giả lập |
| **Chưa** | Chưa kiểm thử vì thiếu môi trường |
| **Giới hạn** | Chưa triển khai vì nền tảng không cho, hoặc cần quyền chưa có |

## Tổng hợp

| Bộ thử | Kết quả |
| --- | --- |
| Hàm lõi (`unit`) | 10/10 |
| Tài khoản, phân quyền (`auth`) | 12/12 |
| Đồng ý, chụp ảnh, dữ liệu cũ, nối lại em cũ (`consent`) | 30/30 |
| Tập trung, website, nghỉ, phiên bản, quyền gỡ (`focus`) | 27/27 |
| Diễn tập nâng cấp và lùi bản (`upgrade`) | 6/6 |
| Trang của cô và admin (`ui`) | 15/15 |
| Trang vào lớp trên từng trình duyệt, giả dạng (`browser`) | 12/12 |
| Extension trên Chrome (`e2e`) | 24/24 |
| Cập nhật extension trên Chrome (`e2e-update`) | 7/7 |
| Extension 2.4 thật trên trang web mới (`e2e-24`) | 3/3 |
| Cài và nâng bản bằng kéo thả, chuột thật (`e2e-keo`) | 5/5 |
| Tab trống của Edge, giả dạng (`e2e-edge`) | 2/2 |
| **Tổng** | **153/153** |

## Trình duyệt

| Trình duyệt | Trang chỉ đúng cách cài | Cài bằng kéo thả | Chế độ tập trung, chụp, cập nhật |
| --- | --- | --- | --- |
| Chrome | Đạt | Đạt, **Chrome** thật | Đạt, **Chrome** thật |
| Brave | Đạt | Đạt, **Brave** thật | Đạt, **Brave** thật: 39/39 bài của các bộ `e2e`, `e2e-update`, `e2e-24`, `e2e-keo` |
| Cốc Cốc | Đạt, **Giả dạng** | **Chưa** | **Chưa** |
| Edge | Đạt, **Giả dạng** | **Chưa**. Tài liệu của Microsoft chỉ nói cách chọn thư mục đã giải nén, nên trang mở sẵn cả cách này | Tab trống: **Giả dạng**. Còn lại: **Chưa** |
| Opera | Đạt, **Giả dạng** | **Chưa**, trang mở sẵn cả hai cách | **Chưa** |
| Firefox, Safari, điện thoại, iPad, bản cũ hơn 116 | Đạt, **Giả dạng**: chỉ em đổi trình duyệt | Không hỗ trợ | Không hỗ trợ |

Nút **Mở bằng Microsoft Edge** trên Windows dùng địa chỉ `microsoft-edge:`. Chưa bấm thử trên Windows thật.

## Kéo thả

Trình duyệt mở như người dùng tự mở, chuột thật kéo đúng file vừa tải từ danh sách tải xuống thả vào trang tiện ích.

| Trường hợp | Kết quả |
| --- | --- |
| Em mới: tải, bật công tắc, thả, đồng ý, vào Meet, cô thấy em | Đạt |
| Xoá file đã tải rồi mở lại trình duyệt | Đạt, extension vẫn còn |
| Bản 3 cũ hơn: thả bản mới | Đạt: thay bản cũ, không tích lại, vẫn là em cũ |
| Bản 2.4.0 thật: tích, xoá thẻ cũ, thả bản mới | Đạt: vẫn là em cũ, không ghi thêm lần đồng ý nào |
| Quên xoá bản 2.4.0 | Đạt: trang bắt xoá trước rồi mới cho vào |
| Lỡ chép đè bản 2.4.0 như cách cũ | Bản cũ bị tắt, trang vào lớp mời cài bản mới, không kẹt |

## 75 trường hợp

| # | Trường hợp | Kết quả | Cách thử |
| --- | --- | --- | --- |
| 01 | Chưa cài extension | Đạt | Chrome |
| 02 | Đã cài extension | Đạt | Chrome |
| 03 | Extension không phản hồi | Đạt, không kết luận em gỡ | Chrome |
| 04 | Extension mất kết nối | Đạt | Chrome, API |
| 05 | Từ chối chế độ tập trung | Đạt | API |
| 06 | Đồng ý chế độ tập trung | Đạt | Chrome, API |
| 07 | Bật toàn lớp | Đạt | Chrome, Trang, API |
| 08 | Bật từng em | Đạt | Trang, API |
| 09 | Chuyển tab | Đạt | Chrome |
| 10 | Mở tab mới | Đạt: phát hiện rồi đóng, không chặn được phím | Chrome |
| 11 | Mở cửa sổ mới | Đạt: như trên | Chrome |
| 12 | Vào website bị giới hạn | Đạt, trang không tải gì | Chrome |
| 13 | Vào website được phép | Đạt | Chrome |
| 14 | Đóng Google Meet | Đạt | Chrome |
| 15 | Sang phòng Meet khác | Đạt | Chrome |
| 16 | Thoát toàn màn hình | Đạt | Chrome |
| 17 | Cho nghỉ giải lao | Đạt | Chrome, Trang, API |
| 18 | Kết thúc buổi học | Đạt | Chrome, Trang, API |
| 19 | Buổi học tự hết hạn | Đạt, cả khi mất mạng | Chrome, API |
| 20 | Học sinh mất mạng | Đạt. Rút ngắn 3 phút chờ để thử nhanh | Chrome |
| 21 | Giáo viên mất mạng | Đạt | Trang |
| 22 | Máy chủ khởi động lại | Đạt | Chrome, Trang, API |
| 23 | Chrome khởi động lại | Đạt | Chrome |
| 24 | Service Worker bị dừng | Đạt | Chrome |
| 25 | Gửi yêu cầu gỡ | Đạt | Chrome, API |
| 26 | Nhập sai mã | Đạt | Chrome, API |
| 27 | Nhập đúng mã | Đạt | Chrome, API |
| 28 | Mã hết hạn | Đạt | API |
| 29 | Mã đã dùng | Đạt | API |
| 30 | Mã bị thu hồi | Đạt | Trang, API |
| 31 | Cho gỡ từng em | Đạt | Chrome, Trang, API |
| 32 | Cho gỡ toàn lớp | Đạt | Trang, API |
| 33 | Hết buổi, chính sách cài đặt giữ nguyên | Phần mềm: đạt. Chính sách thật của Chrome: chưa | Chrome, API, **Chưa** |
| 34 | Chrome cá nhân không quản trị | Đạt, nói rõ là không khoá được | Chrome, API |
| 35 | Một em dùng nhiều máy | Đạt: máy cũ hết quyền, tên trùng có nhãn | Trang, API |
| 36 | Cô vào lớp không thuộc quyền | Đạt, bị từ chối | API |
| 37 | Nhiều lớp cùng lúc | Đạt | API, thử tải |
| 38 | Nhiều học sinh cùng lúc | Đạt tới 300 em, kể cả gửi ảnh cùng lúc | Thử tải |
| 39 | Thoát khẩn cấp | Đạt, cả khi mất mạng | Chrome, API |
| 40 | Không còn dữ liệu sau giờ học | Đạt: đếm yêu cầu mạng bằng 0 | Chrome, API |
| 41 | Chính sách quản trị chưa đồng bộ | Đạt | **Mock** |
| 42 | Chính sách quản trị cập nhật thất bại | Hết hạn, không bao giờ báo "được gỡ". Lỗi từ Google Admin: phần mềm chưa gọi nên chưa có | **Mock**, **Giới hạn** |
| 43 | Camera và micro | Đạt với thiết bị giả. Meet thật: chưa | Chrome, **Chưa** |
| 44 | Trình chiếu | Đạt. Meet thật: chưa | Chrome, **Chưa** |
| 45 | Chức năng cũ | Đạt | Chrome, Trang, API |
| 46 | Đang dùng bản mới nhất | Đạt | Chrome, API |
| 47 | Bản cũ còn được hỗ trợ | Đạt | Chrome, API |
| 48 | Thấp hơn bản tối thiểu | Đạt | Chrome, API |
| 49 | Không đúng bản chỉ định | Đạt | API |
| 50 | Mới hơn bản máy chủ | Đạt | API |
| 51 | Sai ID | Đạt | API |
| 52 | Không phát hiện extension | Đạt | Chrome |
| 53 | Kiểm tra phiên bản khi mất kết nối | Đạt, không nói extension cũ | Chrome |
| 54 | Admin phát hành bản mới | Đạt | Trang, API |
| 55 | Bật bắt buộc cập nhật | Đạt | Trang, API |
| 56 | Tắt bắt buộc cập nhật | Đạt | Trang, API |
| 57 | Cập nhật thành công | Đạt | Chrome, API |
| 58 | Cập nhật thất bại | Đạt | Chrome, API |
| 59 | Chrome giới hạn tần suất kiểm tra | Đạt phần xử lý | **Mock** |
| 60 | Cửa hàng chưa phân phối bản mới | Đạt phần xử lý | **Mock**, API |
| 61 | Có bản mới khi đang học | Đạt, không ngắt | Chrome |
| 62 | Nạp lại sau khi hết buổi | Đạt phần chờ. Tín hiệu có bản mới: giả lập | Chrome, **Mock** |
| 63 | Chính sách phiên bản đổi realtime | Đạt | API |
| 64 | So 1.10.0 với 1.9.0 | Đạt | Hàm lõi |
| 65 | Load unpacked cập nhật thủ công | Đạt, bằng kéo thả và bằng chép đè; cả từ bản 2.4 thật | Chrome, Brave |
| 66 | Enterprise chờ đồng bộ phiên bản | Chỉ báo xong khi thấy đúng bản đang chạy. Enterprise thật: chưa | API, **Chưa** |
| 67 | Cập nhật xong vào lớp tiếp | Đạt | Chrome |
| 68 | Cập nhật không mất liên kết học sinh | Đạt | Chrome, API |
| 69 | Cập nhật không đổi chính sách quản trị | Đạt | API |
| 70 | Máy chủ từ chối bản không hỗ trợ | Đạt | API |
| 71 | Website hết thời hạn | Đạt, bài đang làm không mất | Chrome, API |
| 72 | Rút lại đồng ý | Đạt | Chrome, API |
| 73 | Cô quên kết thúc buổi | Đạt | API |
| 74 | Mất kết nối rồi nối lại | Đạt | Chrome, API |
| 75 | Dữ liệu không mất sau migration | Đạt: so từng dòng trước và sau | API |

## Diễn tập nâng cấp

Chạy đúng máy chủ 2.4 đang dùng thật, tạo một lớp 14 em có ảnh và một buổi đang mở, rồi:

1. Bật máy chủ 3.0 trên cùng database: mọi dòng cũ còn nguyên, cô không phải đăng nhập lại, buổi đang mở vẫn mở.
2. Em tích lại một lần: vẫn là em cũ, tổng số học sinh không đổi.
3. Lùi về 2.4: chạy bình thường, không phải gỡ gì khỏi database.
4. Lên lại 3.0: em mới vào lúc lùi bản vẫn đúng lớp, em đã xoá không hiện lại.
5. Chạy file gỡ hẳn phần mới: dữ liệu cũ còn đủ.

## Thử tải

Chạy tại chỗ, **không** đụng tới máy chủ thật. Mỗi em một kênh realtime và gửi nhịp 8 giây một lần, có em rời Meet ngẫu nhiên. Hai cột cuối là lúc nặng nhất: mọi em rời Meet và gửi ảnh **cùng một lúc**.

| Số em | Nhịp/giây | Lỗi | Trả lời, 95% dưới | Lệnh tới máy em, 95% dưới | CPU một lõi | RAM | Ảnh cùng lúc: em chờ lâu nhất | RAM đỉnh |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 30 | 3,9 | 0 | 5,9 ms | 9 ms | 0,5% | 90 MB | 0,2 giây | 111 MB |
| 50 | 6,5 | 0 | 4,5 ms | 13 ms | 0,8% | 101 MB | 0,4 giây | 126 MB |
| 100 | 13,3 | 0 | 3,9 ms | 15 ms | 1,3% | 109 MB | 0,5 giây | 185 MB |
| 300 (3 lớp) | 39,5 | 0 | 4,0 ms | 36 ms | 3,3% | 145 MB | 1,6 giây | 296 MB |

Mọi em đều nhận được lệnh, không ảnh nào lỗi. Lúc không có buổi học, trang của cô vẫn mở: trong 90 giây máy chủ chỉ hỏi database một lần để chốt số liệu.

**So với Render.** Gói miễn phí có 512 MB RAM và 0,1 CPU, ngủ sau 15 phút không ai truy cập và mất khoảng một phút để dậy. Theo số đo trên, 100 em còn dư nhiều. 300 em thì RAM đỉnh đã quá nửa và CPU khoảng một phần ba phần được cấp, nên lên gói trả phí khi vượt mức đó. Số đo này là khi máy chủ, database và "học sinh" nằm chung một máy; trên Render và Neon thời gian trả lời sẽ dài hơn do đường mạng.

## Lỗi tìm được khi thử và đã sửa

- Kết thúc buổi mà luật chặn website còn sót lại trên máy em.
- Cả lớp ngồi chung một mạng của trường có thể bị chặn đăng ký vì tính theo địa chỉ mạng.
- Hộp chọn màn hình của Chrome đang mở bị tính là em rời Meet.
- Ảnh chụp bị bỏ lỡ khi nhịp tim đang gửi dở.
- Buổi hết giờ khi máy chủ vừa khởi động lại thì không tự đóng.
- Trang của cô tràn ngang trên máy tính bảng.
- Vừa cài xong extension mà em còn đứng ở trang tiện ích thì buổi học đã chạy và bị tính là rời Meet. Nay trình duyệt tự đưa em về trang lớp.
- Lời nhắc ghi “Toàn bộ màn hình” trong khi nút thật ở giao diện tiếng Việt là “Toàn màn hình”.
- Mở khung hướng dẫn nổi trước khi tải thì biểu tượng tải xuống không hiện ở cửa sổ chính. Nay tải trước, mở khung sau.

## Chưa rõ nguyên nhân

Một lần script chụp ảnh trang của cô đứng chờ quá giờ. Chạy lại 36 lần, có 6 lần cố tình làm máy quá tải, đều không gặp lại. Bộ thử trang của cô không gặp lần nào.

## Chạy lại

```bash
export TEST_DATABASE_URL=postgres://...   # máy chủ PostgreSQL chỉ để thử, mỗi file thử tự tạo database thu_* rồi xoá
npm test && npm run test:upgrade && npm run test:ui
TEST_PG=postgres://... npm run test:e2e    # Linux. Thêm LANGUAGE=vi để thử giao diện tiếng Việt như máy học sinh
TEST_PG=postgres://... CHROME=/opt/brave/brave npm run test:e2e    # trình duyệt khác cùng nhân
npm run test:load
```
