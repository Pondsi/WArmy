/**
 * mobile-web/server —— 桌面端的**移动 Web 服务**（手机浏览器直连）。
 *
 * 只做「用户可见内容的只读镜像 + 配对 + 实时推送 + 受限写操作」，**绝不下发任何桌面凭据/密钥**。
 *
 * 路由：
 *  · `GET  /api/expand/identify` —— **无鉴权、只读、明文也 200、< 2 KiB**（FWArmy 入站回拨探测用；
 *      返回 identityPub/instanceId/version/port/tls，不含任何会话/消息/凭据）
 *  · `GET  /m`                   —— 引导页：向**双源**取外壳（GitHub Pages + Gitee Pages），取不到就**如实提示**
 *  · `GET  /api/shell`           —— 桌面端代取外壳（浏览器无 CORS/混合内容问题；sha256 在桌面端校验）
 *  · `GET  /api/channels`        —— 三通道地址（lan / public / relay）
 *  · `POST /api/pair`            —— 提交一次性配对码 → 桌面「消息 → 申请记录」出现重要提示
 *  · `GET  /api/pair/status`     —— 轮询是否已被同意；同意后返回会话 token（HttpOnly cookie）
 *  · `GET  /api/state`           —— 会话列表（需 token）
 *  · `GET  /api/messages`        —— 按 seq 补拉（需 token；`since` 游标，保证「不丢、可补」）
 *  · `GET  /api/cards`           —— 待处理授权卡/选择卡（需 token）
 *  · `GET  /api/stream`          —— SSE 实时推送（需 token；断线用 Last-Event-ID 续传）
 *  · `POST /api/send`            —— 发消息（需 token）
 *  · `POST /api/act`             —— 批准/拒绝授权卡、选选择卡（需 token；**每次都回桌面端授权卡口径**）
 *  · `GET  /api/settings`        —— 手机可改的设置（**白名单**，绝不含密钥/凭据/网络配置）
 *  · `POST /api/settings`        —— 保存白名单设置（需 token）
 *
 * 安全边界（如实写明，不含糊）：
 *  · 只监听指定地址（默认局域网）；token 走 HttpOnly cookie 或 `Authorization: Bearer`；
 *  · 配对码**只能**换 token，不能调任何数据接口；
 *  · 设置只有白名单键可写，其余一律 `rejected`（不是静默丢弃）；
 *  · 外壳 HTML 来自我方静态托管并**在手机上执行**：信任边界 = 我方 CDN。手机端因此拿得到的只有
 *    会话 token 权限内的内容，桌面端密钥/凭据永不下发。
 */
import http from 'node:http';
import { createPublicKey, randomBytes } from 'node:crypto';
import { chuangJianPairCode, pairCodeYouXiao, huanFaHuiHuaToken, tokenYouXiao, shuaXinToken, guiFanPairCode, type PairCode, type SessionToken } from './pair-token.js';
import { xuanZeWaiKe, WAI_KE_YUAN_MO_REN, shiBaiWenAn, type YuanPeiZhi } from './shell-source.js';

/** FWArmy 入站回拨的探测 canonical（与 TO-WARMY-R177d §4.4 对齐）；宿主与 provider 共用同一前缀 */
export const PROBE_CANONICAL_PREFIX = 'fwarmy-probe|v1|';
const PROBE_NONCE_RE = /^[A-Za-z0-9_.:-]{1,64}$/;

/**
 * 把身份层的 **SPKI DER base64** 剥成 **raw 32 字节 Ed25519 公钥的标准 base64**
 * （FWArmy `probe-inbound` 要求与 `did` 同编码；不剥会被判 `identity-mismatch`）。
 * 剥不出来时返回空串（调用方如实上报，不拿原值冒充）。
 */
export function rawPubBiaoZhun(spkiB64: string): string {
  try {
    const k = createPublicKey({ key: Buffer.from(String(spkiB64 || ''), 'base64'), format: 'der', type: 'spki' });
    const jwk = k.export({ format: 'jwk' }) as { x?: string };
    if (jwk && typeof jwk.x === 'string' && jwk.x) return Buffer.from(jwk.x, 'base64url').toString('base64');
  } catch { /* 不是 SPKI DER：如实返回空 */ }
  return '';
}

/** 授权卡 / 选择卡（手机端可看可批；「只给结果不给过程」——不带工具调用、思考链、进度日志） */
export interface MobileCard {
  id: string;
  kind: 'auth' | 'choice';
  title: string;
  detail: string;
  options: Array<{ id: string; label: string }>;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  /** 归属会话（缺省 = 全局待批，任何会话都显示） */
  sessionId?: string;
}

