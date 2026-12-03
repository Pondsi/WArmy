/**
 * 自动更新：真实查询 + 真实下载（校验），不伪装成功
 *
 * 之前 `warmy:jianChaGengXin` 恒定返回 { ok:true, upToDate:true }，
 * `warmy:ziDongGengXinJianCha/download` 是「no release channel configured」占位。
 * 这里做成可验证的真实实现：
 *
 * 1. 更新源可配置（优先 settings.json 的 updateFeedUrl，其次环境变量），未配置时
 *    返回 status='not-configured'，绝不伪装成「已是最新」。
 * 2. 查询走真实 HTTP(S)，每种真实结果返回**可区分**的 status：
 *    up-to-date / update-available / network-error / http-error / invalid-response / not-configured。
 * 3. 下载：流式写盘 + 原子替换 + 大小 / SHA-256 校验，任何校验失败都会删掉半成品。
 *    **安装未实现**（installImplemented:false），不提供看似可用的空壳。
 *
 * 更新源清单（feed）支持两种真实形态：
 *   A. 通用 JSON：{ "version": "0.2.0", "url": "https://…/WArmy-0.2.0.exe",
 *                   "sha256": "…", "size": 12345, "notes": "…", "mandatory": false }
 *      （也接受 latest/latestVersion、downloadUrl/download_url/asset、checksum/hash、
 *        sizeBytes/bytes、releaseNotes/ti、force、publishedAt/published_at/date）
 *   B. GitHub Releases 风格：{ "tag_name": "v0.2.0", "ti": "…",
 *      "assets": [{ "ming": "…", "browser_download_url": "…", "size": 123 }] }
 *      （也接受 /releases 数组，取第一个非 draft 条目）
 *
 * 本模块不依赖 electron，可直接用 node 跑验证脚本。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { duJsonWenJianGeLi, anQuanYuanZiXieJson } from './atomic-json.js';
import {
  suanKuaiZhao,
  jieMaKuaiZhao,
  guiHuaZengLiang,
  zhuangPeiZengLiang,
  type KuaiZhao,
} from './update-blocks.js';

export type UpdateStatus =
  | 'not-configured'
  | 'up-to-date'
  | 'update-available'
  | 'network-error'
  | 'http-error'
  | 'invalid-response'
  | 'updater-unavailable';

/** electron-updater 风格状态，保留给 warmy:ziDongGengXinJianCha */
export type AutoUpdateStatus = 'available' | 'not-available' | 'error' | 'not-configured' | 'unavailable';

export type XiazaiZhuangtai =
  | UpdateStatus
  | 'downloaded'
  | 'no-download-url'
  | 'checksum-mismatch'
  | 'size-mismatch'
  | 'too-large'
  | 'io-error';

export type YanzhengMoshi = 'sha256+size' | 'sha256' | 'size' | 'none';

export interface GengXinQingDan {
  version: string;
  notes?: string;
  downloadUrl?: string;
  sha256?: string;
  size?: number;
  mandatory?: boolean;
  publishedAt?: string;
  /** Ed25519 签名（base64）；配置了公钥时必须有 */
  signature?: string;
  keyId?: string;
  /**
   * R162（D3-C）：**增量更新的分块账地址**（`.warmyblocks`，gzip JSON）。
   * 未声明时由下载地址 + `.warmyblocks` 推导；拉不到就退回整包下载。
   */
  blockmapUrl?: string;
}

export interface GengXinJianChaJieGuo {
  /** 只有在结论明确（有更新 / 已是最新）时为 true；出错与未配置都为 false */
  ok: boolean;
  status: UpdateStatus;
  autoUpdateStatus: AutoUpdateStatus;
  currentVersion: string;
  /** 兼容旧 `warmy:jianChaGengXin` 的 { version } 字段：当前版本 */
  version: string;
  latestVersion?: string;
  updateAvailable?: boolean;
  /** 仅在结论明确时为 true / false，其余情况恒为 false（旧字段，勿单独用于判断） */
  upToDate: boolean;
  /** 更新源展示串（去掉凭据与查询串） */
  source?: string;
  sourceOrigin: 'settings' | 'env' | 'none';
  channel?: string;
  notes?: string;
  downloadUrl?: string;
  sha256?: string;
  size?: number;
  mandatory?: boolean;
  publishedAt?: string;
  blockmapUrl?: string;
  httpStatus?: number;
  /** 机器可读细分原因，如 'bad-json' / 'missing-version' / 'dns-failure' */
  reason?: string;
  /** 人读说明（英文）；界面按 i18nKey 本地化 */
  message: string;
  i18nKey: string;
  checkedAt: number;
  durationMs: number;
  /** R333⑧：所有更新源都失败（GitHub＋Gitee 双源）才为 true；宿主据此发系统消息（每版本一次） */
  allSourcesFailed?: boolean;
  /** R333⑧：各源尝试结果（失败原因列表，供系统消息合并展示） */
  sourcesTried?: Array<{ url: string; status: UpdateStatus; reason?: string }>;
}

export interface GengXinXiaZaiJieGuo {
  ok: boolean;
  status: XiazaiZhuangtai;
  message: string;
  i18nKey: string;
  version?: string;
  filePath?: string;
  bytes?: number;
  sha256?: string;
  expectedSha256?: string;
  yuqiDaxiao?: number;
  verification: YanzhengMoshi;
  yiYanZheng: boolean;
  warning?: string;
  /** 安装路径未实现：显式标记，避免看起来可用 */
  installImplemented: false;
  installNotes: string;
  downloadUrlPresent: boolean;
  /**
   * R162（D3-C）：本次下载是**整包**还是**增量**。
   * 增量只是少下载字节，校验口径与整包完全一致（sha256 + size）。
   */
  mode: 'full' | 'delta';
  /** 实际从网络下载的字节数（增量时远小于 bytes） */
  bytesDownloaded?: number;
  /** 从本机旧包搬过来的字节数 */
  bytesReused?: number;
  blocksTotal?: number;
  blocksReused?: number;
  /** 增量没走成的真实原因（走了整包时填；没尝试增量则为 undefined） */
  deltaFallbackReason?: string;
  checkedAt: number;
  durationMs: number;
}

export interface GengXinYuanXinXi {
  configured: boolean;
  url: string | null;
  origin: 'settings' | 'env' | 'none';
  channel: string;
  currentVersion: string;
  error?: string;
  lastCheck?: { status: UpdateStatus; latestVersion?: string; checkedAt: number } | null;
  lastDownload?: { status: XiazaiZhuangtai; version?: string; yiYanZheng?: boolean; checkedAt: number } | null;
}

export interface GengxinqiXuanxiang {
  currentVersion: string;
  /** 下载落盘目录（主进程传 userData/updates） */
  downloadDir: string;
  /** 状态文件（默认 downloadDir/update-state.json） */
  stateFile?: string;
  /** 读取应用设置（settings.json 内容）；用于解析更新源 */
  getSettings?: () => unknown;
  env?: Record<string, string | undefined>;
  fetchImpl?: typeof fetch;
  /** 清单请求超时 */
  timeoutMs?: number;
  /** 下载超时 */
  downloadTimeoutMs?: number;
  /** 下载硬上限（默认 512MB） */
  maxBytes?: number;
  userAgent?: string;
  /** Ed25519 公钥（base64 SPKI DER）；配置后清单必须带有效签名，否则拒绝 */
  manifestPublicKey?: string;
  /**
   * R162（D3-C）：额外找「旧安装包基准」的目录（主进程传安装目录）。
   * 安装器会把自身种到 `<userData>/updates/base/`，开发态没有种子 ⇒ 自动退回整包。
   */
  baseDirs?: string[];
  /** 关掉增量（诊断/门禁用）；默认开 */
  disableDelta?: boolean;
  log?: (xiaoXi: string) => void;
}

interface LuopanZhuangtai {
  version: 1;
  lastCheck?: GengXinJianChaJieGuo;
  lastDownload?: GengXinXiaZaiJieGuo;
}

