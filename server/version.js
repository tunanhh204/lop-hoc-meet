// So sánh và đánh giá phiên bản tiện ích. Hàm thuần, không đụng database, dùng chung cho mọi nơi trên máy chủ.
const valid = v => typeof v === "string" && /^\d{1,5}(\.\d{1,5}){0,3}$/.test(v);
// So từng thành phần số: 1.10.0 > 1.9.0, 2.0.0 > 1.9.9, 1.2 = 1.2.0
const cmp = (a, b) => { const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number); for (let i = 0; i < 4; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; } return 0; };

// ext: { id, version, installType } do chính tiện ích gửi. p: chính sách đang áp dụng, null nếu admin chưa công bố bản nào.
// ID và số phiên bản chỉ để tính tương thích, KHÔNG phải bằng chứng tiện ích còn nguyên vẹn (máy khách tự khai).
function check(ext, p) {
  const base = p ? { latest: p.version, minimum: p.minimum_version || null, required: p.required_version || null, notes: p.notes || [], updateUrl: p.update_url || "/cai-dat", releasedOn: p.released_on || null } : { latest: null, minimum: null, required: null, notes: [], updateUrl: "/cai-dat", releasedOn: null };
  const out = (status, block, x) => ({ status, block: !!block, current: ext && valid(ext.version) ? ext.version : null, ...base, ...x });
  if (!ext) return out("NOT_DETECTED", true);
  if (!valid(ext.version)) return out("UNKNOWN_VERSION", !!(p && (p.minimum_version || p.force_update || p.exact_required)));
  if (!p) return out("UP_TO_DATE", false);
  // Bản cài kiểu Load unpacked có ID khác nhau trên từng máy, nên chỉ đối chiếu ID với bản cài từ cửa hàng hoặc do quản trị cài.
  if (p.extension_id && ext.id !== p.extension_id && ext.installType !== "development") return out("INVALID_EXTENSION_ID", true);
  if (p.exact_required && p.required_version && cmp(ext.version, p.required_version)) return out("VERSION_MISMATCH", true);
  if (p.minimum_version && cmp(ext.version, p.minimum_version) < 0) return out("UPDATE_REQUIRED", true);
  const d = cmp(ext.version, p.version);
  if (d < 0) return out(p.force_update ? "UPDATE_REQUIRED" : "UPDATE_AVAILABLE", p.force_update);
  return out("UP_TO_DATE", false, d > 0 ? { newer: true } : {});
}
module.exports = { valid, cmp, check };
