/**
 * 懵懂时空约束（方案 D L1：无混乱的数学保证）。
 *
 * 时间：Allen 区间代数（13 种 JEPD 关系）。工程上用**端点法**（pointizable / ORD-Horn 可处理子类）：
 *   把区间关系翻译成端点间的 <,=,> 约束，建序图查矛盾（环=矛盾）。
 *   定理（Nebel-Bürckert 1995）：ORD-Horn 子类上路径相容 ⇔ 可满足，O(n³) 可判定。
 *   端点法对可 pointize 的关系是充分必要的；不声称覆盖全 Allen（全代数 NP-完全）。
 *
 * 空间：RCC-8（8 种 JEPD 拓扑关系 + 组合表）做路径相容。
 *   轴对齐包围盒（AABB）可逐轴归约为 Allen 区间约束（可处理）。
 *   "无重叠"指无矛盾空间断言，不是物理不共置（共置可能）。
 */

import type { QuJian, KongJian } from './meng-dong-shi-jie.js';

/* ───────── Allen 13 关系 ───────── */
export type AllenRel = 'b' | 'bi' | 'm' | 'mi' | 'o' | 'oi' | 's' | 'si' | 'd' | 'di' | 'f' | 'fi' | 'eq';
export const ALLEN_13: AllenRel[] = ['b', 'bi', 'm', 'mi', 'o', 'oi', 's', 'si', 'd', 'di', 'f', 'fi', 'eq'];

/** 由两个具体区间判定唯一 Allen 关系（JEPD：恰属其一）。区间须有效。 */
export function allenGuanXi(I: QuJian, J: QuJian): AllenRel | null {
  const [a, b] = I, [c, d] = J;
  if (a === null || b === null || c === null || d === null) return null;
  if (b < c) return 'b';
  if (a > d) return 'bi';
  if (b === c) return 'm';
  if (a === d) return 'mi';
  if (a === c && b === d) return 'eq';
  if (a === c && b < d) return 's';
  if (a === c && b > d) return 'si';
  if (b === d && a > c) return 'f';
  if (b === d && a < c) return 'fi';
  if (a > c && b < d) return 'd';
  if (a < c && b > d) return 'di';
  if (a < c && b > c && b < d) return 'o';
  if (a > c && a < d && b > d) return 'oi';
  return null;
}

/**
 * 端点约束：把 Allen 关系翻译成 4 端点 (s1,e1,s2,e2) 间的序约束。
 * 用 0=s1,1=e1,2=s2,3=e2；约束 {a,b,op} op∈{'<','='}（'>' 转成反向 '<'）。
 * 这些关系都是 pointizable（ORD-Horn），端点法充分必要。
 */
type Dian约束 = { a: number; b: number; op: '<' | '=' };
export function allenDuanDianYueShu(rel: AllenRel): Dian约束[] {
  // 区间自身约束 s1<e1, s2<e2 由调用方加（有效区间）
  switch (rel) {
    case 'b': return [{ a: 1, b: 2, op: '<' }];                       // e1 < s2
    case 'bi': return [{ a: 3, b: 0, op: '<' }];                      // e2 < s1
    case 'm': return [{ a: 1, b: 2, op: '=' }];                       // e1 = s2
    case 'mi': return [{ a: 3, b: 0, op: '=' }];                      // e2 = s1
    case 'eq': return [{ a: 0, b: 2, op: '=' }, { a: 1, b: 3, op: '=' }];
    case 's': return [{ a: 0, b: 2, op: '=' }, { a: 1, b: 3, op: '<' }];
    case 'si': return [{ a: 0, b: 2, op: '=' }, { a: 3, b: 1, op: '<' }];
    case 'f': return [{ a: 1, b: 3, op: '=' }, { a: 2, b: 0, op: '<' }];
    case 'fi': return [{ a: 1, b: 3, op: '=' }, { a: 0, b: 2, op: '<' }];
    case 'd': return [{ a: 2, b: 0, op: '<' }, { a: 1, b: 3, op: '<' }];
    case 'di': return [{ a: 0, b: 2, op: '<' }, { a: 3, b: 1, op: '<' }];
    case 'o': return [{ a: 0, b: 2, op: '<' }, { a: 2, b: 1, op: '<' }, { a: 1, b: 3, op: '<' }];
    case 'oi': return [{ a: 2, b: 0, op: '<' }, { a: 0, b: 3, op: '<' }, { a: 3, b: 1, op: '<' }];
  }
}

