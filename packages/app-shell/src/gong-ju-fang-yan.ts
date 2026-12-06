/** R357（主人 R356 指示·方案C-with-guards）：模型方言→既有工具 的自驱扩表。
 *  非高危＋schema 匹配 ⇒ 总结节律自驱添加并打 source:'self' 标签；
 *  高危 ⇒ 只生成 pending 提案＋系统消息，用户授权（approve）后才生效；
 *  踩信号 ⇒ 暂停该会话用过的自驱条目待复核；目标必须既有工具、不冲突、容量 LRU、高危仍逐次授权。 */
import fs from 'node:fs';
import path from 'node:path';

export interface FangYanEntry {
  alias: string; target: string; source: 'self' | 'approved'; ts: number;
  schema: string[]; hits: number; disabled?: boolean; pending?: boolean; sessions?: string[];
}
export interface FangYanYiLai {
  userData: string;
  knownTools: () => string[];
  isHighRisk: (tool: string) => boolean;
  audit: (ev: string, data: Record<string, unknown>) => void;
  notify: (title: string, body: string) => void;
}
const SCHEMA: Record<string, string[]> = {
  run_shell: ['command'], write_file: ['path', 'content'], read_file: ['path'],
  edit_file: ['path'], list_dir: ['path'], grep: ['pattern'],
};
const ZUI_DA = 64;
function caiXiang(name: string): string {
  const n = String(name || '').toLowerCase();
  if (/shell|bash|cmd|powershell|terminal|exec/.test(n)) return 'run_shell';
  if (/write|create_file|save_file/.test(n)) return 'write_file';
  if (/read|cat_file|open_file/.test(n)) return 'read_file';
  if (/edit|patch|modify/.test(n)) return 'edit_file';
  if (/list|ls|dir/.test(n)) return 'list_dir';
  if (/grep|search|find_in/.test(n)) return 'grep';
  return '';
}
export function chuangJianFangYanBiao(yiLai: FangYanYiLai) {
  const lu = path.join(yiLai.userData, 'tool-aliases.json');
  let lie: FangYanEntry[] = [];
  try { lie = JSON.parse(fs.readFileSync(lu, 'utf8')); if (!Array.isArray(lie)) lie = []; } catch { lie = []; }
  const huan: Array<{ name: string; params: string[]; sessionId: string }> = [];
  const cun = () => { try { fs.writeFileSync(lu, JSON.stringify(lie, null, 1)); } catch { /* 落盘失败不挡对话 */ } };
  const known = () => new Set(yiLai.knownTools());
  function resolveMap(): Record<string, string> {
    const m: Record<string, string> = {};
    for (const e of lie) if (!e.disabled && !e.pending) m[e.alias] = e.target;
    return m;
  }
  function recordBlocked(name: string, params: string[], sessionId: string): void {
    huan.push({ name: String(name || ''), params: (params || []).map(String), sessionId: String(sessionId || '') });
    while (huan.length > 200) huan.shift();
  }
  /** 总结节律：消费 blocked 环；自驱/提案分流。 */
  function zongJieTick(): void {
    const zhi = known();
    const yiYou = new Set(lie.map((e) => e.alias));
    while (huan.length) {
      const ev = huan.shift()!;
      const alias = ev.name;
      if (!alias || yiYou.has(alias) || zhi.has(alias)) continue;
      const target = caiXiang(alias);
      if (!target || !zhi.has(target)) continue;
      const need = SCHEMA[target] || [];
      if (!need.every((k) => ev.params.includes(k))) continue;   /* schema 不匹配不提案不自驱 */
      const entry: FangYanEntry = { alias, target, source: 'self', ts: Date.now(), schema: need, hits: 0, sessions: [ev.sessionId].filter(Boolean) };
      if (yiLai.isHighRisk(target)) {
        entry.pending = true;
        lie.push(entry);
        yiLai.audit('fangyan.proposal', { alias, target });
        yiLai.notify('工具方言授权提案', `模型方言「${alias}」拟译为高危工具 ${target}（参数匹配）。请在 消息→系统消息 的授权卡点「同意」后才生效；未授权前仍走诚实提示。`);
      } else {
        lie.push(entry);
        yiLai.audit('fangyan.self-add', { alias, target });
        yiLai.notify('自驱方言已登记', `「${alias}」→ ${target}（自驱标签，参数匹配）。如回复异常点踩，总结会优先复核并暂停自驱条目。`);
      }
      yiYou.add(alias);
      while (lie.length > ZUI_DA) {
        const tao = lie.filter((e) => !e.pending).sort((a, b) => a.ts - b.ts)[0];
        if (!tao) break;
        lie = lie.filter((e) => e !== tao);
      }
      cun();
    }
  }
  function approve(alias: string): boolean {
    const e = lie.find((x) => x.alias === alias && x.pending);
    if (!e) return false;
    e.pending = false; e.source = 'approved'; e.ts = Date.now();
    yiLai.audit('fangyan.approved', { alias, target: e.target }); cun(); return true;
  }
  function reject(alias: string): boolean {
    const n = lie.length;
    lie = lie.filter((x) => !(x.alias === alias && x.pending));
    if (lie.length === n) return false;
    yiLai.audit('fangyan.rejected', { alias }); cun(); return true;
  }
  function remove(alias: string): boolean {
    const n = lie.length;
    lie = lie.filter((x) => x.alias !== alias);
    if (lie.length === n) return false;
    yiLai.audit('fangyan.removed', { alias }); cun(); return true;
  }
  function setDisabled(alias: string, v: boolean): boolean {
    const e = lie.find((x) => x.alias === alias);
    if (!e) return false;
    e.disabled = v; cun(); return true;
  }
  /** 踩信号：自驱条目一律暂停待复核（优先检查/改动自驱内容；宁停勿错）。 */
  function markSessionProblem(sessionId: string): number {
    let n = 0;
    for (const e of lie) {
      if (e.source === 'self' && !e.disabled) { e.disabled = true; n += 1; }
    }
    if (n) { yiLai.audit('fangyan.review-pause', { sessionId, n }); yiLai.notify('自驱方言已暂停待复核', `收到该对话的踩信号：${n} 条自驱方言已暂停。请到 设置→安全→工具方言 复核后恢复或删除。`); cun(); }
    return n;
  }
  function noteHit(alias: string, sessionId: string): void {
    const e = lie.find((x) => x.alias === alias);
    if (!e) return;
    e.hits += 1;
    if (sessionId && !(e.sessions || []).includes(sessionId)) (e.sessions = e.sessions || []).push(sessionId);
  }
  return { resolveMap, recordBlocked, zongJieTick, approve, reject, remove, setDisabled, markSessionProblem, noteHit, list: () => lie.slice() };
}