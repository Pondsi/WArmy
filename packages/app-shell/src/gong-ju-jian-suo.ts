/**
 * 工具检索（RAG over tool descriptions）＋语义路由（原型/阈值）。
 *
 * 产品口径：
 *  - 用户**没有配置嵌入模型** ⇒ 检索步骤降级跳过（返回 skipped），工具面回落到原有截尾逻辑；
 *    语义路由仍可用词法原型跑（不需要嵌入模型，避免"没配嵌入就完全不能路由"）。
 *  - 用户配置了嵌入模型 ⇒ 工具描述与 query 都走向量余弦，检索真正生效。
 *  - 总结时维护原型/阈值：按最近对话的「召回是否被用上」自动微调，并把高频 query 词补进原型。
 *
 * 本模块是纯逻辑（不读盘、不联网），嵌入函数由调用方注入，便于单测。
 */

export type GongJuFam =
  | 'file' | 'shell' | 'media' | 'web' | 'memory' | 'plan' | 'group' | 'cu' | 'skill' | 'mcp' | 'other';

export const GONG_JU_FAM_LIE: GongJuFam[] = ['file', 'shell', 'media', 'web', 'memory', 'plan', 'group', 'cu', 'skill', 'mcp', 'other'];

export interface JianSuoWenDang {
  name: string;
  description?: string;
  fam?: GongJuFam;
}

export interface JianSuoJieGuo {
  /** 是否真正执行了向量检索（false ⇒ 无嵌入模型，已降级跳过） */
  skipped: boolean;
  names: string[];
  reason: string;
}

export interface LuYouJieGuo {
  fam: GongJuFam | null;
  score: number;
  /** 各工具族得分（调试/审计用） */
  scores: Record<string, number>;
  by: 'embed' | 'lexical';
}

export interface JianSuoPeiZhi {
  enabled: boolean;
  topK: number;
  threshold: number;
  prototypes: Record<string, string[]>;
  /** 统计：命中（召回的工具有被用）/ 未命中（召回了但一个没用） */
  stats: { hit: number; miss: number; rounds: number };
  updatedAt: number;
}

export interface WeiHuFanKui {
  query: string;
  /** 本轮实际调用的工具名 */
  used: string[];
  /** 本轮检索召回的工具名（没检索则为空） */
  recalled: string[];
  ok: boolean;
}

const GUAN_JIAN_CI_DI: Record<GongJuFam, string[]> = {
  file: ['文件', '读', '写', '目录', '路径', '编辑', '保存', '删除', '改名', '复制', 'file', 'read', 'write', 'list', 'glob', 'grep', 'edit'],
  shell: ['命令', '终端', '执行', '构建', '编译', '测试', '脚本', 'shell', 'run', 'cmd', 'build', 'test', 'npm'],
  media: ['图片', '音频', '视频', '截图', '录屏', '播放', '转码', 'image', 'audio', 'video', 'screen', 'record', 'ffmpeg'],
  web: ['网页', '搜索', '联网', '抓取', '下载', '链接', 'url', 'web', 'fetch', 'search', 'http'],
  memory: ['记忆', '回忆', '检索', '知识', '之前', '上次', 'memory', 'recall', 'retrieve', 'knowledge'],
  plan: ['计划', '步骤', '进度', '验收', '任务', 'plan', 'verify', 'step'],
  group: ['群', '邀请', '成员', '安全码', '群清单', 'group', 'invite', 'member'],
  cu: ['控制', '鼠标', '键盘', '点击', '输入', '窗口', '桌面', 'computer', 'click', 'type', 'window'],
  skill: ['技能', '安装技能', '查找技能', 'skill', 'install'],
  mcp: ['mcp', '外部服务', '插件工具'],
  other: ['其它', '通用', 'other'],
};

