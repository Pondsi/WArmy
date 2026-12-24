/**
 * P1 核心：实例生命周期、安全边界、进程树回收
 *
 * 铁律：
 * - 主进程零原生模块（.node 只允许在 bundled Node 子进程）
 * - 值班权仅限本机
 * - Teardown 后进程树归零
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

// ─────────────────────────────────────────────
// 类型
// ─────────────────────────────────────────────

export type ShiliZhuangtai = 'created' | 'starting' | 'running' | 'stopping' | 'stopped' | 'dead';

export type AnquanMoshi = 'full' | 'normal' | 'strict';

export interface ShiliPeizhi {
  id: string;
  ming: string;
  /** 独立 dshHome / workspace */
  workspace: string;
  /** 可选：人格文件路径 */
  personaFile?: string;
  /** 是否允许成为值班者（远程节点永远 false） */
  dutyEligible: boolean;
  /** 模型角色分配 */
  models?: {
    duty?: string;
    executor?: string;
    huiTui?: string;
  };
}

export interface ShiliChuli {
  id: string;
  ming: string;
  status: ShiliZhuangtai;
  pid?: number;
  workspace: string;
  dutyEligible: boolean;
  kaiShiShiJian?: number;
}

export interface QuanxianJuece {
  action: string;
  /** R336：新增 'session' —— 本会话总是允许（进程内有效，不落盘、不跨会话）。 */
  scope: 'once' | 'session' | 'project' | 'global';
  allowed: boolean;
}

// ─────────────────────────────────────────────
// TeardownRegistry — 保证进程树归零
// ─────────────────────────────────────────────

interface ChaixieTiaomu {
  biaoQian: string;
  pid: number;
  Zhi?: ChildProcess;
  /** 额外清理钩子 */
  cleanup?: () => Promise<void> | void;
  /** Windows 下是否需要 taskkill /T */
  tree?: boolean;
}

export class ChaixieMingce {
  private entries = new Map<string, ChaixieTiaomu>();
  private shuttingDown = false;

  register(id: string, entry: ChaixieTiaomu): void {
    this.entries.set(id, entry);
    entry.Zhi?.once('exit', () => {
      this.entries.delete(id);
    });
  }

  unregister(id: string): void {
    this.entries.delete(id);
  }

  size(): number {
    return this.entries.size;
  }

  LieBiao(): Array<{ id: string; biaoQian: string; pid: number }> {
    return [...this.entries.entries()].map(([id, e]) => ({
      id,
      biaoQian: e.biaoQian,
      pid: e.pid,
    }));
  }

  async shutdownAll(timeoutMs = 5000): Promise<{ killed: number; failed: string[] }> {
    if (this.shuttingDown) return { killed: 0, failed: [] };
    this.shuttingDown = true;
    const failed: string[] = [];
    const renwu = [...this.entries.entries()].map(async ([id, e]) => {
      try {
        await this.killEntry(e, timeoutMs);
        this.entries.delete(id);
      } catch {
        failed.push(id);
      }
    });
    await Promise.all(renwu);
    this.shuttingDown = false;
    return { killed: renwu.length - failed.length, failed };
  }

  private async killEntry(e: ChaixieTiaomu, timeoutMs: number): Promise<void> {
    try {
      await e.cleanup?.();
    } catch {
      /* ignore cleanup errors */
    }
    if (e.Zhi && e.Zhi.exitCode === null && !e.Zhi.killed) {
      const yiTuiChu = new Promise<void>((resolve) => e.Zhi!.once('exit', () => resolve()));
      e.Zhi.kill('SIGTERM');
      const jiShiQi = new Promise<void>((resolve) => setTimeout(resolve, timeoutMs));
      await Promise.race([yiTuiChu, jiShiQi]);
      if (e.Zhi.exitCode === null) {
        await this.forceKill(e.pid, e.tree !== false);
      }
    } else if (e.pid) {
      await this.forceKill(e.pid, e.tree !== false);
    }
  }

