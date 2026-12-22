// Chạy ẩn trong giờ học: giữ luồng chia sẻ, đếm thời gian rời Meet, xin giấy phép rồi mới chụp. Em thấy trạng thái ở thanh trên Meet (bar.js).
const v = document.getElementById("v"), code = new URLSearchParams(location.search).get("c");
const ask = (what, x = {}) => chrome.runtime.sendMessage({ to: "helper", do: what, ...x });
async function api(path, body = {}) { const r = await ask("api", { path, body }); if (r.error) throw Object.assign(Error(r.error), { status: r.status, stop: r.stop }); return r.d; }
const badge = (text, title) => { if (badge.last !== text + title) { badge.last = text + title; ask("badge", { text, title }); } }, note = (title, message) => ask("note", { title, message });
let cfg = null, stream = null, meet = "visible", awayFrom = 0, nextShot = 0, lastHb = 0, lastOk = Date.now(), hbBusy = false, shooting = false, done = false, name = "", err = "", wait = null, lastUi = "", ac = null, wasAway = false;
const again = 300; // vẫn chưa quay lại thì 5 phút sau mới chụp thêm
const sharing = () => !!stream && stream.getVideoTracks()[0]?.readyState === "live";
function dropStream() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; v.srcObject = null; }
// Tiếng bíp tự tạo (không dùng file nhạc). "remind": hai nốt đi lên nhẹ; "away": hai nốt đi xuống như cảnh báo.
function beep(kind) {
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
    const t0 = ac.currentTime, seq = kind === "remind" ? [[784, 0], [1047, 0.15]] : [[660, 0], [494, 0.14]], vol = kind === "remind" ? 0.16 : 0.22;
    for (const [f, dt] of seq) {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + dt); g.gain.exponentialRampToValueAtTime(vol, t0 + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.25);
      o.connect(g).connect(ac.destination); o.start(t0 + dt); o.stop(t0 + dt + 0.27);
    }
  } catch {}
}
// Rời Meet: kêu liên tục (mỗi 1.2s) cho tới khi em quay lại. Nhắc nhở: reo một hồi 3 tiếng.
let alarmTimer = null;
function startAlarm() { if (alarmTimer) return; beep("away"); alarmTimer = setInterval(() => beep("away"), 1200); }
function stopAlarm() { clearInterval(alarmTimer); alarmTimer = null; }
function remindSound() { let n = 0; const ring = () => { if (done) return; beep("remind"); if (++n < 3) setTimeout(ring, 600); }; ring(); }
const awaySec = () => awayFrom ? Math.floor((Date.now() - awayFrom) / 1000) : 0;
const limit = () => 0; // chụp ngay khi rời Meet
const canShoot = () => !done && cfg && cfg.capture && !cfg.paused && sharing() && Date.now() - lastOk < 30000;

function show(ui) { const k = JSON.stringify(ui); if (k !== lastUi) { lastUi = k; ask("ui", { ui: { code, name, err, ...ui } }); } }
function draw() {
  if (done) return;
  if (!cfg) return show(wait || { phase: "wait", title: "Đang kết nối…", err });
  show({ phase: !cfg.capture ? "on" : cfg.paused ? "paused" : sharing() ? "rec" : "share", err, name,
    title: "Đang được giám sát", info: !cfg.capture ? "Cô biết khi em rời Meet. Màn hình của em không bị chụp." : cfg.paused ? "Cô đang tạm ngưng chụp." : sharing() ? "Màn hình của em sẽ được chụp ngay khi em rời Meet." : "Em chia sẻ toàn màn hình để bắt đầu buổi học nhé." });
}
async function finish(title, info, again) { if (done) return; done = true; dropStream(); stopAlarm(); clock.terminate(); badge("", title); show({ phase: "done", final: true, title, info, again }); setTimeout(() => ask("close"), 500); }

