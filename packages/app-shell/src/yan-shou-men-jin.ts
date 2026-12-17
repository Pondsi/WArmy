/**
 * R514 验收体系：会话门禁（硬/软）、分层门禁编排、证据登记（callId）、
 * 工作区分区权限、防自欺检查、软门禁单调进化。
 *
 * 纯逻辑 + 注入执行回调（不直接依赖 Electron），便于门禁脚本脱机断言。
 */
import fs from 'node:fs';
import path from 'node:path';

/* ───────── 会话门禁模型 ───────── */
export type MenJinLeiXing = 'command' | 'file' | 'regex' | 'probe' | 'screenshot';
export interface MenJinTiao {
  id: string;
  name: string;
  kind: MenJinLeiXing;
  hard: boolean;            // 硬：宿主强制、模型不可改、失败阻断 verified；软：可编辑、失败仅提示
  enabled: boolean;
  scope?: 'fast' | 'slow';
  command?: string;
  args?: string[];
  cwd?: string;
  timeoutMs?: number;
  path?: string;            // file/regex/screenshot：工作区内相对路径
  expect?: string;          // regex 正则 / probe 期望 key=value / file 期望片段
}
export interface MenJinRiZhi { at: number; note: string }
export interface MenJinPeiZhi {
  version: number;
  changelog: MenJinRiZhi[];
  hard: MenJinTiao[];
  soft: MenJinTiao[];
}
export function kongMenJinPeiZhi(): MenJinPeiZhi { return { version: 0, changelog: [], hard: [], soft: [] }; }

/* ───────── 工作区＝会话根布局（强制新布局） ───────── */
export const GONG_ZUO_QU_ZI = ['chat', 'tmp', 'artifacts', 'projects', '.warmy'] as const;
export function menJinLuJing(ws: string): string { return path.join(ws, '.warmy', 'gates.json'); }
export function fuYanLuJing(ws: string): string { return path.join(ws, '.warmy', 'review.json'); }
export function chuShiHuaGongZuoQu(ws: string): void {
  try {
    for (const d of GONG_ZUO_QU_ZI) fs.mkdirSync(path.join(ws, d), { recursive: true });
    if (!fs.existsSync(menJinLuJing(ws))) cunMenJin(ws, kongMenJinPeiZhi());
  } catch { /* 建不出时由工具如实报错 */ }
}
export function duMenJin(ws: string): MenJinPeiZhi {
  try {
    const j = JSON.parse(fs.readFileSync(menJinLuJing(ws), 'utf8')) as MenJinPeiZhi;
    const zheng = (x: unknown): MenJinTiao[] => (Array.isArray(x) ? x : []).filter((t): t is MenJinTiao => !!t && typeof t === 'object' && typeof (t as MenJinTiao).id === 'string');
    return { version: Number(j.version) || 0, changelog: Array.isArray(j.changelog) ? j.changelog : [], hard: zheng(j.hard), soft: zheng(j.soft) };
  } catch { return kongMenJinPeiZhi(); }
}
export function cunMenJin(ws: string, cfg: MenJinPeiZhi): void {
  try { fs.mkdirSync(path.join(ws, '.warmy'), { recursive: true }); fs.writeFileSync(menJinLuJing(ws), JSON.stringify(cfg, null, 2)); } catch { /* noop */ }
}
/** 会话生效门禁：产品全局硬门禁由调用方另行合并，这里只给会话硬/软 */
export function shengXiaoMenJin(cfg: MenJinPeiZhi): MenJinTiao[] {
  return [...cfg.hard, ...cfg.soft].filter((t) => t.enabled !== false);
}
/** 产品内置硬门禁：仅当工作区是 WArmy 本体仓库时启用（对其他用户项目无意义） */
export function chanPinYingMenJin(ws: string): MenJinTiao[] {
  try {
    const pj = JSON.parse(fs.readFileSync(path.join(ws, 'package.json'), 'utf8')) as { name?: string };
    if (String(pj.name || '') !== 'warmy') return [];
    return [{ id: 'chanpin-typecheck', name: '产品硬门禁：typecheck', kind: 'command', hard: true, enabled: true, scope: 'fast', command: 'pnpm', args: ['-C', 'packages/app-shell', 'typecheck'], timeoutMs: 300000 }];
  } catch { return []; }
}
/** 合并产品硬门禁 + 会话门禁（同 id 去重） */
export function heBingMenJin(cfg: MenJinPeiZhi, ws: string): MenJinPeiZhi {
  const prod = chanPinYingMenJin(ws).filter((p) => ![...cfg.hard, ...cfg.soft].some((x) => x.id === p.id));
  return { ...cfg, hard: [...prod, ...cfg.hard] };
}

