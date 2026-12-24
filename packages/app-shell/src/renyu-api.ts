/**
 * renyu-api —— WArmy 面向「人语（renyu）」的**纯抽象概念接口**层（契约 v1）。
 *
 * 边界（主人拍板）：
 *  · WArmy 只定义抽象的输入信封（reply 文本 / write 工具参数）与三态结果（pass 原样 / replace 替换 / block 拦截）；
 *  · WArmy 不含任何具体检查规则、AI 评审提示词、代码注释抽取或文档解析——全部由外部独立项目 renyu 完成；
 *  · renyu 未安装、未启用、超时或返回非法值 ⇒ 一律安全透传原内容（绝不阻断宿主业务、绝不修改原文）；
 *  · 本文件零 Electron 依赖，纯函数可无头测试。
 */
import type { LiaoTianPian, LiaoTianQingQiu, LiaoTianXiangYing, MoxingGongYing } from '@warmy/providers';

export const RENYU_CONTRACT_VERSION = 1;

export interface RenyuMeta {
  sessionId?: string;
  model?: string;
  userGoal?: string;
}
export type RenyuRequest =
  | { kind: 'reply'; text: string; meta?: RenyuMeta }
  | { kind: 'write'; tool: string; args: Record<string, unknown>; meta?: RenyuMeta };
export type RenyuVerdict =
  | { decision: 'pass'; details?: Record<string, unknown> }
  | { decision: 'replace'; text?: string; args?: Record<string, unknown>; notice?: string; details?: Record<string, unknown> }
  | { decision: 'block'; reason: string; details?: Record<string, unknown> };

export type RenyuShenChaFn = (req: RenyuRequest, signal?: AbortSignal) => Promise<RenyuVerdict>;

export interface RenyuHostCompleteReq {
  model?: string;
  messages: Array<{ role: 'system' | 'user'; content: string }>;
  temperature?: number;
  maxTokens?: number;
  purpose?: string;
}
export interface RenyuHostCompleteRes {
  text: string;
  model?: string;
  usage?: Record<string, unknown>;
}
export type RenyuHostCompleteFn = (req: RenyuHostCompleteReq) => Promise<RenyuHostCompleteRes>;

export const REN_YU_WRITE_TOOLS: ReadonlySet<string> = new Set([
  'write_file', 'edit_file', 'make_docx', 'make_pptx', 'make_xlsx', 'make_pdf',
  'create_file', 'save_file', 'write_text', 'patch_file', 'replace_in_file',
]);
export function isRenyuWriteTool(name: string): boolean {
  return REN_YU_WRITE_TOOLS.has(String(name || ''));
}

function isPlainObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function cleanStr(v: unknown, max: number): string {
  return String(v == null ? '' : v).replace(/\0/g, '').slice(0, max);
}

/**
 * 对外部 renyu 返回值的边界规范化（renyu 是不可信外部包，所有输入先过这一道）：
 *  · 非法结构一律降级为 pass（不静默改内容）；
 *  · replace 在 reply 下必须带非空 text；在 write 下必须带纯对象 args；
 *  · write 的防误改保护：`path` 必须与原始一致；`edit_file` 的 `oldText` 强制恢复原始值（防替换定位失败）；
 *    其他字段若原始类型与返回类型不一致（如数组变字符串）则保留原字段值。
 */
