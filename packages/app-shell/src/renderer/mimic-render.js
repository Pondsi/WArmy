/**
 * mimic-render.js —— 拟态 2D/3D 外观渲染 + 动作系统（R218+）
 *
 * 形态：
 *  · 2D：静态图 / 精灵图 / 程序化 SVG 角色（手捏参数渲染成 SVG）
 *  · 3D：three.js 程序化 Q 版角色（骨骼 Group：头/身/四肢/尾/耳/嘴/眼）+ 关键帧动作
 *
 * 动作系统：
 *  · idle 自动：呼吸 / 眨眼 / 随机小动作（状态机）
 *  · 说话口型：语音播放 / ASR 期间嘴部开合
 *  · 触发动作：window.__mimicDongZuo('id') 播放一次（触发词 / AI 判断 / 事件）
 *  · 动作库：内置 ~100 条（基础动作 × 幅度/速度变体），2D 用 CSS/图层变换、3D 用骨骼关键帧
 *
 * 数据流：外观定义（settings.mimicAppearance）经主进程下发到拟态窗口（warmy:mimicSetTi 扩展），
 * 本文件只负责"给定外观定义 → 渲染 + 播放动作"。
 */
(function () {
  'use strict';

  /* R346：画布尺寸随窗口（与主界面窗口同逻辑）动态读取，不再写死 240×260 */
  let W = 240, H = 260;
  function duQuChiCun() {
    const el = document.getElementById('stage');
    W = (el && el.clientWidth) || window.innerWidth || 240;
    H = (el && el.clientHeight) || window.innerHeight || 260;
  }
  /** R346：按当前画布宽高把模型_fit 到约 92% 高/宽（取较紧者），跨分辨率自适应 */
  function fitCamera() {
    if (!renderer || !camera) return;
    duQuChiCun();
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const THREE = window.THREE;
    const muBiao = gltfRoot || boneRoot;
    let mh = 2.2, mw = 1.4;
    if (muBiao && THREE) {
      const b = new THREE.Box3().setFromObject(muBiao);
      const s = new THREE.Vector3(); b.getSize(s);
      if (s.y > 0.01) mh = s.y;
      if (s.x > 0.01) mw = s.x;
    }
    const vFov = camera.fov * Math.PI / 180;
    /* R347：模型占窗口高度约一半（46%），并锚定到窗口左下角（默认位置左下角） */
    const FILL = 0.46, MARGIN = 0.04;
    const d = Math.max((mh / 2) / Math.tan(vFov / 2) / FILL, 1.2);
    const vh = 2 * d * Math.tan(vFov / 2);
    const vw = vh * camera.aspect;
    if (muBiao) { try { muBiao.position.x = -(vw / 2 - mw / 2 - vw * MARGIN); } catch { /* noop */ } }
    const lookY = mh * 0.5 + (vh / 2 - mh / 2 - vh * MARGIN);
    camera.position.set(0, lookY, d);
    camera.lookAt(0, lookY, 0);
    camera.updateProjectionMatrix();
    tongBuBenTiKuang();
  }
  /** R346：把模型投影包围盒同步到 #pet（拖动/悬停/命中矩形），保证穿透区=模型外 */
  let lastPetKuang = '';
  let petKuangTick = 0;
  function tongBuBenTiKuang() {
    const THREE = window.THREE;
    const muBiao = gltfRoot || boneRoot;
    const pet = document.getElementById('pet');
    if (!THREE || !muBiao || !pet || !camera) return;
    const b = new THREE.Box3().setFromObject(muBiao);
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const v = new THREE.Vector3();
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
      v.project(camera);
      const px = (v.x * 0.5 + 0.5) * W, py = (-v.y * 0.5 + 0.5) * H;
      minX = Math.min(minX, px); maxX = Math.max(maxX, px);
      minY = Math.min(minY, py); maxY = Math.max(maxY, py);
    }
    const k = [Math.round(minX), Math.round(minY), Math.round(maxX - minX), Math.round(maxY - minY)].join(',');
    if (k === lastPetKuang) return;
    lastPetKuang = k;
    pet.style.left = Math.round(minX) + 'px';
    pet.style.top = Math.round(minY) + 'px';
    pet.style.width = Math.max(40, Math.round(maxX - minX)) + 'px';
    pet.style.height = Math.max(40, Math.round(maxY - minY)) + 'px';
    pet.style.bottom = 'auto';
    pet.style.transform = 'none';
    try { window.__shangBaoBenTi && window.__shangBaoBenTi(); } catch { /* noop */ }
  }
  window.addEventListener('resize', () => { try { fitCamera(); } catch { /* noop */ } }, { passive: true });

  /* ══ R346：二次物理（弹簧骨）——头发/裙/袖/耳/胸 随父骨运动惯性摆动，verlet 弹簧-阻尼 ══ */
  let springs = [];
  function initSprings() {
    springs = [];
    if (!gltfRoot || !window.THREE) return;
    const THREE = window.THREE;
    gltfRoot.traverse((o) => {
      if (o.isBone && /^spr_/.test(o.name)) {
        springs.push({ b: o, rest: o.quaternion.clone(), ax: 0, az: 0, vx: 0, vz: 0, pp: new THREE.Vector3(), pv: new THREE.Vector3(), init: false });
      }
    });
  }
  function updateSprings(dt) {
    const THREE = window.THREE;
    if (!THREE || !springs.length) return;
    const d = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const wp = new THREE.Vector3(), vel = new THREE.Vector3(), acc = new THREE.Vector3();
    const e = new THREE.Euler(), q = new THREE.Quaternion();
    for (const s of springs) {
      const p = s.b.parent;
      if (!p) continue;
      p.getWorldPosition(wp);
      if (!s.init) { s.pp.copy(wp); s.init = true; continue; }
      vel.copy(wp).sub(s.pp).divideScalar(d);
      acc.copy(vel).sub(s.pv).divideScalar(d);
      s.pv.copy(vel); s.pp.copy(wp);
      /* 惯性驱动 + 轻微重力下垂，限幅防炸 */
      const driveX = THREE.MathUtils.clamp(-acc.z * 0.015 + 0.02, -0.6, 0.6);
      const driveZ = THREE.MathUtils.clamp(acc.x * 0.015, -0.6, 0.6);
      const k = 42, damp = 6.5;
      s.vx += (-k * s.ax - damp * s.vx + driveX * k) * d;
      s.vz += (-k * s.az - damp * s.vz + driveZ * k) * d;
      s.ax = THREE.MathUtils.clamp(s.ax + s.vx * d, -0.35, 0.35);
      s.az = THREE.MathUtils.clamp(s.az + s.vz * d, -0.35, 0.35);
      e.set(s.ax, 0, s.az);
      q.setFromEuler(e);
      s.b.quaternion.copy(s.rest).multiply(q);
    }
  }

  /* ── 2D：程序化 SVG 角色（手捏参数化） ─────────────────────────────── */
  const ER_XING = ['yuan', 'xiao', 'qiao', 'hei', 'xing'];
  const ZUI_XING = ['xiao', 'wei', 'kai', 'qiao', 'ping'];

  /** 用外观参数生成 SVG（body 主色/副色 + 眼/嘴/耳/尾等部件） */
  /* R222 项9：Q 版形象重绘 —— 大头小身 + 高光眼睛 + 腮红 + w 嘴 + 内耳/尾巴/脚掌，参数不变 */
  function hua2DSvg(a) {
    /* R223 项8：预设角色成品 SVG 直通（主窗口下发 a.svg） */
    if (a && a.svg) return a.svg;
    const zhu = a.zhuSe || '#f4a460', fu = a.fuSe || '#e8e0d0', yanSe = a.yanSe || '#2b2b2b', hong = a.hongSe || '#e05a5a';
    const er = a.erDuo !== false, wei = a.weiBa !== false;
    const yan = {
      yuan: '<circle cx="86" cy="96" r="8" fill="' + yanSe + '"/><circle cx="134" cy="96" r="8" fill="' + yanSe + '"/><circle cx="83.5" cy="93" r="2.8" fill="#fff"/><circle cx="131.5" cy="93" r="2.8" fill="#fff"/><circle cx="88" cy="99" r="1.2" fill="#fff" opacity=".8"/><circle cx="136" cy="99" r="1.2" fill="#fff" opacity=".8"/>',
      xiao: '<circle cx="86" cy="96" r="6" fill="' + yanSe + '"/><circle cx="134" cy="96" r="6" fill="' + yanSe + '"/><circle cx="84" cy="94" r="2" fill="#fff"/><circle cx="132" cy="94" r="2" fill="#fff"/>',
      qiao: '<path d="M78 97 q8 -9 16 0" stroke="' + yanSe + '" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M126 97 q8 -9 16 0" stroke="' + yanSe + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
      hei: '<circle cx="86" cy="96" r="9.5" fill="' + yanSe + '"/><circle cx="134" cy="96" r="9.5" fill="' + yanSe + '"/><circle cx="83" cy="92.5" r="3.2" fill="#fff"/><circle cx="131" cy="92.5" r="3.2" fill="#fff"/><circle cx="89" cy="99" r="1.5" fill="#fff" opacity=".85"/><circle cx="137" cy="99" r="1.5" fill="#fff" opacity=".85"/>',
      xing: '<path d="M86 87 l2.6 5.4 6 .8 -4.4 4.2 1.1 5.9 -5.3 -2.9 -5.3 2.9 1.1 -5.9 -4.4 -4.2 6 -.8z" fill="' + yanSe + '"/><path d="M134 87 l2.6 5.4 6 .8 -4.4 4.2 1.1 5.9 -5.3 -2.9 -5.3 2.9 1.1 -5.9 -4.4 -4.2 6 -.8z" fill="' + yanSe + '"/>',
    };
    const zui = {
      xiao: '<path d="M102 118 q4 5 8 0 q4 5 8 0" stroke="' + hong + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
      wei: '<path d="M101 116 q9 10 18 0 q-9 3 -18 0z" fill="' + hong + '"/><ellipse cx="110" cy="121" rx="4" ry="2.4" fill="#ff9d9d"/>',
      kai: '<ellipse cx="110" cy="120" rx="7" ry="5.5" fill="' + hong + '"/><ellipse cx="110" cy="123" rx="4" ry="2.5" fill="#ff9d9d"/>',
      qiao: '<path d="M103 118 q8 5 15 -2" stroke="' + hong + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
      ping: '<line x1="102" y1="119" x2="118" y2="119" stroke="' + hong + '" stroke-width="2.2" stroke-linecap="round"/>',
    };
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220">' +
      (wei ? '<path d="M150 170 q30 4 36 -16 q5 -18 -16 -16 q-10 1 -12 8" fill="' + fu + '"/>' : '') +
      '<ellipse cx="110" cy="164" rx="40" ry="30" fill="' + zhu + '"/>' +
      '<ellipse cx="110" cy="170" rx="26" ry="20" fill="' + fu + '"/>' +
      '<ellipse cx="88" cy="194" rx="12" ry="7" fill="' + zhu + '"/><ellipse cx="132" cy="194" rx="12" ry="7" fill="' + zhu + '"/>' +
      (er ? '<path d="M60 64 Q50 14 96 40 Q74 46 66 66z" fill="' + zhu + '"/><path d="M64 56 Q60 28 88 44 Q74 48 68 60z" fill="' + fu + '"/><path d="M160 64 Q170 14 124 40 Q146 46 154 66z" fill="' + zhu + '"/><path d="M156 56 Q160 28 132 44 Q146 48 152 60z" fill="' + fu + '"/>' : '') +
      '<circle cx="110" cy="96" r="56" fill="' + zhu + '"/>' +
      '<ellipse cx="92" cy="66" rx="16" ry="9" fill="#ffffff" opacity=".16" transform="rotate(-18 92 66)"/>' +
      '<ellipse cx="110" cy="114" rx="32" ry="24" fill="' + fu + '" opacity=".9"/>' +
      (yan[a.yanXing] || yan.yuan) +
      '<circle cx="70" cy="112" r="7" fill="' + hong + '" opacity=".4"/><circle cx="150" cy="112" r="7" fill="' + hong + '" opacity=".4"/>' +
      '<ellipse cx="110" cy="108" rx="4" ry="3" fill="' + hong + '"/>' +
      (zui[a.zuiXing] || zui.xiao) +
      '</svg>';
  }

  /* ── 3D：three.js Q 版角色（程序化骨骼） ───────────────────────────── */
  let renderer = null, scene = null, camera = null, sanD = null;
  let boneRoot = null; // Group：身体骨架（头/身/四肢/尾/耳/嘴/眼）
  const BONE = {};     // 命名骨骼节点
  let bodyColor = 0xf4a460, clothColor = 0xe8e0d0, skinColor = 0xf4a460;

  /** 初始化 3D：创建 canvas + 场景 + 角色（外观参数 a） */
  function init3D(a) {
    if (!window.THREE) return false;
    const THREE = window.THREE;
    if (!sanD) {
      sanD = document.createElement('canvas');
      sanD.id = 'tiSanD';
      /* R346：画布铺满整个形象窗（与主窗同尺寸逻辑），#pet 只作模型命中/拖动矩形 */
      sanD.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none';
      (document.getElementById('stage') || document.getElementById('pet')).appendChild(sanD);
      renderer = new THREE.WebGLRenderer({ canvas: sanD, alpha: true, antialias: true });
      renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      duQuChiCun();
      renderer.setSize(W, H, false);
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 100);
      camera.position.set(0, 1.5, 7.4);
      camera.lookAt(0, 1.2, 0);
      scene.add(new THREE.AmbientLight(0xffffff, 1.35));
      const d = new THREE.DirectionalLight(0xffffff, 0.9);
      d.position.set(3, 5, 4);
      scene.add(d);
      const d2 = new THREE.DirectionalLight(0xffffff, 0.35);
      d2.position.set(-3, 2, -2);
      scene.add(d2);
    }
    // 骨架：body(身) > 头/左臂/右臂/左腿/右腿/尾；头 > 左耳/右耳/嘴/左眼/右眼
    const g = (c, s, x, y, z) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 16), new THREE.MeshStandardMaterial({ color: c }));
      m.position.set(x, y, z);
      return m;
    };
    if (boneRoot) scene.remove(boneRoot);
    boneRoot = new THREE.Group();
    bodyColor = a.zhuSe ? parseInt(a.zhuSe.replace('#', ''), 16) : 0xf4a460;
    clothColor = a.fuSe ? parseInt(a.fuSe.replace('#', ''), 16) : 0xe8e0d0;
    skinColor = bodyColor;
    // 身体（胶囊状：两球+柱）
    const body = new THREE.Group();
    body.add(g(clothColor, 0.62, 0, 0, 0));
    const tui = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 1.0, 14), new THREE.MeshStandardMaterial({ color: clothColor }));
    tui.position.y = -0.95;
    body.add(tui);
    const zhuang = a.zhuang || 1; // 胖瘦
    body.scale.set(zhuang, 1, zhuang);
    // 头
    const tou = new THREE.Group();
    tou.add(g(bodyColor, 0.68 * (a.touDa || 1), 0, 0.6, 0));
    // 耳朵
    const erN = (a.erDuo !== false);
    const earL = g(clothColor, 0.2, -0.55, 0.9, 0); earL.scale.set(0.7, 1.3, 0.6);
    const earR = g(clothColor, 0.2, 0.55, 0.9, 0); earR.scale.set(0.7, 1.3, 0.6);
    if (erN) { tou.add(earL); tou.add(earR); }
    // 嘴（可动的半圆盘，位于头前下方）
    const zui = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe05a5a }));
    zui.position.set(0, 0.28, 0.62);
    tou.add(zui);
    // 眼（白色+黑瞳）
    const yanM = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    yanM.position.set(-0.24, 0.78, 0.6);
    const yanR = yanM.clone(); yanR.position.x = 0.24;
    const tong = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2b2b2b }));
    tong.position.set(0, 0.78, 0.72);
    const tong2 = tong.clone(); tong2.position.x = 0.48;
    tong.position.x = -0.24;
    tou.add(yanM, yanR, tong, tong2);
    tou.position.y = 1.55;
    // 四肢
    const armL = g(clothColor, 0.24, -0.78, 0.35, 0); armL.scale.set(0.8, 1.6, 0.8);
    const armR = g(clothColor, 0.24, 0.78, 0.35, 0); armR.scale.set(0.8, 1.6, 0.8);
    const legL = g(clothColor, 0.26, -0.3, -1.5, 0); legL.scale.set(0.85, 1.5, 0.85);
    const legR = g(clothColor, 0.26, 0.3, -1.5, 0); legR.scale.set(0.85, 1.5, 0.85);
    // 尾（可摇：细长组）
    const weiG = new THREE.Group();
    const weiM = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.16, 1.1, 8), new THREE.MeshStandardMaterial({ color: clothColor }));
    weiM.position.y = -0.55;
    weiG.add(weiM);
    weiG.position.set(0, -0.2, 0.62);
    if (a.weiBa !== false) body.add(weiG);
    /* R223 项8：角色特征 —— logo牛马（鬃毛/吻部/蹄子/深色尾）与牛马娘（发盖刘海双马尾/连衣裙/马耳）。
       附加网格全部挂头/身/腿骨骼 ⇒ 动作系统照常驱动。 */
    if (String(a.teZheng || '') === 'niuMa') {
      const zong = a.zongSe ? parseInt(String(a.zongSe).replace('#', ''), 16) : 0x3E2723;
      const wen = a.wenSe ? parseInt(String(a.wenSe).replace('#', ''), 16) : 0xC19A6B;
      const ti = a.tiSe ? parseInt(String(a.tiSe).replace('#', ''), 16) : 0x1A1A1A;
      const zongM = new THREE.MeshStandardMaterial({ color: zong });
      [[0, 1.18, -0.34], [0, 1.22, -0.12], [0, 1.2, 0.1], [0, 1.1, 0.3], [0, 0.98, 0.48]].forEach((p) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), zongM);
        m.position.set(p[0], p[1], p[2]); m.scale.set(1, 0.85, 1); m.userData.buWei = '鬃毛'; tou.add(m);
      });
      const wenM = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), new THREE.MeshStandardMaterial({ color: wen }));
      wenM.position.set(0, 0.3, 0.6); wenM.scale.set(1.25, 0.8, 0.85); tou.add(wenM);
      const biKong = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), zongM);
      biKong.position.set(-0.08, 0.32, 0.78);
      const biKong2 = biKong.clone(); biKong2.position.x = 0.08;
      tou.add(biKong, biKong2);
      wenM.userData.buWei = '鼻子'; biKong.userData.buWei = '鼻子'; biKong2.userData.buWei = '鼻子';
      zui.visible = false; /* 马脸用吻部+鼻孔，不收红嘴 */
      const tiM = new THREE.MeshStandardMaterial({ color: ti });
      const hoofL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), tiM);
      hoofL.position.set(0, -0.3, 0); hoofL.scale.set(1.2, 0.7, 1.2); hoofL.userData.buWei = '蹄子'; legL.add(hoofL);
      const hoofR = hoofL.clone(); hoofR.userData.buWei = '蹄子'; legR.add(hoofR);
      earL.material = new THREE.MeshStandardMaterial({ color: bodyColor });
      earL.scale.set(0.6, 1.7, 0.5);
      earR.material = earL.material; earR.scale.set(0.6, 1.7, 0.5);
      weiM.material = zongM;
    }
    if (String(a.teZheng || '') === 'niuMaNiang') {
      const fa = a.faSe ? parseInt(String(a.faSe).replace('#', ''), 16) : 0x5a3a22;
      const qun = a.qunSe ? parseInt(String(a.qunSe).replace('#', ''), 16) : 0xA0522D;
      const faM = new THREE.MeshStandardMaterial({ color: fa });
      const faMao = new THREE.Mesh(new THREE.SphereGeometry(0.72 * (a.touDa || 1), 20, 16), faM);
      faMao.position.set(0, 0.72, -0.14); faMao.scale.set(1.04, 1.02, 1); faMao.userData.buWei = '头发'; tou.add(faMao);
      [[-0.26, 1.02, 0.52], [0, 1.08, 0.56], [0.26, 1.02, 0.52]].forEach((p) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), faM);
        m.position.set(p[0], p[1], p[2]); m.scale.set(1.15, 0.8, 0.7); m.userData.buWei = '头发'; tou.add(m);
      });
      const binL = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), faM);
      binL.position.set(-0.72, 0.28, -0.05); binL.scale.set(0.55, 1.9, 0.55); binL.userData.buWei = '头发'; tou.add(binL);
      const binR = binL.clone(); binR.position.x = 0.72; binR.userData.buWei = '头发'; tou.add(binR);
      earL.material = faM; earL.position.set(-0.42, 1.28, -0.05); earL.scale.set(0.55, 1.5, 0.45);
      earR.material = faM; earR.position.set(0.42, 1.28, -0.05); earR.scale.set(0.55, 1.5, 0.45);
      const qunM = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.88, 1.15, 18), new THREE.MeshStandardMaterial({ color: qun }));
      qunM.position.y = -0.82; qunM.userData.buWei = '裙子'; body.add(qunM);
      const qunBian = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.9, 0.12, 18), faM);
      qunBian.position.y = -1.36; qunBian.userData.buWei = '裙子'; body.add(qunBian);
      armL.material = new THREE.MeshStandardMaterial({ color: bodyColor });
      armR.material = armL.material;
      legL.material = armL.material; legR.material = armL.material;
      const xieL = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), faM);
      xieL.position.set(0, -0.3, 0); xieL.scale.set(1.2, 0.7, 1.2); xieL.userData.buWei = '鞋子'; legL.add(xieL);
      const xieR = xieL.clone(); xieR.userData.buWei = '鞋子'; legR.add(xieR);
      weiM.material = faM;
      yanM.scale.set(1.15, 1.25, 1); yanR.scale.set(1.15, 1.25, 1);
    }
    body.add(tou, armL, armR, legL, legR);
    boneRoot.add(body);
    scene.add(boneRoot);
    // 命名骨骼（动作系统用）
    BONE.body = body; BONE.tou = tou; BONE.armL = armL; BONE.armR = armR;
    BONE.legL = legL; BONE.legR = legR; BONE.wei = weiG; BONE.zui = zui;
    BONE.yanL = yanM; BONE.yanR = yanR; BONE.earL = earL; BONE.earR = earR;
    BONE.root = boneRoot;
    /* R223 项9：部位标签 —— 左键射线反馈用（细部位优先，粗部位按骨骼归属兜底） */
    yanM.userData.buWei = '眼睛'; yanR.userData.buWei = '眼睛';
    tong.userData.buWei = '眼睛'; tong2.userData.buWei = '眼睛';
    earL.userData.buWei = '耳朵'; earR.userData.buWei = '耳朵';
    zui.userData.buWei = '嘴巴';
    return true;
  }

  /* ── 动作系统 ──────────────────────────────────────────────────────── */
  /** 当前形态：2d / 3d */
  let xingTai = '2d';
  /** 播放中的动作（每个动作 = 一组骨骼目标 + 时长 + 缓动） */
  let dongZuoQian = null;   // 队列
  let dongZuoZhengZai = null;
  let dongZuoKaiShi = 0;
  const base = {};          // 骨骼基准姿态
  /** 口型：说话时嘴开合 */
  let kouXingOn = false, kouXingFeng = 0;

  /** 动作定义表：id → { ming, lei, shi: {骨骼/图层目标} 或 函数, ms, fanFu?, zhiLing? } */
  const DONG_ZUO = {};
  /* R223 项7：禁用（未选中）动作表 —— 主窗口网格切换后随轮询跟上，内置/外部同口径 */
  let jinYongDongZuo = {};
  function gengXinJinYongBiao() {
    try {
      if (!window.warmyMimic || !window.warmyMimic.dongZuoLieBiao) return;
      window.warmyMimic.dongZuoLieBiao().then((r) => {
        try {
          const biao = {};
          for (const x of ((r && r.items) || [])) { if (x && x.enabled === false) biao[String(x.id)] = true; }
          jinYongDongZuo = biao;
          /* R501：呼吸+眨眼都禁→CSS 常驻动画也停（非精灵态同样静） */
          try { const el = document.getElementById('dongZuo'); if (el) el.classList.toggle('quanJin', !!(biao.huXi && biao.zhaYan)); } catch { /* noop */ }
        } catch { /* noop */ }
      }).catch(() => { /* noop */ });
    } catch { /* noop */ }
  }

  /** 注册动作（程序化：关键帧目标） */
  function dingDongZuo(id, ming, lei, targets, ms, zhiLing) {
    DONG_ZUO[id] = { ming, lei, t: targets, ms, zhiLing };
  }

  /* 基础动作（3D 骨骼目标；2D 走图层变换） */
  function jiChuDongZuo() {
    const z = (obj, key, val) => { if (!BONE[obj]) return null; return { obj: BONE[obj], key, val }; };
    const li = [];
    // 呼吸（身/头轻微上下）
    li.push(dingDongZuo('huXi', '呼吸', 'idle', [
      { obj: 'body', key: 'position.y', from: 0, to: 0.06, ms: 900, fanFu: true },
    ], 1800, 'auto'));
    // 眨眼（眼 scaleY 压扁）
    li.push(dingDongZuo('zhaYan', '眨眼', 'idle', [
      { obj: 'yanL', key: 'scale.y', from: 1, to: 0.08, ms: 90 },
      { obj: 'yanR', key: 'scale.y', from: 1, to: 0.08, ms: 90 },
    ], 160, 'auto'));
    // 摇尾
    li.push(dingDongZuo('yaoWei', '摇尾', 'qing', [
      { obj: 'wei', key: 'rotation.z', from: -0.55, to: 0.55, ms: 260, fanFu: true },
    ], 900, 'trigger'));
    // 嘟嘴
    li.push(dingDongZuo('duZui', '嘟嘴', 'qing', [
      { obj: 'zui', key: 'scale', from: 1, to: 1.9, ms: 220 },
    ], 700, 'trigger'));
    // 开心跳
    li.push(dingDongZuo('kaiXin', '开心', 'qing', [
      { obj: 'body', key: 'position.y', from: 0, to: 0.5, ms: 150, fanFu: true },
      { obj: 'armL', key: 'rotation.z', from: 0, to: 0.5, ms: 200 },
      { obj: 'armR', key: 'rotation.z', from: 0, to: -0.5, ms: 200 },
    ], 900, 'trigger'));
    // 招手
    li.push(dingDongZuo('zhaoshou', '招手', 'shejiao', [
      { obj: 'armR', key: 'rotation.z', from: 0, to: -1.2, ms: 220, fanFu: true },
    ], 1200, 'trigger'));
    /* R263：推手/踢脚/走路步态——桌面图标互动用自己的手脚，符合常识与物理法则 */
    li.push(dingDongZuo('tuiShou', '推手', 'shejiao', [
      { obj: 'armL', key: 'rotation.x', from: 0, to: -1.1, ms: 260 },
      { obj: 'armR', key: 'rotation.x', from: 0, to: -1.1, ms: 260 },
      { obj: 'body', key: 'position.y', from: 0, to: 0.12, ms: 260 },
    ], 900, 'trigger'));
    li.push(dingDongZuo('tiJiao', '踢脚', 'shejiao', [
      { obj: 'legR', key: 'rotation.x', from: 0, to: -1.2, ms: 220, fanFu: true },
      { obj: 'body', key: 'rotation.z', from: 0, to: -0.12, ms: 220 },
    ], 900, 'trigger'));
    li.push(dingDongZuo('zouLu', '走路', 'shejiao', [
      { obj: 'legL', key: 'rotation.x', from: -0.5, to: 0.5, ms: 240, fanFu: true },
      { obj: 'legR', key: 'rotation.x', from: 0.5, to: -0.5, ms: 240, fanFu: true },
      { obj: 'armL', key: 'rotation.x', from: 0.4, to: -0.4, ms: 240, fanFu: true },
      { obj: 'armR', key: 'rotation.x', from: -0.4, to: 0.4, ms: 240, fanFu: true },
    ], 700, 'trigger'));
    /* R501：奔跑/转身（精灵态真实位移＋朝向翻转；3D 映射蹦跳/摇头） */
    li.push(dingDongZuo('benPao', '奔跑', 'shejiao', [
      { obj: 'legL', key: 'rotation.x', from: -0.8, to: 0.8, ms: 140, fanFu: true },
      { obj: 'legR', key: 'rotation.x', from: 0.8, to: -0.8, ms: 140, fanFu: true },
    ], 500, 'trigger'));
    li.push(dingDongZuo('zhuanShen', '转身', 'shejiao', [
      { obj: 'root', key: 'rotation.y', from: 0, to: Math.PI, ms: 400 },
    ], 500, 'trigger'));
    /* R502：被提起/吃草/顶图标 */
    li.push(dingDongZuo('held', '被提起', 'shejiao', [
      { obj: 'legL', key: 'rotation.x', from: -0.3, to: 0.3, ms: 300, fanFu: true },
      { obj: 'legR', key: 'rotation.x', from: 0.3, to: -0.3, ms: 300, fanFu: true },
    ], 1200, 'trigger'));
    li.push(dingDongZuo('graze', '吃草', 'idle', [
      { obj: 'tou', key: 'rotation.x', from: 0, to: 0.6, ms: 400, fanFu: true },
    ], 2000, 'trigger'));
    li.push(dingDongZuo('headbutt', '顶图标', 'shejiao', [
      { obj: 'tou', key: 'position.z', from: 0, to: 0.5, ms: 200 },
    ], 800, 'trigger'));
    // 点头
    li.push(dingDongZuo('dianTou', '点头', 'shejiao', [
      { obj: 'tou', key: 'rotation.x', from: 0, to: 0.5, ms: 220, fanFu: true },
    ], 900, 'trigger'));
    // 摇头
    li.push(dingDongZuo('yaoTou', '摇头', 'shejiao', [
      { obj: 'tou', key: 'rotation.z', from: -0.4, to: 0.4, ms: 260, fanFu: true },
    ], 1000, 'trigger'));
    // 歪头
    li.push(dingDongZuo('waiTou', '歪头', 'qing', [
      { obj: 'tou', key: 'rotation.z', from: 0, to: 0.45, ms: 700 },
    ], 900, 'trigger'));
    // 蹦跳
    li.push(dingDongZuo('bengTiao', '蹦跳', 'qing', [
      { obj: 'body', key: 'position.y', from: 0, to: 0.9, ms: 140, fanFu: true },
      { obj: 'legL', key: 'rotation.x', from: 0, to: -0.5, ms: 120 },
      { obj: 'legR', key: 'rotation.x', from: 0, to: 0.5, ms: 120 },
    ], 1000, 'trigger'));
    // 打瞌睡
    li.push(dingDongZuo('keShui', '打瞌睡', 'idle', [
      { obj: 'tou', key: 'rotation.x', from: 0, to: 0.7, ms: 900, fanFu: true },
      { obj: 'yanL', key: 'scale.y', from: 1, to: 0.1, ms: 300 },
      { obj: 'yanR', key: 'scale.y', from: 1, to: 0.1, ms: 300 },
    ], 2400, 'auto'));
    // 害羞
    li.push(dingDongZuo('haiXiu', '害羞', 'qing', [
      { obj: 'tou', key: 'rotation.z', from: 0, to: -0.2, ms: 400 },
      { obj: 'armL', key: 'rotation.y', from: 0, to: 0.6, ms: 350 },
      { obj: 'armR', key: 'rotation.y', from: 0, to: -0.6, ms: 350 },
    ], 1400, 'trigger'));
    // 生气
    li.push(dingDongZuo('shengQi', '生气', 'qing', [
      { obj: 'tou', key: 'rotation.z', from: 0, to: 0.15, ms: 300, fanFu: true },
      { obj: 'body', key: 'position.y', from: 0, to: 0.08, ms: 300, fanFu: true },
    ], 1100, 'trigger'));
    // 委屈
    li.push(dingDongZuo('weiQu', '委屈', 'qing', [
      { obj: 'tou', key: 'rotation.x', from: 0, to: -0.28, ms: 500 },
      { obj: 'zui', key: 'scale', from: 1, to: 0.5, ms: 400 },
    ], 1300, 'trigger'));
    // 惊讶
    li.push(dingDongZuo('jingYa', '惊讶', 'qing', [
      { obj: 'zui', key: 'scale', from: 1, to: 2.4, ms: 180 },
      { obj: 'tou', key: 'position.y', from: 1.55, to: 1.7, ms: 180 },
    ], 800, 'trigger'));
    // 思考
    li.push(dingDongZuo('siKao', '思考', 'idle', [
      { obj: 'armR', key: 'rotation.z', from: 0, to: -1.0, ms: 500 },
      { obj: 'tou', key: 'rotation.z', from: 0, to: 0.1, ms: 400, fanFu: true },
    ], 1500, 'auto'));
    // 转圈
    li.push(dingDongZuo('zhuanQuan', '转圈', 'qing', [
      { obj: 'root', key: 'rotation.y', from: 0, to: Math.PI * 2, ms: 900 },
    ], 1000, 'trigger'));
    // 跳舞
    li.push(dingDongZuo('tiaoWu', '跳舞', 'qing', [
      { obj: 'body', key: 'position.y', from: 0, to: 0.3, ms: 200, fanFu: true },
      { obj: 'armL', key: 'rotation.z', from: 0, to: 0.8, ms: 200, fanFu: true },
      { obj: 'armR', key: 'rotation.z', from: 0, to: -0.8, ms: 200, fanFu: true },
    ], 1400, 'trigger'));
    // 鼓掌
    li.push(dingDongZuo('guZhang', '鼓掌', 'shejiao', [
      { obj: 'armL', key: 'rotation.z', from: -0.3, to: 0.4, ms: 120, fanFu: true },
      { obj: 'armR', key: 'rotation.z', from: 0.3, to: -0.4, ms: 120, fanFu: true },
    ], 1000, 'trigger'));
    // 挥手告别
    li.push(dingDongZuo('huiShou', '挥手', 'shejiao', [
      { obj: 'armR', key: 'rotation.z', from: 0, to: -1.4, ms: 200, fanFu: true },
    ], 1400, 'trigger'));
    // 欢迎
    li.push(dingDongZuo('huanYing', '欢迎', 'shejiao', [
      { obj: 'armL', key: 'rotation.z', from: 0, to: 0.9, ms: 200, fanFu: true },
      { obj: 'armR', key: 'rotation.z', from: 0, to: -0.9, ms: 200, fanFu: true },
    ], 1000, 'trigger'));
    // 趴下
    li.push(dingDongZuo('paXia', '趴下', 'idle', [
      { obj: 'body', key: 'position.y', from: 0, to: -0.35, ms: 700 },
      { obj: 'tou', key: 'position.y', from: 1.55, to: 1.25, ms: 700 },
      { obj: 'tou', key: 'rotation.x', from: 0, to: 0.4, ms: 700 },
    ], 1600, 'trigger'));
    // 起立
    li.push(dingDongZuo('qiLi', '起立', 'idle', [
      { obj: 'body', key: 'position.y', from: -0.35, to: 0, ms: 500 },
      { obj: 'tou', key: 'position.y', from: 1.25, to: 1.55, ms: 500 },
    ], 700, 'trigger'));
    // 伸懒腰
    li.push(dingDongZuo('shenLan', '伸懒腰', 'idle', [
      { obj: 'armL', key: 'rotation.z', from: 0, to: 2.4, ms: 600 },
      { obj: 'armR', key: 'rotation.z', from: 0, to: -2.4, ms: 600 },
    ], 1500, 'trigger'));
    // 打哈欠
    li.push(dingDongZuo('daHaQian', '打哈欠', 'idle', [
      { obj: 'zui', key: 'scale', from: 1, to: 2.8, ms: 500 },
      { obj: 'tou', key: 'rotation.x', from: 0, to: -0.2, ms: 500 },
    ], 1300, 'trigger'));
    // 疑惑
    li.push(dingDongZuo('yiHuo', '疑惑', 'qing', [
      { obj: 'tou', key: 'rotation.z', from: 0, to: 0.3, ms: 400 },
      { obj: 'tou', key: 'position.y', from: 1.55, to: 1.62, ms: 400 },
    ], 1000, 'trigger'));
    // 打滚
    li.push(dingDongZuo('daGun', '打滚', 'qing', [
      { obj: 'root', key: 'rotation.z', from: 0, to: Math.PI * 2, ms: 900 },
    ], 1000, 'trigger'));
    // 睡觉
    li.push(dingDongZuo('shuiJiao', '睡觉', 'idle', [
      { obj: 'tou', key: 'rotation.x', from: 0, to: 0.5, ms: 800 },
      { obj: 'yanL', key: 'scale.y', from: 1, to: 0.05, ms: 400 },
      { obj: 'yanR', key: 'scale.y', from: 1, to: 0.05, ms: 400 },
      { obj: 'body', key: 'position.y', from: 0, to: -0.15, ms: 800 },
    ], 2600, 'auto'));
    // 伸爪
    li.push(dingDongZuo('shenZhua', '伸爪', 'qing', [
      { obj: 'armR', key: 'rotation.z', from: 0, to: 1.6, ms: 400 },
      { obj: 'armR', key: 'scale', from: 1, to: 1.15, ms: 400 },
    ], 1000, 'trigger'));
    return li;
  }

  /** 2D 图层动作：给动作层加 CSS 类（由 mimic.css 定义 keyframes） */
  function dongZuo2D(id) {
    const yi = document.getElementById('dongZuo') || document.getElementById('tupian');
    if (!yi) return;
    yi.classList.remove('dz2d');
    void yi.offsetWidth;
    yi.classList.add('dz2d', 'dz-' + id);
    /* R220：动作动画播完摘掉类，回落常驻呼吸/眨眼 idle */
    clearTimeout(yi._dzTimer);
    yi._dzTimer = setTimeout(() => { try { yi.classList.remove('dz2d', 'dz-' + id); } catch { /* noop */ } }, 3200);
  }

  /* R221：外部动作包注册（动作模型目录扫描结果）—— 之前外部动作 id 进 boFang 恒 return false，AI/触发词都播不了 */
  function zhuCeWaiBuDongZuo() {
    try {
      if (!window.warmyMimic || !window.warmyMimic.dongZuoLieBiao) return;
      window.warmyMimic.dongZuoLieBiao().then((r) => {
        try {
          for (const x of ((r && r.items) || [])) {
            const id = String(x.id || '');
            if (!id || DONG_ZUO[id]) continue;
            DONG_ZUO[id] = { ming: String(x.name || id), lei: 'ext', ms: Number(x.duration) || 1500, file: String(x.file || ''), zhiLing: 'trigger' };
          }
        } catch { /* noop */ }
      }).catch(() => { /* noop */ });
    } catch { /* noop */ }
  }
  /** 播放动作（3D 骨骼关键帧 / 2D 图层类 / R221 外部动作精灵图） */
  function boFang(id) {
    let k = String(id || '');
    if (!DONG_ZUO[k]) {
      /* R219：AI【动作:名字】给的是中文名 —— 按 ming 回退查拼音 id */
      const hit = Object.keys(DONG_ZUO).find((x) => DONG_ZUO[x] && DONG_ZUO[x].ming === k);
      if (!hit) return false;
      k = hit;
    }
    /* R223 项7：禁用（未选中）的动作不播（主进程也拦，这里是兜底；auto idle 同样生效） */
    if (jinYongDongZuo[k]) return false;
    /* R221：外部动作 —— 2D 换动作图 + 通用摆动，播完还原；3D 无骨骼数据，映射到内置蹦跳（诚实可用） */
    if (DONG_ZUO[k] && DONG_ZUO[k].lei === 'ext') {
      if (xingTai !== '2d') return boFang('bengTiao');
      const yi = document.getElementById('tupian');
      if (!yi) return false;
      const jiuSrc = yi.src;
      if (DONG_ZUO[k].file) yi.src = DONG_ZUO[k].file;
      dongZuo2D(k);
      setTimeout(() => { try { if (jiuSrc) yi.src = jiuSrc; } catch { /* noop */ } }, DONG_ZUO[k].ms || 1500);
      return true;
    }
    if (xingTai === '2d') {
      /* R498：内置像素马精灵激活时，动作走状态机（映射到精灵动作），不走 CSS 图层 */
      if (niumaZt && niumaZt.ready) { const act = NIUMA_MAP[k] || (niumaZt.d.actions[k] ? k : null); if (act) return niumaPlay(act); }
      /* R338：Inochi2D 真渲染时，动作交给参数驱动（不走 CSS 图层动画） */
      if (inochi) {
        const dz = DONG_ZUO[k];
        inochiZt.dongZuo = k;
        inochiZt.dongAt = performance.now();
        inochiZt.dongMs = Math.max(320, Number((dz && dz.ms) || 1200));
        return true;
      }
      dongZuo2D(k); return true;
    }
    if (gltfMixer) return yingYongGltfDongZuo(k);
    if (!BONE.root) return false;
    dongZuoZhengZai = DONG_ZUO[k];
    dongZuoKaiShi = performance.now();
    dongZuoQian = null;
    return true;
  }

  /** 停止当前动作（恢复基准姿态） */
  function tingZhi() {
    dongZuoZhengZai = null;
    dongZuoQian = null;
    inochiZt.dongZuo = ''; inochiZt.dongMs = 0;
    huiFuJiZhun();
  }

  /** 保存基准姿态（首次进入时） */
  function jiLuJiZhun() {
    for (const k of Object.keys(BONE)) {
      const o = BONE[k];
      base[k] = { x: o.position.x, y: o.position.y, z: o.position.z, rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z, sx: o.scale.x, sy: o.scale.y, sz: o.scale.z };
    }
  }
  function huiFuJiZhun() {
    for (const k of Object.keys(BONE)) {
      const b = base[k];
      if (!b) continue;
      const o = BONE[k];
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(b.rx, b.ry, b.rz);
      o.scale.set(b.sx, b.sy, b.sz);
    }
  }

  /** 每帧更新：idle 自动 + 当前动作 + 口型 */
  function gengXin(t) {
    if (gltfMixer) {
      const dt = gltfFrameAt ? Math.min(0.1, Math.max(0, (t - gltfFrameAt) / 1000)) : 0;
      gltfFrameAt = t;
      try {
        gltfMixer.update(dt);
        try { updateSprings(dt); } catch { /* noop */ }
        if (vrmModel) {
          vrmModel.expressionManager?.setValue('aa', kouXingOn ? Math.abs(Math.sin(t / 110)) * 0.65 : 0);
          vrmModel.expressionManager?.setValue('blink', Math.sin(t / 950) > 0.995 ? 1 : 0);
          vrmModel.update(dt);
        }
      } catch { /* 保持当前可渲染帧 */ }
      /* R222 项9 真缺陷：原来更新完 mixer 直接 return，从不 renderer.render ⇒ GLB 3D 模型完全看不到 */
      if (renderer && scene && camera) { try { renderer.render(scene, camera); } catch { /* noop */ } }
      /* R346：动作会改变投影包围盒 ⇒ 周期性同步 #pet 命中矩形（节流 30 帧） */
      if ((++petKuangTick % 30) === 0) { try { tongBuBenTiKuang(); } catch { /* noop */ } }
      return;
    }
    if (!BONE.root) return;
    // idle 自动：呼吸 + 眨眼（概率）+ 随机小动作
    const miao = t / 1000;
    BONE.body.position.y = (base.body ? base.body.y : 0) + Math.sin(miao * 1.6) * 0.05;
    if (Math.sin(miao * 0.7) > 0.995) {
      const yi = Math.floor(Math.random() * 3);
      if (yi === 0) boFang('zhaYan');
    }
    // 当前动作关键帧
    if (dongZuoZhengZai) {
      const el = t - dongZuoKaiShi;
      const ms = dongZuoZhengZai.ms || 800;
      const jin = Math.min(1, el / ms);
      const e = jin < 0.5 ? 2 * jin * jin : 1 - Math.pow(-2 * jin + 2, 2) / 2; // easeInOutQuad
      for (const kf of (dongZuoZhengZai.t || [])) {
        const o = BONE[kf.obj];
        if (!o) continue;
        if (kf.key === 'position.x') o.position.x = base[kf.obj].x + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj][kf.key])) * e;
        else if (kf.key === 'position.y') o.position.y = base[kf.obj].y + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].y)) * e;
        else if (kf.key === 'position.z') o.position.z = base[kf.obj].z + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].z)) * e;
        else if (kf.key === 'rotation.x') o.rotation.x = base[kf.obj].rx + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].rx)) * e;
        else if (kf.key === 'rotation.y') o.rotation.y = base[kf.obj].ry + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].ry)) * e;
        else if (kf.key === 'rotation.z') o.rotation.z = base[kf.obj].rz + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].rz)) * e;
        else if (kf.key === 'scale') { const s = 1 + (kf.to - 1) * e; o.scale.set(s * base[kf.obj].sx, s * base[kf.obj].sy, s * base[kf.obj].sz); }
        else if (kf.key === 'scale.y') o.scale.y = base[kf.obj].sy + (kf.to - (kf.from !== undefined ? kf.from : base[kf.obj].sy)) * e;
      }
      if (el >= ms) {
        if (dongZuoZhengZai.fanFu) { dongZuoKaiShi = t; }
        else { tingZhi(); }
      }
    }
    // 口型：说话时嘴开合
    if (kouXingOn && BONE.zui) {
      const f = Math.abs(Math.sin(miao * 9));
      BONE.zui.scale.set(1 + f * 0.8, 1 + f * 0.5, 1 + f * 0.8);
    }
    renderer.render(scene, camera);
  }

  /** 外观渲染入口：a = { xingTai:'2d'|'3d', zhuSe, fuSe, yanXing, zuiXing, erDuo, weiBa, yanSe, hongSe, touDa, zhuang, modelId? } */
  /* ══ R220：GLB（glTF 2.0）现成模型 —— RobotExpressive 等开源模型直接用，动画剪辑驱动 ══ */
  let gltfRoot = null, gltfMixer = null, gltfClips = {};
  let vrmModel = null, gltfLoadDai = 0, gltfFrameAt = 0, gltfError = '';
  /** R338：当前正在播的 clip（探针/验收用）：id=动作 id，clip=实际播的 clip 名，que=映射的 clip 缺失而回退 */
  let gltfDangQian = { id: '', clip: '', xunHuan: true, que: false };
  function qingLiGltf() {
    gltfMixer?.stopAllAction();
    if (gltfRoot) {
      gltfMixer?.uncacheRoot(gltfRoot);
      scene?.remove(gltfRoot);
      window.VRMUtils?.deepDispose(gltfRoot);
    }
    gltfRoot = null; gltfMixer = null; gltfClips = {}; vrmModel = null; gltfFrameAt = 0;
    gltfDangQian = { id: '', clip: '', xunHuan: true, que: false };
  }
  const GLTF_DONG_ZUO = {
    huXi: 'Idle', zhaYan: 'Idle', siKao: 'Idle', haiXiu: 'Idle', weiQu: 'Idle',
    /* R343：拟人模型不再套用 2D 四足动物的动作（摇尾/吃草/顶图标/被提起/打滚一律不映射） */
    zhaoshou: 'Wave', huiShou: 'Wave', huanYing: 'Wave', dianTou: 'Wave', yaoTou: 'Wave', waiTou: 'Wave', duZui: 'Wave', yiHuo: 'Wave', shenZhua: 'Wave',
    kaiXin: 'ThumbsUp', guZhang: 'ThumbsUp',
    zhuanQuan: 'Dance', tiaoWu: 'Dance',
    bengTiao: 'Jump', qiLi: 'Jump', jingYa: 'Jump', shenLan: 'Jump',
    shengQi: 'Punch',
    zouLu: 'Walking', benPao: 'Running', zhuanShen: 'Turn', tuiShou: 'Push', tiJiao: 'Kick',
  };
  /** R338：这些 clip 是「持续态」，必须循环；其余时长 > 1.5s 的播一次并停在最后一帧。 */
  const GLTF_XUN_HUAN = new Set(['Idle', 'Walking', 'Running', 'Held']);
  /** R342：这些 clip 是「保持态」—— 播完停在末帧后不能被自动 idle 调度拉回 Idle（睡觉/打瞌睡/趴下/打哈欠）。 */
  const GLTF_CHI_XU = new Set(['Sitting']);
  function yingYongGltfDongZuo(id) {
    if (!gltfMixer || !gltfRoot) return false;
    const ming = GLTF_DONG_ZUO[id] || 'Idle';
    const clip = gltfClips[ming] || gltfClips.Idle;
    if (!clip) {
      const expression = { kaiXin: 'happy', shengQi: 'angry', weiQu: 'sad', jingYa: 'surprised', zhaYan: 'blink' }[id];
      if (!vrmModel?.expressionManager || !expression || !vrmModel.expressionManager.getExpression(expression)) return false;
      vrmModel.expressionManager.resetValues(); vrmModel.expressionManager.setValue(expression, 1);
      gltfDangQian = { id: String(id || ''), clip: '', xunHuan: false, que: true };
      return true;
    }
    try {
      /* R338：循环语义按**实际播的 clip** 判定——映射的 clip 缺失而回退 Idle 时必须保持循环，
         否则会把 Idle 播一次就冻住（原来用 ming 判定 ⇒ 回退时 Idle 被当成一次性动作）。 */
      const shiJi = clip === gltfClips.Idle ? 'Idle' : ming;
      const xunHuan = GLTF_XUN_HUAN.has(shiJi) || !(clip.duration > 1.5);
      gltfMixer.stopAllAction();
      const act = gltfMixer.clipAction(clip);
      if (!xunHuan) { act.setLoop(2201 /* LoopRepeat */, 1); act.clampWhenFinished = true; }
      act.reset().fadeIn(0.12).play();
      gltfDangQian = { id: String(id || ''), clip: shiJi, xunHuan, que: shiJi !== ming };
      return true;
    } catch { return false; }
  }
  function init3DGlTF(src) {
    try {
      const THREE = window.THREE;
      if (!THREE || !window.GLTFLoader) return false;
      if (!sanD) init3D({});
      if (!scene) return false;
      qingLiGltf(); gltfError = '';
      const dai = ++gltfLoadDai;
      if (BONE && BONE.root) BONE.root.visible = false;
      const loader = new window.GLTFLoader();
      if (window.VRMLoaderPlugin) loader.register((parser) => new window.VRMLoaderPlugin(parser));
      const cuo = (e) => {
        if (dai !== gltfLoadDai) return;
        gltfError = String(e?.message || e || 'model-load-failed');
        if (BONE && BONE.root) BONE.root.visible = true;
        window.__shuo?.('VRM / glTF: ' + gltfError.slice(0, 120), 5000);
      };
      loader.load(src, (gltf) => {
        try {
          if (dai !== gltfLoadDai || !scene || xingTai !== '3d') { window.VRMUtils?.deepDispose(gltf.scene); return; }
          vrmModel = gltf.userData?.vrm || null;
          if (/\.vrm(?:[?#]|$)/i.test(src) && !vrmModel) { window.VRMUtils?.deepDispose(gltf.scene); cuo(new Error('invalid-vrm')); return; }
          if (vrmModel) window.VRMUtils?.rotateVRM0(vrmModel);
          gltfRoot = vrmModel?.scene || gltf.scene || gltf.scenes[0];
          if (!gltfRoot) { cuo(new Error('empty-model')); return; }
          /* 自适应尺寸：缩放到约 2.2 单位高、落在脚下 */
          const box = new THREE.Box3().setFromObject(gltfRoot);
          const size = new THREE.Vector3(); box.getSize(size);
          const s = size.y > 0.01 ? 2.2 / size.y : 1;
          gltfRoot.scale.setScalar(s);
          const box2 = new THREE.Box3().setFromObject(gltfRoot);
          gltfRoot.position.y -= box2.min.y;
          scene.add(gltfRoot);
          gltfMixer = new THREE.AnimationMixer(gltfRoot);
          gltfClips = {};
          for (const c of (gltf.animations || [])) gltfClips[c.name] = c;
          yingYongGltfDongZuo('huXi');
          try { fitCamera(); } catch { /* noop */ }
          try { initSprings(); } catch { /* noop */ }
          if (window.__shangBaoBenTi) { try { window.__shangBaoBenTi(); } catch { /* noop */ } }
        } catch (e) { cuo(e); }
      }, undefined, cuo);
      return true;
    } catch { return false; }
  }

  /* ══ R338：Inochi2D 真渲染（vendored inochi-avatar + inox2d WASM） ══
     实测结论（dev/r338/inochi-probe）：
      · Electron 45 的 file:// 页面**可以**动态 import ESM；但 fetch 不了 file://，
        所以 WASM 字节与 .inp 字节都走 IPC，JS 模块自己 import。
      · 该快照对 2 点轴网格退化成常量 ⇒ 主进程载入前已插中点归一化。
      · 该快照只消费 deform 绑定，transform 绑定不进画面（上游限制，如实降级）。 */
  let inochi = null;
  let inochiDai = 0;
  let inochiYunXingShiHuan = null;
  const inochiZt = {
    touX: 0, touY: 0, muX: 0, muY: 0, zhaYan: 0, xiaCiZha: 0,
    dongZuo: '', dongAt: 0, dongMs: 0, huXi: 0,
  };
  /* 候选参数名：不同模型绑定名不同，用 setParameter(…,0) 探测哪些真存在 */
  const INOCHI_HOU_XUAN = {
    tou2D: ['Head:: Yaw-Pitch', 'Head:: Yaw-Pitch-Roll', 'Head:: Angle'],
    touX: ['Head:: Yaw', 'Head:: X'],
    touY: ['Head:: Pitch', 'Head:: Y'],
    yanZuo: ['Eye:: Left:: Blink', 'Eye:: Left:: Close', 'Eye:: L:: Blink'],
    yanYou: ['Eye:: Right:: Blink', 'Eye:: Right:: Close', 'Eye:: R:: Blink'],
    yanShuang: ['Eye:: Blink', 'Eyes:: Blink'],
    zui: ['Mouth:: Shape', 'Mouth:: Open', 'Mouth:: A', 'Mouth:: Width'],
    shenTi: ['Body:: Roll', 'Body:: Angle'],
    huXi: ['Breath', 'Body:: Breath'],
  };
  function inochiTanCe(av) {
    const can = {};
    for (const k of Object.keys(INOCHI_HOU_XUAN)) {
      can[k] = '';
      for (const ming of INOCHI_HOU_XUAN[k]) {
        let cheng = false;
        try { cheng = av.setParameter(ming, 0) === true; } catch { cheng = false; }
        if (cheng) { can[k] = ming; break; }
      }
    }
    return can;
  }
  function inochiShe(av, can, k, zhi) {
    const ming = can[k];
    if (!ming) return false;
    try { return av.setParameter(ming, zhi) === true; } catch { return false; }
  }
  function inochiShe2(av, can, k, x, y) {
    const ming = can[k];
    if (!ming) return false;
    try { return av.setParameter2D(ming, x, y) === true; } catch { return false; }
  }
  /** 每帧驱动：环境动作（呼吸/眨眼/偶尔转头）+ 触发动作 + 说话口型 */
  function inochiQuDong(dt) {
    if (!inochi) return;
    const av = inochi.avatar, can = inochi.can;
    const t = performance.now() / 1000;
    const z = inochiZt;
    z.huXi += dt;
    /* 眨眼：2.4～6.2s 一次，120ms 闭合 + 160ms 睁开 */
    if (z.xiaCiZha <= 0) z.xiaCiZha = t + 2.4 + Math.random() * 3.8;
    let yan = 0;
    const sheng = z.xiaCiZha - t;
    if (sheng < 0.28) {
      const j = 0.28 - sheng;
      yan = j < 0.12 ? (j / 0.12) : Math.max(0, 1 - (j - 0.12) / 0.16);
      if (sheng <= 0) z.xiaCiZha = t + 2.4 + Math.random() * 3.8;
    }
    /* 触发动作包络 */
    let dongX = 0, dongY = 0, dongZui = 0, dongYan = 0;
    if (z.dongZuo && z.dongMs > 0) {
      const j = (performance.now() - z.dongAt) / z.dongMs;
      if (j >= 1) { z.dongZuo = ''; z.dongMs = 0; }
      else {
        const bao = Math.sin(Math.PI * j);            // 0→1→0
        const id = z.dongZuo;
        if (id === 'zhaoshou' || id === 'zhaoShou' || id === 'huiShou' || id === 'huanYing' || id === 'dianTou') dongX = Math.sin(j * Math.PI * 4) * 0.55 * bao;
        else if (id === 'yaoTou' || id === 'yiHuo') dongX = Math.sin(j * Math.PI * 6) * 0.7 * bao;
        else if (id === 'waiTou') dongX = 0.6 * bao;
        else if (id === 'kaiXin' || id === 'guZhang') { dongY = 0.35 * bao; dongZui = 0.7 * bao; }
        else if (id === 'shengQi') { dongY = -0.45 * bao; dongYan = 0.35 * bao; }
        else if (id === 'weiQu' || id === 'haiXiu') { dongY = -0.3 * bao; dongX = 0.25 * bao; }
        else if (id === 'jingYa') { dongY = 0.4 * bao; dongZui = 0.85 * bao; }
        else if (id === 'tiaoWu' || id === 'zhuanQuan' || id === 'yaoWei') { dongX = Math.sin(j * Math.PI * 8) * 0.8 * bao; dongY = Math.abs(Math.sin(j * Math.PI * 4)) * 0.3 * bao; }
        else if (id === 'bengTiao' || id === 'qiLi' || id === 'shenLan') dongY = Math.abs(Math.sin(j * Math.PI * 3)) * 0.5 * bao;
        else if (id === 'shuiJiao' || id === 'keShui' || id === 'paXia') { dongYan = 1; dongY = -0.25 * bao; }
        else if (id === 'daHaQian') { dongZui = bao; dongYan = 0.6 * bao; }
        else if (id === 'zhaYan') dongYan = bao;
        else dongX = Math.sin(j * Math.PI * 2) * 0.3 * bao;
      }
    }
    /* 说话口型 */
    const zui = kouXingOn ? Math.abs(Math.sin(t * 11)) * 0.6 : 0;
    /* 环境转头（缓慢随机目标） */
    if (Math.random() < dt * 0.35) { z.muX = (Math.random() - 0.5) * 0.9; z.muY = (Math.random() - 0.5) * 0.4; }
    z.touX += (z.muX - z.touX) * Math.min(1, dt * 2.6);
    z.touY += (z.muY - z.touY) * Math.min(1, dt * 2.6);
    const touX = Math.max(-1, Math.min(1, z.touX + dongX));
    const touY = Math.max(-1, Math.min(1, z.touY + dongY + Math.sin(z.huXi * 0.6) * 0.04));
    if (!inochiShe2(av, can, 'tou2D', touX, touY)) {
      inochiShe(av, can, 'touX', touX);
      inochiShe(av, can, 'touY', touY);
    }
    const yanZhi = Math.max(yan, dongYan);
    if (!inochiShe(av, can, 'yanZuo', yanZhi)) inochiShe(av, can, 'yanShuang', yanZhi);
    inochiShe(av, can, 'yanYou', yanZhi);
    inochiShe(av, can, 'zui', Math.max(zui, dongZui));
    inochiShe(av, can, 'shenTi', Math.sin(z.huXi * 0.4) * 0.08);
    inochiShe(av, can, 'huXi', Math.sin(z.huXi * 0.6) * 0.5 + 0.5);
  }
  /** 自动取景：读一帧像素算包围盒，把模型缩放到画布 86% 并居中 */
  function inochiQuJing(av, canvas) {
    try {
      const gl = canvas.getContext('webgl2');
      if (!gl) return;
      const w = canvas.width, h = canvas.height;
      let s = 0.15;
      av.setCameraZoom(s);
      for (let lun = 0; lun < 2; lun++) {
        av.model.begin_frame(); av.model.end_frame(0.016); av.model.draw();
        const px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let minX = w, maxX = -1, minY = h, maxY = -1;
        for (let i = 0; i < w * h; i++) {
          if ((px[i * 4 + 3] ?? 0) > 8) {
            const x = i % w, y = Math.floor(i / w);
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
        if (maxX < 0) return;                       // 空帧：不动相机
        const bw = maxX - minX + 1, bh = maxY - minY + 1;
        const mu = Math.min(w, h) * 0.86;
        const xinS = s * (mu / Math.max(bw, bh));
        if (!isFinite(xinS) || xinS <= 0) return;
        av.setCameraZoom(xinS);
        const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
        av.setCameraPosition((cx - w / 2) / xinS, -(cy - h / 2) / xinS);
        s = xinS;
      }
    } catch { /* 取景失败不影响渲染 */ }
  }
  function qingLiInochi() {
    inochiDai += 1;
    if (inochi) {
      try { inochi.avatar.stop(); } catch { /* noop */ }
      try { inochi.avatar.onCustomAnimate = null; } catch { /* noop */ }
    }
    inochi = null;
    const cv = document.getElementById('tiInochi');
    if (cv) cv.style.display = 'none';
    const dz = document.getElementById('dongZuo');
    if (dz) dz.classList.remove('inochi');
  }
  async function initInochi(a) {
    const dai = ++inochiDai;
    const cv = document.getElementById('tiInochi');
    if (!cv || !window.warmyMimic || !window.warmyMimic.inpZiJie) throw new Error('no-bridge');
    const [yun, mo] = await Promise.all([
      inochiYunXingShiHuan ? Promise.resolve(inochiYunXingShiHuan) : window.warmyMimic.inochiYunXingShi(),
      window.warmyMimic.inpZiJie({ src: String(a.imgSrc || '') }),
    ]);
    if (dai !== inochiDai) return;
    if (!yun || !yun.ok) throw new Error(String((yun && yun.error) || 'runtime-missing'));
    if (!mo || !mo.ok) throw new Error(String((mo && mo.error) || 'model-missing'));
    inochiYunXingShiHuan = yun;
    const glueUrl = new URL(yun.glue, document.baseURI).href;
    const libUrl = new URL(yun.lib, document.baseURI).href;
    const glue = await import(glueUrl);
    await glue.default({ module_or_path: yun.wasm });
    const lib = await import(libUrl);
    if (dai !== inochiDai) return;
    cv.style.display = 'block';
    const av = new lib.InochiAvatar('tiInochi', 'unused', { autoPlay: false, defaultMode: 'custom', enableMouseTracking: false });
    av.wasmModule = glue;
    av.model = new glue.InoxModel(mo.bytes, 'tiInochi');
    const can = inochiTanCe(av);
    inochi = { avatar: av, model: av.model, canvas: cv, can, ming: String(mo.ming || ''), gaiDong: Number(mo.gaiDong || 0) };
    inochiZt.xiaCiZha = 0; inochiZt.dongZuo = ''; inochiZt.dongMs = 0;
    inochiQuJing(av, cv);
    av.onCustomAnimate = (dt) => { try { inochiQuDong(dt); } catch { /* noop */ } };
    av.play('custom');
    const dz = document.getElementById('dongZuo');
    if (dz) dz.classList.add('inochi');
    const tu = document.getElementById('tupian'); if (tu) tu.style.display = 'none';
    const hou = document.getElementById('cengHou'); if (hou) hou.style.display = 'none';
    const bian = document.getElementById('cengBian'); if (bian) bian.style.display = 'none';
    if (window.__shangBaoBenTi) { try { window.__shangBaoBenTi(); } catch { /* noop */ } }
    try {
      if (window.__shuo) window.__shuo('Inochi2D 已渲染' + (inochi.gaiDong ? '（轴点归一化 ' + inochi.gaiDong + ' 处）' : ''), 2600);
    } catch { /* noop */ }
  }
  window.__mimicInochiZt = () => (inochi ? {
    on: true, ming: inochi.ming, gaiDong: inochi.gaiDong,
    can: Object.keys(inochi.can).filter((k) => inochi.can[k]),
    dongZuo: inochiZt.dongZuo,
  } : { on: false });
  /* 诊断/真机探针：画一帧并回读像素（preserveDrawingBuffer=false，必须同任务里读） */
  window.__mimicInochiZhen = (p) => {
    if (!inochi) return { ok: false, error: 'not-loaded' };
    try {
      const cv = inochi.canvas, gl = cv.getContext('webgl2');
      /* 顺序必须是 begin_frame → 设参数 → end_frame：begin_frame 会把参数重置回默认值 */
      inochi.model.begin_frame();
      if (p && p.ming) inochi.avatar.setParameter2D(String(p.ming), Number(p.x) || 0, Number(p.y) || 0);
      inochi.model.end_frame(0.016); inochi.model.draw();
      const w = cv.width, h = cv.height, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let n = 0, sx = 0, an = 0;
      for (let i = 0; i < w * h; i++) {
        if ((px[i * 4 + 3] ?? 0) > 8) { n++; sx += (i % w); }
        if ((px[i * 4 + 3] ?? 0) > 8 && (px[i * 4] ?? 255) < 120 && (px[i * 4 + 1] ?? 255) < 120) an++;
      }
      return { ok: true, n, an, cx: n ? sx / n : 0, w, h };
    } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
  };

  function yingYongWaiGuan(a, tupianEl) {
    ++gltfLoadDai;
    qingLiGltf();
    qingLiInochi();
    /* R339：切外观必须先把 2D 精灵/像素马**彻底退役**——原来只有 2D 分支调 tingZhiSheet，
       于是「先用 2D 精灵再选 3D」时 niumaCv 画布和它的循环都还活着 ⇒ 2D 形象压在 3D 上不消失。 */
    try { tingZhiSheet(); } catch { /* noop */ }
    /* 从 Inochi2D 切回图片/3D 时要把被隐藏的图层恢复 */
    for (const id of ['tupian', 'cengHou', 'cengBian']) {
      const el = document.getElementById(id);
      if (el) el.style.display = '';
    }
    xingTai = String((a && a.xingTai) || '2d');
    try { yingYong2DJiao(); } catch { /* noop */ }
    const pet = document.getElementById('pet');
    const img = tupianEl || document.getElementById('tupian');
    const san = document.getElementById('tiSanD');
    /* R346：回 2D 时恢复 #pet 默认小尺寸（3D 时由模型投影包围盒接管） */
    if (xingTai !== '3d' && pet) { pet.style.cssText = ''; lastPetKuang = ''; try { window.__shangBaoBenTi && window.__shangBaoBenTi(); } catch { /* noop */ } }
    const glbSrc = String((a && (a.glbSrc || (/\.(glb|gltf|vrm)(?:[?#]|$)/i.test(String(a.imgSrc || '')) ? a.imgSrc : ''))) || '');
    if (xingTai === '3d') {
      /* R339：3D 下 2D 图层一律不可见（防御式再收一遍，不依赖上面各条清理路径） */
      const yinCang2D = () => {
        for (const id of ['tupian', 'niumaCv', 'tiInochi']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
        for (const id of ['cengHou', 'cengBian']) { const el = document.getElementById(id); if (el) el.style.opacity = '0'; }
      };
      /* R220：.glb 现成模型走 GLTFLoader（动画剪辑）；否则程序化骨骼 */
      /* R343：3D 未指定模型时默认加载随包 GLB；加载失败会自动回退程序化骨骼 */
      if (init3DGlTF(glbSrc || './mimic/characters/warmy-3d.glb')) {
        img.style.display = 'none';
        yinCang2D();
        const sanXin = document.getElementById('tiSanD');
        if (sanXin) sanXin.style.display = 'block';
        kaiShi3D();
        kaiShiAutoDongZuo();
        return;
      }
      if (init3D(a || {})) {
        img.style.display = 'none';
        yinCang2D();
        const sanXin = document.getElementById('tiSanD');
        if (sanXin) sanXin.style.display = 'block';
        jiLuJiZhun();
        try { fitCamera(); } catch { /* noop */ }
        kaiShi3D();
        kaiShiAutoDongZuo();
      } else {
        /* R219：3D 初始化失败（无 THREE/WebGL）回退 2D，绝不留空白 */
        xingTai = '2d';
        if (san) san.style.display = 'none';
        img.style.display = '';
        if (a && a.imgSrc) img.src = a.imgSrc;
        else img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(hua2DSvg(a || {}));
      }
    } else {
      /* R220：2D 的 idle 呼吸/眨眼由 CSS 常驻动画负责，停掉 3D 调度器 */
      try { clearTimeout(autoXunHuan); autoXunHuan = 0; } catch { /* noop */ }
      if (san) san.style.display = 'none';
      if (renderer) { renderer.dispose(); renderer = null; scene = null; camera = null; sanD = null; boneRoot = null; }
      /* R222 项9：旧 canvas 必须从 DOM 移除（原来只置空引用 ⇒ 重复画布叠在一起）；GLB 残留一并清 */
      const jiuCanvas = document.getElementById('tiSanD'); if (jiuCanvas) jiuCanvas.remove();
      gltfRoot = null; gltfMixer = null; gltfClips = {};
      img.style.display = '';
      /* R221：精灵图模型 → 读 JSON 走帧动画（__mimicSheet 此前有实现无调用方）；失败回退整图，不留空白 */
      if (a && a.kind === 'sheet' && a.sheetJson && window.warmyMimic && window.warmyMimic.sheetJson) {
        const src = String(a.sheetJson);
        const base = src.slice(0, src.lastIndexOf('/') + 1);
        if (a.imgSrc) img.src = a.imgSrc; /* 先显示整图兜底，JSON 到位后切帧动画 */
        window.warmyMimic.sheetJson({ src }).then((r) => {
          try {
            if (r && r.ok && yingYongSheet(r.json, img, base)) return;
          } catch { /* noop */ }
          try { if (a.imgSrc) img.src = a.imgSrc; } catch { /* noop */ }
        }).catch(() => { /* 读不到保持整图 */ });
        return;
      }
      /* R337 项1：Live2D 已**完全删除**（Cubism Core 专有许可，不符合本项目）。
         R338：Inochi2D（.inp，BSD-2）已**真接入**：WASM + WebGL2 渲染，动作由现有动作库驱动。
         只有运行时/模型真拿不到时才诚实降级（程序化形象 + 字幕说明），绝不把 .inp 当图片显示。 */
      if (a && a.kind === 'inochi2d') {
        img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(hua2DSvg(a || {}));
        initInochi(a).catch((e) => {
          try {
            qingLiInochi();
            const tu = document.getElementById('tupian'); if (tu) tu.style.display = '';
            const hou = document.getElementById('cengHou'); if (hou) hou.style.display = '';
            const bian = document.getElementById('cengBian'); if (bian) bian.style.display = '';
            if (window.__shuo) window.__shuo('Inochi2D 渲染不可用（' + String(e && e.message || e).slice(0, 60) + '），先用替身形象', 5200);
          } catch { /* noop */ }
        });
        return;
      }
      /* 2D：优先用给定图片（内置/外部模型），否则程序化 SVG（手捏） */
      tingZhiSheet();
      if (a && a.imgSrc) img.src = a.imgSrc;
      else img.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(hua2DSvg(a || {}));
      try { yingYong2DJiao(); } catch { /* noop */ }
    }
  }

  let sanLoop = null;
  /* R220：auto 动作调度（呼吸常驻 + 周期眨眼）—— 之前 zhiLing:'auto' 定义了却从未被消费 */
  let autoXunHuan = 0;
  function kaiShiAutoDongZuo() {
    if (autoXunHuan) return;
    const yan = () => {
      try {
        const dang = dongZuoZhengZai;
        const beiDaDuan = !!(dang && dang.zhiLing === 'trigger');
        /* R342：3D 保持态（如 Sitting）不被自动 idle 覆盖 —— 否则坐下去 3–7 秒就被拉回站立 */
        const chiXu = !!(gltfMixer && gltfDangQian.clip && GLTF_CHI_XU.has(gltfDangQian.clip));
        if (!beiDaDuan && !chiXu) {
          boFang('zhaYan');
          setTimeout(() => {
            if (!dongZuoZhengZai || dongZuoZhengZai === DONG_ZUO.zhaYan) boFang('huXi');
          }, 260);
        }
      } catch { /* noop */ }
      autoXunHuan = setTimeout(yan, 3400 + Math.random() * 4200);
    };
    autoXunHuan = setTimeout(yan, 2800);
    boFang('huXi');
  }
  function kaiShi3D() {
    if (sanLoop) return;
    const loop = (t) => { try { gengXin(t); } catch { /* noop */ } };
    const step = () => { if (renderer) { try { loop(performance.now()); } catch { /* noop */ } sanLoop = requestAnimationFrame(step); } else { sanLoop = null; } };
    sanLoop = requestAnimationFrame(step);
  }

  /* ── 对外接口 ──────────────────────────────────────────────────────── */
  window.__mimicWaiGuan = yingYongWaiGuan;
  window.__mimicDongZuo = boFang;
  window.__mimicKouXing = (on) => { kouXingOn = !!on; };
  window.__mimicTingZhi = tingZhi;
  window.__mimicDongZuoBiao = DONG_ZUO;
  /* R223 项9：3D 交互 —— 右键拖动旋转 / 左键部位射线（反馈 AI） */
  function buWeiOf(obj) {
    let n = obj;
    while (n) {
      if (n.userData && n.userData.buWei) return String(n.userData.buWei);
      if (n === BONE.tou) return '头';
      if (n === BONE.armL) return '左手';
      if (n === BONE.armR) return '右手';
      if (n === BONE.legL) return '左腿';
      if (n === BONE.legR) return '右腿';
      if (n === BONE.wei) return '尾巴';
      if (n === BONE.body) return '身体';
      n = n.parent;
    }
    return '身体';
  }
  window.__mimicIs3D = () => xingTai === '3d' && !!(boneRoot || gltfRoot);
  /* ══ R324⑫：2D 多角度查看（叠层伪 3D） ══
     2D 只有一张平面图，参照 CSS 3D 卡片翻转（perspective + rotateY）与视差叠层的常规做法：
     · 旋转层做俯仰（上下拖动）与明暗；
     · 正面图按 |cosθ| 横向压缩（转身时逐帧变薄，侧身仍留 6% 不凭空消失），过 90° 后镜像接棒；
     · 背面层（同一张图镜像、错位）只在侧身阶段淡入，补“纸的厚度”，避免平面图瞬间翻转；
     · 中间一条竖向纸边只在侧身瞬间出现，给一点实体感。
     预置成品 SVG / 外部图片 / 程序化形象都适用；精灵图逐帧换图，不叠背面层以免两层帧率错位。 */
  let jiao2D = { y: 0, x: 0 };
  function yingYong2DJiao() {
    jiao2D.y = 0; jiao2D.x = 0;   /* R405：2D 恒正面，残留角度一律归零 */
    const xz = document.getElementById('xuanZhuan');
    const qian = document.getElementById('tupian');
    const hou = document.getElementById('cengHou');
    const bian = document.getElementById('cengBian');
    if (!xz || !qian) return;
    if (xingTai === '3d') {
      xz.style.transform = ''; xz.style.filter = '';
      qian.style.transform = '';
      if (hou) { hou.style.opacity = '0'; hou.style.transform = ''; }
      if (bian) bian.style.opacity = '0';
      return;
    }
    const t = jiao2D.y;
    const c = Math.cos(t), s = Math.sin(t);
    const ke = Math.abs(c);
    const fan = c < 0 ? -1 : 1;              // 背向观察者 ⇒ 镜像
    const bao = 0.06 + 0.94 * ke;            // 侧身最薄留 6%
    xz.style.transform = 'perspective(760px) rotateX(' + (jiao2D.x * 34).toFixed(2) + 'deg)';
    xz.style.filter = fan < 0 ? 'brightness(.82) saturate(.9)' : '';
    qian.style.transform = 'translateX(' + (s * 3.2).toFixed(2) + '%) scaleX(' + (fan * bao).toFixed(4) + ')';
    if (hou) {
      /* 背面层：镜像 + 反向错位 ⇒ 侧身时两道轮廓 = 一点体积感 */
      if (hou.getAttribute('src') !== qian.getAttribute('src')) hou.src = qian.getAttribute('src') || '';
      hou.style.transform = 'translateX(' + (-s * 6).toFixed(2) + '%) scaleX(' + (-fan * bao * 0.97).toFixed(4) + ')';
      hou.style.opacity = sheetZt ? '0' : String(Math.pow(1 - ke, 1.6) * 0.9);
    }
    /* R401（真·sprite-stacking 四视图雕刻）：学 Zero-1-to-3/SynSin/TripoSR/PIFu 的单图→3D 形状先验＋
       danielwh2/sprite-stacking 的四视图雕刻：把平面图按“物理世界合理实体”推四视图——
       前＝原轮廓；背＝镜像；侧＝厚度剖面（沿高度的椭球剖面）；顶＝宽×深圆截面。
       体素＝四视图 silhouette 交集⇒水平切片条⇒转台渲染（每层旋转＋俯仰压扁＋抬升）。
       不再是以前的“两片纸/同图副本”。 */
    const src = qian.getAttribute('src') || '';
    let vol = window.__mimicVol;
    if (!vol || vol.src !== src) {
      vol = { src, slices: null, theta: 0 };
      window.__mimicVol = vol;
      const img = new Image();
      img.onload = () => {
        try {
          const GW = 96, GH = 144;
          const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH;
          const cx = cv.getContext('2d', { willReadFrequently: true });
          cx.drawImage(img, 0, 0, GW, GH);
          const d = cx.getImageData(0, 0, GW, GH).data;
          const rows = [];
          let maxW = 0;
          for (let y = 0; y < GH; y++) {
            let x0 = -1, x1 = -1, r = 0, g = 0, b = 0, n = 0;
            for (let x = 0; x < GW; x++) {
              const a = d[(y * GW + x) * 4 + 3];
              if (a > 40) { if (x0 < 0) x0 = x; x1 = x; r += d[(y * GW + x) * 4]; g += d[(y * GW + x) * 4 + 1]; b += d[(y * GW + x) * 4 + 2]; n++; }
            }
            const w = x1 - x0 + 1;
            if (n > 0 && w > 1) { rows.push({ y, x0, x1, w, col: [Math.round(r / n), Math.round(g / n), Math.round(b / n)] }); maxW = Math.max(maxW, w); }
          }
          if (!rows.length) { vol.slices = []; return; }
          const cy = (rows[0].y + rows[rows.length - 1].y) / 2;
          const ry = Math.max(1, (rows[rows.length - 1].y - rows[0].y) / 2);
          const T = maxW * 0.5;                       // 最大厚度＝宽的一半（物理合理 plush 比例）
          const slices = [];
          for (const rw of rows) {
            const f = (rw.y - cy) / ry;
            const t = T * Math.sqrt(Math.max(0.06, 1 - f * f));   // 侧视厚度剖面（椭球）
            const sc = document.createElement('canvas'); sc.width = GW; sc.height = GW;
            const sx = sc.getContext('2d');
            const light = 0.72 + 0.38 * (1 - rw.y / GH);          // 顶光：上层亮
            sx.fillStyle = 'rgb(' + rw.col.map((c) => Math.min(255, Math.round(c * light))).join(',') + ')';
            sx.beginPath();
            sx.ellipse(GW / 2, GW / 2, rw.w / 2, t / 2, 0, 0, Math.PI * 2);
            sx.fill();
            slices.push(sc);
          }
          vol.slices = slices;
          vol.decal = img;
          vol.rows = rows;
          vol.maxW = maxW;
          vol.base = cv;
          yingYong2DJiao();
        } catch { vol.slices = []; }
      };
      img.src = src;
    }
    let tc = document.getElementById('tiJiCanvas');
    if (!tc) {
      tc = document.createElement('canvas');
      tc.id = 'tiJiCanvas';
      tc.width = W; tc.height = H;
      tc.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
      qian.parentNode.insertBefore(tc, qian);
    }
    const youVol = !sheetZt && vol.slices && vol.slices.length;
    qian.style.visibility = youVol ? 'hidden' : '';
    if (hou) hou.style.visibility = youVol ? 'hidden' : '';
    if (bian) bian.style.visibility = youVol ? 'hidden' : '';
    const oldStack = document.getElementById('cengStack');
    if (oldStack) oldStack.style.display = 'none';
    const oldYin = document.getElementById('cengYin');
    if (oldYin) oldYin.style.display = youVol ? '' : 'none';
    if (youVol) {
      const ctx = tc.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      /* 接地阴影 */
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.beginPath();
      ctx.ellipse(W / 2, H * 0.90, W * 0.26, H * 0.035, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const N = vol.slices.length;
      const lift = (H * 0.72) / N;
      const s = (W / 96) * 0.92;
      const pitch = 0.16 + 0.06 * Math.cos(jiao2D.x * 2);   // 近边缘俯仰：侧壁主导，顶面微露⇒实体而非硬币堆
      for (let i = 0; i < N; i++) {
        ctx.save();
        ctx.translate(W / 2 + s * 0.6 * Math.sin(t) * (i / N), H * 0.88 - i * lift);
        ctx.rotate(t);
        ctx.scale(1, pitch);
        ctx.drawImage(vol.slices[i], -48 * s, -48 * s, 96 * s, 96 * s);
        ctx.restore();
      }
      /* 正面贴花（脸/细节）：正对时叠加原图保识别度，转身随 cos 淡出⇒露出体积侧壁 */
      const decal = Math.pow(Math.max(0, Math.cos(t)), 3) * 0.95;
      if (decal > 0.02 && vol.base && vol.rows && vol.rows.length) {
        const r0 = vol.rows[0], r1 = vol.rows[vol.rows.length - 1];
        const dh = N * lift + (vol.maxW || 48) * 0.5 * s * pitch;
        ctx.save();
        ctx.globalAlpha = decal;
        ctx.drawImage(vol.base, 0, r0.y, 96, r1.y - r0.y + 1, W / 2 - 48 * s, H * 0.88 - N * lift - dh * 0.06, 96 * s, dh);
        ctx.restore();
      }
    }
  }
  function xuanZhuan2DBy(dx, dy) {
    /* R405：2D 形象暂停迭代⇒不可旋转（防用户旋转后观感异常）；恒正面 */
    return;
    const d = Number(dx || 0), e = Number(dy || 0);
    if (!d && !e) return;
    let y = jiao2D.y + d * 0.011;
    if (y > Math.PI) y -= Math.PI * 2;
    if (y < -Math.PI) y += Math.PI * 2;
    jiao2D.y = y;
    jiao2D.x = Math.max(-0.34, Math.min(0.34, jiao2D.x + e * 0.005));
    yingYong2DJiao();
  }
  function xuanZhuan2DJieShu() {
    /* 正面吸附：差不到 7° 就归零，免得永远差一点对不正 */
    if (Math.abs(jiao2D.y) < 0.12 && Math.abs(jiao2D.x) < 0.08) jiao2D = { y: 0, x: 0 };
    yingYong2DJiao();
  }
  window.__mimicKeXuanZhuan = () => xingTai === '3d' && !!(boneRoot || gltfRoot);   /* R405：2D 不可旋转 */
  window.__mimic2DJiaoDu = () => ({ y: jiao2D.y, x: jiao2D.x, degY: jiao2D.y * 180 / Math.PI });
  window.__mimic2DHuiZheng = () => { jiao2D = { y: 0, x: 0 }; yingYong2DJiao(); };
  window.__mimicXuanZhuanBy = (dx, dy) => {
    if (xingTai === '2d') return;   /* R405：2D 不可旋转 */
    const mu = gltfRoot || boneRoot;
    if (!mu) return;
    mu.rotation.y += Number(dx || 0) * 0.01;
    mu.rotation.x = Math.max(-0.5, Math.min(0.5, mu.rotation.x + Number(dy || 0) * 0.008));
  };
  /* 旋转结束重录基准 —— 否则转圈等动作的关键帧会把模型拍回旧朝向 */
  window.__mimicXuanZhuanJieShu = () => {
    if (xingTai === '2d') return;   /* R405：2D 不可旋转 */
    try { jiLuJiZhun(); } catch { /* noop */ }
  };
  window.__mimicRaycast = (clientX, clientY) => {
    try {
      if (xingTai !== '3d' || !renderer || !scene || !camera || !sanD || !window.THREE) return '';
      const mu = gltfRoot || boneRoot;
      if (!mu) return '';
      const r = sanD.getBoundingClientRect();
      if (!r.width || !r.height) return '';
      const nx = ((Number(clientX) - r.left) / r.width) * 2 - 1;
      const ny = -((Number(clientY) - r.top) / r.height) * 2 + 1;
      const rc = new window.THREE.Raycaster();
      rc.setFromCamera({ x: nx, y: ny }, camera);
      const hits = rc.intersectObject(mu, true);
      for (const h of hits) {
        /* R343：three.js 有时会在对象名里带空白（如「鼻 子」）⇒ 去掉空白再交给触摸映射 */
        if (gltfRoot) return String((h.object && h.object.name) || '模型').replace(/\s+/g, '');
        const w = buWeiOf(h.object);
        if (w) return w;
      }
      return '';
    } catch { return ''; }
  };
  /* R220：GLB 状态暴露（探针/调试用） */
  window.__mimicGltfZhuangTai = () => ({ loaded: !!gltfRoot, vrm: !!vrmModel, error: gltfError, mixer: !!gltfMixer, clips: Object.keys(gltfClips), dongZuo: dongZuoZhengZai ? String(dongZuoZhengZai.ming || '') : '', clip: gltfDangQian.clip, xunHuan: gltfDangQian.xunHuan, que: gltfDangQian.que, id: gltfDangQian.id });
  jiChuDongZuo();
  zhuCeWaiBuDongZuo();
  /* R223 项7：禁用表起手拉一次 + 10s 轮询（主窗口切换启用/禁用后及时生效） */
  gengXinJinYongBiao();
  setInterval(gengXinJinYongBiao, 10000);

  /* 精灵图支持：sheet JSON（帧动画）—— R221：fps 时基步进（原来每 RAF 换帧=60fps 闪瞎）+ 相对帧路径解析 + 可停止 */
  let sheetZt = null;
  /* R498：内置像素马多动作精灵（manifest.actions + 每动作图集）。
     所学原则落地：预备/挤压拉伸/跟随重叠/smear 已在帧内；此处只负责状态机与帧切换，不做 transform 旋转（合 2D 不可旋转）。 */
  let niumaZt = null; let niumaLoop = null; let niumaFacing = 1; let niumaLean = 0; let niumaDir = null; let niumaMoving = false; let niumaSteer = false;
  let niumaFatigue = 0; let niumaSleepStart = 0; let niumaWakeCount = 0; let niumaWakeNeed = 1; let niumaDecelUntil = 0;
  let niumaSx = 1; let niumaWobble = 0; let niumaMicroTimer = 0; let niumaLastKey = '';
  const NIUMA_FATIGUE_MAX = 2600; /* 累计位移 px → 累→休息/瞌睡/睡 */
  const NIUMA_REV = { idle:'huXi', blink:'zhaYan', walk:'zouLu', run:'benPao', turn:'zhuanShen', think:'siKao', work:'siKao', wait:'huXi', sleep:'shuiJiao', doze:'keShui', happy:'kaiXin', cheer:'guZhang', sad:'weiQu', angry:'shengQi', surprised:'jingYa', confused:'yiHuo', greet:'zhaoshou', nod:'dianTou', shake:'yaoTou', held:'held', graze:'graze', headbutt:'headbutt', tail:'yaoWei' };
  const NIUMA_SPEED = { walk: 60, run: 160 }; /* 屏幕 px/s */
  /* R502：仅 6 方向；15° 斜移身体同倾 15° */
  const NIUMA_DIRV = { right:[1,0], left:[-1,0], ur15:[Math.cos(Math.PI/12),-Math.sin(Math.PI/12)], dr15:[Math.cos(Math.PI/12),Math.sin(Math.PI/12)], ul15:[-Math.cos(Math.PI/12),-Math.sin(Math.PI/12)], dl15:[-Math.cos(Math.PI/12),Math.sin(Math.PI/12)] };
  const NIUMA_LEAN = { right:0, left:0, ur15:-15, dr15:15, ul15:-15, dl15:15 }; /* R503：左斜镜像后视觉方向修正 */
  function niumaClass(on) { try { const el = document.getElementById('dongZuo'); if (el) el.classList.toggle('niuma', !!on); } catch { /* noop */ } }
  const NIUMA_MAP = { huXi:'idle', zhaYan:'blink', yaoWei:'idle', duZui:'idle', kaiXin:'happy', zhaoshou:'greet', tuiShou:'greet', tiJiao:'angry', zouLu:'walk', dianTou:'nod', yaoTou:'shake', waiTou:'confused', bengTiao:'happy', keShui:'doze', haiXiu:'sad', shengQi:'angry', weiQu:'sad', jingYa:'surprised', siKao:'think', zhuanQuan:'happy', tiaoWu:'happy', guZhang:'cheer', huiShou:'greet', huanYing:'greet', paXia:'sleep', qiLi:'idle', shenLan:'idle', daHaQian:'doze', yiHuo:'confused', daGun:'happy', shuiJiao:'sleep', shenZhua:'greet', benPao:'run', zhuanShen:'turn', held:'held', graze:'graze', headbutt:'headbutt', yaoWei:'tail' };
  /* R504：朝向/倾斜/悬摆烘焙进 canvas（ctx transform＋平滑），不再 CSS transform→消除复合重采样脏闪 */
  function niumaTransform(sx, extraRot) { niumaSx = (sx === undefined ? niumaFacing : sx); niumaWobble = extraRot || 0;
    try { const el = document.getElementById('dongZuo'); if (el) el.style.transform = ''; } catch { /* noop */ } niumaDraw(); }
  function niumaDraw() { const z = niumaZt; if (!z || !z.cv) return; const im = z.atlases[z.cur]; if (!im) return;
    /* R505：仅当帧/变换变化才重绘→避免透明窗 60fps 冗余复合闪 */
    const key = z.cur + ':' + z.i + ':' + niumaSx + ':' + niumaLean + ':' + niumaWobble;
    if (key === niumaLastKey) return; niumaLastKey = key;
    const g = z.ctx, cw = z.cv.width, ch = z.cv.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cw, ch);
    g.translate(cw / 2, ch); g.rotate((niumaLean + niumaWobble) * Math.PI / 180); g.scale(niumaSx, 1); g.translate(-cw / 2, -ch);
    g.imageSmoothingEnabled = false; /* R505：nearest→无半透脏边闪 */
    const dw = cw, dh = cw * (z.fh / z.fw), dy = ch - dh;
    g.drawImage(im, (z.i % z.cols) * z.fw, Math.floor(z.i / z.cols) * z.fh, z.fw, z.fh, 0, dy, dw, dh);
    g.setTransform(1, 0, 0, 1, 0, 0); }
  function niumaInit(d, imgEl, base) {
    const meta = d.meta || {}; const fw = meta.frameW || 640, fh = meta.frameH || 400, cols = meta.cols || 4;
    const ids = Object.keys(d.actions || {}); if (!ids.length) return false;
    const cv = document.getElementById('niumaCv'); if (!cv) return false;
    /* R503：内部 640(4×源) crisp；CSS 整数倍平滑缩放→旋转/倾斜边缘抗锯齿干净，无脏像素闪 */
    cv.width = 640; cv.height = 640;
    niumaZt = { d, img: imgEl, base, fw, fh, cols, atlases: {}, cur: 'idle', i: 0, last: 0, fps: 12, loop: true, next: 'idle', ready: false, cv, ctx: cv.getContext('2d') };
    let pending = ids.length;
    const done = () => { if (--pending === 0) { if (Object.keys(niumaZt.atlases).length) { niumaZt.ready = true; niumaClass(true); cv.style.display = 'block';
      try { imgEl.style.display = 'none'; const hou = document.getElementById('cengHou'); if (hou) hou.style.display = 'none'; } catch { /* noop */ }
      niumaPlay('idle'); niumaMicro(); } else { niumaZt = null; } } };
    /* R502：只加载图集 Image，逐帧 drawImage 直绘（不再批量 toDataURL，消除化形初卡顿） */
    ids.forEach((id) => { const a = d.actions[id]; const im = new Image();
      im.onload = () => { niumaZt.atlases[id] = im; done(); }; im.onerror = () => done(); im.src = base + a.sheet; });
    return true;
  }
  function niumaPlay(id) {
    if (!niumaZt || !niumaZt.ready) return false;
    const a = niumaZt.d.actions[id]; if (!a || !niumaZt.atlases[id]) return false;
    niumaZt.cur = id; niumaZt.i = 0; niumaZt.last = 0; niumaZt.fps = a.fps || 12; niumaZt.loop = a.loop !== false; niumaZt.next = a.next || 'idle';
    if (id === 'sleep') { niumaSleepStart = Date.now(); niumaWakeCount = 0; niumaWakeNeed = 1; }
    if (id === 'turn') niumaLean = 0;
    if ((id === 'walk' || id === 'run') && !niumaSteer) { niumaDir = niumaFacing < 0 ? 'left' : 'right'; niumaMoving = true; niumaLean = 0; niumaTransform(); }
    sheetZt = { frames: new Array(a.frames), img: niumaZt.img, i: 0, fps: niumaZt.fps, last: 0 };
    niumaTransform(); niumaDraw();
    if (!niumaLoop) { const step = (t) => { if (!niumaZt) { niumaLoop = null; return; }
      const z = niumaZt;
      if (jinYongDongZuo[NIUMA_REV[z.cur] || '']) { z.i = 0; if (sheetZt) sheetZt.i = 0; niumaDraw(); niumaLoop = requestAnimationFrame(step); return; }
      if (!z.last || t - z.last >= 1000 / z.fps) { z.last = t; z.i++;
        const N = z.d.actions[z.cur].frames;
        if (z.cur === 'turn') { const p = Math.min(1, z.i / N); niumaTransform(niumaFacing * Math.cos(Math.PI * p)); if (z.i >= N) niumaFacing = -niumaFacing; }
        if (z.i >= N) { if (z.loop) { z.i = 0; } else { niumaPlay(z.next); niumaLoop = requestAnimationFrame(step); return; } }
        if (sheetZt) sheetZt.i = z.i;
        niumaDraw(); if (z.cur === 'turn' && z.i === 0) niumaTransform();
        if (z.cur === 'held') niumaTransform(undefined, Math.sin(t / 260) * 5); /* R503：被提起悬摆 */
        if (niumaDecelUntil && Date.now() > niumaDecelUntil && !niumaSteer) { niumaDecelUntil = 0; niumaMoving = false; niumaPlay('idle'); niumaLoop = requestAnimationFrame(step); return; }
        const sp = NIUMA_SPEED[z.cur];
        if (sp && niumaMoving && niumaDir) { const v = NIUMA_DIRV[niumaDir] || [niumaFacing, 0];
          try { window.warmyMimic?.zouBu?.({ dx: sp / z.fps * v[0], dy: sp / z.fps * v[1] }); } catch { /* noop */ }
          niumaFatigue += sp / z.fps;
          if (niumaFatigue > NIUMA_FATIGUE_MAX) { niumaFatigue = 0; niumaMoving = false; niumaPlay(Math.random() < 0.5 ? 'doze' : 'sleep'); niumaLoop = requestAnimationFrame(step); return; } } }
      niumaLoop = requestAnimationFrame(step); }; niumaLoop = requestAnimationFrame(step); }
    return true;
  }
  /* R502：主进程漫步给方向/模式；渲染层设朝向+倾斜+走/跑并位移 */
  function niumaSetDir(dir, mode) { niumaDir = dir || null; niumaMoving = !!dir; niumaSteer = !!dir;
    if (dir) { niumaDecelUntil = 0; niumaFacing = (dir === 'left' || dir === 'ul15' || dir === 'dl15') ? -1 : 1; niumaLean = NIUMA_LEAN[dir] || 0;
      /* R504：同模式不重置帧相位→腿完整步态不被抵消 */
      const want = mode === 'run' ? 'run' : 'walk';
      if (niumaZt && niumaZt.cur !== want) niumaPlay(want); else niumaTransform(); }
    else { niumaLean = 0;
      if (niumaZt && niumaZt.cur === 'run') { niumaDecelUntil = Date.now() + 2500; niumaMoving = true; niumaPlay('walk'); }
      else { niumaDecelUntil = 0; niumaMoving = false; if (niumaZt && (niumaZt.cur === 'walk' || niumaZt.cur === 'run')) niumaPlay('idle'); }
      niumaTransform(); } }
  /* R505：眨眼降频——微动作 6-20s 随机，blink 仅 30%（其余甩尾），仅 idle 未移动 */
  function niumaMicro() { if (niumaMicroTimer) clearTimeout(niumaMicroTimer);
    niumaMicroTimer = setTimeout(() => { niumaMicroTimer = 0;
      if (niumaZt && niumaZt.ready && niumaZt.cur === 'idle' && !niumaMoving) niumaPlay(Math.random() < 0.3 ? 'blink' : 'tail');
      niumaMicro(); }, 6000 + Math.random() * 14000); }
  /* R503：贴边被夹取无位移→停步不原地踏步 */
  function niumaBlocked() { if (!niumaZt) return; niumaDecelUntil = 0; niumaMoving = false; niumaSteer = false; niumaLean = 0; niumaTransform(); if (niumaZt.cur === 'walk' || niumaZt.cur === 'run') niumaPlay('idle'); }
  function niumaHeld(on) { if (!niumaZt || !niumaZt.ready) return; niumaMoving = false; niumaPlay(on ? 'held' : 'idle'); }
  function niumaWake() { if (!niumaZt) return; if (niumaZt.cur !== 'sleep' && niumaZt.cur !== 'doze') return;
    const slept = Date.now() - niumaSleepStart; niumaWakeNeed = slept > 15000 ? 3 : 1; niumaWakeCount++;
    if (niumaWakeCount >= niumaWakeNeed) { niumaFatigue = 0; niumaPlay('idle'); } }
  function yingYongSheet(srcJson, imgEl, baseDir) {
    try {
      const d = typeof srcJson === 'string' ? JSON.parse(srcJson) : srcJson;
      if (d && d.actions && Object.keys(d.actions).length) { tingZhiSheet(); return niumaInit(d, imgEl, baseDir); }
      if (!d || !d.frames || !Array.isArray(d.frames) || !d.frames.length) return false;
      const base = String(baseDir || '');
      const jieXi = (f) => {
        const s = String(typeof f === 'string' ? f : (f && f.src) || '');
        if (!s) return '';
        if (/^(data:|file:|https?:|\.\/mimic\/)/.test(s) || !base) return s;
        return base + s; /* 相对帧路径 → 相对 JSON 所在目录 */
      };
      const frames = d.frames.map(jieXi).filter(Boolean);
      if (!frames.length) return false;
      tingZhiSheet();
      sheetZt = { frames, img: imgEl || document.getElementById('tupian'), i: 0, fps: Math.max(1, Math.min(30, Number(d.fps) || 8)), last: 0 };
      if (sheetZt.img) { sheetZt.img.src = frames[0]; kaiShiSheet(); }
      return true;
    } catch { return false; }
  }
  let sheetLoop = null;
  function kaiShiSheet() {
    if (sheetLoop) return;
    const step = (t) => {
      if (!sheetZt || !sheetZt.img || sheetZt.frames.length < 2) { sheetLoop = null; return; }
      if (!sheetZt.last || t - sheetZt.last >= 1000 / sheetZt.fps) {
        sheetZt.last = t;
        sheetZt.i = (sheetZt.i + 1) % sheetZt.frames.length;
        sheetZt.img.src = sheetZt.frames[sheetZt.i];
      }
      sheetLoop = requestAnimationFrame(step);
    };
    sheetLoop = requestAnimationFrame(step);
  }
  function tingZhiSheet() {
    if (sheetLoop) { try { cancelAnimationFrame(sheetLoop); } catch { /* noop */ } sheetLoop = null; }
    if (niumaLoop) { try { cancelAnimationFrame(niumaLoop); } catch { /* noop */ } niumaLoop = null; }
    if (niumaMicroTimer) { clearTimeout(niumaMicroTimer); niumaMicroTimer = 0; }
    niumaZt = null; niumaFacing = 1; niumaLean = 0; niumaDir = null; niumaMoving = false; niumaSteer = false; niumaFatigue = 0; niumaClass(false);
    try { const cv = document.getElementById('niumaCv'); if (cv) cv.style.display = 'none';
      const im = document.getElementById('tupian'); if (im) { im.style.display = ''; im.style.transform = ''; }
      const hou = document.getElementById('cengHou'); if (hou) hou.style.display = '';
      const dz = document.getElementById('dongZuo'); if (dz) dz.style.transform = ''; } catch { /* noop */ }
    sheetZt = null;
  }
  window.__mimicSheet = yingYongSheet;
  window.__mimicSheetTing = tingZhiSheet;
  /* R221：探针暴露点（帧数/fps/当前帧） */
  window.__mimicSheetZt = () => (sheetZt ? { frames: sheetZt.frames.length, fps: sheetZt.fps, i: sheetZt.i } : null);
  /* R501：精灵态探针（当前动作/帧/朝向）供验收 */
  window.__mimicNiuma = () => (niumaZt ? { cur: niumaZt.cur, i: niumaZt.i, facing: niumaFacing, ready: niumaZt.ready, lean: niumaLean, dir: niumaDir, moving: niumaMoving, fatigue: Math.round(niumaFatigue), sleepStart: niumaSleepStart, wakeCount: niumaWakeCount, wakeNeed: niumaWakeNeed } : null);
  /* R502：被提起/唤醒/漫步方向 钩子 */
  window.__mimicHeld = niumaHeld;
  window.__mimicWake = niumaWake;
  window.__mimicZouLuDir = niumaSetDir;
  window.__mimicBlocked = niumaBlocked;
  /* R504：微动作验收钩子（idle 时立即播 blink/tail） */
  window.__mimicWeiDong = () => { if (niumaZt && niumaZt.ready && niumaZt.cur === 'idle') niumaPlay(Math.random() < 0.5 ? 'blink' : 'tail'); return niumaZt ? niumaZt.cur : null; };
  /* R501：禁用表/轮询探针（验收直触发，不依赖 10s 轮询） */
  window.__mimicJinYong = () => jinYongDongZuo;
  window.__mimicGengXinJinYong = gengXinJinYongBiao;
})();
