/**
 * 录屏给牛马用（Electron 侧控制面）：方案 A（关键帧证据链）+ 方案 B（按需视频 webm）。
 *
 * 工具面（4 个，统一由宿主注册）：
 *   screen_record_start  { purpose(必填), mode:'evidence'|'video', scope?, fps?, maxSeconds? }
 *   screen_record_marker { label }
 *   screen_record_stop   {}
 *   screen_record_status {}
 *
 * 红线：
 *  - purpose 必填并进审计；不静默录制；同一时刻只允许一个录制；
 *  - 默认无音频、默认 720p/12fps、单次有时长/体积上限；
 *  - 文件只能落在 userData/agent-recordings；录制失败如实返回，不伪造产物。
 */

import { promises as fsp } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import { BrowserWindow, desktopCapturer, screen, session } from 'electron';
import { ZhengJuLuZhi, luZhiMuLuXiaoYan, type LuZhiJieGuo, type LuZhiZhuangTai } from './lu-ping-zheng-ju.js';
import { ShiPinFenPian, gouJianLuZhiHtml, type ShiPinJieGuo, type ShiPinZhuangTai } from './lu-ping-shi-pin.js';

export interface LuPingStartOpt {
  purpose: string;
  mode?: 'evidence' | 'video';
  scope?: string;
  fps?: number;
  maxSeconds?: number;
  task?: string;
  by?: string;
}

export interface LuPingFanKui {
  ok: boolean;
  mode?: 'evidence' | 'video';
  id?: string;
  error?: string;
  state?: LuZhiZhuangTai | ShiPinZhuangTai;
}

export interface LuPingKongZhi {
  start(opt: LuPingStartOpt): Promise<LuPingFanKui>;
  marker(label: string, extra?: Record<string, string>): Promise<{ ok: boolean; error?: string }>;
  stop(): Promise<{ ok: boolean; evidence?: LuZhiJieGuo; video?: ShiPinJieGuo; error?: string }>;
  status(): Record<string, unknown>;
  /** Computer Use 动作后自动记一条（录制中才生效；未录制直接忽略） */
  hookCu(tool: string, args: unknown, ok: boolean): Promise<void>;
}

const MU_LU = 'agent-recordings';

function zhengJuMuLu(userData: string): string {
  return luZhiMuLuXiaoYan(path.join(userData, MU_LU, 'evidence'), userData);
}
function shiPinMuLu(userData: string): string {
  return luZhiMuLuXiaoYan(path.join(userData, MU_LU, 'video'), userData);
}

/** 抓主屏 → 写 PNG；失败抛错（调用方记为 frame-error） */
async function zhuaPingXie(absPath: string): Promise<void> {
  const disp = screen.getPrimaryDisplay();
  /* 证据链不需要原分辨率：固定 1280×720 抓取，避免 4K/多倍缩放机器上 getSources 过慢或返回空缩略图。 */
  const sources = await Promise.race([
    desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1280, height: 720 } }),
    new Promise<never>((_, rej) => setTimeout(() => rej(new Error('capture-timeout')), 15000)),
  ]);
  const src = sources.find((x) => x.display_id === String(disp.id)) || sources[0];
  if (!src) throw new Error('no-screen');
  let img = src.thumbnail;
  const sz = img.getSize();
  if (sz.width > 1280) img = img.resize({ width: 1280 });
  const png = img.toPNG();
  if (!png.length) throw new Error('empty-png');
  await fsp.writeFile(absPath, png);
}

interface ShiPinHuoDong {
  win: BrowserWindow | null;
  srv: http.Server | null;
  port: number;
  token: string;
  fenPian: ShiPinFenPian;
  started: boolean;
  error: string;
  stopped: Promise<void>;
  resolveStopped: (() => void) | null;
}

