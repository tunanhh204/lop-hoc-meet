// Chạy ẩn trong giờ học: giữ luồng chia sẻ, đếm thời gian rời Meet, xin giấy phép rồi mới chụp. Em thấy trạng thái ở thanh trên Meet (bar.js).
const v = document.getElementById("v"), code = new URLSearchParams(location.search).get("c");
const ask = (what, x = {}) => chrome.runtime.sendMessage({ to: "helper", do: what, ...x });
async function api(path, body = {}) { const r = await ask("api", { path, body }); if (r.error) throw Object.assign(Error(r.error), { status: r.status, stop: r.stop }); return r.d; }
const badge = (text, title) => { if (badge.last !== text + title) { badge.last = text + title; ask("badge", { text, title }); } }, note = (title, message, id) => ask("note", { title, message, id });
const BEAT = 8000, AGAIN = 300; // nhịp báo đều; vẫn chưa quay lại thì 5 phút sau mới chụp thêm
let cfg = null, stream = null, meet = "visible", awayFrom = 0, awayKind = "", total = 0, nextShot = 0, nudges = 0, nextHb = 0, lastOk = Date.now(), fails = 0, running = null, hbAgain = false, shooting = false, tries = 0, done = false, name = "", err = "", wait = null, lastUi = "", ac = null, wasAway = false, prompts = 0, picking = 0;
const sharing = () => !!stream && stream.getVideoTracks()[0]?.readyState === "live";
function dropStream() { if (stream) stream.getTracks().forEach(t => { t.onended = null; t.stop(); }); stream = null; v.srcObject = null; }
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
const awaySec = () => awayFrom && awayKind !== "closed" ? Math.floor((Date.now() - awayFrom) / 1000) : 0;
const F = () => (cfg && cfg.focus) || {}, resting = () => F().state === "BREAK" || !!F().left; // giờ nghỉ hoặc cô đã cho rời lớp: không ghi, không kêu, không chụp
const canShoot = () => !done && cfg && cfg.capture && !cfg.paused && !resting() && sharing() && Date.now() - lastOk < 30000;

function show(ui) { const k = JSON.stringify(ui); if (k !== lastUi) { lastUi = k; ask("ui", { ui: { code, name, err, ...ui } }); } }
function draw() {
  if (done) return;
  if (!cfg) return show(wait || { phase: "wait", title: "Đang kết nối…", err });
  const phase = resting() ? "break" : !cfg.capture ? "on" : cfg.paused ? "paused" : sharing() ? "rec" : "share";
  show({ phase, err, name, off: fails > 1, title: phase === "break" ? "Giờ nghỉ" : "Đang học tập", info: phase === "break" ? "Không ghi nhận, không chụp trong giờ nghỉ." : !cfg.capture ? "Cô biết khi em rời Meet. Màn hình của em không bị chụp." : cfg.paused ? "Cô đang tạm ngưng chụp." : sharing() ? "Màn hình của em được chụp khi em rời Meet sang trang cô chưa cho phép." : "Ở mục “Toàn màn hình”, em bấm vào hình rồi bấm Chia sẻ để bắt đầu nhé." });
}
async function finish(title, info, again, why) {
  if (done) return; done = true; dropStream(); stopAlarm(); clock.terminate(); line.abort(); badge("", title); show({ phase: "done", final: true, title, info, again }); if (why) await ask("ended", { why });
  setTimeout(() => ask("close"), 500);
}

