/**
 * @warmy/knowledge-base — 名称驱动 + 事件驱动 + 证据锚点
 * 双向索引：实体↔事件；统一检索 knowledge_query
 */
import fs from 'node:fs';
import path from 'node:path';
/** 证据锚点只有一份定义（契约 v1.1）：以前这里自己写了一份、还少了 byteOffset */
import type { ZhengjuMaodian, ChengXuJingYan, ChengXuZhaoHuiShangXiaWen, ChengXuZhuangTai } from '@warmy/contracts';
export type { ZhengjuMaodian };

/** R231（方案 §9.4）：程序经验唯一准入谓词——所有模型可见出口共用这一份。
 *  无受权上下文默认隔离；普通旧知识（无 procedure）不受影响。 */
export function zhunRuChengXu(e: { procedure?: ChengXuJingYan }, ctx: ChengXuZhaoHuiShangXiaWen | null): boolean {
  const p = e.procedure;
  if (!p) return true;
  if (!ctx) return false;
  const yunXu = ctx.yunXuZhuangTai ?? ['validated'];
  if (!yunXu.includes(p.state)) return false;
  if (p.scope.taskFamily !== ctx.taskFamily) return false;
  if (p.scope.contractVersion !== ctx.contractVersion) return false;
  if (p.scope.inputSchemaHash !== ctx.inputSchemaHash) return false;
  if (p.expiresAt !== undefined && p.expiresAt < Date.now()) return false;
  return p.scope.requiredCapabilities.every((c) => ctx.capabilities.includes(c));
}
/** R231（方案 §9.2）：生命周期转移；validated 必须宿主可信验证/用户批准（basis 必填），模型不可自填 */
export function zhuanYiChengXu(
  p: ChengXuJingYan,
  xin: ChengXuZhuangTai,
  opts?: { basis?: 'engineering_screen' | 'statistical_confirmation' | 'explicit_user_review'; reviewBy?: string }
): ChengXuJingYan | null {
  const YUN_XU: Record<ChengXuZhuangTai, ChengXuZhuangTai[]> = {
    observed: ['provisional', 'rejected'],
    provisional: ['validated', 'rejected', 'deprecated'],
    validated: ['deprecated', 'rejected'],
    rejected: ['provisional'],
    deprecated: [],
  };
  if (!(YUN_XU[p.state] || []).includes(xin)) return null;
  if (xin === 'validated' && !opts?.basis) return null;
  return { ...p, state: xin, validationBasis: xin === 'validated' ? opts?.basis : p.validationBasis, reviewBy: opts?.reviewBy ?? p.reviewBy };
}

/** 知识库三层（第 51 轮）：会话（全项目共用，可对外）/ 内部（业务与踩坑）/ 私密（仅用户本机） */
export type ZhishiCeng = 'session' | 'internal' | 'private';
export const ZHISHI_CENG: readonly ZhishiCeng[] = ['session', 'internal', 'private'];

/**
 * T146：@ 下拉同款搜索打分器（由宿主注入，knowledge-base 不依赖拼音表）。
 * 形态：0 名字前缀 / 1 拼音（罗马字）首字母前缀 / 2 全拼前缀 / 3 包含 / 4 未命中。
 */
export type MingSouSuoFen = (ming: string, q: string) => number;
let mingSouSuoFen: MingSouSuoFen | null = null;
export function sheMingSouSuoFen(fn: MingSouSuoFen | null): void { mingSouSuoFen = fn; }

export type ShitiLeixing = 'person' | 'org' | 'material' | 'place' | 'concept' | 'tool' | 'project';

export interface Shiti {
  id: string;
  kind: ShitiLeixing;
  ming: string;
  attrs: Record<string, string>;
  eventIds: string[];
  anchors: ZhengjuMaodian[];
  updatedAt: number;
  /** 实体第一次被记下的时刻（写一次不改；`updatedAt` 只反映最后一次改动） */
  chuangJianTs?: number;
  /** R526：来源会话（private 层来源会话天然可见）；旧数据缺省=仅我的牛马/override。 */
  sourceSessionId?: string;
}

