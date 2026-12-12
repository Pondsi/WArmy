/**
 * cu-zhu-ru —— **自己的系统级鼠标/键盘注入**（Computer Use 的"手"）。
 *
 * 为什么要自己做（而不是只依赖外部 MCP server）：
 *  · 现状是「六能力白名单网关 + 外部 MCP server」，**没有外部 server 就完全没有操作能力**；
 *  · 键盘动作（key / 组合键）在外部 server 上普遍缺失，而真实任务大量依赖 Ctrl+S / Alt+Tab / Enter / Esc；
 *  · 注入层走**独立 PowerShell 子进程**（user32 SendInput/mouse_event/keybd_event），
 *    保持主/渲染进程**零原生模块**的硬约束。
 *
 * 安全边界（必须由调用方保证，本模块只做"如实执行/如实失败"）：
 *  · 每次调用都要先过宿主授权（网关的 onComputerUseQuan），**完全授权档也不能跳过**；
 *  · 只支持 Windows；其它平台**如实返回 unsupported-platform**，绝不假装成功；
 *  · 坐标是**屏幕绝对坐标**（与截图同一坐标系），调用方负责换算。
 */
import { spawn } from 'node:child_process';
import { tanCePowerShell } from './powershell-xuan-ze.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export type ZhuRuDongZuo =
  | 'mouse_move' | 'click' | 'drag' | 'scroll' | 'key' | 'type_text' | 'wait';

export interface ZhuRuCanShu {
  x?: number; y?: number;
  fromX?: number; fromY?: number; toX?: number; toY?: number;
  button?: 'left' | 'right' | 'middle';
  clicks?: number;
  deltaX?: number; deltaY?: number;
  /** 组合键，如 "ctrl+s"、"alt+tab"、"enter"、"esc"、"f5" */
  combo?: string;
  text?: string;
  ms?: number;
}

export interface ZhuRuJieGuo { ok: boolean; ms: number; error?: string; via: 'powershell' | 'unsupported' }

/** 虚拟键码表（Windows VK） */
const VK: Record<string, number> = {
  ctrl: 0x11, control: 0x11, alt: 0x12, shift: 0x10, win: 0x5b,
  enter: 0x0d, return: 0x0d, esc: 0x1b, escape: 0x1b, tab: 0x09, space: 0x20,
  backspace: 0x08, delete: 0x2e, insert: 0x2d, home: 0x24, end: 0x23,
  pageup: 0x21, pagedown: 0x22, up: 0x26, down: 0x28, left: 0x25, right: 0x27,
  f1: 0x70, f2: 0x71, f3: 0x72, f4: 0x73, f5: 0x74, f6: 0x75,
  f7: 0x76, f8: 0x77, f9: 0x78, f10: 0x79, f11: 0x7a, f12: 0x7b,
};

/** 组合键 → VK 序列（纯函数，可离线断言）；非法键名如实返回 null */
export function jieXiCombo(combo: string): number[] | null {
  const rawParts = String(combo || '').toLowerCase().split('+');
  /* 空段（首尾或连续的 +，如 "ctrl+" / "a++b"）一律拒绝，不猜 */
  if (rawParts.some((s) => !s.trim())) return null;
  const parts = rawParts.map((s) => s.trim());
  if (!parts.length || parts.length > 6) return null;
  const out: number[] = [];
  for (const p of parts) {
    if (VK[p] !== undefined) { out.push(VK[p]); continue; }
    if (p.length === 1) {
      const c = p.toUpperCase().charCodeAt(0);
      // 字母 A-Z / 数字 0-9 的 VK 就是其 ASCII 大写码
      if ((c >= 0x41 && c <= 0x5a) || (c >= 0x30 && c <= 0x39)) { out.push(c); continue; }
    }
    return null;
  }
  return out;
}

