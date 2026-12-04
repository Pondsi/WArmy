/**
 * mobile-web/shell-source —— 手机端**外壳静态托管的双源智能选择**。
 *
 * 背景：外壳（手机浏览器里跑的那份 UI）**不由中继站提供**（中继站不可信，替换外壳即可窃取配对密钥），
 * 而是由 WArmy 自己的静态托管提供。国内网络下单一托管源可能不可达，所以同时配两个源。
 *
 * 口径（用户拍板，不得改）：
 *  · **两个源同时获取**（并发，不串行等）；
 *  · 其中**一个失败 ⇒ 静默使用另一个**（不弹窗打断用户，但状态里如实记失败原因）；
 *  · **两个都失败 ⇒ 提示用户**（绝不假装成功，也不悄悄退回不可信来源）；
 *  · **两个都成功 ⇒ 以版本高的为准**（同版本取先返回/更快的那个，行为等价）。
 *
 * 每个源的校验链（任何一环不过 ⇒ 该源判失败，不影响另一个）：
 *  1. `GET {base}shell.json` —— 清单，必须 < 8 KiB 且是 JSON；
 *  2. 清单字段必须合法：`version` 是 semver、`sha256` 是 64 位十六进制、`entry` 是**相对路径**
 *     （禁止 `..`、禁止绝对路径、禁止 `//host` 协议相对、禁止跨源跳转）；
 *  3. `GET {base}{entry}` —— 外壳本体，必须 < 512 KiB 且是 HTML；
 *  4. **sha256(本体) 必须等于清单声明值** —— 防半截下载、防托管被改写。
 */
import { createHash } from 'node:crypto';

export type YuanId = 'github' | 'gitee';

export interface YuanPeiZhi {
  id: YuanId;
  /** 结尾必须带 `/`；例如 `https://pondsi.github.io/WArmy/mobile-shell/` */
  base: string;
  biaoQian: string;
}

/**
 * 默认双源（与发布仓库一致：GitHub Pondsi/WArmy、Gitee pondsi/WArmy）。
 *
 * R338③：**Gitee Pages 已于 2024-05 下线且无恢复计划**（官方回复「不可抗原因」），因此国内源改用
 * **Gitee 仓库 raw 直链**（仓库本身仍在运营）：
 *   `https://gitee.com/pondsi/WArmy/raw/gh-pages/mobile-shell/`
 * 实测（2026-12-04）：`shell.json` 与 `index.html` 均 200，index.html 的 sha256 与清单**逐字节一致**。
 *
 * 为什么 raw 直链对我方可用：
 *  · 外壳由**桌面端代取**（Node fetch），不需要浏览器 CORS、不依赖正确的 Content-Type（raw 回 text/plain）；
 *  · 我方只用 fetch 读文本 + 校验 sha256，不渲染、不执行远端脚本。
 *
 * 注意：PowerShell 的 `Invoke-WebRequest` 会被 Gitee 以 451 拦（UA 因素），**不代表文件不可取**；
 * 我方真实路径是 Node fetch，正常 200。
 */
export const WAI_KE_YUAN_MO_REN: readonly YuanPeiZhi[] = [
  { id: 'github', base: 'https://pondsi.github.io/WArmy/mobile-shell/', biaoQian: 'GitHub Pages' },
  { id: 'gitee', base: 'https://gitee.com/pondsi/WArmy/raw/gh-pages/mobile-shell/', biaoQian: 'Gitee 仓库直链' },
];

export interface ShellQingDan {
  version: string;
  sha256: string;
  entry: string;
  bytes?: number;
  builtAt?: string;
}

export interface HouXuan {
  yuan: YuanId;
  biaoQian: string;
  url: string;
  ok: boolean;
  ms: number;
  version?: string;
  /** 外壳本体（仅 `zhiQingDan=false` 时给出） */
  html?: string;
  sha256?: string;
  /** 失败原因（成功时不填）；给用户看的文案由调用方按 `error` 归类 */
  error?: string;
}

export type XuanZeZhuangTai = 'both-ok' | 'one-ok' | 'none';

