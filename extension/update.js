// Phiên bản tiện ích. Máy chủ quyết định bản nào dùng được; tiện ích chỉ báo thông tin của mình và làm theo cách cập nhật chính thức của Chrome.
const Update = (() => {
  const put = x => chrome.storage.local.set(x), report = (status, error) => api("update", { status, error }).catch(() => {});
  // Hỏi máy chủ. Lỗi mạng thì ném lỗi, KHÔNG coi là tiện ích lỗi thời.
  async function check(c) {
    const r = await api("version", { ext: await extInfo(), c }); await put({ ver: { status: r.status, block: r.block, latest: r.latest, need: r.required || r.minimum || r.latest, notes: r.notes, at: Date.now(), v: VERSION } });
    if (r.bye) chrome.runtime.setUninstallURL(DEFAULT_SERVER + "/da-go?d=" + r.bye).catch(() => {}); return r;
  }
  // Bản cài từ cửa hàng hoặc do quản trị cài: nhờ trình duyệt tải. Bản cài bằng file ZIP: em kéo thả file mới vào trang tiện ích.
  async function pull() {
    const { it } = await extInfo(); if (it === "development") return { how: "manual" };
    await report("UPDATING"); let r; try { r = await chrome.runtime.requestUpdateCheck(); } catch (e) { await report("CHECK_FAILED", e.message); return { how: "error", text: "Chưa hỏi được cửa hàng tiện ích. Em thử lại sau ít phút nhé." }; }
    const s = r.status || r; if (s === "update_available") { await report("UPDATE_PENDING"); return { how: "pending", text: "Trình duyệt đang tải bản mới, xong sẽ tự nạp lại." }; }
    if (s === "throttled") { await report("CHECK_FAILED", "Trình duyệt giới hạn số lần kiểm tra"); return { how: "throttled", text: "Trình duyệt giới hạn số lần kiểm tra. Em đợi một lúc rồi thử lại, hoặc đóng rồi mở lại trình duyệt." }; }
    await report("UPDATE_FAILED", "Cửa hàng tiện ích chưa có bản mới cho máy này"); return { how: "none", text: "Cửa hàng tiện ích chưa phát bản mới tới máy em. Em báo cô nhé, thường phải đợi vài giờ." };
  }
  // Nạp lại chỉ khi không có buổi học, để không ngắt giữa giờ.
  async function reload() { if (await runningCode()) throw Error("Đang trong buổi học. Hết buổi em cập nhật nhé."); await put({ reloaded: { from: VERSION, at: Date.now() } }); setTimeout(() => chrome.runtime.reload(), 150); return { ok: true }; }
  async function settle() { const { pend } = await chrome.storage.local.get("pend"); if (pend && pend !== VERSION && !await runningCode()) { await chrome.storage.local.remove("pend"); chrome.runtime.reload(); return true; } return false; }
  chrome.runtime.onUpdateAvailable.addListener(async d => { await put({ pend: d.version }); report("UPDATE_PENDING"); settle(); });
  return { check, pull, reload, settle, report };
})();