/** 参数校验与归一化（纯函数）：非法一律返回 { ok:false, error }，不猜、不兜底 */
export function guiFanCanShu(dongZuo: ZhuRuDongZuo, p: ZhuRuCanShu): { ok: true; can: Record<string, unknown> } | { ok: false; error: string } {
  const num = (v: unknown, min: number, max: number): number | null => {
    const n = Number(v);
    return Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
  };
  /** 可选参数：越界**钳制**到合法范围（不静默回落默认值），非数字才回落默认值 */
  const clampNum = (v: unknown, min: number, max: number, dflt: number): number => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : dflt;
  };
  switch (dongZuo) {
    case 'mouse_move': {
      const x = num(p.x, 0, 100000), y = num(p.y, 0, 100000);
      if (x === null || y === null) return { ok: false, error: 'x/y 需为非负整数' };
      return { ok: true, can: { x, y } };
    }
    case 'click': {
      const x = num(p.x, 0, 100000), y = num(p.y, 0, 100000);
      if (x === null || y === null) return { ok: false, error: 'x/y 需为非负整数' };
      const button = p.button === 'right' || p.button === 'middle' ? p.button : 'left';
      const clicks = clampNum(p.clicks ?? 1, 1, 3, 1);
      return { ok: true, can: { x, y, button, clicks } };
    }
    case 'drag': {
      const fx = num(p.fromX, 0, 100000), fy = num(p.fromY, 0, 100000);
      const tx = num(p.toX, 0, 100000), ty = num(p.toY, 0, 100000);
      if (fx === null || fy === null || tx === null || ty === null) return { ok: false, error: 'fromX/fromY/toX/toY 需为非负整数' };
      return { ok: true, can: { fromX: fx, fromY: fy, toX: tx, toY: ty } };
    }
    case 'scroll': {
      const x = num(p.x, 0, 100000), y = num(p.y, 0, 100000);
      const dx = clampNum(p.deltaX ?? 0, -100000, 100000, 0);
      const dy = clampNum(p.deltaY ?? 0, -100000, 100000, 0);
      if (x === null || y === null) return { ok: false, error: 'x/y 需为非负整数' };
      return { ok: true, can: { x, y, deltaX: dx, deltaY: dy } };
    }
    case 'key': {
      const vk = jieXiCombo(String(p.combo || ''));
      if (!vk) return { ok: false, error: 'combo 非法（示例：ctrl+s / alt+tab / enter / esc / f5）' };
      return { ok: true, can: { vk } };
    }
    case 'type_text': {
      const text = String(p.text ?? '');
      if (!text.length || text.length > 4000) return { ok: false, error: 'text 长度需为 1–4000' };
      return { ok: true, can: { text } };
    }
    case 'wait': {
      const ms = clampNum(p.ms ?? 300, 0, 10000, 300);
      return { ok: true, can: { ms } };
    }
    default:
      return { ok: false, error: 'unknown-action' };
  }
}

/** PowerShell 注入脚本（固定内容；参数全部走命令行，避免引号注入） */
const PS = [
  'param([string]$A,[int]$X=0,[int]$Y=0,[int]$FX=0,[int]$FY=0,[int]$TX=0,[int]$TY=0,[string]$B="left",[int]$C=1,[int]$DX=0,[int]$DY=0,[int[]]$VK=@(),[string]$T="",[int]$MS=0)',
  'Add-Type @\'\'',
  'using System; using System.Runtime.InteropServices;',
  'public class W {',
  '  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);',
  '  [DllImport("user32.dll")] public static extern void mouse_event(uint f,int dx,int dy,int d,IntPtr e);',
  '  [DllImport("user32.dll")] public static extern void keybd_event(byte k,byte s,uint f,IntPtr e);',
  '}',
  '\'\'\' | Out-Null',
  'switch ($A) {',
  '  "mouse_move" { [W]::SetCursorPos($X,$Y) | Out-Null }',
  '  "click" {',
  '    [W]::SetCursorPos($X,$Y) | Out-Null',
  '    $down = if ($B -eq "right") { 0x0008 } elseif ($B -eq "middle") { 0x0020 } else { 0x0002 }',
  '    $up   = if ($B -eq "right") { 0x0010 } elseif ($B -eq "middle") { 0x0040 } else { 0x0004 }',
  '    for ($i=0; $i -lt $C; $i++) { [W]::mouse_event($down,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 30; [W]::mouse_event($up,0,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 40 }',
  '  }',
  '  "drag" {',
  '    [W]::SetCursorPos($FX,$FY) | Out-Null; [W]::mouse_event(0x0002,0,0,0,[IntPtr]::Zero)',
  '    $steps = 12; for ($i=1; $i -le $steps; $i++) { $nx = [int]($FX + ($TX-$FX)*$i/$steps); $ny = [int]($FY + ($TY-$FY)*$i/$steps); [W]::SetCursorPos($nx,$ny) | Out-Null; Start-Sleep -Milliseconds 15 }',
  '    [W]::mouse_event(0x0004,0,0,0,[IntPtr]::Zero)',
  '  }',
  '  "scroll" { [W]::SetCursorPos($X,$Y) | Out-Null; [W]::mouse_event(0x0800,0,0,$DY,[IntPtr]::Zero) }',
  '  "key" {',
  '    foreach ($k in $VK) { [W]::keybd_event([byte]$k,0,0,[IntPtr]::Zero); Start-Sleep -Milliseconds 20 }',
  '    for ($i = $VK.Length - 1; $i -ge 0; $i--) { [W]::keybd_event([byte]$VK[$i],0,2,[IntPtr]::Zero); Start-Sleep -Milliseconds 20 }',
  '  }',
  '  "type_text" { Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SendKeys]::SendWait($T) }',
  '  "wait" { Start-Sleep -Milliseconds $MS }',
  '}',
].join('\n');

