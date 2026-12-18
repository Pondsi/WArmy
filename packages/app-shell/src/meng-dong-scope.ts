/**
 * meng-dong-scope —— R525 统一作用域 + 有界注入 + 老化热冷 + 单调自改进（纯函数，可无头断言）。
 *
 * 三层语义（知识库=懵懂统一，用户定稿 R524）：
 *  · session  = 对外公开，所有会话可看；
 *  · internal = 内部，仅我的牛马 + 项目；
 *  · private  = 私密，仅我的牛马 + 该原文来源会话（来源天然知道、也应知道）。
 * 第四列 KB 卡勾选 = 本会话可见层 override（可放宽/收窄，只影响本会话）；有 override 时以它为准。
 * 新事物无默认层：走知识库敏感度分层 panDingCeng；所有事物必须有明确层。
 * 有界注入：scope 过滤 → 相关 top-k → 紧凑索引卡 + 字符预算 → 增量 → 按需 retrieve；老化 TTL + 热冷分离。
 * 自改进：总结时评估，Pareto 单调正向（分数升且召回/字符不退化才采纳），否则保持。
 */
import { panDingCeng } from './zhi-shi-fen-ceng.js';
import type { ShiWu, ShiWuScope } from './meng-dong-shi-jie.js';

export type Ceng = 'session' | 'internal' | 'private';
export interface ViewerCtx {
  sessionId: string;
  kind: 'my' | 'project' | 'group' | 'contact';
  /** 本会话勾选 override（有则取代类型默认，可放宽/收窄） */
  override?: Ceng[];
}

/** 类型默认可见层 */
export function moRenCeng(ctx: ViewerCtx): Ceng[] {
  if (ctx.kind === 'my') return ['session', 'internal', 'private'];
  if (ctx.kind === 'project') return ['session', 'internal'];
  return ['session'];
}
/** 本会话实际可见层 = override ?? 类型默认 */
export function keJianCeng(ctx: ViewerCtx): Ceng[] {
  return Array.isArray(ctx.override) && ctx.override.length ? ctx.override : moRenCeng(ctx);
}
/** 事物对当前会话是否可见 */
export function shiWuKeJian(s: ShiWu, ctx: ViewerCtx): boolean {
  const sc = s.scope;
  if (!sc) return false; // 无明确层 ⇒ 不可见（必须先分层）
  const ceng = keJianCeng(ctx);
  if (sc.layer === 'private') {
    // 有 override：用户显式授予/收回整层；无 override：默认我的牛马 + 原文来源会话
    if (ctx.override) return ceng.includes('private');
    return ctx.kind === 'my' || String(sc.sourceSessionId || '') === String(ctx.sessionId || '');
  }
  return ceng.includes(sc.layer);
}
/** 关系可见 = 两端事物都可见（关系 scope 继承更严端，另需自身层在可见集） */
export function guanXiKeJian(rel: { scope?: ShiWuScope }, from: ShiWu | undefined, to: ShiWu | undefined, ctx: ViewerCtx): boolean {
  if (!from || !to) return false;
  if (!shiWuKeJian(from, ctx) || !shiWuKeJian(to, ctx)) return false;
  if (rel.scope && !shiWuKeJian({ scope: rel.scope } as ShiWu, ctx)) return false;
  return true;
}
/** 分层：无默认层，走知识库敏感度流程；写清来源会话 */
export function fenCengShiWu(neiRong: string, sourceSessionId: string, projectIds?: string[]): ShiWuScope {
  return { layer: panDingCeng(neiRong), sourceSessionId, ...(projectIds ? { projectIds } : {}) };
}
/** 迁移/兜底：缺 scope 的旧事物按敏感度补明确层（来源标 legacy） */
export function queBaoScope(s: ShiWu, sourceSessionId = 'legacy'): ShiWu {
  if (s.scope) return s;
  const wen = [s.name, ...(s.grounding || []).map((g) => g.span)].join(' ');
  return { ...s, scope: fenCengShiWu(wen, sourceSessionId) };
}
/** 关系 scope 继承两端更严层 + owner */
export function guanXiScope(from: ShiWu, to: ShiWu, sourceSessionId: string): ShiWuScope {
  const shen = (c?: Ceng) => (c === 'private' ? 3 : c === 'internal' ? 2 : 1);
  const a = from.scope?.layer || 'session';
  const b = to.scope?.layer || 'session';
  const layer = (shen(a) >= shen(b) ? a : b) as Ceng;
  return { layer, sourceSessionId };
}

