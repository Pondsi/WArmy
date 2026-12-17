/**
 * R515 有界向量检索：纯 JS 统一混合 ANN（无原生依赖）。
 *
 * 架构（RESEARCH-R515 §5）：E(HNSW) 主干 + H(JL 降维) + G(PQ 压缩/ADC) + D(硬上限)；
 * A(词法并集) 由 memory-os 既有三路 RRF 承担；C(IVF)/F(SimHash LSH) 为可选回退/冷启动，默认不启用。
 *
 * 数学保证：
 *  · HNSW 期望查询 O(ef·M·d·log N)（Malkov arXiv:1603.09320）；召回随 efSearch 单调→1。
 *  · JL：k=O(ε⁻² log N) 维随机投影保 (1±ε) 成对距离（仅用于路由/粗筛，全维精排复原精度）。
 *  · PQ：ADC 用 m×k 查找表，单向量距离 O(m)；量化失真由全维精排消除。
 *  · D：maxCosines 硬上限，保证昂贵步骤恒有界。
 *
 * 纯函数 + 确定性 seeded RNG，无原生依赖（不变量 #4）。
 */

/** mulberry32 确定性 RNG */
export function annRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 归一化（余弦用单位向量，点积即余弦） */
export function guiYiHua(v: Float32Array): Float32Array {
  let n = 0;
  for (let i = 0; i < v.length; i++) n += v[i]! * v[i]!;
  n = Math.sqrt(n) || 1e-12;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i]! / n;
  return out;
}
function dianJi(a: Float32Array, b: Float32Array): number {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i]! * b[i]!;
  return s;
}

/* ───────── H. Johnson–Lindenstrauss 随机投影 ───────── */
export class JL {
  readonly k: number;
  private mat: Float32Array; // k×d
  constructor(readonly d: number, k: number, seed = 42) {
    this.k = Math.max(1, Math.min(k, d));
    const rng = annRng(seed);
    this.mat = new Float32Array(this.k * d);
    const s = 1 / Math.sqrt(this.k);
    for (let i = 0; i < this.mat.length; i++) this.mat[i] = (rng() * 2 - 1) * s; // ±1/√k 近似 Rademacher
  }
  touYing(v: Float32Array): Float32Array {
    const out = new Float32Array(this.k);
    for (let r = 0; r < this.k; r++) {
      let s = 0;
      const base = r * this.d;
      for (let c = 0; c < this.d; c++) s += this.mat[base + c]! * (v[c] ?? 0);
      out[r] = s;
    }
    return out;
  }
}

