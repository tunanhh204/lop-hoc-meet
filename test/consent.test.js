// Chạy: TEST_DATABASE_URL=postgres://... npm test   (dùng database TRỐNG chỉ để thử, bài thử tạo và sửa dữ liệu)
const { test, before, after } = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process"), net = require("node:net"), path = require("node:path");
const { Pool } = require("pg");
const DB = process.env.TEST_DATABASE_URL; if (!DB) throw new Error("Thiếu TEST_DATABASE_URL");
const KEY = "mat khẩu cô", CODE = "abc-defg-hij", JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//2Q==";
let cookie = "", port, srv, db, proxy, proxyPort, up = true; const socks = new Set();
const base = () => "http://127.0.0.1:" + port;
async function call(p, body, headers = {}) { const r = await fetch(base() + p, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d }; }
const teacher = (p, b) => call("/api/c/" + p, b, { cookie });
const stu = (p, b, tok) => call("/api/s/" + p, b || {}, { Authorization: "Bearer " + tok });
const free = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
async function startServer() {
  srv = spawn(process.execPath, [path.join(__dirname, "../server/server.js")], { env: { ...process.env, PORT: port, TEACHER_KEY: KEY, DATABASE_URL: DB.replace(/@([^/:]+)(:\d+)?\//, `@127.0.0.1:${proxyPort}/`), CONSENT_SECRET: "bi-mat-chi-de-thu-nghiem", TEACHER_NAME: "Cô Thử", TEACHER_CONTACT: "0900000000", NODE_OPTIONS: "-r " + path.join(__dirname, "google-gia.js") }, stdio: "ignore" });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(base() + "/api/login", { method: "POST", body: JSON.stringify({ user: "CoGiao", pass: KEY, remember: true }) }); cookie = r.headers.get("set-cookie").split(";")[0]; if ((await teacher("list")).s === 200) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error("server không chạy");
}
before(async () => {
  const u = new URL(DB); port = await free();
  proxy = net.createServer(c => { if (!up) return c.destroy(); const o = net.connect(u.port || 5432, u.hostname); for (const s of [c, o]) { socks.add(s); s.on("error", () => {}); s.on("close", () => { socks.delete(s); c.destroy(); o.destroy(); }); } c.pipe(o).pipe(c); });
  await new Promise(r => proxy.listen(0, r)); proxyPort = proxy.address().port;
  db = new Pool({ connectionString: DB }); await startServer(); await db.query("UPDATE students SET name='cu '||id||' '||name"); // chạy lại trên cùng database thì tên không trùng lần trước
  assert.equal((await teacher("session", { code: CODE, action: "start", away: 30 })).s, 200);
});
after(async () => { srv.kill(); socks.forEach(s => s.destroy()); proxy.close(); await db.end(); });

let L; const T = async () => L ||= (await call("/api/s/terms", {})).d, KS = async () => new URL((await teacher("class-link", { code: CODE })).d.url).searchParams.get("k"); let ip = 0;
async function enroll(study, capture, tok) { const r = await call("/api/s/enroll", { c: CODE, k: await KS(), contentId: (await T()).contentId, choices: { study, capture } }, { "x-forwarded-for": "10.0.0." + ip++, ...(tok ? { Authorization: "Bearer " + tok } : {}) }); assert.equal(r.s, 200); return r.d.token; }
async function student(name, study = true, capture = true) { const tok = await enroll(study, capture); await stu("name", { name }, tok); return { tok, id: (await teacher("list")).d.students.find(s => s.name === name).id }; }
const attest = p => teacher("attest", { ids: [p.id], confirm: true });
async function parent(p) { const token = (await teacher("parent-link", { id: p.id })).d.url.split("#")[1]; const o = (await call("/api/p/open", { token })).d; return { token, contentId: o.terms.contentId, terms: o.terms, o }; }
const pConfirm = (l, study, capture) => call("/api/p/confirm", { token: l.token, contentId: l.contentId, choices: { relationship: true, study, capture } });
async function full(name, sc = true) { const p = await student(name, true, sc); assert.equal((await attest(p)).d.approved, 1); p.token = (await parent(p)).token; return p; }
const hb = (p, o = {}) => stu("hb", { code: CODE, meet: "hidden", away: 40, sharing: true, ...o }, p.tok);
const permit = p => stu("permit", { code: CODE }, p.tok);
const shoot = async p => { const a = await permit(p); return a.s === 200 ? stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok) : a; };
const images = async p => (await teacher("images?id=" + p.id)).d.images.length;
const status = async p => (await teacher("list")).d.students.find(s => s.id === p.id).status;
const deny = async (p, why) => { const r = await shoot(p); assert.equal(r.s, 403); if (why) assert.match(r.d.error, why); assert.equal(await images(p), 0); };

test("1. Học sinh đồng ý, cô duyệt: chụp được", async () => { const p = await full("Một"); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200); assert.equal(await images(p), 1); });
test("2. Học sinh không đồng ý: cô duyệt cũng không được", async () => { const p = await student("Hai", false, false); assert.equal(await status(p), "declined"); assert.equal((await attest(p)).d.approved, 0); assert.equal((await hb(p)).s, 403); await deny(p); });
test("3. Phụ huynh từ chối chụp qua link riêng: không chụp, vẫn học", async () => { const p = await student("Ba"); assert.equal((await pConfirm(await parent(p), true, false)).s, 200); assert.equal(await status(p), "no_capture"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /Phụ huynh không đồng ý/); });
test("4. Học sinh không tích mục chụp", async () => { const p = await full("Bốn", false); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /Học sinh không đồng ý/); });
test("5. Chưa duyệt: không ghi nhận, không chụp", async () => { const p = await student("Năm"); assert.equal(await status(p), "waiting_teacher"); const h = await hb(p); assert.equal(h.d.pending, true); await deny(p); assert.equal((await teacher("attest", { ids: [p.id] })).s, 400); await attest(p); await hb(p); assert.equal((await shoot(p)).s, 200); });
test("6. Vào lại link nhiều lần vẫn là một học sinh; máy cũ hết quyền", async () => { const p = await student("Sáu"), n = (await teacher("list")).d.students.length; const t2 = await enroll(true, true, p.tok); assert.equal((await teacher("list")).d.students.length, n); assert.equal((await stu("state", {}, p.tok)).s, 401); assert.equal((await stu("state", {}, t2)).d.name, "Sáu"); });
test("6b. Link lớp giả bị từ chối", async () => { assert.equal((await call("/api/s/enroll", { c: CODE, k: "0".repeat(20), choices: { study: true, capture: true } }, { "x-forwarded-for": "8.8.8.8" })).s, 403); });
test("7. Phụ huynh rút mục chụp: xoá ảnh, khoá chụp, vẫn học", async () => { const p = await full("Bảy"); await hb(p); await shoot(p); const r = await call("/api/p/withdraw", { token: p.token, purposes: ["capture"] }); assert.equal(r.d.deletedImages, 1); assert.equal(await status(p), "withdrawn"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /rút lại/); });
test("8. Học sinh rút tất cả", async () => { const p = await full("Tám"); await hb(p); await shoot(p); assert.equal((await stu("withdraw", { purposes: ["study"] }, p.tok)).s, 200); assert.equal((await hb(p)).s, 403); await deny(p); });
test("9. Rút lại khi giấy phép chụp đã cấp: ảnh bị từ chối", async () => { const p = await full("Chín"); await hb(p); const a = await permit(p); assert.equal(a.s, 200); await call("/api/p/withdraw", { token: p.token, purposes: ["capture"] }); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); assert.equal(await images(p), 0); });
test("9b. Rút lại và gửi ảnh cùng lúc: không còn ảnh nào sót", async () => { for (let i = 0; i < 8; i++) { const p = await full("Chín b" + i); await hb(p); const a = await permit(p); await Promise.all([stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok), call("/api/p/withdraw", { token: p.token, purposes: ["capture"] })]); assert.equal(await images(p), 0); } });
test("10. Mất máy chủ: không có giấy phép, khởi động lại thì phải xin lại", async () => { const p = await full("Mười"); await hb(p); const a = await permit(p); srv.kill(); await new Promise(r => srv.on("exit", r)); await assert.rejects(permit(p)); await startServer(); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); await deny(p, /Phiên chia sẻ/); await hb(p); assert.equal((await shoot(p)).s, 200); });
test("11. Mất database: không chụp, lớp vẫn chạy, có lại thì chạy tiếp", async () => { const p = await full("Mười một"); await hb(p); up = false; socks.forEach(s => s.destroy()); assert.equal((await permit(p)).s, 503); assert.equal((await fetch(base() + "/teacher")).status, 200); up = true; await hb(p); assert.equal((await shoot(p)).s, 200); });
test("12. Một em không đồng ý, em khác vẫn chụp được", async () => { const a = await full("Mười hai A", false), b = await full("Mười hai B"); await hb(a); await hb(b); await deny(a); assert.equal((await shoot(b)).s, 200); });

