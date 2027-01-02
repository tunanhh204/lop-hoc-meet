// Chấm bài. Trắc nghiệm, đúng sai, trả lời ngắn: máy chấm ngay. Tự luận: so từng ý trong đáp án với bài làm rồi GỢI Ý điểm, cô là người chốt.
const F = require("./exam-formula"); // đọc và so công thức theo nghĩa
const VER = 4; // tăng lên 1 khi đổi cách chấm: bài cũ sẽ được chấm lại, điểm cô đã chốt giữ nguyên
const TF = [0, 0.1, 0.25, 0.5, 1]; // câu đúng sai 4 ý theo cách tính của Bộ GD&ĐT từ 2025: đúng 1, 2, 3, 4 ý được 10%, 25%, 50%, 100% điểm câu
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

// ---- Trả lời ngắn ----
const DASH = /[−–—‐‑]/g;
// Đổi công thức, thẻ định dạng thành chữ thường để so
function plain(s) {
  let t = String(s ?? "").normalize("NFC").replace(/<\/?(b|i|u|sub|sup)>/g, "").replace(/\[\[hinh:[^\]]*\]\]|\[\[\/?bang\]\]/g, " ");
  if (/[\\$]/.test(t)) { t = F.line(t).replace(/(?<=[a-zα-ω])\*(?=[a-zα-ω])/gu, "").replace(/⁎/g, "*").replace(/⟦|⟧/g, ""); for (let i = 0, u; i < 4 && u !== t; i++) { u = t; t = t.replace(/(?<![\p{L}\d])\((-?[\d.,]*\d|\p{L}[\d']*)\)/gu, "$1").replace(/(^|[-+=<>≤≥≠≈,;:(\s])\(([\d.,]*\d\/[\d.,]*\d)\)(?![*/^\d\p{L}(])/gu, "$1$2"); } } // ((5)/(2)) là 5/2
  return t.replace(/[{}$]/g, "").replace(DASH, "-").replace(/\u00a0/g, " ").replace(F.CGC, F.CG);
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
  if (!String(ans ?? "").trim()) return false; const A = values(ans), w = tone(word(ans)), math = k => { try { return /[\d√π∞]/.test(plain(ans)) && String(ans).length < 300 && F.equal(k, ans); } catch { return false; } };
  return math(key) || String(key ?? "").split(/\s*\|\s*|\s+hoặc\s+/u).filter(x => x.trim()).some(k => { const m = /^(.*?)(?:±|\+-|\\pm)(.*)$/.exec(k), K = values(m ? m[1] : k), tol = m ? (values(m[2])[0] || 0) : 0; if (K.length && A.length) return K.some(x => A.some(y => near(y, x, tol))); return !!w && (tone(word(k)) === w || word(k).replace(/\s/g, "") === w.replace(/\s/g, "")) || k !== key && math(k); });
}

// ---- Tự luận: so ý ----
const STOP = new Set("và là của có cho các một những được trong với để khi thì mà này đó như từ ra vào ở tại về bởi do nên vì đã đang sẽ rất cũng còn lại hay hoặc theo trên dưới the a an of to in is are and or for on with that this it as be by at from".split(" "));
const FILL = new Set("suy ta được đó vậy thỏa thoả mãn tm tmđk nhận loại dấu bằng xảy đẳng thức hay tức hoặc khi thì có giải tìm tính thay theo đề áp dụng xét gọi lần lượt kết luận chọn đpcm pthh ptpư".split(" ")); // chữ nối trong lời giải Toán, em không viết cũng không sao
const LEAD = new Set("theo áp thay xét quan dựa nhờ sử dùng nhân chia lấy đặt tương từ".split(" ")); // mở đầu một câu dẫn: theo định lí, áp dụng, thay vào…
const NEG = /(?<!\p{L})(không|chưa|chẳng|chả|not|never|no)(?!\p{L})/iu;
const toks = s => tone(F.abbr(plain(s)).toLowerCase()).match(/\d+(?:[.,]\d+)?|[\p{L}]+|[=<>≤≥≠±]/gu) || [];
const num = x => /^\d/.test(x) ? String(+x.replace(",", ".")) : x;
// Cắt dòng, nhưng không cắt giữa một công thức
const lines = t => { const o = []; let cur = ""; for (const l of t.split("\n")) { cur += (cur ? "\n" : "") + l; if ((cur.match(/(?<!\\)\$/g) || []).length % 2 === 0) { o.push(cur); cur = ""; } } if (cur) o.push(...cur.split("\n")); return o; };
const REL = /[=≈<>≤≥∈⊥∥]|\\(?:in|leq?|geq?|leqslant|geqslant|neq?|perp|parallel|approx)(?![a-z])/, HEAD = /^(?:(?:bài|lời|hướng dẫn|cách)\s*)?(?:giải|làm)$|^(?:ta có|đáp án|đáp số|hướng dẫn|vậy|suy ra|trả lời|khi đó|do đó)$/iu, MARK = /^\s*(?:[•*]\s*|[-+]\s+(?=[\p{L}$])|\d+[.)](?!\d)\s*|[a-h][.)]\s*)/iu, MORE = /^\s*\$*\s*(?:[=≈<>≤≥⇔⇒]|\\(?:Leftrightarrow|Rightarrow|iff|implies|approx|leq?|geq?|leqslant|geqslant)(?![a-z]))/;
// Đáp án viết một dòng "a) … b) … c) …" là nhiều ý
const parts = t => { const at = []; for (const m of t.matchAll(/(?<=^|[\s.;,$])([a-h])[).]\s+(?=\S)/g)) if (m[1] === "abcdefgh"[at.length]) at.push(m.index); return at.length < 2 ? [t] : [t.slice(0, at[0]), ...at.map((x, i) => t.slice(x, at[i + 1]))].map(x => x.trim()).filter(Boolean); };
// Tách đáp án thành các ý: theo thang điểm nếu có, không thì theo dòng, theo câu
function ideas(sol, rubric, max) {
  let l = (rubric || []).filter(x => (x.t || "").trim()).map(x => ({ t: x.t.trim(), p: +x.p || 0 }));
  if (!l.length) {
    const t = String(sol || "").trim(); if (!t) return []; let a = [], pic = ""; for (const x of lines(t).flatMap(parts)) { if (!x.replace(/\[\[hinh:[^\]]*\]\]/g, "").trim()) pic += x.trim() ? x.trim() + "\n" : ""; /* hình đi với ý sau nó */ else if (a.length && (MORE.test(x) || /:\s*$/.test(a[a.length - 1]) && !REL.test(a[a.length - 1]) && /[=≈<>≤≥]|\$/.test(x))) a[a.length - 1] += "\n" + x.trim(); /* dòng "= …", "⇔ …" và dòng sau "… là:" là viết tiếp dòng trên */ else { a.push(pic + x); pic = ""; } } if (pic && a.length) a[a.length - 1] += "\n" + pic.trim(); a = a.map(x => x.replace(MARK, "").trim()).filter(x => x.replace(/\[\[hinh:[^\]]*\]\]/g, "").replace(/[^\p{L}\d]/gu, "").length > 1 && !HEAD.test(x.replace(/[\s:.]+$/, "")));
    if (a.length === 1) { const o = [], t = a[0]; let from = 0; for (const m of t.matchAll(/(?<=[.;!?])\s+(?=\p{Lu}|\$|-)/gu)) if ((t.slice(0, m.index).match(/(?<!\\)\$/g) || []).length % 2 === 0) { o.push(t.slice(from, m.index)); from = m.index; } a = [...o, t.slice(from)].map(x => x.trim()).filter(x => x.length > 2); } l = a.slice(0, 40).map(x => ({ t: x, p: 0 }));
  }
  const sum = l.reduce((s, x) => s + x.p, 0); if (!sum) { const w = l.map(x => Math.max(1, Math.min(12, toks(x.t).filter(y => !STOP.has(y)).length))), W = w.reduce((a, b) => a + b, 0) || 1; l.forEach((x, i) => { x.p = max * w[i] / W; x.auto = true; }); } else if (max && Math.abs(sum - max) > 0.001) l.forEach(x => { x.p = x.p * max / sum; }); return l;
}
// Phần công thức của từng ý: m là tỉ lệ đúng, w là sức nặng, rest là chữ còn lại, miss là phần thiếu, step là bước em không ghi, size là độ dài của ý để chia điểm
function maths(q, list, text) {
  try {
    const clean = t => t.replace(/[(\[]\s*\d(?:[.,]\d+)?\s*(?:điểm|đ)\s*[)\]]|(?<=\s)0[.,]\d+\s*(?:điểm|đ)(?!\p{L})/giu, " "), Q = F.read(q.text), K = list.map(x => F.read(clean(x.t))), known = F.known([Q, ...K]), de = F.facts(Q), mine = F.read(text, known), me = F.facts(mine), asked = new Set(toks(q.text)), N = K.map(k => F.needs(k, de)), all = N.flat();
    const o = { known, quiz: de.ids, asked: new Set(de.ex.map(v => v.s)), said: new Set(de.rels.map(F.relKey)), pairs: new Set(all.filter(x => x.tup).flatMap(x => x.l.map(y => y.L.id))) }, main = all.some(x => !x.opt && !x.calc);
    N.forEach((n, i) => n.forEach(x => { if (main && x.calc && !x.opt && !F.sai(x, me) && !F.traLoi(x, K[i], K.slice(i))) { x.opt = true; x.w = 0.6; } if (x.t !== "val" || x.opt || x.R.num) return; const y = N.slice(0, i).flat().find(z => z.t === "val" && z.L.id === x.L.id && z.R.s !== x.R.s && F.same(z.R, x.R)); if (y) { x.not = y.R.s; if (list[i].auto) { x.opt = true; x.w = 0.6; } } })); // phép tính, hoặc viết lại kết quả của ý trước dưới dạng khác: là bước. Em ghi phép tính đó mà ra số khác, hoặc phép tính đó chính là câu trả lời, thì không phải bước
    const own = l => [...new Set(l.flatMap(r => [...r.names]))].filter(x => /^[a-zA-Z]$/.test(x)), ta = own([F.read(text)]), da = own(K).filter(x => !Q.names.has(x) && !ta.includes(x)), la = ta.filter(x => !known.has(x)), ren = new Map(la.slice(0, 4).map((x, i) => [x, da[i]]).filter(x => x[1])), me2 = ren.size ? F.facts(F.read(text, Object.assign(new Set(known), { subs: known.subs, ren }))) : null; // em đặt ẩn là a, b còn đáp án là x, y
    return K.map((k, i) => {
      const n = N[i], miss = [], step = [], old = n.every(x => x.given); if (!n.length) return null; let w = 0, g = 0, rw = 0, rg = 0; const thu = m => n.map(x => { const l = []; return [F.got(x, m, l, o), l]; }), sum = l => l.reduce((s, x, j) => s + x[0] * n[j].w, 0); let G1 = thu(me); n.forEach((x, j) => { if (G1[j][0] && F.sai(x, me)) G1[j] = [0, [x.tex]]; }); /* số đúng chỉ tình cờ có ở chỗ khác trong bài */ if (me2) { const z = thu(me2); if (sum(z) > sum(G1)) G1 = z; }
      if (n.some(x => x.t === "rel" && !x.opt) && n.some(x => x.t === "val" && !x.opt) && n.every((x, j) => x.t === "rel" || x.opt || G1[j][0] === 1) && F.system(me)) n.forEach((x, j) => { if (x.t === "rel" && x.op === "=") G1[j] = [1, []]; });
      n.forEach((x, j) => { if (x.given && !old) return; /* đề đã cho thì không tính */ const [v, l] = G1[j]; w += x.w; g += x.w * v; if (!x.opt) { rw += x.w; rg += x.w * v; miss.push(...l); } else if (!x.given) step.push(...l); });
      const label = new Set(); k.words.forEach((x, j) => { if (x.c !== ":") return; let e = j + 1; while (k.words[e] && k.words[e].c) e++; const r = k.words[e] && k.runs[k.words[e].m]; if (r && (r.chain || r.bare && !r.bare.id)) for (let z = j - 1; z >= 0 && k.words[z].w; z--) label.add(z); }); // "Thể tích: V = …": nhãn trước dấu hai chấm không tính
      let skip = false, first = true; const rest = k.words.flatMap((x, j) => { // "Theo công thức cộng lượng giác, ta có …": phần dẫn không tính
        if (label.has(j)) return [null]; if (x.w) { const y = toks(x.w); if (first) skip = LEAD.has(y[0]); else if (skip && FILL.has(y[0])) skip = false; first = false; return skip ? [null] : y.map(z => FILL.has(z) || STOP.has(z) ? null : z); } skip = false; first = true; if (x.c) return [null]; const r = k.runs[x.m]; return r.chain || r.bare && (!/^(id|ang|tri|vec|raw)$/.test(r.bare.n.k) || (r.bare.id || "").split("_")[0].length === 1) /* "x", "y" đứng một mình không nói lên gì */ ? [null] : toks(r.t.map(y => y.s).join(" ")); });
      const main = n.filter(x => !x.opt); return { m: rw ? rg > rw - 1e-9 ? 1 : Math.max(rg / rw, g / w) : g / w, w: (rw || w) * (old ? 0.25 : 1), old, soft: !rw, only: n.every(x => x.t === "expr" && x.R.dec !== null), size: main.reduce((s, x) => s + x.w, 0) + n.filter(x => x.opt && !x.given).length * 0.3 + Math.min(4, rest.filter(y => y !== null && !asked.has(y)).length * 0.5), rest: rest.map(y => y === null ? y : num(y)), miss: miss.map(x => `$${x}$`), step: step.map(x => `$${x}$`) };
    });
  } catch { return null; } // công thức lạ quá thì chấm theo chữ
}
// Trả về { p: điểm gợi ý, ideas: [{ t, max, p, hit: tỉ lệ khớp, miss: [phần còn thiếu], step: [bước em không ghi] }], look: cần cô xem kỹ }
function essay(q, key, text, photos = 0) {
  const max = +q.pts || 0, list = ideas(key && key.sol, key && key.rubric, max), M = maths(q, list, text) || [], body = [...toks(text), "|", ...toks(F.count(plain(text)))], asked = new Set(toks(q.text).map(num));
  if (list.length && list[0].auto) { const w = list.map((x, i) => Math.max(0.5, M[i] ? M[i].size : 0.5 * Math.min(12, toks(x.t).filter(y => !STOP.has(y)).length))), W = w.reduce((a, b) => a + b, 0); list.forEach((x, i) => { x.p = max * w[i] / W; }); } // đáp án không ghi điểm từng ý: ý có kết quả nặng hơn câu dẫn
  if (body.length < 2) return { p: 0, ideas: list.map(x => ({ t: x.t, max: r2(x.p), p: 0, hit: 0, miss: [] })), empty: !photos, look: photos > 0 };
  if (!list.length) return { p: null, ideas: [], look: true }; const A = body.map(num), S = new Set(A), P = new Set(A.slice(1).map((x, i) => A[i] + " " + x)), sents = plain(text).toLowerCase().split(/[.;!?\n]+/), out = [];
  const level = h => h >= 0.72 ? 1 : h >= 0.5 ? 0.75 : h >= 0.36 ? 0.5 : h >= 0.26 ? 0.25 : 0, words = (k, low = 0.25) => { // k: các chữ của ý, null là chỗ có công thức; low: sức nặng của chữ đã có trong đề
    const pick = k.filter(w => w !== null && !STOP.has(w)), terms = new Map(), use = pick.length ? pick : k.filter(w => w !== null), w1 = w => (/^\d/.test(w) ? 2.2 : /^[=<>≤≥≠±]$/.test(w) ? 0.3 : w.length === 1 ? 0.7 : 1) * (asked.has(w) ? low : 1); // chữ chép lại từ đề bài được tính rất ít
    for (const w of use) terms.set(w, w1(w)); for (let i = 1; i < k.length; i++) if (k[i] !== null && k[i - 1] !== null && !STOP.has(k[i]) && !STOP.has(k[i - 1])) { const b = k[i - 1] + " " + k[i]; terms.set(b, 1.2 * (asked.has(k[i]) && asked.has(k[i - 1]) ? low : 1)); }
    let got = 0, all = 0; const miss = []; for (const [t, w] of terms) { all += w; if (t.includes(" ") ? P.has(t) : S.has(t)) got += w; } let run = null; for (const w of k) { if (w !== null && terms.has(w) && !S.has(w) && terms.get(w) >= 0.7) { if (run) run.push(w); else miss.push(run = [w]); } else run = null; } // các chữ thiếu đứng cạnh nhau gộp thành cụm cho dễ đọc
    return { all, hit: all ? got / all : 0, use, miss: miss.map(x => x.join(" ")) };
  };
  list.forEach((x, i) => {
    const k = toks(x.t).map(num); let m = M[i], t = m ? words(m.rest, 0) : words(k); if (m && m.only && m.w < 0.6 * t.all) { m = null; t = words(k); } let hit = t.hit, f = level(hit), miss = t.miss, step = []; // ý chỉ có vài con số nằm giữa lời văn thì chấm theo chữ
    if (m) { const c = m.m, full = c > 0.999, g = t.all ? level(hit) : c, w = m.old ? m.w : Math.max(m.w, 0.8 * t.all); f = Math.max((w * c + t.all * g) / (w + t.all), m.w >= 0.6 * t.all ? full ? 1 : 0.85 * c + 0.15 * g : full && !m.old ? 0.75 : 0); f = f > 0.999 ? 1 : Math.min(0.75, Math.round(f * 4) / 4); hit = (m.w * c + t.all * hit) / (m.w + t.all); miss = f === 1 ? [] : [...m.miss, ...t.miss.map(y => y.replace(/(?<!\p{L})([cg])([cg])([cg])(?!\p{L})/gu, "$1.$2.$3"))]; step = m.step; }
    // Ý trái ngược: đáp án có "không" mà câu gần nhất của em không có, hoặc ngược lại
    let flip = false; if (t.hit >= 0.45 && t.use.length) { let best = null, bs = 0; for (const s of sents) { const u = new Set(toks(s).map(num)), n = t.use.filter(w => u.has(w)).length; if (n > bs) { bs = n; best = s; } } flip = !!best && NEG.test(plain(x.t)) !== NEG.test(best); }
    out.push({ t: x.t, max: x.p, f, soft: !!m && m.soft && x.auto, old: !!m && m.old && !t.all, hit: r2(hit), miss: [...new Set(miss)].slice(0, 6), step: [...new Set(step)].slice(0, 4), ...(flip ? { flip: true } : {}) });
  });
  out.forEach((x, i) => { if (!x.soft) return; const y = out.slice(i + 1).find(z => !z.soft) || out.slice(0, i).reverse().find(z => !z.soft); if (y && x.old) x.f = y.f; else if (y && y.f > x.f) { x.f = y.f; x.step = [...new Set([...x.miss, ...x.step])].slice(0, 4); x.miss = []; } }); // ý chỉ là bước biến đổi: kết quả phía sau đúng thì bước đó cũng tính là đúng; ý chỉ nhắc lại đề thì đi theo kết quả
  const raw = out.reduce((s, x) => s + x.max * x.f, 0), step = max >= 1 ? 0.25 : 0.05, p = Math.min(max, Math.round(raw / step) * step); return { p: r2(p), ideas: out.map(({ f, soft, old, step, ...x }) => ({ ...x, max: r2(x.max), p: r2(x.max * f), ...(step.length ? { step } : {}) })), look: photos > 0 || out.some(x => x.flip) };
}

