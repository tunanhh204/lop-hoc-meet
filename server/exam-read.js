// Đọc file đề thành một dạng chung: { blocks, images, notes }. Chạy trong trình duyệt của cô nên file gốc không phải gửi đi đâu.
// blocks: { p: [đoạn chữ] } hoặc { t: [[ô]] } với ô = [blocks]. Đoạn chữ: { t, b, i, u, c, h, v } chữ và định dạng, { m } công thức LaTeX, { img, w, h } hình, { br }, { tab }, { shape } hình vẽ không đọc được.
const ExamRead = (() => {
  const X = typeof require === "function" && typeof window === "undefined" ? require("./exam-math") : ExamMath, { xml, kid, kids, text, find } = X;
  const u8 = s => new TextEncoder().encode(s), utf = b => new TextDecoder().decode(b), MAX = 3e8;
  class Bad extends Error {}
  const inflate = async b => {
    if (typeof DecompressionStream === "undefined") return new Uint8Array(require("zlib").inflateRawSync(b));
    const r = new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader(), out = []; let n = 0;
    for (;;) { const { done, value } = await r.read(); if (done) break; n += value.length; if (n > MAX) throw new Bad("File giải nén ra quá lớn"); out.push(value); }
    const o = new Uint8Array(n); let i = 0; for (const x of out) { o.set(x, i); i += x.length; } return o;
  };
  // ---- ZIP (docx, xlsx, pptx, odt… đều là ZIP) ----
  function unzip(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength); let e = b.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Bad("File bị hỏng hoặc tải chưa xong");
    const list = new Map(); let o = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n-- > 0 && o + 46 <= b.length && v.getUint32(o, true) === 0x02014b50;) {
      const nl = v.getUint16(o + 28, true), name = utf(b.subarray(o + 46, o + 46 + nl)).replace(/\\/g, "/"); list.set(name, { m: v.getUint16(o + 10, true), f: v.getUint16(o + 8, true), size: v.getUint32(o + 20, true), full: v.getUint32(o + 24, true), at: v.getUint32(o + 42, true) });
      o += 46 + nl + v.getUint16(o + 30, true) + v.getUint16(o + 32, true);
    }
    const get = async name => { const x = list.get(name) || list.get(name.replace(/^\//, "")); if (!x) return null; if (x.f & 1) throw new Bad("File có đặt mật khẩu. Cô bỏ mật khẩu rồi tải lại nhé."); if (x.full > MAX) throw new Bad("File quá lớn"); const p = x.at + 30 + v.getUint16(x.at + 26, true) + v.getUint16(x.at + 28, true), d = b.subarray(p, p + x.size); return x.m ? inflate(d) : d; };
    return { get, names: [...list.keys()], xml: async n => { const d = await get(n); return d ? xml(utf(d)) : null; } };
  }
  const at = (dir, t) => { if (t.startsWith("/")) return t.slice(1); const p = (dir ? dir.split("/") : []).concat(t.split("/")), o = []; for (const x of p) x === ".." ? o.pop() : x !== "." && x && o.push(x); return o.join("/"); };
  async function rels(z, part) { const i = part.lastIndexOf("/"), dir = part.slice(0, Math.max(i, 0)), r = await z.xml(`${dir ? dir + "/" : ""}_rels/${part.slice(i + 1)}.rels`), m = {}; for (const x of r ? kids(r.c.find(y => y.n), "Relationship") : []) m[x.a.Id] = { type: x.a.Type || "", to: x.a.TargetMode === "External" ? null : at(dir, x.a.Target || "") }; return m; }

  // ---- Chữ Việt gõ bằng phông cũ (.VnTime, VNI-Times) ----
  const pairs = (a, b) => { const x = [...a], y = [...b], m = {}; x.forEach((c, i) => { m[c] = y[i]; }); return m; };
  const TC = pairs("µ¸¶·¹¨»¾¼½Æ©ÇÊÈÉË®ÌÐÎÏÑªÒÕÓÔÖ×ÝØÜÞßãáâä«åèæçé¬êíëìîïóñòô\u00adõøö÷ùúýûüþ¡¢§£¤¥¦", "àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵĂÂĐÊÔƠƯ");
  const tcvn = (s, up) => { const o = s.replace(/[\u00a1-\u00fe]/g, c => TC[c] ?? c); return up ? o.toUpperCase() : o; };
  const VT = { ø: "\u0300", ù: "\u0301", û: "\u0309", õ: "\u0303", ï: "\u0323", ê: "\u0306", è: "\u0306\u0300", é: "\u0306\u0301", ú: "\u0306\u0309", ü: "\u0306\u0303", ë: "\u0306\u0323", â: "\u0302", à: "\u0302\u0300", á: "\u0302\u0301", å: "\u0302\u0309", ã: "\u0302\u0303", ä: "\u0302\u0323" };
  const vni = s => s.replace(/([aeouyAEOUYôöÔÖ])([øùûõïêèéúüëâàáåãäØÙÛÕÏÊÈÉÚÜËÂÀÁÅÃÄ])/g, (m, a, b) => ({ ô: "ơ", ö: "ư", Ô: "Ơ", Ö: "Ư" }[a] || a) + VT[b.toLowerCase()]).replace(/[ñÑôÔöÖæÆóÓòÒîÎ]/g, c => ({ ñ: "đ", Ñ: "Đ", ô: "ơ", Ô: "Ơ", ö: "ư", Ö: "Ư", æ: "ỉ", Æ: "Ỉ", ó: "ĩ", Ó: "Ĩ", ò: "ị", Ò: "Ị", î: "ỵ", Î: "Ỵ" }[c])).normalize("NFC");
  const SYM = {}; { const put = (a, s) => [...s].forEach((c, i) => { SYM[a + i] = c; }); put(0x21, "!∀#∃%&∋()∗+,−./0123456789:;<=>?≅ΑΒΧΔΕΦΓΗΙϑΚΛΜΝΟΠΘΡΣΤΥςΩΞΨΖ[∴]⊥_‾αβχδεφγηιϕκλμνοπθρστυϖωξψζ{|}∼"); put(0xa0, "€ϒ′≤⁄∞ƒ♣♦♥♠↔←↑→↓°±″≥×∝∂•÷≠≡≈…⏐⎯↵ℵℑℜ℘⊗⊕∅∩∪⊃⊇⊄⊂⊆∈∉∠∇®©™∏√⋅¬∧∨⇔⇐⇑⇒⇓◊〈®©™∑"); SYM[0xf1] = "〉"; SYM[0xf2] = "∫"; }
  const WD = { 0xfc: "✓", 0xfb: "✗", 0xfe: "☑", 0xfd: "☒", 0xa8: "☐", 0x6f: "□", 0x6e: "■", 0xe0: "→", 0xe8: "→", 0xf0: "⇨", 0xdf: "←", 0xf3: "⇔", 0x6c: "●", 0xa7: "▪", 0xd8: "➢", 0x76: "❖", 0x4a: "☺" };
  const symbol = (font, n) => /wingdings/i.test(font) ? WD[n & 255] || "•" : /symbol|mt ?extra/i.test(font) ? SYM[n & 255] || "" : n >= 0xf000 && n < 0xf100 ? SYM[n & 255] || "" : String.fromCodePoint(n);
  const recode = (s, font) => !font ? s : /^\.?Vn/i.test(font) && /[\u00a1-\u00fe]/.test(s) ? tcvn(s, /H$/.test(font)) : /^VNI[- ]/i.test(font) ? vni(s) : /^symbol$/i.test(font) ? [...s].map(c => { const n = c.codePointAt(0); return n >= 0xf000 && n < 0xf100 || n > 32 && n < 256 ? SYM[n & 255] || c : c; }).join("") : s.replace(/[\uf020-\uf0ff]/g, c => symbol(font, c.charCodeAt(0)));

  // ---- Ghép đoạn chữ ----
  const same = (a, b) => a.t !== undefined && b.t !== undefined && ["b", "i", "u", "c", "h", "v"].every(k => (a[k] || "") === (b[k] || ""));
  const runs = list => { const o = []; for (const r of list) { if (r.t === "") continue; const p = o[o.length - 1]; if (p && same(p, r)) p.t += r.t; else o.push({ ...r }); } for (const r of o) if (r.t) r.t = r.t.normalize("NFC"); return o; };
  const dark = c => /^(auto|windowtext|0{6}|0{3})$/i.test(c || "") || !c;
  const fmt = o => { for (const k in o) if (!o[k] && k !== "img") delete o[k]; return o; };

  // ---- Word .docx ----
  const RO = n => { let s = ""; for (const [v, r] of [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]) while (n >= v) { s += r; n -= v; } return s; };
  const AB = n => { let s = ""; for (; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
  const count = (n, f) => /bullet|none/.test(f) ? "" : f === "upperLetter" ? AB(n) : f === "lowerLetter" ? AB(n).toLowerCase() : f === "upperRoman" ? RO(n) : f === "lowerRoman" ? RO(n).toLowerCase() : f === "decimalZero" ? String(n).padStart(2, "0") : String(n);
  const yes = (p, k) => { const x = kid(p, k); return x ? !/^(0|false|none|off)$/i.test(x.a["w:val"] ?? "1") : undefined; };
  async function docx(z, ctx) {
    const top = await rels(z, ""), main = (Object.values(top).find(r => /officeDocument$/.test(r.type)) || {}).to || "word/document.xml", doc = await z.xml(main); if (!doc) throw new Bad("Không tìm thấy nội dung trong file Word");
    const dir = main.replace(/[^/]*$/, ""), rel = await rels(z, main), sx = await z.xml(dir + "styles.xml"), nx = await z.xml(dir + "numbering.xml"), styles = {}, S = sx && kid(sx, "w:styles");
    const rp = p => p ? { b: yes(p, "w:b"), i: yes(p, "w:i"), u: yes(p, "w:u"), c: (kid(p, "w:color") || { a: {} }).a["w:val"], h: hi(p), v: { superscript: "sup", subscript: "sub", baseline: "" }[(kid(p, "w:vertAlign") || { a: {} }).a["w:val"]], f: font(p), x: yes(p, "w:vanish") } : {};
    const hi = p => { const h = kid(p, "w:highlight"), s = kid(p, "w:shd"); if (h) return h.a["w:val"] === "none" ? "" : h.a["w:val"]; const f = s && s.a["w:fill"]; return f && !/^(auto|f{6})$/i.test(f) ? f : undefined; }, font = p => { const f = kid(p, "w:rFonts"); return f && (f.a["w:ascii"] || f.a["w:hAnsi"]); };
    const mix = (...l) => { const o = {}; for (const x of l) for (const k in x) if (x[k] !== undefined) o[k] = x[k]; return o; };
    for (const s of kids(S, "w:style")) styles[s.a["w:styleId"]] = { on: (kid(s, "w:basedOn") || { a: {} }).a["w:val"], r: rp(kid(s, "w:rPr")), num: kid(kid(s, "w:pPr"), "w:numPr"), def: s.a["w:type"] === "paragraph" && s.a["w:default"] === "1" };
    const style = (id, n = 0) => { const s = styles[id]; if (!s || n > 12) return { r: {} }; if (s.full) return s.full; const b = s.on ? style(s.on, n + 1) : { r: {} }; return s.full = { r: mix(b.r, s.r), num: s.num || b.num }; };
    const def = mix(rp(kid(kid(kid(S, "w:docDefaults"), "w:rPrDefault"), "w:rPr"))), normal = Object.keys(styles).find(k => styles[k].def);
    // Đánh số tự động: "Câu 1." và "A." nhiều khi không nằm trong chữ mà do Word tự đếm
    const N = nx && kid(nx, "w:numbering"), abs = {}, nums = {}, cnt = {}, seen = new Set();
    const lvl = l => ({ start: +(kid(l, "w:start") || { a: { "w:val": 1 } }).a["w:val"], f: (kid(l, "w:numFmt") || { a: { "w:val": "decimal" } }).a["w:val"], t: (kid(l, "w:lvlText") || { a: { "w:val": "" } }).a["w:val"] || "", r: rp(kid(l, "w:rPr")) });
    for (const a of kids(N, "w:abstractNum")) { const o = abs[a.a["w:abstractNumId"]] = {}; for (const l of kids(a, "w:lvl")) o[+l.a["w:ilvl"]] = lvl(l); }
    for (const n of kids(N, "w:num")) { const o = nums[n.a["w:numId"]] = { a: (kid(n, "w:abstractNumId") || { a: {} }).a["w:val"], o: {} }; for (const x of kids(n, "w:lvlOverride")) { const s = kid(x, "w:startOverride"), l = kid(x, "w:lvl"); o.o[+x.a["w:ilvl"]] = { s: s ? +s.a["w:val"] : undefined, l: l && lvl(l) }; } }
    function label(p, st) {
      const np = kid(p, "w:numPr") || st.num; if (!np) return null; const id = (kid(np, "w:numId") || kid(st.num, "w:numId") || { a: {} }).a["w:val"], l = +(kid(np, "w:ilvl") || { a: { "w:val": 0 } }).a["w:val"], n = nums[id]; if (!n || id === "0" || !abs[n.a]) return null;
      const L = i => (n.o[i] && n.o[i].l) || abs[n.a][i], c = cnt[n.a] ||= []; if (!seen.has(id)) { seen.add(id); for (const i in n.o) if (n.o[i].s !== undefined) c[i] = n.o[i].s - 1; }
      const d = L(l); if (!d) return null; c[l] = c[l] === undefined ? d.start : c[l] + 1; c.length = l + 1; for (let i = 0; i < l; i++) c[i] ??= L(i) ? L(i).start : 1;
      const s = d.f === "bullet" ? "• " : d.t.replace(/%(\d)/g, (m, i) => L(i - 1) ? count(c[i - 1], L(i - 1).f) : ""); return s.trim() ? { s: s.trim() + (d.f === "bullet" ? " " : ""), r: d.r } : null;
    }
    const pic = async (id, w, h, crop) => { const r = rel[id]; if (!r || !r.to) return null; const n = await ctx.image(r.to + (crop ? "#" + crop.join() : ""), () => z.get(r.to), "", crop); return n < 0 ? null : fmt({ img: n, w: Math.round(w) || 0, h: Math.round(h) || 0 }); };
    const px = s => { const m = /^([\d.]+)(pt|in|cm|mm|px)?$/.exec(String(s || "").trim()); return m ? m[1] * ({ pt: 96 / 72, in: 96, cm: 37.8, mm: 3.78 }[m[2]] || 1) : 0; }, css = s => Object.fromEntries(String(s || "").split(";").map(x => x.split(":").map(y => y.trim())));
    // Hình, công thức, hộp chữ nằm trong một đoạn chữ
    async function art(n, out, more, ext) {
      if (n.n === "mc:AlternateContent") { const c = kid(n, "mc:Choice"), f = kid(n, "mc:Fallback"), a = []; if (c) for (const x of c.c) if (x.n) await art(x, a, more, ext); if (a.length && !a.every(x => x.shape)) return void out.push(...a); const b = []; if (f) for (const x of f.c) if (x.n) await art(x, b, [], ext); return void out.push(...(b.some(x => x.img !== undefined) ? b : a.length ? a : b)); }
      if (n.n === "w:object" || n.n === "w:pict" || /^v:/.test(n.n)) {
        const o = find(n, "o:OLEObject"); if (o && /equation|mathtype/i.test(o.a.ProgID || "")) { const r = rel[o.a["r:id"]], b = r && r.to && await z.get(r.to); let m = ""; try { m = b ? X.mathtype(b) : ""; } catch { m = ""; } if (m) return void out.push({ m }); ctx.lost++; }
        const all = []; (function go(x) { if (x.n === "v:imagedata") all.push(x); if (x.n === "w:txbxContent") return; for (const y of x.c) if (y.n) go(y); })(n); const sh = find(n, "v:shape") || find(n, "v:rect") || n, s = css(sh.a.style);
        for (const x of all) { const f = k => { const t = x.a[k]; return !t ? 0 : /f$/.test(t) ? parseFloat(t) / 65536 : +t || 0; }, crop = [f("cropleft"), f("croptop"), f("cropright"), f("cropbottom")], r = await pic(x.a["r:id"] || x.a["o:relid"], px(s.width), px(s.height), crop.some(Boolean) ? crop : undefined); if (r) out.push(r); }
        const tb = find(n, "w:txbxContent"); if (tb) more.push(...await body(tb)); if (!all.length && !tb && n.n !== "w:object" && find(n, "v:line") | !!find(n, "v:shape") | !!find(n, "v:group") | !!find(n, "v:rect") | !!find(n, "v:oval")) out.push({ shape: 1 }); if (!all.length && n.n === "w:object") out.push({ shape: 1 }); return;
      }
      if (n.n === "w:drawing" || n.n === "wp:inline" || n.n === "wp:anchor") { const e = find(n, "wp:extent"); ext = e ? [e.a.cx / 9525, e.a.cy / 9525] : ext; }
      if (n.n === "pic:pic") {
        const b = find(n, "a:blip"), s = find(n, "a:srcRect"), x = find(n, "a:ext"), k = s ? ["l", "t", "r", "b"].map(y => (+s.a[y] || 0) / 1e5) : [], id = b && (b.a["r:embed"] || b.a["r:link"]), sz = x && x.a.cx ? [x.a.cx / 9525, x.a.cy / 9525] : ext || [0, 0];
        const big = ext && sz[0] > ext[0] * 1.02 ? ext[0] / sz[0] : 1, r = id && await pic(id, sz[0] * big, sz[1] * big, k.some(Boolean) ? k : undefined); out.push(r || { shape: 1 }); return;
      }
      if (n.n === "w:txbxContent") { more.push(...await body(n)); return; } if (/^(c:chart|dgm:relIds|wps:wsp)$/.test(n.n)) { const t = find(n, "w:txbxContent"); if (t && text(t).trim()) more.push(...await body(t)); else out.push({ shape: 1 }); return; }
      for (const x of n.c) if (x.n && !/^(wp:docPr|a:extLst|pic:spPr)$/.test(x.n)) await art(x, out, more, ext);
    }
    // Chú thích cuối trang, cuối bài: Word cất lời ở file riêng. Số để lại trong chữ, lời đi kèm trong { fn }, tách câu xong thì đặt ngay dưới đoạn có số đó
    const fn = { "w:footnoteReference": ["footnotes.xml", "w:footnotes", "w:footnote", 0], "w:endnoteReference": ["endnotes.xml", "w:endnotes", "w:endnote", 0] }, doc2 = {};
    async function foot(y, out) { const f = fn[y.n], x = kids(kid(doc2[f[0]] ??= await z.xml(dir + f[0]) || { c: [] }, f[1]), f[2]).find(v => v.a["w:id"] === y.a["w:id"]); if (!x) return; const own = /^(1|true|on)$/.test(y.a["w:customMarkFollows"] || ""), k = own ? "" : f[0][0] === "e" ? RO(++f[3]).toLowerCase() : String(++f[3]); if (k) out.push({ t: k, v: "sup" }); const b = await body(x); if (b.length) out.push({ fn: { k, b } }); }
    async function inline(n, base, out, more) {
      for (const x of n.c) switch (x.n) {
        case undefined: case "w:pPr": case "w:del": case "w:moveFrom": case "w:rPr": break;
        case "m:oMath": { const m = X.omml(x); if (m) out.push({ m }); break; } case "m:oMathPara": for (const y of kids(x, "m:oMath")) { const m = X.omml(y); if (m) out.push({ m }); } break;
        case "w:r": {
          const p = kid(x, "w:rPr"), rs = p && kid(p, "w:rStyle"), f = mix(base, rs ? style(rs.a["w:val"]).r : {}, rp(p)); if (f.x) break; const k = fmt({ b: f.b, i: f.i, u: f.u, c: dark(f.c) ? "" : f.c, h: f.h, v: f.v }), put = t => out.push({ t: recode(t, f.f), ...k });
          if (out.fld === 1 && !x.c.some(y => y.n === "w:fldChar")) break;
          for (const y of x.c) if (y.n === "w:t") put(text(y)); else if (y.n === "w:tab" || y.n === "w:ptab") out.push({ tab: 1 }); else if (y.n === "w:br" || y.n === "w:cr") { if (!y.a["w:type"] || y.a["w:type"] === "textWrapping") out.push({ br: 1 }); } else if (y.n === "w:noBreakHyphen") put("-"); else if (y.n === "w:sym") out.push({ t: symbol(y.a["w:font"] || "", parseInt(y.a["w:char"], 16)), ...k });
            else if (y.n === "w:fldChar") out.fld = { begin: 1, separate: 0, end: 0 }[y.a["w:fldCharType"]]; else if (fn[y.n]) await foot(y, out); else if (/^(w:drawing|w:pict|w:object|mc:AlternateContent)$/.test(y.n || "")) await art(y, out, more);
          break;
        }
        default: if (/^(w:hyperlink|w:ins|w:moveTo|w:smartTag|w:sdt|w:sdtContent|w:fldSimple|w:customXml|w:bdo|w:dir)$/.test(x.n)) await inline(x, base, out, more);
      }
    }
    async function para(p) {
      const pp = kid(p, "w:pPr"), id = (kid(pp, "w:pStyle") || { a: {} }).a["w:val"] || normal, st = style(id), base = mix(def, st.r), out = [], more = [], n = pp || st.num ? label(pp || { c: [] }, st) : null; out.fld = 0; await inline(p, base, out, more);
      if (n && (out.length || more.length || !n.s.startsWith("•"))) { const f = mix(base, { b: undefined }, n.r, rp(kid(pp, "w:rPr"))); out.unshift({ t: recode(n.s, n.s.startsWith("•") ? "" : f.f) + " ", ...fmt({ b: f.b, i: f.i, u: f.u, c: dark(f.c) ? "" : f.c, h: f.h }) }); }
      const al = (kid(pp, "w:jc") || { a: {} }).a["w:val"]; return [fmt({ p: runs(out), al: /center/.test(al || "") ? "c" : "" }), ...more];
    }
    async function body(n) {
      const o = []; for (const x of n.c) if (x.n === "w:p") o.push(...await para(x)); else if (x.n === "w:tbl") { const rows = []; for (const r of flat(x, "w:tr")) { const row = []; for (const c of flat(r, "w:tc")) { const cp = kid(c, "w:tcPr"), vm = kid(cp, "w:vMerge"), sp = +(kid(cp, "w:gridSpan") || { a: {} }).a["w:val"] || 1; row.push(vm && vm.a["w:val"] !== "restart" ? [] : await body(c)); for (let i = 1; i < sp; i++) row.push([]); } rows.push(row); } if (rows.length) o.push({ t: rows }); }
        else if (/^(w:sdt|w:sdtContent|w:ins|w:customXml|w:smartTag|w:moveTo)$/.test(x.n || "")) o.push(...await body(x)); else if (/^m:oMath/.test(x.n || "")) o.push({ p: [{ m: X.omml(x) }] }); return o;
    }
    const flat = (n, name) => n.c.flatMap(x => x.n === name ? [x] : /^(w:sdt|w:sdtContent|w:customXml|w:ins)$/.test(x.n || "") ? flat(x, name) : []);
    return body(kid(kid(doc, "w:document"), "w:body") || doc);
  }

  // ---- Excel .xlsx ----
  const col = s => { let n = 0; for (const c of s) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
  async function xlsx(z, ctx) {
    const top = await rels(z, ""), main = (Object.values(top).find(r => /officeDocument$/.test(r.type)) || {}).to || "xl/workbook.xml", wb = await z.xml(main); if (!wb) throw new Bad("Không tìm thấy bảng tính trong file"); const rel = await rels(z, main), dir = main.replace(/[^/]*$/, "");
    const rp = p => { if (!p) return {}; const v = k => { const x = kid(p, k); return x ? !/^(0|false|none)$/.test(x.a.val ?? "1") : 0; }, c = kid(p, "color"), va = kid(p, "vertAlign"); return fmt({ b: v("b"), i: v("i"), u: v("u"), c: c && c.a.rgb && !/^(FF)?0{6}$/i.test(c.a.rgb) ? c.a.rgb.slice(-6) : c && +c.a.theme > 3 ? "t" + c.a.theme : "", v: va ? { superscript: "sup", subscript: "sub" }[va.a.val] : "", f: (kid(p, "rFont") || kid(p, "name") || { a: {} }).a.val }); };
    const cut = ({ f, ...k }) => k, rich = n => { const r = kids(n, "r"); return r.length ? r.map(x => { const p = rp(kid(x, "rPr")); return { t: recode(text(kid(x, "t")), p.f), ...cut(p) }; }) : null; };
    const ss = await z.xml(dir + "sharedStrings.xml"), strs = ss ? kids(kid(ss, "sst"), "si").map(s => rich(s) || text(kid(s, "t"))) : [], sty = await z.xml(dir + "styles.xml"), SS = sty && kid(sty, "styleSheet"), fonts = kids(kid(SS, "fonts"), "font").map(rp);
    const fills = kids(kid(SS, "fills"), "fill").map(f => { const p = kid(f, "patternFill"), c = p && p.a.patternType === "solid" && kid(p, "fgColor"); return c ? c.a.rgb ? c.a.rgb.slice(-6) : "t" + c.a.theme : ""; }), xf = kids(kid(SS, "cellXfs"), "xf").map(x => ({ ...(fonts[+x.a.fontId || 0] || {}), h: fills[+x.a.fillId || 0] || "" }));
    const sheets = [];
    for (const s of kids(kid(kid(wb, "workbook"), "sheets"), "sheet")) {
      if (/hidden/i.test(s.a.state || "")) continue; const r = rel[s.a["r:id"]], sh = r && r.to && await z.xml(r.to); if (!sh) continue; const rows = [], put = (y, x, v) => { (rows[y] ||= [])[x] = [...(rows[y][x] || []), ...v]; };
      for (const row of kids(kid(kid(sh, "worksheet"), "sheetData"), "row")) for (const c of kids(row, "c")) {
        const m = /^([A-Z]+)(\d+)$/.exec(c.a.r || ""); if (!m) continue; const v = text(kid(c, "v")), f = xf[+c.a.s || 0] || {}; let x = c.a.t === "s" ? strs[+v] : c.a.t === "inlineStr" ? rich(kid(c, "is")) || text(kid(kid(c, "is"), "t")) : c.a.t === "b" ? (v === "1" ? "TRUE" : "FALSE") : c.a.t === "str" ? v : /^-?[\d.]+(e[+-]?\d+)?$/i.test(v) ? String(+(+v).toPrecision(12)) : v;
        if (x === undefined || x === "") continue; const k = cut(f); put(+m[2] - 1, col(m[1]), (Array.isArray(x) ? x.map(t => ({ ...k, ...t })) : [{ t: recode(x, f.f), ...k }]).flatMap(t => t.t.split(/\r?\n/).flatMap((y, i) => i ? [{ br: 1 }, { ...t, t: y }] : [{ ...t, t: y }])));
      }
      const sr = await rels(z, r.to), dr = Object.values(sr).find(q => /\/drawing$/.test(q.type)), dx = dr && dr.to && await z.xml(dr.to); // hình đặt trên ô nào thì thuộc ô đó
      if (dx) { const pr = await rels(z, dr.to); for (const a of dx.c.find(q => q.n).c) { const f = a.n && kid(a, "xdr:from"), b = f && find(a, "a:blip"), t = b && pr[b.a["r:embed"]]; if (!t || !t.to) continue; const n = await ctx.image(t.to, () => z.get(t.to)), e = find(a, "a:ext"); if (n >= 0) put(+text(kid(f, "xdr:row")), +text(kid(f, "xdr:col")), [fmt({ img: n, w: e && e.a.cx ? Math.round(e.a.cx / 9525) : 0, h: e && e.a.cy ? Math.round(e.a.cy / 9525) : 0 })]); } }
      sheets.push({ name: s.a.name || "", rows: tidy(rows) });
    }
    return sheets;
  }
  const tidy = rows => { const o = []; for (let y = 0; y < Math.min(rows.length, 5000); y++) { const r = rows[y] || [], n = Array.from({ length: Math.min(r.length, 60) }, (_, i) => runs(r[i] || [])); o.push(n); } while (o.length && o[o.length - 1].every(c => !c.length)) o.pop(); return o; };

  // ---- PowerPoint .pptx ----
  async function pptx(z, ctx) {
    const main = "ppt/presentation.xml", pr = await z.xml(main), rel = await rels(z, main), o = []; if (!pr) throw new Bad("Không đọc được file PowerPoint");
    for (const s of kids(kid(kid(pr, "p:presentation"), "p:sldIdLst"), "p:sldId")) {
      const r = rel[s.a["r:id"]], sl = r && r.to && await z.xml(r.to); if (!sl) continue; const im = await rels(z, r.to), items = [];
      const run = (x, out) => { const p = kid(x, "a:rPr"), a = p ? p.a : {}, f = p && kid(p, "a:solidFill"), c = f && find(f, "a:srgbClr"), h = p && kid(p, "a:highlight"); out.push({ t: recode(text(kid(x, "a:t")), ((p && kid(p, "a:latin")) || { a: {} }).a.typeface), ...fmt({ b: a.b === "1", i: a.i === "1", u: a.u && a.u !== "none", c: c && !/^0{6}$/.test(c.a.val) ? c.a.val : "", h: h ? "y" : "", v: +a.baseline > 0 ? "sup" : +a.baseline < 0 ? "sub" : "" }) }); };
      const para = p => { const out = []; for (const x of p.c) if (x.n === "a:r") run(x, out); else if (x.n === "a:br") out.push({ br: 1 }); else if (x.n === "mc:AlternateContent" || x.n === "a14:m") { const m = find(x, "m:oMath"); if (m) out.push({ m: X.omml(m) }); } return { p: runs(out) }; };
      const go = async n => { for (const x of n.c) { if (!x.n) continue; const off = find(x, "a:off"), y = off ? +off.a.y : 0, xx = off ? +off.a.x : 0; if (x.n === "p:sp") items.push({ y, x: xx, b: kids(kid(x, "p:txBody"), "a:p").map(para) }); else if (x.n === "p:pic") { const b = find(x, "a:blip"), t = b && im[b.a["r:embed"]], e = find(x, "a:ext"); if (t && t.to) { const k = await ctx.image(t.to, () => z.get(t.to)); if (k >= 0) items.push({ y, x: xx, b: [{ p: [fmt({ img: k, w: e ? Math.round(e.a.cx / 9525) : 0, h: e ? Math.round(e.a.cy / 9525) : 0 })] }] }); } } else if (x.n === "p:graphicFrame") { const t = find(x, "a:tbl"); if (t) items.push({ y, x: xx, b: [{ t: kids(t, "a:tr").map(w => kids(w, "a:tc").map(c => kids(kid(c, "a:txBody"), "a:p").map(para))) }] }); } else if (x.n === "p:grpSp" || x.n === "mc:AlternateContent" || x.n === "mc:Choice") await go(x); } };
      await go(kid(kid(kid(sl, "p:sld"), "p:cSld"), "p:spTree") || { c: [] }); items.sort((a, b) => a.y - b.y || a.x - b.x); for (const i of items) o.push(...i.b);
    }
    return o;
  }

  // ---- LibreOffice .odt .ods .odp ----
  async function odf(z, ctx) {
    const doc = await z.xml("content.xml"), st = await z.xml("styles.xml"); if (!doc) throw new Bad("Không đọc được file"); const root = kid(doc, "office:document-content"), styles = {}, lists = {};
    for (const s of [st && kid(st, "office:document-styles"), root]) for (const g of ["office:styles", "office:automatic-styles"]) for (const x of (kid(s, g) || { c: [] }).c) if (x.n === "style:style") styles[x.a["style:name"]] = { on: x.a["style:parent-style-name"], p: kid(x, "style:text-properties"), bg: (kid(x, "style:table-cell-properties") || { a: {} }).a["fo:background-color"], l: x.a["style:list-style-name"] }; else if (x.n === "text:list-style") lists[x.a["style:name"]] = Object.fromEntries(x.c.filter(y => y.n).map(y => [y.a["text:level"], y]));
    const S = (id, n = 0) => { const s = styles[id]; if (!s || n > 9) return {}; const b = S(s.on, n + 1), a = s.p ? s.p.a : {}, o = { ...b }; if (a["fo:font-weight"]) o.b = /bold|[6-9]00/.test(a["fo:font-weight"]); if (a["fo:font-style"]) o.i = a["fo:font-style"] !== "normal"; if (a["style:text-underline-style"]) o.u = a["style:text-underline-style"] !== "none"; if (a["fo:color"]) o.c = a["fo:color"].replace("#", ""); if (a["fo:background-color"]) o.h = /transparent|#f{6}/i.test(a["fo:background-color"]) ? "" : a["fo:background-color"]; if (a["style:text-position"]) o.v = /^super|^[1-9]/.test(a["style:text-position"]) ? "sup" : /^(sub|-)/.test(a["style:text-position"]) ? "sub" : ""; o.f = a["style:font-name"] || a["fo:font-family"] || b.f; return o; };
    async function inline(n, f, out, more) {
      const k = fmt({ b: f.b, i: f.i, u: f.u, c: dark(f.c) ? "" : f.c, h: f.h, v: f.v });
      for (const x of n.c) if (!x.n) out.push({ t: recode(x.replace(/\s+/g, " "), f.f), ...k }); else if (x.n === "text:span" || x.n === "text:a") await inline(x, { ...f, ...S(x.a["text:style-name"]) }, out, more); else if (x.n === "text:s") out.push({ t: " ".repeat(+x.a["text:c"] || 1), ...k }); else if (x.n === "text:tab") out.push({ tab: 1 }); else if (x.n === "text:line-break") out.push({ br: 1 });
        else if (x.n === "draw:frame") { const o = kid(x, "draw:object"), i = kid(x, "draw:image"), t = kid(x, "draw:text-box"), sz = a => { const m = /^([\d.]+)(\w+)/.exec(x.a[a] || ""); return m ? Math.round(m[1] * ({ cm: 37.8, in: 96, mm: 3.78, pt: 1.333 }[m[2]] || 1)) : 0; }; let m = "";
          if (o) { const h = (o.a["xlink:href"] || "").replace(/^\.\//, ""), d = await z.xml(h + "/content.xml"), r = d && d.c.find(y => y.n && /math$/.test(y.n)); if (r) m = X.mathml(r); } const ob = kid(x, "draw:object-ole"); if (!m && ob) { const b = await z.get((ob.a["xlink:href"] || "").replace(/^\.\//, "")); try { m = b ? X.mathtype(b) : ""; } catch { ctx.lost++; } } if (m) out.push({ m }); else if (i) { const h = i.a["xlink:href"] || "", j = await ctx.image(h, () => z.get(h)); if (j >= 0) out.push(fmt({ img: j, w: sz("svg:width"), h: sz("svg:height") })); else out.push({ shape: 1 }); } if (t) more.push(...await body(t)); }
        else if (/^draw:/.test(x.n)) out.push({ shape: 1 }); else if (x.n === "text:note") { const c = kid(x, "text:note-citation"), b = kid(x, "text:note-body"), k = c ? text(c).trim() : "", l = b ? await body(b) : []; if (k) out.push({ t: k, v: "sup" }); if (l.length) out.push({ fn: { k, b: l } }); } else if (!/^(office:annotation|text:soft-page-break|text:bookmark)/.test(x.n)) await inline(x, f, out, more);
    }
    const cnt = {};
    async function body(n, li) {
      const o = [];
      for (const x of n.c) if (x.n === "text:p" || x.n === "text:h") { const out = [], more = [], f = S(x.a["text:style-name"]); if (li && li.t) { out.push({ t: li.t + " ", ...fmt({ b: f.b, u: f.u, c: dark(f.c) ? "" : f.c }) }); li.t = ""; } await inline(x, f, out, more); o.push({ p: runs(out) }, ...more); }
        else if (x.n === "text:list") { const id = x.a["text:style-name"] || (li && li.id) || "", lv = (li ? li.lv : 0) + 1, d = (lists[id] || {})[lv], key = id + "/" + lv; if (!li && x.a["text:continue-numbering"] !== "true" && !x.a["text:continue-list"] || li) cnt[key] = undefined; for (const it of kids(x, "text:list-item")) { const s = +it.a["text:start-value"]; cnt[key] = s || (cnt[key] === undefined ? +((d && d.a["text:start-value"]) || 1) : cnt[key] + 1); const nf = d && d.n === "text:list-level-style-number" ? d.a["style:num-format"] : undefined, t = nf === undefined ? "•" : !nf ? "" : (d.a["style:num-prefix"] || "") + count(cnt[key], { A: "upperLetter", a: "lowerLetter", I: "upperRoman", i: "lowerRoman" }[nf] || "decimal") + (d.a["style:num-suffix"] || ""); o.push(...await body(it, { id, lv, t })); } }
        else if (x.n === "table:table") o.push({ t: await table(x) }); else if (/^(text:section|draw:page|draw:frame|draw:text-box|text:list-header|text:list-item|draw:g|draw:custom-shape)$/.test(x.n || "")) { if (x.n === "draw:frame" && !kid(x, "draw:text-box")) { const out = []; await inline({ c: [x] }, {}, out, o); if (out.length) o.push({ p: out }); } else o.push(...await body(x, li)); }
      return o;
    }
    async function table(t, sheet) { const rows = [], tr = n => n.c.flatMap(x => x.n === "table:table-row" ? [x] : /^table:table-(header-rows|row-group|rows)$/.test(x.n || "") ? tr(x) : []); for (const r of tr(t)) { const row = []; for (const c of r.c) if (/^table:(covered-)?table-cell$/.test(c.n || "")) { const b = await body(c), cs = c.a["table:style-name"] || r.a["table:default-cell-style-name"], cf = sheet && cs ? { ...S(cs), h: (styles[cs] || {}).bg } : null; if (cf) for (const q of b) if (q.p) q.p = q.p.map(z => z.t === undefined ? z : fmt({ b: cf.b, u: cf.u, c: dark(cf.c) ? "" : cf.c, h: /transparent|#f{6}/i.test(cf.h || "transparent") ? "" : cf.h, ...z })); const n = Math.min(+c.a["table:number-columns-repeated"] || 1, b.length ? 40 : 40); for (let i = 0; i < n; i++) row.push(b); } while (sheet && row.length && !row[row.length - 1].length) row.pop(); const n = +r.a["table:number-rows-repeated"] || 1; for (let i = 0; i < Math.min(n, row.some(c => c.length) ? n : 1); i++) rows.push(row); } return rows; }
    const main = (kid(root, "office:body") || { c: [] }).c.find(x => x.n) || { c: [] };
    if (main.n === "office:spreadsheet") { const s = []; for (const t of kids(main, "table:table")) s.push({ name: t.a["table:name"] || "", rows: tidy((await table(t, true)).map(r => r.map(c => c.flatMap((b, i) => b.p ? [...(i ? [{ br: 1 }] : []), ...b.p] : [])))) }); return { sheets: s }; }
    return { blocks: await body(main) };
  }

  // ---- Chữ thuần, CSV ----
  function decode(b) {
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b); if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b);
    try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { const s = new TextDecoder("windows-1258").decode(b).normalize("NFC"), l = new TextDecoder("latin1").decode(b); return (l.match(/[®µ¸¶¹¨©ª«¬­]/g) || []).length > (s.match(/[ạảấầẩẫậắằẳẵặđ]/g) || []).length * 2 ? tcvn(l) : s; }
  }
  const lines = s => s.replace(/\r\n?/g, "\n").split("\n").map(l => ({ p: runs(l.split("\t").flatMap((x, i) => i ? [{ tab: 1 }, { t: x }] : [{ t: x }])) }));
  function md(s) { // Markdown: chỉ cần chữ đậm, nghiêng và bảng
    const out = [], rows = s.replace(/\r\n?/g, "\n").split("\n"); let tb = null;
    const line = t => { const o = []; let i = 0; for (const m of t.matchAll(/\$[^$]+\$|\*\*(.+?)\*\*|__(.+?)__|(?<![*\w])\*([^*\s][^*]*?)\*(?!\*)|<u>(.+?)<\/u>|<br\s*\/?>/g)) { if (m.index > i) o.push({ t: t.slice(i, m.index) }); i = m.index + m[0].length; o.push(m[0][0] === "$" ? { t: m[0] } : m[1] || m[2] ? { t: m[1] || m[2], b: true } : m[3] ? { t: m[3], i: true } : m[4] ? { t: m[4], u: true } : { br: 1 }); } o.push({ t: t.slice(i) }); return { p: runs(o) }; };
    for (const r of rows) { if (/^\s*\|.*\|\s*$/.test(r)) { if (!/^[\s|:-]+$/.test(r)) (tb ||= []).push(r.trim().slice(1, -1).split(/(?<!\\)\|/).map(c => [line(c.trim())])); continue; } if (tb) { out.push({ t: tb }); tb = null; } out.push(line(r.replace(/^\s*#{1,6}\s+/, "").replace(/^(\s*)[*+-]\s+(?=[A-D][.)])/, "$1"))); } if (tb) out.push({ t: tb }); return out;
  }
  function csv(s) {
    const head = s.split(/\r?\n/, 5).join("\n"), d = [",", ";", "\t"].map(c => [head.split(c).length, c]).sort((a, b) => b[0] - a[0])[0][1], rows = [[""]]; let q = false;
    for (let i = 0; i < s.length; i++) { const c = s[i], r = rows[rows.length - 1]; if (q) { if (c === '"') { if (s[i + 1] === '"') { r[r.length - 1] += '"'; i++; } else q = false; } else r[r.length - 1] += c; } else if (c === '"' && r[r.length - 1] === "") q = true; else if (c === d) r.push(""); else if (c === "\n") rows.push([""]); else if (c !== "\r") r[r.length - 1] += c; }
    return [{ name: "", rows: tidy(rows.map(r => r.map(c => c ? c.split("\n").flatMap((x, i) => i ? [{ br: 1 }, { t: x }] : [{ t: x }]) : []))) }];
  }

  // ---- Trang web, và Word lưu dạng .html .mht ----
  async function html(s, ctx, parts = {}) {
    const root = xml(s.replace(/<(script|style|head|title)\b[\s\S]*?<\/\1>/gi, "").replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, "").replace(/<(br|hr|img|input|meta|link|col|wbr)\b((?:"[^"]*"|'[^']*'|[^"'>])*?)\/?>/gi, "<$1$2/>"), { li: [["li", "p"], ["ol", "ul"]], p: [["p"], ["td", "li", "div", "table", "body"]], td: [["td", "th", "p", "li"], ["tr", "table"]], th: [["td", "th", "p", "li"], ["tr", "table"]], tr: [["tr", "td", "th", "p", "li"], ["table"]], table: [["p"], ["td", "li", "div", "table", "body"]], ol: [["p"], ["td", "li", "div", "table", "body"]], ul: [["p"], ["td", "li", "div", "table", "body"]], div: [["p"], ["td", "li", "div", "table", "body"]] }); const out = []; let cur = [];
    const flush = all => { if (!all && cur.length && cur.every(r => r.lab)) return; if (cur.some(r => r.t === undefined || r.t.trim())) out.push({ p: runs(cur.map(({ lab, ...r }) => r)) }); cur = []; }; // nhãn "1." đứng chờ chữ của mục danh sách
    const ent = { nbsp: "\u00a0", ndash: "–", mdash: "—", hellip: "…", deg: "°", times: "×", le: "≤", ge: "≥", ne: "≠", alpha: "α", beta: "β", pi: "π", Delta: "Δ", rarr: "→", radic: "√", infin: "∞", plusmn: "±", middot: "·", frac12: "½" }, tx = t => t.replace(/&(\w+);/g, (m, e) => ent[e] ?? m).replace(/[ \t\r\n]+/g, " ");
    const css = (n, f) => { const s = (n.a.style || "") + (n.a.bgcolor ? ";background:" + n.a.bgcolor : "") + (n.a.color ? ";color:" + n.a.color : ""), g = { ...f }, m = k => (new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;]+)`, "i").exec(s) || [])[1]; const w = m("font-weight"), c = m("color"), b = m("background(?:-color)?") || m("mso-highlight"), d = m("text-decoration"), v = m("vertical-align"); if (w) g.b = /bold|[6-9]00/.test(w); if (/italic/.test(m("font-style") || "")) g.i = true; if (d) g.u = /underline/.test(d); if (c) { const q = /rgb\((\d+)\D+(\d+)\D+(\d+)/.exec(c); g.c = /black|windowtext|inherit/i.test(c) ? "" : q ? [q[1], q[2], q[3]].map(z => (+z).toString(16).padStart(2, "0")).join("") : c.replace("#", "").trim(); if (dark(g.c)) g.c = ""; } if (b) g.h = /white|transparent|#f{3,6}|none|inherit/i.test(b) ? "" : b.trim(); if (/super/.test(v || "")) g.v = "sup"; if (/^sub/.test(v || "")) g.v = "sub"; return g; };
    async function go(n, f, li) {
      for (const x of n.c) {
        if (!x.n) { const t = tx(x); if (t) cur.push({ t: cur.length ? t : t.trimStart(), ...fmt({ ...f }) }); continue; } const t = x.n.toLowerCase(), g = css(x, { ...f, ...(/^(b|strong|h[1-6])$/.test(t) ? { b: true } : /^(i|em)$/.test(t) ? { i: true } : t === "u" || t === "ins" ? { u: true } : t === "sup" ? { v: "sup" } : t === "sub" ? { v: "sub" } : t === "mark" ? { h: "y" } : {}) });
        if (t === "br") cur.push({ br: 1 }); else if (/^(m:|mml:)?math$/.test(t)) { const m = X.mathml(x); if (m) cur.push({ m }); } else if (/^(m:)?omath$/i.test(t)) cur.push({ m: X.omml(x) });
        else if (t === "img") { const u = x.a.src || "", w = +x.a.width || 0, h = +x.a.height || 0, d = /^data:image\/[\w+.-]+;base64,(.+)$/s.exec(u), b = d ? Uint8Array.from(atob(d[1].replace(/\s/g, "")), c => c.charCodeAt(0)) : parts[u] || parts[u.split("/").pop()]; const k = b ? await ctx.image(u.slice(0, 200) + b.length, async () => b) : -1; if (k >= 0) cur.push(fmt({ img: k, w, h })); else if (u) { ctx.far++; cur.push({ shape: 1 }); } }
        else if (t === "table") { flush(); const save = out.length, rows = [], tr = q => q.c.flatMap(y => /^tr$/i.test(y.n || "") ? [y] : /^(thead|tbody|tfoot)$/i.test(y.n || "") ? tr(y) : []); for (const r of tr(x)) { const row = []; for (const c of r.c) if (/^(td|th)$/i.test(c.n || "")) { const a = out.length; await go(c, css(c, {})); flush(); row.push(out.splice(a)); for (let i = 1; i < (+c.a.colspan || 1); i++) row.push([]); } rows.push(row); } out.length = save; out.push({ t: rows }); }
        else if (/^(p|div|h[1-6]|section|article|blockquote|li|ul|ol|body|html|center|header|footer|main|dl|dt|dd|pre|form|fieldset|figure)$/.test(t)) { flush(); if (t === "ol" || t === "ul") { let i = +(x.a.start || 1); for (const y of x.c) if (/^li$/i.test(y.n || "")) { flush(); const k = t === "ul" ? "•" : count(i++, { A: "upperLetter", a: "lowerLetter", I: "upperRoman", i: "lowerRoman" }[x.a.type] || (/upper-alpha/.test(x.a.style || "") ? "upperLetter" : /lower-alpha/.test(x.a.style || "") ? "lowerLetter" : "decimal")) + "."; cur.push({ t: k + " ", lab: 1 }); await go(y, css(y, g)); flush(true); } else if (y.n) await go({ c: [y] }, g); } else await go(x, g); flush(); } else await go(x, g);
      }
    }
    await go(root, {}); flush(); return out;
  }
  function mht(s) { // Word "Single File Web Page"
    const b = (/boundary="?([^"\r\n;]+)/i.exec(s) || [])[1], parts = {}; let main = ""; if (!b) return { main: s, parts };
    for (const p of s.split("--" + b)) { const i = p.search(/\r?\n\r?\n/); if (i < 0) continue; const h = p.slice(0, i), d = p.slice(i).trim(), loc = (/Content-Location:\s*(\S+)/i.exec(h) || [])[1] || "", q = /quoted-printable/i.test(h), raw = /base64/i.test(h) ? Uint8Array.from(atob(d.replace(/\s/g, "")), c => c.charCodeAt(0)) : Uint8Array.from((q ? d.replace(/=\r?\n/g, "").replace(/=([0-9A-F]{2})/gi, (m, x) => String.fromCharCode(parseInt(x, 16))) : d), c => c.charCodeAt(0)); if (/text\/html/i.test(h) && !main) main = decode(raw); else { parts[loc] = raw; parts[loc.split("/").pop()] = raw; } }
    return { main, parts };
  }

  // ---- RTF ----
  const hex = s => { const h = s.replace(/[^0-9a-f]/gi, ""), o = new Uint8Array(h.length >> 1); for (let i = 0; i < o.length; i++) o[i] = parseInt(h.substr(i * 2, 2), 16); return o; };
  async function rtf(s, ctx) {
    let out = []; const rows = [], fonts = {}, colors = [""], CP = { 163: "windows-1258", 238: "windows-1250", 204: "windows-1251", 161: "windows-1253", 128: "shift_jis", 134: "gbk", 0: "windows-1252" }; let cur = [], cell = null, i = 0, st = { u: 1 }, pend = [], fk = 0, no = ""; // fk: số chú thích cuối trang đã đếm
    const stack = [], SKIP = /^(stylesheet|info|header[lrf]?|footer[lrf]?|generator|listtable|listoverridetable|rsidtbl|themedata|colorschememapping|latentstyles|datastore|xmlnstbl|fldinst|filetbl|revtbl|ftnsep|ftnsepc|bkmkstart|bkmkend|mmathPr|wgrffmtfilter|nonshppict|datafield|objname|objclass|sp|sn|sv)$/;
    const f = () => fmt({ b: st.b, i: st.i, u: st.ul, c: st.cf ? colors[st.cf] || "" : "", h: st.hl ? "y" : "", v: st.v }), push = t => { if (st.skip) return; if (st.dest === "font") { st.name = (st.name || "") + t; return; } if (st.dest === "hex") { st.buf.push(t); return; } if (st.dest === "color") { if (t.includes(";")) { colors.push((st.r | st.g | st.bl) ? [st.r, st.g, st.bl].map(x => (x || 0).toString(16).padStart(2, "0")).join("") : ""); st.r = st.g = st.bl = 0; } return; } cur.push({ t: recode(t, (fonts[st.fn] || {}).name), ...f() }); };
    const bytes = () => { if (!pend.length) return; const b = Uint8Array.from(pend); pend = []; let t; const fo = fonts[st.fn] || {}; if (/^\.?Vn|^VNI/i.test(fo.name || "")) t = new TextDecoder("latin1").decode(b); else try { t = new TextDecoder(CP[fo.cs] || "windows-1252").decode(b); } catch { t = new TextDecoder("latin1").decode(b); } push(t); }, para = () => { bytes(); const p = { p: runs(cur) }; cur = []; if (st.tbl) (cell ||= []).push(p); else { endTable(); out.push(p); } }, endTable = () => { if (rows.length) { out.push({ t: rows.splice(0) }); } };
    let row = [];
    while (i < s.length) {
      const c = s[i];
      if (c === "{") { bytes(); stack.push(st); st = { ...st, star: false, starred: false }; i++; } else if (c === "}") {
        bytes(); const o = st; st = stack.pop() || { u: 1 }; i++; if (o.foot && o.foot !== st.foot) { if (cur.length) out.push({ p: runs(cur) }); const b = out; ({ cur, out } = o.foot); if (b.length) cur.push({ fn: { k: no, b } }); no = ""; } if (o.dest === "font" && o.name && o.fn !== undefined) { fonts[o.fn] = { cs: o.cs, name: o.name.replace(/;.*$/, "").trim() }; }
        if (o.dest === "hex" && st.dest !== "hex") { const b = hex(o.buf.join("")); if (o.kind === "obj") { let k = -1; for (let j = 0; j + 8 < b.length; j++) if (b[j] === 0xd0 && b[j + 1] === 0xcf && b[j + 2] === 0x11 && b[j + 3] === 0xe0) { k = j; break; } let m = ""; try { m = k >= 0 ? X.mathtype(b.subarray(k)) : ""; } catch { m = ""; } if (m) { cur.push({ m }); st.eq = true; } } else if (!st.eq) { const n = await ctx.image("rtf" + i, async () => b, o.kind); if (n >= 0 && o.kind === "wmf" && o.pw && o.ph) Object.assign(ctx.images[n], { w: o.pw / 15, h: o.ph / 15 }); if (n >= 0) cur.push(fmt({ img: n, w: Math.round((o.pw || 0) / 15), h: Math.round((o.ph || 0) / 15) })); } }
      } else if (c === "\\") {
        const m = /^\\(?:'([0-9a-fA-F]{2})|([a-zA-Z]+)(-?\d+)? ?|([\s\S]))/.exec(s.slice(i, i + 60)); if (!m) { i++; continue; } i += m[0].length;
        if (m[1]) { pend.push(parseInt(m[1], 16)); continue; } bytes(); const w = m[2], n = m[3] === undefined ? undefined : +m[3], on = n !== 0;
        if (!w) { if (m[4] === "*") st.star = true; else if (m[4] === "~") push("\u00a0"); else if (m[4] === "_") push("-"); else if (/[\\{}]/.test(m[4])) push(m[4]); else if (m[4] === "\n" || m[4] === "\r") para(); continue; }
        if (SKIP.test(w)) st.skip = true; else if (w === "mmath") { st.skip = true; ctx.omath = (ctx.omath || 0) + 1; } else if (st.star && !/^(shppict|objdata|pntext|listtext|blipuid|shpinst|shptxt|footnote)$/.test(w) && st.starred !== true) { st.skip = true; } st.star = false; st.starred = true;
        if (w === "footnote" && !st.skip && !st.foot) { st.foot = { cur, out }; cur = []; out = []; st.tbl = false; } else if (w === "chftn") { if (!st.skip && !st.foot) cur.push({ t: no = String(++fk), v: "sup" }); } else if (w === "blipuid") st.skip = true; else if (w === "fonttbl") st.dest = "font"; else if (w === "colortbl") { st.dest = "color"; colors.length = 0; } else if (w === "pict") { st.dest = "hex"; st.kind = ""; st.buf = []; } else if (w === "objdata") { st.dest = "hex"; st.kind = "obj"; st.buf = []; } else if (w === "object") st.eq = false;
        else if (w === "f") st.fn = n; else if (w === "fcharset") st.cs = n; else if (w === "red") st.r = n; else if (w === "green") st.g = n; else if (w === "blue") st.bl = n; else if (w === "pngblip") st.kind = "png"; else if (w === "jpegblip") st.kind = "jpg"; else if (w === "emfblip") st.kind = "emf"; else if (w === "wmetafile") st.kind = "wmf"; else if (w === "picw") st.qw = n; else if (w === "picwgoal") st.pw = st.qw === 0 ? 0 : n; else if (w === "pichgoal") st.ph = st.qw === 0 ? 0 : n; else if (w === "bin") i += n || 0;
        else if (w === "u") { push(String.fromCharCode(n < 0 ? n + 65536 : n)); for (let k = st.u; k > 0 && i < s.length; k--) { const e = /^(\\'[0-9a-fA-F]{2}|\\[a-z]+-?\d* ?|[^\\{}])/.exec(s.slice(i, i + 20)); if (!e) break; i += e[0].length; } } else if (w === "uc") st.u = n; else if (st.skip) continue;
        else if (w === "par" || w === "sect") para(); else if (w === "line") cur.push({ br: 1 }); else if (w === "tab") cur.push({ tab: 1 }); else if (w === "plain") { st.b = st.i = st.ul = st.v = 0; st.cf = st.hl = 0; } else if (w === "pard") st.tbl = false; else if (w === "intbl") st.tbl = true;
        else if (w === "cell") { para(); row.push(cell || []); cell = null; } else if (w === "row") { if (row.length) rows.push(row); row = []; } else if (w === "b") st.b = on; else if (w === "i") st.i = on; else if (w === "ul" || w === "ulw" || w === "uld" || w === "uldb") st.ul = on; else if (w === "ulnone") st.ul = 0; else if (w === "cf") st.cf = n; else if (w === "highlight" || w === "chcbpat" || w === "cb") st.hl = n; else if (w === "super") st.v = on ? "sup" : ""; else if (w === "sub") st.v = on ? "sub" : ""; else if (w === "nosupersub") st.v = "";
        else { const ch = { emdash: "—", endash: "–", lquote: "‘", rquote: "’", ldblquote: "“", rdblquote: "”", bullet: "•", emspace: " ", enspace: " ", qmspace: " " }[w]; if (ch) push(ch); }
      } else if (c === "\r" || c === "\n") i++; else { bytes(); const m = /^[^\\{}\r\n]+/.exec(s.slice(i, i + 4096)); push(m[0]); i += m[0].length; }
    }
    if (cur.length) para(); endTable(); return out;
  }

  // ---- Hình trong file ----
  const kindOf = b => b[0] === 0x89 && b[1] === 0x50 ? "png" : b[0] === 0xff && b[1] === 0xd8 ? "jpg" : b[0] === 0x47 && b[1] === 0x49 ? "gif" : b[0] === 0x42 && b[1] === 0x4d ? "bmp" : b[0] === 0x52 && b[8] === 0x57 ? "webp" : b[0] === 0x25 && b[1] === 0x50 ? "pdf" : b[0] === 1 && b[1] === 0 && b[40] === 0x20 && b[41] === 0x45 ? "emf" : b[0] === 0xd7 && b[1] === 0xcd || b[0] === 1 && b[2] === 9 && !b[1] ? "wmf" : b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 ? b[8] === 0x61 && b[9] === 0x76 ? "avif" : "heic" : b[0] === 0x49 && b[1] === 0x49 || b[0] === 0x4d && b[1] === 0x4d ? "tif" : /^\s*(<\?xml|<svg)/.test(utf(b.subarray(0, 200))) ? "svg" : "";
  const context = () => { const images = [], by = new Map(); return { images, lost: 0, far: 0, async image(key, get, kind, crop) { if (by.has(key)) return by.get(key); const b = await get(); let n = -1; if (b && b.length > 20) { const k = kindOf(b) || kind || ""; if (k) n = images.push({ kind: k, bytes: b, ...(crop ? { crop } : {}) }) - 1; } by.set(key, n); return n; } }; };

  const ext = n => (/\.([a-z0-9]+)$/i.exec(n || "") || [])[1]?.toLowerCase() || "";
  // Nhận ra loại file theo nội dung, không tin phần đuôi
  function sniff(b, name) {
    const e = ext(name), z = b[0] === 0x50 && b[1] === 0x4b && b[2] === 3; if (z) { const n = unzip(b).names; return n.some(x => /^word\//.test(x)) ? "docx" : n.some(x => /^xl\//.test(x)) ? (n.includes("xl/workbook.bin") ? "xlsb" : "xlsx") : n.some(x => /^ppt\//.test(x)) ? "pptx" : n.includes("content.xml") ? "odf" : n.some(x => /\.iwa$/.test(x)) ? "apple" : "zip"; }
    if (/^g(doc|sheet|slides)$/.test(e)) return "gdrive"; if (b[0] === 0x52 && b[1] === 0x61 && b[2] === 0x72 && b[3] === 0x21 || b[0] === 0x37 && b[1] === 0x7a && b[2] === 0xbc) return "rar";
    if (b[0] === 0xd0 && b[1] === 0xcf) return "ole"; const h = utf(b.subarray(0, 1024)); if (/^\s*%PDF|%PDF-/.test(h)) return "pdf"; if (/^\s*\{\\rtf/.test(h)) return "rtf"; const k = kindOf(b); if (k && k !== "svg") return "img"; if (e === "tex" || /\\documentclass|\\begin\{(ex|bt|document|enumerate|question)\}/.test(h)) return "tex";
    if (/^MIME-Version:/im.test(h) && /multipart\/related/i.test(h)) return "mht"; if (/^\s*(<!doctype html|<html|<\?xml[\s\S]*<html)/i.test(h) || /^html?$/.test(e)) return "html"; if (/<quiz>[\s\S]*<question\s+type=/.test(utf(b.subarray(0, 8192)))) return "moodle"; if (e === "csv" || e === "tsv") return "csv"; if (b[0] !== 0xff && b[0] !== 0xfe && [...b.subarray(0, 4096)].filter(x => x < 9 || x > 13 && x < 32).length > 8) return "la"; if (/(?:^|\n)[^\n{}]*(?<!\\)\{\s*(?:[=~][^{}]*|#\s*-?[\d.][^{}]*|T(?:RUE)?|F(?:ALSE)?)\s*\}/i.test(utf(b.subarray(0, 65536))) && /\n\s*\n|::/.test(utf(b.subarray(0, 65536)))) return "gift"; if (e === "md" || e === "markdown") return "md"; return "txt";
  }
  // file: { name, bytes }. Trả về { kind, blocks | sheets | tex | pdf | img, images, notes }
  async function read(file, lib = {}) {
    const b = file.bytes; if (!b || !b.length) throw new Bad("File trống"); const kind = sniff(b, file.name), ctx = context(), o = { kind, name: file.name, images: ctx.images, notes: [] };
    switch (kind) {
      case "docx": o.blocks = await docx(unzip(b), ctx); break; case "xlsx": o.sheets = await xlsx(unzip(b), ctx); break; case "pptx": o.blocks = await pptx(unzip(b), ctx); break; case "odf": Object.assign(o, await odf(unzip(b), ctx)); break;
      case "rtf": o.blocks = await rtf(new TextDecoder("latin1").decode(b), ctx); break; case "html": o.blocks = await html(decode(b), ctx); break; case "mht": { const m = mht(new TextDecoder("latin1").decode(b)); o.blocks = await html(m.main, ctx, m.parts); break; }
      case "csv": o.sheets = csv(decode(b)); break; case "md": o.blocks = md(decode(b)); break; case "txt": o.blocks = lines(decode(b)); break; case "tex": o.tex = decode(b); break; case "pdf": o.pdf = b; break; case "img": o.img = b; break;
      case "ole": { const L = lib.legacy || (typeof ExamOld !== "undefined" ? ExamOld : typeof require === "function" ? require("./exam-old") : null); if (!L) throw new Bad("Chưa đọc được file đời cũ này"); Object.assign(o, await L.read(b, ctx, { recode, runs, fmt, tidy, symbol, count })); break; }
      case "zip": o.zip = unzip(b); break; case "moodle": case "gift": { const Q = lib.quiz || (typeof ExamQuiz !== "undefined" ? ExamQuiz : typeof require === "function" ? require("./exam-quiz") : null); if (!Q) throw new Bad("Chưa đọc được loại file này"); o.quiz = await Q[kind](decode(b), ...(kind === "moodle" ? [ctx] : []), { html, lines }); break; }
      case "gdrive": throw new Bad("Đây chỉ là đường tắt tới Google Drive, chưa có đề bên trong. Cô mở file rồi chọn Tệp, Tải xuống, Microsoft Word (.docx) nhé."); case "apple": throw new Bad("File của Pages, Numbers trên máy Mac chưa đọc được. Cô xuất ra Word hoặc PDF rồi tải lên nhé."); case "rar": throw new Bad("File nén .rar, .7z chưa mở được. Cô giải nén rồi tải file đề lên nhé."); case "la": throw new Bad("Không nhận ra loại file này. Cô lưu lại thành Word, PDF hoặc Excel nhé."); default: throw new Bad("File Excel dạng .xlsb chưa đọc được. Cô lưu lại thành .xlsx nhé.");
    }
    if (ctx.lost) o.notes.push(`${ctx.lost} công thức MathType không đọc được, đang hiện bằng hình.`); if (ctx.omath) o.notes.push(`${ctx.omath} công thức trong file RTF không đọc được. Cô mở bằng Word, lưu thành .docx rồi tải lại nhé.`); if (ctx.far) o.notes.push(`${ctx.far} hình nằm ở trang web khác nên không lấy được.`);
    return o;
  }
  return { read, sniff, unzip, runs, kindOf, decode, lines, recode, tcvn, vni, Bad, u8 };
})();
if (typeof module !== "undefined") module.exports = ExamRead;
