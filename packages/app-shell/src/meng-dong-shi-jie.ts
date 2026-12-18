/**
 * 懵懂世界模型核心（方案 D，R491 落地）。
 *
 * 主人拍板的语义（不可改）：
 *  - 原点＝第一次建立第一个事物坐标时牛马自身的坐标；所有坐标是**相对刻度/比较关系**，非现实绝对值。
 *  - 六维：长/宽/高（空间区间，可选）、时间（双时态）、情感好恶（离散点 {好恶度,强度}）、可信度（四元组）。
 *  - **坐标可缺位**（甚至全空），但**格式必须存在、对每个事物统一**；能填先填，总结时修正。
 *  - **提取式接地**：所有事物必须来自聊天原文（原文即证据），完全自主、无人工检查。
 *  - 可信度四元组 {整体可能性, 体验次数, 听说次数, 推论后可能性}，整体可能性＝**自动聚合（选项 A）**。
 *  - 情感 {好恶度, 强度} **二者正交**：好恶度＝效价 valence（连续，零中性），强度＝激活 arousal（≥0）。
 *
 * 数学依据见 RESEARCH-R487：等价类（唯一）、Allen ORD-Horn/RCC-8（无混乱）、
 * 层上同调 H¹=0（局部相容⇒全局）、持续同调 H0/H1（重叠/缺失）、自由能（反哺）、AGM/NARS（无虚假）。
 * 本模块是纯逻辑（不读盘不联网），存储/模型由调用方注入，便于门禁独立断言。
 */

/* ───────── 测量尺度（Stevens 1946）：每维声明，运算须合规 ───────── */
export type CeLiangChiDu = 'nominal' | 'ordinal' | 'interval' | 'ratio';
/** 各维的测量尺度（C4）：空间/时间=区间，情感好恶度=区间(零中性)、强度=比率，可信度计数=比率、可能性=比率 */
export const WEI_CHI_DU: Record<string, CeLiangChiDu> = {
  chang: 'interval', kuan: 'interval', gao: 'interval',
  validTime: 'interval',
  valence: 'interval', arousal: 'ratio',
  experienceCount: 'ratio', hearsayCount: 'ratio',
  overall: 'ratio', inferred: 'ratio',
};
/** 序数尺度禁止均值/距离/比率（Stevens）；区间尺度禁比率；比率尺度全允许。返回是否允许该运算。 */
export function yunSuanHeFa(scale: CeLiangChiDu, op: 'order' | 'diff' | 'mean' | 'ratio' | 'distance'): boolean {
  const rank = { nominal: 0, ordinal: 1, interval: 2, ratio: 3 }[scale];
  const need = { order: 1, diff: 2, mean: 2, distance: 2, ratio: 3 }[op];
  return rank >= need;
}

/* ───────── BFO-lite 本体分类（C5：对象/事件/关系/属性） ───────── */
export type ShiWuLeiXing = 'object' | 'event' | 'relation' | 'attribute';
/** 对象有空间广延；事件有时间广延+参与者；关系连接实体；属性依附实体。六维按类型选用，不强求都有长宽高。 */
export const LEI_XING_TE_ZHENG: Record<ShiWuLeiXing, { spatial: boolean; temporal: boolean }> = {
  object: { spatial: true, temporal: true },
  event: { spatial: false, temporal: true },
  relation: { spatial: false, temporal: true },
  attribute: { spatial: false, temporal: false },
};

/* ───────── 区间（可缺位） ───────── */
export type QuJian = [number | null, number | null];
export const KONG_QU_JIAN: QuJian = [null, null];
export function quJianYouXiao(q: QuJian): boolean {
  return q[0] !== null && q[1] !== null && q[0] <= q[1];
}
export function quJianQueWei(q: QuJian): boolean { return q[0] === null && q[1] === null; }