// ---- Bài chụp ảnh đã được AI đọc ----
// Điểm gợi ý theo nhận xét từng ý của AI, vì AI hiểu cả lời văn và thấy được kết quả sai. Cách so ở trên để đối chiếu: hai bên nói ngược nhau thì nhắc cô xem lại ảnh.
const LV = { du: 1, phan: 0.5, sai: 0 }, sign = (l, text) => require("crypto").createHash("sha1").update([...(l || []).map(x => x.t), text].join("\u0001")).digest("hex").slice(0, 16); // đáp án hoặc bài làm đổi chữ nào thì nhận xét cũ hết hiệu lực
const coSo = (t, a) => { const S = new Set(toks(t).map(num)), l = toks(a).map(num); return l.length > 0 && l.every(y => S.has(y)); }; // trong t có đủ các con số của a
function verdict(m, r, max, text) {
  if (!r.steps || !r.steps.length || r.sig !== sign(m.ideas, text)) return; m.ideas = m.ideas.map((x, i) => { const s = r.steps[i]; if (!s || !s.v) return x; const f = s.v in LV ? LV[s.v] : x.max ? x.p / x.max : 0;
    if (s.v === "du" && (r.l || []).some(z => coSo(x.t, z.a) && !coSo(x.t, z.b))) return { ...x, p: r2(Math.min(x.p, x.max * LV.phan)), ai: s.v, why: s.t || "", ngo: true, lech: true }; // số trong đáp án chỉ có ở lần đọc cả dòng, đọc riêng lại ra số khác: không được tính là đủ
    return { ...x, p: r2(x.max * f), ai: s.v, why: s.t || "", ...(s.v === "du" && !x.p && [...x.miss, ...(x.step || [])].some(y => /=/.test(y)) || s.v === "sai" && x.p && x.p >= x.max * 0.7 ? { ngo: true } : {}) };
  }); // ngo: hai cách so nói ngược nhau
  const step = max >= 1 ? 0.25 : 0.05; m.p = r2(Math.min(max, Math.round(m.ideas.reduce((t, x) => t + x.p, 0) / step) * step));
}

