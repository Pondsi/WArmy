/**
 * R409：模型思考级别/限速等信息的**官网权威核验**（总结时按既有核验频率触发）。
 *  · 优先读「官网来源登记」文件里已记的网址（官网最权威，记下后不再重新搜索）；
 *  · 无登记时按供应商官方文档表直接取官网页；仍无⇒受限联网搜索（只认官方域名）；
 *  · 从官网文本提取思考档位（reasoning_effort/thinking/enable_thinking 等枚举）、上下文、RPM/TPM；
 *  · 全部 best-effort：取不到就如实返回空，不猜、不改程序现有值。
 */
import fs from 'node:fs';
import path from 'node:path';

export interface GuanFangTanJieGuo {
  url?: string;
  thinkLevels?: string[];
  contextLen?: number;
  rpm?: number;
  tpm?: number;
  snippet?: string;
}
export interface GuanFangDengJi {
  officialUrl?: string;
  docUrls?: string[];
  lastFetchAt?: number;
  thinkLevels?: string[];
  contextLen?: number;
  rpm?: number;
  tpm?: number;
  source?: 'official' | 'search';
}

/** 供应商官方文档入口（ curated；只列官网域名，搜索兜底也只认这些域）。 */
export const GUAN_FANG_BIAO: Record<string, { hosts: string[]; docs: string[] }> = {
  deepseek: { hosts: ['api-docs.deepseek.com', 'deepseek.com'], docs: ['https://api-docs.deepseek.com/zh-cn/quick_start/pricing', 'https://api-docs.deepseek.com/zh-cn/guides/reasoning_model'] },
  openai: { hosts: ['platform.openai.com', 'openai.com'], docs: ['https://platform.openai.com/docs/guides/reasoning', 'https://platform.openai.com/docs/models'] },
  anthropic: { hosts: ['docs.anthropic.com', 'anthropic.com'], docs: ['https://docs.anthropic.com/en/docs/build-with-claude/extended-thinking', 'https://docs.anthropic.com/en/docs/about-claude/models'] },
  google: { hosts: ['ai.google.dev', 'cloud.google.com'], docs: ['https://ai.google.dev/gemini-api/docs/thinking', 'https://ai.google.dev/gemini-api/docs/models'] },
  ollama: { hosts: ['ollama.com'], docs: ['https://ollama.com/library'] },
  openrouter: { hosts: ['openrouter.ai'], docs: ['https://openrouter.ai/docs/use-cases/reasoning-tokens', 'https://openrouter.ai/models'] },
  dashscope: { hosts: ['help.aliyun.com', 'aliyun.com'], docs: ['https://help.aliyun.com/zh/model-studio/deep-thinking', 'https://help.aliyun.com/zh/model-studio/models'] },
  zhipu: { hosts: ['open.bigmodel.cn', 'bigmodel.cn'], docs: ['https://open.bigmodel.cn/dev/howuse/deepthinking', 'https://open.bigmodel.cn/dev/api/normal-model/glm-4'] },
  moonshot: { hosts: ['platform.moonshot.cn', 'moonshot.cn'], docs: ['https://platform.moonshot.cn/docs/api/chat', 'https://platform.moonshot.cn/docs/pricing/chat'] },
  minimax: { hosts: ['platform.minimaxi.com', 'minimaxi.com'], docs: ['https://platform.minimaxi.com/document/Models'] },
  siliconflow: { hosts: ['docs.siliconflow.cn', 'siliconflow.cn'], docs: ['https://docs.siliconflow.cn/cn/usercases/use-reasoning-models', 'https://docs.siliconflow.cn/cn/userguide/rate-limits'] },
};

const THINK_RE = /(reasoning[_-]?effort|thinking[_-]?(level|budget|type)|enable[_-]?thinking|thought[_-]?level)/i;
const LEVEL_WORDS = ['none', 'minimal', 'low', 'medium', 'high', 'max', 'off', 'on', 'auto', 'disabled', 'enabled'];

/** 从官网文本里抽思考档位枚举与限速/上下文（只认明确写出的词，不猜）。 */
export function chouQuGuanFangXinXi(text: string): GuanFangTanJieGuo {
  const out: GuanFangTanJieGuo = {};
  const t = String(text || '');
  const ctx = t.match(/(\d[\d,]{2,})\s*(?:k\s*)?(?:tokens?|词元|上下文)/i);
  if (ctx) out.contextLen = Number(String(ctx[1] || '').replace(/,/g, '')) * (/k\s*(?:tokens?|词元)/i.test(ctx[0]) ? 1024 : 1);
  const rpm = t.match(/(\d[\d,]*)\s*(?:RPM|requests?\s*per\s*minute|每分钟请求)/i);
  if (rpm) out.rpm = Number(String(rpm[1] || '').replace(/,/g, ''));
  const tpm = t.match(/(\d[\d,]*)\s*(?:TPM|tokens?\s*per\s*minute|每分钟\s*token)/i);
  if (tpm) out.tpm = Number(String(tpm[1] || '').replace(/,/g, ''));
  if (!THINK_RE.test(t)) return out;
  /* 只在思考关键词附近窗口内认档位词，避免全页泛词误抽（none/on/auto 等） */
  const found: string[] = [];
  const windows: string[] = [];
  const reG = new RegExp(THINK_RE.source, 'gi');
  let mm: RegExpExecArray | null;
  while ((mm = reG.exec(t))) windows.push(t.slice(Math.max(0, mm.index - 200), mm.index + 400));
  const enumRe = /([a-z]+(?:\s*\/\s*[a-z]+){1,6})/gi;
  for (const w of windows) {
    let em: RegExpExecArray | null;
    while ((em = enumRe.exec(w))) {
      for (const part of String(em[1] || '').split('/')) {
        const p = part.trim().toLowerCase();
        if (LEVEL_WORDS.includes(p) && !found.includes(p)) found.push(p);
      }
    }
    for (const word of ['none', 'minimal', 'low', 'medium', 'high', 'max']) {
      const re = new RegExp('["\'`\\s:(=]' + word + '["\'`\\s,;)\\]]', 'i');
      if (re.test(w) && !found.includes(word)) found.push(word);
    }
  }
  if (found.length) out.thinkLevels = found;
  const i = t.search(THINK_RE);
  out.snippet = t.slice(Math.max(0, i - 80), i + 240).replace(/\s+/g, ' ').slice(0, 300);
  return out;
}

