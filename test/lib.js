// Dùng chung cho các bài thử API: chạy máy chủ thật trên database trống, đóng vai cô giáo và tiện ích của học sinh.
const { spawn } = require("node:child_process"), net = require("node:net"), path = require("node:path"), assert = require("node:assert"), { Pool } = require("pg");
const DB = process.env.TEST_DATABASE_URL; if (!DB) throw new Error("Thiếu TEST_DATABASE_URL");
const KEY = "khoa-kich-hoat-thu", ADMIN = "admin@thu.vn", sleep = t => new Promise(r => setTimeout(r, t));
const free = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
module.exports = async (env = {}) => { // env.ROOT: chạy máy chủ của một bản mã nguồn khác (dùng cho bài diễn tập nâng cấp)
  const port = env.PORT || await free(), base = "http://127.0.0.1:" + port, db = new Pool({ connectionString: DB, max: 4 }); let srv, ip = 1, terms;
  const call = async (p, body, headers = {}) => { const r = await fetch(base + p, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) }), t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d, h: r.headers }; };
  async function start(root = path.join(__dirname, "..")) { terms = null;
    srv = spawn(process.execPath, [path.join(root, "server/server.js")], { env: { ...process.env, PORT: port, TEACHER_KEY: KEY, ADMIN_EMAIL: ADMIN, DATABASE_URL: DB, CONSENT_SECRET: "bi-mat-chi-de-thu-nghiem", TEACHER_NAME: "Cô Thử", TEACHER_CONTACT: "0900000000", ...env, NODE_OPTIONS: "-r " + path.join(__dirname, "google-gia.js") }, stdio: ["ignore", "ignore", process.env.LOG ? "inherit" : "ignore"] });
    for (let i = 0; i < 80; i++) { try { if ((await call("/api/s/terms", {})).s === 200) return; } catch {} await sleep(100); } throw new Error("server không chạy");
  }
  const stop = sig => new Promise(r => { srv.on("exit", r); srv.kill(sig); });
  // Tạo tài khoản bằng mã kích hoạt rồi đăng nhập, trả về hàm gọi API của người đó
  async function account(email, code = KEY) {
    const pass = "mat-khau-" + email, a = await call("/api/forgot", { email, code }, { "x-forwarded-for": "9.9.0." + ip++ }); if (a.d.token) assert.equal((await call("/api/reset", { token: a.d.token, pass }, { "x-forwarded-for": "9.9.1." + ip++ })).s, 200);
    const r = await fetch(base + "/api/login", { method: "POST", headers: { "x-forwarded-for": "9.9.2." + ip++ }, body: JSON.stringify({ user: email, pass }) }), cookie = r.headers.get("set-cookie").split(";")[0], api = (p, b) => call("/api/" + (/^[ct]\//.test(p) || b === undefined && p === "me" ? p : p), b, { cookie });
    return { c: (p, b) => call("/api/c/" + p, b, { cookie }), api, cookie, id: (await db.query("SELECT id FROM admin_users WHERE email=$1", [email])).rows[0].id };
  }
  const EXT = { id: "a".repeat(32), v: "3.0.0", it: "development", md: true };
  // Một em học sinh dùng tiện ích 3.0 (hoặc bản cũ khi ext = null)
  async function student(t, code, name, choices = { study: true, capture: true, focus: true }, o = {}) {
    const k = o.k || new URL((await t.c("class-link", { code })).d.url).searchParams.get("k"); terms ||= (await call("/api/s/terms", {})).d;
    const r = await call("/api/s/enroll", { c: code, k, contentId: terms.contentId, choices, keep: o.keep }, { "x-forwarded-for": "10.1." + (ip >> 8) + "." + (ip++ & 255), ...(o.tok ? { Authorization: "Bearer " + o.tok } : {}) }); assert.equal(r.s, 200, JSON.stringify(r.d));
    const p = { tok: r.d.token, keep: r.d.keep, code, k, name, ext: o.ext === undefined ? { ...EXT } : o.ext, n: 0, rev: 0, state: "INACTIVE" };
    p.s = (path, b = {}) => call("/api/s/" + path, b, { Authorization: "Bearer " + p.tok }); await p.s("name", { name }); if (p.ext) p.ver = await p.s("version", { ext: p.ext, c: code });
    p.id = (await db.query("SELECT student_id id FROM student_devices WHERE revoked_at IS NULL ORDER BY created_at DESC LIMIT 1")).rows[0].id;
    p.hb = async (b = {}) => { const r = await p.s("hb", { code: p.code, meet: "visible", away: 0, sharing: true, ...(p.ext ? { ext: p.ext, n: ++p.n, f: { rev: p.rev, state: p.state } } : {}), ...b }); if (r.d.focus) { p.rev = r.d.focus.rev; p.state = r.d.focus.state; p.sid = r.d.session; } return r; };
    return p;
  }
  // Nghe trang của cô (SSE)
  async function watch(t, code) { const a = new AbortController(), r = await fetch(base + "/api/t/stream?code=" + code, { headers: { cookie: t.cookie }, signal: a.signal }), w = { last: null, n: 0, status: r.status, close: () => a.abort(), of: id => w.last.students.find(s => s.id === id), until: async (f, ms = 5000) => { for (const t0 = Date.now(); Date.now() - t0 < ms; await sleep(40)) if (w.last && f(w.last)) return w.last; throw Error("Trang của cô không nhận được thay đổi: " + f); } };
    (async () => { let buf = ""; try { for await (const x of r.body.pipeThrough(new TextDecoderStream())) { buf += x; let i; while ((i = buf.indexOf("\n\n")) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith("data: ")) { w.last = JSON.parse(m.slice(6)); w.n++; } } } } catch {} })(); return w; }
  await start(env.ROOT); return { base, db, call, start, stop, account, student, watch, EXT, KEY, ADMIN, sleep, port, end: async () => { await stop(); await db.end(); } };
};
