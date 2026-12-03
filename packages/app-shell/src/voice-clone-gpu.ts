/**
 * R333②：内置 GPU 声音克隆引擎（自闭环，零用户配置）。
 *
 * 方案：onnxruntime-node（npm 官方预编译包，Windows 版自带 DirectML EP）按需下载到
 * userData/voice-clone-gpu/node_modules/onnxruntime-node；推理在**独立子进程**里跑
 * （ELECTRON_RUN_AS_NODE=1，与 better-sqlite3/jieba 同一口径，主进程零原生模块）。
 * 模型与 CPU 引擎共用同一份 OpenVoice v2 ONNX 包（voice-clone-models）。
 * DirectML 支持任意 DX12 显卡（NVIDIA/AMD/Intel 独显与核显），不需要 CUDA/驱动之外的任何东西，
 * 也不需要用户填写任何服务地址。非 Windows 平台如实报不支持（DML 仅 Windows）。
 */
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { anZhuangKeLongYinQing, keLongYinQingMuLu } from './voice-clone-wasm.js';

export function keLongGpuMuLu(userData: string): string { return path.join(userData, 'voice-clone-gpu'); }
function ortBaoMuLu(userData: string): string { return path.join(keLongGpuMuLu(userData), 'node_modules', 'onnxruntime-node'); }

/** GPU 引擎是否就绪：ort 包关键文件＋共用模型包都在。 */
export function keLongGpuZhuangTai(userData: string): { installed: boolean; missing: string[]; dir: string } {
  const dir = ortBaoMuLu(userData);
  const missing: string[] = [];
  if (process.platform !== 'win32') missing.push('platform（GPU 克隆目前仅支持 Windows/DirectML）');
  const guanJian = [
    path.join(dir, 'package.json'),
    path.join(dir, 'dist', 'index.js'),
    path.join(dir, 'bin', 'napi-v6', 'win32', 'x64', 'onnxruntime_binding.node'),
    path.join(dir, 'bin', 'napi-v6', 'win32', 'x64', 'onnxruntime.dll'),
    path.join(dir, 'bin', 'napi-v6', 'win32', 'x64', 'DirectML.dll'),
  ];
  for (const f of guanJian) if (!fs.existsSync(f)) missing.push(path.basename(f));
  const moXing = keLongYinQingMuLu(userData);
  for (const f of ['config.json', 'se.onnx', 'converter.onnx']) {
    if (!fs.existsSync(path.join(moXing, f))) missing.push(f);
  }
  return { installed: missing.length === 0, missing, dir };
}

