/**
 * 会话知识图谱 · 独立窗口（与 nm 查看器同款外观）。
 *
 * 缩放语义（R481 主人明确要求）：
 *   **字号恒定**，缩放只改变节点外框与布局间距 ⇒ 框变大能显示更多文字、框变小显示更少。
 *   字号 = 15px × 设置里的界面文字大小百分比（比聊天气泡基准 13px 略大），跟随设置变化。
 *   行数随框高自适应（至少 2 行），超出截断。
 *
 * 交互：左键节点=主题色光流（先上游父边、再沿下游到末端）；双击=折叠/展开子树；
 *       右键节点=外框膨胀显示全文；滚轮缩放；空白拖动平移；工具条「复位/展开」。
 * 配色：跟随主界面明暗（每 2s 拉主题与字号，变了才重绘）。
 */
(function () {
  'use strict';

  /* 基础尺寸（scale=1）；缩放只乘这些，不乘字号 */
  var NODE_W = 216, NODE_H = 80, NODE_GX = 92, NODE_GY = 26;
  var KUO_W = 430, KUO_H = 280;
  var JI_HE = 'set:';

  /* 主界面左上角「无限牛马」logo（只要图形不要文字），viewBox 140×100 */
  var LOGO_G = '<rect x="120" y="0" width="10" height="10" fill="#D2B48C"/><rect x="130" y="10" width="10" height="10" fill="#D2B48C"/><rect x="90" y="0" width="10" height="10" fill="#3E2723"/><rect x="100" y="0" width="10" height="10" fill="#3E2723"/><rect x="100" y="10" width="10" height="10" fill="#3E2723"/><rect x="110" y="10" width="10" height="10" fill="#8B5A2B"/><rect x="110" y="20" width="10" height="10" fill="#A0522D"/><rect x="120" y="20" width="10" height="10" fill="#A0522D"/><rect x="110" y="30" width="10" height="10" fill="#A0522D"/><rect x="120" y="30" width="10" height="10" fill="#A0522D"/><rect x="120" y="40" width="10" height="10" fill="#C19A6B"/><rect x="130" y="40" width="10" height="10" fill="#C19A6B"/><rect x="100" y="20" width="10" height="10" fill="#8B5A2B"/><rect x="100" y="30" width="10" height="10" fill="#8B5A2B"/><rect x="20" y="20" width="80" height="30" fill="#A0522D"/><rect x="90" y="50" width="10" height="15" fill="#8B5A2B"/><rect x="100" y="65" width="10" height="15" fill="#8B5A2B"/><rect x="70" y="50" width="10" height="30" fill="#8B5A2B"/><rect x="40" y="50" width="10" height="30" fill="#8B5A2B"/><rect x="20" y="50" width="10" height="15" fill="#8B5A2B"/><rect x="10" y="65" width="10" height="15" fill="#8B5A2B"/><rect x="10" y="30" width="10" height="10" fill="#3E2723"/><rect x="0" y="40" width="10" height="10" fill="#3E2723"/><rect x="0" y="50" width="10" height="10" fill="#3E2723"/><rect x="100" y="75" width="10" height="5" fill="#1A1A1A"/><rect x="70" y="75" width="10" height="5" fill="#1A1A1A"/><rect x="40" y="75" width="10" height="5" fill="#1A1A1A"/><rect x="10" y="75" width="10" height="5" fill="#1A1A1A"/>';

  var st = {
    nodes: [], edges: [], source: '', sessionId: '',
    collapsed: {}, kuo: {},
    scale: 1, tx: 18, ty: 18,
    pan: null, clickTimer: null, lastClickId: '',
    theme: null,
    zi: { fontSize: 100, fontFamily: '', fontWeight: 400 },
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  /** 当前缩放下的几何尺寸（字号不在其中） */
  function chiCun() {
    var s = st.scale;
    return { w: NODE_W * s, h: NODE_H * s, gx: NODE_GX * s, gy: NODE_GY * s, kw: KUO_W * s, kh: KUO_H * s };
  }
  /** 字号：比聊天气泡基准（13px）略大，取 15px 基准 × 用户界面文字百分比 */
  function ziHao() { return Math.max(8, Math.round(15 * (Number(st.zi.fontSize) || 100) / 100 * 10) / 10); }
  function hangGao() { return ziHao() * 1.35; }
  /** 行数随框高自适应：框变大显示更多行，字号不变 */
  function hangShu(h) { return Math.max(2, Math.floor((h - 16) / hangGao())); }

  /* ───────── 主题与字号：跟随主界面 ───────── */
  function yingYongZhuTi(zt) {
    if (!zt) return;
    var dark = String(zt.mode || 'dark') !== 'light';
    var r = document.documentElement;
    r.style.setProperty('--bg', dark ? '#171b22' : '#f5f6f8');
    r.style.setProperty('--panel', dark ? '#1b2029' : '#ffffff');
    r.style.setProperty('--fg', String(zt.ink || (dark ? '#e6e8ee' : '#1c2430')));
    r.style.setProperty('--accent', String(zt.accent || '#2f81f7'));
    r.style.setProperty('--line', dark ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)');
    document.body.classList.toggle('light', !dark);
    st.theme = zt;
  }
  function yingYongZi(zi) {
    if (!zi) return;
    st.zi = {
      fontSize: Math.max(15, Math.min(650, Number(zi.fontSize) || 100)),
      fontFamily: String(zi.fontFamily || ''),
      fontWeight: Number(zi.fontWeight) || 400,
    };
    var r = document.documentElement;
    r.style.setProperty('--tp-font', ziHao() + 'px');
    r.style.setProperty('--tp-lh', String(1.35));
    r.style.setProperty('--fw-ui', String(st.zi.fontWeight));
    if (st.zi.fontFamily) r.style.setProperty('--font-ui', JSON.stringify(st.zi.fontFamily) + ', "Segoe UI", "Microsoft YaHei", system-ui, sans-serif');
    else r.style.removeProperty('--font-ui');
  }

  /* ───────── 折叠 ───────── */
  function shouJi(root) {
    var next = {};
    st.edges.forEach(function (e) { (next[e.from] = next[e.from] || []).push(e.to); });
    var out = {}; out[root] = 1;
    var q = [root];
    while (q.length) {
      var k = q.pop();
      (next[k] || []).forEach(function (t) { if (!out[t]) { out[t] = 1; q.push(t); } });
    }
    return Object.keys(out);
  }
  function keJian() {
    var owner = {}, groups = {};
    Object.keys(st.collapsed).filter(function (x) { return st.collapsed[x]; }).forEach(function (r) {
      if (owner[r]) return;
      var set = shouJi(r);
      var sid = JI_HE + r;
      groups[sid] = set;
      set.forEach(function (id) { if (!owner[id]) owner[id] = sid; });
    });
    var byId = {};
    st.nodes.forEach(function (n) { byId[n.id] = n; });
    var nodes = [], have = {};
    st.nodes.forEach(function (n) {
      var o = owner[n.id];
      if (!o) { nodes.push(n); return; }
      if (!have[o]) {
        have[o] = 1;
        var gen = byId[o.slice(JI_HE.length)] || n;
        nodes.push({ id: o, ts: gen.ts, text: '', set: true });
      }
    });
    var edges = [], seen = {};
    st.edges.forEach(function (e) {
      var from = owner[e.from] || e.from, to = owner[e.to] || e.to;
      if (from === to) return;
      var k = from + '\u0000' + to;
      if (seen[k]) return;
      seen[k] = 1;
      edges.push({ from: from, to: to });
    });
    return { nodes: nodes, edges: edges, owner: owner, groups: groups };
  }

  /* ───────── 分层布局（尺寸随缩放，字号无关） ───────── */
  function buJu(nodes, edges) {
    var cc = chiCun();
    var ids = {}, next = {}, deg = {};
    nodes.forEach(function (n) { ids[n.id] = 1; next[n.id] = []; deg[n.id] = 0; });
    edges.forEach(function (e) {
      if (!ids[e.from] || !ids[e.to]) return;
      next[e.from].push(e.to); deg[e.to]++;
    });
    var lv = {};
    nodes.forEach(function (n) { lv[n.id] = 0; });
    var q = nodes.filter(function (n) { return deg[n.id] === 0; }).map(function (n) { return n.id; });
    var d = {};
    nodes.forEach(function (n) { d[n.id] = deg[n.id]; });
    while (q.length) {
      var k = q.shift();
      next[k].forEach(function (t) {
        lv[t] = Math.max(lv[t] || 0, (lv[k] || 0) + 1);
        d[t]--;
        if (d[t] === 0) q.push(t);
      });
    }
    var layers = {};
    nodes.forEach(function (n) { (layers[lv[n.id]] = layers[lv[n.id]] || []).push(n); });
    var pos = {};
    Object.keys(layers).sort(function (a, b) { return a - b; }).forEach(function (L) {
      layers[L].forEach(function (n, i) {
        pos[n.id] = { x: 30 + Number(L) * (cc.w + cc.gx), y: 30 + i * (cc.h + cc.gy) };
      });
    });
    return pos;
  }

  function luJing(nodeId, edges) {
    var shang = edges.filter(function (e) { return e.to === nodeId; });
    var next = {}, byKey = {};
    edges.forEach(function (e) {
      (next[e.from] = next[e.from] || []).push(e.to);
      byKey[e.from + '\u0000' + e.to] = e;
    });
    var out = shang.slice(), seen = {}; seen[nodeId] = 1;
    var q = [nodeId];
    while (q.length) {
      var k = q.shift();
      (next[k] || []).forEach(function (t) {
        var e = byKey[k + '\u0000' + t];
        if (e) out.push(e);
        if (!seen[t]) { seen[t] = 1; q.push(t); }
      });
    }
    return out;
  }

  /* ───────── 渲染 ───────── */
  function hua() {
    var svg = $('tuPuSvg');
    var empty = $('tuPuEmpty');
    var kb = keJian();
    var cc = chiCun();
    var srcEl = $('tuPuSrc'), cntEl = $('tuPuCount');
    if (srcEl) srcEl.textContent = st.edges.length ? (st.source === 'model' ? '语义推断' : '结构推断') : '';
    if (cntEl) cntEl.textContent = st.nodes.length ? (st.nodes.length + ' 个节点') : '';
    if (!kb.nodes.length) {
      svg.innerHTML = '';
      if (empty) { empty.textContent = '这个会话还没有用户对话'; empty.style.display = ''; }
      return;
    }
    if (empty) empty.style.display = 'none';
    var pos = buJu(kb.nodes, kb.edges);
    var acc = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f81f7';
    /* ★ 1:1 坐标系：viewBox = 容器 CSS 像素。
       以前用「内容包围盒」做 viewBox，浏览器会把整个 SVG 缩放以适配容器
       ⇒ 字号被二次缩放（这就是「字号还是不对」的真因）。现在 SVG 单位 = CSS 像素。 */
    var body = $('tuPuBody');
    var W = Math.max(1, body.clientWidth), H = Math.max(1, body.clientHeight);
    var defs = '<defs><marker id="tpArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="' + acc + '"/></marker></defs>';
    var ge = '';
    kb.edges.forEach(function (e, i) {
      var a = pos[e.from], b = pos[e.to];
      if (!a || !b) return;
      var x1 = a.x + cc.w, y1 = a.y + cc.h / 2, x2 = b.x, y2 = b.y + cc.h / 2;
      var mx = (x1 + x2) / 2;
      var d = 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + x2 + ',' + y2;
      ge += '<path class="tpEdge" data-i="' + i + '" d="' + d + '" fill="none" stroke="' + acc + '" stroke-width="1.6" opacity=".55" marker-end="url(#tpArrow)"/>';
    });
    var gn = '';
    kb.nodes.forEach(function (n) {
      var p = pos[n.id];
      if (!p) return;
      var kuo = !!st.kuo[n.id];
      var w = kuo ? cc.kw : cc.w, h = kuo ? cc.kh : cc.h;
      var rows = hangShu(h);
      gn += '<g class="tpNode" data-id="' + esc(n.id) + '" transform="translate(' + p.x + ',' + p.y + ')" tabindex="0">';
      gn += '<rect class="tpBox" width="' + w + '" height="' + h + '" rx="' + (10 * st.scale) + '" fill="var(--panel)" stroke="' + acc + '" stroke-width="1.6"/>';
      if (n.set) {
        /* 折叠簇：用主界面左上角的无限牛马 logo（只图形无文字），随框缩放 */
        var ls = Math.min(w / 140, h / 100) * 0.62;
        gn += '<g class="tpNiuma" transform="translate(' + (w / 2 - 70 * ls) + ',' + (h / 2 - 50 * ls) + ') scale(' + ls + ')">' + LOGO_G + '</g>';
      } else {
        /* 字号恒定：不乘 scale；行数随框高自适应，超出截断 */
        gn += '<foreignObject x="10" y="8" width="' + (w - 20) + '" height="' + (h - 16) + '">'
          + '<div xmlns="http://www.w3.org/1999/xhtml" class="tpText' + (kuo ? ' kuo' : '') + '" style="-webkit-line-clamp:' + rows + '">'
          + esc(n.text) + '</div></foreignObject>';
      }
      gn += '</g>';
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML = defs + '<g class="tpView">' + ge + gn + '</g>';
    bianHuan();
  }

  /** 只做平移；缩放已体现在布局尺寸里，**不再用 transform scale**（那会把文字一起缩放） */
  function bianHuan() {
    var g = document.querySelector('.tpView');
    if (g) g.setAttribute('transform', 'translate(' + st.tx + ',' + st.ty + ')');
  }

  function liuDong(nodeId) {
    var svg = $('tuPuSvg');
    svg.querySelectorAll('.tpEdge').forEach(function (p) { p.classList.remove('flow'); p.style.animationDelay = ''; p.style.opacity = ''; });
    var kb = keJian();
    var lu = luJing(nodeId, kb.edges);
    var idx = {};
    kb.edges.forEach(function (e, i) { idx[e.from + '\u0000' + e.to] = i; });
    lu.forEach(function (e, k) {
      var i = idx[e.from + '\u0000' + e.to];
      if (i == null) return;
      var p = svg.querySelector('.tpEdge[data-i="' + i + '"]');
      if (!p) return;
      p.style.opacity = '1';
      p.classList.add('flow');
      p.style.animationDelay = (k * 0.16) + 's';
    });
    var on = {};
    lu.forEach(function (e) { on[e.from] = 1; on[e.to] = 1; });
    svg.querySelectorAll('.tpNode').forEach(function (g) { g.classList.toggle('on', !!on[g.getAttribute('data-id')]); });
  }

  function toggleZheDie(id) {
    if (!id) return;
    if (id.indexOf(JI_HE) === 0) delete st.collapsed[id.slice(JI_HE.length)];
    else if (st.collapsed[id]) delete st.collapsed[id];
    else st.collapsed[id] = true;
    hua();
  }
  function toggleKuo(id) {
    if (!id || id.indexOf(JI_HE) === 0) return;
    if (st.kuo[id]) delete st.kuo[id]; else st.kuo[id] = 1;
    hua();
  }

  /* ───────── 事件 ───────── */
  function bang() {
    var svg = $('tuPuSvg');
    svg.addEventListener('mousedown', function (e) {
      if (e.target.closest('.tpNode')) return;
      st.pan = { x: e.clientX, y: e.clientY, tx: st.tx, ty: st.ty };
      e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (!st.pan) return;
      st.tx = st.pan.tx + (e.clientX - st.pan.x);
      st.ty = st.pan.ty + (e.clientY - st.pan.y);
      bianHuan();
    });
    window.addEventListener('mouseup', function () { st.pan = null; });
    svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      var old = st.scale;
      var next = Math.max(0.35, Math.min(2.4, old * (e.deltaY < 0 ? 1.12 : 0.89)));
      if (next === old) return;
      /* ★以鼠标为中心：1:1 坐标系下，先算鼠标处的内容坐标，再反推新平移量 */
      var r = svg.getBoundingClientRect();
      var mx = e.clientX - r.left, my = e.clientY - r.top;
      var cx = (mx - st.tx) / old, cy = (my - st.ty) / old;
      st.scale = next;
      st.tx = mx - cx * next;
      st.ty = my - cy * next;
      hua();   /* 重绘布局：框与间距变，字号不变 */
    }, { passive: false });

    svg.addEventListener('mousemove', function (e) {
      var tip = $('tuPuTip');
      var g = e.target.closest && e.target.closest('.tpNode');
      if (!g) { tip.style.display = 'none'; return; }
      var id = g.getAttribute('data-id') || '';
      if (id.indexOf(JI_HE) === 0) { tip.textContent = '已折叠的对话集合'; tip.style.display = ''; return; }
      var n = null;
      st.nodes.forEach(function (x) { if (x.id === id) n = x; });
      if (!n) return;
      tip.textContent = String(n.text || '').slice(0, 600);
      tip.style.display = '';
      var r = $('tuPuBody').getBoundingClientRect();
      tip.style.left = Math.max(8, Math.min(r.width - 300, e.clientX - r.left + 12)) + 'px';
      tip.style.top = Math.max(8, Math.min(r.height - 140, e.clientY - r.top + 12)) + 'px';
    });
    svg.addEventListener('mouseleave', function () { $('tuPuTip').style.display = 'none'; });

    svg.addEventListener('click', function (e) {
      var g = e.target.closest && e.target.closest('.tpNode');
      if (!g) return;
      var id = g.getAttribute('data-id') || '';
      if (st.clickTimer && st.lastClickId === id) {
        clearTimeout(st.clickTimer); st.clickTimer = null; st.lastClickId = '';
        toggleZheDie(id);
        return;
      }
      st.lastClickId = id;
      st.clickTimer = setTimeout(function () {
        st.clickTimer = null; st.lastClickId = '';
        if (id.indexOf(JI_HE) !== 0) liuDong(id);
      }, 230);
    });
    svg.addEventListener('contextmenu', function (e) {
      var g = e.target.closest && e.target.closest('.tpNode');
      if (!g) return;
      e.preventDefault();
      toggleKuo(g.getAttribute('data-id') || '');
    });
    svg.addEventListener('keydown', function (e) {
      var g = document.activeElement && document.activeElement.closest && document.activeElement.closest('.tpNode');
      if (!g) return;
      if (e.key === 'Enter') liuDong(g.getAttribute('data-id') || '');
      if (e.key === ' ') { e.preventDefault(); toggleZheDie(g.getAttribute('data-id') || ''); }
    });

    $('anNiuFuWei').addEventListener('click', function () { st.scale = 1; st.tx = 18; st.ty = 18; hua(); });
    $('anNiuZhanKai').addEventListener('click', function () { st.collapsed = {}; st.kuo = {}; hua(); });
    $('anNiuZuiXiao').addEventListener('click', function () { try { window.warmy.winMinimize(); } catch (e) { /* noop */ } });
    $('anNiuZuiDa').addEventListener('click', function () { try { window.warmy.winMaximize(); } catch (e) { /* noop */ } });
    $('anNiuGuanBi').addEventListener('click', function () { try { window.warmy.winClose(); } catch (e) { /* noop */ } });
  }

  /* ───────── 启动 ───────── */
  function jiaZai() {
    var api = window.warmy;
    if (!api || typeof api.tuPuQuShuJu !== 'function') return;
    api.tuPuQuShuJu({}).then(function (r) {
      if (!r || !r.ok) return;
      st.nodes = Array.isArray(r.nodes) ? r.nodes : [];
      st.edges = Array.isArray(r.edges) ? r.edges : [];
      st.source = String(r.source || 'heuristic');
      st.sessionId = String(r.sessionId || '');
      st.collapsed = {}; st.kuo = {};
      yingYongZhuTi(r.theme);
      yingYongZi(r.zi);
      hua();
    }).catch(function () { /* 拉不到就保持空态 */ });
  }

  bang();
  yingYongZi(st.zi);
  jiaZai();
  /* 容器尺寸变了要重算 viewBox（1:1 坐标系） */
  try { window.addEventListener('resize', function () { hua(); }); } catch (e) { /* noop */ }
  try { window.warmy.onTuPuShuaXin?.(function () { jiaZai(); }); } catch (e) { /* noop */ }
  /* 主题与字号自动跟随：只拉这两项，变了才重绘 */
  setInterval(function () {
    var api = window.warmy;
    if (!api || typeof api.tuPuQuShuJu !== 'function') return;
    api.tuPuQuShuJu({ onlyTheme: true }).then(function (r) {
      if (!r || !r.ok) return;
      var a = st.theme || {}, z = st.zi || {};
      var themeBian = r.theme && (String(r.theme.mode) !== String(a.mode) || String(r.theme.accent) !== String(a.accent) || String(r.theme.ink || '') !== String(a.ink || ''));
      var ziBian = r.zi && (Number(r.zi.fontSize) !== Number(z.fontSize) || String(r.zi.fontFamily || '') !== String(z.fontFamily || '') || Number(r.zi.fontWeight) !== Number(z.fontWeight));
      if (themeBian) yingYongZhuTi(r.theme);
      if (ziBian) yingYongZi(r.zi);
      if (themeBian || ziBian) hua();
    }).catch(function () { /* noop */ });
  }, 2000);
})();
