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
/** R353⑤→R376→R406：滑块→**感知强度**映射（0→纯色界面，100→图最清晰）。
 *  R406：旧实现把滑块直接当 alpha 用，而浏览器合成在 sRGB 编码域进行（gamma 不正确合成）⇒
 *  感知强度≈alpha^2.2（50% 看起来只有 ~15%），与用户实测一致。现分两步：
 *   · 滑块→感知强度 V（CIE L* 均匀，感知亮度近似对数/幂律；50%⇒0.54、30%⇒0.34）；
 *   · V→合成权重 w＝sRGB 逆传递预补偿（w=V^(1/2.4)），使最终线性可见度≈V。 */
export const bjtHuaRu = (v: number): number => {
  const n = Math.max(0, Math.min(100, Number(v) || 0));
  return 100 * Math.pow(n / 100, 0.9);
};
/** sRGB 传递函数（线性→编码）；用于把目标线性可见度换算成编码域合成权重 */
export const srgbBianMa = (x: number): number => {
  const v = Math.max(0, Math.min(1, x));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
};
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
  const FU_CENG_XUAN = '.provXiaLaPan,.duiHuaKuangKa,.shouDongMoXingTan,.cjmb-dialog,.cjmb-card,.shangXiaWenCaiDan,.ctxTipQiPao,.startGuide,.startGuidePill,.gengDuoCaiDanMianBan,.yuYinCaiDan,.jinJiCaiDan,.jianYiToast,.w11ColorKa';
  /** 表单控件（设置页大量 input/select/textarea 与自定义下拉按钮）也要带图，否则一块块纯白挡图。 */
  const ZI_DUAN_XUAN = 'input:where(:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="hidden"])),select,textarea:where(:not(#shuRu)),.provXiaLaBtn';
  const KA_XUAN = '.sheZhiKa,.lieBiaoKa,.hwKa,.shiLiKa,.dashKa,.provKa,.cpTiaoMu,.bz-xiaoXi,.bz-jhDetails,.peiZhiDaoHang,.jinengSaoMiaoKuai,.mianBanKuai,.chengYuanHang,.siKaoKuai,.zhongJianKa,.guoChengLie,.siKaoDuanKuai';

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
    const V = bjtHuaRu(cfg.opacity) / 100;          /* 感知强度 0..1 */
    const w = srgbBianMa(V);                      /* 编码域合成权重（gamma 预补偿） */
    const fadePct = Math.round((1 - w) * 100);    /* 画布（无表面色）用的 fade */
    const changJing = shiChangJingSrc(cfg.src);
    const imgSize = cfg.mode === 'cover' ? 'cover'
      : cfg.mode === 'contain' ? 'contain'
        : cfg.mode === 'stretch' ? '100% 100%'
          : `${cfg.tileSize}px auto`;
    const imgPos = cfg.mode === 'tile' ? '0 0' : 'center center';
    const imgRep = cfg.mode === 'tile' ? 'repeat' : 'no-repeat';
    const diSe = kind === 'main' ? 'var(--chat-bg, #f5f5f5)'
      : kind === 'nm' ? 'var(--panel-bg, #ffffff)'
        : 'var(--chat-bg, var(--panel-bg, #ffffff))';
    const ping = (se: string) => `linear-gradient(${se},${se})`;
    /** 背景栈：tintPct=0 表示画布（无表面色层）；fade 为该表面 fade 百分比 */
    const zhan = (tintPct: number, tintBase: string, fade = fadePct): string => {
      const tu: string[] = []; const fu: string[] = []; const chi: string[] = []; const wei: string[] = []; const chong: string[] = [];
      const tui = (tuXiang: string, fuX: string, chiX: string, weiX: string, chongX: string) => { tu.push(tuXiang); fu.push(fuX); chi.push(chiX); wei.push(weiX); chong.push(chongX); };
      if (tintPct > 0) tui(ping(`color-mix(in srgb, ${tintBase} ${tintPct}%, transparent)`), 'fixed', 'auto', '0 0', 'repeat');
      tui(ping(`color-mix(in srgb-linear, ${diSe} ${fade}%, transparent)`), 'fixed', 'auto', '0 0', 'repeat');
      /* R350③：动画场景模式下表面**不带图也不带不透明底**—— live iframe 在 z=-1 真动画，
         表面只留 tint/fade 半透明层保证文字对比；静态图模式仍走四层栈。 */
      if (!changJing) {
        tui('var(--bjt-tu)', 'fixed', imgSize, imgPos, imgRep);
        tui(ping(diSe), 'fixed', 'auto', '0 0', 'repeat');
      }
      return `background-color:transparent !important;background-image:${tu.join(',')} !important;background-attachment:${fu.join(',')} !important;background-size:${chi.join(',')} !important;background-position:${wei.join(',')} !important;background-repeat:${chong.join(',')} !important;`;
    };
    /* 底色亮度取 app.css / nm-viewer.css 的 token 实测值（浅/深各一份）。 */
    const diSeLiang = kind === 'nm' ? 245 : 237;
    const diSeAn = kind === 'nm' ? 37 : 30;
    const tuLiang = tuLiangDu(cfg.src);
    const youXiaoLiang = w * tuLiang + (1 - w) * diSeLiang;
    const youXiaoAn = w * tuLiang + (1 - w) * diSeAn;
    /** 解 tint%：tint·底色 + (1-tint)·有效图亮度 = 目标亮度。 */
    const suanTint = (youXiao: number, ji: number, mu: number, xia: number, shang: number): number => {
      const cha = ji - youXiao;
      const t = Math.abs(cha) < 1 ? xia : (mu - youXiao) / cha;
      return Math.round(Math.max(xia, Math.min(shang, t)) * 100);
    };
    /** 深色规则要给选择器列表里**每一项**都加前缀，只加第一项会漏掉后面的表面。 */
    const qianZhui = (xuan: string, shen: boolean): string => shen
      ? xuan.split(',').map((s) => `html[data-theme="dark"] ${s.trim()}`).join(',')
      : xuan;
    const zuGuiZe = (zu: BiaoMianZu, shen: boolean): string => {
      /* R406：tint 上限随感知强度 V 联动（0.15 → 0.5），且按「净可见度=w」反解该表面的 fade：
         w_net = (1-tint)·(1-fade) ⇒ fade = 1 - w/(1-tint)。这样滑杆在任何表面都是同一个可感知量。 */
      const shangEff = Math.min(zu.shang, 0.15 + 0.35 * V);
      const pct = suanTint(shen ? youXiaoAn : youXiaoLiang, shen ? zu.anJi : zu.liangJi, shen ? zu.anMu : zu.liangMu, zu.xia, shangEff);
      const tintA = Math.max(0, Math.min(1, pct / 100));
      const fadeBen = Math.round(Math.max(0, Math.min(1, 1 - (tintA >= 0.999 ? 0 : w / (1 - tintA)))) * 100);
      return `${qianZhui(zu.xuan, shen)}{${zhan(pct, zu.ji, fadeBen)}}`;
    };
    /** 真半透明浮层：表面色带 alpha＋霜化背后真实界面；深浅主题各给一个安全比例。 */
    const boLi = (shen: boolean): string => {
      const pct = shen ? 72 : 58;
      const xuan = qianZhui(FU_CENG_XUAN, shen);
      return `${xuan}{background-color:color-mix(in srgb, var(--card-ji, #ffffff) ${pct}%, transparent) !important;`
        + `background-image:none !important;backdrop-filter:blur(22px) saturate(1.4);-webkit-backdrop-filter:blur(22px) saturate(1.4);}`;
    };
    /* R346：data URL 只存一份 CSS 变量（重复内联会把插入样式表撑到截断，后半规则全丢）。
       R348①：--muted/--ink-dim 必须带 !important 且 specificity 赢过 :root——
       自定义字色逻辑会把这两个变量**内联**写到 documentElement 上（app.js root.style.setProperty），
       内联样式压过普通样式表 ⇒ 不压深就失效，浅字在图上读不清。 */
    let guiZe = `html{${url ? `--bjt-tu:url("${url}");` : ''}--bjt-ka-tou-ming:1;}html:root{--muted:#525252 !important;--ink-dim:#4a4a4a !important;}html[data-theme="dark"]:root{--muted:#c8c8c8 !important;--ink-dim:#d0d0d0 !important;}html,body{${zhan(0, diSe)}}`;
    const ZU_NM: BiaoMianZu[] = [
      { xuan: '#wenBen,#yuLanLie,#meiTiLie', ji: 'var(--panel-bg, #ffffff)', liangJi: 245, anJi: 37, liangMu: 212, anMu: 46, xia: .14, shang: .9 },
      { xuan: '#gongJuLan', ji: 'var(--panel-bg, #ffffff)', liangJi: 245, anJi: 37, liangMu: 206, anMu: 42, xia: .10, shang: .9 },
      /* R353⑥：nm 查看器其余界面也带图——浏览器模式工具条/标签/网址行/查找行、预览头、markdown 块列。 */
      { xuan: '#wangYeGongJu,#wangYeTabLie,#wangYeUrlZu,#wangYeSouHang,#yuLanBiao,#kuaiLie', ji: 'var(--panel-bg, #ffffff)', liangJi: 245, anJi: 37, liangMu: 206, anMu: 42, xia: .10, shang: .9 },
    ];
    const ZU_ZHU: BiaoMianZu[] = [
      { xuan: '#ceLan', ji: 'var(--rail-bg, #ebebeb)', liangJi: 235, anJi: 30, liangMu: 206, anMu: 42, xia: .10, shang: .9 },
      { xuan: '#lieBiaoLan,#biaoTiLan,.liaoTianHead', ji: 'var(--list-bg, #f7f7f7)', liangJi: 247, anJi: 37, liangMu: 206, anMu: 42, xia: .10, shang: .9 },
      { xuan: '#mianBanLan', ji: 'var(--panel-bg, #f5f5f5)', liangJi: 245, anJi: 37, liangMu: 206, anMu: 42, xia: .10, shang: .9 },
      { xuan: KA_XUAN, ji: 'var(--card-ji, #ffffff)', liangJi: 255, anJi: 45, liangMu: 212, anMu: 46, xia: .14, shang: .9 },
      { xuan: '.shuRuQuZhu', ji: 'var(--input-bg, #ffffff)', liangJi: 255, anJi: 51, liangMu: 220, anMu: 50, xia: .22, shang: .9 },
      { xuan: ZI_DUAN_XUAN, ji: 'var(--input-bg, #ffffff)', liangJi: 255, anJi: 51, liangMu: 220, anMu: 50, xia: .22, shang: .9 },
      { xuan: '.xiaoXi:not(.wo) .bubble', ji: 'var(--them-bubble, #ffffff)', liangJi: 255, anJi: 45, liangMu: 220, anMu: 50, xia: .22, shang: .9 },
      /* 自己的气泡保持主题色身份：tint 底色就是主题色，下限 55% ⇒ 图只透一点，白字对比仍 ≥4.5 */
      { xuan: '.xiaoXi.wo .bubble', ji: 'var(--me-bubble, #A87654)', liangJi: 126, anJi: 126, liangMu: 118, anMu: 118, xia: .55, shang: .92 },
    ];
    /* 画布容器本身不涂表面色（否则它们自带的底色会把图整块挡掉）。 */
    if (kind !== 'nm') {
      guiZe += `#app,#appTi,#zhuLan,#liaoTianLan,#liaoTianBuJu,.xiaoXiJi,#xiaoXiJi,#kongTai,.pageBuJu,#pageTi,.peiZhiBuJu,.peiZhiNeiRong,#shiLiXiangQing{${zhan(0, diSe)}}`;
    } else {
      /* R353⑥：nm 的内容画布（正文/互动回复框盒/markdown 块内层）同样不涂底，让图透上来。 */
      guiZe += `#zhengWen,#a2uiKuangHe,#kuaiNei{${zhan(0, diSe)}}`;
    }
    const zu = kind === 'nm' ? ZU_NM : kind === 'main' ? ZU_ZHU : [];
    for (const shen of [false, true]) for (const g of zu) guiZe += zuGuiZe(g, shen);
    if (kind === 'main') {
      /* 列表行 hover/选中态原来是**不透明**灰块，会把第二列的图整块挡掉 ⇒ 改半透明，让列上的图透出来。 */
      guiZe += `.lieBiaoTiaoMu:hover{background-color:color-mix(in srgb, var(--hover, #ececec) 62%, transparent) !important;background-image:none !important;}`
        + `.lieBiaoTiaoMu.jiHuo{background-color:color-mix(in srgb, var(--active-list, #d9d9d9) 66%, transparent) !important;background-image:none !important;}`;
    }
    /* 浮层：真透明＋霜化（深浅各一份），不支持时退回不透明裁剪图栈。 */
    guiZe += boLi(false) + boLi(true);
    guiZe += `@supports not ((backdrop-filter:blur(2px)) or (-webkit-backdrop-filter:blur(2px))){`
      + `${FU_CENG_XUAN}{${zhan(86, 'var(--card-ji, #ffffff)')}}`
      + `html[data-theme="dark"] ${FU_CENG_XUAN.split(',').join(',html[data-theme="dark"] ')}{${zhan(88, 'var(--card-ji, #2d2d2d)')}}}`;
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
  function yingYong(win: BrowserWindow): void {
    try {
      if (!win || win.isDestroyed()) return;
      const cfg = peiOf();
      const u = win.webContents.getURL();
      /* R376：拟态相关窗口排除**前置**——旧版场景 iframe 注入在排除检查之前，
         导致化形后全屏透明覆盖窗被注入背景动画（整屏出现背景图）。现先排除并清除已注入 iframe。 */
      const shiMimic = /(^|\/)(mimic\.html|mimic-menu\.html|desktop-anim\.html)([?#]|$)/.test(u);
      const changJing = shiChangJingSrc(cfg.src);
      const url = cfg.src && !changJing ? beiJingCengUrl(cfg.src) : '';
      const old = chaCao.get(win);
      if (old) { chaCao.delete(win); try { void win.webContents.removeInsertedCSS(old).catch(() => {}); } catch { /* noop */ } }
      if (shiMimic) { try { void win.webContents.executeJavaScript(changJingKuangJs('', 0)).catch(() => {}); } catch { /* noop */ } return; }
      const sceneSrc = changJing
        ? pathToFileURL(path.join(yiLai.neiZhiMuLu, '..', '..', 'firstrun-scenes', 'index.html')).href + '?scenes=' + cfg.src.slice(6)
        : '';
      /* R376：场景 iframe 恒不透明（op=1），强度统一由 fade 层控制，避免 iframe opacity×fade 双重乘算(a²)致低值骤隐。 */
      try { void win.webContents.executeJavaScript(changJingKuangJs(sceneSrc, 1)).catch(() => {}); } catch { /* noop */ }
      if (!url && !changJing) return;
      const kind = /nm-viewer\.html/.test(u) ? 'nm' : /index\.html/.test(u) ? 'main' : 'other';
      void win.webContents.insertCSS(cssFor(url, cfg, kind)).then((k) => { if (!win.isDestroyed()) chaCao.set(win, k); }).catch(() => {});
    } catch { /* 背景失败不影响窗口 */ }
  }
  function yingYongQuanBu(): void { for (const w of yiLai.suoYouChuangKou()) yingYong(w); }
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

  return { du: suoLue, she, xuanBenDi, jiaBenDi, shanChu, guaChuangKou, yingYongQuanBu };
}