/**
 * R515 ANN 参数总结时单调正向自我改进。
 *
 * 边界与项目其他总结自改进一致（提取器 F1 单调棘轮 / 软门禁 jieShouJinHua）：
 *  · 证据驱动：必须用真实回放评估（recall@k 对暴力 ground-truth + 平均距离计算数），不靠模型自述。
 *  · 单调不退化：自动采纳仅当 Pareto 改进（recall 不降 且 成本不升，且至少一项严格变好）。
 *  · 有风险（召回/成本权衡）→ needApprove，交批准流，不自动。
 *  · 无正向改进 → 保持原参数。版本/留痕由调用方记录。
 */
import type { AnnIndex } from './ann.js';

export interface AnnCanShu {
  efSearch: number;
  M: number;
  efConstruction: number;
  maxCosines: number;
  jlDim: number;
  pqM: number;
  threshold: number;
}
export interface AnnPingGuJieGuo {
  recall: number;      // 平均 recall@k（对暴力 ground-truth）
  avgCosines: number;  // 平均距离计算数（成本）
  n: number;           // 评估查询数
  score: number;       // 综合分（recall 主、成本次）
}
export function annFen(recall: number, avgCosines: number): number {
  // recall 主导；成本以极小权重惩罚（避免为省成本牺牲召回）
  return Math.round((recall - avgCosines * 1e-6) * 1e6) / 1e6;
}

/** 回放评估：对每个查询用 ANN 取 top-k，与暴力 ground-truth 比 recall，统计平均距离计算数 */
export function annPingGu(
  index: AnnIndex,
  samples: Array<{ qvec: Float32Array; truth: number[] }>,
  k: number,
  efSearch?: number,
): AnnPingGuJieGuo {
  if (!samples.length) return { recall: 1, avgCosines: 0, n: 0, score: 1 };
  let recallSum = 0, cosSum = 0;
  for (const s of samples) {
    const r = index.search(s.qvec, k, undefined, efSearch);
    const got = new Set(r.hits.map((h) => h.id));
    const truthK = s.truth.slice(0, k);
    const hit = truthK.filter((id) => got.has(id)).length;
    recallSum += truthK.length ? hit / truthK.length : 1;
    cosSum += r.cosines;
  }
  const recall = recallSum / samples.length;
  const avgCosines = cosSum / samples.length;
  return { recall, avgCosines, n: samples.length, score: annFen(recall, avgCosines) };
}

export interface AnnJinHuaJieGuo {
  ok: boolean;
  next: AnnCanShu;
  why: string[];
  auto: boolean;        // 是否可自动采纳（Pareto 改进）
  needApprove: boolean; // 是否存在需批准的权衡候选
  base: AnnPingGuJieGuo;
  best?: AnnPingGuJieGuo;
}

/** 生成有界候选参数（围绕当前值小幅扰动） */
export function annHouXuan(cur: AnnCanShu): AnnCanShu[] {
  const out: AnnCanShu[] = [];
  const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(v)));
  for (const ef of [cur.efSearch * 0.75, cur.efSearch * 1.5]) {
    out.push({ ...cur, efSearch: clamp(ef, 16, 1024) });
  }
  for (const mc of [cur.maxCosines * 0.7, cur.maxCosines * 1.4]) {
    out.push({ ...cur, maxCosines: clamp(mc, 1000, 200000) });
  }
  for (const m of [cur.M - 4, cur.M + 4]) {
    out.push({ ...cur, M: clamp(m, 4, 48), efConstruction: clamp(Math.max(100, m * 12), 50, 800) });
  }
  return out;
}

/**
 * 单调正向自改进：evaluate 必须是用真实回放构造的评估函数（传入候选参数→指标）。
 * 自动采纳条件：next.recall ≥ base.recall 且 next.avgCosines ≤ base.avgCosines，且至少一项严格更好。
 */
export function annZiWoYouHua(
  cur: AnnCanShu,
  evaluate: (c: AnnCanShu) => AnnPingGuJieGuo,
  candidates?: AnnCanShu[],
): AnnJinHuaJieGuo {
  const base = evaluate(cur);
  const why: string[] = [];
  const cand = candidates ?? annHouXuan(cur);
  let bestAuto: { c: AnnCanShu; g: AnnPingGuJieGuo } | null = null;
  let bestTrade: { c: AnnCanShu; g: AnnPingGuJieGuo } | null = null;
  for (const c of cand) {
    const g = evaluate(c);
    const recallOk = g.recall >= base.recall - 1e-9;
    const costOk = g.avgCosines <= base.avgCosines + 1e-9;
    const strictBetter = g.recall > base.recall + 1e-9 || g.avgCosines < base.avgCosines - 1e-9;
    if (recallOk && costOk && strictBetter) {
      if (!bestAuto || g.score > bestAuto.g.score) bestAuto = { c, g };
    } else if (g.score > base.score && !recallOk) {
      // 综合分更高但召回下降 → 权衡，需批准
      if (!bestTrade || g.score > bestTrade.g.score) bestTrade = { c, g };
    }
  }
  if (bestAuto) {
    why.push(`Pareto 正向改进：recall ${base.recall.toFixed(3)}→${bestAuto.g.recall.toFixed(3)}，cost ${Math.round(base.avgCosines)}→${Math.round(bestAuto.g.avgCosines)}`);
    return { ok: true, next: bestAuto.c, why, auto: true, needApprove: false, base, best: bestAuto.g };
  }
  if (bestTrade) {
    why.push(`存在更高综合分但召回下降的候选（${base.recall.toFixed(3)}→${bestTrade.g.recall.toFixed(3)}）→ 需用户批准`);
    return { ok: false, next: bestTrade.c, why, auto: false, needApprove: true, base, best: bestTrade.g };
  }
  why.push('无正向改进，保持原参数（单调不退化）');
  return { ok: false, next: cur, why, auto: false, needApprove: false, base };
}