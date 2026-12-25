// Tài khoản vào trang quản lý. Mỗi người một tài khoản (email + mật khẩu, hoặc Google), thấy chung lớp và học sinh. Học sinh không cần tài khoản.
// Muốn có tài khoản phải có mã kích hoạt, vì trang này công khai. Người đầu tiên dùng TEACHER_KEY; người sau dùng mã do người đang có tài khoản tạo trên trang.
// Mã tạo trên trang dùng một lần. TEACHER_KEY dùng lại được: là lối vào dự phòng của admin, cũng đặt lại được mật khẩu. Đổi TEACHER_KEY trên Render là mã cũ hết tác dụng.
const crypto = require("crypto"), { promisify } = require("util"), scrypt = promisify(crypto.scrypt), env = process.env, photo = require("./photo");
const sha = s => crypto.createHash("sha256").update(String(s)).digest("hex");
const esc = s => String(s == null ? "" : s).replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const DAYS = 30, RESET_MIN = 30, MIN_LEN = 10, INVITE_HOURS = 24, MAX_USERS = 20, ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, BAD_CODE = "Mã kích hoạt chưa đúng, đã dùng hoặc đã hết hạn";

module.exports = ({ KEY, body, send, onRemove = () => {}, audit = () => {} }) => {
  const SECRET = env.CONSENT_SECRET || "", envMark = crypto.createHmac("sha256", SECRET).update("khoa-goc:" + KEY).digest("hex");
  const ADMIN_EMAIL = (env.ADMIN_EMAIL || "nhtuananh04.dev@gmail.com").trim().toLowerCase();
  // Tài khoản tạm "cogiao" + TEACHER_KEY, chỉ dùng được khi chưa có tài khoản nào.
  const MASTER = { id: 0, email: "cogiao", ver: "" };
  let pool, users = env.DATABASE_URL ? null : new Map(), loading;
  if (env.DATABASE_URL) { pool = new (require("pg").Pool)({ connectionString: env.DATABASE_URL, max: 2, connectionTimeoutMillis: 5000, query_timeout: 8000 }); pool.on("error", e => console.error("Database:", e.message)); }
  const refresh = async () => { users = new Map((await pool.query("SELECT id,email,salt,hash,google_sub,ver,role FROM admin_users ORDER BY id")).rows.map(r => [r.id, r])); };
  async function tx(fn) {
    const c = await pool.connect();
    try { await c.query("BEGIN"); const r = await fn(c); await c.query("COMMIT"); return r; } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  }
  const load = () => users ? Promise.resolve() : loading ||= (async () => {
    await tx(async c => {
      await c.query("SELECT pg_advisory_xact_lock(724501)");
      await c.query(`CREATE TABLE IF NOT EXISTS admin_users (id serial PRIMARY KEY, email text NOT NULL UNIQUE, salt text, hash text, google_sub text UNIQUE, avatar text, google_avatar text, ver text NOT NULL, name text, created_at timestamptz NOT NULL DEFAULT now());
        CREATE TABLE IF NOT EXISTS admin_codes (code_hash text PRIMARY KEY, expires_at timestamptz, used_at timestamptz);
        CREATE TABLE IF NOT EXISTS admin_resets (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL, used_at timestamptz);
        ALTER TABLE admin_users ADD COLUMN IF NOT EXISTS name text, ADD COLUMN IF NOT EXISTS full_name text, ADD COLUMN IF NOT EXISTS owner boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'teacher';
        ALTER TABLE admin_resets ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS code_hash text`);
      // Bản cũ chỉ có một tài khoản trong bảng admin_password: chép sang một lần, giữ mật khẩu, Google và ảnh.
      if ((await c.query("SELECT to_regclass('admin_password') t")).rows[0].t) {
        const o = (await c.query("SELECT * FROM admin_password WHERE id=1")).rows[0];
        if (o && o.email) {
          await c.query("INSERT INTO admin_users(email,salt,hash,google_sub,avatar,google_avatar,ver) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING", [o.email, o.salt, o.hash, o.google_sub || null, o.avatar || null, o.google_avatar || null, o.hash]);
          await c.query("INSERT INTO admin_codes(code_hash,used_at) VALUES($1,now()) ON CONFLICT DO NOTHING", [o.env_mark]);
        }
        await c.query("ALTER TABLE admin_password RENAME TO admin_password_cu");
      }
      await c.query("INSERT INTO admin_codes(code_hash) VALUES($1) ON CONFLICT DO NOTHING", [envMark]);
    });
    await refresh();
  })().finally(() => { loading = null; });
  const byEmail = e => [...users.values()].find(u => u.email === e), needSetup = () => !!pool && !users.size;
  const checkPass = async (u, pass) => { const h = (await scrypt(pass, (u && u.salt) || "0", 32)).toString("hex"); return !!(u && u.hash) && same(h, u.hash); };

  // Mã kích hoạt: chỉ lưu dạng băm. Mã tạo trên trang gõ hoa, thường, có gạch hay không đều được.
  const codeHash = s => same(s, KEY) ? envMark : crypto.createHmac("sha256", SECRET).update("ma-moi:" + String(s).toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
  const LIVE = "used_at IS NULL AND (expires_at IS NULL OR expires_at>now())";
  const codeOk = async h => h === envMark ? true : (await pool.query(`SELECT 1 FROM admin_codes WHERE code_hash=$1 AND ${LIVE}`, [h])).rowCount > 0;
  const useCode = async (c, h) => h === envMark ? true : (await c.query(`UPDATE admin_codes SET used_at=now() WHERE code_hash=$1 AND ${LIVE} RETURNING 1`, [h])).rowCount > 0;

  // Phiên: cookie có chữ ký, gắn với từng tài khoản. Đổi mật khẩu hoặc gỡ tài khoản thì phiên của người đó hết hiệu lực.
  const sign = (u, exp) => crypto.createHmac("sha256", [KEY, SECRET, u.id, u.ver].join("|")).update("phien:" + exp).digest("hex");
  const cookie = (req, res, name, v, age, site = "Strict") => res.appendHeader("Set-Cookie", `${name}=${v}; Path=/; HttpOnly; SameSite=${site}${age === null ? "" : "; Max-Age=" + age}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`);
  const readCookie = (req, name) => (new RegExp("(?:^|;\\s*)" + name + "=([^;]*)").exec(req.headers.cookie || "") || [])[1] || "";
  const session = (req, res, u, keep) => { const exp = Date.now() + (keep ? DAYS * 864e5 : 12 * 36e5); cookie(req, res, "lh", `${u.id}.${exp}.${sign(u, exp)}`, keep ? DAYS * 86400 : null); }; // không ghi nhớ: hết khi đóng trình duyệt, tối đa 12 giờ
  const who = async req => {
    const m = /^(\d+)\.(\d+)\.([0-9a-f]{64})$/.exec(readCookie(req, "lh")); if (!m || +m[2] <= Date.now()) return null;
    await load(); const u = +m[1] ? users.get(+m[1]) : users.size ? null : MASTER; return u && same(m[3], sign(u, m[2])) ? u : null;
  };

  const isAdmin = u => !!(u && u.email && String(u.email).toLowerCase() === ADMIN_EMAIL);
  const roleOf = u => isAdmin(u) ? "admin" : ((users.get(u.id) || {}).role === "manager" ? "manager" : "teacher");
  const isManager = u => isAdmin(u) || roleOf(u) === "manager";
  let fails = new Map(), asks = new Map(); setInterval(() => { fails = new Map(); }, 6e5).unref(); setInterval(() => { asks = new Map(); }, 36e5).unref();
  const ipOf = req => sha(String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim());
  const add = (m, ...ks) => ks.forEach(k => m.set(k, (m.get(k) || 0) + 1)), over = (m, k, n) => (m.get(k) || 0) >= n;
  const locked = (res, ip) => (over(fails, ip, 10) || over(fails, "all", 200)) && (send(res, { error: "Nhập sai nhiều lần. Cô đợi 10 phút rồi thử lại." }, 429), true);
  const member = async (req, res) => { const u = await who(req); if (!u) send(res, { error: "Cô cần đăng nhập lại" }, 401); else if (!u.id) send(res, { error: "Cô kích hoạt tài khoản bằng email trước nhé." }, 409); else return u; };

  const mailReady = !!(env.BREVO_API_KEY && env.MAIL_FROM && pool);
  const base = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || "http://localhost:" + (env.PORT || 8080)).replace(/\/$/, "");
  async function mail(to, subject, html) {
    const r = await fetch(env.MAIL_API || "https://api.brevo.com/v3/smtp/email", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: { name: "Lớp học Meet", email: env.MAIL_FROM }, to: [{ email: to }], subject, htmlContent: `<div style="font:16px/1.6 Arial,sans-serif;color:#5f3427;max-width:480px">${html}</div>` }) });
    if (!r.ok) throw new Error("Brevo trả về " + r.status + " " + (await r.text()).slice(0, 200));
  }

  const changed = to => { if (mailReady) mail(to, "Mật khẩu Lớp học Meet vừa được đổi", "<p>Chào cô,</p><p>Mật khẩu vừa được đổi và mọi máy đang đăng nhập đã bị đăng xuất. Nếu không phải cô đổi, cô báo ngay cho người quản trị.</p>").catch(e => console.error("Không gửi được email báo đổi mật khẩu:", e.message)); };
  // Đăng nhập bằng Google (mã uỷ quyền đổi lấy id_token ngay giữa máy chủ và Google qua HTTPS). Google chưa có tài khoản thì phải nhập mã kích hoạt.
  const GID = env.GOOGLE_CLIENT_ID || "", GSEC = env.GOOGLE_CLIENT_SECRET || "", googleReady = !!(GID && GSEC && pool && SECRET), callback = base + "/api/google/callback";
  const seal = o => { const d = Buffer.from(JSON.stringify({ ...o, exp: Date.now() + 9e5 })).toString("base64url"); return d + "." + crypto.createHmac("sha256", SECRET + "|" + KEY).update("google:" + d).digest("hex"); };
  const unseal = v => { const [d, h] = String(v).split("."); if (!d || !h || !same(h, crypto.createHmac("sha256", SECRET + "|" + KEY).update("google:" + d).digest("hex"))) return null; const o = JSON.parse(Buffer.from(d, "base64url")); return o.exp > Date.now() ? o : null; };
  const nick = v => String(v || "").replace(/\s+/g, " ").trim().slice(0, 40);
  async function claims(code) {
    const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: GID, client_secret: GSEC, redirect_uri: callback, grant_type: "authorization_code" }).toString() });
    if (!r.ok) throw new Error("Google trả về " + r.status + " " + (await r.text()).slice(0, 200));
    const c = JSON.parse(Buffer.from(String((await r.json()).id_token).split(".")[1], "base64url"));
    if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== GID || !(c.exp * 1000 > Date.now()) || !c.sub || !c.email || String(c.email_verified) !== "true") throw new Error("Thông tin Google trả về không hợp lệ");
    return { sub: String(c.sub), email: String(c.email).toLowerCase(), hd: !!c.hd, name: nick(c.name), pic: String(c.picture || "") };
  }
  // Chỉ tin email khi chính Google quản lý hộp thư đó (Gmail hoặc Workspace); còn lại phải khớp mã tài khoản Google đã lưu.
  const mine = g => [...users.values()].find(u => u.google_sub === g.sub) || (g.hd || g.email.endsWith("@gmail.com") ? byEmail(g.email) : null);
  const pages = {
    async "/api/google/start"(req, res, u, go) {
      if (!googleReady) return go("#g=chua-cai");
      const state = crypto.randomBytes(24).toString("hex"); cookie(req, res, "gs", state + (u.searchParams.get("nho") === "1" ? "1" : "0"), 600, "Lax");
      go("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: GID, redirect_uri: callback, response_type: "code", scope: "openid email profile", state, prompt: "select_account" }), true);
    },
    async "/api/google/callback"(req, res, u, go) {
      const s = readCookie(req, "gs"), code = u.searchParams.get("code"); cookie(req, res, "gs", "", 0, "Lax");
      if (!googleReady || !code || s.length !== 49 || !same(s.slice(0, 48), u.searchParams.get("state") || "")) return go(u.searchParams.get("error") ? "" : "#g=loi");
      await load(); const g = await claims(code), keep = s[48] === "1", x = mine(g);
      if (x) { const p = await photo(g.pic); await pool.query("UPDATE admin_users SET google_sub=$2, google_avatar=COALESCE($3,google_avatar), name=COALESCE(name,$4) WHERE id=$1", [x.id, g.sub, p, g.name || null]); x.google_sub = g.sub; session(req, res, x, keep); return go(""); }
      cookie(req, res, "ga", seal({ ...g, keep }), 900); go("#g=ma");
    }
  };
  const routes = {
    async "/api/google/pending"(req, res) { const g = unseal(readCookie(req, "ga")); send(res, g ? { email: g.email } : { error: "Đã quá 15 phút. Cô bấm Đăng nhập bằng Google lại nhé." }, g ? 200 : 400); },
    async "/api/google/activate"(req, res, b) {
      const ip = ipOf(req), g = unseal(readCookie(req, "ga")); if (!googleReady || !g) return send(res, { error: "Đã quá 15 phút. Cô bấm Đăng nhập bằng Google lại nhé." }, 400);
      if (locked(res, ip)) return;
      await load(); const h = codeHash(b.code || ""); if (!await codeOk(h)) { add(fails, ip, "all"); return send(res, { error: BAD_CODE }, 401); }
      if (byEmail(g.email) || mine(g)) return send(res, { error: "Email này đã có tài khoản. Cô đăng nhập bằng mật khẩu nhé." }, 409);
      if (users.size >= MAX_USERS) return send(res, { error: `Đã đủ ${MAX_USERS} tài khoản. Gỡ bớt rồi thử lại.` }, 409);
      const p = await photo(g.pic), id = await tx(async c => await useCode(c, h) && (await c.query("INSERT INTO admin_users(email,google_sub,google_avatar,ver,name) VALUES($1,$2,$3,$4,$5) RETURNING id", [g.email, g.sub, p, crypto.randomBytes(16).toString("hex"), g.name || null])).rows[0].id);
      if (!id) return send(res, { error: BAD_CODE }, 401);
      await refresh(); cookie(req, res, "ga", "", 0); session(req, res, users.get(id), g.keep); send(res, { ok: 1 });
    },
    async "/api/login"(req, res, b) {
      const ip = ipOf(req); if (locked(res, ip)) return;
      await load(); const name = String(b.user || "").trim().toLowerCase(), pass = String(b.pass || "").slice(0, 200), first = !users.size && name === MASTER.email, u = first ? MASTER : byEmail(name);
      if (!(first ? same(pass, KEY) : await checkPass(u, pass))) { add(fails, ip, "all"); return send(res, { error: "Email hoặc mật khẩu chưa đúng" }, 401); }
      session(req, res, u, b.remember === true); send(res, { ok: 1 });
    },
    async "/api/logout"(req, res) { cookie(req, res, "lh", "", 0); send(res, { ok: 1 }); },
    async "/api/me"(req, res) {
      const u = await who(req); if (!u) return send(res, { error: "Cô cần đăng nhập lại" }, 401);
      const a = (u.id && (await pool.query("SELECT name, full_name, avatar, google_avatar FROM admin_users WHERE id=$1", [u.id])).rows[0]) || {};
      send(res, { email: u.email, name: a.name || "", full: a.full_name || "", hasPass: !!u.hash, avatar: a.avatar || a.google_avatar || "", own: !!a.avatar, admin: isAdmin(u), manager: isManager(u), role: roleOf(u) });
    },
    async "/api/profile"(req, res, b) { const u = await member(req, res); if (!u) return; const name = nick(b.name), full = nick(b.full); await pool.query("UPDATE admin_users SET name=$2, full_name=$3 WHERE id=$1", [u.id, name || null, full || null]); send(res, { ok: 1, name, full }); },
    // Đổi mật khẩu khi đang đăng nhập: phải biết mật khẩu cũ. Máy khác bị đăng xuất, máy này giữ nguyên.
    async "/api/password"(req, res, b) {
      const u = await member(req, res); if (!u) return; const ip = ipOf(req), pass = String(b.pass || ""); if (locked(res, ip)) return;
      if (!u.hash) return send(res, { error: "Tài khoản này chưa có mật khẩu. Cô bấm Gửi liên kết đặt mật khẩu nhé." }, 409);
      if (!await checkPass(u, String(b.current || "").slice(0, 200))) { add(fails, ip, "all"); return send(res, { error: "Mật khẩu hiện tại chưa đúng" }, 400); }
      if (pass.length < MIN_LEN || pass.length > 200) return send(res, { error: `Mật khẩu mới cần từ ${MIN_LEN} ký tự` }, 400);
      const left = +readCookie(req, "lh").split(".")[1] - Date.now(), salt = crypto.randomBytes(16).toString("hex"), hash = (await scrypt(pass, salt, 32)).toString("hex");
      await pool.query("UPDATE admin_users SET salt=$2,hash=$3,ver=$3 WHERE id=$1", [u.id, salt, hash]); await pool.query("DELETE FROM admin_resets WHERE email=$1", [u.email]); await refresh(); onRemove(u.id);
      session(req, res, users.get(u.id), left > 12 * 36e5); send(res, { ok: 1 }); changed(u.email);
    },
    async "/api/avatar"(req, res, b) { // img rỗng: bỏ ảnh tự chọn, về ảnh Google hoặc chữ cái đầu
      const u = await member(req, res); if (!u) return;
      const img = String(b.img || ""); if (img && (img.length > 1e5 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(img))) return send(res, { error: "Ảnh chưa đúng. Cô chọn ảnh JPG hoặc PNG nhé." }, 400);
      await pool.query("UPDATE admin_users SET avatar=$2 WHERE id=$1", [u.id, img || null]); send(res, { ok: 1 });
    },
    async "/api/users"(req, res) {
      const u = await member(req, res); if (!u) return;
      send(res, { me_admin: isAdmin(u), users: (await pool.query("SELECT id,email,name,role,COALESCE(avatar,google_avatar,'') avatar,created_at FROM admin_users ORDER BY id")).rows.map(r => ({ id: r.id, email: r.email, name: r.name || "", avatar: r.avatar, at: r.created_at, me: r.id === u.id, role: String(r.email).toLowerCase() === ADMIN_EMAIL ? "admin" : (r.role === "manager" ? "manager" : "teacher") })) });
    },
    async "/api/users/invite"(req, res) {
      const u = await member(req, res); if (!u) return;
      if (!isManager(u)) return send(res, { error: "Chỉ admin hoặc người quản lý mới tạo mã kích hoạt được." }, 403);
      const raw = Array.from({ length: 12 }, () => ABC[crypto.randomInt(ABC.length)]).join(""), code = raw.match(/.{4}/g).join("-");
      await pool.query("DELETE FROM admin_codes WHERE expires_at<now()-interval '30 days'");
      if (+(await pool.query("SELECT count(*) n FROM admin_codes WHERE used_at IS NULL AND expires_at>now()")).rows[0].n >= 10) return send(res, { error: "Đang có 10 mã chưa dùng. Cô bấm Huỷ các mã chưa dùng rồi tạo lại." }, 409);
      await pool.query("INSERT INTO admin_codes(code_hash,expires_at) VALUES($1,now()+make_interval(hours => $2))", [codeHash(code), INVITE_HOURS]); audit(u, "INVITE_CREATED", ""); send(res, { code, hours: INVITE_HOURS });
    },
    async "/api/users/cancel-invites"(req, res) { const u = await member(req, res); if (!u) return; if (!isManager(u)) return send(res, { error: "Chỉ admin hoặc người quản lý mới làm được việc này." }, 403); send(res, { ok: 1, n: (await pool.query("DELETE FROM admin_codes WHERE used_at IS NULL AND expires_at IS NOT NULL")).rowCount }); },
    async "/api/users/role"(req, res, b) {
      const u = await member(req, res); if (!u) return;
      if (!isAdmin(u)) return send(res, { error: "Chỉ admin mới đổi quyền được." }, 403);
      const x = users.get(+b.id); if (!x) return send(res, { error: "Không thấy tài khoản" }, 404);
      if (String(x.email).toLowerCase() === ADMIN_EMAIL) return send(res, { error: "Tài khoản admin luôn có toàn quyền." }, 400);
      const role = b.role === "manager" ? "manager" : "teacher";
      await pool.query("UPDATE admin_users SET role=$2 WHERE id=$1", [x.id, role]); await refresh(); audit(u, "ACCOUNT_ROLE_CHANGED", x.email + " → " + role); send(res, { ok: 1, role });
    },
    async "/api/users/remove"(req, res, b) {
      const u = await member(req, res); if (!u) return;
      if (!isAdmin(u)) return send(res, { error: "Chỉ admin mới gỡ tài khoản được." }, 403);
      const x = users.get(+b.id);
      if (x && String(x.email).toLowerCase() === ADMIN_EMAIL) return send(res, { error: "Không thể gỡ tài khoản admin." }, 400);
      if (!x) return send(res, { error: "Tài khoản này đã được gỡ" }, 404); if (x.id === u.id) return send(res, { error: "Không tự gỡ tài khoản đang dùng được" }, 400);
      await tx(async c => { if ((await c.query("SELECT 1 FROM information_schema.columns WHERE table_name='classes' AND column_name='owner_id'")).rowCount) await c.query("UPDATE classes SET owner_id=$2 WHERE owner_id=$1", [x.id, u.id]); /* lớp của người bị gỡ chuyển cho admin, không thành lớp chung */ await c.query("DELETE FROM admin_users WHERE id=$1", [x.id]); await c.query("DELETE FROM admin_resets WHERE email=$1", [x.email]); }); await refresh(); onRemove(x.id); audit(u, "ACCOUNT_REMOVED", x.email); send(res, { ok: 1 });
    },
    async "/api/auth-state"(req, res) { await load(); send(res, { setup: needSetup(), mail: mailReady, google: googleReady }); },
    // Không có mã: quên mật khẩu. Có mã kích hoạt: tạo tài khoản mới.
    async "/api/forgot"(req, res, b) {
      await load(); const ip = ipOf(req), email = String(b.email || "").trim().toLowerCase(), code = String(b.code || ""), setup = !!code || needSetup(), h = setup ? codeHash(code) : null, u = byEmail(email);
      if (setup) {
        if (locked(res, ip)) return; if (!pool) return send(res, { error: "Chưa có database" }, 503);
        if (!EMAIL.test(email) || email.length > 200) return send(res, { error: "Email chưa đúng" }, 400);
        if (!await codeOk(h)) { add(fails, ip, "all"); return send(res, { error: BAD_CODE }, 401); }
        if (u && h !== envMark) return send(res, { error: "Email này đã có tài khoản. Cô đăng nhập hoặc bấm Quên mật khẩu nhé." }, 409);
        if (!u && users.size >= MAX_USERS) return send(res, { error: `Đã đủ ${MAX_USERS} tài khoản. Gỡ bớt rồi thử lại.` }, 409);
      } else if (!mailReady) return send(res, { error: "Phần mềm chưa cài gửi email. Cô nhắn người quản trị để được cấp mật khẩu mới nhé." }, 503);
      if (over(asks, ip, 5) || over(asks, "all", 20)) return send(res, { error: "Cô đã yêu cầu nhiều lần. Đợi 1 giờ rồi thử lại nhé." }, 429);
      add(asks, ip, "all");
      const make = async () => { const token = crypto.randomBytes(32).toString("hex"); await pool.query("DELETE FROM admin_resets WHERE email=$1 OR email IS NULL OR expires_at<now()", [email]); await pool.query("INSERT INTO admin_resets(token_hash,email,code_hash,expires_at) VALUES($1,$2,$3,now()+make_interval(mins => $4))", [sha(token), email, h, RESET_MIN]); return token; };
      if (setup && !mailReady) return send(res, { ok: 1, token: await make() }); // đã có mã kích hoạt: chưa cài gửi thư thì cho đặt mật khẩu ngay
      const letter = async () => mail(email, setup ? "Tạo tài khoản Lớp học Meet" : "Đặt lại mật khẩu Lớp học Meet", `<p>Chào cô,</p><p>Cô bấm nút dưới đây để đặt mật khẩu${setup ? "" : " mới"}. Link dùng một lần và hết hạn sau ${RESET_MIN} phút.</p><p><a href="${base}/dat-lai#${await make()}" style="display:inline-block;background:#f9929c;color:#5a261c;font-weight:bold;text-decoration:none;padding:12px 24px;border-radius:10px">Đặt mật khẩu</a></p><p>Nếu cô không yêu cầu, cô bỏ qua thư này.${setup ? "" : " Mật khẩu cũ vẫn dùng được."}</p>`);
      if (setup) { try { await letter(); } catch (e) { console.error("Không gửi được email tạo tài khoản:", e.message); return send(res, { error: "Chưa gửi được thư. Người quản trị kiểm tra lại dịch vụ gửi email nhé." }, 502); } }
      // Luôn trả lời giống nhau để người lạ không dò được email nào có tài khoản.
      else if (u) letter().catch(e => console.error("Không gửi được email đặt lại mật khẩu:", e.message));
      send(res, { ok: 1 });
    },
    async "/api/reset"(req, res, b) {
      const ip = ipOf(req); if (over(fails, ip, 10)) return send(res, { error: "Thử nhiều lần quá. Cô đợi 10 phút nhé." }, 429);
      const pass = String(b.pass || ""); if (pass.length < MIN_LEN || pass.length > 200) return send(res, { error: `Mật khẩu cần từ ${MIN_LEN} ký tự` }, 400);
      if (!pool) return send(res, { error: "Chưa có database" }, 503);
      await load(); const salt = crypto.randomBytes(16).toString("hex"), hash = (await scrypt(pass, salt, 32)).toString("hex");
      const r = await tx(async c => {
        const row = (await c.query("UPDATE admin_resets SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING email, code_hash", [sha(b.token || "")])).rows[0]; if (!row) return null;
        if (!row.code_hash) return (await c.query("UPDATE admin_users SET salt=$2,hash=$3,ver=$3 WHERE email=$1 RETURNING email", [row.email, salt, hash])).rows[0];
        if (!await useCode(c, row.code_hash)) return null;
        return (await c.query("INSERT INTO admin_users(email,salt,hash,ver) VALUES($1,$2,$3,$3) ON CONFLICT (email) DO UPDATE SET salt=$2,hash=$3,ver=$3 RETURNING email, true AS moi", [row.email, salt, hash])).rows[0];
      });
      if (!r) { add(fails, ip); return send(res, { error: "Link đã hết hạn hoặc đã dùng. Cô xin link mới nhé." }, 400); }
      await refresh(); send(res, { ok: 1, email: r.email });
      if (!r.moi) changed(r.email);
    }
  };
  async function handle(req, res, u) {
    if (req.method === "GET" && Object.hasOwn(pages, u.pathname)) {
      const go = (to, ext) => { res.writeHead(302, { Location: ext ? to : "/teacher" + to, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }); res.end(); };
      try { await pages[u.pathname](req, res, u, go); } catch (e) { console.error(u.pathname, e.message); if (!res.headersSent) go("#g=loi"); } return true;
    }
    const r = Object.hasOwn(routes, u.pathname) && routes[u.pathname]; if (!r || req.method !== "POST") return false;
    try { await r(req, res, (await body(req)) || {}); } catch (e) { console.error(u.pathname, e.message); if (!res.headersSent) send(res, { error: "Máy chủ chưa kết nối được dữ liệu. Cô thử lại sau ít phút." }, 503); }
    return true;
  }
  return { who, handle, isAdmin, isManager: u => isManager(u) || !!u && u === MASTER, roleOf };
};
