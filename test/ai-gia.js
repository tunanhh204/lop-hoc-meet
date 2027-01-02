// Máy chủ AI giả, thay cho Cloudflare khi thử. Ghi lại mọi lần hỏi và trả lời theo kịch bản của bài thử, không ảnh nào đi ra ngoài.
// g.tra = (m, lần) => "chữ trả lời" | { s: mã HTTP, code: mã lỗi, msg }     m: { viec: "doc" (chép cả bài) | "kq" (đọc riêng các kết quả) | "so" (so với đáp án), hoi: toàn bộ chữ gửi đi, anh: [ảnh], model, goi: gói tin gốc }
const http = require("node:http");
module.exports = () => new Promise(ok => {
  const g = { log: [], tra: () => "KHÔNG CÓ CHỮ" }, srv = http.createServer((req, res) => {
    const l = []; req.on("data", d => l.push(d)); req.on("end", async () => {
      const goi = JSON.parse(Buffer.concat(l).toString("utf8")), phan = goi.messages.flatMap(x => Array.isArray(x.content) ? x.content : [{ type: "text", text: x.content }]), anh = phan.filter(x => x.type === "image_url").map(x => x.image_url.url), m = { viec: !anh.length ? "so" : /nhãn chữ cái in màu đỏ/.test(phan[0].text) ? "kq" : "doc", hoi: phan.filter(x => x.type === "text").map(x => x.text).join("\n"), anh, model: goi.model, goi, url: req.url, khoa: req.headers.authorization };
      g.log.push(m); const r = await g.tra(m, g.log.length), loi = r && typeof r === "object"; res.writeHead(loi ? r.s : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(loi ? { success: false, result: {}, messages: [], errors: [{ code: r.code, message: r.msg || "AiError: thử" }] } : { id: "x", object: "chat.completion", model: goi.model, choices: [{ index: 0, message: { role: "assistant", content: r }, finish_reason: "stop" }], usage: { prompt_tokens: 2000, completion_tokens: 300, total_tokens: 2300 } }));
    });
  });
  srv.listen(0, "127.0.0.1", () => ok(Object.assign(g, { env: { CLOUDFLARE_ACCOUNT_ID: "0123456789abcdef".repeat(2), CLOUDFLARE_API_TOKEN: "khoa-gia-chi-de-thu-nghiem", AI_TEST_URL: "http://127.0.0.1:" + srv.address().port }, end: () => new Promise(r => { srv.closeAllConnections(); srv.close(r); }) })));
});
