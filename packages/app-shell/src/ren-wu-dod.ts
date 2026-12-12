/**
 * 任务类型 DoD（Definition of Done）注册表 + 统一证据 schema。
 *
 * 产品口径：
 *  - 「必做、低成本」：按任务类型给出**可机器核对**的完成项，不靠模型自称完成；
 *  - 证据只接受白名单 schema（tool/path/cmd/test/text），未知结构一律丢弃；
 *  - plan_verify 时调用 `jianChaDod`：必选项没有对应通过证据 ⇒ 不算完成。
 *
 * 纯逻辑，不读盘：文件是否存在、命令是否成功由调用方填进证据。
 */

export type RenWuLeiXing = 'file' | 'code' | 'publish' | 'research' | 'install' | 'longtext' | 'group' | 'general';

export type ZhengJu =
  | { kind: 'tool'; name: string; ok: boolean }
  | { kind: 'path'; path: string; exists: boolean; bytes?: number; sha256?: string }
  | { kind: 'cmd'; cmd: string; exitCode: number }
  | { kind: 'test'; script: string; pass: number; fail: number }
  | { kind: 'text'; text: string };

export interface DodXiang {
  id: string;
  ming: string;
  /** 期望证据类型；any = 任意一条通过证据即可 */
  yao: ZhengJu['kind'] | 'any';
  biXuan: boolean;
  /** text 证据必须包含的关键词（任一即可） */
  han?: string[];
}

export interface DodJieGuo {
  ok: boolean;
  missing: string[];
  covered: string[];
  lei: RenWuLeiXing;
}

const BIAO: Record<RenWuLeiXing, DodXiang[]> = {
  file: [
    { id: 'file.write', ming: '目标文件已真实写入磁盘', yao: 'path', biXuan: true },
    { id: 'file.tool', ming: '写文件工具成功返回', yao: 'tool', biXuan: false },
  ],
  code: [
    { id: 'code.build', ming: '构建/类型检查通过（退出码 0）', yao: 'cmd', biXuan: true },
    { id: 'code.test', ming: '相关测试通过（fail=0）', yao: 'test', biXuan: false },
    { id: 'code.path', ming: '改动文件存在', yao: 'path', biXuan: false },
  ],
  publish: [
    { id: 'publish.receipt', ming: '发布回执（版本号/资产数）', yao: 'text', biXuan: true, han: ['v', 'Release', 'release', '资产', 'asset'] },
    { id: 'publish.version', ming: '版本号已确认', yao: 'text', biXuan: true, han: ['0.', 'v0', 'version'] },
  ],
  research: [
    { id: 'research.conclusion', ming: '给出结论（不是只列链接）', yao: 'text', biXuan: true },
    { id: 'research.source', ming: '至少一个可核对来源', yao: 'text', biXuan: true, han: ['http://', 'https://'] },
  ],
  install: [
    { id: 'install.cmd', ming: '安装命令退出码 0', yao: 'cmd', biXuan: true },
    { id: 'install.path', ming: '安装产物存在', yao: 'path', biXuan: false },
  ],
  longtext: [
    { id: 'longtext.words', ming: '字数达到要求（由宿主实测）', yao: 'text', biXuan: true },
    { id: 'longtext.path', ming: '长文文件存在', yao: 'path', biXuan: false },
  ],
  group: [
    { id: 'group.manifest', ming: '群清单已生成/验签通过', yao: 'tool', biXuan: true },
    { id: 'group.path', ming: '群相关持久化文件存在', yao: 'path', biXuan: false },
  ],
  general: [
    { id: 'general.evidence', ming: '至少一条可核对证据', yao: 'any', biXuan: true },
  ],
};

export function quDod(lei: RenWuLeiXing): DodXiang[] {
  return (BIAO[lei] || BIAO.general).map((x) => ({ ...x }));
}

/** 从用户原话识别任务类型（多信号优先取最具体） */
export function shiBieLeiXing(text: unknown): RenWuLeiXing {
  const s = String(text || '');
  if (!s.trim()) return 'general';
  if (/(发布|发版|上线|release|publish|镜像|分卷|tag)/i.test(s)) return 'publish';
  if (/(安装|部署|install|npm i|pnpm add|配置环境)/i.test(s)) return 'install';
  if (/(调研|研究|查一下|搜索|论文|资料|对比|选型)/i.test(s)) return 'research';
  if (/(群的|建群|邀请|安全码|群清单|成员)/i.test(s)) return 'group';
  if (/(代码|重构|修复|bug|编译|构建|测试|函数|接口|类型错误)/i.test(s)) return 'code';
  if (/(写|生成|创建|保存|导出|文件|文档|txt|md|表格|ppt|图片)/i.test(s)) {
    if (/(字|篇幅|长文|章节|小说|文案|3000|5000|10000)/.test(s)) return 'longtext';
    return 'file';
  }
  if (/(字|篇幅|长文|章节|小说)/.test(s)) return 'longtext';
  return 'general';
}

