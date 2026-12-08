/**
 * codec —— 零依赖的编码 / 摘要 / 曲线辅助
 *
 * 约束（ADR 000 不变量 #4 零原生模块）：只用 `node:crypto` 与 `Buffer`。
 * 所有 X25519 / Ed25519 密钥在协议里以 raw 32 字节（b64url 字符串）传输，
 * 这里用固定 DER 前缀在 raw ↔ KeyObject 之间转换，避免任何三方依赖。
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';

export type Zijie = Uint8Array | ArrayBuffer | Buffer;

/* ────────────────────────────── 字节 / 文本 ────────────────────────────── */

export function zhuanZiJieZu(v: Zijie | string): Buffer {
  if (typeof v === 'string') return Buffer.from(v, 'base64url');
  if (Buffer.isBuffer(v)) return Buffer.from(v);
  if (v instanceof Uint8Array) return Buffer.from(v);
  return Buffer.from(v as ArrayBuffer);
}

export function b64u(v: Zijie): string {
  return zhuanZiJieZu(v).toString('base64url');
}

export function fromB64u(s: string): Buffer {
  return Buffer.from(s, 'base64url');
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** RFC 4648 base32（无填充、大写）—— 用于人类可读的指纹 */
export function base32(buf: Zijie): string {
  const b = zhuanZiJieZu(buf);
  let wei = 0;
  let value = 0;
  let out = '';
  for (const zijie of b) {
    value = (value << 8) | zijie;
    wei += 8;
    while (wei >= 5) {
      out += B32.charAt((value >>> (wei - 5)) & 31);
      wei -= 5;
    }
  }
  if (wei > 0) out += B32.charAt((value << (5 - wei)) & 31);
  return out;
}

/** 无歧义的字段拼接（长度前缀），供签名 transcript 使用 */
export function pinJieZiduan(fields: ReadonlyArray<string | number | null | undefined>): string {
  return fields
    .map((f) => {
      const s = f === null || f === undefined ? '' : String(f);
      return `${Buffer.byteLength(s, 'utf8')}:${s}`;
    })
    .join('|');
}

/* ────────────────────────────── 摘要 / HMAC / KDF ────────────────────────────── */

export function sha256(...Pian: Zijie[]): Buffer {
  const h = crypto.createHash('sha256');
  for (const p of Pian) h.update(zhuanZiJieZu(p));
  return h.digest();
}

export function sha256ShiLiuJin(...Pian: Zijie[]): string {
  return sha256(...Pian).toString('hex');
}

export function hmacSha256Hash(key: Zijie, ...Pian: Zijie[]): Buffer {
  const h = crypto.createHmac('sha256', zhuanZiJieZu(key));
  for (const p of Pian) h.update(zhuanZiJieZu(p));
  return h.digest();
}

/** HKDF-SHA256（Node 内置实现） */
export function hkdf(ikm: Zijie, salt: Zijie, info: string, length: number): Buffer {
  return Buffer.from(crypto.hkdfSync('sha256', zhuanZiJieZu(ikm), zhuanZiJieZu(salt), Buffer.from(info, 'utf8'), length));
}

export function randomBytes(n: number): Buffer {
  return crypto.randomBytes(n);
}

export function suiJiShiLiuJin(n: number): string {
  return crypto.randomBytes(n).toString('hex');
}

export function suiJiB64u(n: number): string {
  return crypto.randomBytes(n).toString('base64url');
}

export function shiJianHengDengBiJiao(a: Zijie, b: Zijie): boolean {
  const ba = zhuanZiJieZu(a);
  const bb = zhuanZiJieZu(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* ────────────────────────────── 后量子曲线（R411 clean break）──────────────────────────────
 * 旧 Ed25519/X25519 已整体删除（主人明确舍弃旧版）。
 * 签名＝ML-DSA-65（FIPS 204）；密钥交换＝ML-KEM-768（FIPS 203）；对称仍 AES-256-GCM。
 * 原生 OpenSSL 3.5（Node 24）实现，无第三方依赖。raw 表示＝FIPS 原始字节。 */

export const ML_DSA_PUBLIC_KEY_LENGTH = 1952;
export const ML_DSA_PRIVATE_KEY_LENGTH = 4032;
export const ML_KEM_PUBLIC_KEY_LENGTH = 1184;
export const ML_KEM_PRIVATE_KEY_LENGTH = 2400;
export const ML_KEM_CT_LENGTH = 1088;

let _mlDsaSpkiPrefix: Buffer | null = null;
let _mlDsaPkcs8Prefix: Buffer | null = null;
let _mlKemSpkiPrefix: Buffer | null = null;
let _mlKemPkcs8Prefix: Buffer | null = null;
function mlDsaPrefixes(): { spki: Buffer; pkcs8: Buffer } {
  if (!_mlDsaSpkiPrefix || !_mlDsaPkcs8Prefix) {
    const kp = crypto.generateKeyPairSync('ml-dsa-65' as never);
    const spki = kp.publicKey.export({ format: 'der', type: 'spki' }) as Buffer;
    const pkcs8 = kp.privateKey.export({ format: 'der', type: 'pkcs8' }) as Buffer;
    const jwk = kp.privateKey.export({ format: 'jwk' }) as { priv?: string; pub?: string };
    const rawPriv = Buffer.from(String(jwk.priv || ''), 'base64url');
    const rawPub = Buffer.from(String(jwk.pub || ''), 'base64url');
    _mlDsaSpkiPrefix = spki.subarray(0, spki.indexOf(rawPub));
    _mlDsaPkcs8Prefix = pkcs8.subarray(0, pkcs8.indexOf(rawPriv));
  }
  return { spki: _mlDsaSpkiPrefix, pkcs8: _mlDsaPkcs8Prefix };
}
function mlKemPrefixes(): { spki: Buffer; pkcs8: Buffer } {
  if (!_mlKemSpkiPrefix || !_mlKemPkcs8Prefix) {
    const kp = crypto.generateKeyPairSync('ml-kem-768' as never);
    const spki = kp.publicKey.export({ format: 'der', type: 'spki' }) as Buffer;
    const pkcs8 = kp.privateKey.export({ format: 'der', type: 'pkcs8' }) as Buffer;
    const jwk = kp.privateKey.export({ format: 'jwk' }) as { priv?: string; pub?: string };
    const rawPriv = Buffer.from(String(jwk.priv || ''), 'base64url');
    const rawPub = Buffer.from(String(jwk.pub || ''), 'base64url');
    _mlKemSpkiPrefix = spki.subarray(0, spki.indexOf(rawPub));
    _mlKemPkcs8Prefix = pkcs8.subarray(0, pkcs8.indexOf(rawPriv));
  }
  return { spki: _mlKemSpkiPrefix, pkcs8: _mlKemPkcs8Prefix };
}

/** raw 1952B → SPKI DER */
export function mlDsaSpkiDerFromRaw(raw: Zijie): Buffer {
  const r = zhuanZiJieZu(raw);
  if (r.length !== ML_DSA_PUBLIC_KEY_LENGTH) throw new Error(`mlDsaSpkiDerFromRaw: 需要 ${ML_DSA_PUBLIC_KEY_LENGTH} 字节 raw，实际 ${r.length}`);
  return Buffer.concat([mlDsaPrefixes().spki, r]);
}

/** SPKI DER → raw；不合法返回 null */
export function mlDsaRawFromSpkiDer(der: Zijie): Buffer | null {
  const d = zhuanZiJieZu(der);
  const p = mlDsaPrefixes().spki;
  if (d.length !== p.length + ML_DSA_PUBLIC_KEY_LENGTH) return null;
  if (!d.subarray(0, p.length).equals(p)) return null;
  return d.subarray(p.length);
}

/** 任意常见表示 → raw ML-DSA-65 公钥（接受 raw / SPKI DER） */
export function normalizeMlDsaPublicKey(key: Zijie | string): Buffer {
  const b = zhuanZiJieZu(key);
  if (b.length === ML_DSA_PUBLIC_KEY_LENGTH) return b;
  const raw = mlDsaRawFromSpkiDer(b);
  if (raw) return raw;
  throw new Error(`不是合法的 ML-DSA-65 公钥：长度 ${b.length}`);
}

export function mlDsaPublicKeyObject(raw: Zijie): crypto.KeyObject {
  return crypto.createPublicKey({ key: mlDsaSpkiDerFromRaw(raw), format: 'der', type: 'spki' });
}

export function mlDsaPrivateKeyObject(raw: Zijie): crypto.KeyObject {
  const r = zhuanZiJieZu(raw);
  if (r.length !== ML_DSA_PRIVATE_KEY_LENGTH && r.length !== 32) throw new Error(`mlDsa 私钥长度错：${r.length}（接受 4032 全量或 32 种子）`);
  return crypto.createPrivateKey({ key: Buffer.concat([mlDsaPrefixes().pkcs8, r]), format: 'der', type: 'pkcs8' });
}

export function mlKemPublicKeyObject(raw: Zijie): crypto.KeyObject {
  const r = zhuanZiJieZu(raw);
  if (r.length !== ML_KEM_PUBLIC_KEY_LENGTH) throw new Error(`mlKem 公钥长度错：${r.length}`);
  return crypto.createPublicKey({ key: Buffer.concat([mlKemPrefixes().spki, r]), format: 'der', type: 'spki' });
}

export function mlKemPrivateKeyObject(raw: Zijie): crypto.KeyObject {
  const r = zhuanZiJieZu(raw);
  if (r.length !== ML_KEM_PRIVATE_KEY_LENGTH && r.length !== 64) throw new Error(`mlKem 私钥长度错：${r.length}（接受 2400 全量或 64 种子）`);
  return crypto.createPrivateKey({ key: Buffer.concat([mlKemPrefixes().pkcs8, r]), format: 'der', type: 'pkcs8' });
}

export function yuanwenGongYao(key: crypto.KeyObject): Buffer {
  const jwk = key.export({ format: 'jwk' }) as { pub?: string };
  if (typeof jwk.pub === 'string' && jwk.pub) return Buffer.from(jwk.pub, 'base64url');
  throw new Error('yuanwenGongYao: 非 PQ 公钥');
}

export function yuanwenSiyouMiyao(key: crypto.KeyObject): Buffer {
  const jwk = key.export({ format: 'jwk' }) as { priv?: string };
  if (typeof jwk.priv === 'string' && jwk.priv) return Buffer.from(jwk.priv, 'base64url');
  throw new Error('yuanwenSiyouMiyao: 非 PQ 私钥');
}

/** 本地 ML-DSA-65 验签（raw 公钥）。密钥长度不对时返回 null 表示“本地无法判定” */
export function verifyMlDsaLocal(message: Zijie, signature: Zijie, publicKeyRaw: Zijie): boolean | null {
  const pub = zhuanZiJieZu(publicKeyRaw);
  if (pub.length !== ML_DSA_PUBLIC_KEY_LENGTH) return null;
  try {
    return crypto.verify(null, zhuanZiJieZu(message), mlDsaPublicKeyObject(pub), zhuanZiJieZu(signature));
  } catch {
    return null;
  }
}

/** 本地 ML-DSA-65 签名（raw 私钥） */
export function signMlDsaLocal(message: Zijie, privateKeyRaw: Zijie): Buffer {
  return crypto.sign(null, zhuanZiJieZu(message), mlDsaPrivateKeyObject(privateKeyRaw));
}

export function shengChengMlDsa(): { publicKey: Buffer; privateKey: Buffer } {
  const kp = crypto.generateKeyPairSync('ml-dsa-65' as never);
  return { publicKey: yuanwenGongYao(kp.publicKey), privateKey: yuanwenSiyouMiyao(kp.privateKey) };
}

/**
 * R411：ML-DSA 不支持种子派生⇒假名签名密钥改为**每群随机生成并持久化**（见 dht/membership）。
 * 保留同名入口但语义改为“从持久化缓存取/建”，seed 仅作缓存键。
 */
export function mlDsaFromSeed(seed: Zijie, cache?: { get(k: string): { publicKey: Buffer; privateKey: Buffer } | undefined; set(k: string, v: { publicKey: Buffer; privateKey: Buffer }): void }): { publicKey: Buffer; privateKey: Buffer } {
  const s = zhuanZiJieZu(seed);
  const key = crypto.createHash('sha256').update(s).digest('hex');
  const hit = cache?.get(key);
  if (hit) return hit;
  const kp = shengChengMlDsa();
  cache?.set(key, kp);
  return kp;
}

export interface MlKemKeyPair {
  publicKey: Buffer;
  privateKey: Buffer;
}

export function generateMlKem(): MlKemKeyPair {
  const kp = crypto.generateKeyPairSync('ml-kem-768' as never);
  return { publicKey: yuanwenGongYao(kp.publicKey), privateKey: yuanwenSiyouMiyao(kp.privateKey) };
}

/** ML-KEM-768 封装：返回 ct＋共享密钥（32 字节）。Node 24 仅回调式⇒promisify */
const encapAsync = promisify((crypto as unknown as { encapsulate: (k: crypto.KeyObject, cb: (e: Error | null, v: { ciphertext: Buffer; sharedKey: Buffer }) => void) => void }).encapsulate);
const decapAsync = promisify((crypto as unknown as { decapsulate: (k: crypto.KeyObject, c: Buffer, cb: (e: Error | null, v: Buffer) => void) => void }).decapsulate);
export async function mlKemEncap(peerPublicKeyRaw: Zijie): Promise<{ ct: Buffer; shared: Buffer }> {
  const r = await encapAsync(mlKemPublicKeyObject(peerPublicKeyRaw));
  return { ct: r.ciphertext, shared: r.sharedKey };
}

/** ML-KEM-768 解封装 */
export async function mlKemDecap(privateKeyRaw: Zijie, ct: Zijie): Promise<Buffer> {
  return await decapAsync(mlKemPrivateKeyObject(privateKeyRaw), zhuanZiJieZu(ct));
}

/* ────────────────────────────── AES-256-GCM ────────────────────────────── */

export const GCM_IV_CHANGDU = 12;
export const GCM_BIAOQIAN_CHANGDU = 16;

export interface Fengyin {
  iv: Buffer;
  ct: Buffer; // 密文 + tag
}

export function fengyin(key: Zijie, plaintext: Zijie, aad: Zijie): Fengyin {
  const iv = crypto.randomBytes(GCM_IV_CHANGDU);
  return { iv, ct: sealWithIv(key, plaintext, aad, iv) };
}

/**
 * 指定 IV 加密（IV 由调用方按计数器派生时使用）。
 * 返回密文+tag；调用方必须保证「同一密钥下 IV 永不重复」。
 */
export function sealWithIv(key: Zijie, plaintext: Zijie, aad: Zijie, iv: Zijie): Buffer {
  const c = crypto.createCipheriv('aes-256-gcm', zhuanZiJieZu(key), zhuanZiJieZu(iv));
  c.setAAD(zhuanZiJieZu(aad));
  return Buffer.concat([c.update(zhuanZiJieZu(plaintext)), c.final(), c.getAuthTag()]);
}

/** 解密失败（无密钥 / 被篡改 / AAD 不符）一律抛错，绝不返回半成品 */
export function daKai(key: Zijie, sealed: Fengyin, aad: Zijie): Buffer {
  const k = zhuanZiJieZu(key);
  const ct = zhuanZiJieZu(sealed.ct);
  if (ct.length < GCM_BIAOQIAN_CHANGDU) throw new Error('aes-gcm: ciphertext too short');
  const tag = ct.subarray(ct.length - GCM_BIAOQIAN_CHANGDU);
  const ti = ct.subarray(0, ct.length - GCM_BIAOQIAN_CHANGDU);
  const d = crypto.createDecipheriv('aes-256-gcm', k, zhuanZiJieZu(sealed.iv));
  d.setAAD(zhuanZiJieZu(aad));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(ti), d.final()]);
}

/* ────────────────────────────── 8 字节大端计数 ────────────────────────────── */

export function u64be(n: bigint | number): Buffer {
  const b = Buffer.alloc(8);
  b.writeBigUInt64BE(BigInt(n));
  return b;
}

export function readU64BE(b: Zijie, offset = 0): bigint {
  return zhuanZiJieZu(b).readBigUInt64BE(offset);
}

export function u32be(n: number): Buffer {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

/** 大端长度前缀的分帧读取器（TCP 粘包用） */
export class ZhenJieMa {
  private buf: Buffer = Buffer.alloc(0);

  constructor(private maxFrame = 16 * 1024 * 1024) {}

  push(chunk: Zijie): Buffer[] {
    this.buf = this.buf.length === 0 ? zhuanZiJieZu(chunk) : Buffer.concat([this.buf, zhuanZiJieZu(chunk)]);
    const out: Buffer[] = [];
    for (;;) {
      if (this.buf.length < 4) break;
      const changdu = this.buf.readUInt32BE(0);
      if (changdu > this.maxFrame) throw new Error(`frame too large: ${changdu}`);
      if (this.buf.length < 4 + changdu) break;
      out.push(this.buf.subarray(4, 4 + changdu));
      this.buf = this.buf.subarray(4 + changdu);
    }
    return out;
  }
}

export function frame(payload: Zijie): Buffer {
  const p = zhuanZiJieZu(payload);
  return Buffer.concat([u32be(p.length), p]);
}
