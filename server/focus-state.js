// Trạng thái chế độ tập trung của một em. Hàm thuần: cùng đầu vào thì luôn ra cùng kết quả, nên nhận trùng hay nhận trễ đều không sao.
const CFG = { auto: false, tabs: true, newTabs: true, windows: true, room: true, sites: true, full: false, warn: true, remind: true, breaks: true, version: true, minutes: 240, grace: 10, maxWarn: 3, breakMin: 5, codeMin: 10 };
const LIM = { minutes: [15, 240], grace: [3, 300], maxWarn: [1, 10], breakMin: [1, 60], codeMin: [1, 60] };
const cleanCfg = (x, base) => { const o = { ...CFG, ...base }; for (const k in CFG) if (x && k in x) o[k] = typeof CFG[k] === "boolean" ? x[k] === true : Math.max(LIM[k][0], Math.min(LIM[k][1], Math.round(+x[k]) || CFG[k])); for (const k in o) if (!(k in CFG)) delete o[k]; return o; };

// ses: { focus: OFF|ON|PAUSED, breakUntil, endsAt } hoặc null; m: chỉnh riêng của em; consent: em đã đồng ý chế độ tập trung chưa
function want({ now, ses, m = {}, consent }) {
  if (!ses) return { state: "ENDED" };
  if (ses.endsAt && ses.endsAt <= now) return { state: "EXPIRED" };
  if (m.exitAt) return { state: "EMERGENCY_EXIT" };
  if (m.leftAt) return { state: "INACTIVE", left: true };
  const br = Math.max(m.breakUntil || 0, ses.breakUntil || 0); if (br > now) return { state: "BREAK", breakUntil: br };
  if ((m.mode || (ses.focus === "OFF" ? "OFF" : "ON")) === "OFF") return { state: "INACTIVE" };
  if (!consent) return { state: "WAITING_CONSENT" };
  return { state: ses.focus === "PAUSED" ? "PAUSED" : "ACTIVE" };
}
module.exports = { CFG, cleanCfg, want };
