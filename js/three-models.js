/* ============================================================
 * FireStrike — three-models.js
 * 3D 模型构建器：纹理 / 世界场景 / 人物 / 武器（Three.js r128）
 * 全部代码程序化生成，零资源文件，按 id 哈希做确定性差异化。
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const T = window.THREE;
  const M = (NS.Models3D = {});

  /* ---------- 几何体/材质缓存 ---------- */
  const _geo = {};
  function boxGeo(w, h, d) { const k = 'b' + w + 'x' + h + 'x' + d; if (!_geo[k]) _geo[k] = new T.BoxGeometry(w, h, d); return _geo[k]; }
  function cylGeo(rt, rb, h, seg) { const k = 'c' + rt + 'x' + rb + 'x' + h + 'x' + (seg || 12); if (!_geo[k]) _geo[k] = new T.CylinderGeometry(rt, rb, h, seg || 12); return _geo[k]; }
  function sphGeo(r, s) { const k = 's' + r + 'x' + (s || 12); if (!_geo[k]) _geo[k] = new T.SphereGeometry(r, s || 12, 8); return _geo[k]; }
  function lam(color, o) { const mo = Object.assign({ color: color }, o || {}); return new T.MeshLambertMaterial(mo); }
  function steel(color, rough, meta) { return new T.MeshStandardMaterial({ color: color, roughness: rough || 0.5, metalness: meta || 0.7 }); }
  function addBox(parent, w, h, d, color, x, y, z, o) {
    const m = new T.Mesh(boxGeo(w, h, d), (o && o.mat) || lam(color, o)); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m;
  }
  function addCyl(parent, rt, rb, h, color, x, y, z, o) {
    const m = new T.Mesh(cylGeo(rt, rb, h), lam(color, o)); m.position.set(x || 0, y || 0, z || 0); parent.add(m); return m;
  }

  /* ---------- 画布纹理 ---------- */
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function texOf(c, rx, ry) {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx || ry) t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 2;
    return t;
  }
  function noiseOn(g, w, h, alpha) {
    const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * alpha;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    g.putImageData(id, 0, 0);
  }

  M.brickTexture = function (base, line) {
    const c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = line; g.lineWidth = 2;
    for (let y = 0; y < 64; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    for (let y = 0; y < 64; y += 16) {
      const off = (y / 16) % 2 === 0 ? 0 : 16;
      for (let x = off; x < 64; x += 32) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 16); g.stroke(); }
    }
    noiseOn(g, 64, 64, 26);
    return texOf(c, 1, 1);
  };
  M.metalTexture = function (base) {
    const c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(0, 0, 64, 3);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 6; i++) { const y = 8 + i * 10; g.fillRect(0, y, 64, 1); }
    noiseOn(g, 64, 64, 14);
    return texOf(c, 1, 1);
  };
  M.woodTexture = function (base, line) {
    const c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = line; g.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const y = i * 8 + Math.random() * 4;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(20, y + 3, 40, y - 3, 64, y); g.stroke();
    }
    noiseOn(g, 64, 64, 18);
    return texOf(c, 1, 1);
  };
  M.groundTexture = function (base, speck) {
    const c = cv(128, 128), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = speck[Math.floor(Math.random() * speck.length)];
      g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
    return texOf(c, 30, 30);
  };

  M.camoTexture = function (base, spots) {
    const c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 22; i++) {
      g.fillStyle = spots[Math.floor(Math.random() * spots.length)];
      const x = Math.random() * 64, y = Math.random() * 64, s = 6 + Math.random() * 14;
      g.beginPath(); g.ellipse(x, y, s, s * 0.6, Math.random() * 3, 0, Math.PI * 2); g.fill();
    }
    return texOf(c, 1, 1);
  };
  M.skinTexture = function () {
    const c = cv(64, 64), g = c.getContext('2d');
    g.fillStyle = '#d9a066'; g.fillRect(0, 0, 64, 64);
    noiseOn(g, 64, 64, 12);
    return texOf(c, 1, 1);
  };

  /* ============================================================
   * 世界场景
   * ============================================================ */
  const CELL = 2; // 每格 2 米
  function wx(x) { return (x - 15) * CELL; }
  function wz(y) { return (y - 15) * CELL; }

  M.buildWorld = function (map, mapId) {
    const group = new T.Group();
    const size = map.length;

    const palette = {
      dust: { wall: ['#8a7a5c', '#5a4c38'], metal: '#5c6a78', wood: ['#8a6a40', '#5c4528'], ground: ['#b09a6a', ['#9a845a', '#a08b60', '#8a7550']], sky: 0x9fb8cc, fog: 0x9fb8cc },
      factory: { wall: ['#6a6f78', '#44484f'], metal: '#4c5660', wood: ['#7a6a48', '#50432c'], ground: ['#6a7078', ['#5c626a', '#767c84', '#60666e']], sky: 0x7a8794, fog: 0x7a8794 },
      lab: { wall: ['#5c6b78', '#3a4752'], metal: '#4a5866', wood: ['#7a5c40', '#4c3a28'], ground: ['#5c6a6e', ['#4c5a5e', '#667478', '#525f63']], sky: 0x6a8294, fog: 0x6a8294 },
      ship: { wall: ['#5c6a7a', '#3a4754'], metal: '#6a7a88', wood: ['#8a7448', '#544828'], ground: ['#6a7680', ['#5c6872', '#7a8690', '#606c76']], sky: 0x8aa0b0, fog: 0x8aa0b0 },
      festival: { wall: ['#a03a30', '#6a2820'], metal: '#b08a40', wood: ['#8a5a30', '#5c3a20'], ground: ['#7a7468', ['#6a6458', '#8a8478', '#7a7468']], sky: 0xd8b890, fog: 0xd8b890 },
    };
    const P = palette[mapId] || palette.dust;
    const wallTex = M.brickTexture(P.wall[0], P.wall[1]);
    const metalTex = M.metalTexture(P.metal);
    const woodTex = M.woodTexture(P.wood[0], P.wood[1]);
    const groundTex = M.groundTexture(P.ground[0], P.ground[1]);
    const wallMat = new T.MeshLambertMaterial({ map: wallTex });
    const metalMat = new T.MeshLambertMaterial({ map: metalTex });
    const woodMat = new T.MeshLambertMaterial({ map: woodTex });

    const floor = new T.Mesh(new T.PlaneGeometry(size * CELL, size * CELL), new T.MeshLambertMaterial({ map: groundTex }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    group.add(floor);

    const wallH = 2.8, crateH = 1.05, metalH = 1.6;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const t = map[y][x];
        if (t === 0) continue;
        let mesh;
        if (t === 1) { mesh = new T.Mesh(boxGeo(CELL, wallH, CELL), wallMat); mesh.position.set(wx(x), wallH / 2, wz(y)); mesh.castShadow = true; mesh.receiveShadow = true; }
        else if (t === 2) { mesh = new T.Mesh(boxGeo(CELL, crateH, CELL), woodMat); mesh.position.set(wx(x), crateH / 2, wz(y)); mesh.castShadow = true; }
        else { mesh = new T.Mesh(boxGeo(CELL, metalH, CELL), metalMat); mesh.position.set(wx(x), metalH / 2, wz(y)); mesh.castShadow = true; }
        group.add(mesh);
      }
    }

    // 新春广场：红灯笼 + 金柱装饰
    if (mapId === 'festival') {
      const lanternMat = lam(0xd03020, { emissive: new T.Color(0xff2a18), emissiveIntensity: 0.55 });
      const goldMat = lam(0xe0b040);
      for (let i = 0; i < 10; i++) {
        const lx = 4 + ((i * 7) % (size - 8));
        const ly = 4 + ((i * 11) % (size - 8));
        if (ly >= size || lx >= size || map[ly][lx] !== 0) continue;
        const pole = new T.Mesh(cylGeo(0.06, 0.07, 3.3, 8), lam(0x5a3020));
        pole.position.set(wx(lx), 1.65, wz(ly)); pole.castShadow = true;
        const lantern = new T.Mesh(sphGeo(0.34, 12), lanternMat);
        lantern.position.set(wx(lx), 2.95, wz(ly));
        const cap = new T.Mesh(cylGeo(0.11, 0.11, 0.09, 8), goldMat);
        cap.position.set(wx(lx), 3.32, wz(ly));
        group.add(pole, lantern, cap);
      }
    }

    // ===== 场景装饰：油桶/木箱堆/轮胎/探照灯/旗帜/集装箱，让地图丰满有辨识度 =====
    const deco = NS.mulberry32(NS.hash32(mapId + '_deco'));
    const pickSpot = () => {
      for (let i = 0; i < 80; i++) {
        const x = 2 + Math.floor(deco() * (size - 4));
        const y = 2 + Math.floor(deco() * (size - 4));
        if (map[y][x] === 0) return { x, y };
      }
      return null;
    };
    function mkBarrel(color) {
      const b = new T.Group();
      const body = new T.Mesh(cylGeo(0.32, 0.32, 0.9, 14), lam(color)); body.position.y = 0.45; body.castShadow = true;
      const r1 = new T.Mesh(cylGeo(0.345, 0.345, 0.06, 14), lam(0x3a3a3e)); r1.position.y = 0.24;
      const r2 = r1.clone(); r2.position.y = 0.68;
      const cap = new T.Mesh(cylGeo(0.14, 0.14, 0.05, 10), lam(0x22242a)); cap.position.y = 0.93;
      b.add(body, r1, r2, cap);
      return b;
    }
    function mkCrateStack() {
      const b = new T.Group();
      const c1 = new T.Mesh(boxGeo(1.0, 0.7, 1.0), woodMat); c1.position.y = 0.35; c1.castShadow = true;
      const c2 = new T.Mesh(boxGeo(0.9, 0.6, 0.9), woodMat); c2.position.set(0.05, 1.0, -0.02); c2.rotation.y = 0.5; c2.castShadow = true;
      b.add(c1, c2);
      return b;
    }
    function mkTire() {
      const t = new T.Mesh(new T.TorusGeometry(0.4, 0.15, 10, 18), lam(0x1c1e22));
      t.rotation.x = Math.PI / 2; t.castShadow = true;
      return t;
    }
    function mkLamp() {
      const b = new T.Group();
      const pole = new T.Mesh(cylGeo(0.05, 0.06, 3.4, 8), lam(0x2a2e34)); pole.position.y = 1.7; pole.castShadow = true;
      const head = new T.Mesh(boxGeo(0.3, 0.16, 0.16), lam(0x3a3e44, { emissive: new T.Color(0xffe0a0), emissiveIntensity: 0.7 })); head.position.set(0.22, 3.42, 0);
      const light = new T.PointLight(0xffe8b0, 0.6, 7); light.position.set(0.22, 3.3, 0);
      b.add(pole, head, light);
      return b;
    }
    // 通用油桶
    for (let i = 0; i < 12; i++) {
      const p = pickSpot(); if (!p) continue;
      const b = mkBarrel(NS.pick([0x7a3a2a, 0x2a4a6e, 0x3a5a34, 0x6e5a2a]));
      b.position.set(wx(p.x), 0, wz(p.y));
      b.rotation.y = deco() * Math.PI * 2;
      group.add(b);
    }
    // 木箱堆
    for (let i = 0; i < 8; i++) {
      const p = pickSpot(); if (!p) continue;
      const c = mkCrateStack();
      c.position.set(wx(p.x), 0, wz(p.y));
      c.rotation.y = deco() * Math.PI * 2;
      group.add(c);
    }
    // 轮胎
    for (let i = 0; i < 6; i++) {
      const p = pickSpot(); if (!p) continue;
      const t = mkTire();
      t.position.set(wx(p.x), 0.2, wz(p.y));
      group.add(t);
    }
    // 探照灯（少量，含点光源）
    for (let i = 0; i < 3; i++) {
      const p = pickSpot(); if (!p) continue;
      const l = mkLamp();
      l.position.set(wx(p.x), 0, wz(p.y));
      group.add(l);
    }
    // 地图特有装饰
    if (mapId === 'ship') {
      // 集装箱堆（蓝/红/灰，货轮甲板）
      const contCols = [0x2a5a8a, 0x8a3a2a, 0x5a6a6e, 0x2a6a4a];
      for (let i = 0; i < 6; i++) {
        const p = pickSpot(); if (!p) continue;
        const c = new T.Mesh(boxGeo(2.2, 2.0, 1.6), lam(NS.pick(contCols)));
        c.position.set(wx(p.x), 1.0, wz(p.y));
        c.rotation.y = deco() * Math.PI * 2; c.castShadow = true; c.receiveShadow = true;
        const rib = new T.Mesh(boxGeo(2.25, 0.12, 1.62), lam(0x33404a)); rib.position.y = 0; c.add(rib);
        group.add(c);
      }
    } else if (mapId === 'festival') {
      // 春联红条 + 金柱 + 地面红毯
      const redMat = lam(0xc02018);
      const goldMat2 = lam(0xe0b040);
      for (let i = 0; i < 6; i++) {
        const p = pickSpot(); if (!p) continue;
        const pillar = new T.Mesh(cylGeo(0.22, 0.24, 3.0, 12), lam(0x8a2a20)); pillar.position.y = 1.5; pillar.castShadow = true;
        const band = new T.Mesh(cylGeo(0.25, 0.25, 0.1, 12), goldMat2); band.position.y = 1.5;
        const top = new T.Mesh(cylGeo(0.28, 0.18, 0.3, 12), goldMat2); top.position.y = 3.05;
        pillar.add(band, top);
        pillar.position.set(wx(p.x), 0, wz(p.y));
        group.add(pillar);
      }
      // 灯笼点光源
      for (let i = 0; i < 4; i++) {
        const p = pickSpot(); if (!p) continue;
        const pl = new T.PointLight(0xff6040, 0.5, 6);
        pl.position.set(wx(p.x), 2.6, wz(p.y));
        group.add(pl);
      }
    } else if (mapId === 'dust') {
      // 沙袋掩体
      for (let i = 0; i < 8; i++) {
        const p = pickSpot(); if (!p) continue;
        const bag = new T.Mesh(boxGeo(1.1, 0.4, 0.5), lam(0x9a8a5a));
        bag.position.set(wx(p.x), 0.2, wz(p.y));
        bag.rotation.y = deco() * Math.PI * 2; bag.castShadow = true;
        group.add(bag);
      }
    }

    const amb = new T.AmbientLight(0x93a4c0, 0.62);
    const hemi = new T.HemisphereLight(P.sky, 0x3a3020, 0.5);
    const sun = new T.DirectionalLight(0xfff2d0, 0.75);
    sun.position.set(18, 28, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -50; sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 50; sun.shadow.camera.bottom = -50;
    sun.shadow.camera.far = 100;
    group.add(amb, hemi, sun);

    return { group, sky: P.sky, fog: P.fog };
  };

  /* ============================================================
   * 人物模型（面朝 +Z，脚底 y=0）
   * ============================================================ */
  const SKIN = 0xd9a066;
  const SKIN_TEX = M.skinTexture();

  function buildHumanoid(o) {
    const root = new T.Group();
    const parts = {};
    const matSkin = lam(o.skin, { map: SKIN_TEX });
    const matPants = lam(o.pants, o.camo ? { map: o.camo } : null);
    const matShirt = lam(o.shirt, o.camo ? { map: o.camo } : null);
    const matVest = lam(o.vest);
    const matHelm = lam(o.helm);
    const matBoot = lam(o.boot);

    // 腿（圆润大腿+小腿，pivot 在髋部）
    parts.legL = new T.Group(); parts.legL.position.set(-0.12, 0.84, 0);
    parts.legR = new T.Group(); parts.legR.position.set(0.12, 0.84, 0);
    [parts.legL, parts.legR].forEach(leg => {
      const thigh = new T.Mesh(cylGeo(0.105, 0.09, 0.42, 14), matPants); thigh.position.y = -0.21;
      const shin = new T.Mesh(cylGeo(0.07, 0.06, 0.42, 14), matPants); shin.position.y = -0.62;
      const knee = new T.Mesh(boxGeo(0.13, 0.09, 0.13), matVest); knee.position.set(0, -0.42, 0.09);
      const boot = new T.Mesh(boxGeo(0.14, 0.1, 0.27), matBoot); boot.position.set(0, -0.84, 0.04);
      leg.add(thigh, shin, knee, boot);
    });
    root.add(parts.legL, parts.legR);

    // 躯干（圆润胸→腰曲线）
    parts.torso = new T.Group(); parts.torso.position.set(0, 1.14, 0);
    const chest = new T.Mesh(cylGeo(0.22, 0.19, 0.44, 14), matShirt); chest.position.y = 0.02;
    const waist = new T.Mesh(cylGeo(0.19, 0.17, 0.2, 14), matShirt); waist.position.y = -0.3;
    parts.torso.add(chest, waist);
    const vest = new T.Mesh(boxGeo(0.42, 0.3, 0.34), matVest); vest.position.set(0, 0.04, 0.04);
    parts.torso.add(vest);
    for (let i = 0; i < 2; i++) {
      const pouch = new T.Mesh(boxGeo(0.08, 0.12, 0.05), matVest);
      pouch.position.set(-0.1 + i * 0.2, -0.08, 0.2); parts.torso.add(pouch);
    }
    // 护颈
    const collar = new T.Mesh(cylGeo(0.16, 0.18, 0.07, 14), matVest); collar.position.set(0, 0.2, 0); parts.torso.add(collar);
    // 肩垫（护肩）
    for (const s of [-1, 1]) {
      const pauld = new T.Mesh(boxGeo(0.13, 0.09, 0.17), matVest);
      pauld.position.set(s * 0.25, 0.18, 0); pauld.rotation.x = -0.25; parts.torso.add(pauld);
    }
    root.add(parts.torso);

    // 手臂（圆润，pivot 在肩，前伸持枪）
    parts.armL = new T.Group(); parts.armL.position.set(-0.27, 1.42, 0);
    parts.armR = new T.Group(); parts.armR.position.set(0.27, 1.42, 0);
    [parts.armL, parts.armR].forEach(arm => {
      const upper = new T.Mesh(cylGeo(0.07, 0.065, 0.3, 14), matShirt); upper.position.y = -0.15;
      const fore = new T.Mesh(cylGeo(0.06, 0.055, 0.28, 14), matShirt); fore.position.y = -0.43;
      const hand = new T.Mesh(sphGeo(0.06, 12), matSkin); hand.position.y = -0.57;
      arm.add(upper, fore, hand);
    });
    parts.armL.rotation.x = -1.0; parts.armR.rotation.x = -1.0;
    root.add(parts.armL, parts.armR);

    // 头（球形 + 半球头盔 + 护目镜）
    parts.head = new T.Group(); parts.head.position.set(0, 1.72, 0);
    const face = new T.Mesh(sphGeo(0.15, 16), matSkin); face.position.set(0, 0, 0);
    parts.head.add(face);
    const helm = new T.Mesh(new T.SphereGeometry(0.17, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matHelm);
    helm.position.set(0, 0.02, 0); parts.head.add(helm);
    const brim = new T.Mesh(boxGeo(0.3, 0.04, 0.13), matHelm); brim.position.set(0, 0.02, 0.15);
    parts.head.add(brim);
    // 耳罩
    for (const s of [-1, 1]) {
      const earcup = new T.Mesh(boxGeo(0.05, 0.1, 0.12), matHelm); earcup.position.set(s * 0.17, 0.0, 0); parts.head.add(earcup);
    }
    const goggle = new T.Mesh(boxGeo(0.2, 0.055, 0.05), lam(0x14181d, { emissive: new T.Color(0x1a2a3a), emissiveIntensity: 0.35 })); goggle.position.set(0, 0.0, 0.11);
    parts.head.add(goggle);
    root.add(parts.head);

    // 枪（双手持握，枪口朝 +Z）
    parts.gun = M.buildGun(o.weaponDef || { cat: 'rifle', id: 'rifle_1', rarity: 0, name: 'M4' });
    parts.gun.position.set(0.13, 1.28, 0.36);
    parts.gun.rotation.y = 0.1;
    parts.gun.scale.setScalar(0.85);
    root.add(parts.gun);

    parts.root = root;
    parts.kind = o.kind;
    return parts;
  }

  M.buildSoldier = function (team) {
    const isA = team === 'a';
    const camo = isA
      ? M.camoTexture('#3a5a42', ['#2f4a36', '#5a6a3a', '#1f3322'])
      : M.camoTexture('#6a4a30', ['#54402a', '#7a5a3a', '#3a3020']);
    const o = {
      kind: 'soldier', team, camo,
      skin: SKIN,
      pants: isA ? 0x33433f : 0x4a3a28,
      boot: 0x23272c,
      shirt: isA ? 0x3a5a42 : 0x6a4a30,
      vest: isA ? 0x1f3b5c : 0x3a2a1a,
      helm: isA ? 0x2c3a34 : 0x4a3a28,
      weaponDef: { cat: 'rifle', id: 'ak47', rarity: 1, name: 'AK47' },
    };
    return buildHumanoid(o);
  };

  M.buildZombie = function () {
    const o = {
      kind: 'zombie',
      skin: 0x6f9a3f,
      pants: 0x2f2a20,
      boot: 0x1c1a16,
      shirt: 0x4a3a26,
      vest: 0x3a2f22,
      helm: 0x2f2a20,
      weaponDef: null,
    };
    const p = buildHumanoid(o);
    p.torso.rotation.x = 0.35;
    p.head.position.z = 0.1;
    p.armL.rotation.x = -1.5; p.armR.rotation.x = -1.5;
    p.armL.position.z = 0.08; p.armR.position.z = 0.08;
    p.root.remove(p.gun);
    const mouth = new T.Mesh(boxGeo(0.2, 0.09, 0.05), lam(0xa02020));
    mouth.position.set(0, -0.06, 0.13); p.head.add(mouth);
    const eyeL = new T.Mesh(sphGeo(0.03, 10), lam(0xff2222));
    eyeL.position.set(-0.06, 0.03, 0.12); p.head.add(eyeL);
    const eyeR = new T.Mesh(sphGeo(0.03, 10), lam(0xff2222));
    eyeR.position.set(0.06, 0.03, 0.12); p.head.add(eyeR);
    for (let i = 0; i < 3; i++) {
      const spike = new T.Mesh(boxGeo(0.04, 0.2, 0.04), lam(0x2f4a1f));
      spike.position.set(-0.08 + i * 0.08, 1.4, -0.16); p.root.add(spike);
    }
    return p;
  };

  /* 把写实军人 GLB 克隆体「感染化」成生化感染者：
   * 保留写实军人制服轮廓，但肤色变灰绿、暗红微光、红眼、红色感染光晕、驼背前倾。 */
  M.stylizeZombie = function (holderClone) {
    holderClone.traverse(o => {
      if (!o.isMesh) return;
      if (o.material && o.material.clone) o.material = o.material.clone();
      const m = o.material;
      if (m.color && m.color.isColor) {
        m.color.multiplyScalar(0.66);            // 稍暗（保留制服轮廓）
        m.color.offsetHSL(0.06, -0.22, 0.0);     // 去饱和、偏灰绿（感染感）
      }
      if (m.emissive && m.emissive.isColor) {
        m.emissive.setHex(0x2a0600);
        m.emissiveIntensity = 0.5;               // 暗红微光
      }
      o.castShadow = true; o.receiveShadow = true;
    });
    // 包围盒：头部位置 + 前方
    const box = new T.Box3().setFromObject(holderClone);
    const size = box.getSize(new T.Vector3());
    const headY = box.max.y - size.y * 0.09;
    const fwdZ = box.max.z + 0.03;
    // 红眼发光
    const eyeMat = new T.MeshBasicMaterial({ color: 0xff2211 });
    for (const sx of [-1, 1]) {
      const eye = new T.Mesh(sphGeo(0.04, 12), eyeMat);
      eye.position.set(sx * 0.055, headY, fwdZ);
      holderClone.add(eye);
    }
    // 红色感染光晕（半透明，局部包裹，Additive 叠加，保持军人轮廓可辨）
    const halo = new T.Mesh(sphGeo(size.y * 0.42, 18), new T.MeshBasicMaterial({ color: 0xff1a00, transparent: true, opacity: 0.08, depthWrite: false, blending: T.AdditiveBlending }));
    halo.position.set(0, box.max.y - size.y * 0.45, 0);
    holderClone.add(halo);
    // 驼背前倾（感染姿态）
    const inner = holderClone.children[0];
    if (inner) inner.rotation.x = 0.22;
    return holderClone;
  };

  /* ============================================================
   * 武器模型（枪口朝 +Z，机匣在 z≈0）
   * ============================================================ */
  const GUN_METAL = 0x23262c;
  const GUN_METAL2 = 0x15171c;
  const GUN_STEEL = 0x3a4046;
  const WOOD = 0x6b4a2a;
  const WOOD2 = 0x543a20;

  function gunBodyColor(w) {
    const r = w.rarity || 0;
    // 普通灰 → 精英绿 → 稀有蓝 → 英雄暗金 → 传说橙金 → 史诗红金
    return [0x2e3238, 0x3a4038, 0x33424f, 0x6b5327, 0x7a5620, 0x5c2a26][r] || 0x2e3238;
  }
  function heroGlow(w) { return (w.rarity || 0) >= 3; }
  // 发光能量材质（枪身灯带/能量纹路）
  function energyMat(color, intensity) {
    return new T.MeshStandardMaterial({ color: color, emissive: new T.Color(color), emissiveIntensity: intensity || 1.0, roughness: 0.3, metalness: 0.4 });
  }
  // 高光金属（枪口/导轨等精细件）
  function chrome(rough) { return new T.MeshStandardMaterial({ color: 0xdfe6ee, roughness: rough || 0.2, metalness: 0.75 }); }

  M.buildGun = function (w) {
    const g = new T.Group();
    const cat = w.cat || 'rifle';
    const rar = w.rarity || 0;
    const isHero = rar >= 3;
    const accent = NS.RARITY ? NS.RARITY[rar].color : '#ffffff';
    const acc = new T.Color(accent);

    // 每把枪基于 id 哈希做独特差异化（皮肤色 / 配件组合）
    const rnd = NS.lcg(NS.hash32(w.id || w.name || 'x'));
    // 皮肤色库：让每把枪主色各不相同（金属军械色系）
    const SKINS = [0x3a4048, 0x4a4a3c, 0x3a3a46, 0x4a3a2c, 0x384430, 0x44302c, 0x2c3a44, 0x4a4630, 0x344048, 0x463a48];
    let body;
    if (isHero) body = new T.Color(0x6b5327);                          // 英雄级暗金
    else if (rar >= 4) body = new T.Color(0x7a5620);                   // 传说橙金
    else {
      body = new T.Color(SKINS[Math.floor(rnd() * SKINS.length)]);     // 每把枪独特皮肤色
      if (rar >= 2) body.lerp(new T.Color(acc), 0.3);                  // 稀有度色融入
    }
    body.offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.2) * 0.1, (rnd() - 0.5) * 0.06);

    // 材质：英雄级更高金属度 + 金色发光；普通武器也保留金属反光与微光纹路
    const matBody = new T.MeshStandardMaterial({ color: body, roughness: isHero ? 0.28 : 0.38, metalness: isHero ? 0.72 : 0.55 });
    const matDark = steel(GUN_METAL2, 0.5, 0.65);
    const matSteel = steel(GUN_STEEL, 0.35, 0.62);
    const matChrome = chrome();
    // 发光能量色：普通青 / 精英绿 / 稀有蓝 / 英雄金 / 传说橙 / 史诗红（鲜明科技感，且亮度高利于 bloom）
    const GLOW_COLORS = [0x55e0ff, 0x4fd17a, 0x4da3ff, 0xffc24d, 0xffb84d, 0xff4d6a];
    const glowColor = new T.Color(GLOW_COLORS[rar] || 0x55e0ff);
    const glowI = isHero ? 1.5 : (rar >= 2 ? 0.9 : 0.7);            // 全部武器都有发光科技纹路
    const matGlow = energyMat(glowColor, glowI);
    const matWood = lam(WOOD); const matWood2 = lam(WOOD2);

    // 差异化配件（每把枪随机组合，保证"每把不一样"）
    const hasSilencer = rnd() < 0.22 && (cat === 'pistol' || cat === 'smg' || cat === 'rifle');
    const hasScope = rnd() < 0.4 && (cat === 'rifle' || cat === 'sniper');
    const hasGrip = rnd() < 0.35 && (cat === 'rifle' || cat === 'smg');
    const hasLaser = rnd() < 0.45 && (cat === 'rifle' || cat === 'smg' || cat === 'pistol');
    const hasHolo = rnd() < 0.3 && cat === 'rifle';

    function box(w2, h2, d2, mat, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(boxGeo(w2, h2, d2), mat); m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      g.add(m); return m;
    }
    function cyl(rt, rb, h, mat, x, y, z, alongZ) {
      const m = new T.Mesh(cylGeo(rt, rb, h, 18), mat); m.position.set(x || 0, y || 0, z || 0);
      if (alongZ) m.rotation.x = Math.PI / 2; g.add(m); return m;
    }
    // 发光能量灯带（沿 Z 的细条，枪身科技感）。用 MeshBasicMaterial 保证第一人称可见、自发光。
    const matGlowCore = new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    function strip(w2, h2, d2, x, y, z) {
      if (glowI <= 0) return;
      box(w2, h2, d2, matGlow, x, y, z);        // 光晕底座（emissive）
      box(w2 * 0.6, h2 * 0.6, d2, matGlowCore, x, y, z); // 核心亮线
    }
    // 枪口发光环（第一人称正前方可见的科技光效）
    function muzzleRing(z, r) {
      if (glowI <= 0) return;
      const ring = new T.Mesh(new T.TorusGeometry(r || 0.04, 0.012, 8, 20), matGlowCore);
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 0, z); g.add(ring);
    }

    switch (cat) {
      case 'sniper': {
        // AWM 狙击：长枪管 + 枪栓 + 瞄准镜 + 托腮枪托 + 两脚架
        box(0.09, 0.1, 0.44, matBody, 0, 0, 0);                 // 机匣
        box(0.07, 0.07, 0.2, matDark, 0, -0.04, 0.05);          // 下机匣
        cyl(0.026, 0.026, 0.85, matSteel, 0, 0, 0.64, true);    // 长枪管
        cyl(0.03, 0.03, 0.09, matChrome, 0, 0, 1.06, true);     // 制退器（高光）
        box(0.05, 0.05, 0.06, matChrome, 0.05, 0.02, -0.12);    // 枪栓
        box(0.06, 0.1, 0.28, matWood, 0, -0.05, -0.28);         // 枪托
        box(0.09, 0.05, 0.16, matWood2, 0, 0.05, -0.34);        // 托腮板
        cyl(0.035, 0.035, 0.34, matDark, 0, 0.12, 0.02, true);  // 瞄准镜管
        cyl(0.05, 0.05, 0.08, matChrome, 0, 0.12, 0.2, true);   // 物镜
        cyl(0.045, 0.045, 0.06, matChrome, 0, 0.12, -0.16, true);// 目镜
        box(0.05, 0.16, 0.07, matDark, 0, -0.12, 0.1, -0.15);   // 握把
        box(0.04, 0.04, 0.3, matDark, 0, 0.075, -0.05);         // 导轨
        box(0.04, 0.16, 0.03, matDark, -0.12, -0.14, 0.5);      // 两脚架 L
        box(0.04, 0.16, 0.03, matDark, 0.12, -0.14, 0.5);       // 两脚架 R
        box(0.05, 0.09, 0.08, matDark, 0, -0.1, -0.1);          // 弹匣
        strip(0.02, 0.012, 0.4, 0.046, 0.062, 0);               // 机匣顶能量纹
        strip(0.012, 0.02, 0.4, 0, 0, 0);                        // 侧面能量纹
        muzzleRing(1.08, 0.034);
        break;
      }
      case 'shotgun': {
        // 泵动霰弹枪：粗枪管 + 弹仓 + 木质泵 + 木托
        box(0.08, 0.09, 0.38, matBody, 0, 0, 0);
        cyl(0.034, 0.034, 0.55, matSteel, 0, 0, 0.46, true);    // 枪管
        cyl(0.028, 0.028, 0.42, matDark, 0, -0.04, 0.4, true);  // 弹仓管
        cyl(0.032, 0.032, 0.05, matChrome, 0, 0, 0.74, true);   // 枪口
        box(0.07, 0.06, 0.18, matWood, 0, -0.02, 0.16);         // 木泵
        box(0.07, 0.1, 0.26, matWood2, 0, -0.04, -0.26);        // 木托
        box(0.05, 0.13, 0.07, matDark, 0, -0.11, 0.1, -0.15);   // 握把
        strip(0.018, 0.012, 0.34, 0, 0.05, 0);
        break;
      }
      case 'mg': {
        // M249 轻机枪：粗枪管 + 弹链盒 + 提把 + 两脚架
        box(0.11, 0.13, 0.5, matBody, 0, 0, 0);
        cyl(0.034, 0.034, 0.7, matSteel, 0, 0, 0.58, true);
        cyl(0.036, 0.036, 0.05, matChrome, 0, 0, 0.94, true);   // 枪口
        box(0.1, 0.13, 0.32, matDark, 0, 0.09, -0.03);          // 弹链盒
        box(0.05, 0.05, 0.24, matDark, 0, 0.15, 0.02);          // 提把
        box(0.04, 0.22, 0.04, matDark, -0.13, -0.15, 0.45);     // 两脚架 L
        box(0.04, 0.22, 0.04, matDark, 0.13, -0.15, 0.45);      // 两脚架 R
        box(0.06, 0.14, 0.08, matDark, 0, -0.12, 0.08, -0.15);  // 握把
        strip(0.02, 0.014, 0.46, 0, 0.075, 0);
        strip(0.014, 0.02, 0.46, 0, 0, 0);
        break;
      }
      case 'smg': {
        if (w.name && (w.name.indexOf('P90') >= 0 || w.name.indexOf('PP90') >= 0)) {
          // P90 bullpup
          box(0.13, 0.15, 0.42, matBody, 0, 0, 0);
          cyl(0.022, 0.022, 0.26, matSteel, 0, 0, 0.32, true);
          cyl(0.024, 0.024, 0.04, matChrome, 0, 0, 0.46, true);
          box(0.07, 0.06, 0.3, matDark, 0, 0.12, 0);            // 顶部弹匣
          box(0.06, 0.12, 0.08, matDark, 0, -0.1, 0.1, -0.15);
          strip(0.02, 0.012, 0.4, 0.066, 0.05, 0);
        } else {
          // MP5 风格
          box(0.08, 0.1, 0.36, matBody, 0, 0, 0);
          cyl(0.02, 0.02, 0.38, matSteel, 0, 0, 0.35, true);
          cyl(0.02, 0.02, 0.06, matChrome, 0, 0, 0.56, true);  // 消焰器
          box(0.05, 0.15, 0.09, matDark, 0, -0.1, -0.02);      // 直弹匣
          box(0.05, 0.12, 0.06, matDark, 0, -0.1, 0.1, -0.15); // 握把
          box(0.05, 0.06, 0.2, matDark, 0, 0.03, -0.26);       // 折叠托
          strip(0.016, 0.012, 0.32, 0, 0.06, 0);
        }
        break;
      }
      case 'pistol': {
        const isDeagle = w.name && w.name.indexOf('沙漠') >= 0;
        const slide = isDeagle ? steel(0xaab4c0, 0.3, 0.95) : matBody;
        box(0.06, 0.07, isDeagle ? 0.26 : 0.2, slide, 0, 0, 0);   // 套筒
        cyl(0.02, 0.02, 0.08, matChrome, 0, 0, isDeagle ? 0.16 : 0.13, true); // 枪管
        box(0.055, 0.14, 0.08, matDark, 0, -0.09, -0.02, -0.22);  // 握把
        box(0.03, 0.05, 0.02, matChrome, 0, 0.05, 0.04);          // 准星
        box(0.05, 0.03, 0.02, matChrome, 0, 0.05, -0.09);         // 照门
        strip(0.014, 0.012, 0.16, 0, 0.05, 0);
        break;
      }
      case 'melee': {
        const n = w.name || '';
        if (n.indexOf('太刀') >= 0 || n.indexOf('军刀') >= 0 || n.indexOf('弯刀') >= 0 || n.indexOf('青龙') >= 0 || n.indexOf('镰刀') >= 0) {
          const blade = new T.Mesh(boxGeo(0.05, 0.55, 0.02), steel(0xd4dee8, 0.22, 0.98));
          blade.position.set(0, 0.32, 0); blade.rotation.z = 0.25; g.add(blade);
          strip(0.012, 0.5, 0.024, 0, 0.32, 0);                    // 刀身能量纹
          box(0.04, 0.22, 0.04, lam(0x2a2a26), 0, -0.12, 0);
          box(0.1, 0.04, 0.05, matSteel, 0, -0.02, 0);
        } else if (n.indexOf('斧') >= 0) {
          box(0.05, 0.4, 0.05, matWood, 0, -0.15, 0);
          box(0.3, 0.16, 0.06, steel(0x8a94a0), 0, 0.1, 0);
          strip(0.02, 0.1, 0.08, 0, 0.1, 0);
        } else {
          const blade = new T.Mesh(boxGeo(0.035, 0.26, 0.02), steel(0xd4dee8, 0.22, 0.98));
          blade.position.set(0, 0.18, 0); g.add(blade);
          strip(0.01, 0.22, 0.024, 0, 0.18, 0);
          box(0.045, 0.14, 0.045, lam(0x2a2a26), 0, -0.05, 0);
        }
        break;
      }
      case 'grenade': {
        const bd = new T.Mesh(sphGeo(0.09, 18), lam(0x4a5a44)); bd.position.set(0, 0, 0); g.add(bd);
        cyl(0.02, 0.02, 0.05, matChrome, 0, 0.1, 0);
        box(0.04, 0.05, 0.02, matChrome, 0, 0.14, 0);
        if (glowI > 0) { const ring = new T.Mesh(new T.TorusGeometry(0.1, 0.012, 8, 20), matGlow); g.add(ring); }
        break;
      }
      case 'rifle':
      default: {
        const isAK = w.name && (w.name.indexOf('AK') >= 0 || w.id === 'ak47');
        box(0.08, 0.08, 0.5, matBody, 0, 0.02, 0);                 // 上机匣
        box(0.07, 0.06, 0.36, matDark, 0, -0.04, 0);               // 下机匣
        cyl(0.024, 0.024, isAK ? 0.42 : 0.4, matSteel, 0, 0.02, isAK ? 0.42 : 0.4, true); // 枪管
        cyl(0.028, 0.028, 0.06, matChrome, 0, 0.02, isAK ? 0.62 : 0.6, true); // 枪口装置
        if (isAK) {
          box(0.08, 0.08, 0.26, matWood, 0, 0, 0.24);              // 木护木
          box(0.07, 0.09, 0.24, matWood2, 0, 0.02, -0.3);          // 木托
          box(0.05, 0.14, 0.1, lam(0x4a3a28), 0, -0.12, -0.02);    // 弹匣直段
          box(0.05, 0.09, 0.1, lam(0x4a3a28), 0, -0.19, 0.05, 0.5);// 弹匣前倾段
        } else {
          box(0.075, 0.07, 0.24, matDark, 0, 0, 0.2);              // 护木
          box(0.03, 0.03, 0.34, matDark, 0, 0.08, 0.02);           // 皮轨
          box(0.05, 0.15, 0.09, matDark, 0, -0.11, -0.02, 0.1);    // 直弹匣
          box(0.06, 0.08, 0.22, matDark, 0, 0.02, -0.26);          // 枪托
          box(0.07, 0.1, 0.04, matDark, 0, 0.02, -0.36);           // 托垫
        }
        box(0.05, 0.13, 0.07, matDark, 0, -0.1, 0.12, -0.15);      // 握把
        box(0.035, 0.05, 0.03, matChrome, 0, 0.08, isAK ? 0.6 : 0.58); // 准星
        // 机匣顶能量纹路 + 侧面
        strip(0.02, 0.012, 0.46, 0, 0.075, 0);
        strip(0.012, 0.02, 0.46, 0, 0, 0);
        muzzleRing(isAK ? 0.64 : 0.62, 0.036);
        if (hasScope) { cyl(0.03, 0.03, 0.2, matDark, 0, 0.13, 0.02, true); cyl(0.036, 0.036, 0.04, matChrome, 0, 0.13, 0.13, true); }
        if (hasHolo) { box(0.04, 0.04, 0.06, matDark, 0, 0.12, -0.02); box(0.03, 0.03, 0.01, matGlow, 0, 0.12, 0.015); }
        if (hasSilencer) { cyl(0.03, 0.03, 0.22, matDark, 0, 0.02, 0.72, true); }
        if (hasGrip) box(0.04, 0.1, 0.04, matDark, 0, -0.11, 0.26);
        if (hasLaser) { const ls = new T.Mesh(boxGeo(0.03, 0.03, 0.07), matDark); ls.position.set(0.03, -0.06, 0.28); g.add(ls); const lp = new T.Mesh(sphGeo(0.012, 8), matGlow); lp.position.set(0.03, -0.06, 0.32); g.add(lp); }
        break;
      }
    }

    // 稀有度装饰条 + 英雄级金色光效
    if (rar > 0) box(0.018, 0.018, 0.5, energyMat(acc, 0.9), 0.055, 0.05, 0);
    if (isHero) {
      // 英雄级：金色包边光晕 + 强发光能量环
      const halo = new T.Mesh(sphGeo(0.2, 16), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending }));
      halo.position.set(0, 0, 0.1); g.add(halo);
      const ring = new T.Mesh(new T.TorusGeometry(0.14, 0.012, 8, 24), energyMat(glowColor, 1.6));
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 0, 0.05); g.add(ring);
    }

    g.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; } });
    return g;
  };
  /* ============================================================
   * 外部 GLB 模型加载（写实军人，AI 生成）
   * ============================================================ */
  M.soldierGltf = null;
  M.loadSoldierGltf = function (url, cb) {
    if (M.soldierGltf) { if (cb) cb(M.soldierGltf); return; }
    if (!T.GLTFLoader) { if (cb) cb(null); return; }
    const loader = new T.GLTFLoader();
    loader.load(url, (gltf) => {
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      const size = box.getSize(new T.Vector3());
      if (size.y <= 0) { if (cb) cb(null); return; }
      const scale = 1.8 / size.y; // 目标身高 1.8 游戏单位
      // 用容器 Group 承载「缩放 + 脚底落地」，保留模型内部 node 旋转不变。
      // 这样 clone 后 holder 的 scale/position 都是默认值，游戏帧里设置 holder 位置不会破坏适配。
      const holder = new T.Group();
      model.scale.setScalar(scale);
      model.position.y = -box.min.y * scale;   // 脚底落到 y=0
      model.position.x = -box.getCenter(new T.Vector3()).x * scale;
      model.position.z = -box.getCenter(new T.Vector3()).z * scale;
      model.updateMatrixWorld(true);
      model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      holder.add(model);
      M.soldierGltf = holder;
      if (cb) cb(holder);
    }, undefined, () => { if (cb) cb(null); });
  };

})();
