/**
 * 录屏方案 B：**按需视频**（隐藏渲染窗 + desktopCapturer + MediaRecorder → webm）。
 *
 * 本文件只放可复用、可测的部分：
 *  - `ShiPinFenPian`：分片落盘 + 停止时按序合并 + sha256/字节/时长回执；
 *  - `gouJianLuZhiHtml`：录制页 HTML（在隐藏窗里跑 getUserMedia/MediaRecorder，分片 POST 回主进程）。
 *
 * Electron 侧（建隐藏窗、setDisplayMediaRequestHandler、本地接收服务）在 electron-main 接入；
 * 这样纯逻辑不依赖 Electron，门禁脚本能直接跑。
 *
 * 红线：默认无音频、默认 720p/12fps、单次时长与字节有上限；停止失败也要留下 `.part` 供恢复。
 */

import { promises as fsp } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface ShiPinXuanXiang {
  dir: string;
  now?: () => number;
  maxBytes?: number;
  maxSeconds?: number;
}

export interface ShiPinZhuangTai {
  id: string;
  dir: string;
  running: boolean;
  parts: number;
  bytes: number;
  startedAt: number;
  stoppedAt: number | null;
  tingZhiYuan: 'running' | 'stopped' | 'max-bytes' | 'max-seconds' | 'error';
}

export interface ShiPinJieGuo extends ShiPinZhuangTai {
  file: string;
  sha256: string;
  durationMs: number;
}

export class ShiPinFenPian {
  private opt: ShiPinXuanXiang;
  private now: () => number;
  private id = '';
  private ziDir = '';
  private partsDir = '';
  private parts: string[] = [];
  private bytes = 0;
  private startedAt = 0;
  private stoppedAt: number | null = null;
  private running = false;
  private tingZhiYuan: ShiPinZhuangTai['tingZhiYuan'] = 'running';

  constructor(opt: ShiPinXuanXiang) {
    this.opt = opt;
    this.now = opt.now || (() => Date.now());
  }

  zhuangTai(): ShiPinZhuangTai {
    return {
      id: this.id, dir: this.ziDir, running: this.running, parts: this.parts.length, bytes: this.bytes,
      startedAt: this.startedAt, stoppedAt: this.stoppedAt, tingZhiYuan: this.tingZhiYuan,
    };
  }

  async kaiShi(meta: { purpose: string; scope?: string; fps?: number; task?: string }): Promise<ShiPinZhuangTai> {
    if (this.running) throw new Error('recording-already-running');
    const purpose = String(meta?.purpose || '').trim();
    if (!purpose) throw new Error('purpose-required');
    this.id = 'vid-' + Date.now().toString(36) + '-' + crypto.randomBytes(4).toString('hex');
    this.ziDir = path.join(this.opt.dir, this.id);
    this.partsDir = path.join(this.ziDir, 'parts');
    await fsp.mkdir(this.partsDir, { recursive: true });
    this.parts = [];
    this.bytes = 0;
    this.startedAt = this.now();
    this.stoppedAt = null;
    this.running = true;
    this.tingZhiYuan = 'running';
    await fsp.writeFile(path.join(this.ziDir, 'meta.json'), JSON.stringify({
      id: this.id, purpose, scope: String(meta.scope || 'window'), fps: Number(meta.fps) || 12,
      task: String(meta.task || ''), startedAt: this.startedAt, mode: 'video',
    }, null, 2), 'utf8');
    return this.zhuangTai();
  }

  /** 追加一片（MediaRecorder timeslice 回调）。超限则拒收并标记停止原因。 */
  async append(buf: Buffer): Promise<boolean> {
    if (!this.running) return false;
    if (this.opt.maxBytes && this.bytes + buf.length > this.opt.maxBytes) { this.tingZhiYuan = 'max-bytes'; return false; }
    if (this.opt.maxSeconds && (this.now() - this.startedAt) / 1000 > this.opt.maxSeconds) { this.tingZhiYuan = 'max-seconds'; return false; }
    const f = path.join(this.partsDir, String(this.parts.length + 1).padStart(5, '0') + '.part');
    await fsp.writeFile(f, buf);
    this.parts.push(f);
    this.bytes += buf.length;
    return true;
  }

