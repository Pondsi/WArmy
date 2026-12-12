/**
 * 会话层知识图谱（纯逻辑）：节点=用户每次对话，边=牛马执行/因果流转。
 *
 * 边推断规则（对齐产品给出的两个例子）：
 *  例1：1 写txt → 2 改成言情小说 → 3 改成武侠小说 → 4 扩容到300字
 *       期望 1→2、1→3、3→4。理由：2/3 同为「题材修改」，是并列分支（同父）；
 *       4 换成「长度修改」，不在同一槽位，接在最近一条 3 之后。
 *  例2：1 写武侠小说 → 2 男主18岁 → 3 女主28岁 → 4 男女主相遇于网吧
 *       期望 1→2、1→3、2→4、3→4。理由：2/3 同为「设定补充」，并列；
 *       4 含合并语义，收束当前所有开放分支。
 *
 * 设计取舍：
 *  - 启发式只做「结构猜边」，不伪装语义理解；有模型时可由上层传 model 边覆盖。
 *  - 折叠/流光都是纯函数，前端只负责画。
 */

export type TuPuBianLaiYuan = 'heuristic' | 'model' | 'mixed';

export interface TuPuJieDian {
  id: string;
  ts: number;
  text: string;
}

export interface TuPuBian {
  from: string;
  to: string;
}

export interface TuPu {
  nodes: TuPuJieDian[];
  edges: TuPuBian[];
  roots: string[];
  source: TuPuBianLaiYuan;
}

export type CaoFam = 'new' | 'modify' | 'add' | 'merge' | 'cont';

export interface CaoWei {
  fam: CaoFam;
  /** modify 的槽位子类（genre/length/style/other）；add 固定 add；其它为空 */
  zi: string;
  /** 规范化后的取值，用于判断"同类不同值 ⇒ 并列" */
  val: string;
}

const BIAO_DIAN = /[\s，。,.;；:：、!！?？"'“”‘’（）()【】[\]《》<>]/g;

export function guiYiWenBen(s: unknown): string {
  return String(s || '').replace(BIAO_DIAN, '').toLowerCase();
}

/** 题材词：决定 modify 的 genre 槽位 */
const TI_CAI = ['言情', '武侠', '科幻', '悬疑', '恐怖', '玄幻', '都市', '历史', '军事', '校园', '仙侠', '推理', '童话', '诗歌', '散文', '喜剧', '悲剧'];
/** 长度词：决定 length 槽位 */
const CHANG_DU = /(字|长度|篇幅|扩[容充展]?到|增加到|缩减到|压缩到|精简到|扩写|缩写)/;
/** 风格词 */
const FENG_GE = /(风格|语气|口吻|正式|口语|幽默|严肃|抒情|简洁|详细)/;

export function fenXiCaoWei(text: unknown): CaoWei {
  const s = String(text || '').trim();
  const g = guiYiWenBen(s);
  if (!g) return { fam: 'cont', zi: '', val: '' };

  /* 合并优先：出现并列主语/收束语义时，父边取当前全部开放分支 */
  const heBing = /(同时|都|两者|双方|结合|综合|合并|一起|相遇|碰面|对话|和|与)/.test(s);
  if (heBing && g.length >= 4) {
    /* "和/与"作为合并信号需要至少两个可指代主体，避免"和他聊聊"单独成图时误判 */
    return { fam: 'merge', zi: '', val: g.slice(0, 16) };
  }

  const gai = /(改成|换成|改为|换为|调整为|修改|改一下|变成|删掉|删去|去掉|缩小|放大|替换)/.test(s) || /(不要).{0,12}(要)/.test(s);
  const kuo = /(扩[容充展]?到|增加到|扩展到|缩减到|压缩到|精简到|扩写|缩写|字数|长度)/.test(s);
  if (gai || kuo) {
    const zi = TI_CAI.some((x) => s.includes(x)) ? 'genre' : CHANG_DU.test(s) ? 'length' : FENG_GE.test(s) ? 'style' : 'other';
    const val = TI_CAI.find((x) => s.includes(x)) || (zi === 'length' ? (g.match(/(\d+)/) || [''])[0] || g.slice(0, 12) : g.slice(0, 16));
    return { fam: 'modify', zi, val };
  }

  const bu = /(再|还|另外|以及|补充|加上|添加|加一个|增加|而且|并且|要|需要|必须|应该)/.test(s);
  if (bu) return { fam: 'add', zi: 'add', val: g.slice(0, 16) };

  const xin = /^(帮我|请|来|写|做|生成|创建|新建|画|设计|开始|找|查|安装|下载|整理|分析|总结|翻译)/.test(g);
  if (xin) return { fam: 'new', zi: '', val: g.slice(0, 16) };

  return { fam: 'cont', zi: '', val: g.slice(0, 16) };
}

/** 并列判定：modify 需同槽位不同值；add 只需不同值（男主/女主同属设定补充） */
export function shiBingLie(prev: CaoWei, cur: CaoWei): boolean {
  if (prev.fam !== cur.fam) return false;
  if (prev.val && cur.val && prev.val === cur.val) return false;
  if (cur.fam === 'add') return true;
  if (cur.fam === 'modify') return prev.zi === cur.zi;
  return false;
}

function chuBianJi(edges: TuPuBian[]): Set<string> {
  const s = new Set<string>();
  for (const e of edges) s.add(e.from);
  return s;
}

/** 当前开放分支（没有出边的节点），按输入顺序 */
function huoYueYeZi(nodes: TuPuJieDian[], edges: TuPuBian[]): string[] {
  const you = chuBianJi(edges);
  return nodes.filter((n) => !you.has(n.id)).map((n) => n.id);
}

/**
 * 启发式边推断。输入按时间升序。
 * 返回的边满足：每条边 from 在 to 之前（DAG，无环）。
 */
export function tuiDuanBian(nodes: TuPuJieDian[]): TuPuBian[] {
  const edges: TuPuBian[] = [];
  const info = new Map<string, { cw: CaoWei; fu: string[] }>();
  let prev: TuPuJieDian | null = null;
  for (const n of nodes) {
    if (!n || !n.id) continue;
    const cw = fenXiCaoWei(n.text);
    let fu: string[] = [];
    if (!prev) {
      fu = [];
    } else if (cw.fam === 'merge') {
      fu = huoYueYeZi(nodes.slice(0, nodes.indexOf(n)), edges);
      if (!fu.length) fu = [prev.id];
    } else {
      const pi = info.get(prev.id);
      if (pi && shiBingLie(pi.cw, cw)) fu = pi.fu.slice();
      else fu = [prev.id];
    }
    fu = fu.filter((x) => x && x !== n.id);
    for (const f of fu) edges.push({ from: f, to: n.id });
    info.set(n.id, { cw, fu });
    prev = n;
  }
  return edges;
}

/** 合法边过滤（模型输出不可信，必须落在已知节点且无自环/重复） */
export function guoLvBian(raw: unknown, nodeIds: string[]): TuPuBian[] {
  const ids = new Set(nodeIds);
  const out: TuPuBian[] = [];
  const seen = new Set<string>();
  const arr = Array.isArray(raw) ? raw : [];
  for (const x of arr) {
    if (!x || typeof x !== 'object') continue;
    const from = String((x as { from?: unknown }).from || '');
    const to = String((x as { to?: unknown }).to || '');
    if (!ids.has(from) || !ids.has(to) || from === to) continue;
    const k = from + '\u0000' + to;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ from, to });
  }
  return wuHuan(out) ? out : [];
}

