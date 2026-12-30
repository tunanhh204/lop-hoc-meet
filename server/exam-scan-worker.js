// Thợ đọc ảnh đề: chạy riêng khỏi trang nên trang của cô không bị đơ. Ba mô hình nhỏ chạy ngay trên máy, ảnh không gửi đi đâu.
//   tach: chỗ nào là chữ, công thức, hình, đường kẻ     chu: đọc một dòng chữ Việt     ct1 + ct2: đọc một công thức ra LaTeX
/* global ort */
const DIR = "/lib/quet/1/", KEEP = "quet-de-1"; // đổi mô hình thì đổi số này để trình duyệt tải lại
// Bộ tính toán xin giữ chỗ tới 4 GB, iPhone không cho nhiều thế. Trang to nhất chỉ dùng chừng 500 MB nên xin 1 GB, bị từ chối thì xin 512 MB
{ const Mem = WebAssembly.Memory; WebAssembly.Memory = function (o) { const max = Math.min(o.maximum || 65536, 16384); try { return new Mem({ ...o, maximum: max }); } catch { return new Mem({ ...o, maximum: Math.min(max, 8192) }); } }; WebAssembly.Memory.prototype = Mem.prototype; }
importScripts(DIR + "ort.wasm.min.js"); ort.env.wasm.wasmPaths = DIR; ort.env.wasm.numThreads = 1; ort.env.logLevel = "error";

// Tải một lần rồi cất trong trình duyệt. tell(số byte vừa về) để trang hiện phần trăm
async function file(name, tell) {
  const url = DIR + name, box = typeof caches === "undefined" ? null : await caches.open(KEEP).catch(() => null), old = box && await box.match(url).catch(() => null); if (old) { const b = new Uint8Array(await old.arrayBuffer()); tell(b.length); return b; }
  const r = await fetch(url); if (!r.ok) throw Error("Chưa tải được bộ quét đề. Cô kiểm tra mạng rồi thử lại nhé."); const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tell(value.length); } const b = new Uint8Array(n); let i = 0; for (const p of parts) { b.set(p, i); i += p.length; }
  if (box) { await box.put(url, new Response(b, { headers: { "Content-Type": "application/octet-stream" } })).catch(() => {}); for (const k of await caches.keys()) if (/^quet-de-/.test(k) && k !== KEEP) caches.delete(k); } return b;
}
const got = {}, open = name => got[name] ||= file(name + ".onnx", n => postMessage({ tai: n })).then(b => ort.InferenceSession.create(b, { executionProviders: ["wasm"], graphOptimizationLevel: "all" })).catch(e => { got[name] = null; throw e; });
let CH = null, TK = null; const list = async () => { if (!CH) { const r = await fetch(DIR + "ky-hieu.json"); if (!r.ok) throw Error("Chưa tải được bộ quét đề. Cô kiểm tra mạng rồi thử lại nhé."); const j = await r.json(); CH = j.chu; TK = j.ct; } };
const T = (d, dims) => new ort.Tensor("float32", d, dims);

const DO = {
  async mo({ all }) { await list(); await Promise.all((all || []).map(open)); return true; },
  async tu() { const r = await fetch(DIR + "tu.json"); return r.ok ? r.json() : null; },
  async tach({ x, w, h }) { const s = await open("tach"), r = await s.run({ x: T(x, [1, 1, h, w]) }); return r.y.data; },
  // Mỗi cột 8 điểm ảnh cho một ký tự; ký tự lặp liền nhau là một. q: những ký tự khác cũng có thể, để chọn dấu theo từ bên cạnh. z: chữ mảnh có thể đứng ngay sau mà bị lấn mất ("rằng" đọc thành "rng"). b: khả năng chỗ này không có chữ nào
  async chu({ d, w, h }) { await list(); const s = await open("chu"), W = Math.max(64, Math.ceil(w / 16) * 16), x = new Float32Array(3 * h * W).fill(1); for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const v = d[y * w + i] / 127.5 - 1, k = y * W + i; x[k] = x[k + h * W] = x[k + 2 * h * W] = v; } const r = await s.run({ x: T(x, [1, 3, h, W]) }), I = r.i.data, P = r.p.data, K = r.i.dims[1] || 1, n = I.length / K, o = [], step = W / n; let last = 0; for (let t = 0; t < n; t++) { const c = Math.round(I[t * K]); if (c) { if (c !== last) o.push({ t: CH[c - 1], c: 0, x: (t + 0.5) * step, q: {} }); const e = o[o.length - 1]; e.c = Math.max(e.c, P[t * K]); let no = 0; for (let j = 1; j < K; j++) if (!Math.round(I[t * K + j])) no = P[t * K + j]; e.b = (e.b === undefined ? 1 : e.b) * no; for (let j = 1; j < K; j++) { const a = Math.round(I[t * K + j]), v = P[t * K + j]; if (a && v > 0.0003) e.q[CH[a - 1]] = Math.max(e.q[CH[a - 1]] || 0, v); } } const e = o[o.length - 1]; if (e && (!c || c === last)) for (let j = 1; j < K; j++) { const a = Math.round(I[t * K + j]), v = P[t * K + j]; if (a && v > 0.02 && CH[a - 1] !== e.t) (e.z ||= {})[CH[a - 1]] = Math.max(e.z[CH[a - 1]] || 0, v); } last = c; } return o; },
  async ct({ x }) {
    await list(); const [a, b] = await Promise.all([open("ct1"), open("ct2")]), m = await a.run({ x: T(x, [1, 1, 384, 384]) }), z = [1, 16, 0, 24], none = () => T(new Float32Array(0), z); let past = { k0: none(), v0: none(), k1: none(), v1: none() }, id = 1, p = 1; const tok = [];
    for (let n = 0; n < 200; n++) { const r = await b.run({ id: new ort.Tensor("int64", [BigInt(id)], [1, 1]), n: new ort.Tensor("int64", [BigInt(n)], [1]), ...past, a0: m.a0, b0: m.b0, a1: m.a1, b1: m.b1 }); id = Math.round(r.i.data[0]); p = Math.min(p, r.p.data[0]); if (id === 2) break; tok.push(TK[id]); past = { k0: r.K0, v0: r.V0, k1: r.K1, v1: r.V1 }; } return { tok, p };
  }
};
// Mỗi lúc làm một việc: bộ tính toán hỏng nếu hai việc chạy chồng nhau
let turn = Promise.resolve(); onmessage = ({ data: { id, k, a } }) => { turn = turn.then(async () => { try { const r = await DO[k](a); postMessage({ id, r }, r && r.buffer instanceof ArrayBuffer ? [r.buffer] : []); } catch (e) { postMessage({ id, e: String(e && e.message || e) }); } }); };
