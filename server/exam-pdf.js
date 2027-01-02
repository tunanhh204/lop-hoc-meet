// Đề dạng PDF. Có lớp chữ thì tìm từng câu theo vị trí rồi cắt nguyên hình câu đó (công thức, hình vẽ giữ đúng như bản in), hoặc lấy chữ nếu đề không có công thức.
// Không có lớp chữ (bản chụp, bản quét) thì hiện nguyên trang kèm phiếu trả lời.
const ExamPdf = (() => {
  const S = typeof require === "function" && typeof window === "undefined" ? require("./exam-split") : ExamSplit;
  // Gom các mẩu chữ của pdf.js thành dòng. items: { str, x, y, w, h, font } với y tính từ mép trên
  function lines(items, W) {
    const it = items.filter(t => t.str && t.str.trim()), side = x => x.x + x.w / 2 < W / 2 ? 0 : 1; if (!it.length) return [];
    // Trang hai cột: hầu như không mẩu chữ nào nằm vắt qua giữa trang
    const cross = it.filter(t => t.x < W * 0.48 && t.x + t.w > W * 0.52).length, L = it.filter(t => t.x + t.w <= W * 0.52), R = it.filter(t => t.x >= W * 0.48), lab = l => l.filter(t => /^\s*(Câu|Question)\s*\d*/iu.test(t.str)).length, two = cross <= it.length * 0.03 && L.length > 12 && R.length > 12 && lab(R) >= 1 && lab(L) >= 1, out = [];
    for (const c of two ? [0, 1] : [0]) {
      const g = (two ? it.filter(t => side(t) === c) : it).sort((a, b) => a.y - b.y || a.x - b.x), rows = [];
      for (const t of g) { const r = rows.findLast(r => Math.abs(r.y - t.y) < Math.max(3, Math.min(r.h, t.h) * 0.55)); if (r) { r.t.push(t); if (t.h > r.h) { r.h = t.h; r.y = t.y; } } else rows.push({ y: t.y, h: t.h, t: [t] }); }
      for (const r of rows.sort((a, b) => a.y - b.y)) { r.t.sort((a, b) => a.x - b.x); let s = "", end = null; for (const t of r.t) { if (end !== null) { const gap = t.x - end; s += gap > r.h * 1.6 ? "\t" : gap > r.h * 0.18 && !/\s$/.test(s) && !/^\s/.test(t.str) ? " " : ""; } s += t.str; end = t.x + t.w; } out.push({ s: s.normalize("NFC"), x: r.t[0].x, x2: end, y: r.y, h: r.h, col: c, two, b: r.t.every(t => /bold|black/i.test(t.font || "")) }); }
    }
    return out;
  }
  const MATHF = /symbol|mt-?extra|cambria ?math|cmmi|cmsy|cmex|msbm|msam|euclid|mathtype|stix|xits|latinmodern-?math|mathjax/i;
  // Nối các dòng bị xuống hàng do hết khổ giấy thành đoạn
  function paragraphs(pages) {
    const out = []; let cur = null; const LAB = /^\s*(?:(?:Câu|Question|Bài|PHẦN|Phần|PART)\s*[\dIVX]+|[*#]?[A-H]\s*[.)]|[a-h]\s*\)|\d{1,3}\s*[.)]\s|[-•+]\s|Lời giải|Hướng dẫn|Đáp án|Chọn|Trả lời|ĐÁP ÁN|HƯỚNG DẪN|BẢNG)/u, right = Math.max(1, ...pages.flatMap(p => p.lines.filter(l => !l.two).map(l => l.x2)));
    for (const p of pages) for (const l of p.lines) { const full = cur && (l.two ? cur.x2 > p.w * (cur.col ? 0.86 : 0.4) : cur.x2 > right * 0.86); if (cur && full && !LAB.test(l.s) && !/[A-H]\s*[.)]\s.*[A-H]\s*[.)]\s/.test(l.s)) { cur.s += " " + l.s.trim(); cur.x2 = l.x2; } else { cur = { s: l.s, x2: l.x2, col: l.col, b: l.b }; out.push(cur); } }
    return out.map(l => ({ p: l.s.split("\t").flatMap((t, i) => [...(i ? [{ tab: 1 }] : []), { t, ...(l.b ? { b: true } : {}) }]) }));
  }
  // Đầu trang, cuối trang lặp lại: "Trang 2/4 - Mã đề 101"
  const trim = pages => { const foot = /^\s*(?:Trang\s*\d+(?:\s*\/\s*\d+)?.*|.{0,40}Mã đề.{0,20}Trang\s*\d+.*|\d+\s*\/\s*\d+|\d{1,2}|Page \d+.*)\s*$/iu; for (const p of pages) { p.top = 0; p.end = p.h * 0.965; p.lines = p.lines.filter(l => { const up = l.y < p.h * 0.07, dn = l.y > p.h * 0.9; if (!(up || dn) || !foot.test(l.s)) return true; if (up) p.top = Math.max(p.top, l.y + l.h * 1.4); else p.end = Math.min(p.end, l.y - 2); return false; }); } return pages; };

  // Đọc bằng pdf.js. Trả về { pages, math, scan }
  async function open(lib, bytes) {
    const doc = await lib.getDocument({ data: bytes.slice(), isEvalSupported: false, ...(open.opts || {}) }).promise, pages = []; let math = 0, chars = 0, pics = 0;
    for (let n = 1; n <= Math.min(doc.numPages, 60); n++) {
      const pg = await doc.getPage(n), v = pg.getViewport({ scale: 1 }), tc = await pg.getTextContent(), items = []; for (const t of tc.items) { if (!t.str) continue; const m = lib.Util ? lib.Util.transform(v.transform, t.transform) : t.transform, h = Math.hypot(m[2], m[3]) || t.height || 10, st = tc.styles[t.fontName] || {}; let font = ""; try { font = pg.commonObjs.has(t.fontName) ? pg.commonObjs.get(t.fontName).name || "" : ""; } catch { /* chưa nạp phông */ } items.push({ str: t.str, x: m[4], y: m[5] - h, w: t.width * v.scale, h, font: font || st.fontFamily || "" }); chars += t.str.trim().length; if (MATHF.test(font) || /[\ue000-\uf8ff∫∑√]/.test(t.str)) math++; }
      const ops = await pg.getOperatorList(), O = lib.OPS; pics += ops.fnArray.filter(f => f === O.paintImageXObject || f === O.paintInlineImageXObject).length; pages.push({ n, w: v.width, h: v.height, items, lines: lines(items, v.width) });
    }
    return { doc, pages: trim(pages), math, pics, scan: chars < pages.length * 40, more: doc.numPages > 60 };
  }
  // Vẽ một vùng của trang thành hình
  async function crop(src, page, y1, y2, x1 = 0, x2 = 1, width = 1500) {
    const pg = await src.doc.getPage(page.n), base = pg.getViewport({ scale: 1 }), c = src.cache ||= new Map(); let cv = c.get(page.n);
    if (!cv) { const sc = Math.min(3, width / base.width), v = pg.getViewport({ scale: sc }); cv = document.createElement("canvas"); cv.width = Math.round(v.width); cv.height = Math.round(v.height); const g = cv.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); await pg.render({ canvasContext: g, canvas: cv, viewport: v }).promise; if (c.size > 3) c.delete(c.keys().next().value); c.set(page.n, cv); }
    const k = cv.width / base.width, X = Math.round(x1 * cv.width), Y = Math.max(0, Math.round(y1 * k)), W = Math.round((x2 - x1) * cv.width), H = Math.min(cv.height, Math.round(y2 * k)) - Y; if (W < 8 || H < 8) return null; const b = cv.getContext("2d", { willReadFrequently: true }).getImageData(X, Y, W, H), D = b.data; let l = W, r = -1, t = -1, e = -1;
    for (let y = 0; y < H; y++) { let any = false; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (D[i] < 215 || D[i + 1] < 215 || D[i + 2] < 215) { any = true; if (x < l) l = x; if (x > r) r = x; } } if (any) { if (t < 0) t = y; e = y; } } if (r - l < 6 || e - t < 6) return null; // trống hoặc chỉ là một nét kẻ ở chân trang
    const pad = 10, o = document.createElement("canvas"), px = Math.max(0, l - pad), py = Math.max(0, t - pad), pw = Math.min(W, r + pad) - px, ph = Math.min(H, e + pad) - py; o.width = pw; o.height = ph; const g = o.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, pw, ph); g.drawImage(cv, X + px, Y + py, pw, ph, 0, 0, pw, ph); return { canvas: o, w: Math.round(pw / k * 1.25), h: Math.round(ph / k * 1.25) };
  }
  // Tách câu theo vị trí: mỗi câu là một hoặc vài mảnh hình
  const CTX = /^\s*(?:Read the|Mark the|Đọc (?:đoạn|văn|bài|các|hiểu)|Dựa vào|Dùng (?:dữ|thông)|Sử dụng (?:dữ|thông)|Cho (?:đoạn|bài|thông tin|dữ kiện) |Questions?\s+\d+\s*(?:-|–|to))/iu;
  function regions(src) {
    let s = ""; const at = []; for (const p of src.pages) for (const l of p.lines) { at.push({ i: s.length, p, l }); s += l.s.replace(/\t/g, "    ") + "\n"; } const e = S.split(at.map(a => ({ p: [{ t: a.l.s.replace(/\t/g, "    ") }] }))), q = S.starts(s), locate = i => { let k = at.findLastIndex(a => a.i <= i); return Math.max(0, k); };
    // Vị trí bắt đầu của từng câu trong e.items: khớp theo thứ tự
    const pos = []; let j = 0; for (const it of e.items) { while (j < q.length && q[j].no !== it.no) j++; if (j >= q.length) break; pos.push(locate(q[j].at)); j++; } const cut = new Set([...pos]); at.forEach((a, k) => { if (S.HEAD.test(a.l.s) || /^[-–—\s*_]*(?:HẾT|THE END)[-–—\s*_]*$/iu.test(a.l.s) || /^\s*(?:BẢNG )?ĐÁP ÁN/u.test(a.l.s)) cut.add(k); }); const heads = at.map((a, k) => S.HEAD.test(a.l.s) ? k : -1).filter(k => k >= 0), lead = at.map((a, k) => CTX.test(a.l.s) && !pos.includes(k) && pos.some(x => x > k) && !heads.some(h => h < k && k - h < 4) ? k : -1).filter(k => k >= 0);
    // Đoạn đọc hiểu nằm ngay dưới tên phần, hoặc mở đầu bằng chữ lạ: bộ tách chữ đã biết câu nào có đoạn chung, chỉ cần tìm đúng dòng đầu của đoạn đó. Thiếu bước này thì đề Văn mất cả bài đọc.
    const bare = t => t.replace(/<\/?[a-z]+>|\\(?=[$<\\[|])/g, "").replace(/\s+/g, " ").trim(); e.items.forEach((x, j) => { if (x.ctx === undefined || pos[j] === undefined || j && e.items[j - 1].ctx === x.ctx) return; const from = heads.filter(h => h < pos[j]).pop() ?? -1, first = bare(e.ctxs[x.ctx].split("\n")[0]); if (j && pos[j - 1] > from || lead.some(k => k > from && k < pos[j])) return; /* chỉ đoạn nằm trước câu đầu của phần: chữ nằm sau phương án D có thể là mẩu của chính câu đó */ const k = at.findIndex((a, i) => i > from && i < pos[j] && bare(a.l.s) === first); if (k >= 0) lead.push(k); }); lead.sort((a, b) => a - b); lead.forEach(k => cut.add(k)); const stops = [...cut].sort((a, b) => a - b), region = k => { const n = stops.find(x => x > k) ?? at.length, parts = []; for (let i = k; i < n; i++) { const { p, l } = at[i], c = parts[parts.length - 1], key = p.n + ":" + l.col; if (c && c.key === key) { c.y2 = Math.max(c.y2, l.y + l.h * 1.45); } else parts.push({ key, p, col: l.col, two: l.two, y1: parts.length ? Math.min(p.top, l.y) : Math.max(0, l.y - l.h * 0.35), y2: l.y + l.h * 1.45 }); }
      // Kéo xuống sát dòng của câu sau để không mất hình vẽ nằm dưới chữ
      parts.forEach((c, i) => { const nx = i === parts.length - 1 && n < at.length && at[n].p === c.p && at[n].l.col === c.col ? at[n].l : null; c.y2 = nx ? Math.max(c.y2 - 2, nx.y - nx.h * 0.35) : i < parts.length - 1 || n < at.length ? c.p.end : Math.min(c.p.end, c.y2 + c.p.h * 0.25); }); return parts; };
    // Đoạn văn, bảng số liệu dùng chung cho mấy câu liền sau
    const ctx = lead.map((k, i) => { const end = Math.min(lead[i + 1] ?? Infinity, heads.find(h => h > k) ?? Infinity); return { parts: region(k), items: pos.map((x, j) => x > k && x < end ? j : -1).filter(j => j >= 0) }; }).filter(c => c.items.length);
    return { exam: e, box: pos.map(region), ctx };
  }
  // Lấy chữ có tin được không: không công thức, không hình, chữ có dấu không bị rời ra
  const clean = src => { const t = src.pages.map(p => p.lines.map(l => l.s).join("\n")).join("\n"), w = t.split(/\s+/).filter(Boolean), odd = w.filter(x => /^[\u00c0-\u1ef9]$/u.test(x) && !/^[àáảãạăâêôơưđýỷÀÁẢÃẠĐÝỶ]$/u.test(x)).length; return !src.scan && !src.math && !src.pics && odd < Math.max(2, w.length * 0.004); };
  return { lines, paragraphs, open, crop, regions, clean, MATHF };
})();
if (typeof module !== "undefined") module.exports = ExamPdf;