export interface ZhishiShijian {
  id: string;
  biaoTi: string;
  tool?: string;
  method?: string;
  result?: string;
  expected?: string;
  entityIds: string[];
  anchors: ZhengjuMaodian[];
  /** R231（方案 §9）：可选程序经验元数据；旧记录缺省不受影响，不自动迁移/认证 */
  procedure?: ChengXuJingYan;
  ts: number;
  /**
   * **记录时间**（第 53 轮项 5）：这条信息**什么时候被说出来/写下来** —— 取原文那条消息的时刻，
   * 不是 `Date.now()`。写一次不再改（重新索引、补写、整理都不能覆盖它）。缺省时回落到 `ts`。
   */
  jiluTs?: number;
  /** R526：来源会话（private 层来源会话天然可见）。 */
  sourceSessionId?: string;
  /** **发生时间**：事情本身发生在什么时候，只有原文真写了才填（精度只到月/年时取区间起点） */
  fashengTs?: number;
  /** 原文里那句时间表述（"上个月5号"），一字不改留着，回复时可直接引用 */
  fashengBiao?: string;
  /** 发生时间的精度：日 / 月 / 年 / 无（"最近、以前"这类一律留 'wu'，不猜） */
  fashengJingDu?: 'ri' | 'yue' | 'nian' | 'wu';
  /**
   * 发生时间的来源：`stated`=原文真的说了；`none`=没说（**绝不"默认成现在"** ——
   * Graphiti 早期就犯过这毛病：回填的对话被全部标成入库时间，issue #1489）。
   */
  fashengLaiYuan?: 'stated' | 'none';
  /**
   * 原文那行的**单调序号**（同一毫秒内、或 Windows 时钟被 NTP 往回拨时，顺序以它为准；
   * 时间戳只做标签，不做定序依据 —— 这是双时态系统与流式处理的共识：Lamport/HLC/Kafka 的 event/ingestion 时间三分）。
   */
  xuHao?: number;
  /**
   * **溯源与版本**（第 53 轮项 4，对齐 W3C PROV 的 wasGeneratedBy/wasDerivedFrom）：
   * 哪次归档、哪个模型、哪一版提示词产出的 —— 升级或源被删时据此重算派生层，而不是就地瞎改。
   */
  laiYuan?: string;
  moXing?: string;
  tiShiCiBanBen?: string;
  /** 派生条目（如会话库的脱敏概要）指向它的源条目 id；源变更时这条变陈旧并重建 */
  yinZi?: string[];
  /**
   * 写入时**取代**了哪些旧说法（同一层 + 同一标题 + 有共同实体）。
   * 与 `yinZi` 区分：`yinZi` 是"我由谁派生"，`quDaiIds` 是"我把谁的说法顶掉了"——
   * 审计要回答"这条为什么现在是这个版本"，靠的是后者（第 53 轮补）。
   */
  quDaiIds?: string[];
  /** 被更新的说法取代时置时间戳（**不物理删除**，保留可审计的历史） */
  shiXiaoTs?: number;
  /** R349：本条因「已有记录时间更新的说法」而在到达时退场，记录取代者的 id（审计用，方向与 quDaiIds 相反） */
  beiQuDaiIds?: string[];
  /**
   * **被模型实际检索命中过多少次**（第 93 轮）：只统计 `knowledge_query` 真正把这条交给模型的次数，
   * 不统计写入、UI 浏览、归档整理。短记忆用它决定“先留谁、先删谁”。
   */
  useCount?: number;
  /** 最后一次被检索命中的时刻（epoch ms） */
  lastUsedAt?: number;
  /**
   * **最近若干次检索命中的时刻**（第 96 轮，最多 64 条）：
   * 短记忆的“使用频率”要看窗口内/带时间衰减的次数，单靠 useCount + lastUsedAt 推不出来。
   * 只存时间戳，不存查询词/正文；封顶 64 条防止长跑无限膨胀。
   */
  useLog?: number[];
}

/** R301：同源误读确证纠错的持久化墓碑——防止重建/同步复活错误理解。只记旧ID/hash/来源/原因，不留错误副本。 */
export interface JiuCuoMuBei {
  id: string;
  reason: string;
  ts: number;
  /** 旧派生引用的源（yinZi 拼接）或原文 hash，供审计与依赖失效。 */
  hash?: string;
  yuanWenHash?: string;
  /** 纠错后新建的正确派生 ID（如有）。 */
  xinId?: string;
}

/** R349：归一比较键（去空白/标点/小写）。与 prompt-placement 同口径，但本包自持以免跨包依赖。 */
export function guiYiKey(s: unknown): string {
  return String(s == null ? '' : s).toLowerCase().replace(/[\s\p{P}]/gu, '');
}

/** R349：字符二元组 Dice 相似度（0..1）。CJK 与 ASCII 通用，不依赖分词器；空串对空串＝1。 */
export function xiangSiDu(a: unknown, b: unknown): number {
  const x = guiYiKey(a); const y = guiYiKey(b);
  if (!x && !y) return 1;
  if (!x || !y) return 0;
  if (x === y) return 1;
  const gram = (s: string): Set<string> => {
    const out = new Set<string>();
    if (s.length === 1) { out.add(s); return out; }
    for (let i = 0; i + 1 < s.length; i++) out.add(s.slice(i, i + 2));
    return out;
  };
  const A = gram(x); const B = gram(y);
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return (2 * inter) / (A.size + B.size);
}

