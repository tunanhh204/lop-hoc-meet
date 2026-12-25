// Diễn tập đúng lần deploy lên 3.0: máy chủ 2.4 (lấy từ git, đúng bản đang chạy thật) tạo dữ liệu của một lớp 14 em,
// rồi chạy 3.0 trên CÙNG database, rồi quay lại 2.4, rồi lên lại 3.0. Không bước nào được mất dữ liệu.
const { test, before, after } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), os = require("os"), { execSync } = require("child_process"), lib = require("./lib"), eq = assert.equal;
const root = path.join(__dirname, ".."), old = fs.mkdtempSync(path.join(os.tmpdir(), "ban24-")), A = "aaa-bbbb-ccc", JPG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//2Q==", NAMES = Array.from({ length: 14 }, (_, i) => "Học sinh " + String(i + 1).padStart(2, "0"));
let L, t, P = [], cols, truoc; const sql = async (s, v) => (await L.db.query(s, v)).rows, names = async () => (await t.c("list?code=" + A)).d.students.map(s => s.name).sort();
// Dấu vân tay từng dòng dữ liệu cũ, chỉ tính các cột có từ trước
const print = async () => { const o = {}; for (const [tb, c] of Object.entries(cols)) o[tb] = (await sql(`SELECT md5(concat_ws('~', ${c.map(k => `"${k}"::text`).join(",")})) h FROM "${tb}" ORDER BY 1`)).map(r => r.h); return o; };
const same = async msg => { const n = await print(); for (const k in truoc) { const set = new Set(n[k]); assert.ok(truoc[k].every(h => set.has(h)), `${msg}: có dòng cũ trong bảng ${k} bị đổi hoặc mất`); eq(n[k].length, truoc[k].length + (k === "terms_versions" ? 1 : 0), `${msg}: bảng ${k} lệch số dòng`); } }; // chỉ thêm đúng một dòng: bản điều khoản mới
before(async () => { execSync(`git -C ${root} archive ceebe3d server | tar x -C ${old}`); fs.symlinkSync(path.join(root, "node_modules"), path.join(old, "node_modules")); L = await lib({ ROOT: old }); });
after(async () => { await L.end(); fs.rmSync(old, { recursive: true, force: true }); });