/**
 * 时间约束网络相容性（端点法）。
 * intervals：各区间（须有效）；constraints：(i,j,rel) 列表。
 * 建端点序图：'<' 为有向边，'=' 合并节点；查 strict 环 ⇒ 矛盾。
 * 返回 {consistent, conflict?}。可处理子类上充分必要。
 */
export function shiJianXiangRong(
  intervals: QuJian[],
  constraints: Array<{ i: number; j: number; rel: AllenRel }>,
): { consistent: boolean; conflict?: string } {
  // 端点编号：区间 k 的 s=2k, e=2k+1
  const n = intervals.length * 2;
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]!]!; x = parent[x]!; } return x; };
  const unionEq = (a: number, b: number) => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  const lt: Array<[number, number]> = [];
  // 有效区间自身 s<e
  for (let k = 0; k < intervals.length; k++) {
    const q = intervals[k]!;
    if (q[0] === null || q[1] === null || q[0] > q[1]) return { consistent: false, conflict: `区间${k}无效` };
    if (q[0] === q[1]) unionEq(2 * k, 2 * k + 1); else lt.push([2 * k, 2 * k + 1]);
  }
  for (const c of constraints) {
    if (c.i < 0 || c.j < 0 || c.i >= intervals.length || c.j >= intervals.length) return { consistent: false, conflict: '约束索引越界' };
    // 把区间 i 的端点 0/1 映射到 2i/2i+1，区间 j 的 2/3 映射到 2j/2j+1
    const map = (p: number) => (p < 2 ? 2 * c.i + p : 2 * c.j + (p - 2));
    for (const dc of allenDuanDianYueShu(c.rel)) {
      const a = map(dc.a), b = map(dc.b);
      if (dc.op === '=') unionEq(a, b); else lt.push([a, b]);
    }
  }
  // 在商集上建 strict 图查环
  const adj = new Map<number, Set<number>>();
  for (const [a, b] of lt) {
    const ra = find(a), rb = find(b);
    if (ra === rb) return { consistent: false, conflict: 'strict 约束与等价矛盾（x<x）' };
    if (!adj.has(ra)) adj.set(ra, new Set());
    adj.get(ra)!.add(rb);
  }
  // DFS 查环
  const state = new Map<number, number>(); // 0未访1在栈2完成
  let cycle = false;
  const dfs = (u: number) => {
    state.set(u, 1);
    for (const v of adj.get(u) || []) {
      const s = state.get(v) || 0;
      if (s === 1) { cycle = true; return; }
      if (s === 0) dfs(v);
      if (cycle) return;
    }
    state.set(u, 2);
  };
  for (const u of adj.keys()) { if ((state.get(u) || 0) === 0) dfs(u); if (cycle) break; }
  return cycle ? { consistent: false, conflict: '时间序图有环（矛盾）' } : { consistent: true };
}

/* ───────── RCC-8 空间拓扑 ───────── */
export type Rcc8 = 'DC' | 'EC' | 'PO' | 'EQ' | 'TPP' | 'NTPP' | 'TPPi' | 'NTPPi';
export const RCC8: Rcc8[] = ['DC', 'EC', 'PO', 'EQ', 'TPP', 'NTPP', 'TPPi', 'NTPPi'];

/** AABB 逐轴区间关系 → 粗略 RCC-8（包含/相等/相交/相离）。精确拓扑需区域，这里用盒近似。 */
export function aabbRcc8(A: KongJian, B: KongJian): Rcc8 | null {
  if (!A.chang || !A.kuan || !A.gao || !B.chang || !B.kuan || !B.gao) return null;
  const ax = [A.chang, A.kuan, A.gao], bx = [B.chang, B.kuan, B.gao];
  let allEq = true, aInB = true, bInA = true, anyDisjoint = false, anyOverlap = false;
  for (let k = 0; k < 3; k++) {
    const a = ax[k]!, b = bx[k]!;
    if (a[0] === null || a[1] === null || b[0] === null || b[1] === null) return null;
    const [a0, a1] = a as [number, number], [b0, b1] = b as [number, number];
    if (a0 !== b0 || a1 !== b1) allEq = false;
    if (!(a0 >= b0 && a1 <= b1)) aInB = false;
    if (!(b0 >= a0 && b1 <= a1)) bInA = false;
    if (a1 < b0 || b1 < a0) anyDisjoint = true;
    if (a0 < b1 && b0 < a1) anyOverlap = true;
  }
  if (allEq) return 'EQ';
  if (anyDisjoint) return 'DC';
  if (aInB && !bInA) return 'NTPP';
  if (bInA && !aInB) return 'NTPPi';
  if (anyOverlap) return 'PO';
  return 'EC';
}