const I18N_KEY: Record<UpdateStatus, string> = {
  'not-configured': 'update.status.notConfigured',
  'up-to-date': 'update.status.upToDate',
  'update-available': 'update.status.available',
  'network-error': 'update.status.networkError',
  'http-error': 'update.status.httpError',
  'invalid-response': 'update.status.invalidResponse',
  'updater-unavailable': 'update.status.unavailable',
};

const AUTO_STATUS: Record<UpdateStatus, AutoUpdateStatus> = {
  'not-configured': 'not-configured',
  'up-to-date': 'not-available',
  'update-available': 'available',
  'network-error': 'error',
  'http-error': 'error',
  'invalid-response': 'error',
  'updater-unavailable': 'unavailable',
};

const DEFAULT_MESSAGE: Record<UpdateStatus, string> = {
  'not-configured': 'update feed url is not configured',
  'up-to-date': 'already using the latest version',
  'update-available': 'a newer version is available',
  'network-error': 'update check failed: network error',
  'http-error': 'update check failed: unexpected http status',
  'invalid-response': 'update check failed: feed response is not a valid manifest',
  'updater-unavailable': 'updater is not ready (yingYong still starting)',
};

const DEFAULT_MAX_BYTES = 512 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 12_000;
const DEFAULT_DOWNLOAD_TIMEOUT_MS = 15 * 60_000;
/** R333⑧：内置双更新源——GitHub Releases API＋Gitee 镜像 raw feed（仓库树逐 blob 镜像，feed/latest.json 恒在）。
 * 任一源成功即算成功（另一源失败静默）；双源都失败才报 allSourcesFailed。 */
const NEI_ZHI_GITHUB_FEED = 'https://api.github.com/repos/Pondsi/WArmy/releases/latest';
const NEI_ZHI_GITEE_FEED = 'https://gitee.com/pondsi/WArmy/raw/main/feed/latest.json';
/** 清单最大读取量（超了直接判非法，避免被大响应拖死） */
const MANIFEST_MAX_BYTES = 1024 * 1024;

/** 宽松 semver 解析：可选 v 前缀 + 1~3 段数字 + 可选预发布串 */
export function jieXiBanBen(shuRu: string): { nums: number[]; pre: string[] } | null {
  const v = String(shuRu || '').trim().replace(/^v/i, '');
  if (!v) return null;
  const m = v.match(/^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:[-+]([0-9A-Za-z.-]+))?$/);
  if (!m) return null;
  const nums = [Number(m[1] || 0), Number(m[2] || 0), Number(m[3] || 0)];
  const pre = m[4] ? m[4].split('.').filter(Boolean) : [];
  return { nums, pre };
}

/** a>b 返回 1，a<b 返回 -1，相等 0，无法解析返回 null */
export function bijiaoBanben(a: string, b: string): number | null {
  const va = jieXiBanBen(a);
  const vb = jieXiBanBen(b);
  if (!va || !vb) return null;
  for (let i = 0; i < 3; i++) {
    const x = va.nums[i] ?? 0;
    const y = vb.nums[i] ?? 0;
    if (x !== y) return x > y ? 1 : -1;
  }
  if (!va.pre.length && !vb.pre.length) return 0;
  if (!va.pre.length) return 1; // 正式版 > 预发布版
  if (!vb.pre.length) return -1;
  const changdu = Math.max(va.pre.length, vb.pre.length);
  for (let i = 0; i < changdu; i++) {
    const x = va.pre[i];
    const y = vb.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    const nx = /^\d+$/.test(x);
    const ny = /^\d+$/.test(y);
    if (nx && ny) return Number(x) > Number(y) ? 1 : -1;
    if (nx) return -1; // 数字段 < 字母段
    if (ny) return 1;
    return x > y ? 1 : -1;
  }
  return 0;
}

/** 更新源地址校验：远程只接受 https；http 仅放行环回（本机测试）。不接受内嵌凭据 */
export function jiaoyanGengxinyuanUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const s = String(raw || '').trim();
  if (!s) return { ok: false, error: 'feed url is empty' };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, error: 'feed url is not a valid URL' };
  }
  const h = u.hostname;
  const isLoopback = h === '127.0.0.1' || h === 'localhost' || h === '[::1]' || h === '::1';
  if (u.protocol === 'http:' && !isLoopback) {
    return { ok: false, error: 'feed url must use https (http refused)' };
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') {
    return { ok: false, error: 'feed url must be http(s)' };
  }
  if (u.username || u.password) return { ok: false, error: 'feed url must not embed credentials' };
  u.hash = '';
  return { ok: true, url: u.toString() };
}

