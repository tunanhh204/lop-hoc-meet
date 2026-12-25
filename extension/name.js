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
  // So nguyên từ, không so từng mẩu: "loa" không được loại mất bạn tên Loan.
  const UIWORD = /(?<!\p{L})(máy ảnh|micrô|camera|microphone|trình bày|present|tham gia|join|sẵn sàng|ready|bật|tắt|cài đặt|settings|đang|chờ|khác|loa|speaker|tài khoản|account|cuộc họp|meeting)(?!\p{L})/iu;
  const isName = t => t.length >= 2 && t.length <= 60 && /\p{L}{2}/u.test(t) && !t.includes("@") && !/\d{1,2}:\d{2}/.test(t) && !UIWORD.test(t);
  const skip = e => e.closest("button,[role=button],a,i,[role=tooltip],[role=heading],h1,h2,[aria-live],[role=status],[role=dialog],header");
  // Tên nằm trên khung xem trước camera, cùng khối với nút micrô. Chỉ tìm trong khối đó nên chữ khác trên trang
  // (dòng quảng cáo Gemini, tên bạn đang ở trong phòng) không lẫn vào. Đã xem trên Meet thật ngày 25/12/2026.
  const read = () => {
    const mic = document.querySelector("[data-is-muted]") || [...document.querySelectorAll("button,[role=button]")].find(b => /micrô|microphone/i.test(b.getAttribute("aria-label") || ""));
    for (let e = mic, i = 0; e && e !== document.body && i < 10; e = e.parentElement, i++) {
      const names = new Set([...e.querySelectorAll("div,span")].filter(x => !x.children.length && x.offsetParent && !skip(x) && isName(x.textContent.trim())).map(x => x.textContent.trim()));
      if (names.size) return names.size === 1 ? [...names][0] : null; // nhiều đoạn giống tên: không chắc thì thôi
    }
    return null;
  };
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
