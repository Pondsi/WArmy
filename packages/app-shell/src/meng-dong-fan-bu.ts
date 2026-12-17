/**
 * 懵懂总结反哺（方案 D L2：无虚假/无缺失 + 总结时补充/完善/修正）。
 *
 *  - 双速固化（C6，McClelland CLS 1995）：高置信核心慢改（需多证据/阻尼），低置信/新坐标快改。
 *  - 交错重放：更新时混入旧证据，不只用最新（防遗忘）。
 *  - NARS 真值修正：证据合成（revision），置信随证据单调增。
 *  - AGM 最小改动：只改受冲突影响的维，保留其余与接地。
 *  - 提取式接地（C8）：候选事物必须能在聊天原文找到 span，无接地拒绝；完全自主无人工。
 */

import {
  juHeKeXin, zhiXinDu, wuZhi, jieDiYouXiao, mingChengJieDi, tuiLunJieDiYouXiao, jiaTuiLun, jiLuDefeater,
  type ShiWu, type KeXinDu, type JieDi, type QingGanDian, type QuJian, type TuiLun, type ShiWuLaiYuan, type TuiLunJiLu,
} from './meng-dong-shi-jie.js';
import { tiQuWanZheng, MO_REN_TI_QU, ziWoWanShanTiQu, type TiQuPeiZhi, type YangBen, type WanShanJieGuo } from './meng-dong-ti-qu.js';

/* ───────── NARS 真值修正（证据合成） ───────── */
export interface ZhengJu {
  experiencePos?: number; experienceNeg?: number;
  hearsayPos?: number; hearsayNeg?: number;
  inferred?: number;
  inferences?: TuiLunJiLu[];
}
/** revision：独立证据相加（NARS），再自动聚合。置信随总证据单调增。 */
export function xiuZhengKeXin(old: KeXinDu, ev: ZhengJu): KeXinDu {
  let inf = old.inferences || [];
  for (const t of (ev.inferences || [])) inf = jiaTuiLun({ ...old, inferences: inf }, t).inferences;
  const merged: KeXinDu = {
    ...old,
    experiencePos: old.experiencePos + (ev.experiencePos || 0),
    experienceNeg: old.experienceNeg + (ev.experienceNeg || 0),
    hearsayPos: old.hearsayPos + (ev.hearsayPos || 0),
    hearsayNeg: old.hearsayNeg + (ev.hearsayNeg || 0),
    experienceCount: old.experienceCount + (ev.experiencePos || 0) + (ev.experienceNeg || 0),
    hearsayCount: old.hearsayCount + (ev.hearsayPos || 0) + (ev.hearsayNeg || 0),
    inferred: ev.inferred !== undefined ? ev.inferred : old.inferred,
    inferences: inf,
  };
  let out = juHeKeXin(merged);
  /* R508：defeater——旧正信被新反证推翻 ⇒ 留痕（AGM 收缩迹） */
  if (old.experiencePos > old.experienceNeg && (ev.experienceNeg || 0) > (ev.experiencePos || 0)) {
    out = jiLuDefeater(out, 'experience-neg', '新反证推翻旧正信', Date.now());
  }
  return out;
}

/* ───────── 双速固化（C6） ───────── */
const HE_XIN_YU_ZHI = 0.7;   // 高置信核心阈值
const HE_XIN_ZU_NI = 0.3;    // 核心改动阻尼（只采纳 30% 变化）
const HE_XIN_ZUI_SHAO_ZHENG_JU = 2; // 改核心至少需要的证据数

export interface GuHuaJieGuo {
  applied: boolean;
  mode: 'fast' | 'slow' | 'rejected';
  reason: string;
  credibility: KeXinDu;
}
/**
 * 双速：低置信/无知 ⇒ 快改（全采纳）；高置信核心 ⇒ 慢改（阻尼 + 需多证据）。
 * 返回应采用的可信度（调用方据此更新实体）。
 */
