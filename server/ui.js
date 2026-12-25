// Bấm nút: hiện vòng xoay, khoá nút và cả khối chứa nút, ô nhập xám lại. Xong mới mở lại, nên không gửi trùng.
async function busy(b, fn) {
  const area = b.closest("form,dialog,tr,.st,.card,header,main") || b.parentElement;
  if (b.getAttribute("aria-busy") || area.dataset.busy) return;
  const old = [...b.childNodes], focused = document.activeElement === b || area.contains(document.activeElement), t0 = performance.now(), was = area.inert;
  const spin = document.createElement("span"), text = document.createElement("span"); spin.className = "spin"; spin.setAttribute("aria-hidden", "true"); text.textContent = "Đang xử lý...";
  b.style.minWidth = b.offsetWidth + "px"; b.replaceChildren(spin, text); b.disabled = true; b.setAttribute("aria-busy", "true"); area.dataset.busy = "1"; area.inert = true;
  try { return await fn(t => { text.textContent = t; }); }
  finally {
    const left = 350 - (performance.now() - t0); if (left > 0) await new Promise(r => setTimeout(r, left)); // đủ lâu để mắt kịp thấy, không chớp
    area.inert = was; delete area.dataset.busy;
    b.replaceChildren(...old); b.disabled = false; b.removeAttribute("aria-busy"); b.style.minWidth = ""; if (focused && b.isConnected && b.offsetParent) b.focus({ preventScroll: true });
  }
}

// Trình duyệt em đang dùng. Mọi trình duyệt cùng nhân Chromium (Chrome, Cốc Cốc, Edge, Brave, Opera) dùng chung một tiện ích và đều hiểu địa chỉ chrome://extensions.
const OLDEST = 116; // bằng minimum_chrome_version trong extension/manifest.json
function browser() {
  const u = navigator.userAgent, b = (navigator.userAgentData?.brands || []).map(x => x.brand).join(" "), v = +(/Chrom(?:e|ium)\/(\d+)/.exec(u) || [])[1] || 0;
  const use = (name, x) => ({ name, v, ok: v >= OLDEST, page: "chrome://extensions", help: "chrome://settings/help", dev: "Chế độ dành cho nhà phát triển", at: "ở góc trên bên phải", ...x });
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1) return { name: "Điện thoại", phone: true }; // iPad đời mới tự nhận là máy Mac
  if (/coc[ _]?coc/i.test(u + b)) return use("Cốc Cốc"); if (navigator.brave) return use("Brave");
  // own: trang tiện ích do hãng tự làm, chưa thử kéo thả được ở đó nên mở sẵn cách làm thứ hai
  if (/Edg\//.test(u)) return use("Microsoft Edge", { page: "edge://extensions", help: "edge://settings/help", dev: "Chế độ nhà phát triển", at: "ở cột bên trái", own: true }); if (/OPR\//.test(u)) return use("Opera", { help: "", own: true });
  return v ? use("Chrome") : { name: /Firefox\//.test(u) ? "Firefox" : /Safari\//.test(u) ? "Safari" : "Trình duyệt này" };
}
// Nút có data-copy: bấm là chép. Gắn cho cả cửa sổ nhỏ mở từ trang.
function copies(w) {
  w.document.addEventListener("click", async e => {
    const b = e.target.closest("[data-copy]"); if (!b) return; const old = b.dataset.old || (b.dataset.old = b.textContent);
    try { await w.navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Đã chép"; } catch { b.textContent = "Em bôi đen rồi chép nhé"; } setTimeout(() => { b.textContent = old; }, 2500);
  });
}
copies(window);