/** 最小 tar 解包（npm tgz 是标准 ustar；支持 GNU 长名与 pax 头跳过）。只写目标目录内，防穿越。 */
function jieTarGz(tgz: Buffer, mu: string): void {
  const buf = zlib.gunzipSync(tgz);
  let off = 0;
  let changMing = '';
  while (off + 512 <= buf.length) {
    const tou = buf.subarray(off, off + 512);
    if (tou.every((b) => b === 0)) break;
    let ming = changMing || tou.toString('utf8', 0, 100).replace(/\0[\s\S]*$/, '');
    changMing = '';
    const qian = tou.toString('utf8', 345, 500).replace(/\0[\s\S]*$/, '');
    if (qian) ming = qian + '/' + ming;
    const daXiao = parseInt(tou.toString('ascii', 124, 136).replace(/\0[\s\S]*$/, '').trim() || '0', 8) || 0;
    const lei = String.fromCharCode(tou[156] ?? 0);
    off += 512;
    const nei = buf.subarray(off, off + daXiao);
    if (lei === 'L') { changMing = nei.toString('utf8').replace(/\0[\s\S]*$/, ''); }
    else if (lei === '0' || lei === '\0' || lei === '') {
      const rel = ming.replace(/^package\//, '');
      if (rel && !rel.includes('..') && !path.isAbsolute(rel)) {
        const chu = path.join(mu, rel);
        if (path.resolve(chu).startsWith(path.resolve(mu) + path.sep)) {
          fs.mkdirSync(path.dirname(chu), { recursive: true });
          fs.writeFileSync(chu, nei);
        }
      }
    }
    /* 'x'/'g'（pax 扩展头）与目录项等：跳过数据即可 */
    off += Math.ceil(daXiao / 512) * 512;
  }
}

/** R333②：下载并解包一个 npm 包（registry 元数据→tarball sha512 校验→解包）。 */
async function xiaZaiJieBao(ming: string, ban: string, mu: string, onProgress?: (p: number) => void): Promise<{ ok: boolean; error?: string }> {
  const metaR = await fetch('https://registry.npmjs.org/' + encodeURIComponent(ming), { signal: AbortSignal.timeout(30000), headers: { accept: 'application/json' } });
  if (!metaR.ok) return { ok: false, error: 'clone-gpu-registry-http-' + metaR.status + '（' + ming + '）' };
  const meta = (await metaR.json()) as { 'dist-tags'?: { latest?: string }; versions?: Record<string, { dist?: { tarball?: string; integrity?: string } }> };
  const want = String(ban || '').replace(/^[\^~]/, '') || String(meta?.['dist-tags']?.latest || '');
  const xinXi = meta.versions?.[want] || meta.versions?.[String(meta?.['dist-tags']?.latest || '')];
  const tarball = String(xinXi?.dist?.tarball || '');
  const integrity = String(xinXi?.dist?.integrity || '');
  if (!/^https:\/\//.test(tarball)) return { ok: false, error: 'clone-gpu-no-tarball（' + ming + '）' };
  const r = await fetch(tarball, { signal: AbortSignal.timeout(600000) });
  if (!r.ok) return { ok: false, error: 'clone-gpu-download-http-' + r.status + '（' + ming + '）' };
  const total = Number(r.headers.get('content-length') || 0);
  const chunks: Buffer[] = [];
  let got = 0;
  const reader = (r.body as ReadableStream<Uint8Array> | null)?.getReader?.();
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value && value.length) {
        chunks.push(Buffer.from(value));
        got += value.length;
        const frac = total > 0 ? Math.min(1, got / total) : 0.5;
        onProgress?.(frac);
      }
    }
  } else {
    chunks.push(Buffer.from(await r.arrayBuffer()));
  }
  const tgz = Buffer.concat(chunks);
  if (!tgz.length) return { ok: false, error: 'clone-gpu-empty-tarball（' + ming + '）' };
  if (integrity.startsWith('sha512-')) {
    const shiJi = 'sha512-' + crypto.createHash('sha512').update(tgz).digest('base64');
    if (shiJi !== integrity) return { ok: false, error: 'clone-gpu-integrity-mismatch（' + ming + '，已丢弃）' };
  }
  const lin = mu + '.tmp-' + Date.now();
  fs.mkdirSync(lin, { recursive: true });
  try {
    jieTarGz(tgz, lin);
    if (!fs.existsSync(path.join(lin, 'package.json'))) return { ok: false, error: 'clone-gpu-bad-package（' + ming + '）' };
    fs.mkdirSync(path.dirname(mu), { recursive: true });
    try { fs.rmSync(mu, { recursive: true, force: true }); } catch { /* 旧目录删不掉时下面换入会报错 */ }
    fs.renameSync(lin, mu);
  } finally {
    try { fs.rmSync(lin, { recursive: true, force: true }); } catch { /* noop */ }
  }
  return { ok: true };
}

/**
 * 安装 GPU 引擎：onnxruntime-node＋其声明依赖（onnxruntime-common）→ 共用模型包补齐。
 * 字节级流式进度；任何一步失败如实报错，不留半成品冒充已装。
 */
