/**
 * fen-shen-hou-tai —— R539 分身 detach 后台化的纯逻辑核心（可无头断言）。
 *
 * 融入理念（联网学习 R539）：
 *  · durable workflow：账本持久化、重启对账（running→interrupted）、断点可续；
 *  · event-driven wake：完成/失败/超时/停滞才唤醒，**不轮询**；唤醒路由去重/合批/用户优先；
 *  · conformal prediction：用历史 actual/predicted 残差分位数做**有覆盖率保证**的 deadline 校准；
 *  · 通知策略分级：终止=记录立即+模型下一轮；异常=模型内部处理不提醒用户；审批/授权=立即呈现。
 *
 * 锁定决策（R536–R538b）：maxCap 初始 12h；执行预测 clamp≤maxCap 无需审批；
 * 总结自改进想把 maxCap 改到 >24h 需用户审批（批准前旧值）；合并上限只改 auto、clamp[1,50]；
 * 派发阈值 clamp[10s,600s]；三自改进单调正向；连续 2 轮预测超时停止返回牛马；判有异常立即停止。
 */

export type BgStatus =
  | 'running' | 'background' | 'await-wake' | 'await-auth' | 'timeout-judging'
  | 'stopping' | 'destroying' | 'done' | 'failed' | 'stopped' | 'destroyed' | 'interrupted';

export const MAX_CAP_MO_REN = 12 * 3600 * 1000;      // 12h
export const MAX_CAP_SHEN_PI_XIAN = 24 * 3600 * 1000; // 24h 审批线（固定，不可自改进突破）
export const PAI_FA_YU_ZHI_MO_REN = 45 * 1000;        // 45s
export const YU_ZHI_MIN = 10 * 1000, YU_ZHI_MAX = 600 * 1000;
export const SHANG_XIAN_MIN = 1, SHANG_XIAN_MAX = 50;
export const LIAN_XU_CHAO_SHI_SHANG_XIAN = 2;
export const FEN_SHEN_CHONG_SHI_SHANG_XIAN = 2;
export const SHOU_WEI_QIANG_ZHI_MS = 30 * 1000;

export interface YuCeJiLu { predicted: number; actual?: number; timeoutRound?: number; abnormal?: boolean; continued?: boolean; ts: number }
export interface HouTaiPeiZhi {
  /** 预测文本承载的参数：基础倍率 + conformal 分位 + maxCap + 派发阈值 */
  beiLv: number; fenWei: number; maxCap: number; paiFaYuZhi: number;
  /** 合并上限（auto 档自改进值）；用户显式值优先不覆盖 */
  shangXianAuto: number;
  history: YuCeJiLu[];
  capHistory: Array<{ rejectQueue: number; resource: number; value: number; ts: number }>;
  dispatchHistory: Array<{ mis: number; miss: number; value: number; ts: number }>;
}
export const MO_REN_PEI_ZHI: HouTaiPeiZhi = {
  beiLv: 1, fenWei: 0.9, maxCap: MAX_CAP_MO_REN, paiFaYuZhi: PAI_FA_YU_ZHI_MO_REN,
  shangXianAuto: 8, history: [], capHistory: [], dispatchHistory: [],
};

/** conformal 校准因子：历史 actual/predicted 残差的 fenWei 分位（≥1 兜底），无历史=1 */
export function conformalYinZi(history: YuCeJiLu[], fenWei: number): number {
  const ratios = (history || [])
    .filter((h) => h && Number(h.predicted) > 0 && Number(h.actual) > 0)
    .map((h) => Number(h.actual) / Number(h.predicted))
    .sort((a, b) => a - b);
  if (!ratios.length) return 1;
  const q = Math.max(0, Math.min(1, fenWei));
  const idx = Math.min(ratios.length - 1, Math.ceil(q * ratios.length) - 1);
  return Math.max(1, ratios[Math.max(0, idx)] ?? 1);
}

/** 执行预测：base * 倍率 * conformal 因子，clamp ≤ maxCap（无需审批） */
export function yuCeSiMiao(baseMs: number, pz: HouTaiPeiZhi): number {
  const yin = conformalYinZi(pz.history, pz.fenWei);
  const raw = Math.max(1000, Number(baseMs) || 0) * Math.max(0.1, pz.beiLv) * yin;
  return Math.min(Math.max(1000, pz.maxCap), Math.round(raw));
}

/** 派发判据：预计等待>阈值 且 无需 AI 持续决策 ⇒ 转后台 */
export function yingPaiHouTai(estWaitMs: number, needsAiContinuous: boolean, pz: HouTaiPeiZhi): boolean {
  if (needsAiContinuous) return false;
  return Number(estWaitMs) > pz.paiFaYuZhi;
}

/** 超时裁决：判有异常→立即停止；无异常→续跑+新预测；连续2轮超→停止返回牛马 */
export function chaoShiCaiJue(
  task: { deadline: number; rounds: number; baseMs: number },
  now: number, abnormal: boolean, pz: HouTaiPeiZhi,
): { action: 'stop-abnormal' | 'stop-2rounds' | 'continue'; newDeadline?: number; record: YuCeJiLu } {
  /* 记录本轮**预测窗口长度**（原实现算式绕，实测=上一轮预测秒数）；actual=到点时刻 */
  const rec: YuCeJiLu = { predicted: Math.max(1000, Number(task.baseMs) || 1000), actual: now, timeoutRound: task.rounds + 1, abnormal, ts: now };
  if (abnormal) return { action: 'stop-abnormal', record: { ...rec, continued: false } };
  const rounds = task.rounds + 1;
  if (rounds >= LIAN_XU_CHAO_SHI_SHANG_XIAN) return { action: 'stop-2rounds', record: { ...rec, continued: false } };
  const nd = now + yuCeSiMiao(task.baseMs, pz);
  return { action: 'continue', newDeadline: nd, record: { ...rec, continued: true } };
}