/** 从工具名推断工具族（工具名前缀是稳定契约） */
export function guiFam(name: string): GongJuFam {
  const n = String(name || '').toLowerCase();
  if (!n) return 'other';
  if (n.startsWith('mcp')) return 'mcp';
  if (/^(read_|write_|list_|glob|grep|edit_|append_|delete_|move_|copy_|open_path|open_file)/.test(n)) return 'file';
  if (/^(run_shell|shell|exec|terminal|cmd)/.test(n)) return 'shell';
  if (/^(screen_|record_|capture_|image_|audio_|video_|tts_|asr_|media_)/.test(n)) return 'media';
  if (/^(web_|fetch_|http_|search_web|download_)/.test(n)) return 'web';
  if (/^(memory_|recall|retrieve|knowledge_|local_search)/.test(n)) return 'memory';
  if (/^(plan_|task_)/.test(n)) return 'plan';
  if (/^(group_|qun_|invite_|member_)/.test(n)) return 'group';
  if (/^(computer_|cu_|screen_shot)/.test(n)) return 'cu';
  if (/^(skill_|find_skill|install_skill|use_skill)/.test(n)) return 'skill';
  return 'other';
}

/** 中文按二元组、英文按词切分（轻量，不依赖分词库） */
export function qieCi(s: unknown): string[] {
  const t = String(s || '').toLowerCase();
  const out: string[] = [];
  for (const m of t.matchAll(/[a-z0-9_]{2,}/g)) out.push(m[0]);
  const han = t.replace(/[^\u4e00-\u9fa5]+/g, ' ');
  for (const seg of han.split(/\s+/)) {
    if (!seg) continue;
    if (seg.length === 1) { out.push(seg); continue; }
    for (let i = 0; i + 2 <= seg.length; i++) out.push(seg.slice(i, i + 2));
  }
  return out;
}

function yuXian(a: number[], b: number[]): number {
  let d = 0, na = 0, nb = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { d += a[i]! * b[i]!; na += a[i]! * a[i]!; nb += b[i]! * b[i]!; }
  if (!na || !nb) return 0;
  return d / (Math.sqrt(na) * Math.sqrt(nb));
}

export interface JianSuoQiYiLai {
  /** 嵌入函数：返回与输入等长的向量数组；未配置返回 null */
  embed?: (texts: string[]) => Promise<number[][] | null>;
  peiZhi?: Partial<JianSuoPeiZhi>;
}

export const MO_REN_PEI_ZHI: JianSuoPeiZhi = {
  enabled: true,
  topK: 24,
  threshold: 0.32,
  prototypes: Object.fromEntries(GONG_JU_FAM_LIE.map((f) => [f, GUAN_JIAN_CI_DI[f].slice()])),
  stats: { hit: 0, miss: 0, rounds: 0 },
  updatedAt: 0,
};

export class GongJuJianSuo {
  private pei: JianSuoPeiZhi;
  private docs: JianSuoWenDang[] = [];
  /** 文档向量缓存（按 name 索引，索引重建时清空） */
  private vec = new Map<string, number[]>();
  private protoVec = new Map<string, number[]>();
  /** 词法索引 */
  private df = new Map<string, number>();
  private tf: Array<Map<string, number>> = [];
  private avgLen = 1;
  private embedFn: ((texts: string[]) => Promise<number[][] | null>) | null;

  constructor(yiLai: JianSuoQiYiLai = {}) {
    this.pei = {
      ...MO_REN_PEI_ZHI,
      ...(yiLai.peiZhi || {}),
      prototypes: { ...MO_REN_PEI_ZHI.prototypes, ...(yiLai.peiZhi?.prototypes || {}) },
      stats: { ...MO_REN_PEI_ZHI.stats, ...(yiLai.peiZhi?.stats || {}) },
    };
    this.embedFn = yiLai.embed || null;
  }

  peiZhi(): JianSuoPeiZhi { return JSON.parse(JSON.stringify(this.pei)) as JianSuoPeiZhi; }

  /** 索引状态（真机验收用）：docs=词法条数，vector=已建向量条数，embedReady=是否注入了嵌入函数。 */
  suoYinZhuangTai(): { docs: number; vector: number; embedReady: boolean } {
    return { docs: this.docs.length, vector: this.vec.size, embedReady: !!this.embedFn };
  }

