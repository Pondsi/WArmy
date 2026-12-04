/**
 * mobile-web/pair-token —— 手机浏览器配对的**一次性码 + 会话 token** 策略（纯逻辑，可离线断言）。
 *
 * 口径（用户拍板）：
 *  · 桌面端打开二维码/链接 → 生成**一次性配对码**，**5 分钟有效**，用一次即作废；
 *  · 桌面端同意后，浏览器拿到**会话 token**（HttpOnly cookie 或 WS ticket）；
 *  · **持续操作就不会过期**（每次使用刷新 lastUsedAt），**最长 2 年**后强制过期；
 *  · **超过 72 小时没有任何操作** ⇒ token 失效，必须重新配对。
 */
import crypto from 'node:crypto';

export const PAIR_CODE_TTL_MS = 5 * 60_000;
export const TOKEN_IDLE_TTL_MS = 72 * 3600_000;
export const TOKEN_MAX_TTL_MS = 2 * 365 * 24 * 3600_000;
/** 配对码长度：8 位无歧义字符（手输可读；安全性靠 5 分钟 + 一次性 + 限速，不靠长度） */
export const PAIR_CODE_LEN = 8;

export interface PairCode {
  code: string;
  createdAt: number;
  exp: number;
  /** 用过即作废 */
  used: boolean;
}

export interface SessionToken {
  token: string;
  createdAt: number;
  lastUsedAt: number;
  /** 硬上限：创建后 2 年 */
  expiresAt: number;
  device: string;
}

const suiJi = (n = 24): string => crypto.randomBytes(n).toString('base64url');

/** 无歧义字符集：去掉 O/I/L（与 0/1 混淆），保留 0/1 本身，共 34 个 */
const MA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
/** 256 以内 34 的最大整倍数 —— 只取这个范围的值才能无偏（256 % 34 ≠ 0） */
const WU_PIAN_SHANG = Math.floor(256 / MA.length) * MA.length;

/** 生成一次性配对码（5 分钟有效） */
export function chuangJianPairCode(now: number): PairCode {
  const b = crypto.randomBytes(48);
  let s = '';
  for (let i = 0; i < b.length && s.length < PAIR_CODE_LEN; i++) {
    const v = b[i] ?? 0;
    if (v < WU_PIAN_SHANG) s += MA[v % MA.length];
  }
  return { code: s, createdAt: now, exp: now + PAIR_CODE_TTL_MS, used: false };
}

/** 手输归一化：去空白与连字符、转大写、把易混的 O/I/L 归到 0/1 */
export function guiFanPairCode(raw: unknown): string {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[\s\-_]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/** 配对码是否仍可用（未用且未过期） */
export function pairCodeYouXiao(c: PairCode | null | undefined, now: number): { ok: boolean; why?: string } {
  if (!c) return { ok: false, why: 'not-found' };
  if (c.used) return { ok: false, why: 'already-used' };
  if (now > c.exp) return { ok: false, why: 'expired' };
  return { ok: true };
}

/** 用配对码换会话 token（**码随即作废**） */
export function huanFaHuiHuaToken(c: PairCode, device: string, now: number): { ok: true; token: SessionToken } | { ok: false; why: string } {
  const y = pairCodeYouXiao(c, now);
  if (!y.ok) return { ok: false, why: y.why || 'invalid' };
  c.used = true;
  return {
    ok: true,
    token: { token: 's' + suiJi(32), createdAt: now, lastUsedAt: now, expiresAt: now + TOKEN_MAX_TTL_MS, device: String(device || '').slice(0, 120) },
  };
}

/** token 是否有效：闲置 ≤72h 且未过 2 年硬上限 */
export function tokenYouXiao(t: SessionToken | null | undefined, now: number): { ok: boolean; why?: string } {
  if (!t) return { ok: false, why: 'not-found' };
  if (now > t.expiresAt) return { ok: false, why: 'max-age-expired' };
  if (now - t.lastUsedAt > TOKEN_IDLE_TTL_MS) return { ok: false, why: 'idle-expired' };
  return { ok: true };
}

/** 每次使用刷新 lastUsedAt（持续操作就不过期） */
export function shuaXinToken(t: SessionToken, now: number): SessionToken {
  t.lastUsedAt = now;
  return t;
}