export interface XuanZeJieGuo {
  state: XuanZeZhuangTai;
  /** 选中的那个（`none` 时为 null） */
  chosen: HouXuan | null;
  /** 两个源的完整结果（按配置顺序），永不省略 —— 失败原因要能被如实展示 */
  candidates: HouXuan[];
  /** 一个失败时静默用另一个：这里列出被静默忽略的失败源（不弹窗，但可写日志/状态栏） */
  jingMoShiBai: HouXuan[];
  /** 两个都失败时给用户的提示（`none` 以外不填） */
  tiShi?: string;
  /** 双败时若调用方给了缓存，是否可用缓存兜底（**仍需提示用户**，不静默） */
  keYongHuanCun: boolean;
}

export interface HuoQuXuanXiang {
  /** 每源超时（默认 4000ms） */
  timeoutMs?: number;
  /** 只取清单不取本体（桌面端生成二维码时用：只需知道哪个源可达、版本多高） */
  zhiQingDan?: boolean;
  /** 本地是否已有缓存外壳（双败时如实告知可兜底，但不自动用） */
  youHuanCun?: boolean;
  /** 注入 fetch（实跑校验用本地 HTTP 服务替换） */
  fetchImpl?: typeof fetch;
  now?: () => number;
}

const QING_DAN_MAX = 8 * 1024;
const BEN_TI_MAX = 512 * 1024;
const SEMVER = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/;

/** 是否是合法 semver（外壳版本必须可比，否则「取版本高者」无从谈起） */
export function shiSemver(s: unknown): s is string {
  return typeof s === 'string' && SEMVER.test(s);
}

/**
 * semver 比较：a>b 返回正数，a<b 返回负数，相等 0。
 * 预发布版（`-rc.1`）低于同版本正式版；数字段按数值比（不是字典序，`10 > 9`）。
 */
export function biJiaoBanBen(a: string, b: string): number {
  const ma = SEMVER.exec(a);
  const mb = SEMVER.exec(b);
  if (!ma || !mb) return 0;
  for (let i = 1; i <= 3; i++) {
    const d = Number(ma[i]) - Number(mb[i]);
    if (d !== 0) return d > 0 ? 1 : -1;
  }
  const pa = ma[4] ?? '';
  const pb = mb[4] ?? '';
  if (pa === pb) return 0;
  if (!pa) return 1;   // a 是正式版、b 是预发布
  if (!pb) return -1;
  return pa > pb ? 1 : -1;
}

/** `entry` 必须是同目录下的相对路径；任何能跳出 base 的写法一律拒绝 */
export function shiAnQuanEntry(entry: unknown): entry is string {
  if (typeof entry !== 'string' || !entry) return false;
  if (entry.length > 200) return false;
  if (entry.startsWith('/') || entry.startsWith('\\')) return false;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(entry)) return false; // 绝对 URL / data: / javascript:
  if (entry.includes('\\')) return false;
  if (entry.split('/').some((seg) => seg === '..' || seg === '.' || seg === '')) return false;
  return /^[\w.-]+(?:\/[\w.-]+)*$/.test(entry);
}

function guiFanBase(base: string): string {
  return base.endsWith('/') ? base : base + '/';
}

async function duWanZheng(res: Response, max: number): Promise<string> {
  const len = Number(res.headers.get('content-length') || 0);
  if (len > max) throw new Error('too-large');
  const text = await res.text();
  if (Buffer.byteLength(text, 'utf8') > max) throw new Error('too-large');
  return text;
}