export function chuangJianLuPingKongZhi(deps: { userData: string; audit?: (op: string, d: unknown) => void }): LuPingKongZhi {
  let zhengJu: ZhengJuLuZhi | null = null;
  let shiPin: ShiPinHuoDong | null = null;
  let moShi: 'evidence' | 'video' | null = null;

  function qingLiShiPin(): void {
    if (!shiPin) return;
    try { shiPin.srv?.close(); } catch { /* noop */ }
    try { if (shiPin.win && !shiPin.win.isDestroyed()) shiPin.win.destroy(); } catch { /* noop */ }
    shiPin = null;
  }

  async function kaiShiShiPin(opt: LuPingStartOpt): Promise<LuPingFanKui> {
    const dir = shiPinMuLu(deps.userData);
    await fsp.mkdir(dir, { recursive: true });
    const fenPian = new ShiPinFenPian({ dir, maxBytes: 500 * 1024 * 1024, maxSeconds: Math.max(10, Math.min(600, Number(opt.maxSeconds) || 600)) });
    const st = await fenPian.kaiShi({ purpose: opt.purpose, scope: opt.scope || 'screen', fps: opt.fps || 12, task: opt.task });
    const token = crypto.randomBytes(16).toString('hex');
    let resolveStopped: (() => void) | null = null;
    const stopped = new Promise<void>((res) => { resolveStopped = res; });
    const holder: ShiPinHuoDong = { win: null, srv: null, port: 0, token, fenPian, started: false, error: '', stopped, resolveStopped };

    const srv = http.createServer((req, res) => {
      try {
        const u = new URL(req.url || '/', 'http://127.0.0.1');
        if (u.searchParams.get('t') !== token) { res.statusCode = 403; res.end('no'); return; }
        const chunks: Buffer[] = [];
        req.on('data', (d: Buffer) => { if (chunks.reduce((n, b) => n + b.length, 0) < 32 * 1024 * 1024) chunks.push(d); });
        req.on('end', () => {
          const body = Buffer.concat(chunks);
          if (u.pathname === '/chunk') { void fenPian.append(body).catch(() => { /* 落盘失败在 stop 回执里体现 */ }); }
          else if (u.pathname === '/started') { holder.started = true; }
          else if (u.pathname === '/error') { holder.error = body.toString('utf8').slice(0, 300); }
          else if (u.pathname === '/stopped') { holder.resolveStopped?.(); }
          res.statusCode = 204;
          res.end();
        });
      } catch { try { res.statusCode = 500; res.end(); } catch { /* noop */ } }
    });
    await new Promise<void>((res, rej) => {
      srv.once('error', rej);
      srv.listen(0, '127.0.0.1', () => res());
    });
    const addr = srv.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    holder.srv = srv;
    holder.port = port;

    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } });
    const disp = screen.getPrimaryDisplay();
    const src = sources.find((x) => x.display_id === String(disp.id)) || sources[0];
    if (!src) { qingLiShiPin(); try { srv.close(); } catch { /* noop */ } return { ok: false, error: 'no-screen' }; }

    /* 独立的 session：只给录制页开 media 权限，不影响主窗口与其它页面。 */
    const part = session.fromPartition('warmy-rec-' + crypto.randomBytes(4).toString('hex'), { cache: false });
    try {
      part.setPermissionRequestHandler((_wc, permission, cb) => cb(permission === 'media' || permission === 'display-capture'));
      part.setPermissionCheckHandler((_wc, permission) => permission === 'media' || permission === 'display-capture');
    } catch { /* 老版本不支持就靠默认 */ }
    const win = new BrowserWindow({
      show: false, width: 480, height: 320, skipTaskbar: true, focusable: false,
      webPreferences: { session: part, backgroundThrottling: false, nodeIntegration: false, contextIsolation: true, sandbox: true },
    });
    holder.win = win;
    const htmlFile = path.join(dir, st.id, 'recorder.html');
    await fsp.writeFile(htmlFile, gouJianLuZhiHtml({ sourceId: src.id, port, token, fps: opt.fps || 12 }), 'utf8');
    try { await win.loadFile(htmlFile); } catch (e) {
      qingLiShiPin(); try { srv.close(); } catch { /* noop */ }
      return { ok: false, error: 'recorder-load-failed: ' + String((e as Error)?.message || e).slice(0, 120) };
    }
    const limit = Date.now() + 10000;
    while (!holder.started && !holder.error && Date.now() < limit) await new Promise((r) => setTimeout(r, 120));
    if (!holder.started) {
      const cuo = holder.error || 'recorder-not-started';
      try { await fenPian.jieShu('error'); } catch { /* noop */ }
      qingLiShiPin();
      return { ok: false, error: cuo };
    }
    shiPin = holder;
    moShi = 'video';
    deps.audit?.('recording.start', { mode: 'video', id: st.id, purpose: opt.purpose, fps: opt.fps || 12 });
    return { ok: true, mode: 'video', id: st.id, state: st };
  }

  return {
    async start(opt) {
      if (moShi) return { ok: false, error: 'recording-already-running: ' + moShi };
      const purpose = String(opt?.purpose || '').trim();
      if (!purpose) return { ok: false, error: 'purpose-required' };
      const mode = opt.mode === 'video' ? 'video' : 'evidence';
      if (mode === 'video') return kaiShiShiPin({ ...opt, purpose });
      const dir = zhengJuMuLu(deps.userData);
      await fsp.mkdir(dir, { recursive: true });
      zhengJu = new ZhengJuLuZhi({ dir, capture: zhuaPingXie, maxFrames: Math.max(20, Math.min(2000, Math.floor((Number(opt.maxSeconds) || 600) / 2) * 12)), maxBytes: 300 * 1024 * 1024 });
      const st = await zhengJu.kaiShi({ purpose, scope: opt.scope || 'screen', task: opt.task, by: opt.by || 'agent' });
      moShi = 'evidence';
      deps.audit?.('recording.start', { mode: 'evidence', id: st.id, purpose });
      return { ok: true, mode: 'evidence', id: st.id, state: st };
    },

    async marker(label, extra) {
      if (moShi === 'evidence' && zhengJu) {
        try {
          /* 标记点自带一帧画面：事后能直接看到“标记时屏幕上是什么”。 */
          await zhengJu.jieZhen('marker:' + String(label || '').slice(0, 60));
          await zhengJu.biaoJi(label, extra);
          return { ok: true };
        } catch (e) { return { ok: false, error: String((e as Error)?.message || e) }; }
      }
      if (moShi === 'video' && shiPin) {
        /* 视频模式：标记写进 summary 旁的时间线文件（不打断录制） */
        try {
          const line = JSON.stringify({ ts: Date.now(), label: String(label || '').slice(0, 200), extra: extra || {} }) + '\n';
          const f = path.join(path.dirname(shiPin.fenPian.zhuangTai().dir), 'markers.jsonl');
          await fsp.appendFile(f, line, 'utf8');
          return { ok: true };
        } catch (e) { return { ok: false, error: String((e as Error)?.message || e) }; }
      }
      return { ok: false, error: 'recording-not-running' };
    },

    async stop() {
      if (moShi === 'evidence' && zhengJu) {
        const r = await zhengJu.jieShu('stopped');
        zhengJu = null; moShi = null;
        deps.audit?.('recording.stop', { mode: 'evidence', id: r.id, frames: r.zhen, bytes: r.bytes, sha256: r.sha256 });
        return { ok: true, evidence: r };
      }
      if (moShi === 'video' && shiPin) {
        try { await shiPin.win?.webContents.executeJavaScript('window.__stop && window.__stop()', true); } catch { /* 窗口可能已崩 */ }
        await Promise.race([shiPin.stopped, new Promise<void>((r) => setTimeout(r, 4000))]);
        const yuan = shiPin.fenPian.zhuangTai().tingZhiYuan === 'max-bytes' ? 'max-bytes' as const
          : shiPin.fenPian.zhuangTai().tingZhiYuan === 'max-seconds' ? 'max-seconds' as const : 'stopped' as const;
        const r = await shiPin.fenPian.jieShu(yuan);
        qingLiShiPin();
        moShi = null;
        deps.audit?.('recording.stop', { mode: 'video', id: r.id, bytes: r.bytes, sha256: r.sha256, durationMs: r.durationMs });
        return { ok: true, video: r };
      }
      return { ok: false, error: 'recording-not-running' };
    },

    status() {
      if (moShi === 'evidence' && zhengJu) return { ok: true, mode: 'evidence', ...zhengJu.zhuangTai() };
      if (moShi === 'video' && shiPin) return { ok: true, mode: 'video', ...shiPin.fenPian.zhuangTai(), recorder: shiPin.started };
      return { ok: true, mode: null, running: false };
    },

    async hookCu(tool, args, ok) {
      if (moShi !== 'evidence' || !zhengJu) return;
      try { await zhengJu.xingDong(tool, args, ok); } catch { /* 录制失败不影响 CU */ }
    },
  };
}

