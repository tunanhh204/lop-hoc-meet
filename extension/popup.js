const $ = i => document.getElementById(i), app = $("app");
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, cls, fn) => { const b = el("button", text, cls); b.onclick = async () => { b.disabled = true; $("err").textContent = ""; try { await fn(); } catch (e) { $("err").textContent = e.message; b.disabled = false; if (e.stop) openLink(); } }; return b; };
function openLink(msg) { app.replaceChildren(el("h1", "Lớp học Meet"), el("p", msg || "Em mở link lớp cô gửi để bắt đầu. Em không cần nhập gì ở đây.")); }
function status(s) {
  const st = s.withdrawn.study ? "Đã rút lại đồng ý. Tiện ích không ghi nhận gì." : !s.ready ? "Em cần mở lại link lớp để xác nhận. Tiện ích không ghi nhận gì."
    : s.pending ? "Đang chờ cô duyệt. Chưa ghi nhận gì." : s.allowed.capture ? "Trong giờ học, cô biết khi em rời Meet. Rời quá lâu thì màn hình được chụp." : s.allowed.study ? "Trong giờ học, cô biết khi em rời Meet. Màn hình của em không bị chụp." : "Tiện ích không ghi nhận gì.";
  app.replaceChildren(el("h1", s.name || "Lớp học Meet"), el("div", st, "card"));
  if (!s.ready) return;
  app.append(button("Mở bảng giám sát", "pk", async () => { const [t] = await meetTabs(); if (!t) throw Error("Em vào phòng Meet của lớp trước nhé."); await chrome.storage.session.remove("stopped"); await openMonitor(MEET.exec(t.url)[1]); window.close(); }));
  app.append(button("RÚT LẠI ĐỒNG Ý", "red", async () => {
    const w = p => async () => { await api("withdraw", { purposes: [p] }); await main(); };
    app.replaceChildren(el("h1", "Rút lại mục nào?"));
    if (s.student.capture === "granted" && !s.withdrawn.capture) app.append(button("Chỉ mục chụp màn hình", "red", w("capture")));
    app.append(button("Tất cả", "red", w("study")), el("p", "Rút lại có hiệu lực ngay và ảnh trên hệ thống bị xoá."), button("Quay lại", "", main));
  }));
}
async function main() {
  if (!await getToken()) return openLink();
  try { status(await api("state")); }
  catch (e) { if (e.stop) return openLink(e.message); app.replaceChildren(el("h1", "Lớp học Meet"), button("Thử lại", "", main)); $("err").textContent = e.message; }
}
main();
