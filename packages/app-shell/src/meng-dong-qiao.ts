/**
 * 懵懂桥接（主进程侧）：把世界模型接到 settings.mengDong、上下文注入、工具分发、总结反哺。
 * 纯逻辑 + 注入回调，不直接碰 Electron API，便于测试。
 */

import {
  ShiJieMoXing, xinShiWu, juHeKeXin, kongKeXin, zhiXinDu, fuGaiDu, kongJianXingTai, tuiLunCiShu,
  type ShiWu, type CanKaoJia, type ShiWuLeiXing, type QuJian,
} from './meng-dong-shi-jie.js';
import { MENG_DONG_GONG_JU_SPEC, zhiXingGongJu, yingDangSouSuo } from './meng-dong-gong-ju.js';
import { zongJieFanBu, queDingXingTiQu, zongJieWanShanTiQu, type LiaoTianXiaoXi, type HouXuanShiWu } from './meng-dong-fan-bu.js';
import { TuQianRu, gouJianSanYuanZu } from './meng-dong-lian-xiang.js';
import { MO_REN_TI_QU, type TiQuPeiZhi, type YangBen } from './meng-dong-ti-qu.js';
import {
  MO_REN_ZHU_RU, youJieZhuRu, shiWuKeJian, guanXiKeJian, queBaoScope, fenCengShiWu, guanXiScope,
  zhuRuZiWoYouHua, zhuRuHouXuan, xiangGuanDu, type ZhuRuCanShu, type ViewerCtx, type Ceng,
} from './meng-dong-scope.js';

export interface MengDongPeiZhi {
  enabled?: boolean;
  world?: { entities: ShiWu[]; frames: CanKaoJia[] };
  /** 旧版手动事物（R469 schema），迁移用 */
  things?: Array<Record<string, unknown>>;
  /** R492：提取器配置（自我完善单调棘轮） */
  tiQu?: TiQuPeiZhi;
  /** R525：有界注入参数（默认 MO_REN_ZHU_RU，总结时单调自改进） */
  zhuRu?: ZhuRuCanShu;
  /** R525：上轮注入快照 id→updatedAt（增量用） */
  zhuRuLast?: Record<string, number>;
  /** R525：事物使用计数（打分/老化用） */
  usage?: Record<string, number>;
}

/** 旧坐标段 ['0P','3P'] → 数值区间；解析不出则缺位。 */
function jiuDuan(v: unknown): QuJian {
  if (!Array.isArray(v)) return [null, null];
  const num = (x: unknown): number | null => {
    const m = String(x ?? '').match(/-?\d+(\.\d+)?/);
    return m ? Number(m[0]) : null;
  };
  return [num(v[0]), num(v[1])];
}

/** 旧手动事物迁移为新实体（legacy 接地标记，保留用户数据；新事物须聊天原文接地）。 */
function qianYiJiuShiWu(things: Array<Record<string, unknown>>, frameId: string, now: number): ShiWu[] {
  return things.map((t, i) => {
    const name = String(t.name || '未命名');
    const chang = jiuDuan(t.chang), kuan = jiuDuan(t.kuan), gao = jiuDuan(t.gao);
    const hasSpatial = [chang, kuan, gao].some((q) => q[0] !== null || q[1] !== null);
    const qg = Array.isArray(t.qingGan) ? (t.qingGan as Array<Record<string, unknown>>) : [];
    return xinShiWu({
      id: String(t.id || 'legacy-' + i), type: 'object', name,
      grounding: [{ msgId: 'legacy-manual', span: name }],
      frameId, now,
      spatial: hasSpatial ? { chang, kuan, gao } : {},
      temporal: { valid: [jiuDuan(t.shiJian)].filter((q) => q[0] !== null || q[1] !== null), transaction: now },
      affect: qg.map((p) => ({
        attr: String(p.attr || ''), scene: String(p.scene || ''),
        valence: String(p.value || '').includes('讨厌') ? -0.5 : (String(p.value || '').includes('喜欢') ? 0.5 : 0),
        arousal: 0.5,
      })),
      credibility: juHeKeXin({ ...kongKeXin(), inferred: Number(t.keXin) || 0.5 }),
    });
  });
}