/** 无环检测（拓扑排序成功即无环） */
export function wuHuan(edges: TuPuBian[]): boolean {
  const deg = new Map<string, number>();
  const next = new Map<string, string[]>();
  for (const e of edges) {
    deg.set(e.to, (deg.get(e.to) || 0) + 1);
    if (!deg.has(e.from)) deg.set(e.from, deg.get(e.from) || 0);
    const a = next.get(e.from) || [];
    a.push(e.to);
    next.set(e.from, a);
  }
  const q = [...deg.entries()].filter(([, d]) => d === 0).map(([k]) => k);
  let n = 0;
  while (q.length) {
    const k = q.shift()!;
    n++;
    for (const t of next.get(k) || []) {
      const d = (deg.get(t) || 0) - 1;
      deg.set(t, d);
      if (d === 0) q.push(t);
    }
  }
  return n === deg.size;
}

export function gouJianTuPu(nodes: TuPuJieDian[], edges?: TuPuBian[], source: TuPuBianLaiYuan = 'heuristic'): TuPu {
  const ids = nodes.map((n) => n.id);
  let bi = edges ? guoLvBian(edges, ids) : [];
  if (!bi.length) bi = tuiDuanBian(nodes);
  const youRu = new Set(bi.map((e) => e.to));
  return { nodes, edges: bi, roots: ids.filter((x) => !youRu.has(x)), source: edges && bi.length ? source : 'heuristic' };
}

/* ───────────────────────── 折叠 ───────────────────────── */

export interface ZheDieJieGuo {
  nodes: TuPuJieDian[];
  edges: TuPuBian[];
  /** 集合节点 id → 被收进去的原始节点 id（含折叠根自身） */
  groups: Record<string, string[]>;
  /** 原始节点 → 所属集合节点 */
  owner: Record<string, string>;
}

export const JI_HE_QIAN_ZHUI = 'set:';