/* ───────── 空间（R507：四形态**同时共存**、各自可空缺；大小/形状/位置/模糊区域互不排斥） ───────── */
export interface KongJian {
  chang?: QuJian; kuan?: QuJian; gao?: QuJian;          // 大小：AABB 三轴区间
  half?: [number, number, number]; yaw?: number;        // 形状：有向盒半轴+朝向
  position?: [number, number, number];                  // 位置：在哪里（点）
  center?: [number, number, number]; radius?: number;   // 模糊区域：点+半径
}
export const KONG_JIAN: KongJian = {};
/** 空间是否有任一形态（全缺位=none） */
export function kongJianYouXiao(k: KongJian): boolean {
  return !!(k && (k.chang || k.kuan || k.gao || k.half || k.position || k.center));
}
/** 空间已填形态列表（供展示/覆盖度） */
export function kongJianXingTai(k: KongJian): string[] {
  const r: string[] = [];
  if (k.chang || k.kuan || k.gao) r.push('大小');
  if (k.half) r.push('形状');
  if (k.position) r.push('位置');
  if (k.center) r.push('区域');
  return r;
}

/* ───────── 双时态（C3：valid time 可多区间 + transaction time） ───────── */
export interface ShuangShiTai {
  valid: QuJian[];      // 存在时间段（可多区间、可缺位）
  transaction: number;  // 记录时间（何时得知/修改，provenance 的一部分）
}
export function kongShiTai(now: number): ShuangShiTai { return { valid: [], transaction: now }; }

/* ───────── 情感点（C2：{好恶度, 强度} 正交；属性×场景的关系性评价） ───────── */
export interface QingGanDian {
  attr: string;     // 事物固有属性（如咖啡的苦味）
  scene: string;    // 特定场景（经常出现/关联的场景）
  valence: number;  // 好恶度：连续效价，零=中性，正=喜欢，负=讨厌（区间尺度）
  arousal: number;  // 强度：激活/强烈程度，≥0，与方向独立（比率尺度）
}
/** 好恶度与强度正交：valence 管方向+程度，arousal 管激活。例：平静略喜欢(+0.3,低) vs 狂热喜爱(+0.9,高)。 */
export function qingGanHeFa(p: QingGanDian): boolean {
  return Number.isFinite(p.valence) && Number.isFinite(p.arousal) && p.arousal >= 0;
}

/* ───────── 可信度四元组（C1 选项A自动聚合；R507 推论改为**去重计数+置信**） ───────── */
export interface TuiLunJiLu {
  basis: string[];      // 依据证据标识（span/msgId）；同一证据集只算一次
  reasoning: string;    // 推理链
  confidence: number;   // 推论置信度 [0,1]
}
export interface KeXinDu {
  overall: number;         // 整体可能性 [0,1]（自动聚合得出）
  experienceCount: number; // 亲自尝试/体验次数（比率，真零）
  hearsayCount: number;    // 听说/被告知次数（比率，真零）
  inferred: number;        // 推论后可能性 [0,1]（由 inferences 置信聚合得出）
  inferences: TuiLunJiLu[]; // 推论记录（去重计数来源）
  conflict: number;        // R508：DS 冲突度 K∈[0,1]（体验与听说对立程度）
  defeated: DefeaterJiLu[]; // R508：被推翻留痕（AGM 收缩迹）
  // 内部证据计数（用于聚合与置信导出）
  experiencePos: number; experienceNeg: number;
  hearsayPos: number; hearsayNeg: number;
}
export interface DefeaterJiLu { at: number; overall: number; by: string; reason: string }
export function kongKeXin(): KeXinDu {
  return { overall: 0.5, experienceCount: 0, hearsayCount: 0, inferred: 0.5, inferences: [], conflict: 0, defeated: [], experiencePos: 0, experienceNeg: 0, hearsayPos: 0, hearsayNeg: 0 };
}
/** 推论次数＝**不同证据集**的个数（同证据集中间多次推论只算一次） */
export function tuiLunCiShu(k: KeXinDu): number {
  const sets = new Set((k.inferences || []).map((x) => [...(x.basis || [])].sort().join('|')));
  return sets.size;
}
/** 推论聚合置信＝各推论置信均值（无推论退 0.5） */
export function tuiLunJuHeZhiXin(k: KeXinDu): number {
  const list = k.inferences || [];
  if (!list.length) return 0.5;
  return list.reduce((s, x) => s + Math.max(0, Math.min(1, x.confidence)), 0) / list.length;
}
/** 添加推论：同证据集去重（合并置信取较高），不同证据集新增一次 */
export function jiaTuiLun(k: KeXinDu, t: TuiLunJiLu): KeXinDu {
  const key = [...(t.basis || [])].sort().join('|');
  const list = [...(k.inferences || [])];
  const i = list.findIndex((x) => [...(x.basis || [])].sort().join('|') === key);
  if (i >= 0) { const cur = list[i]!; list[i] = { basis: t.basis || cur.basis, reasoning: t.reasoning || cur.reasoning, confidence: Math.max(cur.confidence, t.confidence) }; }
  else list.push({ basis: t.basis || [], reasoning: t.reasoning, confidence: t.confidence });
  return { ...k, inferences: list };
}
/** 来源可靠性权重（体验 > 可信听说 > 非严格推论），随证据量调整。 */
export const LAI_YUAN_QUAN_ZHONG = { experience: 1.0, hearsay: 0.6, inference: 0.35 };
const K_ZHI_XIN = 2; // NARS 置信参数 c = w/(w+k)

