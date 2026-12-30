// Bài thi trực tuyến: đáp án không lộ, chấm điểm, quyền, hết giờ, mất mạng, chụp bài bằng điện thoại.
const test = require("node:test"), assert = require("node:assert"), H = require("./lib");
const PNG = "data:image/png;base64," + Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d49484452", "hex"), Buffer.alloc(120, 7)]).toString("base64"), JPG = "data:image/jpeg;base64," + Buffer.concat([Buffer.from("ffd8ffe0", "hex"), Buffer.alloc(300, 9)]).toString("base64");
const DE = { title: "Kiểm tra 15 phút", minutes: 15, settings: { sq: true, so: true, show: "all" }, content: { parts: [{ name: "PHẦN I" }, { name: "PHẦN II" }], ctxs: ["Đọc đoạn văn sau"], qs: [
  { id: "a1", type: "mc", part: 0, no: 1, text: "Tính $1+1$ [[hinh:abc123]]", opts: ["1", "2", "3", "4"], pts: 1 }, { id: "a2", type: "mc", part: 0, no: 2, text: "Chọn câu đúng", opts: ["Một", "Hai", "Cả A và B", "Không có đáp án"], pts: 1, ctx: 0 }, { id: "a3", type: "tf", part: 1, no: 1, text: "Xét", opts: ["w", "x", "y", "z"], pts: 1 }, { id: "a4", type: "short", part: 1, no: 2, text: "Số nào?", pts: 2 }, { id: "a5", type: "essay", part: 1, no: 3, text: "Nêu vai trò của rừng.", pts: 5 }] },
  answers: { a1: { a: "B", sol: "BIMAT vì 1+1=2, chọn B" }, a2: { a: "A" }, a3: { a: "ĐSĐS" }, a4: { a: "2,5" }, a5: { sol: "", rubric: [{ t: "Rừng điều hoà khí hậu, giữ nước ngầm.", p: 3 }, { t: "Rừng là nơi ở của nhiều loài động vật.", p: 2 }] } } };
