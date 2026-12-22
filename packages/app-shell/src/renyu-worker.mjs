/**
 * renyu-worker.mjs —— WArmy 加载外部独立包「renyu」的隔离子进程（纯 Node ESM，零依赖）。
 *
 * 为什么放子进程：
 *  · renyu 由用户通过双源更新独立下载/升级，版本独立于 WArmy 随包代码，进程隔离避免外部包异常拖垮主进程；
 *  · 与 diwen-worker.mjs 同一架构：主进程经 stdin/stdout 的 JSON-line RPC 通信。
 *
 * 协议（一行一个 JSON）：
 *  父 → 子：{ kind:'req', id, method:'shenCha'|'reconfigure'|'ping', params } 或 { kind:'res', id, ok, result, error }（回应反向 complete）
 *  子 → 父：{ kind:'ready', ok, version, error? } / { kind:'res', id, ok, result?, error? } / { kind:'req', id, method:'complete', params } / { kind:'log', text }
 *
 * 防 stdout 污染：接管 console.log/info/warn，把它们转成协议 { kind:'log' } 帧走 stdout（或写 stderr），绝不把裸文本写进协议流。
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { pathToFileURL } from 'node:url';

const rawWrite = (obj) => {
  try { process.stdout.write(JSON.stringify(obj) + '\n'); } catch { /* noop */ }
};
for (const k of ['log', 'info', 'warn']) {
  console[k] = (...args) => rawWrite({ kind: 'log', text: args.map((a) => typeof a === 'string' ? a : JSON.stringify(a)).join(' ').slice(0, 500) });
}

const renYuDir = String(process.env.RENYU_DIR || '');
let initialConfig = {};
try { initialConfig = JSON.parse(String(process.env.RENYU_CONFIG_JSON || '{}')) || {}; } catch { initialConfig = {}; }

let factory = null;
let inst = null;
let pkgVersion = null;
let curConfig = initialConfig;
let seq = 1;
const pendingComplete = new Map();

function callHostComplete(params) {
  return new Promise((resolve, reject) => {
    const id = 'c' + (seq++) + '-' + Date.now();
    const timer = setTimeout(() => {
      pendingComplete.delete(id);
      reject(new Error('renyu-host-complete-timeout'));
    }, 120000);
    pendingComplete.set(id, { resolve, reject, timer });
    rawWrite({ kind: 'req', id, method: 'complete', params });
  });
}

async function boot(cfg) {
  if (!renYuDir) throw new Error('RENYU_DIR 未指定');
  const pkgFile = path.join(renYuDir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  if (pkg.name !== 'renyu') throw new Error('目标目录不是 renyu 包（name=' + String(pkg.name) + '）');
  pkgVersion = String(pkg.version || '');
  const mainRel = String(pkg.main || './dist/index.js');
  const entry = path.resolve(renYuDir, mainRel);
  if (!entry.startsWith(path.resolve(renYuDir) + path.sep) && entry !== path.resolve(renYuDir)) throw new Error('entry 越界');
  const mod = await import(pathToFileURL(entry).href);
  const fn = mod.createRenyu || (mod.default && mod.default.createRenyu);
  if (typeof fn !== 'function') throw new Error('renyu 包未导出 createRenyu');
  factory = fn;
  inst = fn({
    complete: callHostComplete,
    config: cfg || {},
    log: (m) => rawWrite({ kind: 'log', text: String(m || '').slice(0, 400) }),
  });
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  const s = String(line || '').trim();
  if (!s) return;
  let m = null;
  try { m = JSON.parse(s); } catch { return; }
  if (!m || typeof m !== 'object') return;

  // 父进程回应我们的 complete 请求
  if (m.kind === 'res' && typeof m.id === 'string' && pendingComplete.has(m.id)) {
    const p = pendingComplete.get(m.id);
    pendingComplete.delete(m.id);
    clearTimeout(p.timer);
    if (m.ok) p.resolve(m.result || { text: '' });
    else p.reject(new Error(String(m.error || 'host-complete-failed')));
    return;
  }

  if (m.kind !== 'req') return;
  const id = m.id;
  try {
    if (m.method === 'shenCha') {
      if (!inst || typeof inst.shenCha !== 'function') throw new Error('renyu 实例未初始化');
      const r = await inst.shenCha(m.params?.request || {}, undefined);
      rawWrite({ kind: 'res', id, ok: true, result: r });
    } else if (m.method === 'reconfigure') {
      curConfig = m.params?.config && typeof m.params.config === 'object' ? m.params.config : {};
      if (typeof factory === 'function') {
        inst = factory({
          complete: callHostComplete,
          config: curConfig,
          log: (x) => rawWrite({ kind: 'log', text: String(x || '').slice(0, 400) }),
        });
      }
      rawWrite({ kind: 'res', id, ok: true, result: { ok: true } });
    } else if (m.method === 'ping') {
      const state = inst && typeof inst.zhuangTai === 'function' ? await inst.zhuangTai() : null;
      rawWrite({ kind: 'res', id, ok: true, result: { ok: true, version: pkgVersion, state } });
    } else {
      rawWrite({ kind: 'res', id, ok: false, error: 'unknown-method:' + String(m.method || '') });
    }
  } catch (e) {
    rawWrite({ kind: 'res', id, ok: false, error: String((e && e.message) || e).slice(0, 500) });
  }
});

rl.on('close', () => { try { process.exit(0); } catch { /* noop */ } });

try {
  await boot(curConfig);
  rawWrite({ kind: 'ready', ok: true, version: pkgVersion });
} catch (e) {
  process.stdout.write(JSON.stringify({ kind: 'ready', ok: false, error: String((e && e.message) || e).slice(0, 500) }) + '\n', () => process.exit(0));
}
