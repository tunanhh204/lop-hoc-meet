// Dùng chung cho nền và bảng nhỏ ở biểu tượng tiện ích.
const MEET = /^https:\/\/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/;
const getToken = async () => (await chrome.storage.local.get("token")).token;
class ApiError extends Error { constructor(m, status, stop) { super(m); this.status = status; this.stop = stop; } }
async function api(path, body = {}) {
  const token = await getToken();
  let r; try { r = await fetch(DEFAULT_SERVER + "/api/s/" + path, { method: "POST", signal: AbortSignal.timeout(12000), headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body) }); }
  catch { throw new ApiError("Không kết nối được máy chủ. Em thử lại nhé.", 0); }
  const d = await r.json().catch(() => ({ error: "Máy chủ chưa sẵn sàng" }));
  if (r.status === 401) await chrome.storage.local.remove("token");
  if (!r.ok) throw new ApiError(d.error || "Lỗi " + r.status, r.status, d.stop);
  return d;
}
const badge = (text, title, color = "#d63b3b") => { chrome.action.setBadgeText({ text }); chrome.action.setBadgeBackgroundColor({ color }); chrome.action.setTitle({ title }); };
// Không xin quyền "tabs": Chrome chỉ cho thấy địa chỉ của tab Meet, địa chỉ trang khác bị ẩn.
async function meetTabs() { return (await chrome.tabs.query({ url: "https://meet.google.com/*" })).filter(t => MEET.test(t.url || "")); }
// Phần giám sát chạy ẩn trong trang nền (offscreen), không mở cửa sổ. Em luôn thấy thanh báo trên trang Meet và chữ REC ở biểu tượng.
const runningCode = async () => { const [d] = await chrome.runtime.getContexts({ contextTypes: ["OFFSCREEN_DOCUMENT"] }); return d ? new URL(d.documentUrl).searchParams.get("c") : ""; };
async function startMonitor(code) {
  const now = await runningCode(); if (now === code) return; if (now) await chrome.offscreen.closeDocument();
  await chrome.offscreen.createDocument({ url: "offscreen.html?c=" + code, reasons: ["DISPLAY_MEDIA", "AUDIO_PLAYBACK"], justification: "Giữ luồng chia sẻ, đếm thời gian rời Meet và phát tiếng nhắc cho em." });
}
const toMonitor = cmd => chrome.runtime.sendMessage({ to: "monitor", ...cmd });