async function beat(stopped) {
  if (hbBusy && !stopped) return; hbBusy = true; lastHb = Date.now();
  try {
    const d = await api("hb", { code, meet, away: awaySec(), sharing: sharing(), stopped: !!stopped });
    if (done) return; lastOk = Date.now(); if (err.startsWith("Đang mất")) err = "";
    if (!d.session) {
      if (cfg) return finish("Buổi học đã kết thúc", "Tiện ích đã dừng.");
      wait = { phase: "wait", title: "Đang chờ cô bắt đầu buổi học", info: "Chưa ghi nhận gì." }; return;
    }
    name = d.name;
    if (d.pending) { wait = { phase: "wait", title: "Đang chờ cô duyệt", info: "Chưa ghi nhận gì. Em cứ học bình thường.", needName: !name }; return; }
    cfg = d; if (!d.capture) dropStream();              // quyền chụp mất thì ngắt luồng ngay
    if (d.reminder) { note("Cô nhắc em 💌", d.reminder); remindSound(); err = "Cô nhắc: " + d.reminder; setTimeout(() => { if (err.startsWith("Cô nhắc")) { err = ""; draw(); } }, 20000); }
  } catch (e) {
    if (done) return;
    if (e.stop || e.status === 401 || e.status === 403) return finish("Đã dừng giám sát", e.message);
    err = "Đang mất kết nối. Không chụp và không gửi gì.";
    if (Date.now() - lastOk > 180000) finish("Mất kết nối quá lâu", "Đã dừng chia sẻ.", true);
  } finally { hbBusy = false; draw(); }
}

async function shoot() {
  shooting = true; const away = awaySec();
  try {
    await beat();                                        // báo trạng thái mới nhất trước khi xin phép
    if (!canShoot()) return;
    const { permit } = await api("permit", { code });    // máy chủ kiểm tra đủ điều kiện
    if (!canShoot() || meet === "visible" || meet === "closed") return;
    const c = document.createElement("canvas"), k = Math.min(1, 1280 / v.videoWidth);
    if (!v.videoWidth) return;
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    const img = c.toDataURL("image/jpeg", .6);
    await api("shot", { permit, img, away });            // máy chủ kiểm tra lại lần nữa khi nhận
    const msg = `Màn hình của em đã được chụp lúc ${new Date().toLocaleTimeString("vi-VN")} ${away > 1 ? "vì em rời Meet " + away + " giây" : "vì em rời khỏi Meet"}.`;
    note("Đã chụp màn hình", msg);
  } catch {} finally { shooting = false; }
}

async function tick() {
  if (done) return;
  const now = (await ask("look", { code }).catch(() => ({}))).meet || meet;
  if (now === "hidden" || now === "unfocused") { if (!awayFrom) { awayFrom = Date.now(); nextShot = 0; } } else awayFrom = 0;
  meet = now;
  const nowAway = (meet === "hidden" || meet === "unfocused") && cfg && !cfg.paused && !done; // chuyển tab hoặc mở cửa sổ khác
  if (nowAway && !wasAway) startAlarm(); else if (!nowAway && wasAway) stopAlarm();
  wasAway = nowAway;
  if (Date.now() - lastHb > 5000) beat();
  if (!cfg) return;
  const a = awaySec(), left = (nextShot || limit()) - a;
  if (awayFrom && canShoot() && !shooting) {
    if (left <= 0) { nextShot = a + again; shoot(); }
    badge(left > 0 && left <= 10 ? String(left) : "REC", left > 0 && left <= 10 ? `Chụp màn hình sau ${left} giây nếu em chưa quay lại Meet` : "Đang được giám sát trong giờ học Meet");
  } else badge(cfg.capture ? "REC" : "ON", "Đang được giám sát trong giờ học Meet");
}
async function share() {
  if (done || !cfg?.capture || sharing()) return; err = "";
  let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: 2 }, audio: false }); } catch { err = "Em chưa bấm Chia sẻ. Thử lại nhé."; return draw(); }
  const t = s.getVideoTracks()[0];
  if (t.getSettings().displaySurface !== "monitor") { t.stop(); err = "Em chọn “Toàn bộ màn hình” nhé, không chọn cửa sổ hoặc tab."; return draw(); }
  if (done || !cfg?.capture) return t.stop();
  stream = s; t.onended = () => { dropStream(); draw(); beat(); }; v.srcObject = s; await v.play(); draw(); beat();
}
async function stop() {
  if (done) return; dropStream(); if (cfg?.session) await ask("stopped", { session: cfg.session });
  const p = beat(true); finish("Em đã dừng", "Cô thấy em đã dừng. Không ghi nhận thêm gì.", true); await p;
}
const commands = { share, stop, name: async m => { try { name = (await api("name", { name: m.name })).name; err = ""; if (wait) wait.needName = false; } catch (e) { err = e.message; } draw(); }, recheck: async () => { await tick(); } };
chrome.runtime.onMessage.addListener((m, sender, reply) => { if (m?.to !== "monitor" || !commands[m.cmd]) return; commands[m.cmd](m).then(() => reply({ ok: true }), e => reply({ error: e.message })); return true; });
// Đồng hồ chạy trong Worker để không bị Chrome làm chậm.
const clock = new Worker("clock.js"); clock.onmessage = tick; tick();
