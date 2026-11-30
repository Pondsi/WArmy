/* R310⑤：Ctrl+空格 Markdown 格式候选（聊天输入框 / 聊天文本编辑器 / nm markdown 编辑共用）。
 * R324⑤：候选一出现就把焦点放进搜索框；=/-、上下键、PageUp/PageDown 只翻页不夺焦，
 *         字母随时都能继续进搜索框（不必先点它）。
 * R324⑦：**所见即所得**——选区/光标上应用格式不再往正文里塞 `**`/`##` 等符号，
 *         而是记在“逐字格式模型”里，由覆盖层按格式绘制文字；发送/同步时再序列化成 Markdown。
 *         - 7-1 选中粗体后输入的字直接显示粗体；再取消后，已写的字保持粗体、之后输入不再加粗。
 *         - 7-2 「取消 X」用主题色（不再用红色）。
 *         - 7-3 有选区时先列出该段文字上“最内层→外层”的取消项，再列添加项；
 *               取消只作用于选区、只摘这一种格式，前后未选中的文字不受影响。
 * 覆盖层原理：textarea 仍是唯一输入面（IME/选区/撤销/滚动都是原生的），
 * 它上面的透明层只负责“把同一段文字按格式画出来”。文字透明、光标/选区仍由 textarea 自己画。
 * 为保证光标和绘制永远对齐，覆盖层只使用**不改字宽**的视觉效果（描边加粗、底色、删除线、颜色等），
 * 绝不改字号/字距/行高。 */
