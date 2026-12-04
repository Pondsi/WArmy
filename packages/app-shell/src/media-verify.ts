/**
 * R338（吸收 A5/A11/A12）：媒体产物**自动校验** + 编码参数常量 + 抽帧。
 *
 * 为什么要有这一层：门禁/探针验的是「代码行为」，这里验的是「生成出来的产物」——
 * 尺寸/色值/时长/帧数/编码参数/文件魔数。生成跑通 ≠ 产物合格。
 *
 * A11 编码参数清单（固化成常量，不靠模型或用户记住）：
 *  · 宽高必须**偶数**（h264 直接报错；MJPEG 也按偶数出，避免下游转码翻车）；
 *  · 像素格式 yuv420p 等价（MJPEG 基线 JPEG 默认 4:2:0；若用 ffmpeg 转 h264 必须显式 -pix_fmt yuv420p）；
 *  · faststart 等价（moov/索引前置或可流式）：AVI 的 idx1 在尾部是容器固有结构，
 *    聊天内播放走本地文件不受影响；若转 MP4 必须 -movflags +faststart；
 *  · 帧率声明与真实帧数/时长自洽（fps × duration ≈ frameCount）。
 *
 * A12 可复现：抽帧是**纯函数**（同一字节必得同一帧），不含随机数。
 */

/** A11：编码硬参数（校验与生成都引用这一份） */
export const BIAN_MA_YING_CAN_SHU = {
  kuanGaoBiXuOuShu: true,
  xiangSuGeShi: 'yuv420p-equivalent',
  mp4BiXuFaststart: true,
  fpsZiQiaRongCha: 0.02,
} as const;

export type ChanWuLei = 'image' | 'video' | 'audio';

export interface ChanWuShiShi {
  lei: ChanWuLei;
  geShi: string;
  kuan?: number;
  gao?: number;
  fps?: number;
  zhenShu?: number;
  shiChangMiao?: number;
  caiYangLv?: number;
  shengDao?: number;
  weiShen?: number;
  fengZhiDbfs?: number;
  ouShuKuanGao?: boolean;
}

export interface YanChanWuJieGuo {
  ok: boolean;
  shiShi: ChanWuShiShi | null;
  wenTi: string[];
}

function du32(b: Uint8Array, o: number): number {
  return ((b[o] ?? 0) | ((b[o + 1] ?? 0) << 8) | ((b[o + 2] ?? 0) << 16) | ((b[o + 3] ?? 0) << 24)) >>> 0;
}
function du32be(b: Uint8Array, o: number): number {
  return (((b[o] ?? 0) << 24) | ((b[o + 1] ?? 0) << 16) | ((b[o + 2] ?? 0) << 8) | (b[o + 3] ?? 0)) >>> 0;
}
function du16(b: Uint8Array, o: number): number {
  return (b[o] ?? 0) | ((b[o + 1] ?? 0) << 8);
}
function siZi(b: Uint8Array, o: number): string {
  return String.fromCharCode(b[o] ?? 0, b[o + 1] ?? 0, b[o + 2] ?? 0, b[o + 3] ?? 0);
}

/** PNG / JPEG 尺寸（只读头，不解码） */
export function yanTuPian(b: Uint8Array): ChanWuShiShi | null {
  if (b.length > 24 && siZi(b, 0) === '\x89PNG') {
    return { lei: 'image', geShi: 'png', kuan: du32be(b, 16), gao: du32be(b, 20), ouShuKuanGao: (du32be(b, 16) % 2 === 0) && (du32be(b, 20) % 2 === 0) };
  }
  if (b.length > 4 && b[0] === 0xFF && b[1] === 0xD8) {
    let o = 2;
    while (o + 9 < b.length) {
      if (b[o] !== 0xFF) { o += 1; continue; }
      const ma = b[o + 1] ?? 0;
      if (ma === 0xD8 || ma === 0x01 || (ma >= 0xD0 && ma <= 0xD7)) { o += 2; continue; }
      const len = (b[o + 2] ?? 0) * 256 + (b[o + 3] ?? 0);
      if (ma >= 0xC0 && ma <= 0xCF && ma !== 0xC4 && ma !== 0xC8 && ma !== 0xCC) {
        const gao = (b[o + 5] ?? 0) * 256 + (b[o + 6] ?? 0);
        const kuan = (b[o + 7] ?? 0) * 256 + (b[o + 8] ?? 0);
        return { lei: 'image', geShi: 'jpeg', kuan, gao, ouShuKuanGao: kuan % 2 === 0 && gao % 2 === 0 };
      }
      if (len < 2) return null;
      o += 2 + len;
    }
  }
  return null;
}

