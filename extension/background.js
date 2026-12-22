// Tự động tham gia lớp khi học sinh vào phòng Meet; tự dừng khi rời Meet.
importScripts("config.js");
const MEET = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/;
const ICON = "icon.png";
const post = (srv, path, body) => fetch(srv + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(r => r.json());
function badge(on) { chrome.action.setBadgeText({ text: on ? "REC" : "" }); chrome.action.setBadgeBackgroundColor({ color: "#d63b3b" }); chrome.action.setTitle({ title: on ? "Đang được giám sát trong giờ học Meet" : "Lớp học Meet (không trong phòng Meet)" }); }
const note = (title, message) => chrome.notifications.create({ type: "basic", iconUrl: ICON, title, message });

async function tick() {
  const { cfg: c0, joined = {} } = await chrome.storage.local.get(["cfg", "joined"]);
  const cfg = c0 && { ...c0, srv: DEFAULT_SERVER };
  if (!cfg || !cfg.consent) return badge(false);
  const wins = await chrome.windows.getAll({ populate: true });
  let code = null;
  for (const w of wins) for (const t of w.tabs) { const m = MEET.exec(t.url || ""); if (m) code = m[1]; }
  if (!code) return badge(false);          // không ở trong Meet → không gửi gì
  badge(true);
  let id = joined[code];
  if (!id) {
    try { id = (await post(cfg.srv, "/api/join", { code, name: cfg.name })).id; joined[code] = id; await chrome.storage.local.set({ joined }); note("Đã vào lớp " + code, "Giáo viên sẽ thấy tên tab bạn xem trong giờ học này."); } catch { return; }
  }
  let title = "", host = "";
  const normal = wins.filter(w => w.type === "normal" && w.state !== "minimized");
  try { const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (t) { title = t.title || ""; host = new URL(t.url).hostname; } } catch {}
  try {
    const d = await post(cfg.srv, "/api/hb", { code, id, title, host, windows: normal.length, meetOpen: true });
    if (d.error) { delete joined[code]; await chrome.storage.local.set({ joined }); return; }
    if (d.reminder) note("Nhắc nhở từ giáo viên", d.reminder);
    if (d.capture) {
      note("Giám sát lớp học", "Trang này không thuộc bài học. Một ảnh trình duyệt đã được gửi cho giáo viên.");
      try { const img = await chrome.tabs.captureVisibleTab(undefined, { format: "jpeg", quality: 50 }); await post(cfg.srv, "/api/shot", { code, id, img }); } catch {}
    }
  } catch {}
}
chrome.alarms.create("hb", { periodInMinutes: 0.1 });
chrome.alarms.onAlarm.addListener(a => { if (a.name === "hb") tick(); });
chrome.runtime.onMessage.addListener(m => { if (m.type === "start") tick(); });
chrome.runtime.onStartup.addListener(tick);
chrome.tabs.onUpdated.addListener((_, c) => { if (c.url) tick(); });
