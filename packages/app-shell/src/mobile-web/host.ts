/**
 * mobile-web/host —— 桌面端宿主把**真实数据**投影成手机可见内容的桥接层。
 *
 * 口径（用户拍板）：
 *  · 手机端可接收桌面端**用户可见的全部内容**（会话消息 / 授权卡 / 选择卡 / 系统消息）；
 *  · **只给结果不给过程** —— 工具调用、思考链、执行台账、token 统计一律不投影；
 *  · 「不丢、可补」—— 手机侧 seq 由本模块**全局单调**分配，断线后按 since 补拉即可，不重复不漏；
 *  · 写操作（发消息 / 批授权）**一律转回桌面端既有链路**（渲染层），本模块不自己写日志、
 *    不自己改授权状态 —— 避免出现第二条事实源。
 */
import type { MobileCard, MobileMessage, MobileProvider, MobileAct } from './server.js';

/** 桌面端日志里的一条（只取投影需要的字段；其余字段一律不外传） */
export interface HostLogEntry {
  seq: number;
  role: 'system' | 'user' | 'assistant';
  content: string;
  ts?: number;
  /** 授权卡 / 选择卡（挂在这条消息上） */
  card?: MobileCard;
}

export interface HostBridge {
  identityPub(): string;
  instanceId(): string;
  version(): string;
  port(): number;
  tlsFingerprint(): string;
  /** 会话列表（含名称与未读） */
  sessions(): Array<{ id: string; name: string; unread: number; lastAt: number }>;
  /** 某会话的原始日志（时间升序）；sid 为空 = 全部会话 */
  logs(sid: string): Array<HostLogEntry & { sid?: string }>;
  /** 当前待处理的授权卡 / 选择卡 */
  cards(): MobileCard[];
  /** 写「消息 → 申请记录」（重要、圆圈数字、不弹窗） */
  requestPair(code: string, device: string): { ok: boolean; why?: string };
  /** 桌面端同意：签发手机 token */
  approve(code: string, device: string): { ok: boolean; why?: string };
  /** 桌面端拒绝 */
  reject(code: string): void;
  /** 转回桌面端既有发送链路 */
  send(sid: string, text: string): Promise<{ ok: boolean; why?: string }>;
  /** 转回桌面端既有授权/选择处理链路 */
  act(a: MobileAct): Promise<{ ok: boolean; why?: string }>;
  /** 手机可改的设置（白名单） */
  settings(): Record<string, string | number | boolean>;
  settingsSave(patch: Record<string, string | number | boolean>): Promise<{ ok: boolean; why?: string; rejected?: string[] }>;
  /** 三通道地址；不可用的不要给 */
  channels(): { lan?: string; public?: string; relay?: string };
  /** R350②：中继引导页 URL；无隧道/无有效配对码时 null */
  relayBoot?(): string | null;
  /** FWArmy 入站回拨的 nonce 挑战签名（标准 base64）；签不了返回 null */
  signProbeNonce?(nonce: string): Promise<string | null>;
}

const MAX_CACHE = 4000;

export interface MobileHost {
  provider: MobileProvider;
  /** 增量扫描：把新出现的消息推给手机（返回本次新增条数） */
  scan(): number;
  /** 卡片状态变了：推给手机刷新 */
  pushCard(card: MobileCard): void;
  maxSeq(): number;
}

/**
 * 建立宿主桥接。
 * @param push 往所有已配对的手机端广播（由 mobile-web/server 提供）
 */