/* ───────── G. 乘积量化 PQ + ADC ───────── */
export class PQ {
  readonly m: number;       // 子空间数
  readonly ks: number;      // 每子空间质心数（默认 256）
  readonly dsub: number;    // 子空间维度
  private centroids: Float32Array[] = []; // m 个 [ks×dsub]
  constructor(readonly d: number, m: number, ks = 256) {
    this.m = Math.max(1, m);
    this.ks = Math.max(2, Math.min(ks, 256));
    this.dsub = Math.ceil(d / this.m);
  }
  /** k-means 训码本（每子空间独立） */
  xunLian(vecs: Float32Array[], seed = 42, iter = 12): void {
    const rng = annRng(seed);
    this.centroids = [];
    for (let mi = 0; mi < this.m; mi++) {
      const off = mi * this.dsub;
      const dim = Math.min(this.dsub, this.d - off);
      const pts = vecs.map((v) => v.subarray(off, off + dim));
      const cen = new Float32Array(this.ks * dim);
      // 随机初始化质心
      for (let c = 0; c < this.ks; c++) {
        const p = pts[Math.floor(rng() * pts.length)] || pts[0]!;
        for (let j = 0; j < dim; j++) cen[c * dim + j] = p[j] ?? 0;
      }
      const assign = new Int32Array(pts.length);
      for (let it = 0; it < iter; it++) {
        for (let i = 0; i < pts.length; i++) {
          let best = 0, bd = Infinity;
          for (let c = 0; c < this.ks; c++) {
            let dd = 0;
            for (let j = 0; j < dim; j++) { const df = (pts[i]![j] ?? 0) - cen[c * dim + j]!; dd += df * df; }
            if (dd < bd) { bd = dd; best = c; }
          }
          assign[i] = best;
        }
        const sum = new Float32Array(this.ks * dim);
        const cnt = new Int32Array(this.ks);
        for (let i = 0; i < pts.length; i++) {
          const c = assign[i]!; cnt[c] = (cnt[c] ?? 0) + 1;
          const pi = pts[i]!;
          for (let j = 0; j < dim; j++) { const idx = c * dim + j; sum[idx] = (sum[idx] ?? 0) + (pi[j] ?? 0); }
        }
        for (let c = 0; c < this.ks; c++) { const n = cnt[c] ?? 0; if (n > 0) for (let j = 0; j < dim; j++) { const idx = c * dim + j; cen[idx] = (sum[idx] ?? 0) / n; } }
      }
      this.centroids.push(cen);
    }
  }
  bianMa(v: Float32Array): Uint8Array {
    const code = new Uint8Array(this.m);
    for (let mi = 0; mi < this.m; mi++) {
      const off = mi * this.dsub;
      const dim = Math.min(this.dsub, this.d - off);
      const cen = this.centroids[mi]!;
      let best = 0, bd = Infinity;
      for (let c = 0; c < this.ks; c++) {
        let dd = 0;
        for (let j = 0; j < dim; j++) { const df = (v[off + j] ?? 0) - cen[c * dim + j]!; dd += df * df; }
        if (dd < bd) { bd = dd; best = c; }
      }
      code[mi] = best;
    }
    return code;
  }
  /** ADC 查找表：query 到每子空间各质心的距离 */
  chaBiao(q: Float32Array): Float32Array {
    const tab = new Float32Array(this.m * this.ks);
    for (let mi = 0; mi < this.m; mi++) {
      const off = mi * this.dsub;
      const dim = Math.min(this.dsub, this.d - off);
      const cen = this.centroids[mi]!;
      for (let c = 0; c < this.ks; c++) {
        let dd = 0;
        for (let j = 0; j < dim; j++) { const df = (q[off + j] ?? 0) - cen[c * dim + j]!; dd += df * df; }
        tab[mi * this.ks + c] = dd;
      }
    }
    return tab;
  }
  /** ADC 距离：m 次查表（O(m)） */
  adcJuLi(code: Uint8Array, tab: Float32Array): number {
    let s = 0;
    for (let mi = 0; mi < this.m; mi++) s += tab[mi * this.ks + code[mi]!]!;
    return s;
  }
  get yiXunLian(): boolean { return this.centroids.length === this.m; }
}

