// Xin gỡ tiện ích: nhập mã cô cho, hoặc gửi yêu cầu để cô duyệt. Quyền gỡ thật do Chrome quyết định, trang này không khoá gì cả.
const app = document.getElementById("app"), err = el("p", "err"), said = el("p", "said"); err.setAttribute("role", "alert"); said.setAttribute("role", "status"); fail = m => { err.textContent = m; if (m) said.textContent = ""; };
const img = () => { const i = el("img"); i.src = "icon-48.png"; i.alt = ""; return i; }, close = () => window.close(); let last = "", poll;
const TEXT = {
  PENDING_APPROVAL: ["warn", "wait", "Chờ giáo viên duyệt", "Em để trang này mở, cô trả lời là em thấy ngay."], POLICY_SYNC_PENDING: ["warn", "wait", "Đang đồng bộ chính sách", "Cô đã đồng ý. Máy này do nhà trường quản trị, phải đợi quản trị viên mở chính sách thì mới gỡ được."],
  UNINSTALL_ALLOWED: ["ok", "ok", "Giáo viên đã cho phép em gỡ tiện ích.", ""], REJECTED: ["bad", "bad", "Yêu cầu bị từ chối", "Em nhắn cô nếu cần gỡ gấp nhé."], REVOKED: ["bad", "bad", "Cô đã thu hồi quyền gỡ", ""], EXPIRED: ["warn", "wait", "Quyền gỡ đã hết hạn", "Em xin cô lại nhé."]
};
function pin() {
  const d = el("div", "pin"), a = Array.from({ length: 6 }, (_, i) => { const x = el("input"); x.inputMode = "numeric"; x.autocomplete = "off"; x.maxLength = 6; x.setAttribute("aria-label", "Chữ số thứ " + (i + 1)); return x; });
  const put = (i, s) => { for (const c of s.replace(/\D/g, "")) if (i < 6) a[i++].value = c; a[Math.min(i, 5)].focus(); };
  a.forEach((x, i) => { x.oninput = () => { const s = x.value; x.value = ""; put(i, s); }; x.onkeydown = e => { if (e.key === "Backspace" && !x.value && i) { a[i - 1].value = ""; a[i - 1].focus(); } if (e.key === "Enter") document.getElementById("ok").click(); }; x.onfocus = () => x.select(); }); d.append(...a); return { d, value: () => a.map(x => x.value).join(""), clear: () => { a.forEach(x => { x.value = ""; }); a[0].focus(); } };
}
async function load(quiet) {
  let s; try { s = await api("uninstall", { ext: await extInfo() }); } catch (e) {
    if (quiet) return; if (e.status === 401 || e.status === 409) return draw({ status: "UNMANAGED", managed: (await chrome.management.getSelf()).mayDisable === false, guest: true });
    app.replaceChildren(img(), el("h1", "", "Yêu cầu gỡ tiện ích"), err, row(btn("Thử lại", "go", () => load()), btn("Quay lại", "", close))); return fail(e.message);
  }
  const k = JSON.stringify(s); if (quiet && k === last) return; last = k; draw(s);
}
function draw(s) {
  const t = TEXT[s.status], free = s.status === "UNINSTALL_ALLOWED", asked = s.status === "PENDING_APPROVAL" || s.status === "POLICY_SYNC_PENDING", parts = [img(), el("h1", "", "Yêu cầu gỡ tiện ích")];
  if (t) { const b = state(...t); b.style.justifyContent = "center"; b.style.textAlign = "left"; parts.push(b); }
  if (free) parts.push(el("p", "", `Quyền này còn ${remain(s.until)}. Gỡ rồi thì buổi học sau có giám sát em phải cài lại.`), row(btn("Gỡ tiện ích", "go", async () => { /* Chrome đòi gọi thẳng từ cú bấm của em */ try { await chrome.management.uninstallSelf({ showConfirmDialog: true }); } catch (e) { if (/cancel|did not confirm/i.test(e.message)) return; throw Error("Trình duyệt chưa cho gỡ: " + e.message); } }), btn("Giữ lại", "", close)));
  else {
    if (!s.guest && s.status !== "POLICY_SYNC_PENDING") { const p = pin(), ok = btn("Xác nhận", "go", async () => { const code = p.value(); if (code.length < 6) throw Error("Em nhập đủ 6 chữ số nhé."); try { await api("uninstall-code", { code }); } catch (e) { p.clear(); throw e; } said.textContent = "Mã đúng."; await load(); }); ok.id = "ok"; parts.push(el("p", "", "Vui lòng nhập mã xác nhận do giáo viên cung cấp hoặc gửi yêu cầu cho giáo viên."), p.d, row(ok)); setTimeout(() => p.d.firstChild.focus()); }
    parts.push(row(asked || s.guest ? null : btn("Gửi yêu cầu cho giáo viên", "", async () => { await api("uninstall-request", {}); said.textContent = "Đã gửi yêu cầu cho cô."; await load(); }), btn("Quay lại", "", close)));
  }
  const n = el("div", "note", s.managed ? "Máy này do nhà trường hoặc tổ chức quản trị. Trình duyệt chỉ cho gỡ khi quản trị viên đã mở chính sách." : "Đây là máy cá nhân nên trình duyệt vẫn cho em gỡ ở trang quản lý tiện ích. Tiện ích không khoá việc đó. Em xin phép cô trước để không lỡ buổi học sau."); parts.push(said, err, n); app.replaceChildren(...parts);
}
load(); poll = setInterval(() => { if (!document.hidden) load(true); }, 5000);
