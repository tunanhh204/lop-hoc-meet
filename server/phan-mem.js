// Phần mềm cho máy tính: trang tải, file cài và thông tin phiên bản để phần mềm trong máy tự báo có bản mới.
// Bản đang phát hành nằm ở phan-mem.exe và phan-mem.json, do scripts/phat-hanh-phan-mem.js tạo ra.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
module.exports = (dir = __dirname) => {
  const exe = path.join(dir, "phan-mem.exe"); let now = null;
  try {
    const i = JSON.parse(fs.readFileSync(path.join(dir, "phan-mem.json"), "utf8")), b = fs.readFileSync(exe);
    if (b.length !== i.size || crypto.createHash("sha256").update(b).digest("hex") !== i.sha256) throw new Error("file cài không khớp với phan-mem.json"); // thà không phát còn hơn phát nhầm
    now = i;
  } catch (e) { if (e.code !== "ENOENT") console.error("Phần mềm máy tính:", e.message); }
  const json = (res, code, o) => { res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }); res.end(JSON.stringify(o)); };
  // Trả về true nếu đường dẫn này do đây lo.
  return (req, res, u) => {
    if (u.pathname === "/phan-mem") { res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache", "X-Frame-Options": "DENY", "X-Content-Type-Options": "nosniff" }); res.end(req.method === "HEAD" ? undefined : fs.readFileSync(path.join(__dirname, "phan-mem.html"))); return true; }
    if (u.pathname === "/api/phan-mem") { json(res, 200, { windows: now }); return true; }
    if (u.pathname !== "/tai-phan-mem") return false;
    if (!now) { json(res, 404, { error: "Chưa có bản cài nào" }); return true; }
    res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Length": now.size, "Content-Disposition": "attachment; filename=\"lop-hoc-meet.exe\"", "Cache-Control": "no-cache", ETag: `"${now.sha256.slice(0, 32)}"`, "X-Content-Type-Options": "nosniff" });
    if (req.method === "HEAD") res.end(); else fs.createReadStream(exe).on("error", () => res.destroy()).pipe(res);
    return true;
  };
};
