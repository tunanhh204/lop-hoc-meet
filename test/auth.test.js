const { test, before, after } = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process"), http = require("node:http"), path = require("node:path"), { Pool } = require("pg");
const DB = process.env.TEST_DATABASE_URL, PORT = 18231, MP = 18232, EMAIL = "co@example.com", PASS = "mat khau dau tien"; let srv, inbox = [], db, mailCode = 201;
const box = http.createServer((q, r) => { let b = ""; q.on("data", d => b += d); q.on("end", () => { inbox.push({ key: q.headers["api-key"], ...JSON.parse(b) }); r.writeHead(mailCode).end("{}"); }); });
const post = async (p, b, h = {}) => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { method: "POST", headers: h, body: JSON.stringify(b) }); return { s: r.status, d: await r.json(), c: (r.headers.get("set-cookie") || "").split(";")[0] }; };
const list = c => fetch(`http://127.0.0.1:${PORT}/api/c/list`, { headers: { cookie: c } }).then(r => r.status), wait = ms => new Promise(r => setTimeout(r, ms));
const login = (pass, ip = "1.1.1.1") => post("/api/login", { user: EMAIL, pass }, { "x-forwarded-for": ip });
const forgot = async (email, ip) => { const n = inbox.length, r = await post("/api/forgot", { email }, { "x-forwarded-for": ip, host: "ke-gian.example" }); for (let i = 0; i < 20 && inbox.length === n; i++) await wait(50); return r; };
const tok = () => /dat-lai#([0-9a-f]{64})/.exec(inbox.at(-1).htmlContent)[1];
async function start(key, extra = {}) { srv = spawn(process.execPath, [path.join(__dirname, "../server/server.js")], { stdio: "ignore", env: { PATH: process.env.PATH, PORT, TEACHER_KEY: key, DATABASE_URL: DB, CONSENT_SECRET: "bi-mat-chi-de-thu-nghiem", TEACHER_NAME: "A", TEACHER_CONTACT: "B", BREVO_API_KEY: "khoa-thu", MAIL_FROM: "gui@example.com", MAIL_API: `http://127.0.0.1:${MP}`, PUBLIC_URL: "https://lop.example", ADMIN_EMAIL: EMAIL, ...extra } }); for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/`, { redirect: "manual" }); return; } catch { await wait(100); } } }
const stop = () => new Promise(r => { srv.on("exit", r); srv.kill(); });
const wipe = () => db.query("DROP TABLE IF EXISTS admin_password, admin_password_cu, admin_users, admin_codes, admin_resets CASCADE");
const fresh = async (key, extra) => { await stop(); await wipe(); mailCode = 201; await start(key, extra); };
let ipN = 0; const ip = () => ({ "x-forwarded-for": "10.0.0." + ++ipN });
const enter = async (user, pass = PASS) => (await post("/api/login", { user, pass }, ip()));
const act = (email, code) => post("/api/forgot", { email, code }, ip());
const make = async (email, code, pass = PASS) => { const r = await act(email, code); assert.equal(r.s, 200); assert.equal((await post("/api/reset", { token: r.d.token || tok(), pass }, ip())).s, 200); return (await enter(email, pass)).c; };
const as = (c, p, b = {}) => post(p, b, { cookie: c, ...ip() }), invite = async c => (await as(c, "/api/users/invite")).d.code;
before(async () => { db = new Pool({ connectionString: DB }); await wipe(); await new Promise(r => box.listen(MP, r)); await start("khoa-goc-1"); });
after(async () => { await stop(); await wipe(); box.close(); await db.end(); });

test("Người đầu tiên: kích hoạt bằng TEACHER_KEY, mã sai không gửi thư", async () => {
  assert.equal((await post("/api/auth-state", {})).d.setup, true); assert.equal((await act("la@example.com", "doan mo")).s, 401); assert.equal((await act("la@example.com", "")).s, 401); assert.equal((await act("khong-phai-email", "khoa-goc-1")).s, 400); assert.equal(inbox.length, 0);
  const tam = await enter("CoGiao", "khoa-goc-1"); assert.equal(await list(tam.c), 200); assert.equal((await as(tam.c, "/api/users/invite")).s, 409);
  const c = await make(EMAIL, "khoa-goc-1"); assert.equal(await list(c), 200); assert.match(inbox.at(-1).htmlContent, /https:\/\/lop\.example\/dat-lai#/); assert.equal(inbox.at(-1).key, "khoa-thu");
  assert.equal((await act("b@example.com", "khoa-goc-1")).s, 200); // TEACHER_KEY dùng lại được: lối vào dự phòng của admin
  assert.equal(await list(tam.c), 401); assert.equal((await enter("cogiao", "khoa-goc-1")).s, 401); assert.equal((await post("/api/auth-state", {})).d.setup, false);
});
test("Quên mật khẩu: email lạ trả lời y hệt, link dùng một lần, phiên cũ hết, không ảnh hưởng người khác", async () => {
  const a = (await enter(EMAIL)).c, b = await make("b@example.com", await invite(a)); let n = inbox.length;
  assert.deepEqual((await forgot("la@example.com", "2.0.0.1")).d, { ok: 1 }); assert.equal(inbox.length, n);
  assert.deepEqual((await forgot(EMAIL.toUpperCase(), "2.0.0.2")).d, { ok: 1 }); const t = tok(); assert.equal(inbox.at(-1).to[0].email, EMAIL);
  assert.equal((await post("/api/reset", { token: t, pass: "ngan" }, ip())).s, 400); assert.equal((await post("/api/reset", { token: "0".repeat(64), pass: PASS }, ip())).s, 400);
  const rs = await Promise.all([1, 2].map(i => post("/api/reset", { token: t, pass: "mat khau moi " + i }, ip()))); assert.equal(rs.filter(r => r.s === 200).length, 1); const now = "mat khau moi " + (rs[0].s === 200 ? 1 : 2);
  assert.equal(await list(a), 401); assert.equal(await list(b), 200); assert.equal((await enter(EMAIL)).s, 401); const c = (await enter(EMAIL, now)).c; assert.equal(await list(c), 200);
  await stop(); await start("khoa-goc-1"); assert.equal(await list(c), 200); assert.equal(await list(b), 200); assert.equal((await db.query("SELECT 1 FROM admin_users WHERE hash LIKE '%mat khau%'")).rowCount, 0);
  await forgot(EMAIL, "2.0.0.3"); const x = tok(); await forgot(EMAIL, "2.0.0.3"); assert.equal((await post("/api/reset", { token: x, pass: PASS }, ip())).s, 400); await db.query("UPDATE admin_resets SET expires_at=now()"); assert.equal((await post("/api/reset", { token: tok(), pass: PASS }, ip())).s, 400);
});
test("Mã tạo trên trang: dùng một lần, hết hạn, huỷ được, gõ kiểu nào cũng nhận", async () => {
  await fresh("khoa-goc-2", { BREVO_API_KEY: "" }); const a = await make(EMAIL, "khoa-goc-2"); assert.equal((await post("/api/users/invite", {})).s, 401); assert.equal((await post("/api/users", {})).s, 401);
  const m = await invite(a); assert.match(m, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/); assert.equal((await db.query("SELECT 1 FROM admin_codes WHERE code_hash LIKE $1", ["%" + m.slice(0, 4) + "%"])).rowCount, 0);
  assert.equal((await act(EMAIL, m)).s, 409); // mã mời không đặt lại được mật khẩu của người khác
  const [t1, t2] = [(await act("b@b.vn", m)).d.token, (await act("c@b.vn", m)).d.token]; const rs = await Promise.all([t1, t2].map(token => post("/api/reset", { token, pass: PASS }, ip()))); assert.equal(rs.filter(r => r.s === 200).length, 1);
  await make("d@b.vn", " " + (await invite(a)).toLowerCase().replaceAll("-", " ")); const old = await invite(a); await db.query("UPDATE admin_codes SET expires_at=now()-interval '1 minute' WHERE used_at IS NULL AND expires_at IS NOT NULL"); assert.equal((await act("e@b.vn", old)).s, 401);
  const h = await invite(a); assert.equal((await as(a, "/api/users/cancel-invites")).d.ok, 1); assert.equal((await act("e@b.vn", h)).s, 401);
});
test("Gỡ tài khoản: mất quyền ngay, trang đang mở bị cắt, không tự gỡ mình", async () => {
  const a = (await enter(EMAIL)).c, d = (await enter("d@b.vn")).c, l = (await as(a, "/api/users")).d.users, me = l.find(u => u.me), dd = l.find(u => u.email === "d@b.vn"); assert.equal(me.email, EMAIL); assert.equal(l.length, 3); assert.ok(!("hash" in me));
  const es = await fetch(`http://127.0.0.1:${PORT}/api/t/stream?code=abc-defg-hij`, { headers: { cookie: d } }), rd = es.body.getReader(); await rd.read();
  assert.equal((await as(a, "/api/users/remove", { id: me.id })).s, 400); assert.equal((await as(a, "/api/users/remove", { id: dd.id })).s, 200); assert.equal((await rd.read()).done, true); assert.equal(await list(d), 401); assert.equal((await enter("d@b.vn")).s, 401); assert.equal(await list(a), 200);
  assert.equal((await as(a, "/api/users/remove", { id: dd.id })).s, 404);
});
test("Đổi mật khẩu khi đang đăng nhập: phải đúng mật khẩu cũ, máy khác bị đăng xuất, máy này giữ nguyên", async () => {
  const a = await enter(EMAIL), b = await enter(EMAIL), other = (await enter("b@b.vn")).c || (await enter("c@b.vn")).c, P = (c, current, pass) => as(c, "/api/password", { current, pass });
  assert.equal((await post("/api/password", { current: PASS, pass: "mat khau khac 1" })).s, 401); assert.equal((await P(a.c, "sai", "mat khau khac 1")).s, 400); assert.equal((await P(a.c, PASS, "ngan")).s, 400);
  const r = await P(a.c, PASS, "mat khau khac 1"); assert.equal(r.s, 200); assert.equal(await list(r.c), 200); assert.equal(await list(b.c), 401); assert.equal(await list(a.c), 401); assert.equal(await list(other), 200); assert.equal((await enter(EMAIL)).s, 401);
  assert.equal((await P(r.c, "mat khau khac 1", PASS)).s, 200); assert.equal((await enter(EMAIL)).s, 200);
});
test("Đổi TEACHER_KEY: thành mã kích hoạt mới, mọi máy phải đăng nhập lại", async () => {
  const a = (await enter(EMAIL)).c; await stop(); await start("khoa-goc-3", { BREVO_API_KEY: "" }); assert.equal(await list(a), 401); assert.equal((await enter(EMAIL)).s, 200); assert.equal((await enter("cogiao", "khoa-goc-3")).s, 401);
  await make(EMAIL, "khoa-goc-3", "mat khau khoi phuc"); assert.equal((await enter(EMAIL)).s, 401); assert.equal((await act("x@b.vn", "khoa-goc-2")).s, 401); assert.equal((await post("/api/forgot", { email: EMAIL }, ip())).s, 503);
});
test("Dữ liệu bản cũ một tài khoản được chuyển sang", async () => {
  await stop(); await wipe(); const c = require("node:crypto"), salt = "ab", hash = c.scryptSync(PASS, salt, 32).toString("hex"), mark = c.createHmac("sha256", "bi-mat-chi-de-thu-nghiem").update("khoa-goc:khoa-goc-4").digest("hex");
  await db.query("CREATE TABLE admin_password (id int PRIMARY KEY, salt text, hash text, env_mark text, changed_at timestamptz DEFAULT now(), email text, avatar text, google_sub text, google_avatar text)"); await db.query("INSERT INTO admin_password(id,salt,hash,env_mark,email,avatar) VALUES(1,$1,$2,$3,$4,'anh')", [salt, hash, mark, EMAIL]);
  await db.query("CREATE TABLE admin_resets (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL, used_at timestamptz, email text)");
  await start("khoa-goc-4", { BREVO_API_KEY: "" }); const r = await enter(EMAIL); assert.equal(r.s, 200); assert.equal((await as(r.c, "/api/me")).d.avatar, "anh"); await make("x@b.vn", await invite(r.c));
  await stop(); await start("khoa-goc-4", { BREVO_API_KEY: "" }); assert.equal((await as(r.c, "/api/users")).d.users.length, 2);
});
test("Nhập sai hoặc xin nhiều lần bị chặn; dịch vụ thư lỗi thì máy chủ không sập", async () => {
  await fresh("khoa-goc-5"); const a = await make(EMAIL, "khoa-goc-5"); mailCode = 500; for (let i = 0; i < 5; i++) await post("/api/forgot", { email: "x" }, { "x-forwarded-for": "2.0.0.4" }); assert.equal((await post("/api/forgot", { email: "x" }, { "x-forwarded-for": "2.0.0.4" })).s, 429);
  assert.equal((await act("y@b.vn", await invite(a))).s, 502); mailCode = 201; for (let i = 0; i < 10; i++) await post("/api/forgot", { email: "y@b.vn", code: "sai" + i }, { "x-forwarded-for": "2.0.0.5" }); assert.equal((await post("/api/forgot", { email: "y@b.vn", code: await invite(a) }, { "x-forwarded-for": "2.0.0.5" })).s, 429); assert.equal(await list(a), 200);
});
test("Ảnh đại diện: phải đăng nhập, chỉ nhận ảnh JPEG nhỏ, của ai người nấy", async () => {
  const J = "data:image/jpeg;base64,/9j/4AAQ", a = (await enter(EMAIL)).c, b = await make("b@b.vn", await invite(a)), A = (c, img) => as(c, "/api/avatar", { img }); assert.equal((await A("", J)).s, 401); assert.deepEqual((await as(a, "/api/me")).d, { email: EMAIL, name: "", full: "", hasPass: true, avatar: "", own: false, admin: true, manager: true, role: "admin" });
  for (const x of ["data:image/svg+xml;base64,PHN2Zz4=", 'data:image/jpeg;base64,/9j/"onerror=x', "https://example.com/a.jpg", J + "A".repeat(1e5)]) assert.equal((await A(a, x)).s, 400);
  assert.equal((await as(a, "/api/profile", { name: "  Cô   Lan " })).d.name, "Cô Lan"); assert.equal((await as(a, "/api/me")).d.name, "Cô Lan"); assert.equal((await as(b, "/api/me")).d.name, ""); assert.equal((await post("/api/profile", { name: "x" })).s, 401); assert.equal((await A(a, J)).s, 200); assert.equal((await as(a, "/api/me")).d.avatar, J); assert.equal((await as(b, "/api/me")).d.avatar, ""); assert.equal((await A(a, "")).s, 200); assert.equal((await as(a, "/api/me")).d.avatar, "");
});