const MAX_ZHENG_JU = 40;

/** 证据 schema 白名单校验：不认识的一律丢弃（返回 null） */
export function guiFanZhengJu(raw: unknown): ZhengJu | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const kind = String(o.kind || '');
  if (kind === 'tool') {
    const name = String(o.name || '').trim();
    if (!name || name.length > 120) return null;
    return { kind: 'tool', name, ok: o.ok === true };
  }
  if (kind === 'path') {
    const p = String(o.path || '').trim();
    if (!p || p.length > 500) return null;
    const z: ZhengJu = { kind: 'path', path: p, exists: o.exists === true };
    if (typeof o.bytes === 'number' && Number.isFinite(o.bytes)) z.bytes = Math.max(0, Math.round(o.bytes));
    if (typeof o.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(o.sha256)) z.sha256 = o.sha256.toLowerCase();
    return z;
  }
  if (kind === 'cmd') {
    const cmd = String(o.cmd || '').trim();
    if (!cmd || cmd.length > 300) return null;
    const code = Number(o.exitCode);
    if (!Number.isFinite(code)) return null;
    return { kind: 'cmd', cmd, exitCode: Math.round(code) };
  }
  if (kind === 'test') {
    const script = String(o.script || '').trim();
    if (!script || script.length > 300) return null;
    const pass = Number(o.pass), fail = Number(o.fail);
    if (!Number.isFinite(pass) || !Number.isFinite(fail)) return null;
    return { kind: 'test', script, pass: Math.max(0, Math.round(pass)), fail: Math.max(0, Math.round(fail)) };
  }
  if (kind === 'text') {
    const text = String(o.text || '').trim();
    if (!text || text.length > 4000) return null;
    return { kind: 'text', text };
  }
  return null;
}

export function guiFanZhengJuLie(raw: unknown): ZhengJu[] {
  const arr = Array.isArray(raw) ? raw : [];
  const out: ZhengJu[] = [];
  for (const x of arr) {
    if (out.length >= MAX_ZHENG_JU) break;
    const z = guiFanZhengJu(x);
    if (z) out.push(z);
  }
  return out;
}

function tongGuo(z: ZhengJu): boolean {
  if (z.kind === 'tool') return z.ok === true;
  if (z.kind === 'path') return z.exists === true;
  if (z.kind === 'cmd') return z.exitCode === 0;
  if (z.kind === 'test') return z.fail === 0 && z.pass > 0;
  return z.text.trim().length > 0;
}

function piPei(xiang: DodXiang, z: ZhengJu): boolean {
  if (!tongGuo(z)) return false;
  if (xiang.yao === 'any') return true;
  if (z.kind !== xiang.yao) return false;
  if (z.kind === 'text' && xiang.han && xiang.han.length) {
    return xiang.han.some((h) => z.text.includes(h));
  }
  if (z.kind === 'tool' && xiang.id.startsWith('group.manifest')) {
    return /group|qun|manifest/i.test(z.name);
  }
  return true;
}

/** 必做 DoD 覆盖检查：必选项必须各有至少一条通过证据 */
export function jianChaDod(lei: RenWuLeiXing, zhengJu: ZhengJu[]): DodJieGuo {
  const list = guiFanZhengJuLie(zhengJu);
  const xiang = quDod(lei);
  const missing: string[] = [];
  const covered: string[] = [];
  for (const x of xiang) {
    const hit = list.some((z) => piPei(x, z));
    if (hit) covered.push(x.id);
    else if (x.biXuan) missing.push(x.id + ' ' + x.ming);
  }
  return { ok: missing.length === 0, missing, covered, lei };
}

/** 给 plan_update 的 acceptance 生成人类可读验收标准（模型可读，不替代门禁） */
export function shengChengYanShouBiao(lei: RenWuLeiXing): string {
  const xs = quDod(lei).filter((x) => x.biXuan);
  if (!xs.length) return '有可核对证据即可';
  return xs.map((x) => x.ming).join('；');
}
