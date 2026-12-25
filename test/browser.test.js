// Trang vào lớp và trang hướng dẫn trên từng trình duyệt. Trình duyệt được GIẢ DẠNG bằng user agent (máy thử chỉ có nhân Chromium):
// bài này kiểm trang chỉ đúng cách cài cho từng trình duyệt, KHÔNG chứng minh tiện ích chạy được trên trình duyệt đó. Chạy: npm run test:ui
const { test, before, after } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), lib = require("./lib"), eq = assert.equal, A = "aaa-bbbb-ccc", { chromium } = require(process.env.PLAYWRIGHT || "/opt/npm-tools/node_modules/playwright");
const WIN = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) ", MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ", CR = "Chrome/140.0.0.0 Safari/537.36", UA = {
  chrome: WIN + CR, coccoc: WIN + "coc_coc_browser/136.0.180 " + CR, edge: WIN + CR + " Edg/140.0.0.0", opera: WIN + CR + " OPR/124.0.0.0", cu: WIN + "Chrome/109.0.0.0 Safari/537.36", edgecu: WIN + "Chrome/109.0.0.0 Safari/537.36 Edg/109.0.0.0",
  firefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0", firefoxMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0", safari: MAC + "AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", android: "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) " + CR, tab: "Mozilla/5.0 (Linux; Android 14; SM-X205) AppleWebKit/537.36 (KHTML, like Gecko) " + CR };
let L, t, b, link; const errs = [], main = p => p.locator("main").innerText();
// more: chạy trước mọi thứ trên trang, để giả tiện ích hoặc giả đặc điểm máy
async function open(ua, url = link, more) {
  const x = await b.newContext({ userAgent: ua, viewport: { width: 1100, height: 900 }, locale: "vi-VN", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] }); if (more) await x.addInitScript(more);
  const p = await x.newPage(); p.on("pageerror", e => errs.push(ua.slice(-30) + ": " + e.message)); await p.goto(url); return p;
}
before(async () => { L = await lib(); t = await L.account(L.ADMIN); await t.c("class", { name: "Toán 6A", meet_code: A }); await t.c("session", { code: A, action: "start" }); link = (await t.c("class-link", { code: A })).d.url.replace(/^https?:\/\/[^/]+/, L.base); b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", args: ["--no-sandbox"] }); });
after(async () => { await b.close(); await L.end(); });

for (const [k, name, page, fake] of [["chrome", "Chrome", "chrome://extensions"], ["coccoc", "Cốc Cốc", "chrome://extensions"], ["chrome", "Cốc Cốc", "chrome://extensions", () => Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => ({ brands: [{ brand: "Chromium" }, { brand: "CocCoc" }] }) })], ["chrome", "Brave", "chrome://extensions", () => { navigator.brave = { isBrave: async () => true }; }], ["edge", "Microsoft Edge", "edge://extensions"], ["opera", "Opera", "chrome://extensions"]])
  test(`${name}${fake && name === "Cốc Cốc" ? " (bản không ghi tên trong user agent)" : ""}: bấm Cài đặt tiện ích là tải đúng gói, hiện đúng địa chỉ trang tiện ích`, async () => {
    const p = await open(UA[k], link, fake); await p.getByRole("heading", { name: "Em chưa kết nối tiện ích Lớp học Meet" }).waitFor({ timeout: 9000 }); eq(await p.locator("#how").isVisible(), false);
    for (const n of ["Cài đặt tiện ích", "Tôi đã cài đặt", "Kiểm tra lại", "Hướng dẫn cài đặt"]) eq(await p.getByRole("button", { name: n, exact: true }).count(), 1, n);
    const [d] = await Promise.all([p.waitForEvent("download", { timeout: 9000 }), p.locator("#cai").click()]); eq(d.suggestedFilename(), "tien-ich-lop-hoc-meet.zip"); assert.ok(fs.readFileSync(await d.path()).equals(fs.readFileSync(path.join(__dirname, "../server/tien-ich.zip"))));
    const s = await main(p); assert.match(s, new RegExp("Em đang dùng " + name)); assert.ok(s.includes(page)); assert.match(s, /kéo file tien-ich-lop-hoc-meet\.zip thả vào giữa trang\. Không cần giải nén/); assert.match(s, /\(Developer mode\)/);
    const own = /Edge|Opera/.test(name); eq(await p.locator("details").evaluate(e => e.open), own); eq(await p.locator("img.shot").count(), own ? 0 : 1); if (!own) assert.ok(await p.locator("img.shot").evaluate(async e => { await e.decode(); return e.naturalWidth === +e.getAttribute("width"); }));
    await p.locator("#how [data-copy]").first().click(); eq(await p.evaluate(() => navigator.clipboard.readText()), page); await p.getByText("Đã chép").first().waitFor();
    // Em sang trang tiện ích rồi tải lại trang này: các bước vẫn mở, không bắt bấm lại từ đầu
    await p.reload(); await p.locator("#how").waitFor({ timeout: 9000 }); eq(await p.locator("#cai").innerText(), "Tải lại file"); await p.context().close();
  });

