// Làm bài thi trên máy nào cũng được mà cô vẫn theo dõi được.
// Máy nối thêm có một khoá riêng trỏ về đúng em đó: em tự nối bằng mã lấy từ máy vẫn dùng vào lớp, hoặc cô bấm Cho vào.
// Trạng thái lúc làm bài chỉ giữ trong RAM: trang của em báo 10 giây một lần, và báo ngay khi em rời trang.
const { randomInt } = require("crypto"), KEY = /^[0-9a-f]{48}$/, MOVE = 6e5, WAIT = 9e5, QUIET = +(process.env.EXAM_QUIET_MS || 30000) /* bài thử đặt ngắn lại */, PHOTO = 18e4, MAX = 8;

// Tên máy để cô dễ nhận, lấy từ chuỗi trình duyệt tự khai. Chỉ để hiển thị, không dùng để quyết định gì.
function machine(req, b = {}) {
  const u = String(req.headers["user-agent"] || ""), mac = /Macintosh/.test(u); // iPad đời mới tự nhận là máy Mac, nên trang báo thêm là máy có màn cảm ứng
  const m = /iPhone|iPod/.test(u) ? "iPhone" : /iPad/.test(u) || mac && b.pad === true ? "iPad" : /Android/.test(u) ? /Mobile/.test(u) ? "điện thoại Android" : "máy tính bảng Android" : /CrOS/.test(u) ? "Chromebook" : /Windows/.test(u) ? "máy Windows" : mac ? "máy Mac" : /Linux/.test(u) ? "máy Linux" : "máy lạ";
  const t = /Zalo/i.test(u) ? "Zalo" : /FBAN|FBAV|FB_IAB|Messenger/.test(u) ? "Messenger" : /coc_coc/i.test(u) ? "Cốc Cốc" : /Edg(?:A|iOS)?\//.test(u) ? "Edge" : /OPR\/|OPiOS|OPT\//.test(u) ? "Opera" : /SamsungBrowser/.test(u) ? "Samsung" : /Firefox|FxiOS/.test(u) ? "Firefox" : /CriOS|Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "";
  return t ? `${m}, ${t}` : m;
}
const long = s => s < 60 ? Math.round(s) + " giây" : s < 3600 ? Math.round(s / 60) + " phút" : Math.floor(s / 3600) + " giờ " + Math.round(s % 3600 / 60) + " phút", int = (x, hi) => Math.max(0, Math.min(hi, Math.round(+x) || 0));