export function guiFanRenyuJieGuo(raw: unknown, req: RenyuRequest): RenyuVerdict {
  if (!isPlainObj(raw)) return { decision: 'pass' };
  const dec = raw.decision;
  if (dec === 'pass') return { decision: 'pass' };
  if (dec === 'block') {
    const reason = cleanStr(raw.reason || '未满足设定规则', 1000).trim() || '未满足设定规则';
    return { decision: 'block', reason };
  }
  if (dec !== 'replace') return { decision: 'pass' };
  const notice = typeof raw.notice === 'string' && raw.notice.trim() ? cleanStr(raw.notice.trim(), 600) : '';
  if (req.kind === 'reply') {
    if (typeof raw.text !== 'string' || !raw.text.trim()) return { decision: 'pass' };
    return { decision: 'replace', text: raw.text, ...(notice ? { notice } : {}) };
  }
  if (!isPlainObj(raw.args)) return { decision: 'pass' };
  const orig = req.args || {};
  const merged: Record<string, unknown> = { ...orig };
  for (const [k, v] of Object.entries(raw.args)) {
    if (v === undefined) continue;
    if (k in orig && orig[k] !== undefined && Array.isArray(orig[k]) !== Array.isArray(v)) continue;
    if (k in orig && orig[k] !== undefined && typeof orig[k] === 'object' && orig[k] !== null && typeof v !== 'object') continue;
    merged[k] = v;
  }
  if ('path' in orig) merged.path = orig.path; // 路径永远由宿主授权决定，renyu 不得改路径
  if (req.tool === 'edit_file' || req.tool === 'patch_file' || req.tool === 'replace_in_file') {
    if ('oldText' in orig) merged.oldText = orig.oldText;
  }
  if ('replaceAll' in orig) merged.replaceAll = orig.replaceAll;
  return { decision: 'replace', args: merged, ...(notice ? { notice } : {}) };
}

function withTimeoutP<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const t = new Promise<T>((_, rej) => { timer = setTimeout(() => rej(new Error('renyu-call-timeout')), Math.max(1000, ms)); });
  return Promise.race([p, t]).finally(() => { if (timer) clearTimeout(timer); }) as Promise<T>;
}

