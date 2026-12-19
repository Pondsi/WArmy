/**
 * subagents —— 让牛马在执行任务时**自行分出子代理**（"小弟 X 号"）。
 *
 * 产品语义：每只牛马干活时可以拉起子代理，名字固定为「牛马的名字 + 小弟X号」：
 *   牛马「阿黄」→ 阿黄-小弟1号 / 阿黄-小弟2号 / …
 *
 * 设计约束
 * ---------------------------------------------------------------------------
 *  1. **纯函数命名**：`xiaDiHao()` 只做编号与命名，可无头断言（换窗口/重启编号可续）。
 *  2. **有界**：每个父牛马的子代理数量有上限（防爆炸）；同名不重复。
 *  3. **可审计**：每次派出返回结构化记录（id/名字/父/时间），由调用方写审计。
 *  4. **不越权**：子代理与父代理共用同一个会话工作区沙箱（见 work-tools），
 *     不额外获得任何文件/命令权限。
 */
import fs from 'node:fs';
import path from 'node:path';

/** 单个父牛马最多能有多少个小弟（R541：与合并上限自改进 clamp[1,50] 对齐） */
export const XIAO_DI_SHANG_XIAN = 50;

export interface XiaoDiJiLu {
  id: string;
  /** 形如「阿黄-小弟3号」 */
  ming: string;
  /** 父牛马的名字 */
  fuMing: string;
  /** 第几号（1 起） */
  hao: number;
  createdAt: number;
  /** 所属会话（第四列「分身」卡要按会话列） */
  sessionId?: string;
  /** 任务内容（派出时那句 task；卡片上要能展开看全文） */
  task?: string;
  /** 用的模型（如「Ollama · qwen3」）；卡片上默认折叠显示一行 */
  model?: string;
  /** 模型 id 原样（`model` 是给人看的全称，重试要的是这个原始值） */
  modelId?: string;
  /** 该模型属于哪个供应商预设（「重试」要能用**同一个供应商**再跑一遍） */
  presetId?: string;
  /** 运行状态：R539 扩后台状态机（running/background/await-wake/await-auth/timeout-judging/stopping/destroying/done/failed/stopped/destroyed/interrupted） */
  status?: 'running' | 'background' | 'await-wake' | 'await-auth' | 'timeout-judging' | 'stopping' | 'destroying' | 'done' | 'failed' | 'stopped' | 'destroyed' | 'interrupted';
  endedAt?: number;
  /** R539 后台字段：是否后台 + deadline + 连续超时轮数 + 基础估计 + 收尾标记 */
  bg?: boolean;
  deadline?: number;
  chaoShiLun?: number;
  baseMs?: number;
  shouWeiWan?: boolean;
  /** R539b：分身内部异常重试次数（≤2 后升级牛马） */
  chongShi?: number;
  /** R539c：断点续跑检查点（已完成交付摘要；resumeFrom 续跑时先检查再补） */
  checkpoint?: string;
}

/** 从已有名字里挑出下一个编号（1 起；跳过已占用） */
export function xiaYiHao(existing: string[], fuMing: string): number {
  const yong = new Set<number>();
  const qianZhui = `${fuMing}-小弟`;
  for (const n of existing || []) {
    const s = String(n || '');
    if (!s.startsWith(qianZhui)) continue;
    const m = /-小弟(\d+)号$/.exec(s);
    if (m) yong.add(Number(m[1]));
  }
  let hao = 1;
  while (yong.has(hao)) hao += 1;
  return hao;
}

/** 生成子代理名：`<父名>-小弟<N>号` */
export function xiaDiHao(fuMing: string, existing: string[] = []): { hao: number; ming: string } | { error: string } {
  const fu = String(fuMing || '').trim();
  if (!fu) return { error: 'empty-parent-name' };
  if ((existing || []).length >= XIAO_DI_SHANG_XIAN) return { error: `too-many-subagents (${XIAO_DI_SHANG_XIAN})` };
  const hao = xiaYiHao(existing, fu);
  return { hao, ming: `${fu}-小弟${hao}号` };
}

/** 列出某父牛马名下的小弟（按编号升序） */
export function lieBiaoXiaoDi(all: XiaoDiJiLu[], fuMing: string): XiaoDiJiLu[] {
  return (all || [])
    .filter((x) => x && x.fuMing === fuMing)
    .sort((a, b) => a.hao - b.hao);
}