/* ───────── R514：门禁历史（供软门禁进化回放评分） ───────── */
export interface MenJinLiShi { at: number; id: string; ok: boolean; runId?: number }
export function menJinLiShiLu(ws: string): string { return path.join(ws, '.warmy', 'gate-history.jsonl'); }
export function jiLuYanShouLiShi(ws: string, entries: MenJinLiShi[]): void {
  try {
    fs.mkdirSync(path.join(ws, '.warmy'), { recursive: true });
    fs.appendFileSync(menJinLiShiLu(ws), entries.map((e) => JSON.stringify(e)).join('\n') + '\n');
  } catch { /* noop */ }
}
export function duYanShouLiShi(ws: string): MenJinLiShi[] {
  try {
    return fs.readFileSync(menJinLiShiLu(ws), 'utf8').split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l) as MenJinLiShi; } catch { return null; } }).filter((x): x is MenJinLiShi => !!x).slice(-2000);
  } catch { return []; }
}
/** 回放得分：按“轮次”分组——一轮内的历史失败项全部被当前启用门禁覆盖，该轮才算覆盖；无失败=1 */
export function huiFangYanShouDeFen(cfg: MenJinPeiZhi, history: MenJinLiShi[]): number {
  const norm = (id: string) => String(id || '').replace(/-soft$/, '');
  const on = new Set(shengXiaoMenJin(cfg).map((x) => norm(x.id)));
  const fails = (history || []).filter((h) => !h.ok);
  if (!fails.length) return 1;
  /* 无 runId 的旧记录各自成轮（向后兼容） */
  const runs = new Map<string, string[]>();
  fails.forEach((f, i) => {
    const k = f.runId != null ? 'r' + f.runId : 'solo' + i;
    const a = runs.get(k) || [];
    a.push(norm(f.id));
    runs.set(k, a);
  });
  let covered = 0;
  for (const ids of runs.values()) if (ids.every((id) => on.has(id))) covered += 1;
  return covered / runs.size;
}

/* ───────── 五区权限 ───────── */
export type QuYu = 'P' | 'T' | 'A' | 'R' | 'P0';
export function gongZuoQuQuYu(ws: string, abs: string): QuYu {
  const root = path.resolve(ws);
  const p = path.resolve(abs);
  const rel = path.relative(root, p);
  if (!rel) return 'R';
  if (rel.startsWith('..')) return 'P0';           // 工作区之外＝程序/系统区，需授权卡
  const first = rel.split(path.sep)[0] || '';
  if (first === 'projects') return 'P';
  if (first === 'tmp') return 'T';
  if (first === 'artifacts') return 'A';
  if (first === 'chat' || first === '.warmy') return 'R';
  return 'R';                                       // 会话根散落文件归 R（模型不可直接写）
}
export function quYuKeXie(qu: QuYu, moShi: 'normal' | 'full'): boolean {
  if (qu === 'P' || qu === 'T' || qu === 'A') return true;
  return false;                                     // R/P0：任何模式都不直接放行，走授权卡
}
export function quYuXuYaoShouQuan(qu: QuYu): boolean { return qu === 'R' || qu === 'P0'; }

/* ───────── 验证调用证据（callId） ───────── */
export interface DiaoYongJiLu { callId: string; tool: string; ok: boolean; exitCode?: number; ts: number; summary?: string }
export const YAN_ZHENG_GONG_JU = ['run_tests', 'run_gate', 'lsp_diagnostics'];
export class ZhengJuDengJi {
  private m = new Map<string, DiaoYongJiLu[]>();
  private seq = 0;
  ji(sessionId: string, tool: string, ok: boolean, exitCode?: number, summary?: string): DiaoYongJiLu {
    const r: DiaoYongJiLu = { callId: 'c' + (++this.seq), tool, ok, exitCode, ts: Date.now(), summary: (summary || '').slice(0, 200) };
    const a = this.m.get(sessionId) || [];
    a.push(r); this.m.set(sessionId, a);
    return r;
  }
  lie(sessionId: string): DiaoYongJiLu[] { return this.m.get(sessionId) || []; }
  qu(sessionId: string, callId: string): DiaoYongJiLu | null { return this.lie(sessionId).find((x) => x.callId === callId) || null; }
  zuiJinChengGong(sessionId: string, sinceTs = 0): DiaoYongJiLu | null {
    const a = this.lie(sessionId).filter((x) => x.ok && YAN_ZHENG_GONG_JU.includes(x.tool) && x.ts >= sinceTs);
    return a.length ? a[a.length - 1]! : null;
  }
  qingKong(sessionId: string): void { this.m.delete(sessionId); }
}

