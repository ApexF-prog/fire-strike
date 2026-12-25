/* ============================================================
 * FireStrike — gun-models.js
 * 写实枪械建模（覆盖 NS.Models3D.buildGun）
 * 全部采用：圆角侧视轮廓挤出 / 车削回转体 / 管状曲线 / PBR 金属材质，
 * 彻底取代早期方块拼装造型。
 * 坐标约定：+Z 枪口方向，+Y 向上，X 为枪宽。
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const T = window.THREE;
  const M = NS.Models3D;
  if (!T || !M) return;
  const K = M._kit || {};
  const rboxGeo = K.rboxGeo;
  const boxGeo = K.boxGeo;
  const cylGeo = K.cylGeo;
  const sphGeo = K.sphGeo;
  const cv = K.cv;
  const texOf = K.texOf;
  const noiseOn = K.noiseOn;

  /* ============================================================
   * 共享纹理：拉丝金属 / 木纹 / 环境反射
   * ============================================================ */
  let _brush = null, _woodT = null, _env = null;
  let _skinKind = 'brushed';
  const _skins = {};

  function brushTex() {
    if (_brush) return _brush;
    const c = cv(128, 128), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 460; i++) {
      const x = Math.random() * 128, y = Math.random() * 128, len = 10 + Math.random() * 70;
      g.strokeStyle = Math.random() < 0.55 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (Math.random() - 0.5) * 1.5); g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 0.6;
      const x = Math.random() * 128, y = Math.random() * 128;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 26, y + (Math.random() - 0.5) * 26); g.stroke();
    }
    noiseOn(g, 128, 128, 8);
    _brush = texOf(c, 2, 2);
    return _brush;
  }
  // 按武器生成不同表面工艺纹理：碳纤维 / 龙鳞 / 数码迷彩 / 蚀刻 / 锤纹，打破"换色同模"观感
  function skinTex(kind) {
    if (kind === 'brushed') return brushTex();
    if (_skins[kind]) return _skins[kind];
    const c = cv(128, 128), g = c.getContext('2d');
    const rnd = NS.lcg(NS.hash32('skin-' + kind));
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    if (kind === 'carbon') {
      for (let y = 0; y < 128; y += 8) for (let x = 0; x < 128; x += 8) {
        const d = ((x + y) / 8) % 2 === 0;
        g.fillStyle = d ? '#b8c0c8' : '#dfe4ea';
        g.fillRect(x, y, 7, 3.5);
        g.fillStyle = d ? '#e6ebf0' : '#aeb6c0';
        g.fillRect(x, y + 4, 3.5, 3.5);
        g.fillRect(x + 4, y + 4, 3.5, 3.5);
      }
    } else if (kind === 'scale') {
      for (let row = 0; row < 10; row++) for (let col = 0; col < 9; col++) {
        const x = col * 16 + (row % 2 ? 8 : 0), y = row * 14;
        g.fillStyle = row % 2 ? '#d2d8df' : '#e6ebf2';
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI); g.fill();
        g.strokeStyle = 'rgba(40,48,60,0.30)'; g.lineWidth = 1.2;
        g.beginPath(); g.arc(x, y, 9, 0, Math.PI); g.stroke();
      }
    } else if (kind === 'camo') {
      const shades = ['#9aa4a8', '#c0c8c4', '#e2e5df', '#7e8a8f'];
      for (let i = 0; i < 46; i++) {
        const x = Math.floor(rnd() * 16) * 8, y = Math.floor(rnd() * 16) * 8;
        const w = (2 + Math.floor(rnd() * 4)) * 8, h = (1 + Math.floor(rnd() * 3)) * 8;
        g.fillStyle = shades[Math.floor(rnd() * shades.length)];
        g.fillRect(x, y, w, h);
      }
    } else if (kind === 'etch') {
      g.strokeStyle = 'rgba(55,65,82,0.34)'; g.lineWidth = 1.1;
      for (let i = -128; i < 256; i += 16) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
        g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
      }
      g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1;
      for (let y = 16; y < 128; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
      }
    } else {
      // 锤纹 / 锻造麻点
      for (let i = 0; i < 260; i++) {
        const x = rnd() * 128, y = rnd() * 128, r = 1.5 + rnd() * 4;
        const rg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,0.30)');
        rg.addColorStop(0.65, 'rgba(120,130,145,0.22)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    }
    noiseOn(g, 128, 128, 5);
    _skins[kind] = texOf(c, 2, 2);
    return _skins[kind];
  }
  function woodTex() {
    if (_woodT) return _woodT;
    const c = cv(128, 128), g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 42; i++) {
      const y = Math.random() * 128;
      g.strokeStyle = 'rgba(30,14,4,' + (0.06 + Math.random() * 0.14).toFixed(2) + ')';
      g.lineWidth = 1 + Math.random() * 1.6;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(40, y + (Math.random() - 0.5) * 9, 90, y + (Math.random() - 0.5) * 9, 128, y + (Math.random() - 0.5) * 5);
      g.stroke();
    }
    noiseOn(g, 128, 128, 10);
    _woodT = texOf(c, 1, 1);
    return _woodT;
  }
  // 小型程序化立方体环境贴图：让金属有真实反射层次（不再像塑料玩具）
  function envCube() {
    if (_env) return _env;
    function face(top, mid, bot, strip) {
      const c = cv(32, 32), g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 32);
      gr.addColorStop(0, top); gr.addColorStop(0.52, mid); gr.addColorStop(1, bot);
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      if (strip) { g.fillStyle = 'rgba(220,232,248,0.42)'; g.fillRect(strip[0], 0, strip[1], 32); }
      // 细微横向金属反射带：模拟工业棚拍柔光箱，避免枪身出现纯白塑料块
      g.fillStyle = 'rgba(190,208,228,0.12)'; g.fillRect(0, 9, 32, 3);
      g.fillStyle = 'rgba(10,14,20,0.18)'; g.fillRect(0, 24, 32, 4);
      return c;
    }
    const faces = [
      face('#8fa1b8', '#465468', '#101520', [6, 5]),
      face('#8698b0', '#404e62', '#0e131d', [20, 6]),
      face('#a3b4c8', '#74859e', '#46546a', null),
      face('#1c222e', '#121720', '#080b10', null),
      face('#94a6bc', '#4c5b70', '#121824', [4, 4]),
      face('#8b9db4', '#445268', '#101520', [22, 5])
    ];
    const t = new T.CubeTexture(faces);
    t.needsUpdate = true;
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    _env = t;
    return t;
  }

  function PBR(color, o) {
    o = o || {};
    // 保留枪身实心面与金属层次：r128 下轻度压暗即可，过度压暗会让第一人称枪模只剩高光轮廓像骨架
    const c = new T.Color(color);
    c.multiplyScalar(o.k === undefined ? 0.60 : o.k);
    const m = new T.MeshStandardMaterial({
      color: c,
      roughness: o.rough === undefined ? 0.42 : o.rough,
      metalness: o.metal === undefined ? 0.62 : o.metal,
      envMap: envCube(),
      envMapIntensity: o.envI === undefined ? 0.38 : o.envI
    });
    if (o.tex !== false) { const t = skinTex(_skinKind); m.map = t; m.bumpMap = t; m.bumpScale = 0.0012; }
    return m;
  }
  function woodMat(hex) {
    const c = new T.Color(hex); c.multiplyScalar(0.62);
    return new T.MeshStandardMaterial({
      color: c, map: woodTex(), bumpMap: woodTex(), bumpScale: 0.0012,
      roughness: 0.62, metalness: 0.08, envMap: envCube(), envMapIntensity: 0.35
    });
  }

  /* ============================================================
   * 武器配色（CF 端游英雄级）
   * ============================================================ */
  const STYLE = {
    thunder:      { body: 0x3e4d63, trim: 0xbcd6f5, glow: 0x3fc8ff },
    flame:        { body: 0x4a1410, trim: 0xf0a83a, glow: 0xff6a1c },
    m200:         { body: 0x1b3358, trim: 0xe0c070, glow: 0x58c8ff },
    star:         { body: 0x1c2b58, trim: 0xa9c4f0, glow: 0x6fe4ff },
    barrett:      { body: 0x232120, trim: 0x8a201c, glow: 0xff4636 },
    dragonblade:  { body: 0x2c2d35, trim: 0xd9b04a, glow: 0xff9a2e },
    kylin:        { body: 0x3c2d1a, trim: 0xf2c24d, glow: 0xffb63a },
    cop:          { body: 0x2e333c, trim: 0xe8bd55, glow: 0xffd25a },
    colt:         { body: 0x3a3f4a, trim: 0xe8bd55, glow: 0xffd25a },
    gatling:      { body: 0x2c2925, trim: 0xf0bd5c, glow: 0xff5a26 },
    blackdragon:  { body: 0x15171e, trim: 0xc9a24e, glow: 0xff3a2a },
    blackknight:  { body: 0x1a1d24, trim: 0xd9b860, glow: 0xffd25a },
    death:        { body: 0x24172e, trim: 0xb09cd6, glow: 0xb44dff },
    rose:         { body: 0x8a566a, trim: 0xf5c6d5, glow: 0xff7ab8 },
    wusheng:      { body: 0x1f3526, trim: 0xf0bd5c, glow: 0xffc24d },
    prism:        { body: 0x5a6899, trim: 0xd8e2ff, glow: 0x7df0ff },
    azure:        { body: 0x163746, trim: 0xc2a86a, glow: 0x36d6ff },
    dragonblood:  { body: 0x3e1014, trim: 0xf0a848, glow: 0xff4636 },
    shadow:       { body: 0x7e8b9c, trim: 0x5fc8ff, glow: 0x5fc8ff },
    darksoldier:  { body: 0x15151c, trim: 0x9a66e0, glow: 0xc03aff },
    qilin:        { body: 0x3a2c19, trim: 0xf2c24d, glow: 0xffd24d },
    mech:         { body: 0x4f4330, trim: 0xf0a848, glow: 0xffa53a },
    blackshark:   { body: 0x15222f, trim: 0x7fa6cc, glow: 0x3fa8ff },
    supernova:    { body: 0x1d2d52, trim: 0xf0d080, glow: 0x6fd8ff },
    apocalypse:   { body: 0x7f8490, trim: 0xf0c860, glow: 0xffd76a },
    goldrose:     { body: 0x5e4620, trim: 0xf2cc70, glow: 0xffd86a },
    xuanwu:       { body: 0x172a21, trim: 0x7cc098, glow: 0x6fe0a0 },
    white:        { body: 0x8a919b, trim: 0xf0d090, glow: 0xffe0a0 },
    zhuque:       { body: 0x571410, trim: 0xf0a848, glow: 0xff7a2a },
    fire91:       { body: 0x421410, trim: 0xf0a848, glow: 0xff6a1c },
    tianlong:     { body: 0x231717, trim: 0xf2c24d, glow: 0xffd24d },
    judge:        { body: 0x9aa0ad, trim: 0x23262e, glow: 0x7fb8ff },
    aurora:       { body: 0x561211, trim: 0xc9a24e, glow: 0xff3a2a },
    bzhuque:      { body: 0x4d100d, trim: 0xf0a848, glow: 0xff5a2a },
    coil:         { body: 0x3f4854, trim: 0xd9b860, glow: 0xbfd8ff },
    inferno:      { body: 0x4c3515, trim: 0xf0bd5c, glow: 0xff8a2a },
    thunder12:    { body: 0x1d222a, trim: 0x8fb8e8, glow: 0x5fc8ff },
    shura:        { body: 0x201413, trim: 0xf05a30, glow: 0xff4a2a },
    tianshen:     { body: 0x878d97, trim: 0xf0c860, glow: 0x6fd0ff },
    qingtian:     { body: 0x28364f, trim: 0xd9b860, glow: 0x6fd8ff },
    longxiao:     { body: 0x42140f, trim: 0xf0bd5c, glow: 0xff6a2a },
    butterfly:    { body: 0x6a4a7e, trim: 0xe8d2b0, glow: 0xff7a2e },
    pluto:        { body: 0x2b3e5c, trim: 0xe0c070, glow: 0x66d8ff }
  };
  // 新英雄级套用的基础枪型（保持各武器轮廓辨识度）
  const SIG_V = {
    shadow: 1, darksoldier: 1, qilin: 1, mech: 1, blackshark: 1, ak12apoc: 1, flame: 1,
    fire91: 3, white: 3, xuanwu: 3, zhuque: 3,
    apocalypse: 0, wusheng: 0, blackdragon: 0, blackknight: 0, death: 0, rose: 0, prism: 0, azure: 0, dragonblood: 0, thunder: 0,
    supernova: 2, qbzgoldrose: 2,
    tianlong: 0, judge: 0, star: 3,
    aurora: 1, bzhuque: 1,
    coil: 2, thunder12: 1, shura: 1, tianshen: 1, inferno: 0, pluto: 3,
    m200: 2, barrett: 1, gatling: 1
  };
  const GLOW_COLORS = [0x55e0ff, 0x4fd17a, 0x4da3ff, 0xffc24d, 0xffb84d, 0xff4d6a];

  /* ============================================================
   * 主构建函数
   * ============================================================ */
  M.buildGun = function (w) {
    w = w || {};
    const g = new T.Group();
    const cat = w.cat || 'rifle';
    const sig = w.sig || null;
    const st = (sig && STYLE[sig]) || null;
    const rar = w.rarity || 0;
    const isHero = rar >= 3;
    const accentStr = NS.RARITY ? NS.RARITY[rar].color : '#ffffff';
    const accCol = new T.Color(accentStr);
    const rnd = NS.lcg(NS.hash32(w.id || w.name || 'x'));
    // 表面工艺：旗舰按主题指定，其余按武器 ID 确定性分配
    const SKIN_BY_SIG = {
      thunder: 'carbon', flame: 'scale', m200: 'carbon', star: 'etch', barrett: 'hammer',
      blackdragon: 'scale', blackknight: 'etch', death: 'etch', rose: 'etch', wusheng: 'scale',
      prism: 'etch', azure: 'scale', dragonblood: 'scale', shadow: 'carbon', darksoldier: 'hammer',
      qilin: 'scale', mech: 'hammer', blackshark: 'scale', supernova: 'etch', apocalypse: 'etch',
      goldrose: 'etch', xuanwu: 'hammer', white: 'carbon', zhuque: 'scale', tianlong: 'scale',
      judge: 'etch', aurora: 'hammer', bzhuque: 'scale', coil: 'scale', gatling: 'hammer',
      inferno: 'scale', thunder12: 'carbon', shura: 'etch', tianshen: 'etch', pluto: 'carbon'
    };
    const SKINS = ['brushed', 'carbon', 'scale', 'camo', 'etch', 'hammer'];
    _skinKind = (sig && SKIN_BY_SIG[sig]) || SKINS[Math.floor(rnd() * SKINS.length)];

    // ---- 配色 ----
    let bodyHex;
    if (st) bodyHex = st.body;
    else if (cat === 'melee' || cat === 'grenade') bodyHex = 0x3a4048;
    else {
      const SK = [0x30353d, 0x383a33, 0x2d3038, 0x3a342d, 0x2b3430, 0x3c322e];
      bodyHex = SK[Math.floor(rnd() * SK.length)];
      if (rar >= 2) bodyHex = new T.Color(bodyHex).lerp(accCol, 0.22).getHex();
    }
    if (w.id === 'm4a1') bodyHex = 0x2c313a;
    else if (w.id === 'ak47') bodyHex = 0x24272d;
    const trimHex = st ? st.trim : (rar >= 3 ? 0xcdb073 : 0x8a929c);
    const glowHex = st ? st.glow : (GLOW_COLORS[rar] || 0x55e0ff);
    const glowColor = new T.Color(glowHex);

    // ---- 材质 ----
    const matBody = PBR(bodyHex, { rough: isHero ? 0.46 : 0.55, metal: isHero ? 0.46 : 0.38 });
    const matDark = PBR(0x191c21, { rough: 0.7, metal: 0.25 });
    const matBlack = PBR(0x1f232a, { rough: 0.5, metal: 0.55 });
    const matSteel = PBR(0x4f5863, { rough: 0.4, metal: 0.62 });
    const matChrome = PBR(0x8c96a2, { rough: 0.3, metal: 0.72, envI: 0.44, k: 0.40 });
    const matTrim = PBR(trimHex, { rough: 0.44, metal: 0.56, envI: 0.4, k: 0.34 });
    const matWood = woodMat(st && bodyHex === 0x5a1a14 ? 0x5e3418 : 0x70461f);
    const matWood2 = woodMat(0x4e2f14);
    const matOlive = PBR(0x333a2d, { rough: 0.68, metal: 0.2 });
    const matRubber = PBR(0x15181c, { rough: 0.88, metal: 0.08, tex: false });
    const matMag = st ? matDark : PBR(0x6e4622, { rough: 0.54, metal: 0.3 });
    const matBlade = PBR(0x8e9aa8, { rough: 0.34, metal: 0.62, envI: 0.45, k: 0.45 });
    const matGlow = new T.MeshStandardMaterial({ color: glowHex, emissive: glowHex, emissiveIntensity: 1.8, roughness: 0.32, metalness: 0.2, envMap: envCube(), envMapIntensity: 0.6 });
    const matGlowCore = new T.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const matGlowSoft = new T.MeshBasicMaterial({ color: glowHex, transparent: true, opacity: 0.13, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const matLens = new T.MeshStandardMaterial({ color: 0x122236, roughness: 0.06, metalness: 0.92, emissive: glowHex, emissiveIntensity: 0.2, envMap: envCube(), envMapIntensity: 0.85 });

    const G = g;
    // ---- 几何工具（闭包绑定到当前武器）----
    function put(mesh, x, y, z, rx, ry, rz) {
      mesh.position.set(x || 0, y || 0, z || 0);
      if (rx) mesh.rotation.x = rx; if (ry) mesh.rotation.y = ry; if (rz) mesh.rotation.z = rz;
      G.add(mesh); return mesh;
    }
    function RB(w2, h2, d2, r, mat, x, y, z, rx, ry, rz) {
      const rr = r === undefined ? Math.min(w2, h2, d2) * 0.3 : r;
      return put(new T.Mesh(rboxGeo(w2, h2, d2, rr, 4), mat), x, y, z, rx, ry, rz);
    }
    function CY(rt, rb, len, mat, x, y, z, axis, seg) {
      const m = new T.Mesh(cylGeo(rt, rb, len, seg || 24), mat);
      if (axis === 'z') m.rotation.x = Math.PI / 2;
      else if (axis === 'x') m.rotation.z = Math.PI / 2;
      m.position.set(x || 0, y || 0, z || 0); G.add(m); return m;
    }
    function SP(r, mat, x, y, z, sx, sy, sz, seg) {
      const m = new T.Mesh(sphGeo(r, seg || 14), mat); m.position.set(x || 0, y || 0, z || 0);
      if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
      G.add(m); return m;
    }
    function CONE(r, h, mat, x, y, z, rx, ry, rz, seg) {
      return put(new T.Mesh(new T.ConeGeometry(r, h, seg || 16), mat), x, y, z, rx, ry, rz);
    }
    function TOR(r, tube, mat, x, y, z, rx, ry, rz, arc, seg) {
      return put(new T.Mesh(new T.TorusGeometry(r, tube, 10, seg || 28, arc || Math.PI * 2), mat), x, y, z, rx, ry, rz);
    }
    function polyShape(pts, r) {
      const shape = new T.Shape();
      const n = pts.length;
      const P = pts.map(p => new T.Vector2(p[0], p[1]));
      if (!r) { shape.moveTo(P[0].x, P[0].y); for (let i = 1; i < n; i++) shape.lineTo(P[i].x, P[i].y); shape.closePath(); return shape; }
      function corner(i) {
        const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n];
        const v1 = new T.Vector2().subVectors(p0, p1), v2 = new T.Vector2().subVectors(p2, p1);
        const l1 = v1.length(), l2 = v2.length();
        const rr = Math.min(r, l1 * 0.45, l2 * 0.45);
        v1.normalize(); v2.normalize();
        return { a: new T.Vector2().copy(p1).addScaledVector(v1, rr), b: new T.Vector2().copy(p1).addScaledVector(v2, rr), c: p1 };
      }
      const c0 = corner(0);
      shape.moveTo(c0.b.x, c0.b.y);
      for (let i = 1; i <= n; i++) { const c = corner(i % n); shape.lineTo(c.a.x, c.a.y); shape.quadraticCurveTo(c.c.x, c.c.y, c.b.x, c.b.y); }
      shape.closePath();
      return shape;
    }
    function extrude(shape, depth, bt, bs, bseg) {
      const core = Math.max(0.002, depth - bt * 2);
      const geo = new T.ExtrudeGeometry(shape, { depth: core, bevelEnabled: bt > 0 && bs > 0, bevelThickness: bt, bevelSize: bs, bevelSegments: bseg || 3, steps: 1, curveSegments: 8 });
      geo.translate(0, 0, -core / 2);
      return geo;
    }
    // 侧视轮廓挤出：pts = [[z,y],...]，沿 X 居中
    function PR(pts, width, mat, x, y, z, o) {
      o = o || {};
      const bt = o.bt === undefined ? Math.min(width * 0.36, 0.032) : o.bt;
      const bs = o.bs === undefined ? Math.min(width * 0.12, 0.009) : o.bs;
      const geo = extrude(polyShape(pts, o.r || 0), width, bt, bs, o.bseg);
      const m = new T.Mesh(geo, mat);
      m.rotation.y = -Math.PI / 2;
      m.position.set(x || 0, y || 0, z || 0);
      if (o.rz) m.rotation.z = o.rz;
      G.add(m); return m;
    }
    // XY 平面轮廓挤出（刀刃 / 羽翼 / 侧饰）：pts = [[x,y],...]，沿 Z 厚度
    function XY(pts, depth, mat, x, y, z, o) {
      o = o || {};
      const bt = o.bt === undefined ? Math.min(depth * 0.35, 0.01) : o.bt;
      const bs = o.bs === undefined ? Math.min(depth * 0.3, 0.004) : o.bs;
      const geo = extrude(polyShape(pts, o.r || 0), depth, bt, bs, o.bseg);
      return put(new T.Mesh(geo, mat), x, y, z, o.rx, o.ry, o.rz);
    }
    // 车削回转体：prof = [[半径, z偏移], ...]，轴线沿 Z
    function LAT(prof, mat, x, y, z, seg) {
      const pts = prof.map(p => new T.Vector2(Math.max(0.0002, p[0]), p[1]));
      const geo = new T.LatheGeometry(pts, seg || 24);
      const m = new T.Mesh(geo, mat);
      m.rotation.x = Math.PI / 2;
      m.position.set(x || 0, y || 0, z || 0);
      G.add(m); return m;
    }
    // 管状曲线
    function TUBE(points, radius, mat, seg, radial) {
      const curve = new T.CatmullRomCurve3(points.map(p => new T.Vector3(p[0], p[1], p[2])));
      const geo = new T.TubeGeometry(curve, seg || 32, radius, radial || 8, false);
      const m = new T.Mesh(geo, mat); G.add(m); return m;
    }

    /* ---------- 通用枪支部件 ---------- */
    // 扳机护圈 + 扳机
    function guard(z0, y0, mat, sc, trigMat) {
      const s = sc || 1;
      PR([[-0.04 * s, 0], [-0.037 * s, -0.034 * s], [0, -0.044 * s], [0.037 * s, -0.034 * s], [0.04 * s, -0.002], [0.026 * s, -0.004], [0.024 * s, -0.02 * s], [0, -0.028 * s], [-0.024 * s, -0.02 * s], [-0.026 * s, 0]], 0.014, mat, 0, y0, z0, { r: 0.003, bt: 0.004, bs: 0.002 });
      PR([[-0.005, 0], [0.008, 0], [0.011, -0.015 * s], [0.004, -0.027 * s], [-0.005, -0.026 * s], [-0.001, -0.014 * s]], 0.007, trigMat || matSteel, 0, y0 - 0.006, z0 + 0.004, { r: 0.002, bt: 0.002, bs: 0.0015 });
    }
    // 握把（顶部锚点 zTop,yTop，向下向后倾）
    function gripAt(zTop, yTop, mat, tilt, len) {
      const L = len || 0.13, t = tilt === undefined ? 0.024 : tilt;
      PR([[-0.042, 0.018], [0.024, 0.018], [0.022, -0.012], [0.012 - t * 0.35, -L * 0.45], [-0.004 - t, -L], [-0.046 - t, -L - 0.002], [-0.058 - t, -L + 0.016], [-0.046 - t * 0.4, -L * 0.42]], 0.042, mat, 0, yTop, zTop, { r: 0.013 });
      RB(0.046, 0.014, 0.068, 0.006, matBlack, 0, yTop - L - 0.008, zTop - 0.03 - t);
    }
    // 顶部皮卡汀尼导轨
    function rail(z0, z1, y, w2, mat) {
      const len = z1 - z0, zc = (z0 + z1) / 2, W = w2 || 0.03;
      RB(W, 0.013, len, 0.004, mat, 0, y + 0.0065, zc);
      const n = Math.max(2, Math.floor(len / 0.036));
      for (let i = 0; i < n; i++) RB(W * 1.1, 0.007, 0.02, 0.002, mat, 0, y + 0.0155, z0 + (i + 0.5) * len / n);
    }
    // 机械瞄具（后觇孔 + 前准星）
    function irons(zRear, zFront, topY) {
      RB(0.05, 0.02, 0.05, 0.006, matBlack, 0, topY + 0.01, zRear);
      RB(0.044, 0.024, 0.016, 0.005, matBlack, 0, topY + 0.03, zRear);
      TOR(0.01, 0.0035, matSteel, 0, topY + 0.031, zRear, 0, 0, 0, 0, 18);
      CY(0.008, 0.008, 0.02, matSteel, 0.028, topY + 0.016, zRear, 'x', 12);
      RB(0.036, 0.02, 0.045, 0.006, matBlack, 0, topY + 0.01, zFront);
      for (const sx of [-1, 1]) RB(0.007, 0.048, 0.022, 0.003, matBlack, sx * 0.015, topY + 0.042, zFront);
      CONE(0.004, 0.036, matSteel, 0, topY + 0.04, zFront, 0, 0, 0, 8);
    }
    // 枪口装置（车削多级台阶）
    function muzzle(x, y, z, r, len, mat) {
      const h = len / 2;
      LAT([[0, -h], [r * 0.9, -h], [r, -h + 0.008], [r, -h + 0.011], [r * 0.64, -h + 0.013], [r * 0.64, -h + 0.023], [r, -h + 0.025], [r, -h + 0.04], [r * 0.7, -h + 0.042], [r * 0.7, -h + 0.05], [r, -h + 0.052], [r, h - 0.008], [r * 0.86, h], [0, h]], mat, x, y, z, 22);
    }
    // 光学瞄准镜
    function scope(z, y, len, r, bellR) {
      const L = len || 0.38, R = r || 0.019, BR = bellR || 0.037;
      CY(R, R, L, matBlack, 0, y, z, 'z', 28);
      // 物镜喇叭口
      LAT([[0, -0.01], [R * 1.04, 0], [BR, 0.03], [BR, 0.085], [BR * 1.04, 0.094], [BR * 0.9, 0.096], [BR * 0.84, 0.035], [0, 0.0]], matBlack, 0, y, z + L / 2, 28);
      // 目镜
      LAT([[0, -0.088], [R * 1.45, -0.086], [R * 1.62, -0.062], [R * 1.62, -0.012], [R * 1.02, 0], [0, 0.01]], matBlack, 0, y, z - L / 2, 28);
      const lf = new T.Mesh(new T.CircleGeometry(BR * 0.8, 26), matLens); lf.position.set(0, y, z + L / 2 + 0.095); G.add(lf);
      const lr = new T.Mesh(new T.CircleGeometry(R * 1.22, 24), matLens); lr.position.set(0, y, z - L / 2 - 0.087); lr.rotation.y = Math.PI; G.add(lr);
      // 调节塔
      CY(0.011, 0.011, 0.03, matBlack, 0, y + R + 0.011, z + 0.02, 'y', 16);
      CY(0.011, 0.011, 0.03, matBlack, R + 0.011, y, z + 0.02, 'x', 16);
      CY(0.01, 0.01, 0.026, matBlack, -(R + 0.01), y, z + 0.02, 'x', 16);
      // 镜环 + 底座
      for (const dz of [-L * 0.26, L * 0.24]) {
        TOR(R + 0.005, 0.0075, matBlack, 0, y, z + dz, 0, 0, 0, 0, 24);
        RB(0.032, R + 0.032, 0.034, 0.008, matBlack, 0, y - R - 0.012, z + dz);
      }
    }
    // 两脚架
    function bipod(z, y, spread, len, mat) {
      RB(0.03, 0.028, 0.04, 0.006, mat, 0, y, z);
      for (const sx of [-1, 1]) {
        const leg = new T.Mesh(cylGeo(0.0065, 0.0055, len, 14), mat);
        leg.position.set(sx * (0.03 + spread * 0.5), y - len * 0.42, z + 0.01);
        leg.rotation.z = sx * -spread * 2.2; leg.rotation.x = 0.16; G.add(leg);
        SP(0.011, matRubber, sx * (0.03 + spread), y - len * 0.42 - len * 0.44, z + 0.045);
      }
    }
    // 龙首（局部小组，面向 +Z）
    function dragonHead(mat, eyeMat, x, y, z, s, face) {
      const h = new T.Group();
      h.position.set(x || 0, y || 0, z || 0);
      if (face === 'up') h.rotation.x = -Math.PI / 2;
      else if (face === 'back') h.rotation.y = Math.PI;
      const add = (geo, mt, px, py, pz, rx, ry, rz, sx, sy, sz) => {
        const m = new T.Mesh(geo, mt); m.position.set(px || 0, py || 0, pz || 0);
        if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
        if (sx !== undefined) m.scale.set(sx, sy || sx, sz || sx);
        h.add(m); return m;
      };
      add(sphGeo(0.04 * s, 14), mat, 0, 0, 0, 0, 0, 0, 1.0, 0.9, 1.25);                    // 颅骨
      add(new T.ConeGeometry(0.03 * s, 0.11 * s, 14), mat, 0, -0.004 * s, 0.055 * s, Math.PI / 2, 0, 0); // 吻部
      add(rboxGeo(0.062 * s, 0.02 * s, 0.085 * s, 0.008 * s, 4), mat, 0, -0.022 * s, 0.03 * s);          // 下颚
      for (const sx of [-1, 1]) {
        add(new T.ConeGeometry(0.011 * s, 0.075 * s, 10), mat, sx * 0.026 * s, 0.042 * s, -0.035 * s, -0.75, 0, sx * -0.32); // 龙角
        add(new T.ConeGeometry(0.007 * s, 0.04 * s, 8), mat, sx * 0.04 * s, 0.012 * s, -0.04 * s, -0.3, 0, sx * -1.1);       // 鳃鳍
        add(sphGeo(0.0075 * s, 10), eyeMat, sx * 0.022 * s, 0.013 * s, 0.036 * s);                                             // 眼
        add(new T.ConeGeometry(0.0035 * s, 0.09 * s, 6), mat, sx * 0.045 * s, 0.0, 0.06 * s, 1.25, sx * 0.5, 0);              // 龙须
      }
      add(new T.ConeGeometry(0.009 * s, 0.05 * s, 8), mat, 0, 0.024 * s, -0.06 * s, -1.1, 0, 0); // 后鬃
      G.add(h); return h;
    }
    // 龙身缠绕（螺旋管）
    function dragonCoil(mat, x, y, z0, z1, r, turns, thick, phase) {
      const pts = [];
      const n = Math.max(20, Math.round(turns * 14));
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = (phase || 0) + t * turns * Math.PI * 2;
        const zz = z0 + (z1 - z0) * t, rr = r * (1 - 0.2 * Math.sin(t * Math.PI));
        pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr, zz]);
      }
      return TUBE(pts, thick || 0.007, mat, n * 2, 6);
    }
    // 侧向能量光翼（YZ 平面展开，朝后上方）
    function sideWings(mat, edgeMat, x, y, z, span, ang, count, thick, mirrorAng) {
      for (let i = 0; i < count; i++) {
        const len = span * (1 - i * 0.17);
        const a = ang + i * 0.24 + (mirrorAng || 0);
        const wid = len * 0.3;
        const cx = x * (1 + i * 0.06), cy = y + i * 0.012, cz = z - i * 0.028;
        const pts = [[0, 0], [len * 0.35, wid * 0.46], [len * 0.78, wid * 0.36], [len, wid * 0.08], [len * 0.84, -wid * 0.28], [len * 0.32, -wid * 0.4], [-len * 0.02, -wid * 0.14]];
        XY(pts, thick || 0.01, mat, cx, cy, cz, { r: len * 0.05, ry: Math.PI / 2, rz: a, bt: 0.003, bs: 0.002 });
        XY([[len * 0.08, wid * 0.16], [len * 0.4, wid * 0.22], [len * 0.8, wid * 0.14], [len * 0.95, wid * 0.05], [len * 0.6, wid * 0.02], [len * 0.25, 0]], 0.012, edgeMat, cx, cy, cz, { ry: Math.PI / 2, rz: a, bt: 0.001, bs: 0.001 });
      }
    }
    // 能量/闪电折线
    function zigtag(mat, x, y, z0, z1, amp, n) {
      const pts = [];
      const m = n || 6;
      for (let i = 0; i <= m; i++) {
        const t = i / m;
        pts.push([x + (i % 2 ? amp : -amp) * (1 - t * 0.5), y, z0 + (z1 - z0) * t]);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const dz = b[2] - a[2], dx = b[0] - a[0];
        const len = Math.hypot(dx, dz);
        const m2 = new T.Mesh(boxGeo(0.005, 0.004, len), mat);
        m2.position.set((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2);
        m2.rotation.y = Math.atan2(dx, dz); G.add(m2);
      }
    }
    // 能量核心
    function coreOrb(x, y, z, r) {
      const c = new T.Mesh(sphGeo(r || 0.024, 16), matGlowCore);
      c.position.set(x || 0, y || 0, z || 0); G.add(c);
      const halo = new T.Mesh(sphGeo((r || 0.024) * 1.55, 14), matGlowSoft);
      halo.position.copy(c.position); G.add(halo);
      G.userData.core = c; return c;
    }
    // 晶体（八面体）
    function crystal(mat, x, y, z, r, rot, sx, sy, sz) {
      const m = new T.Mesh(new T.OctahedronGeometry(r, 0), mat);
      m.position.set(x, y, z);
      m.rotation.set(rot || 0, (rot || 0) * 1.3, 0);
      if (sx !== undefined) m.scale.set(sx, sy || sx, sz || sx);
      G.add(m); return m;
    }
    // 齿轮（圆环 + 齿）
    function gear(mat, x, y, z, r, teeth, thick) {
      TOR(r, thick || 0.006, mat, x, y, z, 0, 0, 0, 0, 26);
      const n = teeth || 8;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2;
        RB((thick || 0.006) * 2.2, (thick || 0.006) * 2.6, r * 0.24, 0.002, mat, x + Math.cos(a) * (r + (thick || 0.006) * 1.4), y + Math.sin(a) * (r + (thick || 0.006) * 1.4), z, 0, 0, a);
      }
    }
    // 玫瑰花朵（层叠花瓣）
    function roseFlower(matPetal, matCore, x, y, z, s) {
      const h = new T.Group(); h.position.set(x, y, z);
      for (let ring = 0; ring < 3; ring++) {
        const n = 5 - ring, rr = 0.03 * s * (1 - ring * 0.25), tilt = 0.9 - ring * 0.28;
        for (let i = 0; i < n; i++) {
          const a = i / n * Math.PI * 2 + ring * 0.6;
          const p = new T.Mesh(sphGeo(0.022 * s, 10), matPetal);
          p.position.set(Math.cos(a) * rr, Math.sin(a) * rr * 0.7, ring * 0.012 * s);
          p.scale.set(1, 0.72, 0.4); p.rotation.z = a; p.rotation.x = tilt * 0.5; h.add(p);
        }
      }
      const c = new T.Mesh(sphGeo(0.014 * s, 10), matCore); c.position.set(0, 0.012 * s, 0.03 * s); h.add(c);
      G.add(h); return h;
    }

    /* ============================================================
     * 基础枪型构建
     * ============================================================ */
    // 自检：必需几何工具缺失时回退到旧构建器（理论上不会发生）
    if (!rboxGeo || !cylGeo) return G;

    // 锋利倒角版 PR：避免通用默认大倒角把枪身熔成香肠
    function crisp(pts, w, mat, x, y, z, o) {
      o = o || {};
      return PR(pts, w, mat, x, y, z, {
        r: o.r === undefined ? 0.004 : o.r,
        bt: o.bt === undefined ? Math.min(0.006, w * 0.16) : o.bt,
        bs: o.bs === undefined ? 0.0022 : o.bs,
        bseg: 2, rz: o.rz
      });
    }

    /* ============================================================
     * CF 端游主力枪专属建模：M4A1 / AK47 / AWM
     * 统一约定：+Z 枪口，+Y 向上，X 为枪宽；侧视 +Z 朝右
     * ============================================================ */
    function buildM4A1() {
      // ---- 上机匣 / 下机匣 / 弹匣井 ----
      crisp([[-0.168, 0.010], [0.196, 0.010], [0.196, 0.052], [0.176, 0.062], [-0.140, 0.062], [-0.168, 0.048]], 0.044, matBody, 0, 0, 0, { r: 0.004 });
      crisp([[-0.168, 0.008], [0.196, 0.008], [0.196, -0.026], [0.132, -0.032], [0.130, -0.070], [0.028, -0.074], [0.020, -0.040], [-0.050, -0.036], [-0.150, -0.038], [-0.172, -0.016]], 0.042, matBody, 0, 0, 0, { r: 0.005 });
      RB(0.036, 0.034, 0.112, 0.006, matBody, 0, -0.052, 0.080);          // 弹匣井加强块
      // ---- 标志性提把：后照门座 + 提把梁 + 前铰座，中间镂空 ----
      crisp([[-0.150, 0.060], [-0.142, 0.090], [-0.100, 0.097], [-0.050, 0.097], [-0.050, 0.079], [-0.102, 0.079], [-0.124, 0.062]], 0.030, matBody, 0, 0, 0, { r: 0.004 });
      crisp([[0.020, 0.060], [0.020, 0.074], [0.050, 0.075], [0.070, 0.063], [0.106, 0.062], [0.096, 0.078], [0.062, 0.093], [0.020, 0.093]], 0.030, matBody, 0, 0, 0, { r: 0.004 });
      RB(0.026, 0.013, 0.188, 0.004, matBody, 0, 0.089, -0.012);
      RB(0.022, 0.006, 0.150, 0.002, matDark, 0, 0.081, -0.006);          // 提把底槽阴影
      // 后照门（觇孔 + 护翼 + 风偏旋钮）
      RB(0.032, 0.020, 0.022, 0.004, matBlack, 0, 0.104, -0.126);
      for (const sx of [-1, 1]) RB(0.006, 0.022, 0.018, 0.002, matBlack, sx * 0.014, 0.108, -0.118);
      TOR(0.0075, 0.0025, matSteel, 0, 0.114, -0.126, 0, 0, 0, 0, 16);
      CY(0.0085, 0.0085, 0.018, matSteel, 0.020, 0.104, -0.126, 'x', 12);
      // ---- 拉机柄 / 抛壳窗 / 辅助推机柄 / 快慢机 ----
      RB(0.060, 0.011, 0.024, 0.004, matBlack, 0, 0.068, -0.170);
      RB(0.012, 0.016, 0.020, 0.003, matBlack, 0.034, 0.070, -0.170);
      RB(0.006, 0.026, 0.088, 0.002, matBlack, 0.0235, 0.030, 0.060);
      RB(0.004, 0.015, 0.058, 0.002, matSteel, 0.0265, 0.031, 0.062);
      CY(0.010, 0.010, 0.036, matBlack, 0.022, 0.050, -0.072, 'z', 12);
      SP(0.013, matBlack, 0.026, 0.050, -0.052);
      CY(0.011, 0.011, 0.008, matSteel, -0.0245, -0.006, -0.060, 'x', 14);
      RB(0.006, 0.010, 0.028, 0.002, matBlack, -0.028, 0.000, -0.048, 0.3, 0, 0);
      // ---- 扳机护圈 / 扳机 / 握把 ----
      guard(-0.036, -0.038, matBlack, 0.95);
      gripAt(-0.062, -0.038, matDark, 0.024, 0.118);
      // ---- 30 发弧形弹匣（带加强筋 + 底板）----
      crisp([[0.034, -0.070], [0.118, -0.070], [0.124, -0.110], [0.136, -0.155], [0.150, -0.196], [0.086, -0.204], [0.074, -0.162], [0.060, -0.116]], 0.030, matDark, 0, 0, 0, { r: 0.010 });
      for (let i = 0; i < 3; i++) RB(0.033, 0.007, 0.052, 0.002, matBody, 0, -0.112 - i * 0.029, 0.090 + i * 0.011, 0.24, 0, 0);
      RB(0.034, 0.014, 0.072, 0.004, matBlack, 0, -0.207, 0.118, 0.16, 0, 0);
      // ---- 三角环 + 圆筒护木（多道防滑环 + 两侧散热槽）----
      TOR(0.036, 0.008, matBlack, 0, 0.016, 0.200, 0, 0, 0, 0, 24);
      LAT([[0, 0.210], [0.028, 0.214], [0.036, 0.224], [0.037, 0.238], [0.037, 0.424], [0.034, 0.440], [0.027, 0.446], [0, 0.448]], matDark, 0, 0.016, 0, 26);
      for (const z of [0.250, 0.300, 0.350, 0.400]) {
        TOR(0.0375, 0.0042, matBlack, 0, 0.016, z, 0, 0, 0, 0, 24);
        for (const sx of [-1, 1]) RB(0.006, 0.008, 0.030, 0.002, matBlack, sx * 0.0358, 0.016, z);
      }
      // ---- 枪管 / 导气管 / 导气箍 ----
      CY(0.0115, 0.0115, 0.250, matSteel, 0, 0.016, 0.555, 'z', 20);
      CY(0.006, 0.006, 0.238, matSteel, 0, 0.040, 0.318, 'z', 10);
      // ---- 三角准星座（护翼 + 准星柱）----
      crisp([[0.405, 0.030], [0.470, 0.030], [0.442, 0.090], [0.424, 0.090]], 0.026, matBlack, 0, 0, 0, { r: 0.003 });
      RB(0.030, 0.014, 0.072, 0.004, matBlack, 0, 0.016, 0.438);
      for (const sx of [-1, 1]) RB(0.006, 0.042, 0.020, 0.002, matBlack, sx * 0.012, 0.106, 0.433);
      CONE(0.0035, 0.036, matSteel, 0, 0.112, 0.433, 0, 0, 0, 8);
      RB(0.014, 0.014, 0.034, 0.003, matSteel, 0, -0.002, 0.462);          // 刺刀座
      TOR(0.012, 0.0028, matSteel, 0, -0.030, 0.470, 0, Math.PI / 2, 0, 0, 16);
      // ---- 鸟笼消焰器（四周开槽）----
      LAT([[0, -0.038], [0.015, -0.038], [0.018, -0.032], [0.018, -0.016], [0.014, -0.014], [0.018, -0.012], [0.018, 0.032], [0.014, 0.038], [0, 0.038]], matBlack, 0, 0.016, 0.676, 22);
      for (const z of [0.672, 0.700]) {
        RB(0.008, 0.003, 0.030, 0.001, matDark, 0, 0.032, z);
        RB(0.008, 0.003, 0.030, 0.001, matDark, 0, 0.000, z);
        RB(0.003, 0.008, 0.030, 0.001, matDark, 0.017, 0.016, z);
        RB(0.003, 0.008, 0.030, 0.001, matDark, -0.017, 0.016, z);
      }
      // ---- 缓冲管 + 锁紧环 + 伸缩枪托 ----
      CY(0.019, 0.019, 0.270, matBlack, 0, 0.032, -0.290, 'z', 18);
      TOR(0.024, 0.007, matBlack, 0, 0.032, -0.176, 0, 0, 0, 0, 20);
      TOR(0.0155, 0.004, matSteel, 0, 0.048, -0.232, 0, 0, 0, 0, 18);
      crisp([[-0.522, 0.070], [-0.470, 0.072], [-0.360, 0.062], [-0.306, 0.050], [-0.300, 0.030], [-0.300, -0.008], [-0.330, -0.030], [-0.400, -0.044], [-0.478, -0.062], [-0.518, -0.060], [-0.530, -0.038]], 0.050, matDark, 0, 0, 0, { r: 0.010 });
      for (const z of [-0.455, -0.405]) for (const sx of [-1, 1]) RB(0.006, 0.040, 0.026, 0.002, matBlack, sx * 0.0255, -0.006, z, 0.12, 0, 0);
      RB(0.010, 0.024, 0.096, 0.004, matBlack, 0.028, -0.004, -0.338, 0.10, 0, 0);
      RB(0.052, 0.110, 0.018, 0.007, matRubber, 0, 0.002, -0.532);
      RB(0.044, 0.010, 0.040, 0.003, matSteel, 0, 0.066, -0.512);
      TOR(0.014, 0.003, matSteel, 0, -0.076, -0.500, 0, Math.PI / 2, 0, 0, 16);
    }

    function buildAK47() {
      const matAkWood = woodMat(0x4e260f);
      // ---- 冲压机匣 + 圆顶防尘盖 ----
      crisp([[-0.180, -0.040], [0.160, -0.040], [0.160, 0.034], [-0.180, 0.034]], 0.050, matBody, 0, 0, 0, { r: 0.005 });
      crisp([[-0.170, 0.032], [-0.160, 0.056], [-0.120, 0.074], [0.060, 0.074], [0.104, 0.060], [0.120, 0.032]], 0.046, matBody, 0, 0, 0, { r: 0.008, bs: 0.003 });
      for (const z of [-0.035, 0.0, 0.035]) RB(0.036, 0.006, 0.016, 0.003, matBody, 0, 0.0755, z);
      // 机匣铆钉（左右各 4 颗）
      for (const sx of [-1, 1]) for (const pp of [[-0.150, -0.022], [-0.105, -0.022], [0.128, 0.012], [0.095, -0.022]]) SP(0.0058, matSteel, sx * 0.026, pp[1], pp[0], 1, 1, 0.5);
      // 抛壳窗 + 枪机框（右侧）
      RB(0.006, 0.020, 0.090, 0.002, matDark, 0.0265, 0.038, 0.048);
      RB(0.006, 0.012, 0.056, 0.002, matSteel, 0.029, 0.038, 0.052);
      // 快慢机拨片（右侧大钢片，AK 标志）
      crisp([[-0.128, 0.010], [0.030, 0.002], [0.032, 0.020], [-0.058, 0.026], [-0.118, 0.024]], 0.007, matSteel, 0.0285, 0, 0, { r: 0.002, bt: 0.002, bs: 0.0015 });
      RB(0.012, 0.020, 0.012, 0.003, matSteel, 0.032, 0.018, 0.022);
      // ---- 表尺座 + 表尺板 ----
      RB(0.044, 0.024, 0.040, 0.006, matSteel, 0, 0.046, 0.140);
      crisp([[0.108, 0.058], [0.186, 0.060], [0.186, 0.074], [0.112, 0.077]], 0.026, matBlack, 0, 0, 0, { r: 0.003 });
      for (const sx of [-1, 1]) RB(0.006, 0.013, 0.030, 0.002, matBlack, sx * 0.010, 0.078, 0.182);
      // ---- 木质固定枪托 + 托底板 + 背带环 ----
      crisp([[-0.180, 0.034], [-0.360, 0.050], [-0.500, 0.052], [-0.516, 0.022], [-0.516, -0.082], [-0.486, -0.090], [-0.340, -0.046], [-0.190, -0.030]], 0.042, matAkWood, 0, 0, 0, { r: 0.008, bt: 0.007, bs: 0.003 });
      RB(0.044, 0.140, 0.014, 0.005, matBlack, 0, -0.014, -0.522);
      TOR(0.012, 0.003, matSteel, 0, -0.094, -0.420, 0, Math.PI / 2, 0, 0, 16);
      // ---- 木质握把 + 扳机护圈 ----
      gripAt(-0.070, -0.038, matAkWood, 0.030, 0.122);
      guard(-0.022, -0.040, matBlack, 0.92);
      // ---- 标志性弯弹匣（钢制 + 底板）----
      crisp([[0.036, -0.040], [0.104, -0.040], [0.118, -0.082], [0.146, -0.126], [0.182, -0.166], [0.224, -0.200], [0.248, -0.218], [0.228, -0.240], [0.188, -0.222], [0.148, -0.186], [0.112, -0.144], [0.084, -0.100], [0.060, -0.062]], 0.028, matDark, 0, 0, 0, { r: 0.010 });
      RB(0.033, 0.012, 0.074, 0.004, matBlack, 0, -0.230, 0.236, -0.75, 0, 0);
      // 弹匣侧面加强筋（两条随弧度的窄条）
      RB(0.031, 0.006, 0.042, 0.002, matBody, 0, -0.104, 0.094, 0.42, 0, 0);
      RB(0.031, 0.006, 0.044, 0.002, matBody, 0, -0.158, 0.130, 0.70, 0, 0);
      RB(0.031, 0.006, 0.040, 0.002, matBody, 0, -0.205, 0.180, 0.62, 0, 0);
      // ---- 护木：下护木（带指槽）+ 上护木（盖住导气管）----
      crisp([[0.155, -0.024], [0.158, 0.030], [0.360, 0.034], [0.392, 0.018], [0.392, -0.006], [0.372, -0.024]], 0.050, matAkWood, 0, 0, 0, { r: 0.010, bt: 0.007, bs: 0.003 });
      for (const z of [0.225, 0.270, 0.315]) RB(0.044, 0.012, 0.020, 0.005, matAkWood, 0, -0.027, z);
      crisp([[0.155, 0.034], [0.180, 0.066], [0.310, 0.062], [0.352, 0.036]], 0.036, matAkWood, 0, 0, 0, { r: 0.008, bt: 0.006, bs: 0.0025 });
      // ---- 导气管 / 导气箍 ----
      CY(0.0135, 0.0135, 0.310, matSteel, 0, 0.048, 0.330, 'z', 18);
      crisp([[0.435, -0.016], [0.500, -0.016], [0.500, 0.048], [0.462, 0.088], [0.436, 0.088], [0.436, 0.040]], 0.036, matSteel, 0, 0, 0, { r: 0.004 });
      // ---- 枪管 + 通条 ----
      CY(0.0125, 0.0125, 0.360, matSteel, 0, 0.014, 0.560, 'z', 20);
      CY(0.0045, 0.0045, 0.340, matSteel, 0, -0.012, 0.545, 'z', 8);
      // ---- 柱状前准星 + 两侧护翼 ----
      crisp([[0.655, -0.012], [0.715, -0.012], [0.715, 0.056], [0.690, 0.062], [0.672, 0.090], [0.660, 0.090]], 0.032, matBlack, 0, 0, 0, { r: 0.004 });
      for (const sx of [-1, 1]) RB(0.007, 0.050, 0.020, 0.003, matBlack, sx * 0.012, 0.104, 0.668);
      CONE(0.0035, 0.034, matSteel, 0, 0.114, 0.668, 0, 0, 0, 8);
      // 刺刀座
      RB(0.016, 0.018, 0.040, 0.004, matSteel, 0, -0.014, 0.520);
      // ---- 枪口防跳器 + 锁环 ----
      LAT([[0, -0.040], [0.015, -0.040], [0.018, -0.034], [0.018, 0.032], [0.015, 0.044], [0, 0.044]], matBlack, 0, 0.014, 0.760, 20);
      TOR(0.0185, 0.004, matSteel, 0, 0.014, 0.726, 0, 0, 0, 0, 18);
    }

    function buildAWM() {
      // ---- 圆筒钢机匣 + 顶部导轨 ----
      crisp([[-0.190, -0.024], [0.120, -0.024], [0.140, 0.000], [0.140, 0.040], [-0.170, 0.046], [-0.190, 0.030]], 0.050, matBody, 0, 0, 0, { r: 0.006 });
      CY(0.0205, 0.0205, 0.300, matBody, 0, 0.022, 0.000, 'z', 22);
      rail(-0.160, 0.110, 0.042, 0.028, matBlack);
      // 抛壳窗 + 镀铬枪机 + 拉机柄球头
      RB(0.008, 0.022, 0.112, 0.002, matDark, 0.0245, 0.036, -0.012);
      RB(0.005, 0.014, 0.092, 0.002, matChrome, 0.0268, 0.036, -0.008);
      CY(0.007, 0.007, 0.062, matChrome, 0.050, 0.028, -0.048, 'x', 12);
      SP(0.014, matChrome, 0.085, 0.024, -0.046);
      RB(0.024, 0.026, 0.050, 0.007, matBlack, 0, 0.030, -0.176);          // 枪机尾
      // 扳机护圈 + 扳机
      guard(-0.052, -0.030, matBlack, 0.92);
      // 弹匣（盒式 + 底板卡榫）
      crisp([[-0.010, -0.024], [0.100, -0.024], [0.104, -0.110], [0.094, -0.128], [-0.004, -0.122]], 0.050, matDark, 0, 0, 0, { r: 0.006 });
      RB(0.056, 0.016, 0.118, 0.004, matBlack, 0, -0.132, 0.048);
      // ---- 拇指孔枪托：后托 + 上梁（与机匣连接）+ 一体化握把 ----
      crisp([[-0.560, 0.072], [-0.430, 0.076], [-0.330, 0.060], [-0.280, 0.028], [-0.300, -0.030], [-0.400, -0.062], [-0.520, -0.082], [-0.560, -0.070]], 0.060, matOlive, 0, 0, 0, { r: 0.012, bt: 0.007, bs: 0.003 });
      crisp([[-0.340, 0.060], [-0.162, 0.046], [-0.150, 0.008], [-0.230, -0.004], [-0.335, 0.004]], 0.048, matOlive, 0, 0, 0, { r: 0.008, bt: 0.006, bs: 0.0025 });
      gripAt(-0.070, -0.022, matOlive, 0.030, 0.128);
      crisp([[-0.332, -0.030], [-0.316, -0.068], [-0.140, -0.148], [-0.100, -0.150], [-0.085, -0.120], [-0.118, -0.108], [-0.300, -0.034]], 0.044, matOlive, 0, 0, 0, { r: 0.008, bt: 0.006, bs: 0.0025 });
      // 可调托腮板（深色 + 两根调节柱 + 螺栓）
      RB(0.054, 0.022, 0.200, 0.009, matDark, 0, 0.086, -0.445);
      for (const z of [-0.520, -0.370]) CY(0.006, 0.006, 0.016, matSteel, 0, 0.076, z, 'y', 10);
      RB(0.058, 0.008, 0.070, 0.003, matBlack, 0, 0.076, -0.520);
      // 前托（包住枪管根部，带防滑槽与背带环）
      crisp([[0.130, -0.020], [0.150, 0.040], [0.400, 0.044], [0.430, 0.024], [0.430, -0.014], [0.400, -0.032], [0.150, -0.034]], 0.058, matOlive, 0, 0, 0, { r: 0.012, bt: 0.007, bs: 0.003 });
      for (const z of [0.220, 0.270, 0.320, 0.370]) for (const sx of [-1, 1]) RB(0.006, 0.010, 0.036, 0.002, matDark, sx * 0.0295, -0.004, z);
      TOR(0.012, 0.003, matSteel, 0, -0.036, 0.390, 0, Math.PI / 2, 0, 0, 16);
      // 托底垫 + 背带环
      RB(0.062, 0.150, 0.020, 0.008, matRubber, 0, 0.000, -0.570);
      TOR(0.013, 0.003, matSteel, 0, -0.088, -0.490, 0, Math.PI / 2, 0, 0, 16);
      RB(0.058, 0.012, 0.046, 0.004, matBlack, 0, 0.070, -0.545);          // 托腮板后卡箍
      // ---- 重型浮置枪管（带纵向铣槽）+ 双室枪口制退器 ----
      CY(0.016, 0.015, 0.740, matSteel, 0, 0.016, 0.520, 'z', 24);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + Math.PI / 6;
        CY(0.0022, 0.0022, 0.360, matDark, Math.cos(a) * 0.0155, 0.016 + Math.sin(a) * 0.0155, 0.650, 'z', 6);
      }
      LAT([[0, -0.070], [0.021, -0.070], [0.026, -0.060], [0.026, -0.044], [0.021, -0.040], [0.021, -0.028], [0.026, -0.024], [0.026, 0.004], [0.021, 0.008], [0.021, 0.020], [0.026, 0.024], [0.026, 0.058], [0.021, 0.066], [0, 0.070]], matBlack, 0, 0.016, 0.955, 22);
      for (const z of [0.920, 0.965, 0.995]) {
        RB(0.006, 0.012, 0.026, 0.002, matDark, 0.024, 0.016, z);
        RB(0.006, 0.012, 0.026, 0.002, matDark, -0.024, 0.016, z);
        RB(0.008, 0.004, 0.026, 0.002, matDark, 0, 0.038, z);
      }
      // ---- 大倍率瞄准镜：镜桥 + 遮光罩 + 物镜/目镜圈 + 调节塔 ----
      RB(0.030, 0.028, 0.270, 0.006, matBlack, 0, 0.072, 0.0);
      scope(0.0, 0.140, 0.460, 0.020, 0.042);
      CY(0.043, 0.046, 0.100, matBlack, 0, 0.140, 0.318, 'z', 28);
      TOR(0.046, 0.0035, matSteel, 0, 0.140, 0.366, 0, 0, 0, 0, 26);
      TOR(0.033, 0.004, matBlack, 0, 0.140, -0.248, 0, 0, 0, 0, 24);
      CY(0.014, 0.014, 0.020, matBlack, 0, 0.174, 0.020, 'y', 16);         // 高低旋钮盖
      CY(0.014, 0.014, 0.020, matBlack, 0.042, 0.140, 0.020, 'x', 16);     // 风偏旋钮盖
      // ---- 两脚架（挂在前托下方，支腿前撑）----
      RB(0.034, 0.026, 0.050, 0.007, matBlack, 0, -0.044, 0.400);
      for (const sx of [-1, 1]) {
        const leg = new T.Mesh(cylGeo(0.0065, 0.0055, 0.235, 12), matBlack);
        leg.position.set(sx * 0.020, -0.139, 0.468);
        leg.rotation.x = -0.62; leg.rotation.z = sx * -0.05; G.add(leg);
        SP(0.011, matRubber, sx * 0.023, -0.234, 0.536);
      }
    }

    function buildRifle(v) {
      if (v === 1) {
        // ---- AK 式：冲压机匣 + 圆顶防尘盖 + 木质护木/枪托 + 弯弹匣 ----
        PR([[-0.175, -0.036], [0.15, -0.036], [0.15, 0.028], [-0.175, 0.028]], 0.06, matBody, 0, 0, 0, { r: 0.008 });
        PR([[-0.155, 0.026], [-0.155, 0.05], [-0.12, 0.07], [0.075, 0.07], [0.105, 0.055], [0.112, 0.026]], 0.054, matBody, 0, 0, 0, { r: 0.014, bs: 0.011 });
        for (const z of [-0.03, 0.005, 0.04]) RB(0.05, 0.007, 0.012, 0.003, matBody, 0, 0.0715, z);
        RB(0.044, 0.03, 0.05, 0.008, matSteel, 0, 0.079, 0.095);
        RB(0.026, 0.008, 0.10, 0.003, matBlack, 0, 0.098, 0.135, -0.04, 0, 0);
        // 枪托（木）
        PR([[-0.18, 0.04], [-0.30, 0.05], [-0.455, 0.052], [-0.472, 0.02], [-0.472, -0.075], [-0.452, -0.078], [-0.36, -0.045], [-0.18, -0.012]], 0.048, matWood, 0, 0, 0, { r: 0.014 });
        RB(0.05, 0.132, 0.014, 0.005, matBlack, 0, -0.012, -0.479);
        gripAt(-0.06, -0.036, matWood2, 0.028, 0.122);
        guard(-0.022, -0.036, matBlack, 0.92);
        // 弯弹匣
        PR([[0.035, -0.034], [0.105, -0.034], [0.118, -0.08], [0.145, -0.13], [0.175, -0.17], [0.195, -0.20], [0.128, -0.215], [0.10, -0.18], [0.07, -0.125], [0.048, -0.075]], 0.03, matMag, 0, 0, 0, { r: 0.013 });
        // 护木
        PR([[0.155, -0.022], [0.40, -0.02], [0.425, -0.005], [0.425, 0.028], [0.155, 0.034]], 0.06, matWood, 0, 0, 0, { r: 0.014 });
        PR([[0.155, 0.032], [0.24, 0.05], [0.34, 0.05], [0.38, 0.034], [0.155, 0.032]], 0.046, matWood, 0, 0, 0, { r: 0.012 });
        CY(0.017, 0.017, 0.27, matSteel, 0, 0.042, 0.30, 'z', 20);
        PR([[0.40, 0.008], [0.44, 0.008], [0.45, 0.052], [0.415, 0.058]], 0.042, matSteel, 0, 0, 0, { r: 0.006 });
        CY(0.013, 0.013, 0.42, matSteel, 0, 0.012, 0.55, 'z', 20);
        CY(0.0045, 0.0045, 0.36, matSteel, 0, -0.008, 0.56, 'z', 8);
        PR([[0.685, 0.02], [0.735, 0.02], [0.715, 0.10], [0.70, 0.10]], 0.038, matBlack, 0, 0, 0, { r: 0.005 });
        for (const sx of [-1, 1]) RB(0.008, 0.05, 0.03, 0.004, matBlack, sx * 0.014, 0.105, 0.712);
        CONE(0.004, 0.04, matSteel, 0, 0.126, 0.712, 0, 0, 0, 8);
        LAT([[0, -0.05], [0.019, -0.05], [0.022, -0.04], [0.021, -0.03], [0.018, -0.028], [0.018, 0.05], [0.015, 0.06], [0, 0.06]], matBlack, 0, 0.012, 0.775, 20);
        TOR(0.017, 0.005, matSteel, 0, 0.012, 0.742, 0, 0, 0, 0, 18);
        for (const z of [-0.12, -0.06, 0.04]) CY(0.006, 0.006, 0.064, matSteel, 0, -0.018, z, 'x', 14);
        RB(0.006, 0.014, 0.11, 0.003, matSteel, 0.033, 0.008, 0.0);
        CY(0.01, 0.01, 0.012, matSteel, 0.037, 0.008, -0.05, 'x', 14);
      } else if (v === 2) {
        // ---- 无托步枪：一体化圆润枪身 + 后置弹匣 + 提把 ----
        PR([[-0.46, 0.055], [-0.32, 0.07], [-0.10, 0.068], [0.10, 0.064], [0.23, 0.05], [0.245, 0.02], [0.245, -0.012], [0.10, -0.032], [-0.02, -0.036], [-0.12, -0.03], [-0.22, -0.035], [-0.30, -0.05], [-0.46, -0.045], [-0.475, -0.01]], 0.064, matBody, 0, 0, 0, { r: 0.016, bs: 0.011 });
        RB(0.068, 0.112, 0.02, 0.008, matRubber, 0, 0.005, -0.478);
        gripAt(-0.075, -0.036, matDark, 0.026, 0.122);
        guard(-0.02, -0.036, matDark, 0.95);
        PR([[-0.265, -0.04], [-0.19, -0.036], [-0.195, -0.15], [-0.21, -0.20], [-0.27, -0.20]], 0.034, matDark, 0, 0, 0, { r: 0.012 });
        RB(0.036, 0.012, 0.075, 0.005, matBlack, 0, -0.203, -0.24);
        PR([[-0.06, 0.066], [0.12, 0.064], [0.12, 0.095], [0.02, 0.098], [-0.06, 0.09]], 0.028, matBlack, 0, 0, 0, { r: 0.008 });
        RB(0.03, 0.012, 0.06, 0.004, matBlack, 0, 0.09, 0.095);
        TOR(0.01, 0.0035, matSteel, 0, 0.104, -0.03, 0, 0, 0, 0, 16);
        CONE(0.004, 0.032, matSteel, 0, 0.115, 0.10, 0, 0, 0, 8);
        CY(0.0135, 0.0135, 0.32, matSteel, 0, 0.014, 0.40, 'z', 20);
        CY(0.008, 0.008, 0.2, matSteel, 0, 0.036, 0.36, 'z', 10);
        PR([[0.24, -0.016], [0.36, -0.018], [0.405, -0.03], [0.405, 0.042], [0.24, 0.052]], 0.056, matDark, 0, 0, 0, { r: 0.012 });
        muzzle(0, 0.014, 0.575, 0.021, 0.07, matBlack);
        CY(0.008, 0.008, 0.036, matSteel, -0.04, 0.04, 0.12, 'x', 12);
        RB(0.05, 0.02, 0.07, 0.006, matBlack, 0, -0.03, 0.06);
      } else if (v === 3) {
        // ---- 战术卡宾（SCAR 式）：整体上机匣 + 折叠托 + 粗护木 ----
        PR([[-0.16, 0.005], [0.22, 0.005], [0.22, 0.05], [0.19, 0.062], [-0.14, 0.062], [-0.16, 0.05]], 0.064, matBody, 0, 0, 0, { r: 0.01 });
        rail(-0.14, 0.21, 0.062, 0.028, matBlack);
        PR([[-0.14, -0.005], [0.16, -0.005], [0.16, -0.045], [0.11, -0.047], [0.10, -0.095], [0.035, -0.095], [0.03, -0.047], [-0.04, -0.045], [-0.14, -0.045]], 0.058, matBody, 0, 0, 0, { r: 0.01 });
        PR([[-0.44, 0.062], [-0.17, 0.06], [-0.17, 0.035], [-0.44, 0.03]], 0.05, matDark, 0, 0, 0, { r: 0.01 });
        RB(0.056, 0.13, 0.022, 0.008, matRubber, 0, 0.0, -0.452);
        RB(0.05, 0.024, 0.14, 0.009, matDark, 0, 0.075, -0.30);
        PR([[-0.44, -0.045], [-0.42, -0.02], [-0.19, 0.02], [-0.17, 0.0], [-0.30, -0.03], [-0.43, -0.06]], 0.036, matDark, 0, 0, 0, { r: 0.008 });
        gripAt(-0.05, -0.045, matDark, 0.025, 0.122);
        guard(-0.005, -0.047, matDark, 0.95);
        PR([[0.035, -0.045], [0.10, -0.045], [0.115, -0.11], [0.125, -0.17], [0.06, -0.18], [0.05, -0.13]], 0.034, matDark, 0, 0, 0, { r: 0.012 });
        RB(0.036, 0.012, 0.072, 0.005, matBlack, 0, -0.183, 0.092);
        PR([[0.22, -0.005], [0.40, -0.008], [0.415, 0.02], [0.415, 0.05], [0.22, 0.05]], 0.062, matDark, 0, 0, 0, { r: 0.012 });
        for (const z of [0.27, 0.33]) for (const sx of [-1, 1]) RB(0.006, 0.012, 0.045, 0.003, matBlack, sx * 0.031, 0.022, z);
        CY(0.013, 0.013, 0.19, matSteel, 0, 0.014, 0.505, 'z', 20);
        muzzle(0, 0.014, 0.615, 0.02, 0.07, matBlack);
        RB(0.026, 0.014, 0.05, 0.004, matBlack, 0, 0.078, 0.185);
        RB(0.026, 0.014, 0.05, 0.004, matBlack, 0, 0.078, -0.10);
      } else {
        // ---- M4/AR 式：上下机匣 + 圆筒护木 + 伸缩托 + 弹匣 ----
        PR([[-0.135, -0.014], [0.125, -0.014], [0.125, 0.046], [0.095, 0.058], [-0.135, 0.058]], 0.062, matBody, 0, 0, 0, { r: 0.009, bs: 0.008 });
        rail(-0.125, 0.12, 0.058, 0.026, matBlack);
        PR([[-0.135, -0.014], [0.125, -0.014], [0.125, -0.04], [0.10, -0.045], [0.095, -0.095], [0.03, -0.095], [0.022, -0.05], [-0.03, -0.045], [-0.135, -0.045]], 0.058, matBody, 0, 0, 0, { r: 0.01 });
        // 弹匣
        PR([[0.032, -0.045], [0.098, -0.045], [0.112, -0.10], [0.132, -0.15], [0.142, -0.185], [0.076, -0.192], [0.066, -0.155], [0.048, -0.105]], 0.032, matDark, 0, 0, 0, { r: 0.014 });
        RB(0.036, 0.014, 0.078, 0.006, matBlack, 0, -0.193, 0.109);
        gripAt(-0.022, -0.045, matDark, 0.026, 0.125);
        guard(-0.004, -0.046, matBlack, 0.95);
        // 缓冲管 + 伸缩托
        CY(0.023, 0.023, 0.20, matBlack, 0, 0.022, -0.23, 'z', 20);
        PR([[-0.47, 0.058], [-0.31, 0.055], [-0.30, 0.03], [-0.33, 0.0], [-0.44, -0.03], [-0.47, -0.045], [-0.49, -0.04], [-0.49, 0.05]], 0.056, matDark, 0, 0, 0, { r: 0.012 });
        RB(0.06, 0.105, 0.016, 0.008, matRubber, 0, 0.005, -0.492);
        RB(0.056, 0.022, 0.11, 0.01, matDark, 0, 0.068, -0.37);
        // 圆筒护木
        LAT([[0, 0.135], [0.03, 0.14], [0.044, 0.152], [0.046, 0.165], [0.046, 0.405], [0.043, 0.422], [0.03, 0.432], [0, 0.436]], matDark, 0, 0.018, 0, 28);
        for (const z of [0.172, 0.29, 0.408]) TOR(0.0465, 0.005, matBlack, 0, 0.018, z, 0, 0, 0, 0, 26);
        rail(0.145, 0.43, 0.064, 0.03, matBlack);
        for (const z of [0.205, 0.265, 0.325, 0.385]) for (const sx of [-1, 1]) RB(0.005, 0.011, 0.042, 0.003, matBlack, sx * 0.044, 0.018, z);
        // 枪管 / 导气管 / 消焰器
        CY(0.0135, 0.0135, 0.21, matSteel, 0, 0.018, 0.535, 'z', 20);
        RB(0.03, 0.036, 0.04, 0.008, matBlack, 0, 0.026, 0.445);
        CY(0.006, 0.006, 0.20, matSteel, 0, 0.04, 0.54, 'z', 10);
        muzzle(0, 0.018, 0.665, 0.019, 0.07, matBlack);
        // 三角准星座 + 准星
        PR([[0.398, 0.064], [0.462, 0.064], [0.43, 0.112]], 0.026, matBlack, 0, 0, 0, { r: 0.005 });
        CONE(0.004, 0.04, matSteel, 0, 0.128, 0.43, 0, 0, 0, 8);
        for (const sx of [-1, 1]) RB(0.007, 0.05, 0.024, 0.003, matBlack, sx * 0.016, 0.126, 0.43, 0, 0, sx * -0.12);
        // 后照门
        RB(0.046, 0.02, 0.05, 0.006, matBlack, 0, 0.08, -0.085);
        for (const sx of [-1, 1]) RB(0.008, 0.03, 0.03, 0.003, matBlack, sx * 0.017, 0.098, -0.085);
        TOR(0.009, 0.0035, matSteel, 0, 0.099, -0.085, 0, 0, 0, 0, 16);
        CY(0.009, 0.009, 0.02, matSteel, 0.028, 0.085, -0.085, 'x', 10);
        // 拉机柄 / 抛壳窗 / 枪机 / 快慢机
        RB(0.07, 0.014, 0.022, 0.006, matBlack, 0, 0.062, -0.14);
        RB(0.006, 0.024, 0.08, 0.003, matBlack, 0.032, 0.02, 0.035);
        RB(0.004, 0.012, 0.045, 0.002, matChrome, 0.0345, 0.02, 0.045);
        CY(0.009, 0.009, 0.028, matBlack, 0.038, 0.03, -0.045, 'z', 12);
        CY(0.01, 0.01, 0.008, matSteel, -0.033, -0.008, -0.09, 'x', 12);
        RB(0.006, 0.008, 0.026, 0.003, matBlack, -0.036, -0.006, -0.078, 0.4, 0, 0);
        for (const z of [-0.10, 0.02]) CY(0.0065, 0.0065, 0.064, matSteel, 0, -0.02, z, 'x', 12);
      }
    }

    function buildSniper(v) {
      if (v === 1) {
        // ---- 重型反器材狙击（巴雷特式）----
        PR([[-0.22, 0.04], [-0.18, 0.058], [0.12, 0.06], [0.2, 0.045], [0.21, 0.0], [0.18, -0.04], [-0.14, -0.045], [-0.22, -0.02]], 0.086, matBody, 0, 0, 0, { r: 0.012, bs: 0.012 });
        rail(-0.18, 0.19, 0.06, 0.04, matBlack);
        CY(0.024, 0.024, 0.68, matSteel, 0, 0.018, 0.55, 'z', 26);
        for (const z of [0.30, 0.46]) TOR(0.026, 0.0045, matBlack, 0, 0.018, z, 0, 0, 0, 0, 22);
        LAT([[0, -0.08], [0.03, -0.08], [0.045, -0.07], [0.045, -0.055], [0.032, -0.05], [0.032, -0.04], [0.046, -0.036], [0.046, -0.02], [0.032, -0.016], [0.032, -0.006], [0.046, -0.002], [0.046, 0.05], [0.04, 0.06], [0.03, 0.062], [0, 0.062]], matBlack, 0, 0.018, 0.97, 24);
        for (const z of [0.925, 0.985]) for (const sx of [-1, 1]) RB(0.008, 0.018, 0.032, 0.003, matBlack, sx * 0.043, 0.018, z);
        TUBE([[0, 0.07, 0.05], [0, 0.105, 0.06], [0, 0.122, 0.13], [0, 0.118, 0.23], [0, 0.078, 0.255]], 0.008, matBlack, 24, 8);
        scope(0.0, 0.132, 0.44, 0.021, 0.042);
        PR([[-0.52, 0.055], [-0.30, 0.065], [-0.24, 0.05], [-0.24, -0.02], [-0.30, -0.035], [-0.44, -0.06], [-0.52, -0.055], [-0.53, -0.02]], 0.07, matBody, 0, 0, 0, { r: 0.014 });
        RB(0.072, 0.032, 0.2, 0.012, matDark, 0, 0.078, -0.38);
        RB(0.076, 0.13, 0.022, 0.008, matRubber, 0, 0.0, -0.535);
        CY(0.01, 0.012, 0.1, matBlack, 0, -0.095, -0.47, 'y', 12);
        RB(0.04, 0.012, 0.05, 0.005, matRubber, 0, -0.15, -0.47);
        gripAt(-0.12, -0.043, matDark, 0.028, 0.125);
        guard(-0.06, -0.045, matBlack, 0.92);
        RB(0.06, 0.10, 0.13, 0.012, matDark, 0, -0.09, 0.02);
        RB(0.064, 0.016, 0.14, 0.006, matBlack, 0, -0.142, 0.02);
        bipod(0.78, -0.012, 0.07, 0.26, matBlack);
        RB(0.006, 0.026, 0.12, 0.003, matBlack, 0.044, 0.03, -0.08);
        RB(0.006, 0.04, 0.03, 0.003, matChrome, 0.05, 0.03, -0.12, 0.5, 0, 0);
      } else if (v === 2) {
        // ---- 无托精确射手步枪（M200 / DSR 式）----
        if (sig === 'm200') {
          // ---- M200-幻神：深蓝鎏金长狙 · 八棱消音器 + 折叠脚架 + 镂空枪托 ----
          // 机匣
          PR([[-0.36, 0.056], [-0.20, 0.070], [0.04, 0.072], [0.15, 0.062], [0.17, 0.042], [0.17, 0.004], [0.10, -0.016], [-0.02, -0.022], [-0.20, -0.030], [-0.34, -0.036], [-0.37, -0.008]], 0.060, matBody, 0, 0, 0, { r: 0.012, bs: 0.008 });
          // 护木（方直，带散热槽与金边）
          PR([[0.15, 0.068], [0.55, 0.060], [0.57, 0.044], [0.57, 0.004], [0.54, -0.012], [0.17, -0.012], [0.15, 0.004]], 0.058, matBody, 0, 0, 0, { r: 0.012, bs: 0.008 });
          RB(0.062, 0.009, 0.42, 0.003, matTrim, 0, 0.064, 0.36);
          for (const sx of [-1, 1]) {
            // 机匣侧面金纹 + 翼饰
            XY([[-0.30, 0.038], [-0.14, 0.044], [0.02, 0.040], [0.12, 0.030], [0.12, 0.012], [0.0, 0.022], [-0.14, 0.026], [-0.30, 0.020]], 0.007, matTrim, sx * 0.0315, 0, 0, { ry: -Math.PI / 2, bt: 0.002, bs: 0.0015 });
            fin(matTrim, sx * 0.032, 0.032, -0.06, 0.12, 0.038, 0.85, 0.006);
            fin(matBlade, sx * 0.032, 0.014, -0.16, 0.17, 0.046, 0.72, 0.006);
            strip2(matGlowCore, sx * 0.0305, 0.050, -0.22, 0.16, 0.006);
            // 护木散热槽（金框 + 青光芯）
            for (let i = 0; i < 5; i++) {
              RB(0.006, 0.036, 0.014, 0.002, matTrim, sx * 0.0295, 0.026, 0.205 + i * 0.072);
              RB(0.005, 0.022, 0.046, 0.002, matGlowCore, sx * 0.0295, 0.026, 0.219 + i * 0.072);
            }
            RB(0.006, 0.012, 0.36, 0.002, matDark, sx * 0.0305, 0.022, 0.36);
          }
          rail(0.18, 0.52, 0.068, 0.034, matBlack);
          // 枪管 + 枪管箍
          CY(0.0165, 0.0165, 0.68, matSteel, 0, 0.026, 0.88, 'z', 22);
          TOR(0.019, 0.005, matTrim, 0, 0.026, 0.60, 0, 0, 0, 0, 22);
          TOR(0.019, 0.004, matBlack, 0, 0.026, 0.75, 0, 0, 0, 0, 22);
          TOR(0.019, 0.004, matBlack, 0, 0.026, 0.92, 0, 0, 0, 0, 22);
          // 八棱消音器（深海军蓝多棱柱 + 纵向棱线 + 金环 + 青光尾环）
          const matNavy = PBR(0x1a2c4c, { rough: 0.42, metal: 0.64, envI: 0.44 });
          LAT([[0, -0.24], [0.032, -0.24], [0.046, -0.226], [0.048, -0.208], [0.042, -0.198], [0.042, -0.176], [0.050, -0.170], [0.050, 0.170], [0.042, 0.180], [0.042, 0.202], [0.047, 0.212], [0.044, 0.232], [0.030, 0.240], [0, 0.240]], matNavy, 0, 0.026, 1.33, 8);
          for (let i = 0; i < 4; i++) {
            const a = i / 4 * Math.PI * 2 + Math.PI / 4;
            CY(0.0065, 0.0065, 0.42, matSteel, Math.cos(a) * 0.0455, 0.026 + Math.sin(a) * 0.0455, 1.34, 'z', 8);
          }
          TOR(0.050, 0.006, matTrim, 0, 0.026, 1.155, 0, 0, 0, 0, 20);
          TOR(0.050, 0.005, matTrim, 0, 0.026, 1.502, 0, 0, 0, 0, 20);
          TOR(0.047, 0.0045, matGlowCore, 0, 0.026, 1.105, 0, 0, 0, 0, 20);
          // 折叠脚架（挂于护木下方，支腿前倾）
          RB(0.056, 0.03, 0.07, 0.008, matTrim, 0, 0.002, 0.50);
          for (const sx of [-1, 1]) {
            const leg = new T.Mesh(cylGeo(0.0075, 0.006, 0.25, 12), matSteel);
            leg.position.set(sx * 0.026, -0.072, 0.565);
            leg.rotation.x = -0.62; leg.rotation.z = sx * 0.10; G.add(leg);
            SP(0.012, matTrim, sx * 0.040, -0.140, 0.648);
          }
          // 瞄准镜（金环 + 物镜罩 + 底座）
          scope(0.04, 0.142, 0.36, 0.022, 0.043);
          TOR(0.047, 0.0055, matTrim, 0, 0.142, 0.268, 0, 0, 0, 0, 24);
          TOR(0.047, 0.005, matTrim, 0, 0.142, 0.315, 0, 0, 0, 0, 24);
          TOR(0.036, 0.005, matTrim, 0, 0.142, -0.105, 0, 0, 0, 0, 24);
          TOR(0.027, 0.004, matTrim, 0, 0.142, -0.04, 0, 0, 0, 0, 22);
          TOR(0.027, 0.004, matTrim, 0, 0.142, 0.12, 0, 0, 0, 0, 22);
          RB(0.034, 0.028, 0.30, 0.006, matTrim, 0, 0.082, 0.03);
          // 弹匣（宽盒 + 金色底板 + 青色窗）
          PR([[-0.03, 0.0], [0.10, -0.004], [0.118, -0.145], [0.088, -0.170], [-0.020, -0.164], [-0.036, -0.120]], 0.048, matBlack, 0, -0.036, 0.055, { r: 0.008, bs: 0.004 });
          RB(0.054, 0.026, 0.156, 0.006, matTrim, 0, -0.212, 0.103);
          for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.0255, -0.11, 0.088, 0.085, 0.010);
          // 扳机护圈 / 握把 / 枪机
          guard(-0.085, -0.03, matBlack, 0.95);
          gripAt(-0.15, -0.032, matDark, 0.03, 0.115);
          RB(0.008, 0.03, 0.085, 0.003, matTrim, 0.034, 0.036, -0.02);
          RB(0.007, 0.055, 0.028, 0.003, matTrim, 0.039, 0.02, -0.07, 0.5, 0, 0);
          // 镂空枪托（上梁 + 贴腮板 + 下撑 + 托底板）
          PR([[-0.90, 0.066], [-0.36, 0.054], [-0.34, 0.022], [-0.46, 0.010], [-0.90, 0.030]], 0.048, matBody, 0, 0, 0, { r: 0.010, bs: 0.008 });
          RB(0.056, 0.040, 0.28, 0.014, matBody, 0, 0.086, -0.64);
          RB(0.060, 0.010, 0.29, 0.004, matTrim, 0, 0.062, -0.64);
          PR([[-0.885, -0.064], [-0.80, -0.070], [-0.40, -0.062], [-0.345, -0.040], [-0.30, -0.040], [-0.26, -0.118], [-0.22, -0.165], [-0.265, -0.172], [-0.375, -0.086], [-0.385, -0.050], [-0.52, -0.030], [-0.80, -0.028], [-0.885, -0.030]], 0.040, matBody, 0, 0, 0, { r: 0.010, bs: 0.006 });
          for (const sx of [-1, 1]) {
            strip2(matGlowCore, sx * 0.0215, 0.046, -0.62, 0.26, 0.008);
            RB(0.005, 0.014, 0.20, 0.002, matTrim, sx * 0.022, -0.018, -0.62);
          }
          PR([[-0.925, 0.074], [-0.885, 0.078], [-0.868, -0.058], [-0.905, -0.080], [-0.928, -0.046]], 0.054, matBody, 0, 0, 0, { r: 0.010, bs: 0.006 });
          RB(0.058, 0.155, 0.022, 0.008, matRubber, 0, 0.0, -0.928);
          RB(0.060, 0.012, 0.05, 0.004, matTrim, 0, 0.058, -0.90);
          // 能量核心
          TOR(0.036, 0.005, matTrim, 0, 0.03, -0.10, 0, 0, 0, Math.PI * 1.4, 22);
          coreOrb(0, 0.050, -0.085, 0.016);
          return;
        }
        PR([[-0.42, 0.055], [-0.28, 0.064], [0.08, 0.06], [0.22, 0.045], [0.23, 0.008], [0.20, -0.022], [0.06, -0.036], [-0.06, -0.032], [-0.24, -0.04], [-0.40, -0.045], [-0.43, -0.01]], 0.06, matBody, 0, 0, 0, { r: 0.015, bs: 0.01 });
        RB(0.064, 0.115, 0.02, 0.008, matRubber, 0, 0.005, -0.432);
        RB(0.058, 0.03, 0.2, 0.012, matBlack, 0, 0.077, -0.30);
        RB(0.052, 0.05, 0.08, 0.02, matBlack, 0, 0.008, -0.07);
        gripAt(-0.085, -0.035, matDark, 0.03, 0.12);
        guard(-0.035, -0.036, matBlack, 0.9);
        PR([[-0.25, -0.04], [-0.18, -0.036], [-0.185, -0.14], [-0.20, -0.175], [-0.26, -0.175]], 0.032, matDark, 0, 0, 0, { r: 0.01 });
        RB(0.034, 0.012, 0.075, 0.005, matBlack, 0, -0.178, -0.222);
        CY(0.015, 0.015, 0.5, matSteel, 0, 0.016, 0.47, 'z', 22);
        LAT([[0, -0.08], [0.026, -0.08], [0.032, -0.068], [0.032, -0.05], [0.028, -0.048], [0.028, 0.06], [0.031, 0.065], [0.031, 0.08], [0.02, 0.09], [0, 0.09]], matBlack, 0, 0.016, 0.80, 22);
        scope(0.0, 0.128, 0.44, 0.022, 0.041);
        for (const sx of [-1, 1]) CY(0.005, 0.005, 0.24, matBlack, sx * 0.032, 0.0, 0.60, 'z', 10);
        RB(0.006, 0.022, 0.09, 0.003, matBlack, 0.032, 0.025, -0.04);
        CY(0.008, 0.008, 0.05, matChrome, 0.058, 0.016, -0.085, 'x', 12);
        SP(0.017, matChrome, 0.086, 0.006, -0.085);
      } else if (v === 3) {
        // ---- 经典栓动步枪（Kar98K 式）：整木枪身 + 枪栓 + 机械瞄具 ----
        PR([[-0.52, 0.05], [-0.30, 0.058], [-0.12, 0.05], [0.06, 0.045], [0.20, 0.035], [0.24, 0.02], [0.24, -0.005], [0.08, -0.02], [-0.04, -0.028], [-0.10, -0.03], [-0.13, -0.075], [-0.14, -0.115], [-0.23, -0.12], [-0.26, -0.06], [-0.42, -0.045], [-0.53, -0.03]], 0.052, matWood, 0, 0, 0, { r: 0.016 });
        RB(0.056, 0.115, 0.014, 0.006, matBlack, 0, 0.005, -0.531);
        PR([[-0.14, 0.02], [0.12, 0.02], [0.12, 0.05], [-0.10, 0.055]], 0.05, matSteel, 0, 0, 0, { r: 0.008 });
        CY(0.0125, 0.0125, 0.75, matSteel, 0, 0.032, 0.5, 'z', 20);
        PR([[0.12, 0.03], [0.34, 0.03], [0.37, 0.045], [0.12, 0.052]], 0.046, matWood, 0, 0, 0, { r: 0.01 });
        for (const z of [0.28, 0.52]) TOR(0.034, 0.006, matBlack, 0, 0.02, z, 0, 0, 0, 0, 22);
        CY(0.008, 0.008, 0.05, matChrome, 0.045, 0.03, -0.06, 'x', 12);
        SP(0.016, matChrome, 0.074, 0.02, -0.06);
        PR([[0.0, 0.058], [0.11, 0.06], [0.10, 0.075], [0.01, 0.072]], 0.03, matSteel, 0, 0, 0, { r: 0.004 });
        PR([[0.82, 0.04], [0.86, 0.04], [0.85, 0.085], [0.83, 0.085]], 0.02, matSteel, 0, 0, 0, { r: 0.003 });
        TOR(0.012, 0.003, matSteel, 0, 0.092, 0.84, 0, 0, 0, Math.PI * 1.4, 18);
        scope(0.02, 0.10, 0.32, 0.016, 0.03);
        guard(-0.06, -0.03, matBlack, 0.85);
        for (const z of [-0.38, 0.24]) TOR(0.012, 0.0035, matSteel, 0, -0.045, z, 0, 0, 0, 0, 16);
        RB(0.05, 0.012, 0.16, 0.004, matDark, 0, -0.02, -0.12);
      } else {
        // ---- 栓动狙击（AWM 式）：长枪管 + 枪机 + 骨架托 + 高倍镜 + 两脚架 ----
        PR([[-0.20, 0.036], [-0.16, 0.052], [0.10, 0.052], [0.17, 0.038], [0.17, 0.0], [0.14, -0.036], [-0.12, -0.036], [-0.20, -0.02]], 0.064, matBody, 0, 0, 0, { r: 0.011, bs: 0.009 });
        CY(0.02, 0.02, 0.20, matSteel, 0, 0.016, 0.25, 'z', 24);
        CY(0.0145, 0.0145, 0.62, matSteel, 0, 0.016, 0.65, 'z', 20);
        for (const z of [0.42, 0.55, 0.70]) TOR(0.0165, 0.003, matBlack, 0, 0.016, z, 0, 0, 0, 0, 18);
        LAT([[0, -0.065], [0.018, -0.065], [0.027, -0.055], [0.027, -0.045], [0.019, -0.043], [0.019, -0.03], [0.028, -0.028], [0.028, -0.005], [0.022, 0.0], [0.022, 0.05], [0.016, 0.06], [0, 0.06]], matBlack, 0, 0.016, 0.99, 22);
        RB(0.006, 0.022, 0.085, 0.003, matBlack, 0.032, 0.02, -0.04);
        RB(0.005, 0.016, 0.075, 0.002, matChrome, 0.0345, 0.02, -0.04);
        CY(0.009, 0.009, 0.05, matChrome, 0.058, 0.012, -0.085, 'x', 12);
        SP(0.019, matChrome, 0.088, 0.0, -0.09);
        // 骨架枪托
        PR([[-0.50, 0.065], [-0.26, 0.068], [-0.26, 0.032], [-0.50, 0.022]], 0.05, matOlive, 0, 0, 0, { r: 0.012 });
        RB(0.06, 0.03, 0.19, 0.012, matBlack, 0, 0.082, -0.37);
        PR([[-0.50, 0.05], [-0.47, 0.05], [-0.455, -0.06], [-0.49, -0.075]], 0.05, matOlive, 0, 0, 0, { r: 0.012 });
        RB(0.06, 0.15, 0.02, 0.008, matRubber, 0, -0.005, -0.508);
        PR([[-0.49, -0.065], [-0.47, -0.03], [-0.28, 0.01], [-0.24, -0.02], [-0.33, -0.035], [-0.46, -0.085]], 0.044, matOlive, 0, 0, 0, { r: 0.01 });
        gripAt(-0.08, -0.036, matOlive, 0.03, 0.12);
        guard(-0.03, -0.036, matBlack, 0.9);
        RB(0.05, 0.085, 0.10, 0.012, matDark, 0, -0.075, 0.02);
        RB(0.054, 0.014, 0.11, 0.005, matBlack, 0, -0.12, 0.02);
        scope(0.0, 0.115, 0.40, 0.019, 0.037);
        bipod(0.66, -0.012, 0.055, 0.21, matBlack);
      }
    }

    function buildSMG(v) {
      if (v === 1) {
        // ---- P90：弧形一体枪身 + 顶部弹匣 + 拇指孔 ----
        PR([[-0.26, 0.06], [-0.12, 0.075], [0.10, 0.07], [0.26, 0.045], [0.28, 0.0], [0.24, -0.03], [0.04, -0.05], [-0.04, -0.07], [-0.10, -0.11], [-0.18, -0.115], [-0.22, -0.07], [-0.26, -0.02]], 0.07, matBody, 0, 0, 0, { r: 0.016, bs: 0.012 });
        RB(0.058, 0.022, 0.30, 0.008, matBlack, 0, 0.082, 0.0);
        for (let i = 0; i < 6; i++) RB(0.06, 0.012, 0.008, 0.003, matDark, 0, 0.09, -0.11 + i * 0.044);
        RB(0.056, 0.052, 0.09, 0.02, matBlack, 0, 0.008, -0.02);
        RB(0.05, 0.03, 0.16, 0.012, matDark, 0, 0.062, 0.16);
        TOR(0.012, 0.004, matSteel, 0, 0.055, 0.21, 0, 0, 0, 0, 16);
        SP(0.007, matGlow, 0, 0.055, 0.225);
        RB(0.03, 0.022, 0.035, 0.006, matBlack, 0, 0.09, -0.12);
        CY(0.013, 0.013, 0.10, matSteel, 0, 0.008, 0.31, 'z', 18);
        muzzle(0, 0.008, 0.37, 0.017, 0.06, matBlack);
        PR([[-0.09, -0.05], [-0.03, -0.06], [-0.035, -0.095], [-0.075, -0.10]], 0.03, matDark, 0, 0, 0, { r: 0.008 });
      } else if (v === 2) {
        // ---- UZI：短胖机匣 + 握把弹匣 + 折叠托 ----
        PR([[-0.14, 0.04], [-0.10, 0.052], [0.10, 0.052], [0.14, 0.04], [0.14, -0.02], [0.10, -0.035], [-0.10, -0.035], [-0.14, -0.02]], 0.058, matBody, 0, 0, 0, { r: 0.012 });
        RB(0.052, 0.02, 0.2, 0.006, matBlack, 0, 0.062, 0.0);
        RB(0.05, 0.07, 0.075, 0.012, matDark, 0, -0.055, -0.03);
        PR([[-0.075, -0.05], [-0.005, -0.05], [0.0, -0.115], [-0.012, -0.25], [-0.052, -0.25], [-0.06, -0.12]], 0.03, matDark, 0, 0, 0, { r: 0.01 });
        RB(0.034, 0.014, 0.066, 0.005, matBlack, 0, -0.255, -0.03);
        guard(0.0, -0.036, matBlack, 0.85);
        CY(0.011, 0.011, 0.18, matSteel, 0, 0.014, 0.23, 'z', 18);
        muzzle(0, 0.014, 0.33, 0.016, 0.055, matBlack);
        RB(0.024, 0.03, 0.03, 0.006, matBlack, 0, 0.07, 0.13);
        CONE(0.004, 0.03, matSteel, 0, 0.092, 0.13, 0, 0, 0, 8);
        RB(0.03, 0.026, 0.03, 0.006, matBlack, 0, 0.072, -0.09);
        for (const sx of [-1, 1]) CY(0.006, 0.006, 0.2, matBlack, sx * 0.016, 0.02, -0.24, 'z', 10);
        RB(0.056, 0.08, 0.014, 0.005, matBlack, 0, 0.01, -0.345);
      } else {
        // ---- MP5 式：细长机匣 + 弯弹匣 + 圆护木 + 罩式准星 ----
        PR([[-0.17, 0.04], [-0.13, 0.055], [0.10, 0.055], [0.15, 0.045], [0.16, 0.0], [0.14, -0.035], [-0.12, -0.035], [-0.17, -0.02]], 0.056, matBody, 0, 0, 0, { r: 0.011 });
        PR([[0.01, -0.035], [0.07, -0.035], [0.078, -0.08], [0.095, -0.13], [0.115, -0.17], [0.06, -0.185], [0.045, -0.14], [0.03, -0.09]], 0.028, matDark, 0, 0, 0, { r: 0.01 });
        RB(0.032, 0.012, 0.068, 0.005, matBlack, 0, -0.186, 0.09);
        gripAt(-0.06, -0.035, matDark, 0.028, 0.115);
        guard(-0.015, -0.036, matBlack, 0.88);
        PR([[0.13, -0.03], [0.33, -0.028], [0.35, -0.01], [0.35, 0.035], [0.13, 0.05]], 0.054, matDark, 0, 0, 0, { r: 0.013 });
        for (const z of [0.19, 0.24, 0.29]) for (const sx of [-1, 1]) RB(0.005, 0.01, 0.036, 0.003, matBlack, sx * 0.026, 0.008, z);
        CY(0.012, 0.012, 0.13, matSteel, 0, 0.012, 0.41, 'z', 18);
        LAT([[0, -0.045], [0.016, -0.045], [0.021, -0.035], [0.021, 0.015], [0.016, 0.03], [0.016, 0.04], [0.022, 0.042], [0, 0.045]], matBlack, 0, 0.012, 0.495, 20);
        for (const z of [0.462, 0.49, 0.522]) TOR(0.021, 0.003, matBlack, 0, 0.012, z, 0, 0, 0, 0, 16);
        RB(0.03, 0.03, 0.03, 0.006, matBlack, 0, 0.06, 0.35);
        TOR(0.017, 0.0035, matBlack, 0, 0.085, 0.35, 0, 0, 0, 0, 20);
        CONE(0.003, 0.03, matSteel, 0, 0.08, 0.35, 0, 0, 0, 8);
        RB(0.036, 0.02, 0.04, 0.005, matBlack, 0, 0.066, -0.07);
        CY(0.012, 0.012, 0.03, matBlack, 0, 0.082, -0.07, 'x', 14);
        for (const sx of [-1, 1]) CY(0.006, 0.006, 0.2, matBlack, sx * 0.015, 0.03, -0.26, 'z', 10);
        RB(0.056, 0.09, 0.014, 0.005, matBlack, 0, 0.005, -0.36);
        RB(0.006, 0.018, 0.07, 0.002, matBlack, 0.03, 0.02, 0.02);
      }
    }

    function buildShotgun(v) {
      if (v === 1) {
        // ---- 半自动战斗霰弹枪（AA12 式）：弹鼓 + 战术托 + 导轨 ----
        PR([[-0.17, 0.03], [-0.13, 0.055], [0.10, 0.058], [0.15, 0.045], [0.16, 0.0], [0.13, -0.04], [-0.12, -0.04], [-0.17, -0.02]], 0.07, matBody, 0, 0, 0, { r: 0.013, bs: 0.01 });
        rail(-0.14, 0.14, 0.058, 0.032, matBlack);
        RB(0.028, 0.02, 0.04, 0.005, matBlack, 0, 0.085, -0.10);
        RB(0.026, 0.03, 0.018, 0.004, matBlack, 0, 0.088, 0.13);
        CY(0.02, 0.02, 0.36, matSteel, 0, 0.018, 0.33, 'z', 22);
        LAT([[0, 0.16], [0.028, 0.17], [0.03, 0.19], [0.03, 0.30], [0.024, 0.32], [0, 0.33]], matBlack, 0, 0.018, 0, 22);
        for (const z of [0.21, 0.25, 0.29]) for (const sx of [-1, 1]) RB(0.006, 0.01, 0.026, 0.003, matBlack, sx * 0.029, 0.018, z);
        muzzle(0, 0.018, 0.545, 0.03, 0.085, matBlack);
        // 弹鼓
        CY(0.078, 0.078, 0.062, matDark, 0, -0.092, 0.065, 'x', 30);
        for (const sx of [-1, 1]) { CY(0.026, 0.026, 0.07, matBlack, sx * 0.001, -0.092, 0.065, 'x', 18); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; RB(0.066, 0.012, 0.02, 0.004, matBlack, 0, -0.092 + Math.cos(a) * 0.056, 0.065 + Math.sin(a) * 0.056, a, 0, 0); }
        PR([[-0.46, 0.06], [-0.18, 0.055], [-0.17, 0.015], [-0.30, 0.0], [-0.45, -0.04], [-0.48, -0.03]], 0.056, matDark, 0, 0, 0, { r: 0.012 });
        RB(0.06, 0.11, 0.018, 0.007, matRubber, 0, 0.005, -0.486);
        gripAt(-0.075, -0.04, matDark, 0.028, 0.12);
        guard(-0.005, -0.042, matBlack, 0.9);
      } else if (v === 2) {
        // ---- 双管猎枪：双管 + 断折机匣 + 木护木/木托 ----
        for (const sx of [-1, 1]) {
          CY(0.016, 0.016, 0.62, matSteel, sx * 0.019, 0.02, 0.44, 'z', 20);
          CY(0.012, 0.012, 0.012, matBlack, sx * 0.019, 0.02, 0.752, 'z', 14);
        }
        RB(0.008, 0.012, 0.6, 0.003, matBlack, 0, 0.039, 0.44);
        RB(0.052, 0.02, 0.03, 0.006, matBlack, 0, 0.02, 0.13);
        SP(0.006, matTrim, 0, 0.042, 0.755);
        PR([[-0.14, 0.04], [-0.10, 0.055], [0.10, 0.055], [0.13, 0.04], [0.13, -0.03], [0.06, -0.04], [-0.10, -0.035], [-0.14, -0.02]], 0.062, matBody, 0, 0, 0, { r: 0.012 });
        for (const sx of [-1, 1]) RB(0.004, 0.036, 0.12, 0.002, matTrim, sx * 0.032, 0.005, 0.0);
        RB(0.012, 0.01, 0.05, 0.004, matSteel, 0, 0.06, -0.03);
        PR([[0.14, -0.02], [0.38, -0.018], [0.41, -0.005], [0.41, 0.02], [0.14, 0.04]], 0.05, matWood, 0, 0, 0, { r: 0.012 });
        PR([[-0.46, 0.05], [-0.30, 0.06], [-0.14, 0.045], [-0.14, -0.01], [-0.27, 0.0], [-0.36, -0.04], [-0.47, -0.075], [-0.49, -0.045], [-0.48, 0.02]], 0.05, matWood, 0, 0, 0, { r: 0.014 });
        RB(0.054, 0.13, 0.018, 0.007, matRubber, 0, -0.012, -0.492);
        guard(-0.035, -0.036, matBlack, 0.9);
        CY(0.005, 0.005, 0.03, matSteel, 0, -0.02, -0.025, 'z', 8);
      } else {
        // ---- 泵动霰弹枪（M870 式）：粗枪管 + 管状弹仓 + 木泵 + 木托 ----
        PR([[-0.16, 0.04], [-0.12, 0.055], [0.10, 0.055], [0.14, 0.04], [0.14, -0.02], [0.10, -0.035], [-0.12, -0.035], [-0.16, -0.02]], 0.058, matBody, 0, 0, 0, { r: 0.011 });
        CY(0.017, 0.017, 0.62, matSteel, 0, 0.02, 0.45, 'z', 22);
        SP(0.006, matTrim, 0, 0.04, 0.762);
        CY(0.016, 0.016, 0.52, matSteel, 0, -0.018, 0.40, 'z', 18);
        RB(0.036, 0.03, 0.03, 0.006, matBlack, 0, -0.018, 0.665);
        LAT([[0, 0.24], [0.024, 0.25], [0.032, 0.27], [0.032, 0.42], [0.024, 0.44], [0, 0.45]], matWood, 0, 0.0, 0, 24);
        for (const z of [0.28, 0.33, 0.38, 0.43]) TOR(0.0325, 0.0035, matWood2, 0, 0.0, z, 0, 0, 0, 0, 22);
        PR([[-0.46, 0.05], [-0.30, 0.06], [-0.17, 0.045], [-0.17, -0.01], [-0.28, 0.0], [-0.36, -0.035], [-0.47, -0.07], [-0.49, -0.04], [-0.48, 0.02]], 0.05, matWood, 0, 0, 0, { r: 0.014 });
        RB(0.054, 0.12, 0.018, 0.007, matRubber, 0, -0.005, -0.492);
        guard(-0.03, -0.036, matBlack, 0.9);
        RB(0.006, 0.022, 0.085, 0.003, matBlack, 0.03, 0.02, 0.03);
      }
    }

    function buildMG(v) {
      if (v === 1) {
        // ---- 多管旋转机枪（加特林）----
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          CY(0.013, 0.013, 0.72, matSteel, Math.cos(a) * 0.05, 0.01 + Math.sin(a) * 0.05, 0.45, 'z', 16);
        }
        LAT([[0, 0.76], [0.062, 0.77], [0.078, 0.78], [0.082, 0.80], [0.082, 0.83], [0.066, 0.845], [0.03, 0.85], [0, 0.85]], matSteel, 0, 0.01, 0, 26);
        LAT([[0, 0.40], [0.072, 0.41], [0.076, 0.43], [0.076, 0.45], [0.07, 0.46], [0, 0.46]], matBlack, 0, 0.01, 0, 26);
        LAT([[0, -0.10], [0.07, -0.095], [0.078, -0.08], [0.078, 0.06], [0.068, 0.08], [0.05, 0.085], [0, 0.085]], matBody, 0, 0.01, 0, 28);
        RB(0.13, 0.13, 0.14, 0.024, matDark, 0, 0.01, -0.165);
        RB(0.1, 0.16, 0.18, 0.016, matOlive, -0.1, -0.06, -0.05);
        RB(0.05, 0.05, 0.12, 0.01, matBlack, -0.05, 0.05, -0.05, 0, 0, 0.4);
        for (const sx of [-1, 1]) {
          CY(0.016, 0.018, 0.14, matRubber, sx * 0.085, -0.075, -0.15, 'y', 16);
          RB(0.03, 0.02, 0.05, 0.006, matTrim, sx * 0.085, 0.0, -0.15);
          RB(0.022, 0.014, 0.07, 0.004, matBlack, sx * 0.085, -0.15, -0.15);
        }
        TOR(0.076, 0.008, matGlow, 0, 0.01, 0.855, 0, 0, 0, Math.PI * 2, 30);
        RB(0.026, 0.02, 0.3, 0.006, matBlack, 0, 0.092, 0.28);
      } else if (v === 2) {
        // ---- 班用机枪（RPK 式）：加长枪管 + 弹鼓 + 木质护木/枪托 + 两脚架 ----
        PR([[-0.18, -0.036], [0.15, -0.036], [0.15, 0.028], [-0.18, 0.028]], 0.06, matBody, 0, 0, 0, { r: 0.008 });
        PR([[-0.16, 0.026], [-0.16, 0.05], [-0.12, 0.07], [0.08, 0.07], [0.11, 0.055], [0.115, 0.026]], 0.054, matBody, 0, 0, 0, { r: 0.014, bs: 0.011 });
        RB(0.044, 0.03, 0.05, 0.008, matSteel, 0, 0.079, 0.10);
        RB(0.026, 0.008, 0.10, 0.003, matBlack, 0, 0.098, 0.135, -0.04, 0, 0);
        PR([[-0.18, 0.04], [-0.30, 0.052], [-0.46, 0.055], [-0.478, 0.02], [-0.478, -0.08], [-0.458, -0.082], [-0.36, -0.045], [-0.18, -0.012]], 0.048, matWood, 0, 0, 0, { r: 0.014 });
        RB(0.05, 0.135, 0.014, 0.005, matBlack, 0, -0.014, -0.485);
        gripAt(-0.06, -0.036, matWood2, 0.028, 0.122);
        guard(-0.022, -0.036, matBlack, 0.92);
        CY(0.083, 0.083, 0.06, matDark, 0, -0.092, 0.035, 'x', 30);
        for (const sx of [-1, 1]) CY(0.026, 0.026, 0.068, matBlack, sx * 0.002, -0.092, 0.035, 'x', 18);
        PR([[0.155, -0.022], [0.40, -0.02], [0.425, -0.005], [0.425, 0.028], [0.155, 0.034]], 0.06, matWood, 0, 0, 0, { r: 0.014 });
        PR([[0.155, 0.032], [0.24, 0.05], [0.34, 0.05], [0.38, 0.034], [0.155, 0.032]], 0.046, matWood, 0, 0, 0, { r: 0.012 });
        CY(0.017, 0.017, 0.27, matSteel, 0, 0.042, 0.30, 'z', 20);
        CY(0.014, 0.014, 0.62, matSteel, 0, 0.012, 0.72, 'z', 22);
        for (const z of [0.54, 0.60, 0.66, 0.72, 0.78]) TOR(0.017, 0.004, matBlack, 0, 0.012, z, 0, 0, 0, 0, 20);
        PR([[0.40, 0.008], [0.44, 0.008], [0.45, 0.052], [0.415, 0.058]], 0.042, matSteel, 0, 0, 0, { r: 0.006 });
        PR([[0.90, 0.02], [0.955, 0.02], [0.935, 0.108], [0.915, 0.108]], 0.038, matBlack, 0, 0, 0, { r: 0.005 });
        for (const sx of [-1, 1]) RB(0.008, 0.052, 0.03, 0.004, matBlack, sx * 0.014, 0.112, 0.925);
        CONE(0.004, 0.042, matSteel, 0, 0.134, 0.925, 0, 0, 0, 8);
        muzzle(0, 0.012, 1.02, 0.023, 0.085, matBlack);
        bipod(0.86, -0.01, 0.07, 0.24, matBlack);
        RB(0.05, 0.012, 0.3, 0.005, matBlack, 0, 0.062, 0.30);
      } else {
        // ---- 轻机枪（M249 式）：重枪管 + 散热罩 + 弹箱 + 提把 ----
        PR([[-0.22, 0.04], [-0.17, 0.058], [0.12, 0.06], [0.20, 0.045], [0.21, 0.0], [0.17, -0.045], [-0.15, -0.045], [-0.22, -0.02]], 0.086, matBody, 0, 0, 0, { r: 0.013, bs: 0.011 });
        CY(0.018, 0.018, 0.78, matSteel, 0, 0.018, 0.58, 'z', 22);
        LAT([[0, 0.18], [0.022, 0.19], [0.032, 0.21], [0.032, 0.50], [0.026, 0.53], [0, 0.54]], matBlack, 0, 0.018, 0, 24);
        for (const z of [0.26, 0.34, 0.42, 0.48]) for (const sx of [-1, 1]) RB(0.006, 0.01, 0.036, 0.003, matBlack, sx * 0.031, 0.018, z);
        CY(0.01, 0.01, 0.7, matSteel, 0, -0.015, 0.55, 'z', 10);
        muzzle(0, 0.018, 0.985, 0.027, 0.09, matBlack);
        TUBE([[0, 0.06, 0.30], [0, 0.10, 0.30], [0, 0.116, 0.36], [0, 0.10, 0.42], [0, 0.06, 0.42]], 0.007, matBlack, 24, 8);
        RB(0.085, 0.12, 0.19, 0.014, matOlive, 0, -0.108, 0.0);
        RB(0.04, 0.05, 0.1, 0.008, matBlack, 0, -0.04, 0.07);
        PR([[-0.48, 0.06], [-0.30, 0.065], [-0.24, 0.05], [-0.24, -0.02], [-0.32, -0.03], [-0.46, -0.04], [-0.48, -0.02]], 0.06, matDark, 0, 0, 0, { r: 0.012 });
        RB(0.064, 0.11, 0.02, 0.008, matRubber, 0, 0.012, -0.49);
        gripAt(-0.12, -0.045, matDark, 0.028, 0.12);
        guard(-0.06, -0.046, matBlack, 0.9);
        bipod(0.74, -0.012, 0.08, 0.25, matBlack);
        RB(0.036, 0.022, 0.04, 0.006, matBlack, 0, 0.09, 0.86);
      }
    }

    function buildPistol(v) {
      if (v === 1) {
        // ---- 沙漠之鹰：大套筒 + 顶部散热肋 + 粗枪管 + 击锤 ----
        PR([[-0.115, 0.062], [0.125, 0.062], [0.145, 0.052], [0.145, 0.02], [0.125, 0.008], [-0.10, 0.008], [-0.118, 0.02]], 0.038, matBody, 0, 0, 0, { r: 0.006, bs: 0.005 });
        RB(0.02, 0.01, 0.2, 0.004, matBody, 0, 0.066, 0.0);
        for (let i = 0; i < 5; i++) RB(0.04, 0.032, 0.004, 0.0015, matBlack, 0, 0.035, -0.085 + i * 0.011);
        RB(0.042, 0.044, 0.036, 0.008, matDark, 0, 0.04, 0.138);
        CY(0.015, 0.015, 0.03, matChrome, 0, 0.038, 0.158, 'z', 18);
        CY(0.009, 0.009, 0.004, matBlack, 0, 0.038, 0.174, 'z', 14);
        PR([[-0.115, 0.05], [-0.132, 0.066], [-0.116, 0.07], [-0.104, 0.06]], 0.014, matSteel, 0, 0, 0, { r: 0.003 });
        PR([[-0.115, 0.008], [0.12, 0.008], [0.115, -0.02], [0.07, -0.03], [0.062, -0.048], [0.0, -0.05], [-0.045, -0.036], [-0.115, -0.03]], 0.036, matDark, 0, 0, 0, { r: 0.006 });
        PR([[-0.095, -0.03], [0.0, -0.042], [-0.012, -0.095], [-0.05, -0.138], [-0.104, -0.144], [-0.118, -0.112], [-0.108, -0.065]], 0.034, matDark, 0, 0, 0, { r: 0.011 });
        for (let i = 0; i < 3; i++) RB(0.036, 0.005, 0.045, 0.0015, matBlack, 0, -0.068 - i * 0.022, -0.045 - i * 0.006, 0.2, 0, 0);
        PR([[-0.042, -0.04], [-0.038, -0.075], [0, -0.086], [0.038, -0.075], [0.04, -0.04], [0.028, -0.04], [0.026, -0.066], [0, -0.074], [-0.026, -0.066], [-0.028, -0.04]], 0.014, matDark, 0, 0, 0, { r: 0.003, bt: 0.004, bs: 0.002 });
        PR([[-0.004, 0], [0.007, 0], [0.009, -0.016], [0.003, -0.026], [-0.004, -0.025], [0, -0.014]], 0.007, matSteel, 0, -0.046, 0.002, { r: 0.002, bt: 0.002, bs: 0.0015 });
        RB(0.008, 0.014, 0.02, 0.003, matBlack, 0, 0.072, 0.10);
        RB(0.03, 0.012, 0.016, 0.003, matBlack, 0, 0.072, -0.095);
        RB(0.038, 0.012, 0.048, 0.005, matBlack, 0, -0.152, -0.062);
      } else if (v === 2) {
        // ---- 转轮手枪：转轮 + 长枪管 + 击锤 + 木握把 ----
        PR([[-0.12, 0.045], [-0.06, 0.062], [0.05, 0.06], [0.07, 0.03], [0.06, -0.02], [-0.02, -0.04], [-0.12, -0.03]], 0.036, matBody, 0, 0, 0, { r: 0.01, bs: 0.007 });
        LAT([[0, -0.045], [0.03, -0.045], [0.035, -0.04], [0.035, 0.04], [0.03, 0.046], [0, 0.046]], matSteel, 0, 0.022, 0.0, 22);
        for (let i = 0; i < 6; i++) {
          const a = i / 6 * Math.PI * 2;
          CY(0.007, 0.007, 0.006, matBlack, Math.cos(a) * 0.019, 0.022 + Math.sin(a) * 0.019, 0.05, 'z', 12);
        }
        CY(0.013, 0.013, 0.22, matSteel, 0, 0.042, 0.16, 'z', 20);
        RB(0.012, 0.012, 0.2, 0.004, matBody, 0, 0.058, 0.16);
        CY(0.007, 0.007, 0.14, matSteel, 0, 0.018, 0.13, 'z', 10);
        RB(0.01, 0.02, 0.03, 0.003, matBlack, 0, 0.068, 0.25);
        PR([[-0.10, 0.05], [-0.075, 0.072], [-0.055, 0.066], [-0.065, 0.045]], 0.014, matSteel, 0, 0, 0, { r: 0.003 });
        RB(0.016, 0.008, 0.024, 0.003, matSteel, 0, 0.074, -0.085, 0.4, 0, 0);
        PR([[-0.095, -0.025], [-0.03, -0.03], [-0.02, -0.09], [-0.05, -0.16], [-0.105, -0.17], [-0.125, -0.13], [-0.115, -0.075]], 0.034, matWood, 0, 0, 0, { r: 0.013 });
        PR([[-0.042, -0.04], [-0.038, -0.075], [0, -0.086], [0.038, -0.075], [0.04, -0.04], [0.028, -0.04], [0.026, -0.066], [0, -0.074], [-0.026, -0.066], [-0.028, -0.04]], 0.014, matDark, 0, 0, 0, { r: 0.003, bt: 0.004, bs: 0.002 });
        PR([[-0.004, 0], [0.007, 0], [0.009, -0.016], [0.003, -0.026], [-0.004, -0.025], [0, -0.014]], 0.007, matSteel, 0, -0.046, 0.002, { r: 0.002, bt: 0.002, bs: 0.0015 });
        RB(0.03, 0.014, 0.018, 0.003, matBlack, 0, 0.074, -0.095);
      } else if (v === 3) {
        // ---- USP-冥王：银蓝翼纹套筒 + 紫红握把 + 金饰底盖 ----
        const matCrimson = PBR(0x631a2a, { rough: 0.5, metal: 0.42 });
        // 套筒（方正修长）
        PR([[-0.105, 0.030], [0.10, 0.030], [0.23, 0.026], [0.248, 0.042], [0.248, 0.070], [0.226, 0.088], [0.10, 0.094], [-0.092, 0.094], [-0.115, 0.078], [-0.115, 0.044]], 0.052, matBody, 0, 0, 0, { r: 0.008, bs: 0.006 });
        // 套筒顶部银蓝脊
        RB(0.026, 0.010, 0.33, 0.004, matChrome, 0, 0.098, 0.06);
        for (const sx of [-1, 1]) {
          // 侧面银蓝散热肋条
          for (let i = 0; i < 3; i++) RB(0.006, 0.009, 0.25, 0.002, matChrome, sx * 0.0275, 0.076 - i * 0.015, 0.06);
          // 后部防滑斜纹
          for (let i = 0; i < 4; i++) RB(0.007, 0.046, 0.008, 0.002, matDark, sx * 0.0275, 0.062, -0.086 + i * 0.015, 0.3, 0, 0);
          // 金饰腰线 + 青光细线
          RB(0.007, 0.007, 0.28, 0.002, matTrim, sx * 0.0285, 0.038, 0.065);
          strip2(matGlowCore, sx * 0.0288, 0.058, 0.15, 0.11, 0.005);
          // 冥王双翼（贴伏后掠的银蓝羽翼 + 金边）
          for (let i = 0; i < 3; i++) {
            fin(matSteel, sx * 0.027, 0.086, -0.060 - i * 0.020, 0.115 - i * 0.018, 0.024, 0.34 + i * 0.30, 0.006);
            fin(matTrim, sx * 0.0285, 0.084, -0.058 - i * 0.020, 0.060 - i * 0.010, 0.010, 0.34 + i * 0.30, 0.005);
          }
          // 握把侧面紫红嵌板 + 金条
          XY([[-0.070, -0.030], [-0.030, -0.038], [-0.026, -0.102], [-0.052, -0.142], [-0.088, -0.136], [-0.102, -0.068]], 0.007, matCrimson, sx * 0.0235, 0, 0, { r: 0.01, ry: -Math.PI / 2, bt: 0.002, bs: 0.0015 });
          RB(0.007, 0.088, 0.010, 0.002, matTrim, sx * 0.0245, -0.082, -0.050, 0.16, 0, 0);
        }
        // 前部青晶宝石
        crystal(matGlowCore, 0, 0.088, 0.195, 0.010, 0.4, 1, 0.7, 1.8);
        // 枪口制退器（银蓝尖喙状）
        PR([[0.224, 0.088], [0.282, 0.078], [0.318, 0.064], [0.330, 0.050], [0.306, 0.044], [0.300, 0.030], [0.270, 0.024], [0.244, 0.030]], 0.044, matSteel, 0, 0, 0, { r: 0.003, bt: 0.004, bs: 0.002 });
        RB(0.048, 0.008, 0.05, 0.002, matTrim, 0, 0.058, 0.268);
        CY(0.011, 0.011, 0.03, matChrome, 0, 0.052, 0.318, 'z', 16);
        for (const sx of [-1, 1]) fin(matTrim, sx * 0.026, 0.060, 0.222, 0.075, 0.022, 0.28, 0.005);
        // 准星 / 照门 / 击锤
        RB(0.012, 0.014, 0.022, 0.003, matTrim, 0, 0.104, 0.212);
        RB(0.036, 0.016, 0.022, 0.004, matTrim, 0, 0.104, -0.088);
        for (const sx of [-1, 1]) RB(0.007, 0.020, 0.022, 0.002, matTrim, sx * 0.016, 0.110, -0.088);
        PR([[-0.155, 0.062], [-0.118, 0.074], [-0.100, 0.092], [-0.128, 0.092], [-0.140, 0.070]], 0.016, matTrim, 0, 0, 0, { r: 0.003 });
        // 下机匣 + 附件轨
        PR([[-0.118, 0.034], [0.238, 0.034], [0.238, 0.006], [0.20, -0.006], [0.06, -0.006], [0.02, -0.016], [-0.06, -0.022], [-0.118, -0.010]], 0.050, matDark, 0, 0, 0, { r: 0.008 });
        for (let i = 0; i < 4; i++) RB(0.030, 0.007, 0.018, 0.002, matBlack, 0, 0.000, 0.085 + i * 0.030);
        // 扳机护圈
        guard(-0.02, -0.002, matBlack, 1.0, matTrim);
        // 握把（后倾）
        PR([[-0.105, -0.004], [-0.020, -0.020], [-0.010, -0.092], [-0.036, -0.160], [-0.092, -0.171], [-0.120, -0.136], [-0.130, -0.066]], 0.044, matDark, 0, 0, 0, { r: 0.012 });
        for (let i = 0; i < 3; i++) RB(0.046, 0.004, 0.028, 0.0015, matBlack, 0, -0.058 - i * 0.028, -0.050 - i * 0.004, 0.2, 0, 0);
        // 金色弹匣底盖 + 枪绳环
        RB(0.050, 0.020, 0.078, 0.006, matTrim, 0, -0.178, -0.064);
        TOR(0.013, 0.0045, matTrim, 0, -0.197, -0.090, 0, 0, 0, 0, 18);
        // 能量核心
        coreOrb(0, 0.072, -0.02, 0.014);
      } else {
        // ---- 格洛克式：圆角套筒 + 聚合物下机匣 + 防滑纹 ----
        PR([[-0.10, 0.05], [0.095, 0.05], [0.105, 0.04], [0.105, 0.0], [0.09, -0.012], [-0.10, -0.012]], 0.034, matBody, 0, 0, 0, { r: 0.006, bs: 0.005 });
        for (let i = 0; i < 5; i++) RB(0.036, 0.03, 0.004, 0.0015, matBlack, 0, 0.022, -0.088 + i * 0.011);
        CY(0.011, 0.011, 0.03, matChrome, 0, 0.022, 0.105, 'z', 16);
        CY(0.007, 0.007, 0.004, matBlack, 0, 0.022, 0.122, 'z', 14);
        RB(0.008, 0.012, 0.018, 0.002, matBlack, 0, 0.056, 0.085);
        RB(0.024, 0.012, 0.014, 0.002, matBlack, 0, 0.057, -0.09);
        PR([[-0.10, -0.012], [0.10, -0.012], [0.10, -0.035], [0.05, -0.04], [0.045, -0.052], [-0.02, -0.052], [-0.06, -0.04], [-0.10, -0.035]], 0.034, matDark, 0, 0, 0, { r: 0.006 });
        PR([[-0.09, -0.035], [0.04, -0.04], [0.025, -0.115], [-0.02, -0.155], [-0.085, -0.16], [-0.10, -0.13]], 0.032, matDark, 0, 0, 0, { r: 0.011 });
        for (let i = 0; i < 4; i++) RB(0.034, 0.004, 0.03, 0.0015, matBlack, 0, -0.06 - i * 0.022, -0.055, 0.2, 0, 0);
        PR([[-0.042, -0.04], [-0.038, -0.075], [0, -0.086], [0.038, -0.075], [0.04, -0.04], [0.028, -0.04], [0.026, -0.066], [0, -0.074], [-0.026, -0.066], [-0.028, -0.04]], 0.014, matDark, 0, 0, 0, { r: 0.003, bt: 0.004, bs: 0.002 });
        PR([[-0.004, 0], [0.007, 0], [0.009, -0.016], [0.003, -0.026], [-0.004, -0.025], [0, -0.014]], 0.007, matSteel, 0, -0.046, 0.002, { r: 0.002, bt: 0.002, bs: 0.0015 });
        RB(0.034, 0.012, 0.06, 0.005, matBlack, 0, -0.166, -0.055);
      }
    }

    function buildMelee() {
      const n = w.name || '';
      /* 第一人称生化幽灵利爪（玩家感染后手持）：青灰病态皮肤 + 修长指骨 + 角质利爪 + 荧光毒脉 */
      if (w.id === 'zombie_claw') {
        const matSkinM = PBR(0x5a6b3c, { rough: 0.8, metal: 0.1, envI: 0.08, k: 0.06, tex: false });
        const matSkinD = PBR(0x2f3b1e, { rough: 0.86, metal: 0.1, envI: 0.06, k: 0.045, tex: false });
        const matTalon = PBR(0x0e0c0a, { rough: 0.3, metal: 0.5, envI: 0.24, k: 0.8, tex: false });
        const matVein = new T.MeshBasicMaterial({ color: 0x9dff4a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
        const matRag = PBR(0x2c2018, { rough: 0.92, metal: 0.05, envI: 0.06, k: 0.35, tex: false });
        function clawHand(side) {
          const ox = side * 0.128;
          // 残破袖口 + 病态前臂（外侧深色肌肉棱）
          RB(0.105, 0.3, 0.09, 0.038, matSkinD, ox, -0.245, -0.008, 0, 0, side * -0.08);
          RB(0.13, 0.07, 0.115, 0.028, matRag, ox, -0.335, -0.01, 0, 0, side * -0.08);
          for (let i = 0; i < 3; i++) RB(0.134, 0.01, 0.12, 0.004, matSkinD, ox, -0.3 - i * 0.022, -0.01, 0, 0, side * -0.08);
          // 手腕骨节 + 手背 / 掌骨
          SP(0.055, matSkinD, ox + side * 0.004, -0.1, 0.0, 1.25, 0.72, 0.62);
          RB(0.1, 0.1, 0.066, 0.03, matSkinM, ox, -0.055, 0, 0, 0, side * -0.06);
          RB(0.082, 0.028, 0.074, 0.011, matSkinD, ox - side * 0.004, -0.06, 0.004, 0, 0, side * 0.16);
          // 四指：指节 + 前曲指尖 + 长角质利爪
          const fin = [[-0.036, 0.15, -0.3], [-0.012, 0.2, -0.1], [0.014, 0.19, 0.12], [0.038, 0.14, 0.34]];
          for (let i = 0; i < 4; i++) {
            const fx = ox + side * fin[i][0], len = fin[i][1], ang = side * fin[i][2];
            RB(0.027, len * 0.5, 0.03, 0.011, matSkinM, fx + Math.sin(ang) * len * 0.24, 0.06 + len * 0.24, 0.004, 0, 0, ang);
            SP(0.0185, matSkinD, fx + Math.sin(ang) * len * 0.03, 0.085, 0.008, 1.15, 0.9, 0.9);
            SP(0.0165, matSkinM, fx + Math.sin(ang) * len * 0.5, 0.07 + len * 0.5, 0.01, 1.1, 0.95, 0.9);
            RB(0.023, len * 0.2, 0.026, 0.009, matSkinD, fx + Math.sin(ang) * len * 0.56, 0.068 + len * 0.56, 0.012, -0.22, 0, ang);
            CONE(0.0155, len * 0.44, matTalon, fx + Math.sin(ang) * len * 0.78, 0.1 + len * 0.8, 0.05, -0.5, 0, ang, 8);
          }
          // 拇指（内侧外张）
          RB(0.027, 0.075, 0.034, 0.012, matSkinM, ox - side * 0.062, -0.012, 0.012, 0, 0, -side * 0.85);
          CONE(0.016, 0.085, matTalon, ox - side * 0.108, 0.04, 0.026, -0.4, 0, -side * 1.15, 8);
          // 手背荧光毒脉 + 指缝微光
          XY([[0.0, -0.055], [0.016, -0.018], [0.005, 0.038], [0.018, 0.085], [0.003, 0.088], [-0.012, 0.04], [0.001, -0.014], [-0.013, -0.05]].map(function (p) { return [p[0] + ox, p[1]]; }), 0.012, matVein, 0, 0, 0.041, { bt: 0.001, bs: 0.001 });
          SP(0.012, matVein, ox, 0.012, 0.046, 1, 1.6, 0.5);
        }
        clawHand(-1); clawHand(1);
        return;
      }
      /* 幽灵猎手·双刃：双手各持一柄银白弧刃，冰蓝刃光 + 能量护环 */
      if (w.id === 'hunter_blade') {
        const matSilver = PBR(0xd4e0ec, { rough: 0.24, metal: 0.76, envI: 0.5, k: 0.34 });
        const matIce = new T.MeshBasicMaterial({ color: 0x86e9ff, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
        const matGrip = PBR(0x1a2430, { rough: 0.62, metal: 0.32, envI: 0.28, k: 0.85, tex: false });
        for (const s of [-1, 1]) {
          const gx = s * 0.085;
          CY(0.013, 0.016, 0.16, matGrip, gx, -0.12, 0, 'y', 16);
          TOR(0.026, 0.006, matSilver, gx, -0.045, 0, Math.PI / 2, 0, 0, 0, 18);
          SP(0.019, matSilver, gx, -0.205, 0, 1, 0.85, 1);
          TOR(0.017, 0.004, matIce, gx, -0.15, 0, Math.PI / 2, 0, 0, 0, 16);
          // 弧形主刃（朝外微弯、刃尖上挑）
          XY([[0.0, -0.035], [s * 0.03, 0.02], [s * 0.058, 0.14], [s * 0.064, 0.26], [s * 0.046, 0.36], [s * 0.078, 0.46], [s * 0.052, 0.485], [s * 0.014, 0.385], [-s * 0.014, 0.26], [-s * 0.024, 0.12], [-s * 0.016, 0.02]].map(function (p) { return [p[0] + gx, p[1]]; }), 0.014, matSilver, 0, 0, 0, { r: 0.004, bt: 0.003, bs: 0.002 });
          // 冰蓝刃光（外侧刃口）
          XY([[s * 0.052, 0.13], [s * 0.064, 0.26], [s * 0.046, 0.36], [s * 0.078, 0.46], [s * 0.052, 0.485], [s * 0.026, 0.39], [s * 0.036, 0.36], [s * 0.054, 0.26], [s * 0.046, 0.14]].map(function (p) { return [p[0] + gx, p[1]]; }), 0.016, matIce, 0, 0, 0.002, { bt: 0.001, bs: 0.001 });
          SP(0.016, matIce, gx + s * 0.004, 0.01, 0.012, 1, 1.4, 0.6);
        }
        coreOrb(0, -0.045, 0.03, 0.016);
        return;
      }
      /* 终极猎手·绯刃：宽大重刃 —— 暗红刃身 + 熔金刃脊 + 赤焰刃口 + 龙牙护手 */
      if (w.id === 'ultimate_blade') {
        const matCrimson = PBR(0x5a1418, { rough: 0.36, metal: 0.68, envI: 0.42, k: 0.44 });
        const matGoldB = PBR(0xf0b860, { rough: 0.3, metal: 0.82, envI: 0.5, k: 0.34 });
        const matFlameB = new T.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
        const matGripD = PBR(0x201418, { rough: 0.66, metal: 0.3, envI: 0.26, k: 0.85, tex: false });
        CY(0.018, 0.021, 0.3, matGripD, 0, -0.19, 0, 'y', 18);
        for (let i = 0; i < 5; i++) TOR(0.0225, 0.004, matGoldB, 0, -0.08 - i * 0.05, 0, Math.PI / 2, 0, 0, 0, 18);
        CONE(0.026, 0.07, matGoldB, 0, -0.36, 0, Math.PI, 0, 0, 10);
        RB(0.19, 0.034, 0.05, 0.012, matGoldB, 0, -0.02, 0);
        for (const s of [-1, 1]) {
          CONE(0.018, 0.11, matGoldB, s * 0.085, 0.04, 0.012, -0.5, 0, s * -0.7, 8);
          CONE(0.014, 0.075, matCrimson, s * 0.055, 0.022, -0.015, 0.45, 0, s * -0.5, 8);
        }
        SP(0.03, matFlameB, 0, -0.02, 0.032, 1.1, 1.1, 0.55);
        // 宽大重刃（宽刃收尖的火焰轮廓）
        XY([[-0.052, 0.0], [0.052, 0.0], [0.082, 0.12], [0.094, 0.26], [0.068, 0.38], [0.094, 0.5], [0.036, 0.62], [0.0, 0.66], [-0.036, 0.62], [-0.094, 0.5], [-0.068, 0.38], [-0.094, 0.26], [-0.082, 0.12]], 0.024, matCrimson, 0, 0, 0, { r: 0.012, bt: 0.006, bs: 0.004 });
        // 熔金刃脊（中脊血槽 + 菱形核心）
        XY([[-0.018, 0.03], [0.018, 0.03], [0.024, 0.25], [0.012, 0.44], [0.0, 0.56], [-0.012, 0.44], [-0.024, 0.25]], 0.034, matGoldB, 0, 0, 0, { r: 0.006, bt: 0.002, bs: 0.002 });
        XY([[0.0, 0.2], [0.016, 0.3], [0.0, 0.4], [-0.016, 0.3]], 0.038, matFlameB, 0, 0, 0, { bt: 0.001, bs: 0.001 });
        // 赤焰刃口（两侧高亮刃缘）
        for (const s of [-1, 1]) {
          XY([[0.078, 0.13], [0.094, 0.26], [0.068, 0.38], [0.094, 0.5], [0.036, 0.62], [0.0, 0.66], [0.0, 0.638], [0.03, 0.602], [0.082, 0.5], [0.057, 0.38], [0.082, 0.26], [0.066, 0.145]].map(function (p) { return [p[0] * s, p[1]]; }), 0.03, matFlameB, 0, 0, 0.001, { bt: 0.0008, bs: 0.0008 });
        }
        SP(0.022, matFlameB, 0, 0.55, 0.02, 1, 1.8, 0.6);
        return;
      }
      // 刀柄通用
      function hilt(len, mat, trim) {
        CY(0.015, 0.017, len, mat, 0, -(len / 2), 0, 'y', 18);
        for (let i = 0; i < 4; i++) TOR(0.0175, 0.0035, trim || matDark, 0, -0.02 - i * (len * 0.22), 0, Math.PI / 2, 0, 0, 0, 20);
        SP(0.019, trim || matSteel, 0, -(len + 0.012), 0, 1, 0.8, 1);
      }
      if (sig === 'qingtian') {
        // 擎天：长柄战锹 + 宽铲头 + 金色脊线 + 蓝光刃缘
        CY(0.017, 0.018, 0.42, matWood2, 0, -0.12, 0, 'y', 18);
        for (const y of [-0.28, -0.21, -0.14, -0.07]) TOR(0.019, 0.004, matTrim, 0, y, 0, Math.PI / 2, 0, 0, 0, 20);
        SP(0.022, matTrim, 0, -0.345, 0, 1, 0.9, 1);
        CY(0.024, 0.03, 0.075, matSteel, 0, 0.115, 0, 'y', 20);
        TOR(0.027, 0.006, matTrim, 0, 0.15, 0, Math.PI / 2, 0, 0, 0, 22);
        XY([[-0.085, 0.17], [0.085, 0.17], [0.105, 0.30], [0.088, 0.44], [0.042, 0.52], [0, 0.55], [-0.042, 0.52], [-0.088, 0.44], [-0.105, 0.30]], 0.014, matSteel, 0, 0, 0, { r: 0.022, bt: 0.005, bs: 0.003 });
        XY([[-0.014, 0.18], [0.014, 0.18], [0.016, 0.46], [0, 0.51], [-0.016, 0.46]], 0.024, matTrim, 0, 0, 0, { r: 0.004, bt: 0.004, bs: 0.002 });
        XY([[0.082, 0.20], [0.088, 0.22], [0.074, 0.42], [0.04, 0.49], [0.03, 0.47], [0.06, 0.40], [0.074, 0.22]], 0.017, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        XY([[-0.082, 0.20], [-0.088, 0.22], [-0.074, 0.42], [-0.04, 0.49], [-0.03, 0.47], [-0.06, 0.40], [-0.074, 0.22]], 0.017, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        for (const sx of [-1, 1]) XY([[sx * 0.02, 0.24], [sx * 0.055, 0.25], [sx * 0.05, 0.42], [sx * 0.022, 0.46]], 0.02, matSteel, 0, 0, 0, { r: 0.006, bt: 0.004, bs: 0.002 });
        for (const y of [0.25, 0.33, 0.41]) RB(0.11, 0.012, 0.026, 0.005, matSteel, 0, y, 0);
        coreOrb(0, -0.3, 0.022, 0.022);
        return;
      }
      if (sig === 'longxiao') {
        // 龙啸：长柄双月战斧 + 龙首 + 火焰刃光
        CY(0.018, 0.02, 0.5, matWood2, 0, -0.08, 0, 'y', 18);
        for (const y of [-0.3, -0.22, -0.14, -0.06]) TOR(0.02, 0.004, matTrim, 0, y, 0, Math.PI / 2, 0, 0, 0, 20);
        SP(0.024, matTrim, 0, -0.335, 0, 1, 0.9, 1);
        // 双月斧刃
        for (const sx of [-1, 1]) {
          XY([[sx * 0.02, 0.32], [sx * 0.09, 0.35], [sx * 0.17, 0.34], [sx * 0.245, 0.28], [sx * 0.215, 0.24], [sx * 0.17, 0.285], [sx * 0.11, 0.265], [sx * 0.03, 0.2], [sx * 0.02, 0.24]], 0.02, matSteel, 0, 0, 0, { r: 0.008, bt: 0.004, bs: 0.003 });
          XY([[sx * 0.2, 0.31], [sx * 0.24, 0.288], [sx * 0.22, 0.268], [sx * 0.19, 0.288]], 0.023, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        }
        RB(0.07, 0.13, 0.058, 0.014, matBody, 0, 0.27, 0, 0, 0, 0);
        for (const y of [0.23, 0.27, 0.31]) RB(0.076, 0.012, 0.064, 0.005, matTrim, 0, y, 0);
        dragonHead(matTrim, matGlow, 0, 0.37, 0.0, 0.95, 'up');
        coreOrb(0, 0.27, 0.045, 0.02);
        return;
      }
      if (sig === 'butterfly') {
        // 炽芒蝶刃：展开式蝴蝶刀 —— 香槟金弧刃（橙焰刃口 + 金脊 + 暗血槽）+ 双银紫镂空手柄
        const matChamp = PBR(0xa07c46, { rough: 0.44, metal: 0.58, envI: 0.4, k: 0.24 });
        const matHandle = PBR(0x6f5f96, { rough: 0.46, metal: 0.52, envI: 0.4, k: 0.28 });
        const matFlame = PBR(0xf06612, { rough: 0.52, metal: 0.16, envI: 0.3, k: 0.40 });
        // 刀刃（+y 向上，向 +x 弯出；长 0.42）
        XY([[0.004, 0.02], [0.058, 0.085], [0.108, 0.17], [0.146, 0.26], [0.176, 0.345], [0.210, 0.432], [0.180, 0.444], [0.136, 0.365], [0.094, 0.275], [0.056, 0.185], [0.026, 0.10], [0.006, 0.04]], 0.014, matChamp, 0, 0, 0, { r: 0.004, bt: 0.004, bs: 0.0025 });
        // 刀背金脊
        XY([[0.014, 0.03], [0.036, 0.10], [0.066, 0.19], [0.102, 0.28], [0.142, 0.37], [0.184, 0.446], [0.168, 0.436], [0.128, 0.36], [0.088, 0.27], [0.052, 0.18], [0.026, 0.095], [0.006, 0.036]], 0.018, matTrim, 0, 0, 0.001, { r: 0.003, bt: 0.002, bs: 0.001 });
        // 刃口橙焰（外缘细流光）
        XY([[0.094, 0.090], [0.134, 0.165], [0.170, 0.252], [0.200, 0.338], [0.232, 0.425], [0.214, 0.438], [0.182, 0.345], [0.152, 0.262], [0.114, 0.172], [0.066, 0.086]], 0.0158, matFlame, 0.006, 0, 0.002, { bt: 0.001, bs: 0.001 });
        // 血槽 + 流光芯
        XY([[0.032, 0.055], [0.058, 0.125], [0.090, 0.21], [0.126, 0.295], [0.162, 0.38], [0.166, 0.40], [0.152, 0.385], [0.116, 0.30], [0.080, 0.215], [0.048, 0.13], [0.024, 0.065]], 0.017, matDark, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        XY([[0.026, 0.066], [0.050, 0.132], [0.082, 0.218], [0.118, 0.303], [0.154, 0.388], [0.146, 0.378], [0.110, 0.293], [0.074, 0.208], [0.042, 0.124], [0.018, 0.064]], 0.0185, matGlowSoft, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        // 枢轴
        TOR(0.026, 0.007, matTrim, 0, 0.004, 0, 0, 0, 0, 0, 22);
        CY(0.014, 0.014, 0.034, matChrome, 0, 0.004, 0, 'z', 16);
        // 双柄（向下张开成 V 形，银紫手柄 + 暗槽 + 橙光细线 + 尾销）
        for (const sx of [-1, 1]) {
          XY([[sx * 0.008, -0.014], [sx * 0.040, -0.014], [sx * 0.074, -0.278], [sx * 0.034, -0.288]], 0.022, matHandle, 0, 0, 0, { r: 0.014, bt: 0.003, bs: 0.002 });
          XY([[sx * 0.021, -0.050], [sx * 0.038, -0.050], [sx * 0.060, -0.238], [sx * 0.042, -0.243]], 0.026, matDark, 0, 0, 0, { r: 0.006, bt: 0.001, bs: 0.001 });
          XY([[sx * 0.004, -0.018], [sx * 0.012, -0.018], [sx * 0.036, -0.280], [sx * 0.027, -0.288]], 0.024, matTrim, 0, 0, 0, { bt: 0.001, bs: 0.001 });
          XY([[sx * 0.042, -0.044], [sx * 0.048, -0.050], [sx * 0.070, -0.218], [sx * 0.063, -0.219]], 0.025, matFlame, 0, 0, 0, { bt: 0.001, bs: 0.001 });
          TOR(0.013, 0.0045, matChrome, sx * 0.055, -0.234, 0, 0, 0, 0, 0, 16);
          TOR(0.010, 0.004, matTrim, sx * 0.040, -0.075, 0, 0, 0, 0, 0, 14);
          SP(0.009, matTrim, sx * 0.034, -0.010, 0.014);
        }
        coreOrb(0.040, 0.010, 0.024, 0.013);
        return;
      }
      if (sig === 'dragonblade') {
        // 尼泊尔-屠龙：弧形弯刀 + 金龙脊线 + 流光血槽
        hilt(0.15, matDark, matTrim);
        RB(0.1, 0.02, 0.036, 0.008, matTrim, 0, 0.0, 0);
        XY([[-0.022, 0.03], [-0.03, 0.14], [-0.022, 0.26], [0.0, 0.37], [0.04, 0.47], [0.10, 0.55], [0.165, 0.60], [0.135, 0.565], [0.09, 0.51], [0.042, 0.425], [0.006, 0.33], [-0.008, 0.22], [-0.008, 0.12], [-0.004, 0.03]], 0.014, matBlade, 0, 0, 0, { r: 0.006, bt: 0.004, bs: 0.002 });
        XY([[-0.022, 0.03], [-0.03, 0.14], [-0.022, 0.26], [0.0, 0.37], [0.04, 0.47], [0.10, 0.55], [0.165, 0.60], [0.155, 0.58], [0.095, 0.525], [0.036, 0.445], [0.0, 0.35], [-0.016, 0.25], [-0.024, 0.14], [-0.018, 0.035]], 0.018, matTrim, 0, 0, 0.001, { r: 0.004, bt: 0.002, bs: 0.001 });
        XY([[-0.008, 0.07], [-0.012, 0.16], [-0.004, 0.27], [0.014, 0.36], [0.044, 0.435], [0.088, 0.5], [0.05, 0.45], [0.018, 0.36], [-0.002, 0.27], [-0.006, 0.16], [-0.002, 0.07]], 0.02, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        dragonCoil(matTrim, 0, 0, -0.14, -0.01, 0.019, 2.2, 0.005, 0.4);
        coreOrb(0, 0.03, 0.024, 0.017);
        return;
      }
      if (sig === 'kylin') {
        // 指虎-麒麟刺：四指环 + 四根短粗麒麟爪（暗钢刃 + 金环 + 刃尖微光）
        RB(0.112, 0.026, 0.036, 0.009, matTrim, 0, 0.0, 0);
        for (let i = 0; i < 4; i++) {
          const x = -0.041 + i * 0.0273;
          TOR(0.0165, 0.0055, matTrim, x, 0.006, 0, 0, 0, 0, 0, 20);
          RB(0.022, 0.014, 0.022, 0.005, matTrim, x, 0.022, 0);
          XY([[-0.008 + x, 0.026], [0.008 + x, 0.026], [0.014 + x, 0.065], [0.011 + x, 0.1], [0.004 + x, 0.122], [-0.001 + x, 0.092], [-0.008 + x, 0.055]], 0.017, matSteel, 0, 0, 0, { r: 0.004, bt: 0.004, bs: 0.002 });
          XY([[-0.001 + x, 0.092], [0.005 + x, 0.092], [0.004 + x, 0.112], [0.001 + x, 0.126], [0.0 + x, 0.1]], 0.019, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        }
        RB(0.116, 0.024, 0.03, 0.008, matDark, 0, -0.036, -0.012);
        dragonHead(matTrim, matGlowCore, 0, -0.016, 0.026, 0.5);
        coreOrb(0, 0.008, 0.026, 0.012);
        return;
      }
      // ---- 通用近战兵种 ----
      if (n.indexOf('斧') >= 0) {
        CY(0.016, 0.018, 0.46, matWood2, 0, -0.16, 0, 'y', 18);
        TOR(0.018, 0.004, matTrim, 0, -0.37, 0, Math.PI / 2, 0, 0, 0, 18);
        XY([[0.0, 0.12], [0.06, 0.18], [0.14, 0.2], [0.2, 0.15], [0.2, 0.05], [0.12, 0.02], [0.04, 0.06], [0.0, 0.08]], 0.02, matBlade, 0, 0, 0, { r: 0.008 });
        XY([[0.06, 0.16], [0.16, 0.17], [0.19, 0.13], [0.15, 0.11], [0.07, 0.09]], 0.026, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
        RB(0.05, 0.09, 0.05, 0.012, matSteel, 0, 0.11, 0);
      } else if (n.indexOf('镰') >= 0) {
        CY(0.015, 0.017, 0.48, matDark, 0, -0.17, 0, 'y', 18);
        XY([[0, 0.06], [0.05, 0.12], [0.14, 0.15], [0.24, 0.13], [0.31, 0.06], [0.33, -0.03], [0.28, 0.03], [0.21, 0.08], [0.12, 0.09], [0.04, 0.06]], 0.016, matBlade, 0, 0, 0, { r: 0.006 });
        XY([[0.04, 0.1], [0.14, 0.12], [0.24, 0.1], [0.3, 0.03], [0.25, 0.07], [0.17, 0.08], [0.08, 0.06]], 0.02, matGlowCore, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
      } else if (n.indexOf('锤') >= 0 || n.indexOf('警棍') >= 0) {
        CY(0.016, 0.018, 0.4, matDark, 0, -0.14, 0, 'y', 18);
        RB(0.15, 0.13, 0.13, 0.03, matSteel, 0, 0.14, 0);
        for (const x of [-0.055, 0.055]) RB(0.012, 0.136, 0.136, 0.004, matTrim, x, 0.14, 0);
        TOR(0.022, 0.005, matTrim, 0, 0.05, 0, Math.PI / 2, 0, 0, 0, 18);
      } else if (n.indexOf('指虎') >= 0 || n.indexOf('爪') >= 0) {
        RB(0.1, 0.024, 0.034, 0.008, matSteel, 0, 0, 0);
        for (let i = 0; i < 4; i++) {
          const x = -0.036 + i * 0.024;
          TOR(0.015, 0.005, matSteel, x, 0.005, 0, 0, 0, 0, 0, 18);
          XY([[-0.007 + x, 0.02], [0.007 + x, 0.02], [0.011 + x, 0.09], [0.004 + x, 0.15], [-0.008 + x, 0.05]], 0.014, matBlade, 0, 0, 0, { r: 0.003 });
        }
      } else if (n.indexOf('太刀') >= 0 || n.indexOf('弯刀') >= 0 || n.indexOf('砍刀') >= 0 || n.indexOf('军刀') >= 0 || n.indexOf('刀') >= 0 || n.indexOf('青龙') >= 0) {
        // 长刀/弯刀：加宽战术刀身 + 刀背钢脊 + 血槽 + 十字护手 + 缠柄（对标 CF 军刀剪影）
        hilt(0.19, matDark, matTrim);
        RB(0.13, 0.028, 0.046, 0.008, matSteel, 0, 0.012, 0);
        RB(0.028, 0.036, 0.052, 0.006, matTrim, 0, 0.018, 0);
        XY([[-0.032, 0.025], [0.024, 0.025], [0.036, 0.2], [0.052, 0.4], [0.085, 0.56], [0.125, 0.68], [0.102, 0.71], [0.055, 0.6], [0.018, 0.46], [-0.006, 0.28], [-0.028, 0.1], [-0.034, 0.03]], 0.016, matBlade, 0, 0, 0, { r: 0.005, bt: 0.004, bs: 0.002 });
        XY([[-0.032, 0.03], [-0.02, 0.03], [-0.006, 0.2], [0.012, 0.4], [0.046, 0.56], [0.102, 0.7], [0.09, 0.69], [0.036, 0.55], [0.002, 0.39], [-0.016, 0.2], [-0.028, 0.04]], 0.019, matSteel, 0, 0, 0.001, { r: 0.003, bt: 0.002, bs: 0.001 });
        XY([[0.004, 0.08], [0.016, 0.22], [0.03, 0.4], [0.058, 0.54], [0.09, 0.64], [0.056, 0.54], [0.026, 0.4], [0.012, 0.24], [0.0, 0.1]], 0.02, matGlowSoft, 0, 0, 0.002, { bt: 0.001, bs: 0.001 });
      } else {
        // 匕首：对称直刃 + 血槽 + 护手
        hilt(0.13, matDark, matTrim);
        RB(0.075, 0.018, 0.03, 0.006, matTrim, 0, 0.008, 0);
        XY([[-0.02, 0.02], [0.02, 0.02], [0.022, 0.14], [0.006, 0.24], [0, 0.28], [-0.006, 0.24], [-0.022, 0.14]], 0.012, matBlade, 0, 0, 0, { r: 0.005, bt: 0.004, bs: 0.002 });
        XY([[-0.005, 0.05], [0.005, 0.05], [0.004, 0.19], [0, 0.22], [-0.004, 0.19]], 0.015, matGlowSoft, 0, 0, 0.001, { bt: 0.001, bs: 0.001 });
      }
    }

    function buildGrenade() {
      // 四种投掷物各自独立建模（高爆 / 燃烧 / 闪光 / 烟雾）
      const gid = (w && w.id) || 'gr_0';
      const lever = [0.03, 0, 0.0];
      if (gid === 'gr_1') {
        // 燃烧弹：红色铝热剂罐体 + 喷口 + 顶部压柄，罐底一圈发热环
        const matRed = PBR(0x9c2a1a, { rough: 0.5, metal: 0.4 });
        CY(0.05, 0.05, 0.132, matRed, 0, 0, 0, 'y', 24);
        TOR(0.0506, 0.004, matDark, 0, -0.05, 0, Math.PI / 2, 0, 0, 0, 26);
        TOR(0.0506, 0.004, matDark, 0, 0.05, 0, Math.PI / 2, 0, 0, 0, 26);
        TOR(0.0506, 0.0045, matTrim, 0, 0.0, 0, Math.PI / 2, 0, 0, 0, 26);
        CY(0.034, 0.042, 0.03, matSteel, 0, 0.081, 0, 'y', 18);
        CY(0.017, 0.022, 0.03, matDark, 0, 0.107, 0, 'y', 14);
        SP(0.013, matGlow, 0, 0.128, 0, 1, 1.3, 1, 12);
        XY([[-0.008, 0.085], [0.008, 0.085], [0.012, 0.045], [0.03, 0.02], [0.022, 0.012], [0.0, 0.03], [-0.008, 0.06]], 0.008, matSteel, lever[0], lever[1], lever[2], { r: 0.002, ry: Math.PI / 2 });
        TOR(0.018, 0.0035, matChrome, 0.048, 0.08, 0, 0, 0, 0, 0, 20);
        TOR(0.0508, 0.003, matGlow, 0, -0.064, 0, Math.PI / 2, 0, 0, Math.PI * 1.45, 26);
        return;
      }
      if (gid === 'gr_2') {
        // 闪光弹：M84 式银色多孔弹体 + 六角引信头
        const matSilver = PBR(0xc2cad2, { rough: 0.32, metal: 0.72, envI: 0.46, k: 0.28 });
        CY(0.05, 0.05, 0.1, matSilver, 0, 0, 0, 'y', 24);
        SP(0.05, matSilver, 0, 0.05, 0, 1, 0.42, 1, 20);
        SP(0.05, matSilver, 0, -0.05, 0, 1, 0.42, 1, 20);
        for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + (r % 2) * Math.PI / 8;
          SP(0.0078, matBlack, Math.sin(a) * 0.0492, -0.03 + r * 0.03, Math.cos(a) * 0.0492, 1, 1, 1, 8);
        }
        CY(0.03, 0.035, 0.03, matDark, 0, 0.083, 0, 'y', 6);
        CY(0.023, 0.027, 0.024, matSteel, 0, 0.106, 0, 'y', 12);
        XY([[-0.008, 0.085], [0.008, 0.085], [0.012, 0.045], [0.03, 0.02], [0.022, 0.012], [0.0, 0.03], [-0.008, 0.06]], 0.008, matSteel, lever[0], lever[1], lever[2], { r: 0.002, ry: Math.PI / 2 });
        TOR(0.018, 0.0035, matChrome, 0.048, 0.08, 0, 0, 0, 0, 0, 20);
        return;
      }
      if (gid === 'gr_3') {
        // 烟雾弹：M18 式高圆柱弹体 + 黄色标识带 + 顶部泄烟口
        const matGrey = PBR(0x6e7a70, { rough: 0.58, metal: 0.32 });
        const matBand = PBR(0xcaa23a, { rough: 0.5, metal: 0.38 });
        CY(0.046, 0.046, 0.125, matGrey, 0, 0, 0, 'y', 24);
        SP(0.046, matGrey, 0, 0.062, 0, 1, 0.3, 1, 20);
        SP(0.046, matGrey, 0, -0.062, 0, 1, 0.3, 1, 20);
        CY(0.0473, 0.0473, 0.022, matBand, 0, 0.028, 0, 'y', 24);
        CY(0.0473, 0.0473, 0.009, matDark, 0, -0.03, 0, 'y', 24);
        CY(0.029, 0.033, 0.026, matSteel, 0, 0.083, 0, 'y', 16);
        XY([[-0.008, 0.085], [0.008, 0.085], [0.012, 0.045], [0.03, 0.02], [0.022, 0.012], [0.0, 0.03], [-0.008, 0.06]], 0.008, matSteel, lever[0], lever[1], lever[2], { r: 0.002, ry: Math.PI / 2 });
        TOR(0.018, 0.0035, matChrome, 0.048, 0.078, 0, 0, 0, 0, 0, 20);
        SP(0.0095, matGlow, 0, 0.1, 0, 1, 1, 1, 10);
        return;
      }
      // gr_0 高爆手雷：经典橄榄绿菠萝雷
      SP(0.062, matOlive, 0, 0, 0, 1, 1.12, 1, 20);
      for (let i = 0; i < 3; i++) TOR(0.062, 0.004, matBlack, 0, -0.03 + i * 0.03, 0, Math.PI / 2, 0, 0, 0, 26);
      TOR(0.02, 0.004, matDark, 0, 0, 0.0, 0, Math.PI / 2, 0, 0, 22);
      CY(0.02, 0.024, 0.035, matSteel, 0, 0.075, 0, 'y', 16);
      XY([[-0.008, 0.085], [0.008, 0.085], [0.012, 0.045], [0.03, 0.02], [0.022, 0.012], [0.0, 0.03], [-0.008, 0.06]], 0.008, matSteel, lever[0], lever[1], lever[2], { r: 0.002, ry: Math.PI / 2 });
      TOR(0.018, 0.0035, matChrome, 0.046, 0.07, 0, 0, 0, 0, 0, 20);
    }

    // ---- 选择基础枪型 ----
    let v = Math.floor(rnd() * 4);
    if (sig && SIG_V[sig] !== undefined) v = SIG_V[sig];
    if (w.id === 'm4a1') buildM4A1();
    else if (w.id === 'ak47') buildAK47();
    else if (w.id === 'awm') buildAWM();
    else if (cat === 'rifle') buildRifle(v);
    else if (cat === 'sniper') buildSniper(v);
    else if (cat === 'smg') buildSMG(v);
    else if (cat === 'shotgun') buildShotgun(v);
    else if (cat === 'mg') buildMG(v);
    else if (cat === 'pistol') buildPistol(v);
    else if (cat === 'melee') buildMelee();
    else if (cat === 'grenade') buildGrenade();
    else buildRifle(v);

    // ---- 英雄级装饰辅助 ----
    function fin(mat, x, y, z, len, h, ang, thick) {
      // 后掠鳃鳍/羽片：+x 局部 → 世界 -Z（朝后上方）
      const pts = [[0, 0], [len * 0.45, h * 0.85], [len * 0.85, h * 0.6], [len, h * 0.1], [len * 0.7, -h * 0.25], [len * 0.3, -h * 0.45], [-len * 0.05, -h * 0.3]];
      XY(pts, thick || 0.008, mat, x, y, z, { ry: Math.PI / 2, rz: ang || 0, bt: 0.002, bs: 0.0015 });
    }
    function spikes(mat, x, y, z0, z1, n, h, r) {
      for (let i = 0; i < n; i++) {
        const t = i / Math.max(1, n - 1), hh = h * (1 - 0.45 * t);
        CONE(r || 0.008, hh, mat, x, y + hh * 0.4, z0 + (z1 - z0) * t, -0.5, 0, 0, 8);
      }
    }
    function strip2(mat, x, y, z, len, h) { RB(0.004, h || 0.008, len || 0.2, 0.002, mat, x, y, z); }

    // ---- 英雄级专属装饰 ----
    const DECOR = {
      /* ===== 经典十旗舰 ===== */
      thunder() {
        for (const sx of [-1, 1]) {
          zigtag(matGlowCore, sx * 0.036, 0.034, -0.12, 0.16, 0.014, 7);
          fin(matTrim, sx * 0.04, 0.06, -0.13, 0.14, 0.045, 0.95, 0.007);
        }
        TOR(0.049, 0.005, matGlowCore, 0, 0.018, 0.205, 0, 0, 0, 0, 26);
        TOR(0.049, 0.005, matGlowCore, 0, 0.018, 0.33, 0, 0, 0, 0, 26);
        TOR(0.03, 0.004, matTrim, 0, 0.018, 0.66, 0, 0, 0, 0, 20);
        coreOrb(0, 0.075, 0.02, 0.018);
      },
      flame() {
        dragonHead(matTrim, matGlowCore, 0, 0.095, 0.345, 1.25);
        dragonCoil(matTrim, 0, 0.02, 0.16, 0.40, 0.038, 2.2, 0.006, 0.6);
        spikes(matTrim, 0, 0.085, 0.05, -0.15, 4, 0.05, 0.008);
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 3; i++) fin(i === 0 ? matGlowCore : matTrim, sx * 0.034, 0.03 + i * 0.012, -0.12 - i * 0.03, 0.12 - i * 0.015, 0.035, 0.95, 0.007);
          strip2(matGlowCore, sx * 0.031, 0.02, 0.0, 0.22, 0.006);
        }
        coreOrb(0, 0.08, 0.08, 0.018);
      },
      m200() {
        for (const z of [0.735, 0.775, 0.815, 0.855]) TOR(0.0335, 0.0045, matTrim, 0, 0.016, z, 0, 0, 0, 0, 24);
        for (const z of [-0.10, 0.09]) TOR(0.0265, 0.004, matTrim, 0, 0.128, z, 0, 0, 0, 0, 22);
        for (const sx of [-1, 1]) {
          RB(0.004, 0.026, 0.11, 0.002, matTrim, sx * 0.032, 0.022, -0.04);
          strip2(matGlowCore, sx * 0.034, 0.04, -0.24, 0.14, 0.006);
          fin(matBlade, sx * 0.034, 0.05, -0.2, 0.16, 0.05, 0.8, 0.007);
        }
        TOR(0.06, 0.005, matGlowCore, 0, 0.03, 0.07, 0, 0, 0, Math.PI * 1.2, 24);
        coreOrb(0, 0.035, 0.03, 0.02);
      },
      star() {
        for (const sx of [-1, 1]) {
          zigtag(matGlowCore, sx * 0.03, 0.03, -0.2, 0.16, 0.012, 6);
          crystal(matGlowCore, sx * 0.036, 0.05, -0.12, 0.02, 0.5, 0.6, 1.4, 0.6);
          crystal(matTrim, sx * 0.036, 0.03, 0.18, 0.018, 0.9, 0.6, 1.5, 0.6);
        }
        TOR(0.045, 0.004, matGlowCore, 0, 0.10, 0.135, 0, 0, 0, Math.PI * 1.5, 24);
        for (let i = 0; i < 4; i++) SP(0.008, matGlowCore, (i % 2 ? 1 : -1) * 0.036, 0.075 + (i % 2) * 0.02, -0.36 - i * 0.03);
        coreOrb(0, 0.03, 0.02, 0.018);
      },
      barrett() {
        for (const z of [0.60, 0.75]) TOR(0.032, 0.005, matGlowCore, 0, 0.018, z, 0, 0, 0, 0, 22);
        TOR(0.055, 0.006, matGlowCore, 0, 0.018, 0.90, 0, 0, 0, 0, 26);
        TOR(0.05, 0.006, matGlowCore, 0, 0.018, 1.02, 0, 0, 0, 0, 26);
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.046, 0.04, -0.16, 0.20, 0.8, 3, 0.009);
          for (let i = 0; i < 4; i++) strip2(matGlowCore, sx * 0.044, 0.02, -0.1 + i * 0.05, 0.03, 0.016);
        }
        spikes(matTrim, 0, 0.068, 0.02, -0.14, 4, 0.045, 0.008);
        coreOrb(0, 0.03, 0.04, 0.022);
      },
      gatling() {
        TOR(0.078, 0.008, matGlowCore, 0, 0.01, 0.80, 0, 0, 0, 0, 30);
        TOR(0.079, 0.005, matTrim, 0, 0.01, 0.56, 0, 0, 0, 0, 30);
        TOR(0.075, 0.005, matGlowCore, 0, 0.01, 0.44, 0, 0, 0, 0, 30);
        const pts = [];
        for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([-0.14 + t * 0.08, 0.06 - Math.sin(t * Math.PI) * 0.02, 0.03 + t * 0.06]); }
        TUBE(pts, 0.012, matTrim, 24, 8);
        for (let i = 0; i < 5; i++) SP(0.012, matGlow, 0, 0.094 + (i % 2) * 0.01, 0.14 + i * 0.07, 1, 0.6, 1);
        coreOrb(0, 0.06, 0.02, 0.024);
      },

      /* ===== 步枪 ===== */
      blackdragon() {
        dragonCoil(matTrim, 0, 0.018, 0.15, 0.42, 0.036, 2.4, 0.0065, 0.3);
        dragonHead(matTrim, matGlowCore, 0, 0.078, 0.46, 1.15);
        spikes(matTrim, 0, 0.07, 0.06, -0.16, 6, 0.045, 0.007);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.032, 0.02, -0.02, 0.2, 0.006);
        coreOrb(0, 0.075, 0.05, 0.016);
      },
      blackknight() {
        for (const sx of [-1, 1]) {
          XY([[0, 0], [0.1, 0.02], [0.22, 0.005], [0.3, 0.04], [0.22, 0.01], [0.1, 0.04], [0, 0.03]], 0.01, matBlade, sx * 0.04, 0.045, 0.12, { ry: Math.PI / 2, rz: 0.06, bt: 0.002, bs: 0.002 });
          strip2(matGlowCore, sx * 0.036, 0.03, 0.02, 0.18, 0.006);
          RB(0.006, 0.026, 0.16, 0.003, matTrim, sx * 0.038, 0.055, -0.04);
          TOR(0.02, 0.004, matTrim, sx * 0.043, 0.03, 0.02, 0, 0, 0, 0, 18);
        }
        for (let i = 0; i < 5; i++) RB(0.03, 0.01, 0.014, 0.003, matTrim, 0, 0.072, -0.1 + i * 0.045);
        coreOrb(0, 0.078, 0.02, 0.018);
      },
      death() {
        for (const sx of [-1, 1]) {
          TOR(0.06, 0.006, matTrim, sx * 0.045, 0.046, 0.2, 0, 0, 0, Math.PI * 1.25, 20);
          for (let i = 0; i < 3; i++) TOR(0.028 + i * 0.006, 0.004, matTrim, sx * 0.036, 0.02, -0.06 + i * 0.03, 0, 0, 0, Math.PI, 16);
          sideWings(matTrim, matGlowCore, sx * 0.036, 0.06, -0.14, 0.15, 0.9, 2, 0.008);
        }
        spikes(matTrim, 0, 0.068, 0.05, -0.14, 5, 0.05, 0.007);
        strip2(matGlowCore, 0, 0.072, 0.02, 0.24, 0.006);
        coreOrb(0, 0.075, -0.03, 0.022);
      },
      rose() {
        const leaf = PBR(0x3f7a4a, { rough: 0.5, metal: 0.2 });
        roseFlower(matTrim, matGlowCore, 0.03, 0.088, 0.3, 1.0);
        roseFlower(matTrim, matGlowCore, -0.03, 0.088, 0.15, 0.85);
        roseFlower(matTrim, matGlowCore, 0.0, 0.008, 0.52, 0.9);
        for (let i = 0; i < 3; i++) SP(0.02, leaf, (i % 2 ? 1 : -1) * 0.045, 0.07, 0.22 + i * 0.06, 1, 0.5, 1.6);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.032, 0.025, 0.02, 0.2, 0.005);
        sideWings(matTrim, matGlowCore, 0.034, 0.06, -0.14, 0.15, 0.95, 2, 0.007);
        coreOrb(0, 0.07, 0.06, 0.016);
      },
      wusheng() {
        XY([[0, 0], [0.05, 0.03], [0.16, 0.03], [0.26, 0.0], [0.3, -0.04], [0.2, -0.025], [0.1, -0.03], [0, -0.02]], 0.012, matBlade, 0, 0.03, 0.56, { ry: Math.PI / 2, rz: 0.05, bt: 0.003, bs: 0.002 });
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.036, 0.06, -0.14, 0.19, 0.9, 3, 0.008);
          strip2(matGlowCore, sx * 0.033, 0.03, 0.02, 0.2, 0.006);
        }
        TOR(0.06, 0.005, matTrim, 0, 0.115, -0.04, Math.PI / 2, 0, 0, 0, 26);
        spikes(matTrim, 0, 0.07, 0.04, -0.12, 4, 0.04, 0.007);
        coreOrb(0, 0.075, 0.06, 0.016);
      },
      prism() {
        const cols = [0x7df0ff, 0xff7ad8, 0xffe08a];
        for (let i = 0; i < 3; i++) {
          const m = new T.MeshStandardMaterial({ color: new T.Color(cols[i]).multiplyScalar(0.4), emissive: cols[i], emissiveIntensity: 0.85, roughness: 0.2, metalness: 0.3, envMap: envCube(), envMapIntensity: 0.4 });
          crystal(m, (i - 1) * 0.03, 0.092, 0.02 + i * 0.1, 0.028, 0.4, 0.7, 1.6, 0.7);
          crystal(m, (i - 1) * 0.045, 0.04, -0.1 - i * 0.02, 0.02, 0.9, 0.7, 1.3, 0.7);
          strip2(new T.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }), (i - 1) * 0.03, 0.035, 0.05, 0.3, 0.005);
        }
        coreOrb(0, 0.05, 0.04, 0.02);
      },
      azure() {
        dragonCoil(matTrim, 0, 0.018, 0.15, 0.42, 0.038, 2.4, 0.0065, 0.8);
        dragonHead(matTrim, matGlowCore, 0, 0.08, 0.46, 1.15);
        spikes(matTrim, 0, 0.07, 0.05, -0.15, 5, 0.045, 0.007);
        for (const sx of [-1, 1]) { strip2(matGlowCore, sx * 0.032, 0.022, 0.0, 0.22, 0.006); fin(matTrim, sx * 0.04, 0.05, -0.16, 0.14, 0.04, 0.95, 0.007); }
        coreOrb(0, 0.075, 0.04, 0.017);
      },
      dragonblood() {
        dragonCoil(matTrim, 0, 0.018, 0.15, 0.40, 0.037, 2.1, 0.0065, 0.2);
        dragonHead(matTrim, matGlowCore, 0, 0.078, 0.44, 1.1);
        spikes(matTrim, 0, 0.07, 0.04, -0.16, 5, 0.048, 0.007);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.032, 0.02, -0.02, 0.24, 0.007);
        coreOrb(0, 0.075, 0.04, 0.018);
      },
      shadow() {
        for (const sx of [-1, 1]) {
          sideWings(matBlade, matGlowCore, sx * 0.034, 0.06, -0.15, 0.22, 0.82, 3, 0.008);
          strip2(matGlowCore, sx * 0.033, 0.03, 0.02, 0.22, 0.007);
          TOR(0.036, 0.004, matGlowCore, sx * 0.026, 0.045, 0.22, 0, 0, 0, Math.PI * 0.9, 18);
        }
        for (const z of [0.5, 0.6]) TOR(0.02, 0.004, matGlowCore, 0, 0.012, z, 0, 0, 0, 0, 18);
        coreOrb(0, 0.07, 0.03, 0.02);
      },
      darksoldier() {
        for (const sx of [-1, 1]) {
          CONE(0.011, 0.13, matTrim, sx * 0.024, 0.115, -0.05, -0.45, 0, sx * -0.45, 10);
          RB(0.006, 0.034, 0.18, 0.003, matTrim, sx * 0.038, 0.036, -0.02);
          strip2(matGlowCore, sx * 0.04, 0.02, 0.02, 0.18, 0.006);
          sideWings(matTrim, matGlowCore, sx * 0.04, 0.055, -0.16, 0.16, 0.88, 2, 0.008);
        }
        RB(0.06, 0.014, 0.05, 0.006, matTrim, 0, 0.078, -0.05);
        coreOrb(0, 0.07, 0.03, 0.02);
      },
      qilin() {
        dragonHead(matTrim, matGlowCore, 0, 0.085, 0.36, 1.2);
        dragonCoil(matTrim, 0, 0.018, 0.15, 0.42, 0.038, 2.2, 0.0065, 0.5);
        spikes(matTrim, 0, 0.07, 0.05, -0.15, 5, 0.05, 0.008);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.032, 0.02, 0.0, 0.2, 0.006);
        coreOrb(0, 0.075, 0.05, 0.018);
      },
      mech() {
        gear(matTrim, 0.04, 0.03, 0.12, 0.036, 10, 0.007);
        gear(matTrim, -0.04, 0.028, 0.0, 0.03, 9, 0.006);
        gear(matTrim, 0.04, 0.03, -0.08, 0.024, 8, 0.005);
        for (const sx of [-1, 1]) {
          TUBE([[sx * 0.036, 0.05, 0.16], [sx * 0.042, 0.055, 0.24], [sx * 0.036, 0.045, 0.34], [sx * 0.03, 0.03, 0.42]], 0.005, matTrim, 20, 6);
          strip2(matGlowCore, sx * 0.033, 0.02, 0.0, 0.2, 0.006);
        }
        coreOrb(0, 0.075, 0.02, 0.02);
      },
      blackshark() {
        fin(matTrim, 0, 0.085, -0.02, 0.16, 0.07, 1.25, 0.012);
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 3; i++) RB(0.004, 0.024, 0.008, 0.002, matGlowCore, sx * 0.033, 0.03, 0.04 + i * 0.022);
          sideWings(matTrim, matGlowCore, sx * 0.034, 0.055, -0.12, 0.15, 0.85, 2, 0.007);
        }
        for (let i = 0; i < 5; i++) CONE(0.006, 0.024, matTrim, 0, -0.03, 0.24 + i * 0.032, Math.PI, 0, 0, 6);
        coreOrb(0, 0.07, 0.05, 0.018);
      },
      supernova() {
        for (let i = 0; i < 8; i++) {
          const a = i / 8 * Math.PI * 2;
          CONE(0.008, 0.07, i % 2 ? matGlowCore : matTrim, Math.cos(a) * 0.05, 0.03 + Math.sin(a) * 0.05, 0.06, 0, 0, a - Math.PI / 2, 6);
        }
        TOR(0.06, 0.005, matGlowCore, 0, 0.03, 0.06, 0, 0, 0, 0, 26);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.034, 0.025, 0.0, 0.22, 0.006);
        spikes(matTrim, 0, 0.075, 0.02, -0.16, 4, 0.04, 0.007);
        coreOrb(0, 0.03, 0.06, 0.026);
      },
      apocalypse() {
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.038, 0.062, -0.14, 0.21, 0.88, 3, 0.008);
          strip2(matGlowCore, sx * 0.034, 0.03, 0.02, 0.2, 0.006);
        }
        TOR(0.065, 0.005, matTrim, 0, 0.12, -0.02, Math.PI / 2, 0, 0, 0, 26);
        spikes(matTrim, 0, 0.072, 0.04, -0.1, 4, 0.04, 0.007);
        coreOrb(0, 0.075, 0.04, 0.018);
      },
      goldrose() {
        const leaf = PBR(0x6a5a24, { rough: 0.5, metal: 0.4 });
        roseFlower(matTrim, matGlowCore, 0.03, 0.088, 0.18, 0.95);
        roseFlower(matTrim, matGlowCore, -0.03, 0.088, 0.32, 1.0);
        roseFlower(matTrim, matGlowCore, 0, 0.008, 0.5, 0.85);
        for (let i = 0; i < 3; i++) SP(0.02, leaf, (i % 2 ? -1 : 1) * 0.046, 0.07, 0.22 + i * 0.05, 1, 0.5, 1.6);
        for (const sx of [-1, 1]) { strip2(matGlowCore, sx * 0.034, 0.026, 0.0, 0.2, 0.005); fin(matTrim, sx * 0.038, 0.055, -0.15, 0.14, 0.04, 0.95, 0.007); }
        coreOrb(0, 0.07, 0.06, 0.016);
      },
      xuanwu() {
        SP(0.06, matDark, 0, 0.075, -0.02, 1.0, 0.55, 1.7);
        for (let i = 0; i < 3; i++) TOR(0.05 - i * 0.012, 0.005, matTrim, 0, 0.078 + i * 0.006, -0.02, Math.PI / 2, 0, 0, Math.PI, 22);
        dragonCoil(matTrim, 0, 0.02, 0.15, 0.42, 0.038, 2.0, 0.006, 0.4);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.034, 0.025, 0.0, 0.22, 0.006);
        coreOrb(0, 0.085, 0.1, 0.016);
      },
      white() {
        dragonHead(matTrim, matGlowCore, 0, 0.082, 0.36, 1.05);
        dragonCoil(matTrim, 0, 0.018, 0.16, 0.42, 0.038, 1.8, 0.006, 0.6);
        for (const sx of [-1, 1]) {
          sideWings(matBlade, matGlowCore, sx * 0.04, 0.06, -0.14, 0.2, 0.86, 3, 0.008);
          for (let i = 0; i < 3; i++) RB(0.005, 0.012, 0.07, 0.002, matBlack, sx * 0.036, 0.04, -0.1 + i * 0.06, 0.3, 0, 0);
        }
        spikes(matTrim, 0, 0.072, 0.04, -0.14, 4, 0.04, 0.007);
        coreOrb(0, 0.075, 0.04, 0.018);
      },
      zhuque() {
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.036, 0.06, -0.12, 0.24, 0.8, 4, 0.009);
          strip2(matGlowCore, sx * 0.034, 0.025, 0.02, 0.2, 0.006);
        }
        for (let i = 0; i < 3; i++) fin(matTrim, (i - 1) * 0.02, 0.075, -0.08, 0.12 + i * 0.02, 0.045, 1.15, 0.008);
        for (let i = 0; i < 3; i++) XY([[0, 0], [0.06, 0.02], [0.14, 0.0], [0.17, -0.025], [0.09, -0.015], [0.02, -0.03]], 0.008, matTrim, (i - 1) * 0.018, 0.03 - i * 0.012, -0.16, { ry: Math.PI / 2, rz: 0.35 - i * 0.3, bt: 0.002, bs: 0.0015 });
        coreOrb(0, 0.075, 0.04, 0.018);
      },
      fire91() {
        for (let i = 0; i < 4; i++) fin(i % 2 ? matGlowCore : matTrim, 0, 0.065, -0.08 - i * 0.035, 0.16 - i * 0.02, 0.06, 1.15 + (i % 2) * 0.15, 0.008);
        for (const sx of [-1, 1]) {
          for (let i = 0; i < 3; i++) fin(matTrim, sx * 0.036, 0.045, -0.05 - i * 0.04, 0.1, 0.04, 1.0, 0.006);
          strip2(matGlowCore, sx * 0.033, 0.02, 0.04, 0.2, 0.006);
        }
        coreOrb(0, 0.068, 0.04, 0.017);
      },

      /* ===== 狙击 ===== */
      tianlong() {
        dragonCoil(matTrim, 0, 0.016, 0.42, 0.72, 0.026, 3.0, 0.006, 0.2);
        dragonHead(matTrim, matGlowCore, 0, 0.016, 0.82, 1.0);
        for (const z of [-0.1, 0.1]) TOR(0.026, 0.004, matTrim, 0, 0.115, z, 0, 0, 0, 0, 22);
        for (const sx of [-1, 1]) { strip2(matGlowCore, sx * 0.033, 0.022, -0.02, 0.2, 0.006); sideWings(matTrim, matGlowCore, sx * 0.034, 0.05, -0.2, 0.18, 0.86, 2, 0.008); }
        spikes(matTrim, 0, 0.062, -0.02, -0.16, 4, 0.04, 0.006);
        coreOrb(0, 0.03, 0.02, 0.018);
      },
      judge() {
        TOR(0.07, 0.006, matGlowCore, 0, 0.115, 0.0, Math.PI / 2, 0, 0, Math.PI * 2, 28);
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.036, 0.052, -0.14, 0.22, 0.85, 3, 0.008);
          strip2(matGlowCore, sx * 0.034, 0.022, -0.02, 0.22, 0.006);
        }
        for (let i = 0; i < 3; i++) RB(0.03, 0.008, 0.05, 0.003, matTrim, 0, 0.07, 0.03 + i * 0.08);
        coreOrb(0, 0.032, 0.02, 0.019);
      },
      aurora() {
        for (const sx of [-1, 1]) {
          TUBE([[sx * 0.03, 0.06, 0.22], [sx * 0.045, 0.09, 0.4], [sx * 0.03, 0.075, 0.62], [sx * 0.045, 0.05, 0.86]], 0.006, matGlowCore, 26, 6);
          TUBE([[sx * 0.035, 0.03, 0.24], [sx * 0.05, 0.055, 0.44], [sx * 0.04, 0.035, 0.66], [sx * 0.05, 0.02, 0.88]], 0.004, matTrim, 26, 6);
          sideWings(matTrim, matGlowCore, sx * 0.045, 0.05, -0.2, 0.2, 0.85, 2, 0.009);
        }
        for (const z of [0.88, 1.03]) TOR(0.05, 0.006, matGlowCore, 0, 0.018, z, 0, 0, 0, 0, 28);
        coreOrb(0, 0.03, 0.03, 0.022);
      },
      bzhuque() {
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.046, 0.06, -0.16, 0.25, 0.8, 4, 0.009);
          strip2(matGlowCore, sx * 0.044, 0.028, 0.0, 0.24, 0.006);
          for (let i = 0; i < 3; i++) fin(matTrim, sx * 0.05, 0.05, 0.1 + i * 0.09, 0.1, 0.03, 1.0, 0.007);
        }
        TOR(0.052, 0.006, matGlowCore, 0, 0.018, 0.90, 0, 0, 0, 0, 28);
        for (let i = 0; i < 3; i++) fin(matTrim, (i - 1) * 0.02, 0.075, -0.12, 0.13, 0.045, 1.15, 0.008);
        coreOrb(0, 0.03, 0.03, 0.022);
      },

      /* ===== 机枪 / 冲锋 / 霰弹 ===== */
      coil() {
        dragonCoil(matTrim, 0, 0.014, 0.42, 0.95, 0.028, 5.0, 0.007, 0.5);
        dragonHead(matTrim, matGlowCore, 0, 0.014, 1.0, 1.15);
        for (const sx of [-1, 1]) { strip2(matGlowCore, sx * 0.033, 0.022, 0.04, 0.24, 0.006); sideWings(matTrim, matGlowCore, sx * 0.032, 0.06, -0.14, 0.15, 0.88, 2, 0.007); }
        spikes(matTrim, 0, 0.07, 0.06, -0.12, 4, 0.04, 0.007);
        coreOrb(0, 0.075, 0.04, 0.018);
      },
      inferno() {
        dragonHead(matTrim, matGlowCore, 0, 0.078, 0.3, 1.0);
        dragonCoil(matTrim, 0, 0.02, 0.13, 0.33, 0.035, 2.2, 0.006, 0.3);
        for (let i = 0; i < 3; i++) fin(matTrim, (i - 1) * 0.015, 0.07, -0.1, 0.12, 0.04, 1.1, 0.007);
        for (const sx of [-1, 1]) strip2(matGlowCore, sx * 0.03, 0.02, -0.04, 0.18, 0.006);
        coreOrb(0, 0.06, 0.04, 0.016);
      },
      thunder12() {
        for (const sx of [-1, 1]) {
          zigtag(matGlowCore, sx * 0.038, 0.036, -0.1, 0.14, 0.014, 6);
          sideWings(matTrim, matGlowCore, sx * 0.038, 0.062, -0.14, 0.16, 0.9, 2, 0.008);
          TOR(0.084, 0.005, matGlowCore, sx * 0.05, -0.092, 0.065, 0, Math.PI / 2, 0, Math.PI * 2, 28);
        }
        TOR(0.036, 0.005, matGlowCore, 0, 0.018, 0.56, 0, 0, 0, 0, 24);
        coreOrb(0, 0.075, 0.03, 0.02);
      },

      /* ===== 手枪 ===== */
      shura() {
        XY([[0, 0], [0.04, 0.025], [0.14, 0.02], [0.23, -0.005], [0.26, -0.04], [0.17, -0.03], [0.08, -0.035], [0, -0.025]], 0.012, matBlade, 0, 0.02, 0.16, { ry: Math.PI / 2, rz: 0.05, bt: 0.003, bs: 0.002 });
        for (const sx of [-1, 1]) {
          strip2(matGlowCore, sx * 0.025, 0.035, 0.02, 0.16, 0.006);
          CONE(0.01, 0.07, matTrim, sx * 0.026, 0.085, -0.09, -0.5, 0, sx * -0.4, 8);
          sideWings(matTrim, matGlowCore, sx * 0.024, 0.06, -0.1, 0.11, 0.9, 2, 0.006);
        }
        coreOrb(0, 0.052, 0.02, 0.016);
      },
      tianshen() {
        for (const sx of [-1, 1]) {
          sideWings(matTrim, matGlowCore, sx * 0.024, 0.045, -0.09, 0.12, 0.9, 2, 0.006);
          strip2(matGlowCore, sx * 0.023, 0.03, 0.02, 0.14, 0.005);
        }
        TOR(0.03, 0.004, matGlowCore, 0, 0.095, -0.02, Math.PI / 2, 0, 0, 0, 22);
        coreOrb(0, 0.045, 0.02, 0.015);
      }
    };
    // ---- 战术附件组合：按枪型锚点确定性装配，打破"同模板换色" ----
    const ANCHORS = {
      m4a1: { ry: 0.096, rz: -0.01, uy: -0.036, uz: 0.30, my: 0.016, mz: 0.72, sx: 0.041, sy: 0.016, sz: 0.30 },
      ak47: { ry: 0.078, rz: -0.03, uy: -0.032, uz: 0.27, my: 0.014, mz: 0.80, sx: 0.028, sy: 0.030, sz: 0.27 },
      r1:   { ry: 0.078, rz: -0.02, uy: -0.030, uz: 0.28, my: 0.012, mz: 0.80, sx: 0.032, sy: 0.030, sz: 0.28 },
      r2:   { ry: 0.098, rz: 0.03,  uy: -0.024, uz: 0.32, my: 0.014, mz: 0.60, sx: 0.034, sy: 0.020, sz: 0.32 },
      r3:   { ry: 0.090, rz: 0.03,  uy: -0.018, uz: 0.31, my: 0.014, mz: 0.65, sx: 0.034, sy: 0.022, sz: 0.31 },
      r4:   { ry: 0.088, rz: -0.01, uy: -0.032, uz: 0.29, my: 0.018, mz: 0.70, sx: 0.045, sy: 0.018, sz: 0.29 }
    };
    const LOADOUT = {
      thunder: ['holo', 'laser', 'suppressor', 'none'],
      flame: ['iron', 'none', 'brake', 'bayonet'],
      m200: ['acog', 'bipod', 'suppressor', 'none'],
      barrett: ['acog', 'bipod', 'brake', 'none'],
      blackdragon: ['reddot', 'grip', 'suppressor', 'none'],
      blackknight: ['holo', 'grip', 'ext', 'none'],
      death: ['reddot', 'laser', 'brake', 'none'],
      rose: ['holo', 'none', 'ext', 'magpouch'],
      wusheng: ['iron', 'none', 'ext', 'bayonet'],
      prism: ['holo', 'laser', 'ext', 'none'],
      azure: ['reddot', 'grip', 'suppressor', 'none'],
      dragonblood: ['iron', 'none', 'brake', 'bayonet'],
      shadow: ['holo', 'none', 'suppressor', 'none'],
      darksoldier: ['reddot', 'laser', 'brake', 'none'],
      qilin: ['iron', 'none', 'brake', 'bayonet'],
      mech: ['acog', 'grip', 'brake', 'none'],
      blackshark: ['acog', 'grip', 'suppressor', 'none'],
      supernova: ['holo', 'bipod', 'ext', 'none'],
      apocalypse: ['reddot', 'laser', 'ext', 'none'],
      goldrose: ['reddot', 'none', 'ext', 'magpouch'],
      xuanwu: ['acog', 'bipod', 'brake', 'none'],
      white: ['holo', 'grip', 'brake', 'none'],
      zhuque: ['iron', 'none', 'brake', 'bayonet'],
      tianlong: ['acog', 'bipod', 'suppressor', 'none'],
      judge: ['holo', 'none', 'brake', 'none'],
      aurora: ['acog', 'bipod', 'brake', 'none'],
      bzhuque: ['acog', 'bipod', 'ext', 'none'],
      coil: ['holo', 'bipod', 'ext', 'none'],
      gatling: ['iron', 'bipod', 'brake', 'none'],
      inferno: ['reddot', 'grip', 'brake', 'none'],
      thunder12: ['holo', 'grip', 'suppressor', 'none']
    };
    function fitLoadout(a, optic, under, muzzleK, side) {
      if (optic === 'holo') {
        RB(0.034, 0.012, 0.056, 0.003, matBlack, 0, a.ry + 0.006, a.rz);
        RB(0.048, 0.042, 0.052, 0.006, matBlack, 0, a.ry + 0.036, a.rz);
        RB(0.034, 0.030, 0.004, 0.001, matLens, 0, a.ry + 0.036, a.rz + 0.027);
        RB(0.034, 0.030, 0.004, 0.001, matLens, 0, a.ry + 0.036, a.rz - 0.027);
        RB(0.005, 0.005, 0.004, 0.001, matGlowCore, 0, a.ry + 0.036, a.rz + 0.029);
      } else if (optic === 'reddot') {
        RB(0.030, 0.010, 0.048, 0.003, matBlack, 0, a.ry + 0.005, a.rz);
        CY(0.018, 0.018, 0.070, matBlack, 0, a.ry + 0.030, a.rz, 'z', 20);
        const lens = new T.Mesh(new T.CircleGeometry(0.015, 20), matLens);
        lens.position.set(0, a.ry + 0.030, a.rz + 0.036); G.add(lens);
        SP(0.0035, matGlowCore, 0, a.ry + 0.030, a.rz + 0.038);
      } else if (optic === 'acog') {
        scope(a.rz, a.ry + 0.048, 0.24, 0.016, 0.028);
      }
      if (under === 'grip') {
        CY(0.014, 0.013, 0.11, matDark, 0, a.uy - 0.052, a.uz, 'y', 14);
        TOR(0.015, 0.003, matBlack, 0, a.uy - 0.006, a.uz, 0, 0, 0, 0, 16);
        RB(0.034, 0.014, 0.048, 0.004, matBlack, 0, a.uy - 0.004, a.uz);
      } else if (under === 'laser') {
        RB(0.030, 0.024, 0.080, 0.005, matBlack, 0, a.uy - 0.016, a.uz);
        CY(0.007, 0.007, 0.044, matSteel, 0, a.uy - 0.016, a.uz + 0.058, 'z', 12);
        SP(0.005, matGlowCore, 0, a.uy - 0.016, a.uz + 0.082);
        RB(0.004, 0.006, 0.070, 0.002, matGlowCore, a.sx * 0.5, a.uy - 0.016, a.uz);
      } else if (under === 'gl') {
        CY(0.026, 0.026, 0.21, matDark, 0, a.uy - 0.028, a.uz + 0.05, 'z', 20);
        CY(0.029, 0.029, 0.018, matBlack, 0, a.uy - 0.028, a.uz + 0.155, 'z', 20);
        RB(0.036, 0.018, 0.05, 0.004, matBlack, 0, a.uy - 0.004, a.uz - 0.02);
      } else if (under === 'bipod') {
        bipod(a.uz + 0.14, a.uy - 0.01, 0.09, 0.18, matBlack);
      }
      if (muzzleK === 'suppressor') {
        LAT([[0, -0.09], [0.017, -0.09], [0.022, -0.08], [0.022, 0.06], [0.019, 0.075], [0.017, 0.09], [0, 0.09]], matBlack, 0, a.my, a.mz + 0.07, 22);
        for (const dz of [-0.04, 0.02]) TOR(0.0225, 0.003, matTrim, 0, a.my, a.mz + 0.07 + dz, 0, 0, 0, 0, 20);
      } else if (muzzleK === 'brake') {
        CY(0.021, 0.021, 0.09, matSteel, 0, a.my, a.mz + 0.035, 'z', 20);
        for (const dz of [0.008, 0.035, 0.062]) {
          RB(0.044, 0.006, 0.012, 0.002, matBlack, 0, a.my + 0.017, a.mz + dz);
          RB(0.044, 0.006, 0.012, 0.002, matBlack, 0, a.my - 0.017, a.mz + dz);
        }
      } else if (muzzleK === 'ext') {
        CY(0.011, 0.011, 0.14, matSteel, 0, a.my, a.mz + 0.06, 'z', 18);
        CY(0.017, 0.017, 0.045, matBlack, 0, a.my, a.mz + 0.145, 'z', 18);
      }
      if (side === 'light') {
        CY(0.012, 0.012, 0.09, matBlack, a.sx, a.sy, a.sz, 'z', 14);
        CY(0.014, 0.014, 0.012, matLens, a.sx, a.sy, a.sz + 0.052, 'z', 14);
      } else if (side === 'bayonet') {
        XY([[0, 0], [0.14, -0.01], [0.22, -0.04], [0.14, -0.022], [0, -0.018]], 0.008, matBlade, a.sx, a.sy, a.sz + 0.05, { ry: Math.PI / 2, rz: 0.06, bt: 0.002, bs: 0.001 });
      } else if (side === 'magpouch') {
        RB(0.018, 0.07, 0.10, 0.005, matOlive, a.sx, a.sy - 0.02, a.sz - 0.12);
        RB(0.020, 0.010, 0.105, 0.003, matBlack, a.sx, a.sy + 0.016, a.sz - 0.12);
      }
    }
    let anchorKey = null;
    if (w.id === 'm4a1') anchorKey = 'm4a1';
    else if (w.id === 'ak47') anchorKey = 'ak47';
    else if (cat === 'rifle') anchorKey = 'r' + (SIG_V[sig] !== undefined ? SIG_V[sig] : v);
    if (anchorKey && ANCHORS[anchorKey]) {
      let lo = LOADOUT[sig];
      if (!lo) {
        const lr = NS.lcg(NS.hash32((w.id || w.name || 'x') + '|loadout'));
        lo = [['iron', 'holo', 'reddot', 'acog'], ['none', 'grip', 'laser', 'bipod', 'gl'],
              ['none', 'suppressor', 'brake', 'ext'], ['none', 'none', 'light', 'magpouch', 'bayonet']]
             .map(arr => arr[Math.floor(lr() * arr.length)]);
      }
      fitLoadout(ANCHORS[anchorKey], lo[0], lo[1], lo[2], lo[3]);
    }
    _skinKind = 'brushed';

    if (!G.userData.decorDone && sig && DECOR[sig]) { DECOR[sig](); G.userData.decorDone = true; }

    // ---- 英雄级通用能源核心/光效 ----
    if (isHero && !G.userData.core) {
      const cz = (cat === 'pistol') ? 0.0 : 0.02, cy2 = (cat === 'pistol') ? 0.03 : 0.03;
      coreOrb(0, cy2, cz, 0.02);
    }
    // 稀有以上：机匣侧能量光带
    if (rar >= 2 && !G.userData.decorDone && cat !== 'melee' && cat !== 'grenade' && w.id !== 'awm') {
      for (const sx of [-1, 1]) {
        const st2 = new T.Mesh(boxGeo(0.004, 0.006, 0.16), matGlowCore);
        st2.position.set(sx * 0.033, 0.03, 0.02); G.add(st2);
      }
    }

    g.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; } });
    return g;
  };
})();
