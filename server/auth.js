// Tài khoản của cô. Lần đầu: bấm Quên mật khẩu, nhập email + mã kích hoạt (TEACHER_KEY), đặt mật khẩu; email và mật khẩu (dạng băm) lưu trong database.
// Bắt buộc có mã kích hoạt vì trang này công khai: không có nó thì người lạ bấm trước sẽ chiếm được tài khoản.
const crypto = require("crypto"), { promisify } = require("util"), scrypt = promisify(crypto.scrypt), env = process.env;
const sha = s => crypto.createHash("sha256").update(String(s)).digest("hex");
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const DAYS = 30, RESET_MIN = 30, MIN_LEN = 10;

module.exports = ({ KEY, body, send }) => {
  const FIXED = (env.TEACHER_USER || "").trim().toLowerCase(), SECRET = env.CONSENT_SECRET || "";
  const envMark = crypto.createHmac("sha256", SECRET).update("khoa-goc:" + KEY).digest("hex");
  let pool, cred = env.DATABASE_URL ? null : { hash: null, ver: "", email: "" }, loading;
  const user = () => FIXED || cred.email || "cogiao", needSetup = () => !!pool && !user().includes("@");
  if (env.DATABASE_URL) { pool = new (require("pg").Pool)({ connectionString: env.DATABASE_URL, max: 2, connectionTimeoutMillis: 5000, query_timeout: 8000 }); pool.on("error", e => console.error("Database:", e.message)); }
  const load = () => cred ? Promise.resolve() : loading ||= (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS admin_password (id int PRIMARY KEY CHECK (id=1), salt text NOT NULL, hash text NOT NULL, env_mark text NOT NULL, changed_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS admin_resets (token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL, used_at timestamptz);
      ALTER TABLE admin_password ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS avatar text, ADD COLUMN IF NOT EXISTS google_sub text, ADD COLUMN IF NOT EXISTS google_avatar text; ALTER TABLE admin_resets ADD COLUMN IF NOT EXISTS email text`);
    // Quản trị đổi TEACHER_KEY trên Render thì TEACHER_KEY mới được ưu tiên: lối vào dự phòng khi mất email.
    const r = (await pool.query("SELECT * FROM admin_password WHERE id=1")).rows[0], ok = r && r.env_mark === envMark, email = (r && r.email) || "";
    cred = ok ? { salt: r.salt, hash: r.hash, ver: r.hash, email, sub: r.google_sub } : { hash: null, ver: "", email };
  })().finally(() => { loading = null; });
  const check = async pass => cred.hash ? same((await scrypt(pass, cred.salt, 32)).toString("hex"), cred.hash) : same(pass, KEY);

  // Phiên: cookie có chữ ký. Đổi mật khẩu thì mọi phiên cũ hết hiệu lực.
  const sign = exp => crypto.createHmac("sha256", [KEY, user(), SECRET, cred.ver].join("|")).update("phien:" + exp).digest("hex");
  const cookie = (req, res, name, v, age, site = "Strict") => res.appendHeader("Set-Cookie", `${name}=${v}; Path=/; HttpOnly; SameSite=${site}${age === null ? "" : "; Max-Age=" + age}${req.headers["x-forwarded-proto"] === "https" ? "; Secure" : ""}`);
  const setCookie = (req, res, v, age) => cookie(req, res, "lh", v, age);
  const readCookie = (req, name) => (new RegExp("(?:^|;\\s*)" + name + "=([^;]*)").exec(req.headers.cookie || "") || [])[1] || "";
  const session = (req, res, keep) => { const exp = Date.now() + (keep ? DAYS * 864e5 : 12 * 36e5); setCookie(req, res, `${exp}.${sign(exp)}`, keep ? DAYS * 86400 : null); };
  const teacherAuth = async req => { const m = /(?:^|;\s*)lh=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie || ""); if (!m || +m[1] <= Date.now()) return false; await load(); return same(m[2], sign(m[1])); };

  let fails = new Map(), asks = new Map(); setInterval(() => { fails = new Map(); }, 6e5).unref(); setInterval(() => { asks = new Map(); }, 36e5).unref();
  const ipOf = req => sha(String(req.headers["x-forwarded-for"] || req.socket.remoteAddress).split(",")[0].trim());
  const add = (m, ...ks) => ks.forEach(k => m.set(k, (m.get(k) || 0) + 1)), over = (m, k, n) => (m.get(k) || 0) >= n;

  const mailReady = !!(env.BREVO_API_KEY && env.MAIL_FROM && pool);
  const base = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || "http://localhost:" + (env.PORT || 8080)).replace(/\/$/, "");
  async function mail(to, subject, html) {
    const r = await fetch(env.MAIL_API || "https://api.brevo.com/v3/smtp/email", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: { name: "Lớp học Meet", email: env.MAIL_FROM }, to: [{ email: to }], subject, htmlContent: `<div style="font:16px/1.6 Arial,sans-serif;color:#5f3427;max-width:480px">${html}</div>` }) });
    if (!r.ok) throw new Error("Brevo trả về " + r.status + " " + (await r.text()).slice(0, 200));
  }

  // Đăng nhập bằng Google (mã uỷ quyền đổi lấy id_token ngay giữa máy chủ và Google qua HTTPS).
  // Tài khoản Google chưa kích hoạt phải nhập mã kích hoạt. Mã chỉ dùng được một lần; muốn chuyển sang tài khoản khác thì đổi TEACHER_KEY trên Render.
  const GID = env.GOOGLE_CLIENT_ID || "", GSEC = env.GOOGLE_CLIENT_SECRET || "", googleReady = !!(GID && GSEC && pool && SECRET), callback = base + "/api/google/callback";
  const seal = o => { const d = Buffer.from(JSON.stringify({ ...o, exp: Date.now() + 9e5 })).toString("base64url"); return d + "." + crypto.createHmac("sha256", SECRET + "|" + KEY).update("google:" + d).digest("hex"); };
  const unseal = v => { const [d, h] = String(v).split("."); if (!d || !h || !same(h, crypto.createHmac("sha256", SECRET + "|" + KEY).update("google:" + d).digest("hex"))) return null; const o = JSON.parse(Buffer.from(d, "base64url")); return o.exp > Date.now() ? o : null; };
  async function claims(code) {
    const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(10000), headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: GID, client_secret: GSEC, redirect_uri: callback, grant_type: "authorization_code" }).toString() });
    if (!r.ok) throw new Error("Google trả về " + r.status + " " + (await r.text()).slice(0, 200));
    const c = JSON.parse(Buffer.from(String((await r.json()).id_token).split(".")[1], "base64url"));
    if (!["https://accounts.google.com", "accounts.google.com"].includes(c.iss) || c.aud !== GID || !(c.exp * 1000 > Date.now()) || !c.sub || !c.email || String(c.email_verified) !== "true") throw new Error("Thông tin Google trả về không hợp lệ");
    return { sub: String(c.sub), email: String(c.email).toLowerCase(), hd: !!c.hd, pic: String(c.picture || "") };
  }
  // Chép ảnh về máy chủ (chỉ từ kho ảnh của Google) để trang của cô không phải tải từ nơi khác.
  async function photo(pic) {
    try {
      const u = new URL(pic.replace(/=s\d+-c$/, "=s192-c")); if (u.protocol !== "https:" || !u.hostname.endsWith(".googleusercontent.com")) return null;
      const r = await fetch(u, { signal: AbortSignal.timeout(4000), redirect: "error" }), t = (r.headers.get("content-type") || "").split(";")[0]; if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(t)) return null;
      const b = Buffer.from(await r.arrayBuffer()); return b.length && b.length <= 150000 ? `data:${t};base64,${b.toString("base64")}` : null;
    } catch { return null; }
  }
  const mine = g => !!cred.hash && (cred.sub === g.sub || (g.email === user() && (g.hd || g.email.endsWith("@gmail.com"))));
  const pages = {
    async "/api/google/start"(req, res, u, go) {
      if (!googleReady) return go("#g=chua-cai");
      const state = crypto.randomBytes(24).toString("hex"); cookie(req, res, "gs", state + (u.searchParams.get("nho") === "1" ? "1" : "0"), 600, "Lax");
      go("https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({ client_id: GID, redirect_uri: callback, response_type: "code", scope: "openid email profile", state, prompt: "select_account" }), true);
    },
    async "/api/google/callback"(req, res, u, go) {
      const s = readCookie(req, "gs"), code = u.searchParams.get("code"); cookie(req, res, "gs", "", 0, "Lax");
      if (!googleReady || !code || s.length !== 49 || !same(s.slice(0, 48), u.searchParams.get("state") || "")) return go(u.searchParams.get("error") ? "" : "#g=loi");
      await load(); const g = await claims(code), keep = s[48] === "1";
      if (mine(g)) { const p = await photo(g.pic); await pool.query("UPDATE admin_password SET google_sub=$1, google_avatar=COALESCE($2,google_avatar) WHERE id=1", [g.sub, p]); cred.sub = g.sub; session(req, res, keep); return go(""); }
      if (cred.hash || (FIXED && FIXED !== g.email)) return go("#g=khac");
      cookie(req, res, "ga", seal({ ...g, keep }), 900); go("#g=ma");
    }
  };
  const routes = {
    async "/api/google/pending"(req, res) { const g = unseal(readCookie(req, "ga")); send(res, g ? { email: g.email } : { error: "Đã quá 15 phút. Cô bấm Đăng nhập bằng Google lại nhé." }, g ? 200 : 400); },
    async "/api/google/activate"(req, res, b) {
      const ip = ipOf(req), g = unseal(readCookie(req, "ga")); if (!googleReady || !g) return send(res, { error: "Đã quá 15 phút. Cô bấm Đăng nhập bằng Google lại nhé." }, 400);
      if (over(fails, ip, 10) || over(fails, "all", 200)) return send(res, { error: "Nhập sai nhiều lần. Cô đợi 10 phút rồi thử lại." }, 429);
      await load(); if (cred.hash) return send(res, { error: "Mã kích hoạt này đã được dùng rồi." }, 409);
      if (!same(String(b.code || ""), KEY)) { add(fails, ip, "all"); return send(res, { error: "Mã kích hoạt chưa đúng" }, 401); }
      // Chưa có mật khẩu: đặt chuỗi ngẫu nhiên. Cô muốn dùng mật khẩu thì bấm Quên mật khẩu.
      const p = await photo(g.pic), salt = crypto.randomBytes(16).toString("hex"), hash = crypto.randomBytes(32).toString("hex");
      const ok = (await pool.query(`INSERT INTO admin_password AS a (id,salt,hash,env_mark,email,google_sub,google_avatar) VALUES(1,$1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO UPDATE SET salt=$1,hash=$2,env_mark=$3,avatar=CASE WHEN a.email=$4 THEN a.avatar END,email=$4,google_sub=$5,google_avatar=$6,changed_at=now() WHERE a.env_mark<>$3`, [salt, hash, envMark, g.email, g.sub, p])).rowCount;
      if (!ok) return send(res, { error: "Mã kích hoạt này đã được dùng rồi." }, 409);
      await pool.query("DELETE FROM admin_resets"); cred = { salt, hash, ver: hash, email: g.email, sub: g.sub };
      cookie(req, res, "ga", "", 0); session(req, res, g.keep); send(res, { ok: 1 });
    },
    async "/api/login"(req, res, b) {
      const ip = ipOf(req); if (over(fails, ip, 10) || over(fails, "all", 200)) return send(res, { error: "Nhập sai nhiều lần. Cô đợi 10 phút rồi thử lại." }, 429);
      await load(); const okU = same(String(b.user || "").trim().toLowerCase(), user()), okP = await check(String(b.pass || ""));
      if (!okU || !okP) { add(fails, ip, "all"); return send(res, { error: "Email hoặc mật khẩu chưa đúng" }, 401); }
      session(req, res, b.remember === true); send(res, { ok: 1 }); // không ghi nhớ: hết khi đóng trình duyệt, tối đa 12 giờ
    },
    async "/api/logout"(req, res) { setCookie(req, res, "", 0); send(res, { ok: 1 }); },
    async "/api/me"(req, res) {
      if (!await teacherAuth(req)) return send(res, { error: "Cô cần đăng nhập lại" }, 401);
      const a = (pool && (await pool.query("SELECT avatar, google_avatar FROM admin_password WHERE id=1")).rows[0]) || {};
      send(res, { email: user(), avatar: a.avatar || a.google_avatar || "", own: !!a.avatar });
    },
    async "/api/avatar"(req, res, b) { // img rỗng: bỏ ảnh tự chọn, về ảnh Google hoặc chữ cái đầu
      if (!await teacherAuth(req)) return send(res, { error: "Cô cần đăng nhập lại" }, 401);
      const img = String(b.img || ""); if (img && (img.length > 1e5 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(img))) return send(res, { error: "Ảnh chưa đúng. Cô chọn ảnh JPG hoặc PNG nhé." }, 400);
      if (!pool || !(await pool.query("UPDATE admin_password SET avatar=$1 WHERE id=1", [img || null])).rowCount) return send(res, { error: "Cô kích hoạt tài khoản bằng email trước nhé." }, 409);
      send(res, { ok: 1 });
    },
    async "/api/auth-state"(req, res) { await load(); send(res, { setup: needSetup(), mail: mailReady, google: googleReady }); },
    async "/api/forgot"(req, res, b) {
      await load(); const ip = ipOf(req), email = String(b.email || "").trim().toLowerCase(), setup = needSetup();
      if (setup) {
        if (over(fails, ip, 10) || over(fails, "all", 200)) return send(res, { error: "Nhập sai nhiều lần. Cô đợi 10 phút rồi thử lại." }, 429);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) return send(res, { error: "Email chưa đúng" }, 400);
        if (!await check(String(b.code || ""))) { add(fails, ip, "all"); return send(res, { error: "Mã kích hoạt chưa đúng" }, 401); }
      } else if (!mailReady) return send(res, { error: "Phần mềm chưa cài gửi email. Cô nhắn người quản trị để được cấp mật khẩu mới nhé." }, 503);
      if (over(asks, ip, 5) || over(asks, "all", 20)) return send(res, { error: "Cô đã yêu cầu nhiều lần. Đợi 1 giờ rồi thử lại nhé." }, 429);
      add(asks, ip, "all");
      const make = async () => { const token = crypto.randomBytes(32).toString("hex"); await pool.query("DELETE FROM admin_resets"); await pool.query("INSERT INTO admin_resets(token_hash,email,expires_at) VALUES($1,$2,now()+make_interval(mins => $3))", [sha(token), email, RESET_MIN]); return token; };
      if (setup && !mailReady) return send(res, { ok: 1, token: await make() }); // đã có mã kích hoạt: chưa cài gửi thư thì cho đặt mật khẩu ngay
      const letter = async () => mail(email, setup ? "Tạo tài khoản Lớp học Meet" : "Đặt lại mật khẩu Lớp học Meet", `<p>Chào cô,</p><p>Cô bấm nút dưới đây để đặt mật khẩu${setup ? "" : " mới"}. Link dùng một lần và hết hạn sau ${RESET_MIN} phút.</p><p><a href="${base}/dat-lai#${await make()}" style="display:inline-block;background:#f9929c;color:#5a261c;font-weight:bold;text-decoration:none;padding:12px 24px;border-radius:10px">Đặt mật khẩu</a></p><p>Nếu cô không yêu cầu, cô bỏ qua thư này. Mật khẩu cũ vẫn dùng được.</p>`);
      if (setup) { try { await letter(); } catch (e) { console.error("Không gửi được email tạo tài khoản:", e.message); return send(res, { error: "Chưa gửi được thư. Người quản trị kiểm tra lại dịch vụ gửi email nhé." }, 502); } }
      // Đã có tài khoản: luôn trả lời giống nhau để người lạ không dò được email của cô.
      else if (same(email, user())) letter().catch(e => console.error("Không gửi được email đặt lại mật khẩu:", e.message));
      send(res, { ok: 1 });
    },
    async "/api/reset"(req, res, b) {
      const ip = ipOf(req); if (over(fails, ip, 10)) return send(res, { error: "Thử nhiều lần quá. Cô đợi 10 phút nhé." }, 429);
      const pass = String(b.pass || ""); if (pass.length < MIN_LEN || pass.length > 200) return send(res, { error: `Mật khẩu cần từ ${MIN_LEN} ký tự` }, 400);
      if (!pool) return send(res, { error: "Chưa có database" }, 503);
      await load(); const salt = crypto.randomBytes(16).toString("hex"), hash = (await scrypt(pass, salt, 32)).toString("hex"), c = await pool.connect();
      try {
        await c.query("BEGIN");
        const row = (await c.query("UPDATE admin_resets SET used_at=now() WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() RETURNING email", [sha(b.token || "")])).rows[0];
        if (!row) { await c.query("ROLLBACK"); add(fails, ip); return send(res, { error: "Link đã hết hạn hoặc đã dùng. Cô bấm Quên mật khẩu để nhận link mới." }, 400); }
        await c.query("INSERT INTO admin_password(id,salt,hash,env_mark,email) VALUES(1,$1,$2,$3,$4) ON CONFLICT (id) DO UPDATE SET salt=$1,hash=$2,env_mark=$3,email=COALESCE($4,admin_password.email),changed_at=now()", [salt, hash, envMark, row.email]);
        await c.query("COMMIT"); cred = { salt, hash, ver: hash, email: row.email || cred.email, sub: cred.sub };
      } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
      send(res, { ok: 1, email: user() });
      if (mailReady) mail(user(), "Mật khẩu Lớp học Meet vừa được đổi", "<p>Chào cô,</p><p>Mật khẩu vừa được đổi và mọi máy đang đăng nhập đã bị đăng xuất. Nếu không phải cô đổi, cô báo ngay cho người quản trị.</p>").catch(e => console.error("Không gửi được email báo đổi mật khẩu:", e.message));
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
  return { teacherAuth, handle };
};
