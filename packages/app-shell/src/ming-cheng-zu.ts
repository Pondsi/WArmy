/**
 * R331：群聊/项目默认会话名称的「名称组」机制（纯逻辑，可单测）。
 *
 * 产品口径：
 *  · 内置名称各算一组（项目 11 / 群聊 12，随界面语言本地译名）。
 *  · 未使用的名称组须 ≥1 且 ≤2；一组里只要有一个名字被使用，该组就算「已使用」（其余未用名仍可继续用）。
 *  · 创建会话：名称不重复，按组顺序消费；一组用尽换下一组；全部用尽且尚无新组⇒续用最后一组，重名后加字母区分。
 *  · 总结时若未使用组 <2 ⇒ 生成一组（每次只 1 组），数量与内置组一致，风格依用户最新会话。
 *  · 每周检查未使用组是否仍符合用户最新风格；不符合⇒删除并生成一组新的。
 */
export interface MingChengZu {
  id: string;
  names: string[];
  /** 已消费的名字（含字母后缀变体）；length>0 ⇒ 该组已使用 */
  used: string[];
  builtin?: boolean;
  createdAt: number;
  /** 生成时的风格摘要（供周检查比对） */
  style?: string;
}
export interface MingChengZuKu {
  pj: MingChengZu[];
  qun: MingChengZu[];
  /** 上次周检查时间戳 */
  lastWeeklyCheck?: number;
}
export type MingChengKind = 'pj' | 'qun';

export function kongKu(): MingChengZuKu { return { pj: [], qun: [] }; }

/** 确保内置组存在（缺失才补；已存在不覆盖用户语言快照）。 */
export function chuShiHuaNeiZhi(ku: MingChengZuKu, pools: { pj: string[]; qun: string[] }): MingChengZuKu {
  for (const kind of ['pj', 'qun'] as MingChengKind[]) {
    if (!Array.isArray(ku[kind])) ku[kind] = [];
    if (!ku[kind].some((g) => g.builtin)) {
      const names = (pools[kind] || []).filter(Boolean);
      if (names.length) ku[kind].unshift({ id: 'builtin-' + kind, names, used: [], builtin: true, createdAt: 0 });
    }
  }
  return ku;
}

const ZI_MU = 'abcdefghijklmnopqrstuvwxyz';
function houZhuiBianTi(base: string, existing: Set<string>): string {
  if (!existing.has(base)) return base;
  for (let i = 0; i < ZI_MU.length; i++) { const n = base + ZI_MU.charAt(i); if (!existing.has(n)) return n; }
  for (let i = 0; i < ZI_MU.length; i++) for (let j = 0; j < ZI_MU.length; j++) { const n = base + ZI_MU.charAt(i) + ZI_MU.charAt(j); if (!existing.has(n)) return n; }
  let k = 1; while (existing.has(base + '-' + k)) k++; return base + '-' + k;
}

/** 取下一个可用名（按组顺序；全用尽⇒最后一组加字母后缀）。existingNames＝当前所有会话名（防重复）。 */
export function xiaYiGeMing(ku: MingChengZuKu, kind: MingChengKind, existingNames: string[]): { name: string; zuId: string } {
  const existing = new Set((existingNames || []).map((x) => String(x || '')).filter(Boolean));
  const groups = Array.isArray(ku[kind]) ? ku[kind] : [];
  for (const g of groups) {
    const used = new Set(g.used || []);
    const avail = (g.names || []).find((n) => n && !used.has(n) && !existing.has(n));
    if (avail) return { name: avail, zuId: g.id };
  }
  const last = groups[groups.length - 1];
  if (last && (last.names || []).length) {
    for (const base of last.names) { const n = houZhuiBianTi(base, existing); if (!existing.has(n)) return { name: n, zuId: last.id }; }
  }
  return { name: (kind === 'pj' ? '项目' : '群聊') + '-' + Date.now().toString(36), zuId: '' };
}

/** 记录某名被使用（落到含该基名的组；字母后缀变体也记）。 */
export function jiYongMing(ku: MingChengZuKu, kind: MingChengKind, name: string): MingChengZuKu {
  const ming = String(name || '').trim();
  if (!ming) return ku;
  const groups = Array.isArray(ku[kind]) ? ku[kind] : [];
  const base = ming.replace(/[a-z]+$/i, '') || ming;
  let mu = groups.find((g) => (g.names || []).includes(ming)) || groups.find((g) => (g.names || []).includes(base));
  if (!mu && groups.length) mu = groups[groups.length - 1];
  if (mu) { if (!Array.isArray(mu.used)) mu.used = []; if (!mu.used.includes(ming)) mu.used.push(ming); }
  return ku;
}

export function weiShiYongZuShu(ku: MingChengZuKu, kind: MingChengKind): number {
  return (Array.isArray(ku[kind]) ? ku[kind] : []).filter((g) => !(g.used || []).length).length;
}

export function tianJiaZu(ku: MingChengZuKu, kind: MingChengKind, names: string[], style?: string): MingChengZu {
  const zu: MingChengZu = { id: 'gen-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), names: (names || []).filter(Boolean), used: [], createdAt: Date.now(), ...(style ? { style } : {}) };
  if (!Array.isArray(ku[kind])) ku[kind] = [];
  ku[kind].push(zu);
  return zu;
}

/** 删除未使用组中满足谓词的（周检查用）；返回被删数。 */
export function shanChuWeiShiYongZu(ku: MingChengZuKu, kind: MingChengKind, buFuHe: (g: MingChengZu) => boolean): number {
  const groups = Array.isArray(ku[kind]) ? ku[kind] : [];
  let n = 0;
  ku[kind] = groups.filter((g) => { if (!(g.used || []).length && !g.builtin && buFuHe(g)) { n++; return false; } return true; });
  return n;
}