/** R349：记录时间（写一次不改的那个轴）；缺省回落到 ts。**发生时间不参与任何胜负判定**。 */
export function jiLuShiJian(e: { jiluTs?: number; ts?: number }): number {
  return Number(e.jiluTs ?? e.ts ?? 0) || 0;
}

export class KnowledgeBase {
  private entities = new Map<string, Shiti>();
  private events = new Map<string, ZhishiShijian>();
  private muBei = new Map<string, JiuCuoMuBei>();
  /** 有未落盘的变更（使用计数合并写）；存储失败时保持 true 以便诊断/重试 */
  private dirty = false;
  private lastSaveError = '';
  private useSaveTimer: NodeJS.Timeout | null = null;
  readonly ceng: ZhishiCeng;
  /** 宿主观察变更，只传层级通知；不得在此钩子读写知识正文。 */
  onContentChange?: () => void;

  constructor(private CangLu: string, ceng: ZhishiCeng = 'session') {
    this.ceng = ZHISHI_CENG.includes(ceng) ? ceng : 'session';
    // 目录建不出来也不许把应用带崩（下次写盘会自动重试重建）
    try { fs.mkdirSync(CangLu, { recursive: true }); } catch { /* 稍后 save() 自愈 */ }
    this.load();
  }
  /** R526：本次写入的来源会话（upsertEntity/addEvent 缺省时盖章）。 */
  private writeSource?: string;
  setWriteSource(sid: string): void { this.writeSource = String(sid || '') || undefined; }
  /** R529：legacy 来源迁移——缺 sourceSessionId 的旧实体/事件补来源：
   *  实体 id 'sess-<sid>' → sid；事件经 entityIds 关联的 sess- 实体 → sid；其余 'legacy'。 */
  qianYiLaiYuan(): number {
    const sidOf = (id: string) => (String(id || '').startsWith('sess-') ? String(id).slice(5) : '');
    let n = 0;
    for (const e of this.entities.values()) {
      if (!e.sourceSessionId) { e.sourceSessionId = sidOf(e.id) || 'legacy'; n++; }
    }
    for (const v of this.events.values()) {
      if (!v.sourceSessionId) {
        let s = '';
        for (const eid of v.entityIds || []) { const t = sidOf(eid); if (t) { s = t; break; } }
        v.sourceSessionId = s || 'legacy'; n++;
      }
    }
    if (n) { this.dirty = true; this.scheduleUseSave(); }
    return n;
  }

  private get storePath() {
    return path.join(this.CangLu, `knowledge-${this.ceng}.json`);
  }

  private load(): void {
    try {
      const j = JSON.parse(fs.readFileSync(this.storePath, 'utf8'));
      for (const m of j.muBei || []) if (m && m.id) this.muBei.set(m.id, m);
      for (const e of j.entities || []) this.entities.set(e.id, e);
      /* 墓碑里的错误理解不得因重建/同步复活。 */
      for (const e of j.events || []) if (!this.muBei.has(e.id)) this.events.set(e.id, e);
    } catch {
      /* fresh */
    }
  }

  /**
   * **写盘自愈**（第 32 轮 项 11 的真因）。
   *
   * 真机事故：宿主预置/首启清理会把 userData 下的子目录整片移走（`knowledge/` 就是其中之一），
   * 而构造器里的 `mkdirSync` **只在启动时跑一次** ⇒ 目录一旦消失就再也不会重建，
   * 之后**每一轮、每一个模型**都在这里抛 `ENOENT: no such file or directory, open '…knowledge.json'`。
   * 上层把它当成"模型调用失败"⇒ 调用链一路换模型、全部同样失败 ⇒ 永远出不了最终回复
   * （用户看到的就是"计划任务都完成了，却没有最终回复，换个模型也没用"）。
   *
   * 现在与 `audit.ts` 同一套做法：目录不在就重建再写；仍失败则**降级为不落盘**（内存里的知识仍在），
   * 绝不让"存知识"这件事把整轮对话带崩。
   */
  private save(): boolean {
    const xie = () => fs.writeFileSync(
      this.storePath,
      JSON.stringify({ entities: [...this.entities.values()], events: [...this.events.values()], muBei: [...this.muBei.values()] }, null, 2),
      'utf8'
    );
    try {
      xie();
      this.dirty = false;
      this.lastSaveError = '';
      return true;
    } catch (e) {
      this.lastSaveError = String((e as Error)?.message || e);
    }
    try {
      fs.mkdirSync(this.CangLu, { recursive: true });
      xie();
      this.dirty = false;
      this.lastSaveError = '';
      return true;
    } catch (e) {
      // 存储失败保留 dirty，调用方可诊断并在下次成功时补齐；绝不假报已持久化
      this.dirty = true;
      this.lastSaveError = String((e as Error)?.message || e);
      return false;
    }
  }

