// Chấm bài. Trắc nghiệm, đúng sai, trả lời ngắn: máy chấm ngay. Tự luận: so từng ý trong đáp án với bài làm rồi GỢI Ý điểm, cô là người chốt.
const TF = [0, 0.1, 0.25, 0.5, 1]; // câu đúng sai 4 ý theo cách tính của Bộ GD&ĐT từ 2025: đúng 1, 2, 3, 4 ý được 10%, 25%, 50%, 100% điểm câu
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

// ---- Trả lời ngắn ----
const DASH = /[−–—‐‑]/g;
// Đổi công thức, thẻ định dạng thành chữ thường để so
function plain(s) {
  return String(s ?? "").normalize("NFC").replace(/<\/?(b|i|u|sub|sup)>/g, "").replace(/\[\[hinh:[^\]]*\]\]|\[\[\/?bang\]\]/g, " ").replace(/\\d?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2").replace(/\\sqrt\s*\{([^{}]*)\}/g, "căn($1)").replace(/\\(?:text|mathrm|mathbf|operatorname|ce)\s*\{([^{}]*)\}/g, "$1").replace(/\\(?:left|right|displaystyle|limits)(?![a-z])/g, "")
    .replace(/\\(?:le|leq|leqslant)(?![a-z])/g, "≤").replace(/\\(?:ge|geq|geqslant)(?![a-z])/g, "≥").replace(/\\(?:ne|neq)(?![a-z])/g, "≠").replace(/\\times|\\cdot/g, "*").replace(/\\pm/g, "±").replace(/\\pi/g, "π").replace(/\\infty/g, "∞").replace(/\\(?:to|rightarrow)(?![a-z])/g, "→").replace(/\\(?:Rightarrow|Leftrightarrow)/g, " ").replace(/\^\{?\\circ\}?/g, "°").replace(/\{,\}/g, ",").replace(/\\[,;:! ]/g, " ").replace(/\\([a-zA-Z]+)/g, "$1").replace(/\\(.)/g, "$1").replace(/[{}$]/g, "").replace(DASH, "-").replace(/\u00a0/g, " ");
}
// Một số có thể viết 2,5 / 2.5 / 5/2 / 1.000 / 50%. Trả về các giá trị có thể hiểu.
function values(s) {
  let t = plain(s).trim().toLowerCase().replace(/^[a-zα-ω]\s*(?:\([a-z]\))?\s*=\s*/u, "").replace(/\s+/g, ""); const pc = /%$/.test(t); t = t.replace(/%$/, "").replace(/^\+/, "").replace(/^\((.*)\)$/, "$1");
  const one = x => { const m = /^(-?)(\d[\d.,]*)$/.exec(x); if (!m) return []; const y = m[2], o = []; if (/^\d+$/.test(y)) o.push(+y); else if (/^\d+[.,]\d+$/.test(y)) { o.push(+y.replace(",", ".")); if (/^[1-9]\d{0,2}[.,]\d{3}$/.test(y)) o.push(+y.replace(/[.,]/, "")); } else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(y)) o.push(+y.replace(/\./g, "").replace(",", ".")); else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(y)) o.push(+y.replace(/,/g, "")); return m[1] ? o.map(z => -z) : o; };
  let v = one(t); if (!v.length) { const f = /^(-?[\d.,]+)\/(-?[\d.,]+)$/.exec(t); if (f) for (const a of one(f[1])) for (const b of one(f[2])) if (b) v.push(a / b); } if (!v.length) { const u = /^(-?[\d.,]*\d)(?:\s*[a-zà-ỹµΩ°/²³^.\d*]*)$/iu.exec(plain(s).trim().toLowerCase().replace(/^[a-z]\s*=\s*/, "").replace(/(\d)\s+(?=[a-zà-ỹ])/giu, "$1")); if (u && /[a-zà-ỹµΩ°]/iu.test(plain(s).replace(/^\s*[a-z]\s*=/i, ""))) v = one(u[1]); }
  return pc ? [...v, ...v.map(x => x / 100)] : v;
}
const near = (a, b, tol = 0) => Math.abs(a - b) <= Math.max(tol + 1e-9, Math.abs(b) * 1e-9), word = s => plain(s).toLowerCase().normalize("NFC").replace(/[“”"'‘’`.,;:!?()[\]]/g, " ").replace(/\s*([=<>≤≥+\-*/^])\s*/g, "$1").replace(/\s+/g, " ").trim();
const NEW = { oà: "òa", oá: "óa", oả: "ỏa", oã: "õa", oạ: "ọa", oè: "òe", oé: "óe", oẻ: "ỏe", oẽ: "õe", oẹ: "ọe", uỳ: "ùy", uý: "úy", uỷ: "ủy", uỹ: "ũy", uỵ: "ụy" }, tone = s => s.replace(/(?<!q)(o[àáảãạèéẻẽẹ]|u[ỳýỷỹỵ])(?!\p{L})/gu, m => NEW[m] || m); // "hoà" và "hòa" là một
// key có thể gồm nhiều cách viết, cách nhau bằng dấu | ; "2,5 ± 0,1" là khoảng chấp nhận
function short(key, ans) {
  if (!String(ans ?? "").trim()) return false; const A = values(ans), w = tone(word(ans));
  return String(key ?? "").split(/\s*\|\s*|\s+hoặc\s+/u).filter(x => x.trim()).some(k => { const m = /^(.*?)(?:±|\+-|\\pm)(.*)$/.exec(k), K = values(m ? m[1] : k), tol = m ? (values(m[2])[0] || 0) : 0; if (K.length && A.length) return K.some(x => A.some(y => near(y, x, tol))); return !!w && (tone(word(k)) === w || word(k).replace(/\s/g, "") === w.replace(/\s/g, "")); });
}

// ---- Tự luận: so ý ----
const STOP = new Set("và là của có cho các một những được trong với để khi thì mà này đó như từ ra vào ở tại về bởi do nên vì đã đang sẽ rất cũng còn lại hay hoặc theo trên dưới the a an of to in is are and or for on with that this it as be by at from".split(" "));
const NEG = /(?<!\p{L})(không|chưa|chẳng|chả|not|never|no)(?!\p{L})/iu;
const toks = s => tone(plain(s).toLowerCase()).match(/\d+(?:[.,]\d+)?|[\p{L}]+|[=<>≤≥≠±]/gu) || [];
const num = x => /^\d/.test(x) ? String(+x.replace(",", ".")) : x;
// Tách đáp án thành các ý: theo thang điểm nếu có, không thì theo dòng, theo câu
function ideas(sol, rubric, max) {
  let l = (rubric || []).filter(x => (x.t || "").trim()).map(x => ({ t: x.t.trim(), p: +x.p || 0 })); if (!l.length) { const t = String(sol || "").trim(); if (!t) return []; let a = t.split(/\n+/).map(x => x.replace(/^\s*(?:[-+•*]|\d+[.)]|[a-h][.)])\s*/i, "").trim()).filter(x => x.replace(/[^\p{L}\d]/gu, "").length > 1); if (a.length === 1) a = a[0].split(/(?<=[.;!?])\s+(?=\p{Lu}|\$|-)/u).map(x => x.trim()).filter(x => x.length > 2); l = a.slice(0, 40).map(x => ({ t: x, p: 0 })); }
  const sum = l.reduce((s, x) => s + x.p, 0); if (!sum) { const w = l.map(x => Math.max(1, Math.min(12, toks(x.t).filter(y => !STOP.has(y)).length))), W = w.reduce((a, b) => a + b, 0) || 1; l.forEach((x, i) => { x.p = max * w[i] / W; x.auto = true; }); } else if (max && Math.abs(sum - max) > 0.001) l.forEach(x => { x.p = x.p * max / sum; }); return l;
}
// Trả về { p: điểm gợi ý, ideas: [{ t, max, p, hit: tỉ lệ khớp, miss: [từ khoá thiếu] }], look: cần cô xem kỹ }
function essay(q, key, text, photos = 0) {
  const max = +q.pts || 0, list = ideas(key && key.sol, key && key.rubric, max), body = toks(text), asked = new Set(toks(q.text).map(num)); if (!body.length) return { p: 0, ideas: list.map(x => ({ t: x.t, max: r2(x.p), p: 0, hit: 0, miss: [] })), empty: !photos, look: photos > 0 };
  if (!list.length) return { p: null, ideas: [], look: true }; const A = body.map(num), S = new Set(A), P = new Set(A.slice(1).map((x, i) => A[i] + " " + x)), sents = plain(text).toLowerCase().split(/[.;!?\n]+/), out = [];
  for (const x of list) {
    const k = toks(x.t).map(num), pick = k.filter(w => !STOP.has(w)), terms = new Map(), use = pick.length ? pick : k, w1 = w => (/^\d/.test(w) ? 2.2 : /^[=<>≤≥≠±]$/.test(w) ? 0.3 : w.length === 1 ? 0.7 : 1) * (asked.has(w) ? 0.25 : 1); // chữ chép lại từ đề bài được tính rất ít
    for (const w of use) terms.set(w, w1(w)); for (let i = 1; i < k.length; i++) if (!STOP.has(k[i]) && !STOP.has(k[i - 1])) { const b = k[i - 1] + " " + k[i]; terms.set(b, 1.2 * (asked.has(k[i]) && asked.has(k[i - 1]) ? 0.25 : 1)); }
    let got = 0, all = 0; const miss = []; for (const [t, w] of terms) { all += w; if (t.includes(" ") ? P.has(t) : S.has(t)) got += w; } const hit = all ? got / all : 0; let run = null; for (const w of k) { if (terms.has(w) && !S.has(w) && terms.get(w) >= 0.7) { if (run) run.push(w); else miss.push(run = [w]); } else run = null; } // các chữ thiếu đứng cạnh nhau gộp thành cụm cho dễ đọc
    // Ý trái ngược: đáp án có "không" mà câu gần nhất của em không có, hoặc ngược lại
    let flip = false; if (hit >= 0.45) { let best = null, bs = 0; for (const s of sents) { const u = new Set(toks(s).map(num)), n = use.filter(w => u.has(w)).length; if (n > bs) { bs = n; best = s; } } flip = !!best && NEG.test(plain(x.t)) !== NEG.test(best); }
    const f = hit >= 0.72 ? 1 : hit >= 0.5 ? 0.75 : hit >= 0.36 ? 0.5 : hit >= 0.26 ? 0.25 : 0; out.push({ t: x.t, max: x.p, p: x.p * f, hit: r2(hit), miss: [...new Set(miss.map(x => x.join(" ")))].slice(0, 6), ...(flip ? { flip: true } : {}) });
  }
  const raw = out.reduce((s, x) => s + x.p, 0), step = max >= 1 ? 0.25 : 0.05, p = Math.min(max, Math.round(raw / step) * step); return { p: r2(p), ideas: out.map(x => ({ ...x, max: r2(x.max), p: r2(x.p) })), look: photos > 0 || out.some(x => x.flip) };
}