  /** 建立索引（同步词法 + 异步向量；向量失败不阻塞词法） */
  async suoYin(docs: JianSuoWenDang[]): Promise<{ lexical: number; vector: number }> {
    this.docs = (Array.isArray(docs) ? docs : []).filter((d) => d && d.name);
    this.tf = [];
    this.df.clear();
    this.vec.clear();
    this.protoVec.clear();
    let total = 0;
    for (const d of this.docs) {
      const toks = qieCi(d.name + ' ' + (d.description || ''));
      const m = new Map<string, number>();
      for (const t of toks) m.set(t, (m.get(t) || 0) + 1);
      this.tf.push(m);
      total += toks.length;
      for (const k of m.keys()) this.df.set(k, (this.df.get(k) || 0) + 1);
    }
    this.avgLen = this.docs.length ? Math.max(1, total / this.docs.length) : 1;

    let nVec = 0;
    if (this.embedFn && this.docs.length) {
      try {
        const V = await this.embedFn(this.docs.map((d) => `${d.name}\n${d.description || ''}`));
        if (Array.isArray(V) && V.length === this.docs.length) {
          this.docs.forEach((d, i) => { const v = V[i]; if (Array.isArray(v) && v.length) { this.vec.set(d.name, v); nVec++; } });
          const fams = GONG_JU_FAM_LIE.filter((f) => (this.pei.prototypes[f] || []).length);
          const PV = await this.embedFn(fams.map((f) => (this.pei.prototypes[f] || []).join(' ')));
          if (Array.isArray(PV) && PV.length === fams.length) {
            fams.forEach((f, i) => { const v = PV[i]; if (Array.isArray(v) && v.length) this.protoVec.set(f, v); });
          }
        }
      } catch { /* 嵌入不可用 ⇒ 退词法 */ }
    }
    return { lexical: this.docs.length, vector: nVec };
  }

