/**
 * PQ 公钥锚定（TOFU + 变化即拒）。
 *
 * 为什么必须锚定：`psig` 若用信封自带的 `ppk` 验，攻击者成对替换 `ppk+psig` 即可自洽通过；
 * Ed25519 被破时 PQ 认证保护正好为零。所以信任来源必须是**事先固定的锚**：
 *   lookup 取公钥 → 用已固定的 did 验 `pqBindSig` → 首次验通过后固定落盘 → 之后只用锚定值。
 *
 * 纪律：
 *  - 锚定值**变化即拒 + 告警**，不静默更新（与 relayIdentity 固定同口径）；
 *  - 缓存 TTL 只决定「是否重新拉取」，**不用于放宽锚定**；
 *  - 拿不到锚定值时收 v2 一律拒，**绝不退回用 ppk 验**。
 *
 * 纯逻辑：存储与审计由调用方注入，便于门禁独立断言。
 */

import { yanZhengPqBindZhengMing } from './xin-feng-v2.js';

export interface PqGongKai {
  kemPub?: string;
  dsaPub?: string;
  pqBindSig?: string;
  boxPub?: string;
}

export interface MaoDingJiLu {
  did: string;
  dsaPub: string;
  kemPub: string;
  boxPub?: string;
  fixedAt: number;
}

export type GuDingJieGuo =
  | { ok: true; firstFix: boolean; jiLu: MaoDingJiLu }
  | { ok: false; reason: 'missing-fields' | 'bad-bind-sig' | 'anchor-changed'; detail: string };

export interface PqMaoDingYiLai {
  load: () => Record<string, MaoDingJiLu>;
  save: (m: Record<string, MaoDingJiLu>) => void;
  now?: () => number;
  audit?: (op: string, detail: unknown) => void;
}

export class PqMaoDing {
  private yiLai: PqMaoDingYiLai;
  private nei: Record<string, MaoDingJiLu>;

  constructor(yiLai: PqMaoDingYiLai) {
    this.yiLai = yiLai;
    this.nei = {};
    try { this.nei = yiLai.load() || {}; } catch { this.nei = {}; }
  }

  /** 取锚定值；没有则 null（调用方据此拒收 v2） */
  qu(did: string): MaoDingJiLu | null {
    const k = String(did || '');
    return this.nei[k] || null;
  }

  /**
   * 尝试固定/核对锚定。
   * - 三字段缺任一 ⇒ missing-fields（对方未升级，调用方应发 v1）；
   * - pqBindSig 用**已固定的 did** 验，失败 ⇒ bad-bind-sig；
   * - 已有锚定且公钥不同 ⇒ anchor-changed（拒 + 告警，**不更新**）；
   * - 无锚定 ⇒ 首次固定并落盘。
   */
  changShiGuDing(did: string, gongKai: PqGongKai): GuDingJieGuo {
    const k = String(did || '');
    if (!k) return { ok: false, reason: 'missing-fields', detail: 'did 为空' };
    const kem = String(gongKai?.kemPub || '');
    const dsa = String(gongKai?.dsaPub || '');
    const sig = String(gongKai?.pqBindSig || '');
    if (!kem || !dsa || !sig) {
      return { ok: false, reason: 'missing-fields', detail: 'lookup 未提供完整 PQ 公钥三字段（对方可能未升级）' };
    }
    if (!yanZhengPqBindZhengMing(k, kem, dsa, sig)) {
      this.yiLai.audit?.('pq.bind-sig-rejected', { did: k.slice(0, 16) });
      return { ok: false, reason: 'bad-bind-sig', detail: 'pqBindSig 用锚定 did 验签失败（公钥可能被替换）' };
    }
    const jiu = this.nei[k];
    if (jiu) {
      if (jiu.dsaPub !== dsa || jiu.kemPub !== kem) {
        this.yiLai.audit?.('pq.anchor-changed', { did: k.slice(0, 16) });
        return { ok: false, reason: 'anchor-changed', detail: 'PQ 公钥与已锚定值不一致，拒收并告警（不静默更新）' };
      }
      return { ok: true, firstFix: false, jiLu: jiu };
    }
    const jiLu: MaoDingJiLu = {
      did: k, dsaPub: dsa, kemPub: kem,
      ...(gongKai?.boxPub ? { boxPub: String(gongKai.boxPub) } : {}),
      fixedAt: (this.yiLai.now || Date.now)(),
    };
    this.nei[k] = jiLu;
    try { this.yiLai.save(this.nei); } catch { /* 落盘失败不阻断本次验签，但下次会重新 TOFU */ }
    this.yiLai.audit?.('pq.anchor-fixed', { did: k.slice(0, 16) });
    return { ok: true, firstFix: true, jiLu };
  }

  /** 供门禁核对：当前锚定条数 */
  tiaoShu(): number { return Object.keys(this.nei).length; }
}