  private async forceKill(pid: number, tree: boolean): Promise<void> {
    try {
      if (process.platform === 'win32') {
        // /T = 杀进程树，满足「停止后进程树归零」
        const args = tree ? ['/PID', String(pid), '/T', '/F'] : ['/PID', String(pid), '/F'];
        await new Promise<void>((resolve) => {
          // windowsHide：否则每杀一次就会在桌面上闪一个控制台窗口（进程结束后窗口还会留着）
          const p = spawn('taskkill', args, { stdio: 'ignore', windowsHide: true });
          p.once('exit', () => resolve());
          p.once('error', () => resolve());
        });
      } else {
        process.kill(pid, 'SIGKILL');
      }
    } catch {
      /* already dead */
    }
  }
}

// ─────────────────────────────────────────────
// SecurityManager — 三级模式 + 持久允许库
// ─────────────────────────────────────────────

export interface XukemingdanTiaomu {
  /** 工具/脚本标识，如 tool:fs.write 或 script:npm */
  key: string;
  scope: 'project' | 'global';
  decision: 'allow' | 'deny';
  createdAt: number;
  note?: string;
}

export interface AnQuanCang {
  load(): Promise<{ mode: AnquanMoshi; allowlist: XukemingdanTiaomu[] }>;
  save(state: { mode: AnquanMoshi; allowlist: XukemingdanTiaomu[] }): Promise<void>;
}

export class JiYiNeiAnQuanCang implements AnQuanCang {
  private mode: AnquanMoshi = 'normal';
  private allowlist: XukemingdanTiaomu[] = [];
  async load() {
    return { mode: this.mode, allowlist: [...this.allowlist] };
  }
  async save(state: { mode: AnquanMoshi; allowlist: XukemingdanTiaomu[] }) {
    this.mode = state.mode;
    this.allowlist = [...state.allowlist];
  }
}

export class WenJianAnQuanCang implements AnQuanCang {
  constructor(private file: string) {}
  async load() {
    try {
      const raw = await fs.promises.readFile(this.file, 'utf8');
      const j = JSON.parse(raw);
      return {
        mode: (j.mode as AnquanMoshi) || 'normal',
        allowlist: (j.allowlist as XukemingdanTiaomu[]) || [],
      };
    } catch {
      return { mode: 'normal' as AnquanMoshi, allowlist: [] };
    }
  }
  async save(state: { mode: AnquanMoshi; allowlist: XukemingdanTiaomu[] }) {
    await fs.promises.mkdir(path.dirname(this.file), { recursive: true });
    await fs.promises.writeFile(this.file, JSON.stringify(state, null, 2), 'utf8');
  }
}

export type PizhunChuliqi = (Qiu: {
  action: string;
  mode: AnquanMoshi;
  suggested: 'once' | 'session' | 'project' | 'global' | 'deny';
}) => Promise<QuanxianJuece>;

/**
 * 权限过滤先于相关性检索（不变量 9）
 * 完全授权 / 常规 / 严格
 */
export class AnquanGuanliqi {
  private mode: AnquanMoshi = 'normal';
  private allowlist = new Map<string, XukemingdanTiaomu>();
  /** R336：本会话「总是允许」（按动作精确键；进程内有效，绝不落盘、绝不跨会话）。 */
  private sessionAllow = new Set<string>();
  private audit: Array<{ ts: number; action: string; decision: string; mode: AnquanMoshi }> = [];

  constructor(
    private store: AnQuanCang = new JiYiNeiAnQuanCang(),
    private onApprove?: PizhunChuliqi
  ) {}

  async init(): Promise<void> {
    const s = await this.store.load();
    this.mode = s.mode;
    this.allowlist.clear();
    for (const e of s.allowlist) this.allowlist.set(this.key(e.scope, e.key), e);
  }

  getMode(): AnquanMoshi {
    return this.mode;
  }

  async setMode(mode: AnquanMoshi): Promise<void> {
    this.mode = mode;
    await this.persist();
  }

  private key(scope: string, k: string) {
    return `${scope}::${k}`;
  }