async function daiChao<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_r, rej) => { timer = setTimeout(() => rej(new Error(`${what}-timeout`)), ms); }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function quYiYuan(y: YuanPeiZhi, o: HuoQuXuanXiang): Promise<HouXuan> {
  const t0 = (o.now ?? Date.now)();
  const f = o.fetchImpl ?? fetch;
  const base = guiFanBase(y.base);
  const url = base + 'shell.json';
  const r: HouXuan = { yuan: y.id, biaoQian: y.biaoQian, url, ok: false, ms: 0 };
  const timeout = o.timeoutMs ?? 4000;
  try {
    const res = await daiChao(f(url, { cache: 'no-store' }), timeout, 'manifest');
    if (!res.ok) throw new Error(`http-${res.status}`);
    const txt = await daiChao(duWanZheng(res, QING_DAN_MAX), timeout, 'manifest-body');
    let q: ShellQingDan;
    try { q = JSON.parse(txt) as ShellQingDan; } catch { throw new Error('manifest-bad-json'); }
    if (!shiSemver(q.version)) throw new Error('manifest-bad-version');
    if (!/^[0-9a-f]{64}$/.test(String(q.sha256 || ''))) throw new Error('manifest-bad-sha256');
    if (!shiAnQuanEntry(q.entry)) throw new Error('manifest-bad-entry');
    r.version = q.version;
    if (o.zhiQingDan) {
      r.ok = true;
      r.sha256 = q.sha256;
      r.url = base + q.entry;
      return r;
    }
    const hres = await daiChao(f(base + q.entry, { cache: 'no-store' }), timeout, 'shell');
    if (!hres.ok) throw new Error(`http-${hres.status}`);
    const html = await daiChao(duWanZheng(hres, BEN_TI_MAX), timeout, 'shell-body');
    if (!/<html|<!doctype/i.test(html)) throw new Error('not-html');
    const sum = createHash('sha256').update(html, 'utf8').digest('hex');
    if (sum !== q.sha256) throw new Error('sha-mismatch');
    r.ok = true;
    r.html = html;
    r.sha256 = sum;
    r.url = base + q.entry;
    return r;
  } catch (e) {
    r.error = e instanceof Error ? e.message : String(e);
    return r;
  } finally {
    r.ms = (o.now ?? Date.now)() - t0;
  }
}

/**
 * 双源智能选择。
 *
 * 返回值的三种状态：
 *  · `both-ok` —— 两个都成功，取**版本高者**；
 *  · `one-ok`  —— 只有一个成功，**静默**用它（失败原因留在 `jingMoShiBai` 里，不打断用户）；
 *  · `none`    —— 两个都失败，`tiShi` 给用户提示；此时才问要不要用缓存（`keYongHuanCun`）。
 */
export async function xuanZeWaiKe(
  yuan: readonly YuanPeiZhi[] = WAI_KE_YUAN_MO_REN,
  o: HuoQuXuanXiang = {},
): Promise<XuanZeJieGuo> {
  const lie = [...yuan];
  // 并发：两个源同时发，任何一个慢/挂都不拖累另一个（各自超时）
  const candidates = await Promise.all(lie.map((y) => quYiYuan(y, o)));
  const ok = candidates.filter((c) => c.ok);
  const jingMoShiBai = candidates.filter((c) => !c.ok);
  const keYongHuanCun = o.youHuanCun === true;

  if (!ok.length) {
    const ming = candidates.map((c) => `${c.biaoQian}（${c.error || '未知错误'}）`).join('、');
    return {
      state: 'none',
      chosen: null,
      candidates,
      jingMoShiBai,
      tiShi: `手机外壳的两个托管源都取不到：${ming}。请检查网络后重试${keYongHuanCun ? '，或改用上次缓存的外壳' : ''}。`,
      keYongHuanCun,
    };
  }
  if (ok.length === 1) {
    return { state: 'one-ok', chosen: ok[0] ?? null, candidates, jingMoShiBai, keYongHuanCun };
  }
  // 两个都成功 ⇒ 版本高者胜；同版本取更快的那个（内容相同，行为等价）
  const sorted = [...ok].sort((a, b) => {
    const d = biJiaoBanBen(String(b.version || '0.0.0'), String(a.version || '0.0.0'));
    if (d !== 0) return d;
    return a.ms - b.ms;
  });
  return { state: 'both-ok', chosen: sorted[0] ?? null, candidates, jingMoShiBai, keYongHuanCun };
}

/** 失败原因 → 给用户看的一句话（不暴露内部栈） */
export function shiBaiWenAn(error: string | undefined): string {
  const e = String(error || '');
  if (!e) return '未知错误';
  if (e.endsWith('-timeout')) return '超时';
  if (e.startsWith('http-')) return `HTTP ${e.slice(5)}`;
  if (e === 'manifest-bad-json') return '清单不是合法 JSON';
  if (e === 'manifest-bad-version') return '清单版本号不合法';
  if (e === 'manifest-bad-sha256') return '清单缺少校验值';
  if (e === 'manifest-bad-entry') return '清单入口路径不安全';
  if (e === 'not-html') return '外壳不是 HTML';
  if (e === 'sha-mismatch') return '外壳校验值不符（可能被改写或下载不全）';
  if (e === 'too-large') return '响应过大';
  return e;
}
