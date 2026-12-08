/**
 * @warmy/providers — 多协议模型 Provider 抽象
 *
 * 协议覆盖：
 * 1. OpenAI 兼容 /v1/chat/completions
 *    — DeepSeek / SiliconFlow / Moonshot / GLM / Groq / Together / OpenAI …
 * 2. Anthropic Messages /v1/xiaoXiJi
 * 3. Ollama 本地 /api/chat
 *
 * 产品不绑死任何一家；DeepSeek 仅是 OpenAI 兼容预设之一。
 */

// ─────────────────────────────────────────────
// 通用消息与用量
// ─────────────────────────────────────────────

export type LiaoTianJueSe = 'system' | 'user' | 'assistant' | 'tool';

/**
 * 多模态内容块：文本 + 图片（OpenAI 兼容的 image_url 形态）。
 * 真事故：截图只把**文件路径**塞给模型，模型只能 read_file 到 PNG 字节 ⇒「没看出来」。
 * 有了它，支持视觉的模型能**真的看到**图；不支持的会报错并如实告知用户。
 */
export interface LiaoTianNeiRongBu {
  type: 'text' | 'image_url';
  text?: string;
  image_url?: { url: string; detail?: 'auto' | 'low' | 'high' };
}

export interface LiaoTianXiaoXi {
  role: LiaoTianJueSe;
  /** 纯文本；或多模态块（含图片） */
  content: string | LiaoTianNeiRongBu[];
  /** tool_calls 时由 assistant 侧携带 */
  gongJuDiaoYongJi?: GongJuDiaoYong[];
  toolCallId?: string;
  ming?: string;
  /**
   * 思考过程（provider 层归一）。
   * OpenAI 兼容的 `reasoning_content` / Ollama 的 `message.thinking` 都折到这里 ——
   * 真事故：Ollama 的 Qwen3 明明吐了 thinking，我们只读 `reasoning_content` ⇒ 界面永远看不到思考过程。
   */
  reasoning?: string;
}

/** 把 content 折成纯文本（回复展示/落日志用；图片块只留文字部分） */
export function neiRongWenBen(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((b) => (b && typeof b === 'object' ? String((b as { text?: string }).text || '') : '')).join('');
  }
  return content == null ? '' : String(content);
}

export interface GongJuDiaoYong {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
  /**
   * 供应商私有扩展（原样回传）。Gemini 3 的 OpenAI 兼容端点要求在 functionCall 上带回
   * `extra_content.google.thought_signature`，丢了就 400 "missing a thought_signature"。
   */
  extra_content?: Record<string, unknown>;
}

export interface GongJuGuiGe {
  type: 'function';
  function: {
    name: string;
    description?: string;
    parameters?: Record<string, unknown>;
  };
}

/** 统一缓存/用量指标（各厂字段不同，Provider 层归一） */
export interface HuanCunYongLiang {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  /** 前缀缓存命中 token；无该能力的厂商填 0 */
  cacheHitTokens: number;
  /** 未命中 token */
  cacheMissTokens: number;
  /** R308⑤：供应商是否真的回报了缓存明细（false＝未反馈，界面不应把 0 当真实命中） */
  cacheReported?: boolean;
  /** 指标来源：provider 原生字段 / 估算 / 无 */
  source: 'native' | 'estimated' | 'none';
}