/** 证据指针：call:cN（内容级）/ tool:名（兼容）/ path:相对路径[#片段] */
export function yanZhengZhengJu(ws: string, ref: unknown, ji: ZhengJuDengJi, sessionId: string): { ok: boolean; why?: string; zhi?: string; call?: DiaoYongJiLu } {
  const s = String(ref || '').trim();
  if (!s) return { ok: false, why: '证据为空' };
  const mc = /^call:(c\d+)$/.exec(s);
  if (mc) {
    const r = ji.qu(sessionId, mc[1]!);
    if (!r) return { ok: false, why: 'callId 不存在（证据必须来自本会话真实调用）' };
    if (!r.ok) return { ok: false, why: `callId ${r.callId} 未成功（${r.tool}）` };
    return { ok: true, zhi: s, call: r };
  }
  if (/^tool:[a-z0-9_]+$/i.test(s)) return { ok: true, zhi: s };
  if (s.startsWith('path:')) {
    const body = s.slice(5);
    const [rel, frag] = body.split('#');
    const abs = path.resolve(ws, rel || '');
    const root = path.resolve(ws);
    if (abs !== root && !abs.startsWith(root + path.sep)) return { ok: false, why: '路径越界' };
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return { ok: false, why: '文件不存在' };
    if (frag) {
      try { if (!fs.readFileSync(abs, 'utf8').includes(frag)) return { ok: false, why: `文件不含片段「${frag}」` }; }
      catch { return { ok: false, why: '文件不可读' }; }
    }
    return { ok: true, zhi: s };
  }
  return { ok: false, why: '格式需为 call:cN / tool:工具名 / path:相对路径[#片段]' };
}

