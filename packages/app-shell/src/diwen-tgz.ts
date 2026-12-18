/**
 * diwen-tgz —— 纯 JS 解 .tgz（gunzip + tar 解析），零原生零外部依赖。
 * 用于迪文双源（GitHub/Gitee）更新：下载官方 tgz 后本地解压，**不需要系统 npm**。
 * 安全：路径 sanitize（禁 ..／绝对路径／盘符），只写普通文件与目录，跳过符号链接/设备；
 * 支持 ustar prefix 与 pax('x') 长路径覆盖；校验解压字节数与 header size 一致。
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';

function octal(buf: Buffer, off: number, len: number): number {
  const s = buf.toString('ascii', off, off + len).replace(/\0/g, '').trim();
  if (!s) return 0;
  // GNU base-256 编码（高位 bit 置位）
  if (buf[off]! & 0x80) {
    let v = 0;
    for (let i = off + 1; i < off + len; i++) v = v * 256 + buf[i]!;
    return v;
  }
  return parseInt(s, 8) || 0;
}
function cstr(buf: Buffer, off: number, len: number): string {
  const raw = buf.toString('utf8', off, off + len);
  const z = raw.indexOf('\0');
  return (z >= 0 ? raw.slice(0, z) : raw).trim();
}
/** 路径安全：拒绝 ..、绝对路径、盘符、反斜杠逃逸 */
function anQuanLuJing(p: string): string | null {
  const s = String(p || '').replace(/\\/g, '/');
  if (!s || s.startsWith('/') || /^[A-Za-z]:/.test(s)) return null;
  const parts = s.split('/').filter((x) => x && x !== '.');
  if (parts.some((x) => x === '..')) return null;
  return parts.join('/');
}
/** 解 tgz 到 destDir；stripPrefix 去掉顶层目录（如 package/）。返回写入文件数。 */
export function jieTgz(tgz: Buffer, destDir: string, stripPrefix = ''): number {
  const tar = zlib.gunzipSync(tgz);
  let off = 0;
  let n = 0;
  let paxPath = '';
  fs.mkdirSync(destDir, { recursive: true });
  while (off + 512 <= tar.length) {
    const h = tar.subarray(off, off + 512);
    // 全零块＝结束
    if (h.every((b) => b === 0)) break;
    const name = cstr(h, 0, 100);
    const size = octal(h, 124, 12);
    const type = String.fromCharCode(h[156] || 48);
    const prefix = cstr(h, 345, 155);
    off += 512;
    const data = tar.subarray(off, off + size);
    off += Math.ceil(size / 512) * 512;
    if (type === 'x' || type === 'g') {
      // pax 扩展头：取 path= 记录覆盖下一条名字
      const txt = data.toString('utf8');
      const m = txt.match(/\d+ path=([^\n]+)\n/);
      if (m) paxPath = m[1]!;
      continue;
    }
    let full = (paxPath || (prefix ? prefix + '/' + name : name));
    paxPath = '';
    if (stripPrefix && full.startsWith(stripPrefix)) full = full.slice(stripPrefix.length);
    const rel = anQuanLuJing(full);
    if (!rel) continue;
    const target = path.join(destDir, rel);
    if (type === '5') { fs.mkdirSync(target, { recursive: true }); continue; }
    if (type !== '0' && type !== '\0' && type !== '7') continue; // 跳过链接/设备等
    if (data.length !== size) throw new Error('tgz-truncated:' + rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, data);
    n++;
  }
  return n;
}
/** sha256 hex */
export function sha256Hex(buf: Buffer): string {
  return createHash('sha256').update(buf).digest('hex');
}