export interface MobileMessage {
  /** 全局单调递增（跨会话），补拉与 SSE 续传都靠它 */
  seq: number;
  role: 'user' | 'them' | 'system';
  kind: 'message' | 'auth' | 'choice' | 'system';
  text: string;
  at: number;
  sessionId?: string;
  card?: MobileCard;
}

export interface MobileAct {
  kind: 'auth' | 'choice';
  id: string;
  /** auth：`approve` / `reject`；choice：选项 id */
  value: string;
}

export interface MobileProvider {
  identityPub(): string;
  instanceId(): string;
  version(): string;
  port(): number;
  tlsFingerprint(): string;
  /** 提交配对申请（桌面「消息 → 申请记录」，重要、圆圈数字、不弹窗） */
  requestPair(code: string, device: string): Promise<{ ok: boolean; why?: string }>;
  /** 桌面端是否已同意该码（可选；本服务以 approvePair 为准） */
  pairApproved?(code: string): { approved: boolean; token?: SessionToken };
  /**
   * FWArmy 入站回拨的 nonce 挑战签名：对 `fwarmy-probe|v1|{nonce}` 做 Ed25519 签名，
   * 返回**标准 base64**。签不了（身份锁定/不可用）时返回 null —— 如实不签，不给空串冒充。
   */
  signProbeNonce?(nonce: string): Promise<string | null>;
  sessions(): Array<{ id: string; name: string; unread: number; lastAt: number }>;
  /** seq 单调递增；since 为已看到的最大 seq；sessionId 为空 = 全部会话 */
  messages(sessionId: string, since: number, limit: number): MobileMessage[];
  /** 待处理卡片（补拉用） */
  cards?(): MobileCard[];
  send?(sessionId: string, text: string): Promise<{ ok: boolean; why?: string }>;
  act?(a: MobileAct): Promise<{ ok: boolean; why?: string }>;
  /** 手机可改的设置（白名单） */
  settings?(): Record<string, string | number | boolean>;
  settingsSave?(patch: Record<string, string | number | boolean>): Promise<{ ok: boolean; why?: string; rejected?: string[] }>;
  /** 三通道地址（不可用的不给，不要给空串冒充可用） */
  channels?(): { lan?: string; public?: string; relay?: string };
  /** R350②：中继引导页 URL（wss 隧道不能当 HTTP 通道探测，给手机一个可开的引导页） */
  relayBoot?(): string | null;
}

export interface ServerOptions {
  host: string;
  port: number;
  provider: MobileProvider;
  now?: () => number;
  /** 外壳双源（默认 GitHub Pages + Gitee Pages） */
  yuan?: readonly YuanPeiZhi[];
  /** 外壳抓取超时 */
  shellTimeoutMs?: number;
  /** 注入外壳抓取（实跑校验用；默认走真实双源） */
  shellImpl?: typeof xuanZeWaiKe;
  /**
   * R338⑥：**内置外壳**（用户拍板：只要桌面端里的一份，不要远端外壳）。
   * 桌面端能连上手机就一定能给出外壳；给不出来就说明安装包不完整，如实报错即可。
   */
  builtinShell?: () => { html: string; version: string } | null;
  /** 本地是否已有缓存外壳（双败时如实告知可兜底） */
  youWaiKeHuanCun?: boolean;
}

const SHELL_MAX = 512 * 1024;
const BODY_MAX = 8 * 1024;
const RATE_PER_MIN = 60;
/** 配对接口限速：每 IP 每分钟 10 次（8 位码靠限速而不是长度防枚举） */
const PAIR_RATE_PER_MIN = 10;
/** 连续失败上限：超过就作废全部配对码，桌面端必须重新刷新 */
const PAIR_FAIL_LIMIT = 20;

/* R392：M5 Service Worker——TOFU 钉住引导页：首访存副本，再访导航直接供副本（网络偷换不影响已钉住用户）。
   仅导航 /m；API/外壳不缓存（保证实时）。首访仍 TOFU（残余如实披露）。 */
const SW_JS = `self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.mode === 'navigate' && u.pathname === '/m') {
    e.respondWith(caches.open('warmy-boot-pin').then(function (c) {
      return c.match('/m').then(function (hit) {
        if (hit) return hit;
        return fetch(e.request).then(function (r) { try { c.put('/m', r.clone()); } catch (err) {} return r; });
      });
    }));
  }
});
`;

