// Đồng ý điện tử và quyền chụp ảnh. Nguyên tắc: không xác minh được thì KHÔNG chụp.
const crypto = require("crypto"), fs = require("fs"), path = require("path");
const DAY = 864e5, env = process.env;
const ADMIN_EMAIL = (env.ADMIN_EMAIL || "nhtuananh04.dev@gmail.com").trim().toLowerCase();
const VALID_DAYS = 365, KEEP_DAYS = 7, MAX_SHOTS = 6, SESSION_HOURS = 4, PERMIT_MS = 20000;
const rnd = n => crypto.randomBytes(n).toString("hex");
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const txt = (s, n = 120) => String(s ?? "").trim().replace(/[\u0000-\u001f]/g, " ").slice(0, n);
class Stop extends Error { constructor(code, msg, extra) { super(msg); this.code = code; this.extra = extra; } }

const terms = JSON.parse(fs.readFileSync(path.join(__dirname, "terms.json"), "utf8"));
// Đổi một chữ trong điều khoản là phiên bản đổi theo, mọi người phải xác nhận lại.
const VERSION = terms.version + "-" + sha(JSON.stringify(terms.student)).slice(0, 8);
const TEACHER = env.TEACHER_NAME && env.TEACHER_CONTACT ? `${env.TEACHER_NAME}, ${env.TEACHER_CONTACT}` : "";
const filled = JSON.parse(JSON.stringify({ student: terms.student }).replaceAll("[tên cô, số liên hệ]", JSON.stringify(TEACHER).slice(1, -1)));
const CONTENT_ID = sha(VERSION + JSON.stringify(filled));
const PURPOSES = ["study", "capture", "focus"]; // giám sát, chụp màn hình, chế độ tập trung: đồng ý riêng, rút riêng

