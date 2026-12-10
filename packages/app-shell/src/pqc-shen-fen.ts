/**
 * pqc/1 客户端双栈密钥（经典栈保留，本模块为新增 PQC 栈；未接入握手/发版前不影响现网）。
 * Node 24 / OpenSSL 3.5 原生 ML-DSA-65 / ML-KEM-768；新字段一律 base64url(raw)。
 * 注意：ML-DSA 为 hedged 签名——同钥同消息两次签名字节不同，不得比较签名字节。
 */
import crypto from 'node:crypto';
import { promisify } from 'node:util';

const encapsulate = promisify(crypto.encapsulate);
const decapsulate = promisify(crypto.decapsulate);

export interface PqcShenFen {
  dsaPub: string; dsaPriv: string;
  kemPub: string; kemPriv: string;
}

export function shengChengPqcShenFen(): PqcShenFen {
  const dsa = crypto.generateKeyPairSync('ml-dsa-65');
  const kem = crypto.generateKeyPairSync('ml-kem-768');
  const dj = dsa.publicKey.export({ format: 'jwk' }) as { pub?: string };
  const dp = dsa.privateKey.export({ format: 'jwk' }) as { priv?: string };
  const kj = kem.publicKey.export({ format: 'jwk' }) as { pub?: string };
  const kp = kem.privateKey.export({ format: 'jwk' }) as { priv?: string };
  return { dsaPub: String(dj.pub || ''), dsaPriv: String(dp.priv || ''), kemPub: String(kj.pub || ''), kemPriv: String(kp.priv || '') };
}

export function pqcQianMing(dsaPriv: string, dsaPub: string, wen: string): string {
  const key = crypto.createPrivateKey({ key: { kty: 'AKP', alg: 'ML-DSA-65', pub: dsaPub, priv: dsaPriv }, format: 'jwk' });
  return crypto.sign(null, Buffer.from(wen, 'utf8'), key).toString('base64url');
}

export function pqcYanMing(dsaPub: string, wen: string, sig: string): boolean {
  try {
    const key = crypto.createPublicKey({ key: { kty: 'AKP', alg: 'ML-DSA-65', pub: dsaPub }, format: 'jwk' });
    return crypto.verify(null, Buffer.from(wen, 'utf8'), key, Buffer.from(String(sig || ''), 'base64url'));
  } catch { return false; }
}

export async function pqcFengZhuang(kemPub: string): Promise<{ ct: string; ss: string }> {
  const key = crypto.createPublicKey({ key: { kty: 'AKP', alg: 'ML-KEM-768', pub: kemPub }, format: 'jwk' });
  const r = await encapsulate(key);
  return { ct: Buffer.from(r.ciphertext).toString('base64url'), ss: Buffer.from(r.sharedKey).toString('base64url') };
}

export async function pqcJieFeng(kemPriv: string, kemPub: string, ct: string): Promise<string> {
  const key = crypto.createPrivateKey({ key: { kty: 'AKP', alg: 'ML-KEM-768', pub: kemPub, priv: kemPriv }, format: 'jwk' });
  const ss = await decapsulate(key, Buffer.from(String(ct || ''), 'base64url'));
  return Buffer.from(ss).toString('base64url');
}