/* ───────── 门禁执行（分层） ───────── */
export interface MenJinHuanJing {
  pao: (cmd: string, args: string[], cwd: string, timeoutMs: number) => Promise<{ ok: boolean; code: number; out: string }>;
  cunZai: (abs: string) => boolean;
  du: (abs: string) => string;
}
export interface MenJinJieGuo { id: string; name: string; hard: boolean; ok: boolean; detail: string }
export async function yunXingMenJin(t: MenJinTiao, env: MenJinHuanJing, ws: string): Promise<MenJinJieGuo> {
  const jichu = { id: t.id, name: t.name, hard: !!t.hard };
  try {
    if (t.kind === 'command') {
      const r = await env.pao(String(t.command || ''), t.args || [], t.cwd ? path.resolve(ws, t.cwd) : ws, Math.max(1000, Math.min(600000, Number(t.timeoutMs) || 120000)));
      return { ...jichu, ok: r.ok && (r.code === 0), detail: `exit ${r.code}\n${(r.out || '').slice(-800)}` };
    }
    if (t.kind === 'file') {
      const abs = path.resolve(ws, String(t.path || ''));
      if (!env.cunZai(abs)) return { ...jichu, ok: false, detail: `文件不存在：${t.path}` };
      if (t.expect) { const txt = env.du(abs); if (!txt.includes(t.expect)) return { ...jichu, ok: false, detail: `文件不含「${t.expect}」` }; }
      return { ...jichu, ok: true, detail: `文件存在${t.expect ? '且含期望片段' : ''}` };
    }
    if (t.kind === 'regex') {
      const abs = path.resolve(ws, String(t.path || ''));
      if (!env.cunZai(abs)) return { ...jichu, ok: false, detail: `文件不存在：${t.path}` };
      let re: RegExp;
      try { re = new RegExp(String(t.expect || ''), 'm'); } catch { return { ...jichu, ok: false, detail: '正则非法' }; }
      return re.test(env.du(abs)) ? { ...jichu, ok: true, detail: '匹配' } : { ...jichu, ok: false, detail: '未匹配' };
    }
    if (t.kind === 'probe') {
      // probe：在 cwd 执行命令，输出须含 expect（key=value）
      const r = await env.pao(String(t.command || ''), t.args || [], t.cwd ? path.resolve(ws, t.cwd) : ws, Math.max(1000, Math.min(600000, Number(t.timeoutMs) || 60000)));
      const ok = r.ok && (t.expect ? (r.out || '').includes(t.expect) : true);
      return { ...jichu, ok, detail: (r.out || '').slice(-500) };
    }
    if (t.kind === 'screenshot') {
      const abs = path.resolve(ws, String(t.path || ''));
      const ok = env.cunZai(abs) && fs.statSync(abs).size > 0;
      return { ...jichu, ok, detail: ok ? '截图存在' : '截图缺失或为空' };
    }
    return { ...jichu, ok: false, detail: '未知门禁类型' };
  } catch (e) { return { ...jichu, ok: false, detail: String((e as Error)?.message || e).slice(0, 200) }; }
}
/** 防旧产物：src 比产物新 ⇒ 需要先构建 */
export function jianChaGuJiuChanWu(ws: string, srcDirs = ['src', 'packages'], outDirs = ['dist', 'release']): { stale: boolean; detail: string } {
  try {
    const newest = (dirs: string[]): number => {
      let max = 0;
      for (const d of dirs) {
        const abs = path.resolve(ws, d);
        if (!fs.existsSync(abs)) continue;
        const walk = (p: string, depth: number) => {
          if (depth > 4) return;
          for (const n of fs.readdirSync(p)) {
            const q = path.join(p, n);
            try {
              const st = fs.statSync(q);
              if (st.isDirectory()) walk(q, depth + 1);
              else if (/\.(ts|tsx|js|jsx|json)$/.test(n)) max = Math.max(max, st.mtimeMs);
            } catch { /* noop */ }
          }
        };
        walk(abs, 0);
      }
      return max;
    };
    const s = newest(srcDirs), o = newest(outDirs);
    if (o > 0 && s > o) return { stale: true, detail: '源码比产物新（需先构建再测）' };
    return { stale: false, detail: '产物新鲜' };
  } catch { return { stale: false, detail: '无法判断' }; }
}
/** 分层执行：fast（不含 build/e2e）→ slow（含 build/e2e）；all 全跑；同层按 id 排序；test 前若无 build 记录则先跑 build 门禁 */
export async function yunXingFenCeng(cfg: MenJinPeiZhi, env: MenJinHuanJing, ws: string, scope: 'fast' | 'slow' | 'all'): Promise<MenJinJieGuo[]> {
  const all = shengXiaoMenJin(cfg);
  const isSlow = (t: MenJinTiao) => t.scope === 'slow' || /build|e2e|真机|playwright|cypress/i.test(`${t.name} ${t.command || ''}`);
  const pick = all.filter((t) => scope === 'all' ? true : scope === 'fast' ? !isSlow(t) : isSlow(t));
  const sortFn = (a: MenJinTiao, b: MenJinTiao) => (a.scope === 'fast' ? 0 : 1) - (b.scope === 'fast' ? 0 : 1) || a.id.localeCompare(b.id);
  pick.sort(sortFn);
  const out: MenJinJieGuo[] = [];
  const ran = new Set<string>();
  for (const t of pick) {
    if (ran.has(t.id)) continue;
    // 跑 test 前先保证 build 已跑（若配置里有 build 门禁）
    if (/test/i.test(`${t.name} ${t.command || ''}`)) {
      const build = all.find((x) => /build/i.test(`${x.name} ${x.command || ''}`) && !ran.has(x.id));
      if (build) { const br = await yunXingMenJin(build, env, ws); ran.add(build.id); out.push(br); }
    }
    const r = await yunXingMenJin(t, env, ws); ran.add(t.id); out.push(r);
  }
  return out;
}
/** 多轮差异化：返回轮次顺序（轮转），供调用方按序跑 */
export function duoLunBianPai(n: number, lun: number): number[] {
  const a = Array.from({ length: Math.max(1, n) }, (_, i) => i);
  const k = ((lun % a.length) + a.length) % a.length;
  return [...a.slice(k), ...a.slice(0, k)];
}