  /**
   * 合并落盘（R241 卡顿修复）：**所有变更**（实体/事件增改取代 + 使用计数）都走这条防抖写盘。
   * 旧实现里 upsertEntity/addEvent/supersedeEvent 每次都 `save()` 同步重写**整层** JSON，
   * 而后台总结一轮会连续改几十上百条 ⇒ O(N×M) 次整库序列化+同步写盘卡死主进程（间歇性“未响应”）。
   * 现在一个同步变更 bursts 只在 800ms 空闲窗口写一次；退出/总结收尾/删除用 flush() 立即落。
   */
  private scheduleUseSave(): void {
    try { this.onContentChange?.(); } catch { /* 观察者不能阻断知识写入 */ }
    if (this.useSaveTimer) return;
    this.useSaveTimer = setTimeout(() => {
      this.useSaveTimer = null;
      this.save();
    }, 800);
    this.useSaveTimer.unref?.();
  }

  /** 立即冲刷待写计数（退出/测试用）；返回是否真的写成功 */
  flush(): boolean {
    if (this.useSaveTimer) { clearTimeout(this.useSaveTimer); this.useSaveTimer = null; }
    return this.save();
  }
  /** R326①：同步导出快照（宿主只对 session/internal 调用；私密层永不导出）。 */
  snapshot(): { entities: Shiti[]; events: ZhishiShijian[]; muBeiIds: string[] } {
    return { entities: [...this.entities.values()], events: [...this.events.values()], muBeiIds: [...this.muBei.keys()] };
  }
  /** R326①：同步应用——墓碑里的条目不复活；实体/事件按 updatedAt/ts 新者胜。返回应用条数。 */
  mergeFrom(snap: { entities?: Shiti[]; events?: ZhishiShijian[]; muBeiIds?: string[] }): number {
    let n = 0;
    const bei = new Set([...this.muBei.keys(), ...((snap && snap.muBeiIds) || [])]);
    for (const e of (snap && snap.entities) || []) {
      if (!e || !e.id) continue;
      const cur = this.entities.get(e.id);
      if (cur && Number(cur.updatedAt || 0) >= Number(e.updatedAt || 0)) continue;
      this.entities.set(e.id, e); n++;
    }
    for (const e of (snap && snap.events) || []) {
      if (!e || !e.id || bei.has(e.id)) continue;
      const cur = this.events.get(e.id);
      if (cur && Number(cur.ts || 0) >= Number(e.ts || 0)) continue;
      this.events.set(e.id, e); n++;
    }
    if (n) this.scheduleUseSave();
    return n;
  }

  isDirty(): boolean { return this.dirty; }
  saveError(): string { return this.lastSaveError; }

  upsertEntity(partial: Omit<Shiti, 'updatedAt' | 'eventIds'> & { eventIds?: string[] }): Shiti {
    const prev = this.entities.get(partial.id);
    const e: Shiti = {
      ...prev,
      ...partial,
      eventIds: partial.eventIds || prev?.eventIds || [],
      anchors: partial.anchors || prev?.anchors || [],
      updatedAt: Date.now(),
      /** 首次落地才记创建时间（与事件侧的"记录时间写一次"同一口径） */
      chuangJianTs: prev?.chuangJianTs ?? partial.chuangJianTs ?? Date.now(),
    };
    /* R526：来源会话盖章（写一次；旧数据/未设 writeSource 保持缺省）。 */
    if (!e.sourceSessionId && this.writeSource) e.sourceSessionId = this.writeSource;
    this.entities.set(e.id, e);
    this.dirty = true; this.scheduleUseSave();
    return e;
  }

  /** 删除实体（并解除事件里的引用） */
  removeEntity(id: string): boolean {
    if (!this.entities.has(id)) return false;
    this.entities.delete(id);
    for (const Shi of this.events.values()) {
      const i = Shi.entityIds.indexOf(id);
      if (i >= 0) Shi.entityIds.splice(i, 1);
    }
    this.dirty = true; this.scheduleUseSave();
    return true;
  }

  /** 删除事件（并解除实体里的引用） */
  removeEvent(id: string): boolean {
    if (!this.events.has(id)) return false;
    this.events.delete(id);
    for (const tiaoMu of this.entities.values()) {
      const i = tiaoMu.eventIds.indexOf(id);
      if (i >= 0) tiaoMu.eventIds.splice(i, 1);
    }
    this.dirty = true; this.scheduleUseSave();
    return true;
  }

