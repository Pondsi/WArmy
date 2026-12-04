/**
 * R338：Inochi2D `.inp` 载入前归一化（纯函数，无 Electron 依赖，可单测）。
 *
 * 为什么需要这一层（实测结论，不是猜）：
 *  · vendored 运行时 `inochi-avatar@1.0.1` 内的 inox2d 快照，对**只有 2 个轴点**的参数网格
 *    退化成常量：任何非零参数值都给「满位移」，0 才回到基准（探针实测 -1/-0.5/0.5/1 全同一画面）。
 *  · 同一份二进制在**3 个轴点**时插值完全正确（0→0、0.25→50、0.75→150、1→200 单位，线性）。
 *  · Inochi Creator 导出的模型里，眨眼/嘴型这类参数常常就是 2 点轴 ⇒ 直接用会「一动就满格」。
 *  ⇒ 载入前把 2 点轴**插一个中点**变成 3 点（值取两端平均），语义等价、画面恢复平滑。
 *
 * 另一条已实测的上游限制（本模块不处理，如实降级）：
 *  该快照的 OpenGL 渲染器只消费 `deform` 绑定，节点 `transform` 绑定不进画面。
 *
 * INP 容器（核对 inox2d/src/formats/inp.rs）：
 *   "TRNSRTS\0"(8) + BE u32 jsonLen + json
 *   + "TEX_SECT"(8) + BE u32 texCount + 每张 [BE u32 len + u8 encoding + bytes]
 *   + 可选 "EXT_SECT"(8) + BE u32 count + 每项 [BE u32 nameLen + name + BE u32 len + json]
 */

/** 输入上限：模型文件超过这个字节数直接拒绝（防内存炸） */
export const INP_ZUI_DA = 96 * 1024 * 1024;
const MO_REN = 'TRNSRTS\0';
const WEN_LI_DUAN = 'TEX_SECT';
const KUO_ZHAN_DUAN = 'EXT_SECT';

export type InpGuiYiHua =
  | { ok: true; bytes: Uint8Array; gaiDong: number; zhouDian: number; ming: string; yuanShi: boolean }
  | { ok: false; error: string };

function duBe32(b: Uint8Array, o: number): number {
  return ((b[o] ?? 0) * 0x1000000) + (((b[o + 1] ?? 0) << 16) | ((b[o + 2] ?? 0) << 8) | (b[o + 3] ?? 0));
}
function xieBe32(n: number): Uint8Array {
  const out = new Uint8Array(4);
  out[0] = (n >>> 24) & 0xFF; out[1] = (n >>> 16) & 0xFF; out[2] = (n >>> 8) & 0xFF; out[3] = n & 0xFF;
  return out;
}
function pin(jie: Uint8Array[]): Uint8Array {
  let n = 0;
  for (const x of jie) n += x.length;
  const out = new Uint8Array(n);
  let o = 0;
  for (const x of jie) { out.set(x, o); o += x.length; }
  return out;
}
function ziFu(b: Uint8Array, o: number, n: number): string {
  let s = '';
  for (let i = 0; i < n; i++) s += String.fromCharCode(b[o + i] ?? 0);
  return s;
}

/** 数值单元格取中点：deform 是「每顶点 [x,y]」的数组，transform/zSort 是单个数 */
function zhongDian(a: unknown, b: unknown): unknown {
  if (typeof a === 'number' && typeof b === 'number') return (a + b) / 2;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) {
    return a.map((x, i) => zhongDian(x, b[i]));
  }
  /* 形状不一致就退回 beg（宁可不动也不写坏数据） */
  return a;
}

/** 给矩阵插中点：rows/cols 与轴点数对齐时才动（方向不明时按维度匹配，两种朝向都兼容） */
function chaZhong(ju: unknown[], zhouShu: number): unknown[] | null {
  if (!Array.isArray(ju) || ju.length !== 2 || zhouShu !== 2) return null;
  const a = ju[0], b = ju[1];
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return null;
  const zhong: unknown[] = a.map((x, i) => zhongDian(x, b[i]));
  return [a, zhong, b];
}

/**
 * 归一化一份 .inp 字节。
 * 不做任何「猜测性修复」：只插 2 点轴的中点，其余字节原样保留（纹理工整不动）。
 */
