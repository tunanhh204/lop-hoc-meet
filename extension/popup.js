const $ = i => document.getElementById(i), app = $("app");
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const button = (text, cls, fn) => { const b = el("button", text, cls); b.onclick = async () => { b.disabled = true; $("err").textContent = ""; try { await fn(); } catch (e) { $("err").textContent = e.message; b.disabled = false; if (e.stop) enterCode(); } }; return b; };
function choices(list) { // không tích sẵn ô nào
  return list.map(c => { const l = el("label", null, "ck"), i = el("input"); i.type = "checkbox"; i.checked = false; i.dataset.id = c.id; l.append(i, el("span", c.text)); return l; });
}
function enterCode() {
  const i = el("input"); i.type = "text"; i.maxLength = 12; i.autocomplete = "off"; i.setAttribute("aria-label", "Mã của phụ huynh"); i.placeholder = "XXXX-XXXX";
  app.replaceChildren(el("h1", "Xác nhận quyền xử lý dữ liệu"), el("p", "Trước khi dùng tiện ích, phụ huynh cần xác nhận trên trang web. Em nhập mã phụ huynh đưa cho em."), i,
    button("Tiếp tục", "pk", async () => { const { token } = await api("redeem", { code: i.value }); await chrome.storage.local.set({ token }); await main(); }));
  i.focus();
}
function confirmForm(s) {
  const boxes = choices(s.terms.choices);
  app.replaceChildren(el("h1", "Chào " + s.name), ...s.terms.paragraphs.map(p => el("p", p)), ...boxes, el("small", "Ô nào em không tích được ghi là không đồng ý."),
    button("Xác nhận", "red", async () => {
      const c = {}; app.querySelectorAll("input").forEach(i => c[i.dataset.id] = i.checked);
      await api("confirm", { choices: c, contentId: s.terms.contentId }); chrome.runtime.sendMessage("check").catch(() => {}); await main();
    }));
}
function status(s) {
  const st = !s.allowed.study ? (s.withdrawn.study ? "Đã rút lại đồng ý. Tiện ích không ghi nhận gì." : s.stale ? "Xác nhận đã hết hiệu lực. Tiện ích không ghi nhận gì." : "Em chưa đồng ý. Tiện ích không ghi nhận gì.")
    : s.allowed.capture ? "Trong giờ học, cô biết khi em rời Meet. Rời quá lâu thì màn hình được chụp." : "Trong giờ học, cô biết khi em rời Meet. Màn hình của em không bị chụp.";
  app.replaceChildren(el("h1", s.name), el("div", st, "card"));
  if (!s.allowed.study) return;
  app.append(button("Mở bảng giám sát", "pk", async () => { const [t] = await meetTabs(); if (!t) throw Error("Em vào phòng Meet của lớp trước nhé."); await chrome.storage.session.remove("stopped"); await openMonitor(MEET.exec(t.url)[1]); window.close(); }));
  app.append(button("RÚT LẠI ĐỒNG Ý", "red", async () => {
    const w = p => async () => { await api("withdraw", { purposes: [p] }); await main(); };
    app.replaceChildren(el("h1", "Rút lại mục nào?"));
    if (s.allowed.capture) app.append(button("Chỉ mục chụp màn hình", "red", w("capture")));
    app.append(button("Tất cả", "red", w("study")), el("p", "Rút lại có hiệu lực ngay và ảnh trên hệ thống bị xoá."), button("Quay lại", "", main));
  }));
}
async function main() {
  if (!await getToken()) return enterCode();
  try { const s = await api("state"); s.confirmed || !s.guardian.study || s.withdrawn.study || s.stale ? status(s) : confirmForm(s); }
  catch (e) { if (e.stop) enterCode(); else app.replaceChildren(el("h1", "Lớp học Meet"), button("Thử lại", "", main)); $("err").textContent = e.message; }
}
main();
