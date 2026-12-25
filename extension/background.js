// Nền của tiện ích. Khi em vào phòng Meet của buổi học đang mở thì chạy phần giám sát ẩn và hiện thanh báo trên Meet. Ngoài giờ học không gửi gì.
importScripts("config.js", "common.js", "sites.js", "focus.js", "update.js");
const local = k => chrome.storage.local.get(k), ses = k => chrome.storage.session.get(k);
let busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    await outbox(); if (await runningCode()) return; if (await Update.settle()) return;
    const { rooms = [] } = await local("rooms"), tabs = await meetTabs(); // chỉ xét phòng em đã vào bằng link lớp
    if (!tabs.length) { chrome.alarms.clear("check"); return badge("", "Lớp học Meet"); } // không mở Meet thì ngủ hẳn, không hỏi máy chủ
    chrome.alarms.get("check", a => a || chrome.alarms.create("check", { periodInMinutes: 0.5 }));
    if (!await getToken()) return badge("!", "Em mở link lớp cô gửi để bắt đầu");
    const t = tabs.find(t => rooms.includes(MEET.exec(t.url)[1])); if (!t) return badge("", "Lớp học Meet (không trong phòng của lớp)");
    const code = MEET.exec(t.url)[1], s = await api("state", { code });
    if (!s.ready) return badge("!", "Em mở lại link lớp cô gửi để xác nhận");
    if (!s.session) return badge("", "Lớp học Meet (cô chưa mở buổi, không ghi nhận)");
    if ((await ses("stopped")).stopped === s.session || s.out) return badge("", s.out === "left" ? "Cô đã cho em rời lớp" : "Em đã thoát khẩn cấp");
    await startMonitor(code);
  } catch { badge("", "Lớp học Meet (chưa kết nối, không ghi nhận)"); } finally { busy = false; }
}
tick(); // nền vừa được Chrome đánh thức: có mở phòng Meet thì đặt chuông 30 giây, không thì thôi
chrome.alarms.onAlarm.addListener(a => a.name === "focus" ? Focus.guard() : tick());
chrome.runtime.onStartup.addListener(async () => { await Focus.guard(); tick(); Update.check().catch(() => {}); }); // mở lại Chrome: gỡ giới hạn còn sót, rồi hỏi máy chủ buổi học còn không
chrome.runtime.onInstalled.addListener(async d => {
  await chrome.storage.local.remove(["cfg", "joined"]); await Focus.guard(); Update.check().catch(() => {}); tick();
  const open = await chrome.tabs.query({ url: DEFAULT_SERVER + "/join*" }), [seen] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }), t = open.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
  for (const x of open) chrome.tabs.reload(x.id).catch(() => {}); // trang vào lớp đang mở nhận ra tiện ích ngay
  // Em vừa thả file ở trang tiện ích: đưa em về trang lớp làm bước tiếp theo, kẻo buổi học đã chạy mà em còn đứng ở trang tiện ích
  if (t && (d.reason === "install" || /^[a-z-]+:\/\/extensions/.test(seen?.url || ""))) { await chrome.tabs.update(t.id, { active: true }).catch(() => {}); await chrome.windows.update(t.windowId, { focused: true }).catch(() => {}); }
});
// ---- Tab và cửa sổ: chỉ xử lý khi chế độ tập trung đang bật ----
chrome.tabs.onUpdated.addListener((id, c, t) => { if (c.status === "complete" && MEET.test(t.url || "")) tick(); if (c.url || c.status === "complete") Focus.updated(id, c, t); });
chrome.tabs.onActivated.addListener(a => Focus.activated(a.tabId));
chrome.tabs.onCreated.addListener(t => Focus.created(t));
chrome.tabs.onRemoved.addListener(id => Focus.removed(id));
chrome.windows.onFocusChanged.addListener(id => Focus.focused(id));

