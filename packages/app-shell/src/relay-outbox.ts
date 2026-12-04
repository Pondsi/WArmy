/**
 * relay-outbox —— 中继**待发箱**（保证「不丢、可补」）。
 *
 * 口径：
 *  · 中继不可用 / 收件人离线 / 队列满 / 配额超限 ⇒ 进待发箱，**不丢消息**；
 *  · 重发时**每次尝试都换新的线上 msgId**（FWArmy：同 msgId 24h 内最多放行 2 次，第 3 次拉黑 30 天），
 *    客户端按**内部消息键**幂等去重 —— 用户永远只看到一条；
 *  · 退避：指数 + 抖动；TTL 默认 72h；容量默认 500 条 / 50 MiB（超限丢最旧，如实记录）；
 *  · 明确不可重试的失败（`400 bad-envelope` 等）**直接失败并告知**，不进待发箱（重试不会让它变小）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export interface DaiFaTiao {
  id: string;
  /** 内部消息键（幂等去重 / 用户只看到一条） */
  neiBuKey: string;
  to: string;
  envelope: string;
  /** 本次尝试用的线上 msgId（下次重试会换新的） */
  msgId: string;
  changShi: number;
  createdAt: number;
  attempts: number;
  /** 下次可尝试的时刻 */
  nextAt: number;
  lastError: string;
}

export interface DaiFaXiangXuanXiang {
  ttlMs?: number;
  maxItems?: number;
  maxBytes?: number;
  now?: () => number;
  /** 退避基数（毫秒），默认 2s */
  baseMs?: number;
  /** 退避上限（毫秒），默认 5 分钟 */
  maxBackoffMs?: number;
  /** 抖动比例，默认 0.3 */
  jitter?: number;
  /** 随机源（测试可注入） */
  rnd?: () => number;
}

const MO_REN = { ttlMs: 72 * 3600_000, maxItems: 500, maxBytes: 50 * 1024 * 1024, baseMs: 2000, maxBackoffMs: 300_000, jitter: 0.3 };

/** 生成线上 msgId（与 zhong-ji-ke-hu 的 xinMsgId 同口径：派生式、不暴露内部键） */
export function xinMsgId(neiBuKey: string, changShi: number): string {
  const sui = crypto.randomBytes(16).toString('hex');
  return 'w' + crypto.createHash('sha256').update(neiBuKey + '|' + changShi + '|' + sui).digest('hex').slice(0, 48);
}

export class DaiFaXiang {
  private readonly o: Required<Omit<DaiFaXiangXuanXiang, 'rnd'>> & { rnd: () => number };

  constructor(private readonly file: string, opts: DaiFaXiangXuanXiang = {}) {
    const now = opts.now ?? (() => Date.now());
    this.o = {
      ttlMs: opts.ttlMs ?? MO_REN.ttlMs,
      maxItems: opts.maxItems ?? MO_REN.maxItems,
      maxBytes: opts.maxBytes ?? MO_REN.maxBytes,
      baseMs: opts.baseMs ?? MO_REN.baseMs,
      maxBackoffMs: opts.maxBackoffMs ?? MO_REN.maxBackoffMs,
      jitter: opts.jitter ?? MO_REN.jitter,
      now,
      rnd: opts.rnd ?? Math.random,
    };
  }

  private du(): DaiFaTiao[] {
    try {
      const j = JSON.parse(fs.readFileSync(this.file, 'utf8')) as { items?: unknown };
      const items = Array.isArray(j?.items) ? (j.items as DaiFaTiao[]) : [];
      return items.filter((x) => x && typeof x.id === 'string' && typeof x.neiBuKey === 'string' && typeof x.envelope === 'string');
    } catch { return []; }
  }

  private xie(items: DaiFaTiao[]): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ v: 1, items }, null, 2), 'utf8');
  }

  private ziJie(items: DaiFaTiao[]): number {
    return items.reduce((n, x) => n + Buffer.byteLength(x.envelope, 'utf8'), 0);
  }

  /** 清过期 + 超容量（丢最旧）；返回清掉的数量 */
  qingLi(): number {
    const now = this.o.now();
    const all = this.du();
    let keep = all.filter((x) => now - x.createdAt <= this.o.ttlMs);
    let dropped = all.length - keep.length;
    while (keep.length > this.o.maxItems || this.ziJie(keep) > this.o.maxBytes) {
      keep = keep.slice(1);
      dropped += 1;
    }
    if (dropped) this.xie(keep);
    return dropped;
  }

  lie(): DaiFaTiao[] { this.qingLi(); return this.du(); }

  /** 入队（同一内部键只留一条，避免重复投递）；返回条目 */
  ru(to: string, envelope: string, neiBuKey: string, error: string): DaiFaTiao {
    const now = this.o.now();
    const items = this.du().filter((x) => x.neiBuKey !== neiBuKey);
    const changShi = (items.filter((x) => x.neiBuKey === neiBuKey).length || 0) + 1;
    const t: DaiFaTiao = {
      id: 'df-' + now.toString(36) + '-' + Math.floor(this.o.rnd() * 1e9).toString(36),
      neiBuKey, to, envelope,
      msgId: xinMsgId(neiBuKey, changShi),
      changShi,
      createdAt: now,
      attempts: 0,
      nextAt: now,
      lastError: String(error || '').slice(0, 300),
    };
    items.push(t);
    this.xie(items);
    this.qingLi();
    return t;
  }

  /** 到点可重发的条目（按 nextAt 升序） */
  daoQi(limit = 20): DaiFaTiao[] {
    const now = this.o.now();
    return this.lie().filter((x) => x.nextAt <= now).sort((a, b) => a.nextAt - b.nextAt).slice(0, limit);
  }

  /**
   * 记一次尝试结果：
   *  · ok=true ⇒ 移除（已送达，客户端按内部键幂等，用户只看到一条）
   *  · ok=false 且 permanent=true ⇒ 移除（明确不可重试，如 400 bad-envelope）
   *  · 否则 ⇒ 换**新 msgId**、按指数+抖动退避排下次
   */
  biaoJi(id: string, ok: boolean, error: string, permanent = false): DaiFaTiao | null {
    const items = this.du();
    const i = items.findIndex((x) => x.id === String(id || ''));
    if (i < 0) return null;
    if (ok || permanent) { items.splice(i, 1); this.xie(items); return null; }
    const t = items[i] as DaiFaTiao;
    const attempts = t.attempts + 1;
    const zhiShu = Math.min(this.o.maxBackoffMs, this.o.baseMs * Math.pow(2, attempts - 1));
    const tui = Math.round(zhiShu + this.o.rnd() * zhiShu * this.o.jitter);
    const xin: DaiFaTiao = {
      ...t,
      attempts,
      changShi: t.changShi + 1,
      msgId: xinMsgId(t.neiBuKey, t.changShi + 1),
      nextAt: this.o.now() + tui,
      lastError: String(error || '').slice(0, 300),
    };
    items[i] = xin;
    this.xie(items);
    return xin;
  }

  qingKong(): number { const n = this.du().length; this.xie([]); return n; }
}
