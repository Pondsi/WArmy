/**
 * **中继客户端**（第 58 轮）：端到端加密的信封 + 服务器协议的最小实现。
 *
 * 安全边界（回答"服务器不按协议运行能不能突破加密"）：
 *  · 正文用 **X25519 临时密钥 + HKDF-SHA256 + AES-256-GCM** 加密；服务器只有收件人的**公开** box 公钥，没有任何解密材料。
 *  · 信封带发送方 **Ed25519 签名**（覆盖 epk/iv/ct + 发件人 did）⇒ 服务器改一个字节，收件人解密/验签就会失败。
 *  · 服务器**看不到**明文，也**不能伪造**发件人；它能做的只有：拒服务、丢包/延迟、看元数据（谁在何时找谁）、
 *    以及"给你一个假公钥"——后者由**带外核对身份指纹**（安全码/二维码）防住，不靠服务器。
 *  · 不提供前向保密（同一对长期 box 密钥）——这是 v1 的取舍；要前向保密就上 Double Ratchet（后续）。
 *
 * 纯函数 + fetch；门禁直接起样机服务器跑真链路（`scripts/verify-r58-zhongji.mjs`）。
 */
import crypto from 'node:crypto';
import type { DaiFaXiang } from './relay-outbox.js';
import { chuLiAdditions, yanZhengShenFenPub } from './ying-yong/addition-qian-ming.js';

export type ShenFen = { edPub: string; edPriv: string; boxPub: string; boxPriv: string };
type JWK = { x?: string; d?: string };
const b64 = (b: Buffer) => b.toString('base64');
const rawEd = (jwk: JWK) => Buffer.from(String(jwk.x), 'base64url');
const rawX = (jwk: JWK) => Buffer.from(String(jwk.x), 'base64url');
/** 私钥 JWK 同时含 x（公）与 d（私）——**必须用 d**，用 x 会造出一把"公钥当种子"的假私钥（验签必失败） */
const rawPriv = (jwk: JWK) => Buffer.from(String(jwk.d), 'base64url');

/** 生成一套身份材料（生产里 ed 来自用户凭证派生；这里给测试/样机用） */
export function shengChengShenFen(): ShenFen {
  const ed = crypto.generateKeyPairSync('ed25519');
  const x = crypto.generateKeyPairSync('x25519');
  const edJ = ed.publicKey.export({ format: 'jwk' }) as JWK;
  const edP = ed.privateKey.export({ format: 'jwk' }) as JWK;
  const xJ = x.publicKey.export({ format: 'jwk' }) as JWK;
  const xP = x.privateKey.export({ format: 'jwk' }) as JWK;
  return { edPub: b64(rawEd(edJ)), edPriv: b64(rawPriv(edP)), boxPub: b64(rawX(xJ)), boxPriv: b64(rawPriv(xP)) };
}

const ED = Buffer.from('302a300506032b6570032100', 'hex');
const X = Buffer.from('302a300506032b656e032100', 'hex');
const edPubKey = (b64s: string) => crypto.createPublicKey({ key: Buffer.concat([ED, Buffer.from(b64s, 'base64')]), format: 'der', type: 'spki' });
const edPrivKey = (b64s: string) => crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(b64s, 'base64')]), format: 'der', type: 'pkcs8' });
const xPubKey = (b64s: string) => crypto.createPublicKey({ key: Buffer.concat([X, Buffer.from(b64s, 'base64')]), format: 'der', type: 'spki' });
const xPrivKey = (b64s: string) => crypto.createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), Buffer.from(b64s, 'base64')]), format: 'der', type: 'pkcs8' });

export function qianMing(privB64: string, wen: string): string {
  return b64(crypto.sign(null, Buffer.from(wen, 'utf8'), edPrivKey(privB64)));
}
export function yanQian(pubB64: string, wen: string, sigB64: string): boolean {
  try { return crypto.verify(null, Buffer.from(wen, 'utf8'), edPubKey(pubB64), Buffer.from(sigB64, 'base64')); } catch { return false; }
}

export type XinFeng = { v: 1; from: string; epk: string; iv: string; ct: string; sig: string };
/** R447：加密公钥与 did 的绑定证明——Ed25519(did 私钥, `warmy-box|v1|did|boxPub`)。中继若能替换 boxPub 却拿不出此签名，即可判定首次密钥被劫持。 */
export function qianBoxZhengMing(edPriv: string, did: string, boxPub: string): string {
  return qianMing(edPriv, `warmy-box|v1|${did}|${boxPub}`);
}
export function yanZhengBoxZhengMing(did: string, boxPub: string, boxSig: string): boolean {
  try {
    const sig = String(boxSig || '');
    if (!/^[A-Za-z0-9+/]{86}==$/.test(sig)) return false;
    return yanQian(String(did || ''), `warmy-box|v1|${did}|${boxPub}`, sig);
  } catch { return false; }
}