// ---- Cả bài ----
// content: { qs: [{ id, type, pts, text, opts }] }, key: { id: { a, sol, rubric } }, ans: { id: "B" | "ĐS-Đ" | "2,5" | { t, n, r } } (n: số ảnh, r: phần AI đọc từ ảnh, trong đó l là chỗ hai lần đọc ra hai số), manual: { id: { p, note } }
function grade(content, key, ans, manual = {}, set = {}) {
  const marks = {}; let auto = 0, hand = 0, wait = 0, max = 0;
  for (const q of content.qs || []) {
    const k = key[q.id] || {}, a = ans[q.id], M = +q.pts || 0, m = { max: M }; max += M;
    if (q.type === "essay") { const t = a && typeof a === "object" ? a.t || "" : a || "", n = a && typeof a === "object" ? a.n || 0 : 0, r = a && a.r, h = manual[q.id], full = r && r.text ? [t, r.text].filter(Boolean).join("\n\n") : t; Object.assign(m, essay(q, k, full, n)); if (r && r.text) verdict(m, r, M, full); m.sug = m.p; if (h && h.p !== undefined && h.p !== null) { m.p = Math.max(0, Math.min(M, +h.p || 0)); m.done = true; } else if (m.empty) { m.p = 0; m.done = true; } else { m.p = null; wait++; } hand += m.p || 0; }
    else {
      const h = manual[q.id]; if (q.type === "mc") { m.ok = !!k.a && a === k.a; m.p = m.ok ? M : 0; } else if (q.type === "short") { m.ok = short(k.a, a); m.p = m.ok ? M : 0; }
      else if (q.type === "tf") { const n = (q.opts || []).length || 4, s = String(a || ""), c = [...String(k.a || "")]; m.each = c.map((x, i) => s[i] === x); const r = m.each.filter(Boolean).length; m.p = !c.length ? 0 : n === 4 && set.tf !== "deu" ? M * TF[r] : M * r / n; m.ok = r === n && c.length > 0; }
      if (!k.a) m.nokey = true; if (h && h.p !== undefined && h.p !== null) { m.p = Math.max(0, Math.min(M, +h.p || 0)); m.fix = true; } auto += m.p; m.done = true;
    }
    if (m.p !== null) m.p = Math.round(m.p * 1e4) / 1e4; marks[q.id] = m;
  }
  return { marks, auto: r2(auto), hand: r2(hand), score: r2(auto + hand), max: r2(max), wait };
}
module.exports = { VER, grade, essay, sign, short, values, plain, ideas, r2, TF };
