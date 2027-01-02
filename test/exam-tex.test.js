// Các kiểu soạn đề LaTeX hay gặp, và cách phân biệt phần đề với phần đáp án. Không cần database. Chạy: npm run test:unit
const { test } = require("node:test"), assert = require("node:assert"), eq = assert.equal, fs = require("fs"), path = require("path"), R = require("../server/exam-read"), S = require("../server/exam-split"), T = require("../server/exam-tex"), X = require("../server/exam-math"), raw = String.raw;
const doc = (pre, body) => T.read(`\\documentclass{article}\n\\usepackage[utf8]{vietnam}\n${pre}\n\\begin{document}\n${body}\n\\end{document}`), nos = e => e.items.map(x => x.no + x.type[0]).join(" "), ans = e => e.items.map(x => x.ans || "-").join(" "), sols = e => e.items.map(x => x.sol || "-").join(" / ");

test("Đề tự đặt lệnh đánh số câu (\\newcounter, \\thecau), đáp án ở cuối file", () => {
  const e = T.read(fs.readFileSync(path.join(__dirname, "de-mau", "bo-dem.tex"), "utf8")); eq(nos(e), "1m 2m 3m 4m 5m 6m 1e 2e 3e"); eq(e.items.slice(0, 6).map(x => x.ans).join(""), "CACDBA"); eq(e.minutes, 60); eq(e.parts.length, 2); eq(e.ctxs.length, 0); eq(e.notes.length, 0);
  eq(e.items[0].text, "Bậc của đa thức $x^2y+3xy^3$ là"); eq(e.items[6].pts, 2); assert.match(e.items[6].text, /^Thực hiện phép tính:\na\) \$3x/); eq(e.items[7].sol, "a) $Q=12x$. b) $Q=60$."); // lời giải không được lọt vào đề
  for (const x of e.items) assert.doesNotMatch(x.text, /Q=12x|x\^3\+1\$\.|ba góc vuông/);
});
test("Bộ đếm: thứ tự tăng, đặt lại, đếm kiểu TeX, số La Mã, tính cộng trừ", () => {
  eq(nos(doc(raw`\newcount\n \n=0 \def\cau{\global\advance\n by 1 {\bf Câu \the\n.} }`, raw`\cau Một? \par\cau Hai? \par\cau Ba?`)), "1e 2e 3e"); eq(nos(doc(raw`\newcounter{b}\newcommand{\bai}[1]{\stepcounter{b}\par\textbf{Bài \Roman{b}.} #1\par}`, raw`\bai{Giải phương trình.}\bai{Vẽ đồ thị.}`)), "1e 2e");
  eq(nos(doc(raw`\newcounter{c}\setcounter{c}{12}\newcommand{\cau}{\addtocounter{c}{1}\par\textbf{Câu \arabic{c}:} }`, raw`\cau Một? \cau Hai? \setcounter{c}{\value{c}+3}\cau Ba?`)), "13e 14e 18e"); eq(nos(doc(raw`\newcounter{cau}\newcommand{\cau}{\refstepcounter{cau}\par\textbf{Câu \thecau.} }`, raw`\textbf{PHẦN I. TỰ LUẬN}\par\cau Một? \cau Hai? \par\textbf{PHẦN II. TỰ LUẬN}\par\setcounter{cau}{0}\cau Ba?`)), "1e 2e 1e");
});
test("Môi trường tự đặt: \\newenvironment, \\newtheorem, khung màu có tiêu đề", () => {
  const e = doc(raw`\newtheorem{bt2}{Bài}\newtheorem*{lgb}{Lời giải}`, raw`\begin{bt2}[2 điểm]Giải $x^2=4$.\end{bt2}\begin{lgb}$x=\pm2$.\end{lgb}\begin{bt2}[3 điểm]Tính $2+3$.\end{bt2}`); eq(nos(e), "1e 2e"); eq(e.items[0].pts, 2); eq(e.items[0].sol, "$x=\\pm2$."); eq(e.items[1].text, "Tính $2+3$.");
  eq(nos(doc(raw`\newcounter{s}\newenvironment{hoi}[1][]{\stepcounter{s}\textbf{Câu \thes\ifx&#1&\else\ (#1 điểm)\fi.}\ }{\par}`, raw`\begin{hoi}[1,5]Một?\end{hoi}\begin{hoi}Hai?\end{hoi}`)), "1e 2e"); eq(nos(doc(raw`\newtcolorbox{hop}[1]{title={Câu #1}}`, raw`\begin{hop}{1}Một?\end{hop}\begin{hop}{2}Hai?\end{hop}\begin{tcolorbox}[title=Câu 3]Ba?\end{tcolorbox}`)), "1e 2e 3e");
});
test("Phương án: lệnh tự đặt, tự chia cột theo bề rộng, gói tasks, danh sách A. B. C. D.", () => {
  const Q = raw`\par\textbf{Câu 1.} Số nào là số nguyên tố? `, one = (pre, body) => { const e = doc(pre, Q + body); eq(e.items.length, 1); eq(e.items[0].opts.join(), "$4$,$7$,$9$,$8$", body); return e.items[0]; };
  one(raw`\newcommand{\choices}[4]{\\ \textbf{A.} #1\hspace{1cm}\textbf{B.} #2\hspace{1cm}\textbf{C.} #3\hspace{1cm}\textbf{D.} #4}`, raw`\choices{$4$}{$7$}{$9$}{$8$}`); one(raw`\newlength{\w}\newcommand{\pa}[4]{\settowidth{\w}{#1}\ifdim\w>0.4\linewidth\par A. #1\par B. #2\par C. #3\par D. #4\else\par A. #1\quad B. #2\quad C. #3\quad D. #4\fi}`, raw`\pa{$4$}{$7$}{$9$}{$8$}`);
  one(raw`\usepackage{ifthen}\newlength{\w}\newcommand{\pa}[4]{\ifthenelse{\lengthtest{\w>3cm}}{\par A. #1\par B. #2\par C. #3\par D. #4}{\begin{tabular}{llll}A. #1&B. #2&C. #3&D. #4\end{tabular}}}`, raw`\pa{$4$}{$7$}{$9$}{$8$}`); one("", raw`\begin{tasks}(4)\task $4$\task $7$\task $9$\task $8$\end{tasks}`); one("", raw`\begin{enumerate}[label=\Alph*., leftmargin=1cm]\item $4$\item $7$\item $9$\item $8$\end{enumerate}`); one("", raw`\begin{multicols}{4}\begin{enumerate}[A.]\item $4$\item $7$\item $9$\item $8$\end{enumerate}\end{multicols}`);
  eq(one("", raw`\choice{$4$}{\True $7$}{$9$}{$8$}`).ans, "B"); eq(one(raw`\newcommand{\dung}[1]{\textcolor{red}{#1}}`, raw`\\ A. $4$\quad B. \dung{$7$}\quad C. $9$\quad D. $8$`).ans, "B"); eq(one("", raw`\\ A. $4$\quad {\color{red}B. $7$}\quad C. $9$\quad D. $8$`).ans, "B"); // cô tô màu phương án đúng
});
test("Danh sách: số câu nối tiếp (resume, start), nhãn tự đặt, danh sách không ghi chữ Câu", () => {
  const e = doc(raw`\usepackage{enumitem}`, raw`\section*{PHẦN I. TỰ LUẬN}\begin{enumerate}[label=\textbf{Câu \arabic*.}]\item Một?\item Hai?\end{enumerate}\section*{PHẦN II. TỰ LUẬN}\begin{enumerate}[label=\textbf{Câu \arabic*.},resume]\item Ba?\begin{enumerate}[label=\alph*)]\item Ý một.\item Ý hai.\end{enumerate}\end{enumerate}`); eq(nos(e), "1e 2e 3e"); eq(e.items[2].text, "Ba?\na) Ý một.\nb) Ý hai.");
  eq(doc(raw`\setlist[enumerate,1]{label=\alph*)}`, raw`\textbf{Bài 1.} Tính:\begin{enumerate}\item $1+1$\item $2+2$\end{enumerate}`).items[0].text, "Tính:\na) $1+1$\nb) $2+2$"); eq(doc(raw`\renewcommand{\labelenumi}{\alph{enumi})}`, raw`\textbf{Bài 1.} Tính:\begin{enumerate}\item $1+1$\item $2+2$\end{enumerate}`).items[0].text, "Tính:\na) $1+1$\nb) $2+2$");
  const k = doc("", raw`\begin{enumerate}\item What is big?\begin{enumerate}[label=\Alph*.]\item small\item tall\end{enumerate}\item She \underline{\hspace{1cm}} to school.\begin{enumerate}[label=\Alph*.]\item go\item goes\end{enumerate}\end{enumerate}\section*{Đáp án}\begin{enumerate}\item A\item B\end{enumerate}`); eq(nos(k), "1m 2m"); eq(ans(k), "A B"); eq(k.items[1].text, "She ______ to school.");
});
test("Công tắc hiện lời giải và lệnh lời giải để trống: vẫn lấy được lời giải", () => {
  for (const pre of [raw`\newif\ifgiai\giaifalse\newcommand{\lg}[1]{\ifgiai\par\textit{Lời giải.} #1\fi}`, raw`\newcommand{\lg}[1]{}`, raw`\newcommand{\lg}[1]{\par\textbf{Hướng dẫn:} #1}`]) { const e = doc(pre, raw`\textbf{Câu 1.} Tính $1+1$.\lg{Bằng $2$.}\par\textbf{Câu 2.} Tính $2+2$.\lg{Bằng $4$.}`); eq(e.items.map(x => x.text).join(), "Tính $1+1$.,Tính $2+2$.", pre); assert.match(sols(e), /Bằng \$2\$\. \/ Bằng \$4\$/, pre); }
  eq(nos(doc("", raw`\textbf{Câu 1.} Một?\iffalse\textbf{Câu 2.} Bỏ.\fi`)), "1e");
});

