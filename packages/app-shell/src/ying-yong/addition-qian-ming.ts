/**
 * R415：附加内容（会话提示）来源签名——客户端侧校验（FWArmy R177bb §1 契约逐字实现）。
 * 规范串 `fwarmy-add|v1|{msgId}|{by}|{sha256(addition)}`（sha256 为完整 64 位小写 hex）；
 * Ed25519；pub/sig 为**标准 base64**（raw32 / 64B），**不是 base64url**（对方既有实现）。
 * 主人裁决（R415）：用户无感——**不带徽标、不弹窗**；
 *   · meta 缺失（当前锚点 0.8.25 中继/本机直投）⇒ 静默接受（保证现版本不受影响）；
 *   · meta 存在且验签通过 ⇒ 接受；
 *   · meta 存在但验签失败/缺 msgId ⇒ **静默丢弃＋审计计数**（旧版无需兼容，新版必须可验）。
 */
import crypto from 'node:crypto';

const ED25519_SPKI = Buffer.from('302a300506032b6570032100', 'hex');

export interface AdditionMeta { by?: string; pub?: string; sig?: string }

/** R417：中继身份公钥形态判据（R177bd §1：raw32 Ed25519、标准 base64、44 字符；无 edPub 字段） */
export function yanZhengShenFenPub(pub: unknown): boolean {
  const s = String(pub || '');
  if (!/^[A-Za-z0-9+/]{43}=$/.test(s)) return false;
  try { return Buffer.from(s, 'base64').length === 32; } catch { return false; }
}

export function yanZhengAddition(addition: string, meta: AdditionMeta | null | undefined, msgId: string): 'ok' | 'bad' | 'unsigned' {
  if (!meta || !meta.by || !meta.pub || !meta.sig) return 'unsigned';
  if (!msgId) return 'bad';
  /* 契约＝标准 base64（R177bb §1）；base64url 变体拒收（Node 解码器宽容，须显式判） */
  if (/[-_]/.test(String(meta.pub)) || /[-_]/.test(String(meta.sig))) return 'bad';
  try {
    const raw = Buffer.from(String(meta.pub), 'base64');
    if (raw.length !== 32) return 'bad';
    const pub = crypto.createPublicKey({ key: Buffer.concat([ED25519_SPKI, raw]), format: 'der', type: 'spki' });
    const hex = crypto.createHash('sha256').update(String(addition), 'utf8').digest('hex');
    const canonical = `fwarmy-add|v1|${msgId}|${meta.by}|${hex}`;
    const sig = Buffer.from(String(meta.sig), 'base64');
    if (sig.length !== 64) return 'bad';
    return crypto.verify(null, Buffer.from(canonical, 'utf8'), pub, sig) ? 'ok' : 'bad';
  } catch {
    return 'bad';
  }
}

export interface AdditionChuLiJieGuo {
  additions: Array<string | null>;
  dropped: number;
  unsigned: number;
  bad: number;
  /** R416：meta 存在但尚未固定中继身份公钥（信任锚未建立）⇒验签仅防篡改/坏签，不防自签 */
  unpinned: number;
}

/** 已固定的中继身份（来自配对/指纹体系，**不是报文**）；R177bc §1 修法 2 的客户端侧 */
export interface ZhongJiShenFenMao { by?: string; pub?: string }

/** envelopes/additions/additionMeta 严格同序等长（FWArmy R337/R177bb 口径） */
export function chuLiAdditions(envelopes: string[], additionsRaw: unknown[], metas: unknown[], trusted?: ZhongJiShenFenMao | null, msgIds?: unknown[]): AdditionChuLiJieGuo {
  let dropped = 0; let unsigned = 0; let bad = 0; let unpinned = 0;
  const additions = envelopes.map((env, i) => {
    const raw = additionsRaw[i];
    if (raw === null || raw === undefined) return null;
    const text = String(raw);
    const meta = (metas[i] ?? null) as AdditionMeta | null;
    let msgId = '';
    /* R439：FWArmy 0.8.32 起 poll 下发第四个同序数组 msgIds（信封本身不能改）；优先用它，旧中继无此数组时再走信封字段容错。 */
    const msgIdFromServer = msgIds ? String(msgIds[i] ?? '') : '';
    try {
      const e = JSON.parse(env) as { msgId?: string; id?: string; mid?: string; messageId?: string };
      msgId = msgIdFromServer || String(e.msgId || e.id || e.mid || e.messageId || '');
    } catch { msgId = msgIdFromServer; }
    /* R419（对齐 FWArmy 0.8.29 分层验签）：签名者==已固定中继⇒只认固定那把（挡冒充自签）；
       签名者未知（其它上游中继）⇒回退报文自带 pub 验签＋unpinned 审计（否则会打断正当跨站提示） */
    if (meta && meta.pub && trusted && trusted.pub && trusted.by && meta.by === trusted.by) {
      if (meta.pub !== trusted.pub) { dropped++; bad++; return null; }
    } else if (meta && meta.pub) {
      unpinned++;
    }
    const r = yanZhengAddition(text, meta, msgId);
    if (r === 'bad') { dropped++; bad++; return null; }
    if (r === 'unsigned') unsigned++;
    return text;
  });
  return { additions, dropped, unsigned, bad, unpinned };
}