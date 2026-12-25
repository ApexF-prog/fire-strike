/* ============================================================
 * 穿越火线 CROSSFIRE — three-world.js
 * 场景构建器 v2（覆盖 Models3D.buildWorld）
 *  - 连体建筑外立面：按「连续外墙面」生成檐口/勒脚/腰线/窗/门/卷帘/空调/雨落管/招牌
 *    （不再每格单独画一扇窗，彻底消除积木格子感）
 *  - 街区道路：街道铺装、路缘、爆破点 A/B 地面喷涂
 *  - 军事掩体：沙袋阵地 / 水泥防撞墩 / 拒马 / 铁丝网 / 油桶 / 岗楼探照灯 / 军用卡车
 *  - 木箱 / 集装箱：板条纹理 + 角铁 + 斜撑；集装箱带瓦楞板与箱门锁杆
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const T = window.THREE;
  const M = NS.Models3D;
  const K = M._kit;
  const CELL = K.CELL, wx = K.wx, wz = K.wz;
  const boxGeo = K.boxGeo, cylGeo = K.cylGeo, sphGeo = K.sphGeo, rboxGeo = K.rboxGeo;
  const lam = K.lam, steel = K.steel, cv = K.cv, texOf = K.texOf, noiseOn = K.noiseOn;

  /* ============================================================
   * 程序化纹理
   * ============================================================ */
  // 抹灰/砂浆墙面：分格缝 + 雨水流痕 + 掉皮露砖 + 墙脚污渍
  function plasterTex(base, dark) {
    const S = 256, c = cv(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    // 大块色差
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.05 + Math.random() * 0.07;
      g.fillStyle = Math.random() < 0.5 ? '#ffffff' : dark;
      const w = 30 + Math.random() * 90, h = 30 + Math.random() * 90;
      g.fillRect(Math.random() * S - w / 2, Math.random() * S - h / 2, w, h);
    }
    g.globalAlpha = 1;
    // 分格缝（竖向 / 横向）
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let x = 0; x < S; x += 128) { g.fillRect(x, 0, 3, S); g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 3, 0, 2, S); g.fillStyle = 'rgba(0,0,0,0.18)'; }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 126, S, 3);
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, 129, S, 2);
    // 雨水流痕
    for (let i = 0; i < 22; i++) {
      const x = Math.random() * S, y = Math.random() * S * 0.6, len = 30 + Math.random() * 120;
      const grd = g.createLinearGradient(0, y, 0, y + len);
      grd.addColorStop(0, 'rgba(0,0,0,0.16)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.fillRect(x, y, 2 + Math.random() * 4, len);
    }
    // 掉皮露底（露出深色基层/砖）
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * S, y = Math.random() * S, w = 6 + Math.random() * 16, h = 5 + Math.random() * 12;
      g.fillStyle = dark; g.globalAlpha = 0.55;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + Math.random() * 4); g.lineTo(x + w * 0.8, y + h); g.lineTo(x + Math.random() * 4, y + h * 0.9); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    // 墙脚污渍
    const gr = g.createLinearGradient(0, S * 0.74, 0, S);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.34)');
    g.fillStyle = gr; g.fillRect(0, S * 0.74, S, S * 0.26);
    noiseOn(g, S, S, 20);
    return texOf(c, 1, 1);
  }

  // 沥青/水泥路面（用于街道铺装 & 防撞墩）
  function asphaltTex(base, speck) {
    const S = 128, c = cv(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 30; i++) {
      g.globalAlpha = 0.10 + Math.random() * 0.12;
      g.fillStyle = speck[Math.floor(Math.random() * speck.length)];
      const r = 8 + Math.random() * 26;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    for (let i = 0; i < 420; i++) {
      g.globalAlpha = 0.25 + Math.random() * 0.4;
      g.fillStyle = speck[Math.floor(Math.random() * speck.length)];
      g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    g.globalAlpha = 1;
    // 裂缝
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      let x = Math.random() * S, y = Math.random() * S; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); }
      g.stroke();
    }
    noiseOn(g, S, S, 16);
    return texOf(c, 1, 1);
  }

  // 集装箱瓦楞钢板
  function corrugatedTex(hex, rust) {
    const S = 128, c = cv(S, S), g = c.getContext('2d');
    const base = new T.Color(hex);
    g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.30)');
      gr.addColorStop(0.28, 'rgba(255,255,255,0.16)');
      gr.addColorStop(0.55, 'rgba(255,255,255,0.02)');
      gr.addColorStop(1, 'rgba(0,0,0,0.34)');
      g.fillStyle = gr; g.fillRect(x, 0, 16, S);
    }
    // 锈斑
    for (let i = 0; i < 16; i++) {
      g.globalAlpha = 0.10 + Math.random() * 0.18;
      g.fillStyle = rust || '#6a3a22';
      const x = Math.random() * S, y = Math.random() * S, w = 3 + Math.random() * 10, h = 8 + Math.random() * 26;
      g.fillRect(x, y, w, h);
    }
    g.globalAlpha = 1;
    noiseOn(g, S, S, 14);
    return texOf(c, 1, 1);
  }

  // 木板条（木箱 / 门板）
  function plankTex(base, line) {
    const S = 128, c = cv(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 6; i++) {
      const y = i * 22;
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, y, S, 2);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, y + 2, S, 1);
      // 木纹
      g.strokeStyle = 'rgba(0,0,0,0.10)'; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const yy = y + 6 + k * 5 + Math.random() * 2;
        g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(40, yy + 2, 80, yy - 2, S, yy); g.stroke();
      }
      // 铁钉
      g.fillStyle = 'rgba(20,20,20,0.55)';
      g.fillRect(10, y + 9, 2, 2); g.fillRect(S - 12, y + 9, 2, 2);
    }
    noiseOn(g, S, S, 16);
    return texOf(c, 1, 1);
  }

  // 黄黑斜纹警示
  function hazardTex() {
    const S = 64, c = cv(S, 64), g = c.getContext('2d');
    g.fillStyle = '#d8b324'; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#1c1c1c';
    for (let i = -64; i < 128; i += 24) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 12, 0); g.lineTo(i + 12 + 64, 64); g.lineTo(i + 64, 64); g.closePath(); g.fill();
    }
    noiseOn(g, 64, 64, 18);
    return texOf(c, 2, 1);
  }

  // 招牌（文字 + 底色）
  function signTex(text, bg, fg, sub) {
    const W = 256, H = 80, c = cv(W, H), g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,0.22)'; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, H - 8);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 42px "Microsoft YaHei","SimHei",sans-serif';
    g.fillText(text, W / 2 + (sub ? -22 : 0), H / 2 + 2);
    if (sub) {
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = '700 18px Arial,sans-serif';
      g.fillText(sub, W - 42, H / 2 + 4);
    }
    // 做旧
    for (let i = 0; i < 16; i++) { g.fillStyle = 'rgba(0,0,0,' + (0.05 + Math.random() * 0.12) + ')'; g.fillRect(Math.random() * W, Math.random() * H, 4 + Math.random() * 30, 2 + Math.random() * 5); }
    return texOf(c, 1, 1);
  }

  // 地面喷涂：爆破点 A / B（圆环 + 粗体字）
  function siteDecalTex(letter, color) {
    const S = 256, c = cv(S, S), g = c.getContext('2d');
    g.clearRect(0, 0, S, S);
    g.strokeStyle = color; g.lineWidth = 12;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.40, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5; g.globalAlpha = 0.7;
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2); g.stroke();
    g.globalAlpha = 1;
    // 四角刻线
    g.lineWidth = 6;
    for (let a = 0; a < 4; a++) {
      const ang = a * Math.PI / 2 + Math.PI / 4;
      g.beginPath();
      g.moveTo(S / 2 + Math.cos(ang) * S * 0.33, S / 2 + Math.sin(ang) * S * 0.33);
      g.lineTo(S / 2 + Math.cos(ang) * S * 0.45, S / 2 + Math.sin(ang) * S * 0.45);
      g.stroke();
    }
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '900 132px Impact,"Arial Black",sans-serif';
    g.fillText(letter, S / 2, S / 2 - 10);
    g.font = 'bold 24px Arial,sans-serif'; g.globalAlpha = 0.85;
    g.fillText('BOMB SITE', S / 2, S / 2 + 74); g.globalAlpha = 1;
    // 做旧缺口
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 26; i++) {
      g.globalAlpha = 0.5 + Math.random() * 0.4;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, 1 + Math.random() * 5, 0, Math.PI * 2); g.fill();
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    const t = texOf(c, 1, 1); t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
    return t;
  }

  /* ============================================================
   * 调色板
   * ============================================================ */
  const PAL = {
    // 沙漠灰：冷灰混凝土楼 + 沥青街道 + 灰褐压实土地面（硬朗军事色调，告别沙漠黄）
    dust: {
      wall: ['#a79b87', '#57503f'], trim: '#8e8676', roof: '#35322c',
      wood: ['#94744a', '#523e28'], metal: '#68727c', road: ['#4e5052', ['#3e4042', '#626466', '#494b4d', '#57595b']],
      ground: ['#877f6d', ['#6f6757', '#9c927e', '#615a4c', '#938975']],
      sky: 0x1a6ad6, fog: 0x9cc0e4, container: ['#2f5d8a', '#8a3f2a', '#4a6a52', '#787d84'], sand: '#9c8d62'
    },
    // 运输船/工业区：冷钢灰
    factory: {
      wall: ['#7e858d', '#3e434a'], trim: '#5e646b', roof: '#282c31',
      wood: ['#8a7050', '#4e4230'], metal: '#55606c', road: ['#494d52', ['#3b3f44', '#5e6268', '#43474c', '#53575c']],
      ground: ['#6c7177', ['#585e65', '#868c93', '#60666d', '#7a8087']],
      sky: 0x3d6fa6, fog: 0x8f9aa6, container: ['#3a5e80', '#7a4030', '#4a5e52', '#687078'], sand: '#878269'
    },
    // 实验室：冷蓝灰
    lab: {
      wall: ['#77858f', '#38454f'], trim: '#5c6a74', roof: '#252d33',
      wood: ['#8a7050', '#4a3c2a'], metal: '#4e5c69', road: ['#4b555c', ['#3d474e', '#5f6a71', '#454f56', '#545e65']],
      ground: ['#69757a', ['#546167', '#848f93', '#5e6b71', '#758085']],
      sky: 0x2f6eaa, fog: 0x92a6b6, container: ['#2e5f78', '#3f6a5a', '#566579', '#475f66'], sand: '#80826a'
    },
    // 船坞：钢蓝
    ship: {
      wall: ['#74828f', '#36424e'], trim: '#5a6873', roof: '#262e36',
      wood: ['#92784e', '#524428'], metal: '#6a7a88', road: ['#555f68', ['#454f58', '#6a747d', '#4d5760', '#5f6972']],
      ground: ['#717d87', ['#5c6872', '#8c98a2', '#65717b', '#7e8a94']],
      sky: 0x2f74b4, fog: 0xb2a898, container: ['#2a5f8f', '#8f3f2a', '#2f6a4a', '#7e7440'], sand: '#84856f'
    },
    // 节庆小镇：黄昏暖调但压暗、去艳
    festival: {
      wall: ['#9c5a47', '#5c2c26'], trim: '#a88450', roof: '#30221e',
      wood: ['#94704a', '#5a3e26'], metal: '#9a7c46', road: ['#55504a', ['#45413c', '#655f56', '#4e4a44', '#5c564e']],
      ground: ['#7c7668', ['#665f55', '#8f887a', '#706a5f', '#837c6f']],
      sky: 0x3b6aa8, fog: 0xb9a48e, container: ['#7a2f26', '#96702e', '#5c4234', '#7c6240'], sand: '#8c7f60'
    }
  };

  /* ============================================================
   * 主构建函数
   * ============================================================ */
  M.buildWorld = function (map, mapId) {
    const size = map.length, mid = size >> 1;
    const P = PAL[mapId] || PAL.dust;
    const rnd = NS.mulberry32(NS.hash32(mapId + '_worldv2'));
    const group = new T.Group();
    const wallH = 5.6;
    const isW = (yy, xx) => yy >= 0 && yy < size && xx >= 0 && xx < size && map[yy][xx] === 1;

    /* ---------- 材质 ---------- */
    const wallMat = new T.MeshStandardMaterial({ map: plasterTex(P.wall[0], P.wall[1]), roughness: 0.94, metalness: 0.02 });
    // 同地图建筑立面分色：不同楼段使用不同抹灰色对与砖缝，消除整排同色方块
    const wallMats = [
      wallMat,
      new T.MeshStandardMaterial({ map: plasterTex(P.wall[1], P.wall[0]), roughness: 0.95, metalness: 0.02 }),
      new T.MeshStandardMaterial({ map: plasterTex(new T.Color(P.wall[0]).lerp(new T.Color(P.wall[1]), 0.42).getStyle(), P.wall[1]), roughness: 0.93, metalness: 0.02 })
    ];
    const trimC = new T.Color(P.trim);
    const corniceMat = new T.MeshStandardMaterial({ color: trimC.clone().multiplyScalar(0.78), roughness: 0.82, metalness: 0.06 });
    const plinthMat = new T.MeshStandardMaterial({ color: trimC.clone().multiplyScalar(0.5), roughness: 0.88, metalness: 0.05 });
    const roofMat = new T.MeshStandardMaterial({ color: new T.Color(P.roof), roughness: 0.96, metalness: 0.04 });
    const frameMat = new T.MeshStandardMaterial({ color: 0x26292c, roughness: 0.5, metalness: 0.65 });
    const glassMat = new T.MeshStandardMaterial({ color: 0x0b1319, roughness: 0.1, metalness: 0.92, emissive: new T.Color(P.sky).multiplyScalar(0.22), emissiveIntensity: 0.55 });
    const doorMat = new T.MeshStandardMaterial({ map: plankTex(P.wood[1], '#241a10'), roughness: 0.82, metalness: 0.04 });
    const shutterMat = new T.MeshStandardMaterial({ map: corrugatedTex(P.metal), roughness: 0.62, metalness: 0.5 });
    const metalMat = new T.MeshStandardMaterial({ map: M.metalTexture(P.metal), roughness: 0.6, metalness: 0.5 });
    const darkMetal = new T.MeshStandardMaterial({ color: 0x2f3438, roughness: 0.55, metalness: 0.6 });
    const rustMat = new T.MeshStandardMaterial({ color: 0x6e4228, roughness: 0.85, metalness: 0.25 });
    const lampMat = new T.MeshStandardMaterial({ color: 0xfff0c8, roughness: 0.4, metalness: 0.1, emissive: new T.Color(0xffd58a), emissiveIntensity: 1.2 });
    const crateMat = new T.MeshStandardMaterial({ map: plankTex(P.wood[0], P.wood[1]), roughness: 0.86, metalness: 0.04 });
    const crateDark = new T.MeshStandardMaterial({ color: new T.Color(P.wood[1]).multiplyScalar(0.75), roughness: 0.85, metalness: 0.06 });
    const hazardMat = new T.MeshStandardMaterial({ map: hazardTex(), roughness: 0.7, metalness: 0.15 });

    /* ---------- 新地图材质：高楼混凝土 / 地下通道 ---------- */
    const TALL_H = 13.2; // 高层楼高度（约 4 层）
    const tallBase = new T.Color(P.wall[0]).multiplyScalar(0.80), tallDark = new T.Color(P.wall[1]).multiplyScalar(0.72);
    const tallMats = [
      new T.MeshStandardMaterial({ map: plasterTex('#' + tallBase.clone().lerp(new T.Color(P.wall[1]), 0.15).getHexString(), '#' + tallDark.getHexString()), roughness: 0.9, metalness: 0.04 }),
      new T.MeshStandardMaterial({ map: plasterTex('#' + tallBase.clone().lerp(new T.Color(P.wall[0]), 0.35).getHexString(), '#' + new T.Color(P.wall[1]).multiplyScalar(0.62).getHexString()), roughness: 0.92, metalness: 0.03 }),
      new T.MeshStandardMaterial({ map: plasterTex('#' + new T.Color(P.wall[0]).lerp(new T.Color(P.wall[1]), 0.5).getHexString(), '#' + new T.Color(P.wall[1]).multiplyScalar(0.55).getHexString()), roughness: 0.88, metalness: 0.05 })
    ];
    const tallGlass = new T.MeshStandardMaterial({ color: 0x0d1a24, roughness: 0.12, metalness: 0.9, emissive: new T.Color(P.sky).multiplyScalar(0.26), emissiveIntensity: 0.6 });
    const tallFrame = new T.MeshStandardMaterial({ color: 0x1f2429, roughness: 0.45, metalness: 0.7 });
    const tunRoofMat = new T.MeshStandardMaterial({ color: 0x262b31, roughness: 0.92, metalness: 0.12 });
    const tunFloorMat = new T.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.8, metalness: 0.22 });
    const tunLampMat = new T.MeshStandardMaterial({ color: 0xffe6b0, roughness: 0.4, metalness: 0.05, emissive: new T.Color(0xffc66a), emissiveIntensity: 1.6 });
    const tunPipeMat = new T.MeshStandardMaterial({ color: 0x4a3a2c, roughness: 0.7, metalness: 0.45 });
    const tallWindows = [2.25, 4.5, 7.4, 10.1];

    /* ---------- 地面 + 街区道路铺装 ---------- */
    // 逻辑坐标 x∈[0,size] 线性映射到世界坐标：地图中心 = wx(size/2)
    const WC = wx(size / 2);
    const floor = new T.Mesh(new T.PlaneGeometry(size * CELL, size * CELL),
      new T.MeshStandardMaterial({ map: M.groundTexture(P.ground[0], P.ground[1]), roughness: 0.96, metalness: 0.02 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(WC, 0, WC); floor.receiveShadow = true; group.add(floor);

    {
      const meta = map.meta;
      const span = (size - 2) * CELL;
      const rects = (meta && meta.roads && meta.roads.rects) || null;
      if (rects && rects.length) {
        // 任意矩形路段铺装（支持不规则地图的斜街、曲折巷、横通道）
        const baseTex = asphaltTex(P.road[0], P.road[1]);
        baseTex.wrapS = T.RepeatWrapping; baseTex.wrapT = T.RepeatWrapping;
        const lineMat = new T.MeshBasicMaterial({ color: 0xd8d4c8, transparent: true, opacity: 0.42 });
        for (let ri = 0; ri < rects.length; ri++) {
          const r = rects[ri];
          const w = r.w * CELL, d = r.h * CELL;
          const tx = baseTex.clone(); tx.needsUpdate = true; tx.repeat.set(Math.max(1, w / 6), Math.max(1, d / 6));
          const mat = new T.MeshStandardMaterial({ map: tx, color: 0xffffff, roughness: 0.9, metalness: 0.04, transparent: true, opacity: 0.94, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false });
          const rm = new T.Mesh(new T.PlaneGeometry(w, d), mat);
          const rx = wx(r.x + r.w / 2), rz = wz(r.y + r.h / 2);
          rm.rotation.x = -Math.PI / 2; rm.position.set(rx, 0.012 + (ri % 7) * 0.0005, rz); rm.receiveShadow = true; group.add(rm);
          if (r.main && (r.w >= 8 || r.h >= 8)) {
            if (r.w >= r.h) {
              for (const s of [-1, 1]) {
                const ln = new T.Mesh(new T.PlaneGeometry(w, 0.09), lineMat);
                ln.rotation.x = -Math.PI / 2; ln.position.set(rx, 0.023, rz + s * (d / 2 - 0.13)); group.add(ln);
              }
            } else {
              for (const s of [-1, 1]) {
                const ln = new T.Mesh(new T.PlaneGeometry(0.09, d), lineMat);
                ln.rotation.x = -Math.PI / 2; ln.position.set(rx + s * (w / 2 - 0.13), 0.023, rz); group.add(ln);
              }
            }
          }
        }
      } else if (meta && meta.roads) {
        const laneTex = asphaltTex(P.road[0], P.road[1]);
        laneTex.repeat.set(1, size * CELL / 5);
        const laneMat = new T.MeshStandardMaterial({ map: laneTex, color: 0xffffff, roughness: 0.9, metalness: 0.04, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false });
        for (let k = 6; k < size - 2; k += 6) {
          const pz = wz(k + 0.5), px = wx(k + 0.5);
          const rz = new T.Mesh(new T.PlaneGeometry(span, CELL * 0.86), laneMat);
          rz.rotation.x = -Math.PI / 2; rz.position.set(WC, 0.012, pz); rz.receiveShadow = true; group.add(rz);
          const rx = new T.Mesh(new T.PlaneGeometry(CELL * 0.86, span), laneMat);
          rx.rotation.x = -Math.PI / 2; rx.position.set(px, 0.013, WC); rx.receiveShadow = true; group.add(rx);
        }
      }
    }

    /* ---------- 海水（tile 6：钢铁货轮四周海域） ---------- */
    {
      let hasWater = false;
      for (let y = 1; y < size - 1 && !hasWater; y++) for (let x = 1; x < size - 1; x++) if (map[y][x] === 6) { hasWater = true; break; }
      if (hasWater) {
        const wmat = new T.MeshStandardMaterial({ color: 0x1a4a66, roughness: 0.28, metalness: 0.42, transparent: true, opacity: 0.95, emissive: new T.Color(0x0a2233), emissiveIntensity: 0.4 });
        for (let y = 1; y < size - 1; y++) {
          let x = 1;
          while (x < size - 1) {
            if (map[y][x] !== 6) { x++; continue; }
            let x2 = x; while (x2 + 1 < size - 1 && map[y][x2 + 1] === 6) x2++;
            const L = (x2 - x + 1) * CELL;
            const wm = new T.Mesh(new T.PlaneGeometry(L, CELL), wmat);
            wm.rotation.x = -Math.PI / 2;
            wm.position.set(wx(x + 0.5) + (x2 - x) * CELL / 2, 0.05 + (y % 3) * 0.002, wz(y + 0.5));
            group.add(wm);
            x = x2 + 1;
          }
        }
        // 船舷白漆边线 + 外海深色过渡，强化“货轮”轮廓
        const hullLine = new T.MeshBasicMaterial({ color: 0xd9dde0, transparent: true, opacity: 0.5 });
        for (let y = 2; y < size - 2; y++) {
          let xl = -1, xr = -1;
          for (let x = 1; x < size - 1; x++) if (map[y][x] !== 6 && map[y][x] !== 1) { if (xl < 0) xl = x; xr = x; }
          if (xl < 0) continue;
          for (const xx of [xl, xr + 1]) {
            if (xx <= 1 || xx >= size - 1) continue;
            if (map[y][xx] !== 6) continue;
            const rail = new T.Mesh(new T.PlaneGeometry(0.22, CELL), hullLine);
            rail.rotation.x = -Math.PI / 2; rail.position.set(wx(xx + 0.5), 0.075, wz(y + 0.5)); group.add(rail);
          }
        }
      }
    }

    /* ---------- 墙体主体 + 屋顶板（tile 1 普通楼 / tile 5 高楼） ---------- */
    for (let y = 0; y < size; y++) {
      let x = 0;
      while (x < size) {
        const t = map[y][x];
        if (t !== 1 && t !== 5) { x++; continue; }
        const h = t === 5 ? TALL_H : wallH;
        let x2 = x; while (x2 + 1 < size && map[y][x2 + 1] === t) x2++;
        const L = (x2 - x + 1) * CELL;
        const cx = wx(x + 0.5) + ((x2 - x) * CELL) / 2;
        const cz0 = wz(y + 0.5);
        const segMat = t === 5
          ? tallMats[NS.hash32(mapId + '_t5' + y + '_' + x) % tallMats.length]
          : wallMats[NS.hash32(mapId + '_seg' + y + '_' + x) % wallMats.length];
        const slab = new T.Mesh(boxGeo(L, 0.14, CELL), roofMat);
        slab.position.set(cx, h + 0.04, cz0); slab.receiveShadow = true; group.add(slab);
        for (let k = x; k <= x2; k++) {
          const mesh = new T.Mesh(boxGeo(CELL, h, CELL), segMat);
          mesh.position.set(wx(k + 0.5), h / 2, cz0); mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh);
        }
        x = x2 + 1;
      }
    }

    /* ---------- 高楼窗带（只在高楼朝外的立面生成，分层玻璃 + 窗框 + 腰线） ---------- */
    {
      const solidT = (xx, yy) => yy >= 0 && yy < size && xx >= 0 && xx < size && (map[yy][xx] === 1 || map[yy][xx] === 5);
      for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) {
        if (map[y][x] !== 5) continue;
        const px = wx(x + 0.5), pz = wz(y + 0.5);
        const face = (dx, dz) => {
          if (solidT(x + dx, y + dz)) return;
          const fx = px + dx * (CELL / 2 + 0.03), fz = pz + dz * (CELL / 2 + 0.03);
          for (const wy of tallWindows) {
            const fw = boxGeo(dx ? 0.10 : 1.52, 0.86, dz ? 0.10 : 1.52);
            const fr = new T.Mesh(fw, tallFrame);
            fr.position.set(fx + dx * 0.02, wy, fz + dz * 0.02); group.add(fr);
            const gw = boxGeo(dx ? 0.14 : 1.34, 0.70, dz ? 0.14 : 1.34);
            const gl = new T.Mesh(gw, tallGlass);
            gl.position.set(fx + dx * 0.04, wy, fz + dz * 0.04); group.add(gl);
          }
          // 楼层腰线
          for (const by of [6.0, 8.8, 11.8]) {
            const band = new T.Mesh(boxGeo(dx ? 0.16 : CELL * 1.01, 0.12, dz ? 0.16 : CELL * 1.01), corniceMat);
            band.position.set(fx + dx * 0.04, by, fz + dz * 0.04); group.add(band);
          }
        };
        face(1, 0); face(-1, 0); face(0, 1); face(0, -1);
      }
    }

    /* ---------- 地下通道（tile 4）：暗色地面 + 低顶棚 + 灯带 + 管道 + 洞口门框 ---------- */
    if (map.meta && map.meta.tunnels) {
      for (const t of map.meta.tunnels) {
        const x0 = t.vertical ? t.x : t.x0, x1 = t.vertical ? t.x : t.x1;
        const y0 = t.vertical ? t.y0 : t.y, y1 = t.vertical ? t.y1 : t.y;
        const cx = (wx(x0 + 0.5) + wx(x1 + 0.5)) / 2, cz = (wz(y0 + 0.5) + wz(y1 + 0.5)) / 2;
        const Lx = (x1 - x0 + 1) * CELL, Lz = (y1 - y0 + 1) * CELL;
        const tunFloor = new T.Mesh(new T.PlaneGeometry(Lx, Lz), tunFloorMat);
        tunFloor.rotation.x = -Math.PI / 2; tunFloor.position.set(cx, 0.022, cz); tunFloor.receiveShadow = true; group.add(tunFloor);
        // 顶棚（离地约 2.8m，形成矮暗通道）
        const roof = new T.Mesh(boxGeo(Lx + 0.12, 0.24, Lz + 0.12), tunRoofMat);
        roof.position.set(cx, 2.92, cz); roof.receiveShadow = true; group.add(roof);
        const n = t.vertical ? (y1 - y0 + 1) : (x1 - x0 + 1);
        for (let i = 0; i < n; i++) {
          const lx = t.vertical ? cx : wx(x0 + i + 0.5);
          const lz = t.vertical ? wz(y0 + i + 0.5) : cz;
          // 横梁
          const beam = new T.Mesh(boxGeo(t.vertical ? CELL * 0.98 : 0.18, 0.18, t.vertical ? 0.18 : CELL * 0.98), tunRoofMat);
          beam.position.set(lx, 2.72, lz); group.add(beam);
          // 顶灯（每 2 格一盏）
          if (i % 2 === 0) {
            const lamp = new T.Mesh(boxGeo(t.vertical ? 0.36 : 0.9, 0.05, t.vertical ? 0.9 : 0.36), tunLampMat);
            lamp.position.set(lx, 2.77, lz); group.add(lamp);
          }
          // 侧壁管道（沿通道方向）
          if (i === 0) {
            const px0 = t.vertical ? cx - CELL / 2 + 0.16 : cx, pz0 = t.vertical ? cz : cz - CELL / 2 + 0.16;
            const pipe = new T.Mesh(cylGeo(0.06, 0.06, t.vertical ? Lz : Lx, 8), tunPipeMat);
            pipe.rotation.z = t.vertical ? 0 : Math.PI / 2;
            pipe.position.set(px0, 2.35, pz0); group.add(pipe);
            const pipe2 = new T.Mesh(cylGeo(0.045, 0.045, t.vertical ? Lz : Lx, 8), tunPipeMat);
            pipe2.rotation.z = t.vertical ? 0 : Math.PI / 2;
            pipe2.position.set(t.vertical ? cx + CELL / 2 - 0.16 : cx, 2.3, t.vertical ? cz : cz + CELL / 2 - 0.16); group.add(pipe2);
          }
        }
        // 洞口警示框（两端）
        const ends = t.vertical ? [[x0, y0 - 1], [x0, y1 + 1]] : [[x0 - 1, y0], [x1 + 1, y0]];
        for (const [ex, ey] of ends) {
          const frame = new T.Mesh(boxGeo(t.vertical ? CELL + 0.2 : 0.28, 0.34, t.vertical ? 0.28 : CELL + 0.2), hazardMat);
          frame.position.set(wx(ex + 0.5), 2.86, wz(ey + 0.5)); group.add(frame);
        }
      }
    }

    /* ---------- 连体建筑外立面 ---------- */
    function addMesh(parent, geo, mat, x, y, z, ry, rz) {
      const m = new T.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      m.castShadow = true; m.receiveShadow = true;
      parent.add(m); return m;
    }
    const SIGNS = [['军需仓库', '#27303a', '#e8d9a8'], ['补给站', '#3a2a20', '#f0d070'], ['军械', '#1e262e', '#d8dee4'], ['车库', '#2a3238', '#d8c890'], ['指挥所', '#2c3a2c', '#e6e0c0'], ['旅店', '#3a2020', '#f0d8a0']];

    // 窗（局部坐标，z 向外为正）
    function addWindow(g, lx, baseY, opt) {
      opt = opt || {};
      const style = opt.style || 'std';
      const w = style === 'tall' ? 0.56 : style === 'strip' ? 1.36 : (opt.w || 0.92);
      const h = style === 'tall' ? 1.32 : style === 'strip' ? 0.48 : (opt.h || 1.12);
      // 窗框四边（外凸 10cm）
      addMesh(g, boxGeo(w + 0.2, 0.1, 0.16), corniceMat, lx, baseY + h / 2 + 0.05, 0.06);
      addMesh(g, boxGeo(w + 0.2, 0.1, 0.16), corniceMat, lx, baseY - h / 2 - 0.05, 0.06);
      addMesh(g, boxGeo(0.1, h + 0.2, 0.16), corniceMat, lx - w / 2 - 0.05, baseY, 0.06);
      addMesh(g, boxGeo(0.1, h + 0.2, 0.16), corniceMat, lx + w / 2 + 0.05, baseY, 0.06);
      // 玻璃（退在框后）
      addMesh(g, boxGeo(w, h, 0.04), glassMat, lx, baseY, 0.035);
      // 窗棂：横条窗用多竖格，其余用竖 + 偏上横档
      if (style === 'strip') {
        for (let i = -2; i <= 2; i++) addMesh(g, boxGeo(0.04, h, 0.06), frameMat, lx + i * (w / 5.4), baseY, 0.07);
      } else {
        addMesh(g, boxGeo(0.05, h, 0.06), frameMat, lx, baseY, 0.07);
        addMesh(g, boxGeo(w, 0.05, 0.06), frameMat, lx, baseY + h * 0.16, 0.07);
      }
      // 窗台
      addMesh(g, boxGeo(w + 0.34, 0.09, 0.24), corniceMat, lx, baseY - h / 2 - 0.14, 0.1);
      if (opt.grille) {
        for (let i = -2; i <= 2; i++) addMesh(g, boxGeo(0.035, h * 0.96, 0.035), darkMetal, lx + i * (w / 5.4), baseY, 0.12);
        addMesh(g, boxGeo(w + 0.06, 0.04, 0.04), darkMetal, lx, baseY, 0.13);
      }
      if (opt.ac) {
        const ay = baseY - h / 2 - 0.44;
        addMesh(g, boxGeo(0.66, 0.44, 0.3), metalMat, lx + 0.18, ay, 0.2);
        addMesh(g, boxGeo(0.56, 0.05, 0.02), darkMetal, lx + 0.18, ay + 0.1, 0.36);
        addMesh(g, boxGeo(0.56, 0.05, 0.02), darkMetal, lx + 0.18, ay - 0.02, 0.36);
        addMesh(g, boxGeo(0.05, 0.05, 0.16), darkMetal, lx - 0.1, ay - 0.22, 0.1);
      }
      // 窗型结构变体：拱券 / 铁艺阳台 / 斜雨篷 / 百叶封闭
      if (style === 'arch') {
        const arch = new T.Mesh(new T.TorusGeometry(w * 0.44, 0.055, 6, 14, Math.PI), corniceMat);
        arch.position.set(lx, baseY + h / 2 + 0.14, 0.10); g.add(arch);
        addMesh(g, boxGeo(w + 0.3, 0.10, 0.2), corniceMat, lx, baseY + h / 2 + 0.16, 0.08);
      } else if (style === 'balcony') {
        addMesh(g, boxGeo(w + 0.5, 0.10, 0.48), corniceMat, lx, baseY - h / 2 - 0.20, 0.26);
        addMesh(g, boxGeo(w + 0.5, 0.05, 0.05), darkMetal, lx, baseY - h / 2 + 0.14, 0.50);
        for (let i = -3; i <= 3; i++) addMesh(g, boxGeo(0.03, 0.34, 0.03), darkMetal, lx + i * (w + 0.44) / 6.2, baseY - h / 2 - 0.01, 0.50);
      } else if (style === 'awning') {
        const aw = addMesh(g, boxGeo(w + 0.44, 0.05, 0.58), rustMat, lx, baseY + h / 2 + 0.22, 0.30);
        aw.rotation.x = 0.22;
        for (const s of [-1, 1]) addMesh(g, boxGeo(0.04, 0.24, 0.04), darkMetal, lx + s * (w / 2 + 0.16), baseY + h / 2 + 0.06, 0.12);
      } else if (style === 'shuttered') {
        for (const s of [-1, 1]) addMesh(g, boxGeo(w * 0.44, h, 0.05), shutterMat, lx + s * (w * 0.26), baseY, 0.10);
      }
    }

    function addDoor(g, lx, kind) {
      if (kind === 'shutter') {
        const w = 1.7, h = 2.25;
        addMesh(g, boxGeo(w + 0.22, h + 0.1, 0.14), corniceMat, lx, h / 2 + 0.05, 0.05);
        addMesh(g, boxGeo(w, h, 0.08), shutterMat, lx, h / 2, 0.07);
        addMesh(g, boxGeo(w, 0.14, 0.12), darkMetal, lx, h + 0.06, 0.1);
        for (let i = 0; i < 2; i++) addMesh(g, boxGeo(w * 0.94, 0.05, 0.03), darkMetal, lx, 0.45 + i * (h - 0.9), 0.12);
        // 门侧黄黑警示柱
        addMesh(g, boxGeo(0.1, h, 0.12), hazardMat, lx - w / 2 - 0.16, h / 2, 0.07);
        addMesh(g, boxGeo(0.1, h, 0.12), hazardMat, lx + w / 2 + 0.16, h / 2, 0.07);
      } else {
        const w = 0.98, h = 2.06;
        addMesh(g, boxGeo(w + 0.2, h + 0.08, 0.16), corniceMat, lx, h / 2 + 0.04, 0.05);
        addMesh(g, boxGeo(w, h, 0.07), doorMat, lx, h / 2, 0.08);
        addMesh(g, boxGeo(0.035, h, 0.03), darkMetal, lx, h / 2, 0.12);
        // 门把手 + 门楣
        addMesh(g, sphGeo(0.045, 8), lam(0xc8a850), lx + 0.16, 1.02, 0.14);
        addMesh(g, boxGeo(w + 0.44, 0.08, 0.34), corniceMat, lx, h + 0.14, 0.16);
        // 门前台阶
        addMesh(g, boxGeo(w + 0.5, 0.12, 0.44), plinthMat, lx, 0.06, 0.2);
        // 门头灯
        addMesh(g, boxGeo(0.16, 0.1, 0.16), lampMat, lx, h + 0.32, 0.2);
      }
    }

    function addAC(g, lx, y) {
      addMesh(g, boxGeo(0.7, 0.48, 0.32), metalMat, lx, y, 0.2);
      addMesh(g, boxGeo(0.58, 0.05, 0.02), darkMetal, lx, y + 0.1, 0.37);
      addMesh(g, boxGeo(0.58, 0.05, 0.02), darkMetal, lx, y - 0.02, 0.37);
      addMesh(g, boxGeo(0.58, 0.05, 0.02), darkMetal, lx, y - 0.14, 0.37);
      addMesh(g, boxGeo(0.06, 0.06, 0.24), darkMetal, lx - 0.28, y - 0.26, 0.1);
      addMesh(g, boxGeo(0.06, 0.06, 0.24), darkMetal, lx + 0.28, y - 0.26, 0.1);
    }

    function buildFacade(f) {
      const len = f.end - f.start + 1;
      const L = len * CELL;
      const g = new T.Group();
      // 每栋立面独立样式：窗型 / 色带 / 壁柱，避免整条街同款方窗复制
      const FR = NS.mulberry32(NS.hash32(mapId + '_fac' + f.axis + f.fixed + f.sign + f.start + f.end));
      const VARIANTS = [
        { win: 'std', band: null },
        { win: 'tall', band: 0x8a5a3a },
        { win: 'arch', band: 0x3c5a6a },
        { win: 'strip', band: 0x5a5e62 },
        { win: 'balcony', band: null },
        { win: 'awning', band: 0x7a4a32 }
      ];
      const varIdx = Math.floor(FR() * VARIANTS.length);
      const V = VARIANTS[varIdx];
      const styleFor = (floor) => {
        if (V.win === 'std') return ['std', 'tall', 'shuttered', 'arch'][Math.floor(FR() * 4)];
        if (V.win === 'balcony') return floor === 1 ? 'balcony' : 'std';
        if (V.win === 'awning') return floor === 0 ? 'awning' : 'std';
        return V.win;
      };
      let cx, cz, rotY;
      if (f.axis === 'x') {
        cx = wx(f.start + 0.5) + (L - CELL) / 2;
        cz = wz(f.fixed + 0.5) + f.sign * (CELL / 2);
        rotY = f.sign > 0 ? 0 : Math.PI;
      } else {
        cx = wx(f.fixed + 0.5) + f.sign * (CELL / 2);
        cz = wz(f.start + 0.5) + (L - CELL) / 2;
        rotY = f.sign > 0 ? Math.PI / 2 : -Math.PI / 2;
      }
      g.position.set(cx, 0, cz); g.rotation.y = rotY;
      // 檐口（女儿墙压顶）
      addMesh(g, boxGeo(L + 0.16, 0.24, 0.28), corniceMat, 0, wallH - 0.14, 0.08);
      addMesh(g, boxGeo(L + 0.08, 0.1, 0.18), corniceMat, 0, wallH - 0.36, 0.04);
      // 勒脚
      addMesh(g, boxGeo(L + 0.04, 0.46, 0.12), plinthMat, 0, 0.23, 0.045);
      // 层间腰线（一二层之间）+ 立面色带 / 壁柱
      addMesh(g, boxGeo(L + 0.02, 0.12, 0.1), corniceMat, 0, 2.92, 0.04);
      if (V.band) {
        const bandMat = new T.MeshStandardMaterial({ color: V.band, roughness: 0.9, metalness: 0.02 });
        addMesh(g, boxGeo(L + 0.02, 0.22, 0.06), bandMat, 0, 3.12, 0.06);
      }
      if (varIdx === 2 || varIdx === 4) {
        for (let k = 1; k < len; k++) {
          const px = -L / 2 + k * CELL;
          addMesh(g, boxGeo(0.18, wallH - 0.55, 0.14), corniceMat, px, (wallH - 0.55) / 2 + 0.24, 0.07);
        }
      }
      // 立面两端雨水管 + 管箍 + 屋顶通风帽（打破整排方窗的重复感）
      for (const s of [-1, 1]) {
        const px = s * (L / 2 - 0.14);
        addMesh(g, cylGeo(0.055, 0.055, wallH - 0.45, 8), darkMetal, px, (wallH - 0.45) / 2 + 0.22, 0.12);
        for (const y of [1.2, 3.0, 4.8]) addMesh(g, boxGeo(0.14, 0.05, 0.08), darkMetal, px, y, 0.13);
      }
      for (let k = 0; k < len; k++) {
        if (rnd() < 0.4) {
          const lx = -L / 2 + (k + 0.5) * CELL;
          addMesh(g, boxGeo(0.62, 0.42, 0.52), metalMat, lx, wallH + 0.35, -0.42);
          addMesh(g, boxGeo(0.7, 0.06, 0.6), darkMetal, lx, wallH + 0.58, -0.42);
        }
      }

      // 每格一个开间：门 / 窗 / 空调 / 空白 随机分布
      const doorSlot = (len >= 2 && rnd() < 0.62) || (len === 1 && rnd() < 0.3) ? Math.floor(rnd() * len) : -1;
      const doorKind = rnd() < 0.42 ? 'shutter' : 'plank';
      const grilleAll = rnd() < 0.28;
      let winCount = 0;
      for (let k = 0; k < len; k++) {
        const lx = -L / 2 + (k + 0.5) * CELL;
        if (k === doorSlot) {
          addDoor(g, lx, doorKind);
          // 门头招牌
          if (rnd() < 0.8) {
            const s = SIGNS[Math.floor(rnd() * SIGNS.length)];
            const st = signTex(s[0], s[1], s[2], len >= 3 ? 'CF' : null);
            const signMat = new T.MeshStandardMaterial({ map: st, roughness: 0.6, metalness: 0.1 });
            addMesh(g, boxGeo(1.24, 0.4, 0.06), darkMetal, lx, 2.62, 0.1);
            const sp = new T.Mesh(new T.PlaneGeometry(1.18, 0.34), signMat);
            sp.position.set(lx, 2.62, 0.135); g.add(sp);
          }
          continue;
        }
        const r = rnd();
        if (r < 0.1) { addAC(g, lx, 2.1 + (rnd() - 0.5) * 0.2); continue; }
        if (len === 1 && r < 0.42) continue; // 单开间偶尔整面实墙
        // 一层窗
        addWindow(g, lx, 1.98, { style: styleFor(0), grille: grilleAll || rnd() < 0.3, ac: rnd() < 0.22 });
        winCount++;
      }
      // 二层窗（整排，少量换空调机位/封板）
      if (wallH >= 5.2) {
        for (let k = 0; k < len; k++) {
          const lx = -L / 2 + (k + 0.5) * CELL;
          const r2 = rnd();
          if (r2 < 0.1) { addAC(g, lx, 4.3); continue; }
          if (r2 < 0.17) continue;
          addWindow(g, lx, 4.22, { style: styleFor(1), grille: rnd() < 0.22, ac: rnd() < 0.1 });
        }
      }
      // 实墙配饰：落水管 / 电箱 / 海报
      if (len >= 2 && rnd() < 0.6) {
        const px = (rnd() < 0.5 ? -1 : 1) * (L / 2 - 0.2);
        addMesh(g, cylGeo(0.055, 0.055, wallH - 0.3, 8), darkMetal, px, wallH / 2 - 0.05, 0.13);
        addMesh(g, boxGeo(0.17, 0.06, 0.14), darkMetal, px, 1.2, 0.1);
        addMesh(g, boxGeo(0.17, 0.06, 0.14), darkMetal, px, 2.3, 0.1);
      }
      if (winCount === 0 && rnd() < 0.7) {
        addMesh(g, boxGeo(0.44, 0.6, 0.18), metalMat, 0.2, 1.85, 0.1);
        addMesh(g, boxGeo(0.36, 0.05, 0.02), darkMetal, 0.2, 1.95, 0.2);
      }
      group.add(g);
    }

    // 收集外墙面
    const facades = [];
    for (let y = 0; y < size; y++) {
      for (const sign of [-1, 1]) {
        let x = 0;
        while (x < size) {
          if (isW(y, x) && !isW(y + sign, x)) {
            let x2 = x;
            while (x2 + 1 < size && isW(y, x2 + 1) && !isW(y + sign, x2 + 1)) x2++;
            if (x > 0 && x2 < size - 1) facades.push({ axis: 'x', fixed: y, sign: sign, start: x, end: x2 });
            x = x2 + 1;
          } else x++;
        }
      }
    }
    for (let x = 0; x < size; x++) {
      for (const sign of [-1, 1]) {
        let y = 0;
        while (y < size) {
          if (isW(y, x) && !isW(y, x + sign)) {
            let y2 = y;
            while (y2 + 1 < size && isW(y2 + 1, x) && !isW(y2 + 1, x + sign)) y2++;
            if (y > 0 && y2 < size - 1) facades.push({ axis: 'z', fixed: x, sign: sign, start: y, end: y2 });
            y = y2 + 1;
          } else y++;
        }
      }
    }
    for (const f of facades) buildFacade(f);

    /* ---------- 屋顶设施（水箱 / 天线 / 空调机组 / 楼梯间） ---------- */
    {
      const lnd = NS.mulberry32(NS.hash32(mapId + '_roof'));
      const tankMat = new T.MeshStandardMaterial({ color: 0x6d5a3e, roughness: 0.7, metalness: 0.3 });
      let count = 0;
      for (let y = 3; y < size - 3 && count < 12; y += 2) {
        for (let x = 3; x < size - 3 && count < 12; x += 3) {
          if (!isW(y, x)) continue;
          // 只在建筑内部格（四邻都是墙）放，避免悬空
          if (!(isW(y - 1, x) && isW(y + 1, x) && isW(y, x - 1) && isW(y, x + 1))) continue;
          if (lnd() > 0.45) continue;
          count++;
          const px = wx(x + 0.5), pz = wz(y + 0.5), top = wallH + 0.11;
          const eq = lnd();
          if (eq < 0.3) {
            // 楼梯间小房
            const hut = new T.Mesh(boxGeo(1.5, 1.5, 1.5), wallMat);
            hut.position.set(px, top + 0.75, pz); hut.castShadow = true; hut.receiveShadow = true; group.add(hut);
            const hroof = new T.Mesh(boxGeo(1.72, 0.14, 1.72), corniceMat);
            hroof.position.set(px, top + 1.57, pz); hroof.castShadow = true; group.add(hroof);
            const dk = new T.Mesh(boxGeo(0.7, 1.1, 0.06), doorMat);
            dk.position.set(px, top + 0.55, pz + 0.78); group.add(dk);
          } else if (eq < 0.55) {
            // 水箱 + 支架
            const tank = new T.Mesh(cylGeo(0.46, 0.46, 0.8, 12), tankMat);
            tank.position.set(px, top + 0.75, pz); tank.castShadow = true; group.add(tank);
            const lid = new T.Mesh(cylGeo(0.49, 0.49, 0.08, 12), rustMat);
            lid.position.set(px, top + 1.18, pz); group.add(lid);
            for (let a = 0; a < 4; a++) {
              const leg = new T.Mesh(boxGeo(0.07, 0.38, 0.07), darkMetal);
              leg.position.set(px + (a % 2 ? 0.32 : -0.32), top + 0.19, pz + (a < 2 ? 0.32 : -0.32)); group.add(leg);
            }
          } else if (eq < 0.78) {
            // 天线桅杆
            const mast = new T.Mesh(cylGeo(0.035, 0.05, 2.0, 8), darkMetal);
            mast.position.set(px, top + 1.0, pz); mast.castShadow = true; group.add(mast);
            for (let a = 0; a < 3; a++) {
              const arm = new T.Mesh(boxGeo(0.56, 0.03, 0.03), darkMetal);
              arm.position.set(px, top + 1.3 + a * 0.24, pz); arm.rotation.y = a * 1.1; group.add(arm);
            }
          } else {
            // 空调外机组
            const ac = new T.Mesh(boxGeo(1.0, 0.6, 0.8), metalMat);
            ac.position.set(px, top + 0.3, pz); ac.castShadow = true; group.add(ac);
            const fan = new T.Mesh(cylGeo(0.26, 0.26, 0.06, 12), darkMetal);
            fan.position.set(px, top + 0.63, pz); group.add(fan);
          }
        }
      }
    }

    /* ---------- 木箱 / 集装箱 ---------- */
    const crateOlive = crateMat.clone(); crateOlive.color = new T.Color(0x8fa07a);
    const crateSand = crateMat.clone(); crateSand.color = new T.Color(0xcbb58a);
    function buildCrate(px, pz, hasLid) {
      const g = new T.Group();
      const W = 1.74, H = 0.98;
      const vr = NS.hash32(mapId + '_crate' + px + '_' + pz);
      const cMat = [crateMat, crateOlive, crateSand][vr % 3];
      // 主箱体
      addMesh(g, boxGeo(W, H, W), cMat, 0, H / 2, 0);
      // 四角立柱 + 上下横档（角铁）
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addMesh(g, boxGeo(0.11, H + 0.02, 0.11), crateDark, sx * (W / 2 - 0.04), H / 2, sz * (W / 2 - 0.04));
        addMesh(g, boxGeo(0.13, 0.06, 0.13), darkMetal, sx * (W / 2 - 0.04), H - 0.02, sz * (W / 2 - 0.04));
      }
      for (const s of [-1, 1]) {
        addMesh(g, boxGeo(W + 0.04, 0.1, 0.08), crateDark, 0, H - 0.06, s * (W / 2 - 0.01));
        addMesh(g, boxGeo(W + 0.04, 0.1, 0.08), crateDark, 0, 0.06, s * (W / 2 - 0.01));
        addMesh(g, boxGeo(0.08, 0.1, W + 0.04), crateDark, s * (W / 2 - 0.01), H - 0.06, 0);
        addMesh(g, boxGeo(0.08, 0.1, W + 0.04), crateDark, s * (W / 2 - 0.01), 0.06, 0);
      }
      // 斜撑（前后两面）
      const diag = Math.hypot(W - 0.2, H - 0.3);
      const ang = Math.atan2(H - 0.3, W - 0.2);
      for (const s of [-1, 1]) {
        if (vr % 3 === 2 && s > 0) continue;
        const b = addMesh(g, boxGeo(diag, 0.13, 0.05), crateDark, 0, H / 2, s * (W / 2 + 0.012));
        b.rotation.z = s * ang * (vr % 2 ? 1 : -1);
      }
      // 箱面印记（军绿喷涂条）+ 铆钉（对标 CF 补给木箱细节）
      const stencil = new T.Mesh(boxGeo(0.62, 0.2, 0.02), new T.MeshStandardMaterial({ color: 0x3b4a33, roughness: 0.9 }));
      stencil.position.set(-0.32, H * 0.6, W / 2 + 0.02); g.add(stencil);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const rivet = new T.Mesh(sphGeo(0.028, 6), darkMetal);
        rivet.position.set(sx * (W / 2 - 0.04), H * 0.6, sz * (W / 2 + 0.032)); g.add(rivet);
      }
      if (hasLid) {
        const top = new T.Group();
        const tw = 0.86;
        const tb = new T.Mesh(boxGeo(tw, tw * 0.9, tw), cMat); tb.position.set(0, tw * 0.45, 0); tb.castShadow = true; top.add(tb);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
          const post = new T.Mesh(boxGeo(0.07, tw * 0.92, 0.07), crateDark);
          post.position.set(sx * tw / 2, tw * 0.45, sz * tw / 2); top.add(post);
        }
        top.position.set(0.12, H, -0.1); top.rotation.y = 0.42; g.add(top);
      }
      g.position.set(px, 0, pz);
      return g;
    }
    const contMats = P.container.map(hex => new T.MeshStandardMaterial({ map: corrugatedTex(hex), roughness: 0.58, metalness: 0.55 }));
    function buildContainer(px, pz, rot) {
      const g = new T.Group();
      const W = 1.94, H = 1.66;
      addMesh(g, boxGeo(W, H, W), contMats[Math.floor(rnd() * contMats.length)], 0, H / 2, 0);
      // 顶梁/底梁
      for (const s of [-1, 1]) {
        addMesh(g, boxGeo(W + 0.03, 0.1, 0.08), darkMetal, 0, H - 0.04, s * (W / 2 - 0.01));
        addMesh(g, boxGeo(W + 0.03, 0.1, 0.08), darkMetal, 0, 0.05, s * (W / 2 - 0.01));
        addMesh(g, boxGeo(0.08, 0.1, W + 0.03), darkMetal, s * (W / 2 - 0.01), H - 0.04, 0);
        addMesh(g, boxGeo(0.08, 0.1, W + 0.03), darkMetal, s * (W / 2 - 0.01), 0.05, 0);
      }
      // 角件
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        addMesh(g, boxGeo(0.14, 0.14, 0.14), darkMetal, sx * (W / 2 - 0.06), H - 0.08, sz * (W / 2 - 0.06));
        addMesh(g, boxGeo(0.14, 0.14, 0.14), darkMetal, sx * (W / 2 - 0.06), 0.08, sz * (W / 2 - 0.06));
      }
      // 箱门锁杆（一面）
      for (const dx of [-0.42, 0.42]) {
        addMesh(g, cylGeo(0.03, 0.03, H - 0.3, 8), darkMetal, dx, H / 2, W / 2 + 0.03);
        addMesh(g, boxGeo(0.3, 0.05, 0.05), darkMetal, dx + 0.14, H * 0.52, W / 2 + 0.05);
      }
      // 门缝
      addMesh(g, boxGeo(0.035, H - 0.2, 0.02), lam(0x101214), 0, H / 2, W / 2 + 0.012);
      g.position.set(px, 0, pz); g.rotation.y = rot;
      return g;
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const t = map[y][x];
        if (t === 2) group.add(buildCrate(wx(x + 0.5), wz(y + 0.5), rnd() < 0.4));
        else if (t === 3) group.add(buildContainer(wx(x + 0.5), wz(y + 0.5), Math.round(rnd() * 3) * Math.PI / 2));
      }
    }

    /* ---------- 军事掩体与道具（与逻辑层 genProps 同源） ---------- */
    const propList = (NS.genProps ? NS.genProps(map, mapId) : []);
    const sandMat = new T.MeshStandardMaterial({ map: asphaltTex(P.sand, ['#8a7a4e', '#b0a06c', '#7a6c42']), roughness: 1.0, metalness: 0.0 });
    const sandMat2 = new T.MeshStandardMaterial({ color: new T.Color(P.sand).multiplyScalar(0.84), roughness: 1.0 });
    const concreteMat = new T.MeshStandardMaterial({ map: asphaltTex('#9a968c', ['#847f75', '#aeaaa0', '#767168']), roughness: 0.95, metalness: 0.02 });
    const wireMat = new T.MeshStandardMaterial({ color: 0x3a3d40, roughness: 0.45, metalness: 0.8 });

    function mkSandbagWall() {
      const g = new T.Group();
      const L = 2.2, layers = 4;
      for (let l = 0; l < layers; l++) {
        const y = 0.14 + l * 0.27;
        const cnt = l % 2 === 0 ? 4 : 3;
        for (let k = 0; k < cnt; k++) {
          const bx = (k - (cnt - 1) / 2) * (L / 4) + (l % 2 ? 0.06 : 0);
          const bag = new T.Mesh(rboxGeo(L / 4 + 0.14, 0.3, 0.56, 0.13, 3), (k + l) % 2 ? sandMat : sandMat2);
          bag.position.set(bx, y, (l % 2 ? 0.03 : -0.03) + (k % 2 ? 0.02 : -0.02));
          bag.rotation.y = (k - 1.5) * 0.05 + (l % 2 ? 0.04 : -0.04); bag.castShadow = true; bag.receiveShadow = true;
          g.add(bag);
        }
      }
      // 两端的沙袋垛
      for (const s of [-1, 1]) {
        const bag = new T.Mesh(rboxGeo(0.5, 0.3, 0.9, 0.12, 3), sandMat2);
        bag.position.set(s * (L / 2 + 0.05), 0.16, 0); bag.rotation.y = s * 0.4; bag.castShadow = true; g.add(bag);
        const bag2 = bag.clone(); bag2.position.y = 0.46; bag2.rotation.y = s * 0.3; g.add(bag2);
      }
      return g;
    }
    function mkBarrier() {
      const g = new T.Group();
      // 新泽西防撞墩：下宽上窄
      const base = new T.Mesh(boxGeo(2.3, 0.42, 0.62), concreteMat); base.position.y = 0.21; base.castShadow = true; base.receiveShadow = true; g.add(base);
      const mid2 = new T.Mesh(boxGeo(2.3, 0.45, 0.36), concreteMat); mid2.position.y = 0.64; mid2.castShadow = true; g.add(mid2);
      const top = new T.Mesh(boxGeo(2.3, 0.26, 0.22), concreteMat); top.position.y = 0.99; top.castShadow = true; g.add(top);
      // 顶部黄黑警示条 + 反光片
      const stripe = new T.Mesh(boxGeo(2.32, 0.2, 0.05), hazardMat); stripe.position.set(0, 0.98, 0.12); g.add(stripe);
      const stripe2 = stripe.clone(); stripe2.position.z = -0.12; g.add(stripe2);
      // 吊环
      for (const s of [-0.7, 0.7]) { const ring = new T.Mesh(new T.TorusGeometry(0.07, 0.02, 6, 10), wireMat); ring.position.set(s, 1.14, 0); g.add(ring); }
      return g;
    }
    function mkDrums() {
      const g = new T.Group();
      const cols = [0x7a3a2a, 0x2a4a6e, 0x3a5a34, 0x6e5a2a, 0x8a6a24];
      const spots = [[0, 0], [0.62, 0.1], [0.26, 0.6]];
      for (let i = 0; i < 3; i++) {
        const d = new T.Group();
        const mat = new T.MeshStandardMaterial({ color: cols[Math.floor(rnd() * cols.length)], roughness: 0.62, metalness: 0.55 });
        const body = new T.Mesh(cylGeo(0.3, 0.3, 0.92, 16), mat); body.position.y = 0.46; body.castShadow = true; body.receiveShadow = true; d.add(body);
        for (const ry of [0.26, 0.68]) { const rib = new T.Mesh(cylGeo(0.32, 0.32, 0.05, 16), darkMetal); rib.position.y = ry; d.add(rib); }
        // 黄黑危险警示环（油桶辨识度）
        const band = new T.Mesh(cylGeo(0.308, 0.308, 0.11, 16), hazardMat); band.position.y = 0.47; d.add(band);
        const lid = new T.Mesh(cylGeo(0.305, 0.305, 0.04, 16), darkMetal); lid.position.y = 0.93; d.add(lid);
        const cap = new T.Mesh(cylGeo(0.07, 0.07, 0.04, 8), lam(0x1a1c20)); cap.position.set(0.14, 0.96, 0.08); d.add(cap);
        d.position.set(spots[i][0] - 0.25, 0, spots[i][1] - 0.25);
        if (i === 2) { d.rotation.z = Math.PI / 2; d.position.y = 0.3; }
        g.add(d);
      }
      return g;
    }
    function mkHedgehog() {
      const g = new T.Group();
      // 反坦克拒马：三根槽钢交叉焊接
      const beamMat = rustMat;
      for (let i = 0; i < 3; i++) {
        const beam = new T.Mesh(boxGeo(0.14, 1.5, 0.14), beamMat);
        beam.rotation.set(i === 0 ? 0.62 : (i === 1 ? -0.62 : 0), i * 1.1, i === 2 ? 0.6 : 0.2);
        beam.position.y = 0.62; beam.castShadow = true; g.add(beam);
      }
      addMesh(g, boxGeo(0.3, 0.1, 0.3), darkMetal, 0, 0.85, 0);
      return g;
    }
    function mkWire() {
      const g = new T.Group();
      const L = 2.5, H = 1.15;
      for (const s of [-1, 0, 1]) {
        const post = new T.Mesh(boxGeo(0.07, H, 0.07), darkMetal); post.position.set(s * L / 2, H / 2, 0); post.castShadow = true; g.add(post);
        // 斜撑
        const brace = new T.Mesh(boxGeo(0.05, 0.8, 0.05), darkMetal); brace.position.set(s * L / 2, H * 0.55, 0.28); brace.rotation.x = -0.6; g.add(brace);
      }
      // 三道蛇腹形铁丝网（用细圆环串模拟）
      for (let r = 0; r < 3; r++) {
        const y = 0.42 + r * 0.3, rr = 0.24 + (r === 2 ? 0.04 : 0);
        const seg = 12;
        for (let i = 0; i < seg; i++) {
          const ring = new T.Mesh(new T.TorusGeometry(rr, 0.012, 4, 8), wireMat);
          ring.position.set(-L / 2 + (i + 0.5) * (L / seg), y, 0);
          ring.rotation.y = i * 0.5;
          g.add(ring);
        }
        const line = new T.Mesh(cylGeo(0.012, 0.012, L, 5), wireMat);
        line.rotation.z = Math.PI / 2; line.position.set(0, y + rr * 0.85, 0); g.add(line);
      }
      return g;
    }
    function mkWatchtower() {
      const g = new T.Group();
      const W = 1.5, legH = 4.4;
      const legMat = darkMetal;
      // 4 条支腿 + 交叉拉杆
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = new T.Mesh(boxGeo(0.12, legH, 0.12), legMat);
        leg.position.set(sx * W / 2, legH / 2, sz * W / 2); leg.castShadow = true; g.add(leg);
      }
      for (let lv = 0; lv < 4; lv++) {
        const y = 0.7 + lv * 0.98, s = W / 2;
        for (const [ax, az] of [[1, 0], [0, 1]]) {
          const a = new T.Mesh(boxGeo(ax ? 0.05 : W, 0.05, az ? 0.05 : W), legMat);
          a.position.set(0, y, 0); g.add(a);
          // 斜拉
          const d1 = new T.Mesh(boxGeo(ax ? 0.045 : Math.hypot(W, 0.95), 0.045, az ? 0.045 : Math.hypot(W, 0.95)), legMat);
          d1.position.set(ax ? 0 : 0, y + 0.45, az ? s : 0);
          if (ax) { d1.position.set(0, y + 0.45, s); d1.rotation.z = 0.55; } else { d1.position.set(s, y + 0.45, 0); d1.rotation.x = 0.55; }
          g.add(d1);
          const d2 = d1.clone(); if (ax) { d2.position.z = -s; d2.rotation.z = -0.55; } else { d2.position.x = -s; d2.rotation.x = -0.55; } g.add(d2);
        }
      }
      // 平台
      const deck = new T.Mesh(boxGeo(W + 0.5, 0.14, W + 0.5), metalMat); deck.position.y = legH + 0.07; deck.castShadow = true; deck.receiveShadow = true; g.add(deck);
      // 围栏（四面半高钢板）
      for (const [ox, oz, w, d] of [[0, (W + 0.5) / 2, W + 0.5, 0.07], [0, -(W + 0.5) / 2, W + 0.5, 0.07], [(W + 0.5) / 2, 0, 0.07, W + 0.5], [-(W + 0.5) / 2, 0, 0.07, W + 0.5]]) {
        const rail = new T.Mesh(boxGeo(w, 0.85, d), metalMat); rail.position.set(ox, legH + 0.56, oz); rail.castShadow = true; g.add(rail);
        const topRail = new T.Mesh(boxGeo(w, 0.07, d), darkMetal); topRail.position.set(ox, legH + 1.0, oz); g.add(topRail);
      }
      // 顶棚 + 4 柱
      const roofY = legH + 2.25;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const p = new T.Mesh(boxGeo(0.08, 1.25, 0.08), darkMetal); p.position.set(sx * (W / 2), legH + 1.62, sz * (W / 2)); g.add(p);
      }
      const roof = new T.Mesh(boxGeo(W + 0.8, 0.12, W + 0.8), metalMat); roof.position.y = roofY; roof.castShadow = true; g.add(roof);
      const roof2 = new T.Mesh(boxGeo(W + 0.5, 0.1, W + 0.5), darkMetal); roof2.position.y = roofY + 0.1; g.add(roof2);
      // 探照灯 + 光锥
      const lamp = new T.Mesh(cylGeo(0.2, 0.24, 0.3, 12), darkMetal); lamp.rotation.x = Math.PI / 2; lamp.position.set(0, legH + 1.55, W / 2 - 0.1); g.add(lamp);
      const lens = new T.Mesh(cylGeo(0.2, 0.2, 0.04, 12), new T.MeshStandardMaterial({ color: 0xfff4d0, emissive: new T.Color(0xffe0a0), emissiveIntensity: 1.6, roughness: 0.3 }));
      lens.rotation.x = Math.PI / 2; lens.position.set(0, legH + 1.55, W / 2 + 0.06); g.add(lens);
      const cone = new T.Mesh(new T.ConeGeometry(1.5, 5.5, 20, 1, true),
        new T.MeshBasicMaterial({ color: 0xffe8b0, transparent: true, opacity: 0.04, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
      cone.rotation.x = Math.PI / 2 - 0.5; cone.position.set(0, legH + 0.2, W / 2 + 2.6); g.add(cone);
      // 梯子
      for (const sx of [-0.22, 0.22]) {
        const rail = new T.Mesh(boxGeo(0.05, legH + 0.2, 0.05), darkMetal); rail.position.set(sx, (legH + 0.2) / 2, -W / 2 - 0.12); g.add(rail);
      }
      for (let i = 0; i < 13; i++) {
        const rung = new T.Mesh(boxGeo(0.44, 0.04, 0.04), darkMetal); rung.position.set(0, 0.35 + i * 0.34, -W / 2 - 0.12); g.add(rung);
      }
      return g;
    }
    function mkTruck() {
      const g = new T.Group();
      const army = new T.MeshStandardMaterial({ color: 0x4a5536, roughness: 0.72, metalness: 0.25 });
      const armyDark = new T.MeshStandardMaterial({ color: 0x323a25, roughness: 0.7, metalness: 0.3 });
      const canvas = new T.MeshStandardMaterial({ color: 0x6b6a48, roughness: 0.95, metalness: 0.0 });
      const tire = new T.MeshStandardMaterial({ color: 0x15171a, roughness: 0.95, metalness: 0.0 });
      const glass = new T.MeshStandardMaterial({ color: 0x0e161c, roughness: 0.12, metalness: 0.9, emissive: new T.Color(0x6a90b0), emissiveIntensity: 0.25 });
      // 车头（驾驶室）
      addMesh(g, rboxGeo(1.9, 1.25, 1.12, 0.08, 3), army, 2.05, 1.28, 0);
      addMesh(g, rboxGeo(1.86, 0.5, 1.08, 0.06, 3), armyDark, 2.05, 0.52, 0);
      // 引擎盖略低
      addMesh(g, rboxGeo(0.72, 0.62, 1.12, 0.08, 3), armyDark, 2.78, 0.92, 0);
      // 挡风玻璃
      addMesh(g, boxGeo(0.05, 0.5, 0.92), glass, 2.99, 1.5, 0).rotation.z = -0.14;
      // 侧窗
      for (const s of [-1, 1]) addMesh(g, boxGeo(0.62, 0.46, 0.04), glass, 2.0, 1.52, s * 0.57);
      // 保险杠 + 大灯 + 进气格栅
      addMesh(g, boxGeo(0.14, 0.28, 1.9), darkMetal, 3.14, 0.62, 0);
      for (const s of [-0.66, 0.66]) {
        addMesh(g, cylGeo(0.15, 0.15, 0.08, 12), new T.MeshStandardMaterial({ color: 0xfff2cc, emissive: new T.Color(0xffe2a0), emissiveIntensity: 0.9, roughness: 0.3 }), 3.13, 0.95, s).rotation.z = Math.PI / 2;
      }
      addMesh(g, boxGeo(0.06, 0.42, 0.9), darkMetal, 3.15, 0.98, 0);
      // 货厢地板 + 栏板
      addMesh(g, boxGeo(3.2, 0.18, 2.0), armyDark, -0.25, 0.92, 0);
      for (const s of [-1, 1]) {
        addMesh(g, boxGeo(3.2, 0.5, 0.08), army, -0.25, 1.28, s * 0.98);
        addMesh(g, boxGeo(0.08, 0.5, 1.96), army, -1.86, 1.28, 0);
      }
      // 帆布篷（半圆拱：半圆柱壳横放）
      const canopy = new T.Mesh(new T.CylinderGeometry(1.02, 1.02, 3.1, 14, 1, true, 0, Math.PI), canvas);
      canopy.rotation.set(0, 0, Math.PI / 2); canopy.position.set(-0.25, 1.5, 0); canopy.castShadow = true; g.add(canopy);
      // 帆布骨架
      for (let i = 0; i < 5; i++) addMesh(g, new T.TorusGeometry(1.03, 0.03, 6, 14, Math.PI), darkMetal, -1.75 + i * 0.76, 1.5, 0).rotation.y = Math.PI / 2;
      // 车轮（6 轮：前 1 对，后 2 对）
      const wheels = [[2.05, 0.62], [-0.75, 0.62], [-1.65, 0.62]];
      for (const [wx2, wz2] of wheels) {
        for (const s of [-1, 1]) {
          const w = new T.Mesh(cylGeo(0.56, 0.56, 0.36, 16), tire); w.rotation.x = Math.PI / 2; w.position.set(wx2, 0.56, s * (wz2 + 0.2)); w.castShadow = true; g.add(w);
          const hub = new T.Mesh(cylGeo(0.26, 0.26, 0.38, 12), armyDark); hub.rotation.x = Math.PI / 2; hub.position.set(wx2, 0.56, s * (wz2 + 0.21)); g.add(hub);
        }
      }
      // 备胎
      const spare = new T.Mesh(cylGeo(0.5, 0.5, 0.28, 14), tire); spare.rotation.x = Math.PI / 2; spare.position.set(2.0, 1.35, -1.12); g.add(spare);
      return g;
    }

    // 共享光晕贴图（路灯 / 火光 / 灯头）
    const glowTexW = (function () {
      const gc = cv(64, 64), gg = gc.getContext('2d');
      const gr = gg.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,224,160,0.85)');
      gr.addColorStop(0.6, 'rgba(255,150,60,0.32)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
      gg.fillStyle = gr; gg.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(gc);
    })();
    function mkGlow(col, s, op) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: glowTexW, color: col, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending }));
      sp.scale.set(s, s, 1); return sp;
    }

    // 燃烧桶：铁桶 + 炭火 + 双层火焰 + 光晕
    function mkFireBarrel() {
      const g = new T.Group();
      const drum = new T.Mesh(cylGeo(0.29, 0.29, 0.86, 14), rustMat); drum.position.y = 0.43; drum.castShadow = true; g.add(drum);
      for (const y of [0.2, 0.62]) { const ring = new T.Mesh(cylGeo(0.305, 0.305, 0.05, 14), darkMetal); ring.position.y = y; g.add(ring); }
      for (let i = 0; i < 6; i++) {
        const hole = new T.Mesh(new T.CircleGeometry(0.035, 6), new T.MeshBasicMaterial({ color: 0xff7a20 }));
        const a = i / 6 * Math.PI * 2;
        hole.position.set(Math.cos(a) * 0.294, 0.46 + (i % 2) * 0.14, Math.sin(a) * 0.294);
        hole.lookAt(Math.cos(a) * 2, hole.position.y, Math.sin(a) * 2); g.add(hole);
      }
      const ember = new T.Mesh(new T.CircleGeometry(0.255, 12), new T.MeshBasicMaterial({ color: 0xff6a1a })); ember.rotation.x = -Math.PI / 2; ember.position.y = 0.87; g.add(ember);
      const flMat = new T.MeshBasicMaterial({ color: 0xff8a26, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
      const f1 = new T.Mesh(new T.ConeGeometry(0.2, 0.66, 8, 1, true), flMat); f1.position.y = 1.18; g.add(f1);
      const f2 = new T.Mesh(new T.ConeGeometry(0.11, 0.44, 8, 1, true), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide })); f2.position.y = 1.12; g.add(f2);
      const gl = mkGlow(0xff7a28, 2.8, 0.62); gl.position.y = 1.2; g.add(gl);
      return g;
    }

    const propMakers = { sandbag: mkSandbagWall, barrier: mkBarrier, drums: mkDrums, hedgehog: mkHedgehog, wire: mkWire, watchtower: mkWatchtower, truck: mkTruck, firebarrel: mkFireBarrel };
    for (const p of propList) {
      const mk = propMakers[p.kind];
      if (!mk) continue;
      const o = mk();
      // 逻辑层坐标 → 世界坐标
      o.position.set(wx(p.x), 0, wz(p.y));
      o.rotation.y = p.kind === 'truck' ? -p.rot : (-p.rot + Math.PI / 2);
      if (p.kind !== 'watchtower' && p.kind !== 'truck' && p.s) o.scale.setScalar(p.s);
      group.add(o);
    }

    /* ---------- 街景氛围：路灯（灯头光晕 + 体积光锥）、楼体条幅、路口斑马线 ---------- */
    {
      // ---- 路灯：沿街沿布置，灯臂伸向车道 ----
      const poleMat = new T.MeshStandardMaterial({ color: 0x2e3338, roughness: 0.52, metalness: 0.62 });
      const lampHeadMat = new T.MeshStandardMaterial({ color: 0xfff2d0, emissive: new T.Color(0xffcf80), emissiveIntensity: 2.2, roughness: 0.35, metalness: 0.1 });
      const coneMat = new T.MeshBasicMaterial({ color: 0xffc97a, transparent: true, opacity: 0.06, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
      const lampPts = [];
      for (const k of [6, 12, 18, 24]) {
        for (const [lx, ly, dx, dz] of [[k + 0, 2, -0.86, 0], [2, k + 0, 0, -0.86], [k + 0, size - 3, -0.86, 0], [size - 3, k + 0, 0, -0.86]]) {
          if (lx < 2 || ly < 2 || lx > size - 3 || ly > size - 3) continue;
          if (map[ly][lx] !== 0) continue;
          const px = wx(lx + 0.5) + dx, pz = wz(ly + 0.5) + dz;
          if (lampPts.some(p => Math.hypot(p[0] - px, p[1] - pz) < 6)) continue;
          if (rnd() < 0.25) continue;
          lampPts.push([px, pz]);
          const g = new T.Group();
          const base = new T.Mesh(boxGeo(0.36, 0.24, 0.36), poleMat); base.position.y = 0.12; g.add(base);
          const pole = new T.Mesh(cylGeo(0.055, 0.085, 4.7, 8), poleMat); pole.position.y = 2.35; pole.castShadow = true; g.add(pole);
          const arm = new T.Mesh(boxGeo(1.2, 0.06, 0.06), poleMat);
          arm.position.set(-dx * 0.42, 4.62, -dz * 0.42); if (!dx) arm.rotation.y = Math.PI / 2; g.add(arm);
          const head = new T.Mesh(boxGeo(dx ? 0.5 : 0.22, 0.09, dz ? 0.5 : 0.22), lampHeadMat);
          head.position.set(-dx * 0.92, 4.56, -dz * 0.92); g.add(head);
          const glow = mkGlow(0xffd28a, 2.2, 0.8); glow.position.set(-dx * 0.92, 4.48, -dz * 0.92); g.add(glow);
          const cone = new T.Mesh(new T.ConeGeometry(1.45, 4.2, 18, 1, true), coneMat);
          cone.position.set(-dx * 0.92, 4.5 - 2.1, -dz * 0.92); g.add(cone);
          g.position.set(px, 0, pz); group.add(g);
        }
      }

      // ---- 楼体条幅（竖幅：穿越火线 / CROSSFIRE，金属孔眼） ----
      function bannerTex(top, bottom, accent, vertical) {
        const c = cv(128, 320), g2 = c.getContext('2d');
        const gr = g2.createLinearGradient(0, 0, 0, 320);
        gr.addColorStop(0, top); gr.addColorStop(1, bottom);
        g2.fillStyle = gr; g2.fillRect(0, 0, 128, 320);
        // 斜纹底
        g2.save(); g2.globalAlpha = 0.1; g2.strokeStyle = '#fff'; g2.lineWidth = 8;
        for (let i = -320; i < 200; i += 26) { g2.beginPath(); g2.moveTo(i, 0); g2.lineTo(i + 320, 320); g2.stroke(); }
        g2.restore();
        // 上下金属杆
        g2.fillStyle = '#1c1f24'; g2.fillRect(0, 0, 128, 10); g2.fillRect(0, 310, 128, 10);
        // 顶部徽标
        g2.fillStyle = accent; g2.beginPath(); g2.moveTo(64, 22); g2.lineTo(88, 46); g2.lineTo(64, 70); g2.lineTo(40, 46); g2.closePath(); g2.fill();
        g2.fillStyle = '#1a1206'; g2.font = '900 20px Impact,"Arial Black",sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
        g2.fillText('CF', 64, 47);
        // 竖排中文
        g2.fillStyle = '#fff6e0'; g2.font = '900 46px "Microsoft YaHei",SimHei,sans-serif';
        g2.shadowColor = 'rgba(0,0,0,0.55)'; g2.shadowBlur = 4; g2.shadowOffsetY = 3;
        const txt = vertical || '穿越火线';
        for (let i = 0; i < txt.length; i++) g2.fillText(txt[i], 64, 108 + i * 46);
        g2.shadowBlur = 0; g2.shadowOffsetY = 0;
        g2.fillStyle = accent; g2.font = '800 13px Arial'; g2.fillText('CROSSFIRE', 64, 300);
        const t = texOf(c, 1, 1); t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
        return t;
      }
      const bTexs = [
        bannerTex('#b3341f', '#5c130c', '#ffd15a'),
        bannerTex('#1c3a5e', '#0c1a2c', '#ffb648'),
        bannerTex('#2f2a26', '#14110e', '#ff7a3a'),
      ];
      let banners = 0;
      for (let y = 2; y < size - 2 && banners < 6; y++) {
        for (let x = 2; x < size - 2 && banners < 6; x++) {
          if (map[y][x] !== 1) continue;
          if (rnd() > 0.11) continue;
          const mat = new T.MeshStandardMaterial({ map: bTexs[banners % bTexs.length], roughness: 0.85, metalness: 0.04, side: T.DoubleSide });
          if (map[y + 1] && map[y + 1][x] === 0) {
            const bn = new T.Mesh(new T.PlaneGeometry(0.98, 2.45), mat);
            bn.position.set(wx(x + 0.5), 3.05, wz(y + 0.5) + CELL / 2 + 0.05); group.add(bn); banners++;
          } else if (map[y][x + 1] === 0) {
            const bn = new T.Mesh(new T.PlaneGeometry(0.98, 2.45), mat);
            bn.position.set(wx(x + 0.5) + CELL / 2 + 0.05, 3.05, wz(y + 0.5)); bn.rotation.y = Math.PI / 2; group.add(bn); banners++;
          }
        }
      }

      // ---- 路口斑马线（中央广场四周） ----
      const zebraMat = new T.MeshStandardMaterial({ color: 0xd9d6cc, roughness: 0.9, transparent: true, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false });
      const addZebra = (cx, cz, alongX) => {
        for (let i = -3; i <= 3; i++) {
          const st = new T.Mesh(new T.PlaneGeometry(alongX ? 0.3 : 1.5, alongX ? 1.5 : 0.3), zebraMat);
          st.rotation.x = -Math.PI / 2;
          st.position.set(cx + (alongX ? i * 0.62 : 0), 0.028, cz + (alongX ? 0 : i * 0.62));
          st.receiveShadow = true; group.add(st);
        }
      };
      addZebra(wx(mid), wz(mid - 3) - 0.6, true);
      addZebra(wx(mid), wz(mid + 3) + 0.6, true);
      addZebra(wx(mid - 3) - 0.6, wz(mid), false);
      addZebra(wx(mid + 3) + 0.6, wz(mid), false);
    }

    /* ---------- 爆破点 A/B 地面喷涂 + 方向箭头 ---------- */
    {
      function freeNear(gx, gy) {
        for (let r = 0; r < 8; r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const x = gx + dx, y = gy + dy;
            if (x > 1 && y > 1 && x < size - 2 && y < size - 2 && map[y][x] === 0) return { x, y };
          }
        }
        return { x: mid, y: mid };
      }
      const bs = NS.bombSites ? NS.bombSites(map) : { a: freeNear(mid - 6, mid + 1), b: freeNear(mid + 6, mid - 1) };
      const sites = [{ l: 'A', c: '#e8a12a', p: bs.a }, { l: 'B', c: '#e8a12a', p: bs.b }];
      for (const s of sites) {
        const mat = new T.MeshBasicMaterial({ map: siteDecalTex(s.l, s.c), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const d = new T.Mesh(new T.PlaneGeometry(3.0, 3.0), mat);
        d.rotation.x = -Math.PI / 2; d.rotation.z = rnd() * 6.28;
        d.position.set(wx(s.p.x), 0.03, wz(s.p.y));
        group.add(d);
        // 四角警示小灯（仅装饰）
        const lmat = new T.MeshStandardMaterial({ color: 0xffc040, emissive: new T.Color(0xff9a20), emissiveIntensity: 1.1, roughness: 0.4 });
        for (const [ax, az] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) {
          const b = new T.Mesh(boxGeo(0.14, 0.18, 0.14), lmat);
          b.position.set(wx(s.p.x) + ax, 0.09, wz(s.p.y) + az); group.add(b);
        }
      }
      // 中央广场：黄黑警示圈 + 弹壳碎屑的暗色污渍
      const ring = new T.Mesh(new T.RingGeometry(1.9, 2.05, 40), new T.MeshBasicMaterial({ color: 0xd8b830, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(wx(mid), 0.03, wz(mid)); group.add(ring);
      const stain = new T.Mesh(new T.CircleGeometry(2.6, 24), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.10, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
      stain.rotation.x = -Math.PI / 2; stain.position.set(wx(mid), 0.025, wz(mid)); group.add(stain);
    }

    /* ---------- 远景：外围城市天际线（多风格立面 + 暖色窗灯 + 屋顶设施） + 远山 ---------- */
    const farG = new T.Group(); farG.position.set(WC, 0, WC); group.add(farG);
    {
      const bd = NS.mulberry32(NS.hash32(mapId + '_backdrop9'));
      // 程序化建筑立面：混凝土办公楼 / 红砖公寓 / 玻璃幕墙 / 冷灰高楼（含亮灯窗格与雨水流痕）
      function facade(style) {
        const S = 128, c = cv(S, S), g = c.getContext('2d');
        const pal = {
          concrete: ['#8d949c', '#6d757e', '#1a232e', '#2a3542', '#b7bec6'],
          brick: ['#8a5a45', '#6a4132', '#1c1714', '#2a221c', '#a47157'],
          glass: ['#3c5670', '#243a50', '#8fb4d6', '#5c86aa', '#6f9cc4'],
          tower: ['#9aa3ad', '#7a838d', '#141c26', '#243040', '#c2c9d1']
        }[style];
        g.fillStyle = pal[0]; g.fillRect(0, 0, S, S);
        for (let i = 0; i < 12; i++) {
          g.fillStyle = i % 2 ? pal[1] : 'rgba(255,255,255,0.05)';
          g.globalAlpha = 0.25 + bd() * 0.35;
          g.fillRect(bd() * S, 0, 6 + bd() * 20, S);
        }
        g.globalAlpha = 1;
        const cols = 6, rows = 6, cw = S / cols, ch = S / rows;
        for (let r = 0; r < rows; r++) {
          for (let k = 0; k < cols; k++) {
            const x = k * cw + cw * 0.2, y = r * ch + ch * 0.22, w = cw * 0.6, h = ch * 0.5;
            g.fillStyle = pal[2]; g.fillRect(x, y, w, h);
            if (bd() < (style === 'glass' ? 0.16 : 0.28)) {
              g.fillStyle = 'rgba(255,214,140,' + (0.5 + bd() * 0.35).toFixed(2) + ')';
              g.fillRect(x + 1.5, y + 1.5, w - 3, h - 3);
            } else {
              g.fillStyle = pal[3]; g.fillRect(x + 1.5, y + 1.5, w - 3, h * 0.45);
            }
            if (style !== 'glass') { g.fillStyle = pal[4]; g.fillRect(x - 1, y + h, w + 2, 1.6); }
          }
        }
        g.fillStyle = pal[1]; g.fillRect(0, 0, S, 4);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, S - 10, S, 10);
        for (let i = 0; i < 260; i++) { g.fillStyle = bd() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)'; g.fillRect(bd() * S, bd() * S, 1.5, 1.5); }
        return texOf(c, 1, 1);
      }
      const fTex = { concrete: facade('concrete'), brick: facade('brick'), glass: facade('glass'), tower: facade('tower') };
      const bMats = [
        new T.MeshLambertMaterial({ map: fTex.concrete }),
        new T.MeshLambertMaterial({ map: fTex.concrete, color: 0xf0e0d0 }),
        new T.MeshLambertMaterial({ map: fTex.brick }),
        new T.MeshLambertMaterial({ map: fTex.glass, color: 0xe8f2ff }),
        new T.MeshLambertMaterial({ map: fTex.tower }),
        new T.MeshLambertMaterial({ map: fTex.tower, color: 0xd8cfc2 })
      ];
      const capMat = new T.MeshLambertMaterial({ color: 0x4c535c });
      const tankMat = new T.MeshLambertMaterial({ color: 0x5d6a76 });
      const beaconMat = new T.MeshBasicMaterial({ color: 0xff3a26 });
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2 + (bd() - 0.5) * 0.08;
        const r = 47 + bd() * 20;
        const w = 5 + bd() * 8, d = 5 + bd() * 8, h = 9 + bd() * 19;
        const mat = bMats[Math.floor(bd() * bMats.length)];
        const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
        const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat);
        m.position.set(bx, h / 2 - 0.25, bz); m.rotation.y = -a; farG.add(m);
        // 退台式塔冠
        if (h > 19 && bd() < 0.6) {
          const h2 = 4 + bd() * 7;
          const top = new T.Mesh(new T.BoxGeometry(w * 0.62, h2, d * 0.62), mat);
          top.position.set(bx, h + h2 / 2 - 0.25, bz); top.rotation.y = -a; farG.add(top);
        }
        // 檐口压顶
        const cap = new T.Mesh(new T.BoxGeometry(w + 0.5, 0.42, d + 0.5), bd() < 0.5 ? capMat : tankMat);
        cap.position.set(bx, h - 0.05, bz); cap.rotation.y = -a; farG.add(cap);
        // 屋顶设施：水箱 / 空调机组 / 天线 + 红色航空障碍灯
        const ry = h + 0.2;
        if (bd() < 0.55) {
          const tk = new T.Mesh(new T.CylinderGeometry(0.9, 0.9, 1.6, 8), tankMat);
          tk.position.set(bx + Math.cos(a + 1.57) * 1.4, ry + 0.8, bz + Math.sin(a + 1.57) * 1.4); farG.add(tk);
        }
        if (bd() < 0.6) {
          const ac = new T.Mesh(new T.BoxGeometry(1.8, 0.7, 1.1), capMat);
          ac.position.set(bx + Math.cos(a - 1.4) * 1.6, ry + 0.35, bz + Math.sin(a - 1.4) * 1.6); ac.rotation.y = -a; farG.add(ac);
        }
        if (h > 16) {
          const mast = new T.Mesh(new T.CylinderGeometry(0.06, 0.09, 3.2, 5), capMat);
          mast.position.set(bx, ry + 1.6, bz); farG.add(mast);
          const lamp = new T.Mesh(new T.SphereGeometry(0.18, 6, 6), beaconMat);
          lamp.position.set(bx, ry + 3.3, bz); farG.add(lamp);
        }
      }
      const mtMat = new T.MeshLambertMaterial({ color: 0x6b7783 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + bd() * 0.2;
        const r = 68 + bd() * 12;
        const h = 15 + bd() * 16, rr = 17 + bd() * 13;
        const m = new T.Mesh(new T.ConeGeometry(rr, h, 5, 1), mtMat);
        m.position.set(Math.cos(a) * r, h / 2 - 1.2, Math.sin(a) * r);
        m.rotation.y = bd() * 3; farG.add(m);
      }
      // 地面污渍 / 油迹
      const gc = cv(128, 128), gg = gc.getContext('2d');
      for (let k = 0; k < 26; k++) {
        const x = 20 + Math.random() * 88, y = 20 + Math.random() * 88, r = 6 + Math.random() * 22;
        const rg = gg.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(10,8,6,0.5)'); rg.addColorStop(0.6, 'rgba(10,8,6,0.22)'); rg.addColorStop(1, 'rgba(10,8,6,0)');
        gg.fillStyle = rg; gg.beginPath(); gg.arc(x, y, r, 0, Math.PI * 2); gg.fill();
      }
      const grunge = texOf(gc, 1, 1);
      for (let i = 0; i < 30; i++) {
        const px = wx(2 + Math.floor(bd() * (size - 4)) + 0.5), pz = wz(2 + Math.floor(bd() * (size - 4)) + 0.5);
        const s2 = 1.6 + bd() * 3.2;
        const m = new T.Mesh(new T.PlaneGeometry(s2, s2), new T.MeshBasicMaterial({ map: grunge, transparent: true, opacity: 0.5 + bd() * 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
        m.rotation.x = -Math.PI / 2; m.rotation.z = bd() * 6.28; m.position.set(px, 0.018 + i * 0.0004, pz); farG.add(m);
      }
    }


    /* ---------- 地图主题地标（五张地图各具辨识度，对标 CF 端游场景记忆点） ---------- */
    {
      const TH = new T.Group(); TH.position.set(wx(size / 2), 0, wz(size / 2)); group.add(TH);
      const em = (col, i) => new T.MeshStandardMaterial({ color: col, emissive: new T.Color(col), emissiveIntensity: i === undefined ? 1 : i, roughness: 0.42, metalness: 0.15 });
      const LR = 6.2;
      const corners = [[-LR, -LR], [LR, -LR], [-LR, LR], [LR, LR]];
      const faceC = (g, x, z) => { g.position.set(x, 0, z); g.rotation.y = Math.atan2(-x, -z); TH.add(g); };

      if (mapId === 'dust') {
        /* 沙漠小镇：木质哨站水塔（2 座）+ 集市遮阳篷（2 座） */
        const woodM = new T.MeshStandardMaterial({ map: plankTex('#9c7c4e', '#5a4224'), roughness: 0.86, metalness: 0.04 });
        const bandM = new T.MeshStandardMaterial({ color: 0x4c5258, roughness: 0.5, metalness: 0.7 });
        for (let k = 0; k < 2; k++) {
          const g = new T.Group(); const c0 = corners[k * 3];
          for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addMesh(g, boxGeo(0.16, 6.0, 0.16), darkMetal, sx * 0.9, 3.0, sz * 0.9);
          for (let lv = 0; lv < 3; lv++) {
            const y = 1.2 + lv * 1.7, w = 1.8, sgn = lv % 2 ? 1 : -1;
            addMesh(g, boxGeo(w, 0.07, 0.07), darkMetal, 0, y, 0.9 * sgn);
            addMesh(g, boxGeo(0.07, 0.07, w), darkMetal, 0.9 * sgn, y, 0);
            addMesh(g, boxGeo(2.3, 0.06, 0.06), darkMetal, 0, y + 0.38, 0.9).rotation.z = 0.42;
            addMesh(g, boxGeo(0.06, 0.06, 2.3), darkMetal, 0.9 * sgn, y + 0.38, 0).rotation.x = 0.42;
          }
          addMesh(g, boxGeo(2.3, 0.12, 2.3), woodM, 0, 6.05, 0);
          addMesh(g, cylGeo(1.08, 1.08, 1.5, 16), woodM, 0, 6.85, 0);
          for (const y of [6.35, 6.85, 7.35]) addMesh(g, cylGeo(1.11, 1.11, 0.07, 16), bandM, 0, y, 0);
          addMesh(g, cylGeo(0.05, 1.25, 0.62, 16), new T.MeshStandardMaterial({ color: 0x4a3a2a, roughness: 0.8 }), 0, 7.95, 0);
          addMesh(g, cylGeo(0.11, 0.11, 0.36, 8), bandM, 0, 8.3, 0);
          addMesh(g, cylGeo(0.07, 0.07, 2.4, 8), bandM, 1.1, 6.95, 0).rotation.z = Math.PI / 2;
          addMesh(g, cylGeo(0.07, 0.07, 6.0, 8), bandM, 2.28, 3.05, 0);
          faceC(g, c0[0], c0[1]);
        }
        // CF 沙漠灰/黑色城镇风格：做旧沙卡其帆布 + 军绿包边，替代红白条纹马戏棚观感
        const canvasTex = (function () {
          const c = cv(128, 64), q = c.getContext('2d');
          for (let i = 0; i < 8; i++) { q.fillStyle = i % 2 ? '#b9a682' : '#988868'; q.fillRect(i * 16, 0, 16, 64); }
          q.fillStyle = '#454f3a'; q.fillRect(0, 0, 128, 5); q.fillRect(0, 59, 128, 5);
          for (let i = 0; i < 70; i++) {
            q.fillStyle = 'rgba(38,30,18,' + (0.04 + Math.random() * 0.11).toFixed(2) + ')';
            q.fillRect(Math.random() * 128, Math.random() * 64, 2 + Math.random() * 14, 1 + Math.random() * 4);
          }
          return texOf(c, 1, 1);
        })();
        const clothM = new T.MeshStandardMaterial({ map: canvasTex, roughness: 0.94, metalness: 0.0, side: T.DoubleSide });
        for (const ci of [1, 2]) {
          const g = new T.Group(); const c0 = corners[ci];
          for (const [sx, sz] of [[-1.25, -1.25], [1.25, -1.25], [-1.25, 1.25], [1.25, 1.25]]) {
            const hh = 3.1 + (sx * sz > 0 ? 0.5 : 0);
            addMesh(g, cylGeo(0.07, 0.08, hh, 8), woodM, sx, hh / 2, sz);
          }
          const cloth = addMesh(g, new T.BoxGeometry(3.2, 0.04, 3.3), clothM, 0, 3.38, 0); cloth.rotation.z = 0.16;
          // 下垂帆布檐边 + 货架与补给木箱（CF 集市场景层次）
          for (const sz of [-1, 1]) {
            const flap = addMesh(g, boxGeo(3.2, 0.24, 0.03), clothM, 0, 3.22, sz * 1.64);
            flap.rotation.z = 0.16;
          }
          addMesh(g, boxGeo(1.9, 0.08, 0.42), woodM, 0, 1.05, -1.05);
          for (const sx of [-0.85, 0.85]) addMesh(g, boxGeo(0.08, 1.02, 0.08), woodM, sx, 0.51, -1.05);
          addMesh(g, boxGeo(0.58, 0.42, 0.46), crateDark, -0.4, 1.3, -1.05);
          addMesh(g, boxGeo(0.44, 0.34, 0.4), crateDark, 0.35, 1.26, -1.05);
          addMesh(g, boxGeo(3.1, 0.07, 0.07), woodM, 0, 3.2, 1.55);
          addMesh(g, boxGeo(3.1, 0.07, 0.07), woodM, 0, 3.2, -1.55);
          addMesh(g, boxGeo(1.7, 0.85, 0.9), woodM, 0, 0.45, 0.4);
          for (let i = 0; i < 3; i++) addMesh(g, cylGeo(0.16, 0.2, 0.42, 10), new T.MeshStandardMaterial({ color: i % 2 ? 0xa86a3c : 0x8a6a4a, roughness: 0.85 }), -0.55 + i * 0.55, 1.1, 0.4);
          faceC(g, c0[0], c0[1]);
        }
      } else if (mapId === 'factory') {
        /* 废弃工厂：红砖大烟囱（2 座，顶部蒸汽）+ 锈蚀管廊阀组（2 处） */
        const brickM = new T.MeshStandardMaterial({ map: plasterTex('#8a4a38', '#47231c'), roughness: 0.9, metalness: 0.03 });
        const whiteM = new T.MeshStandardMaterial({ color: 0xd8d2c4, roughness: 0.8, metalness: 0.05 });
        for (let k = 0; k < 2; k++) {
          const g = new T.Group(); const c0 = corners[k * 3];
          addMesh(g, boxGeo(2.1, 0.7, 2.1), new T.MeshStandardMaterial({ color: 0x55585c, roughness: 0.8, metalness: 0.15 }), 0, 0.35, 0);
          addMesh(g, cylGeo(0.62, 0.95, 12.2, 18), brickM, 0, 6.8, 0);
          addMesh(g, cylGeo(0.72, 0.66, 1.3, 18), whiteM, 0, 11.2, 0);
          addMesh(g, cylGeo(0.68, 0.72, 1.3, 18), new T.MeshStandardMaterial({ color: 0xa8302a, roughness: 0.75 }), 0, 12.4, 0);
          addMesh(g, cylGeo(0.76, 0.7, 0.35, 18), darkMetal, 0, 13.25, 0);
          for (let i = 0; i < 5; i++) {
            const sp = mkGlow(0x8b8f94, 2.2 + i * 0.85, 0.30 - i * 0.045);
            sp.position.set(Math.sin(i * 1.3) * 0.4, 14.0 + i * 1.2, Math.cos(i * 1.3) * 0.3); g.add(sp);
          }
          faceC(g, c0[0], c0[1]);
        }
        for (const ci of [1, 2]) {
          const g = new T.Group(); const c0 = corners[ci];
          const steelM = new T.MeshStandardMaterial({ color: 0x6a7078, roughness: 0.45, metalness: 0.75 });
          for (let i = 0; i < 3; i++) {
            const hh = 4.6 - i * 0.5, xx = -0.55 + i * 0.55;
            addMesh(g, cylGeo(0.17 + i * 0.03, 0.17 + i * 0.03, hh, 12), rustMat, xx, hh / 2, 0);
            addMesh(g, cylGeo(0.21 + i * 0.03, 0.21 + i * 0.03, 0.12, 12), steelM, xx, hh, 0);
          }
          addMesh(g, cylGeo(0.14, 0.14, 2.2, 10), rustMat, 0.45, 2.3, 0).rotation.z = Math.PI / 2;
          const wheel = new T.Mesh(new T.TorusGeometry(0.3, 0.05, 8, 18), new T.MeshStandardMaterial({ color: 0xc23a2a, roughness: 0.5, metalness: 0.4 }));
          wheel.position.set(0.3, 2.1, 0.35); g.add(wheel);
          addMesh(g, boxGeo(0.06, 0.06, 0.5), steelM, 0.3, 2.1, 0.1);
          addMesh(g, boxGeo(2.4, 0.12, 0.6), steelM, 0, 3.3, 0);
          faceC(g, c0[0], c0[1]);
        }
      } else if (mapId === 'lab') {
        /* 生化基地：绿色发光培养罐（2 座）+ 隔离舱/通风机组（2 座） */
        const capM = new T.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.4, metalness: 0.8 });
        const glassT = new T.MeshStandardMaterial({ color: 0x1a5a44, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.38, emissive: new T.Color(0x1c8a5a), emissiveIntensity: 0.5 });
        for (let k = 0; k < 2; k++) {
          const g = new T.Group(); const c0 = corners[k * 3];
          addMesh(g, cylGeo(1.0, 1.1, 0.5, 18), capM, 0, 0.25, 0);
          addMesh(g, cylGeo(0.88, 0.88, 4.2, 18), glassT, 0, 2.6, 0);
          addMesh(g, cylGeo(0.62, 0.62, 3.6, 14), em(0x35e08a, 1.15), 0, 2.6, 0);
          addMesh(g, cylGeo(0.45, 0.45, 0.9, 12), em(0x9cffcc, 1.4), 0, 2.3, 0);
          for (const y of [0.9, 2.6, 4.3]) addMesh(g, cylGeo(0.93, 0.93, 0.12, 18), capM, 0, y, 0);
          addMesh(g, cylGeo(1.02, 0.72, 0.55, 18), capM, 0, 4.98, 0);
          addMesh(g, cylGeo(0.16, 0.2, 0.6, 10), capM, 0, 5.5, 0);
          addMesh(g, cylGeo(1.12, 1.12, 0.12, 18), hazardMat, 0, 0.06, 0);
          for (let i = 0; i < 3; i++) { const sp = mkGlow(0x45f0a0, 2.6 + i * 0.5, 0.4 - i * 0.08); sp.position.set(0, 1.6 + i * 1.2, 0.5); g.add(sp); }
          faceC(g, c0[0], c0[1]);
        }
        for (const ci of [1, 2]) {
          const g = new T.Group(); const c0 = corners[ci];
          const bodyM = new T.MeshStandardMaterial({ color: 0x8090a0, roughness: 0.5, metalness: 0.55 });
          addMesh(g, rboxGeo(2.3, 2.9, 1.7, 0.12, 3), bodyM, 0, 1.45, 0);
          addMesh(g, boxGeo(1.5, 0.9, 0.08), em(0x2fd0e8, 0.9), 0, 2.05, 0.86);
          addMesh(g, boxGeo(0.9, 0.5, 0.08), em(0x35e08a, 0.9), 0, 1.2, 0.86);
          for (const sx of [-0.65, 0.65]) addMesh(g, cylGeo(0.5, 0.5, 0.16, 16), darkMetal, sx, 3.05, 0).rotation.x = Math.PI / 2;
          addMesh(g, boxGeo(1.9, 0.22, 1.3), darkMetal, 0, 3.05, 0);
          addMesh(g, cylGeo(0.12, 0.12, 0.22, 10), em(0xffb030, 1.6), 1.02, 2.4, 0.86).rotation.x = Math.PI / 2;
          faceC(g, c0[0], c0[1]);
        }
      } else if (mapId === 'ship') {
        /* 钢铁货轮：码头龙门吊（西南）+ 红白灯塔（东北）+ 北侧货轮天际线 + 系缆桩 */
        {
          const g = new T.Group(); const c0 = corners[0];
          const yel = new T.MeshStandardMaterial({ color: 0xd08a1e, roughness: 0.55, metalness: 0.45 });
          const drk = new T.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.5, metalness: 0.7 });
          for (const sz of [-1.3, 1.3]) {
            addMesh(g, boxGeo(0.22, 9.0, 0.22), yel, -1.2, 4.5, sz);
            addMesh(g, boxGeo(0.22, 9.0, 0.22), yel, 1.2, 4.5, sz).rotation.z = -0.14;
          }
          for (const y of [2.4, 5.2, 8.4]) {
            addMesh(g, boxGeo(2.5, 0.16, 0.16), yel, 0, y, 1.3);
            addMesh(g, boxGeo(2.5, 0.16, 0.16), yel, 0, y, -1.3);
            addMesh(g, boxGeo(0.16, 0.16, 2.6), yel, 0, y + 0.35, 0);
          }
          addMesh(g, boxGeo(0.3, 0.34, 6.6), yel, 0.3, 9.1, 1.3);
          addMesh(g, boxGeo(0.34, 0.62, 1.5), drk, 0.3, 8.7, 0.9);
          addMesh(g, boxGeo(0.5, 0.42, 0.6), em(0xffd060, 0.9), 0.3, 8.2, 2.6);
          for (const sz of [3.4, 4.3]) addMesh(g, cylGeo(0.025, 0.025, 4.2, 5), drk, 0.3, 7.0, sz);
          addMesh(g, boxGeo(0.18, 0.14, 1.9), yel, 0.3, 4.8, 3.85);
          addMesh(g, boxGeo(1.9, 1.7, 3.0), contMats[1], 0.3, 3.85, 3.85);
          const wl = mkGlow(0xff6a2a, 0.9, 0.8); wl.position.set(0.3, 9.7, -0.5); g.add(wl);
          faceC(g, c0[0], c0[1]);
        }
        {
          const g = new T.Group(); const c0 = corners[3];
          const redM = new T.MeshStandardMaterial({ color: 0xb8302a, roughness: 0.7, metalness: 0.1 });
          const whtM = new T.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.72, metalness: 0.08 });
          for (let i = 0; i < 6; i++) addMesh(g, cylGeo(0.95 - i * 0.085, 1.05 - i * 0.085, 2.0, 16), i % 2 ? whtM : redM, 0, 1.0 + i * 2.0, 0);
          addMesh(g, cylGeo(0.78, 0.62, 0.24, 16), darkMetal, 0, 12.1, 0);
          addMesh(g, cylGeo(0.5, 0.5, 0.9, 12), em(0xffe9a8, 1.8), 0, 12.65, 0);
          addMesh(g, cylGeo(0.06, 0.62, 0.6, 12), redM, 0, 13.4, 0);
          const lg = mkGlow(0xffe6a0, 5.2, 0.75); lg.position.set(0, 12.65, 0); g.add(lg);
          addMesh(g, rboxGeo(1.7, 0.6, 1.7, 0.2, 2), darkMetal, 0, 0.3, 0);
          faceC(g, c0[0], c0[1]);
        }
        for (const ci of [1, 2]) {
          const g = new T.Group(); const c0 = corners[ci];
          for (const [bx2, bz2] of [[-0.9, -0.9], [0.9, 0.9]]) {
            addMesh(g, cylGeo(0.2, 0.26, 0.55, 12), darkMetal, bx2, 0.28, bz2);
            addMesh(g, cylGeo(0.3, 0.3, 0.1, 12), darkMetal, bx2, 0.55, bz2);
            addMesh(g, new T.TorusGeometry(0.36, 0.07, 8, 16), rustMat, bx2, 0.63, bz2).rotation.x = Math.PI / 2;
          }
          const rope = addMesh(g, cylGeo(0.035, 0.035, 2.5, 6), new T.MeshStandardMaterial({ color: 0x8a7a5a, roughness: 0.95 }), 0, 0.42, 0);
          rope.rotation.z = Math.PI / 2; rope.rotation.y = Math.PI / 4;
          faceC(g, c0[0], c0[1]);
        }
        // 北侧货轮天际线（围墙外，高出屋顶）
        {
          const sh = new T.Group(); sh.position.set(0, 0, -size * CELL / 2 - 9);
          const hullM = new T.MeshStandardMaterial({ color: 0x26384a, roughness: 0.6, metalness: 0.4 });
          const lowerM = new T.MeshStandardMaterial({ color: 0x8a2f26, roughness: 0.7, metalness: 0.25 });
          const supM = new T.MeshStandardMaterial({ color: 0xd8d6cc, roughness: 0.65, metalness: 0.15 });
          addMesh(sh, boxGeo(50, 4.6, 10), hullM, 0, 2.3, 0);
          addMesh(sh, boxGeo(50, 1.6, 10.2), lowerM, 0, 0.8, 0);
          addMesh(sh, boxGeo(6, 3.2, 10), hullM, 27.4, 4.4, 0).rotation.z = 0.62;
          for (let i = 0; i < 9; i++) {
            if (i === 4 || i === 5) continue;
            addMesh(sh, boxGeo(3.4, 2.4, 2.2), contMats[i % contMats.length], -21 + i * 4.1, 5.9, 1.6);
            addMesh(sh, boxGeo(3.4, 2.4, 2.2), contMats[(i + 2) % contMats.length], -21 + i * 4.1, 5.9, -1.8);
          }
          addMesh(sh, boxGeo(14, 9, 9), supM, 8, 9.5, 0);
          addMesh(sh, boxGeo(9, 4.5, 8), supM, 6.5, 16, 0);
          addMesh(sh, boxGeo(10.2, 1.0, 9.2), hullM, 8, 14.2, 0);
          for (let i = 0; i < 7; i++) addMesh(sh, boxGeo(1.25, 0.55, 0.1), em(0xbfe4ff, 0.85), 2.5 + i * 1.7, 18.2, 4.06);
          for (let i = 0; i < 9; i++) addMesh(sh, boxGeo(0.7, 0.4, 0.1), em(0xffd98a, 0.75), -21 + i * 4.1, 4.2, 5.06);
          addMesh(sh, cylGeo(1.3, 1.6, 6.2, 14), lowerM, 3.2, 21.2, 0);
          addMesh(sh, cylGeo(1.32, 1.32, 1.1, 14), hullM, 3.2, 24.0, 0);
          addMesh(sh, cylGeo(0.16, 0.2, 7.5, 8), supM, 12.5, 18.5, 0);
          addMesh(sh, boxGeo(3.4, 0.14, 0.4), supM, 12.5, 20.6, 0);
          const tg = mkGlow(0xff5a2a, 1.6, 0.85); tg.position.set(12.5, 22.4, 0); sh.add(tg);
          const sg = mkGlow(0x34383c, 6.5, 0.28); sg.position.set(3.2, 27.6, 0); sh.add(sg);
          const sg2 = mkGlow(0x3c4044, 8.5, 0.2); sg2.position.set(6.5, 29.6, 0); sh.add(sg2);
          TH.add(sh);
        }
      } else if (mapId === 'festival') {
        /* 新春广场：四角红漆灯杆 + 广场上空成串红灯笼 + 南侧牌坊 */
        const redLac = new T.MeshStandardMaterial({ color: 0x9c1f1a, roughness: 0.45, metalness: 0.25 });
        const goldM = new T.MeshStandardMaterial({ color: 0xd8a838, roughness: 0.32, metalness: 0.85, emissive: new T.Color(0x8a5a10), emissiveIntensity: 0.25 });
        const lanternM = new T.MeshStandardMaterial({ color: 0xd8261c, roughness: 0.45, metalness: 0.1, emissive: new T.Color(0xff3a22), emissiveIntensity: 0.85 });
        const mkLantern = (parent, x, y, z, s) => {
          const L = new T.Group(); s = s || 1;
          const body = new T.Mesh(sphGeo(0.24, 12), lanternM); body.scale.set(1, 0.86, 1); L.add(body);
          const capT = new T.Mesh(cylGeo(0.11, 0.11, 0.07, 10), goldM); capT.position.y = 0.2; L.add(capT);
          const capB = new T.Mesh(cylGeo(0.11, 0.11, 0.07, 10), goldM); capB.position.y = -0.2; L.add(capB);
          const tas = new T.Mesh(cylGeo(0.012, 0.03, 0.3, 6), goldM); tas.position.y = -0.36; L.add(tas);
          L.add(mkGlow(0xff5a2a, 1.35, 0.5));
          L.position.set(x, y, z); L.scale.setScalar(s); parent.add(L);
        };
        for (let i = 0; i < 4; i++) {
          const g = new T.Group(); const c0 = corners[i];
          addMesh(g, cylGeo(0.1, 0.14, 4.8, 12), redLac, 0, 2.4, 0);
          addMesh(g, cylGeo(0.24, 0.3, 0.28, 12), goldM, 0, 0.14, 0);
          addMesh(g, boxGeo(1.9, 0.12, 0.12), redLac, 0, 4.45, 0);
          addMesh(g, boxGeo(0.12, 0.12, 0.9), redLac, 0, 4.45, 0.42);
          mkLantern(g, 0.85, 3.95, 0, 1.15); mkLantern(g, -0.85, 3.95, 0, 1.15);
          faceC(g, c0[0], c0[1]);
        }
        // 广场四边灯笼串：杆顶到杆顶悬链线，每边 7 只（加悬垂电线，避免灯笼悬空）
        const wireM = new T.MeshStandardMaterial({ color: 0x1c1816, roughness: 0.8, metalness: 0.2 });
        const upV = new T.Vector3(0, 1, 0), _d = new T.Vector3();
        const pairs = [[0, 1], [1, 3], [3, 2], [2, 0]];
        const tops = corners.map(c => [c[0] * 0.93, 4.42, c[1] * 0.93]);
        const catPt = (A, B, t) => new T.Vector3(A[0] + (B[0] - A[0]) * t, A[1] - Math.sin(Math.PI * t) * 0.85, A[2] + (B[2] - A[2]) * t);
        for (const pr of pairs) {
          const A = tops[pr[0]], B = tops[pr[1]];
          for (let j = 0; j < 12; j++) {
            const p0 = catPt(A, B, j / 12), p1 = catPt(A, B, (j + 1) / 12);
            _d.subVectors(p1, p0); const segLen = _d.length();
            const seg = new T.Mesh(cylGeo(0.016, 0.016, 1, 5), wireM);
            seg.scale.y = segLen;
            seg.position.copy(p0).addScaledVector(_d, 0.5);
            seg.quaternion.setFromUnitVectors(upV, _d.normalize());
            TH.add(seg);
          }
          for (let i = 1; i <= 7; i++) {
            const t = i / 8;
            const x = A[0] + (B[0] - A[0]) * t, z = A[2] + (B[2] - A[2]) * t;
            const sag = Math.sin(Math.PI * t) * 0.85;
            mkLantern(TH, x, A[1] - sag - 0.42, z, 0.86);
          }
        }
        // 南侧牌坊（广场南沿）
        {
          const g = new T.Group(); g.position.set(0, 0, 5.6);
          for (const sx of [-2.3, 2.3]) {
            addMesh(g, cylGeo(0.18, 0.22, 5.4, 12), redLac, sx, 2.7, 0);
            addMesh(g, cylGeo(0.34, 0.4, 0.5, 12), goldM, sx, 0.25, 0);
          }
          addMesh(g, boxGeo(5.8, 0.34, 0.34), redLac, 0, 4.55, 0);
          addMesh(g, boxGeo(6.6, 0.16, 0.16), redLac, 0, 5.55, 0);
          addMesh(g, boxGeo(1.9, 0.8, 0.2), new T.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.5, metalness: 0.4 }), 0, 4.95, 0.05);
          addMesh(g, boxGeo(1.54, 0.54, 0.06), goldM, 0, 4.95, 0.17);
          addMesh(g, rboxGeo(6.9, 0.24, 0.9, 0.1, 2), goldM, 0, 5.78, 0);
          for (const sx of [-3.2, 3.2]) addMesh(g, rboxGeo(0.4, 0.46, 0.9, 0.12, 2), goldM, sx, 5.96, 0).rotation.z = sx > 0 ? 0.42 : -0.42;
          mkLantern(g, -1.4, 4.05, 0.24, 0.95); mkLantern(g, 1.4, 4.05, 0.24, 0.95);
          TH.add(g);
        }
      }
    }

    return { group: group, sky: P.sky, fog: P.fog };
  };

  /* ============================================================
   * 第一人称手臂 + 战术手套（相机空间；坐标相对「枪模原点」）
   * 由 three-render.js 挂在 camera 下，跟随枪模做晃动 / 后坐 / 换弹 / 开镜
   * 枪模原点基准位姿：position(0.32,-0.34,-0.65)，枪口朝 -Z
   * ============================================================ */
  M.buildArmsView = function (w) {
    const cat = (w && w.cat) || 'rifle';
    const g = new T.Group();

    if (!M._camoMat) {
      // 深色战术作战服 + 碳纤手套 + 护臂，贴近端游第一人称手臂质感
      M._camoMat = new T.MeshStandardMaterial({ map: M.camoTexture('#222a34', ['#19212a', '#2a3441', '#10161d', '#39434f']), roughness: 0.9, metalness: 0.04 });
      M._gloveMat = new T.MeshStandardMaterial({ color: 0x14181d, roughness: 0.6, metalness: 0.14 });
      M._glovePad = new T.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.4, metalness: 0.32 });
      M._cuffMat = new T.MeshStandardMaterial({ color: 0x1b212a, roughness: 0.84, metalness: 0.06 });
      M._strapMat = new T.MeshStandardMaterial({ color: 0x0d1014, roughness: 0.7, metalness: 0.1 });
      M._armorMat = new T.MeshStandardMaterial({ color: 0x262d37, roughness: 0.38, metalness: 0.58 });
      M._accentMat = new T.MeshStandardMaterial({ color: 0x5e3416, roughness: 0.6, metalness: 0.2 });
    }
    const camoMat = M._camoMat, gloveMat = M._gloveMat, padMat = M._glovePad, cuffMat = M._cuffMat;
    const strapMat = M._strapMat, armorMat = M._armorMat, accentMat = M._accentMat;

    // 迷彩袖筒（从腕部到肘部，锥形）+ 袖口收口环 + 魔术贴 + 布料褶皱环 + 前臂护甲板
    function sleeve(a, b, r1, r2, armored) {
      const A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]);
      const dir = B.clone().sub(A), len = dir.length();
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.clone().normalize());
      const m = new T.Mesh(new T.CylinderGeometry(r2, r1, len, 14, 1), camoMat);
      m.position.copy(A).add(B).multiplyScalar(0.5);
      m.quaternion.copy(q);
      g.add(m);
      // 袖口收口环
      const c = new T.Mesh(new T.CylinderGeometry(r1 * 1.16, r1 * 1.24, 0.06, 14, 1), cuffMat);
      c.position.copy(A).addScaledVector(dir.clone().normalize(), 0.02);
      c.quaternion.copy(q); g.add(c);
      // 魔术贴束带（深色 + 橙色标）
      const strap = new T.Mesh(new T.CylinderGeometry(r1 * 1.27, r1 * 1.27, 0.036, 14, 1, true), strapMat);
      strap.position.copy(A).addScaledVector(dir.clone().normalize(), 0.075);
      strap.quaternion.copy(q); g.add(strap);
      const tag = new T.Mesh(boxGeo(0.022, 0.022, 0.008), accentMat);
      tag.position.copy(A).addScaledVector(dir.clone().normalize(), 0.075);
      tag.position.z += r1 * 1.25; g.add(tag);
      // 布料褶皱环（两圈微鼓）
      for (const t of [0.42, 0.68]) {
        const fr = r1 + (r2 - r1) * t;
        const fold = new T.Mesh(new T.TorusGeometry(fr * 1.03, 0.0075, 6, 16), camoMat);
        fold.position.copy(A).addScaledVector(dir, t);
        fold.quaternion.copy(q); fold.rotateX(Math.PI / 2); g.add(fold);
      }
      // 前臂护甲板（沿袖管外侧的圆角装甲片 + 两颗铆钉）
      if (armored !== false) {
        const holder = new T.Group();
        holder.position.copy(A).addScaledVector(dir, 0.46);
        holder.quaternion.copy(q);
        const plate = new T.Mesh(rboxGeo(0.088, len * 0.36, 0.026, 0.012, 2), armorMat);
        plate.position.set(0, 0, r1 * 0.94 + (r2 - r1) * 0.2);
        holder.add(plate);
        const strip = new T.Mesh(boxGeo(0.06, 0.016, 0.012), accentMat);
        strip.position.set(0, len * 0.14, r1 * 0.94 + (r2 - r1) * 0.2 + 0.014);
        holder.add(strip);
        for (const sy of [-1, 1]) {
          const bolt = new T.Mesh(cylGeo(0.008, 0.008, 0.01, 6), strapMat);
          bolt.rotation.x = Math.PI / 2;
          bolt.position.set(0, sy * len * 0.13, r1 * 0.94 + (r2 - r1) * 0.2 + 0.016);
          holder.add(bolt);
        }
        g.add(holder);
      }
      return m;
    }
    function mesh(geo, mat, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
      m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m;
    }

    // ---- 右手：握持握把（枪模原点附近，屏幕右下） ----
    // 手背
    mesh(rboxGeo(0.092, 0.108, 0.12, 0.024, 2), gloveMat, -0.025, -0.128, 0.03, -0.18, 0.12, 0.14);
    // 手背防撞护甲（碳纤块）
    mesh(rboxGeo(0.07, 0.05, 0.014, 0.008, 2), padMat, -0.022, -0.108, 0.088, -0.18, 0.1, 0.12);
    // 指节护垫 4 片
    for (let i = 0; i < 4; i++) {
      mesh(rboxGeo(0.019, 0.036, 0.026, 0.008, 2), padMat, -0.058 + i * 0.021, -0.082 + i * 0.004, 0.052, -0.25, 0.1, 0.12);
    }
    // 四指绕到握把前方（从左往右包住）+ 指腹防滑垫
    for (let i = 0; i < 4; i++) {
      mesh(rboxGeo(0.088, 0.024, 0.066, 0.009, 2), gloveMat, -0.052, -0.092 - i * 0.0255, -0.045, 0.12, 0, 0.06);
      mesh(rboxGeo(0.024, 0.018, 0.02, 0.006, 2), padMat, -0.088, -0.093 - i * 0.0255, -0.047, 0.12, 0, 0.06);
    }
    // 拇指贴左侧
    mesh(rboxGeo(0.027, 0.072, 0.034, 0.01, 2), gloveMat, -0.092, -0.086, -0.015, 0.15, 0, 0.34);
    // 右腕 + 右小臂（伸向屏幕右下角外）
    mesh(cylGeo(0.048, 0.055, 0.075, 10), cuffMat, -0.018, -0.172, 0.072, Math.PI / 2 - 0.2, 0, 0.18);
    sleeve([-0.012, -0.185, 0.095], [0.2, -0.62, 0.42], 0.046, 0.064);

    // ---- 左手：托住护木（除手枪/近战外） ----
    if (cat !== 'pistol' && cat !== 'melee' && cat !== 'grenade') {
      let hz = -0.5, hy = -0.02;
      if (cat === 'sniper') { hz = -0.56; hy = -0.015; }
      else if (cat === 'mg') { hz = -0.56; hy = -0.03; }
      else if (cat === 'smg') { hz = -0.43; }
      else if (cat === 'shotgun') { hz = -0.47; }
      // 掌心托在护木下方
      mesh(rboxGeo(0.098, 0.048, 0.14, 0.02, 2), gloveMat, 0.0, hy - 0.062, hz, 0.08, 0.05, -0.12);
      // 四指从右侧向上包住护木 + 指节护垫
      for (let i = 0; i < 4; i++) {
        mesh(rboxGeo(0.026, 0.082, 0.03, 0.01, 2), gloveMat, 0.056, hy - 0.012, hz + 0.048 - i * 0.032, 0.1, 0, -0.16);
        mesh(rboxGeo(0.02, 0.03, 0.026, 0.008, 2), padMat, 0.073, hy + 0.012, hz + 0.048 - i * 0.032, 0.1, 0, -0.2);
      }
      // 拇指从左侧压住护木
      mesh(rboxGeo(0.03, 0.065, 0.032, 0.01, 2), gloveMat, -0.06, hy - 0.01, hz + 0.03, 0.05, 0, -0.5);
      // 左腕 + 左小臂（伸向屏幕左下）
      mesh(cylGeo(0.046, 0.054, 0.075, 10), cuffMat, -0.012, hy - 0.092, hz + 0.105, Math.PI / 2 - 0.35, 0, 0.1);
      sleeve([-0.02, hy - 0.105, hz + 0.125], [-0.22, -0.62, 0.12], 0.045, 0.062);
      // 左腕战术表（表盘 + 表带）
      mesh(rboxGeo(0.05, 0.042, 0.016, 0.008, 2), strapMat, -0.036, hy - 0.105, hz + 0.086, 0.45, 0, 0.3);
      mesh(rboxGeo(0.034, 0.028, 0.008, 0.006, 2), accentMat, -0.037, hy - 0.099, hz + 0.079, 0.45, 0, 0.3);
    } else if (cat === 'pistol') {
      // 手枪：双手并握（辅助手包在握把左侧）
      mesh(rboxGeo(0.086, 0.1, 0.1, 0.022, 2), gloveMat, -0.088, -0.15, 0.035, -0.15, 0.1, -0.1);
      for (let i = 0; i < 4; i++) mesh(rboxGeo(0.022, 0.062, 0.03, 0.009, 2), gloveMat, -0.062, -0.108 - i * 0.002, -0.03 + i * 0.026, 0.1, 0, -0.2);
      mesh(cylGeo(0.046, 0.054, 0.075, 10), cuffMat, -0.07, -0.196, 0.08, Math.PI / 2 - 0.25, 0, -0.2);
      sleeve([-0.065, -0.21, 0.1], [-0.24, -0.62, 0.26], 0.044, 0.06);
    } else if (cat === 'melee') {
      // 近战：战术手套握持刀柄 + 护指 + 迷彩小臂（修复刀战只有悬空握把的问题）
      mesh(rboxGeo(0.088, 0.11, 0.105, 0.026, 2), gloveMat, -0.014, -0.145, 0.022, -0.12, 0.08, 0.06);
      mesh(rboxGeo(0.068, 0.045, 0.014, 0.008, 2), padMat, -0.012, -0.13, 0.078, -0.12, 0.08, 0.06);
      for (let i = 0; i < 4; i++) {
        mesh(rboxGeo(0.082, 0.022, 0.058, 0.008, 2), gloveMat, -0.044, -0.108 - i * 0.024, -0.028, 0.1, 0, 0.04);
      }
      mesh(rboxGeo(0.026, 0.062, 0.032, 0.009, 2), gloveMat, -0.076, -0.115, 0.004, 0.12, 0, 0.3);
      mesh(cylGeo(0.046, 0.052, 0.072, 10), cuffMat, -0.014, -0.2, 0.06, Math.PI / 2 - 0.18, 0, 0.12);
      sleeve([-0.014, -0.21, 0.082], [0.16, -0.62, 0.38], 0.045, 0.062);
    }
    return g;
  };
})();