/**
 * R488：起源签名（中继层）规范串与独立验证。
 * 附录 A.4：canonical = `fwarmy-msg|v1|{msgId}|{origin}|{to}|{createdAt}|sha256(envelope)`（**hex**）。
 * 与信封签名（端到端层）不可互相替代：恶意中继可重签自己的起源签名，但伪造不了发件人信封签名。
 * 客户端只用 poll 回执字段（envelopes[i]/msgIds[i]/originMeta[i]）重建 canonical 验签，不碰发送方视角的值。
 */
export function qiYuanCanonical(msgId: string, origin: string, to: string, createdAt: number, envelope: string): string {
  const sha = crypto.createHash('sha256').update(String(envelope), 'utf8').digest('hex');
  return `fwarmy-msg|v1|${msgId}|${origin}|${to}|${createdAt}|${sha}`;
}
export function yanZhengQiYuan(originPub: string, msgId: string, origin: string, to: string, createdAt: number, envelope: string, originSig: string): boolean {
  try {
    const sig = String(originSig || '');
    if (!sig) return false;
    return yanQian(String(originPub || ''), qiYuanCanonical(msgId, origin, to, createdAt, envelope), sig);
  } catch { return false; }
}

/** 加密 + 签名：收件人的 boxPub（X25519）、发件人的 edPriv（身份签名） */
export function fengZhuang(shouJianBoxPub: string, mingWen: string, faJian: { did: string; edPriv: string }): XinFeng {
  const eph = crypto.generateKeyPairSync('x25519');
  const ephPub = rawX(eph.publicKey.export({ format: 'jwk' }) as JWK);
  const shared = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: xPubKey(shouJianBoxPub) });
  const key = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from('warmy-relay-v1'), Buffer.from('aes-256-gcm'), 32));
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(faJian.did, 'utf8'));
  const ct = Buffer.concat([c.update(Buffer.from(mingWen, 'utf8')), c.final()]);
  const ctAll = Buffer.concat([ct, c.getAuthTag()]);
  const epk = b64(ephPub), ivB = b64(iv), ctB = b64(ctAll);
  const sig = qianMing(faJian.edPriv, `v1|${faJian.did}|${epk}|${ivB}|${ctB}`);
  return { v: 1, from: faJian.did, epk, iv: ivB, ct: ctB, sig };
}

/** 验签 + 解密：必须同时给出正确的 boxPriv；任何篡改都会抛错 */
export function jieFeng(x: XinFeng, shouJianBoxPriv: string): string {
  if (!x || x.v !== 1) throw new Error('信封版本不认识');
  if (!yanQian(x.from, `v1|${x.from}|${x.epk}|${x.iv}|${x.ct}`, x.sig)) throw new Error('签名无效（发件人被伪造或被篡改）');
  const priv = xPrivKey(shouJianBoxPriv);
  const shared = crypto.diffieHellman({ privateKey: priv, publicKey: xPubKey(x.epk) });
  const key = Buffer.from(crypto.hkdfSync('sha256', shared, Buffer.from('warmy-relay-v1'), Buffer.from('aes-256-gcm'), 32));
  const all = Buffer.from(x.ct, 'base64');
  const tag = all.subarray(all.length - 16);
  const ct = all.subarray(0, all.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(x.iv, 'base64'));
  d.setAAD(Buffer.from(x.from, 'utf8'));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
}

/** ── 与样机服务器的 HTTP 协议（可替换成任意语言/托管）── */

/**
 * R337：**内部消息键**（内容确定性 ⇒ 幂等去重 / 待发箱索引 / 已读状态）。
 * 它**不是**线上 msgId：同一内容多次投递尝试必须用不同的线上 msgId。
 */
export function neiBuXiaoXiJian(edPub: string, to: string, envelope: string): string {
  return 'warmy-' + crypto.createHash('sha256').update(edPub + '|' + to + '|' + envelope).digest('hex');
}