/** 从配置读世界模型（新 schema 优先；否则迁移旧 things）。R525：缺 scope 的旧事物补明确层。 */
export function duShiJie(m: MengDongPeiZhi | undefined, now: number, selfId = 'niuma'): ShiJieMoXing {
  if (m?.world && Array.isArray(m.world.entities)) {
    const entities = m.world.entities.map((e) => queBaoScope(e));
    return new ShiJieMoXing({ load: () => ({ entities, frames: m.world!.frames }), now: () => now }, selfId);
  }
  const frame: CanKaoJia = { id: 'frame-0', version: 0, originAt: now, originSelf: selfId, delta: [0, 0, 0] };
  const entities = qianYiJiuShiWu(m?.things || [], 'frame-0', now).map((e) => queBaoScope(e));
  return new ShiJieMoXing({ load: () => ({ entities, frames: [frame] }), now: () => now }, selfId);
}

/** 导出世界数据（供落盘 settings.mengDong.world）。 */
export function daoChuShiJie(w: ShiJieMoXing): { entities: ShiWu[]; frames: CanKaoJia[] } {
  return { entities: w.quanBu(), frames: [w.dangQianCanKaoJia()] };
}

/** 工具规格（启用时才挂）。 */
export function mengDongGongJuGuiGe(m: MengDongPeiZhi | undefined): Array<typeof MENG_DONG_GONG_JU_SPEC> {
  return m?.enabled ? [MENG_DONG_GONG_JU_SPEC] : [];
}

/** 工具执行：搜索（+冲突裁决），返回给模型的文字。R525：按会话 scope 过滤（越权不返回）。 */
export function mengDongZhiXing(m: MengDongPeiZhi | undefined, args: { keyword?: string; conflict_claim?: string }, now: number, ctx?: ViewerCtx, onUse?: (ids: string[]) => void): string {
  if (!m?.enabled) return '[mengdong_search] 懵懂未启用。';
  const v: ViewerCtx = ctx || { sessionId: '', kind: 'my' };
  const w = duShiJie(m, now);
  const keyword = String(args.keyword || '');
  const men = yingDangSouSuo({ query: keyword, conflict: !!args.conflict_claim }, w);
  const r = zhiXingGongJu(w, { keyword, conflict_claim: args.conflict_claim });
  const hits = r.hits.filter((h) => {
    const e = w.quanBu().find((x) => x.id === h.id || x.name === h.name);
    return e ? shiWuKeJian(e, v) : false;
  });
  if (!hits.length) return `[mengdong_search] 世界模型中无「${keyword}」相关事物（门控：${men.reason}；或越权不可见）。可如实回答不知道，或在总结时从原文补充。`;
  /* R526：检索即访问——记使用计数（访问重置衰减/打分频率因子）。 */
  try { onUse?.(hits.map((h) => h.id)); } catch { /* noop */ }
  const lines = hits.map((h) => {
    const qg = h.affect.map((p) => `${p.attr}@${p.scene}:好恶${p.valence}/强度${p.arousal}`).join('、') || '无';
    const e = w.quanBu().find((x) => x.id === h.id || x.name === h.name);
    return `- ${h.name}（${h.type}）：情感[${qg}] 可信度overall=${h.credibility.overall.toFixed(2)} 置信=${h.confidence.toFixed(2)} 体验${h.credibility.experienceCount}/听说${h.credibility.hearsayCount} 接地${h.grounded ? '有' : '无'} 层[${e?.scope?.layer || '?'}]`;
  });
  let out = `[mengdong_search] 命中 ${hits.length} 事物（门控：${men.reason}）：\n${lines.join('\n')}`;
  if (r.adjudication) out += `\n冲突裁决：${r.adjudication.winner}（${r.adjudication.reason}）`;
  /* L3 联想：嵌入相似召回（超越字面匹配的多跳关联）。R525：同样按 scope 过滤。 */
  const lx = mengDongLianXiang(m, keyword, now, 5, v);
  if (lx.length) out += `\n联想关联（图嵌入）：${lx.map((x) => `${x.name}(${x.score.toFixed(2)})`).join('、')}`;
  return out;
}

