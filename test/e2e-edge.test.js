// Tab trống của Edge là một trang web thật (ntp.msn.com). Máy thử không có Edge nên bài này GIẢ DẠNG Edge bằng user agent trên Chrome thật:
// chỉ chứng minh phần xử lý tab trống, không thay cho thử trên Edge thật.
const { test, before, after } = require("node:test"), assert = require("node:assert"), eq = assert.equal, E2E = require("./e2e-lib"), A = "aaa-bbbb-ccc", NTP = "https://ntp.msn.com/edge/ntp?locale=vi"; let T, L, t, p;
const many = async type => (await L.db.query("SELECT count(*)::int n FROM focus_events WHERE type=$1", [type])).rows[0].n, make = url => T.bg(u => chrome.tabs.create({ url: u }).then(() => 1), url), has = async s => (await T.urls()).some(u => u.includes(s));
before(async () => {
  T = await E2E(); L = T.L; t = await L.account(L.ADMIN); await t.c("class", { name: "Toán 6A", meet_code: A }); await t.c("session", { code: A, action: "start" }); await T.open(["--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36 Edg/140.0.0.0"]); p = T.ctx.pages()[0];
  await p.goto((await t.c("class-link", { code: A })).d.url); await p.locator("#ok").waitFor(); for (const x of await p.locator("input[type=checkbox]").all()) await x.check(); await p.locator("#ok").click(); await p.waitForURL(/meet\.google/); await T.wait("đang học", async () => (await T.bar(p))?.phase === "rec", 40000); await t.c("focus", { code: A, action: "on" }); await T.wait("tập trung", async () => (await T.view())?.state === "ACTIVE", 30000);
});
after(async () => { await T.end(); console.log("XONG"); });
test("Mở tab mới trên Edge: tính là tab trống, đóng lại và đưa về Meet, không báo nhầm là vào trang bị chặn", async () => { await make(NTP); await T.wait("ghi nhận tab mới", async () => await many("NEW_TAB_DETECTED") === 1, 14000); await T.wait("đã đóng", async () => !await has("ntp.msn.com")); await T.wait("về Meet", async () => (await T.active()).url.startsWith("https://meet.google.com/")); eq(await many("WEBSITE_BLOCKED"), 0); });
test("Cô cho mở tab mới: tab trống của Edge mở bình thường, còn trang msn.com vẫn bị chặn", async () => {
  await t.c("focus-cfg", { code: A, cfg: { newTabs: false } }); await T.wait("nhận cài đặt", () => T.bg(() => Focus.state().cfg.newTabs === false), 14000); await make(NTP); await L.sleep(2500); eq(await has("ntp.msn.com/edge/ntp"), true); eq(await T.page(/ntp\.msn\.com/).title(), "ntp.msn.com"); await make("https://www.msn.com/vi-vn"); await T.wait("msn.com bị chặn", () => has("page.html#blocked=www.msn.com"));
});
