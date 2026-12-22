const { test, before, after } = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process"), http = require("node:http"), path = require("node:path"), { Pool } = require("pg");
const DB = process.env.TEST_DATABASE_URL, PORT = 18231, MP = 18232, EMAIL = "co@example.com"; let srv, inbox = [], db, mailCode = 201;
const box = http.createServer((q, r) => { let b = ""; q.on("data", d => b += d); q.on("end", () => { inbox.push({ key: q.headers["api-key"], ...JSON.parse(b) }); r.writeHead(mailCode).end("{}"); }); });
const post = async (p, b, h = {}) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: "POST", headers: h, body: JSON.stringify(b) }); return { s: r.status, d: await r.json(), c: (r.headers.get("set-cookie") || "").split(";")[0] }; };
const list = c => fetch(`http://127.0.0.1:${PORT}/api/c/list`, { headers: { cookie: c } }).then(r => r.status), wait = ms => new Promise(r => setTimeout(r, ms));
const login = (pass, ip = "1.1.1.1") => post("/api/login", { user: EMAIL, pass }, { "x-forwarded-for": ip });
const forgot = async (email, ip) => { const n = inbox.length, r = await post("/api/forgot", { email }, { "x-forwarded-for": ip, host: "ke-gian.example" }); for (let i = 0; i < 20 && inbox.length === n; i++) await wait(50); return r; };
const tok = () => /dat-lai#([0-9a-f]{64})/.exec(inbox.at(-1).htmlContent)[1];
async function start(key, extra = { TEACHER_USER: EMAIL }) { srv = spawn(process.execPath, [path.join(__dirname, "../server/server.js")], { stdio: "ignore", env: { PATH: process.env.PATH, PORT, TEACHER_KEY: key, DATABASE_URL: DB, CONSENT_SECRET: "bi-mat-chi-de-thu-nghiem", TEACHER_NAME: "A", TEACHER_CONTACT: "B", BREVO_API_KEY: "khoa-thu", MAIL_FROM: "gui@example.com", MAIL_API: `http://127.0.0.1:${MP}`, PUBLIC_URL: "https://lop.example", ...extra } }); for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`, { redirect: "manual" }); return; } catch { await wait(100); } } }
const stop = () => new Promise(r => { srv.on("exit", r); srv.kill(); });
before(async () => { db = new Pool({ connectionString: DB }); await db.query("DROP TABLE IF EXISTS admin_password, admin_resets"); await new Promise(r => box.listen(MP, r)); await start("khoa-goc-1"); });
after(async () => { await stop(); box.close(); await db.end(); });

test("Email lạ: trả lời y hệt, không gửi thư", async () => { const r = await forgot("la@example.com", "2.0.0.1"); assert.equal(r.s, 200); assert.equal(inbox.length, 0); });
test("Đặt lại qua email: mật khẩu mới dùng được, cũ hết, phiên cũ bị đăng xuất, link dùng một lần", async () => {
  const old = await login("khoa-goc-1"); assert.equal(await list(old.c), 200);
  assert.deepEqual((await forgot(EMAIL.toUpperCase(), "2.0.0.2")).d, { ok: 1 }); assert.equal(inbox.at(-1).to[0].email, EMAIL); assert.equal(inbox.at(-1).key, "khoa-thu"); assert.match(inbox.at(-1).htmlContent, /https:\/\/lop\.example\/dat-lai#/); const t = tok();
  assert.equal((await post("/api/reset", { token: t, pass: "ngan" })).s, 400); assert.equal((await post("/api/reset", { token: "0".repeat(64), pass: "mat khau moi 1" })).s, 400);
  const rs = await Promise.all([1, 2].map(i => post("/api/reset", { token: t, pass: "mat khau moi " + i }))); assert.equal(rs.filter(r => r.s === 200).length, 1); const now = "mat khau moi " + (rs[0].s === 200 ? 1 : 2);
  assert.equal(await list(old.c), 401); assert.equal((await login("khoa-goc-1")).s, 401); const n = await login(now); assert.equal(n.s, 200); assert.equal(await list(n.c), 200);
  assert.equal((await db.query("SELECT 1 FROM admin_password WHERE hash LIKE '%mat khau%'")).rowCount, 0);
  await stop(); await start("khoa-goc-1"); assert.equal(await list(n.c), 200); assert.equal((await login(now)).s, 200);
});
test("Link quá 30 phút và link cũ khi đã xin link mới đều hết dùng", async () => { await forgot(EMAIL, "2.0.0.3"); const a = tok(); await forgot(EMAIL, "2.0.0.3"); assert.equal((await post("/api/reset", { token: a, pass: "mat khau khac" })).s, 400); await db.query("UPDATE admin_resets SET expires_at=now()-interval '1 second'"); assert.equal((await post("/api/reset", { token: tok(), pass: "mat khau khac" })).s, 400); });
test("Xin nhiều lần bị chặn; dịch vụ thư lỗi thì máy chủ không sập", async () => { mailCode = 500; for (let i = 0; i < 5; i++) await post("/api/forgot", { email: "x" }, { "x-forwarded-for": "2.0.0.4" }); assert.equal((await post("/api/forgot", { email: "x" }, { "x-forwarded-for": "2.0.0.4" })).s, 429); assert.equal((await forgot(EMAIL, "2.0.0.5")).s, 200); await wait(200); assert.equal((await login("sai", "3.3.3.3")).s, 401); });
test("Đổi TEACHER_KEY trên Render là lối vào dự phòng", async () => { await stop(); await start("khoa-goc-2"); assert.equal((await login("khoa-goc-2")).s, 200); });

test("Lần đầu chưa có tài khoản: phải có mã kích hoạt, email lấy từ thư, sau đó người khác không chiếm được", async () => {
  await stop(); await db.query("DROP TABLE admin_password, admin_resets"); mailCode = 201; await start("khoa-goc-3", {}); const F = (b, ip) => post("/api/forgot", b, { "x-forwarded-for": ip }), M = "co.moi@example.com";
  assert.equal((await post("/api/auth-state", {})).d.setup, true); const n = inbox.length;
  assert.equal((await F({ email: "ke-gian@example.com" }, "4.0.0.1")).s, 401); assert.equal((await F({ email: "ke-gian@example.com", code: "doan mo" }, "4.0.0.1")).s, 401); assert.equal((await F({ email: "khong-phai-email", code: "khoa-goc-3" }, "4.0.0.1")).s, 400); assert.equal(inbox.length, n);
  assert.equal((await F({ email: M, code: "khoa-goc-3" }, "4.0.0.2")).s, 200); assert.equal(inbox.at(-1).to[0].email, M);
  assert.equal((await post("/api/reset", { token: tok(), pass: "mat khau dau tien" })).d.email, M); assert.equal((await post("/api/auth-state", {})).d.setup, false);
  const L = (user, pass) => post("/api/login", { user, pass }, { "x-forwarded-for": "4.0.0.9" }); assert.equal((await L(M, "mat khau dau tien")).s, 200); assert.equal((await L("cogiao", "khoa-goc-3")).s, 401);
  await wait(200); const k = inbox.length; assert.equal((await F({ email: "ke-gian@example.com", code: "khoa-goc-3" }, "4.0.0.3")).s, 200); await wait(200); assert.equal(inbox.length, k);
  await F({ email: M }, "4.0.0.4"); await wait(200); assert.equal(inbox.at(-1).to[0].email, M); assert.equal(inbox.length, k + 1);
  await stop(); await start("khoa-goc-4", {}); assert.equal((await L(M, "khoa-goc-4")).s, 200);
});
test("Lần đầu khi chưa cài gửi thư: có mã kích hoạt thì đặt mật khẩu ngay", async () => {
  await stop(); await db.query("DROP TABLE admin_password, admin_resets"); await start("khoa-goc-5", { BREVO_API_KEY: "" });
  assert.equal((await post("/api/forgot", { email: "a@b.vn", code: "sai" })).s, 401); const r = await post("/api/forgot", { email: "a@b.vn", code: "khoa-goc-5" }); assert.match(r.d.token, /^[0-9a-f]{64}$/);
  assert.equal((await post("/api/reset", { token: r.d.token, pass: "mat khau dau tien" })).s, 200); assert.equal((await post("/api/login", { user: "a@b.vn", pass: "mat khau dau tien" })).s, 200); assert.equal((await post("/api/forgot", { email: "a@b.vn" })).s, 503);
  await db.query("DROP TABLE admin_password, admin_resets");
});

test("Ảnh đại diện: phải đăng nhập, chỉ nhận ảnh JPEG nhỏ, đổi mật khẩu vẫn giữ", async () => {
  await stop(); await db.query("DROP TABLE IF EXISTS admin_password, admin_resets"); await start("khoa-goc-6", { BREVO_API_KEY: "" }); const J = "data:image/jpeg;base64,/9j/4AAQ", A = (img, cookie) => post("/api/avatar", { img }, { cookie });
  const make = async () => { const t = (await post("/api/forgot", { email: "a@b.vn", code: "khoa-goc-6" })).d.token; await post("/api/reset", { token: t, pass: "mat khau dau tien" }); return (await post("/api/login", { user: "a@b.vn", pass: "mat khau dau tien" })).c; }, c = await make();
  assert.equal((await post("/api/me", {})).s, 401); assert.equal((await A(J, "")).s, 401); assert.deepEqual((await post("/api/me", {}, { cookie: c })).d, { email: "a@b.vn", avatar: "", own: false });
  for (const x of ["data:image/svg+xml;base64,PHN2Zz4=", 'data:image/jpeg;base64,/9j/"onerror=x', "https://example.com/a.jpg", J + "A".repeat(1e5)]) assert.equal((await A(x, c)).s, 400);
  assert.equal((await A(J, c)).s, 200); assert.equal((await post("/api/me", {}, { cookie: c })).d.avatar, J); assert.equal((await A("", c)).s, 200); assert.equal((await post("/api/me", {}, { cookie: c })).d.avatar, "");
  await db.query("DROP TABLE admin_password, admin_resets");
});

const GG = { BREVO_API_KEY: "", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "bi-mat-gg", NODE_OPTIONS: "-r " + path.join(__dirname, "google-gia.js") };
const get = async (p, cookie = "") => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { redirect: "manual", headers: { cookie } }); return { to: r.headers.get("location"), c: r.headers.getSetCookie().map(x => x.split(";")[0]) }; };
const google = async (who, over = {}) => { const a = await get("/api/google/start?nho=0"), st = new URL(a.to).searchParams.get("state"), code = typeof who === "string" ? who : Buffer.from(JSON.stringify(who)).toString("base64url"); const r = await get(`/api/google/callback?code=${code}&state=${over.state || st}`, over.cookie ?? a.c[0]); return { ...r, lh: r.c.find(x => /^lh=\d/.test(x)) || "", ga: r.c.find(x => /^ga=./.test(x)) || "" }; };
test("Google: lần đầu phải có mã kích hoạt, mã dùng một lần, tài khoản khác không vào được", async () => {
  await stop(); await db.query("DROP TABLE IF EXISTS admin_password, admin_resets"); await start("khoa-goc-7", GG); const A = { sub: "1", email: "co@gmail.com", picture: "https://lh3.googleusercontent.com/a/x=s96-c" }, B = { sub: "2", email: "la@gmail.com" }, act = (ga, code) => post("/api/google/activate", { code }, { cookie: ga });
  assert.equal((await post("/api/auth-state", {})).d.google, true); assert.equal(new URL((await get("/api/google/start")).to).searchParams.get("redirect_uri"), "https://lop.example/api/google/callback");
  assert.equal((await google(A, { state: "f".repeat(48) })).to, "/teacher#g=loi"); assert.equal((await google(A, { cookie: "" })).to, "/teacher#g=loi"); assert.equal((await google("hong")).to, "/teacher#g=loi");
  for (const x of [{ aud: "khac" }, { iss: "https://x" }, { exp: 1 }, { email_verified: false }]) assert.equal((await google({ ...A, ...x })).to, "/teacher#g=loi");
  const a = await google(A), b = await google(B); assert.equal(a.to, "/teacher#g=ma"); assert.equal(a.lh, ""); assert.equal((await post("/api/google/pending", {}, { cookie: a.ga })).d.email, "co@gmail.com"); assert.equal((await post("/api/me", {}, { cookie: a.ga })).s, 401);
  assert.equal((await act("", "khoa-goc-7")).s, 400); assert.equal((await act("ga=" + Buffer.from('{"email":"x@gmail.com","exp":9e15}').toString("base64url") + "." + "0".repeat(64), "khoa-goc-7")).s, 400); assert.equal((await act(a.ga, "sai")).s, 401); assert.equal((await act(a.ga, "")).s, 401);
  const ok = await fetch(`http://127.0.0.1:${PORT}/api/google/activate`, { method: "POST", headers: { cookie: a.ga }, body: '{"code":"khoa-goc-7"}' }), lh = ok.headers.getSetCookie().map(x => x.split(";")[0]).find(x => /^lh=\d/.test(x)); assert.equal(ok.status, 200); assert.equal(await list(lh), 200);
  const me = (await post("/api/me", {}, { cookie: lh })).d; assert.equal(me.email, "co@gmail.com"); assert.match(me.avatar, /^data:image\/webp;base64,/); assert.equal(me.own, false);
  assert.equal((await act(b.ga, "khoa-goc-7")).s, 409); assert.equal((await google(B)).to, "/teacher#g=khac"); assert.equal((await login("khoa-goc-7", "9.1.1.1")).s, 401);
  const again = await google({ ...A, picture: "https://kho-anh-la.example/x.jpg" }); assert.equal(again.to, "/teacher"); assert.equal(await list(again.lh), 200); await stop(); await start("khoa-goc-7", GG); assert.equal(await list(again.lh), 200);
  await stop(); await start("khoa-goc-8", GG); assert.equal((await google(A)).to, "/teacher#g=ma"); const n = await google(B); assert.equal((await act(n.ga, "khoa-goc-7")).s, 401); assert.equal((await act(n.ga, "khoa-goc-8")).s, 200); assert.equal((await google(A)).to, "/teacher#g=khac");
});
test("Google: email đã kích hoạt bằng mật khẩu thì vào thẳng; email ngoài Gmail không được suy ra", async () => {
  for (const [email, to] of [["co2@gmail.com", "/teacher"], ["co2@yahoo.com", "/teacher#g=khac"]]) { await stop(); await db.query("DROP TABLE admin_password, admin_resets"); await start("khoa-goc-9", GG); const t = (await post("/api/forgot", { email, code: "khoa-goc-9" })).d.token; await post("/api/reset", { token: t, pass: "mat khau dau tien" }); assert.equal((await google({ sub: "5", email })).to, to); }
  await db.query("DROP TABLE admin_password, admin_resets");
});
