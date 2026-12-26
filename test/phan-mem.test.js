// Trang tải phần mềm máy tính và công cụ phát hành. Không cần database.
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), os = require("os"), path = require("path"), http = require("http"), crypto = require("crypto"), { execFileSync } = require("child_process");
const { release, text, raw } = require("../scripts/phat-hanh-phan-mem.js"), mount = require("../server/phan-mem.js");
const pair = () => { const k = crypto.generateKeyPairSync("ed25519"); return { pem: k.privateKey.export({ format: "pem", type: "pkcs8" }), pub: raw(k.publicKey), key: k.publicKey }; };
// file giả có đúng những chỗ công cụ phát hành đọc: đầu file, số phiên bản, khóa công khai
const fake = (v, pub) => Buffer.concat([Buffer.from("MZ"), crypto.randomBytes(5000), Buffer.from("FileVersion\0\0" + v + "\0", "utf16le"), Buffer.from(pub), crypto.randomBytes(3000)]);
const dirOf = files => { const d = fs.mkdtempSync(path.join(os.tmpdir(), "pm-")); for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(d, n), b); return d; };
async function site(dir, run) {
  const h = mount(dir), s = http.createServer((q, r) => { if (!h(q, r, new URL(q.url, "http://x"))) { r.writeHead(404); r.end(); } }); await new Promise(r => s.listen(0, r));
  try { await run("http://127.0.0.1:" + s.address().port); } finally { s.closeAllConnections(); s.close(); }
}

test("ký đúng nội dung, đổi gì cũng hỏng chữ ký", () => {
  const k = pair(), r = release(fake("1.2.3", k.pub), k.pem, ["  Sửa   lỗi  ", "", "Nhanh hơn"]);
  assert.equal(r.version, "1.2.3"); assert.deepEqual(r.notes, ["Sửa lỗi", "Nhanh hơn"]);
  const ok = x => crypto.verify(null, text(x), k.key, Buffer.from(x.sig, "base64"));
  assert.ok(ok(r)); for (const x of [{ version: "9.9.9" }, { size: r.size + 1 }, { sha256: "0".repeat(64) }, { notes: ["khác"] }]) assert.ok(!ok({ ...r, ...x }));
});
test("không phát hành nhầm: file lạ, khóa lạ, bản không mới hơn", () => {
  const k = pair(), exe = fake("1.0.0", k.pub);
  assert.throws(() => release(Buffer.from("khong phai exe"), k.pem), /không phải/); assert.throws(() => release(exe, pair().pem), /không khớp/); assert.throws(() => release(fake("ban moi", k.pub), k.pem), /số phiên bản/);
  const d = dirOf({ "a.exe": exe, "k.txt": k.pem }), root = path.join(d, "r"); fs.mkdirSync(path.join(root, "scripts"), { recursive: true }); fs.mkdirSync(path.join(root, "server"));
  fs.copyFileSync(path.join(__dirname, "../scripts/phat-hanh-phan-mem.js"), path.join(root, "scripts/p.js")); fs.copyFileSync(path.join(__dirname, "../server/version.js"), path.join(root, "server/version.js"));
  const run = f => execFileSync("node", [path.join(root, "scripts/p.js"), f, path.join(d, "k.txt"), "Bản đầu"], { stdio: "pipe" });
  run(path.join(d, "a.exe")); assert.equal(JSON.parse(fs.readFileSync(path.join(root, "server/phan-mem.json"))).version, "1.0.0");
  fs.writeFileSync(path.join(d, "b.exe"), fake("0.9.0", k.pub)); assert.throws(() => run(path.join(d, "b.exe")), /không mới hơn/); fs.writeFileSync(path.join(d, "c.exe"), fake("1.10.0", k.pub)); run(path.join(d, "c.exe"));
  assert.throws(() => execFileSync("node", [path.join(root, "scripts/p.js"), "--tao-khoa", path.join(d, "k.txt")], { stdio: "pipe" }), /EEXIST/); // không ghi đè khóa đang dùng
});
test("trang tải, thông tin phiên bản và file cài", async () => {
  const k = pair(), exe = fake("1.2.3", k.pub), r = release(exe, k.pem, ["Bản đầu"]);
  await site(dirOf({ "phan-mem.exe": exe, "phan-mem.json": JSON.stringify(r) }), async at => {
    const i = await (await fetch(at + "/api/phan-mem")).json(); assert.deepEqual(i.windows, r);
    const f = await fetch(at + "/tai-phan-mem?v=1.2.3"); assert.equal(f.status, 200); assert.match(f.headers.get("content-disposition"), /attachment; filename="lop-hoc-meet\.exe"/); assert.equal(+f.headers.get("content-length"), exe.length); assert.ok(Buffer.from(await f.arrayBuffer()).equals(exe));
    const h = await fetch(at + "/tai-phan-mem", { method: "HEAD" }); assert.equal(+h.headers.get("content-length"), exe.length);
    const p = await fetch(at + "/phan-mem"); assert.match(p.headers.get("content-type"), /text\/html/); assert.match(await p.text(), /href="\/tai-phan-mem"/);
    assert.equal((await fetch(at + "/khac")).status, 404);
  });
});
test("file cài không khớp hoặc chưa có thì không phát", async () => {
  const k = pair(), exe = fake("1.2.3", k.pub), r = release(exe, k.pem), bad = Buffer.from(exe); bad[50] ^= 1;
  for (const files of [{ "phan-mem.exe": bad, "phan-mem.json": JSON.stringify(r) }, {}, { "phan-mem.exe": exe }]) await site(dirOf(files), async at => { assert.deepEqual(await (await fetch(at + "/api/phan-mem")).json(), { windows: null }); assert.equal((await fetch(at + "/tai-phan-mem")).status, 404); assert.equal((await fetch(at + "/phan-mem")).status, 200); });
});
test("bản đang nằm trong thư mục server tự khớp với nhau", t => {
  const d = path.join(__dirname, "../server"); if (!fs.existsSync(path.join(d, "phan-mem.json"))) return t.skip("chưa phát hành bản nào");
  const r = JSON.parse(fs.readFileSync(path.join(d, "phan-mem.json"))), exe = fs.readFileSync(path.join(d, "phan-mem.exe")), der = Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from(r.signer, "base64")]);
  assert.equal(exe.length, r.size); assert.equal(crypto.createHash("sha256").update(exe).digest("hex"), r.sha256); assert.ok(exe.includes(r.signer));
  assert.ok(crypto.verify(null, text(r), crypto.createPublicKey({ key: der, format: "der", type: "spki" }), Buffer.from(r.sig, "base64")));
});
