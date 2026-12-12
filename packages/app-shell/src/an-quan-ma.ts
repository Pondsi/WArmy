/**
 * 首次联系安全码：把两端 did 与 X25519 公钥排序后做 SHA-256，取 Crockford Base32 前 8 位。
 * 用户通过另一渠道（当面/电话/已有可信聊天）比对，可发现中继“双假身份”。
 */
import crypto from 'node:crypto';

const CROCK = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function anQuanMa(didA: string, boxA: string, didB: string, boxB: string): string {
  const items = [`${didA}|${boxA}`, `${didB}|${boxB}`].sort();
  const h = crypto.createHash('sha256').update('warmy-fp|v1|' + items.join('|'), 'utf8').digest();
  let bits = 0; let buf = 0; let out = '';
  for (const byte of h) {
    buf = (buf << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; out += CROCK[(buf >>> bits) & 31]; if (out.length >= 8) break; }
    if (out.length >= 8) break;
  }
  const s = out.padEnd(8, '0').slice(0, 8);
  return s.slice(0, 4) + '-' + s.slice(4);
}

/**
 * R480 安全码 v2：把 PQ 公钥也纳入指纹。
 *
 * 为什么需要：PQ 公钥的绑定证明（pqBindSig）由 Ed25519 签，Ed25519 被破即可伪造绑定
 * 换上攻击者的 PQ 公钥 ⇒ **锚层抗量子上限 = Ed25519 强度**。
 * P1 是带外人工信道，安全性不依赖算法；只要核对内容含 PQ 指纹，
 * 即使两个算法双双被破，攻击者也无法让两端看到相同的伪造指纹。
 *
 * 版本分离：v1/v2 输入串不同 ⇒ 码值必然不同，不会互相冒充。
 * 40 bit 面向人工带外核对与实时 MITM；**不声称能抵抗有充足算力的离线定向碰撞**。
 */
export function anQuanMaV2(
  didA: string, boxA: string, kemA: string, dsaA: string,
  didB: string, boxB: string, kemB: string, dsaB: string,
): string {
  const items = [`${didA}|${boxA}|${kemA}|${dsaA}`, `${didB}|${boxB}|${kemB}|${dsaB}`].sort();
  const h = crypto.createHash('sha256').update('warmy-fp|v2|' + items.join('|'), 'utf8').digest();
  return yaSuo8(h);
}

export interface AnQuanMaJieGuo {
  code: string;
  version: 1 | 2;
  /** 是否覆盖 PQ 公钥；false 时界面必须如实标「未覆盖 PQ」，不伪造已覆盖 */
  coversPq: boolean;
}

/** 四把公钥齐备才给 v2；缺任一则回落 v1 并如实标注。 */
export function anQuanMaZiDong(
  a: { did?: string; box?: string; kem?: string; dsa?: string },
  b: { did?: string; box?: string; kem?: string; dsa?: string },
): AnQuanMaJieGuo {
  const siBaQiBei = [a, b].every((x) => x && x.did && x.box && x.kem && x.dsa);
  if (siBaQiBei) {
    return { code: anQuanMaV2(a.did!, a.box!, a.kem!, a.dsa!, b.did!, b.box!, b.kem!, b.dsa!), version: 2, coversPq: true };
  }
  return { code: anQuanMa(String(a?.did || ''), String(a?.box || ''), String(b?.did || ''), String(b?.box || '')), version: 1, coversPq: false };
}

/** SHA-256 → Crockford Base32 前 8 位 → XXXX-XXXX（v1/v2 共用压缩） */
function yaSuo8(h: Buffer): string {
  let bits = 0; let buf = 0; let out = '';
  for (const byte of h) {
    buf = (buf << 8) | byte; bits += 8;
    while (bits >= 5) { bits -= 5; out += CROCK[(buf >>> bits) & 31]; if (out.length >= 8) break; }
    if (out.length >= 8) break;
  }
  const s = out.padEnd(8, '0').slice(0, 8);
  return s.slice(0, 4) + '-' + s.slice(4);
}