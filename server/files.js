// File tĩnh của phần bài thi: mã trang, thư viện hiện công thức (KaTeX), đọc PDF (pdf.js), mã QR, bộ quét ảnh đề. Có nén gzip và ETag nên lần sau mở gần như không tải lại.
const fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const TYPE = { js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", css: "text/css; charset=utf-8", html: "text/html; charset=utf-8", woff2: "font/woff2", wasm: "application/wasm", onnx: "application/octet-stream", json: "application/json; charset=utf-8", txt: "text/plain; charset=utf-8" }, cache = new Map();
const PAGE = { "/thi": "exam.html", "/thi-anh": "exam-photo.html" };
function load(f) {
  const st = fs.statSync(f), k = st.mtimeMs + ":" + st.size, o = cache.get(f); if (o && o.k === k) return o; const raw = fs.readFileSync(f), zip = /\.(js|mjs|css|html|wasm)$/.test(f) ? zlib.gzipSync(raw, { level: 9 }) : null;
  const n = { k, raw: zip ? null : raw, f, zip, tag: '"' + crypto.createHash("sha1").update(raw).digest("hex").slice(0, 16) + '"' }; cache.set(f, n); return n;
}
// Bộ quét ảnh đề nặng hơn 20 MB: đọc thẳng từ đĩa ra, không giữ trong RAM. Số trong đường dẫn là số bản, đổi mô hình thì tăng số nên trình duyệt được phép giữ lâu.
function big(req, res, f, ext) {
  const zip = fs.existsSync(f + ".gz") ? f + ".gz" : null, src = zip || f; let st; try { st = fs.statSync(src); } catch { res.writeHead(404); res.end(); return true; } const tag = `"${st.size.toString(36)}-${path.basename(path.dirname(f))}"`, h = { "Content-Type": TYPE[ext], ETag: tag, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", ...(zip ? { Vary: "Accept-Encoding" } : {}) };
  if (req.headers["if-none-match"] === tag) { res.writeHead(304, h); res.end(); return true; } const gz = zip && /\bgzip\b/.test(req.headers["accept-encoding"] || ""); res.writeHead(200, zip && !gz ? h : { ...h, ...(gz ? { "Content-Encoding": "gzip" } : {}), "Content-Length": st.size }); if (req.method === "HEAD") { res.end(); return true; }
  const r = fs.createReadStream(src), o = zip && !gz ? r.pipe(zlib.createGunzip()) : r; r.on("error", () => res.destroy()); res.on("close", () => r.destroy()); o.pipe(res); return true;
}
module.exports = (req, res, u) => {
  if (req.method !== "GET" && req.method !== "HEAD") return false; const p = u.pathname, q = /^\/lib\/quet\/(\d+\/[a-z0-9._-]+\.(js|mjs|wasm|onnx|json|txt))$/i.exec(p); if (q) return big(req, res, path.join(__dirname, "lib", "quet", q[1]), q[2]); const lib = /^\/lib\/((?:[a-z]+\/){0,2}[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:js|mjs|css|woff2|wasm))$/.exec(p), own = /^\/(exam-(?:ui|view|math|read|split|tex|pdf|old|gdi|quiz|tool|scan|scan-worker)\.js|exam(?:-ui)?\.css)$/.exec(p), file = PAGE[p] || lib && path.join("lib", lib[1]) || own && own[1]; if (!file) return false;
  let o; try { o = load(path.join(__dirname, file)); } catch { res.writeHead(404); res.end(); return true; } const ext = file.split(".").pop(), page = !!PAGE[p];
  const h = { "Content-Type": TYPE[ext], ETag: o.tag, "Cache-Control": lib ? "public, max-age=604800" : "no-cache", "X-Content-Type-Options": "nosniff", Vary: "Accept-Encoding", ...(page ? { "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer" } : {}) };
  if (req.headers["if-none-match"] === o.tag) { res.writeHead(304, h); res.end(); return true; } const gz = o.zip && /\bgzip\b/.test(req.headers["accept-encoding"] || ""), b = gz ? o.zip : o.raw || fs.readFileSync(o.f); res.writeHead(200, { ...h, ...(gz ? { "Content-Encoding": "gzip" } : {}), "Content-Length": b.length }); res.end(req.method === "HEAD" ? undefined : b); return true;
};
module.exports.pages = Object.keys(PAGE);
