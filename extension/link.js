// Chạy trên trang link lớp: nối trang web với tiện ích. Đánh dấu sớm để trang biết tiện ích có mặt, kể cả khi nền chưa trả lời.
document.documentElement.dataset.lopHoc = chrome.runtime.getManifest().version;
addEventListener("message", async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.from !== "lop-hoc-web") return;
  const { id, type, c, k, choices, contentId, keep, error } = e.data; let r;
  if (!["status", "enroll", "restore", "pull", "reload", "failed"].includes(type)) return;
  try { r = await chrome.runtime.sendMessage({ type, c, k, choices, contentId, keep, error }); } catch { r = { error: "Em tải lại trang nhé.", stale: true }; }
  postMessage({ ...r, from: "lop-hoc-ext", id }, location.origin);
});
