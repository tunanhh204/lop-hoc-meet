// Phát hành một bản phần mềm cho máy tính: ký, chép vào server/phan-mem.exe và ghi server/phan-mem.json.
// Deploy xong là trang /phan-mem phát bản này, các máy đã cài tự báo có bản mới.
//
//   node scripts/phat-hanh-phan-mem.js --tao-khoa <file khóa>          làm một lần: tạo khóa ký, in khóa công khai để ghi vào phần mềm
//   node scripts/phat-hanh-phan-mem.js <file.exe> <file khóa> "Có gì mới" ["Dòng nữa"]
//
// File khóa là bí mật: không đưa lên GitHub, không đưa lên máy chủ, không gửi cho ai. Mất nó thì các máy đã cài không nhận bản cập nhật nữa.
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const raw = k => k.export({ format: "der", type: "spki" }).subarray(-32).toString("base64"); // 32 byte cuối là khóa công khai Ed25519
// Nội dung được ký, phải viết y hệt desktop/core/update.go
const text = r => Buffer.from(`lop-hoc-meet cap-nhat 1\nwindows\n${r.version}\n${r.size}\n${r.sha256}\n${r.notes.join("\n")}\n`);

// Đọc số phiên bản và khóa công khai ghi trong chính file .exe, để không bao giờ phát hành nhầm.
function inside(exe) {
  const mark = Buffer.from("FileVersion\0", "utf16le"), at = exe.indexOf(mark); if (exe.toString("latin1", 0, 2) !== "MZ" || at < 0) throw new Error("Đây không phải file phần mềm của mình");
  let i = at + mark.length; while (exe.readUInt16LE(i) === 0) i += 2; let v = ""; for (let c; (c = exe.readUInt16LE(i)) !== 0; i += 2) v += String.fromCharCode(c);
  if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error("Không đọc được số phiên bản trong file"); return v;
}

function release(exe, pem, notes = []) {
  const key = crypto.createPrivateKey(pem), pub = raw(crypto.createPublicKey(key)), version = inside(exe);
  if (!exe.includes(pub)) throw new Error("Khóa này không khớp với khóa công khai trong phần mềm, các máy đã cài sẽ không nhận");
  notes = notes.map(s => String(s).replace(/\s+/g, " ").trim().slice(0, 160)).filter(Boolean).slice(0, 6);
  const r = { version, size: exe.length, sha256: crypto.createHash("sha256").update(exe).digest("hex"), notes };
  return { ...r, sig: crypto.sign(null, text(r), key).toString("base64"), signer: pub, date: new Date().toISOString().slice(0, 10) };
}
module.exports = { release, text, raw, inside };

if (require.main === module) {
  const [a, b, ...notes] = process.argv.slice(2), out = path.join(__dirname, "../server");
  if (a === "--tao-khoa" && b) {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
    fs.writeFileSync(b, privateKey.export({ format: "pem", type: "pkcs8" }), { mode: 0o600, flag: "wx" }); // đã có file thì dừng, không ghi đè
    console.log("Khóa công khai, ghi vào desktop/windows/ban.go:\n" + raw(publicKey));
  } else if (a && b) {
    const exe = fs.readFileSync(a), r = release(exe, fs.readFileSync(b), notes);
    let old = null; try { old = JSON.parse(fs.readFileSync(path.join(out, "phan-mem.json"), "utf8")); } catch {}
    if (old && require("../server/version").cmp(r.version, old.version) <= 0 && r.sha256 !== old.sha256) throw new Error(`Bản ${r.version} không mới hơn bản đang phát hành (${old.version}). Tăng số phiên bản trong desktop/windows/ban.go rồi dựng lại`);
    fs.writeFileSync(path.join(out, "phan-mem.exe"), exe); fs.writeFileSync(path.join(out, "phan-mem.json"), JSON.stringify(r, null, 2) + "\n");
    console.log(`Đã phát hành bản ${r.version}, ${(r.size / 1048576).toFixed(1)} MB, sha256 ${r.sha256.slice(0, 16)}…`);
  } else { console.log("Xem cách dùng ở đầu file scripts/phat-hanh-phan-mem.js"); process.exitCode = 1; }
}