// Gửi trạng thái. Đang gửi dở thì gửi thêm một lượt sau đó, và ai chờ cũng chờ tới khi lượt mới nhất xong.
function beat() {
  if (running) { hbAgain = true; return running; }
  return running = pulse().finally(() => { running = null; if (hbAgain && !done) { hbAgain = false; return beat(); } });
}
async function pulse() {
  nextHb = Date.now() + BEAT;
  try {
    const d = await api("hb", { code, meet, away: awaySec(), total: Math.round(total + (awayFrom ? (Date.now() - awayFrom) / 1000 : 0)), sharing: sharing() });
    if (done) return; lastOk = Date.now(); fails = 0; if (err.startsWith("Đang mất")) err = ""; if (d.late) return;
    if (!d.session) {
      if (cfg) { note("Buổi học đã kết thúc", "Em có thể sử dụng trình duyệt bình thường."); return finish("Buổi học đã kết thúc", "Em có thể sử dụng trình duyệt bình thường.", false, "ended"); }
      wait = { phase: "wait", title: "Đang chờ cô bắt đầu buổi học", info: "Chưa ghi nhận gì." }; return;
    }
    if (d.focus && d.focus.state === "EMERGENCY_EXIT") { await ask("stopped", { session: d.session }); return finish("Em đã thoát khẩn cấp", "Giám sát và mọi giới hạn đã dừng. Cô đã được báo.", true); }
    if (d.focus && d.focus.left) { await ask("stopped", { session: d.session }); note("Cô đã cho em rời lớp", "Tiện ích đã dừng, em dùng trình duyệt bình thường."); return finish("Cô đã cho em rời lớp", "Tiện ích đã dừng, không ghi nhận gì thêm.", true, "left"); }
    const before = F().state, first = !cfg; name = d.name; cfg = d; if (!d.capture) dropStream(); // quyền chụp mất thì ngắt luồng ngay
    if (first) listen(); if (before && before !== F().state) say(before, F().state);
    for (const c of d.cmds || []) if (c.t === "remind") { note("Cô nhắc em 💌", c.m); remindSound(); err = "Cô nhắc: " + c.m; setTimeout(() => { if (err.startsWith("Cô nhắc")) { err = ""; draw(); } }, 20000); } else if (c.t === "update") note("Nhắc cập nhật tiện ích", c.m);
    if (d.again) nextHb = Date.now() + 300; // báo ngay là đã nhận lệnh
    if (cfg.capture && !cfg.paused && !resting() && !sharing() && !prompts) { prompts = 1; share(); } // vào lớp là hộp chọn màn hình của Chrome tự hiện, em chỉ cần chọn và bấm Chia sẻ
  } catch (e) {
    if (done) return;
    if (e.stop || e.status === 401 || e.status === 403) return finish("Đã dừng giám sát", e.message);
    fails++; nextHb = Date.now() + Math.min(30000, 1000 * 2 ** fails) * (0.75 + Math.random() / 2); err = "Đang mất kết nối. Không chụp và không gửi gì.";
    if (Date.now() - lastOk > 180000) finish("Mất kết nối quá lâu", "Mọi giới hạn đã gỡ. Có mạng lại thì tiện ích tự nối tiếp.", true);
  } finally { draw(); }
}
function say(a, b) {
  if (b === "ACTIVE") note("Chế độ tập trung đã bật", a === "BREAK" ? "Hết giờ nghỉ, em quay lại Meet nhé." : "Em ở lại phòng Meet cho tới hết giờ. Có việc gấp thì bấm Thoát khẩn cấp.", "focus"); else if (b === "BREAK") note("Giờ nghỉ", "Em được nghỉ. Hết giờ tiện ích sẽ báo.", "focus"); else if (a === "BREAK") note("Hết giờ nghỉ", "Em quay lại Meet nhé.", "focus"); else if (a === "ACTIVE") note("Chế độ tập trung đã tắt", b === "PAUSED" ? "Cô tạm dừng chế độ tập trung." : "Em không còn bị giới hạn. Buổi học vẫn đang diễn ra.", "focus");
  if (b === "ACTIVE" || a === "BREAK") remindSound();
}
// Kênh báo nhanh từ máy chủ: có tin là hỏi lại trạng thái ngay. Đứt thì nối lại, mỗi lần chờ lâu gấp đôi, tối đa 30 giây.
let line = new AbortController(), heard = 0, listening = false;
async function listen() {
  if (listening) return; listening = true; let pause = 1000;
  while (!done) {
    line = new AbortController(); heard = Date.now();
    try { const { token, server } = await ask("key"), r = await fetch(server + "/api/s/stream?code=" + code, { headers: { Authorization: "Bearer " + token }, signal: line.signal, cache: "no-store" }); if (!r.ok) throw 0; const rd = r.body.pipeThrough(new TextDecoderStream()).getReader(); for (;;) { const x = await rd.read(); if (x.done) break; heard = Date.now(); pause = 1000; if (x.value.includes("data:")) beat(); } } catch {}
    if (done) return; await new Promise(r => setTimeout(r, pause * (0.7 + Math.random() * 0.6))); pause = Math.min(30000, pause * 2);
  }
}

async function shoot() {
  shooting = true; const away = awaySec();
  try {
    await beat();                                        // báo trạng thái mới nhất trước khi xin phép
    if (!canShoot()) return;
    const { permit } = await api("permit", { code });    // máy chủ kiểm tra đủ điều kiện
    if (!canShoot() || meet !== "hidden" && meet !== "unfocused" || !v.videoWidth) return;
    const c = document.createElement("canvas"), k = Math.min(1, 1280 / v.videoWidth);
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    await api("shot", { permit, img: c.toDataURL("image/jpeg", .6), away }); // máy chủ kiểm tra lại lần nữa khi nhận
    note("Đã chụp màn hình", `Màn hình của em đã được chụp lúc ${new Date().toLocaleTimeString("vi-VN")} ${away > 1 ? "vì em rời Meet " + away + " giây" : "vì em rời khỏi Meet"}.`);
  } catch { if (++tries < 3) nextShot = awaySec() + 4; } finally { shooting = false; } // máy chủ chưa kịp biết em vừa rời: thử lại, tối đa ba lần
}

