/**
 * R516 Tier 1：千万级有界向量检索（纯 JS，无原生依赖，本地优先）。
 *
 * 四件套：
 *  ① 二值量化（RaBitQ 思路：随机化 Hadamard 旋转 + 符号位 + popcount 粗筛 + 全精度重排）。
 *     1 bit/维 ⇒ 内存 N·D/8；粗筛用位运算 Hamming（角度估计 cos≈1−2·hamming/P），重排复原精度。
 *  ② IVF 分片：K 质心，向量归最近质心片；查询只探 nprobe 片 ⇒ 粗筛扫描 N·nprobe/K（亚线性）。
 *  ③ LSM 分段：active memtable + 不可变 segment；满则 flush，超量则 merge；避免全量重建。
 *  ④ 持久化：序列化质心/量化器/各片(向量+二值码+HNSW 图)到磁盘，启动加载而非重建。
 *
 * 统一原则：粗筛有界（量化+分片+硬上限）→ 全精度重排保召回。
 */
import fs from 'node:fs';
import { HNSW, annRng, guiYiHua } from './ann.js';

function nextPow2(n: number): number { let p = 1; while (p < n) p <<= 1; return p; }
function hadamard(a: Float32Array): void {
  const n = a.length;
  for (let len = 1; len < n; len <<= 1) {
    for (let i = 0; i < n; i += len << 1) {
      for (let j = 0; j < len; j++) {
        const u = a[i + j]!, v = a[i + j + len]!;
        a[i + j] = u + v; a[i + j + len] = u - v;
      }
    }
  }
  const s = 1 / Math.sqrt(n);
  for (let i = 0; i < n; i++) a[i] = a[i]! * s;
}
function popcount(x: number): number {
  x = x - ((x >>> 1) & 0x55555555);
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  x = (x + (x >>> 4)) & 0x0f0f0f0f;
  return (Math.imul(x, 0x01010101) >>> 24);
}
function dianJi(a: Float32Array, b: Float32Array): number {
  let s = 0; const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i]! * b[i]!;
  return s;
}

/* ───────── ① 二值量化器（随机化 Hadamard + 符号位） ───────── */
export class BinaryQuantizer {
  readonly P: number;
  readonly words: number;
  private flips: Float32Array[];
  constructor(readonly D: number, seed = 42, readonly rounds = 3) {
    this.P = nextPow2(D);
    this.words = Math.ceil(this.P / 32);
    const rng = annRng(seed);
    this.flips = [];
    for (let r = 0; r < rounds; r++) {
      const f = new Float32Array(this.P);
      for (let i = 0; i < this.P; i++) f[i] = rng() < 0.5 ? -1 : 1;
      this.flips.push(f);
    }
  }
  private rotate(v: Float32Array): Float32Array {
    const a = new Float32Array(this.P);
    for (let i = 0; i < this.D; i++) a[i] = v[i] ?? 0;
    for (let r = 0; r < this.rounds; r++) {
      const f = this.flips[r]!;
      for (let i = 0; i < this.P; i++) a[i] = a[i]! * f[i]!;
      hadamard(a);
    }
    return a;
  }
  /** 编码为 P-bit 符号串（Uint32 打包） */
  bits(v: Float32Array): Uint32Array {
    const a = this.rotate(v);
    const out = new Uint32Array(this.words);
    for (let i = 0; i < this.P; i++) if (a[i]! >= 0) out[i >>> 5] = (out[i >>> 5]! | (1 << (i & 31))) >>> 0;
    return out;
  }
  /** Hamming 距离（popcount XOR） */
  hamming(a: Uint32Array, b: Uint32Array): number {
    let s = 0;
    for (let i = 0; i < this.words; i++) s += popcount((a[i]! ^ b[i]!) >>> 0);
    return s;
  }
  /** 角度余弦估计 cos≈1−2·hamming/P */
  coarseCos(qb: Uint32Array, cb: Uint32Array): number { return 1 - 2 * this.hamming(qb, cb) / this.P; }
  exportFlips(): number[][] { return this.flips.map((f) => Array.from(f)); }
  static fromFlips(D: number, flips: number[][], rounds: number): BinaryQuantizer {
    const q = new BinaryQuantizer(D, 42, rounds);
    q.flips = flips.map((f) => Float32Array.from(f));
    return q;
  }
}

/* ───────── 分片 / 分段结构 ───────── */
interface Shard { centroid: number; ids: number[]; codes: Uint32Array[]; vecs: Float32Array[]; hnsw: HNSW }
interface Segment { shards: Map<number, Shard>; size: number }
export interface Tier1PeiZhi {
  K?: number; nprobe?: number; M?: number; efConstruction?: number; efSearch?: number;
  coarseC?: number; maxCosines?: number; segmentSize?: number; maxSegments?: number; seed?: number;
}
interface VecItem { id: number; vec: Float32Array }