  /**
   * 工具/脚本调用审批
   * full: 直接放行
   * normal: 允许库命中则放行，否则问一次（可持久）
   * strict: 每次仅「允许一次」，不落库
   */
  async requestToolCall(
    action: string,
    opts: { projectKey?: string } = {}
  ): Promise<QuanxianJuece> {
    if (this.mode === 'full') {
      return this.record(action, { action, scope: 'once', allowed: true });
    }

    // 先查持久允许库（normal 才查）
    if (this.mode === 'normal') {
      const g = this.allowlist.get(this.key('global', action));
      if (g) return this.record(action, { action, scope: 'global', allowed: g.decision === 'allow' });
      if (opts.projectKey) {
        const p = this.allowlist.get(this.key('project', opts.projectKey));
        if (p) return this.record(action, { action, scope: 'project', allowed: p.decision === 'allow' });
      }
    }

    // R336：本会话「总是允许」命中 ⇒ 不再弹卡（只对同一动作生效）
    if (this.sessionAllow.has(action)) return this.record(action, { action, scope: 'session', allowed: true });

    const suggested = this.mode === 'strict' ? 'once' : 'once';
    // fail-closed：没有审批 UI 时，normal/strict 都不放行
    if (!this.onApprove) {
      return this.record(action, { action, scope: 'once', allowed: false });
    }
    const d = await this.onApprove({ action, mode: this.mode, suggested });
    if (d.allowed && d.scope === 'session') {
      this.sessionAllow.add(action);
    } else if (d.allowed && d.scope !== 'once' && this.mode === 'normal') {
      this.allowlist.set(this.key(d.scope, d.scope === 'project' ? opts.projectKey || action : action), {
        key: d.scope === 'project' ? opts.projectKey || action : action,
        scope: d.scope === 'global' ? 'global' : 'project',
        decision: 'allow',
        createdAt: Date.now(),
      });
      await this.persist();
    }
    return this.record(action, d);
  }

  /** 工作区外文件写入 */
  async requestBoundaryWrite(targetPath: string, workspace: string): Promise<QuanxianJuece> {
    const jueDuiLu = path.resolve(targetPath);
    const root = path.resolve(workspace);
    const neibu = jueDuiLu === root || jueDuiLu.startsWith(root + path.sep);
    if (neibu) return { action: `write:${jueDuiLu}`, scope: 'once', allowed: true };

    if (this.mode === 'full') {
      return this.record(`write:${jueDuiLu}`, { action: `write:${jueDuiLu}`, scope: 'once', allowed: true });
    }
    const act = `write-outside:${jueDuiLu}`;
    // R336：本会话已对同一路径选过「总是允许」⇒ 不再弹卡
    if (this.sessionAllow.has(act)) return this.record(`write:${jueDuiLu}`, { action: `write:${jueDuiLu}`, scope: 'session', allowed: true });
    if (this.mode === 'strict') {
      if (!this.onApprove) return this.record(`write:${jueDuiLu}`, { action: `write:${jueDuiLu}`, scope: 'once', allowed: false });
      const d = await this.onApprove({ action: act, mode: this.mode, suggested: 'once' });
      if (d.allowed && d.scope === 'session') this.sessionAllow.add(act);
      return this.record(`write:${jueDuiLu}`, d);
    }
    // normal：需授权
    if (!this.onApprove) {
      return this.record(`write:${jueDuiLu}`, { action: `write:${jueDuiLu}`, scope: 'once', allowed: false });
    }
    const d = await this.onApprove({ action: act, mode: this.mode, suggested: 'once' });
    if (d.allowed && d.scope === 'session') this.sessionAllow.add(act);
    return this.record(`write:${jueDuiLu}`, d);
  }

  listAllowlist(): XukemingdanTiaomu[] {
    return [...this.allowlist.values()];
  }

  revoke(scope: 'project' | 'global', key: string): boolean {
    const ok = this.allowlist.delete(this.key(scope, key));
    void this.persist();
    return ok;
  }

  getAuditLog() {
    return [...this.audit];
  }

  /** audit.jsonl 绝不上传（ADR） */
  async flushAudit(file: string): Promise<void> {
    await fs.promises.mkdir(path.dirname(file), { recursive: true });
    const HangJi = this.audit.map((a) => JSON.stringify(a)).join('\n') + '\n';
    await fs.promises.appendFile(file, HangJi, 'utf8');
    this.audit = [];
  }

