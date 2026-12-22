// Chạy: TEST_DATABASE_URL=postgres://... npm test   (dùng database TRỐNG chỉ để thử, bài thử tạo và sửa dữ liệu)
const { test, before, after } = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process"), net = require("node:net"), path = require("node:path");
const { Pool } = require("pg");
const DB = process.env.TEST_DATABASE_URL; if (!DB) throw new Error("Thiếu TEST_DATABASE_URL");
const KEY = "mat khẩu cô", CODE = "abc-defg-hij", JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//2Q==";
let port, srv, db, proxy, proxyPort, up = true; const socks = new Set();
const base = () => "http://127.0.0.1:" + port;
async function call(p, body, headers = {}) { const r = await fetch(base() + p, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) }); const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; } return { s: r.status, d }; }
const teacher = (p, b) => call("/api/c/" + p, b, { "x-teacher-key": encodeURIComponent(KEY) });
const stu = (p, b, tok) => call("/api/s/" + p, b || {}, { Authorization: "Bearer " + tok });
const free = () => new Promise(r => { const s = net.createServer().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
async function startServer() {
  srv = spawn(process.execPath, [path.join(__dirname, "../server/server.js")], { env: { ...process.env, PORT: port, TEACHER_KEY: KEY, DATABASE_URL: DB.replace(/@([^/:]+)(:\d+)?\//, `@127.0.0.1:${proxyPort}/`), CONSENT_SECRET: "bi-mat-chi-de-thu-nghiem", TEACHER_NAME: "Cô Thử", TEACHER_CONTACT: "0900000000" }, stdio: "ignore" });
  for (let i = 0; i < 60; i++) { try { if ((await teacher("list")).s === 200) return; } catch {} await new Promise(r => setTimeout(r, 100)); } throw new Error("server không chạy");
}
before(async () => {
  const u = new URL(DB); port = await free();
  proxy = net.createServer(c => { if (!up) return c.destroy(); const o = net.connect(u.port || 5432, u.hostname); for (const s of [c, o]) { socks.add(s); s.on("error", () => {}); s.on("close", () => { socks.delete(s); c.destroy(); o.destroy(); }); } c.pipe(o).pipe(c); });
  await new Promise(r => proxy.listen(0, r)); proxyPort = proxy.address().port;
  db = new Pool({ connectionString: DB }); await startServer();
  assert.equal((await teacher("session", { code: CODE, action: "start", away: 30 })).s, 200);
});
after(async () => { srv.kill(); socks.forEach(s => s.destroy()); proxy.close(); await db.end(); });

async function parent(name) { const { d: { id } } = await teacher("student", { name, guardian: "PH " + name, channel: "zalo", contact: "0911", verified: true }); const { d } = await teacher("link", { id }); const token = d.url.split("#")[1]; const o = (await call("/api/p/open", { token })).d; return { id, token, contentId: o.terms.contentId, terms: o.terms }; }
const pConfirm = (p, study, capture) => call("/api/p/confirm", { token: p.token, contentId: p.contentId, choices: { relationship: true, study, capture } });
async function full(name, pc = true, sc = true) {
  const p = await parent(name), r = await pConfirm(p, true, pc); p.code = r.d.issued.code;
  p.tok = (await call("/api/s/redeem", { code: p.code })).d.token;
  assert.equal((await stu("confirm", { contentId: p.contentId, choices: { study: true, capture: sc } }, p.tok)).s, 200); return p;
}
const hb = (p, o = {}) => stu("hb", { code: CODE, meet: "hidden", away: 40, sharing: true, ...o }, p.tok);
const permit = p => stu("permit", { code: CODE }, p.tok);
const shoot = async p => { const a = await permit(p); return a.s === 200 ? stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok) : a; };
const images = async p => (await teacher("images?id=" + p.id)).d.images.length;
const status = async p => (await teacher("list")).d.students.find(s => s.id === p.id).status;
const deny = async (p, why) => { const r = await shoot(p); assert.equal(r.s, 403); if (why) assert.match(r.d.error, why); assert.equal(await images(p), 0); };

test("1. Cả hai đồng ý: chụp được", async () => { const p = await full("Một"); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200); assert.equal(await images(p), 1); });
test("2. Phụ huynh đồng ý, học sinh từ chối tất cả", async () => { const p = await parent("Hai"); p.code = (await pConfirm(p, true, true)).d.issued.code; p.tok = (await call("/api/s/redeem", { code: p.code })).d.token; await stu("confirm", { contentId: p.contentId, choices: {} }, p.tok); assert.equal(await status(p), "declined"); assert.equal((await hb(p)).s, 403); await deny(p); });
test("3. Phụ huynh từ chối chụp: học sinh có tích cũng không chụp, chức năng khác vẫn chạy", async () => { const p = await full("Ba", false, true); assert.equal(await status(p), "no_capture"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /Phụ huynh không đồng ý/); });
test("4. Học sinh không tích mục chụp", async () => { const p = await full("Bốn", true, false); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /Học sinh không đồng ý/); });
test("5. Mã hết hạn", async () => { const p = await parent("Năm"), c = (await pConfirm(p, true, true)).d.issued.code; await db.query("UPDATE student_codes SET expires_at=now()-interval '1 second' WHERE student_id=$1", [p.id]); const r = await call("/api/s/redeem", { code: c }); assert.equal(r.s, 400); assert.match(r.d.error, /hết hạn/); });
test("6. Mã đã dùng, kể cả hai máy nhập cùng lúc", async () => { const p = await parent("Sáu"), c = (await pConfirm(p, true, true)).d.issued.code; const rs = await Promise.all([1, 2, 3].map(() => call("/api/s/redeem", { code: c }))); assert.equal(rs.filter(r => r.s === 200).length, 1); assert.match((await call("/api/s/redeem", { code: c })).d.error, /đã được dùng/); });
test("7. Phụ huynh rút mục chụp: xoá ảnh, khoá chụp, vẫn học", async () => { const p = await full("Bảy"); await hb(p); await shoot(p); const r = await call("/api/p/withdraw", { token: p.token, purposes: ["capture"] }); assert.equal(r.d.deletedImages, 1); assert.equal(await status(p), "withdrawn"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /rút lại/); });
test("8. Học sinh rút tất cả", async () => { const p = await full("Tám"); await hb(p); await shoot(p); assert.equal((await stu("withdraw", { purposes: ["study"] }, p.tok)).s, 200); assert.equal((await hb(p)).s, 403); await deny(p); });
test("9. Rút lại khi giấy phép chụp đã cấp: ảnh bị từ chối", async () => { const p = await full("Chín"); await hb(p); const a = await permit(p); assert.equal(a.s, 200); await call("/api/p/withdraw", { token: p.token, purposes: ["capture"] }); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); assert.equal(await images(p), 0); });
test("9b. Rút lại và gửi ảnh cùng lúc: không còn ảnh nào sót", async () => { for (let i = 0; i < 8; i++) { const p = await full("Chín b" + i); await hb(p); const a = await permit(p); await Promise.all([stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok), call("/api/p/withdraw", { token: p.token, purposes: ["capture"] })]); assert.equal(await images(p), 0); } });
test("10. Mất máy chủ: không có giấy phép, khởi động lại thì phải xin lại", async () => { const p = await full("Mười"); await hb(p); const a = await permit(p); srv.kill(); await new Promise(r => srv.on("exit", r)); await assert.rejects(permit(p)); await startServer(); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); await deny(p, /Phiên chia sẻ/); await hb(p); assert.equal((await shoot(p)).s, 200); });
test("11. Mất database: không chụp, lớp vẫn chạy, có lại thì chạy tiếp", async () => { const p = await full("Mười một"); await hb(p); up = false; socks.forEach(s => s.destroy()); assert.equal((await permit(p)).s, 503); const j = await call("/api/join", { code: CODE, name: "Bạn web" }); assert.equal(j.s, 200); assert.equal((await call("/api/hb", { code: CODE, id: j.d.id, mode: "screen", sharing: true, surface: "monitor" })).s, 200); up = true; await hb(p); assert.equal((await shoot(p)).s, 200); });
test("12. Một em không đồng ý, em khác vẫn chụp được", async () => { const a = await full("Mười hai A", true, false), b = await full("Mười hai B"); await hb(a); await hb(b); await deny(a); assert.equal((await shoot(b)).s, 200); });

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
test("Các đường gửi ảnh cũ đã khoá", async () => { for (const u of ["/api/frame", "/api/shot"]) assert.equal((await call(u, { code: CODE, id: "x", img: JPG })).s, 410); });
test("Bằng chứng không sửa, không xoá được; sửa lén thì bị phát hiện", async () => {
  await assert.rejects(db.query("UPDATE consent_records SET decision='granted'"), /ghi them/); await assert.rejects(db.query("DELETE FROM consent_records"), /ghi them/);
  assert.match((await teacher("export")).d, /toàn vẹn: đạt/);
  await db.query("ALTER TABLE consent_records DISABLE TRIGGER ALL"); await db.query("UPDATE consent_records SET decision='refused' WHERE id=2"); assert.match((await teacher("export")).d, /KHÔNG ĐẠT từ bản ghi 2/);
  await db.query("UPDATE consent_records SET decision='granted' WHERE id=2"); await db.query("ALTER TABLE consent_records ENABLE TRIGGER ALL"); assert.match((await teacher("export")).d, /toàn vẹn: đạt/);
});
test("Hết hạn hiệu lực hoặc đổi điều khoản: ngừng chụp", async () => { const p = await full("Hạn"); await hb(p); await db.query("UPDATE consent_requests SET valid_until=now()-interval '1 day' WHERE student_id=$1", [p.id]); assert.equal(await status(p), "expired"); await deny(p); });
test("Xin xác nhận lại: máy cũ và quyền cũ mất tác dụng", async () => { const p = await full("Lại"); await hb(p); await teacher("link", { id: p.id, mode: "new" }); assert.equal(await status(p), "waiting_guardian"); assert.equal((await permit(p)).s, 401); assert.equal((await call("/api/p/open", { token: p.token })).d.replaced, true); });
test("Gửi lại link giữ nguyên xác nhận; link cũ hết tác dụng", async () => { const p = await full("Link"); const t = (await teacher("link", { id: p.id })).d.url.split("#")[1]; assert.equal((await call("/api/p/open", { token: p.token })).s, 404); assert.equal((await call("/api/p/open", { token: t })).d.confirmed, true); assert.equal(await status(p), "done"); });
test("Không có mật khẩu cô thì không vào được; không có đường nào để cô tự bật quyền chụp", async () => { assert.equal((await call("/api/c/list")).s, 401); assert.equal((await teacher("confirm", { id: "x" })).s, 404); });
test("Điều khoản trên trang giống hệt Mục 4", async () => { const p = await parent("Chữ"), t = require("../server/terms.json"); assert.deepEqual(p.terms.paragraphs, t.guardian.paragraphs.map(x => x.replace("[tên cô, số liên hệ]", "Cô Thử, 0900000000"))); assert.equal(p.terms.choices[0].text, "Tôi là cha, mẹ hoặc người giám hộ của em Chữ."); });
test("Ảnh quá hạn không xem được", async () => { const p = await full("Quá hạn"); await hb(p); await shoot(p); await db.query("UPDATE evidence_images SET expires_at=now()-interval '1 second' WHERE student_id=$1", [p.id]); assert.equal(await images(p), 0); });
test("Dò mã nhiều lần bị chặn", async () => { let last; for (let i = 0; i < 12; i++) last = await call("/api/s/redeem", { code: "ZZZZZZZ" + "23456789ABCD"[i] }, { "x-forwarded-for": "9.9.9.9" }); assert.equal(last.s, 429); });