(function () {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const F = (id, label, hint, kind, a, b, extra) => Object.assign({ id, label, hint, kind, open: a || '', close: b || '' }, extra || {});

  /* kind: mark(行内格式) / block(整行格式) / wrap·prefix·text(仍按源码片段插入的结构) */
  const FORMATS = [
    F('bold', '粗体', '加粗显示', 'mark', '', '', { mark: 'bold' }),
    F('italic', '斜体', '斜体显示', 'mark', '', '', { mark: 'italic' }),
    F('h2', '标题 2', '整行大标题', 'block', '', '', { block: 'h2', family: 'h' }),
    F('h3', '标题 3', '整行小标题', 'block', '', '', { block: 'h3', family: 'h' }),
    F('h1', '标题 1', '整行主标题', 'block', '', '', { block: 'h1', family: 'h' }),
    F('ul', '无序列表', '整行列表项', 'block', '', '', { block: 'ul', family: 'list' }),
    F('ol', '有序列表', '整行编号项', 'block', '', '', { block: 'ol', family: 'list' }),
    F('link', '链接', '[文字](网址)', 'wrap', '[', '](https://)'),
    F('code', '行内代码', '代码底色', 'mark', '', '', { mark: 'code' }),
    F('fence', '代码块', '``` 围栏', 'text', '```\n\n```', '', { cursor: 4 }),
    F('quote', '引用', '整行引用', 'block', '', '', { block: 'quote', family: 'q' }),
    F('task', '任务列表', '整行待办', 'block', '', '', { block: 'task', family: 'list' }),
    F('table', '表格', '| 列 | 列 |', 'text', '| 列1 | 列2 |\n| --- | --- |\n|  |  |\n', '', { cursor: 28 }),
    F('strike', '删除线', '删除线显示', 'mark', '', '', { mark: 'strike' }),
    F('highlight', '高亮', '黄底显示', 'mark', '', '', { mark: 'highlight' }),
    F('image', '图片', '![描述](网址)', 'wrap', '![', '](https://)'),
    F('hr', '分隔线', '---', 'text', '---\n', ''),
    F('h4', '标题 4', '整行标题', 'block', '', '', { block: 'h4', family: 'h' }),
    F('h5', '标题 5', '整行标题', 'block', '', '', { block: 'h5', family: 'h' }),
    F('h6', '标题 6', '整行标题', 'block', '', '', { block: 'h6', family: 'h' }),
    F('sub', '下标', 'H~2~O', 'mark', '', '', { mark: 'sub' }),
    F('sup', '上标', 'E=mc^2^', 'mark', '', '', { mark: 'sup' }),
    F('spoiler', '剧透', '模糊隐藏', 'mark', '', '', { mark: 'spoiler' }),
    F('autolink', '自动链接', '<https://…>', 'wrap', '<', '>'),
    F('footnote', '脚注引用', '[^1]', 'wrap', '[^', ']'),
    F('callout', '提示框', '> [!NOTE]', 'prefix', '> [!NOTE] ', '', { family: 'q' }),
    F('deflist', '定义列表', '术语 + : 定义', 'text', '术语\n: 定义\n', '', { cursor: 0 }),
    F('math', '行内数学', '$E=mc^2$', 'mark', '', '', { mark: 'math' }),
    F('mathblock', '块级数学', '$$ … $$', 'text', '$$\n\n$$\n', '', { cursor: 3 }),
    F('frontmatter', 'Front Matter', '--- yaml ---', 'text', '---\ntitle: \n---\n', '', { cursor: 10 }),
    F('indentcode', '缩进代码块', '4 空格缩进', 'prefix', '    ', '', { family: 'indent' }),
    F('setext', 'Setext 标题', '文本 + ===', 'text', '标题\n===\n', '', { cursor: 0 }),
    F('escape', '转义', '\\* 显示符号', 'wrap', '\\', ''),
  ];
  const BY_MARK = {};
  const BY_BLOCK = {};
  for (const f of FORMATS) {
    if (f.mark) BY_MARK[f.mark] = f;
    if (f.block) BY_BLOCK[f.block] = f;
  }
  const INLINE_ORDER = ['bold', 'italic', 'strike', 'highlight', 'code', 'sub', 'sup', 'spoiler', 'math'];
  const MARKER = { bold: '**', italic: '*', strike: '~~', highlight: '==', code: '`', sub: '~', sup: '^', spoiler: '||', math: '$' };
  const BLOCK_PREFIX = { h1: '# ', h2: '## ', h3: '### ', h4: '#### ', h5: '##### ', h6: '###### ', ul: '- ', ol: '1. ', task: '- [ ] ', quote: '> ' };
  const BLOCK_PRI = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'task', 'ul', 'ol', 'quote'];
  const MARK_LABEL = {};
  for (const f of FORMATS) { if (f.mark) MARK_LABEL[f.mark] = f.label; if (f.block) MARK_LABEL[f.block] = f.label; }

  const ZHUANG = new WeakMap();
  const stOf = (el) => {
    let s = ZHUANG.get(el);
    if (!s) { s = { spans: [], wei: [], stack: [], seq: 0, last: '', a: 0, b: 0, active: false }; ZHUANG.set(el, s); }
    return s;
  };
  let navKeys = { up1: '-', down1: '=', up2: ',', down2: '.' };
  let caiDan = null, caiDanEl = null, xiangLie = [], xuanIdx = 0;

  const lineStartOf = (v, p) => v.lastIndexOf('\n', Math.max(0, p - 1)) + 1;
  const lineEndOf = (v, p) => { const i = v.indexOf('\n', p); return i < 0 ? v.length : i; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ── 覆盖层：把 textarea 里的同一段文字按格式画在它上面 ─────────────── */
  function cengOf(el) {
    const st = stOf(el);
    if (st.ceng && st.ceng.isConnected) return st.ceng;
    const wai = document.createElement('div');
    wai.className = 'mdGsYing';
    wai.setAttribute('aria-hidden', 'true');
    const nei = document.createElement('div');
    nei.className = 'mdGsYingNei';
    wai.appendChild(nei);
    document.body.appendChild(wai);
    st.ceng = wai; st.cengNei = nei;
    return wai;
  }
  function duiQiCeng(el) {
    const st = stOf(el);
    if (!st.ceng || st.ceng.style.display === 'none') return;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    const bx = parseFloat(cs.borderLeftWidth) || 0;
    const by = parseFloat(cs.borderTopWidth) || 0;
    if (!r.width || !r.height || el.offsetParent === null) { st.ceng.style.display = 'none'; return; }
    st.ceng.style.left = (r.left + bx) + 'px';
    st.ceng.style.top = (r.top + by) + 'px';
    st.ceng.style.width = el.clientWidth + 'px';
    st.ceng.style.height = el.clientHeight + 'px';
    st.ceng.style.display = 'block';
    st.cengNei.style.transform = 'translate(' + (-el.scrollLeft) + 'px,' + (-el.scrollTop) + 'px)';
  }
  function chaoYangShi(el) {
    const st = stOf(el);
    if (!st.cengNei || st.cengNei.dataset.chao === '1') return;
    const cs = getComputedStyle(el);
    const p = st.cengNei.style;
    const props = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'fontStretch', 'lineHeight',
      'letterSpacing', 'wordSpacing', 'textTransform', 'textIndent', 'tabSize', 'direction', 'textRendering',
      'whiteSpace', 'overflowWrap', 'wordBreak', 'hyphens', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'];
    for (const k of props) { try { if (cs[k]) p[k] = cs[k]; } catch { /* 个别属性取不到就跳过 */ } }
    st.cengNei.dataset.chao = '1';
  }

  function hangKuai(spans, ls, le) {
    for (const k of BLOCK_PRI) {
      for (const sp of spans) {
        if (sp.s <= ls && sp.e >= le && sp.m && sp.m[k] && (le > ls || sp.s === sp.e)) return k;
      }
    }
    return '';
  }
  function hangHtml(el) {
    const st = stOf(el);
    const v = String(el.value || '');
    const spans = st.spans;
    const lines = v.split('\n');
    let pos = 0;
    const out = [];
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const ls = pos, le = pos + line.length;
      const bk = hangKuai(spans, ls, le);
      const bd = bk ? ' mdGsHangHang mdGsHang' + bk.slice(0, 1).toUpperCase() + bk.slice(1) : ' mdGsHangHang';
      const pts = new Set([ls, le]);
      for (const sp of spans) {
        if (sp.e < ls || sp.s > le) continue;
        pts.add(clamp(sp.s, ls, le));
        pts.add(clamp(sp.e, ls, le));
      }
      const ps = [...pts].sort((a, b) => a - b);
      let body = '';
      for (let i = 0; i < ps.length - 1; i++) {
        const a = ps[i], b = ps[i + 1];
        if (b <= a) continue;
        const txt = esc(v.slice(a, b));
        const m = marksAtPos(spans, a);
        const cls = [];
        for (const k of INLINE_ORDER) if (m[k]) cls.push('mdGsM' + k.slice(0, 1).toUpperCase() + k.slice(1));
        body += cls.length ? '<span class="' + cls.join(' ') + '">' + txt + '</span>' : txt;
      }
      out.push('<span class="' + bd.trim() + '">' + body + '</span>');
      pos = le + 1;
    }
    return out.join('\n');
  }
  function hua(el) {
    const st = stOf(el);
    if (!st.active) return;
    const v = String(el.value || '');
    const ying = st.ceng || (v && st.spans.length ? cengOf(el) : null);
    if (!ying) return;
    const keHua = !!v && st.spans.length > 0 && !el.classList.contains('zhengLiZhong') && el.offsetParent !== null;
    if (!keHua) {
      ying.style.display = 'none';
      /**
       * R324⑦ 真机取证：Chromium 的 classList.add 即使类已存在也会重写 class 属性，
       * 属性观察者（attach 里那个）再进 hua ⇒ 无限自激，页面 100% CPU 卡死。
       * 所以加/删前必须先判存在，绝不制造无变化的属性写入。
       */
      if (el.classList.contains('mdGsTouMing')) el.classList.remove('mdGsTouMing');
      return;
    }
    chaoYangShi(el);
    st.cengNei.innerHTML = hangHtml(el);
    ying.style.display = 'block';
    if (!el.classList.contains('mdGsTouMing')) el.classList.add('mdGsTouMing');
    duiQiCeng(el);
  }

  /* ── 格式模型 ───────────────────────────────────────────────── */
  function px(spans) { spans.sort((a, b) => (a.s - b.s) || (a.e - b.e)); return spans; }
  function marksAtPos(spans, p) {
    for (const sp of spans) if (sp.s <= p && p < sp.e) return sp.m || {};
    return {};
  }
  function marksAtCaret(spans, p) {
    /* 光标左邻的字符优先（打完粗体接着输入仍是粗体），其次光标右邻 */
    if (p > 0) { for (const sp of spans) if (sp.s <= p - 1 && p - 1 < sp.e) return sp.m || {}; }
    for (const sp of spans) if (sp.s <= p && p < sp.e) return sp.m || {};
    return {};
  }
  function qieDuan(spans, p) {
    const out = [];
    for (const sp of spans) {
      if (sp.s < p && p < sp.e) {
        out.push({ s: sp.s, e: p, m: Object.assign({}, sp.m) });
        out.push({ s: p, e: sp.e, m: Object.assign({}, sp.m) });
      } else out.push(sp);
    }
    return out;
  }
  /**
   * R324⑦ 真机取证：这里历史上写成 `(spans, m)` 两个形参，而全部调用点都只传一个
   * `marks` 对象 ⇒ m 恒为 undefined ⇒ 返回空 ⇒ 过滤把刚写进去的格式全删掉，
   * 表现就是「纯文本选区加粗/光标处开粗体后输入」看起来完全没生效。只留一个形参。
   */
  function youXiaoMarks(m) {
    const out = {};
    for (const k of Object.keys(m || {})) if (m[k]) out[k] = m[k];
    return out;
  }
  function sheMarks(el, a, b, key, on) {
    const st = stOf(el);
    if (b <= a) return;
    let spans = qieDuan(qieDuan(st.spans, a), b);
    /**
     * R324⑦（真机取证）：纯文本还没有任何 span 时，旧实现只改「已存在且完整落在选区内」的 span
     * ⇒ 选一段普通文字加粗是**空操作**（序列化仍无 **，覆盖层也不出粗体）。
     * 先把选区补成完整覆盖（无格式段用空 marks 占位），再统一加/删该格式；
     * 取消也一样：只有被选区覆盖的区间受影响，前后文字各自的 span 原样保留。
     */
    if (on) {
      const gap = [];
      let p = a;
      for (const sp of spans) {
        if (sp.e <= a || sp.s >= b) continue;
        const s0 = Math.max(sp.s, a), e0 = Math.min(sp.e, b);
        if (s0 > p) gap.push({ s: p, e: s0, m: {} });
        if (e0 > p) p = e0;
      }
      if (p < b) gap.push({ s: p, e: b, m: {} });
      if (gap.length) spans = px(spans.concat(gap));
    }
    const seq = ++st.seq;
    for (const sp of spans) {
      if (sp.s >= a && sp.e <= b) {
        if (on) sp.m[key] = seq; else delete sp.m[key];
      }
    }
    st.spans = px(spans.filter((sp) => (sp.e > sp.s || Object.keys(sp.m || {}).some((k) => BY_BLOCK[k])) && Object.keys(youXiaoMarks(sp.m)).length));
    hua(el);
  }
  function blocksOnRange(el, a, b) {
    const v = String(el.value || '');
    const ls = lineStartOf(v, a), le = lineEndOf(v, b);
    const res = [];
    let p = ls;
    while (p <= le) {
      const e = lineEndOf(v, p);
      res.push([p, e]);
      if (e >= v.length) break;
      p = e + 1;
    }
    return res;
  }
  function anBlock(el, key) {
    const st = stOf(el);
    const v = String(el.value || '');
    const a = el.selectionStart, b = el.selectionEnd;
    const f = BY_BLOCK[key];
    const seq = ++st.seq;
    const lines = blocksOnRange(el, a, b);
    /* 先看目标格式是否已覆盖所有行：是 ⇒ 取消；否 ⇒ 加上（同族互斥） */
    const quanYou = lines.every(([s, e]) => st.spans.some((sp) => sp.s <= s && sp.e >= e && sp.m && sp.m[key]));
    let spans = st.spans.slice();
    for (const [s, e] of lines) {
      spans = qieDuan(qieDuan(spans, s), e);
      const touched = [];
      for (const sp of spans) if (sp.s === s && sp.e === e) touched.push(sp);
      if (!touched.length) {
        if (!quanYou) {
          const m = {};
          if (f.family === 'h') for (const k of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) delete m[k];
          if (f.family === 'list') for (const k of ['ul', 'ol', 'task']) delete m[k];
          m[key] = seq;
          spans.push({ s, e, m });
        }
      } else {
        for (const sp of touched) {
          if (quanYou) delete sp.m[key];
          else {
            if (f.family === 'h') for (const k of ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']) delete sp.m[k];
            if (f.family === 'list') for (const k of ['ul', 'ol', 'task']) delete sp.m[k];
            sp.m[key] = seq;
          }
        }
      }
    }
    st.spans = px(spans.filter((sp) => (sp.e > sp.s || Object.keys(sp.m || {}).some((k) => BY_BLOCK[k])) && Object.keys(youXiaoMarks(sp.m)).length));
    /* 空行上的块格式：留一个零长标记，等用户开始输入时扩展成这一行 */
    if (a === b && lineStartOf(v, a) === lineEndOf(v, a) && !quanYou) {
      const p = a;
      if (!st.spans.some((sp) => sp.s === p && sp.e === p && sp.m && sp.m[key])) st.spans.push({ s: p, e: p, m: { [key]: seq } });
    }
    hua(el);
  }
  function chaRu(el, text, from, to, caret) {
    el.focus();
    el.setRangeText(text, from, to, 'end');
    if (typeof caret === 'number') { el.selectionStart = el.selectionEnd = caret; }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function yingYongChaRu(el, f) {
    const st = stOf(el);
    const v = el.value, a = el.selectionStart, b = el.selectionEnd;
    if (f.kind === 'wrap') {
      if (b > a) { chaRu(el, f.open + v.slice(a, b) + f.close, a, b); return; }
      chaRu(el, f.open, a, b);
      st.stack.push({ f, kind: 'wrap' });
      return;
    }
    if (f.kind === 'prefix') {
      const ls = lineStartOf(v, a), le = lineEndOf(v, a);
      let line = v.slice(ls, le);
      const strip = { h: /^#{1,6}\s+/, ul: /^([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, ol: /^([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/, q: /^>\s?(\[!\w+\]\s+)?/, indent: /^ {4}/ }[f.family] || null;
      if (strip) line = line.replace(strip, '');
      chaRu(el, f.open + line, ls, le, ls + f.open.length);
      st.stack.push({ f, kind: 'prefix' });
      return;
    }
    const pre = a > 0 && v[a - 1] !== '\n' ? '\n' : '';
    const text = pre + f.open;
    chaRu(el, text, a, b, a + pre.length + (typeof f.cursor === 'number' ? f.cursor : f.open.length));
    st.stack.push({ f, kind: 'text', text });
  }
  function quXiaoChaRu(el, entry) {
    const v = el.value, p = el.selectionStart;
    if (entry.kind === 'wrap') { chaRu(el, entry.f.close, p, p); return; }
    if (entry.kind === 'prefix') {
      const ls = lineStartOf(v, p), le = lineEndOf(v, p);
      const line = v.slice(ls, le);
      if (line.startsWith(entry.f.open)) chaRu(el, line.slice(entry.f.open.length), ls, le, ls);
      return;
    }
    const i = v.lastIndexOf(entry.text);
    if (i >= 0) chaRu(el, '', i, i + entry.text.length, i);
  }

  /* 编辑差异 → 更新格式模型（只动变化区间，前后文字的格式不受影响） */
  function gengXin(el) {
    const st = stOf(el);
    const oldV = st.last;
    const newV = String(el.value || '');
    if (oldV === newV) { hua(el); return; }
    let p = 0;
    const max = Math.min(oldV.length, newV.length);
    while (p < max && oldV[p] === newV[p]) p += 1;
    let s = 0;
    while (s < max - p && oldV[oldV.length - 1 - s] === newV[newV.length - 1 - s]) s += 1;
    const ds = p, de = oldV.length - s, insLen = newV.length - s - p;
    const del = de - ds;
    let spans = [];
    for (const sp of st.spans) {
      let s0 = sp.s, e0 = sp.e;
      if (e0 <= ds) { /* 完全在变化区间左边 */ }
      else if (s0 >= de) { s0 -= del; e0 -= del; }
      else {
        if (s0 < ds && e0 > de) { /* 区间完全落在 span 内：右段左移 */ e0 -= del; }
        else if (s0 < ds) { e0 = ds; }
        else if (e0 > de) { s0 = ds; e0 -= del; }
        else continue;
      }
      if (e0 > s0) spans.push({ s: s0, e: e0, m: Object.assign({}, sp.m) });
    }
    if (insLen > 0) {
      const base = marksAtCaret(spans, ds);
      const m = {};
      for (const k of Object.keys(base)) m[k] = base[k];
      for (const w of st.wei) { if (w.on) m[w.key] = w.seq; else delete m[w.key]; }
      const kuai = [];
      const hasNl = newV.slice(ds, ds + insLen).includes('\n');
      for (const sp of spans) {
        const isBlock = Object.keys(sp.m || {}).some((k) => BY_BLOCK[k]);
        if (sp.s === sp.e) {
          /* 零长块标记：输入的第一段（到换行为止）继承这块格式 */
          if (isBlock && sp.s >= ds && sp.s <= ds + insLen) { sp.e += hasNl ? newV.slice(ds, ds + insLen).indexOf('\n') : insLen; }
          continue;
        }
        if (sp.e <= ds) { kuai.push(sp); continue; }
        if (sp.s >= de) { sp.s += insLen; sp.e += insLen; kuai.push(sp); continue; }
        if (isBlock) {
          /* 整行格式：在行尾/行首插入都算这一行；换行符不进块 */
          const nlAt = hasNl ? newV.slice(ds, ds + insLen).indexOf('\n') : -1;
          if (sp.s <= ds && ds <= sp.e) {
            const add = nlAt >= 0 ? nlAt : insLen;
            if (sp.s === ds) sp.e += insLen; else sp.e += add;
          }
          kuai.push(sp);
          continue;
        }
        if (sp.s < ds) {
          kuai.push({ s: sp.s, e: ds, m: Object.assign({}, sp.m) });
          const nlAt = newV.slice(ds, ds + insLen).indexOf('\n');
          if (nlAt < 0) kuai.push({ s: ds + insLen, e: sp.e + insLen, m: Object.assign({}, sp.m) });
          else {
            /* 插入的换行把行内格式截断：后半段从换行后重新开始 */
            kuai.push({ s: ds + nlAt + 1, e: sp.e + insLen, m: Object.assign({}, sp.m) });
          }
        } else {
          kuai.push({ s: sp.s + insLen, e: sp.e + insLen, m: Object.assign({}, sp.m) });
        }
      }
      spans = kuai;
      if (Object.keys(youXiaoMarks(m)).length) spans.push({ s: ds, e: ds + insLen, m });
    }
    st.spans = px(spans.filter((sp) => sp.e >= sp.s && Object.keys(youXiaoMarks(sp.m)).length));
    st.last = newV;
    hua(el);
  }

  /* ── 序列化 / 解析（发送、同步、打开编辑器时用） ───────────────── */
  function xulieHuaNei(el, caret) {
    const st = stOf(el);
    const yuan = String(el.value || '');
    const xu = { text: yuan, caret: typeof caret === 'number' ? caret : -1 };
    if (!st.active) return xu;
    if (st.last !== yuan) { gengXin(el); }
    const v = String(el.value || '');
    xu.text = v;
    if (!st.spans.length) return xu;
    const lines = v.split('\n');
    let pos = 0;
    const out = [];
    let outLen = 0;
    let outCaret = -1;
    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      const ls = pos, le = pos + line.length;
      const bk = hangKuai(st.spans, ls, le);
      const qian = bk && (line.length > 0 || st.spans.some((sp) => sp.s === ls && sp.e === ls && sp.m && sp.m[bk])) ? (BLOCK_PREFIX[bk] || '') : '';
      const pts = new Set([ls, le]);
      for (const sp of st.spans) {
        if (sp.e <= ls || sp.s >= le) continue;
        pts.add(clamp(sp.s, ls, le));
        pts.add(clamp(sp.e, ls, le));
      }
      const ps = [...pts].sort((a, b) => a - b);
      let body = '';
      let bodyCaret = -1;
      let last = {};
      for (let i = 0; i < ps.length - 1; i++) {
        const a = ps[i], b = ps[i + 1];
        if (b <= a) continue;
        const m = marksAtPos(st.spans, a);
        for (let j = INLINE_ORDER.length - 1; j >= 0; j--) {
          const k = INLINE_ORDER[j];
          if (last[k] && !m[k]) body += MARKER[k];
        }
        for (const k of INLINE_ORDER) if (m[k] && !last[k]) body += MARKER[k];
        if (typeof caret === 'number' && caret >= a && caret <= b && bodyCaret < 0) bodyCaret = body.length + (caret - a);
        body += v.slice(a, b);
        last = m;
      }
      for (let j = INLINE_ORDER.length - 1; j >= 0; j--) {
        const k = INLINE_ORDER[j];
        if (last[k]) body += MARKER[k];
      }
      if (bodyCaret >= 0) outCaret = outLen + qian.length + bodyCaret;
      outLen += qian.length + body.length;
      out.push(qian + body);
      pos = le + 1;
      if (li < lines.length - 1) outLen += 1;
    }
    xu.text = out.join('\n');
    if (outCaret >= 0) xu.caret = outCaret;
    return xu;
  }
  function xulieHua(el) { return xulieHuaNei(el, -1).text; }
  /* 把一段 Markdown 解析成「纯文字 + 格式模型」，并给出源码下标→纯文字下标的映射
     （源码里被隐藏的粗体/标题等标记映射到它所在的位置，光标从聊天框带进编辑器时就不跑偏）。 */
  function jieXi(md) {
    const src = String(md == null ? '' : md).replace(/\r\n?/g, '\n');
    const spans = [];
    let seq = 0;
    let out = '';
    const map = new Array(src.length + 1).fill(-1);
    const lines = src.split('\n');
    let srcPos = 0;
    for (let li = 0; li < lines.length; li++) {
      const srcLine = lines[li];
      let line = srcLine;
      let block = '';
      let mH = /^(#{1,6})\s+/.exec(line);
      if (mH) { block = 'h' + mH[1].length; line = line.slice(mH[0].length); }
      if (!block) {
        let mT = /^(\s*)([-*+]|\d+[.)])\s+\[[ xX]\]\s+/.exec(line);
        if (mT) { block = 'task'; line = line.slice(mT[0].length); }
      }
      if (!block) {
        let mU = /^(\s*)([-*+])\s+/.exec(line);
        if (mU) { block = 'ul'; line = line.slice(mU[0].length); }
      }
      if (!block) {
        let mO = /^(\s*)\d+[.)]\s+/.exec(line);
        if (mO) { block = 'ol'; line = line.slice(mO[0].length); }
      }
      if (!block) {
        let mQ = /^\s*>\s?/.exec(line);
        if (mQ) { block = 'quote'; line = line.slice(mQ[0].length); }
      }
      const pre = srcLine.length - line.length;
      const srcBase = srcPos + pre;
      const ls = out.length;
      for (let i = 0; i < pre; i++) map[srcPos + i] = ls;
      const re = /(\*\*|~~|==|\|\||\*|`|~|\^|\$)/g;
      const open = {};
      let cur = 0;
      let m;
      let hangWen = '';
      while ((m = re.exec(line))) {
        const chunk = line.slice(cur, m.index);
        for (let i = 0; i < chunk.length; i++) map[srcBase + cur + i] = out.length + hangWen.length + i;
        hangWen += chunk;
        cur = m.index + m[1].length;
        const tok = m[1];
        const key = tok === '**' ? 'bold' : tok === '*' ? 'italic' : tok === '~~' ? 'strike' : tok === '==' ? 'highlight'
          : tok === '`' ? 'code' : tok === '~' ? 'sub' : tok === '^' ? 'sup' : tok === '||' ? 'spoiler' : tok === '$' ? 'math' : '';
        for (let i = 0; i < tok.length; i++) map[srcBase + m.index + i] = out.length + hangWen.length;
        if (!key) { hangWen += tok; continue; }
        if (open[key] == null) { open[key] = { pos: hangWen.length, seq: ++seq }; }
        else {
          const o = open[key];
          if (hangWen.length > o.pos) spans.push({ s: ls + o.pos, e: ls + hangWen.length, m: { [key]: o.seq } });
          delete open[key];
        }
      }
      const tail = line.slice(cur);
      for (let i = 0; i < tail.length; i++) map[srcBase + cur + i] = out.length + hangWen.length + i;
      hangWen += tail;
      out += hangWen;
      map[srcPos + srcLine.length] = out.length;
      if (block) spans.push({ s: ls, e: ls + hangWen.length, m: { [block]: ++seq } });
      if (li < lines.length - 1) out += '\n';
      srcPos += srcLine.length + 1;
    }
    map[src.length] = out.length;
    return { text: out, spans: px(spans), seq, map };
  }
  function setValue(el, md, caret) {
    const st = stOf(el);
    const r = jieXi(md);
    el.value = r.text;
    st.spans = r.spans;
    st.seq = r.seq;
    st.last = r.text;
    st.wei = [];
    st.stack = [];
    hua(el);
    if (typeof caret !== 'number' || caret < 0) return el.value.length;
    const ci = Math.min(caret, r.map.length - 1);
    const v = r.map[ci];
    return v >= 0 ? Math.min(v, el.value.length) : el.value.length;
  }
  function clear(el) {
    const st = stOf(el);
    st.spans = []; st.wei = []; st.stack = []; st.last = '';
    if (st.ceng) { st.ceng.style.display = 'none'; st.cengNei.innerHTML = ''; }
    if (el.classList.contains('mdGsTouMing')) el.classList.remove('mdGsTouMing');
  }

  /* ── 候选菜单 ───────────────────────────────────────────────── */
  function guan(fuYuan) {
    if (caiDan) { caiDan.remove(); caiDan = null; }
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('mousedown', waiDian, true);
    const el = caiDanEl;
    caiDanEl = null; xiangLie = []; lieRong = null; souInput = null; souSuo = '';
    if (fuYuan && el && el.isConnected) {
      try {
        el.focus();
        const st = stOf(el);
        el.setSelectionRange(Math.min(st.a, el.value.length), Math.min(st.b, el.value.length));
      } catch { /* noop */ }
    }
  }
  function waiDian(e) { if (caiDan && !caiDan.contains(e.target)) guan(false); }
  let souSuo = '';
  let lieRong = null;
  let souInput = null;
  function huaXuan() {
    if (!lieRong) return;
    [...lieRong.children].forEach((n, i) => n.classList.toggle('xuan', i === xuanIdx));
    const n = lieRong.children[xuanIdx];
    if (n && n.scrollIntoView) n.scrollIntoView({ block: 'nearest' });
  }
  function marksOfRange(el, a, b) {
    const st = stOf(el);
    const out = {};
    for (const sp of st.spans) {
      if (sp.e <= a || sp.s >= b) continue;
      for (const k of Object.keys(sp.m || {})) {
        if (BY_MARK[k] || BY_BLOCK[k]) out[k] = Math.max(out[k] || 0, sp.m[k] || 0);
      }
    }
    return out;
  }
  function marksOfCaret(el, p) {
    const st = stOf(el);
    const m = Object.assign({}, marksAtCaret(st.spans, p));
    /* 输入覆盖（还没落字就要能取消/恢复） */
    for (const w of st.wei) { if (w.on) m[w.key] = w.seq; else delete m[w.key]; }
    return m;
  }
  function jiSuanXiangLie(el) {
    const st = stOf(el);
    const a = el.selectionStart, b = el.selectionEnd;
    const lie = [];
    const youXuan = b > a;
    const ms = youXuan ? marksOfRange(el, a, b) : marksOfCaret(el, a);
    const keys = Object.keys(ms).sort((x, y) => (ms[y] || 0) - (ms[x] || 0));
    for (const k of keys) lie.push({ cancelMark: k, label: '取消 ' + (MARK_LABEL[k] || k), hint: youXuan ? '选区' : '当前' });
    /* 结构片段（链接/图片/表格…）仍按片段栈给取消项 */
    const youXiao = st.stack.filter((e) => haiZai(el, e));
    st.stack = youXiao;
    for (let i = youXiao.length - 1; i >= 0; i--) {
      lie.push({ cancel: youXiao[i], label: '取消 ' + youXiao[i].f.label, hint: i === youXiao.length - 1 ? '最内层' : '外层' });
    }
    for (const f of FORMATS) lie.push({ f, label: f.label, hint: f.hint });
    if (youXuan && keys.length) lie.push({ allMarks: true, label: '取消所有格式', hint: '选区' });
    const q = souSuo.trim().toLowerCase();
    if (!q) return lie;
    return lie.filter((x) => String(x.label).toLowerCase().includes(q) || String(x.hint || '').toLowerCase().includes(q) || String((x.f && x.f.id) || '').toLowerCase().includes(q));
  }
  function haiZai(el, entry) {
    const v = String(el.value || '');
    const f = entry.f;
    if (entry.kind === 'wrap') return v.includes(f.open) && (!f.close || v.includes(f.close));
    if (entry.kind === 'prefix') return v.split('\n').some((ln) => ln.startsWith(f.open));
    return v.includes(entry.text || f.open);
  }
  function huaLie() {
    if (!lieRong || !caiDanEl) return;
    xiangLie = jiSuanXiangLie(caiDanEl);
    if (xuanIdx >= xiangLie.length) xuanIdx = 0;
    lieRong.textContent = '';
    xiangLie.forEach((x, i) => {
      const n = document.createElement('div');
      n.setAttribute('role', 'option');
      n.dataset.i = String(i);
      n.className = 'mdGsx' + (x.cancel || x.allMarks || x.cancelMark ? ' mdGsxQu' : '');
      const lab = document.createElement('span'); lab.className = 'mdGsxLabel'; lab.textContent = String(x.label);
      const hin = document.createElement('span'); hin.className = 'mdGsxHint'; hin.textContent = String(x.hint || '');
      n.append(lab, hin);
      n.onmousedown = (e) => { e.preventDefault(); e.stopPropagation(); };
      n.onclick = (e) => { e.preventDefault(); e.stopPropagation(); xuanIdx = Number(n.dataset.i); xuanZe(); };
      lieRong.appendChild(n);
    });
    huaXuan();
  }
  function kai(el) {
    guan(false);
    const st = stOf(el);
    st.a = el.selectionStart; st.b = el.selectionEnd;
    caiDanEl = el;
    souSuo = '';
    xuanIdx = 0;
    caiDan = document.createElement('div');
    caiDan.id = 'mdGeShiCaiDan';
    caiDan.setAttribute('role', 'listbox');
    souInput = document.createElement('input');
    souInput.type = 'text';
    souInput.placeholder = '搜索格式（直接打字）…';
    souInput.style.cssText = 'width:100%;box-sizing:border-box;margin:0 0 4px;padding:4px 6px;border:1px solid var(--line,#ddd);border-radius:5px;background:var(--bg,#fff);color:var(--ink,#222);font:inherit';
    souInput.addEventListener('input', () => { souSuo = souInput.value; xuanIdx = 0; huaLie(); });
    souInput.addEventListener('keydown', (e) => { e.stopPropagation(); }, false);
    caiDan.appendChild(souInput);
    lieRong = document.createElement('div');
    caiDan.appendChild(lieRong);
    document.body.appendChild(caiDan);
    const r = el.getBoundingClientRect();
    caiDan.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 280)) + 'px';
    caiDan.style.top = Math.min(r.bottom + 4, window.innerHeight - 340) + 'px';
    huaLie();
    /* R324⑤：开菜单即聚焦搜索框，字母直接进搜索 */
    try { souInput.focus({ preventScroll: true }); souInput.setSelectionRange(0, 0); } catch { /* noop */ }
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('mousedown', waiDian, true);
  }
  function xuanZe() {
    const x = xiangLie[xuanIdx];
    const el = caiDanEl;
    const st = el ? stOf(el) : null;
    const a = st ? st.a : 0, b = st ? st.b : 0;
    guan(false);
    if (!x || !el) return;
    el.focus();
    el.setSelectionRange(a, b);
    /* R324⑦：未挂覆盖层的输入面（如 nm 文件源码编辑器）仍按源码插入，保持旧行为 */
    if (!st.active && x.f && (x.f.kind === 'mark' || x.f.kind === 'block')) {
      if (x.f.kind === 'mark') {
        const mk = MARKER[x.f.mark] || '';
        const v = el.value;
        if (b > a) chaRu(el, mk + v.slice(a, b) + mk, a, b, b + mk.length * 2);
        else chaRu(el, mk + mk, a, b, a + mk.length);
      } else {
        const pre = BLOCK_PREFIX[x.f.block] || '';
        const ls = lineStartOf(el.value, a);
        if (pre && el.value.startsWith(pre, ls)) chaRu(el, '', ls, ls + pre.length, Math.max(ls, a - pre.length));
        else chaRu(el, pre, ls, ls, a + pre.length);
      }
      return;
    }
    if (x.allMarks) {
      const spans = st.spans.map((sp) => {
        const overlap = Math.min(sp.e, b) > Math.max(sp.s, a);
        if (!overlap) return sp;
        const m = Object.assign({}, sp.m);
        for (const k of Object.keys(m)) if (BY_MARK[k] || BY_BLOCK[k]) delete m[k];
        return { s: sp.s, e: sp.e, m };
      });
      st.spans = px(spans.filter((sp) => sp.e > sp.s && Object.keys(youXiaoMarks(sp.m)).length));
      hua(el);
      return;
    }
    if (x.cancelMark) {
      const k = x.cancelMark;
      if (b > a) {
        if (BY_BLOCK[k]) anBlock(el, k); else sheMarks(el, a, b, k, false);
      } else {
        st.wei = st.wei.filter((w) => w.key !== k);
        st.wei.push({ key: k, on: false, seq: ++st.seq });
      }
      return;
    }
    if (x.cancel) {
      const i = st.stack.indexOf(x.cancel);
      if (i >= 0) { st.stack.splice(i, 1); quXiaoChaRu(el, x.cancel); }
      return;
    }
    if (!x.f) return;
    if (x.f.kind === 'mark') {
      const k = x.f.mark;
      if (b > a) sheMarks(el, a, b, k, true);
      else {
        /* 光标已在同格式里 ⇒ 再选一次就是“结束这个格式” */
        const cur = marksOfCaret(el, a);
        if (cur[k]) { st.wei = st.wei.filter((w) => w.key !== k); st.wei.push({ key: k, on: false, seq: ++st.seq }); }
        else { st.wei = st.wei.filter((w) => w.key !== k); st.wei.push({ key: k, on: true, seq: ++st.seq }); }
      }
      return;
    }
    if (x.f.kind === 'block') { anBlock(el, x.f.block); return; }
    yingYongChaRu(el, x.f);
  }
  function onKey(e) {
    if (!caiDan) return;
    const inSou = e.target === souInput;
    let k = e.key;
    if (k === '，') k = ',';
    if (k === '。') k = '.';
    const yi = (d) => { e.preventDefault(); e.stopPropagation(); if (!xiangLie.length) return; xuanIdx = (xuanIdx + d + xiangLie.length) % xiangLie.length; huaXuan(); };
    /* 导航键：不论焦点在搜索框还是原输入框，都只翻页 */
    if (k === 'ArrowDown' || k === 'PageDown' || k === navKeys.down1 || k === navKeys.down2) { yi(1); return; }
    if (k === 'ArrowUp' || k === 'PageUp' || k === navKeys.up1 || k === navKeys.up2) { yi(-1); return; }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); e.stopPropagation(); xuanZe(); return; }
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); guan(true); return; }
    if (k === 'Control' || k === 'Alt' || k === 'Shift' || k === 'Meta' || k === 'CapsLock' || k === 'Tab') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (inSou) return;
    /* R324⑤：焦点不在搜索框时，字母/退格也一律送进搜索框（不关菜单、不漏字） */
    if (k === 'Backspace') {
      e.preventDefault(); e.stopPropagation();
      souInput.focus();
      souInput.value = souInput.value.slice(0, -1);
      souSuo = souInput.value; xuanIdx = 0; huaLie();
      return;
    }
    if (k.length === 1) {
      e.preventDefault(); e.stopPropagation();
      souInput.focus();
      souInput.value += k;
      souSuo = souInput.value; xuanIdx = 0; huaLie();
    }
  }

  /* ── 挂载：输入事件 + 滚动/尺寸同步（覆盖层必须时刻贴着 textarea） ── */
  function attach(el) {
    if (!el || el.dataset.mdGsBind === '1') return;
    el.dataset.mdGsBind = '1';
    const st = stOf(el);
    st.active = true;
    st.last = String(el.value || '');
    el.addEventListener('input', () => gengXin(el));
    el.addEventListener('scroll', () => duiQiCeng(el));
    try {
      const ro = new ResizeObserver(() => duiQiCeng(el));
      ro.observe(el);
      st.ro = ro;
    } catch { /* 老环境没有 ResizeObserver 就靠 scroll/resize */ }
    try {
      new MutationObserver(() => { if (st.spans.length) hua(el); }).observe(el, { attributes: true, attributeFilter: ['class'] });
    } catch { /* noop */ }
    hua(el);
  }
  try {
    window.addEventListener('resize', () => { for (const el of document.querySelectorAll('#shuRu, #shuRuB, #wenBen')) duiQiCeng(el); });
    document.addEventListener('scroll', () => { for (const el of document.querySelectorAll('#shuRu, #shuRuB, #wenBen')) duiQiCeng(el); }, true);
  } catch { /* noop */ }
  function ziDongGua(el) { if (el && (el.id === 'shuRu' || el.id === 'shuRuB')) attach(el); }
  try {
    document.addEventListener('focusin', (e) => ziDongGua(e.target));
    document.addEventListener('DOMContentLoaded', () => { ziDongGua(document.getElementById('shuRu')); });
    if (document.readyState !== 'loading') ziDongGua(document.getElementById('shuRu'));
  } catch { /* noop */ }

  window.warmyMdFormat = {
    FORMATS,
    isOpen: () => !!caiDan,
    open: kai,
    close: (el) => guan(!!el),
    toggle: (el) => { if (caiDan) guan(true); else kai(el); },
    setNavKeys: (p) => { navKeys = Object.assign({}, navKeys, p || {}); },
    getNavKeys: () => Object.assign({}, navKeys),
    stackOf: (el) => stOf(el).stack.slice(),
    refresh: () => { if (caiDan && caiDanEl) kai(caiDanEl); },
    attach,
    serialize: (el) => (el ? xulieHua(el) : ''),
    setValue,
    clear,
    isRich: (el) => !!(el && stOf(el).active),
    render: (el) => { if (el) hua(el); },
    /* R324⑦ 真机取证用：把当前候选列表与格式模型原样吐出来（只读，不改变行为） */
    applyMark: (el, key, on) => { sheMarks(el, el.selectionStart, el.selectionEnd, key, on !== false); return stOf(el).spans.length; },
    list: () => xiangLie.map((x) => ({ label: String(x.label || ''), cancelMark: x.cancelMark || '', block: (x.f && x.f.block) || '' })),
    debug: (el) => {
      const s = stOf(el);
      return {
        active: !!s.active, value: String(el.value || ''), last: String(s.last || ''),
        a: s.a, b: s.b, seq: s.seq, wei: s.wei.map((w) => ({ key: w.key, on: !!w.on })),
        spans: s.spans.map((x) => ({ s: x.s, e: x.e, m: Object.assign({}, x.m) })),
        ceng: !!(s.ceng && s.ceng.isConnected), disp: s.ceng ? String(s.ceng.style.display || '') : '',
        touMing: el.classList.contains('mdGsTouMing'),
      };
    },
  };
})();