  addEvent(Shi: ZhishiShijian): ZhishiShijian {
    /* R301：已确证纠错的错误理解拒绝复活（重建/同步同样受墓碑约束）。 */
    if (this.muBei.has(Shi.id)) return Shi;
    /**
     * **记录时间写一次就不再改**（第 53 轮项 5）：重新归档、补写、整理都可能带着"现在的时刻"再进来一次，
     * 若让它覆盖旧值，"这条信息什么时候被说出"就退化成"最后一次被机器碰过的时间"，
     * 用户问"昨天我们聊到哪了"就会得到错的轴。
     */
    const jiu = this.events.get(Shi.id);
    const jiluTs = jiu?.jiluTs ?? Shi.jiluTs ?? Shi.ts;
    /* R526：来源会话盖章（保留已有；缺省用本次 writeSource）。 */
    this.events.set(Shi.id, { ...jiu, ...Shi, jiluTs, sourceSessionId: Shi.sourceSessionId || jiu?.sourceSessionId || this.writeSource });
    for (const shitiId of Shi.entityIds) {
      const tiaoMu = this.entities.get(shitiId);
      if (tiaoMu && !tiaoMu.eventIds.includes(Shi.id)) {
        tiaoMu.eventIds.push(Shi.id);
        tiaoMu.updatedAt = Date.now();
      }
    }
    this.dirty = true; this.scheduleUseSave();
    return this.events.get(Shi.id)!;
  }

  /**
   * **取代而不是删除**（第 53 轮项 4）：新说法命中旧说法时只给旧条目打 `shiXiaoTs`，
   * 历史仍可审计（Graphiti/Zep 的双时态做法；Mem0 的纯 append-only 已被反证会检索出陈旧矛盾）。
   */
  supersedeEvent(id: string, shiXiaoTs = Date.now()): boolean {
    const Shi = this.events.get(id);
    if (!Shi || Shi.shiXiaoTs) return false;
    this.events.set(id, { ...Shi, shiXiaoTs });
    this.dirty = true; this.scheduleUseSave();
    return true;
  }

  /**
   * R301：同源误读确证纠错（原子版本化）。必须取回同一原文并校验来源/证据；
   * 仅模型自评/无证据/非派生条目不删。删除错误派生＋墓碑＋失效依赖＋可选写正确派生；不删原文/合法共享实体。
   */
  queZhengJiuCuo(id: string, o: { reason: string; yuanWenHash?: string; zhengJu?: string; xinShiJian?: ZhishiShijian }): { ok: boolean; error?: string; muBei?: JiuCuoMuBei } {
    const e = this.events.get(id);
    if (!e) return { ok: false, error: 'missing' };
    const youLaiYuan = (Array.isArray(e.yinZi) && e.yinZi.length > 0) || (Array.isArray(e.anchors) && e.anchors.length > 0) || !!e.laiYuan;
    if (!youLaiYuan) return { ok: false, error: 'not-derived' };
    if (!String(o.reason || '').trim() || (!o.zhengJu && !o.yuanWenHash)) return { ok: false, error: 'no-evidence' };
    if (o.xinShiJian && this.muBei.has(o.xinShiJian.id)) return { ok: false, error: 'replacement-tombstoned' };
    const mb: JiuCuoMuBei = { id, reason: String(o.reason).slice(0, 400), ts: Date.now(), hash: (e.yinZi || []).join(','), yuanWenHash: o.yuanWenHash, xinId: o.xinShiJian?.id };
    this.muBei.set(id, mb);
    this.removeEvent(id);
    /* 失效依赖：引用了错误派生的下游条目标为被取代，待重算（不级联删除合法事实）。 */
    for (const x of this.events.values()) {
      if (Array.isArray(x.yinZi) && x.yinZi.includes(id) && !x.shiXiaoTs) this.supersedeEvent(x.id);
    }
    if (o.xinShiJian) this.addEvent(o.xinShiJian);
    this.dirty = true; this.scheduleUseSave();
    return { ok: true, muBei: mb };
  }

  muBeiOf(id: string): JiuCuoMuBei | undefined { return this.muBei.get(id); }
  listMuBei(): JiuCuoMuBei[] { return [...this.muBei.values()]; }

  /** R301：只读访问某事件的程序经验（供巡查复核断言；召回仍走准入谓词）。 */
  duChengXu(id: string): ChengXuJingYan | undefined { return this.events.get(id)?.procedure; }

  /** R301：总结巡查对程序经验做到期复核：过期的 provisional/validated 降为 deprecated（能力检查仍在召回准入谓词）。 */
  fuHeChengXu(now = Date.now()): number {
    let n = 0;
    for (const [id, e] of this.events) {
      const p = e.procedure;
      if (!p) continue;
      const daoQi = p.expiresAt !== undefined && p.expiresAt < now;
      if (daoQi && (p.state === 'provisional' || p.state === 'validated')) {
        const xin = zhuanYiChengXu(p, 'deprecated');
        if (xin) { this.events.set(id, { ...e, procedure: xin }); n++; }
      }
    }
    if (n) { this.dirty = true; this.scheduleUseSave(); }
    return n;
  }

