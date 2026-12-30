// So công thức khi chấm tự luận: cùng nghĩa thì đúng dù gõ khác nhau, sai dấu thì không được điểm, không hiện mã LaTeX cho cô. Chạy: npm run test:unit
const test = require("node:test"), assert = require("node:assert"), G = require("../server/exam-grade"), F = require("../server/exam-formula"), K = require("../server/lib/katex/katex.min.js"), raw = String.raw, eq = assert.equal;
const cham = (sol, bai, text = "", pts = 1) => G.essay({ pts, text }, typeof sol === "string" ? { sol } : { rubric: sol }, bai), thieu = r => r.ideas.flatMap(x => [...x.miss, ...(x.step || [])]);
// Mỗi mục máy báo thiếu: hoặc là công thức KaTeX dựng được, hoặc là chữ thường không lẫn mã
const sach = r => { for (const m of thieu(r)) { const f = /^\$([^$]+)\$$/.exec(m); if (f) assert.doesNotThrow(() => K.renderToString(f[1], { throwOnError: true, strict: false }), m); else assert.doesNotMatch(m, /\\|frac|mathbb|sqrt|[{}$]/, m); } return r; };
const DE3 = raw`Giải: a) $2x^2-x-15=0$; b) $2x-3<x+3$; c) $\begin{cases}x+y=4\\x-y=2\end{cases}$`, DA3 = raw`a) $x=3$ hoặc $x=-\dfrac52$. b) $x<6$. c) $(x;y)=(3;1)$.`;

