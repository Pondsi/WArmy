/**
 * 中继消息信封 v2：混合 KEM（X25519 ‖ ML-KEM-768）+ 签名双栈（Ed25519 + ML-DSA-65）。
 *
 * 规范来源：TO-FWARMY-R479.md §3（双方确认闭合，字段与次序不再变）。
 *
 * 三条必须遵守的纪律（都是联调中被指出、我方认账的设计错误）：
 *  1) 结构判定必须在**第 0 步**，先于任何取值/验签；四字段是一个整体，
 *     不允许「有其中一个就走 PQ 路径」（否则就是隧道层 pq-pub-required 同族的静默回落）。
 *     结构判定不止「存在非空」，还须 base64url 可解码 + **字节长度精确**，
 *     否则畸形长度会走到密码学步骤才失败、错码对不上，且把「被截断」误报成「被攻击」。
 *  2) `psig` 必须用**锚定的 dsaPub** 验，绝不用信封自带的 `ppk`。
 *     攻击者成对替换 ppk+psig 可自洽通过；Ed25519 被破时 PQ 保护会正好为零。
 *  3) PQ 失败**不回退经典**：即使 `sig` 合法，`psig` 不合法也必须拒。
 *
 * 本模块是纯逻辑（不读盘、不联网），锚定值与收件人私钥由调用方注入，便于门禁独立断言。
 */

import crypto from 'node:crypto';
import { qianMing, yanQian } from './zhong-ji-ke-hu.js';
import { pqcQianMing, pqcYanMing, pqcFengZhuang, pqcJieFeng } from './pqc-shen-fen.js';

export type XinFengV2 = {
  v: 2;
  from: string; epk: string; iv: string; ct: string; sig: string;
  kct: string; kpk: string; psig: string; ppk: string;
};

export type V2CuoWuMa =
  | 'env-v2-missing-pq'
  | 'env-v2-no-anchor'
  | 'env-v2-dsa-mismatch'
  | 'env-v2-kem-mismatch'
  | 'env-v2-bad-sig'
  | 'env-v2-bad-psig'
  | 'env-v2-kem-fail'
  | 'env-v2-decrypt-fail';

export type V2JieGuo =
  | { ok: true; mingWen: string }
  | { ok: false; code: V2CuoWuMa; detail: string };

/** 四个 PQ 字段的精确 raw 字节长度（ML-KEM-768 / ML-DSA-65） */
export const PQ_CHANG_DU: Record<'kct' | 'kpk' | 'psig' | 'ppk', number> = {
  kct: 1088, kpk: 1184, psig: 3309, ppk: 1952,
};
const PQ_ZI_DUAN = ['kct', 'kpk', 'psig', 'ppk'] as const;
const B64U = /^[A-Za-z0-9_-]+$/;

const b64 = (b: Buffer) => b.toString('base64');
const X_SPKI = Buffer.from('302a300506032b656e032100', 'hex');
const X_PKCS8 = Buffer.from('302e020100300506032b656e04220420', 'hex');
const xPubKey = (s: string) => crypto.createPublicKey({ key: Buffer.concat([X_SPKI, Buffer.from(s, 'base64')]), format: 'der', type: 'spki' });
const xPrivKey = (s: string) => crypto.createPrivateKey({ key: Buffer.concat([X_PKCS8, Buffer.from(s, 'base64')]), format: 'der', type: 'pkcs8' });

/** 严格 base64url 解码：字符集合法 + 回编一致（捕获非法尾位）；失败返回 null */
export function yanGeJieMa(s: unknown): Buffer | null {
  if (typeof s !== 'string') return null;
  const t = s.trim();
  if (!t || !B64U.test(t)) return null;
  try {
    const b = Buffer.from(t, 'base64url');
    if (b.toString('base64url') !== t) return null;
    return b;
  } catch { return null; }
}

/**
 * 第 0 步结构判定（纯函数）。任一不符统一 `env-v2-missing-pq`，
 * 但 detail 必须区分「缺失 / 空 / 编码非法 / 长度不符」并指出字段名。
 */
export function jieGouPanDing(x: unknown): { ok: true } | { ok: false; code: 'env-v2-missing-pq'; detail: string } {
  if (!x || typeof x !== 'object') return { ok: false, code: 'env-v2-missing-pq', detail: '信封不是对象' };
  const o = x as Record<string, unknown>;
  if (o.v !== 2) return { ok: false, code: 'env-v2-missing-pq', detail: `v 不是 2（实际 ${String(o.v)}）` };
  for (const k of PQ_ZI_DUAN) {
    const v = o[k];
    if (v === undefined || v === null) return { ok: false, code: 'env-v2-missing-pq', detail: `${k} 缺失` };
    if (typeof v !== 'string') return { ok: false, code: 'env-v2-missing-pq', detail: `${k} 不是字符串` };
    if (!v.trim()) return { ok: false, code: 'env-v2-missing-pq', detail: `${k} 为空` };
    const raw = yanGeJieMa(v);
    if (!raw) return { ok: false, code: 'env-v2-missing-pq', detail: `${k} base64url 编码非法` };
    if (raw.length !== PQ_CHANG_DU[k]) {
      return { ok: false, code: 'env-v2-missing-pq', detail: `${k} 长度不符：期望 ${PQ_CHANG_DU[k]}B，实际 ${raw.length}B` };
    }
  }
  return { ok: true };
}

