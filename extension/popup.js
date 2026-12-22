const $ = i => document.getElementById(i), app = $("app");
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, cls, fn) => { const b = el("button", text, cls); b.onclick = async () => { b.disabled = true; $("err").textContent = ""; try { await fn(); } catch (e) { $("err").textContent = e.message; b.disabled = false; if (e.stop) openLink(); } }; return b; };
function openLink(msg) { app.replaceChildren(el("h1", "Lớp học Meet"), el("p", msg || "Em mở link lớp cô gửi để bắt đầu. Em không cần nhập gì ở đây.")); }
function status(s, ui) {
  const st = s.withdrawn.study ? "Đã rút lại đồng ý. Tiện ích không ghi nhận gì." : !s.ready ? "Em cần mở lại link lớp để xác nhận. Tiện ích không ghi nhận gì."
    : s.pending ? "Đang chờ cô duyệt. Chưa ghi nhận gì." : s.allowed.capture ? "Trong giờ học, cô biết khi em rời Meet. Rời quá lâu thì màn hình được chụp." : s.allowed.study ? "Trong giờ học, cô biết khi em rời Meet. Màn hình của em không bị chụp." : "Tiện ích không ghi nhận gì.";
  app.replaceChildren(el("h1", s.name || "Lớp học Meet"), el("div", st, "card"));
  if (!s.ready) return;
  const go = (what, text, cls) => button(text, cls, async () => { const r = await chrome.runtime.sendMessage({ to: "control", do: what }); if (r?.error) throw Error(r.error); window.close(); });
  if (ui && !ui.final) { app.append(el("div", ui.title + (ui.info ? ". " + ui.info : ""), "card")); if (ui.phase === "share") app.append(go("share", "Chia sẻ toàn màn hình", "pk")); if (ui.phase !== "wait") app.append(go("stop", "Dừng ngay", "red")); }
  else app.append(go("start", "Bật giám sát buổi học", "pk"));
  app.append(button("RÚT LẠI ĐỒNG Ý", "red", async () => {
    const w = p => async () => { await api("withdraw", { purposes: [p] }); await main(); };
    app.replaceChildren(el("h1", "Rút lại mục nào?"));
    if (s.student.capture === "granted" && !s.withdrawn.capture) app.append(button("Chỉ mục chụp màn hình", "red", w("capture")));
    app.append(button("Tất cả", "red", w("study")), el("p", "Rút lại có hiệu lực ngay và ảnh trên hệ thống bị xoá."), button("Quay lại", "", main));
  }));
}
async function main() {
  if (!await getToken()) return openLink();
  try { const [s, r] = await Promise.all([api("state"), chrome.runtime.sendMessage({ to: "control", do: "ui" })]); status(s, r?.ui); }
  catch (e) { if (e.stop) return openLink(e.message); app.replaceChildren(el("h1", "Lớp học Meet"), button("Thử lại", "", main)); $("err").textContent = e.message; }
}
main();