/** 把归一化后的参数转成 powershell 命令行参数（纯函数，可离线断言） */
export function gouJianCanShu(dongZuo: ZhuRuDongZuo, can: Record<string, unknown>): string[] {
  const out: string[] = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', '<SCRIPT>', '-A', dongZuo];
  const push = (k: string, v: unknown) => { if (v !== undefined && v !== null) out.push('-' + k, String(v)); };
  if (dongZuo === 'mouse_move' || dongZuo === 'click' || dongZuo === 'scroll') { push('X', can.x); push('Y', can.y); }
  if (dongZuo === 'click') { push('B', can.button); push('C', can.clicks); }
  if (dongZuo === 'drag') { push('FX', can.fromX); push('FY', can.fromY); push('TX', can.toX); push('TY', can.toY); }
  if (dongZuo === 'scroll') { push('DX', can.deltaX); push('DY', can.deltaY); }
  if (dongZuo === 'key') { push('VK', (can.vk as number[]).join(',')); }
  if (dongZuo === 'type_text') { push('T', can.text); }
  if (dongZuo === 'wait') { push('MS', can.ms); }
  return out;
}

let scriptPath = '';
function naJiaoBen(): string {
  if (scriptPath && fs.existsSync(scriptPath)) return scriptPath;
  const p = path.join(os.tmpdir(), 'warmy-cu-inject.ps1');
  fs.writeFileSync(p, PS, 'utf8');
  scriptPath = p;
  return p;
}

/** 真正执行注入（独立子进程）。非 Windows 一律如实返回 unsupported-platform。 */
export async function zhuRu(dongZuo: ZhuRuDongZuo, p: ZhuRuCanShu, timeoutMs = 15000): Promise<ZhuRuJieGuo> {
  const t0 = Date.now();
  if (process.platform !== 'win32') return { ok: false, ms: 0, via: 'unsupported', error: 'unsupported-platform（系统级注入目前只支持 Windows）' };
  const g = guiFanCanShu(dongZuo, p);
  if (!g.ok) return { ok: false, ms: 0, via: 'powershell', error: g.error };
  const args = gouJianCanShu(dongZuo, g.can).map((a) => (a === '<SCRIPT>' ? naJiaoBen() : a));
  return await new Promise<ZhuRuJieGuo>((resolve) => {
    let done = false;
    const fin = (r: ZhuRuJieGuo) => { if (!done) { done = true; resolve(r); } };
    try {
      const ch = spawn(tanCePowerShell().exe, args, { windowsHide: true });
      let err = '';
      ch.stderr?.on('data', (d) => { err += String(d); });
      const t = setTimeout(() => { try { ch.kill(); } catch { /* noop */ } fin({ ok: false, ms: Date.now() - t0, via: 'powershell', error: 'timeout' }); }, timeoutMs);
      ch.on('error', (e) => { clearTimeout(t); fin({ ok: false, ms: Date.now() - t0, via: 'powershell', error: String(e.message || e) }); });
      ch.on('close', (code) => { clearTimeout(t); fin({ ok: code === 0, ms: Date.now() - t0, via: 'powershell', ...(code === 0 ? {} : { error: (err || ('exit=' + code)).slice(0, 300) }) }); });
    } catch (e) {
      fin({ ok: false, ms: Date.now() - t0, via: 'powershell', error: e instanceof Error ? e.message : String(e) });
    }
  });
}
