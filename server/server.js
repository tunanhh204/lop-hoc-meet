// Máy chủ lớp học. Phần đồng ý và chụp ảnh nằm ở consent.js. Chạy: TEACHER_KEY=matkhau node server.js
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto");
const PORT = process.env.PORT || 8080;
const KEY = process.env.TEACHER_KEY || crypto.randomBytes(4).toString("hex");
const LOST = 25000; // quá số này không có tín hiệu thì báo mất kết nối (tiện ích gửi mỗi 5 tới 8 giây)
const classes = {}; // code -> {allow, block, students, events, sse}
function cls(code) {
  return classes[code] ||= { code, allow: ["meet.google", "classroom", "docs.google", "quizizz", "violet"], block: ["youtube", "facebook", "roblox", "tiktok", "game", "liên quân"], students: {}, events: [], sse: new Set() };
}
function classify(c, s) {
  const t = (s.title + " " + s.host).toLowerCase();
  if (c.block.some(k => t.includes(k))) return "off";
  if (c.allow.some(k => t.includes(k))) return "learn";
  return "off";
}
function pub(c) {
  const now = Date.now();
  return { allow: c.allow, block: c.block, events: c.events.slice(0, 80), room: consent.roomView(c), thi: consent.examView(c.code),
    students: Object.values(c.students).map(s => ({ id: s.id, name: s.name, title: s.title, host: s.host, windows: s.windows, meetOpen: s.meetOpen,
      ...consent.view(c, s), st: now - s.seen > LOST && !["exit", "left", "update"].includes(s.st) ? "idle" : s.st, at: s.at || 0, ava: s.ava || "", viol: s.viol, mode: s.mode || "ext", frameAt: 0, shots: s.shots || 0, noCapture: !!s.noCapture, note: s.note || "" })) };
}
// Gộp các thay đổi trong 0,7 giây thành một lần gửi, không có gì mới thì không gửi. Lớp 100 em vẫn nhẹ.
function push(c) {
  if (c.timer || !c.sse.size) return;
  c.timer = setTimeout(() => { c.timer = null; c.sent = Date.now(); const d = JSON.stringify(pub(c)); if (d === c.last) return; c.last = d; c.sse.forEach(r => r.write("data: " + d + "\n\n")); }, Math.max(0, 700 - (Date.now() - (c.sent || 0))));
}
function ev(c, text, bad) { c.events.unshift({ at: Date.now(), text, bad: +bad || 0 }); /* 1: cần chú ý, 2: mất kết nối, rút đồng ý */ c.events.length = Math.min(c.events.length, 300); }
// Tin dài tới nơi thành nhiều gói, gói có thể cắt đôi một chữ có dấu ("ư" là 2 byte). setEncoding ghép lại cho đúng rồi mới đổi ra chữ.
const body = req => new Promise(ok => { let b = ""; req.setEncoding("utf8"); req.on("data", d => { b += d; if (b.length > 3e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")) } catch { ok({}) } }); });
// Chỉ đường của tiện ích học sinh (/api/s/) cho gọi từ nơi khác; đường của cô giáo thì không.
const send = (res, o, code = 200) => { res.writeHead(code, { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(res.cors ? { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, Authorization", "Access-Control-Max-Age": "7200" } : {}) }); res.end(JSON.stringify(o)); };
const normCode = s => { const m = /[a-z]{3}-[a-z]{4}-[a-z]{3}/i.exec(String(s || "")); return (m ? m[0] : String(s || "").trim()).toLowerCase().slice(0, 60); };
const clean = s => String(s || "").slice(0, 200);
const esc = s => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const html = (res, f) => { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" }); res.end(fs.readFileSync(path.join(__dirname, f))); };
const auth = require("./auth")({ KEY, body, send, audit: (u, action, result) => consent.audit(u, action, result),
  onRemove: id => Object.values(classes).forEach(c => c.sse.forEach(r => { if (r.uid === id) r.end(); })) }), teacherAuth = req => auth.who(req).catch(() => null); // gỡ tài khoản: cắt luôn trang đang mở
const desktop = require("./phan-mem")(), files = require("./files");
const consent = require("./consent")({ teacherAuth, auth, normCode, cls, classes: () => Object.values(classes), push, ev, esc, body, send });

// Quá 25 giây không có tín hiệu: báo mất kết nối ngay, không đợi em khác gửi tin. Hết buổi thì chỉ đổi trạng thái, không ghi nhật ký.
setInterval(() => Object.values(classes).forEach(c => {
  let moved = false;
  for (const s of Object.values(c.students)) { const lost = Date.now() - s.seen > LOST; if (lost === !!s.lost) continue; s.lost = lost; moved = true; if (c.on && !["wait", "exit", "left", "update"].includes(s.st)) ev(c, `<b>${esc(clean(s.name))}</b> ${lost ? "mất kết nối" : "kết nối lại"}`, lost ? 2 : 0); }
  if (moved) push(c);
}), 3000).unref();
// Hết giờ buổi, hết giờ nghỉ, website hết hạn. Và giữ kết nối realtime không bị cắt khi im lâu.
let sweeping = false; setInterval(async () => { if (sweeping) return; sweeping = true; try { await consent.sweep(); } catch (e) { console.error("Việc định kỳ:", e.message); } sweeping = false; }, 3000).unref();
// Lớp không còn ai mở và đã hết buổi thì bỏ khỏi RAM, máy chủ chạy lâu ngày không phình ra
setInterval(() => { for (const c of Object.values(classes)) if (!c.sse.size && !(c.room && c.room.ses) && Object.values(c.students).every(s => Date.now() - s.seen > 36e5)) delete classes[c.code]; }, 6e5).unref();
setInterval(() => { for (const c of Object.values(classes)) c.sse.forEach(r => r.write(": p\n\n")); consent.ping(); }, 25000).unref();
// Lệnh gửi bằng cookie phải xuất phát từ chính trang này (thêm một lớp ngoài SameSite=Strict).
const foreign = req => { const o = req.headers.origin; if (!o || o === "null" && !req.headers.cookie) return false; try { const h = new URL(o).host; return h !== req.headers.host && h !== new URL(process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || "http://" + req.headers.host).host; } catch { return true; } };

http.createServer(async (req, res) => {
  let u; try { u = new URL(req.url, "http://x"); } catch { res.writeHead(400); return res.end(); }
  res.cors = u.pathname.startsWith("/api/s/");
  if (req.method === "OPTIONS") return send(res, {});
  if (req.method === "POST" && !res.cors && foreign(req)) return send(res, { error: "Yêu cầu không đến từ trang này" }, 403);
  if (await auth.handle(req, res, u)) return;
  // Trạng thái bảo trì cho trang web (công khai, không cần đăng nhập)
  if (u.pathname === "/api/maint") return send(res, { on: !!(consent.maint && consent.maint()) });
  if (consent.maint && consent.maint()) {
    if (u.pathname.startsWith("/api/s/")) return send(res, { maintenance: 1, error: "Phần mềm đang được cập nhật, em quay lại sau ít phút nhé." }, 503);
    if (u.pathname === "/join" || files.pages.includes(u.pathname)) { res.writeHead(503, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "Retry-After": "90", "X-Frame-Options": "DENY" }); return res.end(fs.readFileSync(path.join(__dirname, "maintenance.html"))); }
  }
  if (await consent(req, res, u)) return;
  if (files(req, res, u)) return; // bài thi: /thi, /thi-anh, /exam-*.js, /lib/*
  if (u.pathname === "/") { res.writeHead(302, { Location: "/teacher" }); return res.end(); }
  if (/^\/(focus-)?ui\.(css|js)$/.test(u.pathname)) { res.writeHead(200, { "Content-Type": (u.pathname.endsWith(".js") ? "text/javascript" : "text/css") + "; charset=utf-8", "Cache-Control": "no-cache" }); return res.end(fs.readFileSync(path.join(__dirname, u.pathname))); }
  const font = /^\/fonts\/((?:nunito-latin|nunito-vietnamese|(?:latin|vietnamese)-(?:400|600|700))\.woff2)$/.exec(u.pathname);
  if (font) { res.writeHead(200, { "Content-Type": "font/woff2", "Cache-Control": "public, max-age=31536000, immutable" }); return res.end(fs.readFileSync(path.join(__dirname, "fonts", font[1]))); }
  const ico = /^\/(favicon\.ico|favicon\.svg|icon-(?:180|192|512)\.png)$/.exec(u.pathname);
  if (ico) { res.writeHead(200, { "Content-Type": { ico: "image/x-icon", svg: "image/svg+xml", png: "image/png" }[ico[1].split(".")[1]], "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(path.join(__dirname, ico[1]))); }
  if (/^\/huong-dan(-cap-nhat)?\.png$/.test(u.pathname)) { res.writeHead(200, { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(path.join(__dirname, u.pathname))); }
  if (u.pathname === "/nen.webp" || u.pathname === "/tho.webp") { const f = path.join(__dirname, u.pathname); if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); } res.writeHead(200, { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" }); return res.end(fs.readFileSync(f)); }
  if (desktop(req, res, u)) return; // phần mềm cho máy tính: /phan-mem, /tai-phan-mem, /api/phan-mem
  if (u.pathname === "/cai-dat") return html(res, "guide.html");
  if (u.pathname === "/da-go") { await Promise.resolve(consent.bye(u.searchParams.get("d"))).catch(e => console.error("Ghi nhận gỡ:", e.message)); return html(res, "removed.html"); }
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
    const code = normCode(u.searchParams.get("code")); try { await consent.own(me, code); } catch (e) { return send(res, { error: e.code ? e.message : "Máy chủ chưa kết nối được dữ liệu" }, e.code || 503); }
    const c = cls(code);
    if (u.pathname === "/api/t/stream") { await Promise.resolve(consent.warm(code)).catch(() => {}); res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "X-Accel-Buffering": "no" }); res.uid = me.id; c.sse.add(res); req.on("close", () => c.sse.delete(res)); return res.write("data: " + JSON.stringify(pub(c)) + "\n\n"); }
    const b = await body(req);
    if (u.pathname === "/api/t/remind") { const list = Object.values(c.students).filter(s => Array.isArray(b.ids) ? b.ids.includes(s.id) : b.id === "all" ? s.st === "off" : s.id === b.id); list.forEach(s => { s.reminder = clean(b.msg) || "Em tập trung vào bài học nhé!"; }); ev(c, "Giáo viên đã gửi nhắc nhở"); push(c); consent.nudge(code, list.map(s => s.id)); return send(res, { ok: 1, n: list.length }); }
    if (u.pathname === "/api/t/rules") { c.allow = (b.allow || []).map(x => String(x).toLowerCase()); c.block = (b.block || []).map(x => String(x).toLowerCase()); Object.values(c.students).forEach(s => { if (s.title || s.host) s.st = classify(c, s); }); ev(c, "Đã cập nhật quy tắc"); push(c); return send(res, { ok: 1 }); }
  }
  send(res, { error: "not found" }, 404);
}).listen(PORT, () => console.log(`Máy chủ lớp học: http://localhost:${PORT}\nKhoá giáo viên: ${process.env.TEACHER_KEY ? "(đã đặt trong TEACHER_KEY)" : KEY}\nBảng điều khiển: http://localhost:${PORT}/teacher  (nhập khoá + mã phòng Meet)`));
// Danh sách đang học và nhật ký lớp ở trong RAM; đồng ý và ảnh bằng chứng ở PostgreSQL.
// Render tắt bản cũ khi deploy: ghi nốt số liệu đang giữ rồi mới thoát.
process.on("SIGTERM", () => Promise.race([Promise.resolve(consent.flush()).catch(() => {}), new Promise(r => setTimeout(r, 3000))]).finally(() => process.exit(0)));
