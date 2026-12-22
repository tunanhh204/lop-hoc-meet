// Khi em vào phòng Meet của buổi học đang mở thì chạy phần giám sát ẩn và hiện thanh báo trên Meet. Ngoài giờ học không gửi gì.
importScripts("config.js", "common.js");
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if (await runningCode()) return;
    if (!await getToken()) { const n = (await meetTabs()).length; return badge(n ? "!" : "", n ? "Em mở link lớp cô gửi để bắt đầu" : "Lớp học Meet"); }
    const { rooms = [] } = await chrome.storage.local.get("rooms"); // chỉ xét phòng em đã vào bằng link lớp
    const t = (await meetTabs()).find(t => rooms.includes(MEET.exec(t.url)[1])); if (!t) return badge("", "Lớp học Meet (không trong phòng Meet)");
    const code = MEET.exec(t.url)[1], s = await api("state", { code });
    if (!s.ready) return badge("!", "Em mở lại link lớp cô gửi để xác nhận");
    if (!s.session) return badge("", "Lớp học Meet (không ghi nhận)");
    if ((await chrome.storage.session.get("stopped")).stopped === s.session) return badge("", "Em đã bấm Dừng ngay");
    await startMonitor(code);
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
// ---- Phần chạy ẩn không gọi được hầu hết API của Chrome nên nhờ nền làm hộ ----
let ui = null;
const roomTabs = async code => (await meetTabs()).filter(t => MEET.exec(t.url)[1] === code);
async function look(code) {
  const mine = await roomTabs(code); if (!mine.length) return "closed";
  let best = "hidden";
  for (const t of mine) { const w = await chrome.windows.get(t.windowId); if (!t.active || w.state === "minimized") continue; if (w.focused) return "visible"; best = "unfocused"; }
  return best;
}
const helper = {
  api: async m => { try { return { d: await api(m.path, m.body) }; } catch (e) { return { error: e.message, status: e.status, stop: e.stop }; } },
  look: async m => ({ meet: await look(m.code) }),
  badge: async m => badge(m.text, m.title),
  note: async m => { await chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title: m.title, message: m.message }); },
  stopped: async m => chrome.storage.session.set({ stopped: m.session }),
  ui: async m => { ui = m.ui.final && !m.ui.again ? null : m.ui; await chrome.storage.session.set({ ui }); for (const t of await roomTabs(m.ui.code)) chrome.tabs.sendMessage(t.id, { ui: m.ui }).catch(() => {}); },
  close: async () => { if (await runningCode()) await chrome.offscreen.closeDocument(); }
};
// Thanh trên trang Meet và bảng nhỏ ở biểu tượng cùng dùng các lệnh này
const control = {
  ui: async (m, code) => { const u = ui || (await chrome.storage.session.get("ui")).ui; return { ui: u && u.phase !== "off" && (!code || u.code === code) && (u.final || await runningCode()) ? u : null }; },
  share: async () => toMonitor({ cmd: "share" }),
  stop: async () => toMonitor({ cmd: "stop" }),
  name: async m => toMonitor({ cmd: "name", name: m.name }),
  recheck: async () => toMonitor({ cmd: "recheck" }),
  start: async (m, code) => { code ||= (await meetTabs()).map(t => MEET.exec(t.url)[1])[0]; if (!code) throw Error("Em vào phòng Meet của lớp trước nhé."); await chrome.storage.session.remove("stopped"); await startMonitor(code); return { ok: true }; }
};
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id || m?.to === "monitor") return;
  const own = (sender.url || "").startsWith(chrome.runtime.getURL("")), room = MEET.exec(sender.url || "")?.[1];
  const f = m?.to === "helper" && own ? helper[m.do] : m?.to === "control" && (own || room) ? control[m.do] : null;
  if (f) { f(m, room).then(x => reply(x ?? {}), e => reply({ error: e.message })); return true; }
  if (!["name", "photo", "status", "enroll"].includes(m?.type)) return;
  handle(m, sender.url || "").then(reply, e => reply({ error: e.message })); return true;
});