/**
 * 选项 A 自动聚合：overall = 加权(体验频率, 听说频率, 推论可能性)。
 * 权重按来源可靠性 × 证据量（证据越多该来源越主导）；无证据时退化为推论/中性。
 * 置信度（隐式）= 总证据量 w 的函数 c=w/(w+k)，不需另存——区分无知(w=0)与证据均衡(w大)。
 */
export function juHeKeXin(k: KeXinDu): KeXinDu {
  const we = k.experienceCount, wh = k.hearsayCount;
  const fe = (we > 0) ? k.experiencePos / we : null;
  const fh = (wh > 0) ? k.hearsayPos / wh : null;
  // 权重 = 来源可靠性 × 证据量；推论按去重次数计权
  const wE = LAI_YUAN_QUAN_ZHONG.experience * we;
  const wH = LAI_YUAN_QUAN_ZHONG.hearsay * wh;
  const wI = LAI_YUAN_QUAN_ZHONG.inference * Math.max(1, tuiLunCiShu(k));
  const inferred = (k.inferences && k.inferences.length) ? tuiLunJuHeZhiXin(k) : k.inferred;
  const parts: Array<[number, number]> = [];
  if (fe !== null) parts.push([wE, fe]);
  if (fh !== null) parts.push([wH, fh]);
  parts.push([wI, inferred]);
  /* R508 数学证明：logit:(0,1)→ℝ 双射，clamp 保证定义域；加权均值有限；sigmoid:ℝ→(0,1)。
     故对数几率池化是**全函数**（无除零），优于线性加权平均（掩盖冲突）与 Dempster（K=1 无定义）。 */
  const EPS = 1e-6;
  const cl = (p: number) => Math.max(EPS, Math.min(1 - EPS, p));
  const logit = (p: number) => Math.log(cl(p) / (1 - cl(p)));
  const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
  let L = 0, wSum = 0;
  for (const [w, p] of parts) { L += w * logit(p); wSum += w; }
  const overall = wSum > 0 ? sigmoid(L / wSum) : 0.5;
  /* DS 冲突度 K = fe(1-fh)+(1-fe)fh ∈[0,1]；K→1 表全冲突（诊断用，池化仍全定义） */
  const conflict = (fe !== null && fh !== null) ? (fe * (1 - fh) + (1 - fe) * fh) : 0;
  return { ...k, inferred, overall, conflict };
}
/** R508：记录 defeater（被推翻留痕，AGM 收缩迹） */
export function jiLuDefeater(k: KeXinDu, by: string, reason: string, now: number): KeXinDu {
  return { ...k, defeated: [...(k.defeated || []), { at: now, overall: k.overall, by, reason }] };
}
/** 隐式置信度（NARS）：总证据量（体验+听说+去重推论）越大越自信；w=0 ⇒ c=0（无知）。 */
export function zhiXinDu(k: KeXinDu): number {
  const w = k.experienceCount + k.hearsayCount + tuiLunCiShu(k);
  return w / (w + K_ZHI_XIN);
}
/** 是否无知（无任何证据，含推论）——与"证据均衡但高置信"严格区分。 */
export function wuZhi(k: KeXinDu): boolean { return k.experienceCount + k.hearsayCount + tuiLunCiShu(k) === 0; }