/** 展示用：去掉凭据 / 查询串，只留 origin + pathname */
export function xianshiUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.origin}${u.pathname}`;
  } catch {
    return '(invalid url)';
  }
}

function settingsFeed(settings: unknown): { url: string; channel: string } | null {
  if (!settings || typeof settings !== 'object') return null;
  const s = settings as Record<string, unknown>;
  const update = s['update'] && typeof s['update'] === 'object' ? (s['update'] as Record<string, unknown>) : null;
  const gengxin = s['updates'] && typeof s['updates'] === 'object' ? (s['updates'] as Record<string, unknown>) : null;
  const candidates = [
    s['updateFeedUrl'],
    s['updateUrl'],
    update?.['feedUrl'],
    update?.['url'],
    gengxin?.['url'],
    gengxin?.['feedUrl'],
  ];
  for (const c of candidates) {
    if (typeof c === 'string' && c.trim()) {
      const ch = [s['updateChannel'], update?.['channel'], gengxin?.['channel']].find((x) => typeof x === 'string' && x);
      return { url: c.trim(), channel: typeof ch === 'string' ? ch : '' };
    }
  }
  return null;
}

function zifuchuan(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function shuZhi(v: unknown): number | undefined {
  if (typeof v === 'number' && Number.isFinite(v) && v >= 0) return v;
  if (typeof v === 'string' && /^\d+$/.test(v.trim())) return Number(v.trim());
  return undefined;
}

function buer(v: unknown): boolean | undefined {
  if (typeof v === 'boolean') return v;
  if (v === 'true' || v === 1) return true;
  if (v === 'false' || v === 0) return false;
  return undefined;
}

function firstObjectIn(raw: unknown): Record<string, unknown> | null {
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (item && typeof item === 'object' && !Array.isArray(item)) return item as Record<string, unknown>;
    }
    return null;
  }
  if (raw && typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    for (const key of ['releases', 'items', 'updates', 'data']) {
      const neiceng = o[key];
      if (Array.isArray(neiceng)) {
        const found = firstObjectIn(neiceng);
        if (found) return found;
      }
    }
    return o;
  }
  return null;
}

/**
 * 把各种真实 feed 形态归一化；失败给出机器可读原因
 */
export function guiFanHuaGengXinQingDan(
  raw: unknown
): { ok: true; manifest: GengXinQingDan } | { ok: false; reason: string } {
  const obj = firstObjectIn(raw);
  if (!obj) return { ok: false, reason: 'not-an-object' };
  if (obj['draft'] === true || obj['prerelease'] === true) {
    // 预发布/草稿不作为正式更新源
    return { ok: false, reason: obj['draft'] === true ? 'draft-entry' : 'prerelease-entry' };
  }
  const version =
    zifuchuan(obj['version']) ||
    zifuchuan(obj['latest']) ||
    zifuchuan(obj['latestVersion']) ||
    zifuchuan(obj['tag_name']) ||
    zifuchuan(obj['tag']);
  if (!version) return { ok: false, reason: 'missing-version' };
  if (!jieXiBanBen(version)) return { ok: false, reason: 'bad-version' };

  const assets = Array.isArray(obj['assets']) ? (obj['assets'] as unknown[]) : [];
  let assetUrl: string | undefined;
  let assetSize: number | undefined;
  /**
   * R162：GitHub Releases 的 assets 里除了安装包还有 README/LICENSE/SPONSORS/blockmap。
   * 旧代码无条件取第一个带 URL 的资产 ⇒ 上传顺序一变就会把 README 当成「更新包」下载。
   * 现在**优先选本平台安装包扩展名**的资产，其次才退回第一个。
   */
  const pingTaiKuoZhan = process.platform === 'win32' ? ['.exe', '.msi']
    : process.platform === 'darwin' ? ['.dmg', '.pkg']
    : ['.appimage', '.deb', '.rpm'];
  const houXuan: Array<{ url: string; size?: number; rang: number; digest?: string }> = [];
  for (const a of assets) {
    if (!a || typeof a !== 'object') continue;
    const jiLu = a as Record<string, unknown>;
    const u = zifuchuan(jiLu['browser_download_url']) || zifuchuan(jiLu['url']);
    if (!u) continue;
    const ming = (zifuchuan(jiLu['name']) || u).toLowerCase();
    const shiAnZhuangBao = pingTaiKuoZhan.some((k) => ming.endsWith(k));
    const shiFuZhuChanWu = /\.(blockmap|warmyblocks|yml|yaml|txt|md|png|jpg|zip|tar\.gz)$/.test(ming);
    houXuan.push({ url: u, size: shuZhi(jiLu['size']), rang: shiAnZhuangBao ? 0 : (shiFuZhuChanWu ? 2 : 1), digest: zifuchuan(jiLu['digest']) });
  }
  houXuan.sort((x, y) => x.rang - y.rang);
  let assetDigest: string | undefined;
  if (houXuan.length) {
    assetUrl = houXuan[0]?.url;
    assetSize = houXuan[0]?.size;
    assetDigest = houXuan[0]?.digest;
  }
  /**
   * R162 真机缺陷修复：**GitHub Release 对象的 `url` 是 API 端点，不是文件**。
   * 旧代码无条件优先 `obj['url']` ⇒ 用默认更新源
   * `https://api.github.com/repos/<o>/<r>/releases/latest` 时，解析出的下载地址是
   * `https://api.github.com/repos/<o>/<r>/releases/<id>`（一个 JSON 端点）。
   * 后果：「检查更新」能报新版本，但「下载更新」永远失败（拉回来的是 JSON，
   * 且 feed 没声明 sha256 ⇒ 按供应链口径丢弃）。本轮对真实远端实测抓到了这个。
   * 修法：当 `url` 是 GitHub API 的 releases 端点且已选中资产时，用资产地址。
   */
  const dingCengUrl = zifuchuan(obj['url']);
  const shiApiDuanDian = !!dingCengUrl && /^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/releases(\/|$)/i.test(dingCengUrl);
  const downloadUrl =
    (shiApiDuanDian && assetUrl ? assetUrl : dingCengUrl) ||
    zifuchuan(obj['downloadUrl']) ||
    zifuchuan(obj['download_url']) ||
    zifuchuan(obj['browser_download_url']) ||
    zifuchuan(obj['file']) ||
    zifuchuan(obj['asset']) ||
    assetUrl ||
    // GitHub 兜底：没有构建产物时退回 release 页面（仅查询可用，下载会判 no-download-url）
    zifuchuan(obj['html_url']);

  /**
   * R162：GitHub 的资产带 `digest: "sha256:<hex>"`。不读它的话，GitHub API 形态的 feed
   * 永远拿不到 sha256 ⇒ 下载会被供应链口径一律丢弃（等于自动更新不可用）。
   * 顶层显式声明优先；其次用**选中资产**的 digest。
   */
  const yuanwenSanlie = zifuchuan(obj['sha256']) || zifuchuan(obj['checksum']) || zifuchuan(obj['hash']) || zifuchuan(obj['shasum']) || assetDigest;
  let sha256: string | undefined;
  if (yuanwenSanlie) {
    const yiQingLi = yuanwenSanlie.replace(/^sha256[-:]/i, '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(yiQingLi)) return { ok: false, reason: 'bad-checksum' };
    sha256 = yiQingLi;
  }
  const size = shuZhi(obj['size']) ?? shuZhi(obj['sizeBytes']) ?? shuZhi(obj['bytes']) ?? assetSize;
  if (size !== undefined && size <= 0) return { ok: false, reason: 'bad-size' };

  const manifest: GengXinQingDan = { version };
  const notes = zifuchuan(obj['notes']) || zifuchuan(obj['releaseNotes']) || zifuchuan(obj['ti']) || zifuchuan(obj['changelog']);
  if (notes) manifest.notes = notes.slice(0, 4000);
  if (downloadUrl) manifest.downloadUrl = downloadUrl;
  if (sha256) manifest.sha256 = sha256;
  if (size !== undefined) manifest.size = size;
  const mandatory = buer(obj['mandatory']) ?? buer(obj['force']) ?? buer(obj['required']);
  if (mandatory !== undefined) manifest.mandatory = mandatory;
  const publishedAt = zifuchuan(obj['publishedAt']) || zifuchuan(obj['published_at']) || zifuchuan(obj['date']) || zifuchuan(obj['created_at']);
  if (publishedAt) manifest.publishedAt = publishedAt;
  const signature = zifuchuan(obj['signature']) || zifuchuan(obj['sig']);
  if (signature) manifest.signature = signature;
  const keyId = zifuchuan(obj['keyId']) || zifuchuan(obj['key_id']);
  if (keyId) manifest.keyId = keyId;
  /**
   * R162（D3-C）：分块账地址。显式声明优先；否则由下载地址推导。
   * 推导只在 http(s) 且看起来是安装包时做，避免给「查询-only feed」凭空造地址。
   */
  const zhangUrl = zifuchuan(obj['blockmapUrl']) || zifuchuan(obj['blockmap_url']) || zifuchuan(obj['warmyBlocksUrl']);
  if (zhangUrl) {
    manifest.blockmapUrl = zhangUrl;
  } else if (manifest.downloadUrl && /^https?:/i.test(manifest.downloadUrl) && /\.(exe|msi|dmg|pkg|appimage|deb|rpm)$/i.test(manifest.downloadUrl.split('?')[0] ?? '')) {
    manifest.blockmapUrl = `${manifest.downloadUrl}.warmyblocks`;
  }
  return { ok: true, manifest };
}

/** 签名覆盖的规范化正文：键排序、剔除 signature/keyId（二者本身不参与签名） */
export function qingDanQianMingWen(manifest: GengXinQingDan): string {
  const { signature: _s, keyId: _k, ...rest } = manifest;
  const pai = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(pai);
    if (v && typeof v === 'object') {
      const o = v as Record<string, unknown>;
      const r: Record<string, unknown> = {};
      for (const k of Object.keys(o).sort()) r[k] = pai(o[k]);
      return r;
    }
    return v;
  };
  return JSON.stringify(pai(rest));
}

/** 校验清单签名；公钥为 base64 SPKI DER（Ed25519） */
export function yanZhengQingDanQianMing(
  manifest: GengXinQingDan,
  publicKeyB64: string
): { ok: boolean; reason?: string } {
  if (!manifest.signature) return { ok: false, reason: 'signature-missing' };
  let key: crypto.KeyObject;
  try {
    key = crypto.createPublicKey({ key: Buffer.from(String(publicKeyB64), 'base64'), format: 'der', type: 'spki' });
  } catch {
    return { ok: false, reason: 'public-key-invalid' };
  }
  try {
    const ok = crypto.verify(null, Buffer.from(qingDanQianMingWen(manifest), 'utf8'), key, Buffer.from(manifest.signature, 'base64'));
    return ok ? { ok: true } : { ok: false, reason: 'bad-signature' };
  } catch {
    return { ok: false, reason: 'bad-signature' };
  }
}

/** 网络错误 → 粗粒度、无敏感信息的描述 */
export function guileiHuoquCuowu(e: unknown): { reason: string; message: string } {
  const code = (() => {
    const anyE = e as { code?: unknown; cause?: { code?: unknown } } | null;
    const c1 = anyE && typeof anyE.code === 'string' ? anyE.code : '';
    const c2 = anyE?.cause && typeof anyE.cause.code === 'string' ? anyE.cause.code : '';
    return c1 || c2;
  })();
  const ming = e instanceof Error ? e.name : '';
  if (ming === 'AbortError' || code === 'ABORT_ERR') return { reason: 'timeout', message: 'update check timed out' };
  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { reason: 'dns-failure', message: 'update check failed: cannot resolve update host' };
    case 'ECONNREFUSED':
      return { reason: 'connection-refused', message: 'update check failed: connection refused' };
    case 'ECONNRESET':
    case 'EPIPE':
      return { reason: 'connection-reset', message: 'update check failed: connection reset' };
    case 'ETIMEDOUT':
      return { reason: 'timeout', message: 'update check timed out' };
    case 'CERT_HAS_EXPIRED':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return { reason: 'tls-error', message: 'update check failed: TLS certificate rejected' };
    default:
      return { reason: 'fetch-failed', message: 'update check failed: network request failed' };
  }
}

