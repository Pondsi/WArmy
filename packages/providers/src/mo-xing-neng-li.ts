/**
 * mo-xing-neng-li —— 模型能力（视觉 / 思考档位 / 工具）识别。
 *
 * 事实来源（按优先级）：
 *  1. **端点给的**：`/models` 里的 `architecture.input_modalities`（OpenRouter）、
 *     `capabilities`、`supported_parameters`（含 `image_url`/`vision`/`reasoning`）。
 *     这是唯一"问出来"的口径。
 *  2. **已知模型表**：官方端点（DeepSeek / MiMo 等）的 `/models` 只回 id，
 *     什么能力都不说 —— 那就按**已知型号**兑底（表里写明来源，不猜）。
 *  3. **未知** ⇒ 如实返回 `unknown`，不假装知道（UI 上不显示能力徽章）。
 *
 * 真事故：用户说「deepseek-flash 是支持视觉的」，但界面/链路里没有能力信息 ⇒
 * 要么把图硬喂给不看图的模型，要么把能看图的模型当不能看。
 */

export interface MoXingNengLi {
  /** 输入里能带图片（vision） */
  vision: boolean | 'unknown';
  /** 支持思考档位（reasoning） */
  thinking: boolean | 'unknown';
  /** 思考档位清单（**已按强度从弱到强排序**；空 = 端点没给、表里也没有） */
  thinkLevels: string[];
  /** 支持 function calling */
  tools: boolean | 'unknown';
  /**
   * 模型种类（决定它能干哪类活）：
   *  · chat       = 文本生成/对话（整理、陪聊、写文档、写代码 —— 通用 LLM 都能写码/读文档）
   *  · embedding  = 向量嵌入（嵌入模型）
   *  · rerank     = 嵌入重排（检索结果二次排序）
   *  · asr        = 听话模型（语音转文字）
   *  · tts        = 说话模型（文字转语音）
   *  · image      = 画图模型（图像生成）
   *  · videoUnd   = 看视频模型（视频理解）
   *  · videoGen   = 做视频模型（视频生成）
   *  · translate  = 翻译模型
   *  · safety     = 安全审核（内容过滤/合规）
   *  · decision   = **分类模型**（RLCD 类：Reinforcement Learning for Calibrated Decisions ——
   *                 输出带置信度的决策，约束解码，小而快；用于意图分类、路由、裁判/审批）
   *  · unknown    = 认不出（不放进任何调用链，免得用时出错）
   */
  kind: 'chat' | 'embedding' | 'rerank' | 'asr' | 'tts' | 'image' | 'imageUnd' | 'videoUnd' | 'videoGen' | 'translate' | 'safety' | 'decision' | 'ocr' | 'reasoning' | 'code' | 'unknown';
  /** 上下文长度（token）；0 = 端点没给、表里也没有 */
  contextLen: number;
  /** TTS 等的音色清单（端点给 voices/speakers 才有；空 = 不知道） */
  speakers?: string[];
  /** TTS 语速默认值（0.5–2；0 = 端点没给） */
  speed?: number;
  /** 能力来源：endpoint=端点给的 / table=已知型号表 / unknown */
  source: 'endpoint' | 'table' | 'unknown';
  /**
   * **这个模型在当前供应商上根本用不了**的原因（空/未设 = 能用）。
   * 例如 Ollama 里 `details.family=unknown` 的 GGUF：引擎加载就失败，
   * 名字带 whisper 也救不回来 ⇒ 不进任何调用链，界面上原样显示这句原因。
   */
  buKeYong?: string;
}

/** 我们的思考档位（与界面 THINK_STOPS 一致） */
export const WO_MEN_DANG_WEI = ['off', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'auto'] as const;

/** 档位名 → 强度 0..1（用于排序与映射；识别不出的按 0.5 中位） */
export function dangWeiQiangDu(ming: string): number {
  const s = String(ming || '').slice(0, 512).toLowerCase();
  if (/^(none|off|disable|minimal|min|tiny|brief|short|fast|quick|light|low|shallow|0)$/.test(s)) return 0;
  if (/xhigh|ultra|max|highest|deepest|extensive|heavy|thorough|long|thinking-max/.test(s)) return 1;
  if (/high|deep|strong|hard|serious/.test(s)) return 0.85;
  if (/^(med|medium|mid|normal|standard|moderate|default)$/.test(s)) return 0.5;
  if (/low|light|short|quick|fast|brief/.test(s)) return 0.2;
  return 0.5;
}

/** 把端点给的档位清单**按强度从弱到强**排序（不排序就映射错位） */
export function paiXuDangWei(levels: string[]): string[] {
  return levels.map((m, i) => ({ m, i, q: dangWeiQiangDu(m) })).sort((a, b) => (a.q - b.q) || (a.i - b.i)).map((x) => x.m);
}

