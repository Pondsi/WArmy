import { XIEYI_GONGJU_ZHICHI } from './tools.js';
import type {
  HuanCunYongLiang,
  LiaoTianPian,
  LiaoTianXiaoXi,
  LiaoTianQingQiu,
  LiaoTianXiangYing,
  MoxingGongYing,
  GongYingRenZheng,
  GongYingXieYi,
  ShiYanGuanCha,
} from './types.js';

/** R231 实验 send 许可（方案 §6.2）：无 observer 零影响；预算错误抛 shiYanYuSuan: 前缀（调用方不得重试） */
export function shiYanFaSongXuKe(guanCha: ShiYanGuanCha | undefined, attempt: number): void {
  if (!guanCha) return;
  guanCha.qianChang?.(attempt);
  if (guanCha.yunXu && !guanCha.yunXu(attempt)) throw new Error('shiYanYuSuan: budget_exhausted');
}

/** 统一缓存用量归一化 */
export function guiFanYongLiang(
  raw: Record<string, unknown> | undefined,
  protocol: GongYingXieYi
): HuanCunYongLiang {
  const shuZhi = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

  if (protocol === 'openai-compatible') {
    // DeepSeek: prompt_cache_hit_tokens / prompt_cache_miss_tokens
    // OpenAI: prompt_tokens_details.cached_tokens
    // R308⑤：部分网关（如 MiMo flash）不回报任何缓存明细 ⇒ cacheReported=false，界面显示「未反馈」而非误导的 0。
    const xiangQing = raw?.prompt_tokens_details as { cached_tokens?: number } | undefined;
    /* R317：必须真的给了数字才算“回报了缓存明细”；空对象 prompt_tokens_details:{} 不得算（否则 MiMo flash 误显 0）。 */
    const youMingXi = shuZhi(raw?.prompt_cache_hit_tokens) > 0 || (raw?.prompt_cache_hit_tokens !== undefined && shuZhi(raw?.prompt_cache_miss_tokens) >= 0)
      || (typeof raw?.prompt_cache_miss_tokens === 'number')
      || (typeof raw?.cache_hit_tokens === 'number') || (typeof raw?.cached_tokens === 'number')
      || (typeof xiangQing?.cached_tokens === 'number');
    const mingZhong =
      shuZhi(raw?.prompt_cache_hit_tokens) || shuZhi(raw?.cache_hit_tokens) || shuZhi(raw?.cached_tokens) || shuZhi(xiangQing?.cached_tokens);
    const weiMingZhong = shuZhi(raw?.prompt_cache_miss_tokens);
    const tiShiCi = shuZhi(raw?.prompt_tokens);
    const wancheng = shuZhi(raw?.completion_tokens);
    return {
      promptTokens: tiShiCi,
      completionTokens: wancheng,
      totalTokens: shuZhi(raw?.total_tokens) || tiShiCi + wancheng,
      cacheHitTokens: mingZhong,
      cacheMissTokens: weiMingZhong || Math.max(0, tiShiCi - mingZhong),
      cacheReported: youMingXi,
      /**
       * `source` 的口径（第 44 轮 token 真实化）：**端点报出来的数字就是原生**，不能标成 `estimated`。
       * 以前这里把"只有 prompt_tokens、没有缓存明细"标成估算 ⇒ 上层拿不到任何原生样本，
       * 校准闭环（真实/估算 比值）永远不会启动。我们的猜测只在我们自己算的兜底里标 `estimated`。
       */
      source: tiShiCi || wancheng || mingZhong || weiMingZhong ? 'native' : 'none',
    };
  }

  if (protocol === 'anthropic') {
    const huanCunDuQu = shuZhi(raw?.cache_read_input_tokens);
    const huanCunChuangJian = shuZhi(raw?.cache_creation_input_tokens);
    const shuRu = shuZhi(raw?.input_tokens);
    const shuChu = shuZhi(raw?.output_tokens);
    return {
      promptTokens: shuRu + huanCunChuangJian + huanCunDuQu,
      completionTokens: shuChu,
      totalTokens: shuRu + huanCunChuangJian + huanCunDuQu + shuChu,
      cacheHitTokens: huanCunDuQu,
      cacheMissTokens: huanCunChuangJian + shuRu,
      cacheReported: raw?.cache_read_input_tokens !== undefined || raw?.cache_creation_input_tokens !== undefined,
      source: shuRu || shuChu || huanCunDuQu || huanCunChuangJian ? 'native' : 'none',
    };
  }

  // ollama：原生 /api/chat 通常只给 prompt_eval_count/eval_count；新版若带 cached_tokens 也如实采纳。
  const tiShiCi = shuZhi(raw?.prompt_eval_count);
  const wancheng = shuZhi(raw?.eval_count);
  const huanCun = shuZhi(raw?.cached_tokens) || shuZhi(raw?.cache_hit_tokens) || shuZhi((raw?.prompt_tokens_details as { cached_tokens?: number } | undefined)?.cached_tokens);
  const baoCun = typeof raw?.cached_tokens === 'number' || typeof raw?.cache_hit_tokens === 'number' || typeof (raw?.prompt_tokens_details as { cached_tokens?: number } | undefined)?.cached_tokens === 'number';
  return {
    promptTokens: tiShiCi,
    completionTokens: wancheng,
    totalTokens: tiShiCi + wancheng,
    cacheHitTokens: huanCun,
    cacheMissTokens: Math.max(0, tiShiCi - huanCun),
    cacheReported: baoCun,
    /** Ollama 的 `prompt_eval_count` 是它**自己分词器数出来的**，是原生测量而非估算 ⇒ `native` */
    source: tiShiCi || wancheng ? 'native' : 'none',
  };
}

