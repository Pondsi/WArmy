/**
 * mobile-web/pair-token —— 手机浏览器配对的**一次性码 + 会话 token** 策略（纯逻辑，可离线断言）。
 *
 * 口径（用户拍板）：
 *  · 桌面端打开二维码/链接 → 生成**一次性配对码**，**5 分钟有效**，用一次即作废；
 *  · 桌面端同意后，浏览器拿到**会话 token**（HttpOnly cookie 或 WS ticket）；
 *  · **持续操作就不会过期**（每次使用刷新 lastUsedAt），**闲置 7 天**才断；
 *  · **最长 2 年**硬上限；到上限后**并非立即断**，而是再闲置 10 分钟才断（R389 主人拍板）。
 */
import crypto from 'node:crypto';

export const PAIR_CODE_TTL_MS = 5 * 60_000;
/* R389：闲置 7 天断开；使用中自动延长；2 年硬上限到后再闲置 10 分钟才断 */
export const TOKEN_IDLE_TTL_MS = 7 * 24 * 3600_000;
export const TOKEN_MAX_TTL_MS = 2 * 365 * 24 * 3600_000;
export const TOKEN_POST_CAP_IDLE_MS = 10 * 60_000;
/** R389：配对码＝5 位纯数字（网页端显示＋桌面申请记录核对） */
export const PAIR_CODE_LEN = 5;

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

/** R389：5 位纯数字字符集 */
const MA = '0123456789';
/** 256 以内 10 的最大整倍数 —— 只取这个范围的值才能无偏 */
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

/** 手输归一化：只留数字 */
export function guiFanPairCode(raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '');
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

/** token 是否有效：闲置 ≤7 天；2 年硬上限到后再闲置 10 分钟才断 */
export function tokenYouXiao(t: SessionToken | null | undefined, now: number): { ok: boolean; why?: string } {
  if (!t) return { ok: false, why: 'not-found' };
  if (now - t.lastUsedAt > TOKEN_IDLE_TTL_MS) return { ok: false, why: 'idle-expired' };
  if (now > t.expiresAt && now - t.lastUsedAt > TOKEN_POST_CAP_IDLE_MS) return { ok: false, why: 'max-age-expired' };
  return { ok: true };
}

/** 每次使用刷新 lastUsedAt（持续操作就不过期） */
export function shuaXinToken(t: SessionToken, now: number): SessionToken {
  t.lastUsedAt = now;
  return t;
}