async function quYe(url: string, timeoutMs = 15000): Promise<string> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'user-agent': 'WArmy-capability-audit', accept: 'text/html,application/json;q=0.9,*/*;q=0.8' } });
    if (!r.ok) return '';
    return (await r.text()).slice(0, 400000);
  } catch { return ''; } finally { clearTimeout(t); }
}

/** 受限搜索兜底：DuckDuckGo html，仅保留官方域名的结果链接。 */
async function souGuanFang(model: string, hosts: string[]): Promise<string[]> {
  const html = await quYe('https://html.duckduckgo.com/html/?q=' + encodeURIComponent(model + ' reasoning effort thinking levels site:' + hosts[0]), 12000);
  const urls: string[] = [];
  const re = /href="(https?:\/\/[^"]+)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const u = String(m[1] || '');
    if (u && hosts.some((h) => u.includes(h)) && !urls.includes(u)) urls.push(u);
    if (urls.length >= 3) break;
  }
  return urls;
}

export function chuangJianGuanFangTan(yiLai: { wenJianLu: string; audit?: (op: string, d: unknown) => void }) {
  function duDengJi(): Record<string, GuanFangDengJi> {
    try { return JSON.parse(fs.readFileSync(yiLai.wenJianLu, 'utf8')) as Record<string, GuanFangDengJi>; } catch { return {}; }
  }
  function cunDengJi(j: Record<string, GuanFangDengJi>): void {
    try {
      fs.mkdirSync(path.dirname(yiLai.wenJianLu), { recursive: true });
      const tmp = yiLai.wenJianLu + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(j, null, 2), 'utf8');
      fs.renameSync(tmp, yiLai.wenJianLu);
    } catch { /* 写盘失败不挡核验 */ }
  }
  /** 登记优先⇒官方文档表⇒受限搜索；命中即把网址记进登记文件（下次不再搜索）。 */
  async function tan(providerId: string, model: string): Promise<GuanFangTanJieGuo> {
    const dj = duDengJi();
    const key = providerId + '|' + model;
    const biao = GUAN_FANG_BIAO[providerId] || { hosts: [], docs: [] };
    const yiZhi = dj[key];
    const candidates: string[] = [];
    if (yiZhi?.docUrls?.length) candidates.push(...yiZhi.docUrls);
    else if (yiZhi?.officialUrl) candidates.push(yiZhi.officialUrl);
    if (!candidates.length) candidates.push(...biao.docs);
    let jie: GuanFangTanJieGuo = {};
    let used = '';
    for (const u of candidates.slice(0, 4)) {
      const txt = await quYe(u);
      if (!txt) continue;
      const c = chouQuGuanFangXinXi(txt);
      if (c.thinkLevels || c.rpm || c.tpm || c.contextLen) { jie = c; used = u; break; }
    }
    let source: 'official' | 'search' = 'official';
    if (!used && biao.docs.length) {
      /* 官网 sitemap 兜底（仍只认官网域）：找 reason/think/limit/rate 相关页 */
      try {
        const d0 = biao.docs[0];
        if (!d0) throw new Error('no-docs');
        const origin = new URL(d0).origin;
        const sm = await quYe(origin + '/sitemap.xml', 12000);
        const urls = Array.from(sm.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => String(m[1] || '')).filter((u) => /reason|think|limit|rate/i.test(u) && biao.hosts.some((h) => u.includes(h))).slice(0, 3);
        for (const u of urls) {
          const txt = await quYe(u);
          const c = txt ? chouQuGuanFangXinXi(txt) : {};
          if (c.thinkLevels || c.rpm || c.tpm || c.contextLen) { jie = c; used = u; break; }
        }
      } catch { /* sitemap 不可用就继续搜索兜底 */ }
    }
    if (!used && biao.hosts.length) {
      const urls = await souGuanFang(model, biao.hosts);
      for (const u of urls) {
        const txt = await quYe(u);
        const c = txt ? chouQuGuanFangXinXi(txt) : {};
        if (c.thinkLevels || c.rpm || c.tpm || c.contextLen) { jie = c; used = u; source = 'search'; break; }
      }
    }
    if (used) {
      dj[key] = {
        officialUrl: used,
        docUrls: Array.from(new Set([...(yiZhi?.docUrls || []), used])).slice(0, 6),
        lastFetchAt: Date.now(),
        thinkLevels: jie.thinkLevels || yiZhi?.thinkLevels,
        contextLen: jie.contextLen || yiZhi?.contextLen,
        rpm: jie.rpm || yiZhi?.rpm,
        tpm: jie.tpm || yiZhi?.tpm,
        source,
      };
      cunDengJi(dj);
      try { yiLai.audit?.('capability.official-verified', { key, url: used, source, thinkLevels: jie.thinkLevels }); } catch { /* noop */ }
    }
    return { ...jie, url: used || undefined };
  }
  return { tan, duDengJi, cunDengJi };
}