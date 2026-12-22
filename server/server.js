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
      st: now - s.seen > 20000 ? "idle" : s.st, viol: s.viol, hasShot: !!s.shot, mode: s.mode || "ext", frameAt: 0, shots: s.shots || 0, noCapture: !!s.noCapture, note: s.note || "" })) };
}
function push(c) { const d = "data: " + JSON.stringify(pub(c)) + "\n\n"; c.sse.forEach(r => r.write(d)); }
function ev(c, text, bad) { c.events.unshift({ at: Date.now(), text, bad: !!bad }); c.events.length = Math.min(c.events.length, 300); }
const body = req => new Promise(ok => { let b = ""; req.on("data", d => { b += d; if (b.length > 3e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")) } catch { ok({}) } }); });
const send = (res, o, code = 200) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization" }); res.end(JSON.stringify(o)); };
const normCode = s => { const m = /[a-z]{3}-[a-z]{4}-[a-z]{3}/i.exec(String(s || "")); return (m ? m[0] : String(s || "").trim()).toLowerCase().slice(0, 60); };
const clean = s => String(s || "").slice(0, 200);
const esc = s => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash("sha256").update(String(a)).digest(), crypto.createHash("sha256").update(String(b)).digest());
const teacherOk = k => same(k, KEY);
const html = (res, f) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" }); res.end(fs.readFileSync(path.join(__dirname, f))); };
const consent = require("./consent")({ teacherOk, normCode, cls, push, ev, esc, body, send, html });

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") return send(res, {});
  if (await consent(req, res, u)) return;
  if (u.pathname === "/") { res.writeHead(302, { Location: "/teacher" }); return res.end(); }
  if (u.pathname === "/teacher") return html(res, "dashboard.html");
  if (u.pathname === "/api/join" && req.method === "POST") {
    const b = await body(req); const code = normCode(b.code); if (!code || !b.name) return send(res, { error: "thiếu dữ liệu" }, 400);
    const c = cls(code); const id = crypto.randomBytes(5).toString("hex");
    c.students[id] = { id, name: clean(b.name), title: "", host: "", windows: 1, meetOpen: false, st: "learn", viol: 0, seen: Date.now(), shot: null, reminder: null, capture: false };
    ev(c, `<b>${esc(clean(b.name))}</b> vào lớp bằng trang web (không chụp ảnh)`); push(c); return send(res, { id });
  }
  if (u.pathname === "/api/hb" && req.method === "POST") {
    const b = await body(req); const c = classes[normCode(b.code)]; const s = c && c.students[b.id]; if (!s) return send(res, { error: "unknown" }, 404);
    const prev = s.st;
    if (b.mode === "screen") {
      s.mode = "screen"; s.seen = Date.now(); s.meetOpen = true;
      const ok = !!b.sharing && b.surface === "monitor";
      s.st = ok ? "learn" : "off"; s.note = ok ? "" : (b.sharing ? "Chưa chia sẻ toàn màn hình" : "Đã dừng chia sẻ màn hình");
      if (s.st === "off" && prev !== "off") { s.viol++; ev(c, `<b>${esc(s.name)}</b>: ${s.note}`, true); }
      const o = { reminder: s.reminder }; s.reminder = null; push(c); return send(res, o);
    }
    // Tiện ích bản cũ gửi tên tab và chụp không qua xác nhận: không nhận nữa.
    return send(res, { error: "Tiện ích bản cũ. Hãy cập nhật tiện ích." }, 410);
  }
  if (u.pathname === "/join") return html(res, "join.html");
  // Hai đường gửi ảnh cũ không kiểm tra đồng ý nên đã khoá. Ảnh chỉ vào qua /api/s/permit rồi /api/s/shot.
  if (u.pathname === "/api/frame" || u.pathname === "/api/shot") return send(res, { error: "Không nhận ảnh qua đường này" }, 410);
  // --- phía giáo viên ---
  if (u.pathname.startsWith("/api/t/")) {
    if (!teacherOk(u.searchParams.get("key"))) return send(res, { error: "sai khoá" }, 401);
    const c = cls(normCode(u.searchParams.get("code")));
    if (u.pathname === "/api/t/stream") { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }); c.sse.add(res); req.on("close", () => c.sse.delete(res)); return res.write("data: " + JSON.stringify(pub(c)) + "\n\n"); }
    const b = await body(req);
    if (u.pathname === "/api/t/remind") { Object.values(c.students).forEach(s => { if (b.id === "all" ? s.st === "off" : s.id === b.id) s.reminder = clean(b.msg) || "Em tập trung vào bài học nhé!"; }); ev(c, "Giáo viên đã gửi nhắc nhở"); push(c); return send(res, { ok: 1 }); }
    if (u.pathname === "/api/t/rules") { c.allow = (b.allow || []).map(x => String(x).toLowerCase()); c.block = (b.block || []).map(x => String(x).toLowerCase()); Object.values(c.students).forEach(s => { if (s.title || s.host) s.st = classify(c, s); }); ev(c, "Đã cập nhật quy tắc"); push(c); return send(res, { ok: 1 }); }
  }
  send(res, { error: "not found" }, 404);
}).listen(PORT, () => console.log(`Máy chủ lớp học: http://localhost:${PORT}\nKhoá giáo viên: ${process.env.TEACHER_KEY ? "(đã đặt trong TEACHER_KEY)" : KEY}\nBảng điều khiển: http://localhost:${PORT}/teacher  (nhập khoá + mã phòng Meet)`));
// Danh sách đang học và nhật ký lớp ở trong RAM; đồng ý và ảnh bằng chứng ở PostgreSQL.