/* ───────── E. HNSW 分层可导航小世界图 ───────── */
interface HnswNode { id: number; vec: Float32Array; links: number[][]; level: number }
export interface HnswPeiZhi { M?: number; efConstruction?: number; mL?: number; seed?: number; maxCosines?: number }
export class HNSW {
  readonly M: number;
  readonly Mmax0: number;
  readonly efConstruction: number;
  readonly mL: number;
  private rng: () => number;
  private nodes = new Map<number, HnswNode>();
  private entry = -1;
  private maxLevel = -1;
  private distCount = 0;
  constructor(cfg: HnswPeiZhi = {}) {
    this.M = Math.max(2, cfg.M ?? 16);
    this.Mmax0 = this.M * 2;
    this.efConstruction = Math.max(this.M, cfg.efConstruction ?? 200);
    this.mL = cfg.mL ?? 1 / Math.log(this.M);
    this.rng = annRng(cfg.seed ?? 42);
  }
  get size(): number { return this.nodes.size; }
  get distUsed(): number { return this.distCount; }
  private dist(a: Float32Array, b: Float32Array): number { this.distCount++; return 1 - dianJi(a, b); } // 余弦距离
  private randomLevel(): number { return Math.floor(-Math.log(this.rng() || 1e-12) * this.mL); }
  /** 在某层从 ep 出发贪心找最近（ef=1） */
  private greedy(q: Float32Array, ep: number, layer: number): number {
    let cur = ep;
    let curD = this.dist(q, this.nodes.get(cur)!.vec);
    let changed = true;
    while (changed) {
      changed = false;
      const node = this.nodes.get(cur)!;
      for (const nb of node.links[layer] || []) {
        const nd = this.dist(q, this.nodes.get(nb)!.vec);
        if (nd < curD) { curD = nd; cur = nb; changed = true; }
      }
    }
    return cur;
  }
  /** 束搜索：返回 ef 个最近候选（小顶堆按距离） */
  private searchLayer(q: Float32Array, ep: number, ef: number, layer: number, cap: number): Array<{ id: number; d: number }> {
    const visited = new Set<number>([ep]);
    const cand: Array<{ id: number; d: number }> = [{ id: ep, d: this.dist(q, this.nodes.get(ep)!.vec) }]; // 最小堆
    const res: Array<{ id: number; d: number }> = [...cand]; // 最大堆（顶为最远）
    const upC = (i: number) => { while (i > 0) { const p = (i - 1) >> 1; if (cand[p]!.d <= cand[i]!.d) break; [cand[p], cand[i]] = [cand[i]!, cand[p]!]; i = p; } };
    const downC = (i: number) => { for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < cand.length && cand[l]!.d < cand[m]!.d) m = l; if (r < cand.length && cand[r]!.d < cand[m]!.d) m = r; if (m === i) break; [cand[m], cand[i]] = [cand[i]!, cand[m]!]; i = m; } };
    const upR = (i: number) => { while (i > 0) { const p = (i - 1) >> 1; if (res[p]!.d >= res[i]!.d) break; [res[p], res[i]] = [res[i]!, res[p]!]; i = p; } };
    const downR = (i: number) => { for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < res.length && res[l]!.d > res[m]!.d) m = l; if (r < res.length && res[r]!.d > res[m]!.d) m = r; if (m === i) break; [res[m], res[i]] = [res[i]!, res[m]!]; i = m; } };
    while (cand.length) {
      if (this.distCount > cap) break;
      const c = cand[0]!;
      const far = res[0]!;
      if (res.length >= ef && c.d > far.d) break;
      cand[0] = cand[cand.length - 1]!; cand.pop(); downC(0);
      const node = this.nodes.get(c.id)!;
      for (const nb of node.links[layer] || []) {
        if (visited.has(nb)) continue;
        visited.add(nb);
        if (this.distCount > cap) break;
        const nd = this.dist(q, this.nodes.get(nb)!.vec);
        const farR = res[0]!;
        if (res.length < ef || nd < farR.d) {
          cand.push({ id: nb, d: nd }); upC(cand.length - 1);
          res.push({ id: nb, d: nd }); upR(res.length - 1);
          if (res.length > ef) { res[0] = res[res.length - 1]!; res.pop(); downR(0); }
        }
      }
    }
    return res.sort((a, b) => a.d - b.d);
  }
  private selectNeighbors(q: Float32Array, cand: Array<{ id: number; d: number }>, m: number): number[] {
    return cand.sort((a, b) => a.d - b.d).slice(0, m).map((x) => x.id);
  }
  insert(id: number, vec: Float32Array): void {
    const v = guiYiHua(vec);
    const level = this.randomLevel();
    const node: HnswNode = { id, vec: v, links: Array.from({ length: level + 1 }, () => []), level };
    this.nodes.set(id, node);
    if (this.entry === -1) { this.entry = id; this.maxLevel = level; return; }
    let ep = this.entry;
    const q = v;
    for (let l = this.maxLevel; l > level; l--) ep = this.greedy(q, ep, l);
    for (let l = Math.min(level, this.maxLevel); l >= 0; l--) {
      const cand = this.searchLayer(q, ep, this.efConstruction, l, Number.MAX_SAFE_INTEGER);
      const m = l === 0 ? this.Mmax0 : this.M;
      const nb = this.selectNeighbors(q, cand, this.M);
      node.links[l] = nb;
      for (const nbid of nb) {
        const other = this.nodes.get(nbid)!;
        if (!other.links[l]) other.links[l] = [];
        other.links[l]!.push(id);
        const max = l === 0 ? this.Mmax0 : this.M;
        if (other.links[l]!.length > max) {
          const cc = other.links[l]!.map((x) => ({ id: x, d: this.dist(other.vec, this.nodes.get(x)!.vec) }));
          other.links[l] = this.selectNeighbors(other.vec, cc, max);
        }
      }
      if (cand.length) ep = cand[0]!.id;
    }
    if (level > this.maxLevel) { this.maxLevel = level; this.entry = id; }
  }
  /** 搜索 k 近邻；cap 为距离计算硬上限（D）。返回 {id, cos}（cos=1-d） */
  search(q: Float32Array, k: number, efSearch?: number, cap = Number.MAX_SAFE_INTEGER): Array<{ id: number; cos: number }> {
    this.distCount = 0;
    if (this.entry === -1 || k <= 0) return [];
    const qv = guiYiHua(q);
    const ef = Math.max(k, efSearch ?? Math.max(k * 2, 64));
    let ep = this.entry;
    for (let l = this.maxLevel; l > 0; l--) { ep = this.greedy(qv, ep, l); if (this.distCount > cap) break; }
    const res = this.searchLayer(qv, ep, ef, 0, cap);
    return res.slice(0, k).map((x) => ({ id: x.id, cos: 1 - x.d }));
  }
  /** R516 Tier1：导出图结构（不含向量，向量另存）供持久化 */
  exportGraph(): { entry: number; maxLevel: number; nodes: Array<{ id: number; level: number; links: number[][] }> } {
    return {
      entry: this.entry,
      maxLevel: this.maxLevel,
      nodes: [...this.nodes.values()].map((n) => ({ id: n.id, level: n.level, links: n.links })),
    };
  }
  /** R516 Tier1：从导出结构＋向量表重建图（避免重新建图） */
  importGraph(state: { entry: number; maxLevel: number; nodes: Array<{ id: number; level: number; links: number[][] }> }, vecById: Map<number, Float32Array>): void {
    this.nodes.clear();
    for (const n of state.nodes) {
      const v = vecById.get(n.id);
      if (!v) continue;
      this.nodes.set(n.id, { id: n.id, vec: guiYiHua(v), links: n.links, level: n.level });
    }
    this.entry = state.entry;
    this.maxLevel = state.maxLevel;
  }
}

