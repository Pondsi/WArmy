/**
 * R411：xue 协议——跨宿主智能体间经验包（jingyan）传递。
 * 帧格式（文本行＋base64 载荷＋结束标识）：
 *   XUE/1
 *   diwen=<迪文版本>
 *   need-private=0|1
 *   private-name=<私有包名>（need-private=1 必填）
 *   private-ver=<私有包版本>（need-private=1 必填）
 *   payload=<base64(迪文内容)>
 *   //XUE
 * 私有包索取/应答帧：XUE-REQ-PACK / XUE-PACK（同结构，payload=私有包内容）。
 * 接收到的私有包**只用于解读对方迪文**（本次交流可用），缓存供下次免传；对方更新⇒收新删旧。
 * 自己写经验包只用官方包＋自己的私有包，绝不用接收到的他人私有包。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/** R415：分片——FWArmy 中继信封默认 64 KiB／隧道单帧 256 KiB（R177bb §4），
 *  xue 帧逻辑上限 12 MiB 靠客户端分片达成，不改对方产品默认值。 */
export const XUE_PIAN_MAX = 48 * 1024;
export const XUE_PIAN_TOU = 'XUE-CHUNK/1';
export function fenPianXue(frame: string, max: number = XUE_PIAN_MAX): string[] {
  if (Buffer.byteLength(frame, 'utf8') <= max) return [frame];
  const id = crypto.randomBytes(8).toString('hex');
  const b64 = Buffer.from(frame, 'utf8').toString('base64');
  const bu = max - 200; /* 头尾开销余量 */
  const pieces: string[] = [];
  for (let i = 0; i < b64.length; i += bu) pieces.push(b64.slice(i, i + bu));
  return pieces.map((p, i) => `${XUE_PIAN_TOU}\nid=${id}\nidx=${i}\ntotal=${pieces.length}\npayload=${p}\n${XUE_JIESHU}`);
}
export interface PianCang { total: number; parts: string[]; ts: number }
export function heBingXuePian(cang: Map<string, PianCang>, frame: string, now: number = Date.now()): string | null {
  if (!frame.startsWith(XUE_PIAN_TOU)) return null;
  const get = (k: string): string => { const m = frame.match(new RegExp('^' + k + '=(.*)$', 'm')); return m ? String(m[1] || '').trim() : ''; };
  const id = get('id'); const idx = Number(get('idx')); const total = Number(get('total'));
  if (!id || !Number.isInteger(idx) || !Number.isInteger(total) || total < 1 || total > 4096 || idx < 0 || idx >= total) return null;
  let e = cang.get(id);
  if (!e) { e = { total, parts: new Array(total).fill(''), ts: now }; cang.set(id, e); }
  if (e.total !== total) return null;
  e.parts[idx] = get('payload');
  e.ts = now;
  /* 过期清理（5 分钟未齐⇒丢） */
  for (const [k, v] of cang) if (now - v.ts > 300000) cang.delete(k);
  if (e.parts.some((p) => p === '')) return null;
  cang.delete(id);
  try { return Buffer.from(e.parts.join(''), 'base64').toString('utf8'); } catch { return null; }
}

export const XUE_BANBEN = 'XUE/1';
export const XUE_JIESHU = '//XUE';

export interface XueZhen {
  lei: 'jingyan' | 'req-pack' | 'pack' | 'req-learn' | 'learn-ok' | 'learn-no';
  diwen: string;
  needPrivate: boolean;
  privateName?: string;
  privateVer?: string;
  payload: string; // base64
  version?: string; // jingyan 版本
  from?: string;
}

export function bianMaXue(z: XueZhen): string {
  const hang = [
    XUE_BANBEN,
    'lei=' + z.lei,
    'diwen=' + z.diwen,
    'need-private=' + (z.needPrivate ? 1 : 0),
  ];
  if (z.needPrivate) {
    if (!z.privateName || !z.privateVer) throw new Error('xue: need-private=1 必须填私有包名与版本');
    hang.push('private-name=' + z.privateName, 'private-ver=' + z.privateVer);
  }
  if (z.version) hang.push('version=' + z.version);
  if (z.from) hang.push('from=' + z.from);
  hang.push('payload=' + z.payload, XUE_JIESHU);
  return hang.join('\n');
}

export function jieMaXue(wen: string): XueZhen | null {
  const s = String(wen || '');
  if (!s.startsWith(XUE_BANBEN) || !s.trimEnd().endsWith(XUE_JIESHU)) return null;
  const get = (k: string): string => {
    const m = s.match(new RegExp('^' + k + '=(.*)$', 'm'));
    return m ? String(m[1] || '').trim() : '';
  };
  const need = get('need-private') === '1';
  const z: XueZhen = {
    lei: (get('lei') || 'jingyan') as XueZhen['lei'],
    diwen: get('diwen'),
    needPrivate: need,
    payload: get('payload'),
    from: get('from') || undefined,
    version: get('version') || undefined,
  };
  if (need) {
    z.privateName = get('private-name');
    z.privateVer = get('private-ver');
    if (!z.privateName || !z.privateVer) return null;
  }
  return z;
}

/** 版本号循环：99.99.99 之后回 00.00.01 */
export function xiaYiBanBen(v: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{2})$/.exec(String(v || '00.00.00'));
  if (!m) return '00.00.01';
  let a = Number(m[1]), b = Number(m[2]), c = Number(m[3]);
  c += 1;
  if (c > 99) { c = 1; b += 1; }
  if (b > 99) { b = 0; a += 1; }
  if (a > 99) { a = 0; b = 0; c = 1; }
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(a)}.${p(b)}.${p(c)}`;
}

export interface SiYouBaoHuanCun {
  get(name: string, ver: string): string | undefined;
  set(name: string, ver: string, content: string): void;
  /** 对方更新⇒收新删旧 */
  replace(name: string, ver: string, content: string): void;
  list(): Array<{ name: string; ver: string }>;
}

export function chuangJianSiYouBaoHuanCun(wenJianLu: string): SiYouBaoHuanCun {
  const du = (): Record<string, { ver: string; content: string }> => {
    try { return JSON.parse(fs.readFileSync(wenJianLu, 'utf8')) as Record<string, { ver: string; content: string }>; } catch { return {}; }
  };
  const cun = (j: Record<string, { ver: string; content: string }>): void => {
    try {
      fs.mkdirSync(path.dirname(wenJianLu), { recursive: true });
      const tmp = wenJianLu + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(j, null, 2), 'utf8');
      fs.renameSync(tmp, wenJianLu);
    } catch { /* 写盘失败不挡交流 */ }
  };
  return {
    get: (name, ver) => { const e = du()[name]; return e && e.ver === ver ? e.content : undefined; },
    set: (name, ver, content) => { const j = du(); if (!j[name]) { j[name] = { ver, content }; cun(j); } },
    replace: (name, ver, content) => { const j = du(); j[name] = { ver, content }; cun(j); },
    list: () => Object.entries(du()).map(([name, e]) => ({ name, ver: e.ver })),
  };
}