export function guiYiHuaInp(buf: Uint8Array): InpGuiYiHua {
  try {
    if (!(buf instanceof Uint8Array) || buf.length < 24) return { ok: false, error: 'too-small' };
    if (buf.length > INP_ZUI_DA) return { ok: false, error: 'too-large' };
    if (ziFu(buf, 0, 8) !== MO_REN) return { ok: false, error: 'bad-magic' };
    const jsonLen = duBe32(buf, 8);
    if (jsonLen <= 0 || 12 + jsonLen + 12 > buf.length) return { ok: false, error: 'bad-json-len' };
    const jsonWen = new TextDecoder('utf-8').decode(buf.subarray(12, 12 + jsonLen));
    let payload: Record<string, unknown>;
    try { payload = JSON.parse(jsonWen) as Record<string, unknown>; } catch { return { ok: false, error: 'bad-json' }; }
    const wenLiOff = 12 + jsonLen;
    if (ziFu(buf, wenLiOff, 8) !== WEN_LI_DUAN) return { ok: false, error: 'no-tex-sect' };

    /* 纹理段与扩展段原样切出来（不重编码，保证字节一致） */
    const weiBa = buf.subarray(wenLiOff);

    const canLie = Array.isArray(payload.param) ? (payload.param as Array<Record<string, unknown>>) : [];
    let gaiDong = 0, zhouDian = 0;
    for (const can of canLie) {
      const zhou = can.axis_points;
      if (!Array.isArray(zhou) || zhou.length !== 2) continue;
      const zhouX = zhou[0], zhouY = zhou[1];
      if (!Array.isArray(zhouX) || !Array.isArray(zhouY)) continue;
      const xLen = zhouX.length, yLen = zhouY.length;
      if (xLen !== 2 && yLen !== 2) continue;
      const bang = Array.isArray(can.bindings) ? (can.bindings as Array<Record<string, unknown>>) : [];
      let chaXLe = false, chaYLe = false;
      for (const b of bang) {
        const zhi = b.values;
        if (!Array.isArray(zhi) || zhi.length === 0) continue;
        const hang0 = zhi[0];
        if (!Array.isArray(hang0)) continue;
        /* 朝向按维度匹配判定：外层长度对得上 X 轴就当外层是 X，否则试 Y；
           两边都对得上（方阵）时按外层=X 处理，两轴都插中点，结果对称安全。 */
        const waiShiX = zhi.length === xLen ? true : (zhi.length === yLen && hang0.length === xLen ? false : true);
        const waiLen = waiShiX ? xLen : yLen;
        const neiLen = waiShiX ? yLen : xLen;
        let xin = zhi as unknown[];
        let gai = false;
        const chaWai = chaZhong(xin, waiLen);
        if (chaWai) { xin = chaWai; gai = true; if (waiShiX) chaXLe = true; else chaYLe = true; }
        const chaNei: unknown[] = [];
        let youNei = false;
        for (const hang of xin) {
          const c = chaZhong(Array.isArray(hang) ? hang : [], neiLen);
          if (c) { chaNei.push(c); youNei = true; } else chaNei.push(hang);
        }
        if (youNei) { xin = chaNei; gai = true; if (waiShiX) chaYLe = true; else chaXLe = true; }
        if (!gai) continue;
        b.values = xin;
        /* isSet 与 values 同形状，一起插中点（新点视为已授权） */
        const she = b.isSet;
        if (Array.isArray(she)) {
          let s = she as unknown[];
          const sw = chaZhong(s, waiLen);
          if (sw) s = sw;
          s = s.map((hang) => {
            const c = chaZhong(Array.isArray(hang) ? hang : [], neiLen);
            return c ?? hang;
          });
          b.isSet = s;
        }
        gaiDong += 1;
      }
      if (chaXLe && xLen === 2) { zhou[0] = [zhouX[0], ((zhouX[0] as number) + (zhouX[1] as number)) / 2, zhouX[1]]; zhouDian += 1; }
      if (chaYLe && yLen === 2) { zhou[1] = [zhouY[0], ((zhouY[0] as number) + (zhouY[1] as number)) / 2, zhouY[1]]; zhouDian += 1; }
    }

    const meta = (payload.meta && typeof payload.meta === 'object') ? payload.meta as Record<string, unknown> : {};
    const ming = typeof meta.name === 'string' ? meta.name : '';
    if (gaiDong === 0) return { ok: true, bytes: buf, gaiDong: 0, zhouDian: 0, ming, yuanShi: true };

    const xinJson = new TextEncoder().encode(JSON.stringify(payload));
    const bytes = pin([
      new TextEncoder().encode(MO_REN), xieBe32(xinJson.length), xinJson, weiBa,
    ]);
    return { ok: true, bytes, gaiDong, zhouDian, ming, yuanShi: false };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message || e) };
  }
}

/** 只读容器头（不解 JSON）：给 IPC 做快速合法性预检 */
export function kanInpTou(buf: Uint8Array): { ok: boolean; jsonLen: number; wenLiShu: number } {
  if (!(buf instanceof Uint8Array) || buf.length < 24 || ziFu(buf, 0, 8) !== MO_REN) return { ok: false, jsonLen: 0, wenLiShu: 0 };
  const jsonLen = duBe32(buf, 8);
  const off = 12 + jsonLen;
  if (off + 12 > buf.length || ziFu(buf, off, 8) !== WEN_LI_DUAN) return { ok: false, jsonLen, wenLiShu: 0 };
  return { ok: true, jsonLen, wenLiShu: duBe32(buf, off + 8) };
}

export const INP_KUO_ZHAN = KUO_ZHAN_DUAN;