export interface LiaoTianQingQiu {
  model: string;
  xiaoXiJi: LiaoTianXiaoXi[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stop?: string[];
  tools?: GongJuGuiGe[];
  toolChoice?: 'auto' | 'none' | 'required' | { type: 'function'; function: { name: string } };
  /** 透传给具体协议的扩展字段 */
  extra?: Record<string, unknown>;
  /** R231 实验观测/许可（方案 §6.2）：宿主逐调用绑定；缺省普通调用零影响。
   *  每次 qianChang 调用 = 一次真实 send 尝试（宿主据此耗票，与 attempt 编号无关）。 */
  shiYanGuanCha?: ShiYanGuanCha;
}

/** R231 实验 send 许可/观测（不可伪造：由宿主绑定，模型填的 expId 拿不到权限） */
export interface ShiYanGuanCha {
  /** 每次实际 fetch 前调一次 */
  qianChang?: (attempt: number) => void;
  /** 返回 false 拒绝本次 send；预算错误抛 shiYanYuSuan: 前缀，不可被重试吞掉 */
  yunXu?: (attempt: number) => boolean;
}

export interface LiaoTianXuanXiang {
  index: number;
  message: LiaoTianXiaoXi;
  finishReason: 'stop' | 'length' | 'tool_calls' | 'content_filter' | string | null;
}

export interface LiaoTianXiangYing {
  id: string;
  model: string;
  choices: LiaoTianXuanXiang[];
  usage: HuanCunYongLiang;
  /** 请求里的图片有几张没送到模型（格式不支持 / 回退阶梯去了图）；调用方据此判断"模型没看到图" */
  tuShengLue?: number;
  /** 原始协议响应体，便于调试，不入业务逻辑 */
  raw?: unknown;
}

export interface LiaoTianPianZengLiang {
  content?: string;
  gongJuDiaoYongJi?: GongJuDiaoYong[];
  role?: LiaoTianJueSe;
  /** 增量思考过程（流式路径） */
  reasoning?: string;
}

export interface LiaoTianPian {
  id: string;
  model: string;
  choices: Array<{
    index: number;
    delta: LiaoTianPianZengLiang;
    finishReason: string | null;
  }>;
  /** 流式里也可以带用量（Ollama 的 eval_count 等）；端点不给就没有 */
  usage?: HuanCunYongLiang;
}

// ─────────────────────────────────────────────
// Provider 接口
// ─────────────────────────────────────────────

export type GongYingXieYi = 'openai-compatible' | 'anthropic' | 'ollama';

export interface GongYingRenZheng {
  /** API Key；Ollama 可为空 */
  apiKey?: string;
  /** 覆盖 baseURL（用户自定义中转） */
  baseURL?: string;
  /** 额外 HTTP 头 */
  headers?: Record<string, string>;
  /** 请求超时 ms，默认 120_000 */
  timeoutMs?: number;
}

export interface GongYingYuShe {
  id: string;
  biaoQian: string;
  protocol: GongYingXieYi;
  /** 默认 baseURL */
  baseURL: string;
  /** 建议默认模型 */
  defaultModel: string;
  /** 是否需要 API Key */
  requiresApiKey: boolean;
  docs?: string;
}

export interface MoxingGongYing {
  readonly id: string;
  readonly protocol: GongYingXieYi;
  readonly baseURL: string;
  /**
   * 是否支持 function calling（ADR 002 §9.4 待办 2）。
   * 缺省时按协议表判定（见 tools.ts 的 PROTOCOL_TOOL_SUPPORT）：
   * 不支持 → 工具调用循环**优雅降级**为普通单轮对话。
   */
  readonly supportsTools?: boolean;

  /** 同步对话 */
  chat(Qiu: LiaoTianQingQiu, signal?: AbortSignal): Promise<LiaoTianXiangYing>;

  /** 流式对话 */
  chatStream(Qiu: LiaoTianQingQiu, signal?: AbortSignal): AsyncIterable<LiaoTianPian>;

  /** 列模型（协议支持时） */
  listModels(signal?: AbortSignal): Promise<string[]>;

  /** 连通性探测 */
  ping(signal?: AbortSignal): Promise<{ ok: boolean; latencyMs: number; detail?: string }>;

