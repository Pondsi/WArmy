/**
 * R341：FWArmy Web 隧道客户端（agent 侧 = 桌面；peer 侧逻辑见 mobile-shell/boot.html）。
 *
 * 冻结契约（TO-WARMY-R177d/e/f）：
 *  · POST /api/tunnel/open   canonical `tunnel-open|{agentPub}|{ttlSec}|{ts}`，Bearer 业务凭据；
 *  · WSS  /api/tunnel/agent?tid=&ts=&sig=   canonical `tunnel-agent|{tid}|{ts}`（验签公钥取 tid 登记值）；
 *  · WSS  /api/tunnel/peer?tid=             匿名；
 *  · POST /api/tunnel/renew  canonical `tunnel-renew|{tid}|{ttlSec}|{ts}`；
 *  · 关闭码 4001 统一失败 / 4009 agent-replaced（只发旧 agent）/ 4005 idle / 4008 ttl / 4010 frame-too-large。
 *
 * ★分片语义（R177f §4.2，已确认）：**应用层分片**——每块 ≤ maxFrameBytes 且是一条独立 FIN=1 的
 *   掩码二进制 WS 消息；WS 层分片会被帧泵重组后仍受上限约束（撞 4010），故绝不使用。
 *   客户端帧必须掩码、RSV=0、不请求任何扩展（undici/浏览器 WebSocket 客户端默认满足）。
 *
 * ★端到端加密：帧泵只转发不透明密文。密钥 = SHA-256(`${配对码}|${tid}`)（配对码经 QR 带外给手机），
 *   AES-256-GCM；完整性由应用层负责（R177f §2.4 的责任划分）。
 *
 * ★引导页哈希带外通道（R177f §7-2）：真外壳 sha256 经 **QR fragment 的 `bh=`** 给手机，
 *   boot 注入前校验；不经隧道自证。
 *
 * 本模块同构（Node 主进程与浏览器共用）：只用 globalThis.crypto.subtle 与 globalThis.WebSocket。
 */

import * as http from 'node:http';
import * as https from 'node:https';

/* R380：内置中继自签 TLS；open/renew 用 https.request 放宽校验（业务凭据＋E2E 加密仍保障）。
   R382：trust 可配——'verify'＝域名＋系统 CA 校验（D/F 受信端点前提）；'insecure'＝自签内置中继现状。 */
export type ZhongJiXinRen = 'verify' | 'insecure';
/* R388：随 0.4.98 推送（trust 可配已含于本文件）。 */
function postJson(url: string, body: unknown, headers: Record<string, string>, trust: ZhongJiXinRen = 'insecure', timeoutMs = 15000): Promise<{ status: number; j: Record<string, unknown> }> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const isTls = u.protocol === 'https:';
    const mod = isTls ? https : http;
    const shu = JSON.stringify(body);
    const req = mod.request({
      hostname: u.hostname, port: Number(u.port) || (isTls ? 443 : 80), path: u.pathname + u.search, method: 'POST',
      headers: { 'content-type': 'application/json', ...headers, 'content-length': Buffer.byteLength(shu) },
      ...(isTls ? { rejectUnauthorized: trust === 'verify' } : {}),
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (c) => chunks.push(c as Buffer));
      res.on('end', () => {
        let j: Record<string, unknown> = {};
        try { j = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { /* noop */ }
        resolve({ status: res.statusCode || 0, j });
      });
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error('tunnel-http-timeout')));
    req.end(shu);
  });
}

/** 密钥类型不依赖 DOM lib（CI typecheck 无 DOM）：从 subtle.importKey 推 */
export type MiYao = Awaited<ReturnType<typeof crypto.subtle.importKey>>;

export const FW_MAX_FRAME = 16384;
/** 留头部余量：密文块上限（头部 JSON 约 60B） */
export const FW_CHUNK = 16000;
export const FW_OPEN_CANONICAL = 'tunnel-open|';
export const FW_AGENT_CANONICAL = 'tunnel-agent|';
export const FW_RENEW_CANONICAL = 'tunnel-renew|';

export interface FwTunnelOpenJieGuo {
  ok: boolean;
  tid?: string;
  ttlSec?: number;
  clamped?: boolean;
  ttlSecMax?: number;
  expiresAt?: number;
  error?: string;
  status?: number;
}

