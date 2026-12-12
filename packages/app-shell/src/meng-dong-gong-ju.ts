/**
 * 懵懂工具（方案 3 分级门控 + 方案 4 模型自主）。
 *
 * 触发依据（RESEARCH §10）：认知经济性 + 主动推断期望自由能——
 *   只在**期望信息增益 > 检索成本**时搜，而非每轮全搜。
 *   门控信号：关键词命中世界模型 / 相关实体低置信 / 冲突信号。空模型增益≈0 ⇒ 不搜。
 * 冲突裁决：须带证据/理由 + 置信度（主人要求），按证据来源权威（体验>听说>推论）与置信裁决。
 */

import { ShiJieMoXing, zhiXinDu, wuZhi, type ShiWu, type KeXinDu } from './meng-dong-shi-jie.js';

/* ───────── 方案 3：分级门控 ───────── */
export interface MenKongXinHao {
  query: string;
  conflict?: boolean;        // 与其他渠道冲突信号
  lowConfidence?: boolean;   // 相关实体低置信信号
}
export interface MenKongJieGuo {
  search: boolean;
  reason: string;
  gain: number;              // 期望信息增益估计 [0,1]
}
const ZHI_XIN_YU_ZHI = 0.5;  // 低置信阈值
const CHENG_BEN = 0.15;      // 检索成本（增益须超过它）

/** 期望信息增益 ≈ 相关性 × 不确定性。空模型/无命中 ⇒ 增益≈0。 */
export function yingDangSouSuo(xinHao: MenKongXinHao, world: ShiJieMoXing): MenKongJieGuo {
  const hits = world.souSuo(xinHao.query);
  if (hits.length === 0) {
    // 无命中：若模型自主（方案4）仍可搜，但门控默认不搜（增益≈0）
    return { search: false, reason: '世界模型无相关事物，期望增益≈0（不空转）', gain: 0 };
  }
  // 相关性：命中数归一
  const relevance = Math.min(1, hits.length / 3);
  // 不确定性：命中实体平均(1-置信)；无知(置信0)不确定性最高
  const unc = hits.reduce((s, e) => s + (1 - zhiXinDu(e.credibility)), 0) / hits.length;
  let gain = relevance * unc;
  let reason = `命中${hits.length}事物，平均不确定性${unc.toFixed(2)}`;
  if (xinHao.conflict) { gain = Math.max(gain, 0.8); reason += '；有冲突信号（高增益）'; }
  if (xinHao.lowConfidence) { gain = Math.max(gain, 0.6); reason += '；低置信信号'; }
  const search = gain > CHENG_BEN;
  return { search, reason: search ? reason + '；增益>成本，搜' : reason + '；增益≤成本，不搜', gain };
}

/* ───────── 搜索：返回事物及其六维坐标 ───────── */
export interface SouSuoJieGuo {
  id: string; name: string; type: string;
  spatial: ShiWu['spatial']; temporal: ShiWu['temporal'];
  affect: ShiWu['affect']; credibility: KeXinDu;
  confidence: number; grounded: boolean;
}
export function souSuoShiWu(world: ShiJieMoXing, keyword: string): SouSuoJieGuo[] {
  return world.souSuo(keyword).map((s) => ({
    id: s.id, name: s.name, type: s.type,
    spatial: s.spatial, temporal: s.temporal, affect: s.affect, credibility: s.credibility,
    confidence: zhiXinDu(s.credibility), grounded: s.grounding.length > 0,
  }));
}

/* ───────── 冲突裁决（须证据/理由 + 置信） ───────── */
export interface ChongTuShuangFang {
  claim: string;
  credibility: KeXinDu;
  evidence: string;          // 证据/理由（必须非空）
  source: 'experience' | 'hearsay' | 'inference' | 'other';
}
export interface CaiJueJieGuo {
  winner: 'world' | 'other' | 'tie';
  reason: string;
  confidence: number;
  needEvidence: boolean;     // 若双方都无证据 ⇒ 无法裁决
}
const LAI_YUAN_QUAN = { experience: 3, hearsay: 2, inference: 1, other: 1 };

/**
 * 裁决世界模型断言 vs 其他渠道断言。
 * 规则：先比证据来源权威（体验>听说>推论），再比置信度；双方都无证据 ⇒ 不裁决（needEvidence）。
 * 裁决必须给理由（主人要求"判断要有证据或者理由"）。
 */
export function caiJueChongTu(world: ChongTuShuangFang, other: ChongTuShuangFang): CaiJueJieGuo {
  const wEv = !!world.evidence?.trim(), oEv = !!other.evidence?.trim();
  if (!wEv && !oEv) {
    return { winner: 'tie', reason: '双方均无证据/理由，无法裁决（须补证据）', confidence: 0, needEvidence: true };
  }
  const wQ = LAI_YUAN_QUAN[world.source], oQ = LAI_YUAN_QUAN[other.source];
  const wC = zhiXinDu(world.credibility), oC = zhiXinDu(other.credibility);
  // 来源权威差优先；同级比置信
  if (wQ !== oQ) {
    const winner = wQ > oQ ? 'world' : 'other';
    return {
      winner, confidence: Math.max(wC, oC), needEvidence: false,
      reason: `证据来源权威：世界=${world.source}(${wQ}) vs 其他=${other.source}(${oQ})，${winner === 'world' ? '世界' : '其他'}更权威`,
    };
  }
  if (Math.abs(wC - oC) < 0.05) {
    return { winner: 'tie', reason: `来源同级且置信相近（${wC.toFixed(2)} vs ${oC.toFixed(2)}），存疑并列`, confidence: wC, needEvidence: false };
  }
  const winner = wC > oC ? 'world' : 'other';
  return {
    winner, confidence: Math.max(wC, oC), needEvidence: false,
    reason: `来源同级，比置信：世界${wC.toFixed(2)} vs 其他${oC.toFixed(2)}，${winner === 'world' ? '世界' : '其他'}更可信`,
  };
}

/* ───────── 工具规格（供上下文注入） ───────── */
export const MENG_DONG_GONG_JU_SPEC = {
  name: 'mengdong_search',
  description: '在懵懂的六维世界坐标系中搜索关键词，了解相关事物的空间/时间/情感好恶/可信度坐标。当对话涉及已记录的事物、或与其他渠道信息冲突需要核实时调用。返回事物的六维坐标与置信度；冲突时须凭证据/理由裁决。',
  parameters: {
    type: 'object',
    properties: {
      keyword: { type: 'string', description: '要查询的事物关键词（名称/属性/场景）' },
      conflict_claim: { type: 'string', description: '可选：其他渠道的冲突说法（用于裁决）' },
    },
    required: ['keyword'],
  },
} as const;

/** 工具执行：搜索 + （若有冲突说法）裁决。完全自主，无人工。 */
export function zhiXingGongJu(world: ShiJieMoXing, args: { keyword: string; conflict_claim?: string }): {
  hits: SouSuoJieGuo[];
  adjudication?: CaiJueJieGuo;
} {
  const hits = souSuoShiWu(world, args.keyword);
  if (args.conflict_claim && hits.length > 0) {
    const top = hits[0]!;
    const full = world.qu(top.id)!;
    const adjudication = caiJueChongTu(
      { claim: `${top.name}的坐标`, credibility: full.credibility, evidence: full.grounding.map((g) => g.span).join('；'), source: 'experience' },
      { claim: args.conflict_claim, credibility: { ...full.credibility, experienceCount: 0, hearsayCount: 1, hearsayPos: 0, hearsayNeg: 1 }, evidence: args.conflict_claim, source: 'other' },
    );
    return { hits, adjudication };
  }
  return { hits };
}