  /**
   * 服务端取消（第 104 轮 项 11）：只有供应商**真的有** cancel/stop 接口时才实现。
   * 没有接口的返回 `supported:false`，调用方仍会本地 abort（客户端断开），并如实记审计。
   */
  cancel?(req: { id?: string; signal?: AbortSignal }): Promise<{ supported: boolean; ok: boolean; detail?: string }>;
}

// ─────────────────────────────────────────────
// 内置预设（用户可改 baseURL / key / 模型）
// ─────────────────────────────────────────────

export const GONGYING_YUSHE: GongYingYuShe[] = [
  /**
   * **MiMo（token-plan 官方端点）** —— 国内站 `token-plan-cn`，海外站 `token-plan-sgp`。
   * 两站**key 不通用**（实测：CN 的 key 在 SGP 会上 401，反之亦然），所以默认给 CN，
   * 用户换站时改 baseURL 即可（key 要换对应站的）。
   * 它同时提供**对话 / 听话（asr）/ 说话（tts）**模型，所以 TTS·ASR 在这里是"一等公民"。
   */
  {
    id: 'mimo-token-plan',
    biaoQian: 'MiMo token plan（cn）',
    protocol: 'openai-compatible',
    baseURL: 'https://token-plan-cn.xiaomimimo.com/v1',
    defaultModel: 'mimo-v2.6-pro',
    requiresApiKey: true,
    docs: 'https://token-plan-cn.xiaomimimo.com/v1/models（海外站把 cn 换成 sgp，key 不通用）',
  },
  {
    id: 'mimo-api',
    biaoQian: 'MiMo API',
    protocol: 'openai-compatible',
    baseURL: 'https://api.xiaomimimo.com/v1',
    defaultModel: 'mimo-v2.5-pro',
    requiresApiKey: true,
    docs: 'https://api.xiaomimimo.com/v1/models',
  },
  {
    id: 'deepseek',
    biaoQian: 'DeepSeek',
    protocol: 'openai-compatible',
    baseURL: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    requiresApiKey: true,
  },
  {
    id: 'openai',
    biaoQian: 'OpenAI',
    protocol: 'openai-compatible',
    baseURL: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresApiKey: true,
  },
  {
    id: 'siliconflow',
    biaoQian: 'SiliconFlow 硅基流动',
    protocol: 'openai-compatible',
    baseURL: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    requiresApiKey: true,
  },
  {
    id: 'moonshot',
    biaoQian: 'Moonshot Kimi',
    protocol: 'openai-compatible',
    baseURL: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    requiresApiKey: true,
  },
  {
    id: 'zhipu',
    biaoQian: '智谱 GLM',
    protocol: 'openai-compatible',
    baseURL: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-flash',
    requiresApiKey: true,
  },
  {
    id: 'anthropic',
    biaoQian: 'Anthropic Claude',
    protocol: 'anthropic',
    baseURL: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-5',
    requiresApiKey: true,
  },
  {
    id: 'ollama',
    biaoQian: 'Ollama',
    protocol: 'ollama',
    baseURL: 'http://127.0.0.1:11434',
    defaultModel: 'qwen2.5:7b',
    requiresApiKey: false,
  },
  /* R412：国外使用最多的 5 家＋国内使用最多的 10 家（含天翼云息壤） */
  { id: 'xai', biaoQian: 'xAI (Grok)', protocol: 'openai-compatible', baseURL: 'https://api.x.ai/v1', defaultModel: 'grok-4', requiresApiKey: true },
  { id: 'cohere', biaoQian: 'Cohere', protocol: 'openai-compatible', baseURL: 'https://api.cohere.ai/compatibility/v1', defaultModel: 'command-r-plus', requiresApiKey: true },
  { id: 'cerebras', biaoQian: 'Cerebras', protocol: 'openai-compatible', baseURL: 'https://api.cerebras.ai/v1', defaultModel: 'llama-3.3-70b', requiresApiKey: true },
  { id: 'deepinfra', biaoQian: 'DeepInfra', protocol: 'openai-compatible', baseURL: 'https://api.deepinfra.com/v1/openai', defaultModel: 'meta-llama/Llama-3.3-70B-Instruct', requiresApiKey: true },
  { id: 'nvidia', biaoQian: 'NVIDIA NIM', protocol: 'openai-compatible', baseURL: 'https://integrate.api.nvidia.com/v1', defaultModel: 'meta/llama-3.1-70b-instruct', requiresApiKey: true },
  { id: 'teleai', biaoQian: '天翼云息壤 TeleAI', protocol: 'openai-compatible', baseURL: 'https://api-maas.teleai.com.cn/v1', defaultModel: 'TeleChat2-35B', requiresApiKey: true },
  { id: 'volces', biaoQian: '火山方舟（豆包）', protocol: 'openai-compatible', baseURL: 'https://ark.cn-beijing.volces.com/api/v3', defaultModel: 'doubao-pro-32k', requiresApiKey: true },
  { id: 'qianfan', biaoQian: '百度千帆', protocol: 'openai-compatible', baseURL: 'https://qianfan.baidubce.com/v2', defaultModel: 'ernie-4.0-8k', requiresApiKey: true },
  { id: 'spark', biaoQian: '讯飞星火', protocol: 'openai-compatible', baseURL: 'https://spark-api-open.xf-yun.com/v1', defaultModel: 'generalv3.5', requiresApiKey: true },
  { id: 'hunyuan', biaoQian: '腾讯混元', protocol: 'openai-compatible', baseURL: 'https://api.hunyuan.cloud.tencent.com/v1', defaultModel: 'hunyuan-turbos-latest', requiresApiKey: true },
  { id: 'minimax', biaoQian: 'MiniMax', protocol: 'openai-compatible', baseURL: 'https://api.minimaxi.com/v1', defaultModel: 'MiniMax-Text-01', requiresApiKey: true },
  { id: 'stepfun', biaoQian: '阶跃星辰', protocol: 'openai-compatible', baseURL: 'https://api.stepfun.com/v1', defaultModel: 'step-2-16k', requiresApiKey: true },
  { id: 'baichuan', biaoQian: '百川智能', protocol: 'openai-compatible', baseURL: 'https://api.baichuan-ai.com/v1', defaultModel: 'Baichuan4', requiresApiKey: true },
  { id: 'lingyi', biaoQian: '零一万物', protocol: 'openai-compatible', baseURL: 'https://api.lingyiwanwu.com/v1', defaultModel: 'yi-lightning', requiresApiKey: true },
  { id: 'infini', biaoQian: '无问芯穹 Infini-AI', protocol: 'openai-compatible', baseURL: 'https://cloud.infini-ai.com/maas/v1', defaultModel: 'deepseek-v3', requiresApiKey: true },
];