/* ───────── C. IVF 倒排聚类（可选回退） ───────── */
export class IVF {
  private centroids: Float32Array[] = [];
  private lists: number[][] = [];
  constructor(readonly K: number, private vecs = new Map<number, Float32Array>()) {}
  xunLian(ids: number[], seed = 42, iter = 10): void {
    const rng = annRng(seed);
    const arr = ids.map((id) => this.vecs.get(id)!).filter(Boolean);
    if (!arr.length) return;
    const d = arr[0]!.length;
    this.centroids = [];
    for (let c = 0; c < this.K; c++) this.centroids.push(guiYiHua(arr[Math.floor(rng() * arr.length)]!));
    this.lists = Array.from({ length: this.K }, () => []);
    const assign = new Int32Array(arr.length);
    for (let it = 0; it < iter; it++) {
      for (let i = 0; i < arr.length; i++) {
        let best = 0, bd = Infinity;
        for (let c = 0; c < this.K; c++) { const dd = 1 - dianJi(arr[i]!, this.centroids[c]!); if (dd < bd) { bd = dd; best = c; } }
        assign[i] = best;
      }
      const sum = Array.from({ length: this.K }, () => new Float32Array(d));
      const cnt = new Int32Array(this.K);
      for (let i = 0; i < arr.length; i++) { const c = assign[i]!; cnt[c] = (cnt[c] ?? 0) + 1; const sc = sum[c]!; const ai = arr[i]!; for (let j = 0; j < d; j++) sc[j] = (sc[j] ?? 0) + (ai[j] ?? 0); }
      for (let c = 0; c < this.K; c++) if ((cnt[c] ?? 0) > 0) this.centroids[c] = guiYiHua(sum[c]!);
    }
    this.lists = Array.from({ length: this.K }, () => []);
    ids.forEach((id, i) => { this.lists[assign[i]!]!.push(id); });
  }
  search(q: Float32Array, nprobe: number, k: number): Array<{ id: number; cos: number }> {
    if (!this.centroids.length) return [];
    const qv = guiYiHua(q);
    const cd = this.centroids.map((c, i) => ({ i, d: 1 - dianJi(qv, c) })).sort((a, b) => a.d - b.d).slice(0, nprobe);
    const out: Array<{ id: number; cos: number }> = [];
    for (const c of cd) for (const id of this.lists[c.i]!) { const v = this.vecs.get(id); if (v) out.push({ id, cos: dianJi(qv, v) }); }
    return out.sort((a, b) => b.cos - a.cos).slice(0, k);
  }
}

