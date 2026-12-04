/**
 * mobile-web/channel-select —— 手机浏览器访问桌面端的**三通道自动选择**（纯逻辑，可离线断言）。
 *
 * 三条通道：
 *  · lan    —— 同一 Wi-Fi，桌面局域网 HTTP/WS（最快、零依赖）
 *  · public —— 桌面公网直连（需入站自测通过 + HTTPS）
 *  · relay  —— FWArmy Web 隧道 / 中继（穿透 NAT，最兜底）
 *
 * 口径（用户拍板）：
 *  · **一开始就把三种都连上**（并发建连，全部保持可用）；
 *  · 使用中**当前通道中断就自动切到下一个可用通道**（家里局域网 → 出门变公网也能自动接上）；
 *  · 优先级：lan > public > relay（快的优先）；都不可用时如实返回 null（不假装）。
 */
export type TongDao = 'lan' | 'public' | 'relay';

export interface TongDaoZhuangTai {
  lan: boolean;
  public: boolean;
  relay: boolean;
}

/** 固定优先级（快的优先） */
export const TONG_DAO_YOU_XIAN: readonly TongDao[] = ['lan', 'public', 'relay'];

/** 当前可用的通道（按优先级） */
export function keYongTongDao(z: TongDaoZhuangTai): TongDao[] {
  return TONG_DAO_YOU_XIAN.filter((k) => z[k] === true);
}

/** 当前应使用的通道（最优先的可用者）；都不可用返回 null */
export function xuanZeTongDao(z: TongDaoZhuangTai): TongDao | null {
  return keYongTongDao(z)[0] ?? null;
}

/**
 * 当前通道中断后切到哪一个：按优先级**循环**取下一个可用者（跳过当前与不可用者）。
 * 只有一个可用且就是当前通道 ⇒ 返回它自己（调用方应重连而不是切换）。
 */
export function xiaYiGeTongDao(z: TongDaoZhuangTai, dangQian: TongDao | null): TongDao | null {
  const ke = keYongTongDao(z);
  if (!ke.length) return null;
  if (!dangQian) return ke[0] ?? null;
  const i = TONG_DAO_YOU_XIAN.indexOf(dangQian);
  for (let n = 1; n <= TONG_DAO_YOU_XIAN.length; n++) {
    const k = TONG_DAO_YOU_XIAN[(i + n) % TONG_DAO_YOU_XIAN.length] as TongDao;
    if (z[k] === true && k !== dangQian) return k;
  }
  return null;
}

/**
 * 「一开始就都连上」：返回需要**并发建连**的通道清单（按优先级）。
 * 调用方对每条通道各自建连/心跳；任何一条中断都不影响其它。
 */
export function jianLianQingDan(z: TongDaoZhuangTai): TongDao[] {
  return keYongTongDao(z);
}

/* ══ R338⑤：失败标记与「连续 3 轮 × 全部路线都失败」才判失败 ══
 * 口径（用户拍板）：
 *  · 某条路线尝试失败 ⇒ 打上失败标记；**成功连接 ⇒ 立即清除该标记**；
 *  · 切换时**优先**没失败标记的路线；但**有失败标记的路线仍要重试**
 *    （不能因为之前失败过就不再尝试 —— 家里局域网可能已经恢复）；
 *  · 只有「**连续 3 轮**、每轮**所有可用路线都失败**」才判定彻底失败并告知用户。 */
export interface TongDaoJiLu {
  /** 各路线最近一次尝试是否失败 */
  shiBai: Record<TongDao, boolean>;
  /** 连续「本轮所有可用路线都失败」的轮数 */
  lianXu: number;
}

/** 连续多少轮全败才判失败 */
export const LIAN_XU_SHANG_XIAN = 3;

export function xinJiLu(): TongDaoJiLu {
  return { shiBai: { lan: false, public: false, relay: false }, lianXu: 0 };
}

/** 标记某条路线本轮失败（**只打标记**；轮次计数由 `jieShuYiLun` 负责，避免一轮里加多次） */
export function jiLuShiBai(ji: TongDaoJiLu, _z: TongDaoZhuangTai, k: TongDao): void {
  ji.shiBai[k] = true;
}

/** 本轮结束：若**所有可用路线**都带失败标记 ⇒ 连续计数 +1（每轮最多加 1） */
export function jieShuYiLun(ji: TongDaoJiLu, z: TongDaoZhuangTai): void {
  const ke = keYongTongDao(z);
  if (ke.length > 0 && ke.every((x) => ji.shiBai[x] === true)) ji.lianXu += 1;
}

/** 某条路线连接成功 ⇒ 清除它的失败标记，并**清零连续计数**（本轮不算失败） */
export function jiLuChengGong(ji: TongDaoJiLu, k: TongDao): void {
  ji.shiBai[k] = false;
  ji.lianXu = 0;
}

/** 是否判定彻底失败（该告知用户了）：连续 3 轮、且每轮所有可用路线都失败 */
export function shiBaiGaiZhiShi(ji: TongDaoJiLu): boolean {
  return ji.lianXu >= LIAN_XU_SHANG_XIAN;
}

/**
 * 带失败标记的切换：优先「可用且无失败标记」；都没有时**仍返回有失败标记的路线**
 * （必须重试，不能因之前失败就放弃）；只有一个可用且就是当前 ⇒ 返回 null（调用方应重连）。
 */
export function xiaYiGeTongDaoDaiBiaoJi(
  z: TongDaoZhuangTai,
  dangQian: TongDao | null,
  ji: TongDaoJiLu,
): TongDao | null {
  const order = TONG_DAO_YOU_XIAN;
  const i = dangQian ? order.indexOf(dangQian) : -1;
  const cand: TongDao[] = [];
  for (let n = 1; n <= order.length; n++) {
    const k = order[(i + n) % order.length] as TongDao;
    if (z[k] === true && k !== dangQian) cand.push(k);
  }
  if (!cand.length) return null;
  return cand.find((k) => ji.shiBai[k] !== true) ?? cand[0] ?? null;
}
