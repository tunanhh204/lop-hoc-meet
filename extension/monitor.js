// Giữ luồng chia sẻ, đếm thời gian rời Meet, xin giấy phép rồi mới chụp.
const $ = i => document.getElementById(i), code = new URLSearchParams(location.search).get("c");
let cfg = null, stream = null, meet = "visible", awayFrom = 0, nextShot = 0, lastHb = 0, lastOk = Date.now(), hbBusy = false, shooting = false, done = false, name = "";
const again = 300; // vẫn chưa quay lại thì 5 phút sau mới chụp thêm
const sharing = () => !!stream && stream.getVideoTracks()[0]?.readyState === "live";
function dropStream() { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; $("v").srcObject = null; }
const note = (t, m) => chrome.notifications.create({ type: "basic", iconUrl: "icon.png", title: t, message: m });

async function look() {
  const mine = (await meetTabs()).filter(t => MEET.exec(t.url)[1] === code); if (!mine.length) return "closed";
  let best = "hidden";
  for (const t of mine) { const w = await chrome.windows.get(t.windowId); if (!t.active || w.state === "minimized") continue; if (w.focused || document.hasFocus()) return "visible"; best = "unfocused"; }
  return best;
}
const awaySec = () => awayFrom ? Math.floor((Date.now() - awayFrom) / 1000) : 0;
const limit = () => cfg.away * (meet === "unfocused" ? 2 : 1);
const canShoot = () => !done && cfg && cfg.capture && !cfg.paused && sharing() && Date.now() - lastOk < 30000;

function draw() {
  $("title").textContent = done || !cfg ? $("title").textContent : "Đang được giám sát" + (name ? " · " + name : "");
  if (!cfg || done) return;
  $("info").textContent = !cfg.capture ? "Cô biết khi em rời Meet. Màn hình của em không bị chụp." : cfg.paused ? "Cô đang tạm ngưng chụp." : sharing() ? `Rời Meet quá ${cfg.away} giây thì màn hình sẽ được chụp gửi cô.` : "Em hãy chia sẻ toàn màn hình để bắt đầu buổi học nhé.";
  $("share").hidden = !cfg.capture || sharing();
}
function finish(title, info) { done = true; dropStream(); clock.terminate(); badge("", title); $("title").textContent = title; $("info").textContent = info; $("share").hidden = true; $("stop").textContent = "Đóng"; $("stop").onclick = () => window.close(); }

async function beat(stopped) {
  if (hbBusy && !stopped) return; hbBusy = true; lastHb = Date.now();
  try {
    const d = await api("hb", { code, meet, away: awaySec(), sharing: sharing(), stopped: !!stopped });
    if (done) return; lastOk = Date.now(); $("err").textContent = "";
    if (!d.session) {
      if (cfg) return finish("Buổi học đã kết thúc", "Tiện ích đã dừng.");
      $("title").textContent = "Đang chờ cô bắt đầu buổi học"; // chưa ghi nhận gì, tự chạy khi cô bấm Bắt đầu buổi
      $("info").textContent = `Phòng ${code}. Chưa ghi nhận gì. Em cứ để cửa sổ này mở, khi cô bắt đầu thì bảng tự chuyển.`; return;
    }
    name = d.name; $("nameF").hidden = !!name;
    if (d.pending) { $("title").textContent = "Đang chờ cô duyệt"; $("info").textContent = "Chưa ghi nhận gì. Em cứ học bình thường và để cửa sổ này mở."; return; }
    cfg = d; if (!d.capture) dropStream();              // quyền chụp mất thì ngắt luồng ngay
    if (d.reminder) { note("Cô nhắc em 💌", d.reminder); $("err").textContent = "Cô nhắc: " + d.reminder; }
  } catch (e) {
    if (done) return;
    if (e.stop || e.status === 401 || e.status === 403) return finish("Đã dừng giám sát", e.message);
    $("err").textContent = "Đang mất kết nối. Không chụp và không gửi gì.";
    if (Date.now() - lastOk > 180000) finish("Mất kết nối quá lâu", "Đã dừng chia sẻ. Em mở lại từ biểu tượng tiện ích.");
  } finally { hbBusy = false; draw(); }
}

async function shoot() {
  shooting = true; const away = awaySec();
  try {
    await beat();                                        // báo trạng thái mới nhất trước khi xin phép
    if (!canShoot()) return;
    const { permit } = await api("permit", { code });    // máy chủ kiểm tra đủ điều kiện
    if (!canShoot() || meet === "visible" || meet === "closed") return;
    const v = $("v"), c = document.createElement("canvas"), k = Math.min(1, 1280 / v.videoWidth);
    if (!v.videoWidth) return;
    c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    const img = c.toDataURL("image/jpeg", .6);
    await api("shot", { permit, img, away });            // máy chủ kiểm tra lại lần nữa khi nhận
    const msg = `Màn hình của em đã được chụp lúc ${new Date().toLocaleTimeString("vi-VN")} vì em rời Meet ${away} giây.`;
    note("Đã chụp màn hình", msg); const p = document.createElement("div"), i = new Image(); p.className = "card"; p.textContent = msg; i.src = img; i.style.width = "100%"; p.append(i); $("last").replaceChildren(p);
  } catch {} finally { shooting = false; }
}

async function tick() {
  if (done) return;
  const now = await look().catch(() => meet);
  if (now === "hidden" || now === "unfocused") { if (!awayFrom) { awayFrom = Date.now(); nextShot = 0; } } else awayFrom = 0;
  meet = now;
  if (Date.now() - lastHb > 5000) beat();
  if (!cfg) return;
  const a = awaySec(), left = (nextShot || limit()) - a;
  if (awayFrom && canShoot() && !shooting) {
    if (left <= 0) { nextShot = a + again; shoot(); }
    badge(left > 0 && left <= 10 ? String(left) : "REC", left > 0 && left <= 10 ? `Chụp màn hình sau ${left} giây nếu em chưa quay lại Meet` : "Đang được giám sát trong giờ học Meet");
  } else badge(cfg.capture ? "REC" : "ON", "Đang được giám sát trong giờ học Meet");
}
$("share").onclick = async () => {
  $("err").textContent = "";
  let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: "monitor", frameRate: 2 }, audio: false }); } catch { return $("err").textContent = "Em chưa bấm Chia sẻ. Thử lại nhé."; }
  const t = s.getVideoTracks()[0];
  if (t.getSettings().displaySurface !== "monitor") { t.stop(); return $("err").textContent = "Em đang chia sẻ một cửa sổ hoặc tab. Hãy chọn lại “Toàn bộ màn hình”."; }
  if (done || !cfg?.capture) return t.stop();
  stream = s; t.onended = () => { dropStream(); draw(); beat(); }; $("v").srcObject = s; await $("v").play(); draw(); beat();
};
$("nameF").onsubmit = async e => { e.preventDefault(); try { name = (await api("name", { name: $("name").value })).name; $("nameF").hidden = true; $("err").textContent = ""; draw(); } catch (x) { $("err").textContent = x.message; } };
$("stop").onclick = async () => {
  dropStream(); const ses = cfg?.session; if (ses) await chrome.storage.session.set({ stopped: ses });
  const p = beat(true); finish("Em đã dừng", "Cô thấy em đã dừng. Không ghi nhận thêm gì."); await p;
};
// Đồng hồ chạy trong Worker để không bị Chrome làm chậm khi cửa sổ thu nhỏ.
const clock = new Worker("clock.js"); clock.onmessage = tick;
addEventListener("pagehide", () => badge("", "Lớp học Meet"));
(async () => { try { name = (await api("state")).name; } catch {} tick(); })();
