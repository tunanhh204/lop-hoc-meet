// Đổi công thức trong file đề sang LaTeX: Word (OMML), MathType và Equation Editor (MTEF nằm trong file OLE), trang web và LibreOffice (MathML).
// Chạy trong trình duyệt của cô; Node dùng lại để kiểm thử. Kết quả là chuỗi LaTeX mà KaTeX hiểu.
const ExamMath = (() => {
  // ---- Đọc XML ----
  const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" };
  const dec = s => s.includes("&") ? s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === "#" ? cp(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m) : s;
  const cp = n => n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
  function xml(s, auto) { // auto: thẻ HTML hay thiếu thẻ đóng (li, p, td, tr)
    const root = { n: "#", a: {}, c: [] }, st = [root]; let cur = root;
    const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?[^>]*>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:"[^"]*"|'[^']*'|[^"'>])*)>|([^<]+)/g;
    for (let m; (m = re.exec(s));) {
      if (m[5] !== undefined) cur.c.push(dec(m[5])); else if (m[1] !== undefined) cur.c.push(m[1]);
      else if (m[3]) {
        const own = /\/\s*$/.test(m[4]), n = { n: m[3], a: {}, c: [] }, z = auto && auto[m[3].toLowerCase()]; if (z) { let k = 0; for (let i = st.length - 1; i > 0; i--) { const t = st[i].n.toLowerCase(); if (z[1].includes(t)) break; if (z[0].includes(t)) k = i; } if (k) { st.length = k; cur = st[k - 1]; } } for (const x of m[4].matchAll(/([^\s=/]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) n.a[x[1]] = dec(x[2] ?? x[3]);
        cur.c.push(n); if (!own) { st.push(n); cur = n; }
      } else if (m[2]) { const i = st.findLastIndex(x => x.n === m[2]); if (i > 0) { st.length = i; cur = st[i - 1]; } }
    }
    return root;
  }
  const kid = (n, name) => n && n.c.find(x => x.n === name), kids = (n, name) => n ? n.c.filter(x => x.n === name) : [];
  const text = n => typeof n === "string" ? n : n ? n.c.map(text).join("") : "";
  const find = (n, name) => { for (const x of n ? n.c : []) if (x.n) { if (x.n === name) return x; const y = find(x, name); if (y) return y; } };

  // ---- Ký hiệu ----
  const U = {};
  const add = (chars, names) => { const c = [...chars], n = names.split(" "); c.forEach((x, i) => { U[x] = n[i]; }); };
  add("αβγδεζηθικλμνξοπρςστυφχψω", "\\alpha \\beta \\gamma \\delta \\varepsilon \\zeta \\eta \\theta \\iota \\kappa \\lambda \\mu \\nu \\xi o \\pi \\rho \\varsigma \\sigma \\tau \\upsilon \\varphi \\chi \\psi \\omega");
  add("ϕϑϖϱϵΓΔΘΛΞΠΣΥΦΨΩµ∆", "\\phi \\vartheta \\varpi \\varrho \\epsilon \\Gamma \\Delta \\Theta \\Lambda \\Xi \\Pi \\Sigma \\Upsilon \\Phi \\Psi \\Omega \\mu \\Delta");
  add("−–×÷±∓·⋅∙•∘≤≥⩽⩾≦≧≠≈≡≅∼≃∝∞∈∉∋⊂⊃⊆⊇⊄⊅⊈⊉⊊⊋∪∩∅∖∀∃∄¬∧∨⊕⊗⊖⊙", "- - \\times \\div \\pm \\mp \\cdot \\cdot \\bullet \\bullet \\circ \\le \\ge \\leqslant \\geqslant \\leqq \\geqq \\ne \\approx \\equiv \\cong \\sim \\simeq \\propto \\infty \\in \\notin \\ni \\subset \\supset \\subseteq \\supseteq \\not\\subset \\not\\supset \\nsubseteq \\nsupseteq \\subsetneq \\supsetneq \\cup \\cap \\varnothing \\setminus \\forall \\exists \\nexists \\neg \\wedge \\vee \\oplus \\otimes \\ominus \\odot");
  add("⇒⇐⇔→←↔↑↓↕↗↘↖↙↦⟶⟵⟷⟹⟸⟺⇌⇋⇄⇆⇑⇓⇀↼⇁↽", "\\Rightarrow \\Leftarrow \\Leftrightarrow \\to \\leftarrow \\leftrightarrow \\uparrow \\downarrow \\updownarrow \\nearrow \\searrow \\nwarrow \\swarrow \\mapsto \\longrightarrow \\longleftarrow \\longleftrightarrow \\Longrightarrow \\Longleftarrow \\Longleftrightarrow \\rightleftharpoons \\leftrightharpoons \\rightleftarrows \\leftrightarrows \\Uparrow \\Downarrow \\rightharpoonup \\leftharpoonup \\rightharpoondown \\leftharpoondown");
  add("∂∇∠∡⊥∥∦△▵□◊★…⋯⋮⋱√∫∬∭∮∑∏∐⋃⋂ℝℕℤℚℂℙℓℏℜℑℵ′″‴‖⌊⌋⌈⌉⟨⟩〈〉≪≫≺≻≼≽∴∵≲≳≰≱∣∤", "\\partial \\nabla \\angle \\measuredangle \\perp \\parallel \\nparallel \\triangle \\triangle \\square \\lozenge \\star \\ldots \\cdots \\vdots \\ddots \\surd \\int \\iint \\iiint \\oint \\sum \\prod \\coprod \\bigcup \\bigcap \\mathbb{R} \\mathbb{N} \\mathbb{Z} \\mathbb{Q} \\mathbb{C} \\mathbb{P} \\ell \\hbar \\Re \\Im \\aleph ' '' ''' \\| \\lfloor \\rfloor \\lceil \\rceil \\langle \\rangle \\langle \\rangle \\ll \\gg \\prec \\succ \\preceq \\succeq \\therefore \\because \\lesssim \\gtrsim \\nleq \\ngeq \\mid \\nmid");
  Object.assign(U, { "{": "\\{", "}": "\\}", "%": "\\%", "#": "\\#", "&": "\\&", "_": "\\_", "$": "\\$", "\\": "\\backslash", "~": "\\sim", "^": "\\wedge", "°": "^{\\circ}", "º": "^{\\circ}", "²": "^{2}", "³": "^{3}", "¹": "^{1}", "½": "\\frac{1}{2}", "¼": "\\frac{1}{4}", "¾": "\\frac{3}{4}", "\u00a0": "\\ ", "\u2009": "\\,", "\u200a": "", "\u200b": "", "\u2002": "\\ ", "\u2003": "\\quad", "\u2061": "", "\u2062": "", "\u2063": "", "\u2064": "", "\u00ad": "", "\ufeff": "", "∗": "*", "‒": "-", "‑": "-", "“": "``", "”": "''", "‘": "`", "’": "'" });
  const FN = new Set(["sin", "cos", "tan", "cot", "sec", "csc", "arcsin", "arccos", "arctan", "sinh", "cosh", "tanh", "log", "ln", "lg", "lim", "max", "min", "sup", "inf", "exp", "det", "dim", "gcd", "deg", "arg", "ker", "tg", "cotg", "arctg", "ctg", "limsup", "liminf"]);
  const KNOWN = new Set(["tg", "cotg", "arctg", "ctg"]); // KaTeX hiểu \tg, \cotg, \arctg, \ctg
  const J = a => { let s = ""; for (const x of a) if (x) s += (/\\[a-zA-Z]+$/.test(s) && /^[a-zA-Z]/.test(x) ? " " : "") + x; return s; }; // ghép mà không dính tên lệnh với chữ sau
  const ch = c => U[c] ?? c, esc = s => s.normalize("NFC").replace(/[\\{}%#&_$~^]/g, c => ({ "\\": "\\backslash ", "~": "\\textasciitilde ", "^": "\\textasciicircum " }[c] || "\\" + c));
  const T = s => s.trim() ? `\\text{${esc(s)}}` : s ? "\\ " : "";
  const VN = /[À-ÖØ-öø-ÿĂăĐđĨĩŨũƠơƯưẠ-ỹ]/, WORDS = "khi|hay|hoặc|nếu|thì|và|với|mà|là|suy ra|do đó|trong đó";
  const up = (n, s = "") => { const x = n.toLowerCase(); return (FN.has(x) && x === n ? "\\" + n : `\\mathrm{${n}}`) + s; };
  // Một chuỗi chữ gõ thẳng trong ô công thức: tách tên hàm, chữ Việt, ký hiệu.
  function plain(s) {
    const out = [], re = new RegExp(`(\\s*(?:(?<=^|\\s)(?:${WORDS})(?=\\s|$)|[A-Za-z]*[À-ÖØ-öø-ÿĂăĐđĨĩŨũƠơƯưẠ-ỹ][A-Za-zÀ-ÖØ-öø-ÿĂăĐđĨĩŨũƠơƯưẠ-ỹ]*)(?:\\s+[A-Za-zÀ-ÖØ-öø-ÿĂăĐđĨĩŨũƠơƯưẠ-ỹ]{2,})*\\s*)|(arcsin|arccos|arctan|sin|cos|tan|cot|log|ln|lim|max|min)(?![a-z]{2})|([\\s\\S])`, "gu");
    s = s.normalize("NFC"); for (const m of s.matchAll(re)) out.push(m[1] ? T(m[1]) : m[2] ? "\\" + m[2] : m[3] === " " ? /\d $/.test(s.slice(0, m.index + 1)) && /^ [a-zA-Z]/.test(s.slice(m.index)) ? "\\," : "" : ch(m[3])); // "5 m" giữ khoảng cách giữa số và đơn vị
    return J(out);
  }
  const tall = s => /\\(frac|dfrac|tfrac|sqrt|int|iint|iiint|oint|sum|prod|begin|lim|over|under|wide|big|binom|cancel|xright|xleft)|\^|_/.test(s);
  const FENCE = { "(": "(", ")": ")", "[": "[", "]": "]", "{": "\\{", "}": "\\}", "|": "|", "‖": "\\|", "∥": "\\|", "⟨": "\\langle", "⟩": "\\rangle", "〈": "\\langle", "〉": "\\rangle", "⌊": "\\lfloor", "⌋": "\\rfloor", "⌈": "\\lceil", "⌉": "\\rceil", "/": "/", "↑": "\\uparrow", "↓": "\\downarrow", "⟦": "[\\![", "⟧": "]\\!]" };
  const fence = (l, s, r) => {
    const a = l ? FENCE[l] ?? ch(l) : "", b = r ? FENCE[r] ?? ch(r) : "";
    return tall(s) || !a || !b ? J(["\\left" + (a || "."), s]) + "\\right" + (b || ".") : J([a, s, b]);
  };
  const rows = list => list.length === 1 ? list[0] : `\\begin{array}{l}${list.join(" \\\\ ")}\\end{array}`;
  const BIG = { "∑": "\\sum", "∏": "\\prod", "∐": "\\coprod", "⋃": "\\bigcup", "⋂": "\\bigcap", "∪": "\\bigcup", "∩": "\\bigcap", "∫": "\\int", "∬": "\\iint", "∭": "\\iiint", "∮": "\\oint", "⋁": "\\bigvee", "⋀": "\\bigwedge", "⨁": "\\bigoplus", "⨂": "\\bigotimes" };
  const ACC = { "̂": "\\hat", "^": "\\hat", "ˆ": "\\hat", "̃": "\\tilde", "~": "\\tilde", "˜": "\\tilde", "̅": "\\bar", "¯": "\\bar", "‾": "\\bar", "_": "\\bar", "⃗": "\\vec", "→": "\\vec", "⃑": "\\vec", "⃖": "\\overleftarrow", "←": "\\overleftarrow", "⃡": "\\overleftrightarrow", "↔": "\\overleftrightarrow", "̇": "\\dot", "˙": "\\dot", "̈": "\\ddot", "¨": "\\ddot", "⃛": "\\dddot", "̆": "\\breve", "˘": "\\breve", "̌": "\\check", "ˇ": "\\check", "́": "\\acute", "̀": "\\grave", "⌢": "\\arc", "⏜": "\\arc", "̑": "\\arc" };
  const WIDE = { "\\hat": "\\widehat", "\\tilde": "\\widetilde", "\\bar": "\\overline", "\\vec": "\\overrightarrow" };
  const one = s => /^(\\[a-zA-Z]+|[^\\{}])$/.test(s); // chỉ một ký tự
  const accent = (c, s) => { const a = ACC[c]; return !a ? `\\overset{${ch(c)}}{${s}}` : a === "\\arc" ? `\\overset{\\frown}{${s}}` : `${one(s) ? a : WIDE[a] || a}{${s}}`; };
  const script = (b, lo, hi) => J([b, lo ? `_{${lo}}` : "", hi ? /^'+$/.test(hi) ? hi : `^{${hi}}` : ""]);
  const base = s => !s ? "{}" : one(s) || /^\\(mathrm|text|mathbf|overline|vec|widehat|overrightarrow|hat|bar|mathbb)\{[^{}]*\}$/.test(s) || /^\([^()]*\)$/.test(s) || /^\\left.*\\right\S+$/.test(s) && s.indexOf("\\right") === s.lastIndexOf("\\right") ? s : `{${s}}`;
  const LIMS = /^\\(lim|max|min|sup|inf|limsup|liminf|det|gcd)$/;
  const tidy = s => s.replace(/\^\{\\(?:text|mathrm)\{[o0]\}\}|\^\{o\}/g, "^{\\circ}").replace(/\\text\{([^{}]*)\}\\text\{([^{}]*)\}/g, "\\text{$1$2}").replace(/ {2,}/g, " ").replace(/^(\\ |\s)+|(\\ |\s)+$/g, m => m.endsWith("\\ ") && 0 ? m : "").trim();

  // ---- Công thức gõ bằng Word ----
  const val = (n, k) => { const x = kid(n, k); return x ? x.a["m:val"] ?? x.a["w:val"] ?? "" : undefined; }, on = v => v !== undefined && !/^(0|off|false)$/.test(v);
  const MO = {
    "m:r": n => {
      const p = kid(n, "m:rPr"), s = n.c.filter(x => x.n === "m:t" || x.n === "w:t").map(text).join(""), sty = val(p, "m:sty"), scr = val(p, "m:scr"); if (!s) return "";
      if (p && kid(p, "m:nor") && on(val(p, "m:nor"))) return /^[\d\s.,;:()+=<>-]*$/.test(s) ? plain(s) : T(s);
      if (scr && scr !== "roman") { const f = { "double-struck": "\\mathbb", script: "\\mathscr", fraktur: "\\mathfrak", "sans-serif": "\\mathsf", monospace: "\\mathtt" }[scr]; if (f) return J([...s].map(c => /[A-Za-z]/.test(c) ? `${f}{${c}}` : ch(c))); }
      if (sty === "p" && /^[A-Za-z]{2,}$/.test(s.trim())) return up(s.trim());
      const x = plain(s.replace(/&/g, "")); return sty === "b" || sty === "bi" ? `${sty === "b" ? "\\mathbf" : "\\boldsymbol"}{${x}}` : x;
    },
    "m:f": n => { const a = E(n, "m:num"), b = E(n, "m:den"), t = val(kid(n, "m:fPr"), "m:type"); return t === "lin" || t === "skw" ? J([base(a), "/", base(b)]) : t === "noBar" ? `\\genfrac{}{}{0pt}{}{${a}}{${b}}` : `\\frac{${a}}{${b}}`; },
    "m:sSup": n => script(base(E(n, "m:e")), "", E(n, "m:sup")), "m:sSub": n => script(base(E(n, "m:e")), E(n, "m:sub")), "m:sSubSup": n => script(base(E(n, "m:e")), E(n, "m:sub"), E(n, "m:sup")),
    "m:sPre": n => script("{}", E(n, "m:sub"), E(n, "m:sup")) + base(E(n, "m:e")),
    "m:rad": n => { const d = E(n, "m:deg"), h = kid(kid(n, "m:radPr"), "m:degHide"); return d && !(h && on(h.a["m:val"] ?? "1")) ? `\\sqrt[${d}]{${E(n, "m:e")}}` : `\\sqrt{${E(n, "m:e")}}`; },
    "m:nary": n => { const p = kid(n, "m:naryPr"), c = val(p, "m:chr") ?? "∫", op = BIG[c] || ch(c), loc = val(p, "m:limLoc"), lo = E(n, "m:sub"), hi = E(n, "m:sup"); return J([script(op + ((lo || hi) && loc === "undOvr" && /int/.test(op) ? "\\limits" : ""), lo, hi), E(n, "m:e")]); },
    "m:d": n => { const p = kid(n, "m:dPr"), l = val(p, "m:begChr") ?? "(", r = val(p, "m:endChr") ?? ")", s = val(p, "m:sepChr") ?? "|"; return fence(l, J(kids(n, "m:e").flatMap((x, i) => i ? [ch(s), X(x)] : [X(x)])), r); },
    "m:func": n => { const f = E(n, "m:fName"), e = E(n, "m:e"); return J([f, e]); },
    "m:limLow": n => { const b = E(n, "m:e"), l = E(n, "m:lim"); return LIMS.test(b) ? `${b}_{${l}}` : /^\\underbrace/.test(b) ? `${b}_{${l}}` : `\\underset{${l}}{${b}}`; },
    "m:limUpp": n => { const b = E(n, "m:e"), l = E(n, "m:lim"); return /^\\overbrace/.test(b) ? `${b}^{${l}}` : /^\\(to|rightarrow|longrightarrow)$/.test(b) ? `\\xrightarrow{${l}}` : /^\\rightleftharpoons$/.test(b) ? `\\xrightleftharpoons{${l}}` : `\\overset{${l}}{${b}}`; },
    "m:m": n => `\\begin{matrix}${kids(n, "m:mr").map(r => kids(r, "m:e").map(X).join(" & ")).join(" \\\\ ")}\\end{matrix}`,
    "m:eqArr": n => rows(kids(n, "m:e").map(X)),
    "m:acc": n => accent(val(kid(n, "m:accPr"), "m:chr") ?? "̂", E(n, "m:e")),
    "m:bar": n => `${val(kid(n, "m:barPr"), "m:pos") === "top" ? "\\overline" : "\\underline"}{${E(n, "m:e")}}`,
    "m:borderBox": n => { const p = kid(n, "m:borderBoxPr"); return p && ["m:strikeBLTR", "m:strikeTLBR", "m:strikeH"].some(k => kid(p, k)) ? `\\cancel{${E(n, "m:e")}}` : `\\boxed{${E(n, "m:e")}}`; },
    "m:groupChr": n => { const p = kid(n, "m:groupChrPr"), c = val(p, "m:chr") ?? "⏟", t = val(p, "m:pos") === "top", e = E(n, "m:e"); return c === "⏟" ? `\\underbrace{${e}}` : c === "⏞" ? `\\overbrace{${e}}` : /[→⟶]/.test(c) ? (t ? `\\underset{${e}}{\\longrightarrow}` : `\\xrightarrow{${e}}`) : t ? `\\overset{${ch(c)}}{${e}}` : `\\underset{${ch(c)}}{${e}}`; },
    "m:phant": n => `\\phantom{${E(n, "m:e")}}`
  };
  const X = n => J(n.c.map(x => !x.n ? "" : MO[x.n] ? MO[x.n](x) : /Pr$/.test(x.n) || x.n === "w:del" ? "" : X(x)));
  const E = (n, k) => { const x = kid(n, k); return x ? X(x) : ""; };
  const omml = n => tidy(X(n));

  // ---- MathML ----
  function mathml(n) {
    const tag = x => (x.n || "").replace(/^.*:/, ""), ks = x => x.c.filter(y => y.n), g = x => x ? M(x) : "", all = x => J(ks(x).map(M));
    const strip = x => { while (/^(mrow|mstyle|mpadded)$/.test(tag(x)) && ks(x).length === 1) x = ks(x)[0]; return x; };
    const over = (b, t, lo) => { const s = text(t).trim(), x = M(b); if (lo) return LIMS.test(x) || /^\\(sum|prod|int|iint|iiint|oint|bigcup|bigcap|coprod)/.test(x) ? `${x}_{${M(t)}}` : /^[_¯̲]$/.test(s) ? `\\underline{${x}}` : s === "⏟" ? `\\underbrace{${x}}` : /^\\(to|rightarrow|longrightarrow)$/.test(x) ? `\\xrightarrow[${M(t)}]{}` : `\\underset{${M(t)}}{${x}}`; return ACC[s] && s !== "" ? accent(s, x) : s === "⏞" ? `\\overbrace{${x}}` : /^\\(sum|prod|int|bigcup|bigcap)/.test(x) ? `${x}^{${M(t)}}` : /^\\(to|rightarrow|longrightarrow)$/.test(x) ? `\\xrightarrow{${M(t)}}` : `\\overset{${M(t)}}{${x}}`; };
    function M(x) {
      const c = ks(x), s = () => text(x).replace(/\s+/g, " ").trim();
      switch (tag(x)) {
        case "semantics": { const t = c.find(y => tag(y) === "annotation" && /tex/i.test(y.a.encoding || "")); return t ? text(t).trim() : g(c[0]); }
        case "annotation": case "annotation-xml": case "none": case "mprescripts": case "malignmark": case "maligngroup": return "";
        case "mi": { const t = s(), v = x.a.mathvariant || ""; if (/double-struck/.test(v)) return J([...t].map(k => `\\mathbb{${k}}`)); if (/script/.test(v)) return `\\mathscr{${t}}`; if (/fraktur/.test(v)) return `\\mathfrak{${t}}`; const o = VN.test(t) ? T(t) : [...t].length > 1 ? (FN.has(t) ? "\\" + t : /^[A-Za-z]+$/.test(t) ? `\\mathrm{${t}}` : plain(t)) : ch(t); return /bold/.test(v) ? `\\mathbf{${o}}` : o; }
        case "mn": return s().replace(/[%#&_$]/g, "\\$&"); case "mtext": case "ms": { const t = text(x); return /^\s*$/.test(t.replace(/\u200b/g, "")) ? "" : T(t.replace(/\u200b/g, "")); }
        case "mo": { const t = s(); return BIG[t] && !/[∪∩]/.test(t) ? BIG[t] : FN.has(t) ? "\\" + t : [...t].map(ch).join(""); }
        case "mspace": return parseFloat(x.a.width) >= 1 ? "\\quad" : "";
        case "mfrac": return parseFloat(x.a.linethickness) === 0 ? `\\genfrac{}{}{0pt}{}{${g(c[0])}}{${g(c[1])}}` : x.a.bevelled === "true" ? J([base(g(c[0])), "/", base(g(c[1]))]) : `\\frac{${g(c[0])}}{${g(c[1])}}`;
        case "msqrt": return `\\sqrt{${all(x)}}`; case "mroot": return `\\sqrt[${g(c[1])}]{${g(c[0])}}`;
        case "msup": return script(base(g(c[0])), "", g(c[1])); case "msub": return script(base(g(c[0])), g(c[1])); case "msubsup": return script(base(g(c[0])), g(c[1]), g(c[2]));
        case "munder": return over(c[0], c[1], true); case "mover": return over(c[0], strip(c[1]));
        case "munderover": { const b = M(c[0]); return LIMS.test(b) || /^\\(sum|prod|int|iint|iiint|oint|bigcup|bigcap|coprod)/.test(b) ? script(b, M(c[1]), M(c[2])) : /arrow|\\to$/.test(b) ? `\\xrightarrow[${M(c[1])}]{${M(c[2])}}` : `\\underset{${M(c[1])}}{\\overset{${M(c[2])}}{${b}}}`; }
        case "mmultiscripts": { const i = c.findIndex(y => tag(y) === "mprescripts"), pre = i < 0 ? [] : c.slice(i + 1), post = c.slice(1, i < 0 ? undefined : i), pair = a => { const o = []; for (let k = 0; k < a.length; k += 2) o.push([g(a[k]), g(a[k + 1])]); return o; }; return J([...pair(pre).map(([l, h]) => script("{}", l, h)), base(g(c[0])), ...pair(post).map(([l, h]) => script("", l, h))]); }
        case "mfenced": { const sep = (x.a.separators ?? ",").replace(/\s/g, ""); return fence(x.a.open ?? "(", J(c.flatMap((y, i) => i ? [ch(sep[Math.min(i - 1, sep.length - 1)] || ""), M(y)] : [M(y)])), x.a.close ?? ")"); }
        case "mtable": { const r = c.map(y => ks(y).map(M)); return r.every(y => y.length <= 1) ? rows(r.map(y => y[0] || "")) : `\\begin{matrix}${r.map(y => y.join(" & ")).join(" \\\\ ")}\\end{matrix}`; }
        case "menclose": return /strike/.test(x.a.notation || "") ? `\\cancel{${all(x)}}` : /top|actuarial/.test(x.a.notation || "") ? `\\overline{${all(x)}}` : `\\boxed{${all(x)}}`;
        case "mphantom": return `\\phantom{${all(x)}}`;
        case "mrow": case "mstyle": { // ngoặc nhọn hoặc ngoặc vuông mở đầu hệ phương trình
          const o = c.filter(y => !/^(malignmark|maligngroup)$/.test(tag(y))), a = o[0] && tag(o[0]) === "mo" ? text(o[0]).trim() : "", z = o.length > 1 && tag(o[o.length - 1]) === "mo" ? text(o[o.length - 1]).trim() : "";
          if (/^[{[|(⟨⌊⌈‖]$/.test(a) && o[0].a.stretchy !== "false") { if (/^[}\]|)⟩⌋⌉‖]$/.test(z)) return fence(a, J(o.slice(1, -1).map(M)), z); if (/^[{[]$/.test(a) && o.some(y => find({ c: [y] }, y.n.replace(/[^:]*$/, "mtable")))) return fence(a, J(o.slice(1).map(M)), ""); }
          return J(o.map(M));
        }
        default: return all(x);
      }
    }
    return tidy(M(n));
  }

  const ws = (s, i) => { while (i < s.length && /\s/.test(s[i])) i++; return i; };
  // Đọc { … } cân ngoặc bắt đầu ở i. Trả về [nội dung, vị trí sau]
  function group(s, i, a = "{", b = "}") { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === "\\") { k++; continue; } if (s[k] === a) d++; else if (s[k] === b && !--d) return [s.slice(i + 1, k), k + 1]; } return [s.slice(i + 1), s.length]; }
  function arg(s, i) { i = ws(s, i); if (s[i] === "{") return group(s, i); if (s[i] === "\\") { const m = /^\\([a-zA-Z]+|.)/s.exec(s.slice(i, i + 60)); return m ? [m[0], i + m[0].length] : ["", i]; } return i < s.length ? [s[i], i + 1] : ["", i]; }
  function opt(s, i) { const k = ws(s, i); if (s[k] !== "[") return [null, i]; let d = 0; for (let j = k; j < s.length; j++) { if (s[j] === "\\") { j++; continue; } if (s[j] === "{") j = group(s, j)[1] - 1; else if (s[j] === "[") d++; else if (s[j] === "]" && !--d) return [s.slice(k + 1, j), j + 1]; } return [null, i]; }
  const args = (s, i, n) => { const o = []; for (let k = 0; k < n; k++) { const [a, j] = arg(s, i); o.push(a); i = j; } return [o, i]; };
  // ---- LaTeX gõ sẵn (file .tex, hoặc MathType chép ra dạng LaTeX): đổi các lệnh KaTeX không có ----
  function tex(s) {
    const wrap = (name, n, f) => { let i = 0, out = ""; const re = new RegExp(`\\\\${name}(?![a-zA-Z])`, "g"); for (let m; (re.lastIndex = i, m = re.exec(s));) { let p = m.index + m[0].length; const [, q] = opt(s, p); p = q; const [a, r] = args(s, p, n); out += s.slice(i, m.index) + f(...a); i = r; } s = out + s.slice(i); };
    wrap("heva", 1, a => `\\left\\{\\begin{aligned}${a}\\end{aligned}\\right.`); wrap("hoac", 1, a => `\\left[\\begin{aligned}${a}\\end{aligned}\\right.`); wrap("(?:wideparen|overarc|arc|overparen)", 1, a => `\\overset{\\frown}{${a}}`); wrap("vv", 1, a => `\\overrightarrow{${a}}`); wrap("abs", 1, a => `\\left|${a}\\right|`); wrap("norm", 1, a => `\\left\\|${a}\\right\\|`); wrap("ensuremath", 1, a => a); wrap("(?:mbox|hbox|makebox|intertext|shortintertext)", 1, a => `\\text{${a}}`); wrap("parbox", 2, (a, b) => `\\text{${b}}`); wrap("(?:uwave|uuline|uline|dashuline)", 1, a => `\\underline{${a}}`); wrap("tag\\*?", 1, a => `\\qquad(${a.replace(/\$/g, "")})`); wrap("systeme", 1, a => `\\begin{cases}${a.replace(/(?<!\{),(?!\})/g, " \\\\ ")}\\end{cases}`); wrap("sideset", 2, (a, b) => ""); wrap("xlongrightarrow", 1, a => `\\xrightarrow{${a}}`); wrap("(?:label|vspace|vskip|index)\\*?", 1, () => "");
    wrap("(?:SI|qty)", 2, (a, b) => `${numb(a)}\\,${unit(b)}`); wrap("(?:si|unit)", 1, unit); wrap("num", 1, numb); wrap("(?:ang)", 1, a => `${numb(a)}^{\\circ}`); wrap("(?:indam|indamm|textcolor\\{[a-z!0-9]+\\})", 1, a => a);
    s = s.replace(/\\begin\{array\}\s*\{\s*\*\s*\{\d+\}\s*\{([lcr])\}\s*\}([\s\S]*?)\\end\{array\}/g, (m, c, x) => `\\begin{array}{${c.repeat(Math.min(20, 1 + Math.max(...x.split("\\\\").map(r => (r.match(/(?<!\\)&/g) || []).length))))}}${x.replace(/\\\\\\(?=\s)/g, "\\\\").replace(/\\\\\s*$/, "")}\\end{array}`); // kiểu MathType: {*{35}{l}}
    return s.replace(/\\(hfill|centering|noindent|allowdisplaybreaks|nonumber|notag|par|smallskip|medskip|bigskip|limits(?=\s*\\limits))(?![a-zA-Z])/g, "").replace(/\\begin\{(align|gather|alignat|multline|flalign)\*?\}(\{\d+\})?/g, (m, a) => `\\begin{${a === "gather" ? "gathered" : "aligned"}}`).replace(/\\end\{(align|gather|alignat|multline|flalign)\*?\}/g, (m, a) => `\\end{${a === "gather" ? "gathered" : "aligned"}}`).replace(/\\begin\{eqnarray\*?\}/g, "\\begin{array}{rcl}").replace(/\\end\{eqnarray\*?\}/g, "\\end{array}")
      .replace(/\\begin\{split\}/g, "\\begin{aligned}").replace(/\\end\{split\}/g, "\\end{aligned}").replace(/\\begin\{tabular\}/g, "\\begin{array}").replace(/\\end\{tabular\}/g, "\\end{array}").replace(/\\(cotan|arccot|lcm|BCNN|UCLN|ƯCLN)(?![a-zA-Z])/g, "\\operatorname{$1}").replace(/\\Q(?![a-zA-Z])/g, "\\mathbb{Q}").replace(/\\ohm(?![a-zA-Z])/g, "\\Omega ").replace(/\\micro(?![a-zA-Z])/g, "\\mu ").replace(/\\permil(?![a-zA-Z])|\\perthousand(?![a-zA-Z])/g, "\\text{‰}").replace(/\\hdots(?![a-zA-Z])/g, "\\ldots ").replace(/\\eqno(?![a-zA-Z])/g, "\\quad ").replace(/\\textdegree(?![a-zA-Z])/g, "^{\\circ}")
      .replace(/\\(celsius|degreeCelsius|textcelsius)(?![a-zA-Z])/g, "^{\\circ}\\mathrm{C}").replace(/\\varparallel/g, "\\parallel").replace(/\\(?:leqslant)(?![a-zA-Z])/g, "\\leqslant ").replace(/(?<!\\)~/g, "\\ ").replace(/\{\s*,\s*\}/g, "{,}").replace(/\s+/g, " ").trim();
  }
  const numb = s => s.trim().replace(/\\,/g, "").replace(/([\d.,]+)\s*[eE]\s*([+-]?\d+)/, "$1\\times 10^{$2}").replace(/(\d),(\d)/g, "$1{,}$2"), UN = { meter: "m", metre: "m", second: "s", kilogram: "kg", gram: "g", newton: "N", joule: "J", watt: "W", volt: "V", ampere: "A", ohm: "\\Omega", hertz: "Hz", pascal: "Pa", kelvin: "K", celsius: "^{\\circ}C", degreeCelsius: "^{\\circ}C", degree: "^{\\circ}", mole: "mol", liter: "L", litre: "L", hour: "h", minute: "min", coulomb: "C", farad: "F", henry: "H", tesla: "T", radian: "rad", kilo: "k", centi: "c", milli: "m", micro: "\\mu ", nano: "n", mega: "M", per: "/", squared: "^{2}", cubed: "^{3}", square: "", cubic: "" };
  const unit = s => `\\mathrm{${s.trim().replace(/\\([a-zA-Z]+)\s*/g, (m, k) => UN[k] ?? k).replace(/\./g, "\\cdot ")}}`;

  // ---- File OLE: công thức MathType nhúng trong Word, và các file .doc .xls .ppt đời cũ ----
  function ole(b) {
    if (b.length < 512 || b[0] !== 0xd0 || b[1] !== 0xcf || b[2] !== 0x11 || b[3] !== 0xe0) return null;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength), u4 = o => o + 4 <= b.length ? v.getUint32(o, true) : 0xffffffff, END = 0xfffffffa, ss = 1 << v.getUint16(30, true), ms = 1 << v.getUint16(32, true), cut = u4(56);
    const dif = []; for (let i = 0; i < 109; i++) dif.push(u4(76 + i * 4)); for (let s = u4(68), n = 0; s < END && n < 5000; n++) { const o = (s + 1) * ss; for (let i = 0; i < ss / 4 - 1; i++) dif.push(u4(o + i * 4)); s = u4(o + ss - 4); }
    const fat = []; for (const f of dif) if (f < END) for (let i = 0; i < ss / 4; i++) fat.push(u4((f + 1) * ss + i * 4));
    const join = (list, size) => { const o = new Uint8Array(list.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of list) { o.set(x, i); i += x.length; } return size === undefined ? o : o.subarray(0, size); };
    const chain = (s, t) => { const o = []; while (s < END && o.length <= t.length) { o.push(s); s = t[s] ?? END; } return o; }, big = s => join(chain(s, fat).map(i => b.subarray((i + 1) * ss, (i + 2) * ss)));
    const dir = big(u4(48)), dv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength), list = [];
    for (let o = 0; o + 128 <= dir.length; o += 128) { const len = dv.getUint16(o + 64, true); let name = ""; for (let i = 0; i < Math.min(len, 64) - 2; i += 2) name += String.fromCharCode(dv.getUint16(o + i, true)); list.push({ name, type: dir[o + 66], l: dv.getUint32(o + 68, true), r: dv.getUint32(o + 72, true), ch: dv.getUint32(o + 76, true), start: dv.getUint32(o + 116, true), size: dv.getUint32(o + 120, true) }); }
    const root = list.find(e => e.type === 5), mini = root ? big(root.start) : new Uint8Array(0), mf = big(u4(60)), mv = new DataView(mf.buffer, mf.byteOffset, mf.byteLength), mfat = []; for (let i = 0; i + 4 <= mf.length; i += 4) mfat.push(mv.getUint32(i, true));
    const load = e => !e ? null : e.size < cut ? join(chain(e.start, mfat).map(i => mini.subarray(i * ms, (i + 1) * ms)), e.size) : big(e.start).subarray(0, e.size), get = name => load(list.find(x => x.type === 2 && x.name === name));
    const kidsOf = e => { const o = [], go = i => { const x = list[i]; if (!x || i === 0xffffffff || o.includes(x) || o.length > 9999) return; o.push(x); go(x.l); go(x.r); }; go(e.ch); return o; }, entry = (dir, name) => { const d = list.find(x => x.type === 1 && x.name === dir); return d ? load(kidsOf(d).find(x => x.type === 2 && x.name === name)) : null; }; // một luồng nằm trong đúng thư mục con
    return { get, entry, names: list.filter(e => e.type === 2).map(e => e.name) };
  }

  // ---- MathType ----
  const OLD = { // MathType 3 đánh số mẫu khác: đổi về cách đánh số của bản 5. [mẫu, các biến thể]
    ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => [i, [i, [3, 1, 2]]])), 6: [6, [3]], 7: [7, [3]], 8: [9, [0x22]], 9: [9, [0x33]], 10: [9, [0x23]], 11: [9, [0x20]], 12: [9, [0x12]], 13: [10, [0, 1]], 14: [11, [0, 1]], 16: [12, [0, 1]], 17: [13, [0, 1]],
    18: [14, [0x14, 0x18]], 19: [14, [0x24, 0x28]], 20: [14, [0x34, 0x38]], 21: [15, [1, 0x11, 0x31, 1, 0x11]], 22: [15, [2, 0x12, 0x32, 2, 0x12]], 23: [15, [3, 0x13, 0x33, 3, 0x13]], 24: [15, [0x71, 0x51, 0x51]], 25: [15, [0x52, 0x52]], 26: [15, [0x53, 0x53]], 27: [24, [1]], 28: [24, [0]],
    ...Object.fromEntries([[29, 16], [31, 17], [33, 18], [35, 19], [37, 20]].flatMap(([a, b]) => [[a, [b, [0x50, 0x70, 0x40]]], [a + 1, [b, [0x10, 0x30]]]])), 39: [23, [0x20, 0x10, 0x30]], 40: [26, [1]], 41: [11, [2, 6, 3]], 42: [21, [0x10, 0x20, 0x30]], 43: [22, [0x50, 0x60, 0x70]], 45: [30, [3, 1, 2]], 46: [31, [5, 6, 7]], 47: [31, [1, 2, 3]], 48: [37, [0x1e]]
  };
  const PUA = { 0xe901: "\\leqslant", 0xe902: "\\geqslant", 0xe90b: "\\supseteq", 0xe90c: "\\subseteq", 0xe922: "\\lesseqgtr", 0xe92d: "\\gtreqless", 0xe932: "\\lesssim", 0xe933: "\\gtrsim", 0xe93a: "\\precsim", 0xe93b: "\\succsim", 0xe98f: "\\cdot", 0xea06: "\\nleq", 0xea07: "\\ngeq", 0xea0b: "\\nsupseteq", 0xea0c: "\\nsubseteq", 0xea32: "\\lneq", 0xea33: "\\gneq", 0xea34: "\\lneqq", 0xea35: "\\gneqq", 0xea42: "\\nsubseteq", 0xea43: "\\nsupseteq", 0xea44: "\\subsetneq", 0xea45: "\\supsetneq", 0xeb01: "\\rightleftarrows", 0xeb02: "\\leftrightarrows", 0xed10: "d", 0xed11: "e", 0xed12: "i", 0xed13: "j", 0xed16: "D", 0xee19: "''''" };
  const SPACE = ["", "", "\\,", "\\:", "\\;", "\\quad", "\\qquad", "", ""], AZ = i => i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(71 + i);
  function mtChar(u, f) {
    if (f === 24 && (u >> 8 === 0xef || u >> 8 === 0xeb)) return SPACE[u & 15] || ""; if (u >> 8 === 0xef) return SPACE[u & 255] || ""; if (PUA[u]) return PUA[u];
    if (u >= 0xf000 && u <= 0xf033) return `\\mathfrak{${AZ(u - 0xf000)}}`; if (u >= 0xf080 && u <= 0xf0b3) return `\\mathbb{${AZ(u - 0xf080)}}`; if (u >= 0xf0c0 && u <= 0xf0c9) return `\\mathbb{${u - 0xf0c0}}`; if (u >= 0xf100 && u <= 0xf133) return `\\mathscr{${AZ(u - 0xf100)}}`;
    return u < 32 || u >= 0xe000 && u < 0xf900 ? "" : ch(cp(u).normalize("NFKC").length === 1 && u > 0xff00 ? cp(u).normalize("NFKC") : cp(u));
  }
  const EMB = { 2: "\\dot", 3: "\\ddot", 4: "\\dddot", 24: "\\ddddot", 5: "'", 6: "''", 18: "'''", 7: "\\backprime", 8: "\\tilde", 9: "\\hat", 10: "not", 11: "\\vec", 12: "\\overleftarrow", 13: "\\overleftrightarrow", 14: "\\overrightharpoon", 15: "\\overleftharpoon", 16: "\\cancel", 17: "\\overline", 19: "arc", 20: "\\breve", 21: "\\xcancel", 22: "\\cancel", 23: "\\bcancel", 29: "\\underline", 30: "\\utilde", 33: "\\underrightarrow", 34: "\\underleftarrow", 35: "\\underleftrightarrow" };
  function mtef(b) {
    let i = 0, deep = 0; const u1 = () => { if (i >= b.length) throw Error("Công thức bị cắt cụt"); return b[i++]; }, u2 = () => u1() | u1() << 8, zs = () => { while (u1()); }, num = () => { const x = u1(); return x < 255 ? x : u2(); };
    const ver = u1(); i += 4; if (ver < 2 || ver > 5) throw Error("Không rõ phiên bản MathType"); const v5 = ver === 5; if (v5) { zs(); u1(); }
    const nudge = () => { if (u1() === 128 & u1() === 128) i += 4; }, skip = n => { i += n; }, ruler = () => skip(3 * u1());
    const dims = () => { let n = u1(), hi = true, x = 0; const nib = () => { if (hi) x = u1(); hi = !hi; return hi ? x & 15 : x >> 4; }; while (n-- > 0) while (nib() !== 15); }; // nửa byte lẻ cuối cùng được bỏ qua
    function rec() {
      const t0 = u1(), t = v5 ? t0 : t0 & 15; if (!t) return null; let o = v5 ? 0 : t0 >> 4; const opt = () => { if (v5) o = u1(); if (o & 8) nudge(); };
      if (t === 1) { opt(); if (o & 4) u2(); if (o & 2) { if (v5) u1(); ruler(); } return { k: "line", nul: !!(o & 1), c: o & 1 ? [] : list() }; }
      if (t === 2) { opt(); const f = u1() - 128, c = { k: "char", f, u: 0, e: [] }; if (!v5 || !(o & 32)) c.u = u2(); if (v5) { let p = 0; if (o & 4) p = u1(); if (o & 16) p = u2(); if (o & 32) c.u = p; } if (o & (v5 ? 1 : 2)) c.e = list().filter(x => x.k === "emb").map(x => x.v); return c; }
      if (t === 3) {
        opt(); let s = u1(), v = u1(); if (v5 && v & 128) v = v & 127 | u1() << 8; u1(); const c = list();
        if (!v5) { if (s === 15 || s === 44) { const pre = s === 44 || v > 2; v = v % 3; return { k: "tmpl", s: [28, 27, 29][v], v: pre ? 1 : 0, c }; } const m = OLD[s]; if (!m) return { k: "tmpl", s: -1, v: 0, c }; s = m[0]; v = m[1][v] ?? m[1][0]; }
        return { k: "tmpl", s, v, c };
      }
      if (t === 4) { opt(); i += 2; if (o & 2) { if (v5) u1(); ruler(); } return { k: "pile", c: list() }; }
      if (t === 5) { opt(); i += 3; const r = u1(), c = u1(); i += (r + 4 >> 2) + (c + 4 >> 2); return { k: "mat", r, n: c, c: list() }; }
      if (t === 6) { opt(); const v = u1(); if (!v5) u1(); return { k: "emb", v }; }
      if (t === 7) { ruler(); return 0; } if (t === 8) { if (v5) { num(); u1(); } else { i += 2; zs(); } return 0; }
      if (t === 9) { const x = u1(); i += x === 101 ? 2 : x === 100 ? 3 : 1; return 0; } if (t <= 14) return 0;
      if (t === 15) { num(); return 0; } if (t === 16) { const f = u1(); i += f & 1 ? 8 : 6; if (f & 4) zs(); return 0; } if (t === 17) { num(); zs(); return 0; }
      if (t === 18) { u1(); dims(); dims(); for (let n = u1(); n-- > 0;) if (u1()) u1(); return 0; } if (t === 19) { zs(); return 0; }
      if (t >= 100) { skip(num()); return 0; } throw Error("Không rõ mục " + t);
    }
    function list() { if (++deep > 60) throw Error("Công thức lồng quá sâu"); const o = []; for (let x; (x = rec()) !== null;) if (x) o.push(x); deep--; return o; }
    const top = []; while (i < b.length) { const x = rec(); if (x === null) break; if (x) top.push(x); } return top;
  }
  function mtTex(nodes) {
    const line = x => !x ? "" : x.k === "line" || x.k === "pile" ? x.k === "pile" ? rows(x.c.filter(y => y.k === "line" || y.k === "pile").map(line)) : L(x.c) : L([x]);
    const SC = /^(_\{|\^\{|'+$)/;
    function L(ns) {
      const out = []; let i = 0;
      const push = s => { if (!s) return; if (SC.test(s) && (out.length || s[0] !== "'")) { const p = out[out.length - 1] || ""; if (!out.length) out.push("{}"); else if (s[0] === p[0] && s[0] !== "'" && SC.test(p) || p[0] === "^" && s[0] === "'") out.push("{}"); } out.push(s); };
      while (i < ns.length) {
        const x = ns[i];
        if (x.k === "char" && !x.e.length && (x.f === 1 || x.f === 12)) { let s = ""; while (i < ns.length && ns[i].k === "char" && !ns[i].e.length && (ns[i].f === 1 || ns[i].f === 12 || ns[i].f === 24 && s)) { const u = ns[i++].u; s += u >> 8 === 0xef || u >> 8 === 0xeb ? (u & 15) > 1 ? " " : "" : u >= 32 ? cp(u) : ""; } push(/^[\d.,\s]+$/.test(s) ? s.replace(/\s+/g, "\\ ") : T(s)); continue; }
        if (x.k === "char" && x.f === 2 && !x.e.length) { let s = ""; while (i < ns.length && ns[i].k === "char" && ns[i].f === 2 && !ns[i].e.length && /[A-Za-z]/.test(cp(ns[i].u))) s += cp(ns[i++].u); if (s) { const m = FN.has(s) ? null : /^(arcsin|arccos|arctan|sin|cos|tan|cot|log|ln|lim|max|min)([a-zA-Z]{1,2})$/.exec(s); push(m ? "\\" + m[1] + " " + m[2] : s.length > 1 ? up(s) : s); continue; } }
        if (x.k === "char" && !x.e.length && x.f === 3 && VN.test(cp(x.u))) { let s = ""; while (i < ns.length && ns[i].k === "char" && !ns[i].e.length && /[\p{L}\s]/u.test(cp(ns[i].u)) && ns[i].u < 0xe000) s += cp(ns[i++].u); push(T(s)); continue; }
        i++; if (x.k === "char") { push(C(x)); continue; }
        if (x.k === "line") { push(L(x.c)); continue; } if (x.k === "pile") { push(line(x)); continue; }
        if (x.k === "mat") { const c = x.c.filter(y => y.k === "line" || y.k === "pile").map(line), r = []; for (let k = 0; k < x.r; k++) r.push(c.slice(k * x.n, (k + 1) * x.n).join(x.n > 1 ? " & " : "")); push(x.n === 1 ? rows(r) : `\\begin{matrix}${r.join(" \\\\ ")}\\end{matrix}`); continue; }
        if (x.k === "tmpl") { if (x.s >= 27 && x.s <= 29) { const s = x.c.filter(y => y.k === "line" || y.k === "pile"), slot = y => line(y).replace(/^(\\ )+$/, ""), lo = x.s === 28 ? "" : slot(s[0]), hi = x.s === 27 ? "" : slot(x.s === 28 ? s.findLast(y => !y.nul) : s[1]); if (x.v & 1) out.push("{}"); if (lo) push(`_{${lo}}`); if (hi) push(/^'+$/.test(hi) ? hi : `^{${hi}}`); } else push(tmpl(x)); }
      }
      return J(out);
    }
    function C(x) { let s = mtChar(x.u, x.f); if (x.f === 7 && /^[A-Za-z0-9]$/.test(s)) s = `\\mathbf{${s}}`; for (const e of x.e) { const m = EMB[e]; if (!m) continue; s = m[0] === "'" ? s + m : m === "not" ? (s === "=" ? "\\ne" : s === "\\in" ? "\\notin" : s === "\\exists" ? "\\nexists" : `\\not${/^[a-zA-Z]/.test(s) ? " " : ""}${s}`) : m === "arc" ? `\\overset{\\frown}{${s}}` : `${m}{${s}}`; } return s; }
    function tmpl(x) {
      const s = x.c.filter(y => y.k !== "char" && y.k !== "emb"), op = x.c.filter(y => y.k === "char").map(C), a = n => line(s[n]), v = x.v, big = o => { const lo = v & 0x10 ? a(1) : "", hi = v & 0x20 ? a(v & 0x10 && s.length > 2 ? 2 : s.length > 2 ? s.findLastIndex(y => !y.nul) : 1) : ""; return J([script(o + (v & 0x40 && /int/.test(o) && (lo || hi) ? "\\limits" : ""), lo, hi), a(0)]); };
      if (x.s <= 8 && x.s >= 0) { const [l, r] = [["⟨", "⟩"], ["(", ")"], ["{", "}"], ["[", "]"], ["|", "|"], ["‖", "‖"], ["⌊", "⌋"], ["⌈", "⌉"], ["⟦", "⟧"]][x.s]; return fence(v & 1 ? l : "", a(0), v & 2 ? r : ""); }
      const B = "()[]";
      switch (x.s) {
        case 9: return fence(B[v & 3], a(0), B[v >> 4 & 3]);
        case 10: { const n = a(1); return n ? `\\sqrt[${n}]{${a(0)}}` : `\\sqrt{${a(0)}}`; }
        case 11: return v & 2 ? J([base(a(0)), "/", base(a(1))]) : `\\frac{${a(0)}}{${a(1)}}`;
        case 12: return v & 1 ? `\\underline{\\underline{${a(0)}}}` : `\\underline{${a(0)}}`; case 13: return v & 1 ? `\\overline{\\overline{${a(0)}}}` : `\\overline{${a(0)}}`;
        case 14: { const t = v & 4 ? a(0) : "", d = v & 8 ? a(s.length > 1 ? 1 : 0) : "", n = v & 3 ? (v & 2 ? "\\xrightleftharpoons" : "\\xrightleftarrows") : (v & 0x30) === 0x30 ? "\\xleftrightarrow" : v & 0x10 ? "\\xleftarrow" : "\\xrightarrow"; return `${n}${d ? `[${d}]` : ""}{${t}}`; }
        case 15: return big(v & 0xc ? "\\oint" : ["\\int", "\\int", "\\iint", "\\iiint"][v & 3]);
        case 16: return big("\\sum"); case 17: return big("\\prod"); case 18: return big("\\coprod"); case 19: return big("\\bigcup"); case 20: return big("\\bigcap"); case 21: return big(op[0] || "\\int"); case 22: return big(op[0] || "\\sum");
        case 23: { const b = a(0), lo = v & 0x10 ? a(1) : "", hi = v & 0x20 ? a(v & 0x10 ? 2 : s.findLastIndex(y => !y.nul)) : ""; const m = b === "lim" ? "\\lim" : b; return LIMS.test(m) ? script(m, lo, hi) : /arrow|\\to$/.test(m) ? `\\xrightarrow${lo ? `[${lo}]` : ""}{${hi}}` : hi ? lo ? `\\underset{${lo}}{\\overset{${hi}}{${m}}}` : `\\overset{${hi}}{${m}}` : lo ? `\\underset{${lo}}{${m}}` : m; }
        case 24: case 25: return v & 1 ? `\\overbrace{${a(0)}}^{${a(1)}}` : `\\underbrace{${a(0)}}_{${a(1)}}`;
        case 26: return `\\overset{${a(1)}}{\\overline{)${a(0)}}}`;
        case 30: return `\\left\\langle ${v & 1 ? a(0) : ""}${v & 1 && v & 2 ? "\\middle|" : "|"}${v & 2 ? a(s.length > 1 ? 1 : 0) : ""}\\right\\rangle`;
        case 31: { const u = v & 4 ? "under" : "over", n = (v & 3) === 3 ? "leftrightarrow" : v & 1 ? "leftarrow" : "rightarrow"; const e = a(0); return u === "over" && n === "rightarrow" && one(e) ? `\\vec{${e}}` : `\\${u}${n}{${e}}`; }
        case 32: return `\\widetilde{${a(0)}}`; case 33: return `\\widehat{${a(0)}}`; case 34: return `\\overset{\\frown}{${a(0)}}`; case 35: return `\\overbrace{${a(0)}}`;
        case 36: return `${v & 1 ? "\\sout" : (v & 6) === 6 ? "\\xcancel" : v & 4 ? "\\bcancel" : "\\cancel"}{${a(0)}}`; case 37: return `\\boxed{${a(0)}}`;
        default: return J(s.map(line));
      }
    }
    return tidy(L(nodes));
  }
  // bytes: file OLE nhúng trong Word, hoặc riêng luồng "Equation Native". Trả về LaTeX, "" nếu không phải công thức.
  function mathtype(bytes) {
    const o = ole(bytes), s = o ? o.get("Equation Native") : bytes; if (!s || s.length < 34) return "";
    const v = new DataView(s.buffer, s.byteOffset, s.byteLength), h = v.getUint16(0, true) === 28 ? 28 : 0, n = h ? v.getUint32(8, true) : s.length;
    return mtTex(mtef(s.subarray(h, Math.min(s.length, h + (n || s.length)))));
  }
  return { xml, kid, kids, text, find, dec, omml, mathml, mathtype, ole, plain, VN, ws, group, arg, opt, args, tex };
})();
if (typeof module !== "undefined") module.exports = ExamMath;