  /** 只取仍在生效的事件（被取代的默认不进上下文）；R231：带 procedure 的事件默认隔离（§9.4） */
  activeEvents(): ZhishiShijian[] {
    return [...this.events.values()].filter((e) => !e.shiXiaoTs && !e.procedure);
  }
  /** R231（方案 §9.4）：程序经验唯一受权召回出口；宿主认证 ctx 才可见 */
  procedureRecall(ctx: ChengXuZhaoHuiShangXiaWen): ZhishiShijian[] {
    return [...this.events.values()].filter((e) => !e.shiXiaoTs && !!e.procedure && zhunRuChengXu(e, ctx));
  }

  /**
   * **记一次“被用”**（第 93 轮）：短记忆要按使用频率留高频、删低频，
   * 这个计数必须只在**真的把内容交给模型**时累加。批量写一次盘，避免每条都 fsync。
   */
  noteUse(ids: readonly string[], at = Date.now()): number {
    let n = 0;
    for (const id of ids) {
      const e = this.events.get(String(id || ''));
      if (!e) continue;
      const useLog = [...(Array.isArray(e.useLog) ? e.useLog : []), at].slice(-64);
      this.events.set(e.id, {
        ...e,
        useCount: (Number(e.useCount) || 0) + 1,
        lastUsedAt: at,
        useLog,
      });
      n += 1;
    }
    if (n) { this.dirty = true; this.scheduleUseSave(); }
    return n;
  }

  /** 实体 → 事件 */
  eventsOfEntity(entityId: string): ZhishiShijian[] {
    const e = this.entities.get(entityId);
    if (!e) return [];
    return e.eventIds.map((id) => this.events.get(id)).filter(Boolean) as ZhishiShijian[];
  }

  /**
   * R349：同题匹配（仍在生效、非程序经验）：标题归一相等/≥8 字包含/相似度≥0.6，
   * 且实体相交或新条目未给实体。用于写时取代与去重巡查共用同一口径。
   */
  matchTopic(biaoTi: string, entityIds: readonly string[] = []): ZhishiShijian[] {
    const t = guiYiKey(biaoTi);
    if (!t) return [];
    const ids = new Set(entityIds.map(String));
    return this.activeEvents().filter((e) => {
      const o = guiYiKey(e.biaoTi);
      const ti = o === t || (Math.min(o.length, t.length) >= 8 && (o.includes(t) || t.includes(o))) || xiangSiDu(o, t) >= 0.6;
      if (!ti) return false;
      if (!ids.size) return true;
      return (e.entityIds || []).some((x) => ids.has(String(x)));
    });
  }

  /**
   * R349：**记录时间新者胜**的写时取代计划（修复「旧说法后写入反而取代新说法」）。
   *  · quDaiIds＝匹配到的记录时间 ≤ 新说法者（可被新说法取代）；
   *  · gengXinIds＝匹配到的记录时间 > 新说法者（**不可被取代**；新说法应自身退场）。
   * 只比记录时间（jiluTs，缺省 ts），**绝不比发生时间**。
   */
  planWrite(ev: { biaoTi: string; entityIds?: string[]; jiluTs?: number; ts?: number; id?: string }): { quDaiIds: string[]; gengXinIds: string[] } {
    const xin = jiLuShiJian(ev);
    const matched = this.matchTopic(ev.biaoTi, ev.entityIds || []).filter((e) => e.id !== ev.id);
    const quDaiIds: string[] = []; const gengXinIds: string[] = [];
    for (const e of matched) (jiLuShiJian(e) <= xin ? quDaiIds : gengXinIds).push(e.id);
    return { quDaiIds, gengXinIds };
  }

