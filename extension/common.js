// Dùng chung cho nền và các trang của tiện ích.
const MEET = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/, HOST = new URL(DEFAULT_SERVER).hostname;
const getToken = async () => (await chrome.storage.local.get("token")).token;
class ApiError extends Error { constructor(m, status, d = {}) { super(m); this.status = status; this.stop = d.stop; this.update = d.update; this.why = d.why; } }
async function api(path, body = {}) {
  const token = await getToken();
  let r; try { r = await fetch(DEFAULT_SERVER + "/api/s/" + path, { method: "POST", signal: AbortSignal.timeout(12000), headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body) }); }
  catch { throw new ApiError("Không kết nối được máy chủ. Em thử lại nhé.", 0); }
  const d = await r.json().catch(() => ({ error: "Máy chủ chưa sẵn sàng" }));
  if (r.status === 401 && token && token === await getToken()) await chrome.storage.local.remove("token");
  if (!r.ok) throw new ApiError(d.error || "Lỗi " + r.status, r.status, d);
  return d;
}
const VERSION = chrome.runtime.getManifest().version;
// Thông tin tiện ích lấy từ chính Chrome: ID, phiên bản, cách cài và Chrome có cho gỡ hay không.
const extInfo = async () => { const s = await chrome.management.getSelf(); return { id: chrome.runtime.id, v: VERSION, it: s.installType, md: s.mayDisable }; };
const badge = (text, title, color = "#d63b3b") => { chrome.action.setBadgeText({ text }); chrome.action.setBadgeBackgroundColor({ color }); chrome.action.setTitle({ title }); };
async function meetTabs() { return (await chrome.tabs.query({ url: "https://meet.google.com/*" })).filter(t => MEET.test(t.url || "")); }
// Phần giám sát chạy ẩn trong trang nền (offscreen), không mở cửa sổ. Em luôn thấy thanh báo trên trang Meet và chữ REC ở biểu tượng.
const runningCode = async () => { const [d] = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] }); return d ? new URL(d.documentUrl).searchParams.get("c") : ""; };
async function startMonitor(code) {
  const now = await runningCode(); if (now === code) return; if (now) await chrome.offscreen.closeDocument();
  await chrome.offscreen.createDocument({ url: "offscreen.html?c=" + code, reasons: ["DISPLAY_MEDIA", "AUDIO_PLAYBACK"], justification: "Giữ luồng chia sẻ, đếm thời gian rời Meet và phát tiếng nhắc cho em." });
}
const toMonitor = cmd => chrome.runtime.sendMessage({ to: "monitor", ...cmd });
const control = (what, x) => chrome.runtime.sendMessage({ to: "control", do: what, ...x });
