// Khi em vào phòng Meet của buổi học đang mở thì mở cửa sổ giám sát. Ngoài giờ học không gửi gì.
importScripts("config.js", "common.js");
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if ((await chrome.runtime.getContexts({ contextTypes: ["TAB"] })).some(c => c.documentUrl.includes("/monitor.html"))) return;
    if (!await getToken()) { const n = (await meetTabs()).length; return badge(n ? "!" : "", n ? "Em mở link lớp cô gửi để bắt đầu" : "Lớp học Meet"); }
    const { rooms = [] } = await chrome.storage.local.get("rooms"); // chỉ xét phòng em đã vào bằng link lớp
    const t = (await meetTabs()).find(t => rooms.includes(MEET.exec(t.url)[1])); if (!t) return badge("", "Lớp học Meet (không trong phòng Meet)");
    const code = MEET.exec(t.url)[1], s = await api("state", { code });
    if (!s.ready) return badge("!", "Em mở lại link lớp cô gửi để xác nhận");
    if (!s.session) return badge("", "Lớp học Meet (không ghi nhận)");
    const { stopped, opened } = await chrome.storage.session.get(["stopped", "opened"]);
    if (stopped === s.session) return badge("", "Em đã bấm Dừng ngay");
    if (opened === s.session) return badge("!", "Em bấm vào đây để mở lại bảng giám sát");
    await chrome.storage.session.set({ opened: s.session }); await openMonitor(code);
  } catch { badge("", "Lớp học Meet (chưa kết nối, không ghi nhận)"); } finally { busy = false; }
}
chrome.alarms.create("check", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener(tick);
chrome.runtime.onStartup.addListener(tick);
chrome.runtime.onInstalled.addListener(() => { chrome.storage.local.remove(["cfg", "joined"]); tick(); }); // bỏ đồng ý kiểu cũ
chrome.tabs.onUpdated.addListener((_, c, t) => { if (c.status === "complete" && MEET.test(t.url || "")) tick(); });
async function remember(code) { const { rooms = [] } = await chrome.storage.local.get("rooms"); await chrome.storage.local.set({ rooms: [code, ...rooms.filter(r => r !== code)].slice(0, 20) }); }
async function handle(m, from) {
  if (m.type === "name") return api("name", { name: m.name });
  if (m.type === "photo") { // ảnh không đổi thì không gửi lại trong 1 ngày
    const { pic } = await chrome.storage.local.get("pic"), token = await getToken(); if (pic && pic.url === m.url && pic.token === token && Date.now() - pic.at < 864e5) return { ok: true };
    await api("photo", { url: m.url }); await chrome.storage.local.set({ pic: { url: m.url, token, at: Date.now() } }); return { ok: true };
  }
  if (!from.startsWith(DEFAULT_SERVER + "/join")) throw Error("Nguồn không hợp lệ");
  const code = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(m.c) ? m.c : ""; if (!code) throw Error("Link lớp chưa đúng");
  if (m.type === "status") {
    if (!await getToken()) return { ready: false };
    const s = await api("state").catch(e => { if (e.status === 401) return { ready: false }; throw e; });
    if (s.ready) { await remember(code); await chrome.storage.session.remove("stopped"); } return { ready: s.ready };
  }
  const { token } = await api("enroll", { c: m.c, k: m.k, choices: m.choices, contentId: m.contentId });
  await chrome.storage.local.set({ token }); await remember(code); return { ok: true };
}
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (!["name", "photo", "status", "enroll"].includes(m?.type)) return;
  handle(m, sender.url || "").then(reply, e => reply({ error: e.message })); return true;
});