test("Bản 2.4 đang chạy: tạo lớp 14 em, có ảnh, có em rút chụp, buổi học đang mở dở", async () => {
  t = await L.account(L.ADMIN); eq((await t.c("class", { name: "Toán 6A", grade: "6A", subject: "Toán", meet_code: A })).s, 200); eq((await t.c("session", { code: A, action: "start" })).s, 200);
  for (const n of NAMES) P.push(await L.student(t, A, n, undefined, { ext: null })); for (const p of P) eq((await p.s("hb", { code: A, meet: "hidden", away: 40, sharing: true })).s, 200);
  for (const p of P.slice(0, 3)) { const a = await p.s("permit", { code: A }); eq(a.s, 200); eq((await p.s("shot", { permit: a.d.permit, img: JPG, away: 40 })).s, 200); } eq((await P[5].s("withdraw", { purposes: ["capture"] })).s, 200);
  eq((await sql("SELECT to_regclass('focus_events') r"))[0].r, null); // đúng là database chưa có gì của 3.0
  cols = {}; for (const r of await sql("SELECT table_name t, column_name c FROM information_schema.columns WHERE table_schema='public' ORDER BY 1, ordinal_position")) (cols[r.t] ||= []).push(r.c); assert.ok(Object.keys(cols).length >= 10); await L.stop("SIGTERM"); truoc = await print(); eq(truoc.students.length, 14); eq(truoc.evidence_images.length, 3);
});
test("Lên 3.0 trên cùng database: từng dòng dữ liệu cũ còn nguyên, cô không phải đăng nhập lại, buổi đang mở vẫn mở", async () => {
  await L.start(root); await same("Sau khi lên 3.0"); const c = (await t.c("classes")).d.classes; eq(c.length, 1); eq(c[0].name, "Toán 6A"); assert.deepEqual(await names(), NAMES); eq((await sql("SELECT count(*)::int n FROM class_students WHERE code=$1", [A]))[0].n, 14); assert.ok((await t.c("session?code=" + A)).d.session);
  eq((await t.c("images?id=" + P[0].id)).d.images.length, 1); eq((await sql("SELECT owner_id FROM classes"))[0].owner_id, null); const x = await fetch(L.base + "/api/c/export", { headers: { cookie: t.cookie } }); eq(x.status, 200); assert.match(await x.text(), /"intact":\s*true|toàn vẹn|"ok":\s*true/i);
});
test("Em mở lại link, tích một lần: vẫn là em cũ, không sinh thêm học sinh; dùng được tính năng mới ngay trong buổi đang mở", async () => {
  eq((await P[0].s("state", { code: A })).d.ready, false); eq((await P[0].s("hb", { code: A, meet: "visible", away: 0, sharing: true })).s, 403); // điều khoản đổi: chưa tích lại thì không ghi nhận
  const id = P[0].id, q = await L.student(t, A, NAMES[0], undefined, { tok: P[0].tok }); eq(q.id, id); eq((await sql("SELECT count(*)::int n FROM students"))[0].n, 14); await q.hb(); eq((await t.c("focus", { code: A, action: "on" })).s, 200); await q.hb(); await q.hb(); eq(q.state, "ACTIVE"); P[0] = q;
  const z = await L.student(t, A, NAMES[1], undefined, { tok: P[1].tok, ext: null }); eq(z.id, P[1].id); eq((await z.hb()).s, 200); P[1] = z; // em còn dùng tiện ích 2.4 vẫn học được
});
test("Quay lại 2.4 trên database đã nâng cấp: chạy bình thường, không phải gỡ gì", async () => {
  await L.stop("SIGTERM"); await L.start(old); assert.deepEqual(await names(), NAMES); eq((await t.c("classes")).d.classes.length, 1); eq((await t.c("session", { code: A, action: "end" })).s, 200); eq((await t.c("session", { code: A, action: "start" })).s, 200);
  const r = await L.call("/api/s/terms", {}), k = P[0].k, e = await L.call("/api/s/enroll", { c: A, k, contentId: r.d.contentId, choices: { study: true, capture: true } }, { Authorization: "Bearer " + P[0].tok }); eq(e.s, 200); eq((await L.call("/api/s/hb", { code: A, meet: "visible", away: 0, sharing: true }, { Authorization: "Bearer " + e.d.token })).s, 200); P[0].tok = e.d.token;
  eq((await sql("SELECT count(*)::int n FROM students"))[0].n, 14); const m = await L.call("/api/s/enroll", { c: A, k, contentId: r.d.contentId, choices: { study: true, capture: true } }, { "x-forwarded-for": "7.7.7.7" }); eq(m.s, 200); await L.call("/api/s/name", { name: "Em vào lúc lùi bản" }, { Authorization: "Bearer " + m.d.token });
  eq((await t.c("remove", { id: P[13].id })).s, 200); eq((await t.c("class", { name: "Lớp tạm", meet_code: "ddd-eeee-fff" })).s, 200); const tam = (await t.c("classes")).d.classes.find(x => x.name === "Lớp tạm"); eq((await t.c("class-remove", { id: tam.id })).s, 200);
});
test("Lên lại 3.0: em mới vào lúc lùi bản vẫn đúng lớp, em đã xoá không hiện lại", async () => {
  await L.stop("SIGTERM"); await L.start(root); const n = await names(); assert.ok(n.includes("Em vào lúc lùi bản")); assert.ok(!n.includes(NAMES[13])); eq(n.length, 14); eq((await t.c("focus", { code: A, action: "on" })).s, 200);
});
test("Gỡ hẳn phần mới bằng 003_meet_focus.down.sql: dữ liệu cũ còn đủ, bản 2.4 chạy tiếp", async () => {
  await L.stop("SIGTERM"); const b = await print(); await L.db.query(fs.readFileSync(path.join(root, "server/migrations/003_meet_focus.down.sql"), "utf8")); assert.deepEqual(await print(), b); eq((await sql("SELECT to_regclass('extension_devices') r"))[0].r, null); await L.start(old); eq((await names()).length, 14);
});