/** 抽象文本回复包装器：检查逻辑与重生成全部在外部 renyu 里，宿主只执行三态映射。 */
export function baoZhuangRenyu(yuan: MoxingGongYing, o: {
  enabled: () => boolean;
  shenCha: RenyuShenChaFn;
  sessionId?: string;
  model?: string;
  signal?: AbortSignal;
  timeoutMs?: number;
  onAudit?: (op: string, detail: Record<string, unknown>) => void;
}): MoxingGongYing {
  const timeoutMs = Math.max(10_000, Number(o.timeoutMs) || 180_000);
  function readTextOf(r: LiaoTianXiangYing | undefined): string {
    try {
      const c = r?.choices?.[0]?.message?.content;
      if (typeof c === 'string') return c;
      if (Array.isArray(c)) return c.map((b) => (b && typeof (b as { text?: unknown }).text === 'string') ? String((b as { text: string }).text) : '').join('');
      return '';
    } catch { return ''; }
  }
  function hasToolCalls(r: LiaoTianXiangYing | undefined): boolean {
    try {
      const m = r?.choices?.[0]?.message as unknown as Record<string, unknown> | undefined;
      return !!(m && ((Array.isArray(m.gongJuDiaoYongJi) && m.gongJuDiaoYongJi.length) || (Array.isArray(m.tool_calls) && m.tool_calls.length)));
    } catch { return false; }
  }
  async function shenOne(text: string, model: string): Promise<{ text: string; notice?: string } | null> {
    const r = await o.shenCha({ kind: 'reply', text, meta: { sessionId: o.sessionId || '', model } }, o.signal);
    const v = guiFanRenyuJieGuo(r, { kind: 'reply', text });
    if (v.decision === 'pass') return null;
    if (v.decision === 'block') {
      try { o.onAudit?.('renyu.reply-block', { sessionId: o.sessionId || '', reasonChars: v.reason.length }); } catch { /* noop */ }
      return { text: `（本次回复未通过输出检查，已按规则不予交付。原因：${v.reason}）` };
    }
    try { o.onAudit?.('renyu.reply-replace', { sessionId: o.sessionId || '' }); } catch { /* noop */ }
    const nt = String(v.text || '');
    return { text: v.notice ? `${nt}\n\n（${v.notice}）` : nt };
  }
  return {
    ...yuan,
    protocol: yuan.protocol,
    baseURL: yuan.baseURL,
    supportsTools: yuan.supportsTools,
    ...(yuan.cancel ? { cancel: yuan.cancel.bind(yuan) } : {}),
    async chat(Qiu: LiaoTianQingQiu, signal?: AbortSignal): Promise<LiaoTianXiangYing> {
      const r = await yuan.chat(Qiu, signal || o.signal);
      if (!o.enabled() || hasToolCalls(r)) return r;
      const txt = readTextOf(r);
      if (!txt.trim()) return r;
      try {
        const out = await withTimeoutP(shenOne(txt, String(Qiu.model || o.model || '')), timeoutMs);
        if (out) {
          const msg = r.choices?.[0]?.message;
          if (msg) msg.content = out.text;
        }
      } catch { /* 超时或异常透传原回复，不阻断对话 */ }
      return r;
    },
    async *chatStream(Qiu: LiaoTianQingQiu, signal?: AbortSignal): AsyncIterable<LiaoTianPian> {
      if (!o.enabled()) { yield* yuan.chatStream(Qiu, signal || o.signal); return; }
      const sig = signal || o.signal;
      // 缓冲完整流式结果（模型工具调用或检查失败时也能原样交付）
      const pieces: LiaoTianPian[] = [];
      const p = (async () => {
        for await (const piece of yuan.chatStream(Qiu, sig)) pieces.push(piece);
      })();
      let done = false;
      let err: unknown;
      void p.then(() => { done = true; }, (e) => { err = e; done = true; });
      while (!done) {
        yield { id: 'renyu-keepalive', model: String(Qiu.model || o.model || ''), choices: [{ index: 0, delta: {}, finishReason: null }] } as unknown as LiaoTianPian;
        await Promise.race([p, new Promise((r) => setTimeout(r, 15_000))]);
      }
      if (err) throw err;
      /**
       * R335：**合并 text / reasoning / 工具调用三者，一个都不能丢**。
       * 真机实测根因：旧实现只拿「最后一个分片」的 delta 当输出，而最后一片是 `done` 空片
       * （只有 finishReason:'stop'、content:''）⇒ **工具调用与思考全被吃掉**：
       * 模型明明吐了 write_file，宿主却报 0 工具调用、只会「嘴上说做了」；界面思考也恒为 0 段。
       * renyu 默认开启 ⇒ 所有供应商的工具调用都失效。现在按 id 归并工具调用、拼接 reasoning。
       */
      let fullText = '';
      let fullReasoning = '';
      let last: LiaoTianPian | undefined;
      let lastFr: string | null = null;
      const tcMap = new Map<string, { id: string; type: string; function: { name: string; arguments: string } }>();
      for (const pc of pieces) {
        const ch = pc.choices?.[0];
        const d = ch?.delta as unknown as Record<string, unknown> | undefined;
        if (!d) continue;
        if (typeof d.content === 'string') fullText += d.content;
        if (typeof d.reasoning === 'string') fullReasoning += d.reasoning;
        if (ch?.finishReason) lastFr = String(ch.finishReason);
        last = pc;
        const g = (d.gongJuDiaoYongJi || d.tool_calls) as Array<{ id?: string; type?: string; function?: { name?: string; arguments?: unknown } }> | undefined;
        if (Array.isArray(g)) {
          for (const c of g) {
            if (!c) continue;
            const id = String(c.id || `tc-${tcMap.size}`);
            const arg = typeof c.function?.arguments === 'string' ? c.function.arguments : JSON.stringify(c.function?.arguments || {});
            const yi = tcMap.get(id);
            if (yi) {
              /* 同一 id 拆多帧（OpenAI 逐段发 arguments）：名字取第一个非空、参数拼接 */
              yi.function.arguments += arg;
              if (!yi.function.name && c.function?.name) yi.function.name = String(c.function.name);
            } else {
              tcMap.set(id, { id, type: 'function', function: { name: String(c.function?.name || ''), arguments: arg } });
            }
          }
        }
      }
      const hasTc = tcMap.size > 0;
      let finalText = fullText;
      if (!hasTc && fullText.trim() && !sig?.aborted) {
        try {
          const out = await withTimeoutP(shenOne(fullText, String(Qiu.model || o.model || '')), timeoutMs);
          if (out) finalText = out.text;
        } catch { /* 超时透传 */ }
      }
      const baseDelta: Record<string, unknown> = { role: 'assistant' };
      if (finalText) baseDelta.content = finalText;
      if (fullReasoning) baseDelta.reasoning = fullReasoning;
      if (hasTc) baseDelta.gongJuDiaoYongJi = [...tcMap.values()];
      const outPiece = {
        id: last?.id || 'renyu-out',
        model: last?.model || String(Qiu.model || o.model || ''),
        choices: [{ index: 0, delta: baseDelta, finishReason: hasTc ? 'tool_calls' : (lastFr || 'stop') }],
        ...((last as unknown as { usage?: unknown })?.usage ? { usage: (last as unknown as { usage: unknown }).usage } : {}),
      } as unknown as LiaoTianPian;
      yield outPiece;
    },
  } as MoxingGongYing;
}

