// Mảnh giao diện nhỏ dùng chung cho bảng ở biểu tượng và các trang của tiện ích.
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const PATHS = { ok: "M20 6 9 17l-5-5", warn: "M12 9v4m0 4h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z", bad: "M18 6 6 18M6 6l12 12", wait: "M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z", rest: "M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4ZM7 2v2m4-2v2" };
const icon = n => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS(s.namespaceURI, "path"); for (const [k, v] of Object.entries({ viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v); p.setAttribute("d", PATHS[n]); s.append(p); return s; };
const state = (kind, ico, text, small) => { const d = el("div", "st " + kind), t = el("div", "", text); if (small) t.append(el("small", "", small)); d.append(icon(ico), t); return d; };
const kv = (k, v) => { const d = el("div", "kv"); d.append(el("span", "", k), el("b", "", v)); return d; };
const row = (...x) => { const d = el("div", "row"); d.append(...x.filter(Boolean)); return d; };
let fail = () => {};
const btn = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = async () => { b.disabled = true; fail(""); try { await fn(); } catch (e) { fail(e.message); } finally { b.disabled = false; } }; return b; };
const ctl = async (what, x) => { const r = await control(what, x); if (r?.error) throw Object.assign(Error(r.error), { why: r.why }); return r; };
const remain = t => { const m = Math.max(0, Math.ceil((t - Date.now()) / 60000)); return m >= 60 ? `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ""}` : `${m} phút`; };
const REASONS = ["Đi vệ sinh", "Uống nước", "Mệt", "Việc gia đình", "Máy bị lỗi", "Khác"];
const select = (label, list) => { const s = el("select"); s.setAttribute("aria-label", label); for (const [v, t] of list) { const o = el("option", "", t); o.value = v; s.append(o); } return s; };
