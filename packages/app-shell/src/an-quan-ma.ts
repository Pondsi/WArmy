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