export function kongYongLiang(): HuanCunYongLiang {
  return {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    cacheHitTokens: 0,
    cacheMissTokens: 0,
    cacheReported: false,
    source: 'none',
  };
}

/** R308⑩：清理供应商截断产生的替换符/孤立代理项（「4. 」乱码），不改动正常正文。 */
export function qingLiLuanMa(s: string): string {
  return String(s || '')
    .replace(/\uFFFD/g, '')
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
}

/**
 * 非流式对话的单次上限：整段回复要在一个响应里生成完（长文 3000~5000 字按 ~40 tok/s 要 2~3 分钟），
 * 用 120 s 的通用默认值会把正常的长回复截成超时。
 */
export const FEI_LIU_CHAT_MS = 300_000;

export async function qingQiuJson<T>(
  url: string,
  init: RequestInit & { timeoutMs?: number },
  auth: GongYingRenZheng,
  guanCha?: ShiYanGuanCha
): Promise<T> {
  const timeoutMs = init.timeoutMs ?? auth.timeoutMs ?? 120_000;
  const jieZhi = Date.now() + timeoutMs;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...auth.headers,
    ...((init.headers as Record<string, string>) || {}),
  };
  /**
   * **429/5xx 必须退避重试**（多项目并发验收真机：同一家供应商 10 路并发直接 429，
   * 执行者被整轮判崩溃 —— 这不是任务失败，是供应商让我们慢一点）。
   * 只重试临时错误；401/400 这类配置/参数错误一次就够，绝不拿重试掩盖。
   */
  for (let ci = 1; ; ci++) {
    if (init.signal?.aborted) throw new Error('aborted');
    shiYanFaSongXuKe(guanCha, ci);
    const shengYu = Math.max(1000, jieZhi - Date.now());
    const kongZhiQi = new AbortController();
    const jiShiQi = setTimeout(() => kongZhiQi.abort(new Error('timeout')), shengYu);
    try {
      // 调用方的取消信号与本函数的超时必须同时生效：只用调用方信号时，挂住的请求永远不会超时
      const res = await fetch(url, {
        ...init,
        headers,
        signal: init.signal ? AbortSignal.any([init.signal, kongZhiQi.signal]) : kongZhiQi.signal,
      });
      const text = await res.text();
      if (!res.ok) {
        const linShi = res.status === 429 || (res.status >= 500 && res.status <= 504);
        if (linShi && ci < 6 && Date.now() < jieZhi) {
          const retryAfter = Number(res.headers.get('retry-after')) || 0;
          const deng = Math.min(15_000, Math.max(800, retryAfter > 0 ? retryAfter * 1000 : ci * 1500));
          await new Promise((r) => setTimeout(r, deng));
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 300)}` + (chatCuoWuTiShi(`HTTP ${res.status}: ${text}`) ? ' ' + chatCuoWuTiShi(`HTTP ${res.status}: ${text}`) : ''));
      }
      return JSON.parse(text) as T;
    } catch (e) {
      const msg = String((e as Error)?.message || e);
      const shiHttp = /^HTTP \d{3}:/.test(msg);
      const keChong = (!shiHttp || /^HTTP (429|5\d\d):/.test(msg)) && !msg.startsWith('shiYanYuSuan:');
      if (keChong && ci < 6 && Date.now() < jieZhi && !init.signal?.aborted) {
        await new Promise((r) => setTimeout(r, Math.min(8000, ci * 1500)));
        continue;
      }
      /* R371：网络/超时等 catch 重抛也加对应提示（用户取消不加） */
      if (init.signal?.aborted) throw e;
      const tiShi = chatCuoWuTiShi(msg);
      throw tiShi ? new Error(msg + ' ' + tiShi) : e;
    } finally {
      clearTimeout(jiShiQi);
    }
  }
}

export function pinJieUrl(base: string, path: string): string {
  const b = String(base || '').slice(0, 2048);
  const p = String(path || '').slice(0, 2048);
  return `${b.replace(/\/+$/, '')}/${p.replace(/^\/+/, '')}`;
}

/**
 * OpenAI 兼容端点的 baseURL 规范化：`chat/completions` / `models` 都挂在 `/v1` 下，
 * 少了 `/v1` 就是 **HTTP 404**（真事故：DeepSeek 预设写成 `https://api.deepseek.com`）。
 */
export function guiFanBaseURL(u: string): string {
  const s0 = String(u || '').trim().slice(0, 2048).replace(/\/+$/, '');
  if (!s0) return s0;
  if (/\/v\d+[a-z]*$/i.test(s0)) return s0;                       // 已带版本段：不动
  if (/api\.deepseek\.com$|api\.xiaomimimo\.com$|api\.openai\.com$|api\.moonshot\.cn$|api\.siliconflow\.cn$|open\.bigmodel\.cn\/api\/paas$/i.test(s0)) {
    return s0 + '/v1';
  }
  return s0;
}

/**
 * R370：额度/余额类错误识别。OpenRouter 密钥月度额度超限时回 **403 "Key limit exceeded (monthly limit)"**，
 * 属额度类（不应判端点/鉴权错而阻止添加供应商）；旧正则只认 402/insufficient/balance/quota，漏了 key/monthly/spend limit。
 */
export function shiFouYuELeiCuoWu(vt: string): boolean {
  return /insufficient|balance|quota|余额|额度|402|payment|credit|exceeded.*balance|key limit|monthly limit|spend limit|limit exceeded|rate.?limit/i.test(String(vt || ''));
}

/**
 * R370：拉取后最小聊天验证的模型选择：优先免费模型（OpenRouter id 以 ':free' 结尾），
 * 避免拿付费/stealth 首模型做验证（付费模型额度超限会 403、stealth 模型可能无端点），既不耗用户额度也不误判。
 */
export function xuanMoXingYanZheng(models: string[]): string {
  const list = models || [];
  const free = list.find((m) => /:free$/i.test(String(m)));
  return free || list[0] || '';
}

/** R378（方案 A）：错误提示翻译接缝——宿主注入 t()；未注入时回退 zh-CN 文案（纯函数/单测可用）。 */
let cuoWuFanYi: ((k: string) => string) | null = null;
export function sheCuoWuFanYi(fn: (k: string) => string): void { cuoWuFanYi = fn; }
const fanYi = (k: string, zh: string): string => (cuoWuFanYi ? (cuoWuFanYi(k) || zh) : zh);
/**
 * R371：聊天错误（401/402/403/404/429/5xx/网络/超时）→ 对应友好提示。
 * 追加在原始错误消息后（保留 HTTP xxx 前缀供上层正则判别），界面即能看到对应提示。
 * 顺序：401 鉴权 → 402/额度（含 OpenRouter 403 key-limit）→ 403 权限 → 404 → 429 → 5xx → 超时 → 网络。
 */
export function chatCuoWuTiShi(msg: string): string {
  const m = String(msg || '');
  /* R372（答 R177ad §4.1）：先锚定 HTTP 状态码按码查表，避免裸子串误判（模型名含 401/402、503 限流被误判额度等）；
   * 关键词仅作无状态码时的兜底，且不用裸数字/跨类歧义词（limit exceeded 须带 key/monthly/spend 上下文）。 */
  const st = (m.match(/(?:HTTP|stream)\s*(\d{3})/) || m.match(/(?:^|[\s:])(\d{3}):/) || [])[1];
  if (st) {
    const code = Number(st);
    if (code === 401) return fanYi('chat.errHint.auth', '【401 鉴权失败】API Key 无效或与站点不匹配：请到 设置→模型 核对该供应商的 Key 与接口地址。');
    if (code === 402) return fanYi('chat.errHint.quota', '【402/额度不足】供应商余额或密钥额度超限：请充值/提额或更换密钥（OpenRouter 月度额度在其控制台调整）。');
    if (code === 403) return /\b(key limit|monthly limit|spend(?:ing)? limit|balance|quota|credit|payment|funds)\b/i.test(m) ? fanYi('chat.errHint.quota', '【402/额度不足】供应商余额或密钥额度超限：请充值/提额或更换密钥（OpenRouter 月度额度在其控制台调整）。') : fanYi('chat.errHint.forbidden', '【403 拒绝访问】密钥权限不足或受区域/策略限制：请检查密钥权限与账户限制。');
    if (code === 404) return fanYi('chat.errHint.notFound', '【404 模型/端点不存在】模型 id 或接口地址有误（是否缺 /v1、模型是否已下架）。');
    if (code === 429) return fanYi('chat.errHint.rateLimit', '【429 限流】请求过频：已自动退避重试仍超限，请稍后再试或降低并发。');
    if (code >= 500 && code <= 599) return fanYi('chat.errHint.server', '【5xx 供应商服务端错误】对方服务异常：请稍后重试。');
    return '';
  }
  /* R374（答 R177af §2.3 采纳）：歧义类（额度 402/权限 403）只由状态码判；无码兜底只留高置信低歧义关键词，
   * 额度/权限无码时不给提示（返回空）而非猜——“无提示”比“错误处置建议”危害小。终结补正则循环。 */
  if (/unauthorized|invalid[\s_-]?api[\s_-]?key|incorrect[\s_-]?api[\s_-]?key|authentication failed/i.test(m)) return fanYi('chat.errHint.auth', '【401 鉴权失败】API Key 无效或与站点不匹配：请到 设置→模型 核对该供应商的 Key 与接口地址。');
  if (/not found|no endpoints/i.test(m)) return fanYi('chat.errHint.notFound', '【404 模型/端点不存在】模型 id 或接口地址有误（是否缺 /v1、模型是否已下架）。');
  if (/rate limit|too many requests/i.test(m)) return fanYi('chat.errHint.rateLimit', '【429 限流】请求过频：已自动退避重试仍超限，请稍后再试或降低并发。');
  if (/server error|bad gateway|overloaded|internal error|service unavailable/i.test(m)) return fanYi('chat.errHint.server', '【5xx 供应商服务端错误】对方服务异常：请稍后重试。');
  if (/timeout|超时|ETIMEDOUT/i.test(m)) return fanYi('chat.errHint.timeout', '【超时】请求超时：网络或供应商响应慢，请重试。');
  if (/ENOTFOUND|ECONNREFUSED|fetch failed|ECONNRESET|socket hang up|network/i.test(m)) return fanYi('chat.errHint.network', '【网络错误】无法连接供应商：请检查网络/接口地址/代理。');
  return '';
}

export abstract class JichuGongYing implements MoxingGongYing {
  abstract readonly id: string;
  abstract readonly protocol: GongYingXieYi;
  readonly baseURL: string;
  protected auth: GongYingRenZheng;

  constructor(auth: GongYingRenZheng, defaultBase: string) {
    this.auth = auth;
    this.baseURL = guiFanBaseURL(auth.baseURL || defaultBase);
  }

  abstract chat(Qiu: LiaoTianQingQiu, signal?: AbortSignal): Promise<LiaoTianXiangYing>;
  abstract chatStream(Qiu: LiaoTianQingQiu, signal?: AbortSignal): AsyncIterable<LiaoTianPian>;
  abstract listModels(signal?: AbortSignal): Promise<string[]>;

  /** 第 104 轮：默认没有服务端取消接口；只有真有接口的子类才覆盖。 */
  async cancel(_req: { id?: string; signal?: AbortSignal }): Promise<{ supported: boolean; ok: boolean; detail?: string }> {
    return { supported: false, ok: false, detail: 'provider has no server-side cancel endpoint' };
  }

  /**
   * function calling 能力：默认按协议表判定（tools.ts）。
   * 写成 getter 而不是字段，是因为 protocol 由子类以字段形式声明。
   */
  get supportsTools(): boolean {
    return XIEYI_GONGJU_ZHICHI[this.protocol] ?? true;
  }

  async ping(signal?: AbortSignal): Promise<{ ok: boolean; latencyMs: number; detail?: string }> {
    const qiShiShiJian = performance.now();
    try {
      await this.listModels(signal);
      return { ok: true, latencyMs: +(performance.now() - qiShiShiJian).toFixed(1) };
    } catch (e) {
      // listModels 失败时退回一次最小 chat
      try {
        await this.chat(
          {
            model: '',
            xiaoXiJi: [{ role: 'user', content: 'ping' }],
            maxTokens: 1,
          },
          signal
        );
        return { ok: true, latencyMs: +(performance.now() - qiShiShiJian).toFixed(1) };
      } catch (e2) {
        return {
          ok: false,
          latencyMs: +(performance.now() - qiShiShiJian).toFixed(1),
          detail: String((e2 as Error).message || e),
        };
      }
    }
  }
}

export function zhuanHuanOpenAI(xiaoXiJi: LiaoTianXiaoXi[]): unknown[] {
  return xiaoXiJi.map((m) => {
    if (m.role === 'tool') {
      return {
        role: 'tool',
        content: m.content,
        tool_call_id: m.toolCallId,
      };
    }
    if (m.role === 'assistant' && m.gongJuDiaoYongJi?.length) {
      /** 丢掉 function.name 为空的调用：API 会 400「missing a function name」 */
      const youXiao = m.gongJuDiaoYongJi.filter((t) => t.function?.name);
      return {
        role: 'assistant',
        content: m.content || null,
        // 只在端点自己吐过思考时回传（OpenAI 官方不吐 ⇒ 不会多出它不认的字段）
        ...(m.reasoning ? { reasoning_content: m.reasoning } : {}),
        tool_calls: youXiao.map((t) => ({
          id: t.id,
          type: 'function',
          function: t.function,
          ...(t.extra_content ? { extra_content: t.extra_content } : {}),
        })),
      };
    }
    // 多模态（含图片）：原样透传内容块数组 —— 视觉模型因此能真的看到图
    if (Array.isArray(m.content)) return { role: m.role, content: m.content };
    return { role: m.role, content: m.content };
  });
}

export function jieXiOpenAIXiangYing(json: {
  id?: string;
  model?: string;
  choices?: Array<{
    message?: {
      role?: string;
      content?: string | null;
      /** 思考过程：各家字段名不同（MiMo/DeepSeek 用 reasoning_content，部分网关用 reasoning） */
      reasoning_content?: string | null;
      reasoning?: string | null;
      tool_calls?: Array<{
        id: string;
        type?: string;
        function?: { name: string; arguments: string };
      }>;
    };
    finish_reason?: string;
  }>;
  usage?: Record<string, unknown>;
}): LiaoTianXiangYing {
  const xuanXiang = json.choices?.[0];
  const xiaoXi = xuanXiang?.message;
  const gongJuDiaoYongJi = (xiaoXi?.tool_calls || [])
    .map((t) => {
      const fn = (t as { function?: { name?: string; arguments?: unknown }; name?: string; arguments?: unknown }).function
        || (t as { function?: { name?: string; arguments?: unknown }; name?: string; arguments?: unknown });
      const name = String(fn?.name || (t as { name?: string }).name || '');
      const args = fn?.arguments ?? (t as { arguments?: unknown }).arguments;
      const extra = (t as { extra_content?: Record<string, unknown> }).extra_content;
      return {
        id: t.id || `call-${Math.random().toString(36).slice(2)}`,
        type: 'function' as const,
        function: {
          name,
          arguments: typeof args === 'string' ? args : JSON.stringify(args ?? {}),
        },
        ...(extra ? { extra_content: extra } : {}),
      };
    })
    .filter((c) => c.function.name);
  return {
    id: json.id || `chatcmpl-${Date.now()}`,
    model: json.model || '',
    choices: [
      {
        index: 0,
        message: {
          role: 'assistant',
          content: xiaoXi?.content || '',
          /**
           * **非流式也要带上思考过程**。
           *
           * 真缺陷：流式路径（openai.ts chatStream）一直读 `reasoning_content`，
           * 这里非流式却整个丢掉 ⇒ 凡是走非流式的轮次（空参回退、流式失败兜底、
           * 判卡死/分类等内部调用）思考过程**全部消失**，界面上那一轮就是"没思考"。
           */
          ...((xiaoXi?.reasoning_content || xiaoXi?.reasoning)
            ? { reasoning: String(xiaoXi.reasoning_content || xiaoXi.reasoning) }
            : {}),
          gongJuDiaoYongJi: gongJuDiaoYongJi.length ? gongJuDiaoYongJi : undefined,
        },
        finishReason: xuanXiang?.finish_reason || 'stop',
      },
    ],
    usage: guiFanYongLiang(json.usage, 'openai-compatible'),
    raw: json,
  };
}
