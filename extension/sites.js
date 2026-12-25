// Website được phép: dùng chung cho tiện ích và máy chủ để hai bên luôn hiểu giống nhau.
// Mẫu là "ten-mien" (kể cả tên miền con) hoặc "ten-mien/duong-dan" (bắt đầu bằng đường dẫn đó).
const Sites = (() => {
  // Luôn mở: phòng Meet, trang đăng nhập Google và trang chuyển hướng của Google (link bấm từ khung chat Meet đi qua đây).
  const ALWAYS = ["meet.google.com", "accounts.google.com", "accounts.google.com.vn", "accounts.youtube.com", "www.google.com/url"];
  const TOO_WIDE = /^(com|net|org|edu|gov|vn|io|co|info|app|dev|(com|net|org|edu|gov|ac|int|biz|info|name|pro|health)\.vn|co\.uk|com\.au)$/;
  // Chuẩn hoá thứ cô gõ hoặc dán. Trả về null nếu không phải địa chỉ web.
  function clean(raw) {
    const s = String(raw || "").trim(); if (!s || s.length > 500 || /\s/.test(s)) return null;
    let u; try { u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/]+:\d+(\/|$)/.test(s) ? s : "https://" + s); } catch { return null; }
    if (u.protocol !== "https:" && u.protocol !== "http:" || u.username || u.password) return null;
    const h = u.hostname.toLowerCase().replace(/\.$/, "").replace(/^www\./, "");
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*[a-z0-9]$/.test(h) || TOO_WIDE.test(h)) return null;
    const path = (u.pathname + u.search).replace(/[|^*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()); return path === "/" ? h : u.hostname.toLowerCase() + path;
  }
  const hit = (u, p) => { const i = p.indexOf("/"), host = i < 0 ? p : p.slice(0, i); if (u.hostname !== host && !u.hostname.endsWith("." + host)) return false; return i < 0 || (u.pathname + u.search).startsWith(p.slice(i)); };
  // url có nằm trong danh sách không. list: [{ p: [mẫu], x: hạn (ms) hoặc null }]
  function allowed(url, list, now = Date.now(), extra = []) {
    let u; try { u = new URL(url); } catch { return false; } if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return [...ALWAYS, ...extra].some(p => hit(u, p)) || (list || []).some(s => (!s.x || s.x > now) && s.p.some(p => hit(u, p)));
  }
  // Luật tạm của Chrome: chỉ chặn trang chính (main_frame), không đụng camera, micro, trình chiếu hay tài nguyên của Meet.
  // skip: các tab em đã mở trước giờ học, để không làm hỏng trang đang có dữ liệu chưa lưu.
  function rules(list, skip = [], now = Date.now(), extra = []) {
    const all = [...ALWAYS, ...extra, ...(list || []).filter(s => !s.x || s.x > now).flatMap(s => s.p)], hosts = [...new Set(all.filter(p => !p.includes("/")))], urls = [...new Set(all.filter(p => p.includes("/")))];
    return [{ id: 1, priority: 1, action: { type: "block" }, condition: { resourceTypes: ["main_frame"], excludedRequestDomains: hosts, ...(skip.length ? { excludedTabIds: skip } : {}) } },
      ...urls.map((p, i) => ({ id: i + 2, priority: 2, action: { type: "allow" }, condition: { resourceTypes: ["main_frame"], urlFilter: "||" + p, isUrlFilterCaseSensitive: true } }))];
  }
  // Nút thêm nhanh trên trang của cô
  const PRESETS = [["Google Drive", ["drive.google.com"]], ["Google Docs", ["docs.google.com/document/"]], ["Google Sheets", ["docs.google.com/spreadsheets/"]], ["Google Slides", ["docs.google.com/presentation/"]], ["Google Forms", ["docs.google.com/forms/", "forms.gle"]], ["Google Classroom", ["classroom.google.com"]], ["YouTube", ["youtube.com", "youtu.be"]]];
  return { ALWAYS, PRESETS, clean, allowed, rules };
})();
if (typeof module !== "undefined") module.exports = Sites;