function kmeansCentroids(vecs: Float32Array[], K: number, seed: number, iter = 10): Float32Array[] {
  const rng = annRng(seed);
  const d = vecs[0]?.length ?? 0;
  const cen: Float32Array[] = [];
  for (let c = 0; c < K; c++) cen.push(guiYiHua(vecs[Math.floor(rng() * vecs.length)]!));
  const assign = new Int32Array(vecs.length);
  for (let it = 0; it < iter; it++) {
    for (let i = 0; i < vecs.length; i++) {
      let best = 0, bd = Infinity;
      for (let c = 0; c < K; c++) { const dd = 1 - dianJi(vecs[i]!, cen[c]!); if (dd < bd) { bd = dd; best = c; } }
      assign[i] = best;
    }
    const sum = Array.from({ length: K }, () => new Float32Array(d));
    const cnt = new Int32Array(K);
    for (let i = 0; i < vecs.length; i++) { const c = assign[i]!; cnt[c] = (cnt[c] ?? 0) + 1; const sc = sum[c]!; const vi = vecs[i]!; for (let j = 0; j < d; j++) sc[j] = (sc[j] ?? 0) + (vi[j] ?? 0); }
    for (let c = 0; c < K; c++) if ((cnt[c] ?? 0) > 0) cen[c] = guiYiHua(sum[c]!);
  }
  return cen;
}