const YIN_DAO_YE = '<!doctype html><html lang="zh-CN"><meta charset="utf-8">'
  + '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  + '<title>WArmy 移动端</title>'
  + '<style>body{margin:0;font:16px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f6f7f9;color:#1c1f23}'
  + '#boot{max-width:560px;margin:0 auto;padding:24px 16px}button{font:inherit;padding:10px 14px;border-radius:8px;border:1px solid #c6ccd4;background:#fff;margin:6px 6px 0 0}'
  + 'code{background:#eef1f4;padding:1px 5px;border-radius:4px}.jing{color:#6b7480;font-size:13px}.err{color:#b3261e}</style>'
  + '<div id="boot"><b>正在从 WArmy 外壳源获取界面…</b><div class="jing">同时尝试 GitHub Pages 与 Gitee Pages，取版本高的那个。</div></div>'
  + '<script>(async()=>{'
  + 'var boot=document.getElementById("boot");var qs=new URLSearchParams(location.search);var code=qs.get("code")||"";'
  /* R392：M5 Service Worker TOFU 钉住——首访缓存引导页，再访由 SW 供已见副本⇒防重复访问时被偷换 */
  + 'try{if(navigator.serviceWorker)navigator.serviceWorker.register("/sw.js").catch(function(){});}catch(e){}'
  + 'var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})};'
  /* R389（主人项10）：打开链接即极简配对页＝显示 5 位配对码＋自动发申请＋提示桌面同意；无多余按钮 */
  + 'var loadShell=async function(){var r=await fetch("/api/shell"+(code?"?code="+encodeURIComponent(code):""),{cache:"no-store"});var j=await r.json();'
  + 'if(j.ok&&j.html){window.__WARMY_BOOT__={code:code,channels:j.channels||null,version:j.version,yuan:j.yuan,state:j.state,quiet:j.quietFailed||[]};document.open();document.write(j.html);document.close();return true;}return false;};'
  + 'if(code){'
  + 'boot.innerHTML="<b>这是 WArmy 网页端配对页面</b><div style=margin:14px 0;font-size:30px;letter-spacing:6px><b>"+esc(code)+"</b></div><div class=jing>配对申请已发送，请在桌面端「消息 → 申请记录」中同意该申请。</div><div id=st class=jing style=margin-top:10px>等待桌面端同意…</div>";'
  + 'try{var p=await fetch("/api/pair",{method:"POST",body:JSON.stringify({code:code,device:navigator.userAgent.slice(0,80)})});var pj=await p.json();if(!pj.ok){document.getElementById("st").textContent="提交失败："+(pj.error||"未知");}}catch(e){document.getElementById("st").textContent="连接桌面端失败："+esc(e&&e.message||e);}'
  + 'var t=setInterval(async function(){try{var s=await fetch("/api/pair/status?code="+encodeURIComponent(code)+"&device="+encodeURIComponent(navigator.userAgent.slice(0,80)),{cache:"no-store"});var sj=await s.json();if(sj.approved){clearInterval(t);document.getElementById("st").textContent="已同意，正在载入界面…";await loadShell();}}catch(e){}},2000);'
  + 'return;}'
  + 'try{'
  + 'var r=await fetch("/api/shell"+(code?"?code="+encodeURIComponent(code):""),{cache:"no-store"});var j=await r.json();'
  + 'if(j.ok&&j.html){window.__WARMY_BOOT__={code:code,channels:j.channels||null,version:j.version,yuan:j.yuan,state:j.state,quiet:j.quietFailed||[]};'
  + 'document.open();document.write(j.html);document.close();return;}'
  + 'var ch=j.channels||{};var ti=j.tiShi||"外壳获取失败。";'
  + 'boot.innerHTML="<b>取不到手机外壳</b><div class=err>"+esc(ti)+"</div>"'
  + '+"<div class=jing>两个源都失败时不会悄悄换一个不可信的界面给你。</div>"'
  + '+"<button id=retry>重试</button>"+(j.keYongHuanCun?"<button id=useCache>改用上次缓存的外壳</button>":"")'
  + '+"<button id=minimal>使用内置最小界面（仅配对）</button>"'
  + '+"<div class=jing style=margin-top:14px>三通道地址：局域网 "+(ch.lan?esc(ch.lan):"不可用")+" ／ 公网 "+(ch.public?esc(ch.public):"不可用")+" ／ 中继 "+(ch.relay?esc(ch.relay):"不可用")+"</div>";'
  + 'var rt=document.getElementById("retry");if(rt)rt.onclick=function(){location.reload()};'
  + 'var uc=document.getElementById("useCache");if(uc)uc.onclick=async function(){'
  + 'var q=await fetch("/api/shell?cached=1"+(code?"&code="+encodeURIComponent(code):""),{cache:"no-store"});var k=await q.json();'
  + 'if(k.ok&&k.html){window.__WARMY_BOOT__={code:code,channels:k.channels||null,version:k.version,yuan:"cache",state:"cache",quiet:[]};document.open();document.write(k.html);document.close();}else{alert(k.tiShi||k.error||"没有可用缓存");}};'
  + 'var mb=document.getElementById("minimal");if(mb)mb.onclick=function(){'
  + 'boot.innerHTML="<b>内置最小界面</b><div class=jing>外壳双源不可达时只提供配对；配对成功后再点「重试」取完整界面。</div>"'
  + '+"<div style=margin-top:10px>配对码：<input id=pc value=\\""+esc(code)+"\\" style=font:inherit;padding:8px;width:8em> <button id=go>提交</button></div>"'
  + '+"<div id=st class=jing style=margin-top:10px></div>";'
  + 'document.getElementById("go").onclick=async function(){'
  + 'var c=document.getElementById("pc").value.trim();var st=document.getElementById("st");st.textContent="已提交，等待桌面端同意…";'
  + 'var p=await fetch("/api/pair",{method:"POST",body:JSON.stringify({code:c,device:navigator.userAgent.slice(0,80)})});var pj=await p.json();'
  + 'if(!pj.ok){st.textContent="提交失败："+(pj.error||"未知");return;}'
  + 'var t=setInterval(async function(){var s=await fetch("/api/pair/status?code="+encodeURIComponent(c),{cache:"no-store"});var sj=await s.json();'
  + 'if(sj.approved){clearInterval(t);st.textContent="已配对成功，请点「重试」取完整界面。";}},2000);};};'
  + '}catch(e){boot.innerHTML="<b>连接桌面端失败</b><div class=err>"+esc(e&&e.message||e)+"</div><button onclick=location.reload()>重试</button>";}'
  + '})();</script></html>';