/* ───────── F. SimHash LSH（可选冷启动/近重复） ───────── */
export class SimHashLSH {
  private planes: Float32Array[] = [];
  private bands: number;
  private rows: number;
  private tables: Array<Map<string, number[]>> = [];
  constructor(readonly d: number, bands = 8, rows = 8, seed = 42) {
    this.bands = bands; this.rows = rows;
    const rng = annRng(seed);
    for (let i = 0; i < bands * rows; i++) {
      const p = new Float32Array(d);
      for (let j = 0; j < d; j++) p[j] = rng() * 2 - 1;
      this.planes.push(p);
    }
    for (let b = 0; b < bands; b++) this.tables.push(new Map());
  }
  private hash(v: Float32Array, b: number): string {
    let s = '';
    for (let r = 0; r < this.rows; r++) { const p = this.planes[b * this.rows + r]!; s += dianJi(v, p) >= 0 ? '1' : '0'; }
    return s;
  }
  insert(id: number, v: Float32Array): void { const gv = guiYiHua(v); for (let b = 0; b < this.bands; b++) { const h = this.hash(gv, b); const a = this.tables[b]!.get(h) || []; a.push(id); this.tables[b]!.set(h, a); } }
  candidates(q: Float32Array): Set<number> {
    const gv = guiYiHua(q); const set = new Set<number>();
    for (let b = 0; b < this.bands; b++) for (const id of this.tables[b]!.get(this.hash(gv, b)) || []) set.add(id);
    return set;
  }
}

