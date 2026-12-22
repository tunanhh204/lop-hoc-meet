// Chép ảnh đại diện Google về máy chủ (chỉ từ kho ảnh của Google) để trang của cô không phải tải từ nơi khác.
module.exports = async (pic, size = 192) => {
  try {
    const u = new URL(String(pic).slice(0, 2000).replace(/=[\w-]*$/, "") + "=s" + size + "-c"); if (u.protocol !== "https:" || u.port || !u.hostname.endsWith(".googleusercontent.com")) return null;
    const r = await fetch(u, { signal: AbortSignal.timeout(4000), redirect: "error" }), t = (r.headers.get("content-type") || "").split(";")[0]; if (!r.ok || !/^image\/(jpeg|png|webp)$/.test(t)) return null;
    const b = Buffer.from(await r.arrayBuffer()); return b.length && b.length <= 150000 ? `data:${t};base64,${b.toString("base64")}` : null;
  } catch { return null; }
};