  private record(action: string, d: QuanxianJuece): QuanxianJuece {
    this.audit.push({ ts: Date.now(), action, decision: d.allowed ? `allow:${d.scope}` : 'deny', mode: this.mode });
    return d;
  }

  private async persist() {
    await this.store.save({
      mode: this.mode,
      allowlist: [...this.allowlist.values()],
    });
  }
}

// ─────────────────────────────────────────────
// InstanceManager — spawn bundled Node × N
// ─────────────────────────────────────────────

export interface ShiliGuanliqiXuanxiang {
  /** 捆绑 Node 路径；缺省用 process.execPath（开发期） */
  nodePath?: string;
  /** 实例工作区根目录 */
  instancesRoot: string;
  /** 硬件建议最大实例数；默认按 CPU */
  maxInstances?: number;
  teardown: ChaixieMingce;
  security: AnquanGuanliqi;
  /** 启动时注入的环境变量（不含密钥明文到日志） */
  env?: Record<string, string>;
}

export interface PaishengShiliXuanxiang {
  config: ShiliPeizhi;
  /** 子进程入口脚本（dsh 或 stub） */
  entryScript?: string;
  /** 额外 argv */
  args?: string[];
}

/**
 * 最大实例数：一个逻辑 CPU 一个，夹在 10..16。
 * 实例本身只是轻量 Node stub（真正吃资源的是模型调用）；
 * 低配机器也允许 10 只，避免「10 只牛马」这种正常项目配置直接起不来。
 */
export function jianYiZuiDaShiLiShu(cpuCount = os.cpus().length): number {
  return Math.max(10, Math.min(16, Math.floor(cpuCount)));
}

export class ShiliGuanliqi extends EventEmitter {
  private instances = new Map<string, ShiliChuli & { Zhi?: ChildProcess }>();

  constructor(private opts: ShiliGuanliqiXuanxiang) {
    super();
  }

  maxInstances(): number {
    return this.opts.maxInstances ?? jianYiZuiDaShiLiShu();
  }

  LieBiao(): ShiliChuli[] {
    return [...this.instances.values()].map(({ Zhi: _c, ...h }) => h);
  }

  get(id: string): ShiliChuli | undefined {
    const h = this.instances.get(id);
    if (!h) return undefined;
    const { Zhi: _c, ...qiYu } = h;
    return qiYu;
  }

  private get nodeBin(): string {
    return this.opts.nodePath || process.execPath;
  }

