// Thanh nhỏ trên trang Meet: em luôn thấy mình đang được giám sát và dừng được ngay. Không tắt được thanh khi đang ghi nhận.
(() => {
  const room = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/.exec(location.pathname)?.[1]; if (!room) return;
  const host = document.createElement("div"), root = host.attachShadow({ mode: "closed" }); let hide, box;
  host.style.cssText = "all:initial;position:fixed;left:12px;top:12px;z-index:2147483646";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const send = (what, x) => chrome.runtime.sendMessage({ to: "control", do: what, ...x }).catch(() => ({ error: "Em tải lại trang Meet nhé." }));
  const button = (text, cls, fn) => { const b = el("button", cls, text); b.type = "button"; b.onclick = async () => { b.disabled = true; const r = await fn(); if (r?.error) box.append(el("p", "err", r.error)); b.disabled = false; }; return b; };
  const css = `.b{font:13px/1.45 "Segoe UI",system-ui,sans-serif;color:#422833;background:#fffafb;border:1px solid #f3c3d1;border-radius:14px;box-shadow:0 4px 16px #0004;padding:7px 8px 7px 12px;max-width:430px;box-sizing:border-box}.r{display:flex;align-items:center;gap:9px}.d{width:9px;height:9px;border-radius:50%;background:#b9a3ab;flex:none}.rec .d{background:#e0245e}.on .d{background:#2f9e44}.share .d,.paused .d{background:#f08c00}b{font-weight:600;flex:1;white-space:nowrap}p{margin:4px 0 2px}.err{color:#b3123f;font-weight:600}
    button{font:600 12.5px "Segoe UI",system-ui,sans-serif;border:1px solid #ecc3cf;border-radius:9px;background:#fff;color:#ab2350;padding:5px 11px;cursor:pointer;white-space:nowrap}button:disabled{opacity:.5}.go{background:#d92c65;border-color:#d92c65;color:#fff}button:focus-visible,input:focus-visible{outline:3px solid #7aa7ff;outline-offset:1px}input{font:inherit;flex:1;min-width:0;padding:5px 9px;border:1px solid #dfc3ce;border-radius:9px}`;
  function draw(ui) {
    clearTimeout(hide); if (!ui) return host.remove();
    box = el("div", "b " + ui.phase); box.setAttribute("role", "status"); const r = el("div", "r"); r.append(el("span", "d"), el("b", "", ui.title));
    if (ui.phase === "share") r.append(button("Chia sẻ màn hình", "go", () => send("share")));
    if (["rec", "on", "share", "paused"].includes(ui.phase)) r.append(button("Dừng ngay", "", () => send("stop")));
    if (ui.again) r.append(button("Bật lại", "go", () => send("start")));
    box.append(r); box.title = ui.info || "";
    if (ui.info && ["share", "wait", "done", "paused"].includes(ui.phase)) box.append(el("p", "", ui.info));
    if (ui.needName || (!ui.name && ["rec", "on", "share"].includes(ui.phase))) { const f = el("div", "r"), i = el("input"); i.placeholder = "Họ và tên của em"; i.maxLength = 60; i.setAttribute("aria-label", "Họ và tên của em"); i.onkeydown = e => e.stopPropagation(); f.append(i, button("Lưu tên", "go", () => send("name", { name: i.value }))); box.append(f); }
    if (ui.err) box.append(el("p", "err", ui.err));
    root.replaceChildren(el("style", "", css), box); if (!host.isConnected) document.documentElement.append(host);
    if (ui.final && !ui.again) hide = setTimeout(() => host.remove(), 8000);
  }
  chrome.runtime.onMessage.addListener(m => { if (m?.ui && m.ui.code === room) draw(m.ui); });
  send("ui").then(r => { if (r?.ui) draw(r.ui); });
})();