export interface DangWeiAnShe {
  /** 我们的档 → 该模型的档（null = 不发该参数，让服务端默认） */
  woDaoMo: Record<string, string | null>;
  /** 该模型的档 → 我们的档（界面显示用） */
  moDaoWo: Record<string, string>;
}

/**
 * **档位映射表**（拉取模型时构建，之后按它发请求）。
 *
 * 第 99 轮用户口径：不再有“模型不支持所选档位”这一说 —— 拉取模型时拿到它**实际**
 * 有哪些思考档位，然后按**百分比位置**铺到我们的 7 个非自动档上：
 *
 *   我们的档位：灵机(off) 0% · 微觉 16.7% · 慎思 33.3% · 明辨 50% · 沉吟 66.7% · 穷理 83.3% · 参悟 100%
 *   模型档位：  N 档按 (j/(N-1)) 均匀铺开
 *   我们的第 i 档 → 模型第 round(i*(N-1)/6) 档
 *
 * 例：模型实际 6 档 ⇒ 灵机/微觉/慎思/明辨/明辨/穷理/参悟（第三、四档会落在同一档，
 * 这是比例映射的正常结果，不是“降级”）。模型只有 3 档 ⇒ 低/低/中/中/高/高/高。
 * `auto` 单独映射到模型自带的 auto；没有就 null（不发该参数，让服务端默认）。
 */
export function gouJianDangWeiAnShe(modelLevels: string[]): DangWeiAnShe {
  const pai = paiXuDangWei(modelLevels.filter(Boolean));
  const woDaoMo: Record<string, string | null> = {};
  const moDaoWo: Record<string, string> = {};
  const ziDong = pai.find((p) => /^(auto|adaptive|default|normal)$/i.test(p)) ?? null;
  /** 具体档（去掉 auto；明确的 off/none/minimal 也算一档，按比例参与映射） */
  const juTi = pai.filter((p) => p !== ziDong);
  const WO = ['off', 'l1', 'l2', 'l3', 'l4', 'l5', 'l6'];
  if (!juTi.length) {
    for (const w of WO) woDaoMo[w] = null;
    woDaoMo.auto = ziDong;
    return { woDaoMo, moDaoWo };
  }
  const n = juTi.length;
  if (n === 1) {
    for (const w of WO) woDaoMo[w] = juTi[0]!;
    moDaoWo[juTi[0]!] = 'l3';
    woDaoMo.auto = ziDong;
    return { woDaoMo, moDaoWo };
  }
  for (let i = 0; i < WO.length; i += 1) {
    const j = Math.round((i * (n - 1)) / (WO.length - 1));
    const src = juTi[Math.max(0, Math.min(n - 1, j))]!;
    woDaoMo[WO[i]!] = src;
    if (moDaoWo[src] === undefined) moDaoWo[src] = WO[i]!;
  }
  woDaoMo.auto = ziDong;
  return { woDaoMo, moDaoWo };
}

