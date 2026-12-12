/**
 * 录屏方案 A：**关键帧证据链**（给牛马用，不是给用户的录屏按钮）。
 *
 * 结构：
 *   <dir>/<id>/meta.json         任务、开始/结束、停止原因
 *   <dir>/<id>/actions.jsonl     每步：ts/seq/kind/tool/args摘要/ok/frame
 *   <dir>/<id>/frames/0001.png   关键帧（由注入的 capture 落盘）
 *   <dir>/<id>/summary.json      结束回执：条数/帧数/字节/sha256/时长
 *
 * 红线（在调用侧落实，模块本身也守）：
 *  - 目录只能由调用方给根目录，id 由本模块生成，**不接受外部路径**；
 *  - 截图失败不伪造：记为 frame=null + error，继续记录动作；
 *  - 单次帧数/字节有上限，超限停止采样但继续记动作。
 */

import { promises as fsp } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export type LuZhiTingZhiYuan = 'stopped' | 'max-frames' | 'max-bytes' | 'error' | 'running';

export interface ZhengJuXuanXiang {
  /** 根目录（调用方必须是 userData/agent-recordings 之类的白名单目录） */
  dir: string;
  now?: () => number;
  /** 截图：把当前屏幕写到 absPath；失败抛错即可（会被记为 frame-error） */
  capture?: (absPath: string) => Promise<void>;
  maxFrames?: number;
  maxBytes?: number;
  /** 是否在每次 action 时自动截一帧（默认 true） */
  autoFrame?: boolean;
}

export interface XingDongJiLu {
  seq: number;
  ts: number;
  kind: 'action' | 'marker' | 'frame' | 'error';
  tool?: string;
  label?: string;
  args?: Record<string, string>;
  ok?: boolean;
  frame?: string | null;
  error?: string;
}

export interface LuZhiZhuangTai {
  id: string;
  dir: string;
  running: boolean;
  tingZhiYuan: LuZhiTingZhiYuan;
  xingDong: number;
  zhen: number;
  bytes: number;
  startedAt: number;
  stoppedAt: number | null;
}

export interface LuZhiJieGuo extends LuZhiZhuangTai {
  sha256: string;
}

const ARG_MAX = 200;

function zhaiYao(args: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!args || typeof args !== 'object') return out;
  const o = args as Record<string, unknown>;
  let n = 0;
  for (const k of Object.keys(o)) {
    if (n >= 12) break;
    const v = o[k];
    if (v === undefined || v === null) continue;
    const s = typeof v === 'string' ? v : JSON.stringify(v);
    out[k] = String(s).slice(0, ARG_MAX);
    n++;
  }
  return out;
}

function anQuanId(): string {
  return 'rec-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
}

export class ZhengJuLuZhi {
  private opt: Required<Pick<ZhengJuXuanXiang, 'dir'>> & ZhengJuXuanXiang;
  private now: () => number;
  private id = '';
  private ziDir = '';
  private seq = 0;
  private zhen = 0;
  private bytes = 0;
  private startedAt = 0;
  private stoppedAt: number | null = null;
  private tingZhiYuan: LuZhiTingZhiYuan = 'running';
  private running = false;
  private framesDir = '';

  constructor(opt: ZhengJuXuanXiang) {
    this.opt = opt;
    this.now = opt.now || (() => Date.now());
  }

  zhuangTai(): LuZhiZhuangTai {
    return {
      id: this.id, dir: this.ziDir, running: this.running, tingZhiYuan: this.tingZhiYuan,
      xingDong: this.seq - this.zhen, zhen: this.zhen, bytes: this.bytes, startedAt: this.startedAt, stoppedAt: this.stoppedAt,
    };
  }

  /** 开始录制：建目录、写 meta。已在进行中 ⇒ 抛错（不静默复用） */
  async kaiShi(meta: { purpose: string; scope?: string; task?: string; by?: string }): Promise<LuZhiZhuangTai> {
    if (this.running) throw new Error('recording-already-running');
    const purpose = String(meta?.purpose || '').trim();
    if (!purpose) throw new Error('purpose-required');
    this.id = anQuanId();
    this.ziDir = path.join(this.opt.dir, this.id);
    this.framesDir = path.join(this.ziDir, 'frames');
    await fsp.mkdir(this.framesDir, { recursive: true });
    this.seq = 0;
    this.zhen = 0;
    this.bytes = 0;
    this.startedAt = this.now();
    this.stoppedAt = null;
    this.tingZhiYuan = 'running';
    this.running = true;
    await fsp.writeFile(path.join(this.ziDir, 'meta.json'), JSON.stringify({
      id: this.id, purpose, scope: String(meta.scope || 'screen'), task: String(meta.task || ''), by: String(meta.by || 'agent'),
      startedAt: this.startedAt, mode: 'evidence',
    }, null, 2), 'utf8');
    return this.zhuangTai();
  }