/** L3 联想召回：从世界关系训练 TransE，返回与关键词命中事物嵌入最相关的其他事物。R525：scope 过滤。 */
export function mengDongLianXiang(m: MengDongPeiZhi | undefined, keyword: string, now: number, k = 5, ctx?: ViewerCtx): Array<{ name: string; score: number }> {
  if (!m?.enabled) return [];
  const v: ViewerCtx = ctx || { sessionId: '', kind: 'my' };
  const w = duShiJie(m, now);
  const all = w.quanBu().filter((e) => shiWuKeJian(e, v));
  const hits = w.souSuo(keyword).filter((e) => shiWuKeJian(e, v));
  if (!hits.length || all.length < 2) return [];
  const idToName = new Map(all.map((e) => [e.id, e.name]));
  const triples = gouJianSanYuanZu(all, idToName);
  if (!triples.length) return [];
  const model = new TuQianRu(triples, { seed: 42, epochs: 80 });
  model.train();
  const seen = new Set(hits.map((h) => h.name));
  const agg = new Map<string, number>();
  for (const h of hits) {
    for (const s of model.similar(h.name, k)) {
      if (seen.has(s.id)) continue;
      agg.set(s.id, Math.max(agg.get(s.id) ?? -1, s.score));
    }
  }
  return [...agg.entries()].map(([name, score]) => ({ name, score })).sort((a, b) => b.score - a.score).slice(0, k);
}

/** R525：有界注入结果（全文字符串 + 本轮注入 ids + 字符数），供调用方更新增量快照。 */
export function mengDongZhuRu(m: MengDongPeiZhi | undefined, now: number, ctx?: ViewerCtx, query?: string): { text: string; ids: string[]; chars: number } {
  if (!m?.enabled) return { text: '', ids: [], chars: 0 };
  const v: ViewerCtx = ctx || { sessionId: '', kind: 'my' };
  const w = duShiJie(m, now);
  const all = w.quanBu();
  const p = m.zhuRu || MO_REN_ZHU_RU;
  const zr = youJieZhuRu(all, v, p, { query: query || '', now, usage: m.usage || {}, lastInjected: m.zhuRuLast || {} });
  const keJian = all.filter((s) => shiWuKeJian(s, v)).length;
  const cov = w.fuGaiTongJi();
  const text = '【懵懂 · 六维世界坐标（有界注入）】原点＝你第一次建立事物坐标时自身的坐标；所有坐标是相对刻度（比较关系），非现实绝对值。'
    + '六维：长/宽/高（空间区间，可缺位）、时间（双时态）、情感好恶（好恶度越正越喜欢、越负越讨厌；强度是激活度，二者正交）、可信度四元组{整体可能性,体验次数,听说次数,推论后可能性}、来源、关系。'
    + '坐标可缺位但格式统一；所有事物必须来自聊天原文（原文即证据），不臆造。'
    + `本会话可见 ${keJian}/${all.length} 事物（平均覆盖度 ${(cov.avg * 100).toFixed(0)}%）；开场注入 ${zr.ids.length} 条索引卡（${zr.chars} 字/预算 ${p.charBudget}）：\n`
    + (zr.text || '（本会话暂无可见事物）') + '\n'
    + '【懵懂工具】索引卡只是摘要；完整六维坐标/关系用 mengdong_search(keyword) 按需取；冲突传 conflict_claim 按证据/置信裁决。新事物/坐标变化在总结里从原文补充（自动分层+记来源会话）。\n';
  return { text, ids: zr.ids, chars: zr.chars };
}
/** 上下文注入文本（兼容旧调用）。 */
export function mengDongZhuRuWen(m: MengDongPeiZhi | undefined, now: number, ctx?: ViewerCtx, query?: string): string {
  return mengDongZhuRu(m, now, ctx, query).text;
}