test("Chỉ chụp khi rời Meet, đang mở buổi, không tạm ngưng", async () => {
  const p = await full("Phiên"); await hb(p, { meet: "visible", away: 0 }); await deny(p, /đang ở Meet/); await hb(p, { sharing: false }); await deny(p, /chia sẻ/);
  await hb(p); await teacher("session", { code: CODE, action: "update", away: 30, paused: true }); await deny(p, /tạm ngưng/); await teacher("session", { code: CODE, action: "end" }); await deny(p, /chưa bắt đầu/);
  await teacher("session", { code: CODE, action: "start", away: 30 });
});
test("Giấy phép dùng một lần, không dùng cho em khác, tối đa 6 ảnh", async () => {
  const p = await full("Phép"), o = await full("Khác"); await hb(p); await hb(o); const a = (await permit(p)).d.permit;
  assert.equal((await stu("shot", { permit: a, img: JPG }, o.tok)).s, 403);
  const c = (await permit(p)).d.permit; assert.equal((await stu("shot", { permit: c, img: JPG }, p.tok)).s, 200); assert.equal((await stu("shot", { permit: c, img: JPG }, p.tok)).s, 403);
  for (let i = 0; i < 5; i++) assert.equal((await shoot(p)).s, 200); assert.match((await shoot(p)).d.error, /tối đa/);
});
test("Các đường gửi ảnh cũ đã khoá", async () => { for (const u of ["/api/frame", "/api/shot", "/api/join", "/api/hb"]) assert.equal((await call(u, { code: CODE, id: "x", img: JPG })).s, 410); });
test("Bằng chứng không sửa, không xoá được; sửa lén thì bị phát hiện", async () => {
  await assert.rejects(db.query("UPDATE consent_records SET decision='granted'"), /ghi them/); await assert.rejects(db.query("DELETE FROM consent_records"), /ghi them/);
  assert.match((await teacher("export")).d, /toàn vẹn: đạt/);
  await db.query("ALTER TABLE consent_records DISABLE TRIGGER ALL"); await db.query("UPDATE consent_records SET decision='refused' WHERE id=2"); assert.match((await teacher("export")).d, /KHÔNG ĐẠT từ bản ghi 2/);
  await db.query("UPDATE consent_records SET decision='granted' WHERE id=2"); await db.query("ALTER TABLE consent_records ENABLE TRIGGER ALL"); assert.match((await teacher("export")).d, /toàn vẹn: đạt/);
});
test("Hết hạn hiệu lực hoặc đổi điều khoản: ngừng chụp", async () => { const p = await full("Hạn"); await hb(p); await db.query("UPDATE consent_requests SET valid_until=now()-interval '1 day' WHERE student_id=$1", [p.id]); assert.equal(await status(p), "expired"); await deny(p); });
test("Rút rồi vào lại link: phải duyệt lại từ đầu", async () => { const p = await full("Lại"); await stu("withdraw", { purposes: ["study"] }, p.tok); p.tok = await enroll(true, true, p.tok); assert.equal(await status(p), "waiting_teacher"); await hb(p); await deny(p); });
test("Link phụ huynh cấp lại thì link cũ hết tác dụng", async () => { const p = await full("Link"), l = await parent(p); assert.equal((await call("/api/p/open", { token: p.token })).s, 404); assert.equal(l.o.byTeacher, true); });
test("Bằng chứng ghi đúng là cô xác nhận, không ghi thành phụ huynh", async () => { const p = await full("Ghi"); const h = (await teacher("history?id=" + p.id)).d.records; assert.deepEqual([...new Set(h.map(x => x.actor))].sort(), ["student", "teacher_attest"]); });
test("Xoá học sinh: mất quyền, xoá ảnh, giữ bằng chứng", async () => { const p = await full("Xoá"); await hb(p); await shoot(p); await teacher("remove", { id: p.id }); assert.equal((await permit(p)).s, 401); assert.equal(await images(p), 0); assert.ok((await teacher("history?id=" + p.id)).d.records.length); });
test("Không có mật khẩu cô thì không vào được; không có đường nào để cô tự bật quyền chụp", async () => { assert.equal((await call("/api/c/list")).s, 401); assert.equal((await teacher("confirm", { id: "x" })).s, 404); });
test("Đăng nhập: sai tài khoản, sai mật khẩu, cookie giả, sai nhiều lần", async () => {
  const L = (user, pass, ip) => call("/api/login", { user, pass }, { "x-forwarded-for": ip });
  assert.equal((await L("aiđó", KEY, "7.0.0.1")).s, 401); assert.equal((await L("cogiao", "sai", "7.0.0.1")).s, 401); assert.equal((await L("cogiao", KEY, "7.0.0.1")).s, 200);
  const ck = async remember => (await fetch(base() + "/api/login", { method: "POST", body: JSON.stringify({ user: "cogiao", pass: KEY, remember }) })).headers.get("set-cookie"); assert.match(await ck(true), /Max-Age=2592000/); assert.doesNotMatch(await ck(false), /Max-Age/); assert.match(await ck(false), /HttpOnly; SameSite=Strict/);
  const [id, n, sig] = cookie.slice(3).split("."); for (const c of [`lh=${id}.${+n + 1000}.${sig}`, `lh=${id}.${n}.${"0".repeat(64)}`, `lh=1.${n}.${sig}`, `lh=${id}.1.${sig}`]) assert.equal((await call("/api/c/list", null, { cookie: c })).s, 401);
  assert.equal((await call("/api/t/remind?code=" + CODE, { id: "all" })).s, 401);
  for (let i = 0; i < 10; i++) await L("cogiao", "sai", "7.0.0.2"); assert.equal((await L("cogiao", KEY, "7.0.0.2")).s, 429);
});
test("Điều khoản trên trang giống hệt Mục 4", async () => { const l = await parent(await student("Chữ")), t = require("../server/terms.json"); assert.deepEqual(l.terms.paragraphs, t.guardian.paragraphs.map(x => x.replace("[tên cô, số liên hệ]", "Cô Thử, 0900000000"))); assert.deepEqual((await T()).paragraphs, t.student.paragraphs); });
test("Ảnh quá hạn không xem được", async () => { const p = await full("Quá hạn"); await hb(p); await shoot(p); await db.query("UPDATE evidence_images SET expires_at=now()-interval '1 second' WHERE student_id=$1", [p.id]); assert.equal(await images(p), 0); });

