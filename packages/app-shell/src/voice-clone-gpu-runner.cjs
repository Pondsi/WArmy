/**
 * R333②：内置 GPU 声音克隆运行器（独立子进程，ELECTRON_RUN_AS_NODE=1 启动）。
 * 与 CPU 引擎共用同一份 OpenVoice v2 ONNX 模型（se/converter/vocoder），
 * 推理走 onnxruntime-node 的 DirectML EP（Windows 任意 DX12 显卡：NVIDIA/AMD/Intel），
 * 不支持的算子自动回落 CPU。零用户配置：不需要任何外部服务地址。
 *
 * 用法：node voice-clone-gpu-runner.cjs <ort包目录> <模型目录> <base.wav> <ref.wav> <out.wav>
 * 成功：写 out.wav，exit 0；失败：stderr 说明，exit 1（绝不假成功）。
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const [, , ortDir, modelDir, baseWavPath, refWavPath, outWavPath] = process.argv;
function si(cuo) { try { process.stderr.write(String(cuo || 'unknown') + '\n'); } catch { /* noop */ } process.exit(1); }
if (!ortDir || !modelDir || !baseWavPath || !refWavPath || !outWavPath) si('bad-args');

/** 读 PCM16 wav → float[-1,1]（与 voice-clone-wasm.ts 同口径） */
function duWav(buf) {
  let off = 12; let rate = 22050; let data = Buffer.alloc(0);
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4); const sz = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') rate = buf.readUInt32LE(off + 12);
    if (id === 'data') { data = buf.subarray(off + 8, off + 8 + sz); break; }
    off += 8 + sz + (sz % 2);
  }
  const n = Math.floor(data.length / 2); const yang = new Float32Array(n);
  for (let i = 0; i < n; i++) yang[i] = data.readInt16LE(i * 2) / 32768;
  return { yang, rate };
}
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const tr = re[i]; re[i] = re[j]; re[j] = tr; const ti = im[i]; im[i] = im[j]; im[j] = ti; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len; const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k], ui = im[i + k];
        const xr = re[i + k + len / 2], xi = im[i + k + len / 2];
        const vr = xr * cr - xi * ci; const vi = xr * ci + xi * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
/** R333②：OpenVoice 原生线性幅度谱（周期 Hann＋反射填充＋sqrt(re²+im²+1e-6)），与 WASM 版逐点同口径。 */
function puPu(yang, p) {
  const kuan = Math.floor((p.nFft - p.hop) / 2);
  const dian = new Float32Array(yang.length + 2 * kuan);
  for (let i = 0; i < kuan; i++) dian[i] = yang[kuan - i] || 0;
  for (let j = 0; j < kuan; j++) dian[kuan + yang.length + j] = yang[yang.length - 2 - j] || 0;
  dian.set(yang, kuan);
  const T = Math.max(1, 1 + Math.floor((dian.length - p.nFft) / p.hop));
  const bins = p.nFft / 2 + 1;
  const win = new Float32Array(p.win);
  for (let i = 0; i < p.win; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / p.win);
  const spec = new Float32Array(bins * T);
  const re = new Float32Array(p.nFft), im = new Float32Array(p.nFft);
  for (let t = 0; t < T; t++) {
    const s = t * p.hop;
    for (let i = 0; i < p.nFft; i++) { re[i] = (dian[s + i] || 0) * (win[i] || 0); im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < bins; k++) spec[k * T + t] = Math.sqrt(re[k] * re[k] + im[k] * im[k] + 1e-6);
  }
  return { spec, T };
}
/** 确定性标准正态噪声 [192, T]（与 WASM 版同种子同噪声）。 */
function zaoSheng(T, zhong) {
  let s = zhong >>> 0;
  const sui = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = new Float32Array(192 * T);
  for (let i = 0; i < out.length; i += 2) {
    const u1 = Math.max(1e-12, sui()); const u2 = sui();
    const r = Math.sqrt(-2 * Math.log(u1));
    out[i] = r * Math.cos(2 * Math.PI * u2);
    if (i + 1 < out.length) out[i + 1] = r * Math.sin(2 * Math.PI * u2);
  }
  return out;
}
function f32DaoWav(pcm, rate) {
  const n = pcm.length; const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, pcm[i])); buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2); }
  return buf;
}

async function main() {
  let ort;
  try { ort = require(ortDir); } catch (e) { si('ort-load-failed：' + (e && e.message || e)); }
  let p = { sampleRate: 22050, nFft: 1024, hop: 256, win: 1024, nMels: 80, fmin: 0, fmax: 8000, tau: 0.3 };
  try { p = Object.assign(p, JSON.parse(fs.readFileSync(path.join(modelDir, 'config.json'), 'utf8'))); } catch { /* 用默认参数 */ }
  const wenJian = ['se.onnx', 'converter.onnx'];
  for (const f of wenJian) if (!fs.existsSync(path.join(modelDir, f))) si('clone-model-missing（' + f + '）');
  /* DML 优先（任意 DX12 显卡）；不支持的算子由 ORT 自动回落 CPU。 */
  const xuanXiang = { executionProviders: ['dml', 'cpu'], graphOptimizationLevel: 'all' };
  let seSess, cvSess;
  try {
    seSess = await ort.InferenceSession.create(path.join(modelDir, 'se.onnx'), xuanXiang);
    cvSess = await ort.InferenceSession.create(path.join(modelDir, 'converter.onnx'), xuanXiang);
  } catch (e) { si('ort-session-failed：' + (e && e.message || e)); }
  try {
    const base = duWav(fs.readFileSync(baseWavPath));
    const ref = duWav(fs.readFileSync(refWavPath));
    const kuan = Math.floor((p.nFft - p.hop) / 2);
    const zuiDuan = Math.max(kuan + 1, p.nFft - 2 * kuan);
    if (base.yang.length < zuiDuan || ref.yang.length < zuiDuan) si('clone-audio-too-short');
    const b = puPu(base.yang, p); const r = puPu(ref.yang, p);
    const bins = p.nFft / 2 + 1;
    const tiQu = async (spec, T) => {
      const o = await seSess.run({ spec: new ort.Tensor('float32', spec, [1, bins, T]) });
      return o[seSess.outputNames[0]];
    };
    const gSrc = await tiQu(b.spec, b.T);
    const gTgt = await tiQu(r.spec, r.T);
    const cvOut = await cvSess.run({
      spec: new ort.Tensor('float32', b.spec, [1, bins, b.T]),
      spec_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(b.T)]), [1]),
      g_src: gSrc,
      g_tgt: gTgt,
      noise: new ort.Tensor('float32', zaoSheng(b.T, 20261202), [1, 192, b.T]),
      tau: new ort.Tensor('float32', Float32Array.of(Number(p.tau || 0.3)), []),
    });
    const pcm = cvOut[cvSess.outputNames[0]].data;
    fs.writeFileSync(outWavPath, f32DaoWav(pcm, p.sampleRate));
    process.exit(0);
  } catch (e) { si('clone-gpu-run-failed：' + (e && e.message || e)); }
}
void main();