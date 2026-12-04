/** R310②：全窗口背景图。内置 5 张＋本地最近 5 张（复制到背景文件夹，LRU 淘汰最早）。
 *  主进程统一把背景层 insertCSS 到**每一个** BrowserWindow（主界面/聊天新窗/nm 查看器/其它独立窗），
 *  设置变更即时全窗生效；渲染层只负责设置页 UI 与 IPC。 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { dialog, nativeImage, type BrowserWindow } from 'electron';

export type BeiJingTuMoShi = 'cover' | 'tile' | 'stretch' | 'contain';
export interface BeiJingTuPeiZhi { src: string; opacity: number; mode: BeiJingTuMoShi; tileSize: number }
export interface BeiJingTuJiLu { name: string; ming: string; ts: number }

export const BJT_MO_REN: BeiJingTuPeiZhi = { src: '', opacity: 80, mode: 'cover', tileSize: 160 };
const MO_SHI: BeiJingTuMoShi[] = ['cover', 'tile', 'stretch', 'contain'];
const ZUI_DA_BEN_DI = 5;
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
    return {
      src: String(p.src || ''),
      opacity: clampN(p.opacity ?? 80, 0, 100, 80),
      mode: MO_SHI.includes(p.mode as BeiJingTuMoShi) ? (p.mode as BeiJingTuMoShi) : 'cover',
      tileSize: clampN(p.tileSize ?? 160, 40, 480, 160),
    };
  }
  function jiLuOf(): BeiJingTuJiLu[] {
    const s = yiLai.duSheZhi() as { beiJingTuRecents?: BeiJingTuJiLu[] };
    return Array.isArray(s?.beiJingTuRecents) ? s.beiJingTuRecents.filter((x) => x && /^[A-Za-z0-9._-]+$/.test(String(x.name || ''))) : [];
  }
  function wenJianLu(src: string): string {
    if (/^builtin:[1-5]$/.test(src)) return path.join(yiLai.neiZhiMuLu, 'bg-' + src.slice(8) + '.png');
    if (src.startsWith('local:')) {
      const name = src.slice(6);
      if (!/^[A-Za-z0-9._-]+$/.test(name)) return '';
      return path.join(muLu, name);
    }
    return '';
  }
  /** 读图→限宽→JPEG dataUrl（缩略图/背景层共用；SVG 不支持故内置图为 PNG）。 */
  function tuPian(src: string, kuan: number): string {
    const lu = wenJianLu(src);
    if (!lu || !fs.existsSync(lu)) return '';
    try {
      let img = nativeImage.createFromPath(lu);
      if (img.isEmpty()) return '';
      if (img.getSize().width > kuan) img = img.resize({ width: kuan });
      return 'data:image/jpeg;base64,' + img.toJPEG(kuan > 400 ? 82 : 70).toString('base64');
    } catch { return ''; }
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
      return tuPian(src, 1920);
    } catch { return ''; }
  }

  function cssFor(url: string, cfg: BeiJingTuPeiZhi, kind: 'main' | 'nm' | 'other'): string {
    /* R346③：整窗一张图——每个表面自己携带「同一张图的对应切片」。
       做法：四层背景栈（自上而下）＝[表面色 tint] → [底色遮罩 fade=1-滑块] → [图] → [不透明底色]，
       全部 `background-attachment: fixed` ⇒ 定位区＝视口，Chromium 按元素在整窗的位置自动取图的对应块，
       卡片/输入框/第一列/第四列不再挡住图，而是「图在卡片上、文字在图上」，整窗看起来是一张连续背景。
       · 窗口合成恒不透明（最底层是不透明底色，主窗口从不 transparent）⇒ 不会透出桌面/其他窗口；
       · 滑块＝图强度：fade 层把图向底色混（0%＝纯色界面，100%＝图最清晰）；
       · tint 固定（chrome 84 / 卡片 88 / 输入与气泡 92），worst-case 图片下正文对比度仍 ≥5。 */
    const a = Math.max(0, Math.min(100, cfg.opacity)) / 100;
    const fadePct = Math.round((1 - a) * 100);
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
    /** 背景栈：tintPct=0 表示画布（无表面色层）。 */
    const zhan = (tintPct: number, tintBase: string): string => {
      const tu: string[] = []; const fu: string[] = []; const chi: string[] = []; const wei: string[] = []; const chong: string[] = [];
      const tui = (tuXiang: string, fuX: string, chiX: string, weiX: string, chongX: string) => { tu.push(tuXiang); fu.push(fuX); chi.push(chiX); wei.push(weiX); chong.push(chongX); };
      if (tintPct > 0) tui(ping(`color-mix(in srgb, ${tintBase} ${tintPct}%, transparent)`), 'fixed', 'auto', '0 0', 'repeat');
      tui(ping(`color-mix(in srgb, ${diSe} ${fadePct}%, transparent)`), 'fixed', 'auto', '0 0', 'repeat');
      tui('var(--bjt-tu)', 'fixed', imgSize, imgPos, imgRep);
      tui(ping(diSe), 'fixed', 'auto', '0 0', 'repeat');
      return `background-color:transparent !important;background-image:${tu.join(',')} !important;background-attachment:${fu.join(',')} !important;background-size:${chi.join(',')} !important;background-position:${wei.join(',')} !important;background-repeat:${chong.join(',')} !important;`;
    };
    /* R346：data URL 只存一份 CSS 变量（重复内联会把插入样式表撑到截断，后半规则全丢）。 */
    let guiZe = `html{--bjt-tu:url("${url}");--bjt-ka-tou-ming:0.88;}html,body{${zhan(0, diSe)}}`;
    if (kind === 'nm') {
      guiZe += `#wenBen,#yuLanLie,#meiTiLie{${zhan(88, 'var(--panel-bg, #ffffff)')}}`
        + `#gongJuLan{${zhan(84, 'var(--panel-bg, #ffffff)')}}`;
    } else {
      guiZe += `#app,#appTi,#zhuLan,#liaoTianLan,#liaoTianBuJu,.xiaoXiJi,#xiaoXiJi,#kongTai,.pageBuJu,#pageTi,.peiZhiBuJu,.peiZhiNeiRong,#shiLiXiangQing{${zhan(0, diSe)}}`
        + `#ceLan{${zhan(84, 'var(--rail-bg, #ebebeb)')}}`
        + `#lieBiaoLan,#biaoTiLan,.liaoTianHead{${zhan(84, 'var(--list-bg, #f7f7f7)')}}`
        + `#mianBanLan{${zhan(84, 'var(--panel-bg, #f5f5f5)')}}`
        + `.sheZhiKa,.lieBiaoKa,.hwKa,.shiLiKa,.dashKa,.provKa,.cpTiaoMu,.bz-xiaoXi,.bz-jhDetails,.peiZhiDaoHang,.jinengSaoMiaoKuai{${zhan(88, 'var(--card-ji, #ffffff)')}}`
        + `.shuRuQuZhu{${zhan(92, 'var(--input-bg, #ffffff)')}}`
        + `.xiaoXi:not(.wo) .bubble{${zhan(92, 'var(--them-bubble, #ffffff)')}}`
        + `.xiaoXi.wo .bubble{${zhan(92, 'var(--me-bubble, #A87654)')}}`;
    }
    return guiZe;
  }

  const chaCao = new Map<BrowserWindow, string>();
  function yingYong(win: BrowserWindow): void {
    try {
      if (!win || win.isDestroyed()) return;
      const cfg = peiOf();
      const url = cfg.src ? beiJingCengUrl(cfg.src) : '';
      const old = chaCao.get(win);
      if (old) { chaCao.delete(win); try { void win.webContents.removeInsertedCSS(old).catch(() => {}); } catch { /* noop */ } }
      if (!url) return;
      const u = win.webContents.getURL();
      /* R324⑭：拟态相关窗口（本体/独立菜单/桌面动画）不铺背景图——拟态必须保持透明；
         其余窗口（主界面/独立会话窗/nm 查看器与编辑器/其它独立窗）照常铺。 */
      if (/(^|\/)(mimic\.html|mimic-menu\.html|desktop-anim\.html)([?#]|$)/.test(u)) return;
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
    return {
      ok: true as const,
      cfg: peiOf(),
      builtins: [1, 2, 3, 4, 5].map((i) => ({ id: 'builtin:' + i, thumb: tuPian('builtin:' + i, 240) })),
      recents: jiLuOf().map((r) => ({ id: 'local:' + r.name, ming: r.ming, thumb: tuPian('local:' + r.name, 240) })),
    };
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
    if (next.src && !wenJianLu(next.src)) return { ok: false, error: 'bad-src' };
    if (next.src.startsWith('local:') && !jiLuOf().some((r) => 'local:' + r.name === next.src)) return { ok: false, error: 'not-in-recents' };
    if (next.src && !fs.existsSync(wenJianLu(next.src))) return { ok: false, error: 'missing-file' };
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

  return { du: suoLue, she, xuanBenDi, jiaBenDi, guaChuangKou, yingYongQuanBu };
}