export function shuangSuGuHua(old: KeXinDu, ev: ZhengJu): GuHuaJieGuo {
  const c = zhiXinDu(old);
  const evCount = (ev.experiencePos || 0) + (ev.experienceNeg || 0) + (ev.hearsayPos || 0) + (ev.hearsayNeg || 0);
  if (c < HE_XIN_YU_ZHI || wuZhi(old)) {
    return { applied: true, mode: 'fast', reason: `低置信/无知(c=${c.toFixed(2)})，快改`, credibility: xiuZhengKeXin(old, ev) };
  }
  // 高置信核心：需足够证据才改，且阻尼
  if (evCount < HE_XIN_ZUI_SHAO_ZHENG_JU) {
    return { applied: false, mode: 'rejected', reason: `高置信核心(c=${c.toFixed(2)})证据不足(${evCount}<${HE_XIN_ZUI_SHAO_ZHENG_JU})，保护不改`, credibility: old };
  }
  const full = xiuZhengKeXin(old, ev);
  // 阻尼：overall 向新值只移动 HE_XIN_ZU_NI 比例
  const dampened = { ...full, overall: old.overall + (full.overall - old.overall) * HE_XIN_ZU_NI };
  return { applied: true, mode: 'slow', reason: `高置信核心，慢改(阻尼${HE_XIN_ZU_NI})`, credibility: juHeKeXin(dampened) };
}

/* ───────── 交错重放（防遗忘） ───────── */
/** 把旧证据与新证据交错混合（而非只用最新），保留稳定知识。返回交错序列。 */
export function jiaoCuoChongFang<T>(old: T[], incoming: T[]): T[] {
  const out: T[] = [];
  const n = Math.max(old.length, incoming.length);
  for (let i = 0; i < n; i++) {
    if (i < old.length) out.push(old[i]!);
    if (i < incoming.length) out.push(incoming[i]!);
  }
  return out;
}

/* ───────── AGM 最小改动（只改受冲突影响的维） ───────── */
export interface ZuiXiaoPatch {
  affect?: QingGanDian[];
  spatial?: ShiWu['spatial'];
  temporalValid?: QuJian[];
  credibilityEvidence?: ZhengJu;
}
/** 只改 patch 指定的维，保留其余字段与接地；可信度走双速固化。返回新实体（不改原对象）。 */
export function zuiXiaoGaiDong(s: ShiWu, patch: ZuiXiaoPatch, now: number): { entity: ShiWu; mode: string } {
  const next: ShiWu = { ...s, updatedAt: now };
  let mode = 'none';
  if (patch.affect) next.affect = patch.affect;
  if (patch.spatial) next.spatial = patch.spatial;
  if (patch.temporalValid) next.temporal = { ...s.temporal, valid: patch.temporalValid, transaction: now };
  if (patch.credibilityEvidence) {
    const g = shuangSuGuHua(s.credibility, patch.credibilityEvidence);
    next.credibility = g.credibility;
    mode = g.mode;
  }
  // 接地与名称/关系/类型保留（最小改动，不推倒重来）
  return { entity: next, mode };
}

/* ───────── 提取式接地（C8：必须来自聊天原文，完全自主） ───────── */
export interface LiaoTianXiaoXi { msgId: string; text: string; }
export interface HouXuanShiWu {
  name: string;
  type: ShiWu['type'];
  // 候选坐标（可缺位）
  affect?: QingGanDian[];
  spatial?: ShiWu['spatial'];
  temporalValid?: QuJian[];
  evidence?: ZhengJu;
  // R492：推论事物（名字不必字面出现，但须证据span+推理链，严禁凭空）
  origin?: ShiWuLaiYuan;
  inference?: TuiLun;
  sourceSpans?: JieDi[];   // 推论事物的证据来源（原文或其他来源）
}
/**
 * 接地校验：候选事物名必须出现在某条聊天原文中（原文即证据）。
 * 无接地 ⇒ 拒绝（不臆造）。允许指称（如"朋友"）细节缺位。
 * 返回接地后的候选（带 grounding）与被拒列表。
 */
export function tiQuJieDi(messages: LiaoTianXiaoXi[], candidates: HouXuanShiWu[]): {
  grounded: Array<HouXuanShiWu & { grounding: JieDi[] }>;
  rejected: Array<{ name: string; reason: string }>;
} {
  const grounded: Array<HouXuanShiWu & { grounding: JieDi[] }> = [];
  const rejected: Array<{ name: string; reason: string }> = [];
  for (const c of candidates) {
    if (c.origin === 'inferred') {
      // 推论事物：名字不必字面出现，但须真实证据span+非空推理链（严禁凭空）
      const spans = c.sourceSpans || [];
      if (!tuiLunJieDiYouXiao(spans, c.inference)) {
        rejected.push({ name: c.name, reason: 'fabricated（推论无证据span或无推理链，凭空创造，拒绝）' });
        continue;
      }
      grounded.push({ ...c, grounding: spans });
      continue;
    }
    const hits: JieDi[] = [];
    for (const m of messages) {
      if (c.name && m.text.includes(c.name)) hits.push({ msgId: m.msgId, span: m.text });
    }
    if (hits.length === 0) {
      rejected.push({ name: c.name, reason: 'ungrounded（聊天原文未出现该事物，拒绝入库）' });
      continue;
    }
    grounded.push({ ...c, grounding: hits });
  }
  return { grounded, rejected };
}