async function remember(code) { const { rooms = [] } = await local("rooms"); await chrome.storage.local.set({ rooms: [code, ...rooms.filter(r => r !== code)].slice(0, 20) }); }
// ---- Trang vào lớp hỏi (qua link.js) và Meet gửi tên, ảnh (qua name.js) ----
async function handle(m, from) {
  if (m.type === "name") return api("name", { name: m.name });
  if (m.type === "photo") { // ảnh không đổi thì không gửi lại trong 1 ngày
    const { pic } = await local("pic"), token = await getToken(); if (pic && pic.url === m.url && pic.token === token && Date.now() - pic.at < 864e5) return { ok: true };
    await api("photo", { url: m.url }); await chrome.storage.local.set({ pic: { url: m.url, token, at: Date.now() } }); return { ok: true };
  }
  if (!from.startsWith(DEFAULT_SERVER + "/join")) throw Error("Nguồn không hợp lệ");
  if (m.type === "pull") return Update.pull(); if (m.type === "reload") return Update.reload(); if (m.type === "failed") { await Update.report("UPDATE_FAILED", String(m.error || "").slice(0, 200)); return { ok: true }; }
  const code = /^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(m.c) ? m.c : ""; if (!code) throw Error("Link lớp chưa đúng");
  if (m.type === "status") {
    const out = { ready: false, ext: await extInfo() }; try { out.ver = await Update.check(code); } catch (e) { return { ...out, net: e.message }; } // không hỏi được máy chủ: báo lỗi kết nối, không nói tiện ích cũ
    delete out.ver.bye; if (!await getToken()) return out;
    const s = await api("state", { c: code, k: m.k }).catch(e => { if (e.status === 401) return null; throw e; }); if (!s) return out;
    if (s.ready) { await remember(code); await chrome.storage.session.remove("stopped"); } return { ...out, ready: s.ready, name: s.name, student: s.student };
  }
  const { token, keep } = await (m.type === "restore" ? api("restore", { c: m.c, k: m.k, keep: m.keep }) : api("enroll", { c: m.c, k: m.k, choices: m.choices, contentId: m.contentId, keep: m.keep }));
  await chrome.storage.local.set({ token }); await remember(code); Update.check(code).catch(() => {}); return { ok: true, keep };
}
// ---- Phần chạy ẩn không gọi được hầu hết API của Chrome nên nhờ nền làm hộ ----
let ui = null;
const roomTabs = async code => (await meetTabs()).filter(t => MEET.exec(t.url)[1] === code);
async function look(code) {
  Focus.tickGuard(); const mine = await roomTabs(code); let best = "hidden"; if (!mine.length) return "closed";
  for (const t of mine) { const w = await chrome.windows.get(t.windowId); if (!t.active || w.state === "minimized") continue; Focus.saw(t.id); if (w.focused) { Focus.sawWindow(w.state); return "visible"; } best = "unfocused"; }
  const f = await chrome.windows.getLastFocused().catch(() => null); // em đang ở trang cô cho phép thì không tính là rời Meet
  if (f && f.focused) { const [t] = await chrome.tabs.query({ active: true, windowId: f.id }); if (t && Focus.fine(t)) return "allowed"; }
  return best;
}
const full = () => ({ ...ui, focus: Focus.view() });
async function show() { if (!ui) return; const u = full(); for (const t of await roomTabs(ui.code)) chrome.tabs.sendMessage(t.id, { ui: u }).catch(() => {}); }
Focus.onChange(async () => { if (!ui) ui = (await ses("ui")).ui || null; show(); });
let acks = [];
async function beat(body) {
  await Focus.load(); const ev = await Focus.queue(), ack = acks.slice(0, 40); let d;
  try { d = await api("hb", { ...body, ext: await extInfo(), n: Date.now(), f: Focus.report(), ev, ack }); }
  catch (e) { if (e.stop || e.status === 401 || e.status === 403) await Focus.end(); if (e.update) await chrome.storage.local.set({ ver: { ...e.update, need: e.update.required || e.update.minimum || e.update.latest, at: Date.now(), v: VERSION } }); throw e; }
  await Focus.sent(ev); acks = acks.filter(a => !ack.includes(a)); if (d.late) return { late: 1 };
  if (!d.session) { await Focus.end(); return d; }
  await Focus.apply(body.code, d.session, d.focus); const { seen = [] } = await ses("seen"), fresh = (d.cmds || []).filter(c => !seen.includes(c.id)); // lệnh máy chủ gửi lại vì chưa nhận được xác nhận: không làm lần hai
  for (const c of d.cmds || []) if (!acks.includes(c.id)) acks.push(c.id); if (fresh.length) await chrome.storage.session.set({ seen: [...seen, ...fresh.map(c => c.id)].slice(-50) });
  if (fresh.some(c => c.t === "check")) Update.check().catch(() => {});
  return { ...d, focus: Focus.view(), cmds: fresh.filter(c => c.t !== "check"), again: fresh.length > 0 };
}
const helper = {
  api: async m => { try { return { d: m.path === "hb" ? await beat(m.body) : await api(m.path, m.body) }; } catch (e) { return { error: e.message, status: e.status, stop: e.stop }; } },
  look: async m => ({ meet: await look(m.code) }),
  event: async m => Focus.event(m.type, m.sec),
  key: async () => ({ token: await getToken(), server: DEFAULT_SERVER }),
  badge: async m => badge(m.text, m.title),
  note: async m => { await chrome.notifications.create(m.id || "", { type: "basic", iconUrl: "icon.png", title: m.title, message: m.message }); },
  flash: async () => { const t = await Focus.meetTab(); if (t) await chrome.windows.update(t.windowId, { drawAttention: true }); }, // nháy biểu tượng Chrome dưới thanh tác vụ, không giành cửa sổ
  front: async () => { const t = await Focus.meetTab(); if (t && t.active) await chrome.windows.update(t.windowId, { focused: true }); }, // vừa chọn màn hình xong: trả em về cửa sổ Meet
  stopped: async m => chrome.storage.session.set({ stopped: m.session }),
  ended: async m => { await chrome.storage.local.set({ ended: { at: Date.now(), why: m.why } }); },
  ui: async m => { ui = m.ui.final && !m.ui.again ? null : m.ui; await chrome.storage.session.set({ ui }); const u = { ...m.ui, focus: m.ui.final ? null : Focus.view() }; for (const t of await roomTabs(m.ui.code)) chrome.tabs.sendMessage(t.id, { ui: u }).catch(() => {}); },
  close: async () => { if (await runningCode()) await chrome.offscreen.closeDocument(); Update.settle(); }
};
// Thoát khẩn cấp: gỡ mọi giới hạn trên máy TRƯỚC, báo cô sau. Mất mạng vẫn thoát được, tin báo được gửi lại khi có mạng.
async function emergency(reason) {
  const code = (await runningCode()) || (Focus.state() || {}).code || "", id = Focus.session(); await Focus.end(); if (id) await chrome.storage.session.set({ stopped: id });
  if (code) { const { out = [] } = await local("out"); await chrome.storage.local.set({ out: [...out, { code, reason, at: Date.now() }].slice(-5) }); }
  if (await runningCode()) await toMonitor({ cmd: "exit" }).catch(() => {}); badge("", "Em đã thoát khẩn cấp"); outbox(); return { ok: true };
}
async function outbox() {
  const { out = [] } = await local("out"); if (!out.length) return; const left = []; for (const o of out) if (Date.now() - o.at < 144e5) try { await api("exit", { code: o.code, on: true, reason: o.reason }); } catch (e) { if (!e.status || e.status >= 500) left.push(o); } await chrome.storage.local.set({ out: left });
}
const here = async () => { const c = (await runningCode()) || (Focus.state() || {}).code || (await meetTabs()).map(t => MEET.exec(t.url)[1])[0]; if (!c) throw Error("Em vào phòng Meet của lớp trước nhé."); return c; };
const now = () => toMonitor({ cmd: "beat" }).catch(() => {});
// Thanh trên trang Meet, bảng ở biểu tượng và các trang của tiện ích cùng dùng các lệnh này
const commands = {
  ui: async (m, code) => { if (!ui) ui = (await ses("ui")).ui || null; await Focus.load(); return { ui: ui && ui.phase !== "off" && (!code || ui.code === code) && (ui.final || await runningCode()) ? full() : null, version: VERSION }; },
  share: async () => toMonitor({ cmd: "share" }),
  name: async m => toMonitor({ cmd: "name", name: m.name }),
  recheck: async () => toMonitor({ cmd: "recheck" }),
  exit: async m => emergency(String(m.reason || "").slice(0, 80)),
  start: async (m, code) => { code ||= await here(); await chrome.storage.session.remove("stopped"); await chrome.storage.local.set({ out: [] }); await api("exit", { code, on: false }).catch(e => { if (e.status !== 0) throw e; }); await startMonitor(code); return { ok: true }; },
  consent: async m => { await api("focus", { ok: m.ok === true }); await now(); return { ok: true }; },
  request: async m => { await api("request", { code: await here(), kind: m.kind, reason: m.reason, minutes: m.minutes }); await now(); return { ok: true }; },
  cancel: async () => { await api("request-cancel", { code: await here() }); await now(); return { ok: true }; },
  open: async m => { const s = ((Focus.view() || {}).sites || [])[m.i | 0]; if (!s) throw Error("Trang này đã hết giờ dùng."); const t = await Focus.meetTab(); await chrome.tabs.create({ url: s.u, ...(t ? { windowId: t.windowId, index: t.index + 1 } : {}) }); return { ok: true }; },
  full: async () => { await Focus.full(); return { ok: true }; },
  back: async m => { const t = await Focus.meetTab(); if (t) { await Focus.back(); if (m.tab) await chrome.tabs.remove(m.tab).catch(() => {}); } else { const u = "https://meet.google.com/" + await here(); if (m.tab) await chrome.tabs.update(m.tab, { url: u }); else await chrome.tabs.create({ url: u }); } return { ok: true }; },
  check: async () => { const r = await Update.check(); delete r.bye; return { ver: r, info: await extInfo() }; },
  pull: async () => Update.pull(), reload: async () => Update.reload()
};
const PAGE = new Set(["start", "ui", "share", "name", "recheck", "exit", "consent", "request", "cancel", "open", "full"]); // các lệnh thanh trên trang Meet được phép gọi
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (sender.id !== chrome.runtime.id || m?.to === "monitor") return;
  const own = (sender.url || "").startsWith(chrome.runtime.getURL("")), room = MEET.exec(sender.url || "")?.[1];
  const f = m?.to === "helper" && own ? Object.hasOwn(helper, m.do) && helper[m.do] : m?.to === "control" && (own || room && PAGE.has(m.do)) ? Object.hasOwn(commands, m.do) && commands[m.do] : null;
  if (f) { f(m, own ? "" : room).then(x => reply(x ?? {}), e => reply({ error: e.message, why: e.why })); return true; }
  if (!["name", "photo", "status", "enroll", "restore", "pull", "reload", "failed"].includes(m?.type)) return;
  handle(m, sender.url || "").then(reply, e => reply({ error: e.message })); return true;
});
