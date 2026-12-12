/**
 * 质量保障三件（纯逻辑，不联网、不读盘）：
 *  1) 独立验收器：**只在调用链里有 ≥2 个可用大模型**时启用，用非主模型复核；
 *  2) 过程监督/状态机：**只用于长任务**，检测停滞并给可执行提示；
 *  3) 轨迹奖励（PRM 轻量版）：在总结时给本轮轨迹打分，并据此微调语义路由参数。
 *
 * 取舍：不引入第二个模型服务、不把"自我评价"当成事实；所有结论都可被宿主证据推翻。
 */

import type { ZhengJu } from './ren-wu-dod.js';

/* ───────────────── 1. 独立验收器 ───────────────── */

export interface YanShouQingQiu {
  yuanWen: string;
  jiHua: Array<{ id: string; title: string; status?: string; evidence?: string }>;
  zhengJu: ZhengJu[];
  dod: { ok: boolean; missing: string[] };
}

export interface YanShouJieGuo {
  used: boolean;
  pass: boolean;
  gaps: string[];
  by?: string;
  reason?: string;
}

/** 是否具备启动条件：≥2 个可用大模型，且能选出一个非主模型 */
export function nengQiDongYanShou(moXing: string[], zhuMoXing?: string): { ok: boolean; why: string; houXuan: string[] } {
  const uniq = [...new Set((Array.isArray(moXing) ? moXing : []).map((x) => String(x || '').trim()).filter(Boolean))];
  if (uniq.length < 2) return { ok: false, why: '只有一个可用大模型', houXuan: [] };
  const zhu = String(zhuMoXing || '');
  let hou = uniq.filter((m) => m !== zhu);
  if (!hou.length) hou = uniq.slice(1);
  return { ok: hou.length > 0, why: 'ok', houXuan: hou };
}

export function gouJianYanShouTiShi(q: YanShouQingQiu): string {
  const ji = (q.jiHua || []).map((x) => `- ${x.id} ${x.title} [${x.status || '?'}] ${x.evidence ? '证据:' + x.evidence : '无证据'}`).join('\n');
  const zj = (q.zhengJu || []).slice(0, 20).map((z) => JSON.stringify(z)).join('\n');
  return [
    '你是独立验收员，不参与执行。只依据下面材料判断任务是否真的完成。',
    '判定标准：用户的原始要求逐条满足；计划步骤有可核对证据；DoD 必选项无缺失。',
    '不要因为"看起来努力过"就给通过；证据不足就判不通过并指出缺口。',
    '',
    '【用户原始要求】',
    String(q.yuanWen || '').slice(0, 4000),
    '',
    '【计划与证据】',
    ji || '（无计划）',
    '',
    '【证据清单】',
    zj || '（无证据）',
    '',
    '【DoD】' + (q.dod.ok ? '必选项已覆盖' : '缺失：' + q.dod.missing.join('；')),
    '',
    '只输出严格 JSON：{"pass":true|false,"gaps":["缺口1","缺口2"]}',
  ].join('\n');
}

function jieXiYanShou(s: string): { pass: boolean; gaps: string[] } | null {
  const t = String(s || '');
  const at = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (at < 0 || end <= at) return null;
  try {
    const j = JSON.parse(t.slice(at, end + 1)) as { pass?: unknown; gaps?: unknown };
    const pass = j.pass === true;
    const gaps = Array.isArray(j.gaps) ? j.gaps.map((x) => String(x).slice(0, 300)).filter(Boolean).slice(0, 8) : [];
    return { pass, gaps };
  } catch { return null; }
}

/**
 * 独立验收：材料已由宿主整理，这里只负责选模型、调一次、解析。
 * 解析失败 ⇒ used=false（不把"没验成"伪装成通过）。
 */
export async function duLiYanShou(
  q: YanShouQingQiu,
  moXing: string[],
  call: (mo: string, prompt: string) => Promise<string>,
  zhuMoXing?: string,
): Promise<YanShouJieGuo> {
  const n = nengQiDongYanShou(moXing, zhuMoXing);
  if (!n.ok) return { used: false, pass: false, gaps: [], reason: n.why };
  const prompt = gouJianYanShouTiShi(q);
  for (const mo of n.houXuan.slice(0, 2)) {
    try {
      const r = await call(mo, prompt);
      const j = jieXiYanShou(r);
      if (j) return { used: true, pass: j.pass, gaps: j.gaps, by: mo };
    } catch { /* 换下一个 */ }
  }
  return { used: false, pass: false, gaps: [], reason: '验收模型未返回可解析结果' };
}

