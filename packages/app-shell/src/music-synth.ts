/**
 * music-synth —— **纯代码音乐合成器**（零依赖、零模型、零许可风险、完全可复现）。
 *
 * 为什么先做这一层（行业标准路线的第一档）：
 *  · 我们项目目前**完全没有音乐能力**；而"可商用 + 省显存"的 AI 音乐模型（ACE-Step 1.5 / MIT）
 *    需要本机 ComfyUI 与 GPU，属于可选增强；
 *  · 纯代码合成**不需要任何外部服务**，做得出干净的氛围乐 / 8bit / 电子 loop / 提示音 / 转场音效，
 *    质量天花板是"合成器"（做不出真实乐器质感与演唱）——这一点必须如实告知用户。
 *  · 所有参数确定性（固定种子 PRNG、闭式包络），同一输入必得同一输出，可回归测试。
 *
 * 音色链：振荡器（正弦/锯齿/方波/三角 + 失谐 Supersaw）→ ADSR 包络 → 和弦/低音/主旋律
 *        → 鼓组（正弦扫频底鼓 + 噪声军鼓/踩镲）→ 反馈延迟混响 → 归一化 −1 dBFS + tanh 软限幅
 *        → 16bit PCM WAV（44.1kHz 单声道）。
 */
import fs from 'node:fs';
import path from 'node:path';

export type DiaoShi = 'major' | 'minor';

export interface YinYueXuanXiang {
  /** 风格描述（仅用于元数据与日志；合成器按 bpm/调式/鼓组参数工作） */
  fengGe?: string;
  /** 时长（秒），3–120 */
  shiChangMiao?: number;
  /** 速度 60–200 */
  bpm?: number;
  /** 调式 */
  diaoShi?: DiaoShi;
  /** 是否带鼓组 */
  guDian?: boolean;
  /** 固定种子（可复现） */
  seed?: number;
  /** 输出目录（必填，由调用方决定写会话工作区） */
  muBiaoMulu: string;
  /** 文件名（不含扩展名） */
  mingCheng?: string;
}

export interface YinYueJieGuo {
  ok: boolean;
  filePath?: string;
  bytes?: number;
  durationSec?: number;
  bpm?: number;
  sampleRate?: number;
  seed?: number;
  error?: string;
}

const CAI_YANG_LV = 44100;

/** mulberry32：确定性 PRNG（同一 seed 必得同一序列） */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 音名 → 频率（A4 = 440Hz） */
function yinPin(ming: string): number {
  const biao: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  const m = /^([A-G]#?)(-?\d)$/.exec(String(ming || ''));
  if (!m) return 440;
  const ban = biao[m[1] as string] ?? 9;
  const ba = Number(m[2]);
  return 440 * Math.pow(2, (ban - 9 + (ba - 4) * 12) / 12);
}

/** ADSR 包络（分段线性） */
function adsr(t: number, dur: number, a: number, d: number, s: number, r: number): number {
  if (t < 0) return 0;
  if (t < a) return t / a;
  if (t < a + d) return 1 - (1 - s) * ((t - a) / d);
  if (t < dur) return s;
  const tail = t - dur;
  if (tail < r) return s * (1 - tail / r);
  return 0;
}

function osc(xing: 'sine' | 'saw' | 'square' | 'triangle', ph: number): number {
  switch (xing) {
    case 'sine': return Math.sin(2 * Math.PI * ph);
    case 'saw': return 2 * (ph - Math.floor(ph + 0.5));
    case 'square': return Math.sign(Math.sin(2 * Math.PI * ph));
    case 'triangle': return (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * ph));
    default: return Math.sin(2 * Math.PI * ph);
  }
}

/** 往缓冲里加一个音符（可带失谐叠加 = Supersaw） */
function jiaYinFu(buf: Float32Array, kaiShi: number, dur: number, f: number, xing: 'sine' | 'saw' | 'square' | 'triangle', yinLiang: number, shiDiao = 0): void {
  const a = 0.012, d = 0.09, s = 0.55, r = 0.12;
  const n0 = Math.max(0, Math.floor(kaiShi * CAI_YANG_LV));
  const n1 = Math.min(buf.length, Math.floor((kaiShi + dur + r) * CAI_YANG_LV));
  for (let i = n0; i < n1; i++) {
    const t = (i - n0) / CAI_YANG_LV;
    const env = adsr(t, dur, a, d, s, r);
    let v = osc(xing, f * t);
    if (shiDiao > 0) {
      v = 0.6 * v + 0.2 * osc(xing, (f * (1 + shiDiao)) * t) + 0.2 * osc(xing, (f * (1 - shiDiao)) * t);
    }
    buf[i] = (buf[i] ?? 0) + v * env * yinLiang;
  }
}

function jiaGu(buf: Float32Array, kaiShi: number, lei: 'kick' | 'snare' | 'hat', rnd: () => number): void {
  const n0 = Math.max(0, Math.floor(kaiShi * CAI_YANG_LV));
  if (lei === 'kick') {
    const n1 = Math.min(buf.length, n0 + Math.floor(0.18 * CAI_YANG_LV));
    for (let i = n0; i < n1; i++) {
      const t = (i - n0) / CAI_YANG_LV;
      const f = 120 * Math.exp(-t * 22) + 45;
      buf[i] = (buf[i] ?? 0) + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * 0.85;
    }
  } else if (lei === 'snare') {
    const n1 = Math.min(buf.length, n0 + Math.floor(0.14 * CAI_YANG_LV));
    for (let i = n0; i < n1; i++) {
      const t = (i - n0) / CAI_YANG_LV;
      buf[i] = (buf[i] ?? 0) + (rnd() * 2 - 1) * Math.exp(-t * 28) * 0.42;
    }
  } else {
    const n1 = Math.min(buf.length, n0 + Math.floor(0.05 * CAI_YANG_LV));
    for (let i = n0; i < n1; i++) {
      const t = (i - n0) / CAI_YANG_LV;
      buf[i] = (buf[i] ?? 0) + (rnd() * 2 - 1) * Math.exp(-t * 90) * 0.16;
    }
  }
}

