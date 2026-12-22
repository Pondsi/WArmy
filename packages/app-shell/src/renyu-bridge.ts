/**
 * renyu-bridge —— WArmy 主进程侧的外部独立包「renyu」桥（子进程 RPC 管理＋生命周期）。
 *
 * 设计同 `diwen-bridge.ts`（经 node 子进程加载外部目录包，JSON-line 协议），但：
 *  · 不依赖 Electron API（nodePath / workerPath 可注入，默认自动探测），可无头真跑子进程门禁；
 *  · 只承载抽象契约（renyu-api.ts 的 RenyuRequest / RenyuVerdict），不理解任何规则内容；
 *  · 未安装 renyu / 未开启 / 包损坏 / 超时 ⇒ 恒返回 pass 透传，绝不阻断宿主正常对话与写入。
 */
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import {
  guiFanRenyuJieGuo,
  type RenyuHostCompleteFn,
  type RenyuRequest,
  type RenyuVerdict,
} from './renyu-api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface RenyuBridgeDeps {
  /** 子进程 worker 脚本绝对路径（默认与本模块同目录的 renyu-worker.mjs）。 */
  workerPath?: string;
  /** Node 可执行文件路径（默认自动找 resources/node 或 process.execPath）。 */
  nodePath?: () => string;
  /** 反向模型调用能力（由宿主注入；不传则 complete 反向调用失败回错给 renyu）。 */
  hostComplete?: RenyuHostCompleteFn;
  onLog?: (msg: string) => void;
  defaultTimeoutMs?: number;
}

export function readRenyuPkg(dir: string): { dir: string; version: string; main: string } | null {
  try {
    const base = path.resolve(String(dir || ''));
    if (!base || !fs.existsSync(path.join(base, 'package.json'))) return null;
    const j = JSON.parse(fs.readFileSync(path.join(base, 'package.json'), 'utf8'));
    if (j.name !== 'renyu' || !/^\d+\.\d+\.\d+$/.test(String(j.version || ''))) return null;
    const rel = String(j.main || './dist/index.js');
    const entry = path.resolve(base, rel);
    if (!entry.startsWith(base + path.sep) || !fs.existsSync(entry)) return null;
    return { dir: base, version: String(j.version), main: rel };
  } catch { return null; }
}

function defaultNodePath(): string {
  const cands = [
    String(process.env.WARMY_NODE_PATH || ''),
    path.join(__dirname, '../../resources/node/win-x64/node.exe'),
    path.join(__dirname, '../../node/win-x64/node.exe'),
    path.join(__dirname, '../../../resources/node/win-x64/node.exe'),
  ];
  for (const c of cands) { if (c && fs.existsSync(c)) return c; }
  return process.execPath;
}

interface PendingReq { resolve: (v: unknown) => void; timer: ReturnType<typeof setTimeout> }

