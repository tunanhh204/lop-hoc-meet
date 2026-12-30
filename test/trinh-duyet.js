// Tìm Chrome và Playwright trên máy thử. Muốn chỉ chỗ khác: đặt CHROME= và PLAYWRIGHT=
const fs = require("node:fs"), path = require("node:path"), co = l => l.find(p => p && fs.existsSync(p)), nm = n => path.join(__dirname, "../node_modules", n);
const CHROME = process.env.CHROME || co(["/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium"]); if (!CHROME) throw new Error("Không thấy Chrome. Đặt CHROME=đường dẫn tới Chrome");
const PW = process.env.PLAYWRIGHT || co([nm("playwright-core"), nm("playwright"), "/opt/npm-tools/node_modules/playwright"]); if (!PW) throw new Error("Không thấy Playwright. Chạy: npm i --no-save playwright-core");
module.exports = { chromium: require(PW).chromium, CHROME };