/* ───────── 接地（C8 必须来自聊天原文；R507 加证据来源+推论置信） ───────── */
export type ZhengJuLaiYuan = 'experience' | 'hearsay' | 'inference';
export interface JieDi {
  msgId: string;   // 来源消息 id
  span: string;    // 聊天原文片段（证据）
  source?: ZhengJuLaiYuan; // 亲自经历/听说/推论
  confidence?: number;     // 推论置信度 [0,1]（source=inference 必填）
  reasoning?: string;      // 推论推理链（source=inference 必填）
}
/** 提取式接地校验：实体必须有非空原文 span；无接地拒绝。 */
export function jieDiYouXiao(g: JieDi[]): boolean {
  return Array.isArray(g) && g.length > 0 && g.every((x) => x && typeof x.span === 'string' && x.span.trim().length > 0 && typeof x.msgId === 'string' && x.msgId.length > 0);
}
/** 接地来源合法：inference 须带置信[0,1]+非空推理链；experience/hearsay 不需 */
export function jieDiLaiYuanHeFa(g: JieDi[]): boolean {
  return (g || []).every((x) => {
    if (x.source !== 'inference') return true;
    return Number.isFinite(x.confidence) && (x.confidence as number) >= 0 && (x.confidence as number) <= 1 && typeof x.reasoning === 'string' && x.reasoning.trim().length > 0;
  });
}
/** 校验实体名/指称是否出现在原文 span 中（接地一致性）。允许指称（如"朋友"）细节缺位。 */
export function mingChengJieDi(name: string, g: JieDi[]): boolean {
  if (!name) return false;
  return g.some((x) => x.span.includes(name));
}

/* ───────── 推论事物（R492：允许基于原文/其他来源推理得到的事物，严禁凭空创造） ───────── */
export type ShiWuLaiYuan = 'extracted' | 'inferred';
export interface TuiLun {
  reasoning: string;                       // 推理链（必须非空）
  basis: 'original-text' | 'other-source'; // 推理依据来源
}
/**
 * 推论事物接地校验：与提取事物不同——名字**不必**字面出现在原文，
 * 但必须有**真实证据 span**（原文或其他来源）+ **非空推理链**。无证据/无推理 ⇒ 凭空 ⇒ 拒绝。
 */
export function tuiLunJieDiYouXiao(grounding: JieDi[], inference: TuiLun | undefined): boolean {
  if (!jieDiYouXiao(grounding)) return false;            // 证据 span 必须真实非空
  if (!inference || typeof inference.reasoning !== 'string' || !inference.reasoning.trim()) return false; // 推理链必须非空
  return inference.basis === 'original-text' || inference.basis === 'other-source';
}

/* ───────── 参考架（C11：版本 + 转移函数，处理原点漂移） ───────── */
export interface CanKaoJia {
  id: string;
  version: number;
  originAt: number;       // 建立时刻（首个事物时）
  originSelf: string;     // 原点＝当时牛马自身标识
  // 相对上一版的平移（转移函数）：新坐标 = 旧坐标 - delta
  delta: [number, number, number];
  scale?: number;                 // R508：相似变换缩放（>0）
  rot?: [number, number, number]; // R508：旋转 yaw/pitch/roll（弧度）
  parent?: string;
}
export function chuShiCanKaoJia(selfId: string, now: number): CanKaoJia {
  return { id: 'frame-0', version: 0, originAt: now, originSelf: selfId, delta: [0, 0, 0], scale: 1, rot: [0, 0, 0] };
}
/** R508 参考架相似转移：p' = s·R·p + t（相似变换群封闭）。数学证明：旋转正交、s>0、平移向量，
 *  复合仍为相似变换；故跨架换算封闭可行。默认 scale=1/rot=0 退化为纯平移（兼容旧架）。 */
