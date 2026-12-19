/** R310②：全窗口背景图。内置 5 张＋本地最近 5 张（复制到背景文件夹，LRU 淘汰最早）。
 *  主进程统一把背景层 insertCSS 到**每一个** BrowserWindow（主界面/聊天新窗/nm 查看器/其它独立窗），
 *  设置变更即时全窗生效；渲染层只负责设置页 UI 与 IPC。 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { dialog, nativeImage, type BrowserWindow } from 'electron';

export type BeiJingTuMoShi = 'cover' | 'tile' | 'stretch' | 'contain';
export interface BeiJingTuPeiZhi { src: string; opacity: number; mode: BeiJingTuMoShi; tileSize: number }
export interface BeiJingTuJiLu { name: string; ming: string; ts: number }

export const BJT_MO_REN: BeiJingTuPeiZhi = { src: '', opacity: 50, mode: 'cover', tileSize: 160 };
/** R353⑤→R376→R406→R412：滑块＝**感知强度目标 v**（0..1）。
 *  R412 换方法：不再猜 alpha 曲线／gamma 预补偿，而是**在像素级按 CIE L* 闭式反解**
 *  把目标感知强度烘进背景图（per-pixel pre-compensation），表面 tint 的影响一并反解进去，
 *  使「tint 叠在烘过的图上」的净感知对比恰等于 v。依据：CIE L* 感知均匀＋
 *  ACM TAP 3565972（感知优化图像混合）／peteroupc CIELAB alpha 平均口径。 */
export const bjtHuaRu = (v: number): number => {
  const n = Math.max(0, Math.min(100, Number(v) || 0));
  return n; // 滑块即感知目标百分比（L* 域反解保证感知均匀）
};
const s2l = (c: number): number => { const x = c / 255; return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
const l2s = (x: number): number => { const c = x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(c * 255))); };
const Yof = (r: number, g: number, b: number): number => 0.2126 * s2l(r) + 0.7152 * s2l(g) + 0.0722 * s2l(b);
const Lof = (Y: number): number => (Y <= 0.008856 ? 903.3 * Y : 116 * Math.pow(Y, 1 / 3) - 16);
const YofL = (L: number): number => (L <= 8 ? L / 903.3 : Math.pow((L + 16) / 116, 3));
/** 保留导出供旧断言/对照；新路径不再使用 */
export const srgbBianMa = (x: number): number => {
  const v = Math.max(0, Math.min(1, x));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
};
/** R412：L* 域工具导出供门禁断言（感知均匀口径） */
export const bjtLstar = { s2l, l2s, Yof, Lof, YofL };
/** R350③：预设＝首启候选池的 5 幕**动画场景**（金殿/天关/云桥/潮汐/花野），
 *  以 live iframe 渲染（真动图），不再用静态 PNG 预设。本地上传仍支持静态＋动图。 */
export const BJT_CHANG_JING: ReadonlyArray<{ n: number; ming: string }> = [
  { n: 3, ming: '金殿 · 神意' },
  { n: 5, ming: '天关 · 宏大' },
  { n: 7, ming: '云桥 · 勇敢' },
  { n: 8, ming: '潮汐 · 无畏' },
  { n: 10, ming: '花野 · 千千万万' },
];
export const shiChangJingSrc = (s: string): boolean => /^scene:(3|5|7|8|10)$/.test(String(s || ''));
const MO_SHI: BeiJingTuMoShi[] = ['cover', 'tile', 'stretch', 'contain'];
const ZUI_DA_BEN_DI = 20;
const ZUI_DA_ZI_JIE = 12 * 1024 * 1024;
/** 动图（gif/webp/apng）按**原字节**内联，单张上限 8 MiB（base64 后约 10.7 MiB 的 CSS 字符串） */
const DONG_TU_ZUI_DA_ZI_JIE = 8 * 1024 * 1024;
/** 允许的本地背景图扩展名（白名单；动图保留原格式，静态图转限宽 JPEG） */
const TU_KUO_ZHAN_MING = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.apng', '.bmp'] as const;

export interface BeiJingTuYiLai {
  /** R412：当前是否深色主题（烘图底色用） */
  /** R413：渲染层实测主题＋CSS 变量快照（主进程异步刷新后同步读） */
  duSe?: () => { dark: boolean; vars: Record<string, string> };
  /** R413：每次应用前刷新快照（读 html[data-theme] 与实测变量） */
  shuaSe?: () => Promise<void>;
  userData: string;
  /** 内置图目录（dist/renderer/assets/bg） */
  neiZhiMuLu: string;
  duSheZhi: () => Record<string, unknown>;
  xieSheZhi: (p: Record<string, unknown>) => void;
  suoYouChuangKou: () => BrowserWindow[];
  guangBo: (channel: string, data: unknown) => void;
}

