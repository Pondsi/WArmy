/** R353⑨：模型把工具调用以**文本 markup** 形式吐回（而非结构化 tool_calls）时的识别与拦截。
 *  真事故：最终回复原样显示工具调用 XML 给用户；程序侧此前既无文本解析也无消毒⇒原文上屏。
 *  本模块只做两件事：① 把可识别的文本调用转成结构化调用（交既有工具循环执行）；
 *  ② 识别不了/解析不出时，显示边界用诚实提示替代原文，绝不把 markup 原样给用户。 */

export interface WenBenGongJu { id: string; name: string; arguments: string }

/** 常见别名归一到本仓工具名（模型常吐 Shell/Write/Read 这类短名）。 */
const BIE_MING: Record<string, string> = {
  shell: 'run_shell', bash: 'run_shell', terminal: 'run_shell', powershell: 'run_shell', cmd: 'run_shell',
  write: 'write_file', read: 'read_file', edit: 'edit_file', list: 'list_dir', search: 'grep',
};

const KAI = '<' + 'tool_call' + '>';
const BI = '<' + '/tool_call' + '>';
const CAN_KAI = '<' + 'parameter=';
const CAN_BI = '<' + '/parameter' + '>';
const TOOL_RE = new RegExp(KAI + '([\\s\\S]*?)' + BI, 'g');
const FN_RE = new RegExp('<' + 'function=([^>' + ']+)>' );
const CAN_RE = new RegExp(CAN_KAI + '([^>' + ']+)>([\\s\\S]*?)' + CAN_BI, 'g');

/** 解析文本工具调用；clean＝去掉 markup 后的剩余正文；had＝是否出现过 markup（含未闭合残段）。 */
export function jieXiWenBenGongJu(text: string, extra?: Record<string, string>): { calls: WenBenGongJu[]; clean: string; had: boolean } {
  const s = String(text || '');
  const BIE = { ...BIE_MING, ...(extra || {}) };
  const calls: WenBenGongJu[] = [];
  let had = false;
  let clean = s.replace(TOOL_RE, (_m, inner: string) => {
    had = true;
    const fn = FN_RE.exec(String(inner || ''));
    if (!fn) return '';
    const rawName = String(fn[1] || '').trim();
    const name = BIE[rawName.toLowerCase()] || rawName;
    const args: Record<string, string> = {};
    let m: RegExpExecArray | null;
    CAN_RE.lastIndex = 0;
    while ((m = CAN_RE.exec(String(inner || '')))) args[String(m[1] || '').trim()] = String(m[2] || '');
    calls.push({ id: 'txt-' + calls.length + '-' + Date.now(), name, arguments: JSON.stringify(args) });
    return '';
  });
  /* 未闭合残段（流式被掐/模型截断）：从第一个开标签到结尾整段去掉，绝不原文上屏。 */
  const canDuan = clean.indexOf(KAI);
  if (canDuan >= 0) { had = true; clean = clean.slice(0, canDuan); }
  /* 裸 `<function`（没等号）/ 落单的闭合标签同样是 markup 痕迹：一并截掉并记 had，
     否则它们会绕过消毒原样上屏（真机：模型只吐了半截或只剩闭合标签）。 */
  const fnDuan = clean.indexOf('<' + 'function');
  if (fnDuan >= 0) { had = true; clean = clean.slice(0, fnDuan); }
  const biDuan = clean.indexOf(BI);
  if (biDuan >= 0) { had = true; clean = clean.slice(0, biDuan); }
  return { calls, clean: clean.trim(), had };
}

/** R357：原始方言名＋参数键（供自驱扩表观测，不做归一）。 */
export function wenBenYuanShi(text: string): Array<{ name: string; params: string[] }> {
  const s = String(text || '');
  const out: Array<{ name: string; params: string[] }> = [];
  let m: RegExpExecArray | null;
  TOOL_RE.lastIndex = 0;
  while ((m = TOOL_RE.exec(s))) {
    const fn = FN_RE.exec(String(m[1] || ''));
    if (!fn) continue;
    const params: string[] = [];
    let cm: RegExpExecArray | null;
    CAN_RE.lastIndex = 0;
    while ((cm = CAN_RE.exec(String(m[1] || '')))) params.push(String(cm[1] || '').trim());
    out.push({ name: String(fn[1] || '').trim(), params });
  }
  return out;
}

/** 显示边界消毒：有 markup 但解析不出可执行调用时，用诚实提示替代原文（不冒充已执行）。 */
export const GONG_JU_WEN_BEN_BEI_LAN = '（模型返回了工具调用格式文本，宿主已拦截：未执行任何操作。请重试或更换模型。）';

/** 文本里有没有工具调用 markup 的任何痕迹（含未闭合残段）。 */
export function hanYouGongJuBiaoJi(text: string): boolean {
  const s = String(text || '');
  return s.indexOf('<' + 'tool_call') >= 0 || s.indexOf('<' + '/tool_call') >= 0 || s.indexOf('<' + 'function') >= 0;
}

/**
 * R334：这一轮是不是**「模型把工具调用吐成文本、宿主拦下、一个可执行调用都没解析出来」**。
 * 判据：① 正文已经是拦截提示；或 ② 有 markup 痕迹但 `jieXiWenBenGongJu` 一个调用都解析不出。
 * 用途：这种情况**必须收尾**（不许自动续派）——模型已经证明它这一轮无法发起工具调用，
 * 再派只会一遍遍重试、本地模型一直跑、界面小字一直亮（真机：qwen4 吐文本 tool_call）。
 */
export function shiGongJuWenBenBeiLan(text: string): boolean {
  const s = String(text || '');
  if (!s) return false;
  if (s.indexOf(GONG_JU_WEN_BEN_BEI_LAN) >= 0) return true;
  if (!hanYouGongJuBiaoJi(s)) return false;
  const jx = jieXiWenBenGongJu(s);
  return jx.had && jx.calls.length === 0;
}

export function qingChuGongJuWenBen(text: string): string {
  const s = String(text || '');
  if (!hanYouGongJuBiaoJi(s)) return s;
  const { clean, had, calls } = jieXiWenBenGongJu(s);
  /* 可解析的调用主进程已转结构化执行；这里只管「解析不出」的拦下情形 */
  if (!had || calls.length) return s;
  /* R334：即使还剩干净正文，也**必须**把「工具没被执行」如实告诉用户并留下可判定标记——
     以前有正文时静默截掉 markup，用户以为做完了，宿主还会拿「零工具调用」去续派 ⇒ 无限重试。 */
  return clean ? clean + '\n\n' + GONG_JU_WEN_BEN_BEI_LAN : GONG_JU_WEN_BEN_BEI_LAN;
}