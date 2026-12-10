/**
 * 群状态签名清单（协议核心，暂未接入 UI/中继）：群独立 Ed25519 群钥签发成员清单，
 * 带 version 与 prevHash 形成链；客户端只信链，不信中继下发的成员列表。
 */
import crypto from 'node:crypto';

export interface QunChengYuan { did: string; role?: 'owner' | 'admin' | 'member' }
export interface QunQingDan {
  v: 1;
  groupId: string;
  version: number;
  prevHash: string;
  members: QunChengYuan[];
  ts: number;
}

function guiYi(q: QunQingDan): QunQingDan {
  const members = [...(q.members || [])]
    .map((m) => ({ did: String(m.did || ''), role: m.role || 'member' }))
    .sort((a, b) => (a.did < b.did ? -1 : a.did > b.did ? 1 : 0));
  return { v: 1, groupId: String(q.groupId || ''), version: Number(q.version) || 1, prevHash: String(q.prevHash || ''), members, ts: Number(q.ts) || 0 };
}

export function qunQingDanZiJie(q: QunQingDan): Buffer {
  return Buffer.from(JSON.stringify(guiYi(q)), 'utf8');
}

export function qunQingDanHash(q: QunQingDan): string {
  return crypto.createHash('sha256').update(qunQingDanZiJie(q)).digest('hex');
}

export function chuangJianQunYao(): { pub: string; priv: string } {
  const kp = crypto.generateKeyPairSync('ed25519');
  return {
    pub: kp.publicKey.export({ format: 'der', type: 'spki' }).toString('base64'),
    priv: kp.privateKey.export({ format: 'der', type: 'pkcs8' }).toString('base64'),
  };
}

export function qianQunQingDan(privB64: string, q: QunQingDan): string {
  const key = crypto.createPrivateKey({ key: Buffer.from(privB64, 'base64'), format: 'der', type: 'pkcs8' });
  /* 契约：签名覆盖 canonical 字节本身，不是 qunQingDanHash 的 hex 字符串（双向断言锁死）。 */
  return crypto.sign(null, qunQingDanZiJie(q), key).toString('base64');
}

export function yanQunQingDan(pubB64: string, q: QunQingDan, sigB64: string): boolean {
  try {
    const key = crypto.createPublicKey({ key: Buffer.from(pubB64, 'base64'), format: 'der', type: 'spki' });
    return crypto.verify(null, qunQingDanZiJie(q), key, Buffer.from(sigB64, 'base64'));
  } catch { return false; }
}