export function zhuanYiZuoBiao(p: [number, number, number], from: CanKaoJia, to: CanKaoJia): [number, number, number] {
  const s = (to.scale ?? 1) / (from.scale ?? 1);
  const yaw = (to.rot?.[0] ?? 0) - (from.rot?.[0] ?? 0);
  const pitch = (to.rot?.[1] ?? 0) - (from.rot?.[1] ?? 0);
  const roll = (to.rot?.[2] ?? 0) - (from.rot?.[2] ?? 0);
  // R = Rz(yaw)·Ry(pitch)·Rx(roll)
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
  const R = [
    [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr],
    [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr],
    [-sp, cp * sr, cp * cr],
  ];
  const rp: [number, number, number] = [
    R[0]![0]! * p[0] + R[0]![1]! * p[1] + R[0]![2]! * p[2],
    R[1]![0]! * p[0] + R[1]![1]! * p[1] + R[1]![2]! * p[2],
    R[2]![0]! * p[0] + R[2]![1]! * p[1] + R[2]![2]! * p[2],
  ];
  const dx = to.delta[0] - from.delta[0], dy = to.delta[1] - from.delta[1], dz = to.delta[2] - from.delta[2];
  return [s * rp[0] - dx, s * rp[1] - dy, s * rp[2] - dz];
}

/* ───────── 统一实体格式（六维可空缺，但格式对每事物统一） ───────── */
export interface ShiWu {
  id: string;
  type: ShiWuLeiXing;
  name: string;
  grounding: JieDi[];          // 必须非空（提取式接地；推论事物为证据 span）
  origin: ShiWuLaiYuan;        // extracted=原文提取；inferred=推论（须证据+推理）
  inference?: TuiLun;          // 推论事物的推理链与依据
  spatial: KongJian;           // 可 none
  temporal: ShuangShiTai;      // valid 可空
  affect: QingGanDian[];       // 可空
  credibility: KeXinDu;        // 四元组
  frameId: string;             // 所属参考架
  relations: Array<{ kind: string; to: string; scope?: ShiWuScope }>;
  negations: FouDing[];         // R508：否定知识一等公民（apophatic，开放世界防误闭包）
  /** R525：作用域（三层+来源会话）。所有事物必须有明确分层（无默认层，走敏感度分层流程）。 */
  scope?: ShiWuScope;
  createdAt: number;
  updatedAt: number;
}
/** R525：统一作用域标记（知识库=懵懂同口径）。layer 必填语义由分层流程赋予；sourceSessionId 写清来自哪个会话。 */
export interface ShiWuScope {
  layer: 'session' | 'internal' | 'private';
  sourceSessionId?: string;
  projectIds?: string[];
}
export interface FouDing { what: string; reason: string; confidence: number }
/** R508：加否定知识（“不是X”）；开放世界下否定与肯定共存不矛盾 */
export function jiaFouDing(s: ShiWu, f: FouDing): ShiWu { return { ...s, negations: [...(s.negations || []), f] }; }
/** R508：查高置信否定（≥阈）——用于阻止误闭包断言 */
export function beiFouDing(s: ShiWu, what: string, yu = 0.7): FouDing | null {
  return (s.negations || []).find((f) => f.what === what && f.confidence >= yu) || null;
}
/** R508：好恶锚定校准（z-score 线性双射）：个体基线归一使跨主体可比；sigma=0 退 0 */
export function valenceGuiYi(points: QingGanDian[]): QingGanDian[] {
  if (!points.length) return [];
  const mu = points.reduce((s, p) => s + p.valence, 0) / points.length;
  const va = points.reduce((s, p) => s + (p.valence - mu) ** 2, 0) / points.length;
  const sigma = Math.sqrt(va);
  return points.map((p) => ({ ...p, valence: sigma > 1e-9 ? (p.valence - mu) / sigma : 0 }));
}