  private bm25(query: string): Array<{ name: string; score: number }> {
    const toks = qieCi(query);
    if (!toks.length) return [];
    const N = this.docs.length || 1;
    const k1 = 1.2, b = 0.75;
    const out: Array<{ name: string; score: number }> = [];
    for (let i = 0; i < this.docs.length; i++) {
      const m = this.tf[i]!;
      const len = [...m.values()].reduce((a, x) => a + x, 0) || 1;
      let s = 0;
      for (const t of toks) {
        const f = m.get(t) || 0;
        if (!f) continue;
        const df = this.df.get(t) || 0;
        const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
        s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * (len / this.avgLen)));
      }
      if (s > 0) out.push({ name: this.docs[i]!.name, score: s });
    }
    out.sort((a, b2) => b2.score - a.score);
    return out;
  }

  /**
   * RAG 召回：无嵌入模型（或未建立向量）⇒ skipped=true，调用方跳过本步骤。
   * 有嵌入 ⇒ 向量余弦 + 词法混排（0.7/0.3），并按阈值过滤。
   */
  async jianSuo(query: string, topK?: number): Promise<JianSuoJieGuo> {
    if (!this.pei.enabled) return { skipped: true, names: [], reason: 'disabled' };
    if (!this.vec.size) return { skipped: true, names: [], reason: 'no-embedding-model' };
    if (!this.docs.length) return { skipped: false, names: [], reason: 'empty-index' };
    let qv: number[] | null = null;
    try {
      const r = await this.embedFn?.([String(query || '')]);
      qv = r && Array.isArray(r[0]) ? r[0]! : null;
    } catch { qv = null; }
    if (!qv || !qv.length) return { skipped: true, names: [], reason: 'embed-failed' };
    const lex = new Map(this.bm25(query).map((x) => [x.name, x.score]));
    const lexMax = Math.max(1e-6, ...[...lex.values()]);
    const scored: Array<{ name: string; score: number }> = [];
    for (const d of this.docs) {
      const v = this.vec.get(d.name);
      if (!v) continue;
      const cos = yuXian(qv, v);
      const lx = (lex.get(d.name) || 0) / lexMax;
      const score = cos * 0.7 + lx * 0.3;
      if (score >= this.pei.threshold) scored.push({ name: d.name, score });
    }
    scored.sort((a, b2) => b2.score - a.score);
    const k = Math.max(1, Number(topK) || this.pei.topK);
    return { skipped: false, names: scored.slice(0, k).map((x) => x.name), reason: 'ok' };
  }

  /**
   * 语义路由：判断这轮话属于哪个工具族。
   * 有原型向量 ⇒ 向量余弦；否则词法原型命中率（无需嵌入模型）。
   */
  async luYou(query: string): Promise<LuYouJieGuo> {
    const q = String(query || '');
    const scores: Record<string, number> = {};
    if (this.protoVec.size && this.embedFn) {
      try {
        const r = await this.embedFn([q]);
        const qv = r && Array.isArray(r[0]) ? r[0]! : null;
        if (qv && qv.length) {
          for (const [f, v] of this.protoVec) scores[f] = yuXian(qv, v);
          const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
          return { fam: (best?.[0] as GongJuFam) || null, score: best?.[1] || 0, scores, by: 'embed' };
        }
      } catch { /* 落词法 */ }
    }
    const toks = new Set(qieCi(q));
    for (const f of GONG_JU_FAM_LIE) {
      const proto = this.pei.prototypes[f] || [];
      if (!proto.length) { scores[f] = 0; continue; }
      let hit = 0;
      for (const p of proto) {
        const pt = qieCi(p);
        if (pt.some((x) => toks.has(x))) hit++;
      }
      scores[f] = hit / proto.length;
    }
    const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];
    return { fam: (best?.[0] as GongJuFam) || null, score: best?.[1] || 0, scores, by: 'lexical' };
  }

  /** 按族取候选（路由命中时用于兜底，避免检索漏掉同族工具） */
  mingChengByFam(fam: GongJuFam | null): string[] {
    if (!fam) return [];
    return this.docs.filter((d) => (d.fam || guiFam(d.name)) === fam).map((d) => d.name);
  }

  /**
   * 总结时维护：按「召回是否被用上」微调阈值，并把高频 query 词补进原型。
   * 规则：
   *  - 召回命中（used ∩ recalled 非空）⇒ 阈值下调 0.01（更宽松，提高召回）；
   *  - 召回空转（recalled 非空但 used 为空）⇒ 阈值上调 0.01（更严格，减少噪声）；
   *  - 被实际用上的工具所属族，把 query 里出现的新词补进原型（每族上限 16）。
   */
  weiHuZongJie(fanKui: WeiHuFanKui[]): JianSuoPeiZhi {
    const rows = Array.isArray(fanKui) ? fanKui.filter((x) => x && x.query) : [];
    if (!rows.length) return this.peiZhi();
    let hit = 0, miss = 0;
    for (const r of rows) {
      const used = new Set(r.used || []);
      const recalled = r.recalled || [];
      const mingZhong = recalled.some((n) => used.has(n));
      if (mingZhong) hit++;
      else if (recalled.length) miss++;
      if (used.size) {
        const fams = new Set<string>();
        for (const n of used) fams.add(guiFam(n));
        const toks = [...new Set(qieCi(r.query))].filter((t) => t.length >= 2).slice(0, 4);
        for (const f of fams) {
          const arr = this.pei.prototypes[f] || [];
          for (const t of toks) if (!arr.includes(t) && arr.length < 16) arr.push(t);
          this.pei.prototypes[f] = arr;
        }
      }
    }
    if (hit || miss) {
      const dir = hit >= miss ? -0.01 : 0.01;
      this.pei.threshold = Math.min(0.6, Math.max(0.15, Math.round((this.pei.threshold + dir) * 100) / 100));
    }
    this.pei.stats.hit += hit;
    this.pei.stats.miss += miss;
    this.pei.stats.rounds += rows.length;
    this.pei.updatedAt = Date.now();
    return this.peiZhi();
  }

  toJSON(): JianSuoPeiZhi { return this.peiZhi(); }

  /** 应用自我调整后的参数（阈值/topK），clamp 到安全范围；下一轮检索/装配生效。 */
  sheZhiCanShu(p: { threshold?: number; topK?: number }): JianSuoPeiZhi {
    if (typeof p.threshold === 'number' && Number.isFinite(p.threshold)) {
      this.pei.threshold = Math.min(0.6, Math.max(0.15, Math.round(p.threshold * 100) / 100));
    }
    if (typeof p.topK === 'number' && Number.isFinite(p.topK)) {
      this.pei.topK = Math.min(48, Math.max(8, Math.round(p.topK)));
    }
    this.pei.updatedAt = Date.now();
    return this.peiZhi();
  }

  static fromJSON(j: unknown, yiLai: JianSuoQiYiLai = {}): GongJuJianSuo {
    const p = (j && typeof j === 'object' ? j : {}) as Partial<JianSuoPeiZhi>;
    return new GongJuJianSuo({ ...yiLai, peiZhi: p });
  }
}