  async spawn(opts: PaishengShiliXuanxiang): Promise<ShiliChuli> {
    const { config } = opts;
    if (this.instances.has(config.id)) {
      throw new Error(`instance exists: ${config.id}`);
    }
    if (this.instances.size >= this.maxInstances()) {
      throw new Error(`max instances reached (${this.maxInstances()})`);
    }

    const ws = path.resolve(this.opts.instancesRoot, config.id);
    await fs.promises.mkdir(ws, { recursive: true });

    const entry = opts.entryScript || path.join(ws, 'agent.mjs');
    /**
     * **旧 stub 要就地升级**：老版本写出的 `agent.mjs` 只有「ready + ping + setInterval」，
     * 没有任何退出通道。`existsSync` 为真就不会重写 ⇒ 升级后老实例目录仍然漏进程。
     * 只认我们自己写的 stub（有 keepalive、没有 `disconnect`），dsh 真入口不碰。
     */
    if (!opts.entryScript && fs.existsSync(entry)) {
      try {
        const jiu = await fs.promises.readFile(entry, 'utf8');
        if (jiu.includes('1 << 30') && !jiu.includes('disconnect')) {
          await fs.promises.rm(entry, { force: true });
        }
      } catch { /* 读不动就按原样用，spawn 仍会把它拉起来 */ }
    }
    if (!fs.existsSync(entry)) {
      /**
       * 默认 stub：可被真实 dsh 入口替换。
       *
       * ⚠️ keepalive 定时器必须配**退出通道**，否则这个进程永远不死。
       * 真机事故：`instances/inst-…/agent.mjs` 只有「ready + ping + setInterval」三行，
       * 任务早已结束、主进程也退了，它仍靠那个永不触发的定时器把事件循环挂住，
       * 在任务管理器里一直挂着（用户反馈「程序没有关闭」）。
       *
       * 三条退出通道，缺一不可：
       *   · `shutdown` 消息 —— 主动停止（和 dsh 入口模板一致）；
       *   · `disconnect` 事件 —— 父进程没了就自己走，不留孤儿；
       *   · SIGTERM/SIGINT —— `stop()` 先发 SIGTERM，收到就干净退出，不用等 taskkill。
       */
      await fs.promises.writeFile(
        entry,
        `process.send?.({ type: 'ready', pid: process.pid, ming: ${JSON.stringify(config.ming)} });\n` +
          `const keepalive = setInterval(() => {}, 1 << 30);\n` +
          `const zouBa = (code = 0) => { clearInterval(keepalive); process.exit(code); };\n` +
          `process.on('message', (m) => {\n` +
          `  if (m === 'ping') process.send?.({ type: 'pong' });\n` +
          `  if (m === 'shutdown') zouBa(0);\n` +
          `});\n` +
          `process.on('disconnect', () => zouBa(0));\n` +
          `process.on('SIGTERM', () => zouBa(0));\n` +
          `process.on('SIGINT', () => zouBa(0));\n`,
        'utf8'
      );
    }

    const handle: ShiliChuli & { Zhi?: ChildProcess } = {
      id: config.id,
      ming: config.ming,
      status: 'starting',
      workspace: ws,
      dutyEligible: config.dutyEligible,
    };
    this.instances.set(config.id, handle);

    const Zhi = spawn(this.nodeBin, [entry, ...(opts.args || [])], {
      cwd: ws,
      stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      /**
       * windowsHide：Windows 上不加这一项，**每个实例都会多出一个控制台窗口**，
       * 而且杀掉进程后窗口仍然留在桌面上（用户实测："桌面上堆积很多无用的控制台窗口"）。
       * 我们的实例日志已经通过 stdio 管道回收，不需要可见的控制台。
       */
      windowsHide: true,
      env: {
        ...process.env,
        ...this.opts.env,
        /**
         * **闪退根因修复**：`nodeBin` 兜底是 `process.execPath` —— 在 Electron 里那就是
         * **electron.exe**。不加这个开关，spawn 出来的子进程会被当成「第二个 Electron 应用」
         * 去启动（拉 GPU/网络/渲染进程、抢单实例锁、窗口一闪就退），用户看到的就是「闪退」。
         * 强制 `ELECTRON_RUN_AS_NODE=1` 后，它就是一个**纯 Node** 进程，不会开窗、不会抢锁。
         */
        ELECTRON_RUN_AS_NODE: '1',
        WARMY_INSTANCE_ID: config.id,
        CCA_ARMY_INSTANCE_ID: config.id,
        WARMY_WORKSPACE: ws,
        CCA_ARMY_WORKSPACE: ws,
        // 密钥不写入实例 env 日志路径；由主进程经 safeStorage 注入
      },
    });

    handle.Zhi = Zhi;
    handle.pid = Zhi.pid;
    handle.status = 'running';
    handle.kaiShiShiJian = Date.now();

    this.opts.teardown.register(config.id, {
      biaoQian: `instance:${config.ming}`,
      pid: Zhi.pid || 0,
      Zhi,
      tree: true,
    });

    Zhi.on('exit', (code, signal) => {
      handle.status = code === 0 ? 'stopped' : 'dead';
      this.emit('exit', { id: config.id, code, signal });
      this.instances.delete(config.id);
    });
    /**
     * R330：子进程 IPC 通道断后 send() 会**异步** emit EPIPE/error；
     * 没有持久 error 监听者时它会冒泡成主进程 uncaughtException ⇒ 用户看到 periodic「EPIPE: broken pipe」弹窗。
     * 这里消费掉并如实标记实例状态（与 conversation-host 同一口径）。
     */
    Zhi.on('error', (err) => {
      handle.status = 'dead';
      this.emit('error', { id: config.id, text: String((err as Error)?.message || err) });
    });
    Zhi.on('disconnect', () => {
      if (handle.status === 'running' || handle.status === 'starting') handle.status = 'dead';
    });
    /** stdout 也必须有人读：写满 64KB 会把子进程卡死（与 stderr 同口径，有界上抛）。 */
    Zhi.stdout?.on('data', (d: Buffer) => {
      this.emit('stdout', { id: config.id, text: d.toString().slice(-4000) });
    });
    Zhi.stderr?.on('data', (d: Buffer) => {
      this.emit('stderr', { id: config.id, text: d.toString() });
    });
    /** R258：实例 IPC 消息上抛（warmy-memory 插件 RPC 等），宿主经 send() 回包。 */
    Zhi.on('message', (m: unknown) => {
      this.emit('message', { id: config.id, msg: m });
    });

    this.emit('spawned', { id: config.id, pid: Zhi.pid });
    const { Zhi: _drop, ...publicHandle } = handle;
    return publicHandle;
  }