/* ───────────────── 2. 过程监督 / 状态机 ───────────────── */

export type JianDuZhuangTai = 'idle' | 'executing' | 'verifying' | 'stalled' | 'done';

export interface JianDuJieGuo {
  zhuangTai: JianDuZhuangTai;
  stalled: boolean;
  hint: string;
  gongJuShu: number;
  lianXuShiBai: number;
  wuJinZhan: number;
}

export interface ChangRenWuXinHao {
  jiHuaBuShu?: number;
  yongHuWen?: string;
  gongJuShu?: number;
  yuGuToken?: number;
}

/** 长任务判定：计划 ≥5 步 / 用户明确"全部/逐个/所有" / 工具 ≥20 / 预估 token 超预算 */
export function shiChangRenWu(x: ChangRenWuXinHao): boolean {
  const bu = Number(x.jiHuaBuShu) || 0;
  if (bu >= 5) return true;
  if (Number(x.gongJuShu) >= 20) return true;
  if (Number(x.yuGuToken) >= 120000) return true;
  return /(全部|所有|逐个|每一个|逐一|整个|全量|从头到尾|一整套)/.test(String(x.yongHuWen || ''));
}

/**
 * 状态机：只记录"进展"与"失败"，不做语义判断。
 * 停滞判据（满足任一）：
 *  - 连续 3 次工具失败；
 *  - 连续 6 次工具调用都没有推进（jinZhan=false）；
 *  - 计划 ≥5 步且工具 ≥18 次但已验证步数 < 2。
 */
export class GuoChengJianDu {
  private zhuangTai: JianDuZhuangTai = 'idle';
  private gongJuShu = 0;
  private lianXuShiBai = 0;
  private wuJinZhan = 0;
  private buShu = 0;
  private yiYanZheng = 0;
  private tiShiGuo = 0;

  kaiShi(buShu = 0): void {
    this.zhuangTai = 'executing';
    this.buShu = Math.max(0, Number(buShu) || 0);
    this.gongJuShu = 0;
    this.lianXuShiBai = 0;
    this.wuJinZhan = 0;
    this.yiYanZheng = 0;
    this.tiShiGuo = 0;
  }

  jiLu(gongJu: string, ok: boolean, jinZhan = false): void {
    /* 只监督长任务：未 kaiShi（idle）时不计任何账。 */
    if (this.zhuangTai === 'idle' || this.zhuangTai === 'done') return;
    this.gongJuShu++;
    if (ok) this.lianXuShiBai = 0;
    else this.lianXuShiBai++;
    this.wuJinZhan = jinZhan ? 0 : this.wuJinZhan + 1;
    void gongJu;
  }

  /** 计划验证了一步（verified） */
  tuiJin(): void { this.yiYanZheng++; this.wuJinZhan = 0; }

  jieShu(): void { this.zhuangTai = 'done'; }

  jianCha(): JianDuJieGuo {
    let stalled = false;
    let hint = '';
    if (this.zhuangTai === 'done') {
      return { zhuangTai: 'done', stalled: false, hint: '', gongJuShu: this.gongJuShu, lianXuShiBai: this.lianXuShiBai, wuJinZhan: this.wuJinZhan };
    }
    if (this.lianXuShiBai >= 3) {
      stalled = true;
      hint = `连续 ${this.lianXuShiBai} 次工具失败：先停止重试同一调用，读错误原文、换参数或换工具，仍不行就如实报告卡点。`;
    } else if (this.wuJinZhan >= 6) {
      stalled = true;
      hint = `连续 ${this.wuJinZhan} 次调用没有推进任务：回到计划，挑一个未完成步骤做最小可验证动作，不要继续试探。`;
    } else if (this.buShu >= 5 && this.gongJuShu >= 18 && this.yiYanZheng < 2) {
      stalled = true;
      hint = '计划步数较多但验证进度落后：先把已完成步骤用 plan_verify 带证据销账，再继续下一步。';
    }
    if (stalled) {
      this.zhuangTai = 'stalled';
      this.tiShiGuo++;
      this.wuJinZhan = 0;
      this.lianXuShiBai = 0;
    } else if (this.zhuangTai !== 'idle') {
      this.zhuangTai = 'executing';
    }
    return { zhuangTai: this.zhuangTai, stalled, hint, gongJuShu: this.gongJuShu, lianXuShiBai: this.lianXuShiBai, wuJinZhan: this.wuJinZhan };
  }