/** RCC-8 组合表（弱组合，用于路径相容）。返回复合后可能关系集。 */
const RCC8_COMP: Record<Rcc8, Partial<Record<Rcc8, Rcc8[]>>> = {
  DC: { DC: RCC8, EC: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], PO: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], EQ: ['DC'], TPP: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], NTPP: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], TPPi: ['DC'], NTPPi: ['DC'] },
  EC: { DC: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], EC: ['DC', 'EC', 'PO', 'EQ', 'TPP', 'TPPi'], PO: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], EQ: ['EC'], TPP: ['EC', 'PO', 'TPP', 'NTPP'], NTPP: ['PO', 'TPP', 'NTPP'], TPPi: ['DC', 'EC'], NTPPi: ['DC'] },
  PO: { DC: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], EC: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], PO: RCC8, EQ: ['PO'], TPP: ['PO', 'TPP', 'NTPP'], NTPP: ['PO', 'TPP', 'NTPP'], TPPi: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], NTPPi: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'] },
  EQ: { DC: ['DC'], EC: ['EC'], PO: ['PO'], EQ: ['EQ'], TPP: ['TPP'], NTPP: ['NTPP'], TPPi: ['TPPi'], NTPPi: ['NTPPi'] },
  TPP: { DC: ['DC'], EC: ['DC', 'EC'], PO: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], EQ: ['TPP'], TPP: ['TPP', 'NTPP'], NTPP: ['NTPP'], TPPi: ['DC', 'EC', 'PO', 'EQ', 'TPP', 'TPPi'], NTPPi: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'] },
  NTPP: { DC: ['DC'], EC: ['DC'], PO: ['DC', 'EC', 'PO', 'TPP', 'NTPP'], EQ: ['NTPP'], TPP: ['NTPP'], NTPP: ['NTPP'], TPPi: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], NTPPi: ['DC', 'EC', 'PO', 'EQ', 'TPP', 'TPPi', 'NTPP', 'NTPPi'] },
  TPPi: { DC: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], EC: ['EC', 'PO', 'TPPi', 'NTPPi'], PO: ['PO', 'TPPi', 'NTPPi'], EQ: ['TPPi'], TPP: ['PO', 'EQ', 'TPP', 'TPPi'], NTPP: ['PO', 'TPP', 'NTPP'], TPPi: ['TPPi', 'NTPPi'], NTPPi: ['NTPPi'] },
  NTPPi: { DC: ['DC', 'EC', 'PO', 'TPPi', 'NTPPi'], EC: ['PO', 'TPPi', 'NTPPi'], PO: ['PO', 'TPPi', 'NTPPi'], EQ: ['NTPPi'], TPP: ['PO', 'TPP', 'NTPP'], NTPP: ['PO', 'EQ', 'TPP', 'TPPi', 'NTPP', 'NTPPi'], TPPi: ['NTPPi'], NTPPi: ['NTPPi'] },
};

/** RCC-8 路径相容：对三元组 (i,j,k) 收紧 R(i,k) ⊆ R(i,j)∘R(j,k)。返回是否相容（无空约束）。 */
export function kongJianXiangRong(n: number, constraints: Array<{ i: number; j: number; rel: Rcc8[] }>): { consistent: boolean } {
  // 约束矩阵：允许关系集
  const M: Rcc8[][][] = Array.from({ length: n }, () => Array.from({ length: n }, () => [...RCC8]));
  for (let i = 0; i < n; i++) M[i]![i] = ['EQ'];
  const inv = (r: Rcc8): Rcc8 => ({ DC: 'DC', EC: 'EC', PO: 'PO', EQ: 'EQ', TPP: 'TPPi', NTPP: 'NTPPi', TPPi: 'TPP', NTPPi: 'NTPP' }[r] as Rcc8);
  for (const c of constraints) {
    M[c.i]![c.j] = [...c.rel];
    M[c.j]![c.i] = c.rel.map(inv);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
      if (i === j || j === k || i === k) continue;
      // 复合 R(i,j)∘R(j,k)
      const comp = new Set<Rcc8>();
      for (const a of M[i]![j]!) for (const b of M[j]![k]!) for (const c of (RCC8_COMP[a]?.[b] || [])) comp.add(c);
      const before = M[i]![k]!.length;
      M[i]![k] = M[i]![k]!.filter((r) => comp.has(r));
      if (M[i]![k]!.length === 0) return { consistent: false };
      if (M[i]![k]!.length !== before) changed = true;
    }
  }
  return { consistent: true };
}

