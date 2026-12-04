/**
 * video-synth —— **纯代码视频合成器**（零依赖、零模型、零许可风险、完全可复现）。
 *
 * 为什么先做这一层（与 music-synth 同一路线）：
 *  · 项目原有的 `video_generate` **只走本机 ComfyUI（SVD）**，没装 ComfyUI 就完全做不了视频；
 *  · 纯代码合成不需要任何外部服务，做得出干净的**程序化动画**（渐变流动 / 粒子 / 波形 / 色块节奏）；
 *  · **质量天花板是程序化动画**：做不出真实拍摄画面、人物、场景——这一点必须如实告知用户，
 *    并给出「要真实视频请装 ComfyUI + SVD 模型」的指引（见 work-tools 的 video_generate 描述）。
 *
 * 产物：**MJPEG AVI**（每帧 JPEG + AVI 容器）。选它而不是 MP4 的理由：
 *  · MP4/H.264 需要编码器（ffmpeg 或原生库），违背「零外部依赖」；
 *  · MJPEG AVI 的容器可以纯代码写，JPEG 由宿主的 `nativeImage.toJPEG()` 提供（Electron 内置，非外部依赖）；
 *  · 主流播放器与浏览器都能播 MJPEG AVI。
 *
 * 所有参数确定性（固定种子 PRNG、闭式运动方程），同一输入必得同一输出，可回归测试。
 */

export type ChangJingLei = 'gradient' | 'particles' | 'wave' | 'blocks';

export interface VideoXuanXiang {
  width?: number;
  height?: number;
  fps?: number;
  durationMs?: number;
  /** 场景序列；缺省 = 单场景 gradient */
  scenes?: Array<{ kind: ChangJingLei; ms?: number; seed?: number; hue?: number }>;
  seed?: number;
}

export const VIDEO_MO_REN = { width: 640, height: 360, fps: 24, durationMs: 4000 };
const ZUI_DA_KUAN = 1280;
const ZUI_DA_GAO = 720;
const ZUI_DA_ZHEN = 24 * 30;   // 最多 30 秒 @24fps
const ZUI_DA_ZI_JIE = 64 * 1024 * 1024;
/** A11：夹到偶数（向上取偶，不超过上限） */
function evenN(n: number): number { return n % 2 === 0 ? n : n + 1; }