module.exports = ({ q, Stop, rnd, sha, normCode, cls, push, ev, esc, spent, spend, who, audit, baseUrl }, { signed, pupil, sit, ticket, klass, paperOf, link, due }) => {
  const seats = new Map(), moves = new Map(), asks = new Map(); // bài đang làm, mã nối máy, máy đang xin vào (theo lớp)
  const tell = code => push(cls(code)), named = s => `<b>${esc(s.name || "Học sinh chưa có tên")}</b>`, feed = (code, t, bad) => { const c = cls(code); if (c.on || c.sse.size) ev(c, t, bad); };
  const keyOf = b => { const k = String(b.key || ""); if (!KEY.test(k)) throw new Stop(400, "Trình duyệt chưa tạo được khoá. Em tải lại trang nhé."); return sha(k); };
  async function add(sid, id, label, via, by) { await q("INSERT INTO exam_devices(id,student_id,label,via,added_by) VALUES($1,$2,$3,$4,$5) ON CONFLICT (id) DO NOTHING", [id, sid, label, via, by || null]); await q("DELETE FROM exam_devices WHERE student_id=$1 AND id NOT IN (SELECT id FROM exam_devices WHERE student_id=$1 ORDER BY seen_at DESC LIMIT $2)", [sid, MAX]); } // mỗi em giữ 8 máy dùng gần nhất

  // ---- Chỗ ngồi làm bài: mỗi bài chỉ một trang được làm. Mở ở máy khác hay tab khác thì trang trước dừng lại, để không ghi đè bài của nhau ----
  // Mã chỗ ngồi gồm mã máy và một số ngẫu nhiên cho mỗi lần mở trang
  function take(p, e, a, req, b, d) {
    const s = { code: p.code, x: e.id, sid: p.s.id, name: p.s.name, d: d || p.dev + "." + rnd(4), m: machine(req, b), at: Date.now(), st: "here", since: Date.now(), no: "", n: Object.keys(a.answers || {}).length, tot: e.n, an: a.away_n, as: a.away_sec }; seats.set(a.id, s); tell(p.code); return s;
  }
  // Trang đang gửi lên có còn là trang giữ bài không. Trả về nơi đang giữ bài nếu không phải.
  function other(a, dev, d) { const l = (a.devs || []).at(-1), s = seats.get(a.id); if (l && l.d !== dev) return { moved: l.m || "máy khác" }; return s && d && s.d !== d ? { moved: s.m, tab: 1 } : null; }
  async function start(p, e, a, req, b) {
    const l = (a.devs || []).at(-1), moved = !!l && l.d !== p.dev; if (!l || moved) { a.devs = [...(a.devs || []), { d: p.dev, m: machine(req, b), t: Date.now() }].slice(-20); await q("UPDATE exam_attempts SET devs=$2 WHERE id=$1", [a.id, JSON.stringify(a.devs)]); }
    if (p.dev !== "goc") await q("UPDATE exam_devices SET seen_at=now() WHERE id=$1", [p.key]);
    const o = seats.get(a.id), gone = o && o.st === "away" ? (Date.now() - o.since) / 1000 : 0, s = take(p, e, a, req, b); if (moved) feed(p.code, `${named(s)} chuyển sang làm bài trên ${esc(s.m)}`, 1); else if (gone >= 5) feed(p.code, `${named(s)} rời trang làm bài ${long(gone)} rồi mở lại`, 1); return { seat: s.d, moved, lan: a.devs.length - 1 };
  }
  const leave = id => { const s = seats.get(id); if (s && seats.delete(id)) tell(s.code); };
  // Từng lần rời trang do trang của em ghi: [lúc rời, số giây, đang ở câu nào, 1 nếu trang bị tắt]. Gộp theo lúc rời nên gửi lại nhiều lần không bị nhân lên.
  function merge(a, l) { const old = a.away_log || [], t0 = new Date(a.started_at).getTime() - 6e4, t1 = Date.now() + 6e4, m = new Map(old.map(x => [x[0], x])); for (const x of (Array.isArray(l) ? l : []).slice(-60)) if (Array.isArray(x) && x[0] >= t0 && x[0] <= t1) { const t = Math.round(x[0]); if (![...m.keys()].some(y => Math.abs(y - t) < 1500)) m.set(t, [t, int(x[1], 86400), String(x[2] || "").slice(0, 24), x[3] ? 1 : 0]); } return m.size === old.length ? null : [...m.values()].sort((x, y) => x[0] - y[0]).slice(-120); }

  setInterval(() => {
    const now = Date.now(), hit = new Set();
    for (const [id, s] of seats) { const quiet = now - s.at; if (quiet > 432e5) { seats.delete(id); hit.add(s.code); } else if (s.st === "here" && quiet > QUIET || s.st === "photo" && quiet > PHOTO) { s.st = "lost"; s.since = s.at; feed(s.code, `${named(s)} mất kết nối khi đang làm bài`, 2); hit.add(s.code); } }
    for (const [code, r] of asks) { for (const [id, a] of r) if (now - a.at > WAIT) { r.delete(id); hit.add(code); } if (!r.size) asks.delete(code); }
    for (const [t, m] of moves) if (now > m.until + 6e4) moves.delete(t); hit.forEach(tell);
  }, Math.min(5000, QUIET)).unref();

  // Gửi kèm luồng trực tiếp của lớp. Không có gì thì trả undefined để gói tin không dài thêm.
  function view(code) {
    const live = [], r = asks.get(code); for (const [a, s] of seats) if (s.code === code) live.push({ a, x: s.x, sid: s.sid, st: s.st, since: s.since, no: s.no, n: s.n, tot: s.tot, m: s.m, an: s.an, as: s.as });
    const wait = r ? [...r.values()].filter(a => !a.yes && !a.no).map(a => ({ id: a.id, so: a.so, m: a.m, at: a.since })) : []; return live.length || wait.length ? { live, asks: wait } : undefined;
  }

  const routes = {
    // ===== Học sinh =====
    // 10 giây một lần. Không hỏi database, trừ lần đầu sau khi máy chủ khởi động lại.
    "POST /api/s/exam-ping": async ({ b, req }) => {
      const id = String(b.a || ""), now = Date.now(); if (!id || b.t !== ticket({ id })) throw new Stop(403, "Phiên làm bài không hợp lệ. Em tải lại trang nhé."); let s = seats.get(id);
      if (!s) { const p = await sit(b, req); if (!p.a || p.a.id !== id) throw new Stop(409, "Cô vừa cho em làm lại bài. Em tải lại trang nhé.", { reload: 1 }); if (p.a.submitted_at) return { done: 1 }; const o = other(p.a, p.dev, b.d); if (o) return o; s = take(p, p.e, p.a, req, b, String(b.d || "").slice(0, 40)); }
      if (s.d !== b.d) return { moved: s.m, ...(s.d.split(".")[0] === String(b.d).split(".")[0] ? { tab: 1 } : {}) };
      const st = ["away", "photo"].includes(b.st) ? b.st : "here", was = JSON.stringify([s.st, s.n, s.no, s.an, s.as]), gone = (now - s.since) / 1000; s.at = now; s.n = int(b.n, s.tot); s.no = String(b.no || "").slice(0, 24); s.an = int(b.an, 9999); s.as = int(b.as, 86400);
      if (st !== s.st) { if (st === "here" && s.st === "away" && gone >= 5) feed(s.code, `${named(s)} rời trang làm bài ${long(gone)}${s.no ? `, đang ở ${esc(s.no)}` : ""}`, 1); if (s.st === "lost") feed(s.code, `${named(s)} kết nối lại, làm bài tiếp`); s.st = st; s.since = now - (st === "away" ? int(b.s, 3600) * 1000 : 0); }
      if (was !== JSON.stringify([s.st, s.n, s.no, s.an, s.as])) tell(s.code); const d = due.get(id); return { ok: 1, now, ...(d ? { deadline: d.at } : {}) };
    },
    // Máy vẫn dùng vào lớp lấy mã: điện thoại quét, máy tính khác thì gõ 6 số. Mã sống 10 phút, dùng một lần.
    "POST /api/s/exam-move": async ({ b, req }) => {
      const p = await pupil(b, req); if (b.t) { const m = moves.get(String(b.t)); if (!m || m.sid !== p.s.id || m.until < Date.now() && !m.used) throw new Stop(410, "Mã đã hết hạn. Em lấy mã mới nhé."); return { used: m.used }; }
      const k = "ma:" + p.s.id; if (spent(k, 15)) throw new Stop(429, "Em lấy mã nhiều lần quá. Em đợi 10 phút nhé."); spend(k); for (const [t, m] of moves) if (m.sid === p.s.id) moves.delete(t); // lấy mã mới thì mã cũ hết hiệu lực
      const t = rnd(12); let so; do so = String(randomInt(1e6)).padStart(6, "0"); while ([...moves.values()].some(m => m.code === p.code && m.so === so)); moves.set(t, { sid: p.s.id, name: p.s.name, code: p.code, so, used: "", until: Date.now() + MOVE }); return { t, so, until: Date.now() + MOVE, url: baseUrl(req) + link(p.code, String(b.x || "").replace(/[^a-z0-9]/g, "")) + "#may=" + t };
    },
    // Máy mới dùng mã đó. Gõ sai nhiều thì phải đợi, tính cả theo mạng lẫn theo lớp, để không dò được số.
    "POST /api/s/exam-join": async ({ b, req }) => {
      const { code } = signed(b, req), id = keyOf(b), k = "noi:" + who(req), all = "noi:" + code; if (spent(k, 30) || spent(all, 80)) throw new Stop(429, "Thử nhiều lần quá. Em đợi 10 phút nhé.");
      const so = String(b.so || "").replace(/\D/g, ""), t = b.t ? String(b.t) : ([...moves].find(([, m]) => m.code === code && m.so === so) || [])[0], m = t && moves.get(t);
      if (!m || m.code !== code || m.used || m.until < Date.now()) { spend(k); spend(all); throw new Stop(410, b.t ? "Mã này đã dùng hoặc hết hạn. Em lấy mã mới trên máy kia nhé." : "Số chưa đúng hoặc đã hết hạn. Em xem lại trên máy kia nhé."); }
      m.used = machine(req, b); await add(m.sid, id, m.used, "ma"); return { ok: 1, name: m.name };
    },
    // Không có máy cũ ở đây: xin cô. Máy hiện một số, em nhắn cô số đó, cô chọn đúng tên em rồi bấm Cho vào.
    "POST /api/s/exam-ask": async ({ b, req }) => {
      const { code } = signed(b, req), h = keyOf(b), id = h.slice(0, 12), now = Date.now(), r = asks.get(code) || new Map(), a = r.get(id); if (b.off) { if (r.delete(id)) tell(code); return { ok: 1 }; }
      if (a && a.yes) { r.delete(id); return { yes: 1, name: a.name }; } if (a && a.no) { r.delete(id); return { no: 1 }; } if (a) { a.at = now; return { so: a.so }; }
      if ((await q("SELECT 1 FROM exam_devices WHERE id=$1", [h])).length) return { yes: 1 }; const k = "xin:" + who(req), all = "xin:" + code; if (spent(k, 40) || spent(all, 120)) throw new Stop(429, "Xin nhiều lần quá. Em đợi 10 phút nhé."); spend(k); spend(all);
      const busy = new Set([...r.values()].map(x => x.so)), top = r.size > 60 ? 1000 : 100; let so; do so = String(randomInt(top / 10, top)); while (busy.has(so)); r.set(id, { id, h, so, m: machine(req, b), since: now, at: now }); asks.set(code, r); tell(code); return { so };
    },
    // Nối nhầm tên: em gỡ đúng khoá của máy này
    "POST /api/s/exam-forget": async ({ b, req }) => { signed(b, req); await q("DELETE FROM exam_devices WHERE id=$1", [keyOf(b)]); return { ok: 1 }; },

    // ===== Cô giáo =====
    "POST /api/c/exam-let": async ({ b, me }) => {
      const c = await klass(me, b.class), r = asks.get(c.meet_code), a = r && r.get(String(b.a || "")); if (!a || a.yes || a.no) throw new Stop(404, "Máy này không còn chờ nữa."); if (b.no === true) { a.no = true; tell(c.meet_code); return { ok: 1 }; }
      const [s] = await q("SELECT s.id,s.name FROM students s JOIN class_students x ON x.student_id=s.id AND x.code=$2 WHERE s.id=$1 AND s.hidden_at IS NULL", [String(b.sid || ""), c.meet_code]); if (!s) throw new Stop(404, "Cô chọn tên em trong lớp nhé.");
      await add(s.id, a.h, a.m, "co", me.id); a.yes = true; a.name = s.name; tell(c.meet_code); await audit(me, "EXAM_DEVICE_ADDED", { code: c.meet_code, ids: [s.id], result: a.m }); return { ok: 1, name: s.name };
    },
    "POST /api/c/exam-unlink": async ({ b, me }) => {
      const c = await klass(me, b.class), sid = String(b.sid || ""); if (!(await q("SELECT 1 FROM class_students WHERE student_id=$1 AND code=$2", [sid, c.meet_code])).length) throw new Stop(404, "Em này không có trong lớp.");
      const gone = await q("DELETE FROM exam_devices WHERE student_id=$1 RETURNING id", [sid]), ids = new Set(gone.map(x => x.id.slice(0, 12))); for (const [id, s] of seats) if (s.sid === sid && ids.has(s.d.split(".")[0])) leave(id); if (gone.length) await audit(me, "EXAM_DEVICE_REMOVED", { code: c.meet_code, ids: [sid], result: gone.length + " máy" }); return { n: gone.length };
    },
    "GET /api/c/exam-log": async ({ u, me }) => { const { r } = await paperOf(me, u.searchParams.get("a")), [s] = await q("SELECT name FROM students WHERE id=$1", [r.student_id]); return { name: s ? s.name : "", started_at: r.started_at, submitted_at: r.submitted_at, auto: r.auto, n: r.away_n, sec: r.away_sec, log: r.away_log || [], devs: (r.devs || []).map(d => ({ m: d.m, t: d.t })) }; }
  };
  const purge = async () => { await q("DELETE FROM exam_devices WHERE seen_at < now() - interval '200 days'", []); await q("DELETE FROM exam_devices d USING students s WHERE s.id=d.student_id AND s.hidden_at IS NOT NULL", []); };
  return { routes, view, start, other, leave, merge, purge, machine };
};
module.exports.KEY = KEY; module.exports.machine = machine;