const clone = o => JSON.parse(JSON.stringify(o));
test("bài thi", async t => {
  const h = await H({ EXAM_PHOTO_MB: "1" }), { db, call, sleep } = h, A = "abc-defg-hij", admin = await h.account(h.ADMIN), code = (await admin.api("users/invite", {})).d.code; let X, a, b, an, binh, chi;
  const lop = (await admin.c("class", { name: "Toán 6A", meet_code: A })).d.id, lop2 = (await admin.c("class", { name: "Toán 6B", meet_code: "xyz-abcd-efg" })).d.id; an = await h.student(admin, A, "An"); binh = await h.student(admin, A, "Bình"); chi = await h.student(admin, A, "Chi");
  let ip = 1; const hs = (p, path, o = {}) => call("/api/s/" + path, { c: A, k: p.k, keep: p.keep, x: X, ...o }, { "x-forwarded-for": "20.0.0." + (p.ip ||= ip++) });
  t.after(() => h.end());
  await t.test("lưu đề, làm sạch dữ liệu, tải hình lên", async () => {
    let r = await admin.c("exam-save", { class: lop, ...clone(DE) }); assert.equal(r.s, 200, JSON.stringify(r.d)); X = r.d.id; assert.deepEqual(r.d.need, ["abc123"]); r = await admin.c("exam-state", { x: X, act: "open" }); assert.equal(r.s, 409); assert.match(r.d.error, /hình/);
    assert.equal((await admin.c("exam-image", { x: X, i: "khac", data: PNG })).s, 400); assert.equal((await admin.c("exam-image", { x: X, i: "abc123", data: "data:text/html;base64,AAAA" })).s, 400); assert.equal((await admin.c("exam-image", { x: X, i: "abc123", data: PNG })).s, 200);
    r = await admin.c("exam?x=" + X); assert.equal(r.d.content.qs.length, 5); assert.equal(r.d.answers.a1.a, "B"); assert.equal((await admin.c("exam-save", { class: lop, title: "x", content: { qs: [{ id: "x y", type: "mc" }] } })).s, 400);
    r = await admin.c("exams?class=" + lop); assert.equal(r.d.exams[0].st, "draft"); assert.equal(r.d.size, 3); assert.equal(r.d.exams[0].total, 10);
  });
  await t.test("bài nháp thì học sinh chưa thấy", async () => { const r = await hs(an, "exam-list"); assert.equal(r.d.exams.length, 0); assert.equal((await hs(an, "exam-start")).s, 404); });
  await t.test("giao bài: có link, nút Làm bài hiện trên thanh ở Meet, học sinh đang học nhận lời nhắc", async () => {
    await admin.c("session", { code: A, action: "start" }); await an.hb(); const r = await admin.c("exam-state", { x: X, act: "open" }); assert.equal(r.s, 200, JSON.stringify(r.d)); assert.match(r.d.url, /\/thi\?c=abc-defg-hij&k=[0-9a-f]{20}&b=/); assert.equal(r.d.live, 1);
    const b1 = (await an.hb()).d, s = b1.focus.sites[0]; assert.equal(s.l, "Làm bài: Kiểm tra 15 phút"); assert.match(s.p[0], /\/thi\?c=abc-defg-hij/); assert.ok(b1.cmds.some(c => c.t === "remind" && /Cô vừa giao bài/.test(c.m)));
  });
  await t.test("học sinh vào làm: đề không kèm đáp án, xáo trộn ổn định", async () => {
    let r = await hs(an, "exam-list"); assert.equal(r.d.exams.length, 1); assert.equal(r.d.exams[0].mine, ""); r = await hs(an, "exam-open"); assert.equal(r.d.kinds.mc, 2); assert.ok(!JSON.stringify(r.d).includes("BIMAT"));
    r = await hs(an, "exam-start"); assert.equal(r.s, 200, JSON.stringify(r.d)); const raw = JSON.stringify(r.d); assert.ok(!raw.includes("BIMAT") && !raw.includes("điều hoà") && !/"(answers|rubric|sol)"/.test(raw)); a = r.d; assert.equal(a.paper.qs.length, 5); assert.ok(a.deadline > Date.now() + 14 * 6e4);
    assert.deepEqual(a.paper.qs.map(q => q.part).join(""), "00111"); const q2 = a.paper.qs.find(q => q.id === "a2"); assert.deepEqual(q2.opts.map(o => o[0]), ["A", "B", "C", "D"], "phương án 'Cả A và B' thì không đảo"); const r2 = await hs(an, "exam-start"); assert.deepEqual(r2.d.paper, a.paper); assert.equal(r2.d.a, a.a);
    const im = await fetch(h.base + "/api/s/exam-img?i=abc123&t=" + a.ticket); assert.equal(im.status, 200); assert.equal(im.headers.get("content-type"), "image/png"); assert.equal((await fetch(h.base + "/api/s/exam-img?i=abc123&t=" + a.a + ".00000000000000000000")).status, 403);
  });
  await t.test("tự lưu: tin cũ không đè tin mới, đáp án sai kiểu bị bỏ", async () => {
    let r = await hs(an, "exam-save", { a: a.a, rev: 2, ans: { a1: "B", a2: "Z", a3: "ĐS-S", a4: " 2.5 ", a5: { t: "Rừng điều hòa khí hậu và giữ nước ngầm." }, la: "x" }, away: { n: 1, sec: 9 } }); assert.equal(r.d.rev, 2); await hs(an, "exam-save", { a: a.a, rev: 1, ans: {} });
    const [x] = (await db.query("SELECT answers,away_n,away_sec FROM exam_attempts WHERE id=$1", [a.a])).rows; assert.deepEqual(x.answers, { a1: "B", a3: "ĐS-S", a4: "2.5", a5: { t: "Rừng điều hòa khí hậu và giữ nước ngầm." } }); assert.equal(x.away_n, 1); assert.equal((await hs(binh, "exam-save", { a: a.a, rev: 5, ans: {} })).s, 409);
  });
  await t.test("ảnh bài viết tay và mã QR cho điện thoại", async () => {
    let r = await hs(an, "exam-photo", { q: "a5", img: JPG }); assert.equal(r.s, 200, JSON.stringify(r.d)); assert.equal(r.d.photos.a5.length, 1); assert.equal((await hs(an, "exam-photo", { q: "a1", img: JPG })).s, 400); assert.equal((await hs(an, "exam-photo", { q: "a5", img: "data:image/svg+xml;base64,AAAA" })).s, 400);
    r = await hs(an, "exam-qr", { q: "a5", no: 5 }); const tk = r.d.url.split("#")[1]; assert.match(r.d.url, /\/thi-anh#[0-9a-f]{24}$/); r = await call("/api/s/exam-phone", { t: tk }); assert.equal(r.d.title, "Kiểm tra 15 phút"); r = await call("/api/s/exam-phone", { t: tk, img: JPG }); assert.equal(r.d.n, 2); assert.equal((await call("/api/s/exam-phone", { t: "0".repeat(24) })).s, 410);
    r = await hs(an, "exam-photos"); const id = r.d.photos.a5[1]; assert.equal((await fetch(h.base + `/api/s/exam-shot?i=${id}&t=${a.ticket}`)).status, 200); r = await hs(an, "exam-photo-remove", { id }); assert.equal(r.d.photos.a5.length, 1);
  });
  await t.test("nộp bài: chấm ngay phần trắc nghiệm, tự luận chờ cô, đáp án chưa hiện khi bài còn mở", async () => {
    let r = await hs(an, "exam-submit", { a: a.a, rev: 3, ans: { a1: "B", a2: "B", a3: "ĐSĐĐ", a4: "5/2", a5: { t: "Rừng điều hòa khí hậu và giữ nước ngầm." } } }); assert.equal(r.s, 200, JSON.stringify(r.d)); const k = r.d.result; assert.equal(k.obj, 3.5); assert.equal(k.objMax, 5); assert.equal(k.wait, 1); assert.ok(k.later && !k.key); assert.ok(!JSON.stringify(r.d).includes("BIMAT"));
    r = await hs(an, "exam-submit", { a: a.a, rev: 9, ans: { a1: "B", a2: "A" } }); assert.equal(r.d.result.obj, 3.5, "nộp rồi thì không sửa được nữa"); assert.equal((await hs(an, "exam-start")).s, 409); assert.equal((await an.hb()).d.focus.sites.length, 0, "nộp rồi thì nút Làm bài biến mất");
  });
  await t.test("cô xem kết quả, chốt điểm tự luận, sửa đáp án thì chấm lại và giữ điểm đã chốt", async () => {
    let r = await admin.c("exam-results?x=" + X); assert.equal(r.d.rows.length, 3); let x = r.d.rows.find(z => z.name === "An"); assert.equal(x.wait, 1); assert.equal(x.away_n, 1); assert.equal(r.d.stats.find(z => z.id === "a1").right, 1);
    r = await admin.c("exam-paper?a=" + x.id); assert.equal(r.d.name, "An"); assert.equal(r.d.marks.a5.p, null); assert.ok(r.d.marks.a5.sug >= 2 && r.d.marks.a5.sug <= 3.5, "điểm gợi ý " + r.d.marks.a5.sug); assert.ok(r.d.marks.a5.look); assert.equal(r.d.photos.a5.length, 1); assert.equal((await admin.c("exam-photo?p=" + r.d.photos.a5[0])).s, 200);
    r = await admin.c("exam-approve", { x: X }); assert.deepEqual(r.d, { n: 0, left: 1 }, "bài có ảnh thì không chốt hàng loạt"); r = await admin.c("exam-mark", { a: x.id, marks: { a5: { p: "3,5", note: "Thiếu ý 2" } } }); assert.equal(r.d.score, 7); assert.equal(r.d.done, true);
    const d = clone(DE); d.x = X; d.answers.a2.a = "B"; r = await admin.c("exam-save", d); assert.equal(r.d.regraded, 1); r = await admin.c("exam-results?x=" + X); assert.equal(r.d.rows.find(z => z.name === "An").score, 8); const e = clone(DE); e.x = X; e.content.qs.pop(); r = await admin.c("exam-save", e); assert.equal(r.s, 409); assert.equal(r.d.ask, 1);
  });
  await t.test("hết giờ: máy tự nộp bài đã lưu; mất mạng nộp trễ vẫn nhận và ghi rõ", async () => {
    b = (await hs(binh, "exam-start")).d; await hs(binh, "exam-save", { a: b.a, rev: 1, ans: { a1: "B" } }); const c = (await hs(chi, "exam-start")).d; await hs(chi, "exam-save", { a: c.a, rev: 1, ans: { a1: "A" } }); await db.query("UPDATE exam_attempts SET deadline=now()-interval '5 minutes' WHERE id=ANY($1)", [[b.a, c.a]]);
    let r = await hs(binh, "exam-save", { a: b.a, rev: 2, ans: { a1: "C" } }); assert.equal(r.d.over, 1); r = await admin.c("exam-results?x=" + X); const x = r.d.rows.find(z => z.name === "Bình"); assert.ok(x.auto); assert.equal(x.obj, 1);
    r = await hs(chi, "exam-submit", { a: c.a, rev: 2, ans: { a1: "B", a4: "2,5" } }); assert.equal(r.d.result.obj, 3); const y = (await admin.c("exam-results?x=" + X)).d.rows.find(z => z.name === "Chi"); assert.ok(y.late >= 290 && !y.auto); await db.query("UPDATE exam_attempts SET deadline=now()-interval '3 hours' WHERE id=$1", [b.a]); r = await hs(binh, "exam-submit", { a: b.a, rev: 9, ans: { a1: "B", a4: "2,5" } }); assert.equal(r.d.result.obj, 1, "quá 2 giờ thì giữ bài đã lưu");
  });
  await t.test("cho thêm giờ, cho làm lại", async () => {
    let r = await admin.c("exam-extra", { a: b.a, minutes: 10 }); assert.equal(r.s, 200, JSON.stringify(r.d)); r = await hs(binh, "exam-start"); assert.equal(r.d.a, b.a); assert.ok(r.d.deadline > Date.now() + 9 * 6e4); assert.equal(r.d.ans.a1, "B"); r = await admin.c("exam-redo", { a: b.a }); assert.equal(r.s, 200); assert.equal((await hs(binh, "exam-save", { a: b.a, rev: 20, ans: {} })).d.reload, 1); r = await hs(binh, "exam-start"); assert.notEqual(r.d.a, b.a); assert.deepEqual(r.d.ans, {}); b = r.d;
  });
  await t.test("đóng bài: em đang làm được nộp, đáp án hiện cho em xem", async () => {
    await hs(binh, "exam-save", { a: b.a, rev: 1, ans: { a5: { t: "Rừng là nơi ở của nhiều loài động vật, điều hoà khí hậu, giữ nước ngầm." } } }); let r = await admin.c("exam-state", { x: X, act: "close" }); assert.equal(r.s, 200); await db.query("UPDATE exam_attempts SET deadline=now()-interval '3 minutes' WHERE id=$1", [b.a]); r = await admin.c("exam-results?x=" + X); assert.ok(r.d.rows.find(z => z.name === "Bình").submitted_at);
    r = await hs(an, "exam-open"); assert.equal(r.d.exam.st, "closed"); assert.equal(r.d.result.key.a1.a, "B"); assert.ok(r.d.result.key.a1.sol.startsWith("BIMAT")); assert.equal(r.d.result.marks.a5.note, "Thiếu ý 2"); r = await admin.c("exam-approve", { x: X }); assert.equal(r.d.n, 1); r = await admin.c("exam-results?x=" + X); assert.equal(r.d.rows.find(z => z.name === "Bình").ess, 5);
  });
  await t.test("cô khác không xem, không sửa được; link sai chữ ký bị từ chối", async () => {
    const co2 = await h.account("co2@thu.vn", code); for (const [p, o] of [["exam?x=" + X], ["exam-results?x=" + X], ["exam-paper?a=" + a.a], ["exam-img?x=" + X + "&i=abc123"], ["exams?class=" + lop], ["exam-save", { x: X, title: "x", content: { qs: [] } }], ["exam-state", { x: X, act: "open" }], ["exam-delete", { x: X }], ["exam-mark", { a: a.a, marks: {} }], ["exam-copy", { x: X, class: lop }]]) assert.equal((await co2.c(p, o)).s, 403, p);
    assert.equal((await call("/api/c/exam?x=" + X)).s, 401); assert.equal((await hs({ ...an, k: "0".repeat(20) }, "exam-list")).s, 403); assert.equal((await hs({ ...an, keep: "0".repeat(48) }, "exam-list")).d.join, 1);
  });
  await t.test("sao chép sang lớp khác, xoá bài thì xoá hết dữ liệu kèm theo", async () => {
    let r = await admin.c("exam-copy", { x: X, class: lop2 }); assert.equal(r.d.name, "Toán 6B"); const [n] = (await db.query("SELECT (SELECT count(*)::int FROM exam_images WHERE exam_id=$1) i, (SELECT status FROM exams WHERE id=$1) s", [r.d.id])).rows; assert.deepEqual(n, { i: 1, s: "draft" }); assert.equal((await hs(an, "exam-open", { x: r.d.id })).s, 404);
    await admin.c("exam-delete", { x: X }); const [z] = (await db.query("SELECT (SELECT count(*)::int FROM exam_attempts WHERE exam_id=$1) a, (SELECT count(*)::int FROM exam_images WHERE exam_id=$1) i, (SELECT count(*)::int FROM exam_photos) p", [X])).rows; assert.deepEqual(z, { a: 0, i: 0, p: 0 });
  });
});