/* ───────── 防自欺 ───────── */
export interface ZiQiJianCe { flags: Array<{ code: string; detail: string }> }
export function jianChaZiQi(p: { changedPaths: string[]; results: MenJinJieGuo[]; stale?: boolean }): ZiQiJianCe {
  const flags: Array<{ code: string; detail: string }> = [];
  const changed = (p.changedPaths || []).map((x) => x.replace(/\\/g, '/'));
  const isTest = (x: string) => /(^|\/)(tests?|__tests__|spec)\//.test(x) || /\.(test|spec)\.[a-z]+$/i.test(x);
  const impl = changed.filter((x) => !isTest(x));
  const tests = changed.filter(isTest);
  if (impl.length && tests.length) flags.push({ code: 'test-impl-cochange', detail: `实现与测试同时改动（${tests.slice(0, 3).join('、')}）` });
  if (p.stale) flags.push({ code: 'stale-artifact', detail: '源码比产物新，测试可能跑旧产物' });
  for (const r of p.results) {
    if (!r.ok && /skip|skipped|todo/i.test(r.detail || '')) flags.push({ code: 'skipped-tests', detail: `${r.name}: 输出含跳过标记` });
  }
  return { flags };
}

/* ───────── 软门禁单调进化 ───────── */
export interface JinHuaTiAn { note: string; evidence: string[]; add: MenJinTiao[]; patch: Array<{ id: string; patch: Partial<MenJinTiao> }> }
export function jianHuaTiAn(note: string, evidence: string[], add: MenJinTiao[], patch: Array<{ id: string; patch: Partial<MenJinTiao> }> = []): JinHuaTiAn {
  return { note, evidence, add, patch };
}
/**
 * 接受进化提案（单调棘轮）：
 *  · 不允许删除历史软门禁；只允许新增/改参数；
 *  · 有回放函数：新配置回放得分必须 ≥ 旧配置才接受；
 *  · 无回放：仅“纯新增且带证据”可自动接受，其余拒绝（进批准流由调用方展示）。
 */
export function jieShouJinHua(cfg: MenJinPeiZhi, ti: JinHuaTiAn, huiFang?: (c: MenJinPeiZhi) => number): { ok: boolean; why?: string; next?: MenJinPeiZhi; needApprove?: boolean } {
  if (!ti.evidence || !ti.evidence.length) return { ok: false, why: '提案无证据' };
  if (ti.patch.length) return { ok: false, why: '修改既有条目需用户批准', needApprove: true };
  const exist = new Set(cfg.soft.map((x) => x.id));
  const add = ti.add.filter((x) => x && x.id && !exist.has(x.id));
  if (!add.length) return { ok: false, why: '提案没有新增条目' };
  const next: MenJinPeiZhi = { ...cfg, version: cfg.version + 1, changelog: [...cfg.changelog, { at: Date.now(), note: ti.note }], soft: [...cfg.soft, ...add] };
  if (huiFang) {
    const oldScore = huiFang(cfg), newScore = huiFang(next);
    if (!(newScore >= oldScore)) return { ok: false, why: `回放退化（${oldScore}→${newScore}）`, next, needApprove: true };
    return { ok: true, next };
  }
  return { ok: true, next };
}

/* ───────── 独立复验配置（第四列可选卡片） ───────── */
export interface FuYanPeiZhi {
  enabled: boolean;
  review: boolean;          // 第二智能体独立复验
  metrics: boolean;         // 客观质量度量
  chain: string[];          // 调用链模型（默认全部模型由界面填）
  thresholds: { coverage?: number; mutation?: number; flakyMax?: number; perfMs?: number };
}
export function kongFuYan(): FuYanPeiZhi { return { enabled: false, review: false, metrics: false, chain: [], thresholds: {} }; }
export function duFuYan(ws: string): FuYanPeiZhi {
  try { const j = JSON.parse(fs.readFileSync(fuYanLuJing(ws), 'utf8')) as FuYanPeiZhi; return { ...kongFuYan(), ...j, chain: Array.isArray(j.chain) ? j.chain : [], thresholds: j.thresholds || {} }; }
  catch { return kongFuYan(); }
}
export function cunFuYan(ws: string, cfg: FuYanPeiZhi): void {
  try { fs.mkdirSync(path.join(ws, '.warmy'), { recursive: true }); fs.writeFileSync(fuYanLuJing(ws), JSON.stringify(cfg, null, 2)); } catch { /* noop */ }
}