// Máy chủ lớp học. Phần đồng ý và chụp ảnh nằm ở consent.js. Chạy: TEACHER_KEY=matkhau node server.js
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 8080;
const KEY = process.env.TEACHER_KEY || crypto.randomBytes(4).toString("hex");
const classes = {}; // code -> {allow, block, students, events, sse}
function cls(code) {
  return classes[code] ||= { allow: ["meet.google", "classroom", "docs.google", "quizizz", "violet"], block: ["youtube", "facebook", "roblox", "tiktok", "game", "liên quân"], students: {}, events: [], sse: new Set() };
}
function classify(c, s) {
  const t = (s.title + " " + s.host).toLowerCase();
  if (c.block.some(k => t.includes(k))) return "off";
  if (c.allow.some(k => t.includes(k))) return "learn";
  return "off";
}
function pub(c) {
  const now = Date.now();
  return { allow: c.allow, block: c.block, events: c.events.slice(0, 80),
    students: Object.values(c.students).map(s => ({ id: s.id, name: s.name, title: s.title, host: s.host, windows: s.windows, meetOpen: s.meetOpen,
      st: now - s.seen > 20000 ? "idle" : s.st, at: s.at || 0, ava: s.ava || "", viol: s.viol, mode: s.mode || "ext", frameAt: 0, shots: s.shots || 0, noCapture: !!s.noCapture, note: s.note || "" })) };
}
function push(c) { const d = "data: " + JSON.stringify(pub(c)) + "\n\n"; c.sse.forEach(r => r.write(d)); }
function ev(c, text, bad) { c.events.unshift({ at: Date.now(), text, bad: +bad || 0 }); /* 1: cần chú ý, 2: mất kết nối, rút đồng ý */ c.events.length = Math.min(c.events.length, 300); }
const body = req => new Promise(ok => { let b = ""; req.on("data", d => { b += d; if (b.length > 3e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")) } catch { ok({}) } }); });
const send = (res, o, code = 200) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization" }); res.end(JSON.stringify(o)); };
const normCode = s => { const m = /[a-z]{3}-[a-z]{4}-[a-z]{3}/i.exec(String(s || "")); return (m ? m[0] : String(s || "").trim()).toLowerCase().slice(0, 60); };
const clean = s => String(s || "").slice(0, 200);
const esc = s => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const html = (res, f) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" }); res.end(fs.readFileSync(path.join(__dirname, f))); };
const auth = require("./auth")({ KEY, body, send,
  onRemove: id => Object.values(classes).forEach(c => c.sse.forEach(r => { if (r.uid === id) r.end(); })) }), teacherAuth = req => auth.who(req).catch(() => null); // gỡ tài khoản: cắt luôn trang đang mở
const consent = require("./consent")({ teacherAuth, normCode, cls, push, ev, esc, body, send, html });

// Quá 20 giây không có tín hiệu: báo mất kết nối ngay, không đợi em khác gửi tin. Hết buổi thì chỉ đổi trạng thái, không ghi nhật ký.
setInterval(() => Object.values(classes).forEach(c => {
  let moved = false;
  for (const s of Object.values(c.students)) { const lost = Date.now() - s.seen > 20000; if (lost === !!s.lost) continue; s.lost = lost; moved = true; if (c.on && s.st !== "wait") ev(c, `<b>${esc(clean(s.name))}</b> ${lost ? "mất kết nối" : "kết nối lại"}`, lost ? 2 : 0); }
  if (moved) push(c);
}), 3000).unref();

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") return send(res, {});
  if (await auth.handle(req, res, u)) return;
  // Trạng thái bảo trì cho trang web (công khai, không cần đăng nhập)
  if (u.pathname === "/api/maint") return send(res, { on: !!(consent.maint && consent.maint()) });
  if (consent.maint && consent.maint()) {
    if (u.pathname.startsWith("/api/s/")) return send(res, { maintenance: 1, error: "Phần mềm đang được cập nhật, em quay lại sau ít phút nhé." }, 503);
    if (u.pathname === "/join") { res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Retry-After": "90", "X-Frame-Options": "DENY" }); return res.end(fs.readFileSync(path.join(__dirname, "maintenance.html"))); }
  }
  if (await consent(req, res, u)) return;
  if (u.pathname === "/") { res.writeHead(302, { Location: "/teacher" }); return res.end(); }
  if (u.pathname === "/ui.css" || u.pathname === "/ui.js") { res.writeHead(200, { "Content-Type": (u.pathname === "/ui.js" ? "text/javascript" : "text/css") + "; charset=utf-8", "Cache-Control": "no-cache" }); return res.end(fs.readFileSync(path.join(__dirname, u.pathname))); }
  const font = /^\/fonts\/((?:nunito-latin|nunito-vietnamese|(?:latin|vietnamese)-(?:400|600|700))\.woff2)$/.exec(u.pathname);
  if (font) { res.writeHead(200, { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" }); return res.end(fs.readFileSync(path.join(__dirname, "fonts", font[1]))); }
  const ico = /^\/(favicon\.ico|favicon\.svg|icon-(?:180|192|512)\.png)$/.exec(u.pathname);
  if (ico) { res.writeHead(200, { "Content-Type": { ico: "image/x-icon", svg: "image/svg+xml", png: "image/png" }[ico[1].split(".")[1]], "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(path.join(__dirname, ico[1]))); }
  if (u.pathname === "/nen.webp" || u.pathname === "/tho.webp") { const f = path.join(__dirname, u.pathname); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(f)); }
  if (u.pathname === "/cai-dat") return html(res, "guide.html");
  if (u.pathname === "/tai-tien-ich") { res.writeHead(200, { "Content-Type": "application/zip", "Content-Disposition": "attachment; filename=\"tien-ich-lop-hoc-meet.zip\"", "Cache-Control": "no-cache" }); return res.end(fs.readFileSync(path.join(__dirname, "tien-ich.zip"))); }
  if (u.pathname === "/teacher" || u.pathname === "/dat-lai") return html(res, "dashboard.html");
  // Cách vào lớp cũ (ghi tên trên trang web, tiện ích 1.0) đã bỏ: mỗi lần vào lại sinh thêm một học sinh.
  if (u.pathname === "/api/join" || u.pathname === "/api/hb") return send(res, { error: "Cách vào lớp này đã bỏ. Em mở link mới cô gửi nhé." }, 410);
  if (u.pathname === "/join") return html(res, "join.html");
  // Hai đường gửi ảnh cũ không kiểm tra đồng ý nên đã khoá. Ảnh chỉ vào qua /api/s/permit rồi /api/s/shot.
  if (u.pathname === "/api/frame" || u.pathname === "/api/shot") return send(res, { error: "Không nhận ảnh qua đường này" }, 410);
  // --- phía giáo viên ---
  if (u.pathname.startsWith("/api/t/")) {
    const me = await teacherAuth(req); if (!me) return send(res, { error: "Cô cần đăng nhập lại" }, 401);
    const c = cls(normCode(u.searchParams.get("code")));
    if (u.pathname === "/api/t/stream") { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }); res.uid = me.id; c.sse.add(res); req.on("close", () => c.sse.delete(res)); return res.write("data: " + JSON.stringify(pub(c)) + "\n\n"); }
    const b = await body(req);
    if (u.pathname === "/api/t/remind") { Object.values(c.students).forEach(s => { if (b.id === "all" ? s.st === "off" : s.id === b.id) s.reminder = clean(b.msg) || "Em tập trung vào bài học nhé!"; }); ev(c, "Giáo viên đã gửi nhắc nhở"); push(c); return send(res, { ok: 1 }); }
    if (u.pathname === "/api/t/rules") { c.allow = (b.allow || []).map(x => String(x).toLowerCase()); c.block = (b.block || []).map(x => String(x).toLowerCase()); Object.values(c.students).forEach(s => { if (s.title || s.host) s.st = classify(c, s); }); ev(c, "Đã cập nhật quy tắc"); push(c); return send(res, { ok: 1 }); }
  }
  send(res, { error: "not found" }, 404);
}).listen(PORT, () => console.log(`Máy chủ lớp học: http://localhost:${PORT}\nKhoá giáo viên: ${process.env.TEACHER_KEY ? "(đã đặt trong TEACHER_KEY)" : KEY}\nBảng điều khiển: http://localhost:${PORT}/teacher  (nhập khoá + mã phòng Meet)`));
// Danh sách đang học và nhật ký lớp ở trong RAM; đồng ý và ảnh bằng chứng ở PostgreSQL.