/** 单调正向采纳：新指标误差≤旧才接受（用于预测/派发/上限三族） */
export function danDiaoZhengXiang(oldErr: number, newErr: number): boolean {
  return Number(newErr) <= Number(oldErr);
}
export function yuCeWuCha(history: YuCeJiLu[]): number {
  const hs = (history || []).filter((h) => h && Number(h.predicted) > 0 && Number(h.actual) > 0);
  if (!hs.length) return 0;
  return hs.reduce((s, h) => s + Math.abs(Number(h.actual) - Number(h.predicted)) / Number(h.predicted), 0) / hs.length; // MAPE
}
/** maxCap 自改进：>24h 需审批；否则**用候选上限重算历史误差，不升才采纳**（R541 修正：原实现自比恒真） */
export function yuCeWuChaWith(pz: HouTaiPeiZhi, maxCap: number): number {
  const yin = conformalYinZi(pz.history, pz.fenWei);
  const hs = (pz.history || []).filter((h) => h && Number(h.predicted) > 0 && Number(h.actual) > 0);
  if (!hs.length) return 0;
  return hs.reduce((s, h) => s + Math.abs(Number(h.actual) - Math.min(maxCap, Number(h.predicted) * yin)) / Number(h.actual), 0) / hs.length;
}
export function maxCapGaiJin(pz: HouTaiPeiZhi, houXuan: number): { accept: boolean; needsApproval: boolean; value: number } {
  const v = Math.max(60 * 1000, Math.round(houXuan));
  if (v > MAX_CAP_SHEN_PI_XIAN) return { accept: false, needsApproval: true, value: pz.maxCap };
  const ok = danDiaoZhengXiang(yuCeWuChaWith(pz, pz.maxCap), yuCeWuChaWith(pz, v));
  return { accept: ok, needsApproval: false, value: v };
}
/** 合并上限自改进（只改 auto）：加权(拒派排队+资源压力)不升才采纳；clamp[1,50]；不到0 */
export function shangXianGaiJin(pz: HouTaiPeiZhi, houXuan: number, oldWeighted: number, newWeighted: number): { accept: boolean; value: number } {
  const v = Math.max(SHANG_XIAN_MIN, Math.min(SHANG_XIAN_MAX, Math.round(houXuan)));
  return { accept: danDiaoZhengXiang(oldWeighted, newWeighted), value: v };
}
/** 派发阈值自改进：clamp[10s,600s]；误派+漏派不升才采纳 */
export function yuZhiGaiJin(pz: HouTaiPeiZhi, houXuan: number, oldErr: number, newErr: number): { accept: boolean; value: number } {
  const v = Math.max(YU_ZHI_MIN, Math.min(YU_ZHI_MAX, Math.round(houXuan)));
  return { accept: danDiaoZhengXiang(oldErr, newErr), value: v };
}

/** 唤醒路由：去重+合批+用户优先（priority 小=优先）；返回应注入的合并消息 */
export interface WakeItem { sessionId: string; kind: 'done' | 'failed' | 'timeout' | 'terminated' | 'approval' | 'auth'; taskId: string; text: string; priority: number; ts: number }
export function wakeLuYou(items: WakeItem[]): WakeItem[] {
  const seen = new Set<string>();
  const out: WakeItem[] = [];
  for (const it of [...(items || [])].sort((a, b) => a.priority - b.priority || a.ts - b.ts)) {
    const key = it.sessionId + ':' + it.taskId + ':' + it.kind;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(it);
  }
  return out;
}

/** 终止预设文本（系统小字记录，非模型回复） */
export function zhongZhiWenBen(ming: string, hao: number, reason: 'user' | 'timeout' | 'abnormal' | 'destroy', at = Date.now()): string {
  const why = reason === 'user' ? '用户停止' : reason === 'timeout' ? '预测超时' : reason === 'abnormal' ? '异常' : '销毁';
  const shi = new Date(at).toLocaleString('zh-CN', { hour12: false });
  return `任务「${ming}」（小弟${hao}号）已经被终止（${why} · ${shi}）。`;
}

/** 重启对账：running/background/await-* 的子进程已死 ⇒ interrupted（不自动重跑） */
export function chongQiDuiZhang<T extends { status?: string }>(items: T[]): T[] {
  return (items || []).map((x) => {
    const s = String(x.status || '');
    if (['running', 'background', 'await-wake', 'await-auth', 'timeout-judging'].includes(s)) return { ...x, status: 'interrupted' };
    return x;
  });
}

/** 状态机合法迁移（防重入/非法跳变） */
const YUN_XU: Record<string, string[]> = {
  running: ['background', 'await-auth', 'timeout-judging', 'stopping', 'done', 'failed', 'interrupted'],
  background: ['await-wake', 'await-auth', 'timeout-judging', 'stopping', 'done', 'failed', 'interrupted'],
  'await-wake': ['running', 'background', 'stopping', 'done', 'failed', 'interrupted'],
  'await-auth': ['running', 'background', 'stopping', 'failed', 'interrupted'],
  'timeout-judging': ['background', 'stopping', 'failed', 'done', 'interrupted'],
  stopping: ['destroying', 'stopped', 'failed'],
  destroying: ['destroyed'],
  done: ['destroying'], failed: ['destroying'], stopped: ['destroying'], interrupted: ['destroying'],
  destroyed: [],
};
export function zhuangTaiKeQian(from: string, to: string): boolean {
  return (YUN_XU[from] || []).includes(to);
}