  /** 停止：按序合并成单文件 webm，写 summary，返回回执 */
  async jieShu(yuan: ShiPinZhuangTai['tingZhiYuan'] = 'stopped'): Promise<ShiPinJieGuo> {
    if (!this.running) {
      const file = path.join(this.ziDir, 'recording.webm');
      const sha256 = await this.hashFile(file);
      return { ...this.zhuangTai(), file, sha256, durationMs: 0 };
    }
    this.running = false;
    this.stoppedAt = this.now();
    this.tingZhiYuan = yuan;
    const file = path.join(this.ziDir, 'recording.webm');
    const h = crypto.createHash('sha256');
    const fh = await fsp.open(file, 'w');
    try {
      for (const p of this.parts) {
        const b = await fsp.readFile(p);
        h.update(b);
        await fh.write(b);
      }
    } finally { await fh.close(); }
    const sha256 = h.digest('hex');
    const durationMs = Math.max(0, (this.stoppedAt || this.startedAt) - this.startedAt);
    const r: ShiPinJieGuo = { ...this.zhuangTai(), file, sha256, durationMs };
    await fsp.writeFile(path.join(this.ziDir, 'summary.json'), JSON.stringify(r, null, 2), 'utf8');
    return r;
  }

  private async hashFile(f: string): Promise<string> {
    try { return crypto.createHash('sha256').update(await fsp.readFile(f)).digest('hex'); } catch { return ''; }
  }
}

/**
 * 录制页 HTML（隐藏窗加载）。
 * - getUserMedia(chromeMediaSourceId) 抓指定源；
 * - MediaRecorder 2s 分片，直接 POST 到主进程本地端口（带 token）；
 * - `window.__stop()` 由主进程 executeJavaScript 调用；
 * - 所有异常都 POST /error，主进程据此标记失败，不假装录到。
 */
export function gouJianLuZhiHtml(opt: { sourceId: string; port: number; token: string; fps?: number; mime?: string; width?: number; height?: number }): string {
  const fps = Math.max(5, Math.min(20, Number(opt.fps) || 12));
  const w = Math.max(320, Number(opt.width) || 1280);
  const h = Math.max(240, Number(opt.height) || 720);
  const mime = String(opt.mime || 'video/webm;codecs=vp9');
  const j = (x: unknown) => JSON.stringify(x);
  return `<!doctype html><html><head><meta charset="utf-8"><title>warmy-rec</title></head><body>
<script>
(function(){
  var PORT=${j(opt.port)}, TOKEN=${j(opt.token)}, SRC=${j(opt.sourceId)}, FPS=${j(fps)}, MIME=${j(mime)};
  function post(p, body){ return fetch('http://127.0.0.1:'+PORT+p+'?t='+encodeURIComponent(TOKEN), { method:'POST', body: body||'' }).catch(function(){}); }
  function err(m){ try{ post('/error', String(m)); }catch(e){} }
  var mr=null, st=null;
  async function kai(){
    try{
      st = await navigator.mediaDevices.getUserMedia({ audio:false, video:{ mandatory:{ chromeMediaSource:'desktop', chromeMediaSourceId:SRC, maxFrameRate:FPS, maxWidth:${w}, maxHeight:${h} } } });
    }catch(e){ err('gum:'+(e&&e.message||e)); return; }
    var opts = { videoBitsPerSecond: 2500000 };
    try{ if (MediaRecorder.isTypeSupported(MIME)) opts.mimeType = MIME; }catch(e){}
    try{ mr = new MediaRecorder(st, opts); }catch(e){ err('mr:'+(e&&e.message||e)); return; }
    mr.ondataavailable = function(ev){ if(ev.data && ev.data.size) ev.data.arrayBuffer().then(function(b){ post('/chunk', new Uint8Array(b)); }); };
    mr.onerror = function(ev){ err('mrerr:'+((ev&&ev.error&&ev.error.message)||'')); };
    mr.start(2000);
    window.__recState = 'recording';
    post('/started', '');
  }
  window.__stop = function(){
    try{ if(mr && mr.state!=='inactive') mr.stop(); }catch(e){}
    try{ if(st) st.getTracks().forEach(function(t){ t.stop(); }); }catch(e){}
    window.__recState = 'stopped';
    setTimeout(function(){ post('/stopped',''); }, 60);
  };
  window.__recState = 'init';
  kai();
})();
</script>
</body></html>`;
}