// ---- Cả bài ----
// content: { qs: [{ id, type, pts, text, opts }] }, key: { id: { a, sol, rubric } }, ans: { id: "B" | "ĐS-Đ" | "2,5" | { t, n } }, manual: { id: { p, note } }
function grade(content, key, ans, manual = {}, set = {}) {
  const marks = {}; let auto = 0, hand = 0, wait = 0, max = 0;
  for (const q of content.qs || []) {
    const k = key[q.id] || {}, a = ans[q.id], M = +q.pts || 0, m = { max: M }; max += M;
    if (q.type === "essay") { const t = a && typeof a === "object" ? a.t || "" : a || "", n = a && typeof a === "object" ? a.n || 0 : 0, h = manual[q.id]; Object.assign(m, essay(q, k, t, n)); m.sug = m.p; if (h && h.p !== undefined && h.p !== null) { m.p = Math.max(0, Math.min(M, +h.p || 0)); m.done = true; } else if (m.empty) { m.p = 0; m.done = true; } else { m.p = null; wait++; } hand += m.p || 0; }
    else {
      const h = manual[q.id]; if (q.type === "mc") { m.ok = !!k.a && a === k.a; m.p = m.ok ? M : 0; } else if (q.type === "short") { m.ok = short(k.a, a); m.p = m.ok ? M : 0; }
      else if (q.type === "tf") { const n = (q.opts || []).length || 4, s = String(a || ""), c = [...String(k.a || "")]; m.each = c.map((x, i) => s[i] === x); const r = m.each.filter(Boolean).length; m.p = !c.length ? 0 : n === 4 && set.tf !== "deu" ? M * TF[r] : M * r / n; m.ok = r === n && c.length > 0; }
      if (!k.a) m.nokey = true; if (h && h.p !== undefined && h.p !== null) { m.p = Math.max(0, Math.min(M, +h.p || 0)); m.fix = true; } auto += m.p; m.done = true;
    }
    if (m.p !== null) m.p = Math.round(m.p * 1e4) / 1e4; marks[q.id] = m;
  }
  return { marks, auto: r2(auto), hand: r2(hand), score: r2(auto + hand), max: r2(max), wait };
}
module.exports = { grade, essay, short, values, plain, ideas, r2, TF };
