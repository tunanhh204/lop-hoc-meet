// Máy chủ lớp học: không cần thư viện ngoài. Chạy: TEACHER_KEY=matkhau node server.js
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
      st: now - s.seen > 20000 ? "idle" : s.st, viol: s.viol, hasShot: !!s.shot, mode: s.mode || "ext", frameAt: s.frame ? s.frame.at : 0, note: s.note || "" })) };
}
function push(c) { const d = "data: " + JSON.stringify(pub(c)) + "\n\n"; c.sse.forEach(r => r.write(d)); }
function ev(c, text, bad) { c.events.unshift({ at: Date.now(), text, bad: !!bad }); c.events.length = Math.min(c.events.length, 300); }
const body = req => new Promise(ok => { let b = ""; req.on("data", d => { b += d; if (b.length > 3e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")) } catch { ok({}) } }); });
const send = (res, o, code = 200) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" }); res.end(JSON.stringify(o)); };
const normCode = s => { const m = /[a-z]{3}-[a-z]{4}-[a-z]{3}/i.exec(String(s || "")); return (m ? m[0] : String(s || "").trim()).toLowerCase().slice(0, 60); };
const clean = s => String(s || "").slice(0, 200);

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") return send(res, {});
  const teacherOk = k => k === KEY;
  if (u.pathname === "/teacher") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(fs.readFileSync(path.join(__dirname, "dashboard.html"))); }
  if (u.pathname === "/api/join" && req.method === "POST") {
    const b = await body(req); const code = normCode(b.code); if (!code || !b.name) return send(res, { error: "thiếu dữ liệu" }, 400);
    const c = cls(code); const id = crypto.randomBytes(5).toString("hex");
    c.students[id] = { id, name: clean(b.name), title: "", host: "", windows: 1, meetOpen: false, st: "learn", viol: 0, seen: Date.now(), shot: null, reminder: null, capture: false };
    ev(c, `<b>${clean(b.name)}</b> vào lớp (đã đồng ý giám sát)`); push(c); return send(res, { id });
  }
  if (u.pathname === "/api/hb" && req.method === "POST") {
    const b = await body(req); const c = classes[normCode(b.code)]; const s = c && c.students[b.id]; if (!s) return send(res, { error: "unknown" }, 404);
    const prevTitle = s.title, prev = s.st;
    if (b.mode === "screen") {
      s.mode = "screen"; s.seen = Date.now(); s.meetOpen = true;
      const ok = !!b.sharing && b.surface === "monitor";
      s.st = ok ? "learn" : "off"; s.note = ok ? "" : (b.sharing ? "Chưa chia sẻ toàn màn hình" : "Đã dừng chia sẻ màn hình");
      if (s.st === "off" && prev !== "off") { s.viol++; ev(c, `<b>${s.name}</b>: ${s.note}`, true); }
      const o = { reminder: s.reminder }; s.reminder = null; push(c); return send(res, o);
    }
    Object.assign(s, { title: clean(b.title), host: clean(b.host), windows: +b.windows || 1, meetOpen: !!b.meetOpen, seen: Date.now() });
    s.st = classify(c, s);
    if (s.st === "off" && prev !== "off") { s.viol++; s.capture = true; ev(c, `<b>${s.name}</b> vi phạm: ${s.title || s.host}`, true); }
    else if (s.title !== prevTitle) ev(c, `<b>${s.name}</b> chuyển sang: ${s.title || s.host}`);
    if (!s.meetOpen && prev !== "x") { /* ghi nhận không mở Meet */ }
    const out = { capture: s.capture, reminder: s.reminder }; s.capture = false; s.reminder = null; push(c); return send(res, out);
  }
  if (u.pathname === "/join") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }); return res.end(fs.readFileSync(path.join(__dirname, "join.html"))); }
  if (u.pathname === "/api/frame" && req.method === "POST") {
    const b = await body(req); const c = classes[normCode(b.code)]; const s = c && c.students[b.id];
    if (s && typeof b.img === "string" && b.img.startsWith("data:image/jpeg")) { s.frame = { buf: Buffer.from(b.img.split(",")[1], "base64"), at: Date.now() }; s.seen = Date.now(); push(c); }
    return send(res, { ok: 1 });
  }
  if (u.pathname === "/api/shot" && req.method === "POST") {
    const b = await body(req); const c = classes[normCode(b.code)]; const s = c && c.students[b.id];
    if (s && typeof b.img === "string" && b.img.startsWith("data:image/jpeg")) { s.shot = { img: b.img, at: Date.now() }; push(c); }
    return send(res, { ok: 1 });
  }
  // --- phía giáo viên ---
  if (u.pathname.startsWith("/api/t/")) {
    if (!teacherOk(u.searchParams.get("key"))) return send(res, { error: "sai khoá" }, 401);
    const c = cls(normCode(u.searchParams.get("code")));
    if (u.pathname === "/api/t/stream") { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }); c.sse.add(res); req.on("close", () => c.sse.delete(res)); return res.write("data: " + JSON.stringify(pub(c)) + "\n\n"); }
    if (u.pathname === "/api/t/frame") { const s = c.students[u.searchParams.get("id")]; if (!s || !s.frame) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": "image/jpeg", "Cache-Control": "no-store" }); return res.end(s.frame.buf); }
    if (u.pathname === "/api/t/shot") { const s = c.students[u.searchParams.get("id")]; return send(res, { img: s && s.shot ? s.shot.img : null }); }
    const b = await body(req);
    if (u.pathname === "/api/t/remind") { Object.values(c.students).forEach(s => { if (b.id === "all" ? s.st === "off" : s.id === b.id) s.reminder = clean(b.msg) || "Em tập trung vào bài học nhé!"; }); ev(c, "Giáo viên đã gửi nhắc nhở"); push(c); return send(res, { ok: 1 }); }
    if (u.pathname === "/api/t/rules") { c.allow = (b.allow || []).map(x => String(x).toLowerCase()); c.block = (b.block || []).map(x => String(x).toLowerCase()); Object.values(c.students).forEach(s => s.st = classify(c, s)); ev(c, "Đã cập nhật quy tắc"); push(c); return send(res, { ok: 1 }); }
  }
  send(res, { error: "not found" }, 404);
}).listen(PORT, () => console.log(`Máy chủ lớp học: http://localhost:${PORT}\nKhoá giáo viên: ${KEY}\nBảng điều khiển: http://localhost:${PORT}/teacher  (nhập khoá + mã phòng Meet)`));
// Ảnh chụp chỉ giữ trong bộ nhớ; tắt máy chủ là xoá hết.