/** 确定性 PRNG（mulberry32）：同种子必得同序列 */
function prng(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const clampN = (v: unknown, a: number, b: number, mo: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? clamp(Math.round(n), a, b) : mo;
};

/** HSV → RGB（h ∈ [0,360)，s/v ∈ [0,1]） */
function hsv(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; } else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

export interface GuiFanHua {
  width: number; height: number; fps: number; durationMs: number;
  scenes: Array<{ kind: ChangJingLei; ms: number; seed: number; hue: number }>;
  frames: number;
}

/** 规范化参数（全部夹紧；场景时长按比例分摊到总时长） */
export function guiFan(o: VideoXuanXiang = {}): GuiFanHua {
  /* A11 硬参数：宽高必须偶数（h264 直接报错；下游转码也按偶数出） */
  const width = evenN(clampN(o.width, 64, ZUI_DA_KUAN, VIDEO_MO_REN.width));
  const height = evenN(clampN(o.height, 64, ZUI_DA_GAO, VIDEO_MO_REN.height));
  const fps = clampN(o.fps, 6, 30, VIDEO_MO_REN.fps);
  const durationMs = clampN(o.durationMs, 500, 30_000, VIDEO_MO_REN.durationMs);
  const raw = Array.isArray(o.scenes) && o.scenes.length ? o.scenes : [{ kind: 'gradient' as ChangJingLei }];
  const lei: ChangJingLei[] = ['gradient', 'particles', 'wave', 'blocks'];
  const scenes = raw.slice(0, 8).map((s, i) => ({
    kind: lei.includes(s?.kind as ChangJingLei) ? (s.kind as ChangJingLei) : 'gradient',
    ms: clampN(s?.ms, 100, durationMs, Math.round(durationMs / raw.length)),
    seed: clampN(s?.seed ?? (o.seed ?? 1) + i * 97, 0, 2 ** 31 - 1, 1 + i * 97),
    hue: clampN(s?.hue, 0, 359, (i * 67) % 360),
  }));
  /* 场景时长归一到总时长（避免总和超出或不足） */
  const sum = scenes.reduce((a, s) => a + s.ms, 0) || 1;
  for (const s of scenes) s.ms = Math.max(100, Math.round((s.ms / sum) * durationMs));
  const frames = clamp(Math.round((durationMs / 1000) * fps), 1, ZUI_DA_ZHEN);
  return { width, height, fps, durationMs, scenes, frames };
}

/** 找到第 t 毫秒落在哪个场景 */
function sceneAt(g: GuiFanHua, tMs: number): { kind: ChangJingLei; seed: number; hue: number; local: number } {
  let acc = 0;
  for (const s of g.scenes) {
    if (tMs < acc + s.ms) return { kind: s.kind, seed: s.seed, hue: s.hue, local: (tMs - acc) / s.ms };
    acc += s.ms;
  }
  const last = g.scenes[g.scenes.length - 1] ?? { kind: 'gradient' as ChangJingLei, seed: 1, hue: 0, ms: 1 };
  return { kind: last.kind, seed: last.seed, hue: last.hue, local: 1 };
}

/**
 * 渲染一帧为 **RGBA**（纯函数，可离线断言）。
 * @param tMs 相对整段起点的时间（毫秒）
 */
export function xuanRanZhen(o: VideoXuanXiang, tMs: number): Uint8Array {
  const g = guiFan(o);
  const { width: w, height: h } = g;
  const buf = new Uint8Array(w * h * 4);
  const sc = sceneAt(g, clamp(tMs, 0, g.durationMs));
  const rnd = prng(sc.seed);
  const p = sc.local;   // 场景内进度 0..1

  if (sc.kind === 'gradient') {
    /* 流动渐变：色相随时间推进，纵向明度渐变 */
    for (let y = 0; y < h; y++) {
      const v = 0.35 + 0.55 * (y / h);
      for (let x = 0; x < w; x++) {
        const hue = (sc.hue + p * 180 + (x / w) * 60) % 360;
        const [r, gg, b] = hsv(hue, 0.55, v);
        const i = (y * w + x) * 4;
        buf[i] = r; buf[i + 1] = gg; buf[i + 2] = b; buf[i + 3] = 255;
      }
    }
  } else if (sc.kind === 'particles') {
    /* 粒子：固定种子生成 N 个粒子，按闭式方程运动（无随机逐帧抖动 ⇒ 可复现） */
    const n = 90;
    const ps: Array<{ x0: number; y0: number; vx: number; vy: number; r: number; hue: number }> = [];
    for (let i = 0; i < n; i++) {
      ps.push({ x0: rnd(), y0: rnd(), vx: (rnd() - 0.5) * 0.6, vy: (rnd() - 0.5) * 0.6, r: 2 + rnd() * 6, hue: (sc.hue + rnd() * 90) % 360 });
    }
    for (let i = 0; i < w * h; i++) { const j = i * 4; buf[j] = 16; buf[j + 1] = 18; buf[j + 2] = 24; buf[j + 3] = 255; }
    for (const q of ps) {
      const cx = ((q.x0 + q.vx * p) % 1 + 1) % 1 * w;
      const cy = ((q.y0 + q.vy * p) % 1 + 1) % 1 * h;
      const [r, gg, b] = hsv(q.hue, 0.6, 0.95);
      const rad = Math.ceil(q.r);
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          if (dx * dx + dy * dy > q.r * q.r) continue;
          const x = Math.round(cx) + dx, y = Math.round(cy) + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const j = (y * w + x) * 4;
          buf[j] = r; buf[j + 1] = gg; buf[j + 2] = b; buf[j + 3] = 255;
        }
      }
    }
  } else if (sc.kind === 'wave') {
    /* 波形：多条正弦带，相位随时间推进 */
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        let s = 0;
        for (let k = 1; k <= 3; k++) s += Math.sin((u * k * 6 + p * 4 + k) * Math.PI) / k;
        const target = 0.5 + s * 0.22;
        const d = Math.abs(y / h - target);
        const v = d < 0.03 ? 0.95 : d < 0.09 ? 0.45 : 0.12;
        const [r, gg, b] = hsv((sc.hue + u * 40) % 360, 0.6, v);
        const j = (y * w + x) * 4;
        buf[j] = r; buf[j + 1] = gg; buf[j + 2] = b; buf[j + 3] = 255;
      }
    }
  } else {
    /* 色块节奏：按节拍切换的网格色块（确定性，无逐帧随机） */
    const cols = 8, rows = 5;
    const beat = Math.floor(p * 8);
    for (let y = 0; y < h; y++) {
      const ry = Math.floor((y / h) * rows);
      for (let x = 0; x < w; x++) {
        const rx = Math.floor((x / w) * cols);
        const idx = ry * cols + rx;
        const on = ((idx * 7 + beat * 3) % 5) !== 0;
        const hue = (sc.hue + idx * 11 + beat * 24) % 360;
        const [r, gg, b] = hsv(hue, on ? 0.65 : 0.15, on ? 0.9 : 0.2);
        const j = (y * w + x) * 4;
        buf[j] = r; buf[j + 1] = gg; buf[j + 2] = b; buf[j + 3] = 255;
      }
    }
  }
  return buf;
}