/** 宿主工具规格（与 work-tools 同形状，避免跨包类型依赖） */
export function luPingToolSpecs(): Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }> {
  return [
    {
      type: 'function',
      function: {
        name: 'screen_record_start',
        description: '开始录屏（给牛马自己做证据/演示用）。purpose 必填（写清为什么要录，会进审计）。'
          + 'mode=evidence（默认）记录关键帧+动作时间线，体积小、可逐步回看；mode=video 录连续视频（720p/默认12fps/无音频，上限10分钟）。'
          + '同一时刻只能有一个录制；用户可随时要求停止。',
        parameters: {
          type: 'object',
          properties: {
            purpose: { type: 'string', description: '录制目的（必填，进审计，例如：记录删除30个旧文件的过程供用户复核）' },
            mode: { type: 'string', enum: ['evidence', 'video'], description: 'evidence=关键帧证据链（默认）；video=连续视频 webm' },
            scope: { type: 'string', enum: ['screen', 'window'], description: '录制范围，默认 screen（当前实现抓主屏）' },
            fps: { type: 'number', description: 'video 模式的帧率（5–20，默认 12）' },
            maxSeconds: { type: 'number', description: '最长录制秒数（10–600，默认 600）' },
          },
          required: ['purpose'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'screen_record_marker',
        description: '在正在进行的录屏里打一个关键点标记（例如“点击删除按钮”），事后可按时跳转。没有录制时返回错误，不报假成功。',
        parameters: { type: 'object', properties: { label: { type: 'string', description: '标记文字' } }, required: ['label'] },
      },
    },
    {
      type: 'function',
      function: {
        name: 'screen_record_stop',
        description: '停止当前录屏并返回回执（路径/帧数或视频字节/时长/sha256）。没有录制时返回错误。',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    },
    {
      type: 'function',
      function: {
        name: 'screen_record_status',
        description: '查看当前是否有录制、模式、已录帧数/字节/已录时长。',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    },
  ];
}