/** 写工具前置处理：返回 { action: 'exec', args } 或 { action: 'block', reason }。宿主在工具执行前调用。 */
export async function renYuChuLiXieRu(
  tool: string,
  args: Record<string, unknown>,
  shenCha: RenyuShenChaFn,
  o?: { meta?: RenyuMeta; timeoutMs?: number },
): Promise<{ action: 'exec'; args: Record<string, unknown> } | { action: 'block'; reason: string }> {
  const t = String(tool || '');
  if (!isRenyuWriteTool(t)) return { action: 'exec', args };
  const req: RenyuRequest = { kind: 'write', tool: t, args, ...(o?.meta ? { meta: o.meta } : {}) };
  try {
    const raw = await withTimeoutP(Promise.resolve(shenCha(req)), Math.max(10_000, Number(o?.timeoutMs) || 180_000));
    const v = guiFanRenyuJieGuo(raw, req);
    if (v.decision === 'pass') return { action: 'exec', args };
    if (v.decision === 'block') return { action: 'block', reason: v.reason };
    return { action: 'exec', args: v.args || args };
  } catch {
    return { action: 'exec', args }; // 超时/异常透传，不阻断正常工具写入
  }
}

/* ══ 双源更新纯函数（GitHub 主 / Gitee 备，免 npm，sha256 钉死） ══ */

export const REN_YU_GITHUB_FEED = 'https://raw.githubusercontent.com/Pondsi/renyu/main/feed/latest.json';
export const REN_YU_GITEE_FEED = 'https://gitee.com/pondsi/renyu/raw/main/feed/latest.json';

export interface RenyuFeedInfo {
  version: string;
  tag: string;
  tgz: string;
  sha256: string;
  size: number;
}

/** 解析远端 feed：严格校验 semver 与 sha256 格式；version='0.0.0' 视为尚未发布，返回 null。 */
export function pickRenyuFeed(json: unknown): RenyuFeedInfo | null {
  if (!isPlainObj(json)) return null;
  const v = String(json.version || '').trim();
  if (!/^\d+\.\d+\.\d+$/.test(v) || v === '0.0.0') return null;
  const sha = String(json.sha256 || '').trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(sha)) return null;
  return { version: v, tag: `v${v}`, tgz: `renyu-${v}.tgz`, sha256: sha, size: Number(json.size) || 0 };
}

/** 由校验过的版本号直接构造下载 URL（不采用 feed 里的任意 URL/文件名，防 URL 注入）；GitHub 在前 Gitee 在后。 */
export function renYuTgzUrls(info: Pick<RenyuFeedInfo, 'version'>): string[] {
  const v = String(info.version || '');
  if (!/^\d+\.\d+\.\d+$/.test(v)) return [];
  const tag = `v${v}`, file = `renyu-${v}.tgz`;
  return [
    `https://github.com/Pondsi/renyu/releases/download/${tag}/${file}`,
    `https://gitee.com/pondsi/renyu/releases/download/${tag}/${file}`,
  ];
}

/** 语义化版本比较：a>b 正数，相等 0，a<b 负数（只看数字段）。 */
export function compareRenyuVersion(a: string, b: string): number {
  const pa = String(a || '').split('.').map((x) => Number(x) || 0);
  const pb = String(b || '').split('.').map((x) => Number(x) || 0);
  for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
  return 0;
}