function sanitizeSegment(s: string): string {
  const yiQingLi = String(s || '').replace(/[\\/:*?"<>|\s]/g, '_').replace(/\.+$/, '');
  return yiQingLi.slice(0, 64) || 'latest';
}

/**
 * 丢弃半成品：先释放文件句柄（Windows 下未释放就删不掉），再删文件。
 * 全部失败也不抛：调用方已经要返回错误状态了。
 */
async function diuqiBufen(ws: fs.WriteStream, file: string): Promise<void> {
  const alreadyDown = ws.destroyed;
  try {
    if (!alreadyDown) ws.destroy();
  } catch {
    /* 忽略 */
  }
  if (!alreadyDown) {
    await new Promise<void>((resolve) => {
      const t = setTimeout(resolve, 1500);
      ws.once('close', () => {
        clearTimeout(t);
        resolve();
      });
    });
  }
  for (let i = 0; i < 5; i++) {
    try {
      fs.rmSync(file, { force: true });
      return;
    } catch {
      await new Promise<void>((r) => setTimeout(r, 50));
    }
  }
}

function youUrlQuWenJianMing(raw: string, version: string): string {
  try {
    const u = new URL(raw);
    const base = path.posix.basename(u.pathname);
    const safe = base.replace(/[\\/:*?"<>|\s]/g, '_');
    if (safe && safe !== '.' && safe !== '..' && safe.length > 1) return safe.slice(0, 120);
  } catch {
    /* 用兜底名 */
  }
  return `warmy-${sanitizeSegment(version)}-update.bin`;
}

export class Gengxinqi {
  private readonly currentVersion: string;
  private readonly downloadDir: string;
  private readonly stateFile: string;
  private readonly getSettings: (() => unknown) | null;
  private readonly env: Record<string, string | undefined>;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly downloadTimeoutMs: number;
  private readonly maxBytes: number;
  private readonly userAgent: string;
  private readonly manifestPublicKey: string;
  private readonly baseDirs: string[];
  private readonly disableDelta: boolean;
  private readonly log: (xiaoXi: string) => void;
  /** R333⑧：当前正在查的源（result() 展示用；check() 逐源设置） */
  private linShiYuan: string | null = null;

  constructor(opts: GengxinqiXuanxiang) {
    this.currentVersion = opts.currentVersion || '0.0.0';
    this.downloadDir = opts.downloadDir;
    this.stateFile = opts.stateFile || path.join(opts.downloadDir, 'update-state.json');
    this.getSettings = opts.getSettings || null;
    this.env = opts.env || process.env;
    this.fetchImpl = opts.fetchImpl || ((...args: Parameters<typeof fetch>) => fetch(...args));
    this.timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.downloadTimeoutMs = opts.downloadTimeoutMs ?? DEFAULT_DOWNLOAD_TIMEOUT_MS;
    this.maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES;
    this.userAgent = opts.userAgent || `WArmy/${this.currentVersion}`;
    this.manifestPublicKey = String(opts.manifestPublicKey || '').trim();
    this.baseDirs = Array.isArray(opts.baseDirs) ? opts.baseDirs.filter((d) => typeof d === 'string' && d.trim()) : [];
    this.disableDelta = opts.disableDelta === true;
    this.log = opts.log || (() => {});
  }

  // ── 更新源 ──

  resolveSource(): { url: string | null; origin: 'settings' | 'env' | 'none'; channel: string; error?: string } {
    let settingsRaw: unknown = null;
    try {
      settingsRaw = this.getSettings ? this.getSettings() : null;
    } catch {
      settingsRaw = null;
    }
    const fromSettings = settingsFeed(settingsRaw);
    if (fromSettings) {
      const v = jiaoyanGengxinyuanUrl(fromSettings.url);
      if (!v.ok) return { url: null, origin: 'settings', channel: fromSettings.channel, error: v.error };
      return { url: v.url, origin: 'settings', channel: fromSettings.channel };
    }
    const fromEnv = zifuchuan(this.env['WARMY_UPDATE_FEED_URL']);
    if (fromEnv) {
      const v = jiaoyanGengxinyuanUrl(fromEnv);
      if (!v.ok) return { url: null, origin: 'env', channel: '', error: v.error };
      return { url: v.url, origin: 'env', channel: '' };
    }
    return { url: null, origin: 'none', channel: '' };
  }

  /** R333⑧：双更新源清单。用户自定义源单独用；内置/默认 GitHub 源自动附 Gitee 镜像备源。
   * 显式配置但非法（如 file://）⇒ 空清单＋invalid，check() 判 not-configured（尊重用户配置，不静默覆盖）。 */
  resolveSources(): { sources: Array<{ url: string; origin: 'settings' | 'env' | 'builtin' }>; invalid?: string } {
    const s = this.resolveSource();
    if (s.url) {
      const laiYuan: 'settings' | 'env' = s.origin === 'env' ? 'env' : 'settings';
      const guiYi = s.url.replace(/\/+$/, '');
      if (guiYi === NEI_ZHI_GITHUB_FEED) return { sources: [{ url: s.url, origin: laiYuan }, { url: NEI_ZHI_GITEE_FEED, origin: 'builtin' }] };
      return { sources: [{ url: s.url, origin: laiYuan }] };
    }
    if (s.error) return { sources: [], invalid: s.error };
    return { sources: [{ url: NEI_ZHI_GITHUB_FEED, origin: 'builtin' }, { url: NEI_ZHI_GITEE_FEED, origin: 'builtin' }] };
  }

  getSourceInfo(): GengXinYuanXinXi {
    const s = this.resolveSource();
    const st = this.readState();
    return {
      configured: !!s.url,
      url: s.url ? xianshiUrl(s.url) : null,
      origin: s.origin,
      channel: s.channel,
      currentVersion: this.currentVersion,
      ...(s.error ? { error: s.error } : {}),
      lastCheck: st.lastCheck
        ? {
            status: st.lastCheck.status,
            ...(st.lastCheck.latestVersion ? { latestVersion: st.lastCheck.latestVersion } : {}),
            checkedAt: st.lastCheck.checkedAt,
          }
        : null,
      lastDownload: st.lastDownload
        ? {
            status: st.lastDownload.status,
            ...(st.lastDownload.version ? { version: st.lastDownload.version } : {}),
            yiYanZheng: st.lastDownload.yiYanZheng,
            checkedAt: st.lastDownload.checkedAt,
          }
        : null,
    };
  }

  // ── 结果构造 ──

  private result(status: UpdateStatus, extra: Partial<GengXinJianChaJieGuo> = {}): GengXinJianChaJieGuo {
    const mingque = status === 'up-to-date' || status === 'update-available';
    const src = this.resolveSource();
    return {
      ok: mingque,
      status,
      autoUpdateStatus: AUTO_STATUS[status],
      currentVersion: this.currentVersion,
      version: this.currentVersion,
      upToDate: status === 'up-to-date',
      message: DEFAULT_MESSAGE[status],
      i18nKey: I18N_KEY[status],
      checkedAt: Date.now(),
      durationMs: 0,
      sourceOrigin: src.origin,
      ...(this.linShiYuan ? { source: xianshiUrl(this.linShiYuan) } : src.url ? { source: xianshiUrl(src.url) } : {}),
      ...(src.channel ? { channel: src.channel } : {}),
      ...extra,
    };
  }

  private dlResult(
    status: XiazaiZhuangtai,
    extra: Partial<GengXinXiaZaiJieGuo> & { durationMs: number }
  ): GengXinXiaZaiJieGuo {
    const base = status in I18N_KEY ? I18N_KEY[status as UpdateStatus] : 'update.download.failed';
    const huituiXiaoxi = status in DEFAULT_MESSAGE ? DEFAULT_MESSAGE[status as UpdateStatus] : 'update download failed';
    const installNotes =
      'automatic installation is not implemented: the verified artifact is kept on disk for a manual install';
    return {
      ok: status === 'downloaded',
      status,
      message: huituiXiaoxi,
      i18nKey: base,
      verification: 'none',
      yiYanZheng: false,
      installImplemented: false,
      installNotes,
      downloadUrlPresent: false,
      mode: 'full',
      checkedAt: Date.now(),
      ...extra,
    };
  }

  // ── 查询 ──

  /**
   * 逐跳校验的重定向：初始 URL 和每一个 Location 都必须是 https（或显式 loopback），
   * 最多 5 跳。`redirect:'follow'` 会默默跟随到 http，等于绕过初始校验。
   */
  private async anQuanFetch(url: string, init: RequestInit): Promise<Response> {
    let cur = String(url);
    for (let i = 0; i < 5; i++) {
      const chk = jiaoyanGengxinyuanUrl(cur);
      if (!chk.ok) throw new Error(`unsafe-update-url: ${chk.error || 'invalid'}`);
      const res = await this.fetchImpl(chk.url, { ...init, redirect: 'manual' });
      if ([301, 302, 303, 307, 308].includes(res.status)) {
        const loc = res.headers.get('location');
        if (!loc) return res;
        cur = new URL(loc, chk.url).toString();
        continue;
      }
      return res;
    }
    throw new Error('too-many-redirects（更新地址跳转超过 5 次）');
  }

  async check(): Promise<GengXinJianChaJieGuo> {
    /* R333⑧：逐源尝试——任一源结论明确（有更新/已是最新）即返回，另一源失败静默；
     * 全部失败才标 allSourcesFailed（宿主据此发重要系统消息，每版本一次、多问题合并）；
     * 保留末源的可读 reason/status（不覆盖成笼统原因）。 */
    const { sources, invalid } = this.resolveSources();
    if (!sources.length) {
      const r = this.result('not-configured', {
        reason: invalid ? 'invalid-feed-url' : 'no-feed-url',
        ...(invalid ? { message: `update feed url is not usable: ${invalid}` } : {}),
      });
      this.persistCheck(r);
      return r;
    }
    const shiBai: Array<{ url: string; status: UpdateStatus; reason?: string }> = [];
    let zuiHou: GengXinJianChaJieGuo | null = null;
    for (const s of sources) {
      this.linShiYuan = s.url;
      let r: GengXinJianChaJieGuo;
      try { r = await this.checkOne(s.url); } finally { this.linShiYuan = null; }
      if (r.ok) return r;
      shiBai.push({ url: xianshiUrl(s.url), status: r.status, ...(r.reason ? { reason: r.reason } : {}) });
      zuiHou = r;
    }
    const chu = zuiHou || this.result('network-error', {});
    const out: GengXinJianChaJieGuo = {
      ...chu,
      allSourcesFailed: true,
      sourcesTried: shiBai,
    };
    this.persistCheck(out);
    return out;
  }

  private async checkOne(url: string): Promise<GengXinJianChaJieGuo> {
    const started = Date.now();

    let res: Response;
    const ac = new AbortController();
    const jiShiQi = setTimeout(() => ac.abort(), this.timeoutMs);
    try {
      res = await this.anQuanFetch(url, {
        method: 'GET',
        headers: { accept: 'application/json, text/plain;q=0.9, */*;q=0.5', 'user-agent': this.userAgent },
        signal: ac.signal,
      });
    } catch (e) {
      clearTimeout(jiShiQi);
      const c = guileiHuoquCuowu(e);
      this.log(`update check network fail: ${c.reason}`);
      const r = this.result('network-error', {
        durationMs: Date.now() - started,
        reason: c.reason,
        message: c.message,
      });
      this.persistCheck(r);
      return r;
    }
    clearTimeout(jiShiQi);

    if (!res.ok) {
      const r = this.result('http-error', {
        durationMs: Date.now() - started,
        httpStatus: res.status,
        reason: 'unexpected-status',
        message: `update check failed: feed responded with http ${res.status}`,
      });
      this.persistCheck(r);
      return r;
    }

    const shengmingChangdu = Number(res.headers.get('content-length') || '0');
    if (Number.isFinite(shengmingChangdu) && shengmingChangdu > MANIFEST_MAX_BYTES) {
      const r = this.result('invalid-response', {
        durationMs: Date.now() - started,
        reason: 'manifest-too-large',
        message: 'update check failed: feed payload is too large',
      });
      this.persistCheck(r);
      return r;
    }

    let text = '';
    try {
      text = await res.text();
    } catch (e) {
      const c = guileiHuoquCuowu(e);
      const r = this.result('network-error', {
        durationMs: Date.now() - started,
        reason: c.reason,
        message: c.message,
      });
      this.persistCheck(r);
      return r;
    }
    if (text.length > MANIFEST_MAX_BYTES) text = text.slice(0, MANIFEST_MAX_BYTES);

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      const r = this.result('invalid-response', {
        durationMs: Date.now() - started,
        reason: 'bad-json',
        message: 'update check failed: feed did not return valid JSON',
      });
      this.persistCheck(r);
      return r;
    }

    const guiFanHua = guiFanHuaGengXinQingDan(parsed);
    if (!guiFanHua.ok) {
      const r = this.result('invalid-response', {
        durationMs: Date.now() - started,
        reason: guiFanHua.reason,
        message: `update check failed: feed manifest is not usable (${guiFanHua.reason})`,
      });
      this.persistCheck(r);
      return r;
    }

    const { manifest } = guiFanHua;
    if (this.manifestPublicKey) {
      const q = yanZhengQingDanQianMing(manifest, this.manifestPublicKey);
      if (!q.ok) {
        const r = this.result('invalid-response', {
          durationMs: Date.now() - started,
          reason: q.reason || 'bad-signature',
          message: `update check failed: manifest signature rejected (${q.reason || 'bad-signature'})`,
        });
        this.persistCheck(r);
        this.log(`manifest signature rejected: ${q.reason || 'bad-signature'}`);
        return r;
      }
    }
    const cmp = bijiaoBanben(manifest.version, this.currentVersion);
    if (cmp === null) {
      const r = this.result('invalid-response', {
        durationMs: Date.now() - started,
        reason: 'unparsable-version',
        message: 'update check failed: feed manifest version cannot be compared',
      });
      this.persistCheck(r);
      return r;
    }

    const extra: Partial<GengXinJianChaJieGuo> = {
      durationMs: Date.now() - started,
      latestVersion: manifest.version,
      ...(manifest.notes ? { notes: manifest.notes } : {}),
      ...(manifest.downloadUrl ? { downloadUrl: manifest.downloadUrl } : {}),
      ...(manifest.sha256 ? { sha256: manifest.sha256 } : {}),
      ...(manifest.size !== undefined ? { size: manifest.size } : {}),
      ...(manifest.mandatory !== undefined ? { mandatory: manifest.mandatory } : {}),
      ...(manifest.publishedAt ? { publishedAt: manifest.publishedAt } : {}),
      ...(manifest.blockmapUrl ? { blockmapUrl: manifest.blockmapUrl } : {}),
    };

    if (cmp > 0) {
      const r = this.result('update-available', {
        ...extra,
        updateAvailable: true,
        message: `update available: ${manifest.version} (current ${this.currentVersion})`,
      });
      this.persistCheck(r);
      this.log(`update available ${manifest.version}`);
      return r;
    }
    if (cmp === 0) {
      const r = this.result('up-to-date', { ...extra, updateAvailable: false, reason: 'equal-version' });
      this.persistCheck(r);
      return r;
    }
    const r = this.result('up-to-date', {
      ...extra,
      updateAvailable: false,
      reason: 'local-version-newer',
      message: `local version ${this.currentVersion} is newer than feed version ${manifest.version}`,
    });
    this.persistCheck(r);
    return r;
  }

  // ── 下载（含校验；安装未实现） ──

  async download(): Promise<GengXinXiaZaiJieGuo> {
    const started = Date.now();
    const chk = await this.check();
    if (chk.status !== 'update-available') {
      return this.dlResult(chk.status, {
        durationMs: Date.now() - started,
        message: chk.message,
        i18nKey: chk.i18nKey,
        ...(chk.latestVersion ? { version: chk.latestVersion } : {}),
      });
    }
    const version = chk.latestVersion || 'latest';
    if (!chk.downloadUrl) {
      return this.dlResult('no-download-url', {
        durationMs: Date.now() - started,
        version,
        message: 'feed has no downloadable artifact url (query-only feed)',
        i18nKey: 'update.download.noUrl',
      });
    }
    const v = jiaoyanGengxinyuanUrl(chk.downloadUrl);
    if (!v.ok) {
      return this.dlResult('invalid-response', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: `feed download url is not usable: ${v.error}`,
        i18nKey: 'update.download.badUrl',
      });
    }

    const mubiaoMulu = path.join(this.downloadDir, sanitizeSegment(version));
    const zuizhongLujing = path.join(mubiaoMulu, youUrlQuWenJianMing(v.url, version));
    const root = path.resolve(this.downloadDir) + path.sep;
    if (!path.resolve(zuizhongLujing).startsWith(root)) {
      return this.dlResult('io-error', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: 'download target path rejected',
      });
    }
    const bufenLujing = `${zuizhongLujing}.part`;
    try {
      fs.mkdirSync(mubiaoMulu, { recursive: true });
    } catch {
      return this.dlResult('io-error', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: 'cannot create download directory',
      });
    }

    const expectedSha256 = chk.sha256 ? chk.sha256.toLowerCase() : undefined;
    const yuqiDaxiao = chk.size;

    /**
     * R162（D3-C）：**先试增量**。任何一环不具备（无基准包 / 拉不到分块账 /
     * 服务端不支持 Range / 装配后哈希不对）都**如实退回整包下载**，并把原因记进结果。
     * 增量不降低任何校验要求：装配产物同样要过 sha256 + size。
     */
    let deltaFallbackReason: string | undefined;
    if (!this.disableDelta) {
      const zeng = await this.zengLiangChangShi(chk, mubiaoMulu, zuizhongLujing, bufenLujing, started);
      if (zeng.result) return zeng.result;
      deltaFallbackReason = zeng.reason;
      this.log(`update delta fell back to full: ${zeng.reason}`);
    }

    const ac = new AbortController();
    const jiShiQi = setTimeout(() => ac.abort(), this.downloadTimeoutMs);
    let res: Response;
    try {
      res = await this.anQuanFetch(v.url, {
        method: 'GET',
        headers: { accept: 'application/octet-stream, */*', 'user-agent': this.userAgent },
        signal: ac.signal,
      });
    } catch (e) {
      clearTimeout(jiShiQi);
      const c = guileiHuoquCuowu(e);
      this.log(`update download network fail: ${c.reason}`);
      return this.dlResult('network-error', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: c.message,
      });
    }

    if (!res.ok) {
      clearTimeout(jiShiQi);
      return this.dlResult('http-error', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: `download failed: http ${res.status}`,
      });
    }

    const shengming = Number(res.headers.get('content-length') || '0');
    if (Number.isFinite(shengming) && shengming > this.maxBytes) {
      clearTimeout(jiShiQi);
      ac.abort();
      return this.dlResult('too-large', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: 'artifact exceeds the download size limit',
      });
    }

    const hash = crypto.createHash('sha256');
    let bytes = 0;
    let tooLarge = false;
    const ws = fs.createWriteStream(bufenLujing);
    try {
      const shuJuLiu = res.body as unknown as AsyncIterable<Uint8Array> | null;
      if (!shuJuLiu) throw new Error('empty body');
      for await (const chunk of shuJuLiu) {
        const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buf.length;
        if (bytes > this.maxBytes) {
          tooLarge = true;
          ac.abort();
          break;
        }
        hash.update(buf);
        const okWrite = ws.write(buf);
        if (!okWrite) {
          await new Promise<void>((resolve, reject) => {
            const onError = (err: Error) => {
              ws.off('drain', onDrain);
              reject(err);
            };
            const onDrain = () => {
              ws.off('error', onError);
              resolve();
            };
            ws.once('drain', onDrain);
            ws.once('error', onError);
          });
        }
      }
      if (!tooLarge) await new Promise<void>((resolve, reject) => ws.end(() => resolve()).once('error', reject));
    } catch (e) {
      clearTimeout(jiShiQi);
      await diuqiBufen(ws, bufenLujing);
      const c = guileiHuoquCuowu(e);
      this.log(`update download aborted: ${c.reason}`);
      return this.dlResult(bytes > 0 ? 'io-error' : 'network-error', {
        durationMs: Date.now() - started,
        version,
        downloadUrlPresent: true,
        message: bytes > 0 ? 'download interrupted while writing to disk' : c.message,
      });
    }
    clearTimeout(jiShiQi);

    if (tooLarge) {
      await diuqiBufen(ws, bufenLujing);
      return this.dlResult('too-large', {
        durationMs: Date.now() - started,
        version,
        bytes,
        downloadUrlPresent: true,
        message: 'artifact exceeds the download size limit',
      });
    }

    const actualSha256 = hash.digest('hex');
    const verification: YanzhengMoshi =
      expectedSha256 && yuqiDaxiao !== undefined
        ? 'sha256+size'
        : expectedSha256
          ? 'sha256'
          : yuqiDaxiao !== undefined
            ? 'size'
            : 'none';

    if (expectedSha256 && actualSha256 !== expectedSha256) {
      await diuqiBufen(ws, bufenLujing);
      return this.dlResult('checksum-mismatch', {
        durationMs: Date.now() - started,
        version,
        bytes,
        sha256: actualSha256,
        expectedSha256,
        verification,
        downloadUrlPresent: true,
        message: 'downloaded artifact failed SHA-256 verification; file discarded',
        i18nKey: 'update.download.checksumMismatch',
      });
    }
    // 供应链：feed 未声明 sha256 时**不落盘**（自证哈希等于没证）
    if (verification === 'none' || verification === 'size') {
      await diuqiBufen(ws, bufenLujing);
      return this.dlResult('checksum-mismatch', {
        durationMs: Date.now() - started,
        version,
        bytes,
        sha256: actualSha256,
        verification,
        downloadUrlPresent: true,
        message: 'feed did not declare sha256: artifact discarded (refuse unverified keep)',
        i18nKey: 'update.download.checksumMismatch',
        warning: 'unverified artifact discarded',
      });
    }
    if (yuqiDaxiao !== undefined && bytes !== yuqiDaxiao) {
      await diuqiBufen(ws, bufenLujing);
      return this.dlResult('size-mismatch', {
        durationMs: Date.now() - started,
        version,
        bytes,
        yuqiDaxiao,
        sha256: actualSha256,
        expectedSha256,
        verification,
        downloadUrlPresent: true,
        message: 'downloaded artifact size does not match the feed manifest; file discarded',
        i18nKey: 'update.download.sizeMismatch',
      });
    }

    try {
      fs.renameSync(bufenLujing, zuizhongLujing);
    } catch {
      await diuqiBufen(ws, bufenLujing);
      return this.dlResult('io-error', {
        durationMs: Date.now() - started,
        version,
        bytes,
        downloadUrlPresent: true,
        message: 'cannot finalize downloaded artifact',
      });
    }

    const out: GengXinXiaZaiJieGuo = this.dlResult('downloaded', {
      durationMs: Date.now() - started,
      version,
      filePath: zuizhongLujing,
      bytes,
      sha256: actualSha256,
      ...(expectedSha256 ? { expectedSha256 } : {}),
      ...(yuqiDaxiao !== undefined ? { yuqiDaxiao } : {}),
      verification,
      yiYanZheng: true,
      downloadUrlPresent: true,
      mode: 'full',
      bytesDownloaded: bytes,
      bytesReused: 0,
      ...(deltaFallbackReason ? { deltaFallbackReason } : {}),
      message: `artifact downloaded (${bytes} bytes)`,
      i18nKey: 'update.download.done',
    });
    this.log(`update downloaded ${version} verified=${out.yiYanZheng}`);
    this.tiShengJiZhun(version, zuizhongLujing, actualSha256, bytes);
    this.persistDownload(out);
    return out;
  }

  // ── R162（D3-C）：增量更新 ──

  /** 基准包指针文件（只记「用哪个本机文件做底」，不复制字节） */
  private get jiZhunZhiZhen(): string {
    return path.join(this.downloadDir, 'base.json');
  }

  /**
   * 找一个**比目标版本旧**的本机安装包做增量基准。优先级：
   *   1. `base.json` 指针（上一次下载成功后提存的）；
   *   2. `<downloadDir>/base/*.exe`（**安装器种下的自身副本**，首启就能增量）；
   *   3. `<downloadDir>/<版本>/*.exe`（历史下载产物）；
   *   4. `baseDirs` 里同名的种子目录（主进程传安装目录，兼容 userData 被重定向的情形）。
   * 找不到就返回 null（诚实退回整包，不伪造基准）。
   */
  private zhaoJiZhun(muBiaoBanBen: string): { file: string; version: string } | null {
    const congWenJianMing = (f: string): string => {
      const m = path.basename(f).match(/(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?)/);
      return m?.[1] ?? '';
    };
    const keYong = (f: string): { file: string; version: string } | null => {
      try {
        if (!fs.existsSync(f) || !fs.statSync(f).isFile()) return null;
        const v = congWenJianMing(f);
        if (!v) return null;
        const cmp = bijiaoBanben(v, muBiaoBanBen);
        if (cmp === null || cmp >= 0) return null; // 只认比目标旧的
        return { file: f, version: v };
      } catch { return null; }
    };
    try {
      const zhi = duJsonWenJianGeLi<{ file?: string; version?: string }>(this.jiZhunZhiZhen, {});
      if (zhi && typeof zhi.file === 'string') {
        const r = keYong(zhi.file);
        if (r) return r;
      }
    } catch { /* 指针坏了就往下找 */ }
    const muLuList = [path.join(this.downloadDir, 'base'), ...this.baseDirs.map((d) => path.join(d, 'base'))];
    for (const mu of muLuList) {
      try {
        if (!fs.existsSync(mu)) continue;
        const houXuan = fs.readdirSync(mu)
          .filter((f) => /\.(exe|msi|dmg|pkg|appimage|deb|rpm)$/i.test(f))
          .map((f) => keYong(path.join(mu, f)))
          .filter((x): x is { file: string; version: string } => !!x)
          .sort((a, b) => (bijiaoBanben(b.version, a.version) ?? 0));
        if (houXuan.length) return houXuan[0] ?? null;
      } catch { /* 下一个目录 */ }
    }
    try {
      const gen = fs.readdirSync(this.downloadDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && /^\d+\.\d+\.\d+/.test(e.name))
        .map((e) => e.name)
        .sort((a, b) => (bijiaoBanben(b, a) ?? 0));
      for (const v of gen) {
        const mu = path.join(this.downloadDir, v);
        let files: string[] = [];
        try { files = fs.readdirSync(mu); } catch { continue; }
        for (const f of files) {
          const r = keYong(path.join(mu, f));
          if (r) return r;
        }
      }
    } catch { /* 没有历史产物 */ }
    return null;
  }

  /** 取一段字节（闭区间）；服务端必须真的回 206 且长度对得上，否则抛。 */
  private async quQuJian(url: string, start: number, end: number, ac: AbortController): Promise<Buffer> {
    const res = await this.anQuanFetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/octet-stream, */*',
        'user-agent': this.userAgent,
        range: `bytes=${start}-${end}`,
      },
      signal: ac.signal,
    });
    if (res.status !== 206) {
      // 200 = 服务端无视 Range（把整包发回来）⇒ 增量不成立，立刻判失败
      throw new Error(`range-not-supported: http ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length !== end - start + 1) throw new Error(`range-length-mismatch: got ${buf.length}, want ${end - start + 1}`);
    return buf;
  }

  /**
   * 试一次增量。成功返回完整结果；不具备条件/失败返回原因（调用方接着走整包）。
   * **半成品一律删干净**，不给整包下载留脏数据。
   */
  private async zengLiangChangShi(
    chk: GengXinJianChaJieGuo,
    mubiaoMulu: string,
    zuizhongLujing: string,
    bufenLujing: string,
    started: number
  ): Promise<{ result?: GengXinXiaZaiJieGuo; reason?: string }> {
    const version = chk.latestVersion || 'latest';
    const fail = (reason: string): { reason: string } => {
      try { fs.rmSync(bufenLujing, { force: true }); } catch { /* noop */ }
      return { reason };
    };
    if (!chk.blockmapUrl) return fail('no-blockmap-url');
    if (!chk.sha256 || chk.size === undefined) return fail('feed-without-checksum');
    const jiZhun = this.zhaoJiZhun(version);
    if (!jiZhun) return fail('no-base-installer');
    const zhangV = jiaoyanGengxinyuanUrl(chk.blockmapUrl);
    if (!zhangV.ok) return fail('bad-blockmap-url');

    const ac = new AbortController();
    const jiShiQi = setTimeout(() => ac.abort(), this.downloadTimeoutMs);
    try {
      // 1) 拉新包的分块账
      let zhangBuf: Buffer;
      try {
        const res = await this.anQuanFetch(zhangV.url, {
          method: 'GET',
          headers: { accept: 'application/octet-stream, */*', 'user-agent': this.userAgent },
          signal: ac.signal,
        });
        if (!res.ok) return fail(`blockmap-http-${res.status}`);
        zhangBuf = Buffer.from(await res.arrayBuffer());
      } catch (e) {
        return fail(`blockmap-fetch-failed:${guileiHuoquCuowu(e).reason}`);
      }
      const jie = jieMaKuaiZhao(zhangBuf);
      if (!jie.ok) return fail(`blockmap-invalid:${jie.reason}`);
      const xin = jie.zhao;
      // 账本必须与 feed 声明的 sha256/size 一致，否则账本就是不可信的
      if (xin.sha256 !== chk.sha256.toLowerCase()) return fail('blockmap-sha-disagrees-with-feed');
      if (xin.size !== chk.size) return fail('blockmap-size-disagrees-with-feed');

      // 2) 本机算旧包的分块账（同一算法，不需要下载旧账）
      let jiu: KuaiZhao;
      try {
        jiu = suanKuaiZhao(jiZhun.file);
      } catch (e) {
        return fail(`base-hash-failed:${e instanceof Error ? e.message.slice(0, 80) : 'unknown'}`);
      }
      const ji = guiHuaZengLiang(jiu, xin);
      if (!ji) return fail('cdc-params-mismatch');
      if (ji.bytesDownload <= 0) return fail('nothing-to-download');
      // 增量省不下来就别白忙（阈值 90%：只省一点点时整包更简单可靠）
      if (ji.bytesDownload > ji.bytesTotal * 0.9) return fail('delta-not-worthwhile');

      // 3) 装配
      const pei = await zhuangPeiZengLiang({
        jiuWenJian: jiZhun.file,
        shuChu: bufenLujing,
        xin,
        ji,
        quQuJian: (s, e) => this.quQuJian(chk.downloadUrl as string, s, e, ac),
      });
      if (!pei.ok) return fail(`assemble-failed:${pei.reason}`);

      // 4) 落位（与整包同一条路径）
      try {
        fs.renameSync(bufenLujing, zuizhongLujing);
      } catch {
        try { fs.rmSync(bufenLujing, { force: true }); } catch { /* noop */ }
        return fail('cannot-finalize');
      }
      void mubiaoMulu;
      const out: GengXinXiaZaiJieGuo = this.dlResult('downloaded', {
        durationMs: Date.now() - started,
        version,
        filePath: zuizhongLujing,
        bytes: pei.bytes,
        sha256: pei.sha256,
        expectedSha256: chk.sha256.toLowerCase(),
        yuqiDaxiao: chk.size,
        verification: 'sha256+size',
        yiYanZheng: true,
        downloadUrlPresent: true,
        mode: 'delta',
        bytesDownloaded: ji.bytesDownload,
        bytesReused: ji.bytesReused,
        blocksTotal: ji.blocksTotal,
        blocksReused: ji.blocksReused,
        message: `artifact assembled incrementally (${ji.bytesDownload} of ${pei.bytes} bytes downloaded, base ${jiZhun.version})`,
        i18nKey: 'update.download.done',
      });
      this.log(`update delta ok ${version}: ${ji.bytesDownload}/${pei.bytes} bytes, reused ${ji.blocksReused}/${ji.blocksTotal} blocks, base=${jiZhun.version}`);
      this.tiShengJiZhun(version, zuizhongLujing, pei.sha256, pei.bytes);
      this.persistDownload(out);
      return { result: out };
    } finally {
      clearTimeout(jiShiQi);
    }
  }

  /**
   * 把刚校验过的包提存为「下次增量的基准」，并清掉更早的产物。
   * **只记指针不复制字节**：234 MB 的包复制一份就是白吃 234 MB 磁盘。
   * 清理只动 `updates/` 里我们自己下的东西，绝不碰用户数据。
   */
  private tiShengJiZhun(version: string, file: string, sha256: string, size: number): void {
    try {
      anQuanYuanZiXieJson(this.jiZhunZhiZhen, { version: 1, file, appVersion: version, sha256, size, promotedAt: Date.now() });
    } catch { /* 指针写不进去只影响下次能不能增量，不影响本次安装 */ }
    try {
      const baoLiu = path.resolve(file);
      const gen = fs.readdirSync(this.downloadDir, { withFileTypes: true });
      for (const e of gen) {
        if (!e.isDirectory()) continue;
        if (e.name === 'base') {
          // 安装器种下的旧种子：已经有新基准了就回收那 234 MB
          try {
            for (const f of fs.readdirSync(path.join(this.downloadDir, 'base'))) {
              const p = path.join(this.downloadDir, 'base', f);
              if (path.resolve(p) !== baoLiu) fs.rmSync(p, { force: true });
            }
          } catch { /* noop */ }
          continue;
        }
        if (!/^\d+\.\d+\.\d+/.test(e.name)) continue;
        const mu = path.join(this.downloadDir, e.name);
        let nei: string[] = [];
        try { nei = fs.readdirSync(mu); } catch { continue; }
        const youYong = nei.some((f) => path.resolve(path.join(mu, f)) === baoLiu);
        if (!youYong) fs.rmSync(mu, { recursive: true, force: true });
      }
    } catch { /* 清理失败不影响主流程 */ }
  }

  // ── 安装（本轮补齐：只装**校验过**的包） ──

  /**
   * **安装已下载的更新包**。
   *
   * 以前这一步整块未做（`installImplemented:false`），用户只能下载完自己去找文件。
   *
   * 安全口径（供应链）：
   *   1. 只认 `readState().lastDownload` 里 `status==='downloaded' && yiYanZheng` 的那份；
   *   2. **启动前重算一次 SHA-256**，与当初校验过的值比对 —— 下载完到点击安装之间
   *      文件可能被替换（TOCTOU），不重算等于白校验；
   *   3. 只允许本平台的安装包扩展名（Windows `.exe`/`.msi`，macOS `.dmg`/`.pkg`，Linux
   *      `.AppImage`/`.deb`/`.rpm`），别的一律拒绝 —— 不给"随便执行一个文件"的通路；
   *   4. 文件必须仍在我们自己的下载目录内（防路径穿越）。
   * 任何一条不过就如实拒绝，不"尽力一试"。
   */
  async install(): Promise<{
    ok: boolean;
    status: 'installing' | 'no-artifact' | 'not-verified' | 'checksum-changed' | 'unsupported-artifact' | 'io-error';
    message: string;
    i18nKey: string;
    filePath?: string;
    version?: string;
  }> {
    const st = this.readState();
    const dl = st.lastDownload;
    if (!dl || dl.status !== 'downloaded' || !dl.filePath) {
      return { ok: false, status: 'no-artifact', i18nKey: 'update.install.noArtifact',
        message: 'no downloaded artifact: run download first' };
    }
    if (!dl.yiYanZheng || !dl.sha256) {
      return { ok: false, status: 'not-verified', i18nKey: 'update.install.notVerified',
        message: 'refuse to install an unverified artifact' };
    }
    const abs = path.resolve(String(dl.filePath));
    const root = path.resolve(this.downloadDir) + path.sep;
    if (!abs.startsWith(root) || !fs.existsSync(abs)) {
      return { ok: false, status: 'no-artifact', i18nKey: 'update.install.noArtifact',
        message: 'artifact missing or outside the download directory' };
    }
    /** 只允许本平台的安装包类型 */
    const kuoZhan = path.extname(abs).toLowerCase();
    const yunXu = process.platform === 'win32' ? ['.exe', '.msi']
      : process.platform === 'darwin' ? ['.dmg', '.pkg']
      : ['.appimage', '.deb', '.rpm'];
    if (!yunXu.includes(kuoZhan)) {
      return { ok: false, status: 'unsupported-artifact', i18nKey: 'update.install.unsupported',
        message: `artifact type ${kuoZhan || '(none)'} is not an installer for ${process.platform}`,
        filePath: abs };
    }
    /** TOCTOU：**执行前再算一次哈希** */
    let xianZai = '';
    try {
      const h = crypto.createHash('sha256');
      h.update(fs.readFileSync(abs));
      xianZai = h.digest('hex').toLowerCase();
    } catch {
      return { ok: false, status: 'io-error', i18nKey: 'update.install.ioError',
        message: 'cannot read artifact for re-verification', filePath: abs };
    }
    if (xianZai !== String(dl.sha256).toLowerCase()) {
      this.log(`update install refused: sha256 changed after download (${abs})`);
      return { ok: false, status: 'checksum-changed', i18nKey: 'update.install.checksumChanged',
        message: 'artifact changed on disk after verification; refusing to run it', filePath: abs };
    }
    return {
      ok: true, status: 'installing', i18nKey: 'update.install.launching',
      message: 'installer verified; launching', filePath: abs,
      ...(dl.version ? { version: dl.version } : {}),
    };
  }

  // ── 状态文件（诊断用，落盘失败不影响主流程） ──

  readState(): LuopanZhuangtai {
    const st = duJsonWenJianGeLi<LuopanZhuangtai>(this.stateFile, { version: 1 });
    return st && typeof st === 'object' ? st : { version: 1 };
  }

  private persistCheck(r: GengXinJianChaJieGuo): void {
    const prev = this.readState();
    anQuanYuanZiXieJson(this.stateFile, { version: 1, lastCheck: r, ...(prev.lastDownload ? { lastDownload: prev.lastDownload } : {}) });
  }

  private persistDownload(r: GengXinXiaZaiJieGuo): void {
    const prev = this.readState();
    anQuanYuanZiXieJson(this.stateFile, { version: 1, ...(prev.lastCheck ? { lastCheck: prev.lastCheck } : {}), lastDownload: r });
  }
}

/** updater 还没就绪（bootstrap 未完成）时的诚实返回 */
export function gengXinqiBuKeYongJianCha(currentVersion: string): GengXinJianChaJieGuo {
  return {
    ok: false,
    status: 'updater-unavailable',
    autoUpdateStatus: 'unavailable',
    currentVersion,
    version: currentVersion,
    upToDate: false,
    message: DEFAULT_MESSAGE['updater-unavailable'],
    i18nKey: I18N_KEY['updater-unavailable'],
    checkedAt: Date.now(),
    durationMs: 0,
    sourceOrigin: 'none',
  };
}

/** 同上，用于下载通道 */
export function gengXinqiBuKeYongXiaZai(currentVersion: string): GengXinXiaZaiJieGuo {
  return {
    ok: false,
    status: 'updater-unavailable',
    message: DEFAULT_MESSAGE['updater-unavailable'],
    i18nKey: I18N_KEY['updater-unavailable'],
    verification: 'none',
    yiYanZheng: false,
    installImplemented: false,
    installNotes:
      'automatic installation is not implemented: the verified artifact is kept on disk for a manual install',
    downloadUrlPresent: false,
    mode: 'full',
    checkedAt: Date.now(),
    durationMs: 0,
  };
}
