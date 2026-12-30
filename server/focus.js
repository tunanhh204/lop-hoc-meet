// Chế độ tập trung, website cho phép, nghỉ giải lao, phiên bản tiện ích, quyền gỡ tiện ích và nhật ký thao tác.
// Nguyên tắc: máy chủ giữ "trạng thái mong muốn" kèm số thứ tự (rev). Tiện ích áp dụng số mới nhất rồi báo lại đang ở trạng thái nào,
// nên nhận trùng, nhận trễ, mất mạng hay khởi động lại đều tự về đúng, không cần gửi lại từng lệnh.
const crypto = require("crypto"), fs = require("fs"), path = require("path");
const Sites = require("../extension/sites"), { CFG, cleanCfg, want } = require("./focus-state"), Ver = require("./version");
const ms = d => d ? new Date(d).getTime() : 0, int = (v, lo, hi, def) => Math.max(lo, Math.min(hi, Math.round(+v) || def));
const STATES = ["INACTIVE", "WAITING_CONSENT", "ACTIVE", "PAUSED", "BREAK", "EXPIRED", "ENDED", "EMERGENCY_EXIT", "OFFLINE"];
// Sự kiện tiện ích được phép gửi. warn: hiện trong nhật ký lớp là cần chú ý. Không có địa chỉ trang em mở.
const TYPES = {
  TAB_CHANGED: ["chuyển sang tab khác", 1], NEW_TAB_DETECTED: ["mở tab mới", 1], NEW_WINDOW_DETECTED: ["mở cửa sổ mới", 1], WEBSITE_BLOCKED: ["mở trang ngoài danh sách", 1],
  MEET_CLOSED: ["đóng phòng Meet", 1], MEET_RETURNED: ["quay lại Meet", 0], ROOM_CHANGED: ["sang phòng Meet khác", 1], WINDOW_FOCUS_LOST: ["rời cửa sổ Meet", 1], WINDOW_FOCUS_RESTORED: ["quay lại cửa sổ Meet", 0],
  FULLSCREEN_EXITED: ["thoát toàn màn hình", 1], FOCUS_ENABLED: ["đã bật chế độ tập trung", 0], FOCUS_DISABLED: ["đã tắt chế độ tập trung", 0], FOCUS_EXPIRED: ["hết giờ, chế độ tập trung tự tắt", 0], FOCUS_OFFLINE: ["mất kết nối lâu, giới hạn tự gỡ", 1], BREAK_ENDED: ["hết giờ nghỉ", 0]
};
const QUIET = new Set(["MEET_RETURNED", "WINDOW_FOCUS_RESTORED", "WINDOW_FOCUS_LOST", "TAB_CHANGED", "MEET_CLOSED"]); // trạng thái ở nhịp tim đã báo rồi, không ghi hai dòng
const REASONS = ["Đi vệ sinh", "Uống nước", "Mệt", "Việc gia đình", "Máy bị lỗi", "Khác"];