/** 统一格式工厂：任何事物都有完整六维格式，缺位用空值，不省略字段。 */
export function xinShiWu(args: {
  id: string; type: ShiWuLeiXing; name: string; grounding: JieDi[];
  frameId: string; now: number;
  origin?: ShiWuLaiYuan; inference?: TuiLun;
  spatial?: KongJian; temporal?: ShuangShiTai; affect?: QingGanDian[]; credibility?: KeXinDu;
  relations?: Array<{ kind: string; to: string; scope?: ShiWuScope }>;
  scope?: ShiWuScope;
}): ShiWu {
  const grounding = (args.grounding || []).map((g) => ({ ...g, source: g.source || 'hearsay' }));
  let cred: KeXinDu = { ...kongKeXin(), ...(args.credibility || {}), inferences: (args.credibility && args.credibility.inferences) || [] };
  /* 推论事物：把 inference 推理链注入为一条推论记录（basis=接地证据 span，置信默认 0.6） */
  if (args.origin === 'inferred' && args.inference && args.inference.reasoning) {
    cred = jiaTuiLun(cred, { basis: grounding.map((g) => g.span), reasoning: args.inference.reasoning, confidence: cred.inferred || 0.6 });
  }
  return {
    id: args.id, type: args.type, name: args.name,
    grounding,
    origin: args.origin || 'extracted',
    ...(args.inference ? { inference: args.inference } : {}),
    spatial: args.spatial || { ...KONG_JIAN },
    temporal: args.temporal || kongShiTai(args.now),
    affect: args.affect || [],
    credibility: juHeKeXin(cred),
    frameId: args.frameId,
    relations: args.relations || [],
    negations: [],
    ...(args.scope ? { scope: args.scope } : {}),
    createdAt: args.now, updatedAt: args.now,
  };
}

/* ───────── 覆盖度（C7：有界完备，显式度量缺失，不臆造） ───────── */
/** 六维覆盖度：非缺位的维度比例。情感/可信度按是否有有效内容计。 */
export function fuGaiDu(s: ShiWu): number {
  let filled = 0; const total = 6;
  if (kongJianYouXiao(s.spatial)) filled++;
  if (s.temporal.valid.some(quJianYouXiao)) filled++;
  if (s.affect.length > 0 && s.affect.every(qingGanHeFa)) filled++;
  if (!wuZhi(s.credibility)) filled++;
  if (s.name && jieDiYouXiao(s.grounding)) filled++;        // 名称+接地
  if (s.relations.length > 0) filled++;                      // 关系
  return filled / total;
}

/* ───────── 实体消解（定理1：等价类 + 传递闭包校验） ───────── */
export class ShiWuXiaoJie {
  private parent = new Map<string, string>();
  /** 并查集：合并两个指称为同一实体。 */
  union(a: string, b: string): void {
    const ra = this.find(a), rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
  find(a: string): string {
    if (!this.parent.has(a)) this.parent.set(a, a);
    let r = a;
    while (this.parent.get(r) !== r) r = this.parent.get(r)!;
    // 路径压缩
    let cur = a;
    while (this.parent.get(cur) !== cur) { const n = this.parent.get(cur)!; this.parent.set(cur, r); cur = n; }
    return r;
  }
  /** 等价类数量（＝实体数）。 */
  leiShu(): number { return new Set([...this.parent.keys()].map((k) => this.find(k))).size; }
  /** 传递闭包校验：若 a~b, b~c 则必须 a~c（并查集天然保证）；返回违反数（应=0）。 */
  chuanDiBiBaoWeiFan(edges: Array<[string, string]>): number {
    for (const [a, b] of edges) this.union(a, b);
    let bad = 0;
    for (const [a, b] of edges) if (this.find(a) !== this.find(b)) bad++;
    return bad;
  }
}

/* ───────── 世界模型存储（纯内存，落盘由调用方注入） ───────── */
export interface ShiJieMoXingYiLai {
  load?: () => { entities: ShiWu[]; frames: CanKaoJia[] };
  save?: (d: { entities: ShiWu[]; frames: CanKaoJia[] }) => void;
  now?: () => number;
  audit?: (op: string, detail: unknown) => void;
}
export class ShiJieMoXing {
  private entities = new Map<string, ShiWu>();
  private frames = new Map<string, CanKaoJia>();
  private xiaoJie = new ShiWuXiaoJie();
  private yiLai: ShiJieMoXingYiLai;
  private currentFrame: string;