/* ───────── 有界注入 ───────── */
export interface ZhuRuCanShu {
  k: number;                 // 条数上限
  charBudget: number;        // 字符预算
  weights: { rel: number; rec: number; use: number; cred: number };
  ttlDays: number;           // 低置信老化天数
  hotCap: number;            // 热集合上限
}
export const MO_REN_ZHU_RU: ZhuRuCanShu = {
  k: 12, charBudget: 1600,
  weights: { rel: 0.5, rec: 0.2, use: 0.2, cred: 0.1 },
  ttlDays: 90, hotCap: 200,
};
const DAY = 86400000;
const tokens = (q: string): string[] => {
  const s = String(q || '').toLowerCase();
  const ascii = s.match(/[a-z0-9_]+/g) || [];
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []);
  const big: string[] = [];
  for (let i = 0; i + 1 < cjk.length; i++) big.push(cjk[i]! + cjk[i + 1]!);
  return [...ascii, ...cjk, ...big];
};
/** 相关度：查询 token 命中 名字/接地/关系 的比例 */
export function xiangGuanDu(s: ShiWu, query: string): number {
  const tk = tokens(query);
  if (!tk.length) return 0;
  const hay = [s.name, ...(s.grounding || []).map((g) => g.span), ...(s.relations || []).map((r) => r.kind)].join(' ').toLowerCase();
  let hit = 0;
  for (const t of tk) if (hay.includes(t)) hit++;
  return hit / tk.length;
}
/** 综合打分：相关>新近>使用>可信 */
export function daFen(s: ShiWu, query: string, now: number, usage: Record<string, number>, w: ZhuRuCanShu['weights']): number {
  const rel = xiangGuanDu(s, query);
  const rec = Math.exp(-Math.max(0, now - (s.updatedAt || now)) / (30 * DAY));
  const use = Math.min(1, (usage[s.id] || 0) / 5);
  const cred = s.credibility?.overall ?? 0.5;
  return w.rel * rel + w.rec * rec + w.use * use + w.cred * cred;
}
/** 老化 + 热冷分离：低置信且超 TTL 未用 → 冷；热集合封顶 hotCap（按新近+使用留最热） */
export function laoHuaFenQu(all: ShiWu[], p: ZhuRuCanShu, now: number, usage: Record<string, number>): { hot: ShiWu[]; cold: ShiWu[] } {
  const hot: ShiWu[] = [];
  const cold: ShiWu[] = [];
  for (const s of all) {
    const lowConf = (s.credibility?.overall ?? 0.5) < 0.7;
    const stale = (now - (s.updatedAt || now)) > p.ttlDays * DAY && (usage[s.id] || 0) === 0;
    if (lowConf && stale) cold.push(s); else hot.push(s);
  }
  hot.sort((a, b) => ((b.updatedAt || 0) + (usage[b.id] || 0) * DAY) - ((a.updatedAt || 0) + (usage[a.id] || 0) * DAY));
  if (hot.length > p.hotCap) { cold.push(...hot.slice(p.hotCap)); hot.length = p.hotCap; }
  return { hot, cold };
}
/** 紧凑索引卡（全文靠 mengdong_search/retrieve 按需取） */
export function jinCouKa(s: ShiWu): string {
  const kj = s.spatial && (s.spatial.chang || s.spatial.kuan || s.spatial.gao) ? '有空间' : '';
  const qg = s.affect && s.affect.length ? `好恶${(s.affect[0]!.valence ?? 0).toFixed(1)}` : '';
  const lay = s.scope?.layer || '?';
  return `- ${s.name}(${s.type})[${lay}]${kj ? ' ' + kj : ''}${qg ? ' ' + qg : ''} 可信${(s.credibility?.overall ?? 0).toFixed(2)}`;
}
export interface ZhuRuJieGuo { text: string; ids: string[]; chars: number; dropped: number; }
/**
 * 有界注入：scope 过滤 → 热集合 → 打分 top-k → 增量(跳过已注入且未变且非强相关) → 紧凑卡 + 字符预算。
 * lastInjected: id → updatedAt（上轮注入快照）。
 */