/** 已知模型能力表（只写**确定**的；不确定的不写 ⇒ 如实 unknown） */
const YI_ZHI_NENG_LI: Array<{ shi: RegExp; neng: Partial<MoXingNengLi> }> = [
  /**
   * **MiMo（token-plan 官方端点）**：`/models` 只回 id，不说能力、不说类别 ——
   * 所以这里按**型号名**如实登记（能确定的那几条才写；不确定的写 'unknown'）。
   * 关键点：`-asr` / `-tts` 这一类**必须显式列出** ——
   * 通用 `asr-`（要求 asr 后面还有连字符）与 `\btts\b` 都抓不住 `mimo-v2.5-asr` / `mimo-v2.5-tts-voiceclone`，
   * 结果是这两个模型**永远不会出现在「听话模型 / 说话模型」的可选列表里**（能力链空 ⇒ 一等公民名不副实）。
   */
  // MiMo / 小米：显式列出（通用 asr- / \btts\b 抓不住 mimo-v2.5-asr 这类后缀式命名）
  { shi: /mimo[-_]?v?\d*\.?\d*[-_]?(asr|stt|whisper)/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'asr' } },
  { shi: /mimo[-_]?v?\d*\.?\d*[-_]?(tts|voice)/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'tts' } },
  { shi: /^mimo-v2\.5-asr$/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'asr' } },
  { shi: /^mimo-v2\.5-tts(-voiceclone|-voicedesign|-voice-clone)?$/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'tts' } },
  { shi: /^mimo-v2\.5(-pro)?$/i, neng: { vision: 'unknown', thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  { shi: /^mimo-v2\.6-(pro|flash)$/i, neng: { vision: 'unknown', thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  // 更泛的语音后缀（OpenAI whisper-1 / gpt-4o-mini-tts / *-tts-* / *-asr-* 等）
  { shi: /(^|[-_/])(asr|stt)([-_/]|$)|whisper|paraformer|sense-?voice/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'asr' } },
  { shi: /(^|[-_/])tts([-_/]|$)|text-?to-?speech|voice-?clone|cosyvoice|melo-?tts/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'tts' } },
  // DeepSeek
  { shi: /^deepseek-chat$/i, neng: { vision: false, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  { shi: /^deepseek-reasoner$/i, neng: { vision: false, thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  { shi: /^deepseek-flash$/i, neng: { vision: true, thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  { shi: /^deepseek-coder/i, neng: { vision: false, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  // Qwen-VL / 多模态
  { shi: /qwen.*vl|qwen-vl|qwen2\.?5-vl|qwen3-vl/i, neng: { vision: true, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  { shi: /^qwen3/i, neng: { vision: 'unknown', thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  // GPT
  { shi: /^gpt-4o|^gpt-4\.1|^gpt-5|gpt-4o-mini/i, neng: { vision: true, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  { shi: /^o[134](-|$)/i, neng: { vision: true, thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  // Claude
  { shi: /^claude/i, neng: { vision: true, thinking: false, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  // Gemini
  { shi: /^gemini/i, neng: { vision: true, thinking: true, tools: true, thinkLevels: ['low', 'medium', 'high'], kind: 'chat' } },
  // GLM-4V 多模态
  { shi: /glm-4v|glm-4\.5v/i, neng: { vision: true, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  { shi: /^glm-4/i, neng: { vision: false, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
  // 嵌入模型（`bge-reranker` 排除：它是重排，不是嵌入 —— 重排规则在下面单独一条）
  { shi: /text-embedding|bge-(?!r?erank)|bge_|m3e|gte-|e5-|contriever|jina-embed|nomic-embed|\bembed\b/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'embedding' } },
  // 语音识别
  { shi: /whisper|sense-?voice|paraformer|moonshine|speech-?to-?text|\bstt\b|asr-|vosk|sherpa/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'asr' } },
  /**
   * **语音模型（TTS，文字转语音）**：能把文字"读"出来的模型。
   * 代表：CosyVoice / MeloTTS / VITS / Bark / Kokoro / F5-TTS / XTTS / edge-tts / fish-speech。
   */
  { shi: /cosyvoice|melo-?tts|melo\b|vits|\bbark\b|kokoro|f5-?tts|xtts|edge-?tts|fish-?speech|voice-?clone|text-?to-?speech|\btts\b|piper|speecht5|valle|seed-?tts/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'tts' } },
  /**
   * **分类模型**（RLCD = Reinforcement Learning for Calibrated Decisions）：
   * 输出**带置信度的决策**而不是长文本，用并行约束解码（JSON schema 100% 准确、比自回归快 5~7 倍）。
   * 代表：Jev（jev-1.13.0）、Qwen-2.5-1B-RLCD、各类 router / classifier / judge / arbiter。
   * 产品叫法：分类模型（内部标识仍为 decision；TypeSafe 称 System One / decision model）。
   */
  // 注意：不能用裸 `router` —— `orcarouter/...` 会被误判成分类模型（真机）
  // `clef` / `clef-flash` 是用户实测的分类模型（Ollama 能力字段为 decision,vision）；
  // 名字表也要兜住没有 capabilities 的旧版 Ollama。
  { shi: /rlcd|\bjev\b|(^|[^a-z])router(?!outer)|routing|route-|auto-?route|classifier|classification|decision|judge|critic|arbiter|gate-?keeper|selector|intent-|(^|[-_/])clef([-_/.:]|$)/i, neng: { vision: false, thinking: false, tools: true, thinkLevels: [], kind: 'decision' } },
  // 分类模型（RLCD 类）……（见下）
  // 嵌入重排（检索二次排序）
  { shi: /rerank|re-?rank|bge-?reranker|cohere-?rerank|rank-?t5|ms-?marco-?minilm/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'rerank' } },
  // 画图（图像生成）
  { shi: /flux|stable-?diffusion|sdxl|dall-?e|midjourney|qwen-?image|seedream|imagen|cogview|kolors|wan2\.?1|kontext/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'image' } },
  // 看视频（视频理解）
  { shi: /video-?vl|video-?llm|video-?understand|qwen.*video|gemini.*video|videochat|internvl.*video/i, neng: { vision: true, thinking: false, tools: false, thinkLevels: [], kind: 'videoUnd' } },
  // 做视频（视频生成）
  { shi: /veo|sora|kling|runway|pika|wan2\.?1-?video|cogvideo|luma|gen-?3|hunyuan-?video|minimax-?video|seedance/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'videoGen' } },
  // 翻译
  { shi: /nllb|marian|opus-?mt|translate|translation|deepl|madlad|m2m-100/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'translate' } },
  // 安全审核
  { shi: /llama-?guard|guardian|safety|moderation|content-?filter|shield|protect-?ai/i, neng: { vision: false, thinking: false, tools: false, thinkLevels: [], kind: 'safety' } },
  // 纯文本开源对话模型（最后兜底）：通用 Qwen / orcarouter / uncensored / llama 系都归这里，
  // 必须排在所有专用规则（vl/embedding/rerank/translate/safety 等）之后 ——
  // 否则 `pdurugyan/qwen3-reranker-*`（qwen 抢跑）、`translategemma`（gemma 抢跑）、
  // `shieldgemma`（gemma 抢跑）会被先标成对话模型，专用能力链就永远选不到它们（真机验收发现）。
  { shi: /qwen|orcarouter|uncensored|llama|mistral|phi-|gemma|deepseek-v[23]/i, neng: { vision: false, thinking: false, tools: true, thinkLevels: [], kind: 'chat' } },
];

/** 从型号名猜种类（端点没给类别字段时用） */
export function caiZhongLei(ming: string): MoXingNengLi['kind'] {
  const s = String(ming || '').slice(0, 512).toLowerCase();
  if (/text-embedding|bge-(?!r?erank)|bge_|m3e|gte-|e5-|contriever|jina-embed|nomic-embed|\bembed\b/.test(s)) return 'embedding';
  if (/rerank|re-?rank|bge-?reranker/.test(s)) return 'rerank';
  if (/cosyvoice|melo-?tts|melo\b|vits|\bbark\b|kokoro|f5-?tts|xtts|edge-?tts|fish-?speech|voice-?clone|text-?to-?speech|\btts\b|piper|speecht5|valle|seed-?tts|(^|[-_/])tts([-_/]|$)/.test(s)) return 'tts';
  if (/whisper|sense-?voice|paraformer|moonshine|speech-?to-?text|\bstt\b|asr-|vosk|sherpa|(^|[-_/])asr([-_/]|$)/.test(s)) return 'asr';
  // 看图模型（图像**理解** / VLM）—— 必须在「画图」之前判，否则 *-vl 会被误当成生成
  if (/llava|minicpm-?v|qwen\d*-?vl|qwen2\.5-?vl|internvl|cogvlm|fuyu|paligemma|moondream|deepseek-?vl|janus|minigpt|glm-?4v|glm-?4\.5v|\bvlm\b|vision-?only|image-?understand|visual-?question/.test(s)) return 'imageUnd';
  if (/flux|stable-?diffusion|sdxl|dall-?e|qwen-?image|seedream|imagen|cogview|kolors|kontext/.test(s)) return 'image';
  if (/veo|sora|kling|runway|pika|cogvideo|luma|gen-?3|hunyuan-?video|seedance/.test(s)) return 'videoGen';
  if (/video-?vl|video-?llm|videochat|qwen.*video/.test(s)) return 'videoUnd';
  if (/nllb|marian|opus-?mt|translate|translation|deepl|madlad|m2m-100/.test(s)) return 'translate';
  if (/llama-?guard|guardian|moderation|content-?filter|shield/.test(s)) return 'safety';
  // 分类模型（RLCD 类）。**不能用裸 `router`**：`orcarouter/...` 是供应商前缀，
  // 用户实测那 5 个 Qwen3.8-27B-Uncensored 都是对话模型；只有独立单词 router 才算分类。
  if (/rlcd|\bjev\b|(^|[^a-z])router(?!outer)|routing|route-|auto-?route|classifier|classification|decision|judge|critic|arbiter|gate-?keeper|selector|intent-|(^|[-_/])clef([-_/.:]|$)/.test(s)) return 'decision';
  // 明确的通用对话模型（含供应商前缀 orcarouter）；排在所有专用类型之后，不会误伤 vl/image/embedding。
  if (/qwen|orcarouter|uncensored|llama|mistral|phi-|gemma|deepseek-v[23]/.test(s)) return 'chat';
  return 'unknown';
}

/** 种类 → 中文（产品定稿叫法：听话=ASR、说话=TTS、对话=LLM、分类=RLCD/路由；其余仅简体中文用产品叫法） */
export function kindZhongWen(k: MoXingNengLi['kind']): string {
  switch (k) {
    case 'embedding': return '嵌入模型';
    case 'rerank': return '重排模型';
    case 'asr': return '听话模型';
    case 'tts': return '说话模型';
    case 'image': return '画图模型';
    case 'imageUnd': return '看图模型';
    case 'videoUnd': return '看视频模型';
    case 'videoGen': return '做视频模型';
    case 'translate': return '翻译模型';
    case 'safety': return '安全审核';
    case 'decision': return '分类模型';
    case 'ocr': return '文字识别';
    case 'reasoning': return '推理模型';
    case 'code': return '代码模型';
    case 'chat': return '对话模型';
    default: return '未知';
  }
}

/** 上下文长度的常见字段名（端点给了就用） */
export function chouShangXiaWenChangDu(m: Record<string, unknown>): number {
  const hou = ['context_length', 'context_length_tokens', 'context_window', 'context_window_tokens', 'max_context', 'max_context_length', 'max_input_tokens', 'contextSize', 'num_ctx'];
  for (const k of hou) {
    const v = (m as Record<string, unknown>)[k];
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return Math.floor(n);
  }
  const arch = m as { context_length?: unknown };
  const n2 = Number(arch.context_length);
  if (Number.isFinite(n2) && n2 > 0) return Math.floor(n2);
  return 0;
}

/** 从 `/models` 的单条记录里尽力抽出能力（端点给了就用端点的） */
export function chouNengLiCongDuanDian(m: Record<string, unknown>): Partial<MoXingNengLi> | null {
  const out: Partial<MoXingNengLi> = {};
  let you = false;
  // 1) architecture.input_modalities（OpenRouter / 部分网关）
  const arch = m.architecture as { input_modalities?: unknown } | undefined;
  const shuRuMoTai = Array.isArray(arch?.input_modalities) ? (arch!.input_modalities as unknown[]).map((x) => String(x)) : [];
  if (shuRuMoTai.length) {
    out.vision = shuRuMoTai.some((t) => /image|vision/i.test(t));
    you = true;
  }
  // 2) capabilities: { vision: true } / { input_modalities: [...] }
  const cap = m.capabilities as Record<string, unknown> | undefined;
  if (cap && typeof cap === 'object') {
    if (typeof cap.vision === 'boolean') { out.vision = cap.vision; you = true; }
    if (typeof cap.reasoning === 'boolean') { out.thinking = cap.reasoning; you = true; }
    if (typeof cap.function_calling === 'boolean' || typeof cap.tools === 'boolean') {
      out.tools = Boolean(cap.function_calling ?? cap.tools); you = true;
    }
  }
  // 3) supported_parameters（OpenRouter）
  const sp = Array.isArray(m.supported_parameters) ? (m.supported_parameters as unknown[]).map((x) => String(x)) : [];
  if (sp.length) {
    if (out.vision === undefined) {
      const v = sp.some((p) => /image|vision/i.test(p));
      out.vision = v; you = true;
    }
    const youReason = sp.some((p) => /reason/i.test(p));
    if (out.thinking === undefined) { out.thinking = youReason; you = true; }
    if (out.tools === undefined) { out.tools = sp.some((p) => /tool|function/i.test(p)); you = true; }
  }
  // 4) reasoning 档位
  const re = m.reasoning as { supported_efforts?: unknown; efforts?: unknown } | undefined;
  const cands = [
    Array.isArray(m.reasoning_efforts) ? m.reasoning_efforts : null,
    Array.isArray(re?.supported_efforts) ? re!.supported_efforts : null,
    Array.isArray(re?.efforts) ? re!.efforts : null,
  ].find(Boolean) as unknown;
  if (Array.isArray(cands)) {
    out.thinkLevels = cands.map((x) => String(x)).filter(Boolean);
    out.thinking = true; you = true;
  }
  // 5) 种类（embedding / tts / asr / decision）——端点给 category/kind 就用
  const cat = String((m as { category?: unknown; kind?: unknown; type?: unknown }).category
    || (m as { kind?: unknown }).kind || (m as { type?: unknown }).type || '').toLowerCase();
  if (cat) {
    const k = /embed/.test(cat) ? 'embedding' : /tts|speech-?synth|text-?to-?speech/.test(cat) ? 'tts'
      : /asr|stt|speech-?recog/.test(cat) ? 'asr' : /router|classif|decision|judge/.test(cat) ? 'decision'
      : /chat|text|completion/.test(cat) ? 'chat' : undefined;
    if (k) { (out as { kind?: MoXingNengLi['kind'] }).kind = k; you = true; }
  }
  // 6) 上下文长度
  const c = chouShangXiaWenChangDu(m);
  if (c > 0) { (out as { contextLen?: number }).contextLen = c; you = true; }
  // 7) TTS 专属：音色清单 + 默认语速（端点给了才填 —— 有单独设置项就要能配）
  const voicesRaw = (m as { voices?: unknown; speakers?: unknown }).voices
    ?? (m as { speakers?: unknown }).speakers
    ?? (m as { voice?: unknown }).voice;
  if (Array.isArray(voicesRaw)) {
    const spk = voicesRaw.map((v) => (typeof v === 'string' ? v : String((v as { id?: string; name?: string }).id || (v as { name?: string }).name || ''))).filter(Boolean);
    if (spk.length) { (out as { speakers?: string[] }).speakers = spk; you = true; }
  } else if (typeof voicesRaw === 'string' && voicesRaw) {
    (out as { speakers?: string[] }).speakers = [voicesRaw]; you = true;
  }
  const spd = Number((m as { speed?: unknown; default_speed?: unknown }).speed ?? (m as { default_speed?: unknown }).default_speed);
  if (Number.isFinite(spd) && spd > 0) { (out as { speed?: number }).speed = spd > 2.5 ? Math.min(2, spd / 100) : spd; you = true; }
  return you ? out : null;
}

/** 已知型号表兜底 */
export function nengLiCongBiao(modelId: string): Partial<MoXingNengLi> | null {
  const s = String(modelId || '').trim();
  if (!s) return null;
  for (const e of YI_ZHI_NENG_LI) if (e.shi.test(s)) return e.neng;
  return null;
}

/** R413：预设供应商内置模型参数表（上下文/输出/思考档位/模态/标签）。
 *  来源＝各家官方文档/公开发布（DeepSeek V3.2 128K、豆包 Seed1.6 256K/16K 输出、
 *  GLM-4.6 200K、Kimi K2 256K、Qwen3-Max 256K、MiniMax-Text-01 1M 等）；
 *  拿不准的不写（宁缺勿猜），端点/官网核验仍可覆盖。 */
export interface YuSheMoXingCanShu {
  contextLen?: number;
  outputLen?: number;
  thinkLevels?: string[];
  tags?: string[];
  inputTypes?: string[];
  outputTypes?: string[];
  rpm?: number;
  tpm?: number;
}
const T = ['text'];
const TV = ['text', 'image'];
export const YU_SHE_MO_XING: Record<string, Record<string, YuSheMoXingCanShu>> = {
  deepseek: {
    'deepseek-chat': { contextLen: 128000, outputLen: 8192, thinkLevels: ['none', 'high'], tags: ['思考', '工具'], inputTypes: T, outputTypes: T },
    'deepseek-reasoner': { contextLen: 128000, outputLen: 65536, thinkLevels: ['high'], tags: ['思考'], inputTypes: T, outputTypes: T },
  },
  openai: {
    'gpt-4o': { contextLen: 128000, outputLen: 16384, tags: ['视觉', '工具'], inputTypes: TV, outputTypes: T },
    'gpt-4o-mini': { contextLen: 128000, outputLen: 16384, tags: ['视觉', '工具'], inputTypes: TV, outputTypes: T },
    'gpt-4.1': { contextLen: 1000000, outputLen: 32768, tags: ['视觉', '工具'], inputTypes: TV, outputTypes: T },
    'o3': { contextLen: 200000, outputLen: 100000, thinkLevels: ['low', 'medium', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: TV, outputTypes: T },
  },
  anthropic: {
    'claude-sonnet-4-5': { contextLen: 200000, outputLen: 64000, thinkLevels: ['none', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: TV, outputTypes: T },
    'claude-opus-4-1': { contextLen: 200000, outputLen: 32000, thinkLevels: ['none', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: TV, outputTypes: T },
  },
  gemini: {
    'gemini-2.5-pro': { contextLen: 1048576, outputLen: 65536, thinkLevels: ['none', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: ['text', 'image', 'audio', 'video'], outputTypes: T },
    'gemini-2.5-flash': { contextLen: 1048576, outputLen: 65536, thinkLevels: ['none', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: ['text', 'image', 'audio', 'video'], outputTypes: T },
  },
  xai: {
    'grok-4': { contextLen: 256000, tags: ['视觉', '工具'], inputTypes: TV, outputTypes: T },
    'grok-3': { contextLen: 131072, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  cohere: {
    'command-r-plus': { contextLen: 128000, outputLen: 4096, tags: ['工具'], inputTypes: T, outputTypes: T },
    'command-r': { contextLen: 128000, outputLen: 4096, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  cerebras: {
    'llama-3.3-70b': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'qwen-3-coder': { contextLen: 128000, tags: ['代码', '工具'], inputTypes: T, outputTypes: T },
  },
  deepinfra: {
    'meta-llama/Llama-3.3-70B-Instruct': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'deepseek-ai/DeepSeek-V3': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  nvidia: {
    'meta/llama-3.1-70b-instruct': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'deepseek-ai/deepseek-r1': { contextLen: 128000, thinkLevels: ['high'], tags: ['思考'], inputTypes: T, outputTypes: T },
  },
  teleai: {
    'TeleChat2-35B': { contextLen: 32768, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  volces: {
    'doubao-seed-1.6': { contextLen: 256000, outputLen: 16384, thinkLevels: ['none', 'high'], tags: ['思考', '视觉', '工具'], inputTypes: TV, outputTypes: T },
    'doubao-pro-32k': { contextLen: 32768, outputLen: 4096, tags: ['工具'], inputTypes: T, outputTypes: T },
    'doubao-1.5-pro-32k': { contextLen: 32768, outputLen: 4096, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  qianfan: {
    'ernie-4.5-8k': { contextLen: 8192, tags: ['工具'], inputTypes: T, outputTypes: T },
    'ernie-4.5-turbo-128k': { contextLen: 128000, outputLen: 8192, tags: ['工具'], inputTypes: T, outputTypes: T },
    'ernie-x1-32k': { contextLen: 32768, thinkLevels: ['high'], tags: ['思考', '工具'], inputTypes: T, outputTypes: T },
  },
  spark: {
    'generalv3.5': { contextLen: 8192, tags: ['工具'], inputTypes: T, outputTypes: T },
    'spark-max': { contextLen: 32768, tags: ['工具'], inputTypes: T, outputTypes: T },
    'spark4.0-ultra': { contextLen: 32768, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  hunyuan: {
    'hunyuan-turbos-latest': { contextLen: 256000, outputLen: 16384, tags: ['工具'], inputTypes: T, outputTypes: T },
    'hunyuan-large': { contextLen: 32768, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  minimax: {
    'MiniMax-Text-01': { contextLen: 1000000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'abab6.5s-chat': { contextLen: 245760, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  stepfun: {
    'step-2-16k': { contextLen: 16384, outputLen: 8192, tags: ['工具'], inputTypes: T, outputTypes: T },
    'step-1v-32k': { contextLen: 32768, tags: ['视觉'], inputTypes: TV, outputTypes: T },
  },
  baichuan: {
    'Baichuan4': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'Baichuan4-Turbo': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  lingyi: {
    'yi-lightning': { contextLen: 16384, outputLen: 16384, tags: ['工具'], inputTypes: T, outputTypes: T },
    'yi-large': { contextLen: 32768, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  infini: {
    'deepseek-v3': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'deepseek-r1': { contextLen: 128000, thinkLevels: ['high'], tags: ['思考'], inputTypes: T, outputTypes: T },
    'qwen2.5-72b-instruct': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  moonshot: {
    'kimi-k2-0905-preview': { contextLen: 256000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'moonshot-v1-8k': { contextLen: 8192, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  zhipu: {
    'glm-4.6': { contextLen: 200000, outputLen: 128000, thinkLevels: ['none', 'high'], tags: ['思考', '工具'], inputTypes: T, outputTypes: T },
    'glm-4-flash': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'glm-4v-plus': { contextLen: 8192, tags: ['视觉'], inputTypes: TV, outputTypes: T },
  },
  dashscope: {
    'qwen3-max': { contextLen: 256000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'qwen-plus': { contextLen: 1000000, thinkLevels: ['none', 'high'], tags: ['思考', '工具'], inputTypes: T, outputTypes: T },
    'qwen-vl-max': { contextLen: 32768, tags: ['视觉'], inputTypes: TV, outputTypes: T },
  },
  siliconflow: {
    'deepseek-ai/DeepSeek-V3': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'Qwen/Qwen2.5-72B-Instruct': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  mistral: {
    'mistral-large-latest': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'pixtral-large-latest': { contextLen: 128000, tags: ['视觉', '工具'], inputTypes: TV, outputTypes: T },
  },
  groq: {
    'llama-3.3-70b-versatile': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
    'openai/gpt-oss-120b': { contextLen: 128000, thinkLevels: ['low', 'medium', 'high'], tags: ['思考', '工具'], inputTypes: T, outputTypes: T },
  },
  together: {
    'meta-llama/Llama-3.3-70B-Instruct-Turbo': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  fireworks: {
    'accounts/fireworks/models/llama-v3p3-70b-instruct': { contextLen: 128000, tags: ['工具'], inputTypes: T, outputTypes: T },
  },
  perplexity: {
    'sonar-pro': { contextLen: 128000, tags: ['联网'], inputTypes: T, outputTypes: T },
    'sonar-reasoning-pro': { contextLen: 128000, thinkLevels: ['high'], tags: ['思考', '联网'], inputTypes: T, outputTypes: T },
  },
};
/** 预设表查询：先精确，再去供应商前缀/大小写归一 */
export function nengLiCongYuShe(providerId: string, modelId: string): YuSheMoXingCanShu | null {
  const biao = YU_SHE_MO_XING[String(providerId || '').trim()];
  if (!biao) return null;
  const m = String(modelId || '').trim();
  if (biao[m]) return biao[m];
  const gui = m.toLowerCase().replace(/^[^/]+\//, '');
  for (const [k, v] of Object.entries(biao)) {
    const kk = k.toLowerCase().replace(/^[^/]+\//, '');
    if (kk === gui || kk === m.toLowerCase()) return v;
  }
  return null;
}

/** 合成一条完整能力记录（端点 > 已知表 > unknown） */
export function moXingNengLi(modelId: string, duanDian?: Partial<MoXingNengLi> | null): MoXingNengLi {
  const biao = nengLiCongBiao(modelId);
  const dd = duanDian || null;
  const src: MoXingNengLi['source'] = dd && (dd.vision !== undefined || dd.thinking !== undefined || (dd.thinkLevels && dd.thinkLevels.length))
    ? 'endpoint'
    : (biao ? 'table' : 'unknown');
  /**
   * 端点回 **`'unknown'` 等于「它也不知道」**，不能拿它盖掉已知表里明确的 true/false
   * （真事故：Ollama 查不到能力 ⇒ 回 unknown ⇒ 把表里 qwen-vl 的 vision:true 盖掉了）。
   */
  const qBuZhi = (a: boolean | 'unknown' | undefined, b: boolean | 'unknown' | undefined): boolean | 'unknown' => {
    if (a !== undefined && a !== 'unknown') return a;
    if (b !== undefined && b !== 'unknown') return b;
    return a !== undefined ? a : (b !== undefined ? b : 'unknown');
  };
  // 种类：端点 > 已知表 > 按型号名猜。
  // **端点回 `'unknown'` / 空 等于「它也不知道」**，不能当真值盖掉表/名字里的 asr/tts
  // （真事故：小米 8 个模型里 tts/asr 全被标成「对话」——listModelsDetailed 把
  //  kind 填成 'unknown'，下面 `kindDd || kindBiao` 把 unknown 当真值用了）。
  const kindDdRaw = (dd as { kind?: string } | null)?.kind;
  const kindDd = (kindDdRaw && kindDdRaw !== 'unknown' ? kindDdRaw : undefined) as MoXingNengLi['kind'] | undefined;
  const kindBiaoRaw = (biao as { kind?: string } | null)?.kind;
  const kindBiao = (kindBiaoRaw && kindBiaoRaw !== 'unknown' ? kindBiaoRaw : undefined) as MoXingNengLi['kind'] | undefined;
  const caiDe = caiZhongLei(modelId);
  // 顺序：**已知表 > 端点（非 unknown）> 按名猜**。
  // 表是人工校过的（qwen-vl=chat+vision，mimo-asr=asr），不能被端点 unknown/泛化猜法盖掉。
  const kind = kindBiao || kindDd || (caiDe !== 'unknown' ? caiDe : 'unknown');
  // 上下文长度：端点 > 已知表（表里没写就 0）
  const ctx = Number((dd as { contextLen?: number } | null)?.contextLen || (biao as { contextLen?: number } | null)?.contextLen || 0);
  /**
   * **引擎加载不动的模型，一律 kind='unknown'**（第 27 轮，真机实测）：
   * Ollama 的 `details.family=unknown` 类 GGUF（如 whisper.cpp 转出来的 `dimavz/whisper-tiny`）
   * 连纯文本补全都报 `unknown model architecture`，而它的 `capabilities` 却兜底写成 `completion`。
   * 这种模型**不该进任何调用链**（听话/说话/向量/看图都不进），也不该被"按名字猜"救回来 ——
   * 名字里带 whisper 只能说明它**原本是**语音模型，不能说明这台 Ollama 跑得动它。
   */
  const buKeYong = String((dd as { buKeYong?: string } | null)?.buKeYong || '').trim();
  return {
    vision: qBuZhi(dd?.vision, biao?.vision),
    thinking: qBuZhi(dd?.thinking, biao?.thinking),
    thinkLevels: paiXuDangWei(dd?.thinkLevels && dd.thinkLevels.length ? dd.thinkLevels : (biao?.thinkLevels || [])),
    tools: qBuZhi(dd?.tools, biao?.tools),
    kind: buKeYong ? 'unknown' : kind,
    contextLen: Number.isFinite(ctx) && ctx > 0 ? Math.floor(ctx) : 0,
    ...(dd?.speakers?.length ? { speakers: dd.speakers } : (biao?.speakers?.length ? { speakers: biao.speakers } : {})),
    ...(dd?.speed ? { speed: dd.speed } : (biao?.speed ? { speed: biao.speed } : {})),
    ...(buKeYong ? { buKeYong } : {}),
    source: src,
  };
}

/** 能力 → 界面用的短标签（中文） */
export function nengLiBiaoQian(n: MoXingNengLi): string[] {
  const out: string[] = [];
  if (n.kind && n.kind !== 'unknown' && n.kind !== 'chat') out.push(kindZhongWen(n.kind));
  if (n.vision === true) out.push('视觉');
  if (n.thinking === true) out.push('思考');
  if (n.tools === true) out.push('工具');
  if (n.thinkLevels && n.thinkLevels.length) out.push('档位:' + n.thinkLevels.join('/'));
  return out;
}



/** 上下文长度 → 界面短标签（如 128K / 32K / 8K） */
export function shangXiaWenBiaoQian(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return '';
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1000) return Math.round(n / 1000) + 'K';
  return String(n);
}