export function chuangJianMobileHost(bridge: HostBridge, push: (ev: { type: string; sessionId?: string; seq?: number; data?: unknown }) => void): MobileHost {
  /** 手机侧 seq → 消息 */
  const cache = new Map<number, MobileMessage>();
  /** 已投影过的「会话内日志序号」：sid + '#' + logSeq */
  const seen = new Set<string>();
  /** 卡片 id → 首次分配的 seq（状态变化不再新分配） */
  const cardSeq = new Map<string, number>();
  /** 卡片上一次状态（用于发现变化） */
  const cardStatus = new Map<string, string>();
  let seq = 0;

  const fangRu = (m: Omit<MobileMessage, 'seq'>): MobileMessage => {
    seq += 1;
    const full: MobileMessage = { ...m, seq };
    cache.set(seq, full);
    if (cache.size > MAX_CACHE) {
      const oldest = cache.keys().next().value;
      if (typeof oldest === 'number') cache.delete(oldest);
    }
    return full;
  };

  const touYing = (e: HostLogEntry & { sid?: string }): Omit<MobileMessage, 'seq'> => ({
    role: e.role === 'user' ? 'user' : (e.role === 'system' ? 'system' : 'them'),
    kind: e.card ? (e.card.kind === 'auth' ? 'auth' : 'choice') : (e.role === 'system' ? 'system' : 'message'),
    text: String(e.content ?? ''),
    at: Number(e.ts || 0),
    ...(e.sid ? { sessionId: e.sid } : {}),
    ...(e.card ? { card: e.card } : {}),
  });

  /** 卡片状态同步：更新缓存并推给手机（seq 不变，不会重复显示） */
  const tongBuCard = (c: MobileCard): void => {
    const s = cardSeq.get(c.id);
    if (typeof s === 'number') {
      const old = cache.get(s);
      if (old) old.card = c;
      push({ type: 'card', seq: s, data: { cardId: c.id, status: c.status, card: c } });
    }
    cardStatus.set(c.id, c.status);
  };

  /** 把原始日志里还没投影过的条目补进缓存（顺序按 seq 升序，保证手机侧 seq 也升序） */
  const buQi = (): number => {
    const xin: MobileMessage[] = [];
    const lie = bridge.logs('');
    for (const e of lie) {
      const k = (e.sid || '') + '#' + e.seq;
      if (seen.has(k)) continue;
      seen.add(k);
      const m = fangRu(touYing(e));
      if (e.card) { cardSeq.set(e.card.id, m.seq); cardStatus.set(e.card.id, e.card.status); }
      xin.push(m);
    }
    /* 卡片可能不在日志里（纯待批列表）：单独投影一次，seq 固定 */
    for (const c of bridge.cards()) {
      if (cardSeq.has(c.id)) {
        const old = cardSeq.get(c.id) as number;
        const cached = cache.get(old);
        if (cached && cached.card && cached.card.status !== c.status) tongBuCard(c);
        else cardStatus.set(c.id, c.status);
        continue;
      }
      const m = fangRu({ role: 'them', kind: c.kind === 'auth' ? 'auth' : 'choice', text: c.title, at: Date.now(), ...(c.sessionId ? { sessionId: c.sessionId } : {}), card: c });
      cardSeq.set(c.id, m.seq);
      cardStatus.set(c.id, c.status);
      xin.push(m);
    }
    for (const m of xin) push({ type: m.kind === 'message' ? 'message' : m.kind, sessionId: m.sessionId, seq: m.seq, data: m });
    return xin.length;
  };

  const provider: MobileProvider = {
    identityPub: () => bridge.identityPub(),
    instanceId: () => bridge.instanceId(),
    version: () => bridge.version(),
    port: () => bridge.port(),
    tlsFingerprint: () => bridge.tlsFingerprint(),
    requestPair: async (code, device) => bridge.requestPair(code, device),
    sessions: () => { try { return bridge.sessions(); } catch { return []; } },
    messages: (sid, since, limit) => {
      /* 首次/重启后缓存是空的 ⇒ 先补齐，保证 since=0 能拿到历史 */
      if (!cache.size) buQi();
      const out: MobileMessage[] = [];
      for (const [s, m] of cache) {
        if (s <= since) continue;
        if (sid && m.sessionId && m.sessionId !== sid) continue;
        out.push(m);
        if (out.length >= limit) break;
      }
      return out;
    },
    cards: () => { try { return bridge.cards(); } catch { return []; } },
    send: (sid, text) => bridge.send(sid, text),
    act: async (a) => {
      const r = await bridge.act(a);
      /* 桌面端处理完立即同步卡片状态并推给手机（不等下一次 scan） */
      if (r.ok) {
        const c = (() => { try { return bridge.cards(); } catch { return []; } })().find((x) => x.id === a.id);
        if (c) tongBuCard(c);
      }
      return r;
    },
    settings: () => { try { return bridge.settings(); } catch { return {}; } },
    settingsSave: (p) => bridge.settingsSave(p),
    channels: () => { try { return bridge.channels(); } catch { return {}; } },
    signProbeNonce: (nonce) => (bridge.signProbeNonce ? bridge.signProbeNonce(nonce).catch(() => null) : Promise.resolve(null)),
  };

  return {
    provider,
    scan: buQi,
    pushCard: tongBuCard,
    maxSeq: () => seq,
  };
}
