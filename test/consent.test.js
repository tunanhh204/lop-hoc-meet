// Chạy: TEST_DATABASE_URL=postgres://... npm test   (dùng database TRỐNG chỉ để thử, bài thử tạo và sửa dữ liệu)
// Mô hình 2.4: chỉ cần HỌC SINH đồng ý (đã bỏ luồng phụ huynh và bước cô duyệt).
const { test, before, after } = require("node:test"), assert = require("node:assert"), { spawn } = require("node:child_process"), net = require("node:net"), path = require("node:path");
const { Pool } = require("pg"), crypto = require("node:crypto");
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
const full = (name, sc = true) => student(name, true, sc);          // em đồng ý đầy đủ: sẵn sàng ngay, không cần duyệt
const hb = (p, o = {}) => stu("hb", { code: CODE, meet: "hidden", away: 40, sharing: true, ...o }, p.tok);
const permit = p => stu("permit", { code: CODE }, p.tok);
const shoot = async p => { const a = await permit(p); return a.s === 200 ? stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok) : a; };
const sWithdraw = (p, purposes) => stu("withdraw", { purposes }, p.tok);
const images = async p => (await teacher("images?id=" + p.id)).d.images.length;
const status = async p => (await teacher("list")).d.students.find(s => s.id === p.id).status;
// Dòng do phụ huynh hoặc cô ghi ở bản trước 2.4 vẫn nằm trong sổ. Ghi thẳng vào sổ, đúng chuỗi băm, để thử dữ liệu cũ.
async function old(p, actor, choices) {
  const mac = s => crypto.createHmac("sha256", "bi-mat-chi-de-thu-nghiem").update(s).digest("hex"), rq = (await db.query("SELECT * FROM consent_requests WHERE student_id=$1 ORDER BY seq DESC LIMIT 1", [p.id])).rows[0], cid = (await T()).contentId;
  for (const [purpose, decision] of Object.entries(choices)) {
    const l = (await db.query("SELECT id,hash FROM consent_records ORDER BY id DESC LIMIT 1")).rows[0], id = Number(l.id) + 1, at = new Date();
    const hash = mac(l.hash + JSON.stringify([String(id), rq.id, p.id, null, purpose, decision, actor, "parent_link", rq.terms_version, cid, at.toISOString()]));
    await db.query("INSERT INTO consent_records VALUES($1,$2,$3,NULL,$4,$5,$6,$7,$8,$9,$10,$11,$12)", [id, rq.id, p.id, purpose, decision, actor, "parent_link", rq.terms_version, cid, at, l.hash, hash]);
  }
}
const deny = async (p, why) => { const r = await shoot(p); assert.equal(r.s, 403); if (why) assert.match(r.d.error, why); assert.equal(await images(p), 0); };