/**
 * 确定性提取器（R492 完善）：委托三路高精度提取（引号+动词名词短语+定义句主语）。
 * 同输入同输出，无 LLM 无随机。LLM 语义提取可另传 candidates 增强。
 */
export function queDingXingTiQu(messages: LiaoTianXiaoXi[], cfg: TiQuPeiZhi = MO_REN_TI_QU): HouXuanShiWu[] {
  return tiQuWanZheng(cfg, messages).map((name) => ({ name, type: 'object' as const }));
}

/** 总结时自我完善提取器（单调棘轮，严禁越改越差）。样本来自已确认的提取反馈。 */
export function zongJieWanShanTiQu(current: TiQuPeiZhi, samples: YangBen[]): WanShanJieGuo {
  return ziWoWanShanTiQu(current, samples);
}

/* ───────── 总结反哺主流程 ───────── */
export interface FanBuJieGuo {
  added: number;
  updated: number;
  rejected: number;
  protectedCore: number;
  details: string[];
}
/**
 * 总结时反哺：从聊天提取候选 → 接地校验 → 新事物加入 / 旧事物最小改动修正（双速固化）。
 * 完全自主，无人工。返回统计。
 */
export function zongJieFanBu(
  world: { jiaShiWu: (s: ShiWu) => { ok: boolean }; qu: (id: string) => ShiWu | undefined; quanBu: () => ShiWu[]; heBing: (a: string, b: string) => void },
  messages: LiaoTianXiaoXi[],
  candidates: HouXuanShiWu[],
  now: number,
  mkId: (name: string) => string,
  frameId: string,
): FanBuJieGuo {
  const { grounded, rejected } = tiQuJieDi(messages, candidates);
  const res: FanBuJieGuo = { added: 0, updated: 0, rejected: rejected.length, protectedCore: 0, details: [] };
  const byName = new Map(world.quanBu().map((e) => [e.name, e]));
  for (const g of grounded) {
    const existing = byName.get(g.name);
    if (!existing) {
      const id = mkId(g.name);
      const r = world.jiaShiWu({
        id, type: g.type, name: g.name, grounding: g.grounding, frameId,
        origin: g.origin || 'extracted',
        ...(g.inference ? { inference: g.inference } : {}),
        spatial: g.spatial || {},
        temporal: { valid: g.temporalValid || [], transaction: now },
        affect: g.affect || [],
        credibility: juHeKeXin({ ...({ overall: 0.5, experienceCount: 0, hearsayCount: 0, inferred: 0.5, inferences: [], conflict: 0, defeated: [], experiencePos: 0, experienceNeg: 0, hearsayPos: 0, hearsayNeg: 0 }), ...(g.evidence ? { experiencePos: g.evidence.experiencePos || 0, experienceNeg: g.evidence.experienceNeg || 0, hearsayPos: g.evidence.hearsayPos || 0, hearsayNeg: g.evidence.hearsayNeg || 0, experienceCount: (g.evidence.experiencePos || 0) + (g.evidence.experienceNeg || 0), hearsayCount: (g.evidence.hearsayPos || 0) + (g.evidence.hearsayNeg || 0), inferred: g.evidence.inferred ?? 0.5 } : {}), ...(g.origin === 'inferred' ? { inferred: g.evidence?.inferred ?? 0.6 } : {}) }),
        relations: [], negations: [], createdAt: now, updatedAt: now,
      } as ShiWu);
      if (r.ok) { res.added++; res.details.push(`新增 ${g.name}`); }
      else res.rejected++;
    } else {
      const patch: ZuiXiaoPatch = {};
      if (g.affect) patch.affect = g.affect;
      if (g.spatial) patch.spatial = g.spatial;
      if (g.temporalValid) patch.temporalValid = g.temporalValid;
      if (g.evidence) patch.credibilityEvidence = g.evidence;
      const { entity, mode } = zuiXiaoGaiDong(existing, patch, now);
      if (mode === 'rejected') { res.protectedCore++; res.details.push(`保护核心 ${g.name}`); }
      else {
        // 写回（通过 jiaShiWu 覆盖同 id）
        world.jiaShiWu(entity);
        res.updated++; res.details.push(`修正 ${g.name}(${mode})`);
      }
    }
  }
  return res;
}
