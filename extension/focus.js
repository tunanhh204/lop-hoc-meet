// Chế độ tập trung trên máy em. Chỉ dùng API chính thức của Chrome: KHÔNG chặn được phím tắt của máy, ứng dụng khác hay trình duyệt khác.
// Trạng thái nằm trong chrome.storage.session: nền tiện ích bị Chrome tắt vẫn còn, còn đóng Chrome là sạch, không giữ giới hạn qua lần mở sau.
const Focus = (() => {
  const GRACE = 180000; // mất kết nối máy chủ 3 phút thì tự gỡ mọi giới hạn
  const BLANK = /^(?!https?:)[a-z-]+:\/\/(newtab|new-tab-page|startpage|local-ntp)/, WEB = /^https?:/;
  const EDGE = /Edg\//.test(navigator.userAgent) ? "ntp.msn.com/edge/ntp" : ""; // tab trống của Edge thật ra là một trang web: coi như tab trống, và không chặn nó
  let S, chain = Promise.resolve(); const last = {}, changed = new Set();
  const load = async () => { if (S === undefined) S = (await chrome.storage.session.get("focus")).focus || null; return S; };
  const save = () => chrome.storage.session.set({ focus: S });
  const serial = fn => { const p = chain.then(load).then(fn); chain = p.catch(e => console.warn("Tập trung:", e.message)); return p; }; // làm lần lượt, không chồng nhau
  const on = () => !!S && S.state === "ACTIVE" && Date.now() < S.until && Date.now() < S.lease;
  const tell = () => changed.forEach(f => f());
  const tab = id => chrome.tabs.get(id).catch(() => null), origin = u => { try { return new URL(u).origin; } catch { return ""; } };
  const page = (mode, x = "") => chrome.runtime.getURL("page.html") + "#" + mode + (x ? "=" + encodeURIComponent(x) : "");
  // Chrome tạm từ chối sửa tab khi em đang kéo tab: thử lại vài lần
  const patient = async fn => { for (let i = 0; ; i++) try { return await fn(); } catch (e) { if (i > 7 || !/dragging|cannot be edited/i.test(e.message)) return null; await new Promise(r => setTimeout(r, 250)); } };
  const meetTab = async () => { const a = (await meetTabs()).filter(t => S && MEET.exec(t.url)[1] === S.code); return a.find(t => t.id === S.meet) || a.find(t => t.active) || a[0] || null; };

  // ---- Sự kiện gửi cho cô: xếp hàng, có mã riêng nên gửi lại không bị ghi trùng. Không kèm địa chỉ trang. ----
  async function event(type, sec) {
    if (!S || !S.ses) return; const now = Date.now(); if (sec === undefined && now - (last[type] || 0) < 2500) return; last[type] = now;
    const { evq = [] } = await chrome.storage.session.get("evq"); evq.push({ id: crypto.randomUUID().replaceAll("-", "").slice(0, 20), type, at: now, ses: S.ses, ...(sec === undefined ? {} : { sec }) });
    await chrome.storage.session.set({ evq: evq.slice(-200) });
  }
  const queue = async () => ((await chrome.storage.session.get("evq")).evq || []).slice(0, 40);
  const sent = async list => { if (!list.length) return; const ids = new Set(list.map(e => e.id)), { evq = [] } = await chrome.storage.session.get("evq"); await chrome.storage.session.set({ evq: evq.filter(e => !ids.has(e.id)) }); };

  // ---- Luật chặn website (chỉ trang chính của tab, không đụng camera, micro, trình chiếu) ----
  async function rules() {
    const want = on() && S.cfg.sites ? Sites.rules(S.sites, Object.keys(S.base).map(Number), Date.now(), [HOST, EDGE].filter(Boolean)) : [], cur = await chrome.declarativeNetRequest.getSessionRules();
    if (!want.length && !cur.length || want.length && S.ruleKey === JSON.stringify(want) && cur.length === want.length) return;
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: cur.map(r => r.id), addRules: want }); if (S) S.ruleKey = JSON.stringify(want);
  }
  const kind = t => {
    const url = t.pendingUrl || t.url || ""; if (!url || url === "about:blank") return "unknown"; if (url.startsWith(chrome.runtime.getURL(""))) return "own";
    const m = MEET.exec(url); if (m) return m[1] === S.code ? "meet" : S.cfg.room ? "room" : "ok";
    if (BLANK.test(url) || EDGE && url.startsWith("https://" + EDGE)) return "blank"; if (!WEB.test(url)) return "free"; // trang của Chrome (tiện ích, cài đặt): không bao giờ can thiệp
    return Sites.allowed(url, S.sites, Date.now(), [HOST]) ? "ok" : "other";
  };

  // ---- Bật, tắt ----
  async function start() {
    // Tab đang mở sẵn là của riêng em: ghi nhớ để không đóng, không chuyển trang, không chặn (có thể còn dữ liệu chưa lưu).
    const m = await meetTab(); S.meet = m ? m.id : 0; S.base = {}; for (const t of await chrome.tabs.query({})) if (t.id !== S.meet) S.base[t.id] = origin(t.url) || "x";
    await rules(); await chrome.alarms.create("focus", { periodInMinutes: 0.5 }); await event("FOCUS_ENABLED"); await enforce();
  }
  async function stop(type) {
    if (S) { S.base = {}; S.ruleKey = ""; } await rules(); await chrome.alarms.clear("focus"); if (type) await event(type);
    if (S && S.win) { const w = await chrome.windows.get(S.win.id).catch(() => null); if (w && w.state === "fullscreen") await chrome.windows.update(w.id, { state: S.win.state }).catch(() => {}); S.win = null; }
    const mine = await chrome.tabs.query({ url: chrome.runtime.getURL("page.html") + "*" }), all = await chrome.tabs.query({}); for (const t of mine) if (all.length - mine.length > 0) await chrome.tabs.remove(t.id).catch(() => {}); // dọn trang thông báo của tiện ích
  }
  const apply = (code, ses, p) => serial(async () => {
    const skew = Date.now() - p.now, same = !!S && S.ses === ses; if (same && p.rev < S.rev) return; // lệnh cũ tới trễ
    const was = on(), key = same ? JSON.stringify([S.state, S.sites, S.cfg, S.req, S.asked, S.left]) : "", old = S;
    S = { ...(same ? S : { base: {}, meet: 0, win: null, ruleKey: "" }), code, ses, rev: p.rev, state: p.state, left: !!p.left, cfg: p.cfg, sites: p.sites.map(s => ({ ...s, x: s.x ? s.x + skew : null })), until: p.until + skew, breakUntil: p.breakUntil ? p.breakUntil + skew : 0, asked: p.asked, req: p.req, lease: Date.now() + GRACE };
    const now = on(); if (now && !was) await start(); else if (!now && was) await stop(p.state === "BREAK" ? null : "FOCUS_DISABLED"); else if (now) { await rules(); if (key !== JSON.stringify([S.state, S.sites, S.cfg, S.req, S.asked, S.left])) await enforce(); }
    if (old && same && old.state === "BREAK" && S.state !== "BREAK") await event("BREAK_ENDED");
    await save(); if (key !== JSON.stringify([S.state, S.sites, S.cfg, S.req, S.asked, S.left])) tell();
  });
  // Dừng hẳn: hết buổi, thoát khẩn cấp, rút đồng ý. Không cần mạng, không cần máy chủ trả lời.
  const end = type => serial(async () => { const was = !!S && (on() || (await chrome.declarativeNetRequest.getSessionRules()).length > 0); if (S) S.state = "ENDED"; /* phải đổi trạng thái trước, nếu không luật chặn được dựng lại */ if (was || S) await stop(null); if (type && was) await event(type); S = null; await rules(); await save(); tell(); });
  // Gọi mỗi giây khi đang học và mỗi 30 giây bằng chuông của Chrome: hết hạn hoặc mất kết nối quá lâu thì tự gỡ.
  const guard = () => serial(async () => {
    if (!S) return rules(); const gone = S.sites.filter(s => s.x && s.x <= Date.now()).length;
    if (S.state === "ACTIVE" && !on()) { const over = Date.now() >= S.until; S.state = over ? "EXPIRED" : "OFFLINE"; await stop(over ? "FOCUS_EXPIRED" : "FOCUS_OFFLINE"); await save(); tell(); }
    else if (gone) { S.sites = S.sites.filter(s => !s.x || s.x > Date.now()); await rules(); await save(); if (on()) await enforce(); tell(); }
  });
  const tickGuard = () => { if (S && (S.state === "ACTIVE" && !on() || S.sites.some(s => s.x && s.x <= Date.now()))) guard(); };

  // ---- Đưa em về Meet ----
  async function back() {
    const m = await meetTab(); if (!m) return notice(); await patient(() => chrome.tabs.update(m.id, { active: true }));
    const f = await chrome.windows.getLastFocused().catch(() => null); if (f && f.focused && f.id !== m.windowId) await chrome.windows.update(m.windowId, { focused: true }).catch(() => {}); // chỉ chuyển giữa các cửa sổ Chrome, không giành chỗ của ứng dụng khác
  }
  async function notice() { const [t] = await chrome.tabs.query({ url: chrome.runtime.getURL("page.html") + "*" }); if (t) return patient(() => chrome.tabs.update(t.id, { active: true, url: page("closed") })); if ((await chrome.windows.getAll({ windowTypes: ["normal"] })).length) await chrome.tabs.create({ url: page("closed") }).catch(() => {}); }
  async function enforce() { const w = await chrome.windows.getLastFocused().catch(() => null); if (w && w.focused && w.type === "normal") { const [t] = await chrome.tabs.query({ active: true, windowId: w.id }); if (t) await check(t, true); } }
  async function check(t, quiet) {
    const k = kind(t); if (!S.cfg.tabs || !["other", "blank", "room"].includes(k)) return;
    if (!(t.id in S.base) && (k === "blank" || t.status === "loading" && S.cfg.sites)) return; // tab vừa mở: created() và updated() lo
    const w = await chrome.windows.get(t.windowId).catch(() => null); if (!w || w.type !== "normal") return; if (!quiet) await event("TAB_CHANGED"); await back();
  }
  const activated = id => serial(async () => { if (!on()) return; const t = await tab(id); if (t) await check(t); });
  const focused = id => serial(async () => { if (!on() || id === chrome.windows.WINDOW_ID_NONE) return; const [t] = await chrome.tabs.query({ active: true, windowId: id }); if (t) await check(t); });
  const created = t => serial(async () => {
    if (!on() || kind(t) !== "blank") return; const w = await chrome.windows.get(t.windowId, { populate: true }).catch(() => null); if (!w || w.type !== "normal" || w.incognito) return;
    const alone = w.tabs.length <= 1; if (!(alone ? S.cfg.windows : S.cfg.newTabs)) return; await event(alone ? "NEW_WINDOW_DETECTED" : "NEW_TAB_DETECTED");
    if (!await meetTab()) return patient(() => chrome.tabs.update(t.id, { url: page("closed") })); // chưa mở Meet: không đóng, kẻo tắt mất cả Chrome
    const n = await tab(t.id); if (!n || kind(n) !== "blank") return; await patient(() => chrome.tabs.remove(t.id)); await back(); S.tip = { at: Date.now(), text: alone ? "Cửa sổ mới đã được đóng vì cô đang bật chế độ tập trung." : "Tab mới đã được đóng vì cô đang bật chế độ tập trung." }; tell();
  });
  const updated = (id, ch, t) => serial(async () => {
    if (!on() || !(ch.url || ch.status === "complete")) return; const url = t.url || "";
    if (id in S.base) { if (!ch.url || origin(url) === S.base[id]) return; delete S.base[id]; await rules(); await save(); } // em tự rời trang cũ trong tab có sẵn: từ giờ tính như tab mới
    const k = kind({ url });
    if (k === "room") { await event("ROOM_CHANGED"); const m = await meetTab(); return patient(() => chrome.tabs.update(id, { url: m && m.id !== id ? page("room") : "https://meet.google.com/" + S.code })); }
    if (k !== "other") return; if (S.cfg.sites) { await event("WEBSITE_BLOCKED"); return patient(() => chrome.tabs.update(id, { url: page("blocked", new URL(url).hostname) })); }
    if (S.cfg.tabs && t.active) { await event("TAB_CHANGED"); await back(); }
  });
  const removed = id => serial(async () => { if (!S || S.meet !== id || !on()) return; await new Promise(r => setTimeout(r, 1200)); if (!on() || await meetTab()) return; await event("MEET_CLOSED"); if (S.cfg.tabs || S.cfg.room) await notice(); });

  // ---- Toàn màn hình: em bấm nút, Chrome phóng to cửa sổ; tắt chế độ tập trung thì trả lại như cũ ----
  const full = () => serial(async () => { const m = await meetTab(); if (!m || !S) return; const w = await chrome.windows.get(m.windowId); if (w.state !== "fullscreen") { S.win = { id: w.id, state: w.state === "minimized" ? "normal" : w.state }; await chrome.windows.update(w.id, { state: "fullscreen" }); S.full = true; await save(); tell(); } });
  async function sawWindow(state) { if (!S) return; const f = state === "fullscreen"; if (S.full && !f && on() && S.cfg.full) await event("FULLSCREEN_EXITED"); if (!!S.full !== f) { S.full = f; await save(); tell(); } }

  const view = () => S && { state: on() ? "ACTIVE" : S.state === "ACTIVE" ? "OFFLINE" : S.state, left: S.left, until: S.until, breakUntil: S.breakUntil, asked: S.asked, req: S.req, breaks: S.cfg.breaks, breakMin: S.cfg.breakMin, needFull: on() && S.cfg.full && !S.full, warn: S.cfg.warn, remind: on() && S.cfg.remind, grace: S.cfg.grace, maxWarn: S.cfg.maxWarn, tip: S.tip && Date.now() - S.tip.at < 8000 ? S.tip.text : "",
    limits: on() ? [S.cfg.tabs && "Ở lại tab Meet", S.cfg.newTabs && "Không mở tab mới", S.cfg.windows && "Không mở cửa sổ mới", S.cfg.sites && "Chỉ mở trang cô cho phép"].filter(Boolean) : [], sites: S.sites.map(s => ({ l: s.l, u: "https://" + s.p[0], x: s.x })) };
  return { load, on, apply, end, guard, tickGuard, event, queue, sent, activated, focused, created, updated, removed, full, sawWindow, view, back: () => serial(back), meetTab: () => serial(meetTab), saw: id => { if (S && S.meet !== id) { S.meet = id; save(); } },
    fine: t => !!S && ["ok", "own", "meet"].includes(kind(t)), report: () => S ? { rev: S.rev, state: on() ? "ACTIVE" : S.state === "ACTIVE" ? "OFFLINE" : S.state, full: !!S.full } : { rev: 0, state: "INACTIVE" }, onChange: f => changed.add(f), session: () => S && S.ses, state: () => S };
})();