const L = t => S.split(R.lines(t)), bang = r => ({ t: r.map(x => x.map(y => [{ p: [{ t: y }] }])) });
test("Không bao giờ lấy lời giải làm đề", () => {
  const de = "ĐỀ KIỂM TRA\nPhần đề dài nhưng không đánh số câu theo kiểu nào cả. " + "Cho tam giác ABC vuông tại A, tính độ dài cạnh BC và diện tích tam giác. ".repeat(5); let e = L(de + "\nĐÁP ÁN TÓM TẮT\nCâu 1. BC = 5 cm.\nCâu 2. S = 6 cm2."); eq(e.items.length, 0); assert.match(e.notes.join(), /chỉ có ở phần đáp án/);
  e = L("ĐỀ KIỂM TRA\nCâu . Tính 1 + 1.\nCâu . Tính 2 + 2.\nĐÁP ÁN VẮN TẮT\nCâu 1. 2\nCâu 2. 4"); eq(nos(e), "1e 2e"); eq(e.items[0].text, "Tính 1 + 1."); eq(sols(e), "2 / 4"); // mất số câu thì tự đánh số
  e = L("HƯỚNG DẪN CHẤM ĐỀ SINH 9\nCâu 1. Gen là một đoạn của phân tử ADN.\nCâu 2. Nhiễm sắc thể gồm ADN và prôtêin."); assert.match(e.notes.join(), /có vẻ là đáp án/);
});
test("Dòng Đáp án: để trống dưới mỗi câu không cắt mất các câu sau", () => {
  eq(nos(L("PHẦN III. Câu trả lời ngắn.\n" + [1, 2, 3, 4, 5].map(i => `Câu ${i}. Tính ${i} + ${i}.\nĐáp án:`).join("\n"))), "1s 2s 3s 4s 5s"); const e = L("PHẦN II. Câu trắc nghiệm đúng sai.\nCâu 1. Cho hàm số bậc hai.\na) Đồng biến.\nb) Nghịch biến.\nc) Có cực trị.\nd) Đi qua gốc toạ độ.\nĐáp án:\nPHẦN III. Câu trả lời ngắn.\nCâu 1. Tính 1 + 1.\nĐáp án:\nCâu 2. Tính 2 + 2."); eq(nos(e), "1t 1s 2s"); eq(e.items[0].opts[3], "Đi qua gốc toạ độ.");
});
test("Hướng dẫn chấm là bảng nằm ngay trong file đề; phần làm văn không ghi số câu", () => {
  const e = S.split([...R.lines("ĐỀ NGỮ VĂN 7\nI. ĐỌC HIỂU (4,0 điểm)\nCâu 1 (2,0 điểm). Xác định thể thơ.\nCâu 2 (2,0 điểm). Nêu nội dung chính.\nII. VIẾT (6,0 điểm)\nViết bài văn kể về một người bạn.\nHƯỚNG DẪN CHẤM"), bang([["Phần", "Câu", "Nội dung", "Điểm"], ["I", "1", "Thể thơ lục bát, có căn cứ.", "2,0"], ["", "2", "Ca ngợi tình bạn trong sáng.", "2,0"], ["II", "", "Bố cục ba phần rõ ràng.", "2,0"], ["", "", "Kể chân thật, có cảm xúc.", "4,0"]])]);
  eq(nos(e), "1e 2e 3e"); eq(e.items[2].text, "Viết bài văn kể về một người bạn."); eq(e.items[2].rubric.map(x => x.p).join(), "2,4"); eq(e.items[0].sol, "Thể thơ lục bát, có căn cứ.");
});
test("Tiếng Anh: tên phần bằng số La Mã, True or False thành hai lựa chọn", () => { const e = L("ENGLISH TEST 7\nI. Read and decide True or False.\n1. Mai is twelve.\n2. She lives in Hue.\nII. Choose the best answer.\n3. He ... football.\nA. play\tB. plays\tC. playing\tD. to play\nIII. Rewrite the sentences.\n4. I like cats. (into)\nANSWER KEY\nI. 1. T   2. F\nII. 3. B"); eq(nos(e), "1m 2m 3m 4e"); eq(e.parts.length, 3); eq(e.items[0].opts.join(), "True,False"); eq(ans(e), "A B B -"); });
test("Bảng đáp án dọc, đáp án ghi cùng dòng với tên phần, ghi ngay sau câu, ghi chữ thường", () => {
  const g = d => S.read(d, {}).groups.map(x => x.type + ": " + x.list.map(y => y.no + y.a).join(" ")).join(" / "); eq(g({ blocks: [bang([["Câu", "Đáp án"], ["1", "A"], ["2", "C"], ["3", "B"]])] }), "mc: 1A 2C 3B"); eq(g({ blocks: [bang([["Câu", "Đáp án", "Câu", "Đáp án"], ["1", "A", "3", "B"], ["2", "C", "4", "D"]])] }), "mc: 1A 2C 3B 4D"); eq(g({ blocks: [bang([["Câu", "Ý", "Đáp án"], ["1", "a", "Đ"], ["", "b", "S"], ["", "c", "Đ"], ["", "d", "S"]])] }), "tf: 1ĐSĐS"); eq(g({ blocks: R.lines("I. Trắc nghiệm: 1C 2A 3B\nII. Tự luận\nBài 1. Kẻ thêm đường cao rồi xét hai tam giác vuông bằng nhau, từ đó suy ra điều phải chứng minh.") }).slice(0, 12), "mc: 1C 2A 3B");
  let e = L("Câu 1: Kim loại nào nhẹ nhất?\nA. Sắt    B. Nhôm    C. Chì    D. Đồng (Đáp án: B)\nCâu 2: Kim loại nào lỏng?\n(A) Sắt    (B) Nhôm    (C) Thuỷ ngân    (D) Đồng\n(Đáp án: C)"); eq(ans(e), "B C"); eq(e.items[0].opts[3], "Đồng"); eq(e.items[1].opts.join(), "Sắt,Nhôm,Thuỷ ngân,Đồng");
  e = L("SCIENCE QUIZ\n1. The unit of speed is\na. km    b. m/s    c. kg    d. s\n2. Water boils at\na. 0 C    b. 50 C    c. 100 C    d. 200 C\nANSWER KEY\n1. b   2. (c)"); eq(nos(e), "1m 2m"); eq(ans(e), "B C"); e = L("Bài 1. Đặt tính rồi tính:\na) 12 + 34    b) 56 - 23    c) 7 x 8    d) 63 : 9"); eq(nos(e), "1e"); // ý a, b, c, d của bài tự luận không phải phương án
});
test("Đáp án là công thức trong bảng không bị mất", () => { const e = { parts: [{ name: "" }], items: [1, 2].map(no => ({ no, type: "short", part: 0, opts: [], ans: "", rubric: [], warn: [] })) }, k = S.read({ blocks: [{ t: [["Câu", "Đáp án"], ["1", { m: "\\frac{1}{2}" }], ["2", { m: "0{,}5" }]].map(r => r.map(y => [{ p: [typeof y === "string" ? { t: y } : y] }])) }] }, e); S.apply(e, k); eq(e.items.map(x => x.ans).join(" "), "\\frac{1}{2} 0,5"); });
test("Lệnh toán hay gặp mà KaTeX không có thì được đổi", () => { for (const [a, b] of [["\\systeme{x+y=3,x-y=1}", /\\begin\{cases\}x\+y=3 \\\\ x-y=1/], ["\\cotan x", /\\operatorname\{cotan\}/], ["x=1\\tag{1}", /\\qquad\(1\)/], ["\\begin{split}x&=1\\end{split}", /\\begin\{aligned\}/], ["5\\,\\ohm", /\\Omega/]]) assert.match(X.tex(a), b); });
test("Câu gõ dính ngay sau câu trước vẫn thành câu riêng; chữ nhắc tới câu khác thì không bị cắt", () => {
  const w = (...l) => S.exam({ blocks: l.map(x => ({ p: [].concat(x).map(r => typeof r === "string" ? { t: r } : r) })) }), B = t => ({ t, b: 1 }), C4 = raw`\textbf{Câu 4} (1,0 điểm). Nêu tác dụng của phép so sánh.`, C5 = "\n\n" + raw`\textbf{Câu 5} (1 điểm). Nhận xét.`, C3 = raw`\textbf{Câu 3} (1,0 điểm). Em hiểu gì về dòng sau:\\ \textit{Khói lam bay qua hàng cau}`;
  for (const nối of [" ", "\n", "\n\\noindent "]) { const e = doc("", C3 + nối + C4 + C5); eq(nos(e), "3e 4e 5e", JSON.stringify(nối)); eq(e.items[0].text, "Em hiểu gì về dòng sau:\n<i>Khói lam bay qua hàng cau</i>"); eq(e.items[1].text, "Nêu tác dụng của phép so sánh."); eq(e.items[1].pts, 1); eq(e.items.flatMap(x => x.warn).length, 0); }
  eq(nos(w([B("Câu 3"), " (1 điểm). Nêu thể thơ của bài. ", B("Câu 4"), " (1 điểm). Nêu nội dung chính."], "Câu 5 (1 điểm). Nhận xét.")), "3e 4e 5e"); eq(nos(w("Câu 1 (1 điểm). Nêu thể thơ của bài.", "Câu 2 (1 điểm). Nêu nội dung chính. Câu 3 (2 điểm). Viết đoạn văn.")), "1e 2e 3e");
  const m = w("Câu 1. 2+2=? A. 3 B. 4 C. 5 D. 6 Câu 2. 3+3=? A. 5 B. 6 C. 7 D. 8"); eq(nos(m), "1m 2m"); eq(m.items[0].opts.join(), "3,4,5,6"); const p = w("I. ĐỌC HIỂU (6 điểm)", "Câu 1 (6 điểm). Nêu thể thơ của bài.", ["II. VIẾT (4 điểm) ", B("Câu 2"), " (4 điểm). Viết bài văn."]); eq(nos(p), "1e 2e"); eq(p.parts[1].name, "II. VIẾT (4 điểm)"); eq(p.items[1].part, 1);
  for (const [l, k] of [[["Câu 3. Tính giá trị biểu thức (xem Câu 4).", "Câu 5. Giải phương trình."], "3e 5e"], [["Câu 3. Tính giá trị biểu thức, dùng kết quả của Câu 4. Sau đó nhận xét.", "Câu 5. Giải phương trình."], "3e 5e"], [["Câu 3. Một vật rơi tự do. Câu 4. cũng dùng vật này.", "Câu 4. Tính thời gian rơi."], "3e 4e"], [["PHẦN I. TRẮC NGHIỆM. Thí sinh trả lời từ Câu 1 đến Câu 2.", "Câu 1. 2+2=? A. 3 B. 4 C. 5 D. 6", "Câu 2. 3+3=? A. 5 B. 6 C. 7 D. 8"], "1m 2m"]]) eq(nos(w(...l)), k, l[0]);
  eq(nos(doc("", "\\textbf{Câu 1.} Hãy xem lại\nBài 3. Sau đó tính tổng.\n\n\\textbf{Câu 2.} Tính hiệu.")), "1e 2e"); // câu văn chỉ bị ngắt dòng trong file
  const d = w("Câu 1 (1 điểm). Nêu thể thơ của bài.", "Câu 2 (1 điểm). Nêu nội dung chính.", "HẾT", "Gợi ý: thể thơ lục bát. Câu 3 (1 điểm). Ca ngợi quê hương."); eq(nos(d), "1e 2e"); assert.doesNotMatch(JSON.stringify([d.ctxs, d.items.map(x => x.text)]), /lục bát|Ca ngợi/); // đáp án sau HẾT không thành câu hỏi
});
test("Chú thích cuối trang về nằm ngay dưới đoạn có số đó, đáp án sau chữ HẾT thì không bao giờ lọt theo", () => {
  const N = "Rạ: phần gốc cây lúa còn lại sau khi gặt.", bài = (dấu, sau = "", cuối = "") => doc("", raw`\textbf{Đọc đoạn văn sau:}

Bà nhóm bếp rạ${dấu}, khói lam bay qua hàng cau.
${sau}

\textbf{Thực hiện các yêu cầu sau:}

\textbf{Câu 1.} Đoạn văn kể gì?

\textbf{Câu 2.} Nêu cảm nhận.

\begin{center}HẾT\end{center}
${cuối}`);
  for (const [d, s, c] of [[`\\footnote{${N}}`], [`\\footnote[1]{${N}}`], ["\\footnotemark[1]", `\\footnotetext[1]{${N}}`], ["\\textsuperscript{1}", "", `\\textsuperscript{1} ${N}`], ["\\textsuperscript{1}", `\\let\\thefootnote\\relax\\footnotetext{1. ${N}}`]]) { const e = bài(d, s, c); eq(e.ctxs[0], `<b>Đọc đoạn văn sau:</b>\nBà nhóm bếp rạ<sup>1</sup>, khói lam bay qua hàng cau.\n<sup>1</sup> ${N}\n<b>Thực hiện các yêu cầu sau:</b>`, d); eq(e.notes.length, 0); eq(nos(e), "1e 2e"); }
  const thiếu = bài("\\textsuperscript{1}"); eq(thiếu.notes.length, 1); assert.match(thiếu.notes[0], /"rạ¹" là dấu chú thích/); eq(doc("", "\\textbf{Câu 1.} Diện tích 5 cm\\textsuperscript{2}, sin\\textsuperscript{2}x, 10 mét\\textsuperscript{2}, đồng vị\n\\textsuperscript{14}C.\n\n\\textbf{Câu 2.} Tính.").notes.length, 0); // số mũ không phải chú thích
  const ex = doc("", raw`Đọc đoạn văn sau và trả lời các câu hỏi dưới đây. Bà nhóm bếp rạ\footnote{${N}}, khói lam bay qua hàng cau.
\begin{ex} Từ "lam"\footnote{Lam: màu xanh nhạt.} là từ loại gì? \choice{Danh từ}{\True Tính từ}{Động từ}{Đại từ} \end{ex}`); assert.ok(ex.ctxs[0].endsWith(`<sup>1</sup> ${N}`)); eq(ex.items[0].text, 'Từ "lam"<sup>2</sup> là từ loại gì?\n<sup>2</sup> Lam: màu xanh nhạt.'); eq(ex.items[0].ans, "B");
  const w = (...l) => S.exam({ blocks: l.map(x => ({ p: [].concat(x).map(r => typeof r === "string" ? { t: r } : r) })) }), sup = t => ({ t, v: "sup" }), P = ["Đọc đoạn văn sau:", ["Bà nhóm bếp rạ", sup("1"), ", khói lam bay."]], C = ["Câu 1 (1 điểm). Đoạn văn kể gì?", "Câu 2 (1 điểm). Nêu cảm nhận."];
  const cuốiTrang = w(...P, C[0], [sup("1"), " " + N], C[1]); assert.ok(cuốiTrang.ctxs[0].endsWith(`<sup>1</sup> ${N}`)); eq(cuốiTrang.items[0].text, "Đoạn văn kể gì?"); // lời gõ tay ở cuối trang, lọt giữa hai câu
  for (const l of [[...P, ...C, "HẾT", "1. Rạ là hình ảnh quê hương, thể văn tự sự.", "2. Ca ngợi quê hương."], ["Question 1. Mai went (1) ____ school and she is good (2) ____ maths.", "Question 2. Write a letter.", "THE END", "(1) to school every day", "(2) at maths and physics"]]) { const e = w(...l); assert.doesNotMatch(JSON.stringify([e.ctxs, e.items.map(x => x.text)]), /tự sự|Ca ngợi|every day|physics/); }
});
