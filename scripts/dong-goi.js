// Đóng gói thư mục extension/ thành server/tien-ich.zip và ghi phiên bản vào server/tien-ich.json (trang admin đọc file này). Chạy: npm run build
const fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto");
const root = path.join(__dirname, ".."), dir = path.join(root, "extension"); // các file nằm ngay ở gốc file zip: em kéo thả cả file vào trang tiện ích là cài được, có thư mục bọc ngoài thì trình duyệt không nhận
// Mã nhận dạng tính từ "key" trong manifest nên giống nhau trên mọi máy. Nhờ vậy thả gói mới vào là thay gói cũ, dữ liệu của em còn nguyên.
const idOf = key => key && [...crypto.createHash("sha256").update(Buffer.from(key, "base64")).digest("hex").slice(0, 32)].map(c => String.fromCharCode(97 + parseInt(c, 16))).join("");
const TABLE = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1).flatMap(f => f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]);
function build(from = dir) { // from: đóng gói thư mục khác, dùng cho bài thử nâng bản
  const parts = [], central = []; let at = 0;
  for (const f of walk(from)) {
    const name = Buffer.from(path.relative(from, f).split(path.sep).join("/")), raw = fs.readFileSync(f), z = zlib.deflateRawSync(raw, { level: 9 });
    // Ngày cố định: cùng nội dung thì ra đúng cùng một file zip, dễ so sánh.
    const head = Buffer.alloc(30); head.writeUInt32LE(0x04034b50, 0); head.writeUInt16LE(20, 4); head.writeUInt16LE(0x800, 6); head.writeUInt16LE(8, 8); head.writeUInt16LE(0, 10); head.writeUInt16LE(0x5b99, 12); head.writeUInt32LE(crc(raw), 14); head.writeUInt32LE(z.length, 18); head.writeUInt32LE(raw.length, 22); head.writeUInt16LE(name.length, 26);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); head.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42);
    parts.push(head, name, z); central.push(c, name); at += 30 + name.length + z.length;
  }
  const cd = Buffer.concat(central), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(at, 16);
  const zip = Buffer.concat([...parts, cd, end]), m = JSON.parse(fs.readFileSync(path.join(from, "manifest.json"), "utf8"));
  return { zip, info: { version: m.version, id: idOf(m.key), sha256: crypto.createHash("sha256").update(zip).digest("hex"), size: zip.length } };
}
module.exports = build;
if (require.main === module) { const { zip, info } = build(); fs.writeFileSync(path.join(root, "server/tien-ich.zip"), zip); fs.writeFileSync(path.join(root, "server/tien-ich.json"), JSON.stringify(info, null, 2) + "\n"); console.log(`Đã đóng gói bản ${info.version}: ${(info.size / 1024).toFixed(1)} KB, sha256 ${info.sha256.slice(0, 16)}…`); }