test("Câu 3 cô báo: làm đúng thì được trọn 1 điểm, không còn báo thiếu", () => {
  eq(cham(raw`$x=3$ hoặc $x=-\dfrac52$.`, "x = 3 hoặc x = -5/2", "Giải phương trình $2x^2-x-15=0$").p, 1); const r = cham(DA3, "a) x = 3 hoặc x = -5/2\nb) x < 6\nc) (x;y) = (3;1)", DE3); eq(r.p, 1); assert.deepEqual(thieu(r), []); eq(r.ideas.length, 3);
});
test("Câu 4 cô báo: ℕ* và hệ phương trình gõ thường vẫn được trọn điểm", () => {
  const de = "Theo kế hoạch hai tổ làm 600 sản phẩm. Tổ I vượt mức 10%, tổ II vượt mức 20% nên làm được 685 sản phẩm. Tính số sản phẩm mỗi tổ theo kế hoạch.", da = "Gọi số sản phẩm theo kế hoạch của hai tổ là $x,y$ " + raw`$(x,y\in\mathbb N^*)$:` + "\n\n" + raw`$$\begin{cases}x+y=600\\1{,}1x+1{,}2y=685\end{cases}\Rightarrow x=350,\ y=250.$$`;
  for (const b of ["Gọi số sản phẩm theo kế hoạch của hai tổ là x, y (x, y ∈ ℕ*)\nx + y = 600\n1,1x + 1,2y = 685\n=> x = 350, y = 250", "Gọi x, y là số sản phẩm mỗi tổ (x, y thuộc N*). Ta có hệ x + y = 600; 1.1x + 1.2y = 685. Giải ra x = 350, y = 250."]) { const r = cham(da, b, de); eq(r.p, 1, b); assert.deepEqual(r.ideas.flatMap(x => x.miss), []); }
  const r = sach(cham(da, "x = 350, y = 250", de)); assert.ok(r.p < 1, "chỉ ghi kết quả, thiếu hệ phương trình"); assert.ok(r.ideas.flatMap(x => x.miss).includes(raw`$x+y=600$`));
});
test("Cùng một công thức, nhiều cách gõ", () => {
  for (const [da, ...bai] of [
    [raw`$x=-\dfrac52$`, "x = -5/2", "x=−5/2", "x = –2,5", "x = - 5 / 2", raw`x = -\dfrac{5}{2}`, raw`$x=-\frac{5}{2}$`, raw`$x = \frac{-5}{2}$`, "-5/2 = x", "X = -2.5", "x bằng -5/2", "S = {-5/2}"], [raw`$x=\frac{5}{2}$`, "x = 5/2", "x = 2,5", raw`x=\dfrac52`, "x = 2 1/2"], [raw`$x\in\mathbb N$`, "x ∈ ℕ", "x ∈ N", "x thuộc N", raw`$x \in \mathbb{N}$`],
    [raw`$x=3$ hoặc $x=-\dfrac52$`, "x = 3 hoặc -5/2", "S = {3; -5/2}", "x ∈ {-5/2; 3}", "x1 = 3; x2 = -5/2", "x₁ = -5/2, x₂ = 3", "x=3\nx=-5/2", "- x = 3\n- x = -5/2"], [raw`$x\le6$`, "x ≤ 6", "x <= 6", "6 >= x", "x nhỏ hơn hoặc bằng 6", "S = (-∞; 6]"], [raw`$(x;y)=(3;1)$`, "x = 3, y = 1", "(3;1)", "(3, 1)", "x = 3 và y = 1", "x=3 y=1"],
    [raw`$A=2\sqrt3$`, "A = 2√3", "A = 2 căn 3", "A = 2.căn(3)", "A = 2sqrt(3)", "A = √3.2"], [raw`$P=\dfrac{\sqrt x}{\sqrt x-2}$`, "P = √x/(√x - 2)", "P = căn x : (căn x - 2)", "P = 1 + 2/(√x − 2)"], [raw`$\widehat{ABO}=90^\circ$`, "góc ABO = 90°", "∠OBA = 90 độ", "góc abo = 90^0"], [raw`$CD\parallel OA$, $BC\perp OA$`, "CD // OA, BC ⊥ OA", "OA song song với DC, OA vuông góc với BC"],
    [raw`$h\approx3{,}63$ m`, "h ≈ 3,63m", "h = 3.63 (m)", "h = 3,625 m"], [raw`$u_{10}=1-3\cdot10=-29$`, "u10 = 1 - 3.10 = -29", "u_10 = -29"], [raw`$x=\dfrac{1\pm\sqrt5}{2}$`, "x = (1 ± √5)/2", "x1 = (1-√5)/2; x2 = (1+√5)/2"], [raw`$D=\mathbb R\setminus\{1\}$`, "D = R\\{1}", "D = ℝ∖{1}"], [raw`$U=IR=12$ V`, "U = I.R = 12V", "U = 12 V"]
  ]) for (const b of bai) { const r = sach(cham(da, b)); eq(r.p, 1, `${da} so với ${b}: thiếu ${thieu(r)}`); }
});
test("Làm sai thì không được điểm oan: sai dấu âm, ngược chiều, đảo nghiệm, tính nhầm", () => {
  for (const [da, bai, max, de] of [[raw`$x=-\dfrac52$`, "x = 5/2", 0], [raw`$x=3$ hoặc $x=-\dfrac52$`, "x = 3 hoặc x = 5/2", 0.5], [raw`$x=3$ hoặc $x=-\dfrac52$`, "x = -3 hoặc x = 5/2", 0], [raw`$x<6$`, "x > 6", 0], [raw`$x<6$`, "x ≤ 6", 0], [raw`$(x;y)=(3;1)$`, "(x;y) = (1;3)", 0], [raw`$A=\sqrt3$`, "A = 3", 0], [raw`$P=\dfrac{\sqrt x}{\sqrt x-2}$`, "P = √x/(√x + 2)", 0], [raw`$h=4\sin65^\circ\approx3{,}63$ m`, "h = 4.sin65° ≈ 3,36 m", 0.25], [raw`$x\in\{0;1\}$`, "x ∈ {0;1;2;3}", 0.5], [DA3, "a) x = -3 hoặc x = 5/2\nb) x > 6\nc) (x;y) = (1;3)", 0, DE3]]) { const r = sach(cham(da, bai, de)); assert.ok(r.p <= max, `${da} so với ${bai}: được ${r.p}`); assert.ok(thieu(r).length > 0, bai); }
});
test("Chép lại đề hay dừng giữa chừng thì chưa có điểm kết quả", () => {
  const de = raw`Rút gọn $A=\sqrt{12}+\sqrt{27}-\sqrt{48}$`, da = raw`$A=2\sqrt3+3\sqrt3-4\sqrt3=\sqrt3$`; eq(cham(da, "A = √12 + √27 - √48", de).p, 0); assert.ok(cham(da, "A = √12 + √27 − √48 = 2√3 + 3√3 − 4√3 = 3√3", de).p <= 0.25); eq(cham(da, "A = √12 + √27 − √48 = (2 + 3 − 4)√3 = √3", de).p, 1);
  eq(cham("a) $x=7$", "x + 3 = 10 và 2x - 1 = 7", "Tìm $x$ biết $x+3=10$").p, 0); const r = sach(cham(da, "A = √3", de)); eq(r.p, 1, "kết quả đúng"); assert.deepEqual(r.ideas[0].miss, []); eq(r.ideas[0].step.length, 1, "nhắc cô là em không ghi bước");
});
test("Chỗ còn thiếu hiện bằng công thức, không hiện mã LaTeX", () => {
  const r = sach(cham(DA3, "a) x = 3", DE3)); assert.ok(r.ideas[0].miss.includes(raw`$x=-\dfrac{5}{2}$`)); assert.ok(Math.abs(r.ideas[0].p - r.ideas[0].max / 2) < 0.011, "đúng một trong hai nghiệm thì được nửa điểm ý đó");
  sach(cham(raw`Với $x\in\mathbb N^*$, $\dfrac{\sqrt[3]{x}}{\overline{AB}}\ge\sum\limits_{i=1}^{n}x_i$ và $\vec{u}\perp\overrightarrow{AB}$; $S=\left[\begin{aligned}&x=1\\&x=2\end{aligned}\right.$; $\lim\limits_{x\to1^+}f(x)=+\infty$; $\ce{Fe + 2HCl -> FeCl2 + H2}$; $\{x\mid x>1\}$ \unknowncmd{a}`, "không biết"));
});
test("Đáp án có thang điểm từng ý: thiếu bước nào trừ đúng bước đó", () => { const k = [{ t: raw`$(x-3)(2x+5)=0$`, p: 0.5 }, { t: raw`$x=3$`, p: 0.25 }, { t: raw`$x=-\dfrac52$`, p: 0.25 }], de = "Giải phương trình $2x^2-x-15=0$"; eq(cham(k, "(x-3)(2x+5) = 0 => x = 3 hoặc x = -5/2", de).p, 1); eq(cham(k, "(x-3)(2x+5) = 0 => x = 3 hoặc x = 5/2", de).p, 0.75); });
test("Làm cách khác mà đúng: đặt ẩn tên khác, lập phương trình kiểu khác, ký hiệu có chỉ số", () => {
  const de = "Hai tổ theo kế hoạch làm 600 sản phẩm. Tổ I vượt mức 10%, tổ II vượt mức 20% nên làm được 685 sản phẩm. Tính số sản phẩm mỗi tổ theo kế hoạch.", da = raw`Ta có hệ $\begin{cases}x+y=600\\1{,}1x+1{,}2y=685\end{cases}\Rightarrow x=350,\ y=250.$`;
  for (const b of ["Gọi a, b là số sản phẩm mỗi tổ: a + b = 600 và 1,1a + 1,2b = 685. Suy ra a = 350; b = 250.", "x + y = 600\n0,1x + 0,2y = 85\nx = 350\ny = 250", "Tổ I làm x, tổ II làm 600 - x. Ta có 1,1x + 1,2(600 - x) = 685 => x = 350. Vậy tổ I 350, tổ II 250 sản phẩm"]) eq(cham(da, b, de).p, 1, b); assert.ok(cham(da, "x + y = 600; x = 350; y = 250", de).p < 1, "thiếu một phương trình"); assert.ok(cham(da, "a + b = 600; a = 300; b = 300", de).p <= 0.25);
  eq(cham(raw`Điện trở tương đương: $R=R_1+R_2=10+20=30\,\Omega$` + "\n" + raw`Cường độ dòng điện: $I=\dfrac UR=\dfrac{12}{30}=0{,}4$ A`, "Rtđ = R1 + R2 = 10 + 20 = 30 (Ω)\nI = U/Rtđ = 12/30 = 0,4 (A)", "Cho R1 = 10Ω nối tiếp R2 = 20Ω, U = 12V. Tính cường độ dòng điện.").p, 1); eq(cham("25 . 17 . 4 = (25 . 4) . 17 = 100 . 17 = 1700", "25.4.17 = 100.17 = 1 700", "Tính nhanh: 25 . 17 . 4").p, 1); eq(cham("x^2 - 4 = (x - 2)(x + 2)", "(x+2)(x-2)", "Phân tích x^2 - 4 thành nhân tử").p, 1); eq(cham("x^2 - 4 = (x - 2)(x + 2)", "x^2 - 4", "Phân tích x^2 - 4 thành nhân tử").p, 0);
});
test("Trả lời ngắn: đáp án viết LaTeX, em gõ thường", () => {
  for (const [k, a, r] of [[raw`$\dfrac52$`, "5/2", 1], [raw`$-\dfrac52$`, "-2,5", 1], [raw`$-\dfrac52$`, "2,5", 0], [raw`\frac{\sqrt2}{2}`, "1/√2", 1], ["$2\\sqrt3$", "2 căn 3", 1], ["{1;2}", "{2; 1}", 1], ["{1;2}", "{1;2;3}", 0], ["x > 3", "3 < x", 1], ["x > 3", "x ≥ 3", 0], ["(1;2)", "(2;1)", 0], ["12", "3*4", 0], ["A", "B", 0], ["Hà Nội", "Huế", 0], [raw`$x\in\mathbb N$`, "x ∈ N", 1]]) eq(G.short(k, a), !!r, `${k} so với ${a}`);
});
test("Bài gõ lung tung hay dài bất thường: không lỗi, không treo", () => {
  const l = ["(", "√", "1 1/2 ", "x=1 ", "$", raw`\frac`, raw`\dfrac52 `, raw`\left(`, "{", "|", "π", "1.000.000.", "=", "f(", "x∈{", "- ", "5m", "căn "]; let s = 7; const n = k => (s = s * 48271 % 2147483647) % k, t = Date.now(); for (const x of l) sach(cham(DA3, x.repeat(6000 / x.length | 0), DE3)); for (let i = 0; i < 400; i++) { let a = ""; for (let k = n(40) + 1; k--;) a += l[n(l.length)]; const r = sach(cham(a, "x = 3 hoặc x = -5/2")); assert.ok(r.p === null || r.p >= 0 && r.p <= 1); assert.ok(cham(DA3, a, DE3).p <= 1); G.short(a, "5/2"); G.short("5/2", a); } assert.ok(Date.now() - t < 20000);
});