export async function anZhuangKeLongGpu(userData: string, onProgress?: (p: number) => void): Promise<{ ok: boolean; error?: string }> {
  if (process.platform !== 'win32') return { ok: false, error: 'clone-gpu-unsupported-platform（GPU 克隆目前仅支持 Windows/DirectML）' };
  const mu = ortBaoMuLu(userData);
  try {
    onProgress?.(1);
    const zhu = await xiaZaiJieBao('onnxruntime-node', '', mu, (f) => onProgress?.(1 + Math.round(f * 55)));
    if (!zhu.ok) return zhu;
    /* 依赖（onnxruntime-common 等）：按包内 package.json 声明版本装到同级 node_modules */
    const pj = JSON.parse(fs.readFileSync(path.join(mu, 'package.json'), 'utf8')) as { dependencies?: Record<string, string> };
    const deps = Object.entries(pj.dependencies || {});
    let i = 0;
    for (const [depMing, depBan] of deps) {
      i++;
      const depMu = path.join(path.dirname(mu), depMing);
      if (fs.existsSync(path.join(depMu, 'package.json'))) continue;
      const dr = await xiaZaiJieBao(depMing, String(depBan), depMu, (f) => onProgress?.(56 + Math.round(((i - 1 + f) / Math.max(1, deps.length)) * 10)));
      if (!dr.ok) return dr;
    }
    onProgress?.(70);
    /* 共用模型包：缺就补下载（与 CPU 引擎同一份，不重复占磁盘） */
    const moXingQue = ['config.json', 'se.onnx', 'converter.onnx'].some((f) => !fs.existsSync(path.join(keLongYinQingMuLu(userData), f)));
    if (moXingQue) {
      const mo = await anZhuangKeLongYinQing(userData, '', (p) => onProgress?.(70 + Math.round(p * 0.28)));
      if (!mo.ok) return { ok: false, error: mo.error || 'clone-gpu-model-pack-failed' };
    }
    onProgress?.(100);
    const zt = keLongGpuZhuangTai(userData);
    if (!zt.installed) return { ok: false, error: 'clone-gpu-incomplete（' + zt.missing.join('、') + '）' };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: 'clone-gpu-install-failed：' + String((e as Error)?.message || e).slice(0, 200) };
  }
}

/** GPU 克隆合成：独立子进程跑 runner（DML 优先，CPU 兜底）。base/ref 都是 PCM16 wav。 */
export async function keLongHeChengGpu(userData: string, baseWav: Buffer, refWav: Buffer): Promise<{ ok: boolean; wav?: Buffer; error?: string }> {
  const zt = keLongGpuZhuangTai(userData);
  if (!zt.installed) return { ok: false, error: 'clone-gpu-not-installed（请先安装GPU声音克隆）' };
  const here = path.dirname(fileURLToPath(import.meta.url));
  const runner = path.join(here, 'voice-clone-gpu-runner.cjs');
  if (!fs.existsSync(runner)) return { ok: false, error: 'clone-gpu-runner-missing' };
  const lin = path.join(userData, 'temp');
  fs.mkdirSync(lin, { recursive: true });
  const qian = 'clone-gpu-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
  const baseLu = path.join(lin, qian + '-base.wav');
  const refLu = path.join(lin, qian + '-ref.wav');
  const outLu = path.join(lin, qian + '-out.wav');
  try {
    fs.writeFileSync(baseLu, baseWav);
    fs.writeFileSync(refLu, refWav);
    const jie = await new Promise<{ code: number; err: string }>((resolve) => {
      const zi = spawn(process.execPath, [runner, zt.dir, keLongYinQingMuLu(userData), baseLu, refLu, outLu], {
        windowsHide: true,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'ignore', 'pipe'],
      });
      let err = '';
      const shi = setTimeout(() => { try { zi.kill(); } catch { /* noop */ } }, 300000);
      zi.stderr?.on('data', (d) => { err += String(d); if (err.length > 4000) err = err.slice(-4000); });
      zi.on('error', (e) => { clearTimeout(shi); resolve({ code: -1, err: String(e?.message || e) }); });
      zi.on('close', (code) => { clearTimeout(shi); resolve({ code: Number(code ?? -1), err }); });
    });
    if (jie.code !== 0 || !fs.existsSync(outLu)) {
      return { ok: false, error: 'clone-gpu-failed：' + (jie.err.trim().slice(-300) || 'exit-' + jie.code) };
    }
    const wav = fs.readFileSync(outLu);
    if (wav.length <= 44) return { ok: false, error: 'clone-gpu-empty-audio' };
    return { ok: true, wav };
  } catch (e) {
    return { ok: false, error: 'clone-gpu-io：' + String((e as Error)?.message || e).slice(0, 200) };
  } finally {
    for (const f of [baseLu, refLu, outLu]) { try { fs.rmSync(f, { force: true }); } catch { /* noop */ } }
  }
}