/**
 * R333：本地模型 / 显存感知（前台选型准入）。
 *
 * 产品口径（用户原话归纳）：
 *  · 发现用的是本地模型 ⇒ 先看本机还剩多少显存，判断还能不能再启本地模型；
 *  · 牛马 A 的调用链第一个是本地模型 X，而显存已不够 ⇒ **跳过 X**，顺链用后面的非本地模型；
 *  · 链上没有可用的非本地模型 ⇒ 如实显示「当前显存不足，无法运行 X 模型」，不硬跑（不静默 OOM/长时间卡住）；
 *  · 后台非必要任务用了本地模型 ⇒ 先停下让路给对话/用户任务（见 zong-jie-zi-yuan 的 qianTai 抢占，本模块不重复实现）；
 *  · 没有前台对话也没有用户任务、后台本地模型仍因显存不足跑不了 ⇒ 在消息里通知用户（装配点见 electron-main）。
 *
 * 与后台总结准入（ziYuanKeZongJie）的**判据差别**：
 *  · 后台是"非必要任务"，CPU 忙 / GPU 忙 / 内存紧都可以拒发（让路）；
 *  · 前台是用户正在等的对话，**不因 CPU/GPU 忙碌被拒**，只判"显存放不放得下"。
 *
 * 两条诚实边界：
 *  1) 遥测拿不到（无 nvidia-smi / 非 NVIDIA / 多卡不明分配 / 端点不可达）⇒ unknown，**放行**并记审计：
 *     无法测量 ≠ 显存不足，不能因此把用户的本地模型整个禁掉（AMD/核显/纯 CPU 机器照样要用）。
 *     例外：模型需求未知**且**实测空闲显存已低于最小余量 ⇒ 拒（此时任何新模型都装不下，是可观测的事实）。
 *  2) **不卸载别人正在用的模型**：已驻留的目标模型按运行中上下文复用（不触发卸载重载）；
 *     显存不够时跳过"要新加载的本地模型"，而不是把正在跑的那个卸掉（那会打断别的任务）。
 */
import { tanCeZongJieZiYuan, ollamaZongJieXuQiu, type ZongJieHouDuan, type ZongJieZiYuan, type ZongJieXuQiu } from './zong-jie-zi-yuan.js';

const MiB = 1048576;

/** 是否本地推理后端：ollama 协议 + 回环地址。不明端点不猜本地（与 resourceLease / 请求边界装饰器同口径）。 */
export function shiBenDiHouDuan(protocol: string, baseURL: string): boolean {
  try {
    return String(protocol || '') === 'ollama'
      && ['localhost', '127.0.0.1', '[::1]'].includes(new URL(String(baseURL || '')).hostname);
  } catch { return false; }
}

export interface XianCunPanJue {
  /** 能不能用这个本地后端 */
  ok: boolean;
  /** 判据原因：ok / already-loaded / cpu-only / cloud / vram-low / unknown-gpu / unknown-model-memory */
  why: string;
  /** 遥测/需求拿不到（放行但如实标记，供审计与悬停提示） */
  unknown: boolean;
  /** 实测空闲显存（字节；拿不到为 0） */
  free: number;
  /** 显存总量（字节；拿不到为 0） */
  total: number;
  /** 本次需要新增的显存（字节；已驻留/纯 CPU/云端为 0） */
  need: number;
  /** 目标模型是否已在运行（复用不重载） */
  loaded: boolean;
}

const PAN_UNKNOWN = (why: string): XianCunPanJue => ({ ok: true, why, unknown: true, free: 0, total: 0, need: 0, loaded: false });

/**
 * 纯判据（可无头门禁）：给定本机探测结果与该后端的需求，判前台能不能用。
 * 不联网、不抛异常；任何"测不到"都走 unknown 放行，只有**实测装不下**才拒。
 */
export function qianTaiXianCunPan(r: ZongJieZiYuan | null | undefined, n: ZongJieXuQiu | null | undefined): XianCunPanJue {
  const g = (r && Array.isArray(r.gpus) && r.gpus.length === 1) ? r.gpus[0] : null;
  const keCe = !!g && Number.isFinite(g.total) && Number.isFinite(g.free) && g.total > 0 && g.free >= 0 && g.free <= g.total;
  const free = keCe ? g!.free : 0;
  const total = keCe ? g!.total : 0;
  /** 最小余量：总量的 10% 与 256MiB 取大（ KV/工作区波动留余地，不把显存吃到 0） */
  const yuLiang = keCe ? Math.max(total * 0.1, 256 * MiB) : 0;
  if (!n) {
    /* 需求测不到：只有"实测空闲已低于最小余量"才拒——此时任何新模型都装不下，是可观测事实。 */
    if (keCe && free < yuLiang) return { ok: false, why: 'vram-low', unknown: true, free, total, need: 0, loaded: false };
    return PAN_UNKNOWN('unknown-model-memory');
  }
  if (n.cloud) return { ok: true, why: 'cloud', unknown: false, free, total, need: 0, loaded: false };
  if (n.cpuOnly) return { ok: true, why: 'cpu-only', unknown: false, free, total, need: 0, loaded: false };
  /* 已驻留：同上下文复用不新增显存（KV 已按运行中上下文分配）⇒ 放行，绝不为了"省显存"去卸载正在跑的模型。 */
  if (n.loaded) return { ok: true, why: 'already-loaded', unknown: false, free, total, need: 0, loaded: true };
  const need = Number(n.vram);
  if (!Number.isFinite(need) || need < 0) return PAN_UNKNOWN('unknown-model-memory');
  if (!keCe) return { ok: true, why: 'unknown-gpu', unknown: true, free: 0, total: 0, need, loaded: false };
  if (free - need < yuLiang) return { ok: false, why: 'vram-low', unknown: false, free, total, need, loaded: false };
  return { ok: true, why: 'ok', unknown: false, free, total, need, loaded: false };
}