/**
 * R337：**线上 msgId** —— 每次投递尝试新生成。
 * FWArmy 口径：同 msgId 在同一站 24h 内最多放行 2 次，第 3 次 409 并拉黑 30 天；
 * 所以**补发/重试必须换新 msgId**，客户端按内部消息键做幂等。
 * 派生式：不暴露内部键结构；49 字符；字符集 [a-z0-9] ⊂ [A-Za-z0-9_.:-]；长度 8–128。
 */
export function xinMsgId(neiBuKey: string, changShi: number): string {
  const sui = crypto.randomBytes(16).toString('hex');
  return 'w' + crypto.createHash('sha256').update(neiBuKey + '|' + changShi + '|' + sui).digest('hex').slice(0, 48);
}

export function zhuanJiKeHu(base: string, shenFen: () => ShenFen, credential = '', opts?: { daiFaXiang?: DaiFaXiang; zhongJiShenFen?: () => { by?: string; pub?: string } | null; pqShenFen?: () => { kemPub: string; dsaPub: string } | null }) {
  const u = (p: string) => base.replace(/\/$/, '') + p;
  const post = async (p: string, b: unknown) => {
    const r = await fetch(u(p), { method: 'POST', headers: { 'content-type': 'application/json', ...(credential ? { authorization: 'Bearer ' + credential } : {}) }, body: JSON.stringify(b) });
    return { status: r.status, j: await r.json().catch(() => ({})) as Record<string, unknown> };
  };
  /* R337：每个客户端自己的投递尝试序号（保证同一内部键的多次尝试 msgId 不同） */
  let changShiXu = 0;
  /* R416：中继身份信任锚（register 回执 TOFU，凭据认证通道内）；验 addition 只认这把，不认报文自带 */
  let zhongJiMao: { by?: string; pub?: string } | null = null;

  const lunXunXiangXi = async () => {
    const s = shenFen();
    const ts = Date.now();
    const sig = qianMing(s.edPriv, `poll|${s.edPub}|${ts}`);
    const r = await fetch(u('/api/poll?did=' + encodeURIComponent(s.edPub) + '&ts=' + ts + '&sig=' + encodeURIComponent(sig)), { headers: credential ? { authorization: 'Bearer ' + credential } : {} });
    const j = await r.json().catch(() => ({})) as Record<string, unknown>;
    const envelopes = Array.isArray(j.envelopes) ? (j.envelopes as string[]) : [];
    const additionsRaw = Array.isArray(j.additions) ? (j.additions as unknown[]) : [];
    /* R337：additions 与 envelopes **严格同序等长**；无附加内容的位置是 null（不是 ""/缺项）。
       渲染时必须按纯文本转义，绝不解释为 HTML；同会话 25h 内最多展示一条由客户端策略负责。
       R415：客户端侧来源验签（标准 base64／Ed25519／规范串 fwarmy-add|v1|…）；
       缺失静默接受（现版本无感）、无效静默丢弃＋计数（旧版无需兼容）。 */
    const metasRaw = Array.isArray(j.additionMeta) ? (j.additionMeta as unknown[]) : [];
    /* R439：0.8.32 第四个同序数组 msgIds——客户端验签必须用它（信封不改，取不到 msgId 就无法验） */
    const msgIdsRaw = Array.isArray(j.msgIds) ? (j.msgIds as unknown[]) : [];
    const chu = chuLiAdditions(envelopes, additionsRaw, metasRaw, opts?.zhongJiShenFen ? opts.zhongJiShenFen() : null, msgIdsRaw);
    const additions = chu.additions;
    return {
      envelopes,
      additions,
      additionAudit: { dropped: chu.dropped, unsigned: chu.unsigned, bad: chu.bad, unpinned: chu.unpinned },
      status: r.status,
      error: String(j.error || ''),
      /* 410 offline / 404 unknown-did ⇒ 必须重新 register（原队列在未过期前会保留） */
      needReRegister: r.status === 410 || r.status === 404,
    };
  };

  const xinTiaoXiangXi = async () => {
    const s = shenFen();
    const ts = Date.now();
    const r = await post('/api/heartbeat', { did: s.edPub, ts, sig: qianMing(s.edPriv, `heartbeat|${s.edPub}|${ts}`) });
    const j = (r.j || {}) as Record<string, unknown>;
    return {
      ok: j.ok === true,
      online: j.online !== false,
      serverTime: Number(j.serverTime) || 0,
      /* online:false ⇒ 该 did 不在注册表里，应重新 register */
      needReRegister: j.online === false,
    };
  };

  return {
    async zhuCe(): Promise<boolean> {
      const s = shenFen();
      const ts = Date.now();
      const boxSig = qianBoxZhengMing(s.edPriv, s.edPub, s.boxPub);
      const jiBen = { did: s.edPub, boxPub: s.boxPub, ts, sig: qianMing(s.edPriv, `register|${s.edPub}|${s.boxPub}|${ts}`) };
      /* R480：PQ 公钥三字段（pqBindSig 必须用 did 的 Ed25519，与 boxSig 同构）。
         旧中继不认新字段 ⇒ 三级回退：PQ+boxSig → boxSig → 裸，不把注册打死。 */
      const pq = opts?.pqShenFen?.() || null;
      const daiPq = pq && pq.kemPub && pq.dsaPub
        ? { ...jiBen, boxSig, kemPub: pq.kemPub, dsaPub: pq.dsaPub, pqBindSig: qianMing(s.edPriv, `warmy-pqbind|v1|${s.edPub}|${pq.kemPub}|${pq.dsaPub}`) }
        : null;
      let r = await post('/api/register', daiPq || { ...jiBen, boxSig });
      /* R485：回退只能用于「对端不支持」，**不能吞掉「对端拒绝了我」**。
         停止码集合 = 凡是「命名了某个绑定字段」的 400（bad-box-sig / bad-box-key / bad-pq-bind-sig）。
         中继 register 先查 boxSig 再查 PQ，所以只盯 PQ 码会让坏 boxSig 一路降到裸注册，
         用户同时静默失去 box 绑定与 PQ 绑定。「不支持」的唯一形态是 200 + lookup 该字段空串。 */
      const beiJu = () => /bad-(box|pq)-/i.test(String((r.j as { error?: string })?.error || ''));
      if (daiPq && beiJu()) {
        try { console.error('[relay] 绑定证明被中继拒绝，不降级：' + JSON.stringify(r.j).slice(0, 200)); } catch { /* noop */ }
        return false;
      }
      const yaoHuiTui = () => (!(r.j && r.j.ok) && r.status !== 401 && r.status !== 403) || r.status === 400 || r.status === 422;
      if (daiPq && yaoHuiTui()) r = await post('/api/register', { ...jiBen, boxSig });
      if (beiJu()) return false;
      if (yaoHuiTui()) r = await post('/api/register', jiBen);
      if (beiJu()) return false;
      const ok = !!(r.j && r.j.ok);
      const jj = r.j as { instanceId?: string; identityPub?: string; edPub?: string };
      const pub = String(jj.identityPub || jj.edPub || '');
      if (ok && yanZhengShenFenPub(pub)) zhongJiMao = { by: String(jj.instanceId || ''), pub };
      return ok;
    },
    /** R417：0.8.25 中继 register 不带身份⇒改走 GET /api/expand/identify（无鉴权只读，TLS 通道内 TOFU） */
    async dingZhongJiShenFen(): Promise<boolean> {
      try {
        const r = await fetch(u('/api/expand/identify'), { cache: 'no-store', signal: AbortSignal.timeout(8000) });
        const j = await r.json().catch(() => ({})) as { instanceId?: string; identityPub?: string };
        const pub = String(j.identityPub || '');
        if (yanZhengShenFenPub(pub)) { zhongJiMao = { by: String(j.instanceId || ''), pub }; return true; }
        return false;
      } catch { return false; }
    },
    /** R416：取已固定的中继身份（供主进程落盘＋验签信任锚） */
    zhongJiShenFenMao(): { by?: string; pub?: string } | null { return zhongJiMao; },
    async chaXun(did: string) {
      const r = await fetch(u('/api/lookup?did=' + encodeURIComponent(did)), { headers: credential ? { authorization: 'Bearer ' + credential } : {} });
      return await r.json() as { ok: boolean; online: boolean; boxPub: string; boxSig?: string; lastSeen: number; kemPub?: string; dsaPub?: string; pqBindSig?: string };
    },
    /**
     * R337：投递。**只发 { to, envelope, msgId }**（绝不带 from / addition / additionLocked）。
     * msgId 每次尝试新生成；返回完整回执（含 attempts / budgetExceeded / 429 状态）。
     */
    async touDi(to: string, xinFeng: XinFeng, changShi?: number) {
      const s = shenFen();
      const envelope = JSON.stringify(xinFeng);
      const neiBuKey = neiBuXiaoXiJian(s.edPub, to, envelope);
      const ci = Number.isInteger(changShi) && (changShi as number) > 0 ? (changShi as number) : ++changShiXu;
      const msgId = xinMsgId(neiBuKey, ci);
      const r = await post('/api/relay', { msgId, to, envelope });
      const j = (r.j || {}) as Record<string, unknown>;
      const err = String(j.error || '');
      /* R337：maxEnvelope 是**默认值**（服务端可配 1 KiB–16 MiB），客户端只能软提示；
         `400 bad-envelope` 才是权威信号 ⇒ 永久失败，不进待发箱（重试不会让信封变小）。 */
      const oversize = Buffer.byteLength(envelope, 'utf8') > 64 * 1024;
      const permanent = r.status === 400 || err === 'bad-envelope' || err === 'bad-msg-id';
      let queuedToOutbox = false;
      if (!j.ok && !permanent && opts?.daiFaXiang && (r.status === 429 || r.status === 503 || j.ok === false)) {
        try { opts.daiFaXiang.ru(to, envelope, neiBuKey, err || ('http-' + r.status)); queuedToOutbox = true; } catch { /* 入箱失败不影响回执 */ }
      }
      return {
        ok: j.ok === true,
        queued: j.queued === true,
        forwarded: j.forwarded === true,
        via: String(j.via || ''),
        offline: j.offline === true,
        /* 实例级字节预算满（64 MiB）：对所有收件人都会失败 ⇒ 长退避/临时换站 */
        budgetExceeded: j.budgetExceeded === true,
        error: err,
        attempts: Array.isArray(j.attempts) ? (j.attempts as unknown[]) : [],
        msgId,
        neiBuKey,
        status: r.status,
        /* 409（并行多站第 3 份）= 很可能已送达，**不重发**；其余失败进待发箱 */
        duplicate: r.status === 409,
        needRetry: r.status === 429 || r.status === 503 || (j.ok === false && err !== 'duplicate-message' && err !== 'message-blacklisted'),
        oversize,
        permanent,
        queuedToOutbox,
      };
    },
    /** R337：重发到点的待发条目（用条目当前 msgId；失败后由待发箱换新 msgId 并退避） */
    async quDaiFa(limit = 10): Promise<{ sent: number; failed: number }> {
      const box = opts?.daiFaXiang;
      if (!box) return { sent: 0, failed: 0 };
      let sent = 0, failed = 0;
      for (const t of box.daoQi(limit)) {
        const r = await post('/api/relay', { msgId: t.msgId, to: t.to, envelope: t.envelope });
        const j = (r.j || {}) as Record<string, unknown>;
        const err = String(j.error || '');
        if (j.ok === true) { box.biaoJi(t.id, true, ''); sent += 1; continue; }
        const permanent = r.status === 400 || err === 'bad-envelope' || err === 'bad-msg-id';
        box.biaoJi(t.id, false, err || ('http-' + r.status), permanent);
        failed += 1;
      }
      return { sent, failed };
    },
    /** 在线心跳：每 N 秒调一次；服务器只记 lastSeen，不记内容。带时间戳+私钥签名，防止别人替你"上线" */
    async xinTiao(): Promise<boolean> {
      return (await xinTiaoXiangXi()).ok;
    },
    /** R337：心跳详情（online:false ⇒ 需重新 register） */
    xinTiaoXiangXi,
    /** 批量查在线：联系人/群/项目里的 did 一次问完（服务器只返回 bool + lastSeen） */
    async piLiangZaiXian(dids: string[]): Promise<Record<string, { online: boolean; lastSeen: number }>> {
      const r = await post('/api/presence/batch', { dids: (Array.isArray(dids) ? dids : []).slice(0, 500) });
      const p = (r.j && (r.j as { presence?: Record<string, { online: boolean; lastSeen: number }> }).presence) || {};
      return p as Record<string, { online: boolean; lastSeen: number }>;
    },
    async lunXun(): Promise<string[]> {
      return (await lunXunXiangXi()).envelopes;
    },
    /** R337：轮询详情（additions 同序等长 + 410/404 需重新注册） */
    lunXunXiangXi,
    /** 下线也要私钥证明，防止拿一个凭据把任意 did 踢下线 */
    async xiaXian(): Promise<boolean> {
      const s = shenFen();
      const ts = Date.now();
      const r = await post('/api/bye', { did: s.edPub, ts, sig: qianMing(s.edPriv, `bye|${s.edPub}|${ts}`) });
      return !!(r.j && r.j.ok);
    },
  };
}
