// Lấy tên em đang dùng trên Meet ở màn chuẩn bị vào phòng. Chỉ chạy khi em đã vào bằng link lớp.
(async () => {
  const room = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/.exec(location.pathname)?.[1]; if (!room) return;
  const { token, rooms = [] } = await chrome.storage.local.get(["token", "rooms"]); if (!token || !rooms.includes(room)) return;
  const read = () => {
    if (![...document.querySelectorAll("button")].some(b => b.offsetParent && /^(tham gia ngay|yêu cầu tham gia|join now|ask to join)/i.test(b.innerText.trim()))) return null;
    const found = new Set();
    for (const e of document.querySelectorAll("div,span")) {
      if (e.children.length || !e.offsetParent) continue;
      const t = e.textContent.trim();
      if (t.length < 2 || t.length > 60 || t.includes("@") || /máy ảnh|micrô|camera|microphone|trình bày|present/i.test(t)) continue;
      if (e.closest("button,[role=button],a,i,[role=tooltip],[role=heading],h1,h2,[aria-live],[role=status],[role=dialog],header")) continue;
      found.add(t);
    }
    return found.size === 1 ? [...found][0] : null; // không chắc thì thôi, bảng giám sát sẽ hỏi em
  };
  let last = "", n = 0;
  const timer = setInterval(() => {
    const name = read();
    if (name && name === last) { clearInterval(timer); chrome.runtime.sendMessage({ type: "name", name }).catch(() => {}); }
    last = name || ""; if (++n > 300) clearInterval(timer);
  }, 1000);
})();