export function chuangJianBeiJingTu(yiLai: BeiJingTuYiLai) {
  const muLu = path.join(yiLai.userData, 'backgrounds');

  const clampN = (v: number, a: number, b: number, mo: number) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(a, Math.min(b, Math.round(n))) : mo;
  };
  function peiOf(): BeiJingTuPeiZhi {
    const s = yiLai.duSheZhi() as { beiJingTu?: Partial<BeiJingTuPeiZhi> };
    const p = s?.beiJingTu || {};
    /* R351③：旧静态内置 builtin:1..5 已全面废弃（不兼容旧配置）；只认 scene:N 与 local:。 */
    const srcRaw = String(p.src || '');
    const src = shiChangJingSrc(srcRaw) || srcRaw.startsWith('local:') ? srcRaw : '';
    return {
      src,
      opacity: clampN(p.opacity ?? 50, 0, 100, 50),
      mode: MO_SHI.includes(p.mode as BeiJingTuMoShi) ? (p.mode as BeiJingTuMoShi) : 'cover',
      tileSize: clampN(p.tileSize ?? 160, 40, 480, 160),
    };
  }
  function jiLuOf(): BeiJingTuJiLu[] {
    const s = yiLai.duSheZhi() as { beiJingTuRecents?: BeiJingTuJiLu[] };
    return Array.isArray(s?.beiJingTuRecents) ? s.beiJingTuRecents.filter((x) => x && /^[A-Za-z0-9._-]+$/.test(String(x.name || ''))) : [];
  }
  function wenJianLu(src: string): string {
    if (src.startsWith('local:')) {
      const name = src.slice(6);
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return '';
      return path.join(muLu, name);
    }
    return '';
  }
  /** R377：PNG 兜底——nativeImage 解不开时按原字节 data URL（保留 alpha/动图），避免“选了 PNG 却显示无”。 */
  function rawPng(src: string): string {
    const lu = wenJianLu(src);
    if (!lu || !fs.existsSync(lu)) return '';
    try {
      const buf = fs.readFileSync(lu);
      if (!buf.length || buf.length > DONG_TU_ZUI_DA_ZI_JIE) return '';
      return 'data:image/png;base64,' + buf.toString('base64');
    } catch { return ''; }
  }
  /** 读图→限宽→JPEG dataUrl（缩略图/背景层共用；SVG 不支持故内置图为 PNG）。 */
  function tuPian(src: string, kuan: number): string {
    const lu = wenJianLu(src);
    if (!lu || !fs.existsSync(lu)) return '';
    try {
      let img = nativeImage.createFromPath(lu);
      if (img.isEmpty()) return path.extname(lu).toLowerCase() === '.png' ? rawPng(src) : '';
      if (img.getSize().width > kuan) img = img.resize({ width: kuan });
      return 'data:image/jpeg;base64,' + img.toJPEG(kuan > 400 ? 82 : 70).toString('base64');
    } catch { return path.extname(lu).toLowerCase() === '.png' ? rawPng(src) : ''; }
  }

  /**
   * 背景层用的 URL：
   *  · **动图**（gif / webp / apng）⇒ 保留**原字节**的 data URL，浏览器原生播放动画（转 JPEG 会只剩第一帧）；
   *  · 静态图 ⇒ 仍走限宽 JPEG（体积小）。
   */
  function beiJingCengUrl(src: string): string {
    const lu = wenJianLu(src);
    if (!lu || !fs.existsSync(lu)) return '';
    try {
      const ext = path.extname(lu).toLowerCase();
      const dong = ext === '.gif' || ext === '.webp' || ext === '.apng';
      if (dong) {
        const buf = fs.readFileSync(lu);
        if (!buf.length || buf.length > DONG_TU_ZUI_DA_ZI_JIE) return '';
        const mime = ext === '.gif' ? 'image/gif' : ext === '.webp' ? 'image/webp' : 'image/apng';
        return `data:${mime};base64,${buf.toString('base64')}`;
      }
      const jp = tuPian(src, 1920);
      return jp || (ext === '.png' ? rawPng(src) : '');
    } catch { return ''; }
  }

  /** R348①：图的平均亮度（Rec.709，0..255）。按 src 缓存（本地图名＝内容哈希、内置图固定），
   *  先缩到 32×32 再算——拖透明度滑块时每次都解码 1920px 大图会卡。读不到按中性偏亮兜底。 */
  const liangDuHuan = new Map<string, number>();
  function tuLiangDu(src: string): number {
    const yiYou = liangDuHuan.get(src);
    if (yiYou !== undefined) return yiYou;
    let v = 200;
    try {
      const lu = wenJianLu(src);
      if (lu && fs.existsSync(lu)) {
        let img = nativeImage.createFromPath(lu);
        if (!img.isEmpty()) {
          img = img.resize({ width: 32, height: 32, quality: 'good' });
          const buf = img.toBitmap(); /* BGRA */
          let sum = 0, n = 0;
          for (let i = 0; i + 3 < buf.length; i += 4) { sum += 0.2126 * buf[i + 2]! + 0.7152 * buf[i + 1]! + 0.0722 * buf[i]!; n += 1; }
          if (n > 0) v = sum / n;
        }
      }
    } catch { /* 解码失败按兜底值 */ }
    liangDuHuan.set(src, v);
    return v;
  }

  /** 一个表面族：选择器、tint 底色变量、该底色在浅/深主题的亮度、目标合成亮度、tint 上下限。
   *  目标亮度由对比度反推：浅色主题合成面 ≥216（正文 #191919 ≥12、压深后的次级字 #5f5f5f ≥4.5），
   *  深色主题 ≤52（正文 #e8e8e8 ≥10、次级字 #c2c2c2 ≥7）。 */
  interface BiaoMianZu { xuan: string; ji: string; liangJi: number; anJi: number; liangMu: number; anMu: number; xia: number; shang: number }

  /** 浮层（下拉面板/弹窗/右键菜单/提示泡/吐司）＝**真半透明＋背景霜化**，不再拿裁剪图冒充透明。 */
  const FU_CENG_XUAN = '.provXiaLaPan,.duiHuaKuangKa,.shouDongMoXingTan,.cjmb-dialog,.cjmb-card,.shangXiaWenCaiDan,.ctxTipQiPao,.startGuide,.startGuidePill,.gengDuoCaiDanMianBan,.yuYinCaiDan,.jinJiCaiDan,.jianYiToast,.w11ColorKa,.ddDesc';
  /** 表单控件（设置页大量 input/select/textarea 与自定义下拉按钮）也要带图，否则一块块纯白挡图。 */
  const ZI_DUAN_XUAN = 'input:where(:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="hidden"])),select,textarea:where(:not(#shuRu)),.provXiaLaBtn';
  const KA_XUAN = '.sheZhiKa,.lieBiaoKa,.hwKa,.shiLiKa,.dashKa,.provKa,.cpTiaoMu,.bz-xiaoXi,.bz-jhDetails,.peiZhiDaoHang,.jinengSaoMiaoKuai,.mianBanKuai,.chengYuanHang,.siKaoKuai,.zhongJianKa,.guoChengLie,.siKaoDuanKuai';

  /** R413（DeepSeek 专项诊断 B2/B3）：**所有混色收进主进程线性光域，输出不透明 JPEG**；
   *  渲染层只留 [不透明烘图, 底色]——不再叠 CSS tint/fade（color-mix 在编码域预乘，
   *  与线性烘图双重衰减是“50% 几乎看不见”的根因）。每像素：
   *   Y_t = L*→Y(L_base + v·(L_pix−L_base))；按通道保色相混到 Y_t；
   *   再向表面色做最小均匀混 g 以满足文字对比目标亮度（护读不护图）。
   *  base/表面色取**渲染层实测 CSS 变量**（duSe），主题取 html[data-theme]（非 OS）。 */
  const hongCache = new Map<string, string>();
  function jieSe(s: string): [number, number, number] {
    const t = String(s || '').trim();
    let m = /^#([0-9a-f]{6})$/i.exec(t);
    if (m) { const n = parseInt(m[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    m = /^#([0-9a-f]{3})$/i.exec(t);
    if (m) { const c = m[1]!; return [parseInt(c[0]! + c[0]!, 16), parseInt(c[1]! + c[1]!, 16), parseInt(c[2]! + c[2]!, 16)]; }
    m = /rgba?\(([^)]+)\)/i.exec(t);
    if (m) { const p = m[1]!.split(',').map((x) => Number(x.trim())); return [p[0] || 0, p[1] || 0, p[2] || 0]; }
    return [245, 245, 245];
  }
  function hongBeiJing(src: string, base: [number, number, number], surface: [number, number, number], v: number, muEnc: number | null): string {
    const key = [src, base.join(','), surface.join(','), v.toFixed(3), muEnc == null ? 'x' : muEnc].join('|');
    const hit = hongCache.get(key);
    if (hit) return hit;
    const lu = wenJianLu(src);
    let img = nativeImage.createFromPath(lu);
    if (img.isEmpty()) return '';
    if (img.getSize().width > 1600) img = img.resize({ width: 1600 });
    const size = img.getSize();
    const buf = Buffer.from(img.toBitmap());
    const Yb = Yof(base[0], base[1], base[2]);
    const Lb = Lof(Yb);
    const bl = [s2l(base[0]), s2l(base[1]), s2l(base[2])];
    const sl = [s2l(surface[0]), s2l(surface[1]), s2l(surface[2])];
    const Ys = Yof(surface[0], surface[1], surface[2]);
    const Ymu = muEnc == null ? null : Yof(muEnc, muEnc, muEnc);
    for (let i = 0; i + 3 < buf.length; i += 4) {
      const b = buf[i]!, g = buf[i + 1]!, r = buf[i + 2]!;
      const Yp = Yof(r, g, b);
      const Lp = Lof(Yp);
      const Yt = YofL(Lb + v * (Lp - Lb));
      const k = Math.abs(Yp - Yb) < 1e-6 ? 0 : (Yt - Yb) / (Yp - Yb);
      const pl = [s2l(r), s2l(g), s2l(b)];
      let ol = [bl[0]! + k * (pl[0]! - bl[0]!), bl[1]! + k * (pl[1]! - bl[1]!), bl[2]! + k * (pl[2]! - bl[2]!)];
      if (Ymu != null) {
        const Yo = 0.2126 * ol[0]! + 0.7152 * ol[1]! + 0.0722 * ol[2]!;
        let gg = 0;
        if (Ys > Yo && Yo < Ymu) gg = Math.min(1, (Ymu - Yo) / Math.max(1e-6, Ys - Yo));
        else if (Ys < Yo && Yo > Ymu) gg = Math.min(1, (Yo - Ymu) / Math.max(1e-6, Yo - Ys));
        if (gg > 0) ol = [ol[0]! + gg * (sl[0]! - ol[0]!), ol[1]! + gg * (sl[1]! - ol[1]!), ol[2]! + gg * (sl[2]! - ol[2]!)];
      }
      buf[i] = l2s(ol[2]!); buf[i + 1] = l2s(ol[1]!); buf[i + 2] = l2s(ol[0]!);
    }
    const url = 'data:image/jpeg;base64,' + nativeImage.createFromBitmap(buf, { width: size.width, height: size.height }).toJPEG(86).toString('base64');
    hongCache.set(key, url);
    if (hongCache.size > 32) { const k0 = hongCache.keys().next().value; if (k0) hongCache.delete(k0); }
    return url;
  }
  const shiDongTu = (src: string): boolean => /\.(gif|webp|apng)$/i.test(wenJianLu(src));

  function cssFor(url: string, cfg: BeiJingTuPeiZhi, kind: 'main' | 'nm' | 'other'): string {
    /* R346③：整窗一张图——每个表面自己携带「同一张图的对应切片」。
       做法：四层背景栈（自上而下）＝[表面色 tint] → [底色遮罩 fade=1-滑块] → [图] → [不透明底色]，
       全部 `background-attachment: fixed` ⇒ 定位区＝视口，Chromium 按元素在整窗的位置自动取图的对应块，
       卡片/输入框/第一列/第四列不再挡住图，而是「图在卡片上、文字在图上」，整窗看起来是一张连续背景。
       · 窗口合成恒不透明（最底层是不透明底色，主窗口从不 transparent）⇒ 不会透出桌面/其他窗口；
       · 滑块＝图强度：fade 层把图向底色混（0%＝纯色界面，100%＝图最清晰）。
       R348①：tint 不再写死，而是**按图的平均亮度反解**——先算「图经 fade 后的有效亮度」，
         再解出把该表面混到目标亮度所需的 tint%。浅图（内置 1/3/5）tint 落到 18~45%，图明显可见；
         深图自动升高 tint 保住正文对比，深色主题下深图 tint 很低、图最鲜艳。上下限兜住极端图。
       R348①：浮层改**真透明**——半透明表面色＋backdrop-filter 霜化，透出的是**背后真实界面**（模糊后），
         不再是「只融合裁剪图」的假透明；不支持 backdrop-filter 的环境退回不透明裁剪图栈（@supports）。
       R348①：悬停元信息（模型/时间/操作）＝霜面信息条＋两圈光晕描边（地图标注 text-halo 口径）。 */
    const V = Math.max(0, Math.min(1, cfg.opacity / 100));   /* 滑块＝感知目标 */
    const seZhi = (yiLai.duSe && yiLai.duSe()) || { dark: false, vars: {} as Record<string, string> };
    const dark = !!seZhi.dark;
    const varOf = (n: string, fb: string): [number, number, number] => jieSe(seZhi.vars[n] || fb);
    const base = kind === 'nm' ? varOf('panel-bg', dark ? '#252525' : '#ffffff') : varOf('chat-bg', dark ? '#1e1e1e' : '#f5f5f5');
    const changJing = shiChangJingSrc(cfg.src);
    const dong = !changJing && shiDongTu(cfg.src);
    const jingTai = !changJing && !dong;
    /* R413（DeepSeek B2/B4 落地）：**单张不透明烘图垫底（z=-1）＋所有表面透明**——
       不再每表面叠 tint/fade/图多层（color-mix 编码域预乘×线性烘图＝双重衰减根因；
       多层 fixed 各自 cover 几何错位根因）。混色全在主进程线性域一次完成，
       文字对比由烘图时向表面色的最小均匀混保证。 */
    const cardSurface = varOf('card-ji', dark ? '#2d2d2d' : '#ffffff');
    const genTu = jingTai ? hongBeiJing(cfg.src, base, cardSurface, V, dark ? 46 : 212) : (dong ? url : '');
    const diSe = kind === 'main' ? 'var(--chat-bg, #f5f5f5)'
      : kind === 'nm' ? 'var(--panel-bg, #ffffff)'
        : 'var(--chat-bg, var(--panel-bg, #ffffff))';
    const qianZhui = (xuan: string, shen: boolean): string => shen
      ? xuan.split(',').map((s) => `html[data-theme="dark"] ${s.trim()}`).join(',')
      : xuan;
    const touMing = 'background-color:transparent !important;background-image:none !important;';
    const BIAO_MIAN = '#ceLan,#lieBiaoLan,#biaoTiLan,.liaoTianHead,#mianBanLan,#wenBen,#yuLanLie,#meiTiLie,#gongJuLan,#wangYeGongJu,#wangYeTabLie,#wangYeUrlZu,#wangYeSouHang,#yuLanBiao,#kuaiLie,.shuRuQuZhu,.xiaoXi:not(.wo) .bubble,.ceLanTiaoMu,.lieBiaoTiaoMu,button.anNiuXiao,button.anNiuZhuYao,.qiYong,.provXiaLaBtn,.huiHuaTuBiao,.moXingChip';
    const HUA_BU = '#app,#appTi,#zhuLan,#liaoTianLan,#liaoTianBuJu,.xiaoXiJi,#xiaoXiJi,#kongTai,.pageBuJu,#pageTi,.peiZhiBuJu,.peiZhiNeiRong,#shiLiXiangQing,#zhengWen,#a2uiKuangHe,#kuaiNei';
    let guiZe = `html{${genTu ? `--bjt-tu:url("${genTu}");` : ''}--bjt-ka-tou-ming:1;}html:root{--muted:#525252 !important;--ink-dim:#4a4a4a !important;}html[data-theme="dark"]:root{--muted:#c8c8c8 !important;--ink-dim:#d0d0d0 !important;}`;
    /* R413（DeepSeek D）：深色下文字发黑兜底 */
    guiZe += `html{color-scheme:light dark;}html[data-theme="dark"]{color-scheme:dark;--text:#e8e8e8 !important;--fg:#e8e8e8 !important;--color-text:#e8e8e8 !important;--text-muted:#c8c8c8 !important;--color-muted:#c8c8c8 !important;}`
      + `html[data-theme="dark"] body,html[data-theme="dark"] .sheZhiKa,html[data-theme="dark"] .sheZhiSection,html[data-theme="dark"] .lieBiaoTiaoMu,html[data-theme="dark"] .mianBanKuai,html[data-theme="dark"] .provKa,html[data-theme="dark"] .dashKa,html[data-theme="dark"] .hwKa,html[data-theme="dark"] .shiLiKa{color:var(--ink,#e8e8e8);}`
      + `html[data-theme="dark"] [style*="color:#000"],html[data-theme="dark"] [style*="color: #000"],html[data-theme="dark"] [style*="color:black"],html[data-theme="dark"] [style*="color:#191919"],html[data-theme="dark"] [style*="color:#333"],html[data-theme="dark"] [style*="color:#1a1a1a"]{color:var(--ink,#e8e8e8) !important;}`
      + `html[data-theme="dark"] *{-webkit-text-fill-color:currentColor;}`;
    guiZe += `html,body,${HUA_BU},${KA_XUAN},${ZI_DUAN_XUAN},${BIAO_MIAN}{${touMing}}`;
    /* R421：按钮/输入/列表行/导航图标/模型卡内区 = **无背景色＋浮雕**（凸起常态、凹下按压/选中） */
    const FU_DIAO = '0 1px 2px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.30)';
    const FU_DIAO_SHEN = '0 1px 2px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.10)';
    const AO_XIA = 'inset 0 1px 3px rgba(0,0,0,.28), inset 0 -1px 0 rgba(255,255,255,.12)';
    const BIAN = '1px solid color-mix(in srgb, var(--line, #888) 55%, transparent)';
    guiZe += `input[type="range"],input[type="checkbox"],input[type="radio"]{background-color:transparent !important;background-image:none !important;}`
      + `button:not([style*="background"]):not(.anNiuZhuYao):not(.zanCaiBtn):not(.x){background-color:transparent !important;background-image:none !important;box-shadow:${FU_DIAO} !important;border:${BIAN} !important;}`
      + `button:not([style*="background"]):not(.anNiuZhuYao):not(.zanCaiBtn):not(.x):active{box-shadow:${AO_XIA} !important;}`
      + `html[data-theme="dark"] button:not([style*="background"]):not(.anNiuZhuYao):not(.zanCaiBtn):not(.x){box-shadow:${FU_DIAO_SHEN} !important;}`
      + `input:not([type]),input[type="text"],input[type="search"],input[type="password"],input[type="number"],input[type="url"],input[type="email"],textarea:not(#shuRu),select{background-color:transparent !important;background-image:none !important;box-shadow:${AO_XIA} !important;border:${BIAN} !important;}`
      + `.lieBiaoTiaoMu,.ceLanTiaoMu,.moXingGuanLiKa,.moXingGuanLi,.moXingHang,.siKaoKuai,.mianBanKuai,.jinengSaoMiaoKuai,.mgrKa,.mgrKa[open],.mgrKa summary,.mgrTi,.mgrZhe,.mgrTi .mgrZhe>summary,.mgrChain li,.mgrMoXingJi,.mgrLb,.mgrAddRow,.ctgHang,.ctgHangHead,.dashXiangQing,.pfMuLuNei,.huiZhang.off{background-color:transparent !important;background-image:none !important;}`
      + `.lieBiaoTiaoMu:hover{background-color:transparent !important;box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent, #A87654) 28%, transparent) !important;}`
      + `.lieBiaoTiaoMu.jiHuo{background-color:transparent !important;box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent, #A87654) 45%, transparent) !important;}`
      + `.ceLanTiaoMu.jiHuo{background-color:transparent !important;box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent, #A87654) 45%, transparent) !important;border-radius:8px;}`
      + `.moXingChip,.moXingNengLi,.capJianTou{box-shadow:${FU_DIAO} !important;border:${BIAN} !important;border-radius:8px;}`
      + `html[data-theme="dark"] .moXingChip,html[data-theme="dark"] .moXingNengLi{box-shadow:${FU_DIAO_SHEN} !important;}`;
    /* 自己的气泡保持主题色身份（不透明主题色，白字对比≥4.5） */
    guiZe += `.xiaoXi.wo .bubble{background-color:var(--me-bubble, #A87654) !important;background-image:none !important;}`;
    if (kind === 'main') {
      guiZe += `.lieBiaoTiaoMu:hover{background-color:transparent !important;box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent, #A87654) 28%, transparent) !important;}`
        + `.lieBiaoTiaoMu.jiHuo{background-color:transparent !important;box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--accent, #A87654) 45%, transparent) !important;}`;
    }
    /** 真半透明浮层：表面色带 alpha＋霜化背后真实界面；深浅主题各给一个安全比例。 */
    const boLi = (shen: boolean): string => {
      const pct = shen ? 72 : 58;
      const xuan = qianZhui(FU_CENG_XUAN, shen);
      return `${xuan}{background-color:color-mix(in srgb, var(--card-ji, #ffffff) ${pct}%, transparent) !important;`
        + `background-image:none !important;backdrop-filter:blur(22px) saturate(1.4);-webkit-backdrop-filter:blur(22px) saturate(1.4);}`;
    };
    guiZe += boLi(false) + boLi(true);
    guiZe += `@supports not ((backdrop-filter:blur(2px)) or (-webkit-backdrop-filter:blur(2px))){`
      + `${FU_CENG_XUAN}{background-color:var(--card-ji, #ffffff) !important;background-image:none !important;}`
      + `html[data-theme="dark"] ${FU_CENG_XUAN.split(',').join(',html[data-theme="dark"] ')}{background-color:var(--card-ji, #2d2d2d) !important;background-image:none !important;}}`;
    if (kind === 'main') {
      /* 弹窗里的表单控件跟浮层一起走半透明（否则玻璃窗里嵌一块实心白输入框）。 */
      const fuZiDuan = '.duiHuaKuangKa input,.duiHuaKuangKa select,.duiHuaKuangKa textarea,.shouDongMoXingTan input,.shouDongMoXingTan select,.shouDongMoXingTan textarea,.w11ColorKa input';
      guiZe += `${fuZiDuan}{background-color:color-mix(in srgb, var(--input-bg, #ffffff) 56%, transparent) !important;background-image:none !important;}`
        + `${qianZhui(fuZiDuan, true)}{background-color:color-mix(in srgb, var(--input-bg, #333333) 62%, transparent) !important;background-image:none !important;}`;
      /** R348①：悬停小字＝霜面信息条＋两圈光晕描边。
       *  光晕口径取自地图标注（Mapbox text-halo、data.europa.eu 数据可视化指南「Text halos」）：
       *  描边色与字色相反、宽度随字号走。这里用 12 向 1.2px 实色＋12 向 2.2px 70% 外圈采样近似「膨胀描边」，
       *  比原来八向 1px 厚一倍，10px 小字压在照片上也读得清；信息条再垫一层 72% 底色兜住极端图。 */
      const yun = (se: string): string => {
        const quan: string[] = [];
        for (let i = 0; i < 12; i++) { const j = (Math.PI * 2 * i) / 12; quan.push(`${(Math.cos(j) * 1.2).toFixed(2)}px ${(Math.sin(j) * 1.2).toFixed(2)}px 0 ${se}`); }
        for (let i = 0; i < 12; i++) { const j = (Math.PI * 2 * i) / 12 + Math.PI / 12; quan.push(`${(Math.cos(j) * 2.2).toFixed(2)}px ${(Math.sin(j) * 2.2).toFixed(2)}px 0 color-mix(in srgb, ${se} 70%, transparent)`); }
        return quan.join(',');
      };
      guiZe += `.xiaoXiMoXing,.xiaoXiJiaoHang{background-color:color-mix(in srgb, ${diSe} 72%, transparent) !important;background-image:none !important;border-radius:6px;padding:1px 5px;}`
        + `.xiaoXiMoXing,.xiaoXiJiaoHang,.xiaoXiShiJian,.xiaoXiCiYuan,.xiaoXiFuZhi,.xiaoXiMoXing .moXingWen{text-shadow:${yun(diSe)} !important;}`
        + `.xiaoXiJiao button,.xiaoXiJiaoHang button,.zanCaiJi button{filter:drop-shadow(0 0 1px ${diSe}) drop-shadow(0 0 2px ${diSe});}`;
    }
    return guiZe;
  }

  /** R413：单张不透明烘图垫底 div（z=-1、指针穿透、单一 cover 几何）——所有表面透明后透出的就是它 */
  function genTuKuangJs(url: string, op: number, mode: string, tileSize: number): string {
    const size = mode === 'cover' ? 'cover' : mode === 'contain' ? 'contain' : mode === 'stretch' ? '100% 100%' : tileSize + 'px auto';
    const pos = mode === 'tile' ? '0 0' : 'center center';
    const rep = mode === 'tile' ? 'repeat' : 'no-repeat';
    return `(function(){var id='bjtGenTu';var old=document.getElementById(id);var url=${JSON.stringify(url)};`
      + `if(!url){if(old)old.remove();return;}`
      + `var d=old||document.createElement('div');d.id=id;d.setAttribute('aria-hidden','true');`
      + `d.style.cssText='position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none;opacity:'+${op.toFixed(2)}+';background-image:url("'+url+'");background-size:${size};background-position:${pos};background-repeat:${rep};';`
      + `if(!old)document.documentElement.appendChild(d);})();`;
  }
  const chaCao = new Map<BrowserWindow, string>();
  /** R350③：动画场景＝独立 iframe（隔离 engine 的键盘监听/rAF），z=-1 垫在所有内容下、指针穿透。 */
  function changJingKuangJs(src: string, op: number): string {
    return `(function(){var id='bjtChangJingKuang';var old=document.getElementById(id);var src=${JSON.stringify(src)};`
      + `if(!src){if(old)old.remove();return;}`
      + `var f=old||document.createElement('iframe');f.id=id;f.setAttribute('aria-hidden','true');f.setAttribute('tabindex','-1');`
      + `f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:-1;pointer-events:none;opacity:'+${op.toFixed(2)}+';';`
      + `if(f.getAttribute('data-src')!==src){f.setAttribute('data-src',src);f.src=src;}`
      + `if(!old)document.documentElement.appendChild(f);})();`;
  }
  async function yingYong(win: BrowserWindow): Promise<void> {
    try {
      if (!win || win.isDestroyed()) return;
      if (yiLai.shuaSe) { try { await yiLai.shuaSe(); } catch { /* 快照失败用旧值 */ } }
      const cfg = peiOf();
      const V = Math.max(0, Math.min(1, cfg.opacity / 100));
      const u = win.webContents.getURL();
      /* R376：拟态相关窗口排除**前置**——旧版场景 iframe 注入在排除检查之前，
         导致化形后全屏透明覆盖窗被注入背景动画（整屏出现背景图）。现先排除并清除已注入 iframe。 */
      const shiMimic = /(^|\/)(mimic\.html|mimic-menu\.html|desktop-anim\.html)([?#]|$)/.test(u);
      const changJing = shiChangJingSrc(cfg.src);
      const url = cfg.src && !changJing ? beiJingCengUrl(cfg.src) : '';
      const old = chaCao.get(win);
      if (old) { chaCao.delete(win); try { void win.webContents.removeInsertedCSS(old).catch(() => {}); } catch { /* noop */ } }
      if (shiMimic) { try { void win.webContents.executeJavaScript(changJingKuangJs('', 0)).catch(() => {}); void win.webContents.executeJavaScript(genTuKuangJs('', 1, 'cover', 160)).catch(() => {}); } catch { /* noop */ } return; }
      const sceneSrc = changJing
        ? pathToFileURL(path.join(yiLai.neiZhiMuLu, '..', '..', 'firstrun-scenes', 'index.html')).href + '?scenes=' + cfg.src.slice(6)
        : '';
      /* R376：场景 iframe 强度＝滑块（编码域 opacity，动图/场景口径）；静态烘图恒不透明（强度已烘进像素）。 */
      try { void win.webContents.executeJavaScript(changJingKuangJs(sceneSrc, changJing ? V : 1)).catch(() => {}); } catch { /* noop */ }
      if (!url && !changJing) { try { void win.webContents.executeJavaScript(genTuKuangJs('', 1, 'cover', 160)).catch(() => {}); } catch { /* noop */ } return; }
      const kind = /nm-viewer\.html/.test(u) ? 'nm' : /index\.html/.test(u) ? 'main' : 'other';
      /* R413：垫底烘图 div（静态）／原图 div（动图，opacity=V） */
      try {
        const se = (yiLai.duSe && yiLai.duSe()) || { dark: false, vars: {} as Record<string, string> };
        const jse = (s: string): [number, number, number] => {
          const m = /^#([0-9a-f]{6})$/i.exec(String(s || '').trim());
          if (m) { const n = parseInt(m[1]!, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
          const r = /rgba?\(([^)]+)\)/i.exec(String(s || ''));
          if (r) { const p = r[1]!.split(',').map(Number); return [p[0] || 0, p[1] || 0, p[2] || 0]; }
          return se.dark ? [30, 30, 30] : [245, 245, 245];
        };
        const bse = jse(se.vars[kind === 'nm' ? 'panel-bg' : 'chat-bg'] || (se.dark ? '#1e1e1e' : '#f5f5f5'));
        const kse = jse(se.vars['card-ji'] || (se.dark ? '#2d2d2d' : '#ffffff'));
        const gt = !changJing && !shiDongTu(cfg.src) ? hongBeiJing(cfg.src, bse, kse, V, se.dark ? 46 : 212) : url;
        void win.webContents.executeJavaScript(genTuKuangJs(gt, changJing ? 0 : (shiDongTu(cfg.src) ? V : 1), cfg.mode, cfg.tileSize)).catch(() => {});
      } catch { /* noop */ }
      void win.webContents.insertCSS(cssFor(url, cfg, kind)).then((k) => { if (!win.isDestroyed()) chaCao.set(win, k); }).catch(() => {});
    } catch { /* 背景失败不影响窗口 */ }
  }
  async function yingYongQuanBu(): Promise<void> { for (const w of yiLai.suoYouChuangKou()) await yingYong(w); }
  /** 任何新建窗口（含 nm/独立会话/其它）每次加载完都挂背景层。
   *  注意：browser-window-created 时窗口可能尚未开始加载（isLoading=false 且 URL 空），
   *  立即 insertCSS 会打在将被替换的初始帧上 → 必须等 did-finish-load。 */
  function guaChuangKou(win: BrowserWindow): void {
    try {
      const f = () => yingYong(win);
      win.webContents.on('did-finish-load', f);
      if (!win.webContents.isLoading() && win.webContents.getURL()) f();
      win.on('closed', () => { chaCao.delete(win); });
    } catch { /* noop */ }
  }

  function suoLue() {
    const removed = shanChuScenes();
    return {
      ok: true as const,
      cfg: peiOf(),
      /* R350③：预设只余首启池 5 幕动画场景；R377：用户删过的内置场景持久移除（不随更新重新添加）。 */
      scenes: BJT_CHANG_JING.filter((s) => !removed.includes(s.n)).map((s) => ({ id: 'scene:' + s.n, n: s.n, ming: s.ming })),
      recents: jiLuOf().map((r) => ({ id: 'local:' + r.name, ming: r.ming, thumb: tuPian('local:' + r.name, 240) })),
    };
  }
  /** R377：已删除的内置场景编号（持久于 settings，更新不复活）。 */
  function shanChuScenes(): number[] {
    const s = yiLai.duSheZhi() as { beiJingTuRemovedScenes?: unknown };
    return Array.isArray(s?.beiJingTuRemovedScenes) ? (s.beiJingTuRemovedScenes as unknown[]).map(Number).filter((n) => Number.isFinite(n)) : [];
  }
  /** R377：右击删除背景（本地图删文件＋记录；内置场景记入持久移除列表）；当前选中被删则回落到无背景。 */
  function shanChu(src: string): { ok: boolean; cfg?: BeiJingTuPeiZhi; error?: string } {
    const s = String(src || '');
    const cur = peiOf();
    const next = cur.src === s ? { ...cur, src: '' } : cur;
    if (s.startsWith('local:')) {
      const name = s.slice(6);
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return { ok: false, error: 'bad-src' };
      const recents = jiLuOf().filter((r) => r.name !== name);
      try { fs.rmSync(path.join(muLu, name), { force: true }); } catch { /* 删不掉不挡 */ }
      yiLai.xieSheZhi({ beiJingTu: next, beiJingTuRecents: recents });
    } else {
      const m = /^scene:(\d+)$/.exec(s);
      if (!m) return { ok: false, error: 'bad-src' };
      const n = Number(m[1]);
      const rem = shanChuScenes();
      if (!rem.includes(n)) rem.push(n);
      yiLai.xieSheZhi({ beiJingTu: next, beiJingTuRemovedScenes: rem });
    }
    yingYongQuanBu();
    try { yiLai.guangBo('warmy:beiJingTuBian', { cfg: next }); } catch { /* noop */ }
    return { ok: true, cfg: next };
  }
  function cun(cfg: BeiJingTuPeiZhi, recents?: BeiJingTuJiLu[]): void {
    yiLai.xieSheZhi(recents ? { beiJingTu: cfg, beiJingTuRecents: recents } : { beiJingTu: cfg });
    yingYongQuanBu();
    try { yiLai.guangBo('warmy:beiJingTuBian', { cfg }); } catch { /* noop */ }
  }
  function she(p: Partial<BeiJingTuPeiZhi>): { ok: boolean; cfg?: BeiJingTuPeiZhi; error?: string } {
    const cur = peiOf();
    /* 只覆盖真正传了的字段（显式 undefined 不算传，避免抹掉现有 src） */
    if (p.mode !== undefined && !MO_SHI.includes(p.mode)) return { ok: false, error: 'bad-mode' };
    const next: BeiJingTuPeiZhi = {
      src: p.src !== undefined ? String(p.src || '') : cur.src,
      opacity: clampN(p.opacity ?? cur.opacity, 0, 100, cur.opacity),
      mode: p.mode !== undefined ? p.mode : cur.mode,
      tileSize: clampN(p.tileSize ?? cur.tileSize, 40, 480, cur.tileSize),
    };
    if (next.src && !wenJianLu(next.src) && !shiChangJingSrc(next.src)) return { ok: false, error: 'bad-src' };
    if (next.src.startsWith('local:') && !jiLuOf().some((r) => 'local:' + r.name === next.src)) return { ok: false, error: 'not-in-recents' };
    if (next.src && !shiChangJingSrc(next.src) && !fs.existsSync(wenJianLu(next.src))) return { ok: false, error: 'missing-file' };
    cun(next);
    return { ok: true, cfg: next };
  }
  /** 选本地图：复制到 backgrounds/（内容哈希命名去重），LRU 保留最近 5 张，第 6 张淘汰最早文件。 */
  async function xuanBenDi(): Promise<{ ok: boolean; cancelled?: boolean; error?: string; cfg?: BeiJingTuPeiZhi }> {
    try {
      const r = await dialog.showOpenDialog({
        title: '选择背景图片（支持 GIF / WebP / APNG 动图）',
        properties: ['openFile'],
        filters: [{ name: '图片（含动图）', extensions: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif', 'apng'] }],
      });
      if (r.canceled || !r.filePaths.length) return { ok: false, cancelled: true };
      return jiaBenDi(r.filePaths[0]!);
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }
  /** 复制＋LRU 的核心逻辑（选择弹窗与测试通道共用）。 */
  function jiaBenDi(lu: string): { ok: boolean; error?: string; cfg?: BeiJingTuPeiZhi } {
    try {
      const buf = fs.readFileSync(lu);
      if (!buf.length || buf.length > ZUI_DA_ZI_JIE) return { ok: false, error: 'file-too-large' };
      const extRaw = path.extname(lu).toLowerCase();
      if (!(TU_KUO_ZHAN_MING as readonly string[]).includes(extRaw)) return { ok: false, error: 'unsupported-image-type' };
      const ext = extRaw;
      const name = crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16) + ext;
      fs.mkdirSync(muLu, { recursive: true });
      const muBiao = path.join(muLu, name);
      if (!fs.existsSync(muBiao)) fs.writeFileSync(muBiao, buf);
      let recents = jiLuOf().filter((x) => x.name !== name);
      recents.unshift({ name, ming: path.basename(lu), ts: Date.now() });
      while (recents.length > ZUI_DA_BEN_DI) {
        const tao = recents.pop()!;
        try { fs.rmSync(path.join(muLu, tao.name), { force: true }); } catch { /* 删不掉也不挡 */ }
      }
      const cfg = { ...peiOf(), src: 'local:' + name };
      cun(cfg, recents);
      return { ok: true, cfg };
    } catch (e) {
      return { ok: false, error: String((e as Error)?.message || e) };
    }
  }

  return { du: suoLue, she, xuanBenDi, jiaBenDi, shanChu, guaChuangKou, yingYongQuanBu, cssCeShi: (cfg: BeiJingTuPeiZhi, kind: 'main' | 'nm' | 'other') => cssFor('', cfg, kind) };
}