/* ══ MJPEG AVI 容器（纯代码写；不依赖任何编码器） ══ */

function u32(n: number): Buffer { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0, 0); return b; }
function u16(n: number): Buffer { const b = Buffer.alloc(2); b.writeUInt16LE(n & 0xffff, 0); return b; }
function fourcc(s: string): Buffer { return Buffer.from(s, 'ascii'); }
function chunk(id: string, data: Buffer): Buffer {
  const pad = data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0);
  return Buffer.concat([fourcc(id), u32(data.length), data, pad]);
}
function list(type: string, parts: Buffer[]): Buffer {
  const body = Buffer.concat([fourcc(type), ...parts]);
  return Buffer.concat([fourcc('LIST'), u32(body.length), body]);
}

/**
 * 把 JPEG 帧序列封成 **MJPEG AVI**。
 * @param jpegs 每帧的 JPEG 字节（由宿主 nativeImage.toJPEG 提供）
 */
export function gouJianAvi(jpegs: Buffer[], width: number, height: number, fps: number): Buffer {
  const n = jpegs.length;
  const usPerFrame = Math.round(1_000_000 / Math.max(1, fps));
  /* avih：MainAVIHeader（56 字节） */
  const avih = Buffer.concat([
    u32(usPerFrame), u32(0), u32(0), u32(0x10),   // dwMicroSecPerFrame / dwMaxBytesPerSec / dwPaddingGranularity / dwFlags(AVIF_HASINDEX)
    u32(n), u32(0), u32(1), u32(0),               // dwTotalFrames / dwInitialFrames / dwStreams / dwSuggestedBufferSize
    u32(width), u32(height), u32(0), u32(0), u32(0), u32(0),
  ]);
  /* strh：AVIStreamHeader（56 字节） */
  const strh = Buffer.concat([
    fourcc('vids'), fourcc('MJPG'),
    u32(0), u16(0), u16(0), u32(0), u32(1), u32(0),
    u32(n), u32(0), u32(0), u32(-1),
    u32(0), u32(0), u32(width), u32(height),
  ]);
  /* strf：BITMAPINFOHEADER（40 字节） */
  const strf = Buffer.concat([
    u32(40), u32(width), u32(height), u16(1), u16(24),
    fourcc('MJPG'), u32(width * height * 3), u32(0), u32(0), u32(0), u32(0),
  ]);
  const strl = list('strl', [chunk('strh', strh), chunk('strf', strf)]);
  const hdrl = list('hdrl', [chunk('avih', avih), strl]);

  const moviParts: Buffer[] = [];
  const idx: Buffer[] = [];
  let off = 4;   // 'movi'  FOURCC 之后开始计偏移
  for (const j of jpegs) {
    const c = chunk('00dc', j);
    moviParts.push(c);
    idx.push(Buffer.concat([fourcc('00dc'), u32(0x10), u32(off), u32(j.length)]));
    off += c.length;
  }
  const movi = list('movi', moviParts);
  const idx1 = chunk('idx1', Buffer.concat(idx));
  const body = Buffer.concat([fourcc('AVI '), hdrl, movi, idx1]);
  return Buffer.concat([fourcc('RIFF'), u32(body.length), body]);
}

export type HeChengJieGuo = { ok: true; avi: Buffer; frames: number; width: number; height: number; fps: number; durationMs: number } | { ok: false; error: string };

/**
 * 合成整段视频。
 * @param jpegOf 宿主注入的 JPEG 编码器（Electron: nativeImage.createFromBitmap(...).toJPEG(q)）
 */
export function heChengShiPin(
  o: VideoXuanXiang,
  jpegOf: (rgba: Uint8Array, width: number, height: number) => Buffer,
): HeChengJieGuo {
  const g = guiFan(o);
  const jpegs: Buffer[] = [];
  let total = 0;
  for (let i = 0; i < g.frames; i++) {
    const tMs = (i / g.fps) * 1000;
    const rgba = xuanRanZhen(o, tMs);
    const j = jpegOf(rgba, g.width, g.height);
    if (!j || !j.length) return { ok: false, error: 'jpeg-encode-failed' };
    total += j.length;
    if (total > ZUI_DA_ZI_JIE) return { ok: false, error: 'too-large' };
    jpegs.push(j);
  }
  return { ok: true, avi: gouJianAvi(jpegs, g.width, g.height, g.fps), frames: g.frames, width: g.width, height: g.height, fps: g.fps, durationMs: g.durationMs };
}
