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

export interface MengDongPeiZhi {
  enabled?: boolean;
  world?: { entities: ShiWu[]; frames: CanKaoJia[] };
  /** 旧版手动事物（R469 schema），迁移用 */
  things?: Array<Record<string, unknown>>;
  /** R492：提取器配置（自我完善单调棘轮） */
  tiQu?: TiQuPeiZhi;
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

/** 从配置读世界模型（新 schema 优先；否则迁移旧 things）。 */
export function duShiJie(m: MengDongPeiZhi | undefined, now: number, selfId = 'niuma'): ShiJieMoXing {
  if (m?.world && Array.isArray(m.world.entities)) {
    return new ShiJieMoXing({ load: () => m.world!, now: () => now }, selfId);
  }
  const frame: CanKaoJia = { id: 'frame-0', version: 0, originAt: now, originSelf: selfId, delta: [0, 0, 0] };
  const entities = qianYiJiuShiWu(m?.things || [], 'frame-0', now);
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

/** 工具执行：搜索（+冲突裁决），返回给模型的文字。 */
export function mengDongZhiXing(m: MengDongPeiZhi | undefined, args: { keyword?: string; conflict_claim?: string }, now: number): string {
  if (!m?.enabled) return '[mengdong_search] 懵懂未启用。';
  const w = duShiJie(m, now);
  const keyword = String(args.keyword || '');
  const men = yingDangSouSuo({ query: keyword, conflict: !!args.conflict_claim }, w);
  const r = zhiXingGongJu(w, { keyword, conflict_claim: args.conflict_claim });
  if (!r.hits.length) return `[mengdong_search] 世界模型中无「${keyword}」相关事物（门控：${men.reason}）。可如实回答不知道，或在总结时从原文补充。`;
  const lines = r.hits.map((h) => {
    const qg = h.affect.map((p) => `${p.attr}@${p.scene}:好恶${p.valence}/强度${p.arousal}`).join('、') || '无';
    return `- ${h.name}（${h.type}）：情感[${qg}] 可信度overall=${h.credibility.overall.toFixed(2)} 置信=${h.confidence.toFixed(2)} 体验${h.credibility.experienceCount}/听说${h.credibility.hearsayCount} 接地${h.grounded ? '有' : '无'}`;
  });
  let out = `[mengdong_search] 命中 ${r.hits.length} 事物（门控：${men.reason}）：\n${lines.join('\n')}`;
  if (r.adjudication) out += `\n冲突裁决：${r.adjudication.winner}（${r.adjudication.reason}）`;
  /* L3 联想：嵌入相似召回（超越字面匹配的多跳关联）。 */
  const lx = mengDongLianXiang(m, keyword, now);
  if (lx.length) out += `\n联想关联（图嵌入）：${lx.map((x) => `${x.name}(${x.score.toFixed(2)})`).join('、')}`;
  return out;
}

/** L3 联想召回：从世界关系训练 TransE，返回与关键词命中事物嵌入最相关的其他事物。 */
export function mengDongLianXiang(m: MengDongPeiZhi | undefined, keyword: string, now: number, k = 5): Array<{ name: string; score: number }> {
  if (!m?.enabled) return [];
  const w = duShiJie(m, now);
  const all = w.quanBu();
  const hits = w.souSuo(keyword);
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

/** 上下文注入文本（新 schema + 懵懂工具说明）。 */
export function mengDongZhuRuWen(m: MengDongPeiZhi | undefined, now: number): string {
  if (!m?.enabled) return '';
  const w = duShiJie(m, now);
  const all = w.quanBu();
  const hang = all.slice(0, 24).map((s) => {
    const qg = s.affect.map((p) => `${p.attr}@${p.scene}:好恶${p.valence}/强度${p.arousal}`).join('、') || '无';
    const kj = kongJianXingTai(s.spatial).join('+') || '缺位';
    const sj = s.temporal.valid.length ? s.temporal.valid.map((q) => `${q[0] ?? '?'}→${q[1] ?? '?'}`).join(',') : '缺位';
    return `- ${s.name}（${s.type}）：空间[${kj}] 时间[${sj}] 情感[${qg}] 可信度overall=${s.credibility.overall.toFixed(2)}/置信${zhiXinDu(s.credibility).toFixed(2)}（体验${s.credibility.experienceCount}/听说${s.credibility.hearsayCount}/推论${tuiLunCiShu(s.credibility)}次@${s.credibility.inferred.toFixed(2)}）`;
  }).join('\n');
  const cov = w.fuGaiTongJi();
  return '【懵懂 · 六维世界坐标】原点＝你第一次建立事物坐标时自身的坐标；所有坐标是相对刻度（比较关系），非现实绝对值。'
    + '六维：长/宽/高（空间区间，可缺位）、时间（双时态：存在段+记录时间）、情感好恶（属性×场景→{好恶度连续,强度}，好恶度越正越喜欢、越负越讨厌，强度是激活度，二者正交，可同时喜欢与讨厌）、可信度四元组{整体可能性,体验次数,听说次数,推论后可能性}（整体可能性按体验>听说>推论自动聚合）。'
    + '坐标可缺位但格式统一；能填先填，总结时修正。所有事物必须来自聊天原文（原文即证据），不臆造。\n'
    + `已记录 ${all.length} 事物（平均覆盖度 ${(cov.avg * 100).toFixed(0)}%）：\n${hang || '（还没有记录任何事物）'}\n`
    + '【懵懂工具】你可以调用 mengdong_search(keyword) 在坐标系中搜索事物了解其坐标；与其他渠道冲突时传 conflict_claim，按证据/置信裁决（须给理由）。对话出现新事物或坐标变化时，在总结里从原文补充/修正它们。\n';
}

/** 总结反哺：从聊天原文提取候选 → 接地 → 新增/修正（双速固化）→ 返回新配置 world。 */
export function mengDongFanBu(m: MengDongPeiZhi | undefined, messages: LiaoTianXiaoXi[], now: number, candidates?: HouXuanShiWu[]): {
  world: { entities: ShiWu[]; frames: CanKaoJia[] };
  stat: { added: number; updated: number; rejected: number; protectedCore: number };
} {
  const w = duShiJie(m, now);
  const frameId = w.dangQianCanKaoJia().id;
  const cands = candidates || queDingXingTiQu(messages, m?.tiQu || MO_REN_TI_QU);
  const stat = zongJieFanBu(w, messages, cands, now, (n) => 'md-' + Buffer.from(n).toString('hex').slice(0, 12), frameId);
  return { world: daoChuShiJie(w), stat };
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
