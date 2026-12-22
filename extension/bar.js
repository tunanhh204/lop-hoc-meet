// Dấu hiệu nhỏ trên trang Meet: em luôn biết mình đang được giám sát và dừng được ngay.
// Thu thành một chấm tròn để không vướng; không ẩn hẳn vì điều khoản đã hứa em luôn thấy.
(() => {
  const room = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/.exec(location.pathname)?.[1]; if (!room) return;
  const host = document.createElement("div"), root = host.attachShadow({ mode: "closed" });
  host.style.cssText = "all:initial;position:fixed;left:12px;top:12px;z-index:2147483646";
  let ui = null, open = false, collapseT = null, pos = null;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const send = (what, x) => chrome.runtime.sendMessage({ to: "control", do: what, ...x }).catch(() => ({ error: "Em tải lại trang Meet nhé." }));
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = async e => { e.stopPropagation(); b.disabled = true; const r = await fn(); if (r?.error) draw(ui, r.error); else b.disabled = false; }; return b; };
  const WORD = { rec: "Đang giám sát", on: "Đang giám sát", share: "Chờ chia sẻ", paused: "Tạm ngưng", wait: "Đang kết nối", done: "Đã dừng" };
  const css = `.b{font:13px/1.45 "Segoe UI",system-ui,sans-serif;color:#422833;background:#fffafb;border:1px solid #f3c3d1;border-radius:14px;box-shadow:0 4px 16px #0004;padding:7px 8px 7px 12px;max-width:430px;box-sizing:border-box}.r{display:flex;align-items:center;gap:9px}.d{width:9px;height:9px;border-radius:50%;background:#b9a3ab;flex:none}.rec .d{background:#e0245e;position:relative}.rec .d::after{content:"";position:absolute;inset:0;border-radius:50%;animation:pulse 1.5s ease-out infinite}@keyframes pulse{0%{box-shadow:0 0 0 0 #e0245e99}70%{box-shadow:0 0 0 7px #e0245e00}100%{box-shadow:0 0 0 0 #e0245e00}}.on .d{background:#2f9e44}.share .d,.paused .d{background:#f08c00}b{font-weight:600;flex:1;white-space:nowrap}p{margin:4px 0 2px}.err{color:#b3123f;font-weight:600}
    button{font:600 12.5px "Segoe UI",system-ui,sans-serif;border:1px solid #ecc3cf;border-radius:9px;background:#fff;color:#ab2350;padding:5px 11px;cursor:pointer;white-space:nowrap}button:disabled{opacity:.5}.go{background:#d92c65;border-color:#d92c65;color:#fff}.x{border:0;background:none;color:#9a7b85;font-size:17px;line-height:1;padding:2px 4px;cursor:pointer}button:focus-visible,input:focus-visible,.dot:focus-visible{outline:3px solid #7aa7ff;outline-offset:1px}input{font:inherit;flex:1;min-width:0;padding:5px 9px;border:1px solid #dfc3ce;border-radius:9px}
    .dot{display:flex;align-items:center;gap:7px;background:#fffafb;border:1px solid #f3c3d1;border-radius:999px;box-shadow:0 3px 12px #0003;padding:6px 11px 6px 9px;cursor:pointer;touch-action:none}.dot .d{width:11px;height:11px}.dot span{font:600 12px "Segoe UI",system-ui,sans-serif;color:#6a4b54}`;
  const near = (ui, phase) => ui && ui.phase === phase;
  const mustOpen = u => !u ? false : u.phase === "share" || !!u.err || !!u.needName || (u.final ? !!u.again : (!u.name && (u.phase === "rec" || u.phase === "on")));

  function place(box) {
    if (!pos) return; const w = box.offsetWidth, h = box.offsetHeight;
    host.style.left = Math.max(6, Math.min(innerWidth - w - 6, pos.left)) + "px";
    host.style.top = Math.max(6, Math.min(innerHeight - h - 6, pos.top)) + "px";
  }
  // Kéo để em dời chấm/thanh ra khỏi chỗ che. Kéo nhẹ thì tính là bấm.
  function drag(handle, onTap) {
    handle.addEventListener("pointerdown", e => {
      if (e.target.closest("button,input")) return; e.preventDefault();
      const r = host.getBoundingClientRect(), x0 = e.clientX, y0 = e.clientY; let far = false;
      const mv = ev => { const dx = ev.clientX - x0, dy = ev.clientY - y0; if (Math.hypot(dx, dy) > 4) far = true; if (far) { pos = { left: r.left + dx, top: r.top + dy }; host.style.left = pos.left + "px"; host.style.top = pos.top + "px"; } };
      const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (far) { chrome.storage.local.set({ barPos: pos }); place(root.querySelector(".b,.dot")); } else if (onTap) onTap(); };
      addEventListener("pointermove", mv); addEventListener("pointerup", up);
    });
  }

  function draw(u, extraErr) {
    ui = u; clearTimeout(collapseT); if (!u) return host.remove();
    const err = extraErr || u.err;
    if (mustOpen(u)) open = true;
    if (open) {
      const box = el("div", "b " + u.phase); box.setAttribute("role", "status");
      const r = el("div", "r"); r.append(el("span", "d"), el("b", "", u.title));
      if (u.phase === "share") r.append(button("Chia sẻ màn hình", "go", () => send("share")));
      if (["rec", "on", "share", "paused"].includes(u.phase)) r.append(button("Dừng ngay", "", () => send("stop")));
      if (u.again) r.append(button("Bật lại", "go", () => send("start")));
      if (!mustOpen(u)) { const x = el("button", "x", "–"); x.type = "button"; x.title = "Thu nhỏ"; x.setAttribute("aria-label", "Thu nhỏ"); x.onclick = ev => { ev.stopPropagation(); open = false; draw(ui); }; r.append(x); }
      box.append(r); box.title = u.info || "";
      if (u.info && ["share", "wait", "done", "paused"].includes(u.phase)) box.append(el("p", "", u.info));
      if (u.needName || (!u.name && ["rec", "on", "share"].includes(u.phase))) { const f = el("div", "r"), i = el("input"); i.placeholder = "Họ và tên của em"; i.maxLength = 60; i.setAttribute("aria-label", "Họ và tên của em"); i.onkeydown = e => e.stopPropagation(); f.append(i, button("Lưu tên", "go", () => send("name", { name: i.value }))); box.append(f); }
      if (err) box.append(el("p", "err", err));
      root.replaceChildren(el("style", "", css), box); drag(box.querySelector("b"));
      if (!mustOpen(u)) collapseT = setTimeout(() => { open = false; draw(ui); }, 6000);
    } else {
      const dot = el("div", "dot " + u.phase); dot.tabIndex = 0; dot.setAttribute("role", "button");
      dot.setAttribute("aria-label", "Đang được giám sát trong giờ học. Bấm để mở và dừng.");
      dot.append(el("span", "d"), el("span", "", WORD[u.phase] || "Giám sát"));
      dot.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open = true; draw(ui); } };
      root.replaceChildren(el("style", "", css), dot); drag(dot, () => { open = true; draw(ui); });
    }
    if (!host.isConnected) document.documentElement.append(host);
    place(root.querySelector(".b,.dot"));
    if (u.final && !u.again) setTimeout(() => host.remove(), 8000);
  }
  chrome.storage.local.get("barPos").then(d => { pos = d.barPos || null; });
  chrome.runtime.onMessage.addListener(m => { if (m?.ui && m.ui.code === room) draw(m.ui); });
  // Chuyển tab hoặc đổi cửa sổ: báo cho phần giám sát kiểm tra lại ngay, không đợi nhịp 1 giây.
  const ping = () => chrome.runtime.sendMessage({ to: "control", do: "recheck" }).catch(() => {});
  document.addEventListener("visibilitychange", ping); addEventListener("blur", ping); addEventListener("focus", ping);
  send("ui").then(r => { if (r?.ui) draw(r.ui); });
})();