/* ───────── 统一 ANN 索引（E 主干 + H + G + D；scope 过滤 + 全维精排） ───────── */
export interface AnnPeiZhi {
  M?: number; efConstruction?: number; efSearch?: number;
  jlDim?: number;        // H：>0 启用 JL 降维路由（精排仍全维）
  pqM?: number;          // G：>0 启用 PQ 粗排
  maxCosines?: number;   // D：距离计算硬上限
  seed?: number;
}
export interface AnnHit { id: number; cos: number }
export class AnnIndex {
  private hnsw: HNSW;
  private jl: JL | null = null;
  private pq: PQ | null = null;
  private full = new Map<number, Float32Array>();   // 全维单位向量（精排）
  private routed = new Map<number, Float32Array>(); // 路由向量（JL 降维或全维）
  private codes = new Map<number, Uint8Array>();
  private cfg: Required<Pick<AnnPeiZhi, 'efSearch' | 'maxCosines'>> & AnnPeiZhi;
  private trained = false;
  constructor(readonly d: number, cfg: AnnPeiZhi = {}) {
    this.cfg = { efSearch: cfg.efSearch ?? 128, maxCosines: cfg.maxCosines ?? 20000, ...cfg };
    this.hnsw = new HNSW({ M: cfg.M, efConstruction: cfg.efConstruction, seed: cfg.seed });
    if (cfg.jlDim && cfg.jlDim > 0 && cfg.jlDim < d) this.jl = new JL(d, cfg.jlDim, cfg.seed);
    if (cfg.pqM && cfg.pqM > 0) this.pq = new PQ(d, cfg.pqM, 256);
  }
  get size(): number { return this.full.size; }
  private routeVec(v: Float32Array): Float32Array { return this.jl ? guiYiHua(this.jl.touYing(v)) : v; }
  /** 批量构建（含 PQ 码本训练） */
  build(rows: Array<{ id: number; vec: Float32Array }>): void {
    this.full.clear(); this.routed.clear(); this.codes.clear();
    this.hnsw = new HNSW({ M: this.cfg.M, efConstruction: this.cfg.efConstruction, seed: this.cfg.seed });
    for (const r of rows) { const gv = guiYiHua(r.vec); this.full.set(r.id, gv); this.routed.set(r.id, this.routeVec(gv)); }
    if (this.pq && rows.length >= this.pq.ks) { this.pq.xunLian(rows.map((r) => guiYiHua(r.vec)), this.cfg.seed); this.trained = true; for (const r of rows) this.codes.set(r.id, this.pq.bianMa(this.full.get(r.id)!)); }
    for (const r of rows) this.hnsw.insert(r.id, this.routed.get(r.id)!);
  }
  insert(id: number, vec: Float32Array): void {
    const gv = guiYiHua(vec);
    this.full.set(id, gv);
    const rv = this.routeVec(gv);
    this.routed.set(id, rv);
    this.hnsw.insert(id, rv);
    if (this.pq && this.trained) this.codes.set(id, this.pq.bianMa(gv));
  }
  /**
   * 搜索：HNSW 路由取 efSearch 候选 → scope 过滤 → (PQ 粗排) → 全维精排 top-k。
   * filter：授权 scope 的 id 集合（可选）。硬上限 maxCosines 作用于 HNSW 路由。
   */
  search(q: Float32Array, k: number, filter?: Set<number>, efSearch?: number): { hits: AnnHit[]; cosines: number } {
    const gv = guiYiHua(q);
    const rq = this.routeVec(gv);
    const ef = efSearch ?? this.cfg.efSearch;
    const cand = this.hnsw.search(rq, Math.max(ef, k), ef, this.cfg.maxCosines);
    const cosines = this.hnsw.distUsed;
    let ids = cand.map((c) => c.id);
    if (filter) ids = ids.filter((id) => filter.has(id));
    // PQ 粗排（可选）：对候选用 ADC 排序取 top-R，再全维精排
    let shortlist = ids;
    if (this.pq && this.trained && ids.length > k) {
      const tab = this.pq.chaBiao(gv);
      shortlist = ids
        .map((id) => ({ id, d: this.pq!.adcJuLi(this.codes.get(id) || new Uint8Array(this.pq!.m), tab) }))
        .sort((a, b) => a.d - b.d)
        .slice(0, Math.max(k * 2, k))
        .map((x) => x.id);
    }
    // 全维精排（消除 JL/PQ 失真）
    const hits: AnnHit[] = [];
    for (const id of shortlist) { const v = this.full.get(id); if (v) hits.push({ id, cos: dianJi(gv, v) }); }
    hits.sort((a, b) => b.cos - a.cos);
    return { hits: hits.slice(0, k), cosines };
  }
}