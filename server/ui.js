// Bấm nút: hiện vòng xoay, khoá nút và cả khối chứa nút, làm mờ phần xung quanh. Xong mới mở lại, nên không gửi trùng.
async function busy(b, fn, label) {
  const area = b.closest("form,dialog,tr,.st,.card,header,main") || b.parentElement;
  if (b.getAttribute("aria-busy") || area.dataset.busy) return;
  const old = [...b.childNodes], focused = document.activeElement === b || area.contains(document.activeElement), t0 = performance.now(), faded = [], was = area.inert;
  const spin = document.createElement("span"), text = document.createElement("span"); spin.className = "spin"; spin.setAttribute("aria-hidden", "true"); text.textContent = label || b.textContent.trim();
  b.style.minWidth = b.offsetWidth + "px"; b.replaceChildren(spin, text); b.disabled = true; b.setAttribute("aria-busy", "true"); area.dataset.busy = "1"; area.inert = true;
  const top = b.closest(".lg") || area; // trang đăng nhập: mờ cả tiêu đề trong khung
  for (let n = b; n && n !== top; n = n.parentElement) for (const s of n.parentElement.children) if (s !== n) { s.setAttribute("data-fade", ""); faded.push(s); }
  try { return await fn(t => { text.textContent = t; }); }
  finally {
    const left = 350 - (performance.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left)); // đủ lâu để mắt kịp thấy, không chớp
    faded.forEach(s => s.removeAttribute("data-fade")); area.inert = was; delete area.dataset.busy;
    b.replaceChildren(...old); b.disabled = false; b.removeAttribute("aria-busy"); b.style.minWidth = ""; if (focused && b.isConnected && b.offsetParent) b.focus({ preventScroll: true });
  }
}