const GG = { BREVO_API_KEY: "", GOOGLE_CLIENT_ID: "gid", GOOGLE_CLIENT_SECRET: "bi-mat-gg", NODE_OPTIONS: "-r " + path.join(__dirname, "google-gia.js") };
const get = async (p, cookie = "") => { const r = await fetch(`http://127.0.0.1:${PORT}${p}`, { redirect: "manual", headers: { cookie } }); return { to: r.headers.get("location"), c: r.headers.getSetCookie().map(x => x.split(";")[0]) }; };
const google = async (who, over = {}) => { const a = await get("/api/google/start?nho=0"), st = new URL(a.to).searchParams.get("state"), code = typeof who === "string" ? who : Buffer.from(JSON.stringify(who)).toString("base64url"); const r = await get(`/api/google/callback?code=${code}&state=${over.state || st}`, over.cookie ?? a.c[0]); return { ...r, lh: r.c.find(x => /^lh=\d/.test(x)) || "", ga: r.c.find(x => /^ga=./.test(x)) || "" }; };
test("Google: Gmail nào chưa có tài khoản cũng phải nhập mã; có rồi thì vào thẳng", async () => {
  await fresh("khoa-goc-7", { ...GG, ADMIN_EMAIL: "co@gmail.com" }); const A = { sub: "1", email: "co@gmail.com", picture: "https://lh3.googleusercontent.com/a/x=s96-c" }, B = { sub: "2", email: "la@gmail.com" }, ga = (c, code) => post("/api/google/activate", { code }, { cookie: c, ...ip() });
  const into = async (c, code) => { const r = await fetch(`http://127.0.0.1:${PORT}/api/google/activate`, { method: "POST", headers: { cookie: c, ...ip() }, body: JSON.stringify({ code }) }); assert.equal(r.status, 200); return r.headers.getSetCookie().map(x => x.split(";")[0]).find(x => /^lh=\d/.test(x)); };
  assert.equal((await post("/api/auth-state", {})).d.google, true); assert.equal(new URL((await get("/api/google/start")).to).searchParams.get("redirect_uri"), "https://lop.example/api/google/callback");
  assert.equal((await google(A, { state: "f".repeat(48) })).to, "/teacher#g=loi"); assert.equal((await google(A, { cookie: "" })).to, "/teacher#g=loi"); assert.equal((await google("hong")).to, "/teacher#g=loi");
  for (const x of [{ aud: "khac" }, { iss: "https://x" }, { exp: 1 }, { email_verified: false }]) assert.equal((await google({ ...A, ...x })).to, "/teacher#g=loi");
  const a = await google(A), b = await google(B); assert.equal(a.to, "/teacher#g=ma"); assert.equal(a.lh, ""); assert.equal((await post("/api/google/pending", {}, { cookie: a.ga })).d.email, "co@gmail.com"); assert.equal((await post("/api/me", {}, { cookie: a.ga })).s, 401);
  assert.equal((await ga("", "khoa-goc-7")).s, 400); assert.equal((await ga("ga=" + Buffer.from('{"email":"x@gmail.com","exp":9e15}').toString("base64url") + "." + "0".repeat(64), "khoa-goc-7")).s, 400); assert.equal((await ga(a.ga, "sai")).s, 401); assert.equal((await ga(a.ga, "")).s, 401);
  const lh = await into(a.ga, "khoa-goc-7"); assert.equal(await list(lh), 200); const me = (await as(lh, "/api/me")).d; assert.equal(me.email, "co@gmail.com"); assert.match(me.avatar, /^data:image\/webp;base64,/); assert.equal(me.own, false);
  assert.equal((await ga(b.ga, "ma-doan")).s, 401); assert.equal((await google(B)).to, "/teacher#g=ma"); const lb = await into(b.ga, await invite(lh)); assert.equal(await list(lb), 200); assert.equal(await list(lh), 200); assert.equal((await as(lb, "/api/users")).d.users.length, 2);
  const again = await google({ ...A, picture: "https://kho-anh-la.example/x.jpg" }); assert.equal(again.to, "/teacher"); assert.equal(await list(again.lh), 200); assert.equal((await enter("co@gmail.com", "")).s, 401);
  const id = (await as(lh, "/api/users")).d.users.find(u => !u.me).id; await as(lh, "/api/users/remove", { id }); assert.equal(await list(lb), 401); assert.equal((await google(B)).to, "/teacher#g=ma");
});
test("Google: Gmail trùng tài khoản mật khẩu thì vào thẳng; email ngoài Gmail không được suy ra", async () => {
  await fresh("khoa-goc-9", { ...GG, ADMIN_EMAIL: "co2@gmail.com" }); const c = await make("co2@gmail.com", "khoa-goc-9"); await make("co2@yahoo.com", await invite(c)); assert.equal((await google({ sub: "5", email: "co2@gmail.com" })).to, "/teacher"); const y = await google({ sub: "6", email: "co2@yahoo.com" }); assert.equal(y.to, "/teacher#g=ma"); assert.equal((await post("/api/google/activate", { code: await invite(c) }, { cookie: y.ga, ...ip() })).s, 409);
});
test("Phân quyền: chỉ admin đổi quyền và gỡ tài khoản; người quản lý tạo được mã; cô giáo thường thì không", async () => {
  await fresh("khoa-goc-10", { BREVO_API_KEY: "" }); const a = await make(EMAIL, "khoa-goc-10"), b = await make("b@b.vn", await invite(a)), c = await make("c@b.vn", await invite(a)), ids = Object.fromEntries((await as(a, "/api/users")).d.users.map(u => [u.email, u.id])); assert.equal((await as(b, "/api/users/invite")).s, 403); assert.equal((await as(b, "/api/users/role", { id: ids["b@b.vn"], role: "manager" })).s, 403);
  assert.equal((await as(a, "/api/users/role", { id: ids["b@b.vn"], role: "manager" })).s, 200); assert.equal((await as(b, "/api/me")).d.role, "manager"); assert.equal((await as(b, "/api/users/invite")).s, 200); assert.equal((await as(b, "/api/users/remove", { id: ids["c@b.vn"] })).s, 403); assert.equal((await as(a, "/api/users/role", { id: ids[EMAIL], role: "teacher" })).s, 400); assert.equal((await as(a, "/api/users/remove", { id: ids[EMAIL] })).s, 400);
  // Gỡ cô giáo: lớp của cô chuyển cho admin, không thành lớp chung của mọi người
  const post2 = (ck, p, x) => fetch(`http://127.0.0.1:${PORT}/api/c/${p}`, { method: x ? "POST" : "GET", headers: { cookie: ck }, body: x && JSON.stringify(x) }).then(async r => ({ s: r.status, d: await r.json() })); assert.equal((await post2(c, "class", { name: "Lớp C", meet_code: "ccc-cccc-ccc" })).s, 200); assert.equal((await as(a, "/api/users/remove", { id: ids["c@b.vn"] })).s, 200); assert.equal((await post2(a, "classes")).d.classes.find(x => x.name === "Lớp C").owner_id, ids[EMAIL]);
  assert.ok((await db.query("SELECT action FROM audit_logs")).rows.some(r => r.action === "ACCOUNT_REMOVED"));
});