/* ───────── R508：区间算术（包含单调性定理保证包络）＋ Umeyama 相似对齐 ───────── */
/** 区间加：[a,b]+[c,d]=[a+c,b+d]（端点独立，无依赖问题） */
export function quJianJia(a: QuJian, b: QuJian): QuJian { return [a[0]! + b[0]!, a[1]! + b[1]!]; }
/** 区间减：[a,b]-[c,d]=[a-d,b-c] */
export function quJianJian(a: QuJian, b: QuJian): QuJian { return [a[0]! - b[1]!, a[1]! - b[0]!]; }
/** 区间乘：四端点积取 min/max（精确包络） */
export function quJianCheng(a: QuJian, b: QuJian): QuJian {
  const p = [a[0]! * b[0]!, a[0]! * b[1]!, a[1]! * b[0]!, a[1]! * b[1]!];
  return [Math.min(...p), Math.max(...p)];
}
/** 区间除：除区间含 0 ⇒ 无界（返回 null 表不可除）；否则四端点商取 min/max */
export function quJianChu(a: QuJian, b: QuJian): QuJian | null {
  if (b[0]! <= 0 && b[1]! >= 0) return null;
  const p = [a[0]! / b[0]!, a[0]! / b[1]!, a[1]! / b[0]!, a[1]! / b[1]!];
  return [Math.min(...p), Math.max(...p)];
}
/** 中心形式：mid±rad（供 affine/依赖追踪减膨胀） */
export function quJianZhongXin(a: QuJian): { mid: number; rad: number } { return { mid: (a[0]! + a[1]!) / 2, rad: (a[1]! - a[0]!) / 2 }; }
/**
 * R508 Umeyama 2D 相似对齐（闭式解）：求 s,θ,t 最小化 Σ||s·R·a_i+t-b_i||²。
 * 数学证明：复数表示下 s·e^{iθ} = Σ(b_i-b̄)·conj(a_i-ā) / Σ|a_i-ā|²（最小二乘闭式），t = b̄ - s·e^{iθ}·ā。
 * 分母>0（非退化）时唯一存在；故可行。返回 {scale, yaw, tx, ty}。
 */
export function umeyama2D(A: Array<[number, number]>, B: Array<[number, number]>): { scale: number; yaw: number; tx: number; ty: number } | null {
  const n = Math.min(A.length, B.length);
  if (n < 2) return null;
  let ax = 0, ay = 0, bx = 0, by = 0;
  for (let i = 0; i < n; i++) { ax += A[i]![0]; ay += A[i]![1]; bx += B[i]![0]; by += B[i]![1]; }
  ax /= n; ay /= n; bx /= n; by /= n;
  let numRe = 0, numIm = 0, den = 0;
  for (let i = 0; i < n; i++) {
    const ar = A[i]![0] - ax, ai = A[i]![1] - ay;
    const br = B[i]![0] - bx, bi = B[i]![1] - by;
    // (b)·conj(a) = (br+bi·i)(ar-ai·i) = (br·ar+bi·ai) + (bi·ar-br·ai)i
    numRe += br * ar + bi * ai;
    numIm += bi * ar - br * ai;
    den += ar * ar + ai * ai;
  }
  if (den <= 1e-12) return null;
  const sr = numRe / den, si = numIm / den;
  const scale = Math.hypot(sr, si);
  const yaw = Math.atan2(si, sr);
  return { scale, yaw, tx: bx - (sr * ax - si * ay), ty: by - (si * ax + sr * ay) };
}