module.exports = x => {
  const { q, tx, Stop, txt, rnd, sha, mac, normCode, cls, push, ev, esc, label, device, fast, forget, isAdmin, boss, SESSION_HOURS, KEEP_DAYS, record, stateOf, limited, miss, spent, spend, linkSig, teacherName, maint, more } = x;
  const DIST = (() => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, "tien-ich.json"), "utf8")); } catch { return { version: null }; } })();
  const pin = (dev, code) => mac("ma-go:" + dev + ":" + code);

  // ---- Nhật ký thao tác ----
  const audit = (me, action, o = {}, t = q) => t(`INSERT INTO audit_logs(actor_id,actor_role,actor_name,action,target,code,result) SELECT $1::int,$2::text,COALESCE((SELECT COALESCE(NULLIF(full_name,''),NULLIF(name,''),email) FROM admin_users WHERE id=$1::int),$3::text),$4::text,x,$5::text,$6::text FROM unnest($7::text[]) x`,
    [me.id || null, me.role || "teacher", me.name || "Cô giáo", action, o.code || null, txt(o.result || "ok", 160), o.ids && o.ids.length ? o.ids : [""]]);

  // ---- Buổi học đang mở: giữ trong RAM 5 giây để nhịp tim của cả lớp không hỏi database liên tục ----
  const rooms = new Map(), OVER = "Hết giờ, buổi học tự kết thúc";
  const load = async code => {
    let [ses] = await q("SELECT * FROM class_sessions WHERE code=$1 AND ended_at IS NULL", [code]), over = false; if (ses && endsAt(ses) <= Date.now()) { ses = null; over = true; } // over: quá giờ mà chưa ai đóng
    const sites = ses ? await q("SELECT id,student_id,label,patterns,expires_at FROM allowed_sites WHERE code=$1 AND enabled AND (expires_at IS NULL OR expires_at>now()) ORDER BY created_at", [code]) : [];
    return { ses: ses || null, over, cfg: cleanCfg(ses && ses.focus_cfg), sites };
  };
  function room(code) {
    const r = rooms.get(code); if (r && Date.now() - r.at < 5000) return r.p;
    const y = { at: Date.now(), p: load(code) }; rooms.set(code, y);
    y.p.then(v => { if (rooms.get(code) === y) cls(code).room = v; if (v.over) finish(code, OVER).catch(e => console.error("Đóng buổi quá giờ:", e.message)); }, () => { if (rooms.get(code) === y) rooms.delete(code); }); return y.p;
  }
  const open = async code => { rooms.delete(code); const r = await room(code); if (!r.ses) throw new Stop(409, "Cô bấm “Bắt đầu buổi” trước nhé."); return r; };
  const endsAt = s => Math.min(ms(s.ends_at) || Infinity, ms(s.started_at) + SESSION_HOURS * 36e5);
  const desired = (rm, s, now = Date.now()) => want({ now, ses: rm && rm.ses && { focus: rm.ses.focus, breakUntil: ms(rm.ses.break_until), endsAt: endsAt(rm.ses) }, m: s.m, consent: s.fc === "granted" });
  const mem = r => r ? { mode: r.mode, breakUntil: ms(r.break_until), exitAt: ms(r.exit_at), leftAt: ms(r.left_at) } : {};

  // ---- Báo nhanh cho máy em: chỉ là tiếng gõ cửa, tiện ích tự hỏi lại trạng thái mới nhất ----
  const streams = new Map();
  const nudge = (code, ids) => { for (const [sid, r] of streams) if (r.code === code && (!ids || ids.includes(sid))) r.res.write("data: 1\n\n"); };
  async function refresh(code, ids) {
    rooms.delete(code); const rm = await room(code), c = cls(code); c.room = rm; const list = Object.values(c.students).filter(s => !ids || ids.includes(s.id));
    if (rm.ses && list.length) { const m = new Map((await q("SELECT * FROM session_members WHERE session_id=$1 AND student_id=ANY($2)", [rm.ses.id, list.map(s => s.id)])).map(r => [r.student_id, r])); for (const s of list) s.m = mem(m.get(s.id)); }
    for (const s of list) settle(c, s); push(c); nudge(code, ids);
  }
  // Chỉ nhận học sinh thật sự thuộc lớp này
  async function pick(code, ids) {
    ids = [...new Set([].concat(ids || []).map(i => txt(i, 40)))].slice(0, 300); if (!ids.length) throw new Stop(400, "Cô chọn học sinh trước nhé");
    const r = (await q("SELECT s.id FROM students s JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 WHERE s.id=ANY($2) AND s.hidden_at IS NULL", [code, ids])).map(r => r.id);
    if (r.length !== ids.length) throw new Stop(403, "Có học sinh không thuộc lớp này"); return r;
  }
  const bump = (t, id) => t("UPDATE class_sessions SET focus_rev=focus_rev+1 WHERE id=$1", [id]);
  const setMember = (t, ses, ids, col, val) => { if (!["mode", "break_until", "exit_at", "left_at"].includes(col)) throw Error("cột lạ"); return t(`INSERT INTO session_members(session_id,student_id,${col}) SELECT $1,y,$3 FROM unnest($2::text[]) y ON CONFLICT (session_id,student_id) DO UPDATE SET ${col}=excluded.${col}`, [ses, ids, val]); };

  // ---- Phiên bản tiện ích ----
  const COLS = "*, to_char(released_on,'YYYY-MM-DD') released_on";
  let pol = null, polAt = 0;
  async function policy(now) {
    if (!now && Date.now() - polAt < 10000) return pol;
    const [r] = await q(`SELECT ${COLS} FROM extension_releases WHERE status='PUBLISHED' AND effective_at<=now() ORDER BY published_at DESC, id DESC LIMIT 1`); pol = r || null; polAt = Date.now(); return pol;
  }
  const cleanExt = e => e && typeof e === "object" && e.v !== undefined ? { id: /^[a-p]{32}$/.test(e.id) ? e.id : "", version: txt(e.v, 24), installType: ["admin", "development", "normal", "sideload", "other"].includes(e.it) ? e.it : "other", mayDisable: e.md !== false } : null;
  // Quyền gỡ: chỉ nói "được gỡ" khi chính Chrome trên máy em xác nhận gỡ được (mayDisable), không dựa vào việc cô đã duyệt.
  function removal(v) {
    const approved = ["UNINSTALL_ALLOWED", "POLICY_SYNC_PENDING"].includes(v.uninstall_status), base = v.may_disable === false ? "MANAGED_REQUIRED" : "UNMANAGED";
    if (approved) return ms(v.uninstall_until) <= Date.now() ? "EXPIRED" : v.may_disable === false ? "POLICY_SYNC_PENDING" : "UNINSTALL_ALLOWED";
    return ["UNMANAGED", "MANAGED_REQUIRED"].includes(v.uninstall_status) ? base : v.uninstall_status;
  }
  const devView = v => v && { id: v.id, v: v.version, it: v.install_type, md: v.may_disable !== false, vs: v.version_status, un: removal(v), until: ms(v.uninstall_until), seen: ms(v.last_seen_at) };
  async function register(d, ext) {
    const r = Ver.check(ext, await policy());
    if (!d.device_id) {
      const id = rnd(8); await tx(async t => {
        await t("INSERT INTO extension_devices(id,student_id,ext_id,version,install_type,may_disable,version_status,last_seen_at,last_check_at,bye) VALUES($1,$2,$3,$4,$5,$6,$7,now(),now(),$8)", [id, d.student_id, ext.id, ext.version, ext.installType, ext.mayDisable, r.status, rnd(16)]);
        await t("UPDATE student_devices SET device_id=$2 WHERE token_hash=$1", [d.token_hash, id]);
      }); d.device_id = id; forget(d.student_id);
    }
    const [o] = await q("SELECT * FROM extension_devices WHERE id=$1", [d.device_id]), moved = o.version !== ext.version;
    const keep = !moved && ["UPDATING", "UPDATE_PENDING", "UPDATE_FAILED"].includes(o.version_status) && r.status !== "UP_TO_DATE"; // đang chờ cập nhật thì giữ, chỉ xoá khi phiên bản thật sự đổi
    const [v] = await q(`UPDATE extension_devices SET ext_id=$2, version=$3, install_type=$4, may_disable=$5, version_status=$6, last_seen_at=now(), last_check_at=now(), removed_at=NULL,
      prev_version=CASE WHEN $7 THEN version ELSE prev_version END, last_update_at=CASE WHEN $7 THEN now() ELSE last_update_at END, update_error=CASE WHEN $8 THEN update_error END,
      uninstall_status=CASE WHEN uninstall_status='REMOVED_CONFIRMED' THEN 'UNMANAGED' WHEN uninstall_status='POLICY_SYNC_PENDING' AND $5 THEN 'UNINSTALL_ALLOWED' WHEN uninstall_status IN ('UNMANAGED','MANAGED_REQUIRED') THEN CASE WHEN $5 THEN 'UNMANAGED' ELSE 'MANAGED_REQUIRED' END ELSE uninstall_status END WHERE id=$1 RETURNING *`,
      [o.id, ext.id, ext.version, ext.installType, ext.mayDisable, keep ? o.version_status : r.status, moved, keep]);
    if (moved) await tx(async t => { // chỉ ghi "đã cập nhật" khi thấy đúng phiên bản mới đang chạy
      const u = await t("UPDATE extension_update_logs SET status='COMPLETED', actual_version=$2, completed_at=now() WHERE device_id=$1 AND completed_at IS NULL RETURNING id", [o.id, ext.version]);
      if (!u.length) await t("INSERT INTO extension_update_logs(device_id,student_id,previous_version,target_version,actual_version,status,completed_at) VALUES($1,$2,$3,$4,$5,'COMPLETED',now())", [o.id, d.student_id, o.version, r.latest, ext.version]);
    });
    return { r, v };
  }

  // ---- Em vào buổi: kiểm tra phiên bản một lần lúc vào, sau đó không ngắt giữa buổi dù chính sách đổi ----
  async function join(c, d, rm, ext) {
    const ses = rm.ses, [m] = await q("SELECT * FROM session_members WHERE session_id=$1 AND student_id=$2", [ses.id, d.student_id]), pl = await policy(); let r = Ver.check(ext || { version: "" }, pl), dev = null;
    if (ext) { const [cs] = await q("SELECT 1 FROM class_students WHERE code=$1 AND student_id=$2", [ses.code, d.student_id]); if (!cs) throw new Stop(403, "Em mở link lớp cô gửi để vào lớp này nhé.", { stop: true }); const g = await register(d, ext); r = g.r; dev = devView(g.v); }
    else await q("INSERT INTO class_students(code,student_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [ses.code, d.student_id]); // tiện ích 2.x không gửi thông tin lớp
    if (r.block && !(m && m.joined_at)) {
      waiting(c, d, r); throw new Stop(403, r.status === "INVALID_EXTENSION_ID" ? "Tiện ích trên máy em không đúng bản của lớp. Em mở link lớp để cài lại nhé." : "Em cần cập nhật tiện ích rồi mở lại link lớp nhé.", { stop: true, update: r });
    }
    const [n] = await q(`INSERT INTO session_members(session_id,student_id,device_id,joined_at,last_seen_at) VALUES($1,$2,$3,now(),now())
      ON CONFLICT (session_id,student_id) DO UPDATE SET device_id=COALESCE($3,session_members.device_id), joined_at=COALESCE(session_members.joined_at,now()), last_seen_at=now(), ended_at=NULL RETURNING *`, [ses.id, d.student_id, d.device_id || null]);
    const [rq] = await q("SELECT id,kind,reason,minutes,requested_at FROM leave_requests WHERE session_id=$1 AND student_id=$2 AND status='PENDING'", [ses.id, d.student_id]);
    return { ses: ses.id, m: mem(n), at: ms(n.joined_at), k: { away: n.away_seconds, n: n.away_count, tabs: n.tab_count, blk: n.blocked_count, base: n.away_seconds }, dev, ver: { v: ext ? ext.version : "", vs: r.status, need: r.required || r.minimum || r.latest || "" }, req: rq ? { id: rq.id, kind: rq.kind, reason: rq.reason, minutes: rq.minutes, at: ms(rq.requested_at) } : null };
  }
  // Em có tiện ích quá cũ: cô vẫn thấy em đang chờ cập nhật, nhưng không ghi nhận gì thêm.
  function waiting(c, d, r) {
    const old = c.students[d.student_id], first = !old || old.st !== "update";
    c.students[d.student_id] = { id: d.student_id, name: d.name, ava: d.ava, st: "update", note: "Cần cập nhật tiện ích", viol: 0, seen: Date.now(), at: Date.now(), m: {}, k: { away: 0, n: 0, tabs: 0, blk: 0 }, ver: { v: r.current || "", vs: r.status, need: r.required || r.minimum || r.latest || "" }, dev: null };
    if (first) ev(c, `<b>${esc(label(d.name))}</b> cần cập nhật tiện ích mới vào lớp được`, 1); push(c);
  }

  // ---- Nhịp tim ----
  // Trạng thái hiện cho cô. note là câu ngắn kèm theo.
  function settle(c, s) {
    if (s.st === "update") return; const w = desired(c.room, s), before = s.st;
    if (w.state === "EMERGENCY_EXIT") { s.st = "exit"; s.note = "Đã thoát khẩn cấp"; } else if (w.left) { s.st = "left"; s.note = "Đã xin rời lớp"; } else if (w.state === "BREAK") { s.st = "break"; s.note = "Đang nghỉ"; }
    else if (["exit", "left", "break"].includes(before)) { s.st = "learn"; s.note = ""; }
  }
  const muted = (c, s) => { const w = desired(c.room, s); return w.state === "BREAK" || w.state === "EMERGENCY_EXIT" || w.left ? w : null; };
  async function beat(c, s, d, b, rm) {
    if (Array.isArray(b.ack)) s.cmds = (s.cmds || []).filter(m => !b.ack.includes(m.id));
    s.cmds = (s.cmds || []).filter(m => Date.now() - m.at < 120000);
    if (s.reminder) { s.cmds.push({ id: rnd(4), t: "remind", m: s.reminder, at: Date.now() }); s.reminder = null; }
    if (b.f && typeof b.f === "object") { s.fx = STATES.includes(b.f.state) ? b.f.state : ""; s.ack = b.f.rev | 0; s.full = b.f.full === true; }
    if (Number.isFinite(b.total) && s.k) { const t = Math.max(0, Math.min(Math.ceil((Date.now() - s.at) / 1000) + 5, Math.round(b.total))); if (t > s.k.away) { s.k.away = t; s.dirty = true; } }
    if (Array.isArray(b.ev) && b.ev.length) await events(c, s, rm.ses, b.ev);
    return { focus: orders(rm, s), cmds: s.cmds.map(({ id, t, m }) => ({ id, t, m })) };
  }
  function orders(rm, s) {
    const now = Date.now(), w = desired(rm, s, now);
    return { rev: rm.ses.focus_rev, now, until: endsAt(rm.ses), cfg: rm.cfg, sites: [...(more ? more(rm.ses.code, s.id) : []), ...rm.sites.filter(y => !y.student_id || y.student_id === s.id).map(y => ({ l: y.label, p: y.patterns, x: ms(y.expires_at) || null }))], asked: s.fc || "", req: s.req ? { kind: s.req.kind, status: "PENDING" } : s.ans || null, ...w };
  }
  async function events(c, s, ses, list) {
    const lo = ms(ses.started_at), now = Date.now(), quiet = muted(c, s);
    const ok = list.slice(0, 40).filter(e => e && /^[0-9a-z]{8,32}$/i.test(e.id) && Object.hasOwn(TYPES, e.type) && e.ses === ses.id && Number.isFinite(e.at) && !(quiet && TYPES[e.type][1] && e.at > (s.quietAt || now) + 3000));
    if (quiet) s.quietAt ||= now; else s.quietAt = 0; if (!ok.length) return;
    const add = await q("INSERT INTO focus_events(id,session_id,student_id,type,at,seconds) SELECT i,$1,$2,y,a,n FROM unnest($3::text[],$4::text[],$5::timestamptz[],$6::int[]) z(i,y,a,n) ON CONFLICT DO NOTHING RETURNING type,seconds",
      [ses.id, s.id, ok.map(e => s.id + ":" + e.id), ok.map(e => e.type), ok.map(e => new Date(Math.max(lo, Math.min(now, e.at)))), ok.map(e => Number.isFinite(e.sec) ? Math.max(0, Math.min(86400, Math.round(e.sec))) : null)]);
    const sum = {}; for (const { type } of add) { sum[type] = (sum[type] || 0) + 1; if (type === "TAB_CHANGED") s.k.tabs++; if (type === "WEBSITE_BLOCKED") s.k.blk++; if (["TAB_CHANGED", "WINDOW_FOCUS_LOST", "MEET_CLOSED"].includes(type)) s.k.n++; }
    s.dirty = true; for (const [type, n] of Object.entries(sum)) if (!QUIET.has(type)) ev(c, `<b>${esc(label(s.name))}</b> ${TYPES[type][0]}${n > 1 ? ` (${n} lần)` : ""}`, TYPES[type][1]);
  }
  // Dữ liệu gọn gửi cho trang của cô
  function view(c, s) {
    const w = c.room && c.room.ses ? desired(c.room, s) : { state: "ENDED" }, now = Date.now(), lost = now - s.seen > 25000, old = !s.dev && s.st !== "update";
    return { f: old ? "OLD" : w.state === "ACTIVE" && s.fx !== "ACTIVE" ? "REQUESTED" : w.state, fo: (s.m && s.m.mode) || "", br: w.breakUntil || 0, fc: s.fc || "", full: !!s.full, k: s.k ? { a: s.k.away, n: s.k.n, t: s.k.tabs, b: s.k.blk } : null, seen: lost ? s.seen : 0,
      ver: s.ver || null, dev: s.dev ? { ...s.dev, seen: 0, un: s.dev.until && s.dev.until <= now && ["UNINSTALL_ALLOWED", "POLICY_SYNC_PENDING"].includes(s.dev.un) ? "EXPIRED" : s.dev.un } : null, req: s.req || null, shr: !!s.sharing };
  }
  const roomView = c => { const s = c.room && c.room.ses; return s ? { focus: s.focus, rev: s.focus_rev, br: ms(s.break_until) > Date.now() ? ms(s.break_until) : 0, ends: endsAt(s), paused: s.paused } : null; };

  // ---- Việc định kỳ: hết giờ buổi, hết giờ nghỉ, trang hết hạn, ghi số liệu gộp ----
  let lastFlush = Date.now();
  async function flush(all) {
    const now = Date.now(); if (!all && now - lastFlush < 30000) return; lastFlush = now; const r = []; // all: một lớp, hoặc true là mọi lớp
    for (const c of all && all !== true ? [all] : x.classes()) for (const s of Object.values(c.students)) if (s.ses && s.k && (s.dirty || now - s.seen < 35000)) { s.dirty = false; r.push([s.ses, s.id, new Date(s.seen), s.k.away, s.k.n, s.k.tabs, s.k.blk]); }
    if (r.length) await q("UPDATE session_members m SET last_seen_at=v.a, away_seconds=v.b, away_count=v.c, tab_count=v.d, blocked_count=v.e FROM unnest($1::text[],$2::text[],$3::timestamptz[],$4::int[],$5::int[],$6::int[],$7::int[]) v(s,i,a,b,c,d,e) WHERE m.session_id=v.s AND m.student_id=v.i", [0, 1, 2, 3, 4, 5, 6].map(i => r.map(z => z[i])));
  }
  async function sweep() {
    const now = Date.now();
    for (const c of x.classes()) {
      const rm = c.room; if (!rm || !rm.ses) continue;
      if (endsAt(rm.ses) <= now) { await finish(c.code, OVER); continue; }
      const gone = rm.sites.filter(y => y.expires_at && ms(y.expires_at) <= now); if (gone.length) { rm.sites = rm.sites.filter(y => !gone.includes(y)); ev(c, `Hết giờ dùng ${gone.map(y => esc(y.label)).join(", ")}`); push(c); nudge(c.code); }
      const back = Object.values(c.students).filter(s => s.st === "break" && desired(rm, s).state !== "BREAK"); if (back.length) { back.forEach(s => settle(c, s)); ev(c, back.length === 1 ? `<b>${esc(label(back[0].name))}</b> hết giờ nghỉ` : "Hết giờ nghỉ, cả lớp quay lại học"); push(c); nudge(c.code, back.map(s => s.id)); }
    }
    if (rooms.size > 200) for (const [k, y] of rooms) if (now - y.at > 60000) rooms.delete(k); await flush();
  }
  // Kết thúc buổi: tắt mọi thứ của buổi. KHÔNG đụng tới quyền gỡ tiện ích.
  async function finish(code, text) {
    const c = cls(code); await flush(c).catch(() => {});
    const n = await tx(async t => {
      await t("SELECT pg_advisory_xact_lock(740022)"); const r = await t("UPDATE class_sessions SET ended_at=LEAST(now(),COALESCE(ends_at,now())), focus='OFF', break_until=NULL, focus_rev=focus_rev+1 WHERE code=$1 AND ended_at IS NULL RETURNING id", [code]);
      for (const { id } of r) { await t("UPDATE session_members SET ended_at=now() WHERE session_id=$1 AND ended_at IS NULL", [id]); await t("UPDATE leave_requests SET status='CANCELLED', decided_at=now() WHERE session_id=$1 AND status='PENDING'", [id]); } return r.length;
    });
    if (!n && text === OVER) return; c.on = false; rooms.delete(code); c.room = { ses: null, cfg: cleanCfg(), sites: [] }; for (const s of Object.values(c.students)) { s.req = s.ans = null; s.cmds = []; } ev(c, text); push(c); nudge(code);
  }
  async function begin(t, code, id) {
    const [p] = await t("SELECT cfg FROM focus_policies WHERE code=$1", [code]), cfg = cleanCfg(p && p.cfg);
    await t("UPDATE class_sessions SET focus_cfg=$2, focus=$3, focus_rev=focus_rev+1, ends_at=started_at+make_interval(mins => $4) WHERE id=$1 AND focus_cfg IS NULL", [id, cfg, cfg.auto ? "ON" : "OFF", cfg.minutes]);
  }
  async function purge() {
    await q("UPDATE class_sessions SET ended_at=ends_at, focus='OFF' WHERE ended_at IS NULL AND ends_at<now()");
    await q("DELETE FROM focus_events WHERE created_at < now() - make_interval(days => $1)", [KEEP_DAYS]);
    await q("DELETE FROM leave_requests WHERE requested_at < now() - interval '30 days'"); await q("DELETE FROM session_members WHERE COALESCE(ended_at,last_seen_at,joined_at) < now() - interval '30 days'");
    await q("DELETE FROM uninstall_tokens WHERE expires_at < now() - interval '30 days'"); await q("DELETE FROM uninstall_requests WHERE status<>'PENDING_APPROVAL' AND decided_at < now() - interval '180 days'");
    await q("DELETE FROM extension_update_logs WHERE created_at < now() - interval '90 days'"); await q("DELETE FROM audit_logs WHERE created_at < now() - interval '180 days'"); await q("DELETE FROM allowed_sites WHERE expires_at < now() - interval '7 days'");
  }

  const command = async (code, ids, t, m) => { const c = cls(code); let n = 0; for (const s of Object.values(c.students)) if ((!ids || ids.includes(s.id)) && Date.now() - s.seen < 25000 && s.st !== "update") { if (s.dev) (s.cmds ||= []).push({ id: rnd(4), t, m, at: Date.now() }); else if (t !== "check") s.reminder = m; else continue; n++; } nudge(code, ids); return n; };
  const devOf = async (code, ids) => q("SELECT DISTINCT ON (v.student_id) v.*, s.name FROM extension_devices v JOIN students s ON s.id=v.student_id JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 WHERE v.student_id=ANY($2) AND v.removed_at IS NULL ORDER BY v.student_id, v.last_seen_at DESC NULLS LAST", [code, ids]);
  const syncDev = async (code, ids) => { const c = cls(code); for (const v of await devOf(code, ids)) { const s = c.students[v.student_id]; if (s && s.dev) s.dev = devView(v); } push(c); nudge(code, ids); };
  const own = async (req, t) => { const d = await device(req, t); if (!d.device_id) throw new Stop(409, "Em mở lại biểu tượng tiện ích rồi thử lại nhé."); return d; };
  const checkRel = (b, r) => { // không cho bắt buộc một phiên bản mà học sinh chưa tải được
    const need = r.force_update ? r.version : r.exact_required ? r.required_version : r.minimum_version; if (!need) return;
    const ours = !/^https:/.test(r.update_url); if (ours ? !DIST.version || Ver.cmp(DIST.version, need) < 0 : !r.dist_ok) throw new Stop(409, ours ? `Trang tải đang phát bản ${DIST.version || "chưa rõ"}, chưa có bản ${need} để học sinh cài. Cần đưa bản mới lên trước rồi mới bắt buộc.` : "Tích ô xác nhận bản này đã tải được từ link trên thì mới bắt buộc được.");
  };
  const admin = me => { if (!isAdmin(me)) throw new Stop(403, "Chỉ admin mới làm được việc này."); };

  const routes = {
    // ===== Học sinh =====
    // Thông tin buổi học để em đọc trước khi đồng ý. Phải có link đúng chữ ký.
    "POST /api/s/class": async ({ b, req }) => {
      const code = normCode(b.c), k = "cls:" + x.who(req); if (limited(k, 60)) throw new Stop(429, "Thử nhiều lần quá. Em đợi 10 phút nhé."); if (b.k !== linkSig(code)) { miss(k); throw new Stop(403, "Link lớp không đúng. Em nhờ cô gửi lại link."); }
      const [c] = await q("SELECT c.name,c.grade,c.subject,c.room,COALESCE(NULLIF(u.full_name,''),NULLIF(u.name,'')) teacher FROM classes c LEFT JOIN admin_users u ON u.id=c.owner_id WHERE c.meet_code=$1", [code]), [n] = await q("SELECT name FROM class_names WHERE code=$1", [code]), [p] = await q("SELECT cfg FROM focus_policies WHERE code=$1", [code]);
      const { ses, cfg } = await load(code), g = ses ? cfg : cleanCfg(p && p.cfg);
      return { name: (c && c.name) || (n && n.name) || "Lớp học", grade: c ? c.grade : "", subject: c ? c.subject : "", teacher: (c && c.teacher) || teacherName, contact: x.contact, open: !!ses, minutes: ses ? Math.max(1, Math.round((endsAt(ses) - Date.now()) / 60000)) : g.minutes, cfg: g, sites: (await q("SELECT label,expires_at FROM allowed_sites WHERE code=$1 AND student_id IS NULL AND enabled AND (expires_at IS NULL OR expires_at>now()) ORDER BY created_at", [code])).map(y => ({ l: y.label, x: ms(y.expires_at) || null })) };
    },
    // Kiểm tra phiên bản. Tiện ích 3.0 tự gửi thông tin của mình; trang web chỉ hỏi hộ khi tiện ích quá cũ chưa biết hỏi.
    "POST /api/s/version": async ({ b, req }) => {
      const ext = cleanExt(b.ext), d = ext && req.headers.authorization ? await device(req).catch(e => { if (e instanceof Stop) return null; throw e; }) : null, g = d ? await register(d, ext) : null, r = g ? g.r : Ver.check(ext || { version: "" }, await policy());
      if (d && r.block && b.c) { const code = normCode(b.c), rm = await room(code); if (rm.ses) { const c = cls(code); const o = c.students[d.student_id]; if (!o || o.st === "update" || o.ses !== rm.ses.id) waiting(c, d, r); } }
      return { ...r, dist: DIST.version, maintenance: maint(), un: g ? devView(g.v).un : null, until: g ? ms(g.v.uninstall_until) : 0, bye: g ? g.v.bye : null };
    },
    "POST /api/s/update": async ({ b, req }) => {
      const d = await device(req), st = ["UPDATING", "UPDATE_PENDING", "UPDATE_FAILED", "CHECK_FAILED"].includes(b.status) ? b.status : null; if (!st) throw new Stop(400, "Trạng thái không hợp lệ"); if (!d.device_id) return { ok: 1 };
      const pl = await policy(), err = st.endsWith("FAILED") ? txt(b.error, 200) || "Không rõ" : null;
      await tx(async t => { const [v] = await t("SELECT version FROM extension_devices WHERE id=$1 FOR UPDATE", [d.device_id]); if (st !== "CHECK_FAILED") await t("UPDATE extension_devices SET version_status=$2, update_error=$3 WHERE id=$1", [d.device_id, st, err]);
        const u = await t("UPDATE extension_update_logs SET status=$2, error_message=$3 WHERE device_id=$1 AND completed_at IS NULL RETURNING id", [d.device_id, st, err]); if (!u.length) await t("INSERT INTO extension_update_logs(device_id,student_id,previous_version,target_version,status,error_message) VALUES($1,$2,$3,$4,$5,$6)", [d.device_id, d.student_id, v.version, pl ? pl.version : null, st, err]); });
      return { ok: 1 };
    },
    // Đồng ý hoặc từ chối chế độ tập trung ngay trên thanh ở Meet
    "POST /api/s/focus": async ({ b, req }) => {
      const d = await device(req), ok = b.ok === true;
      await tx(async t => { await x.lock(t, d.student_id); const { rq, e } = await stateOf(d, t); if (!e.allowed.study) throw new Stop(403, "Em mở lại link lớp để xác nhận trước nhé."); await record(t, rq, "student", "extension", [["focus", ok ? "granted" : "refused"]]); });
      forget(d.student_id); const l = x.live.get(d.student_id); if (l) { l.s.fc = ok ? "granted" : "refused"; ev(l.c, `<b>${esc(label(d.name))}</b> ${ok ? "đồng ý" : "không đồng ý"} tham gia chế độ tập trung`, ok ? 0 : 1); push(l.c); nudge(l.code, [d.student_id]); }
      return { ok: 1 };
    },
    "POST /api/s/request": async ({ b, req }) => {
      const d = await device(req), code = normCode(b.code), rm = await room(code), kind = b.kind === "leave" ? "leave" : "break"; if (!rm.ses) throw new Stop(409, "Buổi học chưa mở"); if (kind === "break" && !rm.cfg.breaks) throw new Stop(403, "Buổi này cô không mở mục xin nghỉ. Em nhắn cô nhé.");
      const k = "rq:" + d.student_id; if (spent(k, 12)) throw new Stop(429, "Em gửi nhiều lần quá. Đợi ít phút nhé."); spend(k);
      const reason = txt(b.reason, 80), minutes = kind === "break" ? int(b.minutes, 1, 60, rm.cfg.breakMin) : null, id = rnd(8);
      const r = await q("INSERT INTO leave_requests(id,session_id,student_id,kind,reason,minutes) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT (session_id,student_id) WHERE status='PENDING' DO NOTHING RETURNING id", [id, rm.ses.id, d.student_id, kind, reason, minutes]); if (!r.length) throw new Stop(409, "Yêu cầu trước của em đang chờ cô trả lời.");
      const c = cls(code), s = c.students[d.student_id]; if (s) { s.req = { id, kind, reason, minutes, at: Date.now() }; s.ans = null; } ev(c, `<b>${esc(label(d.name))}</b> xin ${kind === "break" ? `nghỉ ${minutes} phút` : "rời lớp"}${reason ? ": " + esc(reason) : ""}`, 1); push(c); return { ok: 1 };
    },
    "POST /api/s/request-cancel": async ({ b, req }) => { const d = await device(req), code = normCode(b.code); await q("UPDATE leave_requests SET status='CANCELLED', decided_at=now() WHERE student_id=$1 AND status='PENDING'", [d.student_id]); const c = cls(code), s = c.students[d.student_id]; if (s && s.req) { s.req = null; push(c); } return { ok: 1 }; },
    // Thoát khẩn cấp: tiện ích đã tự gỡ giới hạn trước rồi mới báo, nên mất mạng vẫn thoát được. on=false: em bấm quay lại lớp.
    "POST /api/s/exit": async ({ b, req }) => {
      const d = await device(req), code = normCode(b.code), on = b.on !== false, [ses] = await q("SELECT id FROM class_sessions WHERE code=$1 AND ended_at IS NULL", [code]); if (!ses) return { ok: 1 };
      await tx(async t => { await setMember(t, ses.id, [d.student_id], "exit_at", on ? new Date() : null); if (on) await t("UPDATE session_members SET exit_reason=$3 WHERE session_id=$1 AND student_id=$2", [ses.id, d.student_id, txt(b.reason, 80)]); else await setMember(t, ses.id, [d.student_id], "left_at", null); await bump(t, ses.id);
        await t("INSERT INTO focus_events(id,session_id,student_id,type,at) VALUES($1,$2,$3,$4,now())", [rnd(10), ses.id, d.student_id, on ? "EMERGENCY_EXIT" : "REJOINED"]); });
      const c = cls(code), s = c.students[d.student_id]; ev(c, `<b>${esc(label(d.name))}</b> ${on ? "đã THOÁT KHẨN CẤP" + (b.reason ? ": " + esc(txt(b.reason, 80)) : "") : "quay lại lớp"}`, on ? 1 : 0); if (s) s.seen = Date.now(); await refresh(code, [d.student_id]); return { ok: 1 };
    },
    "GET /api/s/stream": async ({ u, req }) => { const d = await fast(req), code = normCode(u.searchParams.get("code")); return { stream: res => { const o = streams.get(d.student_id), y = { res, code }; if (o) o.res.end(); streams.set(d.student_id, y); req.on("close", () => { if (streams.get(d.student_id) === y) streams.delete(d.student_id); }); } }; },
    // --- Gỡ tiện ích ---
    "POST /api/s/uninstall": async ({ b, req }) => {
      const d = await own(req), ext = cleanExt(b.ext), v = ext ? (await register(d, ext)).v : (await q("SELECT * FROM extension_devices WHERE id=$1", [d.device_id]))[0], [r] = await q("SELECT status,requested_at,decided_at FROM uninstall_requests WHERE device_id=$1 ORDER BY requested_at DESC LIMIT 1", [d.device_id]);
      return { status: removal(v), until: ms(v.uninstall_until), managed: v.may_disable === false, request: r ? r.status : null };
    },
    "POST /api/s/uninstall-request": async ({ b, req }) => {
      const d = await own(req), k = "ur:" + d.student_id; if (spent(k, 6)) throw new Stop(429, "Em gửi nhiều lần quá. Đợi ít phút nhé."); spend(k);
      const codes = await tx(async t => { const [v] = await t("SELECT * FROM extension_devices WHERE id=$1 FOR UPDATE", [d.device_id]); if (["UNINSTALL_ALLOWED", "POLICY_SYNC_PENDING"].includes(removal(v))) throw new Stop(409, "Cô đã cho phép em gỡ rồi.");
        const r = await t("INSERT INTO uninstall_requests(id,student_id,device_id,reason) VALUES($1,$2,$3,$4) ON CONFLICT (device_id) WHERE status='PENDING_APPROVAL' DO NOTHING RETURNING id", [rnd(8), d.student_id, d.device_id, txt(b.reason, 120)]); if (!r.length) throw new Stop(409, "Yêu cầu trước của em đang chờ cô duyệt.");
        await t("UPDATE extension_devices SET uninstall_status='PENDING_APPROVAL', uninstall_until=NULL WHERE id=$1", [d.device_id]); await audit({ role: "student", name: label(d.name) }, "UNINSTALL_REQUESTED", { ids: [d.student_id] }, t); return (await t("SELECT code FROM class_students WHERE student_id=$1", [d.student_id])).map(r => r.code); });
      for (const code of codes) { ev(cls(code), `<b>${esc(label(d.name))}</b> xin gỡ tiện ích`, 1); await syncDev(code, [d.student_id]); } return { ok: 1 };
    },
    "POST /api/s/uninstall-code": async ({ b, req }) => {
      const d = await own(req), k = "uc:" + d.device_id, code = String(b.code || "").replace(/\D/g, ""); if (spent(k, 10)) throw new Stop(429, "Em thử nhiều lần quá. Đợi 10 phút nhé."); if (code.length !== 6) throw new Stop(400, "Mã gồm 6 chữ số");
      const r = await tx(async t => { // trả lỗi bằng giá trị để số lần nhập sai vẫn được ghi lại
        await t("SELECT 1 FROM extension_devices WHERE id=$1 FOR UPDATE", [d.device_id]); const list = await t("SELECT * FROM uninstall_tokens WHERE device_id=$1 AND student_id=$2 ORDER BY created_at DESC LIMIT 20", [d.device_id, d.student_id]), h = pin(d.device_id, code), m = list.find(y => y.token_hash === h), live = list.find(y => !y.used_at && !y.revoked_at && ms(y.expires_at) > Date.now());
        if (m && m.used_at) return { why: "used", error: "Mã này đã được sử dụng." }; if (m && m.revoked_at) return { why: "revoked", error: m.failed_attempts >= 5 ? "Mã đã bị khoá vì nhập sai nhiều lần. Em xin cô mã mới." : "Cô đã thu hồi mã này." }; if (m && ms(m.expires_at) <= Date.now()) return { why: "expired", error: "Mã đã hết hạn. Em xin cô mã mới." };
        if (!m) { if (!live) return { why: "none", error: "Mã không đúng hoặc đã hết hạn." }; const [f] = await t("UPDATE uninstall_tokens SET failed_attempts=failed_attempts+1, revoked_at=CASE WHEN failed_attempts>=4 THEN now() END WHERE id=$1 RETURNING failed_attempts", [live.id]); return { why: "wrong", error: f.failed_attempts >= 5 ? "Mã đã bị khoá vì nhập sai nhiều lần. Em xin cô mã mới." : `Mã không đúng. Còn ${5 - f.failed_attempts} lần thử.` }; }
        await t("UPDATE uninstall_tokens SET used_at=now() WHERE id=$1", [m.id]); await t("UPDATE uninstall_requests SET status='APPROVED', decided_at=now(), decided_by=$2 WHERE device_id=$1 AND status='PENDING_APPROVAL'", [d.device_id, m.created_by]);
        const [v] = await t("UPDATE extension_devices SET uninstall_status=CASE WHEN may_disable IS FALSE THEN 'POLICY_SYNC_PENDING' ELSE 'UNINSTALL_ALLOWED' END, uninstall_until=now()+interval '30 minutes', uninstall_by=$2 WHERE id=$1 RETURNING *", [d.device_id, m.created_by]); return { v };
      });
      if (!r.v) spend(k); await audit({ role: "student", name: label(d.name) }, r.v ? "UNINSTALL_CODE_VERIFIED" : "UNINSTALL_CODE_FAILED", { ids: [d.student_id], result: r.why || "ok" }); if (!r.v) throw new Stop(400, r.error, { why: r.why });
      for (const { code } of await q("SELECT code FROM class_students WHERE student_id=$1", [d.student_id])) { ev(cls(code), `<b>${esc(label(d.name))}</b> nhập đúng mã gỡ tiện ích`); await syncDev(code, [d.student_id]); } return { status: removal(r.v), until: ms(r.v.uninstall_until) };
    },

    // ===== Cô giáo: chế độ tập trung =====
    "GET /api/c/focus": async ({ u }) => {
      const code = normCode(u.searchParams.get("code")), [p] = await q("SELECT cfg FROM focus_policies WHERE code=$1", [code]), { ses, cfg } = await load(code), pl = await policy();
      return { cfg: ses ? cfg : cleanCfg(p && p.cfg), session: ses, presets: Sites.PRESETS.map(y => y[0]), need: pl ? { latest: pl.version, minimum: pl.minimum_version, required: pl.exact_required ? pl.required_version : null } : null,
        sites: (await q("SELECT a.id,a.student_id,s.name student,a.label,a.patterns,a.enabled,a.expires_at FROM allowed_sites a LEFT JOIN students s ON s.id=a.student_id WHERE a.code=$1 ORDER BY a.created_at DESC", [code])) };
    },
    "POST /api/c/focus": async ({ b, me }) => {
      const code = normCode(b.code), { ses } = await open(code), act = b.action, all = !b.ids; if (!["on", "off", "pause", "resume", "auto"].includes(act)) throw new Stop(400, "Thao tác không hợp lệ"); const ids = all ? null : await pick(code, b.ids);
      if (!all && !["on", "off", "auto"].includes(act)) throw new Stop(400, "Thao tác này chỉ dùng cho cả lớp"); if (all && act === "resume" && ses.focus !== "PAUSED") throw new Stop(409, "Chế độ tập trung không ở trạng thái tạm dừng"); if (all && act === "pause" && ses.focus !== "ON") throw new Stop(409, "Chế độ tập trung chưa bật");
      await tx(async t => {
        if (all) { await t("UPDATE class_sessions SET focus=$2, focus_rev=focus_rev+1 WHERE id=$1", [ses.id, { on: "ON", resume: "ON", pause: "PAUSED", off: "OFF", auto: ses.focus }[act]]); if (act === "on" || act === "off") await t("UPDATE session_members SET mode=NULL WHERE session_id=$1", [ses.id]); }
        else { await setMember(t, ses.id, ids, "mode", { on: "ON", off: "OFF", auto: null }[act]); await bump(t, ses.id); }
        await audit(me, "FOCUS_" + { on: "ENABLED", off: "DISABLED", pause: "PAUSED", resume: "RESUMED", auto: "FOLLOW_CLASS" }[act], { code, ids }, t);
      });
      ev(cls(code), { on: "Cô bật", off: "Cô tắt", pause: "Cô tạm dừng", resume: "Cô tiếp tục", auto: "Cô để theo cả lớp" }[act] + " chế độ tập trung" + (all ? " toàn lớp" : ` cho ${ids.length} em`)); await refresh(code, ids); return { ok: 1 };
    },
    "POST /api/c/focus-cfg": async ({ b, me }) => {
      const code = normCode(b.code), [p] = await q("SELECT cfg FROM focus_policies WHERE code=$1", [code]), cfg = cleanCfg(b.cfg, cleanCfg(p && p.cfg)), { ses } = await load(code);
      if (ses && ms(ses.started_at) + cfg.minutes * 6e4 < Date.now() + 6e4) throw new Stop(400, `Buổi học đã mở ${Math.floor((Date.now() - ms(ses.started_at)) / 6e4)} phút. Cô đặt thời lượng dài hơn, hoặc bấm “Kết thúc buổi”.`);
      await tx(async t => { await t("INSERT INTO focus_policies(code,cfg,updated_by) VALUES($1,$2,$3) ON CONFLICT (code) DO UPDATE SET cfg=$2, updated_by=$3, updated_at=now()", [code, cfg, me.id || null]); await t("UPDATE class_sessions SET focus_cfg=$2, focus_rev=focus_rev+1, ends_at=started_at+make_interval(mins => $3) WHERE code=$1 AND ended_at IS NULL", [code, cfg, cfg.minutes]); await audit(me, "FOCUS_POLICY_CHANGED", { code }, t); });
      await refresh(code); return { cfg };
    },
    // ----- Website cho phép -----
    "POST /api/c/site": async ({ b, me }) => {
      const code = normCode(b.code), min = b.minutes ? int(b.minutes, 1, 1440, 15) : null, until = min ? new Date(Date.now() + min * 6e4) : null; let ids = b.ids ? await pick(code, b.ids) : null;
      if (b.id) { const [r] = await q("UPDATE allowed_sites SET enabled=COALESCE($3,enabled), expires_at=CASE WHEN $4 THEN $5 ELSE expires_at END WHERE id=$1 AND code=$2 RETURNING student_id,label", [txt(b.id, 20), code, typeof b.enabled === "boolean" ? b.enabled : null, "minutes" in b, until]); if (!r) throw new Stop(404, "Không thấy website này"); ids = r.student_id ? [r.student_id] : null; await audit(me, "ALLOWLIST_UPDATED", { code, ids, result: r.label }); }
      else {
        const pre = Sites.PRESETS.find(y => y[0] === b.preset), url = pre ? null : Sites.clean(b.url); if (!pre && !url) throw new Stop(400, "Địa chỉ website chưa đúng. Ví dụ: quizizz.com hoặc docs.google.com/forms/…");
        if ((await q("SELECT count(*)::int n FROM allowed_sites WHERE code=$1", [code]))[0].n >= 60) throw new Stop(409, "Đã đủ 60 website. Cô xoá bớt rồi thêm nhé."); const name = pre ? pre[0] : txt(b.label, 40) || url.slice(0, 60);
        await q("INSERT INTO allowed_sites(id,code,student_id,label,patterns,expires_at,created_by) SELECT y,$1,NULLIF(z,''),$2,$3::text[],$4::timestamptz,$5::int FROM unnest($6::text[],$7::text[]) w(y,z)", [code, name, pre ? pre[1] : [url], until, me.id || null, (ids || [""]).map(() => rnd(6)), ids || [""]]);
        ev(cls(code), `Cô cho phép ${esc(name)}${ids ? ` cho ${ids.length} em` : ""}${min ? ` trong ${min} phút` : ""}`); await audit(me, "ALLOWLIST_UPDATED", { code, ids, result: name });
      }
      await q("UPDATE class_sessions SET focus_rev=focus_rev+1 WHERE code=$1 AND ended_at IS NULL", [code]); await refresh(code, ids); return { ok: 1 };
    },
    "POST /api/c/site-remove": async ({ b, me }) => { const code = normCode(b.code), [r] = await q("DELETE FROM allowed_sites WHERE id=$1 AND code=$2 RETURNING student_id,label", [txt(b.id, 20), code]); if (r) { await q("UPDATE class_sessions SET focus_rev=focus_rev+1 WHERE code=$1 AND ended_at IS NULL", [code]); await audit(me, "ALLOWLIST_UPDATED", { code, ids: r.student_id ? [r.student_id] : null, result: "xoá " + r.label }); await refresh(code, r.student_id ? [r.student_id] : null); } return { ok: 1 }; },
    // ----- Nghỉ giải lao, xin rời lớp -----
    "POST /api/c/break": async ({ b, me }) => {
      const code = normCode(b.code), { ses } = await open(code), ids = b.ids ? await pick(code, b.ids) : null, min = +b.minutes ? int(b.minutes, 1, 60, 5) : 0, until = min ? new Date(Math.min(endsAt(ses), Date.now() + min * 6e4)) : null;
      await tx(async t => { if (ids) await setMember(t, ses.id, ids, "break_until", until); else { await t("UPDATE class_sessions SET break_until=$2 WHERE id=$1", [ses.id, until]); if (!min) await t("UPDATE session_members SET break_until=NULL WHERE session_id=$1", [ses.id]); } await bump(t, ses.id); await audit(me, min ? "BREAK_APPROVED" : "BREAK_ENDED", { code, ids, result: min ? min + " phút" : "ok" }, t); });
      ev(cls(code), min ? `Cô cho ${ids ? ids.length + " em" : "cả lớp"} nghỉ ${min} phút` : `Cô kết thúc giờ nghỉ${ids ? ` của ${ids.length} em` : ""}`); await refresh(code, ids); return { ok: 1 };
    },
    "POST /api/c/leave": async ({ b, me }) => {
      const code = normCode(b.code), { ses } = await open(code), ok = b.ok === true, ids = [].concat(b.ids || b.id || []).map(i => txt(i, 40)).slice(0, 300);
      const done = await tx(async t => {
        const r = await t("UPDATE leave_requests SET status=$3, decided_at=now(), decided_by=$4 WHERE session_id=$1 AND id=ANY($2) AND status='PENDING' RETURNING student_id,kind,minutes", [ses.id, ids, ok ? "APPROVED" : "REJECTED", me.id || null]);
        for (const y of r) { if (ok) await setMember(t, ses.id, [y.student_id], y.kind === "break" ? "break_until" : "left_at", y.kind === "break" ? new Date(Math.min(endsAt(ses), Date.now() + int(b.minutes || y.minutes, 1, 60, 5) * 6e4)) : new Date()); await audit(me, (y.kind === "break" ? "BREAK_" : "LEAVE_") + (ok ? "APPROVED" : "REJECTED"), { code, ids: [y.student_id] }, t); }
        if (r.length) await bump(t, ses.id); return r;
      });
      if (!done.length) throw new Stop(409, "Yêu cầu này đã được xử lý hoặc em đã huỷ"); const c = cls(code); for (const y of done) { const s = c.students[y.student_id]; if (s) { s.req = null; s.ans = { kind: y.kind, status: ok ? "APPROVED" : "REJECTED" }; ev(c, `Cô ${ok ? "đồng ý" : "chưa đồng ý"} cho <b>${esc(label(s.name))}</b> ${y.kind === "break" ? "nghỉ" : "rời lớp"}`); } }
      await refresh(code, done.map(y => y.student_id)); return { ok: 1, n: done.length };
    },
    // ----- Phiên bản: nhắc và kiểm tra -----
    "POST /api/c/update-remind": async ({ b, me }) => { const code = normCode(b.code), ids = b.ids ? await pick(code, b.ids) : null, pl = await policy(), n = await command(code, ids, "update", `Cô nhắc em cập nhật tiện ích Lớp học Meet${pl ? " lên bản " + pl.version : ""} sau buổi học nhé.`); await audit(me, "EXTENSION_UPDATE_REQUESTED", { code, ids }); return { n }; },
    "POST /api/c/version-check": async ({ b, me }) => { const code = normCode(b.code), ids = b.ids ? await pick(code, b.ids) : null, n = await command(code, ids, "check", ""); await audit(me, "EXTENSION_VERSION_CHECK", { code, ids }); return { n }; },
    // ----- Quyền gỡ tiện ích (độc lập với buổi học) -----
    "GET /api/c/uninstall": async ({ u }) => {
      const code = normCode(u.searchParams.get("code"));
      return { devices: (await q("SELECT v.*, s.name FROM extension_devices v JOIN students s ON s.id=v.student_id JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 WHERE s.hidden_at IS NULL AND (v.removed_at IS NULL OR v.removed_at > now()-interval '30 days') ORDER BY s.name, v.registered_at", [code])).map(v => ({ ...devView(v), sid: v.student_id, name: v.name, removed: ms(v.removed_at) })),
        requests: await q("SELECT r.id,r.student_id sid,s.name,r.reason,r.status,r.requested_at,r.decided_at FROM uninstall_requests r JOIN students s ON s.id=r.student_id JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 ORDER BY (r.status='PENDING_APPROVAL') DESC, r.requested_at DESC LIMIT 60", [code]),
        codes: await q("SELECT t.id,t.student_id sid,s.name,t.created_at,t.expires_at,t.used_at,t.revoked_at,t.failed_attempts FROM uninstall_tokens t JOIN students s ON s.id=t.student_id JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 ORDER BY t.created_at DESC LIMIT 30", [code]) };
    },
    "POST /api/c/uninstall-code": async ({ b, me }) => {
      const code = normCode(b.code), ids = await pick(code, [b.id]), [v] = await devOf(code, ids); if (!v) throw new Stop(409, "Máy của em chưa kết nối tiện ích 3.0 nên chưa tạo mã được.");
      const [p] = await q("SELECT cfg FROM focus_policies WHERE code=$1", [code]), min = b.minutes ? int(b.minutes, 1, 60, 10) : cleanCfg(p && p.cfg).codeMin, num = String(crypto.randomInt(0, 1e6)).padStart(6, "0"), until = Date.now() + min * 6e4;
      await tx(async t => { await t("UPDATE uninstall_tokens SET revoked_at=now() WHERE device_id=$1 AND used_at IS NULL AND revoked_at IS NULL", [v.id]); await t("INSERT INTO uninstall_tokens(id,token_hash,student_id,device_id,created_by,expires_at) VALUES($1,$2,$3,$4,$5,$6)", [rnd(8), pin(v.id, num), v.student_id, v.id, me.id || null, new Date(until)]); await audit(me, "UNINSTALL_CODE_CREATED", { code, ids }, t); });
      return { code: num, minutes: min, until, name: label(v.name), managed: v.may_disable === false };
    },
    // Cho phép, từ chối hoặc thu hồi. ids trống: cả lớp.
    "POST /api/c/unlock": async ({ b, me }) => {
      const code = normCode(b.code), act = b.action; if (!["allow", "reject", "revoke"].includes(act)) throw new Stop(400, "Thao tác không hợp lệ");
      const ids = b.ids ? await pick(code, b.ids) : (await q("SELECT s.id FROM students s JOIN class_students cs ON cs.student_id=s.id AND cs.code=$1 WHERE s.hidden_at IS NULL", [code])).map(r => r.id), devs = await devOf(code, ids), min = int(b.minutes, 5, 10080, 60); if (!devs.length) throw new Stop(409, "Chưa có máy nào kết nối tiện ích 3.0.");
      const n = await tx(async t => {
        const list = act === "allow" ? devs : act === "revoke" ? devs.filter(v => ["UNINSTALL_ALLOWED", "POLICY_SYNC_PENDING"].includes(removal(v))) : devs.filter(v => v.uninstall_status === "PENDING_APPROVAL"), d = list.map(v => v.id); if (!d.length) return 0;
        await t("UPDATE uninstall_requests SET status=$2, decided_at=now(), decided_by=$3 WHERE device_id=ANY($1) AND status=$4", [d, { allow: "APPROVED", reject: "REJECTED", revoke: "REVOKED" }[act], me.id || null, act === "revoke" ? "APPROVED" : "PENDING_APPROVAL"]);
        if (act === "allow") await t("UPDATE extension_devices SET uninstall_status=CASE WHEN may_disable IS FALSE THEN 'POLICY_SYNC_PENDING' ELSE 'UNINSTALL_ALLOWED' END, uninstall_until=now()+make_interval(mins => $2), uninstall_by=$3 WHERE id=ANY($1)", [d, min, me.id || null]);
        else await t("UPDATE extension_devices SET uninstall_status=$2, uninstall_until=NULL, uninstall_by=$3 WHERE id=ANY($1)", [d, act === "revoke" ? "REVOKED" : "REJECTED", me.id || null]);
        if (act === "revoke") await t("UPDATE uninstall_tokens SET revoked_at=now() WHERE device_id=ANY($1) AND used_at IS NULL AND revoked_at IS NULL", [d]);
        await audit(me, "UNINSTALL_" + { allow: "APPROVED", reject: "REJECTED", revoke: "REVOKED" }[act], { code, ids: list.map(v => v.student_id), result: act === "allow" ? min + " phút" : "ok" }, t); return d.length;
      });
      if (n) ev(cls(code), { allow: "Cô cho phép gỡ tiện ích", reject: "Cô từ chối yêu cầu gỡ tiện ích", revoke: "Cô thu hồi quyền gỡ tiện ích" }[act] + `: ${n} em`); await syncDev(code, ids); return { n, missing: ids.length - devs.length, managed: devs.filter(v => v.may_disable === false).length };
    },
    "POST /api/c/uninstall-code-revoke": async ({ b, me }) => { const code = normCode(b.code), [r] = await q("UPDATE uninstall_tokens t SET revoked_at=now() FROM class_students cs WHERE t.id=$1 AND cs.student_id=t.student_id AND cs.code=$2 AND t.used_at IS NULL AND t.revoked_at IS NULL RETURNING t.student_id", [txt(b.id, 20), code]); if (!r) throw new Stop(409, "Mã này đã dùng, hết hạn hoặc đã thu hồi"); await audit(me, "UNINSTALL_CODE_REVOKED", { code, ids: [r.student_id] }); return { ok: 1 }; },
    // ----- Nhật ký lớp, lưu trong database -----
    "GET /api/c/log": async ({ u }) => {
      const code = normCode(u.searchParams.get("code")), id = u.searchParams.get("id") || null;
      const r = await q(`SELECT * FROM (SELECT a.created_at at,'a' k,a.actor_name who,a.action what,COALESCE(s.name,'') target,a.result note FROM audit_logs a LEFT JOIN students s ON s.id=a.target WHERE a.code=$1 AND ($2::text IS NULL OR a.target=$2)
        UNION ALL SELECT e.at,'e',s.name,e.type,'',COALESCE(e.seconds::text,'') FROM focus_events e JOIN class_sessions c ON c.id=e.session_id JOIN students s ON s.id=e.student_id WHERE c.code=$1 AND ($2::text IS NULL OR e.student_id=$2)) z ORDER BY at DESC LIMIT 200`, [code, id]);
      return { log: r.map(y => ({ ...y, who: y.k === "e" ? label(y.who) : y.who })) };
    },

    // ===== Admin: phiên bản tiện ích =====
    "GET /api/c/releases": async ({ me }) => {
      admin(me); const a = await policy(true), dev = await q("SELECT COALESCE(NULLIF(v.version,''),'?') v, count(*)::int n, count(*) FILTER (WHERE v.version_status='UPDATE_FAILED')::int bad FROM extension_devices v JOIN students s ON s.id=v.student_id WHERE v.removed_at IS NULL AND s.hidden_at IS NULL GROUP BY 1"), known = dev.filter(y => Ver.valid(y.v)).sort((m, n) => Ver.cmp(n.v, m.v));
      return { releases: await q(`SELECT ${COLS} FROM extension_releases ORDER BY COALESCE(published_at,created_at) DESC, id DESC LIMIT 50`), active: a ? a.id : null, dist: DIST, maintenance: maint(),
        stats: { total: dev.reduce((m, y) => m + y.n, 0), versions: known.map(y => ({ v: y.v, n: y.n })), behind: a ? known.filter(y => Ver.cmp(y.v, a.version) < 0).reduce((m, y) => m + y.n, 0) : 0, failed: dev.reduce((m, y) => m + y.bad, 0), unknown: dev.filter(y => !Ver.valid(y.v)).reduce((m, y) => m + y.n, 0) },
        failures: await q("SELECT s.name, l.previous_version, l.target_version, l.error_message, l.created_at FROM extension_update_logs l JOIN students s ON s.id=l.student_id WHERE l.status='UPDATE_FAILED' ORDER BY l.id DESC LIMIT 10") };
    },
    "POST /api/c/release": async ({ b, me }) => {
      admin(me); const v = txt(b.version, 24), opt = y => { y = txt(y, 24); if (!y) return null; if (!Ver.valid(y)) throw new Stop(400, `Phiên bản “${y}” chưa đúng. Ví dụ: 3.0.0`); return y; }; if (!Ver.valid(v)) throw new Stop(400, "Phiên bản mới nhất chưa đúng. Ví dụ: 3.0.0");
      const r = { version: v, minimum_version: opt(b.minimum_version), required_version: opt(b.required_version), extension_id: txt(b.extension_id, 40) || null, notes: [].concat(b.notes || []).map(y => txt(y, 160)).filter(Boolean).slice(0, 10), update_url: txt(b.update_url, 300) || "/cai-dat", dist_ok: b.dist_ok === true, force_update: b.force_update === true, exact_required: b.exact_required === true, released_on: /^\d{4}-\d\d-\d\d$/.test(b.released_on) ? b.released_on : null };
      if (r.minimum_version && Ver.cmp(r.minimum_version, v) > 0) throw new Stop(400, "Phiên bản tối thiểu không được cao hơn phiên bản mới nhất"); if (r.required_version && Ver.cmp(r.required_version, v) > 0) throw new Stop(400, "Phiên bản yêu cầu không được cao hơn phiên bản mới nhất"); if (r.exact_required && !r.required_version) throw new Stop(400, "Bật “Yêu cầu đúng phiên bản” thì phải ghi phiên bản yêu cầu");
      if (r.extension_id && !/^[a-p]{32}$/.test(r.extension_id)) throw new Stop(400, "ID tiện ích gồm 32 chữ cái từ a đến p"); if (r.update_url !== "/cai-dat") { let y; try { y = new URL(r.update_url); } catch {} if (!y || y.protocol !== "https:") throw new Stop(400, "Link cập nhật phải bắt đầu bằng https://"); }
      const id = +b.id || null, [old] = id ? await q("SELECT status FROM extension_releases WHERE id=$1", [id]) : []; if (id && !old) throw new Stop(404, "Không thấy phiên bản này"); if (old && old.status === "PUBLISHED") checkRel(b, r);
      const val = [r.version, r.minimum_version, r.required_version, r.extension_id, JSON.stringify(r.notes), r.update_url, r.dist_ok, r.force_update, r.exact_required, r.released_on];
      const [o] = id ? await q("UPDATE extension_releases SET version=$1,minimum_version=$2,required_version=$3,extension_id=$4,notes=$5,update_url=$6,dist_ok=$7,force_update=$8,exact_required=$9,released_on=$10,updated_at=now() WHERE id=$11 RETURNING id", [...val, id]) : await q("INSERT INTO extension_releases(version,minimum_version,required_version,extension_id,notes,update_url,dist_ok,force_update,exact_required,released_on,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id", [...val, me.id || null]);
      await audit(me, "EXTENSION_VERSION_POLICY_CHANGED", { result: (id ? "sửa " : "nháp ") + v }); polAt = 0; if (old && old.status === "PUBLISHED") await tellAll(); return { id: o.id };
    },
    "POST /api/c/release-act": async ({ b, me }) => {
      admin(me); const [r] = await q(`SELECT ${COLS} FROM extension_releases WHERE id=$1`, [+b.id || 0]), act = b.act; if (!r) throw new Stop(404, "Không thấy phiên bản này"); const pub = r.status === "PUBLISHED", at = b.at ? new Date(b.at) : new Date(); if (isNaN(at)) throw new Stop(400, "Thời điểm áp dụng chưa đúng");
      if (act === "publish") { if (pub) throw new Stop(409, "Bản này đã công bố rồi"); checkRel(b, r); await q("UPDATE extension_releases SET status='PUBLISHED', published_at=now(), effective_at=$2, updated_at=now() WHERE id=$1", [r.id, at]); }
      else if (act === "delete") { if (pub) throw new Stop(409, "Chỉ xoá được bản nháp"); await q("DELETE FROM extension_releases WHERE id=$1 AND status='DRAFT'", [r.id]); }
      else if (!pub) throw new Stop(409, "Bản này chưa công bố");
      else if (act === "force-on" || act === "force-off") { const y = { ...r, force_update: act === "force-on" }; checkRel(b, y); await q("UPDATE extension_releases SET force_update=$2, updated_at=now() WHERE id=$1", [r.id, y.force_update]); }
      else if (act === "postpone") await q("UPDATE extension_releases SET effective_at=$2, updated_at=now() WHERE id=$1", [r.id, b.at ? at : null]);
      else if (act === "resume") { checkRel(b, r); await q("UPDATE extension_releases SET effective_at=now(), updated_at=now() WHERE id=$1", [r.id]); }
      else if (act === "restore") { checkRel(b, r); await q("INSERT INTO extension_releases(version,minimum_version,required_version,extension_id,notes,update_url,dist_ok,force_update,exact_required,released_on,status,published_at,effective_at,created_by) SELECT version,minimum_version,required_version,extension_id,notes,update_url,dist_ok,force_update,exact_required,released_on,'PUBLISHED',now(),now(),$2 FROM extension_releases WHERE id=$1", [r.id, me.id || null]); }
      else throw new Stop(400, "Thao tác không hợp lệ");
      await audit(me, act === "publish" ? "EXTENSION_RELEASE_PUBLISHED" : "EXTENSION_VERSION_POLICY_CHANGED", { result: act + " " + r.version }); polAt = 0; await tellAll(); return { ok: 1 };
    },
    "POST /api/c/release-check": async ({ me }) => { admin(me); const n = await tellAll(); await audit(me, "EXTENSION_VERSION_CHECK", { result: "toàn hệ thống: " + n + " máy" }); return { n }; },
    "GET /api/c/audit": async ({ me }) => { admin(me); return { log: await q("SELECT a.created_at at,'a' k,a.actor_name who,a.actor_role role,a.action what,COALESCE(s.name,'') target,a.result note,COALESCE(c.name,a.code,'') lop FROM audit_logs a LEFT JOIN students s ON s.id=a.target LEFT JOIN classes c ON c.meet_code=a.code ORDER BY a.id DESC LIMIT 200") }; }
  };
  // Chính sách phiên bản đổi: nhắc các máy đang học kiểm tra lại. Em đang trong buổi không bị ngắt.
  async function tellAll() { await policy(true); let n = 0; for (const c of x.classes()) n += await command(c.code, null, "check", ""); return n; }
  // Chrome tự mở trang này sau khi tiện ích bị gỡ: bằng chứng duy nhất để ghi "đã gỡ".
  async function bye(key) {
    if (!/^[0-9a-f]{32}$/.test(key || "")) return; const [v] = await q("UPDATE extension_devices SET removed_at=now(), uninstall_status='REMOVED_CONFIRMED' WHERE bye=$1 AND removed_at IS NULL RETURNING student_id,id,uninstall_by", [key]); if (!v) return;
    await q("UPDATE student_devices SET revoked_at=now() WHERE device_id=$1 AND revoked_at IS NULL", [v.id]); forget(v.student_id); const [s] = await q("SELECT name FROM students WHERE id=$1", [v.student_id]);
    for (const { code } of await q("SELECT code FROM class_students WHERE student_id=$1", [v.student_id])) { const c = cls(code), l = c.students[v.student_id]; if (l && l.dev) l.dev.un = "REMOVED_CONFIRMED"; ev(c, `<b>${esc(label(s.name))}</b> đã gỡ tiện ích`, v.uninstall_by ? 0 : 1); await audit({ role: "student", name: label(s.name) }, "UNINSTALL_COMPLETED", { code, ids: [v.student_id], result: v.uninstall_by ? "đã được phép" : "chưa xin phép" }); push(c); }
  }
  return { routes, flush, room, join, beat, view, roomView, settle, muted, sweep, finish, begin, purge, refresh, nudge, audit, cleanExt, bye, devView, removal, load, REASONS, ping: () => { for (const r of streams.values()) r.res.write(": p\n\n"); }, DIST };
};
module.exports.TYPES = TYPES;
