/**
 * R327⑧：内置 WASM 零样本克隆引擎（不随包下载）。
 * 模型包（config.json + se.onnx + converter.onnx + vocoder.onnx）由安装按钮按需下载到
 * userData/voice-clone-models；推理走 onnxruntime-web（WASM，零原生模块）。
 * 未安装/缺包时如实报 missing，不假成功。预处理参数以包内 config.json 为准（保证与模型匹配）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
/** onnxruntime-web 不新增硬依赖：运行时从 app-shell / memory-os 的 node_modules 解析（WASM，零原生）。 */
function ortModule(): { ok: boolean; ort?: any } {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const paths = [here, path.join(here, '..', '..', 'memory-os'), path.join(here, '..', '..', '..', 'node_modules')];
  for (const p of paths) {
    try { const r = createRequire(path.join(p, 'noop.js')); const resolved = r.resolve('onnxruntime-web'); return { ok: true, ort: r(resolved) }; } catch { /* next */ }
  }
  return { ok: false };
}

export interface KeLongYinQingPeiZhi {
  sampleRate: number; nFft: number; hop: number; win: number; nMels: number; fmin: number; fmax: number;
}
const MO_REN_PEI: KeLongYinQingPeiZhi = { sampleRate: 22050, nFft: 1024, hop: 256, win: 1024, nMels: 80, fmin: 0, fmax: 8000 };
const WEN_JIAN = ['config.json', 'se.onnx', 'converter.onnx', 'vocoder.onnx'];
/** R328：内置 A（OpenVoice v2 ONNX）默认模型包源（HF 镜像，不随包）；可被 voiceClonePackUrl 覆盖。 */
const MO_REN_KE_LONG_BAO_URL = 'https://hf-mirror.com/AaryanAKAanthu1/OpenVoice-onnx/resolve/main';

export function keLongYinQingMuLu(userData: string): string { return path.join(userData, 'voice-clone-models'); }

export function keLongYinQingZhuangTai(userData: string): { installed: boolean; missing: string[]; dir: string } {
  const dir = keLongYinQingMuLu(userData);
  const missing: string[] = [];
  let ort = true;
  try { ort = ortModule().ok; } catch { ort = false; }
  if (!ort) missing.push('onnxruntime-web');
  for (const f of WEN_JIAN) if (!fs.existsSync(path.join(dir, f))) missing.push(f);
  return { installed: missing.length === 0, missing, dir };
}

/** 下载模型包（不随包）。url 指向含 config.json/se.onnx/converter.onnx/vocoder.onnx 的目录。
 * R332：改**字节级流式进度**——旧版按文件跳变（25/50/75/100），大文件下载期间进度条不动⇒用户以为「点了没反应」。
 * 现逐块读响应体，按 content-length 算当前文件分数，进度条连续移动；超时放宽到 300s。 */
export async function anZhuangKeLongYinQing(userData: string, baseUrl: string, onProgress?: (p: number) => void): Promise<{ ok: boolean; error?: string }> {
  const dir = keLongYinQingMuLu(userData);
  fs.mkdirSync(dir, { recursive: true });
  const base = String(baseUrl || '').replace(/\/+$/, '') || MO_REN_KE_LONG_BAO_URL;
  let done = 0;
  for (const f of WEN_JIAN) {
    try {
      const r = await fetch(base + '/' + f, { signal: AbortSignal.timeout(300000) });
      if (!r.ok) return { ok: false, error: 'clone-pack-http-' + r.status + '（' + f + '）' };
      const total = Number(r.headers.get('content-length') || 0);
      const chunks: Buffer[] = [];
      let got = 0;
      const reader = (r.body as ReadableStream<Uint8Array> | null)?.getReader?.();
      if (reader) {
        for (;;) {
          const { done: fin, value } = await reader.read();
          if (fin) break;
          if (value && value.length) {
            chunks.push(Buffer.from(value));
            got += value.length;
            const frac = total > 0 ? Math.min(1, got / total) : 0.5;
            onProgress?.(Math.min(99, Math.round(((done + frac) / WEN_JIAN.length) * 100)));
          }
        }
      } else {
        chunks.push(Buffer.from(await r.arrayBuffer()));
      }
      const buf = Buffer.concat(chunks);
      if (!buf.length) return { ok: false, error: 'clone-pack-empty（' + f + '）' };
      fs.writeFileSync(path.join(dir, f + '.tmp'), buf);
      fs.renameSync(path.join(dir, f + '.tmp'), path.join(dir, f));
      done++; onProgress?.(Math.round((done / WEN_JIAN.length) * 100));
    } catch (e) { return { ok: false, error: 'clone-pack-download-failed（' + f + '）：' + String((e as Error)?.message || e) }; }
  }
  return { ok: true };
}

