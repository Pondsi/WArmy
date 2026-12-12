/**
 * PowerShell 版本选择：总是用本机**最新**的 PowerShell，没有 7+ 才回退 Windows PowerShell 5.1。
 *
 * 背景（真机核对）：
 *  - 牛马 run_shell 的临时 .ps1 此前**硬编码** System32\WindowsPowerShell\v1.0\powershell.exe（5.1）；
 *  - `paoPowerShell` 注释写「有 pwsh 就优先用」，实现却靠 `ComSpec` 是否以 pwsh 结尾判断，
 *    而 ComSpec 永远是 cmd.exe ⇒ **那句承诺从未生效**。本模块把承诺变成实现。
 *
 * 纪律：
 *  - 只对**存在的**候选起进程探测，避免为不存在的路径白等；
 *  - 探测有次数与超时上限，结果进程内缓存（默认 10 分钟），新装 pwsh 后无需重启即可生效；
 *  - 任何一步失败都回退 5.1 绝对路径，**绝不返回空 exe**；
 *  - 需要 STA 的调用方（UIAutomation/WPF）**不要**用本模块：pwsh 7 默认 MTA 且不提供 -STA。
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export type PowerShellKind = 'pwsh' | 'windows-powershell';

export interface PowerShellXuanZe {
  exe: string;
  kind: PowerShellKind;
  version: string;
  major: number;
  probedAt: number;
  /** 实际起进程探测过的候选数（供审计/门禁核对） */
  probed: number;
}

export interface PowerShellHouXuan {
  exe: string;
  kind: PowerShellKind;
  version: string | null;
}