  constructor(yiLai: ShiJieMoXingYiLai = {}, selfId = 'niuma') {
    this.yiLai = yiLai;
    const now = (yiLai.now || Date.now)();
    const data = yiLai.load?.();
    if (data) {
      for (const f of data.frames || []) this.frames.set(f.id, f);
      for (const e of data.entities || []) this.entities.set(e.id, e);
    }
    if (this.frames.size === 0) {
      const f = chuShiCanKaoJia(selfId, now);
      this.frames.set(f.id, f);
    }
    this.currentFrame = [...this.frames.keys()][0]!;
  }

  /** 加事物：必须接地（C8），否则拒绝（不臆造）。推论事物须证据+推理链。 */
  jiaShiWu(s: ShiWu): { ok: true } | { ok: false; reason: string } {
    if (s.origin === 'inferred') {
      if (!tuiLunJieDiYouXiao(s.grounding, s.inference)) {
        this.yiLai.audit?.('mengdong.reject-fabricated', { id: s.id, name: s.name });
        return { ok: false, reason: 'fabricated（推论事物无证据span或无推理链，凭空创造，拒绝）' };
      }
    } else if (!jieDiYouXiao(s.grounding)) {
      this.yiLai.audit?.('mengdong.reject-ungrounded', { id: s.id, name: s.name });
      return { ok: false, reason: 'ungrounded（无聊天原文接地，拒绝入库）' };
    }
    if (!jieDiLaiYuanHeFa(s.grounding)) return { ok: false, reason: 'bad-grounding-source（推论接地缺置信/推理链）' };
    if (s.affect.some((p) => !qingGanHeFa(p))) return { ok: false, reason: 'bad-affect（好恶度/强度非法）' };
    s.credibility = juHeKeXin(s.credibility);
    this.entities.set(s.id, s);
    this.xiaoJie.union(s.id, s.id);
    this.persist();
    return { ok: true };
  }

  /** 消解：把两个指称合并为同一实体（等价类）。 */
  heBing(a: string, b: string): void { this.xiaoJie.union(a, b); this.persist(); }
  tongYiShiWu(a: string, b: string): boolean { return this.xiaoJie.find(a) === this.xiaoJie.find(b); }
  shiWuShu(): number { return this.xiaoJie.leiShu(); }

  qu(id: string): ShiWu | undefined { return this.entities.get(id); }
  quanBu(): ShiWu[] { return [...this.entities.values()]; }

  /** 关键词搜索（懵懂工具用）：在名称/属性/场景/接地原文中匹配。 */
  souSuo(keyword: string): ShiWu[] {
    const k = String(keyword || '').trim().toLowerCase();
    if (!k) return [];
    return this.quanBu().filter((s) =>
      s.name.toLowerCase().includes(k)
      || s.affect.some((p) => p.attr.toLowerCase().includes(k) || p.scene.toLowerCase().includes(k))
      || s.grounding.some((g) => g.span.toLowerCase().includes(k)));
  }

  /** 新参考架（原点漂移）：建立新版，记录转移。 */
  xinCanKaoJia(selfId: string, delta: [number, number, number]): CanKaoJia {
    const prev = this.frames.get(this.currentFrame)!;
    const f: CanKaoJia = {
      id: 'frame-' + (prev.version + 1), version: prev.version + 1,
      originAt: (this.yiLai.now || Date.now)(), originSelf: selfId,
      delta: [prev.delta[0] + delta[0], prev.delta[1] + delta[1], prev.delta[2] + delta[2]],
      parent: prev.id,
    };
    this.frames.set(f.id, f);
    this.currentFrame = f.id;
    this.persist();
    return f;
  }
  dangQianCanKaoJia(): CanKaoJia { return this.frames.get(this.currentFrame)!; }

  /** 覆盖度统计（有界完备度量）。 */
  fuGaiTongJi(): { avg: number; full: number; total: number } {
    const all = this.quanBu();
    if (!all.length) return { avg: 0, full: 0, total: 0 };
    const sum = all.reduce((s, e) => s + fuGaiDu(e), 0);
    return { avg: sum / all.length, full: all.filter((e) => fuGaiDu(e) === 1).length, total: all.length };
  }

  private persist(): void {
    try { this.yiLai.save?.({ entities: this.quanBu(), frames: [...this.frames.values()] }); } catch { /* noop */ }
  }
}