  /** R258：向实例子进程发 IPC 消息（warmy-memory-reply 等）；实例不在/已退/通道已断 → false。 */
  send(id: string, msg: unknown): boolean {
    const h = this.instances.get(id);
    /** R330：connected 必须在 send 前查——exitCode 还是 null 但通道已断的窗口期里 send 会异步 EPIPE。 */
    if (!h || !h.Zhi || h.Zhi.exitCode !== null || h.Zhi.signalCode !== null || !h.Zhi.connected) return false;
    try { h.Zhi.send(msg as Parameters<ChildProcess['send']>[0]); return true; } catch { return false; }
  }

  async stop(id: string, timeoutMs = 5000): Promise<void> {
    const h = this.instances.get(id);
    if (!h) return;
    h.status = 'stopping';
    if (h.Zhi && h.Zhi.exitCode === null) {
      const yiTuiChu = new Promise<void>((r) => h.Zhi!.once('exit', () => r()));
      /**
       * 先走**协作式退出**：`shutdown` 让子进程自己清掉 keepalive 定时器再退，
       * 比直接 SIGTERM 干净（dsh 入口还要借这条消息去收它自己的子进程）。
       * 发不出去（管道已断/不收 IPC）不要紧，紧接着的 SIGTERM 和 taskkill 兜底。
       */
      try { if (h.Zhi.connected) h.Zhi.send('shutdown'); } catch { /* 下面还有 SIGTERM */ }
      h.Zhi.kill('SIGTERM');
      await Promise.race([yiTuiChu, new Promise((r) => setTimeout(r, timeoutMs))]);
      if (h.Zhi.exitCode === null && h.pid) {
        if (process.platform === 'win32') {
          await new Promise<void>((r) => {
            const p = spawn('taskkill', ['/PID', String(h.pid!), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
            p.once('exit', () => r());
            p.once('error', () => r());
          });
        } else {
          try {
            process.kill(h.pid, 'SIGKILL');
          } catch {
            /* noop */
          }
        }
      }
    }
    this.opts.teardown.unregister(id);
    h.status = 'stopped';
    this.instances.delete(id);
  }

  async stopAll(): Promise<void> {
    await this.opts.teardown.shutdownAll();
    this.instances.clear();
  }

  /** 硬件建议文案（UI 用） */
  hardwareAdvice(): { cpus: number; suggested: number; max: number } {
    const cpus = os.cpus().length;
    const suggested = jianYiZuiDaShiLiShu(cpus);
    return { cpus, suggested, max: this.maxInstances() };
  }
}

export async function chuangJianP1YunXingShi(opts?: {
  instancesRoot?: string;
  nodePath?: string;
  maxInstances?: number;
  env?: Record<string, string>;
  store?: AnQuanCang;
  onApprove?: PizhunChuliqi;
}) {
  const teardown = new ChaixieMingce();
  const security = new AnquanGuanliqi(opts?.store ?? new JiYiNeiAnQuanCang(), opts?.onApprove);
  await security.init();
  const instances = new ShiliGuanliqi({
    instancesRoot: opts?.instancesRoot || path.join(os.tmpdir(), 'warmy-instances'),
    teardown,
    security,
    nodePath: opts?.nodePath,
    maxInstances: opts?.maxInstances,
    env: opts?.env,
  });
  return { teardown, security, instances };
}
