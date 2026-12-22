// Khi em vào phòng Meet của buổi học đang mở thì mở cửa sổ giám sát. Ngoài giờ học không gửi gì.
importScripts("config.js", "common.js");
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    if ((await chrome.runtime.getContexts({ contextTypes: ["TAB"] })).some(c => c.documentUrl.includes("/monitor.html"))) return;
    if (!await getToken()) { const n = (await meetTabs()).length; return badge(n ? "!" : "", n ? "Bấm vào đây để nhập mã của phụ huynh" : "Lớp học Meet"); }
    const [t] = await meetTabs(); if (!t) return badge("", "Lớp học Meet (không trong phòng Meet)");
    const code = MEET.exec(t.url)[1], s = await api("state", { code });
    if (!s.confirmed) return badge("!", "Em cần đọc và xác nhận trong tiện ích");
    if (!s.allowed.study || !s.session) return badge("", "Lớp học Meet (không ghi nhận)");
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
chrome.runtime.onMessage.addListener(m => { if (m === "check") tick(); });
