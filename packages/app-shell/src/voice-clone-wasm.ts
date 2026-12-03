/**
 * R327⑧/R333②：内置零样本克隆引擎（不随包下载）。
 * 模型包（config.json + se.onnx + converter.onnx）由安装按钮按需下载到
 * userData/voice-clone-models；推理走 onnxruntime-web（WASM，零原生模块）。
 * R333：原第三方 HF 包源已失效，改用自托管 release（权重 MIT：OpenVoice/MyShell，
 * 导出 MIT：santiquiroz/port-openvoice-onnx）；管线改为 OpenVoice 原生口径：
 * 线性幅度谱（周期 Hann＋反射填充）→ se 提取音色 → converter(spec, lengths, g_src, g_tgt, noise, tau) 直出音频。
 * 未安装/缺包时如实报 missing，不假成功。预处理参数以包内 config.json 为准。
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
  sampleRate: number; nFft: number; hop: number; win: number; nMels: number; fmin: number; fmax: number; tau?: number;
}
const MO_REN_PEI: KeLongYinQingPeiZhi = { sampleRate: 22050, nFft: 1024, hop: 256, win: 1024, nMels: 80, fmin: 0, fmax: 8000, tau: 0.3 };
const WEN_JIAN = ['config.json', 'se.onnx', 'converter.onnx'];
/** R333②：自托管模型包源（Pondsi/WArmy release voice-models-v1，MIT 权重重组）；旧 HF 源作回落。 */
const MO_REN_KE_LONG_BAO_URL = 'https://github.com/Pondsi/WArmy/releases/download/voice-models-v1';
const HUI_LUO_BAO_URL = 'https://hf-mirror.com/AaryanAKAanthu1/OpenVoice-onnx/resolve/main';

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
  const youXian = String(baseUrl || '').replace(/\/+$/, '');
  const houXuan = [youXian, MO_REN_KE_LONG_BAO_URL, HUI_LUO_BAO_URL].filter((v, i, a) => !!v && a.indexOf(v) === i);
  let done = 0;
  for (const f of WEN_JIAN) {
    let buf: Buffer | null = null;
    let zuiHouCuo = '';
    for (const base of houXuan) {
      try {
        const r = await fetch(base + '/' + f, { signal: AbortSignal.timeout(300000) });
        if (!r.ok) { zuiHouCuo = 'clone-pack-http-' + r.status + '（' + f + '）'; continue; }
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
        const he = Buffer.concat(chunks);
        if (!he.length) { zuiHouCuo = 'clone-pack-empty（' + f + '）'; continue; }
        buf = he;
        break;
      } catch (e) { zuiHouCuo = 'clone-pack-download-failed（' + f + '）：' + String((e as Error)?.message || e); }
    }
    if (!buf) return { ok: false, error: zuiHouCuo || 'clone-pack-download-failed（' + f + '）' };
    fs.writeFileSync(path.join(dir, f + '.tmp'), buf);
    fs.renameSync(path.join(dir, f + '.tmp'), path.join(dir, f));
    done++; onProgress?.(Math.round((done / WEN_JIAN.length) * 100));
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

/** R333②：OpenVoice 原生线性幅度谱（周期 Hann＋反射填充＋sqrt(re²+im²+1e-6)），[bins, T] 行主序。
 * 口径与 santiquiroz/port-openvoice-onnx driver/spectrogram.py 逐点对齐（模型训练口径，不可改）。 */
function puPu(yang: Float32Array, p: KeLongYinQingPeiZhi): { spec: Float32Array; T: number } {
  const kuan = Math.floor((p.nFft - p.hop) / 2);
  const dian = new Float32Array(yang.length + 2 * kuan);
  for (let i = 0; i < kuan; i++) dian[i] = yang[kuan - i] ?? 0;
  for (let j = 0; j < kuan; j++) dian[kuan + yang.length + j] = yang[yang.length - 2 - j] ?? 0;
  dian.set(yang, kuan);
  const T = Math.max(1, 1 + Math.floor((dian.length - p.nFft) / p.hop));
  const bins = p.nFft / 2 + 1;
  const win = new Float32Array(p.win);
  for (let i = 0; i < p.win; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / p.win);
  const spec = new Float32Array(bins * T);
  const re = new Float32Array(p.nFft), im = new Float32Array(p.nFft);
  for (let t = 0; t < T; t++) {
    const s = t * p.hop;
    for (let i = 0; i < p.nFft; i++) { re[i] = (dian[s + i] ?? 0) * (win[i] ?? 0); im[i] = 0; }
    fft(re, im);
    for (let k = 0; k < bins; k++) spec[k * T + t] = Math.sqrt(re[k]! * re[k]! + im[k]! * im[k]! + 1e-6);
  }
  return { spec, T };
}
/** R333②：确定性标准正态噪声 [192, T]（mulberry32＋Box-Muller；同种子同噪声，可复现）。 */
function zaoSheng(T: number, zhong: number): Float32Array {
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

/** 零样本克隆（R333② OpenVoice 原生口径）：base/ref 各自谱 → se 提取音色 → converter 直出音频。 */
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
    const base = duWav(baseWav); const ref = duWav(refWav);
    const zuiDuan = Math.max(Math.floor((p.nFft - p.hop) / 2) + 1, p.nFft - 2 * Math.floor((p.nFft - p.hop) / 2));
    if (base.yang.length < zuiDuan || ref.yang.length < zuiDuan) return { ok: false, error: 'clone-audio-too-short（音频太短，至少约 0.02 秒）' };
    const b = puPu(base.yang, p); const r = puPu(ref.yang, p);
    const bins = p.nFft / 2 + 1;
    const tiQu = async (spec: Float32Array, T: number) => {
      const o = await seSess.run({ spec: new ort.Tensor('float32', spec, [1, bins, T]) });
      return o[seSess.outputNames[0]!];
    };
    const gSrc = await tiQu(b.spec, b.T);
    const gTgt = await tiQu(r.spec, r.T);
    const cvOut = await cvSess.run({
      spec: new ort.Tensor('float32', b.spec, [1, bins, b.T]),
      spec_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(b.T)]), [1]),
      g_src: gSrc,
      g_tgt: gTgt,
      noise: new ort.Tensor('float32', zaoSheng(b.T, 20261202), [1, 192, b.T]),
      tau: new ort.Tensor('float32', Float32Array.of(Number(p.tau ?? 0.3)), []),
    });
    const pcm = cvOut[cvSess.outputNames[0]!]!.data as Float32Array;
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
