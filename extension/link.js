// Chạy trên trang link lớp: nối trang web với tiện ích.
addEventListener("message", async e => {
  if (e.source !== window || e.origin !== location.origin || e.data?.from !== "lop-hoc-web") return;
  const { id, type, c, k, choices, contentId } = e.data; let r;
  try { r = await chrome.runtime.sendMessage({ type: type === "enroll" ? "enroll" : "status", c, k, choices, contentId }); } catch { r = { error: "Em tải lại trang nhé." }; }
  postMessage({ ...r, from: "lop-hoc-ext", id }, location.origin);
});
