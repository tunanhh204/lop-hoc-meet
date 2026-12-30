// Đề xuất ra từ phần mềm dạy học: Moodle XML và GIFT. Chỉ nạp khi gặp đúng loại này.
const ExamQuiz = (() => {
  const S = typeof ExamSplit !== "undefined" ? ExamSplit : require("./exam-split"), X = typeof ExamMath !== "undefined" ? ExamMath : require("./exam-math"), text = b => S.mark(S.flat(S.dollars(b))), L = "ABCDEFGH", item = o => ({ no: 0, part: 0, type: "essay", text: "", opts: [], ans: "", sol: "", rubric: [], warn: [], ...o }), done = (items, ctxs = []) => { items.forEach((x, i) => { x.no = i + 1; }); return { title: "", minutes: 0, parts: [{ name: "", note: "" }], items, ctxs, notes: [] }; };
  // o.html: hàm đọc trang web của ExamRead
  async function moodle(src, ctx, o) {
    const root = X.xml(src), quiz = X.find(root, "quiz"), items = [], ctxs = []; let last; if (!quiz) return done([]); const one = (n, k) => X.kid(n, k), raw = n => n ? X.text(one(n, "text") || { c: [] }) : "";
    const rich = async n => { if (!n) return ""; const f = {}; for (const x of X.kids(n, "file")) { const b = Uint8Array.from(atob(X.text(x).replace(/\s/g, "")), c => c.charCodeAt(0)); for (const k of [x.a.name, encodeURIComponent(x.a.name || "")]) f["@@PLUGINFILE@@/" + k] = b; } const t = raw(n); return n.a.format && !/html|moodle/i.test(n.a.format) ? text(o.lines(t)) : text(await o.html(/<\w/.test(t) ? t : t.split("\n").map(l => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`).join(""), ctx, f)); };
    for (const q of X.kids(quiz, "question")) {
      const t = q.a.type; if (t === "category") continue; const body = await rich(one(q, "questiontext")); if (t === "description") { last = ctxs.push(body) - 1; continue; } const x = item({ text: body, sol: await rich(one(q, "generalfeedback")), pts: +X.text(one(q, "defaultgrade") || { c: [] }) || undefined, ...(last !== undefined ? { ctx: last } : {}) }), ans = X.kids(q, "answer"), full = ans.filter(a => +a.a.fraction >= 99.9);
      if (t === "multichoice" || t === "multichoiceset") { x.type = "mc"; x.opts = []; for (const a of ans.slice(0, 8)) x.opts.push(await rich(a)); const good = ans.map((a, i) => +a.a.fraction > 0 ? i : -1).filter(i => i >= 0); if (good.length === 1) x.ans = L[good[0]]; else if (good.length) x.warn.push(`Câu này có ${good.length} phương án đúng (${good.map(i => L[i]).join(", ")}). Ở đây chỉ chọn được một.`); }
      else if (t === "truefalse") { x.type = "mc"; x.opts = ["Đúng", "Sai"]; x.ans = full.length ? /true/i.test(raw(full[0])) ? "A" : "B" : ""; } else if (t === "shortanswer") { x.type = "short"; x.ans = full.map(a => raw(a).replace(/<[^>]+>/g, "").trim()).join(" | "); } else if (t === "numerical" || t === "calculated") { x.type = "short"; x.ans = full.map(a => { const e = parseFloat(X.text(one(a, "tolerance") || { c: [] })); return raw(a).trim() + (e ? " ± " + e : ""); }).join(" | "); }
      else if (t === "essay") { const g = await rich(one(q, "graderinfo")); if (g) x.sol = g; } else x.warn.push("Dạng câu này chưa hỗ trợ, đang để thành câu tự luận"); items.push(x);
    }
    if (items.every(x => !x.pts || x.pts === 1)) items.forEach(x => { delete x.pts; }); return done(items, ctxs); // Moodle mặc định mỗi câu 1 điểm, coi như chưa chia điểm
  }
  function gift(src, o) {
    const items = [], un = s => s.replace(/\\n/g, "\n").replace(/\\([~=#{}:\\])/g, "$1"), say = s => text(o.lines(un(s.trim())));
    for (let b of src.replace(/\r\n?/g, "\n").replace(/^\s*\/\/.*$/gm, "").split(/\n\s*\n/)) {
      b = b.trim(); if (!b || /^\$CATEGORY/i.test(b)) continue; b = b.replace(/^::[\s\S]*?(?<!\\)::\s*/, "").replace(/^\[(?:html|markdown|plain|moodle)\]/i, ""); const m = /(?<!\\)\{([\s\S]*?)(?<!\\)\}/.exec(b); if (!m) continue; const tail = b.slice(m.index + m[0].length).trim(), x = item({ text: say(b.slice(0, m.index).trim() + (tail ? " ______ " + tail : "")) }); let a = m[1].trim(); const fb = /(?<!\\)####([\s\S]*)$/.exec(a); if (fb) { x.sol = say(fb[1]); a = a.slice(0, fb.index).trim(); } const cut = s => s.split(/(?<!\\)#/)[0].trim();
      if (/^(?:T|TRUE|F|FALSE)(?:\s*#[\s\S]*)?$/i.test(a)) Object.assign(x, { type: "mc", opts: ["Đúng", "Sai"], ans: /^T/i.test(a) ? "A" : "B" }); else if (a[0] === "#") { x.type = "short"; x.ans = a.slice(1).split(/(?<!\\)=/).map(s => cut(s).replace(/^%100%/, "")).filter(s => s && !/^%/.test(s)).map(s => { const r = /^(-?[\d.]+)\.\.(-?[\d.]+)$/.exec(s), t = /^(-?[\d.]+):([\d.]+)$/.exec(s); return r ? `${(+r[1] + +r[2]) / 2} ± ${(+r[2] - +r[1]) / 2}` : t ? `${t[1]} ± ${t[2]}` : s; }).join(" | "); }
      else if (a) { const l = [...a.matchAll(/(?<!\\)([~=])((?:\\[\s\S]|[^~=\\])*)/g)].map(([, k, s]) => { const w = /^\s*%(-?[\d.]+)%/.exec(s); return { ok: w ? +w[1] > 0 : k === "=", t: cut(w ? s.slice(w[0].length) : s), k }; }); if (l.some(y => /->/.test(y.t))) x.warn.push("Câu ghép đôi chưa hỗ trợ, đang để thành câu tự luận"); else if (l.some(y => y.k === "~")) { x.type = "mc"; x.opts = l.slice(0, 8).map(y => say(y.t)); const g = l.map((y, i) => y.ok ? i : -1).filter(i => i >= 0); if (g.length === 1) x.ans = L[g[0]]; else if (g.length) x.warn.push(`Câu này có ${g.length} phương án đúng (${g.map(i => L[i]).join(", ")}). Ở đây chỉ chọn được một.`); } else { x.type = "short"; x.ans = l.map(y => un(y.t)).join(" | "); } } items.push(x);
    }
    return done(items);
  }
  return { moodle, gift };
})();
if (typeof module !== "undefined") module.exports = ExamQuiz;