export interface BenDiXianCunYiLai {
  tanCe?: () => Promise<ZongJieZiYuan>;
  xuQiu?: (b: ZongJieHouDuan, signal: AbortSignal) => Promise<ZongJieXuQiu | null>;
  audit?: (reason: string, detail?: Record<string, unknown>) => void;
  shiZhong?: () => number;
  /** 遥测缓存有效期（默认 5s，与后台总结同口径） */
  tanCeHuanCunMs?: number;
  /** 需求缓存有效期（默认 30s：api/show+ps+tags 三次只读请求，不该每发一次对话都打一遍） */
  xuQiuHuanCunMs?: number;
}

/** 带缓存/超时/审计的准入器（装配一次，选型循环每候选调一次）。 */
export function chuangJianBenDiXianCun(yiLai: BenDiXianCunYiLai = {}) {
  const tanCe = yiLai.tanCe || tanCeZongJieZiYuan;
  const xuQiu = yiLai.xuQiu || ollamaZongJieXuQiu;
  const now = yiLai.shiZhong || (() => Date.now());
  const tanCeMs = Number(yiLai.tanCeHuanCunMs ?? 5000);
  const xuQiuMs = Number(yiLai.xuQiuHuanCunMs ?? 30000);
  let cache: { ts: number; v: ZongJieZiYuan } | undefined;
  let probe: Promise<ZongJieZiYuan> | undefined;
  const xuQiuCun = new Map<string, { ts: number; v: ZongJieXuQiu | null }>();

  async function quZiYuan(): Promise<ZongJieZiYuan | null> {
    if (cache && now() - cache.ts <= tanCeMs) return cache.v;
    probe ||= tanCe();
    try {
      const v = await probe;
      cache = { ts: now(), v };
      return v;
    } catch { return null; } finally { probe = undefined; }
  }

  async function quXuQiu(b: ZongJieHouDuan): Promise<ZongJieXuQiu | null> {
    const k = b.baseURL + '|' + b.model;
    const hit = xuQiuCun.get(k);
    if (hit && now() - hit.ts <= xuQiuMs) return hit.v;
    let v: ZongJieXuQiu | null = null;
    try { v = await xuQiu(b, AbortSignal.timeout(4000)); } catch { v = null; }
    xuQiuCun.set(k, { ts: now(), v });
    if (xuQiuCun.size > 64) { const di = xuQiuCun.keys().next().value; if (di !== undefined) xuQiuCun.delete(di); }
    return v;
  }

  /** 准入：非本地后端恒放行（云端不占本机显存）。 */
  async function zhunRu(b: ZongJieHouDuan): Promise<XianCunPanJue> {
    if (!b.local) return { ok: true, why: 'not-local', unknown: false, free: 0, total: 0, need: 0, loaded: false };
    const [r, n] = [await quZiYuan(), await quXuQiu(b)];
    const pan = qianTaiXianCunPan(r, n);
    try {
      yiLai.audit?.(pan.ok ? (pan.unknown ? 'local-vram-unknown' : 'local-vram-ok') : 'local-vram-blocked', {
        model: b.model, why: pan.why, freeMiB: Math.round(pan.free / MiB), totalMiB: Math.round(pan.total / MiB),
        needMiB: Math.round(pan.need / MiB), loaded: pan.loaded, context: Number(n?.context || 0) || 0,
      });
    } catch { /* 审计失败不影响准入 */ }
    return pan;
  }

  return { zhunRu, qingHuanCun: () => { cache = undefined; xuQiuCun.clear(); } };
}

/** 显存数字（MiB 整数字符串）；测不到返回空串，由调用方用界面文案填「未知」，不编造。 */
export function xianCunShuZi(pan: XianCunPanJue): { free: string; need: string; total: string } {
  const huo = (v: number) => (Number.isFinite(v) && v > 0 ? String(Math.round(v / MiB)) + ' MiB' : '');
  return { free: huo(pan.free), need: huo(pan.need), total: huo(pan.total) };
}