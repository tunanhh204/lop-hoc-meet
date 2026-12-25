// Lấy tên và ảnh tài khoản em đang dùng trên Meet ở màn chuẩn bị vào phòng. Chỉ chạy khi em đã vào bằng link lớp.
(async () => {
  const room = /^\/([a-z]{3}-[a-z]{4}-[a-z]{3})/.exec(location.pathname)?.[1]; if (!room) return;
  const { token, rooms = [] } = await chrome.storage.local.get(["token", "rooms"]); if (!token || !rooms.includes(room)) return;
  const waiting = () => [...document.querySelectorAll("button")].some(b => b.offsetParent && /^(tham gia ngay|yêu cầu tham gia|join now|ask to join)/i.test(b.innerText.trim()));
  // Chỉ lấy ảnh nằm cạnh email của em ở góc trên. Màn này có thể hiện ảnh bạn khác đang trong phòng, nên không chắc thì bỏ qua.
  const readPic = () => {
    const mail = [...document.querySelectorAll("div,span")].filter(e => !e.children.length && e.offsetParent && /^\S+@\S+\.\S+$/.test(e.textContent.trim())); if (mail.length !== 1) return null;
    for (let e = mail[0].parentElement, i = 0; e && e !== document.body && i < 6; e = e.parentElement, i++) {
      const pics = [...new Set([...e.querySelectorAll("img")].map(x => x.src).filter(x => /^https:\/\/[\w-]+\.googleusercontent\.com\//.test(x)))];
      if (pics.length) return pics.length === 1 ? pics[0] : null;
    }
    return null;
  };
  const UIWORD = /máy ảnh|micrô|camera|microphone|trình bày|present|tham gia|join|sẵn sàng|ready|bật|tắt|cài đặt|settings|đang|chờ|khác|loa|speaker/i;
  const isName = t => t.length >= 2 && t.length <= 60 && !t.includes("@") && !/\d{2,}/.test(t) && !UIWORD.test(t);
  const skip = e => e.closest("button,[role=button],a,i,[role=tooltip],[role=heading],h1,h2,[aria-live],[role=status],[role=dialog],header");
  // Tên nằm ngay cạnh email tài khoản ở góc trên: bám vào khối tài khoản cho chắc, ít lấy nhầm.
  const nearEmail = () => {
    const mails = [...document.querySelectorAll("div,span")].filter(e => !e.children.length && e.offsetParent && /^\S+@\S+\.\S+$/.test(e.textContent.trim()));
    if (mails.length !== 1) return null;
    for (let e = mails[0].parentElement, i = 0; e && e !== document.body && i < 5; e = e.parentElement, i++) {
      const names = [...new Set([...e.querySelectorAll("div,span")].filter(x => !x.children.length && x.offsetParent && !skip(x) && isName(x.textContent.trim())).map(x => x.textContent.trim()))];
      if (names.length) return names.length === 1 ? names[0] : null; // nhiều ứng viên trong khối: dừng, tránh nhầm
    }
    return null;
  };
  // Dự phòng: cả màn chuẩn bị chỉ có đúng một đoạn chữ trông giống tên.
  const onlyOne = () => {
    const found = new Set();
    for (const e of document.querySelectorAll("div,span")) { if (e.children.length || !e.offsetParent || skip(e)) continue; const t = e.textContent.trim(); if (isName(t)) found.add(t); }
    return found.size === 1 ? [...found][0] : null;
  };
  const read = () => nearEmail() || onlyOne(); // không chắc thì thôi; em vẫn vào Meet bình thường, cô có thể thấy "Học sinh chưa có tên"
  let last = "", lastPic = "", named = false, pictured = false, n = 0;
  const send = m => chrome.runtime.sendMessage(m).catch(() => {});
  const timer = setInterval(() => {
    if (waiting()) {
      const name = named ? null : read(), pic = pictured ? null : readPic();
      if (name && name === last) { named = true; send({ type: "name", name }); } last = name || "";
      if (pic && pic === lastPic) { pictured = true; send({ type: "photo", url: pic }); } lastPic = pic || "";
    } else last = lastPic = "";
    if (named && pictured || ++n > 300) clearInterval(timer);
  }, 1000);
})();