/** 总结反哺：从聊天原文提取候选 → 接地 → 新增/修正（双速固化）→ 返回新配置 world。R525：新事物/关系按敏感度分层+记来源会话（无默认层）。 */
export function mengDongFanBu(m: MengDongPeiZhi | undefined, messages: LiaoTianXiaoXi[], now: number, candidates?: HouXuanShiWu[], ctx?: ViewerCtx): {
  world: { entities: ShiWu[]; frames: CanKaoJia[] };
  stat: { added: number; updated: number; rejected: number; protectedCore: number };
} {
  const v: ViewerCtx = ctx || { sessionId: 'legacy', kind: 'my' };
  const w = duShiJie(m, now);
  const frameId = w.dangQianCanKaoJia().id;
  const cands = candidates || queDingXingTiQu(messages, m?.tiQu || MO_REN_TI_QU);
  const stat = zongJieFanBu(w, messages, cands, now, (n) => 'md-' + Buffer.from(n).toString('hex').slice(0, 12), frameId);
  const dao = daoChuShiJie(w);
  /* R525：确保每个事物/关系都有明确层 + 来源会话（新事物走敏感度分层，不設默认层）。 */
  const byId = new Map(dao.entities.map((e) => [e.id, e]));
  dao.entities = dao.entities.map((e) => {
    let out = e.scope ? e : queBaoScope(e, v.sessionId);
    if (!e.scope) out = { ...out, scope: fenCengShiWu([e.name, ...(e.grounding || []).map((g) => g.span)].join(' '), v.sessionId) };
    out = { ...out, relations: (out.relations || []).map((r) => (r.scope ? r : { ...r, scope: guanXiScope(out, byId.get(r.to) || out, v.sessionId) })) };
    return out;
  });
  return { world: dao, stat };
}

/**
 * R525：总结时有界注入参数单调正向自改进。
 * 评估=真实回放：以世界事物名为探针查询，recall=探针命中注入 ids 比例，chars=注入字符；score=recall-0.2*(chars/预算)。
 * 只接受 Pareto 改进（score 升且 recall/chars 不退化），否则保持基线。
 */
export function mengDongZhuRuZiWoYouHua(m: MengDongPeiZhi | undefined, now: number, ctx?: ViewerCtx): {
  zhuRu: ZhuRuCanShu; changed: boolean; why: string[]; before: { score: number; recall: number; chars: number };
} {
  const v: ViewerCtx = ctx || { sessionId: '', kind: 'my' };
  const base = m?.zhuRu || MO_REN_ZHU_RU;
  const w = duShiJie(m, now);
  const all = w.quanBu();
  const probes = all.slice(0, 12).map((e) => e.name);
  const pingGu = (p: ZhuRuCanShu) => {
    let hit = 0; let chars = 0;
    for (const q of probes) {
      const r = youJieZhuRu(all, v, p, { query: q, now, usage: m?.usage || {} });
      if (r.ids.some((id) => { const e = all.find((x) => x.id === id); return e && e.name === q; })) hit++;
      chars = Math.max(chars, r.chars);
    }
    const recall = probes.length ? hit / probes.length : 1;
    return { score: recall - 0.2 * (chars / Math.max(1, p.charBudget)), recall, chars };
  };
  const b = pingGu(base);
  const r = zhuRuZiWoYouHua(base, pingGu, zhuRuHouXuan(base));
  return { zhuRu: r.next, changed: r.changed, why: r.why, before: b };
}

/**
 * R492：总结时自我完善提取器（单调棘轮，严禁越改越差）。
 * 基准样本来自世界已接地事物（原文span→事物名），完全自主无人工。
 * 只接受 F1 严格提升的变更，返回新提取器配置与评估。
 */
export function mengDongWanShanTiQu(m: MengDongPeiZhi | undefined, now: number): {
  tiQu: TiQuPeiZhi; improved: boolean; before: { f1: number }; after: { f1: number }; accepted: string[]; rejected: number;
} {
  const current = m?.tiQu || MO_REN_TI_QU;
  const w = duShiJie(m, now);
  const samples: YangBen[] = [];
  for (const e of w.quanBu()) {
    if (e.origin === 'inferred') continue; // 推论事物名字不在原文，不当提取基准
    const g = e.grounding[0];
    if (g && g.span && e.name && g.span.includes(e.name)) samples.push({ text: g.span, expected: [e.name] });
  }
  const r = zongJieWanShanTiQu(current, samples);
  return { tiQu: r.config, improved: r.improved, before: { f1: r.before.f1 }, after: { f1: r.after.f1 }, accepted: r.accepted, rejected: r.rejected };
}