/** Windows PowerShell 5.1 的绝对路径（裸名靠 PATH，PATH 不全时会 ENOENT） */
export function wenDing51LuJing(env: NodeJS.ProcessEnv = process.env): string {
  return path.join(String(env.SystemRoot || 'C:\\Windows'), 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

/**
 * 候选路径（纯函数，可离线断言）。顺序不代表优先级——最终按**实测版本号**取最大。
 * 覆盖：MSI 安装（含 preview / 多版本并存）、用户级安装、dotnet tool、scoop、choco、PATH。
 */
export function houXuanLuJing(env: NodeJS.ProcessEnv = process.env): string[] {
  const out: string[] = [];
  const push = (p: string | null | undefined) => { if (p && !out.includes(p)) out.push(p); };
  const pf = String(env.ProgramFiles || 'C:\\Program Files');
  const pf86 = String(env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)');
  const local = String(env.LOCALAPPDATA || '');
  const home = String(env.USERPROFILE || '');

  /* MSI：枚举 PowerShell 下所有版本目录（7 / 7-preview / 6 / 未来版本），不写死 7 */
  for (const root of [pf, pf86]) {
    const base = path.join(root, 'PowerShell');
    let dirs: string[] = [];
    try { dirs = fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { dirs = []; }
    for (const d of dirs) push(path.join(base, d, 'pwsh.exe'));
  }
  if (local) push(path.join(local, 'Microsoft', 'powershell', 'pwsh.exe'));
  if (home) {
    push(path.join(home, '.dotnet', 'tools', 'pwsh.exe'));
    push(path.join(home, 'scoop', 'apps', 'pwsh', 'current', 'pwsh.exe'));
    push(path.join(home, 'scoop', 'shims', 'pwsh.exe'));
  }
  push('C:\\ProgramData\\chocolatey\\bin\\pwsh.exe');
  /* PATH 中的 pwsh：交给 spawnSync 直接试裸名（存在性由探测结果判定） */
  push('pwsh');
  return out;
}

/** 语义化版本比较：按数字段逐位比；缺段按 0；非数字段按 0。a>b 返回正数。 */
export function biJiaoBanBen(a: string, b: string): number {
  const pa = String(a || '').split('.').map((x) => parseInt(x, 10) || 0);
  const pb = String(b || '').split('.').map((x) => parseInt(x, 10) || 0);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function zhuBanBen(v: string): number {
  const n = parseInt(String(v || '').split('.')[0] || '', 10);
  return Number.isFinite(n) ? n : 0;
}

/** 从候选里选最新（纯函数）：只认拿到版本号的；同版本优先绝对路径（裸名依赖 PATH，不稳定）。 */
export function xuanZuiXin(houXuan: PowerShellHouXuan[]): PowerShellHouXuan | null {
  const you = houXuan.filter((h) => h.version && zhuBanBen(h.version) > 0);
  if (!you.length) return null;
  you.sort((a, b) => {
    const d = biJiaoBanBen(String(b.version), String(a.version));
    if (d !== 0) return d;
    const aJue = path.isAbsolute(a.exe) ? 0 : 1;
    const bJue = path.isAbsolute(b.exe) ? 0 : 1;
    return aJue - bJue;
  });
  return you[0]!;
}

const HUAN_CUN_MS = 10 * 60 * 1000;
const MAX_PROBE = 6;
const PROBE_TIMEOUT = 4000;
let huanCun: PowerShellXuanZe | null = null;

export function qingPowerShellHuanCun(): void { huanCun = null; }

/** 探一个候选的版本；拿不到返回 null（不抛） */
function tanBanBen(exe: string): string | null {
  try {
    const r = spawnSync(exe, ['-NoProfile', '-NonInteractive', '-Command', '$PSVersionTable.PSVersion.ToString()'], {
      timeout: PROBE_TIMEOUT, windowsHide: true, encoding: 'utf8',
    });
    if (r.error || r.status !== 0) return null;
    const s = String(r.stdout || '').trim().split(/\r?\n/).pop() || '';
    return /^\d+(\.\d+)+$/.test(s) ? s : null;
  } catch { return null; }
}

/**
 * 取本机最新 PowerShell。同步 + 缓存：调用方（spawn/execFile 包装）多为同步构造参数，
 * 改成异步会波及大量签名；探测只在缓存过期时发生，且只对存在的候选起进程。
 */
export function tanCePowerShell(opts: { force?: boolean; env?: NodeJS.ProcessEnv } = {}): PowerShellXuanZe {
  const now = Date.now();
  if (!opts.force && huanCun && now - huanCun.probedAt < HUAN_CUN_MS) return huanCun;
  const env = opts.env || process.env;
  const houXuan: PowerShellHouXuan[] = [];
  let probed = 0;
  for (const exe of houXuanLuJing(env)) {
    if (probed >= MAX_PROBE) break;
    /* 绝对路径必须存在才探；裸名 pwsh 直接探（由 spawn 结果判定是否在 PATH） */
    if (path.isAbsolute(exe)) {
      try { if (!fs.existsSync(exe)) continue; } catch { continue; }
    }
    probed++;
    houXuan.push({ exe, kind: 'pwsh', version: tanBanBen(exe) });
  }
  const best = xuanZuiXin(houXuan);
  if (best && best.version) {
    huanCun = { exe: best.exe, kind: 'pwsh', version: best.version, major: zhuBanBen(best.version), probedAt: now, probed };
    return huanCun;
  }
  /* 回退 5.1：绝对路径优先，不存在才用裸名 */
  const wu = wenDing51LuJing(env);
  const exe = fs.existsSync(wu) ? wu : 'powershell.exe';
  probed++;
  const v = tanBanBen(exe) || '5.1';
  huanCun = { exe, kind: 'windows-powershell', version: v, major: zhuBanBen(v), probedAt: now, probed };
  return huanCun;
}

/** 给 execFile/spawn 用的标准前缀参数（两代通用） */
export function psQianZhui(): string[] {
  return ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass'];
}

/**
 * 需要 STA 的调用方专用：始终返回 Windows PowerShell 5.1。
 * UIAutomation / WPF 依赖单线程套间；pwsh 7 默认 MTA 且不提供 -STA，切过去会静默失效。
 */
export function staPowerShell(env: NodeJS.ProcessEnv = process.env): { exe: string; kind: PowerShellKind } {
  const wu = wenDing51LuJing(env);
  return { exe: fs.existsSync(wu) ? wu : 'powershell.exe', kind: 'windows-powershell' };
}
