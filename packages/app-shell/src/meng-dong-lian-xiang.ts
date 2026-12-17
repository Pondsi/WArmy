/**
 * 懵懂 L3 联想层：图嵌入（TransE 翻译模型）+ 链接预测 + 相似召回。
 *
 * 方案 D 第三层（RESEARCH §13/C9）：语义联想用**图嵌入+关系预测**（TransE 族），
 * 不用 successor representation（SR 是导航/转移预测工具，语义知识不是状态转移，拟合不佳）。
 *
 * TransE 原理：关系 r 是头实体 h 到尾实体 t 的**翻译**，即 h + r ≈ t。
 *   打分 d(h,r,t) = ||h + r - t||₂，越小越可信。
 *   训练：margin 损失 max(0, γ + d(正) - d(负))，负样本 corruption（替换 h 或 t），SGD。
 *   约束：实体向量单位化 ||e||=1（TransE 原文）。
 *
 * 用途：
 *   - 链接预测：给 (h,r) 预测尾实体 / 给 (r,t) 预测头实体（补全关系）。
 *   - 相似召回：给一个事物，按嵌入距离找最相关的其他事物（**超越关键词字面匹配的多跳联想**）。
 *
 * 纯逻辑 + 确定性 seeded RNG（同种子同结果，门禁可复现）；不依赖外部 ML 库。
 */

export interface LianXiangPeiZhi {
  dim?: number;        // 嵌入维度
  margin?: number;     // γ margin
  lr?: number;         // 学习率
  epochs?: number;     // 训练轮数
  seed?: number;       // 随机种子（确定性）
  negPerPos?: number;  // 每个正样本的负样本数
  coverage?: Record<string, number>; // R508：实体六维覆盖度→样本权重（低覆盖少参与，防缺位污染嵌入）
}
export interface SanYuanZu { h: string; r: string; t: string; }

/** mulberry32 确定性 RNG。 */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function norm(v: Float64Array): number {
  let s = 0; for (let i = 0; i < v.length; i++) s += v[i]! * v[i]!;
  return Math.sqrt(s);
}
function normalize(v: Float64Array): void {
  const n = norm(v) || 1e-9;
  for (let i = 0; i < v.length; i++) v[i] = v[i]! / n;
}

export class TuQianRu {
  private dim: number;
  private margin: number;
  private lr: number;
  private epochs: number;
  private negPerPos: number;
  private cov: Record<string, number>;
  private rand: () => number;
  private E = new Map<string, Float64Array>();
  private R = new Map<string, Float64Array>();
  private triples: SanYuanZu[];
  private trained = false;

  constructor(triples: SanYuanZu[], cfg: LianXiangPeiZhi = {}) {
    this.dim = cfg.dim ?? 32;
    this.margin = cfg.margin ?? 1.0;
    this.lr = cfg.lr ?? 0.05;
    this.epochs = cfg.epochs ?? 120;
    this.negPerPos = cfg.negPerPos ?? 2;
    this.cov = cfg.coverage || {};
    this.rand = rng(cfg.seed ?? 42);
    this.triples = triples.filter((x) => x.h && x.r && x.t);
    // 收集实体与关系
    const ents = new Set<string>(), rels = new Set<string>();
    for (const { h, r, t } of this.triples) { ents.add(h); ents.add(t); rels.add(r); }
    const bound = 6 / Math.sqrt(this.dim);
    for (const e of ents) {
      const v = new Float64Array(this.dim);
      for (let i = 0; i < this.dim; i++) v[i] = (this.rand() * 2 - 1) * bound;
      normalize(v);
      this.E.set(e, v);
    }
    for (const r of rels) {
      const v = new Float64Array(this.dim);
      for (let i = 0; i < this.dim; i++) v[i] = (this.rand() * 2 - 1) * bound;
      this.R.set(r, v);
    }
  }

  private dist(h: Float64Array, r: Float64Array, t: Float64Array): { d: number; g: Float64Array } {
    const g = new Float64Array(this.dim);
    let s = 0;
    for (let i = 0; i < this.dim; i++) { g[i] = h[i]! + r[i]! - t[i]!; s += g[i]! * g[i]!; }
    const d = Math.sqrt(s);
    const inv = 1 / (d || 1e-9);
    for (let i = 0; i < this.dim; i++) g[i] = g[i]! * inv; // ∂d/∂(h+r-t) 单位向量
    return { d, g };
  }