const LEAVE = { hidden: "TAB_CHANGED", unfocused: "WINDOW_FOCUS_LOST", closed: "MEET_CLOSED" };
async function tick() {
  if (done) return; const before = meet; meet = (await ask("look", { code }).catch(() => ({}))).meet || meet; if (done) return;
  if (meet === "unfocused" && picking > Date.now()) meet = "visible"; // hộp chọn màn hình của Chrome đang mở: không phải em rời lớp
  const out = !!LEAVE[meet] && !!cfg && !resting();
  if (out && !awayFrom) { awayFrom = Date.now(); awayKind = meet; nextShot = 0; nudges = 0; tries = 0; ask("event", { type: LEAVE[meet] }); }
  else if (out && awayKind !== meet) { awayKind = meet; ask("event", { type: LEAVE[meet] }); }
  else if (!out && awayFrom) { const sec = Math.round((Date.now() - awayFrom) / 1000); total += sec; ask("event", { type: awayKind === "unfocused" ? "WINDOW_FOCUS_RESTORED" : "MEET_RETURNED", sec }); awayFrom = 0; }
  const nowAway = (meet === "hidden" || meet === "unfocused") && out && !cfg.paused && F().warn !== false; // chuyển tab hoặc mở cửa sổ khác
  if (nowAway && !wasAway) startAlarm(); else if (!nowAway && wasAway) stopAlarm(); wasAway = nowAway;
  // Chế độ tập trung: tự nhắc em quay lại, mỗi lần cách nhau đúng số giây cô đặt, tối đa số lần cô đặt
  if (out && F().remind && nudges < F().maxWarn && (Date.now() - awayFrom) / 1000 >= F().grace * (nudges + 1)) { nudges++; note("Em quay lại Meet nhé", `Em đã rời phòng học ${Math.round((Date.now() - awayFrom) / 1000)} giây (nhắc lần ${nudges}/${F().maxWarn}).`, "quay-lai"); ask("flash"); }
  if (F().state === "BREAK" && F().breakUntil <= Date.now() && nextHb > Date.now() + 500) nextHb = 0; // hết giờ nghỉ: hỏi máy chủ ngay
  if (listening && Date.now() - heard > 70000) line.abort();
  if (Date.now() >= nextHb || meet !== before && fails === 0) beat();
  if (!cfg) return;
  if (awayFrom && canShoot() && !shooting && awayKind !== "closed" && awaySec() >= nextShot) { nextShot = awaySec() + AGAIN; shoot(); } // chụp ngay khi rời Meet
  badge(resting() ? "" : cfg.capture ? "REC" : "ON", resting() ? "Đang nghỉ giải lao, không ghi nhận" : "Đang được giám sát trong giờ học Meet");
}
async function share() {
  if (done || picking > Date.now() || !cfg?.capture || sharing()) return; err = ""; picking = Infinity;
  let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: 2 }, audio: false, surfaceSwitching: "exclude" }); } catch { err = "Em chưa bấm Chia sẻ. Thử lại nhé."; return draw(); } finally { picking = Date.now() + 2500; ask("front"); }
  const t = s.getVideoTracks()[0];
  if (t.getSettings().displaySurface !== "monitor") { t.stop(); err = "Em chọn mục “Toàn màn hình” nhé, không chọn cửa sổ hoặc thẻ."; return draw(); }
  if (done || !cfg?.capture) return t.stop();
  stream = s; t.onended = () => { dropStream(); draw(); beat(); if (prompts < 2) { prompts++; setTimeout(() => { if (cfg?.capture && !cfg.paused && !resting()) share(); }, 1500); } }; // em bấm dừng chia sẻ: hỏi lại một lần, sau đó để nút trên thanh
  v.srcObject = s; await v.play(); draw(); beat();
}
const commands = { share, beat, recheck: tick, exit: async () => finish("Em đã thoát khẩn cấp", "Giám sát và mọi giới hạn đã dừng. Cô đã được báo.", true),
  name: async m => { try { name = (await api("name", { name: m.name })).name; err = ""; } catch (e) { err = e.message; } draw(); } };
chrome.runtime.onMessage.addListener((m, sender, reply) => { if (m?.to !== "monitor" || !Object.hasOwn(commands, m.cmd)) return; commands[m.cmd](m).then(() => reply({ ok: true }), e => reply({ error: e.message })); return true; });
// Đồng hồ chạy trong Worker để không bị Chrome làm chậm.
const clock = new Worker("clock.js"); clock.onmessage = tick; tick();