export interface MobileServer {
  start(): Promise<{ host: string; port: number }>;
  stop(): Promise<void>;
  /** 供宿主广播：推给所有已配对的 SSE 订阅者 */
  push(event: { type: string; sessionId?: string; seq?: number; data?: unknown }): void;
  /** 新建一次性配对码（桌面端二维码用；5 分钟有效） */
  newPairCode(): PairCode;
  /** 桌面端同意某码后调用：签发 token（R350：同时吊销旧设备，只留最新一个） */
  approvePair(code: string, device: string): { ok: boolean; why?: string; replaced?: number };
  /** 桌面端拒绝某码（申请记录里点「拒绝」） */
  rejectPair(code: string): void;
  tokens(): SessionToken[];
  /** R388：清除所有配对浏览器（吊销全部 token＋断全部 SSE）⇒需重新配对 */
  clearAll(): number;
  /** R350②：当前未用且有效的配对码；没有返回 null */
  currentPairCode(): string | null;
  /** 当前配对码剩余毫秒（桌面端二维码倒计时用；没有有效码返回 0） */
  pairCodeLeftMs(): number;
}

export function chuangJianMobileServer(o: ServerOptions): MobileServer {
  const now = o.now ?? (() => Date.now());
  const codes = new Map<string, PairCode>();
  const tokens = new Map<string, SessionToken>();
  /** 已同意但浏览器还没来取的 token（按配对码索引） */
  const approved = new Map<string, SessionToken>();
  const subs = new Set<{ res: http.ServerResponse; seq: number }>();
  const rate = new Map<string, { n: number; at: number }>();
  const pairRate = new Map<string, { n: number; at: number }>();
  let pairFailStreak = 0;
  const huanCun = { html: '', version: '', yuan: '' };
  let srv: http.Server | null = null;

  const qingLi = () => {
    const t = now();
    for (const [k, c] of [...codes]) if (c.used || t > c.exp) codes.delete(k);
    for (const [k, tk] of [...tokens]) if (!tokenYouXiao(tk, t).ok) tokens.delete(k);
    for (const [k, v] of [...rate]) if (t - v.at > 60_000) rate.delete(k);
    for (const [k, v] of [...pairRate]) if (t - v.at > 60_000) pairRate.delete(k);
  };

  /** 每 IP 每分钟限速（外壳接口无鉴权，不能被当代理刷） */
  const yunXu = (req: http.IncomingMessage): boolean => {
    const ip = String(req.socket.remoteAddress || '?');
    const t = now();
    const cur = rate.get(ip);
    if (!cur || t - cur.at > 60_000) { rate.set(ip, { n: 1, at: t }); return true; }
    cur.n += 1;
    return cur.n <= RATE_PER_MIN;
  };

  const tokenOf = (req: http.IncomingMessage): SessionToken | null => {
    const auth = String(req.headers.authorization || '');
    let v = '';
    if (/^Bearer\s+/i.test(auth)) v = auth.replace(/^Bearer\s+/i, '').trim();
    if (!v) {
      const ck = String(req.headers.cookie || '').split(';').map((s) => s.trim()).find((s) => s.startsWith('warmy_m='));
      if (ck) v = ck.slice('warmy_m='.length);
    }
    if (!v) return null;
    const tk = tokens.get(v) || null;
    if (!tk || !tokenYouXiao(tk, now()).ok) return null;
    shuaXinToken(tk, now());
    return tk;
  };

  /** 配对接口限速：每 IP 每分钟 10 次 */
  const pairYunXu = (req: http.IncomingMessage): boolean => {
    const ip = String(req.socket.remoteAddress || '?');
    const t = now();
    const cur = pairRate.get(ip);
    if (!cur || t - cur.at > 60_000) { pairRate.set(ip, { n: 1, at: t }); return true; }
    cur.n += 1;
    return cur.n <= PAIR_RATE_PER_MIN;
  };
  /** 配对失败计数：连续失败过多就作废所有码（防分布式枚举） */
  const pairShiBai = () => {
    pairFailStreak += 1;
    if (pairFailStreak >= PAIR_FAIL_LIMIT) { codes.clear(); approved.clear(); pairFailStreak = 0; }
  };

  /** 配对码是否有效（只用于 shell/channels；**不能**用它调任何数据接口） */
  const codeOk = (url: URL): boolean => {
    const c = guiFanPairCode(url.searchParams.get('code'));
    if (!c) return false;
    return pairCodeYouXiao(codes.get(c) || null, now()).ok;
  };

  const json = (res: http.ServerResponse, code: number, obj: unknown, extra: Record<string, string> = {}) => {
    const body = JSON.stringify(obj);
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra });
    res.end(body);
  };

  const duBody = (req: http.IncomingMessage): Promise<string> => new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > BODY_MAX) { req.destroy(); reject(new Error('too-large')); } });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });

  const channels = () => { try { return o.provider.channels?.() ?? {}; } catch { return {}; } };

  const handler = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    qingLi();
    const url = new URL(String(req.url || '/'), 'http://x');
    const p = url.pathname;
    const method = String(req.method || 'GET').toUpperCase();
    /* R389：每次使用滑动续期 cookie（7 天闲置才断；配合 token 2 年上限） */
    const tok = () => { const t = tokenOf(req); if (t) { try { res.setHeader('Set-Cookie', `warmy_m=${t.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800`); } catch { /* noop */ } } return t; };
    try {
      /* ① 身份回显：无鉴权、只读、明文也 200、< 2 KiB（FWArmy 入站回拨探测）
         R338：对齐 TO-WARMY-R177d §4.1/§4.4 —— raw 标准 base64 公钥 / product / 顶层 tlsFingerprint /
         可选 nonce→sig（不带 nonce 时**不返回**这两个字段，向后兼容）。 */
      if (p === '/api/expand/identify' && (method === 'GET' || method === 'HEAD')) {
        const spki = String(o.provider.identityPub() || '');
        const rawPub = rawPubBiaoZhun(spki);
        const tlsFp = String(o.provider.tlsFingerprint() || '');
        const nonceRaw = String(url.searchParams.get('nonce') || '');
        const nonce = PROBE_NONCE_RE.test(nonceRaw) ? nonceRaw : '';
        const base: Record<string, unknown> = {
          ok: true,
          product: 'WArmy',
          instanceId: o.provider.instanceId(),
          port: o.provider.port(),
          version: o.provider.version(),
          identityPub: rawPub,
          tlsFingerprint: tlsFp,
          tls: { mode: 'self-signed', fingerprint: tlsFp },
        };
        /* 不带 nonce（或 nonce 不合法）⇒ 不返回 nonce/sig 字段（向后兼容） */
        if (nonce && o.provider.signProbeNonce) {
          const sig = await o.provider.signProbeNonce(nonce).catch(() => null);
          if (sig) { base.nonce = nonce; base.sig = sig; }
        }
        const body = JSON.stringify(base);
        if (Buffer.byteLength(body, 'utf8') > 2048) { json(res, 500, { ok: false, error: 'too-large' }); return; }
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
        res.end(method === 'HEAD' ? undefined : body);
        return;
      }

      /* R392：M5 SW（TOFU 钉住引导页） */
      if (p === '/sw.js' && method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'no-store' });
        res.end(SW_JS);
        return;
      }

      /* ② 引导页 */
      if (p === '/m' && method === 'GET') {
        /* R390：CSP nonce＋connect-src 钉死——即使引导页文件被偷换，注入的内联/外部脚本不被执行、http 外泄被拦 */
        const nonce = randomBytes(16).toString('base64');
        res.writeHead(200, {
          'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store',
          'content-security-policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; form-action 'none'; base-uri 'none'; worker-src 'self'`,
        });
        res.end(YIN_DAO_YE.replace('<script>', `<script nonce="${nonce}">`));
        return;
      }

      /* ③ 外壳：**只给桌面端内置的那一份**（R338⑥，用户拍板：不要远端外壳）。
         手机能连上桌面端就一定能拿到外壳；拿不到 = 安装包不完整 ⇒ 如实报错，不假装。 */
      if (p === '/api/shell' && method === 'GET') {
        if (!yunXu(req)) { json(res, 429, { ok: false, error: 'rate-limited' }); return; }
        const ch = channels();
        const rb = (() => { try { return o.provider.relayBoot ? o.provider.relayBoot() : null; } catch { return null; } })();
        const b = (() => { try { return o.builtinShell ? o.builtinShell() : null; } catch { return null; } })();
        if (!b || !b.html) {
          json(res, 200, {
            ok: false,
            state: 'none',
            tiShi: '桌面端内置外壳缺失（安装包不完整或文件被删），无法提供手机界面。请重新安装桌面端。',
            channels: ch,
            relayBoot: rb,
          });
          return;
        }
        huanCun.html = b.html; huanCun.version = b.version; huanCun.yuan = 'builtin';
        json(res, 200, { ok: true, state: 'builtin', yuan: 'builtin', version: b.version, html: b.html, channels: ch, relayBoot: rb, quietFailed: [] });
        return;
      }

      /* ④ 三通道地址（配对前就要给手机，所以认配对码或 token） */
      if (p === '/api/channels' && method === 'GET') {
        if (!tok() && !codeOk(url)) { json(res, 401, { ok: false, error: 'unauthorized' }); return; }
        json(res, 200, { ok: true, channels: channels(), relayBoot: (() => { try { return o.provider.relayBoot ? o.provider.relayBoot() : null; } catch { return null; } })() });
        return;
      }

      /* ⑤ 配对 */
      if (p === '/api/pair' && method === 'POST') {
        if (!pairYunXu(req)) { json(res, 429, { ok: false, error: 'rate-limited' }); return; }
        void duBody(req).then(async (body) => {
          try {
            const j = JSON.parse(body || '{}') as { code?: string; device?: string };
            const code = guiFanPairCode(j.code);
            const c = codes.get(code) || null;
            const y = pairCodeYouXiao(c, now());
            if (!y.ok) { pairShiBai(); json(res, 400, { ok: false, error: y.why || 'invalid' }); return; }
            const r = await o.provider.requestPair(code, String(j.device || '').slice(0, 120));
            if (!r.ok) { pairShiBai(); json(res, 400, { ok: false, error: r.why || 'rejected' }); return; }
            pairFailStreak = 0;
            json(res, 200, { ok: true, pending: true });
          } catch (e) { json(res, 400, { ok: false, error: e instanceof Error ? e.message : 'bad-json' }); }
        }).catch(() => json(res, 413, { ok: false, error: 'too-large' }));
        return;
      }
      if (p === '/api/pair/status' && method === 'GET') {
        /* 轮询接口：手机端每 2 秒问一次，所以用宽松限速（60/分钟）；提交码才用严格限速 */
        if (!yunXu(req)) { json(res, 429, { ok: false, error: 'rate-limited' }); return; }
        const code = guiFanPairCode(url.searchParams.get('code'));
        const tk = approved.get(code) || null;
        if (!tk) { json(res, 200, { ok: true, approved: false }); return; }
        /* R390：设备绑定防抢配——偷换页/中间人拿同码轮询也拿不到 token（device 不符） */
        const dev = String(url.searchParams.get('device') || '').slice(0, 120);
        if (dev && tk.device && dev !== tk.device) { json(res, 200, { ok: true, approved: false }); return; }
        approved.delete(code);
        tokens.set(tk.token, tk);
        const c = codes.get(code);
        if (c) c.used = true;
        json(res, 200, { ok: true, approved: true, token: tk.token }, { 'set-cookie': `warmy_m=${tk.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800` });
        return;
      }

      /* ── 以下全部需要 token ── */
      const tk = tok();
      if (!tk) { json(res, 401, { ok: false, error: 'unauthorized' }); return; }

      if (p === '/api/state' && method === 'GET') {
        json(res, 200, { ok: true, sessions: o.provider.sessions(), channels: channels(), relayBoot: (() => { try { return o.provider.relayBoot ? o.provider.relayBoot() : null; } catch { return null; } })(), version: o.provider.version() });
        return;
      }
      if (p === '/api/messages' && method === 'GET') {
        const sid = String(url.searchParams.get('sessionId') || '');
        const since = Math.max(0, Number(url.searchParams.get('since') || 0) || 0);
        const limit = Math.max(1, Math.min(200, Number(url.searchParams.get('limit') || 50) || 50));
        const items = o.provider.messages(sid, since, limit);
        const maxSeq = items.reduce((m, x) => (x.seq > m ? x.seq : m), since);
        json(res, 200, { ok: true, items, maxSeq });
        return;
      }
      if (p === '/api/cards' && method === 'GET') {
        json(res, 200, { ok: true, cards: o.provider.cards?.() ?? [] });
        return;
      }
      if (p === '/api/stream' && method === 'GET') {
        const lastId = Number(req.headers['last-event-id'] || url.searchParams.get('since') || 0) || 0;
        res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive' });
        res.write(`event: ready\ndata: ${JSON.stringify({ since: lastId })}\n\n`);
        const sub = { res, seq: lastId };
        subs.add(sub);
        req.on('close', () => { subs.delete(sub); });
        return;
      }
      if (p === '/api/send' && method === 'POST') {
        if (!o.provider.send) { json(res, 501, { ok: false, error: 'not-supported' }); return; }
        void duBody(req).then(async (body) => {
          try {
            const j = JSON.parse(body || '{}') as { sessionId?: string; text?: string };
            const text = String(j.text || '').trim();
            if (!text) { json(res, 400, { ok: false, error: 'empty' }); return; }
            if (text.length > 8000) { json(res, 400, { ok: false, error: 'too-long' }); return; }
            const r = await o.provider.send!(String(j.sessionId || ''), text);
            json(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { ok: false, error: r.why || 'rejected' });
          } catch (e) { json(res, 400, { ok: false, error: e instanceof Error ? e.message : 'bad-json' }); }
        }).catch(() => json(res, 413, { ok: false, error: 'too-large' }));
        return;
      }
      if (p === '/api/act' && method === 'POST') {
        if (!o.provider.act) { json(res, 501, { ok: false, error: 'not-supported' }); return; }
        void duBody(req).then(async (body) => {
          try {
            const j = JSON.parse(body || '{}') as { kind?: string; id?: string; value?: string };
            const kind = String(j.kind || '');
            if (kind !== 'auth' && kind !== 'choice') { json(res, 400, { ok: false, error: 'bad-kind' }); return; }
            const id = String(j.id || '').trim();
            const value = String(j.value || '').trim();
            if (!id || !value) { json(res, 400, { ok: false, error: 'bad-args' }); return; }
            if (kind === 'auth' && value !== 'approve' && value !== 'reject') { json(res, 400, { ok: false, error: 'bad-value' }); return; }
            const r = await o.provider.act!({ kind, id, value });
            json(res, r.ok ? 200 : 400, r.ok ? { ok: true } : { ok: false, error: r.why || 'rejected' });
          } catch (e) { json(res, 400, { ok: false, error: e instanceof Error ? e.message : 'bad-json' }); }
        }).catch(() => json(res, 413, { ok: false, error: 'too-large' }));
        return;
      }
      if (p === '/api/settings' && method === 'GET') {
        json(res, 200, { ok: true, settings: o.provider.settings?.() ?? {}, supported: !!o.provider.settings });
        return;
      }
      if (p === '/api/settings' && method === 'POST') {
        if (!o.provider.settingsSave) { json(res, 501, { ok: false, error: 'not-supported' }); return; }
        void duBody(req).then(async (body) => {
          try {
            const j = JSON.parse(body || '{}') as { patch?: Record<string, unknown> };
            const patch = j.patch;
            if (!patch || typeof patch !== 'object' || Array.isArray(patch)) { json(res, 400, { ok: false, error: 'bad-patch' }); return; }
            const clean: Record<string, string | number | boolean> = {};
            for (const [k, v] of Object.entries(patch)) {
              if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') clean[k] = v;
              else { json(res, 400, { ok: false, error: `bad-type:${k}` }); return; }
            }
            const r = await o.provider.settingsSave!(clean);
            json(res, r.ok ? 200 : 400, r.ok ? { ok: true, rejected: r.rejected ?? [] } : { ok: false, error: r.why || 'rejected', rejected: r.rejected ?? [] });
          } catch (e) { json(res, 400, { ok: false, error: e instanceof Error ? e.message : 'bad-json' }); }
        }).catch(() => json(res, 413, { ok: false, error: 'too-large' }));
        return;
      }
      json(res, 404, { ok: false, error: 'not-found' });
    } catch (e) {
      json(res, 500, { ok: false, error: e instanceof Error ? e.message : String(e) });
    }
  };

  return {
    async start() {
      if (srv) return { host: o.host, port: o.port };
      const s = http.createServer(handler);
      await new Promise<void>((resolve, reject) => {
        s.once('error', reject);
        s.listen(o.port, o.host, () => resolve());
      });
      srv = s;
      const a = s.address();
      return { host: o.host, port: typeof a === 'object' && a ? a.port : o.port };
    },
    async stop() {
      for (const x of [...subs]) { try { x.res.end(); } catch { /* noop */ } }
      subs.clear();
      if (!srv) return;
      const s = srv; srv = null;
      await new Promise<void>((r) => s.close(() => r()));
    },
    push(ev) {
      const payload = `event: ${String(ev.type || 'message')}\ndata: ${JSON.stringify(ev)}\n\n`;
      for (const x of [...subs]) {
        if (ev.seq && ev.seq <= x.seq) continue;
        if (ev.seq) x.seq = ev.seq;
        try { x.res.write(payload); } catch { subs.delete(x); }
      }
    },
    newPairCode() {
      qingLi();
      const c = chuangJianPairCode(now());
      codes.set(c.code, c);
      return c;
    },
    approvePair(code, device) {
      const c = codes.get(guiFanPairCode(code)) || null;
      const y = pairCodeYouXiao(c, now());
      if (!y.ok || !c) return { ok: false, why: y.why || 'invalid' };
      const h = huanFaHuiHuaToken(c, device, now());
      if (!h.ok) return { ok: false, why: h.why };
      /* R350①：**只允许一个手机浏览器在线**。批准新配对 ⇒ 吊销旧 token＋断开旧 SSE，
         旧浏览器下一次请求/心跳即 401/断流，如实回到引导页；新设备成为唯一在线。 */
      let replaced = 0;
      for (const [k, old] of [...tokens]) {
        if (old.token === h.token.token) continue;
        tokens.delete(k);
        replaced++;
      }
      for (const sub of [...subs]) {
        try { sub.res.end(); } catch { /* noop */ }
        subs.delete(sub);
      }
      tokens.set(h.token.token, h.token);
      approved.set(c.code, h.token);
      return { ok: true, replaced };
    },
    rejectPair(code) {
      const k = guiFanPairCode(code);
      approved.delete(k);
      codes.delete(k);
    },
    tokens() { return [...tokens.values()]; },
    /* R388：清除所有配对（图标回文字色）；吊销 token＋断 SSE，旧浏览器下次请求 401 回引导页 */
    clearAll() {
      const n = tokens.size;
      tokens.clear();
      approved.clear();
      for (const sub of [...subs]) { try { sub.res.end(); } catch { /* noop */ } subs.delete(sub); }
      return n;
    },
    /** R350②：当前未用且有效的配对码（中继引导页 fragment 用）；没有如实 null。 */
    currentPairCode() {
      qingLi();
      let best: PairCode | null = null;
      for (const c of codes.values()) {
        if (c.used) continue;
        if (!best || c.exp > best.exp) best = c;
      }
      return best ? best.code : null;
    },
    pairCodeLeftMs() {
      qingLi();
      let best = 0;
      for (const c of codes.values()) {
        if (c.used) continue;
        const left = c.exp - now();
        if (left > best) best = left;
      }
      return best;
    },
  };
}