  /** 训练 TransE（margin loss + SGD + 实体单位化）。确定性。 */
  train(): void {
    const ents = [...this.E.keys()];
    if (this.triples.length === 0 || ents.length < 2) { this.trained = true; return; }
    for (let ep = 0; ep < this.epochs; ep++) {
      for (const { h, r, t } of this.triples) {
        const hv = this.E.get(h)!, rv = this.R.get(r)!, tv = this.E.get(t)!;
        for (let n = 0; n < this.negPerPos; n++) {
          // corruption：随机替换头或尾
          const corruptHead = this.rand() < 0.5;
          const neg = ents[Math.floor(this.rand() * ents.length)]!;
          const nh = corruptHead ? this.E.get(neg)! : hv;
          const nt = corruptHead ? tv : this.E.get(neg)!;
          const pos = this.dist(hv, rv, tv);
          const negd = this.dist(nh, rv, nt);
          const loss = this.margin + pos.d - negd.d;
          /* R508 数学证明：权重 w=clamp(min(cov[h],cov[t]),0,1)∈[0,1] 有界⇒加权损失 Lipschitz 常数≤未加权，
             SGD 收敛性保持（标准定理）；w=0 跳过⇒缺位实体不污染嵌入。 */
          const w = Math.max(0, Math.min(1, Math.min(this.cov[h] ?? 1, this.cov[t] ?? 1)));
          if (loss > 0 && w > 0) {
            const lrEff = this.lr * w;
            // 降低正样本距离：h,r 沿 -g，t 沿 +g
            for (let i = 0; i < this.dim; i++) {
              hv[i] = hv[i]! - lrEff * pos.g[i]!;
              rv[i] = rv[i]! - lrEff * pos.g[i]!;
              tv[i] = tv[i]! + lrEff * pos.g[i]!;
            }
            // 升高负样本距离：被替换的那个实体沿 +g_neg
            const gn = negd.g;
            if (corruptHead) { const nv = this.E.get(neg)!; for (let i = 0; i < this.dim; i++) nv[i] = nv[i]! + lrEff * gn[i]!; }
            else { const nv = this.E.get(neg)!; for (let i = 0; i < this.dim; i++) nv[i] = nv[i]! - lrEff * gn[i]!; }
          }
        }
      }
      // 每轮单位化实体向量（TransE 约束）
      for (const v of this.E.values()) normalize(v);
    }
    this.trained = true;
  }

  /** 打分 d(h,r,t)=||h+r-t||，越小越可信；未知实体/关系返回 Infinity。 */
  score(h: string, r: string, t: string): number {
    const hv = this.E.get(h), rv = this.R.get(r), tv = this.E.get(t);
    if (!hv || !rv || !tv) return Infinity;
    return this.dist(hv, rv, tv).d;
  }

  /** 链接预测：给 (h,r) 预测尾实体，返回 top-k（按距离升序）。 */
  predictTail(h: string, r: string, k = 5): Array<{ id: string; score: number }> {
    const hv = this.E.get(h), rv = this.R.get(r);
    if (!hv || !rv) return [];
    const out: Array<{ id: string; score: number }> = [];
    for (const [t, tv] of this.E) out.push({ id: t, score: this.dist(hv, rv, tv).d });
    return out.sort((a, b) => a.score - b.score).slice(0, k);
  }

  /** 链接预测：给 (r,t) 预测头实体。 */
  predictHead(r: string, t: string, k = 5): Array<{ id: string; score: number }> {
    const rv = this.R.get(r), tv = this.E.get(t);
    if (!rv || !tv) return [];
    const out: Array<{ id: string; score: number }> = [];
    for (const [h, hv] of this.E) out.push({ id: h, score: this.dist(hv, rv, tv).d });
    return out.sort((a, b) => a.score - b.score).slice(0, k);
  }

  /** 相似召回：给事物 id，按嵌入余弦相似度找最相关的其他事物（多跳联想）。 */
  similar(id: string, k = 5): Array<{ id: string; score: number }> {
    const v = this.E.get(id);
    if (!v) return [];
    const out: Array<{ id: string; score: number }> = [];
    for (const [other, ov] of this.E) {
      if (other === id) continue;
      let dot = 0; for (let i = 0; i < this.dim; i++) dot += v[i]! * ov[i]!;
      out.push({ id: other, score: dot }); // 已单位化，dot=cosine
    }
    return out.sort((a, b) => b.score - a.score).slice(0, k);
  }

  embedEntity(id: string): number[] | null {
    const v = this.E.get(id); return v ? Array.from(v) : null;
  }
  shiTiShu(): number { return this.E.size; }
  guanXiShu(): number { return this.R.size; }
  yiXunLian(): boolean { return this.trained; }
}

/** 从世界模型实体关系构建三元组（h=实体名, r=关系kind, t=目标实体名）。 */
export function gouJianSanYuanZu(entities: Array<{ name: string; relations: Array<{ kind: string; to: string }> }>, idToName: Map<string, string>): SanYuanZu[] {
  const out: SanYuanZu[] = [];
  for (const e of entities) {
    for (const rel of e.relations || []) {
      const tName = idToName.get(rel.to) || rel.to;
      if (e.name && rel.kind && tName) out.push({ h: e.name, r: rel.kind, t: tName });
    }
  }
  return out;
}
