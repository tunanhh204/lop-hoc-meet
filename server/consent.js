// Đồng ý điện tử và quyền chụp ảnh. Nguyên tắc: không xác minh được thì KHÔNG chụp.
const crypto = require("crypto"), fs = require("fs"), path = require("path");
const DAY = 864e5, env = process.env;
const LINK_DAYS = 7, VALID_DAYS = 365, KEEP_DAYS = 7, MAX_SHOTS = 6, SESSION_HOURS = 4, PERMIT_MS = 20000;
const rnd = n => crypto.randomBytes(n).toString("hex");
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const txt = (s, n = 120) => String(s ?? "").trim().replace(/[\u0000-\u001f]/g, " ").slice(0, n);
class Stop extends Error { constructor(code, msg, extra) { super(msg); this.code = code; this.extra = extra; } }

const terms = JSON.parse(fs.readFileSync(path.join(__dirname, "terms.json"), "utf8"));
// Đổi một chữ trong điều khoản là phiên bản đổi theo, mọi người phải xác nhận lại.
const VERSION = terms.version + "-" + sha(JSON.stringify([terms.guardian, terms.student])).slice(0, 8);
const TEACHER = env.TEACHER_NAME && env.TEACHER_CONTACT ? `${env.TEACHER_NAME}, ${env.TEACHER_CONTACT}` : "";
const filled = JSON.parse(JSON.stringify({ guardian: terms.guardian, student: terms.student }).replaceAll("[tên cô, số liên hệ]", JSON.stringify(TEACHER).slice(1, -1)));
const CONTENT_ID = sha(VERSION + JSON.stringify(filled));
const termsFor = (who, name) => ({ version: VERSION, contentId: CONTENT_ID, ...JSON.parse(JSON.stringify(filled[who]).replaceAll("[tên em]", JSON.stringify(name).slice(1, -1))) });