test("1. Học sinh đồng ý đủ: sẵn sàng và chụp được ngay (không cần duyệt)", async () => { const p = await full("Một"); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200); assert.equal(await images(p), 1); });
test("2. Học sinh không đồng ý học: không ghi nhận, không chụp", async () => { const p = await student("Hai", false, false); assert.equal(await status(p), "declined"); assert.equal((await hb(p)).s, 403); await deny(p); });
test("3. Đồng ý học nhưng không đồng ý chụp", async () => { const p = await full("Ba", false); assert.equal(await status(p), "no_capture"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /Học sinh không đồng ý/); });
test("4. Vào lại link nhiều lần vẫn một học sinh; máy cũ hết quyền", async () => { const p = await student("Bốn"), n = (await teacher("list")).d.students.length; const t2 = await enroll(true, true, p.tok); assert.equal((await teacher("list")).d.students.length, n); assert.equal((await stu("state", {}, p.tok)).s, 401); assert.equal((await stu("state", {}, t2)).d.name, "Bốn"); });
test("4b. Link lớp giả bị từ chối", async () => { assert.equal((await call("/api/s/enroll", { c: CODE, k: "0".repeat(20), choices: { study: true, capture: true } }, { "x-forwarded-for": "8.8.8.8" })).s, 403); });
test("5. Học sinh rút tất cả", async () => { const p = await full("Năm"); await hb(p); await shoot(p); assert.equal((await sWithdraw(p, ["study"])).s, 200); assert.equal(await status(p), "withdrawn"); assert.equal((await hb(p)).s, 403); await deny(p); });
test("6. Học sinh rút mục chụp: xoá ảnh, khoá chụp, vẫn học", async () => { const p = await full("Sáu"); await hb(p); await shoot(p); const r = await sWithdraw(p, ["capture"]); assert.equal(r.d.deletedImages, 1); assert.equal(await status(p), "withdrawn"); const h = await hb(p); assert.equal(h.s, 200); assert.equal(h.d.capture, false); await deny(p, /rút lại/); });
test("7. Rút khi giấy phép chụp đã cấp: ảnh bị từ chối", async () => { const p = await full("Bảy"); await hb(p); const a = await permit(p); assert.equal(a.s, 200); await sWithdraw(p, ["capture"]); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); assert.equal(await images(p), 0); });
test("7b. Rút và gửi ảnh cùng lúc: không còn ảnh nào sót", async () => { for (let i = 0; i < 8; i++) { const p = await full("Bảy b" + i); await hb(p); const a = await permit(p); await Promise.all([stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok), sWithdraw(p, ["capture"])]); assert.equal(await images(p), 0); } });
test("8. Mất máy chủ: không có giấy phép, khởi động lại thì phải xin lại", async () => { const p = await full("Tám"); await hb(p); const a = await permit(p); srv.kill(); await new Promise(r => srv.on("exit", r)); await assert.rejects(permit(p)); await startServer(); assert.equal((await stu("shot", { permit: a.d.permit, img: JPG, away: 40 }, p.tok)).s, 403); await deny(p, /Phiên chia sẻ/); await hb(p); assert.equal((await shoot(p)).s, 200); });
test("9. Mất database: không chụp, lớp vẫn chạy, có lại thì chạy tiếp", async () => { const p = await full("Chín"); await hb(p); up = false; socks.forEach(s => s.destroy()); assert.equal((await permit(p)).s, 503); assert.equal((await fetch(base() + "/teacher")).status, 200); up = true; await hb(p); assert.equal((await shoot(p)).s, 200); });
test("10. Một em không đồng ý, em khác vẫn chụp được", async () => { const a = await full("Mười A", false), b = await full("Mười B"); await hb(a); await hb(b); await deny(a); assert.equal((await shoot(b)).s, 200); });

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
// Bản 2.x không trả khoá khôi phục về trang nên trang tự tạo khoá, gửi kèm trong choices. Cài bản mới xong, trang dùng khoá đó để nối lại em.
const recs = async id => (await db.query("SELECT count(*)::int n FROM consent_records WHERE student_id=$1", [id])).rows[0].n, restore = async (keep, o = {}) => call("/api/s/restore", { c: CODE, k: await KS(), keep, ...o }, { "x-forwarded-for": "10.7.0." + ip++ });
async function viaOld(name, more = {}) { const keep = crypto.randomBytes(24).toString("hex"), r = await call("/api/s/enroll", { c: CODE, k: await KS(), contentId: (await T()).contentId, choices: { study: true, capture: true, focus: true, keep, ...more } }, { "x-forwarded-for": "10.7.1." + ip++ }); assert.equal(r.s, 200); assert.equal(r.d.keep, keep); await stu("name", { name }, r.d.token); return { keep, tok: r.d.token, id: (await teacher("list")).d.students.find(s => s.name === name).id }; }
test("Thay bản 2.x bằng bản mới: tích một lần, nối lại đúng em cũ, không ghi thêm lần đồng ý nào", async () => {
  const p = await viaOld("Nối Lại"), n = await recs(p.id), all = (await teacher("list")).d.students.length, a = await restore(p.keep); assert.equal(a.s, 200); assert.match(a.d.keep, /^[0-9a-f]{48}$/); assert.notEqual(a.d.keep, p.keep);
  assert.equal((await stu("state", {}, p.tok)).s, 401); const s = (await stu("state", {}, a.d.token)).d; assert.equal(s.ready, true); assert.equal(s.name, "Nối Lại"); assert.equal(await recs(p.id), n); assert.equal((await teacher("list")).d.students.length, all);
  assert.equal((await restore(p.keep)).s, 404); const q = { tok: a.d.token, id: p.id }; await hb(q); assert.equal((await shoot(q)).s, 200); assert.match((await teacher("export")).d, /toàn vẹn: đạt/); // khoá dùng một lần
});
test("Nối lại giữ nguyên mục em đã từ chối; khoá sai kiểu trong choices thì máy chủ tự tạo khoá", async () => {
  const p = await viaOld("Nối Không Chụp", { capture: false }), a = await restore(p.keep); assert.equal(a.s, 200); const s = (await stu("state", {}, a.d.token)).d; assert.equal(s.ready, true); assert.equal(s.allowed.capture, false); assert.equal(s.allowed.focus, true);
  const r = await call("/api/s/enroll", { c: CODE, k: await KS(), contentId: (await T()).contentId, choices: { study: true, keep: "abc" } }, { "x-forwarded-for": "10.7.2.1" }); assert.match(r.d.keep, /^[0-9a-f]{48}$/);
});
test("Không nối lại khi: link sai, khoá sai, em đã rút đồng ý, hết hạn, hoặc cô đã xoá em. Phải đồng ý lại từ đầu", async () => {
  const a = await viaOld("Nối A"); assert.equal((await restore(a.keep, { k: "0".repeat(20) })).s, 403); for (const bad of [undefined, "", "abc", "f".repeat(48), a.keep.toUpperCase() + "0", { $ne: "" }]) assert.equal((await restore(bad)).s, 404);
  await stu("withdraw", { purposes: ["study"] }, a.tok); const x = await restore(a.keep); assert.equal(x.s, 409); assert.match(x.d.error, /đồng ý lại/); const n = await recs(a.id); assert.equal((await restore(a.keep)).s, 409); assert.equal(await recs(a.id), n);
  const b = await viaOld("Nối B"); await db.query("UPDATE consent_requests SET valid_until=now()-interval '1 day' WHERE student_id=$1", [b.id]); assert.equal((await restore(b.keep)).s, 409);
  const c = await viaOld("Nối C"); await teacher("remove", { id: c.id }); assert.equal((await restore(c.keep)).s, 404);
});
test("Hết hạn hiệu lực hoặc đổi điều khoản: ngừng chụp", async () => { const p = await full("Hạn"); await hb(p); await db.query("UPDATE consent_requests SET valid_until=now()-interval '1 day' WHERE student_id=$1", [p.id]); assert.equal(await status(p), "expired"); await deny(p); });
test("Rút rồi vào lại link: sẵn sàng lại ngay (không cần duyệt)", async () => { const p = await full("Lại"); await sWithdraw(p, ["study"]); p.tok = await enroll(true, true, p.tok); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200); });
test("Bằng chứng chỉ ghi hành động của học sinh (đã bỏ phụ huynh)", async () => { const p = await full("Ghi"); const h = (await teacher("history?id=" + p.id)).d.records; assert.deepEqual([...new Set(h.map(x => x.actor))], ["student"]); });
test("Dữ liệu cũ: đã rút lại ở bản trước thì em mở link, tích lại là sẵn sàng ngay", async () => {
  const p = await full("Cũ B"); await old(p, "teacher_attest", { study: "granted", capture: "granted" }); await old(p, "teacher_for_guardian", { study: "withdrawn", capture: "withdrawn" });
  assert.equal(await status(p), "withdrawn"); assert.equal((await stu("state", {}, p.tok)).d.ready, false);
  p.tok = await enroll(true, true, p.tok); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200);
});
test("Dữ liệu cũ: em cô đã duyệt thì chạy tiếp bình thường, sổ bằng chứng vẫn toàn vẹn", async () => {
  const p = await full("Cũ C"); await old(p, "teacher_attest", { study: "granted", capture: "granted" }); assert.equal(await status(p), "done"); await hb(p); assert.equal((await shoot(p)).s, 200); assert.match((await teacher("export")).d, /toàn vẹn: đạt/);
});
test("Xoá học sinh: mất quyền, xoá ảnh, giữ bằng chứng", async () => { const p = await full("Xoá"); await hb(p); await shoot(p); await teacher("remove", { id: p.id }); assert.equal((await permit(p)).s, 401); assert.equal(await images(p), 0); assert.ok((await teacher("history?id=" + p.id)).d.records.length); });
test("Luồng phụ huynh đã gỡ hẳn; không có đường nào để cô tự bật quyền chụp", async () => {
  assert.equal((await call("/api/c/list")).s, 401);
  for (const p of ["attest", "parent-link", "withdraw", "confirm"]) assert.equal((await teacher(p, { id: "x", ids: ["x"], confirm: true })).s, 404);
  for (const p of ["open", "confirm", "withdraw"]) assert.equal((await call("/api/p/" + p, { token: "0".repeat(64) })).s, 404);
});
test("Đăng nhập: sai tài khoản, sai mật khẩu, cookie giả, sai nhiều lần", async () => {
  const L = (user, pass, ip) => call("/api/login", { user, pass }, { "x-forwarded-for": ip });
  assert.equal((await L("aiđó", KEY, "7.0.0.1")).s, 401); assert.equal((await L("cogiao", "sai", "7.0.0.1")).s, 401); assert.equal((await L("cogiao", KEY, "7.0.0.1")).s, 200);
  const ck = async remember => (await fetch(base() + "/api/login", { method: "POST", body: JSON.stringify({ user: "cogiao", pass: KEY, remember }) })).headers.get("set-cookie"); assert.match(await ck(true), /Max-Age=2592000/); assert.doesNotMatch(await ck(false), /Max-Age/); assert.match(await ck(false), /HttpOnly; SameSite=Strict/);
  const [id, n, sig] = cookie.slice(3).split("."); for (const c of [`lh=${id}.${+n + 1000}.${sig}`, `lh=${id}.${n}.${"0".repeat(64)}`, `lh=1.${n}.${sig}`, `lh=${id}.1.${sig}`]) assert.equal((await call("/api/c/list", null, { cookie: c })).s, 401);
  assert.equal((await call("/api/t/remind?code=" + CODE, { id: "all" })).s, 401);
  for (let i = 0; i < 10; i++) await L("cogiao", "sai", "7.0.0.2"); assert.equal((await L("cogiao", KEY, "7.0.0.2")).s, 429);
});
test("Điều khoản học sinh trên trang đúng bằng terms.json, đã điền người phụ trách; ba mục đồng ý tách riêng", async () => { const t = require("../server/terms.json"); assert.deepEqual((await T()).paragraphs, t.student.paragraphs.map(p => p.replace("[tên cô, số liên hệ]", "Cô Thử, 0900000000"))); assert.deepEqual((await T()).choices.map(c => c.id), ["study", "capture", "focus"]); });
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