  private async append(row: XingDongJiLu): Promise<void> {
    const line = JSON.stringify(row) + '\n';
    await fsp.appendFile(path.join(this.ziDir, 'actions.jsonl'), line, 'utf8');
    this.bytes += Buffer.byteLength(line);
  }

  private chaoXian(): LuZhiTingZhiYuan | null {
    if ((this.opt.maxFrames || 0) > 0 && this.zhen >= this.opt.maxFrames!) return 'max-frames';
    if ((this.opt.maxBytes || 0) > 0 && this.bytes >= this.opt.maxBytes!) return 'max-bytes';
    return null;
  }

  /** 截一帧（不抛给调用方；失败记 error 行） */
  async jieZhen(label?: string): Promise<string | null> {
    if (!this.running) return null;
    const yue = this.chaoXian();
    if (yue) { this.tingZhiYuan = yue; return null; }
    if (!this.opt.capture) return null;
    this.zhen++;
    const rel = 'frames/' + String(this.zhen).padStart(4, '0') + '.png';
    const abs = path.join(this.ziDir, rel);
    try {
      await this.opt.capture(abs);
      const st = await fsp.stat(abs).catch(() => null);
      if (st) this.bytes += st.size;
      this.seq++;
      await this.append({ seq: this.seq, ts: this.now(), kind: 'frame', label: String(label || ''), frame: rel, ok: true });
      return rel;
    } catch (e) {
      this.seq++;
      await this.append({ seq: this.seq, ts: this.now(), kind: 'error', label: String(label || ''), frame: null, ok: false, error: String((e as Error)?.message || e).slice(0, 200) });
      return null;
    }
  }

  /**
   * 记录一次动作。autoFrame（默认开）⇒ 动作前后各一帧由调用方控制：
   * 这里只截「动作后」一帧，避免一次动作两帧把上限吃满。
   */
  async xingDong(tool: string, args: unknown, ok: boolean, label?: string): Promise<XingDongJiLu> {
    if (!this.running) throw new Error('recording-not-running');
    this.seq++;
    let frame: string | null = null;
    if (this.opt.autoFrame !== false && this.opt.capture) frame = await this.jieZhen(label || tool);
    const row: XingDongJiLu = {
      seq: this.seq, ts: this.now(), kind: 'action', tool: String(tool || '').slice(0, 80),
      label: String(label || '').slice(0, 200), args: zhaiYao(args), ok: ok === true, frame,
    };
    await this.append(row);
    return row;
  }

  /** 关键点标记（用于事后跳转/剪辑） */
  async biaoJi(label: string, extra?: Record<string, string>): Promise<void> {
    if (!this.running) throw new Error('recording-not-running');
    this.seq++;
    await this.append({ seq: this.seq, ts: this.now(), kind: 'marker', label: String(label || '').slice(0, 200), args: zhaiYao(extra) });
  }

  /** 结束：写 summary.json，返回回执（含总 sha256） */
  async jieShu(yuan: LuZhiTingZhiYuan = 'stopped'): Promise<LuZhiJieGuo> {
    if (!this.running) return { ...this.zhuangTai(), sha256: '' };
    this.running = false;
    this.stoppedAt = this.now();
    this.tingZhiYuan = yuan;
    const files: string[] = [];
    for (const f of await fsp.readdir(this.framesDir).catch(() => [] as string[])) if (/^\d{4}\.png$/.test(f)) files.push(path.join(this.framesDir, f));
    const h = crypto.createHash('sha256');
    const ap = path.join(this.ziDir, 'actions.jsonl');
    try { h.update(await fsp.readFile(ap)); } catch { /* 无动作文件：哈希空 */ }
    for (const f of files.sort()) { try { h.update(await fsp.readFile(f)); } catch { /* 单帧读失败不中断 */ } }
    const sha256 = h.digest('hex');
    const r: LuZhiJieGuo = { ...this.zhuangTai(), sha256 };
    await fsp.writeFile(path.join(this.ziDir, 'summary.json'), JSON.stringify({ ...r, frames: files.length }, null, 2), 'utf8');
    return r;
  }
}

/** 录制根目录：只允许 userData 下的固定子目录（调用方拼好后传入，此处只做语义校验） */
export function luZhiMuLuXiaoYan(root: string, userData: string): string {
  const r = path.resolve(root);
  const u = path.resolve(userData);
  if (!r.startsWith(u + path.sep)) throw new Error('recording-dir-outside-userdata');
  return r;
}