/** canonical：两个签名覆盖**同一字节串**；kct/kpk 必须进串，否则封装材料可被替换 */
export function v2Canonical(x: Pick<XinFengV2, 'from' | 'epk' | 'iv' | 'ct' | 'kct' | 'kpk'>): string {
  return `warmy-env|v2|${x.from}|${x.epk}|${x.iv}|${x.ct}|${x.kct}|${x.kpk}`;
}

/** 混合密钥派生：ikm 经典在前；salt 换 v2 防跨版本密钥重用 */
export function hunHeMiYao(sharedX: Buffer, sharedPq: Buffer): Buffer {
  return Buffer.from(crypto.hkdfSync('sha256', Buffer.concat([sharedX, sharedPq]), Buffer.from('warmy-relay-v2'), Buffer.from('aes-256-gcm'), 32));
}

export interface V2FaJian {
  did: string; edPriv: string;
  dsaPub: string; dsaPriv: string;
}
export interface V2ShouJianGongKai {
  boxPub: string; kemPub: string;
}

/** 封装 v2。收件人缺 PQ 公钥时调用方应改发 v1（见 xuanZeBanBen）。 */
export async function fengZhuangV2(shouJian: V2ShouJianGongKai, mingWen: string, faJian: V2FaJian): Promise<XinFengV2> {
  const eph = crypto.generateKeyPairSync('x25519');
  const ephPubRaw = Buffer.from(String((eph.publicKey.export({ format: 'jwk' }) as { x?: string }).x), 'base64url');
  const sharedX = crypto.diffieHellman({ privateKey: eph.privateKey, publicKey: xPubKey(shouJian.boxPub) });
  const { ct: kct, ss } = await pqcFengZhuang(shouJian.kemPub);
  const key = hunHeMiYao(sharedX, Buffer.from(ss, 'base64url'));
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from(faJian.did, 'utf8'));
  const ct = Buffer.concat([c.update(Buffer.from(mingWen, 'utf8')), c.final(), c.getAuthTag()]);
  const base = {
    from: faJian.did,
    epk: b64(ephPubRaw),
    iv: b64(iv),
    ct: b64(ct),
    kct,
    kpk: shouJian.kemPub,
  };
  const canon = v2Canonical(base);
  return {
    v: 2,
    ...base,
    sig: qianMing(faJian.edPriv, canon),
    psig: pqcQianMing(faJian.dsaPriv, faJian.dsaPub, canon),
    ppk: faJian.dsaPub,
  };
}

export interface V2MaoDing {
  /** 已固定的发件人 did（P1 带外核对过的锚） */
  did: string;
  /** 已锚定的发件人 ML-DSA 公钥（来自 lookup + pqBindSig 验通过，首次后 TOFU 固定） */
  dsaPub: string;
}
export interface V2ShouJianSiYao {
  boxPriv: string; kemPriv: string; kemPub: string;
}

/**
 * 解封 v2。严格按 R479 §3.4 的 0→7 顺序；任何一步失败立即返回，**绝不回退经典**。
 * 锚定值由调用方提供；拿不到锚定 dsaPub ⇒ 拒（不退回用 ppk）。
 */