module.exports = ({ teacherAuth, auth, normCode, cls, classes, push, ev, esc, body, send }) => {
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
    for (const f of ["schema.sql", "migrations/003_meet_focus.sql", "migrations/004_bai_thi.sql", "migrations/005_may_lam_bai.sql", "migrations/006_doc_anh.sql"]) await pool.query(fs.readFileSync(path.join(__dirname, f), "utf8"));
    await pool.query("INSERT INTO terms_versions(content_id,version,content) VALUES($1,$2,$3) ON CONFLICT DO NOTHING", [CONTENT_ID, VERSION, JSON.stringify(filled)]);
    await purge(); E.renewAll().catch(e => console.error("Chấm lại bài cũ:", e.message));
  })().catch(e => { initing = null; throw e; });
  const q = async (sql, p) => (await pool.query(sql, p)).rows;
  async function tx(fn) {
    const c = await pool.connect();
    try { await c.query("BEGIN"); const r = await fn(async (s, p) => (await c.query(s, p)).rows); await c.query("COMMIT"); return r; }
    catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  }
  const isAdmin = auth.isAdmin, boss = auth.isManager; // admin và người quản lý thấy mọi lớp
  // Lớp có người phụ trách thì chỉ người đó, người quản lý và admin được dùng. Lớp tạo từ trước chưa gán ai: mọi tài khoản dùng chung như cũ.
  const MINE = "(c.id IS NULL OR c.owner_id IS NULL OR c.owner_id=$2)", denied = () => new Stop(403, "Lớp này do cô khác phụ trách.");
  async function ownCode(me, code) { if (!boss(me) && (await q("SELECT 1 FROM classes c WHERE c.meet_code=$1 AND c.owner_id IS NOT NULL AND c.owner_id<>$2", [code, me.id])).length) throw denied(); }
  async function ownStudent(me, sid) { if (!boss(me) && (await q(`SELECT 1 FROM class_students cs WHERE cs.student_id=$1`, [sid])).length && !(await q(`SELECT 1 FROM class_students cs LEFT JOIN classes c ON c.meet_code=cs.code WHERE cs.student_id=$1 AND ${MINE} LIMIT 1`, [sid, me.id])).length) throw denied(); }
  async function purge() {
    await pool.query("DELETE FROM evidence_images WHERE expires_at < now()");
    await pool.query("DELETE FROM capture_log WHERE at < now() - make_interval(days => $1)", [KEEP_DAYS]); await F.purge(); await E.purge();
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
    const last = p => { let d = null; for (const r of recs) if (r.purpose === p && r.actor === "student") d = r.decision; return d; };
    // Rút giám sát hoặc chụp ảnh thì phải mở lại link lớp. Riêng chế độ tập trung em bật lại được ngay trên thanh ở Meet nên chỉ xét lựa chọn cuối.
    const wd = p => p === "focus" ? last(p) === "withdrawn" : recs.some(r => r.purpose === p && r.decision === "withdrawn");
    const stale = rq.terms_version !== VERSION || (rq.valid_until && new Date(rq.valid_until) < now);
    const out = { student: {}, allowed: {}, stale };
    for (const p of PURPOSES) {
      out.student[p] = last(p);
      out.allowed[p] = !stale && !wd(p) && out.student[p] === "granted";
    }
    if (!out.allowed.study) out.allowed.capture = out.allowed.focus = false;
    out.reason = p => wd(p) ? "Đã rút lại đồng ý" : !out.student[p] ? "Học sinh chưa xác nhận"
      : out.student[p] !== "granted" ? "Học sinh không đồng ý" : stale ? "Hết hiệu lực hoặc điều khoản đã đổi" : "";
    out.withdrawn = { study: wd("study"), capture: wd("capture"), focus: wd("focus") };
    return out;
  }
  function status(rq, e) {
    if (e.withdrawn.study || e.withdrawn.capture) return "withdrawn";
    if (e.stale) return "expired";
    if (!rq.student_at) return "not_confirmed";
    if (e.student.study !== "granted") return "declined";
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
  // Hạn mức riêng của từng em trong 10 phút, không ảnh hưởng em khác
  const spent = (k, max) => (tries.get(k) || 0) >= max, spend = k => tries.set(k, (tries.get(k) || 0) + 1);

  // ---- Rút lại: khoá dòng học sinh nên lần chụp đang chờ phải xếp sau và bị từ chối ----
  const photo = require("./photo"), photoAt = new Map(), cache = new Map(), permits = new Map(), live = new Map(), seen = new Map();
  const label = n => n || "Học sinh chưa có tên";
  const forget = sid => { cache.delete(sid); for (const [k, d] of seen) if (d.row.student_id === sid) seen.delete(k); for (const [k, p] of permits) if (p.sid === sid) permits.delete(k); };
  async function withdraw(sid, rid, purposes, actor, channel) {
    if (!purposes.length || purposes.some(p => !PURPOSES.includes(p))) throw new Stop(400, "Chọn mục cần rút lại");
    if (purposes.includes("study")) purposes = PURPOSES; const shots = purposes.includes("capture");
    const n = await tx(async t => {
      await lock(t, sid);
      const rq = await current(t, sid);
      if (!rq || (rid && rq.id !== rid)) throw new Stop(409, "Yêu cầu này đã được thay bằng yêu cầu mới");
      const e = evaluate(rq, await recsOf(t, rq.id));
      const todo = purposes.filter(p => e.student[p] === "granted" && !e.withdrawn[p]);
      if (!todo.length) throw new Stop(409, "Không có đồng ý nào đang hiệu lực để rút");
      await record(t, rq, actor, channel, todo.map(p => [p, "withdrawn"]));
      if (shots) await t("UPDATE consent_requests SET withdrawn_at=now() WHERE id=$1", [rq.id]);
      if (purposes.includes("study")) { await t("UPDATE students SET avatar=NULL WHERE id=$1", [sid]); await t("DELETE FROM focus_events WHERE student_id=$1", [sid]); }
      return shots ? (await t("DELETE FROM evidence_images WHERE student_id=$1 RETURNING id", [sid])).length : 0;
    });
    forget(sid);
    const s = live.get(sid);
    if (s) { ev(s.c, `<b>${esc(label(s.s.name))}</b>: ${shots ? "đã rút lại đồng ý, ngừng chụp" : "đã rút lại đồng ý chế độ tập trung"}`, 2); if (purposes.includes("study")) { delete s.c.students[sid]; live.delete(sid); } else if (!shots) s.s.fc = "withdrawn"; push(s.c); F.nudge(s.code, [sid]); }
    return { ok: 1, deletedImages: n };
  }

  // ---- Thiết bị của học sinh ----
  async function device(req, t = q) {
    const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization || "");
    const [d] = m ? await t("SELECT d.*, s.name, left(md5(s.avatar),10) ava FROM student_devices d JOIN students s ON s.id=d.student_id WHERE token_hash=$1 AND revoked_at IS NULL", [sha(m[1])]) : [];
    if (!d) throw new Stop(401, "Em mở link lớp cô gửi để bắt đầu", { stop: true });
    return d;
  }
  // Riêng nhịp tim dùng bản nhớ 30 giây để đỡ hỏi database; rút đồng ý, gỡ, đổi máy đều xoá bản nhớ ngay. Xin chụp và gửi ảnh luôn hỏi database.
  async function fast(req) {
    const k = req.headers.authorization || "", o = seen.get(k); if (o && Date.now() - o.at < 30000) return o.row;
    const row = await device(req); if (seen.size > 5000) seen.clear(); seen.set(k, { at: Date.now(), row }); return row;
  }
  let hits = new Map(); setInterval(() => { hits = new Map(); }, 6e4).unref();
  const pace = (k, max) => { const n = (hits.get(k) || 0) + 1; hits.set(k, n); if (n > max) throw new Stop(429, "Gửi quá nhanh, em đợi một phút nhé."); };
  async function stateOf(d, t = q) {
    const rq = await current(t, d.student_id);
    if (!rq || rq.id !== d.request_id) throw new Stop(401, "Em mở lại link lớp cô gửi nhé.", { stop: true });
    return { rq, e: evaluate(rq, await recsOf(t, rq.id)) };
  }
  const session = async (t, code) => (await t("SELECT * FROM class_sessions WHERE code=$1 AND ended_at IS NULL AND started_at > now() - make_interval(hours => $2) AND (ends_at IS NULL OR ends_at > now())", [code, SESSION_HOURS]))[0];
  const logCap = (sid, result, reason) => q("INSERT INTO capture_log(student_id,result,reason) VALUES($1,$2,$3)", [sid, result, reason]).catch(() => {});

  const F = require("./focus")({ q, tx, Stop, txt, rnd, sha, mac, normCode, cls, classes, push, ev, esc, label, device, fast, forget, isAdmin, boss, SESSION_HOURS, KEEP_DAYS, record, stateOf, lock, limited, miss, spent, spend, who, linkSig, live, teacherName: env.TEACHER_NAME || "", contact: TEACHER, maint: () => MAINT, more: (code, sid) => E.sites(code, sid, HOST) });
  const HOST = (() => { try { return new URL(env.PUBLIC_URL || env.RENDER_EXTERNAL_URL).host; } catch { return "localhost"; } })();
  const E = require("./exam")({ q, tx, Stop, txt, rnd, sha, mac, normCode, cls, push, ev, esc, boss, limited, miss, spent, spend, who, linkSig, nudge: (code, ids) => F.nudge(code, ids), audit: (...a) => F.audit(...a), baseUrl: req => baseUrl(req), teacherName: () => /demo/i.test(env.TEACHER_NAME || "") ? "" : env.TEACHER_NAME || "" }); // bài thi trực tuyến

  // Kiểm tra trước khi chụp. Trả về lý do nếu không được chụp.
  async function gate(t, d, code) {
    const ses = await session(t, code), l = live.get(d.student_id);
    if (!ses) return { reason: "Cô chưa bắt đầu buổi học" };
    if (ses.paused) return { reason: "Cô đang tạm ngưng chụp" };
    if (!l || l.code !== code || Date.now() - l.s.seen > 30000 || !l.sharing) return { reason: "Phiên chia sẻ không hợp lệ" };
    const off = F.muted(l.c, l.s); if (off) return { reason: off.state === "BREAK" ? "Em đang trong giờ nghỉ" : "Em đã rời buổi học" };
    if (l.meet === "allowed") return { reason: "Em đang ở trang cô cho phép" };
    if (l.meet !== "hidden" && l.meet !== "unfocused") return { reason: "Em đang ở Meet" };
    const { rq, e } = await stateOf(d, t);
    if (!e.allowed.capture) return { reason: e.reason("study") || e.reason("capture") };
    const [{ n }] = await t("SELECT count(*)::int n FROM evidence_images WHERE student_id=$1 AND session_id=$2", [d.student_id, ses.id]);
    if (n >= MAX_SHOTS) return { reason: "Đã đủ số ảnh tối đa của buổi" };
    return { ok: true, ses, rq };
  }

  const routes = {
    // ===== Học sinh, trong tiện ích =====
    "POST /api/s/terms": async () => ({ version: VERSION, contentId: CONTENT_ID, ...filled.student }),
    // Đăng ký từ link lớp. Máy đã đăng ký thì giữ nguyên học sinh cũ nên không bị lặp.
    "POST /api/s/enroll": async ({ b, req }) => {
      const k = "enroll:" + who(req); if (limited(k, 20)) throw new Stop(429, "Thử nhiều lần quá. Em đợi 10 phút nhé.");
      const code = normCode(b.c), c = b.choices || {}, token = rnd(32);
      if (b.k !== linkSig(code)) { miss(k); throw new Stop(403, "Link lớp không đúng. Em nhờ cô gửi lại link."); }
      if (b.contentId !== CONTENT_ID) throw new Stop(409, "Điều khoản vừa được cập nhật. Em tải lại trang nhé.");
      // Có link đúng chữ ký thì giới hạn theo lớp, không theo địa chỉ mạng: cả lớp ngồi chung một mạng của trường vẫn vào được.
      if (spent("lop:" + code, 600)) throw new Stop(429, "Lớp đang có quá nhiều lượt đăng ký. Em đợi 10 phút nhé."); spend("lop:" + code);
      let old = await device(req).catch(e => { if (e instanceof Stop) return null; throw e; });
      // Cài lại tiện ích thì mất mã trên máy; khoá khôi phục trong trình duyệt giúp nhận ra em cũ, không sinh thêm một học sinh.
      if (!old && /^[0-9a-f]{48}$/.test(b.keep || "")) { const [y] = await q("SELECT s.id student_id, s.name, (SELECT device_id FROM student_devices d WHERE d.student_id=s.id ORDER BY created_at DESC LIMIT 1) device_id FROM students s WHERE keep_hash=$1 AND hidden_at IS NULL", [sha(b.keep)]); if (y) old = { ...y, device_id: null, token_hash: null }; }
      const study = c.study === true, yes = p => study && c[p] === true ? "granted" : "refused", sid = old ? old.student_id : rnd(6);
      // Bản 2.x không biết trả khoá khôi phục về trang, nên trang tự tạo khoá và gửi kèm trong choices. Nhờ vậy em thay bản 2.x bằng bản mới vẫn là em cũ.
      const keep = /^[0-9a-f]{48}$/.test(c.keep || "") ? c.keep : rnd(24);
      await tx(async t => {
        if (old) await lock(t, sid); else await t("INSERT INTO students(id,name) VALUES($1,'')", [sid]);
        const rq = { id: rnd(8), student_id: sid, guardian_id: null, terms_version: VERSION };
        await t("INSERT INTO consent_requests(id,student_id,terms_version,link_hash,link_expires_at,student_at,valid_until) VALUES($1,$2,$3,$4,now(),now(),now()+make_interval(days => $5))", [rq.id, sid, VERSION, sha(rnd(32)), VALID_DAYS]);
        await record(t, rq, "student", "class_link", PURPOSES.map(p => [p, p === "study" ? (study ? "granted" : "refused") : yes(p)]));
        await t("UPDATE student_devices SET revoked_at=now() WHERE student_id=$1 AND revoked_at IS NULL", [sid]);
        await t("INSERT INTO student_devices(token_hash,request_id,student_id,device_id) VALUES($1,$2,$3,$4)", [sha(token), rq.id, sid, (old && old.device_id) || null]);
        await t("UPDATE students SET code=$2, keep_hash=$3 WHERE id=$1", [sid, code, sha(keep)]);
        await t("INSERT INTO class_students(code,student_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [code, sid]);
      });
      forget(sid); const l = live.get(sid); if (l) { l.s.fc = yes("focus"); F.nudge(l.code, [sid]); }
      return { token, keep };
    },
    // Vừa cài lại tiện ích trên cùng trình duyệt: nối lại đúng em cũ mà không bắt tích lại. KHÔNG tạo thêm bản ghi đồng ý nào;
    // điều khoản đã đổi, hết hạn, hoặc em đã rút mục giám sát thì phải đồng ý lại từ đầu.
    "POST /api/s/restore": async ({ b, req }) => {
      const k = "enroll:" + who(req), again = "Em đồng ý lại một lần nhé."; if (limited(k, 20)) throw new Stop(429, "Thử nhiều lần quá. Em đợi 10 phút nhé.");
      const code = normCode(b.c); if (b.k !== linkSig(code)) { miss(k); throw new Stop(403, "Link lớp không đúng. Em nhờ cô gửi lại link."); }
      if (spent("noi:" + code, 600)) throw new Stop(429, "Lớp đang có quá nhiều lượt vào. Em đợi 10 phút nhé."); spend("noi:" + code);
      const h = /^[0-9a-f]{48}$/.test(b.keep || "") ? sha(b.keep) : null, [y] = h ? await q("SELECT id FROM students WHERE keep_hash=$1 AND hidden_at IS NULL", [h]) : []; if (!y) throw new Stop(404, again);
      const token = rnd(32), keep = rnd(24);
      await tx(async t => {
        await lock(t, y.id); const [o] = await t("SELECT 1 FROM students WHERE id=$1 AND keep_hash=$2 AND hidden_at IS NULL", [y.id, h]), rq = o && await current(t, y.id), e = rq && evaluate(rq, await recsOf(t, rq.id));
        if (!e || e.stale || e.withdrawn.study || e.student.study !== "granted") throw new Stop(409, again);
        await t("UPDATE student_devices SET revoked_at=now() WHERE student_id=$1 AND revoked_at IS NULL", [y.id]);
        await t("INSERT INTO student_devices(token_hash,request_id,student_id) VALUES($1,$2,$3)", [sha(token), rq.id, y.id]);
        await t("UPDATE students SET code=$2, keep_hash=$3 WHERE id=$1", [y.id, code, sha(keep)]);
        await t("INSERT INTO class_students(code,student_id) VALUES($1,$2) ON CONFLICT DO NOTHING", [code, y.id]);
      });
      forget(y.id); return { token, keep };
    },
    "POST /api/s/name": async ({ b, req }) => {
      const d = await device(req), name = txt(b.name, 60); if (name.length < 2) throw new Stop(400, "Em ghi họ và tên nhé");
      if (name !== d.name) {
        await q("UPDATE students SET name=$2 WHERE id=$1", [d.student_id, name]); forget(d.student_id);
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
      const d = await device(req), { rq, e } = await stateOf(d), ready = !e.stale && !e.withdrawn.study && e.student.study === "granted", code = b.code ? normCode(b.code) : "";
      // Em đã đồng ý rồi, nay mở link của lớp khác: ghi em vào lớp đó luôn. Phải có chữ ký đúng của link.
      if (ready && b.c && b.k === linkSig(normCode(b.c))) { const c = normCode(b.c); if ((await q("INSERT INTO class_students(code,student_id) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING 1", [c, d.student_id])).length) await q("UPDATE students SET code=$2 WHERE id=$1", [d.student_id, c]); }
      const ses = code && ready ? await session(q, code) : null, [m] = ses ? await q("SELECT exit_at,left_at FROM session_members WHERE session_id=$1 AND student_id=$2", [ses.id, d.student_id]) : [];
      return { name: d.name, ready, student: e.student, allowed: e.allowed, withdrawn: e.withdrawn, stale: e.stale, session: ses ? ses.id : null, out: m && (m.exit_at ? "exit" : m.left_at ? "left" : "") || "" };
    },
    "POST /api/s/withdraw": async ({ b, req }) => { const d = await device(req); return withdraw(d.student_id, d.request_id, [].concat(b.purposes || []), "student", "extension"); },
    "POST /api/s/hb": async ({ b, req }) => {
      const code = normCode(b.code), d = await fast(req), ext = F.cleanExt(b.ext); pace("hb:" + d.student_id, 150); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) return { session: null };
      let a = cache.get(d.student_id);
      if (!a || a.rid !== d.request_id || Date.now() - a.at > 30000) { const { rq, e } = await stateOf(d); a = { rid: rq.id, at: Date.now(), study: e.allowed.study, capture: e.allowed.capture, focus: e.allowed.focus ? "granted" : e.student.focus || "" }; cache.set(d.student_id, a); }
      if (!a.study) throw new Stop(403, "Chưa đủ đồng ý để ghi nhận trạng thái học", { stop: true });
      const rm = await F.room(code), ses = rm.ses; if (!ses) return { session: null }; await E.warm(code).catch(() => {});
      const c = cls(code); c.on = true; const meet = ["visible", "unfocused", "hidden", "closed", "allowed"].includes(b.meet) ? b.meet : "closed", away = Math.max(0, Math.min(86400, b.away | 0)), sharing = b.sharing === true;
      let s = c.students[d.student_id];
      if (!s || s.ses !== ses.id) { // vào buổi, hoặc máy chủ vừa khởi động lại: kiểm tra phiên bản, nạp lại số liệu đã lưu
        const j = await F.join(c, d, rm, ext); s = c.students[d.student_id];
        if (!s || s.ses !== ses.id) { s = c.students[d.student_id] = { id: d.student_id, name: d.name, title: "", host: "", windows: 1, meetOpen: true, st: "learn", viol: 0, seen: Date.now(), shot: null, reminder: null, capture: false, mode: "ext", ...j }; ev(c, `<b>${esc(label(d.name))}</b> vào lớp`); }
      }
      if (Number.isFinite(b.n)) { if (s.n && b.n <= s.n && s.n - b.n < 30000) { s.seen = Date.now(); return { session: ses.id, late: 1 }; } s.n = b.n; } // tin gửi trước nhưng tới sau: bỏ qua
      const prev = s.st, prevNote = s.note || "", off = (s.fc = a.focus, F.muted(c, s));
      // Báo ngay khi em rời Meet, không chờ đủ số giây.
      s.note = b.stopped ? "Đã bấm Dừng ngay" : off || meet === "allowed" ? "" : meet === "closed" ? "Không mở phòng Meet" : meet === "hidden" ? "Đã chuyển sang tab khác" : meet === "unfocused" ? "Đã mở cửa sổ khác" : a.capture && !sharing ? "Chưa chia sẻ toàn màn hình" : "";
      s.st = s.note ? "off" : "learn"; s.seen = Date.now(); s.ava = d.ava; s.meetOpen = meet !== "closed"; s.noCapture = !a.capture; s.sharing = sharing;
      if (s.st === "off" && (prev !== "off" || s.note.slice(0, 4) !== prevNote.slice(0, 4))) { s.viol++; if (!ext && meet === "hidden") s.k.tabs++; ev(c, `<b>${esc(label(d.name))}</b>: ${s.note}`, true); }
      if (!ext) { if (away < (s.cur || 0)) { s.k.away += s.cur; s.k.n++; s.dirty = true; } s.cur = away; } // tiện ích 2.x chỉ gửi lần rời hiện tại
      F.settle(c, s); live.set(d.student_id, { s, c, code, meet, sharing });
      const out = { session: ses.id, name: d.name, away: ses.away_seconds, paused: ses.paused || !!off, capture: a.capture };
      if (ext) Object.assign(out, await F.beat(c, s, d, b, rm)); else { out.reminder = s.reminder; s.reminder = null; }
      push(c); return out;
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
    "GET /api/c/list": async ({ u, me }) => {
      const code = u.searchParams.get("code") ? normCode(u.searchParams.get("code")) : null, all = boss(me);
      const list = await q(`SELECT s.id,s.name,s.created_at,left(md5(s.avatar),10) ava,(SELECT count(*)::int FROM evidence_images i WHERE i.student_id=s.id AND i.expires_at>now()) images FROM students s WHERE hidden_at IS NULL AND EXISTS (SELECT 1 FROM consent_requests r WHERE r.student_id=s.id)
        AND ($1::text IS NULL OR EXISTS (SELECT 1 FROM class_students cs WHERE cs.student_id=s.id AND cs.code=$1)) AND ($3 OR NOT EXISTS (SELECT 1 FROM class_students cs WHERE cs.student_id=s.id) OR EXISTS (SELECT 1 FROM class_students cs LEFT JOIN classes c ON c.meet_code=cs.code WHERE cs.student_id=s.id AND ${MINE})) ORDER BY s.name, s.created_at`, [code, me.id, all]), ids = list.map(s => s.id);
      // Lấy một lượt cho cả lớp thay vì hỏi database từng em
      const [rqs, devs] = await Promise.all([q("SELECT DISTINCT ON (student_id) * FROM consent_requests WHERE student_id=ANY($1) ORDER BY student_id, seq DESC", [ids]), q("SELECT DISTINCT ON (student_id) * FROM extension_devices WHERE student_id=ANY($1) ORDER BY student_id, (removed_at IS NULL) DESC, last_seen_at DESC NULLS LAST", [ids])]);
      const recs = await q("SELECT * FROM consent_records WHERE request_id=ANY($1) ORDER BY id", [rqs.map(r => r.id)]), by = new Map(rqs.map(r => [r.student_id, { rq: r, recs: [] }])); for (const r of recs) by.get(r.student_id).recs.push(r); const dv = new Map(devs.map(v => [v.student_id, v]));
      return { students: list.map(s => { const { rq, recs } = by.get(s.id), e = evaluate(rq, recs); return { ...s, status: status(rq, e), student: e.student, allowed: e.allowed, withdrawn: e.withdrawn, studentAt: rq.student_at, validUntil: rq.valid_until, dev: F.devView(dv.get(s.id)) || null }; }) };
    },
    // ===== Nhiều lớp học =====
    "GET /api/c/classes": async ({ me }) => ({ boss: boss(me), classes: await q(
      `SELECT c.id,c.name,c.grade,c.subject,c.room,c.meet_code,c.color,c.created_at,c.owner_id,COALESCE(NULLIF(u.full_name,''),NULLIF(u.name,''),u.email) owner,EXISTS (SELECT 1 FROM class_sessions x WHERE x.code=c.meet_code AND x.ended_at IS NULL AND x.started_at > now() - make_interval(hours => $3) AND (x.ends_at IS NULL OR x.ends_at>now())) live, (SELECT count(*)::int FROM class_students cs JOIN students s ON s.id=cs.student_id WHERE cs.code=c.meet_code AND s.hidden_at IS NULL AND EXISTS (SELECT 1 FROM consent_requests r WHERE r.student_id=s.id)) students
       FROM classes c LEFT JOIN admin_users u ON u.id=c.owner_id WHERE $1 OR ${MINE} ORDER BY c.created_at`, [boss(me), me.id, SESSION_HOURS]) }),
    "GET /api/c/class": async ({ u, me }) => {
      const [c] = await q(`SELECT c.id,c.name,c.grade,c.subject,c.room,c.meet_code,c.color,c.owner_id FROM classes c WHERE c.id=$1 AND ($3 OR ${MINE})`, [u.searchParams.get("id"), me.id, boss(me)]);
      if (!c) throw new Stop(404, "Không thấy lớp này"); return { class: c };
    },
    "POST /api/c/class": async ({ b, me }) => {
      const name = txt(b.name, 60); if (name.length < 1) throw new Stop(400, "Cô đặt tên lớp nhé");
      const grade = txt(b.grade, 20), subject = txt(b.subject, 30), room = txt(b.room, 30);
      const color = ["pink", "mint", "lilac", "cream", "sky"].includes(b.color) ? b.color : "pink";
      let code = null;
      if (b.meet_code != null && String(b.meet_code).trim()) { code = normCode(b.meet_code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng (dạng abc-defg-hij)"); }
      const id = txt(b.id, 20) || rnd(6), [ex] = b.id ? await q("SELECT id,owner_id,meet_code FROM classes WHERE id=$1", [id]) : [];
      if (ex && !boss(me) && ex.owner_id && ex.owner_id !== me.id) throw denied();
      if (code) { const [dup] = await q("SELECT id FROM classes WHERE meet_code=$1 AND id<>$2", [code, id]); if (dup) throw new Stop(409, "Mã phòng Meet này đã dùng cho lớp khác"); }
      // Người tạo lớp là người phụ trách. Chỉ admin và người quản lý đổi được người phụ trách.
      let owner = ex ? ex.owner_id : me.id || null; if (boss(me) && "owner_id" in b) { owner = +b.owner_id || null; if (owner && !(await q("SELECT 1 FROM admin_users WHERE id=$1", [owner])).length) throw new Stop(400, "Không thấy tài khoản phụ trách"); }
      await tx(async t => {
        if (ex) await t("UPDATE classes SET name=$2,grade=$3,subject=$4,room=$5,meet_code=$6,color=$7,owner_id=$8 WHERE id=$1", [id, name, grade, subject, room, code, color, owner]);
        else await t("INSERT INTO classes(id,name,grade,subject,room,meet_code,color,owner_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8)", [id, name, grade, subject, room, code, color, owner]);
        if (code) await t("INSERT INTO class_names(code,name) VALUES($1,$2) ON CONFLICT (code) DO UPDATE SET name=$2", [code, name]);
        await F.audit(me, ex ? "CLASS_UPDATED" : "CLASS_CREATED", { code, result: name }, t);
      });
      return { id };
    },
    "POST /api/c/class-remove": async ({ b, me }) => {
      const id = txt(b.id, 20), [c] = await q("SELECT name,meet_code,owner_id FROM classes WHERE id=$1", [id]); if (!c) return { ok: 1 }; if (!boss(me) && c.owner_id && c.owner_id !== me.id) throw denied();
      if (c.meet_code && await session(q, c.meet_code)) await F.finish(c.meet_code, "Lớp đã bị xoá");
      await tx(async t => {
        if (c.meet_code) { await t("UPDATE class_sessions SET ended_at=now() WHERE code=$1 AND ended_at IS NULL", [c.meet_code]); await t("DELETE FROM class_names WHERE code=$1", [c.meet_code]); }
        await t("DELETE FROM classes WHERE id=$1", [id]); await F.audit(me, "CLASS_REMOVED", { code: c.meet_code, result: c.name }, t);
      });
      return { ok: 1 };
    },
    // ===== Chế độ bảo trì =====
    "GET /api/c/maintenance": async ({ me }) => ({ on: MAINT, admin: isAdmin(me) }),
    "POST /api/c/maintenance": async ({ b, me }) => {
      if (!isAdmin(me)) throw new Stop(403, "Chỉ admin mới bật/tắt được chế độ bảo trì.");
      MAINT = !!b.on;
      await q("INSERT INTO app_settings(key,value) VALUES('maintenance',$1) ON CONFLICT (key) DO UPDATE SET value=$1", [MAINT ? "1" : "0"]);
      console.warn(MAINT ? "Bật chế độ bảo trì" : "Tắt chế độ bảo trì"); await F.audit(me, MAINT ? "MAINTENANCE_ON" : "MAINTENANCE_OFF");
      return { on: MAINT };
    },
    "POST /api/c/class-link": async ({ b, req }) => {
      const code = normCode(b.code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng");
      return { url: baseUrl(req) + "/join?c=" + code + "&k=" + linkSig(code) };
    },
    "POST /api/c/remove": async ({ b, me }) => {
      const id = txt(b.id, 40), code = b.code ? normCode(b.code) : null, out = () => { const l = live.get(id); if (l && (!code || l.code === code)) { delete l.c.students[id]; live.delete(id); push(l.c); } };
      // Em học nhiều lớp: xoá ở lớp này thì chỉ rời lớp này, các lớp khác giữ nguyên.
      if (code && (await q("SELECT 1 FROM class_students WHERE student_id=$1 AND code<>$2", [id, code])).length) {
        await tx(async t => { await t("DELETE FROM class_students WHERE student_id=$1 AND code=$2", [id, code]); await t("UPDATE students SET code=(SELECT code FROM class_students WHERE student_id=$1 ORDER BY joined_at DESC LIMIT 1) WHERE id=$1 AND code=$2", [id, code]); await F.audit(me, "STUDENT_LEFT_CLASS", { code, ids: [id] }, t); }); out(); return { ok: 1 };
      }
      await tx(async t => { await lock(t, id); await t("UPDATE students SET hidden_at=now(), avatar=NULL, keep_hash=NULL WHERE id=$1", [id]); await t("UPDATE student_devices SET revoked_at=now() WHERE student_id=$1 AND revoked_at IS NULL", [id]); await t("DELETE FROM evidence_images WHERE student_id=$1", [id]); await t("DELETE FROM focus_events WHERE student_id=$1", [id]); await F.audit(me, "STUDENT_REMOVED", { code, ids: [id] }, t); });
      forget(id); out(); return { ok: 1 };
    },
    "GET /api/c/history": async ({ u }) => ({
      records: await q("SELECT id::text,purpose,decision,actor,channel,terms_version,at FROM consent_records WHERE student_id=$1 ORDER BY id DESC", [u.searchParams.get("id")]),
      captures: await q("SELECT at,result,reason FROM capture_log WHERE student_id=$1 ORDER BY id DESC LIMIT 50", [u.searchParams.get("id")]) }),
    "GET /api/c/avatar": async ({ u }) => { const [i] = await q("SELECT avatar FROM students WHERE id=$1 AND avatar IS NOT NULL", [u.searchParams.get("id")]); if (!i) throw new Stop(404, "Không có ảnh"); const [, type, d] = /^data:(image\/\w+);base64,(.*)$/.exec(i.avatar); return { raw: Buffer.from(d, "base64"), type, cache: "private, max-age=86400" }; },
    "GET /api/c/images": async ({ u }) => ({ images: await q("SELECT id,at,away_seconds,expires_at FROM evidence_images WHERE student_id=$1 AND expires_at>now() ORDER BY at DESC", [u.searchParams.get("id")]) }),
    "GET /api/c/image": async ({ u }) => { const [i] = await q("SELECT jpeg FROM evidence_images WHERE id=$1 AND expires_at>now()", [u.searchParams.get("id")]); if (!i) throw new Stop(404, "Ảnh đã bị xoá"); return { raw: i.jpeg, type: "image/jpeg" }; },
    "POST /api/c/image-delete": async ({ b, me }) => { const [i] = await q("DELETE FROM evidence_images WHERE id=$1 RETURNING student_id", [b.id]); if (i) await F.audit(me, "IMAGE_DELETED", { ids: [i.student_id] }); return { ok: 1 }; },
    "GET /api/c/session": async ({ u }) => { const code = normCode(u.searchParams.get("code")); return { session: (await session(q, code)) || null, name: ((await q("SELECT name FROM class_names WHERE code=$1", [code]))[0] || {}).name || "" }; },
    "POST /api/c/class-name": async ({ b }) => {
      const code = normCode(b.code), name = String(b.name || "").replace(/\s+/g, " ").trim().slice(0, 40); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Cô nhập mã phòng Meet trước nhé");
      if (name) await q("INSERT INTO class_names(code,name) VALUES($1,$2) ON CONFLICT (code) DO UPDATE SET name=$2", [code, name]); else await q("DELETE FROM class_names WHERE code=$1", [code]); return { name };
    },
    "POST /api/c/session": async ({ b, me }) => {
      const code = normCode(b.code); if (!/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(code)) throw new Stop(400, "Mã phòng Meet chưa đúng");
      const away = Math.max(15, Math.min(600, b.away | 0 || 30)), c = cls(code);
      if (b.action === "end") { await F.finish(code, "Cô kết thúc buổi học"); await F.audit(me, "SESSION_ENDED", { code }); return { session: null }; }
      await tx(async t => {
        await t("SELECT pg_advisory_xact_lock(740022)");
        await t("UPDATE class_sessions SET ended_at=now(), focus='OFF' WHERE ended_at IS NULL AND (started_at < now()-make_interval(hours => $1) OR ends_at < now())", [SESSION_HOURS]);
        if (b.action === "start") { const id = rnd(6), r = await t("INSERT INTO class_sessions(id,code,away_seconds) VALUES($1,$2,$3) ON CONFLICT (code) WHERE ended_at IS NULL DO NOTHING RETURNING id", [id, code, away]); if (r.length) { await F.begin(t, code, id); await F.audit(me, "SESSION_STARTED", { code }, t); } }
        if (b.action === "update") { await t("UPDATE class_sessions SET away_seconds=$2, paused=$3 WHERE code=$1 AND ended_at IS NULL", [code, away, b.paused === true]); await F.audit(me, b.paused === true ? "CAPTURE_PAUSED" : "CAPTURE_RESUMED", { code }, t); }
      });
      if (b.action === "start") { c.on = true; const o = await session(q, code); for (const [i, s] of Object.entries(c.students)) if (!o || s.ses !== o.id) delete c.students[i]; } // em của buổi trước: vào lại thì hiện lại
      ev(c, { start: "Cô bắt đầu buổi học", update: b.paused ? "Cô tạm ngưng chụp" : "Cô cập nhật buổi học" }[b.action] || "Cập nhật"); await F.refresh(code);
      return { session: (await session(q, code)) || null };
    },
    "GET /api/c/export": async ({ me }) => {
      const chain = await verifyChain();
      let rows = await q(`SELECT r.*, s.name student, rq.student_at, w.at w_at, w.actor w_actor FROM consent_records r
        JOIN students s ON s.id=r.student_id JOIN consent_requests rq ON rq.id=r.request_id
        LEFT JOIN LATERAL (SELECT at,actor FROM consent_records x WHERE x.request_id=r.request_id AND x.purpose=r.purpose AND x.decision='withdrawn' ORDER BY id LIMIT 1) w ON true ORDER BY r.id`);
      if (!boss(me)) { const mine = new Set((await q(`SELECT DISTINCT cs.student_id id FROM class_students cs LEFT JOIN classes c ON c.meet_code=cs.code WHERE $1::int IS NOT NULL AND ${MINE}`, [me.id, me.id])).map(r => r.id)); rows = rows.filter(r => mine.has(r.student_id)); }
      const eff = {}; for (const sid of new Set(rows.map(r => r.student_id))) { const rq = await current(q, sid); eff[sid] = { rid: rq.id, e: evaluate(rq, await recsOf(q, rq.id)) }; }
      const cell = v => { v = v instanceof Date ? v.toISOString() : String(v ?? ""); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
      const head = ["STT", "Mã học sinh", "Học sinh", "Mục đích", "Trạng thái", "Người thực hiện", "Thời gian xác nhận", "Kênh", "Phiên bản điều khoản", "Mã nội dung điều khoản", "Học sinh xác nhận lúc", "Hiệu lực hiện tại", "Rút lại lúc", "Người rút lại", "Mã băm"];
      const lines = rows.map(r => { const x = eff[r.student_id], ok = r.purpose === "relationship" ? "" : x.rid === r.request_id && x.e.allowed[r.purpose] ? "Có hiệu lực" : "Không hiệu lực";
        return [r.id, r.student_id, r.student, r.purpose, r.decision, r.actor, r.at, r.channel, r.terms_version, r.content_id, r.student_at, ok, r.w_at, r.w_actor, r.hash].map(cell).join(","); });
      const note = chain.ok ? `Kiểm tra toàn vẹn: đạt (${chain.count} bản ghi)` : `Kiểm tra toàn vẹn: KHÔNG ĐẠT từ bản ghi ${chain.at}`;
      return { raw: "\ufeff" + [cell(note), head.map(cell).join(","), ...lines].join("\r\n"), type: "text/csv; charset=utf-8" };
    }
  };
  const baseUrl = req => (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://${req.headers.host}`).replace(/\/$/, "");

  Object.assign(routes, F.routes, E.routes);
  const STUDENT = new Set(["remove", "history", "avatar", "images"]), IMAGE = new Set(["image", "image-delete"]);
  const handle = async function (req, res, u) {
    if (!/^\/api\/[sc]\//.test(u.pathname)) return false;
    const r = Object.hasOwn(routes, req.method + " " + u.pathname) && routes[req.method + " " + u.pathname];
    if (!r) { send(res, { error: "not found" }, 404); return true; }
    try {
      const teacher = u.pathname.startsWith("/api/c/"), me = teacher ? await teacherAuth(req) : null;
      if (teacher && !me) throw new Stop(401, "Cô cần đăng nhập lại");
      if (!pool) throw new Stop(503, teacher ? "Chưa cấu hình: " + missing.join(", ") : "Hệ thống xác nhận chưa sẵn sàng");
      const b = req.method === "POST" ? (await body(req)) || {} : {};
      await init();
      if (teacher) { // quyền với lớp và học sinh được kiểm tra ở đây cho mọi đường, từng đường không phải nhớ
        const name = u.pathname.slice(7), code = b.code ?? u.searchParams.get("code"), id = String(b.id ?? u.searchParams.get("id") ?? "");
        if (code) await ownCode(me, normCode(code)); if (STUDENT.has(name)) await ownStudent(me, id);
        if (IMAGE.has(name)) { const [i] = await q("SELECT student_id FROM evidence_images WHERE id=$1", [id]); if (i) await ownStudent(me, i.student_id); }
      }
      const o = await r({ b, req, u, me });
      if (o.stream) { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*", "X-Accel-Buffering": "no" }); res.write(": ok\n\n"); o.stream(res); }
      else if (o.raw !== undefined) { res.writeHead(200, { "Content-Type": o.type, "Cache-Control": o.cache || "no-store", "X-Content-Type-Options": "nosniff" }); res.end(o.raw); } else send(res, o);
    } catch (e) {
      if (res.headersSent) return res.end(), true;
      if (e instanceof Stop) send(res, { error: e.message, ...e.extra }, e.code);
      else { console.error(u.pathname, e.message); send(res, { error: u.pathname.startsWith("/api/c/") ? "Máy chủ chưa kết nối được dữ liệu. Cô thử lại sau ít phút." : "Tạm thời chưa kiểm tra được đồng ý. Không chụp ảnh." }, 503); }
    }
    return true;
  };
  Object.assign(handle, { view: F.view, roomView: F.roomView, examView: E.view, nudge: F.nudge, ping: F.ping, own: async (me, code) => { if (pool) await ownCode(me, code); }, sweep: () => pool ? init().then(F.sweep) : null, flush: () => pool ? F.flush(true) : null, warm: code => pool ? init().then(() => F.room(code)) : null,
    audit: (me, action, result) => pool ? init().then(() => F.audit(me, action, { result })).catch(e => console.error("Nhật ký:", e.message)) : null, bye: key => pool ? init().then(() => F.bye(key)) : null });
  handle.maint = () => MAINT;
  return handle;
};