test("Ảnh đại diện học sinh: chỉ khi em đồng ý, chỉ từ Google, cô mới xem được, rút hoặc xoá là mất", async () => {
  const PIC = "https://lh3.googleusercontent.com/a/anh-a=s192-c-mo", ph = (p, url = PIC) => stu("photo", { url }, p.tok), find = async p => (await teacher("list")).d.students.find(s => s.id === p.id), get = (p, h = { cookie }) => fetch(base() + "/api/c/avatar?id=" + p.id, { headers: h });
  const p = await student("Ảnh A"); assert.equal((await find(p)).ava, null); assert.equal((await get(p)).status, 404); assert.equal((await stu("photo", { url: PIC }, "0".repeat(64))).s, 401);
  assert.equal((await ph(p)).s, 200); assert.match((await find(p)).ava, /^[0-9a-f]{10}$/); const r = await get(p); assert.equal(r.status, 200); assert.equal(r.headers.get("content-type"), "image/webp"); assert.equal((await get(p, {})).status, 401); assert.equal((await ph(p)).s, 429);
  const o = await student("Ảnh B"); assert.equal((await ph(o, "https://kho-anh-la.example/x.jpg")).s, 400); assert.equal((await find(o)).ava, null);
  const n = await student("Ảnh C", false, false); assert.equal((await ph(n)).s, 403);
  assert.equal((await stu("withdraw", { purposes: ["study"] }, p.tok)).s, 200); assert.equal((await get(p)).status, 404);
  const x = await student("Ảnh D"); await ph(x); await teacher("remove", { id: x.id }); assert.equal((await db.query("SELECT avatar FROM students WHERE id=$1", [x.id])).rows[0].avatar, null);
});