/** WAV：采样率/声道/位深/时长/峰值 dBFS（16-bit PCM） */
export function yanWav(b: Uint8Array): ChanWuShiShi | null {
  if (b.length < 44 || siZi(b, 0) !== 'RIFF' || siZi(b, 8) !== 'WAVE') return null;
  let o = 12;
  let fmt: { shengDao: number; caiYangLv: number; weiShen: number; blockAlign: number } | null = null;
  let shuJuChang = 0;
  let shuJuOff = 0;
  while (o + 8 <= b.length) {
    const id = siZi(b, o);
    const len = du32(b, o + 4);
    if (id === 'fmt ') {
      fmt = { shengDao: du16(b, o + 10), caiYangLv: du32(b, o + 12), blockAlign: du16(b, o + 20), weiShen: du16(b, o + 22) };
    } else if (id === 'data') {
      shuJuChang = Math.min(len, b.length - o - 8);
      shuJuOff = o + 8;
    }
    o += 8 + len + (len % 2);
  }
  if (!fmt || !fmt.caiYangLv || !fmt.blockAlign) return null;
  const zhenShu = Math.floor(shuJuChang / fmt.blockAlign);
  const shiChangMiao = zhenShu / fmt.caiYangLv;
  let feng = 0;
  if (fmt.weiShen === 16) {
    for (let i = shuJuOff; i + 1 < shuJuOff + shuJuChang; i += 2) {
      let v = (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
      if (v > 32767) v -= 65536;
      const a = Math.abs(v);
      if (a > feng) feng = a;
    }
  }
  const fengZhiDbfs = feng > 0 ? 20 * Math.log10(feng / 32768) : -Infinity;
  return { lei: 'audio', geShi: 'wav', caiYangLv: fmt.caiYangLv, shengDao: fmt.shengDao, weiShen: fmt.weiShen, zhenShu, shiChangMiao, fengZhiDbfs };
}

/** AVI（MJPEG）：宽高/fps/帧数/时长 + 是否偶数宽高 */
export function yanAvi(b: Uint8Array): ChanWuShiShi | null {
  if (b.length < 32 || siZi(b, 0) !== 'RIFF' || siZi(b, 8) !== 'AVI ') return null;
  let kuan = 0, gao = 0, meiZhenWeiMiao = 0, zongZhen = 0;
  let zhenShu = 0;
  let o = 12;
  while (o + 8 <= b.length) {
    const id = siZi(b, o);
    const len = du32(b, o + 4);
    if (id === 'LIST') {
      const lei = siZi(b, o + 8);
      if (lei === 'hdrl') {
        let p = o + 12;
        const mo = o + 8 + len;
        while (p + 8 <= mo) {
          const cid = siZi(b, p);
          const clen = du32(b, p + 4);
          if (cid === 'avih' && clen >= 40) {
            meiZhenWeiMiao = du32(b, p + 8);
            zongZhen = du32(b, p + 24);
            kuan = du32(b, p + 40);
            gao = du32(b, p + 44);
          }
          p += 8 + clen + (clen % 2);
        }
      } else if (lei === 'movi') {
        let p = o + 12;
        const mo = o + 8 + len;
        while (p + 8 <= mo) {
          const cid = siZi(b, p);
          const clen = du32(b, p + 4);
          if (cid === '00dc' && clen > 0) zhenShu += 1;
          p += 8 + clen + (clen % 2);
        }
      }
    }
    o += 8 + len + (len % 2);
  }
  if (!kuan || !gao) return null;
  const fps = meiZhenWeiMiao > 0 ? 1_000_000 / meiZhenWeiMiao : 0;
  const shi = zhenShu > 0 && fps > 0 ? zhenShu / fps : 0;
  return { lei: 'video', geShi: 'mjpeg-avi', kuan, gao, fps, zhenShu: zhenShu || zongZhen, shiChangMiao: shi, ouShuKuanGao: kuan % 2 === 0 && gao % 2 === 0 };
}

/** A1：从 MJPEG AVI 里**等间隔**抽 n 帧（纯函数，含首尾附近的关键帧，不只抽首帧） */
export function chouZhenAvi(b: Uint8Array, n: number): Uint8Array[] {
  const zhen: Uint8Array[] = [];
  let o = 12;
  while (o + 8 <= b.length) {
    const id = siZi(b, o);
    const len = du32(b, o + 4);
    if (id === 'LIST' && siZi(b, o + 8) === 'movi') {
      let p = o + 12;
      const mo = o + 8 + len;
      while (p + 8 <= mo) {
        const cid = siZi(b, p);
        const clen = du32(b, p + 4);
        if (cid === '00dc' && clen > 0) zhen.push(b.subarray(p + 8, p + 8 + clen));
        p += 8 + clen + (clen % 2);
      }
    }
    o += 8 + len + (len % 2);
  }
  const yao = Math.max(1, Math.min(8, Math.floor(n) || 3));
  if (zhen.length <= yao) return zhen;
  const chu: Uint8Array[] = [];
  for (let i = 0; i < yao; i++) {
    const idx = Math.round((i * (zhen.length - 1)) / (yao - 1));
    chu.push(zhen[idx] as Uint8Array);
  }
  return chu;
}

/** A5：产物级校验。expect 给了就逐项比对；没给只验自洽与硬参数。 */
export function yanChanWu(b: Uint8Array, lei: ChanWuLei, expect?: { kuan?: number; gao?: number; fps?: number; shiChangMiao?: number }): YanChanWuJieGuo {
  const wenTi: string[] = [];
  let shiShi: ChanWuShiShi | null = null;
  if (lei === 'image') shiShi = yanTuPian(b);
  else if (lei === 'audio') shiShi = yanWav(b);
  else shiShi = yanAvi(b);
  if (!shiShi) return { ok: false, shiShi: null, wenTi: ['魔数/容器不对：不是合格的 ' + lei + ' 产物'] };
  if (shiShi.ouShuKuanGao === false) wenTi.push('宽高不是偶数（A11 硬参数）');
  if (expect?.kuan && shiShi.kuan !== expect.kuan) wenTi.push(`宽 ${shiShi.kuan} ≠ 期望 ${expect.kuan}`);
  if (expect?.gao && shiShi.gao !== expect.gao) wenTi.push(`高 ${shiShi.gao} ≠ 期望 ${expect.gao}`);
  if (lei === 'video') {
    if (!shiShi.zhenShu || shiShi.zhenShu < 1) wenTi.push('没有帧');
    if (expect?.fps && shiShi.fps && Math.abs(shiShi.fps - expect.fps) / expect.fps > BIAN_MA_YING_CAN_SHU.fpsZiQiaRongCha) wenTi.push(`fps ${shiShi.fps.toFixed(2)} ≠ 期望 ${expect.fps}`);
    if (expect?.shiChangMiao && shiShi.shiChangMiao && Math.abs(shiShi.shiChangMiao - expect.shiChangMiao) > Math.max(0.2, expect.shiChangMiao * 0.1)) wenTi.push(`时长 ${shiShi.shiChangMiao.toFixed(2)}s ≠ 期望 ${expect.shiChangMiao}s`);
    if (shiShi.fps && shiShi.zhenShu && shiShi.shiChangMiao) {
      const ziQia = shiShi.fps * shiShi.shiChangMiao;
      if (Math.abs(ziQia - shiShi.zhenShu) > Math.max(1, shiShi.zhenShu * 0.02)) wenTi.push('fps×时长 与帧数不自洽');
    }
  }
  if (lei === 'audio') {
    if (!shiShi.shiChangMiao || shiShi.shiChangMiao <= 0) wenTi.push('时长为 0');
    if (expect?.shiChangMiao && shiShi.shiChangMiao && Math.abs(shiShi.shiChangMiao - expect.shiChangMiao) > Math.max(0.15, expect.shiChangMiao * 0.1)) wenTi.push(`时长 ${shiShi.shiChangMiao.toFixed(2)}s ≠ 期望 ${expect.shiChangMiao}s`);
    if (typeof shiShi.fengZhiDbfs === 'number' && shiShi.fengZhiDbfs > -0.5) wenTi.push('峰值超过 -0.5 dBFS（会削波）');
  }
  return { ok: wenTi.length === 0, shiShi, wenTi };
}

/** A6：量 WAV 时长（零依赖，不用 ffprobe）——逐句 TTS 后定分镜用 */
export function liangWavShiChang(b: Uint8Array): number {
  const s = yanWav(b);
  return s?.shiChangMiao ?? 0;
}
