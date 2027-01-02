// Hàm thuần: so phiên bản, website cho phép, máy trạng thái. Không cần database. Chạy: npm run test:unit
const { test } = require("node:test"), assert = require("node:assert"), { cmp, valid, check } = require("../server/version"), Sites = require("../extension/sites"), { want, cleanCfg } = require("../server/focus-state");

test("So phiên bản theo từng số", () => { for (const [a, b, r] of [["1.10.0", "1.9.0", 1], ["1.2.1", "1.2.0", 1], ["2.0.0", "1.9.9", 1], ["1.2", "1.2.0", 0], ["3.0.0", "3.0.0.1", -1], ["1.9.0", "1.10.0", -1]]) assert.equal(cmp(a, b), r, a + " so với " + b); for (const v of ["", "3", "3.x", "1.2.3.4.5", "-1.0", "3.0.0-beta", null, 3]) assert.equal(valid(v), v === "3", String(v)); });
test("Đánh giá phiên bản theo chính sách", () => {
  const e = (version, o) => ({ version, id: "a".repeat(32), installType: "normal", ...o }), P = o => ({ version: "3.1.0", ...o }), is = (x, p, status, block) => { const r = check(x, p); assert.equal(r.status, status); assert.equal(r.block, block, status); };
  is(e("3.0.0"), null, "UP_TO_DATE", false); is(e("3.1.0"), P(), "UP_TO_DATE", false); is(e("3.0.0"), P(), "UPDATE_AVAILABLE", false); is(e("3.0.0"), P({ minimum_version: "3.0.0" }), "UPDATE_AVAILABLE", false); is(e("2.9.9"), P({ minimum_version: "3.0.0" }), "UPDATE_REQUIRED", true); is(e("3.0.0"), P({ force_update: true }), "UPDATE_REQUIRED", true);
  is(e("3.0.0"), P({ exact_required: true, required_version: "3.0.5" }), "VERSION_MISMATCH", true); is(e("3.1.0"), P({ exact_required: true, required_version: "3.0.5" }), "VERSION_MISMATCH", true); is(e("3.0.5"), P({ exact_required: true, required_version: "3.0.5" }), "UPDATE_AVAILABLE", false);
  is(e("4.0.0"), P({ minimum_version: "3.0.0" }), "UP_TO_DATE", false); assert.equal(check(e("4.0.0"), P()).newer, true); is(e("3.1.0"), P({ extension_id: "b".repeat(32) }), "INVALID_EXTENSION_ID", true); is(e("3.1.0", { installType: "development" }), P({ extension_id: "b".repeat(32) }), "UP_TO_DATE", false);
  is(null, P(), "NOT_DETECTED", true); is(e(""), P(), "UNKNOWN_VERSION", false); is(e("bậy"), P({ minimum_version: "3.0.0" }), "UNKNOWN_VERSION", true); is(e("3.0.10"), P({ version: "3.0.9" }), "UP_TO_DATE", false);
});
test("Địa chỉ cô nhập: chuẩn hoá, bỏ thứ không phải trang web", () => {
  for (const [a, b] of [["https://www.Quizizz.com/", "quizizz.com"], ["olm.vn", "olm.vn"], ["http://azota.vn:443/de-thi", "azota.vn/de-thi"], ["docs.google.com/forms/d/e/AbC/viewform", "docs.google.com/forms/d/e/AbC/viewform"], ["  shub.edu.vn ", "shub.edu.vn"]]) assert.equal(Sites.clean(a), b);
  for (const x of ["", "com.vn", "vn", "com", "http://a b", "chrome://settings", "javascript:alert(1)", "localhost:3000", "127.0.0.1", "data:text/html,x", "file:///etc", "https://user:pass@olm.vn", "a".repeat(600)]) assert.equal(Sites.clean(x), null, x);
});
test("Trang được phép: tên miền con, đường dẫn, hạn giờ, không bị lừa bởi tên gần giống", () => {
  const list = [{ p: ["quizizz.com"] }, { p: ["docs.google.com/forms/"], x: 2000 }], ok = (u, now = 1000, extra) => Sites.allowed(u, list, now, extra);
  for (const u of ["https://quizizz.com/a", "https://m.quizizz.com", "https://docs.google.com/forms/d/x", "https://meet.google.com/abc", "https://accounts.google.com/signin", "https://www.google.com/url?q=x"]) assert.equal(ok(u), true, u);
  for (const u of ["https://evil-quizizz.com", "https://quizizz.com.evil.vn", "https://docs.google.com/document/d/x", "https://www.google.com/search?q=game", "https://youtube.com", "chrome://newtab/", "không phải link"]) assert.equal(ok(u), false, u);
  assert.equal(ok("https://docs.google.com/forms/d/x", 3000), false); assert.equal(ok("https://lop.example/join", 1000, ["lop.example"]), true);
});
test("Luật chặn của Chrome: chỉ trang chính, chừa tab có sẵn", () => { const r = Sites.rules([{ p: ["quizizz.com", "docs.google.com/forms/"] }, { p: ["cu.vn"], x: 1 }], [7, 9], 1000, ["lop.example"]); assert.deepEqual(r[0].condition.resourceTypes, ["main_frame"]); assert.deepEqual(r[0].condition.excludedTabIds, [7, 9]); for (const h of ["meet.google.com", "accounts.google.com", "quizizz.com", "lop.example"]) assert.ok(r[0].condition.excludedRequestDomains.includes(h), h); assert.ok(!r[0].condition.excludedRequestDomains.includes("cu.vn")); assert.ok(r.slice(1).every(x => x.action.type === "allow" && x.condition.urlFilter.startsWith("||"))); assert.ok(!("excludedTabIds" in Sites.rules([])[0].condition)); });
test("Máy trạng thái chế độ tập trung", () => {
  const S = o => ({ focus: "ON", breakUntil: 0, endsAt: 1e6, ...o }), w = (ses, m = {}, consent = true, now = 1000) => want({ now, ses, m, consent }).state;
  assert.equal(w(null), "ENDED"); assert.equal(w(S(), {}, true, 1e6), "EXPIRED"); assert.equal(w(S()), "ACTIVE"); assert.equal(w(S(), {}, false), "WAITING_CONSENT"); assert.equal(w(S({ focus: "PAUSED" })), "PAUSED"); assert.equal(w(S({ focus: "OFF" })), "INACTIVE");
  assert.equal(w(S({ focus: "OFF" }), { mode: "ON" }), "ACTIVE"); assert.equal(w(S(), { mode: "OFF" }), "INACTIVE"); assert.equal(w(S({ focus: "PAUSED" }), { mode: "ON" }), "PAUSED"); assert.equal(w(S({ breakUntil: 5000 })), "BREAK"); assert.equal(w(S(), { breakUntil: 5000 }), "BREAK"); assert.equal(w(S({ breakUntil: 900 })), "ACTIVE");
  assert.equal(w(S({ breakUntil: 5000 }), { exitAt: 1 }), "EMERGENCY_EXIT"); assert.equal(w(S(), { leftAt: 1 }), "INACTIVE"); assert.equal(w(S(), { exitAt: 1 }, true, 2e6), "EXPIRED");
});
test("Cài đặt cô gửi: chỉ nhận mục có thật, số nằm trong khoảng", () => { const c = cleanCfg({ minutes: 9999, grace: -5, maxWarn: "4", tabs: "có", full: true, la: 1 }); assert.equal(c.minutes, 240); assert.equal(c.grace, 3); assert.equal(c.maxWarn, 4); assert.equal(c.tabs, false); assert.equal(c.full, true); assert.ok(!("la" in c)); assert.equal(cleanCfg(null).auto, false); });
test("Gói zip đúng bằng thư mục extension/ và ghi đúng phiên bản", () => { const fs = require("fs"), path = require("path"), { zip, info } = require("../scripts/dong-goi")(); assert.ok(fs.readFileSync(path.join(__dirname, "../server/tien-ich.zip")).equals(zip), "Chạy npm run build để đóng gói lại"); assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, "../server/tien-ich.json"))).version, info.version); });
test("Gói zip kéo thả được: manifest.json nằm ngay ở gốc, mã nhận dạng tính từ khoá trong manifest", () => {
  const fs = require("fs"), path = require("path"), { zip, info } = require("../scripts/dong-goi")(), names = []; let i = 0; while (zip.readUInt32LE(i) === 0x04034b50) { const n = zip.readUInt16LE(i + 26); names.push(zip.toString("utf8", i + 30, i + 30 + n)); i += 30 + n + zip.readUInt32LE(i + 18); }
  assert.ok(names.includes("manifest.json")); assert.ok(!names.some(n => n.startsWith("tien-ich-lop-hoc-meet/"))); assert.deepEqual(names, fs.readdirSync(path.join(__dirname, "../extension")).sort());
  // Đổi mã này là mọi máy phải cài lại từ đầu và mất nối với em cũ: chỉ sửa khi thật sự có ý định.
  assert.equal(info.id, "ffajloiaphoedjpggdjddckcogchlddc"); assert.equal(JSON.parse(fs.readFileSync(path.join(__dirname, "../server/tien-ich.json"))).id, info.id);
});
test("Phiên bản trình duyệt tối thiểu ở trang vào lớp khớp với manifest", () => { const fs = require("fs"), path = require("path"); assert.equal(/const OLDEST = (\d+)/.exec(fs.readFileSync(path.join(__dirname, "../server/ui.js"), "utf8"))[1], JSON.parse(fs.readFileSync(path.join(__dirname, "../extension/manifest.json"))).minimum_chrome_version); });
test("Câu trả lời của AI: đọc được nhiều kiểu viết, bỏ phần nghĩ thầm, không chép lời lặp, không lẫn dấu riêng của phần mềm", () => {
  const AI = require("../server/exam-ai"), v = (s, n) => AI.parse(s, n).steps.map(x => x && x.v), R = String.raw;
  assert.deepEqual(v("Ý 1 | ĐỦ | có\nÝ 2 | MỘT PHẦN | thiếu đơn vị\nÝ 3 | SAI | nhầm dấu\nÝ 4 | THIẾU | không thấy", 4), ["du", "phan", "sai", "thieu"]); assert.deepEqual(v("| **Ý 1** | Đủ | có |\n- Ý 2 (0,5 điểm): sai – em ghi 12\n3. thiếu: không thấy\nÝ 9 | ĐỦ | thừa", 4), ["du", "sai", "thieu", null]); assert.deepEqual(v("<think>Ý 1 | SAI | thử</think>Ý 1 | ĐÚNG | có", 1), ["du"]); assert.deepEqual(v("Xin chào cô", 2), [null, null]);
  const o = AI.parse(R`Ý 1 | SAI | em ghi \(5+3=9\), đúng là $8$
NHẬN XÉT | Em nhầm $\frac{14}{40}\cdot 100\%=35\%$.
Em xem lại nhé.`, 1); assert.equal(o.steps[0].t, "em ghi $5+3=9$, đúng là $8$"); assert.equal(o.note, "Em nhầm (14/40)·100%=35%. Em xem lại nhé.");
  assert.equal(AI.tidy("```\nBÀI LÀM:\na) \\(N = 40\\)\n```"), "a) $N = 40$"); assert.equal(AI.tidy("KHÔNG CÓ CHỮ."), ""); assert.equal(AI.tidy("x\n" + "= 5\n".repeat(50)).split("\n").length, 4); assert.ok(!AI.tidy("[[hinh:abc]] [[bang]]a[[/bang]]").includes("[[")); assert.equal(AI.flat("Cho [[hinh:ab12:300]] x<sup>2</sup>", 99), "Cho  [hình]  x^2");
});