  /**
   * R349：写入编排（去重＋记录时间新者胜），宿主 knowledge_add 委托这里：
   *  · 同标题+同实体+同内容（归一后）⇒ **noop** 不重复写；
   *  · 高度重复（内容相似度≥0.86）⇒ 视为同一条说法的不同措辞，**不再新增活跃副本**，走时间规则；
   *  · 存在记录时间更新的同题说法 ⇒ 新说法**到达即退场**（shiXiaoTs＋beiQuDaiIds），不取代任何条目；
   *  · 否则取代记录时间更旧/相等者（不删除），新说法带 quDaiIds。
   */
  writeEvent(ev: ZhishiShijian): { action: 'noop' | 'written' | 'superseded' | 'retired-older'; event: ZhishiShijian; quDaiIds: string[]; gengXinIds: string[]; nearDupOf?: string } {
    const matched = this.matchTopic(ev.biaoTi, ev.entityIds || []).filter((e) => e.id !== ev.id);
    const gui = (s: unknown) => guiYiKey(s);
    const yiYang = matched.find((e) => gui(e.result) === gui(ev.result) && gui(e.method) === gui(ev.method));
    if (yiYang) return { action: 'noop', event: yiYang, quDaiIds: [], gengXinIds: [] };
    const near = matched.find((e) => xiangSiDu(String(e.result || '') + String(e.method || ''), String(ev.result || '') + String(ev.method || '')) >= 0.86);
    const plan = this.planWrite(ev);
    if (plan.gengXinIds.length) {
      const retired = this.addEvent({ ...ev, shiXiaoTs: Date.now(), beiQuDaiIds: plan.gengXinIds });
      return { action: 'retired-older', event: retired, quDaiIds: [], gengXinIds: plan.gengXinIds, ...(near ? { nearDupOf: near.id } : {}) };
    }
    for (const id of plan.quDaiIds) this.supersedeEvent(id);
    const written = this.addEvent({ ...ev, quDaiIds: plan.quDaiIds.length ? plan.quDaiIds : ev.quDaiIds });
    return {
      action: plan.quDaiIds.length ? 'superseded' : 'written',
      event: written, quDaiIds: plan.quDaiIds, gengXinIds: [],
      ...(near ? { nearDupOf: near.id } : {}),
    };
  }

  /**
   * R349：去重巡查（有界）：把「同题＋内容高度重复(≥0.86)」的活跃簇合并——
   * 保留记录时间最新者，内容去重拼接（≤2000 字），其余取代不删除。
   * 不同内容的同题版本**不在此合并**（那是写时取代/整理裁决的职责），避免把 genuine 更新抹掉。
   * 单轮最多扫 512 条、合 64 簇；返回明细供审计。
   */
  dedupActive(maxGroups = 64): { merged: number; superseded: number; groups: Array<{ keep: string; dropped: string[] }> } {
    const pool = this.activeEvents().slice(0, 512).sort((a, b) => jiLuShiJian(b) - jiLuShiJian(a));
    const used = new Set<string>();
    const groups: Array<{ keep: string; dropped: string[] }> = [];
    for (const keep of pool) {
      if (used.has(keep.id) || groups.length >= maxGroups) continue;
      const dropped: string[] = [];
      for (const other of pool) {
        if (other.id === keep.id || used.has(other.id)) continue;
        const ti = guiYiKey(other.biaoTi) === guiYiKey(keep.biaoTi) || xiangSiDu(other.biaoTi, keep.biaoTi) >= 0.6;
        if (!ti) continue;
        const ids = new Set((keep.entityIds || []).map(String));
        const gong = !ids.size || (other.entityIds || []).some((x) => ids.has(String(x)));
        if (!gong) continue;
        if (xiangSiDu(String(other.result || '') + String(other.method || ''), String(keep.result || '') + String(keep.method || '')) < 0.86) continue;
        dropped.push(other.id);
      }
      if (!dropped.length) continue;
      used.add(keep.id);
      const jian = new Set<string>(); const duan: string[] = [];
      for (const e of [keep, ...pool.filter((x) => dropped.includes(x.id))]) {
        const t = String(e.result || e.biaoTi || '').trim();
        const k = guiYiKey(t);
        if (!t || jian.has(k)) continue;
        jian.add(k); duan.push(t);
      }
      for (const id of dropped) { this.supersedeEvent(id); used.add(id); }
      this.addEvent({ ...keep, result: duan.join('；').slice(0, 2000), quDaiIds: [...(keep.quDaiIds || []), ...dropped] });
      groups.push({ keep: keep.id, dropped });
    }
    return { merged: groups.length, superseded: groups.reduce((n, g) => n + g.dropped.length, 0), groups };
  }

  /** 事件 → 实体 */
  entitiesOfEvent(eventId: string): Shiti[] {
    const Shi = this.events.get(eventId);
    if (!Shi) return [];
    return Shi.entityIds.map((id) => this.entities.get(id)).filter(Boolean) as Shiti[];
  }