  kuaiZhao(): { zhuangTai: JianDuZhuangTai; gongJuShu: number; buShu: number; yiYanZheng: number; tiShiGuo: number } {
    return { zhuangTai: this.zhuangTai, gongJuShu: this.gongJuShu, buShu: this.buShu, yiYanZheng: this.yiYanZheng, tiShiGuo: this.tiShiGuo };
  }
}

/* ───────────────── 3. 轨迹奖励 / PRM ───────────────── */

export interface GuiJi {
  tools: Array<{ name: string; ok: boolean }>;
  buShu: number;
  verified: number;
  evidence: number;
  retries: number;
  dodOk: boolean;
  /** null = 未启用独立验收 */
  yanShouOk: boolean | null;
}

export interface PingFenJieGuo {
  score: number;
  fen: Record<string, number>;
  hints: string[];
}

/** 0–1 分：完成度/工具成功率/证据/DoD/验收，重试扣分 */
export function pingFen(g: GuiJi): PingFenJieGuo {
  const bu = Math.max(0, g.buShu || 0);
  const ve = Math.max(0, Math.min(g.verified || 0, bu || Number.MAX_SAFE_INTEGER));
  const wanCheng = bu > 0 ? ve / bu : (g.dodOk ? 1 : 0.3);
  const gj = (g.tools || []);
  const chengGong = gj.length ? gj.filter((x) => x.ok).length / gj.length : 0.5;
  const zhengJu = Math.min(1, (g.evidence || 0) / 2);
  const dod = g.dodOk ? 1 : 0;
  const yan = g.yanShouOk === null ? 0.6 : (g.yanShouOk ? 1 : 0);
  const kou = Math.min(0.1, Math.max(0, g.retries || 0) * 0.02);
  const score = Math.max(0, Math.min(1,
    wanCheng * 0.35 + chengGong * 0.25 + zhengJu * 0.15 + dod * 0.15 + yan * 0.1 - kou));
  const hints: string[] = [];
  if (wanCheng < 0.8) hints.push('计划完成度偏低：未完成步骤要真做或用证据销账，不要空转。');
  if (chengGong < 0.7) hints.push('工具失败偏多：先读错误原文再换参数/换工具，避免同参重试。');
  if (zhengJu < 1) hints.push('证据不足：至少给两条可核对证据（path:/cmd:/test:）。');
  if (!g.dodOk) hints.push('DoD 必选项未覆盖：按任务类型补齐（文件存在/构建通过/发布回执等）。');
  if (g.yanShouOk === false) hints.push('独立验收未通过：按验收缺口逐条补。');
  return { score: Math.round(score * 1000) / 1000, fen: { wanCheng, chengGong, zhengJu, dod, yan }, hints };
}

export interface LuYouCanShu { threshold: number; topK: number }

/** 总结时自我优化路由参数：低分收紧阈值，工具多败提高召回 */
export function ziWoYouHua(g: GuiJi, p: LuYouCanShu): { next: LuYouCanShu; why: string[] } {
  const r = pingFen(g);
  let { threshold, topK } = p;
  const why: string[] = [];
  const shiBai = (g.tools || []).filter((x) => !x.ok).length;
  if (r.score < 0.5) { threshold = Math.min(0.6, Math.round((threshold + 0.02) * 100) / 100); why.push('本轮得分偏低 ⇒ 阈值收紧'); }
  else if (r.score > 0.8) { threshold = Math.max(0.15, Math.round((threshold - 0.01) * 100) / 100); why.push('本轮得分良好 ⇒ 阈值略放宽'); }
  if (shiBai >= 3) { topK = Math.min(48, topK + 4); why.push('工具失败偏多 ⇒ 提高召回 topK'); }
  if (r.score > 0.9 && topK > 16) { topK = Math.max(16, topK - 2); why.push('轨迹顺畅 ⇒ 收缩 topK 省 token'); }
  return { next: { threshold, topK }, why };
}