/** 收集折叠根的全部后代（只沿出边），遇到其它折叠根也一并收进去（外层优先） */
function shouJiHouDai(root: string, edges: TuPuBian[]): string[] {
  const next = new Map<string, string[]>();
  for (const e of edges) {
    const a = next.get(e.from) || [];
    a.push(e.to);
    next.set(e.from, a);
  }
  const out = new Set<string>([root]);
  const st = [root];
  while (st.length) {
    const k = st.pop()!;
    for (const t of next.get(k) || []) if (!out.has(t)) { out.add(t); st.push(t); }
  }
  return [...out];
}

/**
 * 折叠：把 collapsed 根以下的整棵子树收成 `set:<root>` 集合节点。
 * 规则（产品）：其它节点若原本指向被收进去的节点，改成指向集合节点。
 */
export function jiSuanZheDie(nodes: TuPuJieDian[], edges: TuPuBian[], collapsed: string[]): ZheDieJieGuo {
  const valid = new Set(nodes.map((n) => n.id));
  const roots = [...new Set(collapsed.filter((x) => valid.has(x)))];
  if (!roots.length) return { nodes, edges, groups: {}, owner: {} };

  const owner: Record<string, string> = {};
  const groups: Record<string, string[]> = {};
  for (const r of roots) {
    /* 已被更外层收走的节点不再单独成组 */
    if (owner[r]) continue;
    const set = shouJiHouDai(r, edges);
    const sid = JI_HE_QIAN_ZHUI + r;
    groups[sid] = set;
    for (const id of set) if (!owner[id]) owner[id] = sid;
  }

  const yuanRen = new Map(nodes.map((n) => [n.id, n]));
  const visible: TuPuJieDian[] = [];
  const setNodes = new Map<string, TuPuJieDian>();
  for (const n of nodes) {
    const o = owner[n.id];
    if (!o) { visible.push(n); continue; }
    if (!setNodes.has(o)) {
      const gen = yuanRen.get(o.slice(JI_HE_QIAN_ZHUI.length)) || n;
      const dn: TuPuJieDian = { id: o, ts: gen.ts, text: '' };
      setNodes.set(o, dn);
    }
  }
  for (const dn of setNodes.values()) visible.push(dn);
  /* 保持原始顺序：集合节点插在它的根节点位置（前端按 ts 排序亦可） */
  visible.sort((a, b) => (a.ts - b.ts) || a.id.localeCompare(b.id));

  const out: TuPuBian[] = [];
  const seen = new Set<string>();
  for (const e of edges) {
    const from = owner[e.from] || e.from;
    const to = owner[e.to] || e.to;
    if (from === to) continue;
    const k = from + '\u0000' + to;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ from, to });
  }
  return { nodes: visible, edges: out, groups, owner };
}

/* ───────────────────────── 流光路径 ───────────────────────── */

export interface LiuDongJieGuo {
  /** 按播放顺序排列的边：先上游（父→我），再下游（我往下的全部） */
  edges: TuPuBian[];
  /** 边的分组边界：上游条数，前端可以先播完上游再播下游 */
  shangYou: number;
}

/**
 * 点击节点的光流路径：
 *  - 上游：所有直接父边（上一层可能有多个，都算）；
 *  - 下游：从该节点出发的全部可达边（分叉的每条分支都流到末端）。
 * 没有箭头的线（不在 edges 里的连接）不参与。
 */
export function jiSuanLiuDong(edges: TuPuBian[], nodeId: string): LiuDongJieGuo {
  const id = String(nodeId || '');
  if (!id) return { edges: [], shangYou: 0 };
  const shang = edges.filter((e) => e.to === id);
  const next = new Map<string, string[]>();
  const byKey = new Map<string, TuPuBian>();
  for (const e of edges) {
    const a = next.get(e.from) || [];
    a.push(e.to);
    next.set(e.from, a);
    byKey.set(e.from + '\u0000' + e.to, e);
  }
  const xia: TuPuBian[] = [];
  const seen = new Set<string>([id]);
  const q = [id];
  while (q.length) {
    const k = q.shift()!;
    for (const t of next.get(k) || []) {
      const e = byKey.get(k + '\u0000' + t);
      if (e) xia.push(e);
      if (!seen.has(t)) { seen.add(t); q.push(t); }
    }
  }
  return { edges: [...shang, ...xia], shangYou: shang.length };
}

/** 从原始节点集合里提取用户对话节点（按时间升序、去重同一毫秒） */
export function tiQuJieDian(rows: Array<{ id?: unknown; ts?: unknown; text?: unknown; role?: unknown; system?: unknown }>): TuPuJieDian[] {
  const out: TuPuJieDian[] = [];
  const seen = new Set<string>();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || r.role !== 'wo' || r.system) continue;
    const id = String(r.id || '');
    if (!id || seen.has(id)) continue;
    const text = String(r.text || '').trim();
    if (!text) continue;
    seen.add(id);
    out.push({ id, ts: Number(r.ts) || 0, text });
  }
  out.sort((a, b) => (a.ts - b.ts) || a.id.localeCompare(b.id));
  return out;
}
