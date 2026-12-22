// Nạp trước server.js khi thử: giả máy chủ của Google. "code" chính là thông tin tài khoản dạng JSON base64url.
const real = globalThis.fetch;
globalThis.fetch = async (u, o) => {
  u = String(u);
  if (u === "https://oauth2.googleapis.com/token") { const b = new URLSearchParams(o.body); if (b.get("client_secret") !== "bi-mat-gg" || b.get("code") === "hong") return new Response("{}", { status: 400 });
    const c = { iss: "https://accounts.google.com", aud: b.get("client_id"), exp: Date.now() / 1000 + 3600, email_verified: true, ...JSON.parse(Buffer.from(b.get("code"), "base64url")) }; return Response.json({ id_token: "x." + Buffer.from(JSON.stringify(c)).toString("base64url") + ".x" }); }
  if (new URL(u).hostname === "lh3.googleusercontent.com") return new Response(require("fs").readFileSync(require("path").join(__dirname, "../server/nen.webp")).subarray(0, u.includes("that") ? undefined : 100), { headers: { "Content-Type": "image/webp" } });
  if (u.includes("kho-anh-la")) { console.error("ĐÃ TẢI ẢNH LẠ"); process.exit(9); }
  return real(u, o);
};