export function createRenyuBridge(deps: RenyuBridgeDeps = {}) {
  let enabled = false;
  let pkgDir = '';
  let configObj: Record<string, unknown> = {};
  let configJson = '{}';
  let worker: ChildProcessWithoutNullStreams | null = null;
  let readyPromise: Promise<boolean> | null = null;
  let readyOk = false;
  let pkgVersion = '';
  let seq = 1;
  const pending = new Map<string, PendingReq>();
  const workerPath = deps.workerPath || path.join(__dirname, 'renyu-worker.mjs');

  function stopWorker(): void {
    if (worker) {
      try { worker.kill(); } catch { /* noop */ }
      worker = null;
    }
    for (const [, p] of pending) { clearTimeout(p.timer); p.resolve(null); }
    pending.clear();
    readyPromise = null;
    readyOk = false;
  }

  function spawnWorker(): Promise<boolean> {
    if (worker && !worker.killed && worker.exitCode == null && readyPromise) return readyPromise;
    stopWorker();
    const dirInfo = readRenyuPkg(pkgDir);
    if (!dirInfo) return Promise.resolve(false);
    const execPath = deps.nodePath ? deps.nodePath() : defaultNodePath();
    const useElectronAsNode = /electron(\.exe)?$/i.test(execPath);
    let w: ChildProcessWithoutNullStreams;
    try {
      w = spawn(execPath, [workerPath], {
        env: {
          ...process.env,
          RENYU_DIR: dirInfo.dir,
          RENYU_CONFIG_JSON: configJson,
          ...(useElectronAsNode ? { ELECTRON_RUN_AS_NODE: '1' } : {}),
        },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
    } catch { return Promise.resolve(false); }
    worker = w;

    readyPromise = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => { readyOk = false; resolve(false); }, 20_000);
      const done = (ok: boolean) => { clearTimeout(timer); readyOk = ok; resolve(ok); };
      (w as unknown as { __readyDone?: (ok: boolean) => void }).__readyDone = done;
    });

    const rl = readline.createInterface({ input: w.stdout, crlfDelay: Infinity });
    rl.on('line', async (line) => {
      const s = String(line || '').trim();
      if (!s) return;
      let m: Record<string, unknown> | null = null;
      try { m = JSON.parse(s); } catch { return; }
      if (!m) return;
      const kind = m.kind;
      if (kind === 'ready') {
        const ok = m.ok === true;
        if (typeof m.version === 'string') pkgVersion = m.version;
        const wd = (w as unknown as { __readyDone?: (ok: boolean) => void }).__readyDone;
        if (wd) wd(ok);
        return;
      }
      if (kind === 'log') {
        try { deps.onLog?.(String(m.text || '').slice(0, 300)); } catch { /* noop */ }
        return;
      }
      // 子进程反向请求：调用宿主抽象模型能力 complete
      if (kind === 'req' && m.method === 'complete') {
        const id = String(m.id || '');
        let ok = false, result: unknown = undefined, error = '';
        try {
          if (!deps.hostComplete) throw new Error('host-complete-unavailable');
          result = await deps.hostComplete(m.params as never);
          ok = true;
        } catch (e) { error = String((e as Error)?.message || e).slice(0, 300); }
        try { if (w.stdin.writable) w.stdin.write(JSON.stringify({ kind: 'res', id, ok, result, error }) + '\n'); } catch { /* noop */ }
        return;
      }
      if (kind === 'res') {
        const id = String(m.id || '');
        const p = pending.get(id);
        if (!p) return;
        pending.delete(id);
        clearTimeout(p.timer);
        if (m.ok === false) p.resolve(null);
        else p.resolve(m.result ?? null);
      }
    });
    const onExit = () => {
      if (worker === w) stopWorker();
    };
    w.on('exit', onExit);
    w.on('error', onExit);
    return readyPromise;
  }

  async function sendRpc<T = unknown>(method: string, params: unknown, timeoutMs: number): Promise<T | null> {
    const okReady = await spawnWorker();
    if (!okReady || !worker || worker.killed || worker.exitCode != null) return null;
    const w = worker;
    return new Promise<T | null>((resolve) => {
      const id = 'r' + (seq++) + '-' + Date.now();
      const timer = setTimeout(() => {
        pending.delete(id);
        // 超时说明子进程内逻辑可能卡死：重启子进程以保证后续请求不受影响
        if (worker === w) stopWorker();
        resolve(null);
      }, timeoutMs);
      pending.set(id, { resolve: resolve as (v: unknown) => void, timer });
      try { w.stdin.write(JSON.stringify({ kind: 'req', id, method, params }) + '\n'); }
      catch { clearTimeout(timer); pending.delete(id); resolve(null); }
    });
  }

  return {
    sheZhiQiYong(v: boolean): void {
      enabled = !!v;
      if (!enabled) stopWorker();
    },
    qiYong(): boolean { return enabled; },
    sheZhiMuLu(dir: string): void {
      const next = String(dir || '');
      if (next !== pkgDir) { pkgDir = next; pkgVersion = ''; stopWorker(); }
    },
    muLu(): string { return pkgDir; },
    sheZhiPeiZhi(cfg: Record<string, unknown>): void {
      const cj = JSON.stringify(cfg && typeof cfg === 'object' ? cfg : {});
      if (cj === configJson) return;
      configObj = { ...cfg };
      configJson = cj;
      // 配置变化：若 worker 正在跑，走 reconfigure 热更新（失败自动透传）
      if (worker && !worker.killed && readyOk) {
        void sendRpc('reconfigure', { config: configObj }, 15_000);
      }
    },
    chongQi(): void { stopWorker(); },
    close(): void { stopWorker(); },
    yiAnZhuangBanBen(): string | null {
      return readRenyuPkg(pkgDir)?.version || null;
    },
    async zhuangTai(): Promise<{ enabled: boolean; available: boolean; version: string | null; dir: string; state?: unknown }> {
      const localVer = readRenyuPkg(pkgDir)?.version || null;
      if (!enabled || !localVer) return { enabled, available: false, version: localVer, dir: pkgDir };
      const r = await sendRpc<{ ok?: boolean; version?: string; state?: unknown }>('ping', {}, 10_000);
      if (r && r.ok) return { enabled, available: true, version: String(r.version || localVer), dir: pkgDir, state: r.state };
      return { enabled, available: false, version: localVer, dir: pkgDir };
    },
    async shenCha(req: RenyuRequest, signal?: AbortSignal): Promise<RenyuVerdict> {
      if (!enabled) return { decision: 'pass' };
      if (signal?.aborted) return { decision: 'pass' };
      // 确保最新配置已同步（首次或外部直接改 config 的场景）
      const r = await sendRpc<unknown>('shenCha', { request: req }, deps.defaultTimeoutMs || 180_000);
      if (!r || signal?.aborted) return { decision: 'pass' };
      return guiFanRenyuJieGuo(r, req);
    },
  };
}

export type RenyuBridge = ReturnType<typeof createRenyuBridge>;