export function youJieZhuRu(all: ShiWu[], ctx: ViewerCtx, p: ZhuRuCanShu, opts: { query?: string; now?: number; usage?: Record<string, number>; lastInjected?: Record<string, number> } = {}): ZhuRuJieGuo {
  const now = opts.now ?? Date.now();
  const usage = opts.usage || {};
  const last = opts.lastInjected || {};
  const query = opts.query || '';
  const visible = all.filter((s) => shiWuKeJian(s, ctx));
  const { hot } = laoHuaFenQu(visible, p, now, usage);
  const scored = hot.map((s) => ({ s, score: daFen(s, query, now, usage, p.weights) })).sort((a, b) => b.score - a.score);
  const top = scored.slice(0, p.k);
  const kept: ShiWu[] = [];
  let dropped = 0;
  for (const { s, score } of top) {
    const unchanged = last[s.id] !== undefined && last[s.id] === (s.updatedAt || 0);
    const strongRel = xiangGuanDu(s, query) > 0.5;
    if (unchanged && !strongRel) { dropped++; continue; } // 增量：已注入且未变且非强相关 ⇒ 不重复
    kept.push(s);
  }
  let chars = 0;
  const lines: string[] = [];
  const ids: string[] = [];
  for (const s of kept) {
    const ka = jinCouKa(s);
    if (chars + ka.length + 1 > p.charBudget) { dropped++; continue; }
    lines.push(ka); ids.push(s.id); chars += ka.length + 1;
  }
  return { text: lines.join('\n'), ids, chars, dropped };
}

/* ───────── 单调正向自改进（总结时） ───────── */
export interface ZhuRuPingGu { score: number; recall: number; chars: number; }
/**
 * 只接受 Pareto 改进：score 严格升 且 recall 不降 且 chars 不超。否则保持 base（严禁越改越差）。
 * pingGu(params) 由调用方用真实回放/评估提供。
 */
export function zhuRuZiWoYouHua(base: ZhuRuCanShu, pingGu: (p: ZhuRuCanShu) => ZhuRuPingGu, houXuan: ZhuRuCanShu[]): { changed: boolean; auto: boolean; next: ZhuRuCanShu; why: string[] } {
  const b = pingGu(base);
  const why: string[] = [];
  let best = base; let bestScore = b.score; let changed = false;
  for (const c of houXuan) {
    const r = pingGu(c);
    const better = r.score > bestScore + 1e-9 && r.recall >= b.recall - 1e-9 && r.chars <= b.chars + 1e-9;
    if (better) { best = c; bestScore = r.score; changed = true; why.push(`候选 score=${r.score.toFixed(3)} recall=${r.recall.toFixed(2)} chars=${r.chars} 优于基线 ⇒ 采纳`); }
    else why.push(`候选 score=${r.score.toFixed(3)} recall=${r.recall.toFixed(2)} chars=${r.chars} 非 Pareto 改进 ⇒ 保持`);
  }
  return { changed, auto: changed, next: best, why };
}
/** 有界候选（围绕基线小幅扰动，供自改进评估） */
export function zhuRuHouXuan(base: ZhuRuCanShu): ZhuRuCanShu[] {
  return [
    { ...base, k: Math.max(4, base.k - 4) },
    { ...base, k: Math.min(24, base.k + 4) },
    { ...base, charBudget: Math.max(600, base.charBudget - 400) },
    { ...base, charBudget: Math.min(2400, base.charBudget + 400) },
    { ...base, weights: { ...base.weights, rel: Math.min(0.8, base.weights.rel + 0.1) } },
  ];
}