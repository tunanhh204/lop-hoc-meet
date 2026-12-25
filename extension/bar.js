// Dấu hiệu nhỏ trên trang Meet: em luôn biết mình đang được giám sát, còn bao lâu, xin nghỉ và thoát khẩn cấp ở đâu.
// Thu thành một viên nhỏ để không vướng nút của Meet; không ẩn hẳn vì điều khoản đã hứa em luôn thấy.
(() => {
  const room = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/.exec(location.pathname)?.[1]; if (!room) return;
  const host = document.createElement("div"), root = host.attachShadow({ mode: "closed" }); host.id = "lop-hoc-meet"; host.style.cssText = "all:initial;position:fixed;left:12px;top:12px;z-index:2147483646";
  let ui = null, open = false, sub = "", collapseT = null, pos = null, msg = "";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const send = (what, x) => chrome.runtime.sendMessage({ to: "control", do: what, ...x }).catch(() => ({ error: "Em tải lại trang Meet nhé." }));
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = async e => { e.stopPropagation(); b.disabled = true; const r = await fn(); b.disabled = false; if (r?.error) { msg = r.error; draw(ui); } else if (r?.said) { msg = ""; said = r.said; draw(ui); } }; return b; };
  const go = (text, cls, what, x, ok) => button(text, cls, async () => { const r = await send(what, x); if (!r?.error) { sub = ""; msg = ""; } return r?.error ? r : { said: ok || " " }; });
  const step = (text, cls, to) => button(text, cls, async () => { sub = to; msg = ""; return { said: " " }; });
  let said = "";
  const WORD = { rec: "Đang học", on: "Đang học", share: "Chờ chia sẻ", paused: "Đang học", wait: "Đang kết nối", done: "Đã dừng", break: "Giờ nghỉ" };
  const css = `*{box-sizing:border-box}.b{font:13px/1.45 "Segoe UI",system-ui,sans-serif;color:#422833;background:#fffafb;border:1px solid #f3c3d1;border-radius:14px;box-shadow:0 4px 16px #0004;padding:9px 10px 10px 12px;width:312px}.r{display:flex;align-items:center;gap:8px}.w{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.d{width:9px;height:9px;border-radius:50%;background:#8c7a82;flex:none}.rec .d{background:#e0245e;position:relative}.rec .d::after{content:"";position:absolute;inset:0;border-radius:50%;animation:pulse 1.5s ease-out infinite}@keyframes pulse{0%{box-shadow:0 0 0 0 #e0245e99}70%{box-shadow:0 0 0 7px #e0245e00}100%{box-shadow:0 0 0 0 #e0245e00}}@media(prefers-reduced-motion:reduce){.rec .d::after{animation:none}}.on .d{background:#2f9e44}.share .d,.paused .d{background:#f08c00}.break .d{background:#7c4dbd}.off .d{background:#c2202f!important}
    b{font-weight:600}.t{flex:1;min-width:0;cursor:grab}.t b{display:block}.t span{color:#6a4b54;font-size:12px}p{margin:7px 0 0}.err{color:#b3123f;font-weight:600}.ok{color:#12805c;font-weight:600}.h{font-weight:600;margin-top:9px}
    button{font:600 12.5px "Segoe UI",system-ui,sans-serif;border:1px solid #ecc3cf;border-radius:9px;background:#fff;color:#ab2350;padding:6px 11px;cursor:pointer}button:hover{background:#fff3f6}button:disabled{opacity:.5}.go{background:#d92c65;border-color:#d92c65;color:#fff}.go:hover{background:#bf2055}.s{color:#5b4a52;border-color:#dccbd1}.x{border:0;background:none;color:#7f636c;font-size:18px;line-height:1;padding:3px 6px;flex:none}.q{border:0;background:none;color:#7f636c;text-decoration:underline;padding:6px 4px;margin-left:auto}:is(button,select,input,.dot):focus-visible{outline:3px solid #7aa7ff;outline-offset:1px}select{font:inherit;flex:1;min-width:0;padding:6px 8px;border:1px solid #dfc3ce;border-radius:9px;background:#fff;color:inherit}
    .dot{display:flex;align-items:center;gap:7px;background:#fffafb;border:1px solid #f3c3d1;border-radius:999px;box-shadow:0 3px 12px #0003;padding:6px 12px 6px 9px;cursor:pointer;touch-action:none;font:600 12px "Segoe UI",system-ui,sans-serif;color:#6a4b54;white-space:nowrap}.dot i{font-style:normal;color:#c9a9b3}`;
  const F = () => (ui && ui.focus) || {};
  const left = t => { const m = Math.max(0, Math.ceil((t - Date.now()) / 60000)); return m >= 60 ? `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ""}` : `${m} phút`; };
  const line = () => { const f = F(); return [ui.off ? "Mất kết nối" : WORD[ui.phase] || "Giám sát", f.state === "ACTIVE" ? "Tập trung" : f.state === "PAUSED" ? "Tạm dừng tập trung" : "", f.state === "BREAK" ? "còn " + left(f.breakUntil) : f.until && ui.phase !== "wait" ? "còn " + left(f.until) : ""].filter(Boolean); };
  const mustOpen = u => !!u && (u.phase === "share" || !!u.err || !!u.final || !!sub || F().state === "WAITING_CONSENT" && F().asked !== "refused" || !!F().needFull);

  function place(box) { if (!pos || !box) return; host.style.left = Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, pos.left)) + "px"; host.style.top = Math.max(6, Math.min(innerHeight - box.offsetHeight - 6, pos.top)) + "px"; }
  // Kéo để em dời ra khỏi chỗ che. Kéo nhẹ thì tính là bấm.
  function drag(handle, onTap) {
    handle.addEventListener("pointerdown", e => {
      if (e.target.closest("button,input,select")) return; e.preventDefault(); const r = host.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let far = false;
      const mv = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (Math.hypot(dx, dy) > 4) far = true; if (far) { pos = { left: r.left + dx, top: r.top + dy }; host.style.left = pos.left + "px"; host.style.top = pos.top + "px"; } };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (far) { chrome.storage.local.set({ barPos: pos }); place(root.querySelector(".b,.dot")); } else if (onTap) onTap(); }; addEventListener("pointermove", mv); addEventListener("pointerup", up);
    });
  }
  const pick = (label, list) => { const s = el("select"); s.setAttribute("aria-label", label); for (const [val, t] of list) { const o = el("option", "", t); o.value = val; s.append(o); } return s; };
  const REASON = ["Đi vệ sinh", "Uống nước", "Mệt", "Việc gia đình", "Máy bị lỗi", "Khác"].map(t => [t, t]);
  // Các bước nhỏ trong bảng: xin nghỉ, xin rời lớp, thoát khẩn cấp
  const SUB = {
    break(box) { const why = pick("Lý do", REASON), min = pick("Số phút", [...new Set([5, 10, 15, F().breakMin || 5])].sort((a, b) => a - b).map(n => [n, n + " phút"])), r = el("div", "r"); min.value = F().breakMin || 5; r.style.marginTop = "8px"; r.append(why, min); const w = el("div", "w"); w.append(button("Gửi cô", "go", async () => { const x = await send("request", { kind: "break", reason: why.value, minutes: +min.value }); if (x?.error) return x; sub = ""; return { said: "Đã gửi cô, em đợi cô trả lời nhé." }; }), step("Quay lại", "s", "")); box.append(el("p", "h", "Xin nghỉ giải lao"), r, w); },
    leave(box) { const why = pick("Lý do", REASON), r = el("div", "r"), w = el("div", "w"); r.style.marginTop = "8px"; r.append(why); w.append(button("Gửi cô", "go", async () => { const x = await send("request", { kind: "leave", reason: why.value }); if (x?.error) return x; sub = ""; return { said: "Đã gửi cô, em đợi cô trả lời nhé." }; }), step("Quay lại", "s", "")); box.append(el("p", "h", "Xin rời lớp"), r, w); },
    exit(box) { const why = pick("Lý do", [["", "Chọn lý do (không bắt buộc)"], ...REASON]), r = el("div", "r"), w = el("div", "w"); r.style.marginTop = "8px"; r.append(why); w.append(go("Thoát ngay", "go", "exit", { get reason() { return why.value; } }), step("Ở lại lớp", "s", "")); box.append(el("p", "h", "Thoát khẩn cấp?"), el("p", "", "Giám sát và mọi giới hạn dừng ngay. Cô sẽ được báo là em đã thoát."), r, w); }
  };
  function draw(u) {
    ui = u; clearTimeout(collapseT); if (!u) return host.remove(); if (u.final) { sub = ""; } if (mustOpen(u)) open = true;
    const f = F(), cls = u.phase + (u.off ? " off" : "");
    if (open) {
      const box = el("div", "b " + cls), r = el("div", "r"), t = el("div", "t"), w = el("div", "w"); box.setAttribute("role", "region"); box.setAttribute("aria-label", "Lớp học Meet"); const L = line();
      t.append(el("b", "", u.final || u.phase === "wait" ? u.title : L[0]), el("span", "", u.final || u.phase === "wait" ? "" : L.slice(1).join(" · "))); r.append(el("span", "d"), t);
      if (!mustOpen(u)) { const x = el("button", "x", "–"); x.type = "button"; x.title = "Thu nhỏ"; x.setAttribute("aria-label", "Thu nhỏ"); x.onclick = ev => { ev.stopPropagation(); open = false; draw(ui); }; r.append(x); } box.append(r);
      if (sub && SUB[sub]) SUB[sub](box);
      else {
        if (u.info && ["share", "wait", "done", "paused", "break"].includes(u.phase)) box.append(el("p", "", u.info));
        if (f.state === "WAITING_CONSENT" && f.asked !== "refused") { box.append(el("p", "h", "Cô mời em bật chế độ tập trung"), el("p", "", "Em ở lại phòng Meet, chỉ mở trang cô cho phép tới hết giờ. Tab em mở từ trước không bị đóng.")); w.append(go("Đồng ý", "go", "consent", { ok: true }), go("Không", "s", "consent", { ok: false })); }
        else if (f.needFull) { box.append(el("p", "", "Cô yêu cầu học ở chế độ toàn màn hình.")); w.append(go("Vào toàn màn hình", "go", "full")); }
        if (u.phase === "share") w.append(go("Chia sẻ màn hình", "go", "share")); if (u.again) w.append(go("Quay lại lớp", "go", "start"));
        if (f.sites && f.sites.length && !u.final) { box.append(el("p", "h", "Trang cô cho phép")); const s = el("div", "w"); f.sites.slice(0, 8).forEach((y, i) => s.append(go(y.l + (y.x ? ` · ${left(y.x)}` : ""), "s", "open", { i }))); box.append(s); }
        if (f.req && f.req.status === "PENDING") { box.append(el("p", "", f.req.kind === "break" ? "Đang chờ cô trả lời yêu cầu nghỉ." : "Đang chờ cô trả lời yêu cầu rời lớp.")); w.append(go("Huỷ yêu cầu", "s", "cancel")); }
        else if (!u.final && u.phase !== "wait" && f.state !== "BREAK" && f.state !== "WAITING_CONSENT") { if (f.req && f.req.status === "REJECTED") box.append(el("p", "", f.req.kind === "break" ? "Cô chưa đồng ý cho nghỉ lúc này." : "Cô chưa đồng ý cho rời lớp lúc này.")); if (f.breaks) w.append(step("Xin nghỉ", "", "break")); w.append(step("Xin rời lớp", "", "leave")); }
        if (!u.final && u.phase !== "wait") w.append(step("Thoát khẩn cấp", "q", "exit")); if (w.children.length) box.append(w);
      }
      const bad = msg || u.err || "", live = el("p", bad ? "err" : "ok", bad || f.tip || said.trim()); live.setAttribute("role", "status"); if (live.textContent) box.append(live);
      root.replaceChildren(el("style", "", css), box); drag(t); if (!mustOpen(u)) collapseT = setTimeout(() => { if (!root.activeElement) { open = false; said = ""; draw(ui); } }, 9000);
    } else {
      const dot = el("div", "dot " + cls), L = line(); dot.tabIndex = 0; dot.setAttribute("role", "button"); dot.setAttribute("aria-label", L.join(", ") + ". Đang được giám sát trong giờ học. Bấm để mở."); dot.append(el("span", "d")); L.forEach((t, i) => { if (i) dot.append(el("i", "", "|")); dot.append(el("span", "", t)); });
      dot.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open = true; draw(ui); } }; root.replaceChildren(el("style", "", css), dot); drag(dot, () => { open = true; draw(ui); });
    }
    if (!host.isConnected) document.documentElement.append(host); place(root.querySelector(".b,.dot")); if (u.final && !u.again) setTimeout(() => { if (ui === u) host.remove(); }, 15000);
  }
  chrome.storage.local.get("barPos").then(d => { pos = d.barPos || null; });
  // Đang chọn lý do hay gõ dở thì không vẽ lại, kẻo mất lựa chọn
  chrome.runtime.onMessage.addListener(m => { if (!m?.ui || m.ui.code !== room) return; if (m.ui.focus?.tip) open = true; if (sub && !m.ui.final && root.activeElement) ui = m.ui; else draw(m.ui); });
  setInterval(() => { if (ui && !open && !document.hidden && !ui.final) draw(ui); }, 20000); // cập nhật số phút còn lại
  // Chuyển tab hoặc đổi cửa sổ: báo cho phần giám sát kiểm tra lại ngay, không đợi nhịp 1 giây.
  const ping = () => { if (ui && !ui.final) chrome.runtime.sendMessage({ to: "control", do: "recheck" }).catch(() => {}); };
  document.addEventListener("visibilitychange", ping); addEventListener("blur", ping); addEventListener("focus", ping);
  send("ui").then(r => { if (r?.ui) draw(r.ui); });
})();