/** 16bit PCM WAV（单声道） */
function xieWav(filePath: string, buf: Float32Array): number {
  const n = buf.length;
  const bytes = Buffer.alloc(44 + n * 2);
  bytes.write('RIFF', 0, 'ascii');
  bytes.writeUInt32LE(36 + n * 2, 4);
  bytes.write('WAVE', 8, 'ascii');
  bytes.write('fmt ', 12, 'ascii');
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);          // PCM
  bytes.writeUInt16LE(1, 22);          // 单声道
  bytes.writeUInt32LE(CAI_YANG_LV, 24);
  bytes.writeUInt32LE(CAI_YANG_LV * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36, 'ascii');
  bytes.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, buf[i] ?? 0));
    bytes.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, bytes);
  return bytes.length;
}

/**
 * 合成一段音乐并写成 WAV。
 * 失败如实返回（不伪造产物）；所有参数都做范围钳制，越界不抛错但会被钳到合法范围。
 */
export function heChengYinYue(p: YinYueXuanXiang): YinYueJieGuo {
  try {
    const shiChang = Math.max(3, Math.min(120, Number(p.shiChangMiao) || 12));
    const bpm = Math.max(60, Math.min(200, Math.round(Number(p.bpm) || 110)));
    const diaoShi: DiaoShi = p.diaoShi === 'minor' ? 'minor' : 'major';
    const gu = p.guDian !== false;
    const seed = Number.isInteger(p.seed) ? (p.seed as number) : 20261204;
    const rnd = prng(seed);
    const buf = new Float32Array(Math.floor(shiChang * CAI_YANG_LV));

    /* 和弦进行：major = I–V–vi–IV；minor = i–VI–III–VII */
    const jinXing = diaoShi === 'major'
      ? [['C', 'E', 'G'], ['G', 'B', 'D'], ['A', 'C', 'E'], ['F', 'A', 'C']]
      : [['A', 'C', 'E'], ['F', 'A', 'C'], ['C', 'E', 'G'], ['G', 'B', 'D']];
    const xiaoJie = (60 / bpm) * 4;                 // 一小节秒数
    const pai = 60 / bpm;                           // 一拍秒数
    const zongXiaoJie = Math.ceil(shiChang / xiaoJie);

    for (let x = 0; x < zongXiaoJie; x++) {
      const he = jinXing[x % jinXing.length] as [string, string, string];
      const t0 = x * xiaoJie;
      /* 低音：根音（低八度），每小节两下 */
      jiaYinFu(buf, t0, pai * 1.8, yinPin(he[0] + '2'), 'triangle', 0.34);
      jiaYinFu(buf, t0 + pai * 2, pai * 1.6, yinPin(he[0] + '2'), 'triangle', 0.28);
      /* 铺底和弦：失谐锯齿（Supersaw 厚度） */
      for (const ming of he) jiaYinFu(buf, t0, xiaoJie * 0.96, yinPin(ming + '4'), 'saw', 0.085, 0.006);
      /* 主旋律：按和弦音与音阶做固定规则的琶音（确定性，不用随机） */
      for (let i = 0; i < 8; i++) {
        const yin = he[(i + x) % 3] as string;
        const ba = i % 4 === 3 ? '5' : '4';
        jiaYinFu(buf, t0 + i * (pai / 2), pai * 0.42, yinPin(yin + ba), 'square', 0.11);
      }
      /* 鼓组 */
      if (gu) {
        for (let i = 0; i < 4; i++) {
          jiaGu(buf, t0 + i * pai, i % 2 === 0 ? 'kick' : 'snare', rnd);
          jiaGu(buf, t0 + i * pai + pai / 2, 'hat', rnd);
        }
      }
    }

    /* 反馈延迟混响（简单但可复现） */
    const delay = Math.floor(0.28 * CAI_YANG_LV);
    for (let i = delay; i < buf.length; i++) buf[i] = (buf[i] ?? 0) + (buf[i - delay] ?? 0) * 0.28;

    /* 母带：归一化到 −1 dBFS（0.891）→ tanh 软限幅 */
    let feng = 0;
    for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i] ?? 0); if (v > feng) feng = v; }
    const bei = feng > 0 ? 0.891 / feng : 1;
    for (let i = 0; i < buf.length; i++) buf[i] = Math.tanh((buf[i] ?? 0) * bei * 1.08) * 0.93;

    const ming = String(p.mingCheng || 'music').replace(/[^\w.-]+/g, '_').slice(0, 60) || 'music';
    const filePath = path.join(p.muBiaoMulu, ming + '.wav');
    const bytes = xieWav(filePath, buf);
    return { ok: true, filePath, bytes, durationSec: shiChang, bpm, sampleRate: CAI_YANG_LV, seed };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