test("Trình duyệt quá cũ: nói rõ bản đang có và bản cần, chỉ cách cập nhật, không cho tải gói cài sẽ hỏng", async () => {
  for (const [k, name, page] of [["cu", "Chrome", "chrome://settings/help"], ["edgecu", "Microsoft Edge", "edge://settings/help"]]) { const p = await open(UA[k]); await p.getByRole("heading", { name: "Em cập nhật trình duyệt trước nhé" }).waitFor({ timeout: 9000 }); const s = await main(p); assert.match(s, new RegExp(name + " trên máy em đang là bản 109, tiện ích cần bản 116 trở lên")); assert.ok(s.includes(page)); assert.match(s, /Windows 7/); eq(await p.locator("#cai").count(), 0); await p.context().close(); }
});
test("Firefox, Safari: chỉ em mở sang trình duyệt dùng được; máy Windows có nút mở thẳng bằng Edge", async () => {
  for (const [k, name, win] of [["firefox", "Firefox", true], ["firefoxMac", "Firefox", false], ["safari", "Safari", false]]) {
    const p = await open(UA[k], link, "delete Navigator.prototype.userAgentData"); await p.getByRole("heading", { name: "Em mở link này bằng trình duyệt khác nhé" }).waitFor({ timeout: 9000 }); assert.match(await main(p), new RegExp(name + " chưa dùng được tiện ích lớp học\\. Em mở link lớp bằng Chrome, Cốc Cốc, Edge, Brave hoặc Opera"));
    eq(await p.locator("#cai").count(), 0); eq(await p.locator("#edge").count(), win ? 1 : 0); if (win) assert.match(await p.locator("#edge").evaluate(e => String(e.onclick)), /"microsoft-edge:" ?\+ ?location\.href/); await p.getByRole("button", { name: "Chép link lớp" }).click(); eq(await p.evaluate(() => navigator.clipboard.readText()), link); await p.context().close();
  }
});
test("Điện thoại, máy tính bảng, kể cả iPad tự nhận là máy Mac: báo vào lớp bằng máy tính, có nút chép link", async () => {
  for (const [k, more] of [["iphone"], ["android"], ["tab"], ["safari", () => Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 })]]) { const p = await open(UA[k], link, more); await p.getByRole("heading", { name: "Em vào lớp bằng máy tính nhé" }).waitFor({ timeout: 9000 }); eq(await p.locator("#cai").count(), 0); await p.getByRole("button", { name: "Chép link lớp" }).click(); eq(await p.evaluate(() => navigator.clipboard.readText()), link); await p.context().close(); }
});
test("Trang hướng dẫn đổi địa chỉ và lời dẫn theo trình duyệt", async () => {
  for (const [k, page, own] of [["chrome", "chrome://extensions", false], ["edge", "edge://extensions", true]]) { const p = await open(UA[k], L.base + "/cai-dat"); assert.deepEqual([...new Set(await p.locator(".adr").allInnerTexts())], [page]); eq(await p.locator("#no").isVisible(), false); eq(await p.locator("#cach-khac").evaluate(e => e.open), own); await p.locator("#v", { hasText: "bản " + L.EXT.v }).waitFor({ timeout: 9000 }); await p.locator("[data-copy]").first().click(); eq(await p.evaluate(() => navigator.clipboard.readText()), page); await p.context().close(); }
  for (const [k, re] of [["firefox", /Firefox chưa dùng được tiện ích/], ["iphone", /Điện thoại và máy tính bảng chưa dùng được/], ["cu", /là bản 109, tiện ích cần bản 116/]]) { const p = await open(UA[k], L.base + "/cai-dat"); assert.match(await p.locator("#no").innerText(), re); await p.context().close(); }
});
// Tiện ích trong bài này là GIẢ (đoạn mã trả lời trong trang). Bài kéo thả thật nằm ở e2e-keo.test.js.
const both = () => { const put = () => { document.documentElement.dataset.lopHoc = "3.0.0"; }; document.documentElement ? put() : new MutationObserver((_, o) => { if (document.documentElement) { put(); o.disconnect(); } }).observe(document, { childList: true }); addEventListener("message", e => { const d = e.data; if (!d || d.from !== "lop-hoc-web" || d.type !== "status") return; const say = (x, ms) => setTimeout(() => postMessage({ ...x, from: "lop-hoc-ext", id: d.id }, location.origin), ms), three = { ready: false, ext: { v: "3.0.0", it: "development", md: true }, ver: { status: "UP_TO_DATE", block: false, latest: "3.0.0" } }; if (localStorage.hai !== "0") say({ ready: false }, +localStorage.tre || 0); say(three, 60); }); };
test("Còn sót bản 2 cạnh bản 3 (trả lời trước hay sau đều nhận ra): bắt xoá bản cũ rồi mới cho đồng ý, tránh một em thành hai", async () => {
  for (const late of [0, 300]) { const p = await open(UA.chrome, L.base + "/cai-dat", both); await p.evaluate(ms => { localStorage.tre = ms; }, late); await p.goto(link); await p.getByRole("heading", { name: "Máy em đang có hai bản tiện ích" }).waitFor({ timeout: 9000 }); assert.match(await main(p), /chỉ giữ lại bản 3\.0\.0/); eq(await p.locator("#ok").count(), 0); await p.evaluate(() => { localStorage.hai = "0"; }); await p.getByRole("button", { name: "Tôi đã xoá, kiểm tra lại" }).click(); await p.locator("#ok").waitFor({ timeout: 9000 }); await p.context().close(); }
});
test("Không có lỗi JavaScript nào trên các trang trong suốt bài thử", () => { assert.deepEqual(errs, []); });
