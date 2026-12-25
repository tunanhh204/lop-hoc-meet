const $ = i => document.getElementById(i), app = $("app"); fail = m => { $("err").textContent = m; if (m) $("said").textContent = ""; }; const say = m => { $("said").textContent = m; };
const card = (...x) => { const c = el("div", "card"); c.append(...x.filter(Boolean)); return c; }, tab = u => { chrome.tabs.create({ url: u }); window.close(); }, put = (...x) => app.replaceChildren(...x.filter(Boolean));
const VS = { UP_TO_DATE: ["ok", "ok", "Đang dùng bản mới nhất"], UPDATE_AVAILABLE: ["warn", "warn", "Có phiên bản mới"], UPDATE_REQUIRED: ["bad", "warn", "Cần cập nhật trước buổi học sau"], VERSION_MISMATCH: ["bad", "warn", "Phiên bản không đúng bản cô yêu cầu"], INVALID_EXTENSION_ID: ["bad", "bad", "Tiện ích không đúng bản chính thức"], UNKNOWN_VERSION: ["warn", "warn", "Chưa xác định được phiên bản"] };
$("ver").textContent = "Phiên bản " + VERSION;

// ---- Đang học ----
function inClass(ui) {
  const f = ui.focus || {}, on = f.state === "ACTIVE", rest = f.state === "BREAK";
  const top = card(state(rest ? "vio" : ui.off ? "bad" : "ok", rest ? "rest" : ui.off ? "bad" : "ok", rest ? "Giờ nghỉ" : ui.off ? "Đang mất kết nối" : ui.phase === "wait" ? ui.title : "Đang trong buổi học", ui.info),
    f.state && kv("Chế độ tập trung", { ACTIVE: "Đang bật", PAUSED: "Cô tạm dừng", BREAK: "Tạm nghỉ", WAITING_CONSENT: "Chờ em đồng ý", INACTIVE: "Không bật", OFFLINE: "Tự gỡ vì mất kết nối", EXPIRED: "Đã hết giờ" }[f.state] || "Không bật"), f.until && kv(rest ? "Nghỉ còn" : "Thời gian còn lại", remain(rest ? f.breakUntil : f.until)), on && f.limits.length && kv("Giới hạn", f.limits.join(", ")));
  if (f.state === "WAITING_CONSENT") top.append(row(btn("Đồng ý tập trung", "go", async () => { await ctl("consent", { ok: true }); await main(); }), f.asked === "refused" ? null : btn("Không", "", async () => { await ctl("consent", { ok: false }); await main(); })));
  if (ui.phase === "share") top.append(btn("Chia sẻ màn hình", "go", async () => { await ctl("share"); window.close(); }));
  const sites = f.sites && f.sites.length ? card(el("h2", "", "Trang cô cho phép"), row(...f.sites.map((s, i) => btn(s.l + (s.x ? " · " + remain(s.x) : ""), "", async () => { await ctl("open", { i }); window.close(); })))) : null;
  const ask = f.req && f.req.status === "PENDING" ? card(state("warn", "wait", f.req.kind === "break" ? "Đang chờ cô cho nghỉ" : "Đang chờ cô cho rời lớp"), btn("Huỷ yêu cầu", "", async () => { await ctl("cancel"); await main(); })) : ui.phase === "wait" || rest ? null : row(f.breaks && btn("Xin nghỉ", "", async () => form("break", f)), btn("Xin rời lớp", "", async () => form("leave", f)));
  put(top, sites, ask, row(btn("Trợ giúp", "lnk", async () => tab(DEFAULT_SERVER + "/cai-dat#tro-giup")), btn("Quản lý đồng ý", "lnk", consents), btn("Thoát khẩn cấp", "lnk", async () => exit())));
}
function form(kind, f) {
  const why = select("Lý do", REASONS.map(r => [r, r])), min = kind === "break" ? select("Số phút", [...new Set([5, 10, 15, f.breakMin || 5])].sort((a, b) => a - b).map(n => [n, n + " phút"])) : null; if (min) min.value = f.breakMin || 5;
  put(card(el("h2", "", kind === "break" ? "Xin nghỉ giải lao" : "Xin rời lớp"), why, min, row(btn("Gửi cô", "go", async () => { await ctl("request", { kind, reason: why.value, minutes: min ? +min.value : undefined }); await main(); say("Đã gửi cô, em đợi cô trả lời nhé."); }), btn("Quay lại", "", main))));
}
function exit() { const why = select("Lý do", [["", "Chọn lý do (không bắt buộc)"], ...REASONS.map(r => [r, r])]); put(card(el("h2", "", "Thoát khẩn cấp?"), el("p", "", "Giám sát và mọi giới hạn dừng ngay. Cô sẽ được báo là em đã thoát."), why, row(btn("Thoát ngay", "go", async () => { await ctl("exit", { reason: why.value }); window.close(); }), btn("Ở lại lớp", "", main)))); }