module.exports = ({ teacherAuth, normCode, cls, push, ev, esc, body, send, html }) => {
  const SECRET = env.CONSENT_SECRET || "";
  const mac = s => crypto.createHmac("sha256", SECRET).update(s).digest("hex");
  const missing = [["DATABASE_URL", env.DATABASE_URL], ["CONSENT_SECRET", SECRET.length >= 16], ["TEACHER_NAME", env.TEACHER_NAME], ["TEACHER_CONTACT", env.TEACHER_CONTACT]].filter(x => !x[1]).map(x => x[0]);
  let pool, initing, MAINT = false;
  if (!missing.length) {
    const { Pool } = require("pg");
    pool = new Pool({ connectionString: env.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000, query_timeout: 8000, idleTimeoutMillis: 30000 });
    pool.on("error", e => console.error("Database:", e.message));
    pool.query("CREATE TABLE IF NOT EXISTS app_settings (key text PRIMARY KEY, value text)")
      .then(() => pool.query("SELECT value FROM app_settings WHERE key='maintenance'"))
      .then(r => { MAINT = !!(r.rows[0] && r.rows[0].value === "1"); if (MAINT) console.warn("ĐANG BẬT chế độ bảo trì"); })
      .catch(e => console.error("Nạp cờ bảo trì:", e.message));
  } else console.warn("Chưa bật hệ thống đồng ý, thiếu: " + missing.join(", ") + ". Không chụp ảnh học sinh nào.");

  const init = () => initing ||= (async () => {
    await pool.query(fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8"));
    await pool.query("INSERT INTO terms_versions(content_id,version,content) VALUES($1,$2,$3) ON CONFLICT DO NOTHING", [CONTENT_ID, VERSION, JSON.stringify(filled)]);
    await purge();
  })().catch(e => { initing = null; throw e; });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  async function tx(fn) {
    const c = await pool.connect();
    try { await c.query("BEGIN"); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query("COMMIT"); return r; }
    catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  }
  // Tài khoản chủ = người đầu tiên có tài khoản (kích hoạt bằng TEACHER_KEY), id nhỏ nhất.
  async function isOwner(req) {
    const me = await teacherAuth(req); if (!me) return false;
    const [o] = await q("SELECT id FROM admin_users ORDER BY id LIMIT 1");
    return !!(o && String(o.id) === String(me.id));
  }
  async function purge() {
    await pool.query("DELETE FROM evidence_images WHERE expires_at < now()");
    await pool.query("DELETE FROM capture_log WHERE at < now() - make_interval(days => $1)", [KEEP_DAYS]);
  }
  if (pool) { init().catch(e => console.error("Database chưa sẵn sàng:", e.message)); setInterval(() => init().then(purge).catch(() => {}), 36e5).unref(); }

  // ---- Bằng chứng: chuỗi băm có khoá, sửa một dòng là lộ ----
  const recordText = r => JSON.stringify([String(r.id), r.request_id, r.student_id, r.guardian_id, r.purpose, r.decision, r.actor, r.channel, r.terms_version, r.content_id, new Date(r.at).toISOString()]);
  async function record(t, rq, actor, channel, items) {
    await t("SELECT pg_advisory_xact_lock(740021)");
    const [last] = await t("SELECT id,hash FROM consent_records ORDER BY id DESC LIMIT 1");
    let id = last ? Number(last.id) : 0, prev = last ? last.hash : "";
    for (const [purpose, decision] of items) {
      const r = { id: ++id, request_id: rq.id, student_id: rq.student_id, guardian_id: rq.guardian_id, purpose, decision, actor, channel, terms_version: rq.terms_version, content_id: CONTENT_ID, at: new Date() };
      const hash = mac(prev + recordText(r));
      await t("INSERT INTO consent_records VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)", [r.id, r.request_id, r.student_id, r.guardian_id, purpose, decision, actor, channel, r.terms_version, r.content_id, r.at, prev, hash]);
      prev = hash;
    }
  }
  async function verifyChain() {
    let prev = "", expect = 1;
    for (const r of await q("SELECT * FROM consent_records ORDER BY id")) {
      if (Number(r.id) !== expect++ || r.prev_hash !== prev || r.hash !== mac(prev + recordText(r))) return { ok: false, at: String(r.id) };
      prev = r.hash;
    }
    return { ok: true, count: expect - 1 };
  }

  // ---- Trạng thái hiệu lực, luôn tính từ bằng chứng ----
  function evaluate(rq, recs, now = Date.now()) {
    const last = (who, p) => { let d = null; for (const r of recs) if (r.purpose === p && (who === "student" ? r.actor === "student" : r.actor !== "student")) d = r.decision; return d; };
    const wd = p => recs.some(r => r.purpose === p && r.decision === "withdrawn");
    const stale = rq.terms_version !== VERSION || (rq.valid_until && new Date(rq.valid_until) < now);
    const out = { guardian: {}, student: {}, allowed: {}, stale };
    for (const p of ["study", "capture"]) {
      out.guardian[p] = last("guardian", p); out.student[p] = last("student", p);
      out.allowed[p] = !stale && !wd(p) && out.guardian[p] === "granted" && out.student[p] === "granted";
    }
    if (!out.allowed.study) out.allowed.capture = false;
    out.reason = p => wd(p) ? "Đã rút lại đồng ý" : !out.guardian[p] ? "Cô chưa duyệt đồng ý của phụ huynh" : out.guardian[p] !== "granted" ? "Phụ huynh không đồng ý"
      : !out.student[p] ? "Học sinh chưa xác nhận" : out.student[p] !== "granted" ? "Học sinh không đồng ý" : stale ? "Hết hiệu lực hoặc điều khoản đã đổi" : "";
    out.withdrawn = { study: wd("study"), capture: wd("capture") };
    return out;
  }
  function status(rq, e) {
    if (e.withdrawn.study || e.withdrawn.capture) return "withdrawn";
    if (e.stale) return "expired";
    if (!rq.student_at) return "not_confirmed";
    if (e.student.study !== "granted") return "declined";
    if (!e.guardian.study) return "waiting_teacher";
    if (e.guardian.study !== "granted") return "declined";
    return e.allowed.capture ? "done" : "no_capture";
  }
  const recsOf = (t, id) => t("SELECT * FROM consent_records WHERE request_id=$1 ORDER BY id", [id]);
  const current = async (t, sid) => (await t("SELECT * FROM consent_requests WHERE student_id=$1 ORDER BY seq DESC LIMIT 1", [sid]))[0];
  const lock = (t, sid, mode = "UPDATE") => t(`SELECT id FROM students WHERE id=$1 FOR ${mode}`, [sid]);

  const linkSig = code => mac("link-lop:" + code).slice(0, 20);
  // ---- Chống dò (chỉ giữ trong RAM, không lưu địa chỉ IP) ----
  let tries = new Map(); setInterval(() => { tries = new Map(); }, 6e5).unref();
  const who = req => sha(String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim()).slice(0, 16);
  const limited = (k, max) => (tries.get(k) || 0) >= max || (tries.get("all") || 0) >= 300;
  const miss = k => { for (const x of [k, "all"]) tries.set(x, (tries.get(x) || 0) + 1); };

  // ---- Rút lại: khoá dòng học sinh nên lần chụp đang chờ phải xếp sau và bị từ chối ----
  const photo = require("./photo"), photoAt = new Map(), cache = new Map(), permits = new Map(), live = new Map();
  const label = n => n || "Học sinh chưa có tên";
  const forget = sid => { cache.delete(sid); for (const [k, p] of permits) if (p.sid === sid) permits.delete(k); };
  async function withdraw(sid, rid, purposes, actor, channel) {
    if (!purposes.length || purposes.some(p => p !== "study" && p !== "capture")) throw new Stop(400, "Chọn mục cần rút lại");
    if (purposes.includes("study")) purposes = ["study", "capture"];
    const n = await tx(async t => {
      await lock(t, sid);
      const rq = await current(t, sid);
      if (!rq || (rid && rq.id !== rid)) throw new Stop(409, "Yêu cầu này đã được thay bằng yêu cầu mới");
      const e = evaluate(rq, await recsOf(t, rq.id));
      const side = actor === "student" ? e.student : e.guardian;
      const todo = purposes.filter(p => side[p] === "granted" && !e.withdrawn[p]);
      if (!todo.length) throw new Stop(409, "Không có đồng ý nào đang hiệu lực để rút");
      await record(t, rq, actor, channel, todo.map(p => [p, "withdrawn"]));
      await t("UPDATE consent_requests SET withdrawn_at=now() WHERE id=$1", [rq.id]);
      if (purposes.includes("study")) await t("UPDATE students SET avatar=NULL WHERE id=$1", [sid]);
      return (await t("DELETE FROM evidence_images WHERE student_id=$1 RETURNING id", [sid])).length;
    });
    forget(sid);
    const s = live.get(sid);
    if (s) { ev(s.c, `<b>${esc(label(s.s.name))}</b>: đã rút lại đồng ý, ngừng chụp`, 2); if (purposes.includes("study")) { delete s.c.students[sid]; live.delete(sid); } push(s.c); }
    return { ok: 1, deletedImages: n };
  }

  // ---- Thiết bị của học sinh ----
  async function device(req, t = q) {
    const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization || "");
    const [d] = m ? await t("SELECT d.*, s.name, left(md5(s.avatar),10) ava FROM student_devices d JOIN students s ON s.id=d.student_id WHERE token_hash=$1 AND revoked_at IS NULL", [sha(m[1])]) : [];
    if (!d) throw new Stop(401, "Em mở link lớp cô gửi để bắt đầu", { stop: true });
    return d;
  }
  async function stateOf(d, t = q) {
    const rq = await current(t, d.student_id);
    if (!rq || rq.id !== d.request_id) throw new Stop(401, "Em mở lại link lớp cô gửi nhé.", { stop: true });
    return { rq, e: evaluate(rq, await recsOf(t, rq.id)) };
  }
  const session = async (t, code) => (await t("SELECT * FROM class_sessions WHERE code=$1 AND ended_at IS NULL AND started_at > now() - make_interval(hours => $2)", [code, SESSION_HOURS]))[0];
  const logCap = (sid, result, reason) => q("INSERT INTO capture_log(student_id,result,reason) VALUES($1,$2,$3)", [sid, result, reason]).catch(() => {});

  // Kiểm tra trước khi chụp. Trả về lý do nếu không được chụp.
  async function gate(t, d, code) {
    const ses = await session(t, code), l = live.get(d.student_id);
    if (!ses) return { reason: "Cô chưa bắt đầu buổi học" };
    if (ses.paused) return { reason: "Cô đang tạm ngưng chụp" };
    if (!l || l.code !== code || Date.now() - l.s.seen > 30000 || !l.sharing) return { reason: "Phiên chia sẻ không hợp lệ" };
    if (l.meet !== "hidden" && l.meet !== "unfocused") return { reason: "Em đang ở Meet" };
    const { rq, e } = await stateOf(d, t);
    if (!e.allowed.capture) return { reason: e.reason("study") || e.reason("capture") };
    const [{ n }] = await t("SELECT count(*)::int n FROM evidence_images WHERE student_id=$1 AND session_id=$2", [d.student_id, ses.id]);
    if (n >= MAX_SHOTS) return { reason: "Đã đủ số ảnh tối đa của buổi" };
    return { ok: true, ses, rq };
  }

  const routes = {
    // ===== Phụ huynh =====
    "POST /api/p/open": async ({ b, k }) => { const { rq, s } = await link(b, k); return parentView(rq, s); },
    "POST /api/p/confirm": async ({ b, k }) => {
      const { rq, s } = await link(b, k), c = b.choices || {};
      if (b.contentId !== CONTENT_ID) throw new Stop(409, "Điều khoản vừa được cập nhật. Phụ huynh tải lại trang để đọc bản mới.");
      if (c.relationship !== true) throw new Stop(400, "Cần xác nhận là cha, mẹ hoặc người giám hộ của em");
      await tx(async t => {
        await lock(t, rq.student_id);
        const now = await current(t, rq.student_id);
        if (now.id !== rq.id || now.terms_version !== VERSION) throw new Stop(409, "Link này đã cũ. Phụ huynh nhờ cô gửi link mới.");
        if (now.guardian_at) throw new Stop(409, "Đã có xác nhận trước đó");
        const study = c.study === true;
        await record(t, rq, "guardian", "parent_link", [["relationship", "granted"], ["study", study ? "granted" : "refused"], ["capture", study && c.capture === true ? "granted" : "refused"]]);
        await t("UPDATE consent_requests SET guardian_at=now() WHERE id=$1", [rq.id]);
      });
      forget(rq.student_id);
      return parentView((await q("SELECT * FROM consent_requests WHERE id=$1", [rq.id]))[0], s);
    },
    "POST /api/p/withdraw": async ({ b, k }) => { const { rq } = await link(b, k); return withdraw(rq.student_id, rq.id, [].concat(b.purposes || []), "guardian", "parent_link"); },

    // ===== Học sinh, trong tiện ích =====
    "POST /api/s/terms": async () => termsFor("student", ""),
    // Đăng ký từ link lớp. Máy đã đăng ký thì giữ nguyên học sinh cũ nên không bị lặp.
    "POST /api/s/enroll": async ({ b, req }) => {
      const k = "enroll:" + who(req); if (limited(k, 20)) throw new Stop(429, "Thử nhiều lần quá. Em đợi 10 phút nhé.");
      const code = normCode(b.c), c = b.choices || {}, token = rnd(32);
      if (b.k !== linkSig(code)) { miss(k); throw new Stop(403, "Link lớp không đúng. Em nhờ cô gửi lại link."); }
      if (b.contentId !== CONTENT_ID) throw new Stop(409, "Điều khoản vừa được cập nhật. Em tải lại trang nhé.");
      miss(k);
      const old = await device(req).catch(e => { if (e instanceof Stop) return null; throw e; });
      const study = c.study === true, cap = study && c.capture === true, sid = old ? old.student_id : rnd(6);
      await tx(async t => {
        if (old) await lock(t, sid); else await t("INSERT INTO students(id,name) VALUES($1,'')", [sid]);
        const rq = { id: rnd(8), student_id: sid, guardian_id: null, terms_version: VERSION };
        await t("INSERT INTO consent_requests(id,student_id,terms_version,link_hash,link_expires_at,student_at,valid_until) VALUES($1,$2,$3,$4,now(),now(),now()+make_interval(days => $5))", [rq.id, sid, VERSION, sha(rnd(32)), VALID_DAYS]);
        await record(t, rq, "student", "class_link", [["study", study ? "granted" : "refused"], ["capture", cap ? "granted" : "refused"]]);
        await t("UPDATE student_devices SET revoked_at=now() WHERE student_id=$1 AND revoked_at IS NULL", [sid]);
        await t("INSERT INTO student_devices(token_hash,request_id,student_id) VALUES($1,$2,$3)", [sha(token), rq.id, sid]);
        await t("UPDATE students SET code=$2 WHERE id=$1", [sid, code]);
      });
      forget(sid); return { token };
    },
    "POST /api/s/name": async ({ b, req }) => {
      const d = await device(req), name = txt(b.name, 60); if (name.length < 2) throw new Stop(400, "Em ghi họ và tên nhé");
      if (name !== d.name) {
        await q("UPDATE students SET name=$2 WHERE id=$1", [d.student_id, name]);
        const l = live.get(d.student_id); if (l) { if (d.name) ev(l.c, `<b>${esc(d.name)}</b> đổi tên thành <b>${esc(name)}</b>`); l.s.name = name; push(l.c); }
      }
      return { name };
    },
    // Ảnh tài khoản Google của em, lấy ở màn chờ vào Meet. Chỉ nhận khi em đang đồng ý; rút đồng ý hoặc xoá em thì xoá ảnh.
    "POST /api/s/photo": async ({ b, req }) => {
      const d = await device(req), ok = async t => { const { e } = await stateOf(d, t); if (e.stale || e.withdrawn.study || e.student.study !== "granted") throw new Stop(403, "Chưa đủ đồng ý để lưu ảnh"); };
      await ok(q); if (Date.now() - (photoAt.get(d.student_id) || 0) < 20000) throw new Stop(429, "Em thử lại sau ít giây"); photoAt.set(d.student_id, Date.now());
      const img = await photo(b.url, 96); if (!img) throw new Stop(400, "Không lấy được ảnh");
      const ava = await tx(async t => { await lock(t, d.student_id); await ok(t); return (await t("UPDATE students SET avatar=$2 WHERE id=$1 AND hidden_at IS NULL RETURNING left(md5(avatar),10) ava", [d.student_id, img]))[0]?.ava; });
      const l = live.get(d.student_id); if (l && ava) { l.s.ava = ava; push(l.c); }
      return { ok: 1 };
    },
    "POST /api/s/state": async ({ b, req }) => {
      const d = await device(req), { rq, e } = await stateOf(d);
      const ses = b.code && !e.stale && !e.withdrawn.study && e.student.study === "granted" ? await session(q, normCode(b.code)) : null;
      return { name: d.name, ready: !e.stale && !e.withdrawn.study && e.student.study === "granted", pending: !e.guardian.study, student: e.student, allowed: e.allowed, withdrawn: e.withdrawn, stale: e.stale, session: ses ? ses.id : null };
    },
    "POST /api/s/withdraw": async ({ b, req }) => { const d = await device(req); return withdraw(d.student_id, d.request_id, [].concat(b.purposes || []), "student", "extension"); },
    "POST /api/s/hb": async ({ b, req }) => {
      const code = normCode(b.code), d = await device(req);
      let a = cache.get(d.student_id);
      if (!a || a.rid !== d.request_id || Date.now() - a.at > 30000) { const { rq, e } = await stateOf(d); a = { rid: rq.id, at: Date.now(), study: e.allowed.study, capture: e.allowed.capture, pending: !e.stale && !e.withdrawn.study && e.student.study === "granted" && !e.guardian.study }; cache.set(d.student_id, a); }
      if (!a.study && !a.pending) throw new Stop(403, "Chưa đủ đồng ý để ghi nhận trạng thái học", { stop: true });
      const ses = await session(q, code); if (!ses) return { session: null };
      const c = cls(code); c.on = true; const meet = ["visible", "unfocused", "hidden", "closed"].includes(b.meet) ? b.meet : "closed", away = Math.max(0, Math.min(86400, b.away | 0)), sharing = b.sharing === true;
      let s = c.students[d.student_id];
      if (a.pending) { // chưa duyệt: chỉ cho cô biết có em đang chờ, không ghi nhận trạng thái học
        const first = !s; s = c.students[d.student_id] ||= { id: d.student_id, name: d.name, title: "", host: "", st: "wait", viol: 0, reminder: null, mode: "ext", at: Date.now() };
        s.st = "wait"; s.note = ""; s.name = d.name; s.ava = d.ava; s.seen = Date.now(); live.set(d.student_id, { s, c, code, meet: "visible", sharing: false }); if (first) push(c);
        return { session: ses.id, pending: true, name: d.name };
      }
      if (s && s.st === "wait") { delete c.students[d.student_id]; s = null; }
      if (!s) { s = c.students[d.student_id] = { id: d.student_id, name: d.name, title: "", host: "", windows: 1, meetOpen: true, st: "learn", viol: 0, seen: Date.now(), at: Date.now(), shot: null, reminder: null, capture: false, mode: "ext" }; ev(c, `<b>${esc(label(d.name))}</b> vào lớp`); }
      const prev = s.st, prevNote = s.note || "";
      // Báo ngay khi em rời Meet, không chờ đủ số giây.
      s.note = b.stopped ? "Đã bấm Dừng ngay" : meet === "closed" ? "Không mở phòng Meet" : meet === "hidden" ? "Đã chuyển sang tab khác" : meet === "unfocused" ? "Đã mở cửa sổ khác" : a.capture && !sharing ? "Chưa chia sẻ toàn màn hình" : "";
      s.st = s.note ? "off" : "learn"; s.seen = Date.now(); s.ava = d.ava; s.meetOpen = meet !== "closed"; s.noCapture = !a.capture;
      if (s.st === "off" && (prev !== "off" || s.note.slice(0, 4) !== prevNote.slice(0, 4))) { s.viol++; ev(c, `<b>${esc(label(d.name))}</b>: ${s.note}`, true); }
      live.set(d.student_id, { s, c, code, meet, sharing });
      const reminder = s.reminder; s.reminder = null; push(c);
      return { session: ses.id, name: d.name, away: ses.away_seconds, paused: ses.paused, capture: a.capture, reminder };
    },
    "POST /api/s/permit": async ({ b, req }) => {
      const d = await device(req), code = normCode(b.code);
      let g; try { g = await gate(q, d, code); } catch (e) { if (!(e instanceof Stop)) throw e; g = { reason: e.message }; }
      if (!g.ok) { await logCap(d.student_id, "skipped", g.reason); throw new Stop(403, g.reason); }
      const permit = rnd(24); permits.set(permit, { sid: d.student_id, code, until: Date.now() + PERMIT_MS });
      return { permit };
    },
    "POST /api/s/shot": async ({ b, req }) => {
      const d = await device(req), p = permits.get(b.permit); permits.delete(b.permit);
      if (!p || p.sid !== d.student_id || p.until < Date.now()) { await logCap(d.student_id, "rejected", "Không có giấy phép chụp hợp lệ"); throw new Stop(403, "Không có giấy phép chụp hợp lệ"); }
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b.img || ""), jpeg = m && Buffer.from(m[1], "base64");
      if (!jpeg || jpeg.length > 1.5e6 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Stop(400, "Ảnh không hợp lệ");
      const r = await tx(async t => {
        await lock(t, d.student_id, "SHARE");           // xếp hàng với thao tác rút lại
        const g = await gate(t, d, p.code); if (!g.ok) return g;
        await t("INSERT INTO evidence_images(id,student_id,request_id,session_id,away_seconds,jpeg,expires_at) VALUES($1,$2,$3,$4,$5,$6,now()+make_interval(days => $7))", [rnd(8), d.student_id, g.rq.id, g.ses.id, Math.max(0, Math.min(86400, b.away | 0)), jpeg, KEEP_DAYS]);
        return g;
      });
      await logCap(d.student_id, r.ok ? "captured" : "rejected", r.reason || "Đủ điều kiện");
      if (!r.ok) throw new Stop(403, r.reason);
      const l = live.get(d.student_id); if (l) { l.s.shots = (l.s.shots || 0) + 1; ev(l.c, `<b>${esc(label(d.name))}</b>: đã chụp bằng chứng`, true); push(l.c); }
      return { ok: 1 };
    },

    // ===== Cô giáo =====
    "GET /api/c/list": async ({ u }) => {
      const out = [], code = u.searchParams.get("code") ? normCode(u.searchParams.get("code")) : null;
      for (const s of await q("SELECT s.id,s.name,s.created_at,left(md5(s.avatar),10) ava,(SELECT count(*)::int FROM evidence_images i WHERE i.student_id=s.id AND i.expires_at>now()) images FROM students s WHERE hidden_at IS NULL AND ($1::text IS NULL OR s.code=$1) AND EXISTS (SELECT 1 FROM consent_requests r WHERE r.student_id=s.id) ORDER BY s.name, s.created_at", [code])) {
        const rq = await current(q, s.id), recs = await recsOf(q, rq.id), e = evaluate(rq, recs);
        out.push({ ...s, status: status(rq, e), by: recs.some(r => r.actor === "guardian") ? "guardian" : recs.some(r => r.actor === "teacher_attest") ? "teacher" : "", student: e.student, allowed: e.allowed, studentAt: rq.student_at, validUntil: rq.valid_until });
      }
      return { students: out };
    },
    // ===== Nhiều lớp học =====
    "GET /api/c/classes": async () => ({ classes: await q(
      "SELECT c.id,c.name,c.grade,c.subject,c.room,c.meet_code,c.color,c.created_at, (SELECT count(*)::int FROM students s WHERE s.code=c.meet_code AND s.hidden_at IS NULL AND EXISTS (SELECT 1 FROM consent_requests r WHERE r.student_id=s.id)) students FROM classes c ORDER BY c.created_at") }),
    "GET /api/c/class": async ({ u }) => {
      const [c] = await q("SELECT id,name,grade,subject,room,meet_code,color FROM classes WHERE id=$1", [u.searchParams.get("id")]);
      if (!c) throw new Stop(404, "Không thấy lớp này"); return { class: c };
    },
    "POST /api/c/class": async ({ b }) => {
      const name = txt(b.name, 60); if (name.length < 1) throw new Stop(400, "Cô đặt tên lớp nhé");
      const grade = txt(b.grade, 20), subject = txt(b.subject, 30), room = txt(b.room, 30);
      const color = ["pink", "mint", "lilac", "cream", "sky"].includes(b.color) ? b.color : "pink";
      let code = null;
      if (b.meet_code != null && String(b.meet_code).trim()) { code = normCode(b.meet_code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng (dạng abc-defg-hij)"); }
      const id = txt(b.id, 20) || rnd(6);
      if (code) { const [dup] = await q("SELECT id FROM classes WHERE meet_code=$1 AND id<>$2", [code, id]); if (dup) throw new Stop(409, "Mã phòng Meet này đã dùng cho lớp khác"); }
      await tx(async t => {
        const [ex] = b.id ? await t("SELECT id FROM classes WHERE id=$1", [id]) : [];
        if (ex) await t("UPDATE classes SET name=$2,grade=$3,subject=$4,room=$5,meet_code=$6,color=$7 WHERE id=$1", [id, name, grade, subject, room, code, color]);
        else await t("INSERT INTO classes(id,name,grade,subject,room,meet_code,color) VALUES($1,$2,$3,$4,$5,$6,$7)", [id, name, grade, subject, room, code, color]);
        if (code) await t("INSERT INTO class_names(code,name) VALUES($1,$2) ON CONFLICT (code) DO UPDATE SET name=$2", [code, name]);
      });
      return { id };
    },
    "POST /api/c/class-remove": async ({ b }) => {
      const id = txt(b.id, 20);
      await tx(async t => {
        const [c] = await t("SELECT meet_code FROM classes WHERE id=$1", [id]); if (!c) return;
        if (c.meet_code) { await t("UPDATE class_sessions SET ended_at=now() WHERE code=$1 AND ended_at IS NULL", [c.meet_code]); await t("DELETE FROM class_names WHERE code=$1", [c.meet_code]); }
        await t("DELETE FROM classes WHERE id=$1", [id]);
      });
      return { ok: 1 };
    },
    // ===== Chế độ bảo trì =====
    "GET /api/c/maintenance": async ({ req }) => ({ on: MAINT, owner: await isOwner(req) }),
    "POST /api/c/maintenance": async ({ b, req }) => {
      if (!await isOwner(req)) throw new Stop(403, "Chỉ tài khoản quản trị đầu tiên (người kích hoạt bằng mã KEY) mới bật/tắt được chế độ bảo trì.");
      MAINT = !!b.on;
      await q("INSERT INTO app_settings(key,value) VALUES('maintenance',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [MAINT ? "1" : "0"]);
      console.warn(MAINT ? "Bật chế độ bảo trì" : "Tắt chế độ bảo trì");
      return { on: MAINT };
    },
    "POST /api/c/class-link": async ({ b, req }) => {
      const code = normCode(b.code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng");
      return { url: baseUrl(req) + "/join?c=" + code + "&k=" + linkSig(code) };
    },
    // Cô xác nhận phụ huynh đã đồng ý. Ghi đúng người xác nhận là cô, không ghi thành phụ huynh.
    "POST /api/c/attest": async ({ b }) => {
      if (b.confirm !== true) throw new Stop(400, "Cô cần xác nhận phụ huynh đã đồng ý");
      let n = 0;
      for (const id of [].concat(b.ids || []).slice(0, 200)) n += await tx(async t => {
        await lock(t, id); const rq = await current(t, id); if (!rq) return 0;
        if (status(rq, evaluate(rq, await recsOf(t, rq.id))) !== "waiting_teacher") return 0;
        await record(t, rq, "teacher_attest", "teacher", [["study", "granted"], ["capture", "granted"]]);
        await t("UPDATE consent_requests SET guardian_at=now() WHERE id=$1", [rq.id]); return 1;
      }).then(x => { forget(id); return x; });
      return { approved: n };
    },
    "POST /api/c/parent-link": async ({ b, req }) => {
      const token = rnd(32);
      await tx(async t => { await lock(t, b.id); const rq = await current(t, b.id); if (!rq) throw new Stop(404, "Không có học sinh này"); await t("UPDATE consent_requests SET link_hash=$2, link_expires_at=$3 WHERE id=$1", [rq.id, sha(token), new Date(Date.now() + LINK_DAYS * DAY)]); });
      return { url: baseUrl(req) + "/xac-nhan#" + token };
    },
    "POST /api/c/remove": async ({ b }) => {
      await tx(async t => { await lock(t, b.id); await t("UPDATE students SET hidden_at=now(), avatar=NULL WHERE id=$1", [b.id]); await t("UPDATE student_devices SET revoked_at=now() WHERE student_id=$1 AND revoked_at IS NULL", [b.id]); await t("DELETE FROM evidence_images WHERE student_id=$1", [b.id]); });
      forget(b.id); const l = live.get(b.id); if (l) { delete l.c.students[b.id]; live.delete(b.id); push(l.c); }
      return { ok: 1 };
    },
    "POST /api/c/withdraw": async ({ b }) => withdraw(b.id, null, [].concat(b.purposes || []), "teacher_for_guardian", "teacher"),
    "GET /api/c/history": async ({ u }) => ({
      records: await q("SELECT id::text,purpose,decision,actor,channel,terms_version,at FROM consent_records WHERE student_id=$1 ORDER BY id DESC", [u.searchParams.get("id")]),
      captures: await q("SELECT at,result,reason FROM capture_log WHERE student_id=$1 ORDER BY id DESC LIMIT 50", [u.searchParams.get("id")]) }),
    "GET /api/c/avatar": async ({ u }) => { const [i] = await q("SELECT avatar FROM students WHERE id=$1 AND avatar IS NOT NULL", [u.searchParams.get("id")]); if (!i) throw new Stop(404, "Không có ảnh"); const [, type, d] = /^data:(image\/\w+);base64,(.*)$/.exec(i.avatar); return { raw: Buffer.from(d, "base64"), type, cache: "private, max-age=86400" }; },
    "GET /api/c/images": async ({ u }) => ({ images: await q("SELECT id,at,away_seconds,expires_at FROM evidence_images WHERE student_id=$1 AND expires_at>now() ORDER BY at DESC", [u.searchParams.get("id")]) }),
    "GET /api/c/image": async ({ u }) => { const [i] = await q("SELECT jpeg FROM evidence_images WHERE id=$1 AND expires_at>now()", [u.searchParams.get("id")]); if (!i) throw new Stop(404, "Ảnh đã bị xoá"); return { raw: i.jpeg, type: "image/jpeg" }; },
    "POST /api/c/image-delete": async ({ b }) => { await q("DELETE FROM evidence_images WHERE id=$1", [b.id]); return { ok: 1 }; },
    "GET /api/c/session": async ({ u }) => { const code = normCode(u.searchParams.get("code")); return { session: (await session(q, code)) || null, name: ((await q("SELECT name FROM class_names WHERE code=$1", [code]))[0] || {}).name || "" }; },
    "POST /api/c/class-name": async ({ b }) => {
      const code = normCode(b.code), name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 40); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Cô nhập mã phòng Meet trước nhé");
      if (name) await q("INSERT INTO class_names(code,name) VALUES($1,$2) ON CONFLICT (code) DO UPDATE SET name=$2", [code, name]); else await q("DELETE FROM class_names WHERE code=$1", [code]); return { name };
    },
    "POST /api/c/session": async ({ b }) => {
      const code = normCode(b.code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng");
      const away = Math.max(15, Math.min(600, b.away | 0 || 30));
      await tx(async t => {
        await t("SELECT pg_advisory_xact_lock(740022)");
        await t("UPDATE class_sessions SET ended_at=now() WHERE ended_at IS NULL AND (started_at < now()-make_interval(hours => $1) OR (code=$2 AND $3))", [SESSION_HOURS, code, b.action === "end"]);
        if (b.action === "start") await t("INSERT INTO class_sessions(id,code,away_seconds) VALUES($1,$2,$3) ON CONFLICT (code) WHERE ended_at IS NULL DO NOTHING", [rnd(6), code, away]);
        if (b.action === "update") await t("UPDATE class_sessions SET away_seconds=$2, paused=$3 WHERE code=$1 AND ended_at IS NULL", [code, away, b.paused === true]);
      });
      const c = cls(code); if (b.action === "start") c.on = true; if (b.action === "end") c.on = false; if (b.action === "start") for (const [i, s] of Object.entries(c.students)) if (Date.now() - s.seen > 60000) delete c.students[i];
      ev(c, { start: "Cô bắt đầu buổi học", end: "Cô kết thúc buổi học", update: b.paused ? "Cô tạm ngưng chụp" : "Cô cập nhật buổi học" }[b.action] || "Cập nhật"); push(c);
      return { session: (await session(q, code)) || null };
    },
    "GET /api/c/export": async () => {
      const chain = await verifyChain();
      const rows = await q(`SELECT r.*, s.name student, coalesce(g.name, '') guardian, rq.guardian_at, rq.student_at, w.at w_at, w.actor w_actor FROM consent_records r
        JOIN students s ON s.id=r.student_id LEFT JOIN guardians g ON g.id=r.guardian_id JOIN consent_requests rq ON rq.id=r.request_id
        LEFT JOIN LATERAL (SELECT at,actor FROM consent_records x WHERE x.request_id=r.request_id AND x.purpose=r.purpose AND x.decision='withdrawn' ORDER BY id LIMIT 1) w ON true ORDER BY r.id`);
      const eff = {}; for (const sid of new Set(rows.map(r => r.student_id))) { const rq = await current(q, sid); eff[sid] = { rid: rq.id, e: evaluate(rq, await recsOf(q, rq.id)) }; }
      const cell = v => { v = v instanceof Date ? v.toISOString() : String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const head = ["STT", "Mã học sinh", "Học sinh", "Mã phụ huynh", "Phụ huynh", "Mục đích", "Trạng thái", "Người thực hiện", "Thời gian xác nhận", "Kênh", "Phiên bản điều khoản", "Mã nội dung điều khoản", "Phụ huynh xác nhận lúc", "Học sinh xác nhận lúc", "Hiệu lực hiện tại", "Rút lại lúc", "Người rút lại", "Mã băm"];
      const lines = rows.map(r => { const x = eff[r.student_id], ok = r.purpose === "relationship" ? "" : x.rid === r.request_id && x.e.allowed[r.purpose] ? "Có hiệu lực" : "Không hiệu lực";
        return [r.id, r.student_id, r.student, r.guardian_id, r.guardian, r.purpose, r.decision, r.actor, r.at, r.channel, r.terms_version, r.content_id, r.guardian_at, r.student_at, ok, r.w_at, r.w_actor, r.hash].map(cell).join(","); });
      const note = chain.ok ? `Kiểm tra toàn vẹn: đạt (${chain.count} bản ghi)` : `Kiểm tra toàn vẹn: KHÔNG ĐẠT từ bản ghi ${chain.at}`;
      return { raw: "\ufeff" + [cell(note), head.map(cell).join(","), ...lines].join("\r\n"), type: "text/csv; charset=utf-8" };
    }
  };
  const baseUrl = req => (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://${req.headers.host}`).replace(/\/$/, "");
  async function link(b, k) {
    if (limited(k, 30)) throw new Stop(429, "Thử quá nhiều lần. Vui lòng đợi 10 phút.");
    const [rq] = /^[0-9a-f]{64}$/.test(b.token || "") ? await q("SELECT * FROM consent_requests WHERE link_hash=$1", [sha(b.token)]) : [];
    if (!rq) { miss(k); throw new Stop(404, "Link không đúng hoặc đã được thay bằng link mới"); }
    if (!rq.guardian_at && new Date(rq.link_expires_at) < Date.now()) throw new Stop(410, "Link đã hết hạn. Phụ huynh nhờ cô gửi lại.");
    const [s] = await q("SELECT * FROM students WHERE id=$1", [rq.student_id]);
    return { rq, s };
  }
  async function parentView(rq, s) {
    const recs = await recsOf(q, rq.id), e = evaluate(rq, recs), cur = await current(q, rq.student_id);
    return { student: s.name, teacher: env.TEACHER_NAME, teacherContact: env.TEACHER_CONTACT, terms: termsFor("guardian", s.name || "[chưa có tên]"), confirmed: !!rq.guardian_at, byTeacher: recs.some(r => r.actor === "teacher_attest"), guardianAt: rq.guardian_at, studentAt: rq.student_at, choices: e.guardian, studentChoices: e.student, withdrawn: e.withdrawn, allowed: e.allowed, stale: e.stale, replaced: cur.id !== rq.id, validUntil: rq.valid_until };
  }

  const handle = async function (req, res, u) {
    if (req.method === "GET" && u.pathname === "/xac-nhan") { html(res, "parent.html"); return true; }
    if (!/^\/api\/[psc]\//.test(u.pathname)) return false;
    const r = routes[req.method + " " + u.pathname];
    if (!r) { send(res, { error: "not found" }, 404); return true; }
    try {
      const teacher = u.pathname.startsWith("/api/c/");
      if (teacher && !await teacherAuth(req)) throw new Stop(401, "Cô cần đăng nhập lại");
      if (!pool) throw new Stop(503, teacher ? "Chưa cấu hình: " + missing.join(", ") : "Hệ thống xác nhận chưa sẵn sàng");
      const b = req.method === "POST" ? (await body(req)) || {} : {};
      await init();
      const o = await r({ b, req, u, k: "link:" + who(req) });
      if (o.raw !== undefined) { res.writeHead(200, { "Content-Type": o.type, "Cache-Control": o.cache || "no-store", "X-Content-Type-Options": "nosniff" }); res.end(o.raw); } else send(res, o);
    } catch (e) {
      if (e instanceof Stop) send(res, { error: e.message, ...e.extra }, e.code);
      else { console.error(u.pathname, e.message); send(res, { error: "Tạm thời chưa kiểm tra được đồng ý. Không chụp ảnh." }, 503); }
    }
    return true;
  };
  handle.maint = () => MAINT;
  return handle;
};