  /** 统一检索入口 */
  query(q: string): { entities: Shiti[]; events: ZhishiShijian[] } {
    const s = q.trim().toLowerCase();
    /** T146：@ 下拉同款匹配打分（0 前缀 / 1 拼音首字母 / 2 全拼 / 3 包含 / 4 未命中）。
     *  没注入打分器时退化为前缀 0、包含 3、其余 4 —— 与 souSuoZhuYao 同形。 */
    const fenMing = (ming: string): number => {
      if (!s) return 0;
      if (mingSouSuoFen) {
        try { return mingSouSuoFen(ming, s); } catch { /* 打分器坏了退化为包含 */ }
      }
      const n = ming.toLowerCase();
      return n.startsWith(s) ? 0 : n.includes(s) ? 3 : 4;
    };
    const entities = [...this.entities.values()].filter(
      (e) => fenMing(e.ming) <= 3 || JSON.stringify(e.attrs).toLowerCase().includes(s)
    );
    const events = [...this.events.values()].filter(
      (e) =>
        !e.procedure && /* R231：procedure 默认不进通用检索（§9.4） */
        (fenMing(e.biaoTi) <= 3 ||
        (e.result || '').toLowerCase().includes(s) ||
        (e.tool || '').toLowerCase().includes(s))
    );
    if (s) {
      /** 命中方式越靠前（0→3）越排前；正文/属性包含命中排在名字命中之后 */
      const fenE = (e: Shiti) => { const f = fenMing(e.ming); return f <= 3 ? f : 4; };
      const fenV = (e: ZhishiShijian) => {
        const f = fenMing(e.biaoTi);
        return f <= 3 ? f : ((e.result || '').toLowerCase().includes(s) || (e.tool || '').toLowerCase().includes(s)) ? 4 : 5;
      };
      entities.sort((a, b) => fenE(a) - fenE(b));
      events.sort((a, b) => fenV(a) - fenV(b));
    }
    return { entities, events };
  }

  listEntities(kind?: ShitiLeixing): Shiti[] {
    return [...this.entities.values()].filter((e) => !kind || e.kind === kind);
  }
}

/**
 * **三层知识库**（第 51 轮）：会话 / 内部 / 私密。
 *
 * 作用域矩阵（硬门禁 verify-kb-scope 钉住）：
 *  · 群聊（external group）：**只读会话层**（禁内部/私密）
 *  · 项目（internal group）：**会话 + 内部**（禁私密）
 *  · 我的牛马（单实例、用户本人）：**三层都可读写**
 *
 * 会话层是所有会话共用互通的那一层；内部层是本项目/本机的业务与踩坑；
 * 私密层只有用户本人可见，任何非本机牛马与外部人都不得读取或输出。
 */
export class ZhishiCang {
  readonly session: KnowledgeBase;
  readonly internal: KnowledgeBase;
  readonly private: KnowledgeBase;
  constructor(dir: string) {
    this.session = new KnowledgeBase(dir, 'session');
    this.internal = new KnowledgeBase(dir, 'internal');
    this.private = new KnowledgeBase(dir, 'private');
  }
  allow(ceng: ZhishiCeng) {
    return ceng === 'session' ? this.session : ceng === 'internal' ? this.internal : this.private;
  }
  /**
   * R241：立即落盘所有层（退出 / 总结收尾 / 会话删除用）。防抖写盘把一轮变更合并成一次，
   * 这里保证收尾时真的落下去；返回成功落盘的层数（失败保留 dirty 供诊断）。
   */
  flushAll(): number {
    let n = 0;
    for (const kb of [this.session, this.internal, this.private]) { try { if (kb.flush()) n++; } catch { /* 落盘失败保留 dirty */ } }
    return n;
  }
  /** R529：三层 legacy 来源迁移，返回补齐条数。 */
  qianYiLaiYuan(): number {
    let n = 0;
    for (const kb of [this.session, this.internal, this.private]) { try { n += kb.qianYiLaiYuan(); } catch { /* noop */ } }
    return n;
  }
  queryLayers(layers: readonly ZhishiCeng[], q: string) {
    const out = { entities: [] as Array<Shiti & { _ceng?: ZhishiCeng }>, events: [] as Array<ZhishiShijian & { _ceng?: ZhishiCeng }> };
    for (const c of layers) {
      const kb = this.allow(c);
      const r = kb.query(q);
      out.entities.push(...r.entities.map((e) => ({ ...e, _ceng: c })));
      out.events.push(...r.events.map((e) => ({ ...e, _ceng: c })));
    }
    return out;
  }
  /** 本会话有权读的层里，所有仍在生效的事件（带 _ceng，便于按层回溯） */
  activeEventsIn(layers: readonly ZhishiCeng[]): Array<ZhishiShijian & { _ceng: ZhishiCeng }> {
    const out: Array<ZhishiShijian & { _ceng: ZhishiCeng }> = [];
    for (const c of layers) out.push(...this.allow(c).activeEvents().map((e) => ({ ...e, _ceng: c })));
    return out;
  }
  /** 把“本次检索真的交给模型”的事件按层累加使用次数 */
  noteUse(items: ReadonlyArray<{ id?: string; _ceng?: ZhishiCeng }>, at = Date.now()): number {
    const by = new Map<ZhishiCeng, string[]>();
    for (const it of items) {
      const id = String(it?.id || '');
      const c = it?._ceng;
      if (!id || !c) continue;
      const arr = by.get(c) || [];
      arr.push(id);
      by.set(c, arr);
    }
    let n = 0;
    for (const [c, ids] of by) n += this.allow(c).noteUse(ids, at);
    return n;
  }
}