export class Tier1Index {
  readonly D: number;
  private cfg: Required<Tier1PeiZhi>;
  private quant: BinaryQuantizer;
  private centroids: Float32Array[] = [];
  private segments: Segment[] = [];
  private active: VecItem[] = [];
  private activeCodes: Uint32Array[] = [];
  constructor(D: number, cfg: Tier1PeiZhi = {}) {
    this.D = D;
    this.cfg = { K: cfg.K ?? 64, nprobe: cfg.nprobe ?? 8, M: cfg.M ?? 16, efConstruction: cfg.efConstruction ?? 100, efSearch: cfg.efSearch ?? 96, coarseC: cfg.coarseC ?? 64, maxCosines: cfg.maxCosines ?? 20000, segmentSize: cfg.segmentSize ?? 50000, maxSegments: cfg.maxSegments ?? 8, seed: cfg.seed ?? 42 };
    this.quant = new BinaryQuantizer(D, this.cfg.seed);
  }
  get size(): number { return this.segments.reduce((s, x) => s + x.size, 0) + this.active.length; }
  private buildShards(items: VecItem[]): Segment {
    const shards = new Map<number, Shard>();
    if (!this.centroids.length) this.centroids = kmeansCentroids(items.map((x) => guiYiHua(x.vec)), Math.min(this.cfg.K, Math.max(1, items.length)), this.cfg.seed);
    const byC = new Map<number, VecItem[]>();
    for (const it of items) {
      const gv = guiYiHua(it.vec);
      let best = 0, bd = Infinity;
      for (let c = 0; c < this.centroids.length; c++) { const dd = 1 - dianJi(gv, this.centroids[c]!); if (dd < bd) { bd = dd; best = c; } }
      const a = byC.get(best) || []; a.push(it); byC.set(best, a);
    }
    for (const [c, arr] of byC) {
      const hnsw = new HNSW({ M: this.cfg.M, efConstruction: this.cfg.efConstruction, seed: this.cfg.seed });
      const codes: Uint32Array[] = []; const vecs: Float32Array[] = []; const ids: number[] = [];
      for (const it of arr) { const gv = guiYiHua(it.vec); ids.push(it.id); vecs.push(gv); codes.push(this.quant.bits(gv)); hnsw.insert(it.id, gv); }
      shards.set(c, { centroid: c, ids, codes, vecs, hnsw });
    }
    return { shards, size: items.length };
  }
  build(items: VecItem[]): void {
    this.segments = []; this.active = []; this.activeCodes = [];
    this.centroids = kmeansCentroids(items.map((x) => guiYiHua(x.vec)), Math.min(this.cfg.K, Math.max(1, items.length)), this.cfg.seed);
    if (items.length) this.segments.push(this.buildShards(items));
  }
  insert(id: number, vec: Float32Array): void {
    this.active.push({ id, vec });
    this.activeCodes.push(this.quant.bits(guiYiHua(vec)));
    if (this.active.length >= this.cfg.segmentSize) this.flush();
  }
  private flush(): void {
    if (!this.active.length) return;
    this.segments.push(this.buildShards(this.active));
    this.active = []; this.activeCodes = [];
    while (this.segments.length > this.cfg.maxSegments) this.mergeTwo();
  }
  private mergeTwo(): void {
    this.segments.sort((a, b) => a.size - b.size);
    const a = this.segments.shift()!; const b = this.segments.shift()!;
    const items: VecItem[] = [];
    for (const seg of [a, b]) for (const sh of seg.shards.values()) for (let i = 0; i < sh.ids.length; i++) items.push({ id: sh.ids[i]!, vec: sh.vecs[i]! });
    this.segments.push(this.buildShards(items));
  }
  /** 搜索：探 nprobe 质心片 → 二值粗筛 top-coarseC → 全精度重排 → 归并 top-k（硬上限） */
  search(q: Float32Array, k: number, filter?: Set<number>): { hits: Array<{ id: number; cos: number }>; cosines: number; coarse: number } {
    const qv = guiYiHua(q);
    const qb = this.quant.bits(qv);
    const probe = this.centroids.map((c, i) => ({ i, d: 1 - dianJi(qv, c) })).sort((a, b) => a.d - b.d).slice(0, this.cfg.nprobe).map((x) => x.i);
    const probeSet = new Set(probe);
    const cand: Array<{ id: number; cos: number }> = [];
    let cosines = 0, coarse = 0;
    const rerank = (ids: number[], vecs: Float32Array[], codes: Uint32Array[], take: number) => {
      const scored = ids.map((id, i) => ({ id, i, h: this.quant.hamming(qb, codes[i]!) }));
      coarse += scored.length;
      scored.sort((a, b) => a.h - b.h);
      for (const s of scored.slice(0, take)) {
        if (cosines >= this.cfg.maxCosines) break;
        if (filter && !filter.has(s.id)) continue;
        cosines++;
        cand.push({ id: s.id, cos: dianJi(qv, vecs[s.i]!) });
      }
    };
    for (const seg of this.segments) {
      for (const c of probeSet) {
        const sh = seg.shards.get(c);
        if (sh) rerank(sh.ids, sh.vecs, sh.codes, this.cfg.coarseC);
      }
    }
    // active memtable：二值粗筛 + 重排
    if (this.active.length) {
      const ids = this.active.map((x) => x.id);
      const vecs = this.active.map((x) => guiYiHua(x.vec));
      rerank(ids, vecs, this.activeCodes, this.cfg.coarseC);
    }
    cand.sort((a, b) => b.cos - a.cos);
    return { hits: cand.slice(0, k), cosines, coarse };
  }
  /* ───────── ④ 持久化 ───────── */
  save(path: string): void {
    const segs = this.segments.map((seg) => ({
      size: seg.size,
      shards: [...seg.shards.values()].map((sh) => ({
        centroid: sh.centroid, ids: sh.ids,
        codes: sh.codes.map((c) => Array.from(c)),
        vecs: sh.vecs.map((v) => Array.from(v)),
        graph: sh.hnsw.exportGraph(),
      })),
    }));
    const obj = {
      D: this.D, cfg: this.cfg, flips: this.quant.exportFlips(), rounds: this.quant.rounds,
      centroids: this.centroids.map((c) => Array.from(c)),
      segments: segs,
      active: { ids: this.active.map((x) => x.id), vecs: this.active.map((x) => Array.from(x.vec)), codes: this.activeCodes.map((c) => Array.from(c)) },
    };
    fs.writeFileSync(path, JSON.stringify(obj));
  }
  static load(path: string): Tier1Index {
    const obj = JSON.parse(fs.readFileSync(path, 'utf8'));
    const idx = new Tier1Index(obj.D, obj.cfg);
    idx.quant = BinaryQuantizer.fromFlips(obj.D, obj.flips, obj.rounds);
    idx.centroids = obj.centroids.map((c: number[]) => Float32Array.from(c));
    idx.segments = obj.segments.map((s: any) => {
      const shards = new Map<number, Shard>();
      for (const sh of s.shards) {
        const vecs = sh.vecs.map((v: number[]) => Float32Array.from(v));
        const codes = sh.codes.map((c: number[]) => Uint32Array.from(c));
        const hnsw = new HNSW({ M: obj.cfg.M, efConstruction: obj.cfg.efConstruction, seed: obj.cfg.seed });
        const vmap = new Map<number, Float32Array>();
        sh.ids.forEach((id: number, i: number) => vmap.set(id, vecs[i]));
        hnsw.importGraph(sh.graph, vmap);
        shards.set(sh.centroid, { centroid: sh.centroid, ids: sh.ids, codes, vecs, hnsw });
      }
      return { shards, size: s.size };
    });
    idx.active = obj.active.ids.map((id: number, i: number) => ({ id, vec: Float32Array.from(obj.active.vecs[i]) }));
    idx.activeCodes = obj.active.codes.map((c: number[]) => Uint32Array.from(c));
    return idx;
  }
}