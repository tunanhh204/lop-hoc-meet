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
      st: now - s.seen > 20000 ? "idle" : s.st, viol: s.viol, mode: s.mode || "ext", frameAt: 0, shots: s.shots || 0, noCapture: !!s.noCapture, note: s.note || "" })) };
}
function push(c) { const d = "data: " + JSON.stringify(pub(c)) + "\n\n"; c.sse.forEach(r => r.write(d)); }
function ev(c, text, bad) { c.events.unshift({ at: Date.now(), text, bad: !!bad }); c.events.length = Math.min(c.events.length, 300); }
const body = req => new Promise(ok => { let b = ""; req.on("data", d => { b += d; if (b.length > 3e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")) } catch { ok({}) } }); });
const send = (res, o, code = 200) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization" }); res.end(JSON.stringify(o)); };
const normCode = s => { const m = /[a-z]{3}-[a-z]{4}-[a-z]{3}/i.exec(String(s || "")); return (m ? m[0] : String(s || "").trim()).toLowerCase().slice(0, 60); };
const clean = s => String(s || "").slice(0, 200);
const esc = s => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const same = (a, b) => crypto.timingSafeEqual(crypto.createHash("sha256").update(String(a)).digest(), crypto.createHash("sha256").update(String(b)).digest());
// Tài khoản quản lý: email (TEACHER_USER) + mật khẩu (TEACHER_KEY). Phiên là cookie có chữ ký, 30 ngày nếu chọn Ghi nhớ; đổi mật khẩu thì mọi phiên cũ hết hiệu lực.
const USER = (process.env.TEACHER_USER || "cogiao").trim().toLowerCase(), DAYS = 30;
const sign = exp => crypto.createHmac("sha256", KEY + "|" + USER + "|" + (process.env.CONSENT_SECRET || "")).update("phien:" + exp).digest("hex");
const teacherAuth = req => { const m = /(?:^|;\s*)lh=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || ""); return !!m && +m[1] > Date.now() && same(m[2], sign(m[1])); };
let fails = new Map(); setInterval(() => { fails = new Map(); }, 6e5).unref();
async function login(req, res) {
  const ip = crypto.createHash("sha256").update(String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim()).digest("hex");
  if ((fails.get(ip) || 0) >= 10 || (fails.get("all") || 0) >= 200) return send(res, { error: "Nhập sai nhiều lần. Cô đợi 10 phút rồi thử lại." }, 429);
  const b = await body(req), okU = same(String(b.user || "").trim().toLowerCase(), USER), okP = same(String(b.pass || ""), KEY);
  if (!okU || !okP) { for (const k of [ip, "all"]) fails.set(k, (fails.get(k) || 0) + 1); return send(res, { error: "Email hoặc mật khẩu chưa đúng" }, 401); }
  const keep = b.remember === true, exp = Date.now() + (keep ? DAYS * 864e5 : 12 * 36e5); setCookie(req, res, `${exp}.${sign(exp)}`, keep ? DAYS * 86400 : null); send(res, { ok: 1 }); // không ghi nhớ: hết khi đóng trình duyệt, tối đa 12 giờ
}
const setCookie = (req, res, v, age) => res.setHeader("Set-Cookie", `lh=${v}; Path=/; HttpOnly; SameSite=Strict${age === null ? "" : "; Max-Age=" + age}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`);
const html = (res, f) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" }); res.end(fs.readFileSync(path.join(__dirname, f))); };
const consent = require("./consent")({ teacherAuth, normCode, cls, push, ev, esc, body, send, html });

http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") return send(res, {});
  if (u.pathname === "/api/login" && req.method === "POST") return login(req, res);
  if (u.pathname === "/api/logout" && req.method === "POST") { setCookie(req, res, "", 0); return send(res, { ok: 1 }); }
  if (await consent(req, res, u)) return;
  if (u.pathname === "/") { res.writeHead(302, { Location: "/teacher" }); return res.end(); }
  if (u.pathname === "/ui.css") { res.writeHead(200, { "Content-Type": "text/css; charset=utf-8", "Cache-Control": "no-cache" }); return res.end(fs.readFileSync(path.join(__dirname, "ui.css"))); }
  const font = /^\/fonts\/((?:nunito-latin|nunito-vietnamese|(?:latin|vietnamese)-(?:400|600|700))\.woff2)$/.exec(u.pathname);
  if (font) { res.writeHead(200, { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" }); return res.end(fs.readFileSync(path.join(__dirname, "fonts", font[1]))); }
  if (u.pathname === "/nen.webp") { const f = path.join(__dirname, "nen.webp"); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(f)); }
  if (u.pathname === "/teacher") return html(res, "dashboard.html");
  // Cách vào lớp cũ (ghi tên trên trang web, tiện ích 1.0) đã bỏ: mỗi lần vào lại sinh thêm một học sinh.
  if (u.pathname === "/api/join" || u.pathname === "/api/hb") return send(res, { error: "Cách vào lớp này đã bỏ. Em mở link mới cô gửi nhé." }, 410);
  if (u.pathname === "/join") return html(res, "join.html");
  // Hai đường gửi ảnh cũ không kiểm tra đồng ý nên đã khoá. Ảnh chỉ vào qua /api/s/permit rồi /api/s/shot.
  if (u.pathname === "/api/frame" || u.pathname === "/api/shot") return send(res, { error: "Không nhận ảnh qua đường này" }, 410);
  // --- phía giáo viên ---
  if (u.pathname.startsWith("/api/t/")) {
    if (!teacherAuth(req)) return send(res, { error: "Cô cần đăng nhập lại" }, 401);
    const c = cls(normCode(u.searchParams.get("code")));
    if (u.pathname === "/api/t/stream") { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" }); c.sse.add(res); req.on("close", () => c.sse.delete(res)); return res.write("data: " + JSON.stringify(pub(c)) + "\n\n"); }
    const b = await body(req);
    if (u.pathname === "/api/t/remind") { Object.values(c.students).forEach(s => { if (b.id === "all" ? s.st === "off" : s.id === b.id) s.reminder = clean(b.msg) || "Em tập trung vào bài học nhé!"; }); ev(c, "Giáo viên đã gửi nhắc nhở"); push(c); return send(res, { ok: 1 }); }
    if (u.pathname === "/api/t/rules") { c.allow = (b.allow || []).map(x => String(x).toLowerCase()); c.block = (b.block || []).map(x => String(x).toLowerCase()); Object.values(c.students).forEach(s => { if (s.title || s.host) s.st = classify(c, s); }); ev(c, "Đã cập nhật quy tắc"); push(c); return send(res, { ok: 1 }); }
  }
  send(res, { error: "not found" }, 404);
}).listen(PORT, () => console.log(`Máy chủ lớp học: http://localhost:${PORT}\nKhoá giáo viên: ${process.env.TEACHER_KEY ? "(đã đặt trong TEACHER_KEY)" : KEY}\nBảng điều khiển: http://localhost:${PORT}/teacher  (nhập khoá + mã phòng Meet)`));
// Danh sách đang học và nhật ký lớp ở trong RAM; đồng ý và ảnh bằng chứng ở PostgreSQL.