function duPeiZhi(dir: string): KeLongYinQingPeiZhi {
  try { return { ...MO_REN_PEI, ...JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')) }; } catch { return MO_REN_PEI; }
}

/** 读 PCM16 wav → float[-1,1] */
function duWav(buf: Buffer): { yang: Float32Array; rate: number } {
  let off = 12; let rate = 22050; let data: Buffer = Buffer.alloc(0);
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

/** mel 谱（幅度→mel 滤波），参数以 config 为准。返回 [nMels, T] 行主序。 */
function melPu(yang: Float32Array, p: KeLongYinQingPeiZhi): { mel: Float32Array; T: number } {
  const T = Math.max(1, Math.floor((yang.length - p.win) / p.hop) + 1);
  const bins = p.nFft / 2 + 1;
  const melOf = (f: number) => 2595 * Math.log10(1 + f / 700);
  const invMel = (m: number) => 700 * (Math.pow(10, m / 2595) - 1);
  const m0 = melOf(p.fmin), m1 = melOf(p.fmax);
  const pts: number[] = []; for (let i = 0; i < p.nMels + 2; i++) pts.push(invMel(m0 + ((m1 - m0) * i) / (p.nMels + 1)));
  const binOf = (f: number) => Math.floor((f * p.nFft) / p.sampleRate);
  const filters: Float32Array[] = [];
  for (let m = 0; m < p.nMels; m++) {
    const a = binOf(pts[m]!), b = binOf(pts[m + 1]!), c = binOf(pts[m + 2]!);
    const w = new Float32Array(bins);
    for (let k = a; k < b && k < bins; k++) w[k] = b > a ? (k - a) / (b - a) : 0;
    for (let k = b; k < c && k < bins; k++) w[k] = c > b ? (c - k) / (c - b) : 0;
    filters.push(w);
  }
  const mel = new Float32Array(p.nMels * T);
  const win = new Float32Array(p.win); for (let i = 0; i < p.win; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (p.win - 1));
  const re = new Float32Array(p.nFft), im = new Float32Array(p.nFft);
  for (let t = 0; t < T; t++) {
    const s = t * p.hop;
    for (let i = 0; i < p.nFft; i++) { re[i] = i < p.win && s + i < yang.length ? yang[s + i]! * win[i]! : 0; im[i] = 0; }
    fft(re, im);
    for (let m = 0; m < p.nMels; m++) {
      let e = 0; const w = filters[m]!;
      for (let k = 0; k < bins; k++) { const mag = Math.sqrt(re[k]! * re[k]! + im[k]! * im[k]!); e += w[k]! * mag * mag; }
      mel[m * T + t] = Math.log(Math.max(e, 1e-10));
    }
  }
  return { mel, T };
}
function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { const tr = re[i]!; re[i] = re[j]!; re[j] = tr; const ti = im[i]!; im[i] = im[j]!; im[j] = ti; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len; const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k]!, ui = im[i + k]!;
        const xr = re[i + k + len / 2]!, xi = im[i + k + len / 2]!;
        const vr = xr * cr - xi * ci; const vi = xr * ci + xi * cr;
        re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

/** 零样本克隆：base 音频 mel + 参考 se → converter → vocoder → wav。 */
export async function keLongHeChengWasm(userData: string, baseWav: Buffer, refWav: Buffer): Promise<{ ok: boolean; wav?: Buffer; error?: string }> {
  const st = keLongYinQingZhuangTai(userData);
  if (!st.installed) return { ok: false, error: 'clone-engine-not-installed（请先点「安装克隆引擎」）' };
  try {
    const loaded = ortModule();
    if (!loaded.ok || !loaded.ort) return { ok: false, error: 'clone-engine-not-installed（onnxruntime-web 不可用）' };
    const ort = loaded.ort;
    ort.env.wasm.numThreads = 1;
    const dir = st.dir; const p = duPeiZhi(dir);
    const seSess = await ort.InferenceSession.create(path.join(dir, 'se.onnx'));
    const cvSess = await ort.InferenceSession.create(path.join(dir, 'converter.onnx'));
    const voSess = await ort.InferenceSession.create(path.join(dir, 'vocoder.onnx'));
    const ref = duWav(refWav);
    const seIn = new Float32Array(ref.yang.length); seIn.set(ref.yang);
    const seOut = await seSess.run({ [seSess.inputNames[0]!]: new ort.Tensor('float32', seIn, [1, seIn.length]) });
    const se = seOut[seSess.outputNames[0]!];
    const base = duWav(baseWav);
    const { mel, T } = melPu(base.yang, p);
    const cvOut = await cvSess.run({
      [cvSess.inputNames[0]!]: new ort.Tensor('float32', mel, [1, p.nMels, T]),
      [cvSess.inputNames[1]!]: se,
    });
    const cvMel = cvOut[cvSess.outputNames[0]!];
    const voOut = await voSess.run({ [voSess.inputNames[0]!]: cvMel });
    const pcm = voOut[voSess.outputNames[0]!]!.data as Float32Array;
    return { ok: true, wav: f32DaoWav(pcm, p.sampleRate) };
  } catch (e) { return { ok: false, error: 'clone-wasm-failed：' + String((e as Error)?.message || e) }; }
}

function f32DaoWav(pcm: Float32Array, rate: number): Buffer {
  const n = pcm.length; const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, pcm[i]!)); buf.writeInt16LE(Math.round(v * 32767), 44 + i * 2); }
  return buf;
}