export async function jieFengV2(x: unknown, shouJian: V2ShouJianSiYao, maoDing: V2MaoDing | null): Promise<V2JieGuo> {
  /* 0. 结构判定先于任何取值/验签 */
  const jg = jieGouPanDing(x);
  if (!jg.ok) return jg;
  const o = x as XinFengV2;

  /* 1. 锚定 dsaPub 必须存在；绝不退回用信封 ppk */
  if (!maoDing || !maoDing.dsaPub || !maoDing.did) {
    return { ok: false, code: 'env-v2-no-anchor', detail: '无锚定 did/dsaPub，拒收 v2（不退回用 ppk 验）' };
  }
  if (o.from !== maoDing.did) {
    return { ok: false, code: 'env-v2-no-anchor', detail: 'from 与锚定 did 不一致' };
  }

  /* 2. ppk 只作一致性校验，信任来源是锚定值 */
  if (o.ppk !== maoDing.dsaPub) {
    return { ok: false, code: 'env-v2-dsa-mismatch', detail: 'ppk 与锚定 dsaPub 不一致' };
  }
  /* 3. kpk 必须等于本机 kemPub */
  if (o.kpk !== shouJian.kemPub) {
    return { ok: false, code: 'env-v2-kem-mismatch', detail: 'kpk 与本机 kemPub 不一致' };
  }

  const canon = v2Canonical(o);
  /* 4. 经典签名（锚定 did） */
  if (!yanQian(maoDing.did, canon, o.sig)) {
    return { ok: false, code: 'env-v2-bad-sig', detail: 'Ed25519 验签失败' };
  }
  /* 5. PQ 签名（锚定 dsaPub）——即使 sig 合法也不回退 */
  if (!pqcYanMing(maoDing.dsaPub, canon, o.psig)) {
    return { ok: false, code: 'env-v2-bad-psig', detail: 'ML-DSA 验签失败（经典合法也不回退）' };
  }

  /* 6. ML-KEM 解封装 */
  let sharedPq: Buffer;
  try {
    const ss = await pqcJieFeng(shouJian.kemPriv, shouJian.kemPub, o.kct);
    sharedPq = Buffer.from(ss, 'base64url');
  } catch (e) {
    return { ok: false, code: 'env-v2-kem-fail', detail: 'ML-KEM 解封装失败：' + String((e as Error)?.message || e).slice(0, 120) };
  }

  /* 7. 混合密钥 + AES-GCM 解密（AAD=from） */
  try {
    const sharedX = crypto.diffieHellman({ privateKey: xPrivKey(shouJian.boxPriv), publicKey: xPubKey(o.epk) });
    const key = hunHeMiYao(sharedX, sharedPq);
    const all = Buffer.from(o.ct, 'base64');
    const body = all.subarray(0, all.length - 16);
    const tag = all.subarray(all.length - 16);
    const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
    d.setAAD(Buffer.from(o.from, 'utf8'));
    d.setAuthTag(tag);
    return { ok: true, mingWen: Buffer.concat([d.update(body), d.final()]).toString('utf8') };
  } catch (e) {
    return { ok: false, code: 'env-v2-decrypt-fail', detail: '解密失败：' + String((e as Error)?.message || e).slice(0, 120) };
  }
}

/** 发件方按收件人能力选版本：有 PQ 公钥发 v2，缺任一发 v1（保证迁移期互通） */
export function xuanZeBanBen(shouJian: { boxPub?: string; kemPub?: string; dsaPub?: string } | null): 1 | 2 {
  if (!shouJian) return 1;
  return (shouJian.boxPub && shouJian.kemPub && shouJian.dsaPub) ? 2 : 1;
}

export type ShouJianLuYou =
  | { route: 'v2' }
  | { route: 'v1' }
  | { route: 'reject'; code: 'env-downgrade-rejected' | 'env-version-unknown'; detail: string };

/**
 * 收件路由判定（防降级）。
 *
 * 攻击形态：中间人把 `v:2` 改成 `v:1`（可能同时剥掉 PQ 四字段），
 * 诱导收件方走 v1 兼容路径 ⇒ 绕过全部 PQ 校验。
 *
 * 两道防护：
 *  1) **已锚定对方 PQ 能力 ⇒ 拒收他的 v1**。这条是根本防护：即使 Ed25519 被破、
 *     攻击者能重签 v1 canonical，也无法把已支持 v2 的联系人降级回经典。
 *  2) 未锚定时走 v1，但 v1 canonical 前缀与 v2 不同（`v1|…` vs `warmy-env|v2|…`），
 *     被降级的信封验签必失败。
 */
export function shouJianLuYou(x: unknown, duiFangYiMaoDingPq: boolean): ShouJianLuYou {
  const v = (x && typeof x === 'object') ? (x as { v?: unknown }).v : undefined;
  if (v === 2) return { route: 'v2' };
  if (v === 1) {
    if (duiFangYiMaoDingPq) {
      return { route: 'reject', code: 'env-downgrade-rejected', detail: '对方已锚定 PQ 能力，拒收 v1（防 v2→v1 降级）' };
    }
    return { route: 'v1' };
  }
  return { route: 'reject', code: 'env-version-unknown', detail: `信封版本不认识：${String(v)}` };
}

/** 注册绑定证明：★必须用 did 的 Ed25519（用 ML-DSA 会构成循环自证） */
export function qianPqBindZhengMing(edPriv: string, did: string, kemPub: string, dsaPub: string): string {
  return qianMing(edPriv, `warmy-pqbind|v1|${did}|${kemPub}|${dsaPub}`);
}
export function yanZhengPqBindZhengMing(did: string, kemPub: string, dsaPub: string, sig: string): boolean {
  try {
    const s = String(sig || '');
    if (!/^[A-Za-z0-9+/]{86}==$/.test(s)) return false;
    return yanQian(String(did || ''), `warmy-pqbind|v1|${did}|${kemPub}|${dsaPub}`, s);
  } catch { return false; }
}