// ---- Không trong buổi học ----
async function idle(s, ui) {
  const { ended, ver } = await chrome.storage.local.get(["ended", "ver"]), over = ended && Date.now() - ended.at < 432e5, known = ver && ver.v === VERSION ? ver : null, self = await chrome.management.getSelf(), V = known && VS[known.status];
  const back = ui && ui.final && ui.again ? card(state("mut", "wait", ui.title, ui.info), btn("Quay lại lớp", "go", async () => { await ctl("start"); window.close(); })) : null;
  put(back || card(over ? state("ok", "ok", "Buổi học đã kết thúc.", "Em có thể sử dụng trình duyệt bình thường.") : state(s ? "ok" : "warn", s ? "ok" : "warn", s ? "Sẵn sàng vào lớp" : "Em mở link lớp cô gửi để bắt đầu", s ? "Ngoài giờ học tiện ích không ghi nhận và không giới hạn gì." : "Em không cần nhập gì ở đây."), over && el("p", "mut", "Chế độ tập trung đã tắt, giám sát đã dừng, tiện ích đang chờ buổi sau.")),
    card(V ? state(...V, known.status === "UP_TO_DATE" ? "" : `Bản mới nhất: ${known.latest || known.need}`) : state("mut", "wait", "Chưa kiểm tra phiên bản"), self.installType === "admin" && kv("Quản trị", self.mayDisable ? "Tổ chức cài, em gỡ được" : "Tổ chức yêu cầu cài"), row(btn("Kiểm tra cập nhật", "", update), btn("Hướng dẫn", "", async () => tab(DEFAULT_SERVER + "/cai-dat")))),
    row(btn("Trợ giúp", "lnk", async () => tab(DEFAULT_SERVER + "/cai-dat#tro-giup")), s && btn("Quản lý đồng ý", "lnk", consents), btn("Yêu cầu gỡ tiện ích", "lnk", async () => tab("uninstall.html"))));
}
async function update() {
  say("Đang kiểm tra…"); const { ver, info } = await ctl("check"); say(""); const V = VS[ver.status] || VS.UNKNOWN_VERSION; if (ver.status === "UP_TO_DATE") { await main(); return say(ver.newer ? "Bản trên máy em mới hơn bản đang phát." : "Em đang dùng bản mới nhất."); }
  const notes = ver.notes && ver.notes.length ? el("ul") : null; if (notes) for (const n of ver.notes) notes.append(el("li", "", n));
  put(card(state(...V), kv("Phiên bản hiện tại", VERSION), kv("Phiên bản mới nhất", ver.latest || "chưa rõ"), notes, row(...(info.it === "development" ? [btn("Tải và xem cách cập nhật", "go", async () => tab(DEFAULT_SERVER + "/cai-dat#cap-nhat")), btn("Đã chép đè, nạp lại", "", async () => { await ctl("reload"); window.close(); })] : [btn("Cập nhật ngay", "go", async () => { const r = await ctl("pull"); say(r.text || ""); })])), btn("Quay lại", "lnk", main)));
}
// ---- Đồng ý: xem và rút lại từng mục ----
async function consents() {
  const s = await api("state"), L = { study: ["Giám sát trạng thái học", "Rút mục này là dừng tất cả."], capture: ["Chụp màn hình khi rời Meet", "Ảnh đang lưu bị xoá ngay."], focus: ["Chế độ tập trung", "Mọi giới hạn được gỡ ngay."] };
  put(...Object.entries(L).map(([p, [t, w]]) => { const yes = s.allowed[p]; return card(state(yes ? "ok" : "mut", yes ? "ok" : "bad", t, yes ? "Em đang đồng ý" : s.withdrawn[p] ? "Em đã rút lại" : s.stale ? "Cần xác nhận lại ở link lớp" : "Em không đồng ý"), yes && btn("Rút lại", "", async () => put(card(el("h2", "", `Rút lại “${t}”?`), el("p", "", w + " Cô sẽ thấy em đã rút lại."), row(btn("Rút lại", "go", async () => { await api("withdraw", { purposes: [p] }); await main(); say("Đã rút lại. Có hiệu lực ngay."); }), btn("Giữ nguyên", "", consents))))), p === "focus" && !yes && s.allowed.study && btn("Đồng ý lại", "", async () => { await ctl("consent", { ok: true }); await consents(); })); }), btn("Quay lại", "lnk", main));
}
async function main() {
  const { ui } = await control("ui").catch(() => ({})); if (ui && !ui.final) { $("who").textContent = ui.name || "Lớp học Meet"; return inClass(ui); }
  let s = null; if (await getToken()) try { const r = await api("state"); $("who").textContent = r.name || "Lớp học Meet"; if (r.ready) s = r; } catch (e) { if (e.status !== 401) fail(e.message); } await idle(s, ui);
}
main();
