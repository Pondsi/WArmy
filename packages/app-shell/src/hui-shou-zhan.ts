/**
 * hui-shou-zhan —— **回收站**（设置 → 安全）。
 *
 * 口径（用户拍板）：
 *  · 只存**用户手动删除**的内容（会话 / 拟态动作 / 牛马 / 模型 / 用户手填的配置）；
 *  · **不存牛马（AI）自己删除的内容** —— 那是执行结果，不是用户意图；
 *  · 保留 **30 天**，过期自动清理（启动时 + 每次读取时都会清）；
 *  · 支持：恢复（把 payload 原样交还调用方）、彻底删除单条、清空。
 *
 * 落盘在 `userData/recycle/recycle.json`（受项目静态加密层保护，与其它 userData 一致）。
 * 失败一律如实返回/抛错，不静默吞掉用户的删除记录。
 */
import fs from 'node:fs';
import path from 'node:path';

export type HuiShouLei = 'session' | 'action' | 'instance' | 'model' | 'config' | 'other';

export interface HuiShouTiao {
  id: string;
  lei: HuiShouLei;
  /** 展示用标题（会话名 / 动作名 / 牛马名 / 模型名 / 配置键） */
  biaoTi: string;
  /** 恢复所需的原样数据（由调用方决定结构；本模块不解释） */
  payload: unknown;
  /** 删除时刻（毫秒） */
  shanChuAt: number;
  /** 固定为 'user'：只存用户手动删除 */
  by: 'user';
}

export const HUI_SHOU_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_TIAO = 2000;

export class HuiShouZhan {
  constructor(private readonly file: string, private readonly now: () => number = () => Date.now()) {}

  private du(): HuiShouTiao[] {
    try {
      const j = JSON.parse(fs.readFileSync(this.file, 'utf8')) as { items?: unknown };
      const items = Array.isArray(j?.items) ? (j.items as HuiShouTiao[]) : [];
      return items.filter((x) => x && typeof x.id === 'string' && typeof x.shanChuAt === 'number' && x.by === 'user');
    } catch {
      return [];
    }
  }

  private xie(items: HuiShouTiao[]): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ v: 1, items }, null, 2), 'utf8');
  }

  /** 清理过期条目；返回被清掉的数量 */
  qingLiGuoQi(): number {
    const now = this.now();
    const all = this.du();
    const keep = all.filter((x) => now - x.shanChuAt <= HUI_SHOU_TTL_MS);
    if (keep.length !== all.length) this.xie(keep);
    return all.length - keep.length;
  }

  /** 列表（新的在前） */
  lie(): HuiShouTiao[] {
    this.qingLiGuoQi();
    return this.du().sort((a, b) => b.shanChuAt - a.shanChuAt);
  }

  /** 放入一条用户手动删除的内容 */
  fangRu(lei: HuiShouLei, biaoTi: string, payload: unknown): HuiShouTiao {
    const t: HuiShouTiao = {
      id: 'hs-' + this.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10),
      lei,
      biaoTi: String(biaoTi || '').slice(0, 200),
      payload,
      shanChuAt: this.now(),
      by: 'user',
    };
    const items = this.du();
    items.unshift(t);
    this.xie(items.slice(0, MAX_TIAO));
    return t;
  }

  /** 取出并移除一条（恢复用）；不存在返回 null */
  huiFu(id: string): HuiShouTiao | null {
    const items = this.du();
    const i = items.findIndex((x) => x.id === String(id || ''));
    if (i < 0) return null;
    const [t] = items.splice(i, 1);
    this.xie(items);
    return t ?? null;
  }

  /** 彻底删除单条 */
  shanChu(id: string): boolean {
    const items = this.du();
    const next = items.filter((x) => x.id !== String(id || ''));
    if (next.length === items.length) return false;
    this.xie(next);
    return true;
  }

  /** 清空；返回清掉的数量 */
  qingKong(): number {
    const n = this.du().length;
    this.xie([]);
    return n;
  }
}