/** 持久化登记簿（JSON 文件）；进程内单例由调用方决定 */
export class XiaoDiDengJiBu {
  private items: XiaoDiJiLu[] = [];
  constructor(private file: string) {
    try {
      const j = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(j.items)) this.items = j.items;
    } catch {
      /* fresh */
    }
  }
  private save(): void {
    try {
      fs.mkdirSync(path.dirname(this.file), { recursive: true });
      fs.writeFileSync(this.file, JSON.stringify({ items: this.items }, null, 2), 'utf8');
    } catch { /* 写不进也不抛：命名仍然可用，只是重启后可能重复编号 */ }
  }
  list(fuMing: string): XiaoDiJiLu[] {
    return lieBiaoXiaoDi(this.items, fuMing);
  }
  /** 某会话的全部子代理（第四列「分身」卡用；按创建时间倒序） */
  listHuiHua(sessionId: string): XiaoDiJiLu[] {
    const s = String(sessionId || '');
    return this.items
      .filter((x) => x.sessionId === s)
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  /** 全部（不按会话过滤） */
  all(): XiaoDiJiLu[] {
    return [...this.items];
  }
  /** 更新状态（完成/失败/手动停止） */
  gengXin(id: string, patch: Partial<XiaoDiJiLu>): XiaoDiJiLu | null {
    const i = this.items.findIndex((x) => x.id === id);
    if (i < 0) return null;
    const old = this.items[i];
    if (!old) return null;
    this.items[i] = { ...old, ...patch };
    this.save();
    return this.items[i] ?? null;
  }
  /** R539：销毁后从账本移除（完全终止后卡片删除） */
  shanChu(id: string): boolean {
    const i = this.items.findIndex((x) => x.id === id);
    if (i < 0) return false;
    this.items.splice(i, 1);
    this.save();
    return true;
  }
  /** R541：账本瘦身——只保留最近 N 条终态记录（防 xiaodi.json 无限增长） */
  jianShen(maxZhongTai = 200): number {
    const zhong = new Set(['done', 'failed', 'stopped', 'destroyed', 'interrupted']);
    const term = this.items.filter((x) => zhong.has(String(x.status || '')));
    if (term.length <= maxZhongTai) return 0;
    const sha = new Set(term.slice(0, term.length - maxZhongTai).map((x) => x.id));
    const before = this.items.length;
    this.items = this.items.filter((x) => !sha.has(x.id));
    this.save();
    return before - this.items.length;
  }
  /** 派一个新小弟；成功返回记录，失败返回 error（不抛错） */
  pai(
    fuMing: string,
    at = Date.now(),
    extra?: Omit<Partial<XiaoDiJiLu>, 'id' | 'ming' | 'fuMing' | 'hao' | 'createdAt'>,
  ): { ok: true; lu: XiaoDiJiLu } | { ok: false; error: string } {
    const fu = String(fuMing || '').trim();
    if (!fu) return { ok: false, error: 'empty-parent-name' };
    const old = this.list(fu).map((x) => x.ming);
    const r = xiaDiHao(fu, old);
    if ('error' in r) return { ok: false, error: r.error };
    const lu: XiaoDiJiLu = {
      id: `xiaoDi-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      ming: r.ming,
      fuMing: fu,
      hao: r.hao,
      createdAt: at,
      status: 'running',
      ...(extra || {}),
    };
    this.items.push(lu);
    this.save();
    return { ok: true, lu };
  }
}

/** 子代理工具规格（暴露给模型的 function calling 形态） */
export function xiaoDiToolSpecs(): Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }> {
  return [
    {
      type: 'function',
      function: {
        name: 'spawn_subagent',
        description:
          '派一个子代理（小弟）去独立完成一个子任务，名字会是「你的名字-小弟N号」。' +
          '适合把大任务拆开并行做；子任务做完会把结论回传给你。子代理与你共用同一个工作区。' +
          'R539：预计等待较长且无需你持续决策时传 background:true（或 estSeconds 估计秒数）⇒ 转后台 detach，前台立即空闲可继续聊天/派新任务；完成/异常自动唤醒处理。需你逐步介入的传 interactive:true 不转后台。',
        parameters: {
          type: 'object',
          properties: {
            task: { type: 'string', description: '要交给小弟去做的**一件具体的事**（写清楚交付物）' },
            title: { type: 'string', description: '给这个子任务起的短名（可选）' },
            background: { type: 'boolean', description: 'R539：强制转后台 detach（可选）' },
            estSeconds: { type: 'number', description: 'R539：预计耗时秒数（供派发判据与 deadline 预测，可选）' },
            interactive: { type: 'boolean', description: 'R539：需 AI 逐步介入⇒不转后台（可选）' },
            resumeFrom: { type: 'string', description: 'R539c：续跑某个被中断/停止的分身 id（先检查工作区已有交付物再补未完成部分；不自动重跑）' },
          },
          required: ['task'],
        },
      },
    },
    {
      type: 'function',
      function: {
        name: 'list_subagents',
        description: '列出你自己已经派出过的小弟（名字与编号）。',
        parameters: { type: 'object', properties: {}, required: [] },
      },
    },
  ];
}

export function isXiaoDiTool(name: unknown): boolean {
  return name === 'spawn_subagent' || name === 'list_subagents';
}
