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
      ship: { wall: ['#7a8690', '#4c545c'], metal: '#5c6a76', wood: ['#8a7448', '#544828'], ground: ['#7a8088', ['#6a7078', '#848a92', '#707680']], sky: 0x8a9aa8, fog: 0x8a9aa8 },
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

    const amb = new T.AmbientLight(0x93a4c0, 0.62);
    const hemi = new T.HemisphereLight(P.sky, 0x3a3020, 0.5);
    const sun = new T.DirectionalLight(0xfff2d0, 0.95);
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
    return [0x2e3238, 0x3a4038, 0x33424f, 0x4a3a66, 0x5c4a30, 0x4a2f3a][r] || 0x2e3238;
  }
  function heroGlow(w) { return (w.rarity || 0) >= 3; }

  M.buildGun = function (w) {
    const g = new T.Group();
    const cat = w.cat || 'rifle';
    const body = gunBodyColor(w);
    const glow = heroGlow(w);
    const accent = NS.RARITY ? NS.RARITY[w.rarity || 0].color : '#ffffff';
    const matBody = steel(body, 0.5, 0.6);
    const matDark = steel(GUN_METAL2, 0.5, 0.7);
    const matSteel = steel(GUN_STEEL, 0.45, 0.8);

    const rnd = NS.lcg(NS.hash32(w.id || w.name || 'x'));
    const hasSilencer = rnd() < 0.18 && (cat === 'pistol' || cat === 'smg' || cat === 'rifle');
    const hasScope = rnd() < 0.3 && (cat === 'rifle' || cat === 'sniper');
    const hasGrip = rnd() < 0.3 && (cat === 'rifle' || cat === 'smg');

    function box(w2, h2, d2, mat, x, y, z, rx) {
      const m = new T.Mesh(boxGeo(w2, h2, d2), mat); m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; g.add(m); return m;
    }
    function cyl(rt, rb, h, mat, x, y, z, alongZ) {
      const m = new T.Mesh(cylGeo(rt, rb, h, 14), mat); m.position.set(x || 0, y || 0, z || 0);
      if (alongZ) m.rotation.x = Math.PI / 2; g.add(m); return m;
    }

    switch (cat) {
      case 'sniper': {
        // AWM 狙击：长枪管 + 枪栓 + 瞄准镜 + 托腮枪托 + 两脚架
        box(0.09, 0.1, 0.42, matBody, 0, 0, 0);           // 机匣
        box(0.07, 0.07, 0.2, matDark, 0, -0.04, 0.05);   // 下机匣
        cyl(0.026, 0.026, 0.85, matSteel, 0, 0, 0.63, true); // 长枪管
        cyl(0.034, 0.034, 0.09, matDark, 0, 0, 1.05, true);  // 制退器
        box(0.05, 0.05, 0.06, matSteel, 0.05, 0.02, -0.12);  // 枪栓
        box(0.06, 0.1, 0.28, 0x3a4a36, 0, -0.05, -0.28);      // 绿枪托
        box(0.09, 0.05, 0.16, 0x3a4a36, 0, 0.05, -0.34);      // 托腮板
        cyl(0.035, 0.035, 0.34, matDark, 0, 0.12, 0.02, true); // 瞄准镜管
        cyl(0.05, 0.05, 0.08, matSteel, 0, 0.12, 0.2, true);   // 物镜
        cyl(0.045, 0.045, 0.06, matSteel, 0, 0.12, -0.16, true); // 目镜
        box(0.05, 0.16, 0.07, matDark, 0, -0.12, 0.1, -0.15); // 握把
        box(0.04, 0.04, 0.3, matDark, 0, 0.075, -0.05);       // 导轨
        box(0.04, 0.16, 0.03, matDark, -0.12, -0.14, 0.5);    // 两脚架 L
        box(0.04, 0.16, 0.03, matDark, 0.12, -0.14, 0.5);     // 两脚架 R
        box(0.05, 0.09, 0.08, matDark, 0, -0.1, -0.1);        // 弹匣
        break;
      }
      case 'shotgun': {
        // 泵动霰弹枪：粗枪管 + 弹仓 + 木质泵 + 木托
        box(0.08, 0.09, 0.36, matBody, 0, 0, 0);
        cyl(0.034, 0.034, 0.55, matSteel, 0, 0, 0.45, true); // 枪管
        cyl(0.028, 0.028, 0.42, matDark, 0, -0.04, 0.4, true); // 弹仓管
        box(0.07, 0.06, 0.18, WOOD, 0, -0.02, 0.16);          // 木泵
        box(0.07, 0.1, 0.26, WOOD2, 0, -0.04, -0.26);          // 木托
        box(0.05, 0.13, 0.07, matDark, 0, -0.11, 0.1, -0.15); // 握把
        break;
      }
      case 'mg': {
        // M249 轻机枪：粗枪管 + 弹链盒 + 提把 + 两脚架
        box(0.11, 0.13, 0.5, matBody, 0, 0, 0);
        cyl(0.034, 0.034, 0.7, matSteel, 0, 0, 0.58, true);
        box(0.1, 0.13, 0.32, 0x3f4a33, 0, 0.09, -0.03);      // 弹链盒
        box(0.05, 0.05, 0.24, matDark, 0, 0.15, 0.02);       // 提把
        box(0.04, 0.22, 0.04, matDark, -0.13, -0.15, 0.45);  // 两脚架 L
        box(0.04, 0.22, 0.04, matDark, 0.13, -0.15, 0.45);   // 两脚架 R
        box(0.06, 0.14, 0.08, matDark, 0, -0.12, 0.08, -0.15); // 握把
        break;
      }
      case 'smg': {
        if (w.name && (w.name.indexOf('P90') >= 0 || w.name.indexOf('PP90') >= 0)) {
          // P90 bullpup
          box(0.13, 0.15, 0.42, matBody, 0, 0, 0);
          cyl(0.022, 0.022, 0.26, matSteel, 0, 0, 0.32, true);
          box(0.07, 0.06, 0.3, matDark, 0, 0.12, 0);        // 顶部弹匣
          box(0.06, 0.12, 0.08, matDark, 0, -0.1, 0.1, -0.15);
        } else {
          // MP5 风格
          box(0.08, 0.1, 0.36, matBody, 0, 0, 0);
          cyl(0.02, 0.02, 0.38, matSteel, 0, 0, 0.35, true);
          cyl(0.018, 0.018, 0.06, matDark, 0, 0, 0.56, true); // 消焰器
          box(0.05, 0.15, 0.09, matDark, 0, -0.1, -0.02);   // 直弹匣
          box(0.05, 0.12, 0.06, matDark, 0, -0.1, 0.1, -0.15); // 握把
          box(0.05, 0.06, 0.2, matDark, 0, 0.03, -0.26);    // 折叠托
        }
        break;
      }
      case 'pistol': {
        const isDeagle = w.name && w.name.indexOf('沙漠') >= 0;
        const slide = isDeagle ? steel(0x9aa4b0, 0.35, 0.9) : matBody;
        box(0.06, 0.07, isDeagle ? 0.24 : 0.2, slide, 0, 0, 0); // 套筒
        cyl(0.02, 0.02, 0.08, matSteel, 0, 0, isDeagle ? 0.15 : 0.13, true); // 枪管
        box(0.055, 0.14, 0.08, matDark, 0, -0.09, -0.02, -0.22); // 握把
        box(0.03, 0.05, 0.02, matSteel, 0, 0.05, 0.04);      // 准星
        box(0.05, 0.03, 0.02, matSteel, 0, 0.05, -0.09);     // 照门
        break;
      }
      case 'melee': {
        const n = w.name || '';
        if (n.indexOf('太刀') >= 0 || n.indexOf('军刀') >= 0 || n.indexOf('弯刀') >= 0 || n.indexOf('青龙') >= 0 || n.indexOf('镰刀') >= 0) {
          const blade = new T.Mesh(boxGeo(0.05, 0.55, 0.02), steel(0xc8d2dc, 0.3, 0.95));
          blade.position.set(0, 0.32, 0); blade.rotation.z = 0.25; g.add(blade);
          box(0.04, 0.22, 0.04, lam(0x2a2a26), 0, -0.12, 0);
          box(0.1, 0.04, 0.05, matSteel, 0, -0.02, 0);
        } else if (n.indexOf('斧') >= 0) {
          box(0.05, 0.4, 0.05, lam(WOOD), 0, -0.15, 0);
          box(0.3, 0.16, 0.06, steel(0x6a7480), 0, 0.1, 0);
        } else {
          const blade = new T.Mesh(boxGeo(0.035, 0.26, 0.02), steel(0xc8d2dc, 0.3, 0.95));
          blade.position.set(0, 0.18, 0); g.add(blade);
          box(0.045, 0.14, 0.045, lam(0x2a2a26), 0, -0.05, 0);
        }
        break;
      }
      case 'grenade': {
        const bd = new T.Mesh(sphGeo(0.09, 16), lam(0x3a4a3a)); bd.position.set(0, 0, 0); g.add(bd);
        cyl(0.02, 0.02, 0.05, matSteel, 0, 0.1, 0);
        box(0.04, 0.05, 0.02, matSteel, 0, 0.14, 0);
        break;
      }
      case 'rifle':
      default: {
        const isAK = w.name && (w.name.indexOf('AK') >= 0 || w.id === 'ak47');
        box(0.08, 0.08, 0.5, matBody, 0, 0.02, 0);          // 上机匣
        box(0.07, 0.06, 0.36, matDark, 0, -0.04, 0);        // 下机匣
        cyl(0.024, 0.024, isAK ? 0.42 : 0.4, matSteel, 0, 0.02, isAK ? 0.42 : 0.4, true); // 枪管
        cyl(0.03, 0.03, 0.05, matDark, 0, 0.02, isAK ? 0.62 : 0.6, true); // 枪口装置
        if (isAK) {
          // AK：木护木 + 木托 + 弯弹匣
          box(0.08, 0.08, 0.26, lam(WOOD), 0, 0, 0.24);     // 木护木
          box(0.07, 0.09, 0.24, lam(WOOD2), 0, 0.02, -0.3); // 木托
          box(0.05, 0.14, 0.1, lam(0x3a2a20), 0, -0.12, -0.02); // 弹匣直段
          box(0.05, 0.09, 0.1, lam(0x3a2a20), 0, -0.19, 0.05, 0.5); // 弹匣前倾段
        } else {
          // M4：皮轨护木 + 直弹匣 + 伸缩托
          box(0.075, 0.07, 0.24, matDark, 0, 0, 0.2);       // 护木
          box(0.03, 0.03, 0.34, matDark, 0, 0.08, 0.02);    // 皮轨
          box(0.05, 0.15, 0.09, matDark, 0, -0.11, -0.02, 0.1); // 直弹匣
          box(0.06, 0.08, 0.22, matDark, 0, 0.02, -0.26);   // 枪托
          box(0.07, 0.1, 0.04, matDark, 0, 0.02, -0.36);    // 托垫
        }
        box(0.05, 0.13, 0.07, matDark, 0, -0.1, 0.12, -0.15); // 握把
        box(0.035, 0.05, 0.03, matSteel, 0, 0.08, isAK ? 0.6 : 0.58); // 准星
        if (hasScope) { cyl(0.03, 0.03, 0.2, matDark, 0, 0.13, 0.02, true); }
        if (hasSilencer) { cyl(0.028, 0.028, 0.2, matDark, 0, 0.02, 0.7, true); }
        if (hasGrip) box(0.04, 0.1, 0.04, matDark, 0, -0.11, 0.26);
        break;
      }
    }

    // 稀有度装饰条 + 英雄级光效
    if (w.rarity > 0) box(0.018, 0.018, 0.5, lam(accent, { emissive: new T.Color(accent), emissiveIntensity: 0.6 }), 0.055, 0.05, 0);
    if (glow) {
      const halo = new T.Mesh(sphGeo(0.18, 14), new T.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.22, depthWrite: false }));
      halo.position.set(0, 0, 0.1); g.add(halo);
    }

    g.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; } });
    return g;
  };
})();
