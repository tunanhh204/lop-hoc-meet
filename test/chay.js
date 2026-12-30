// Chạy từng file thử trên một database mới tinh, để bài này không dẫm lên dữ liệu của bài kia.
// Dùng: TEST_DATABASE_URL=postgres://... node test/chay.js auth consent       Chỉ tạo và xoá các database tên thu_*, không đụng database ghi trong địa chỉ.
const { spawnSync } = require("node:child_process"), path = require("node:path"), { Client } = require("pg");
const DB = process.env.TEST_DATABASE_URL, kq = []; if (!DB) { console.error("Thiếu TEST_DATABASE_URL. Cách tạo database để thử: docs/INSTALLATION.md, mục 3."); process.exit(1); }
const sql = async (...q) => { const c = new Client({ connectionString: DB }); await c.connect(); try { for (const s of q) await c.query(s); } finally { await c.end(); } };
(async () => {
  for (const f of process.argv.slice(2)) {
    const db = "thu_" + f.replace(/\W/g, "_"), u = new URL(DB), xoa = `DROP DATABASE IF EXISTS ${db} WITH (FORCE)`; u.pathname = "/" + db; await sql(xoa, `CREATE DATABASE ${db}`); console.log("\n== " + f);
    const r = spawnSync(process.execPath, ["--test", "--test-concurrency=1", path.join(__dirname, f + ".test.js")], { stdio: "inherit", env: { ...process.env, TEST_DATABASE_URL: u.href } }); kq.push([f, r.status === 0]); await sql(xoa);
  }
  console.log(); for (const [f, ok] of kq) console.log((ok ? "đạt   " : "HỎNG  ") + f); process.exit(kq.every(x => x[1]) ? 0 : 1);
})().catch(e => { console.error("Không dùng được database để thử: " + (e.message || e.code)); process.exit(1); });
