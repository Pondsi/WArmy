/**
 * 群清单链的客户端状态机（P2 客户端语义核心，未接 UI/中继）：
 * - 验证单个 manifest 的群钥签名；
 * - 版本单调递增、prevHash 连续；
 * - 保存见过的最高 version；版本跳跃时给出“需要中间链”的请求参数。
 */
import { qunQingDanHash, yanQunQingDan, type QunQingDan } from './qun-qing-dan.js';

export interface QunLianCun {
  groupId: string;
  groupPub: string;
  version: number;
  hash: string;
  manifest: QunQingDan;
}

export type JieShouJieGuo =
  | { ok: true; cun: QunLianCun }
  | { ok: false; reason: 'bad-group' | 'bad-sig' | 'rollback' | 'gap'; needFrom?: number; needTo?: number };

/** 接受一张清单：签名必须由 groupPub 验过；版本不得回退；prevHash 必须指向已存链尾（种子除外）。 */
export function jieShouQunQingDan(cun: QunLianCun | null, groupId: string, groupPub: string, m: QunQingDan, sig: string): JieShouJieGuo {
  if (!m || m.v !== 1 || m.groupId !== groupId) return { ok: false, reason: 'bad-group' };
  if (!yanQunQingDan(groupPub, m, sig)) return { ok: false, reason: 'bad-sig' };
  if (cun) {
    if (m.version < cun.version) return { ok: false, reason: 'rollback' };
    if (m.version === cun.version) {
      return qunQingDanHash(m) === cun.hash ? { ok: true, cun } : { ok: false, reason: 'rollback' };
    }
    if (m.version === cun.version + 1) {
      if (m.prevHash !== cun.hash) return { ok: false, reason: 'gap' };
    } else {
      /* 跳版：必须向成员取中间链（fromVersion..toVersion-1），不能直接跳到新链尾 */
      return { ok: false, reason: 'gap', needFrom: cun.version + 1, needTo: m.version - 1 };
    }
  } else if (m.version !== 1) {
    return { ok: false, reason: 'gap', needFrom: 1, needTo: m.version - 1 };
  }
  return { ok: true, cun: { groupId, groupPub, version: m.version, hash: qunQingDanHash(m), manifest: m } };
}

/** 收到版本跳跃应答后，按 version 升序逐张喂给 jieShouQunQingDan，全部通过才算接上。 */
export function jieShouQunLian(cun: QunLianCun | null, groupId: string, groupPub: string, items: Array<{ manifest: QunQingDan; sig: string }>): JieShouJieGuo {
  let cur = cun;
  for (const it of [...items].sort((a, b) => a.manifest.version - b.manifest.version)) {
    const r = jieShouQunQingDan(cur, groupId, groupPub, it.manifest, it.sig);
    if (!r.ok) return r;
    cur = r.cun;
  }
  return cur ? { ok: true, cun: cur } : { ok: false, reason: 'bad-group' };
}