const b64 = (b: Uint8Array): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string): Uint8Array => {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

/** 密钥派生：配对码 + tid（都经带外通道给双方；帧泵看不到配对码） */
export async function suiDaoKey(code: string, tid: string): Promise<MiYao> {
  const dig = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${code}|${tid}`));
  return crypto.subtle.importKey('raw', dig, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function jiaMi(key: MiYao, plain: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array(plain)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv, 0);
  out.set(ct, 12);
  return out;
}

export async function jieMi(key: MiYao, blob: Uint8Array): Promise<Uint8Array> {
  const iv = blob.subarray(0, 12);
  const ct = blob.subarray(12);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(iv) }, key, new Uint8Array(ct)));
}

/** R343④（回应 R177g §3）：明文头 mid 用**随机数**，不承载语义（帧泵能看到头字节）。 */
export function suiJiMid(): string {
  const a = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
}

/** 应用层分片：密文切成 ≤FW_CHUNK 的块，每块一条独立 FIN=1 消息（头明文只含 mid/i/n） */
export function qiePian(miWen: Uint8Array, mid: string): Uint8Array[] {
  const chu: Uint8Array[] = [];
  const n = Math.max(1, Math.ceil(miWen.length / FW_CHUNK));
  for (let i = 0; i < n; i++) {
    const kuai = miWen.subarray(i * FW_CHUNK, (i + 1) * FW_CHUNK);
    const tou = new TextEncoder().encode(JSON.stringify({ mid, i, n }));
    const out = new Uint8Array(4 + tou.length + kuai.length);
    out[0] = 0x57; out[1] = 0x54; out[2] = 0x01; out[3] = tou.length;
    out.set(tou, 4);
    out.set(kuai, 4 + tou.length);
    chu.push(out);
  }
  return chu;
}

export interface PianChongZu {
  /** 收到一块；返回 null=还没齐；返回 Uint8Array=完整密文 */
  shou(kuai: Uint8Array): Uint8Array | null;
}

export function chongZuQi(): PianChongZu {
  const buf = new Map<string, { n: number; got: Map<number, Uint8Array>; at: number }>();
  return {
    shou(kuai) {
      if (kuai.length < 5 || kuai[0] !== 0x57 || kuai[1] !== 0x54) return null;
      const touLen = kuai[3] ?? 0;
      let tou: { mid?: string; i?: number; n?: number };
      try { tou = JSON.parse(new TextDecoder().decode(kuai.subarray(4, 4 + touLen))); } catch { return null; }
      const mid = String(tou.mid || '');
      const i = Number(tou.i);
      const n = Number(tou.n);
      if (!mid || !Number.isInteger(i) || !Number.isInteger(n) || n < 1 || n > 4096 || i < 0 || i >= n) return null;
      let ru = buf.get(mid);
      if (!ru) { ru = { n, got: new Map(), at: Date.now() }; buf.set(mid, ru); }
      if (ru.n !== n) return null;
      ru.got.set(i, kuai.subarray(4 + touLen));
      ru.at = Date.now();
      /* 过期清理（防内存涨） */
      if (buf.size > 64) for (const [k, v] of buf) if (Date.now() - v.at > 60_000) buf.delete(k);
      if (ru.got.size !== ru.n) return null;
      let zong = 0;
      for (let k = 0; k < ru.n; k++) zong += (ru.got.get(k) as Uint8Array).length;
      const out = new Uint8Array(zong);
      let o = 0;
      for (let k = 0; k < ru.n; k++) { const p = ru.got.get(k) as Uint8Array; out.set(p, o); o += p.length; }
      buf.delete(mid);
      return out;
    },
  };
}

/** 帧泵只看不透明密文：本函数供门禁断言「密文不含明文特征」 */
export function miWenTeZheng(miWen: Uint8Array, mingWen: string): boolean {
  const s = new TextDecoder().decode(miWen);
  return !s.includes(mingWen);
}

export interface FwAgentXuanXiang {
  base: string;
  wsBase: string;
  credential: string;
  /** raw 32 字节 Ed25519 公钥的标准 base64 */
  agentPub: string;
  /** 对 canonical 做 Ed25519 签名，返回标准 base64 */
  sign: (wen: string) => Promise<string>;
  /** R458 pqc/1 双栈：对同一 canonical 做 ML-DSA-65 签名，返回 base64url(raw)；缺省=仅经典栈。 */
  signPq?: (wen: string) => Promise<{ sig: string; pub: string }>;
  ttlSec?: number;
  /** 手机请求 → 桌面响应（body 为 base64 字节） */
  onReq: (path: string, body: Uint8Array) => Promise<{ status: number; body: Uint8Array }>;
  onState?: (s: { tid: string; state: 'open' | 'closed' | 'replaced'; code?: number }) => void;
  /** R382：证书校验模式（verify＝域名＋系统 CA；insecure＝自签内置中继现状） */
  trust?: ZhongJiXinRen;
  /** R396：候选探测短超时快速失败（公网偶发丢 SYN ~3s 抖动不当作不可用）；默认 15s */
  timeoutMs?: number;
}

export interface FwAgent {
  tid: string;
  close(): void;
  renew(ttlSec: number): Promise<FwTunnelOpenJieGuo>;
  /** 配对码经 QR 带外给手机；agent 用同一码+tid 派生 E2E 密钥 */
  setCode(code: string): Promise<void>;
}

/* ── Node 侧极简 WS 客户端：**不请求任何扩展**（R177f §4.2 硬约束）。
 * undici/浏览器原生 WebSocket 会主动 offer permessage-deflate；浏览器无法关掉，
 * 帧泵应对 offer「忽略不协商」而非拒握手（已在 TO-FWARMY-R341 提请确认）。
 * Node agent 侧用本实现保证一个扩展头都不发。 ── */
interface WsLike {
  readyState: number;
  binaryType: string;
  send(b: Uint8Array): void;
  close(code?: number, reason?: string): void;
  addEventListener(t: string, f: (ev: { data?: ArrayBuffer; code?: number }) => void): void;
}
function nodeWs(url: string, extraHeaders?: Record<string, string>, trust: ZhongJiXinRen = 'insecure', timeoutMs = 15000): Promise<WsLike> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const key = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64');
    /* R380：支持 wss（内置中继仅 TLS）；内置产品中继走 trust-on-first-use/pin，这里对自签放宽校验（业务凭据＋E2E 加密仍保障）。 */
    const isTls = u.protocol === 'wss:';
    const mod = isTls ? https : http;
    const req = mod.request({
      hostname: u.hostname, port: Number(u.port) || (isTls ? 443 : 80), path: u.pathname + u.search, method: 'GET',
      /* R347③：agent 升级必须带业务凭据（真实例鉴权）；mock 旧不查⇒漏了该头 */
      headers: { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-key': key, 'sec-websocket-version': '13', ...(extraHeaders || {}) },
      ...(isTls ? { rejectUnauthorized: trust === 'verify' } : {}),
    } as never);
    const listeners: Record<string, Array<(ev: { data?: ArrayBuffer; code?: number }) => void>> = {};
    const emit = (t: string, ev: { data?: ArrayBuffer; code?: number }) => { for (const f of listeners[t] || []) f(ev); };
    let sock: import('node:net').Socket | null = null;
    let buf = Buffer.alloc(0);
    const like: WsLike = {
      readyState: 0,
      binaryType: 'arraybuffer',
      send(b) {
        if (!sock || like.readyState !== 1) return;
        const mask = crypto.getRandomValues(new Uint8Array(4));
        const len = b.length;
        let head: Buffer;
        if (len < 126) head = Buffer.from([0x82, 0x80 | len]);
        else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x82; head[1] = 0x80 | 126; head.writeUInt16BE(len, 2); }
        else { head = Buffer.alloc(10); head[0] = 0x82; head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(len), 2); }
        const masked = Buffer.from(b);
        for (let i = 0; i < masked.length; i++) masked[i] = (masked[i] ?? 0) ^ (mask[i % 4] ?? 0);
        sock.write(Buffer.concat([head, Buffer.from(mask), masked]));
      },
      close(code = 1000, reason = '') {
        like.readyState = 3;
        try {
          if (sock) {
            const r = Buffer.from(reason, 'utf8');
            const pl = Buffer.alloc(2 + r.length);
            pl.writeUInt16BE(code, 0); r.copy(pl, 2);
            const mask = crypto.getRandomValues(new Uint8Array(4));
            const m = Buffer.from(pl);
            for (let i = 0; i < m.length; i++) m[i] = (m[i] ?? 0) ^ (mask[i % 4] ?? 0);
            sock.write(Buffer.concat([Buffer.from([0x88, 0x80 | pl.length]), Buffer.from(mask), m]));
            sock.end();
          }
        } catch { /* noop */ }
        emit('close', { code });
      },
      addEventListener(t, f) { (listeners[t] = listeners[t] || []).push(f); },
    };
    req.on('upgrade', (res, socket) => {
      sock = socket;
      like.readyState = 1;
      socket.on('data', (d) => {
        buf = Buffer.concat([buf, d as Buffer]);
        for (;;) {
          if (buf.length < 2) return;
          const b0 = buf[0] ?? 0, b1 = buf[1] ?? 0;
          const op = b0 & 0x0f;
          let len = b1 & 0x7f;
          let p = 2;
          if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); p = 4; }
          else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); p = 10; }
          if (buf.length < p + len) return;
          const pl = buf.subarray(p, p + len);
          buf = buf.subarray(p + len);
          if (op === 0x2 || op === 0x1) emit('message', { data: pl.buffer.slice(pl.byteOffset, pl.byteOffset + pl.length) as ArrayBuffer });
          else if (op === 0x8) { const code = pl.length >= 2 ? pl.readUInt16BE(0) : 1005; like.readyState = 3; emit('close', { code }); try { socket.end(); } catch { /* noop */ } return; }
          else if (op === 0x9) { like.send(new Uint8Array(0)); /* pong 由 send 走二进制；简化：回 pong 帧 */ }
        }
      });
      socket.on('close', () => { if (like.readyState !== 3) { like.readyState = 3; emit('close', { code: 1006 }); } });
      socket.on('error', () => { emit('error', {}); });
      emit('open', {});
      resolve(like);
    });
    req.on('response', (res) => { reject(Object.assign(new Error('ws-upgrade-refused'), { status: res.statusCode })); });
    req.on('error', (e) => reject(e));
    req.end();
    setTimeout(() => { if (like.readyState === 0) reject(new Error('node-ws-timeout')); }, timeoutMs);
  });
}
const zaiNode = typeof process !== 'undefined' && !!process.versions?.node;

/** 起 agent 隧道：open → WS agent → 应用层分片收发 + 30s 应用层 ping */
export async function kaiFwTunnelAgent(o: FwAgentXuanXiang): Promise<FwAgent> {
  /* R347③：冻结契约 ts 单位＝**毫秒**（R177d §3.1 `<ms>`）；旧误用秒⇒真实例 ±5min 窗验签必败 */
  const ts = Date.now();
  const ttl = Math.max(60, Math.min(86400 * 7, Math.round(o.ttlSec ?? 3600)));
  const sigOpen = await o.sign(FW_OPEN_CANONICAL + `${o.agentPub}|${ttl}|${ts}`);
  const pqOpen = o.signPq ? await o.signPq(FW_OPEN_CANONICAL + `${o.agentPub}|${ttl}|${ts}`).catch(() => null) : null;
  const res = await postJson(o.base.replace(/\/$/, '') + '/api/tunnel/open', { agentPub: o.agentPub, ttlSec: ttl, ts, sig: sigOpen, ...(pqOpen ? { agentPubPq: pqOpen.pub, sigPq: pqOpen.sig } : {}) }, { authorization: 'Bearer ' + o.credential }, o.trust || 'insecure', o.timeoutMs || 15000);
  const j = res.j as unknown as FwTunnelOpenJieGuo & { tid?: string };
  if (res.status < 200 || res.status >= 300 || !j.tid) throw Object.assign(new Error(j.error || 'tunnel-open-failed'), { status: res.status });
  const tid = j.tid;
  const ts2 = Date.now();
  const sigAgent = await o.sign(FW_AGENT_CANONICAL + `${tid}|${ts2}`);
  const pqAgent = o.signPq ? await o.signPq(FW_AGENT_CANONICAL + `${tid}|${ts2}`).catch(() => null) : null;
  const wsUrl = o.wsBase.replace(/\/$/, '') + `/api/tunnel/agent?tid=${encodeURIComponent(tid)}&ts=${ts2}&sig=${encodeURIComponent(sigAgent)}` + (pqAgent ? `&sigPq=${encodeURIComponent(pqAgent.sig)}` : '');
  const ws: WsLike = zaiNode ? await nodeWs(wsUrl, { authorization: 'Bearer ' + o.credential }, o.trust || 'insecure', o.timeoutMs || 15000) : new WebSocket(wsUrl);
  ws.binaryType = 'arraybuffer';
  const zu = chongZuQi();
  let key: MiYao | null = null;
  let guan = false;
  const fa = (blob: Uint8Array) => { if (ws.readyState === WebSocket.OPEN) ws.send(blob); };
  ws.addEventListener('message', (ev: { data?: ArrayBuffer }) => {
    void (async () => {
      const kuai = new Uint8Array((ev.data || new ArrayBuffer(0)) as ArrayBuffer);
      const miWen = zu.shou(kuai);
      if (!miWen) return;
      if (!key) return;
      let ming: Uint8Array;
      try { ming = await jieMi(key, miWen); } catch { return; }
      let xiao: { t?: string; id?: string; path?: string; body?: string };
      try { xiao = JSON.parse(new TextDecoder().decode(ming)); } catch { return; }
      if (xiao.t === 'ping') {
        const hui = await jiaMi(key, new TextEncoder().encode(JSON.stringify({ t: 'pong', id: xiao.id })));
        for (const p of qiePian(hui, suiJiMid())) fa(p);
        return;
      }
      if (xiao.t !== 'req' || !xiao.id) return;
      const body = xiao.body ? unb64(xiao.body) : new Uint8Array(0);
      const r = await o.onReq(String(xiao.path || ''), body).catch(() => ({ status: 500, body: new Uint8Array(0) }));
      const hui = await jiaMi(key, new TextEncoder().encode(JSON.stringify({ t: 'res', id: xiao.id, status: r.status, body: b64(r.body) })));
      for (const p of qiePian(hui, suiJiMid())) fa(p);
    })();
  });
  ws.addEventListener('close', (ev: { code?: number }) => {
    if (guan) return;
    o.onState?.({ tid, state: ev.code === 4009 ? 'replaced' : 'closed', code: ev.code });
  });
  if (zaiNode) {
    /* nodeWs 已在 upgrade 时 resolve；这里无需再等 open */
  } else {
    await new Promise<void>((res2, rej2) => {
      ws.addEventListener('open', () => res2());
      ws.addEventListener('error', () => rej2(new Error('tunnel-agent-ws-error')));
      setTimeout(() => rej2(new Error('tunnel-agent-ws-timeout')), o.timeoutMs || 15000);
    });
  }
  /* 应用层 ping（30s）：帧泵把任何帧当活动；undici/浏览器客户端发不了 WS ping，用应用层消息 */
  const xinTiao = setInterval(() => {
    void (async () => {
      if (!key || ws.readyState !== WebSocket.OPEN) return;
      const m = await jiaMi(key, new TextEncoder().encode(JSON.stringify({ t: 'ping', id: 'hb' })));
      for (const p of qiePian(m, suiJiMid())) fa(p);
    })();
  }, 30_000);
  return {
    tid,
    async setCode(code: string) { key = await suiDaoKey(code, tid); },
    close() { guan = true; clearInterval(xinTiao); try { ws.close(1000, 'agent-close'); } catch { /* noop */ } },
    async renew(ttlSec) {
      const ts3 = Date.now();
      const sig = await o.sign(FW_RENEW_CANONICAL + `${tid}|${ttlSec}|${ts3}`);
      const pqRenew = o.signPq ? await o.signPq(FW_RENEW_CANONICAL + `${tid}|${ttlSec}|${ts3}`).catch(() => null) : null;
      const r = await postJson(o.base.replace(/\/$/, '') + '/api/tunnel/renew', { tid, agentPub: o.agentPub, ttlSec, ts: ts3, sig, ...(pqRenew ? { agentPubPq: pqRenew.pub, sigPq: pqRenew.sig } : {}) }, { authorization: 'Bearer ' + o.credential }, o.trust || 'insecure');
      const jj = r.j as unknown as FwTunnelOpenJieGuo;
      return { ...jj, ok: r.status >= 200 && r.status < 300 && jj.ok !== false, status: r.status };
    },
  };
}

/** 供 boot/门禁：把配对码+tid 换成密钥后加密一条请求（peer 侧同逻辑内联在 boot.html） */
export async function peerQingQiu(key: MiYao, id: string, path: string, body: Uint8Array): Promise<Uint8Array[]> {
  const ming = new TextEncoder().encode(JSON.stringify({ t: 'req', id, path, body: b64(body) }));
  return qiePian(await jiaMi(key, ming), suiJiMid());
}

export const FW_UTIL = { b64, unb64 };
