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
  // 真·圆角盒（RoundedBox）：8 个角全部圆润，彻底告别方块感。
  // 原理：细分 BoxGeometry，将顶点按到最近边的距离向中心收缩，形成倒角。
  function rboxGeo(w, h, d, r, seg) {
    const sg = seg || 6;
    const k = 'rb' + w + 'x' + h + 'x' + d + 'x' + r + 'x' + sg;
    if (_geo[k]) return _geo[k];
    const g = new T.BoxGeometry(w, h, d, sg, sg, sg);
    const pos = g.attributes.position;
    const hw = w / 2, hh = h / 2, hd = d / 2;
    const rr = Math.min(r, Math.min(hw, hh, hd) * 0.9);
    const v = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const ax = Math.abs(v.x), ay = Math.abs(v.y), az = Math.abs(v.z);
      const dx = Math.max(0, ax - (hw - rr));
      const dy = Math.max(0, ay - (hh - rr));
      const dz = Math.max(0, az - (hd - rr));
      const over = (dx > 0 ? 1 : 0) + (dy > 0 ? 1 : 0) + (dz > 0 ? 1 : 0);
      if (over >= 2) {
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (len > 0) {
          const k2 = rr / len;
          v.x = (v.x > 0 ? 1 : -1) * (hw - rr + dx * k2);
          v.y = (v.y > 0 ? 1 : -1) * (hh - rr + dy * k2);
          v.z = (v.z > 0 ? 1 : -1) * (hd - rr + dz * k2);
        }
      }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    _geo[k] = g;
    return g;
  }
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
    // canvas 存的是 sRGB 颜色，必须显式声明，否则被当线性值导致画面惨白/过曝
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) t.colorSpace = T.SRGBColorSpace;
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
    const S = 256;
    const c = cv(S, S), g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, S, S);
    // 底层大块色斑（泥土/水泥的不均匀色差）
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * S, y = Math.random() * S, r = 18 + Math.random() * 54;
      g.fillStyle = speck[Math.floor(Math.random() * speck.length)];
      g.globalAlpha = 0.18 + Math.random() * 0.22;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1;
    // 细裂纹 / 划痕
    g.strokeStyle = 'rgba(0,0,0,0.16)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      let x = Math.random() * S, y = Math.random() * S;
      g.beginPath(); g.moveTo(x, y);
      const seg = 3 + Math.floor(Math.random() * 4);
      for (let s = 0; s < seg; s++) { x += (Math.random() - 0.5) * 46; y += (Math.random() - 0.5) * 46; g.lineTo(x, y); }
      g.stroke();
    }
    // 碎石 / 砂砾噪点
    for (let i = 0; i < 900; i++) {
      g.fillStyle = speck[Math.floor(Math.random() * speck.length)];
      g.globalAlpha = 0.3 + Math.random() * 0.5;
      const s = 1 + Math.random() * 3;
      g.fillRect(Math.random() * S, Math.random() * S, s, s);
    }
    g.globalAlpha = 1;
    noiseOn(g, S, S, 22);
    return texOf(c, 22, 22);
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
  // 枪械金属纹理：金属拉丝 + 磨损划痕 + 高光，告别纯色塑料感
  M.gunMetalTexture = function (baseHex) {
    const c = cv(128, 128), g = c.getContext('2d');
    const base = new T.Color(baseHex);
    g.fillStyle = '#' + base.getHexString(); g.fillRect(0, 0, 128, 128);
    // 金属拉丝（横向细线）
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * 128;
      const a = 0.03 + Math.random() * 0.06;
      g.fillStyle = 'rgba(255,255,255,' + a + ')';
      g.fillRect(0, y, 128, 1);
    }
    // 暗色拉丝
    for (let i = 0; i < 60; i++) {
      const y = Math.random() * 128;
      g.fillStyle = 'rgba(0,0,0,' + (0.05 + Math.random() * 0.08) + ')';
      g.fillRect(0, y, 128, 1);
    }
    // 磨损划痕（随机短线）
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.06 + Math.random() * 0.1) + ')';
      g.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 10, 1);
    }
    // 边缘暗角磨损
    for (let i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(0,0,0,0.10)';
      g.fillRect(0, Math.random() * 128, 128, 1 + Math.random() * 2);
    }
    noiseOn(g, 128, 128, 10);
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
      dust: { wall: ['#b9a075', '#6e5c40'], metal: '#677482', wood: ['#9a7448', '#5c4528'], ground: ['#c4ac7e', ['#a89060', '#d0b98a', '#8f7a52', '#b89f72']], sky: 0x4a8fd0, fog: 0xa8bfd0 },
      factory: { wall: ['#8a8f96', '#4a4f56'], metal: '#5c6874', wood: ['#8f7c54', '#584a32'], ground: ['#7d838a', ['#656c74', '#989fa6', '#707780', '#888e95']], sky: 0x6a90b8, fog: 0x9aa8b4 },
      lab: { wall: ['#7a8a96', '#3f4e5a'], metal: '#556472', wood: ['#8f704e', '#50402c'], ground: ['#78878c', ['#606e74', '#96a4a8', '#6c7a80', '#849296']], sky: 0x4a86b8, fog: 0x8fa8bd },
      ship: { wall: ['#7a8898', '#3f4c58'], metal: '#7a8a98', wood: ['#9a8050', '#5c4c2c'], ground: ['#828e98', ['#6c7882', '#a0acb6', '#74808a', '#909aa4']], sky: 0x5a9fd0, fog: 0x9db8cc },
      festival: { wall: ['#b84838', '#7a3024'], metal: '#c89a48', wood: ['#9a6a3a', '#6a4428'], ground: ['#938d7e', ['#7a7468', '#ada797', '#868073', '#9c9688']], sky: 0xd8965c, fog: 0xe0ac7c },
    };
    const P = palette[mapId] || palette.dust;
    const wallTex = M.brickTexture(P.wall[0], P.wall[1]);
    const metalTex = M.metalTexture(P.metal);
    const woodTex = M.woodTexture(P.wood[0], P.wood[1]);
    const groundTex = M.groundTexture(P.ground[0], P.ground[1]);
    // PBR 材质：响应光照/阴影/环境反射，画面更有立体感（文档 1.1 画质标准）
    const wallMat = new T.MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0.05 });
    const metalMat = new T.MeshStandardMaterial({ map: metalTex, roughness: 0.55, metalness: 0.55 });
    const woodMat = new T.MeshStandardMaterial({ map: woodTex, roughness: 0.85, metalness: 0.05 });

    const floor = new T.Mesh(new T.PlaneGeometry(size * CELL, size * CELL), new T.MeshStandardMaterial({ map: groundTex, roughness: 0.95, metalness: 0.02 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0);
    floor.receiveShadow = true;
    group.add(floor);

    const wallH = 2.8, crateH = 1.05, metalH = 1.6;
    // 【建筑化墙面】压顶/腰线/踢脚材质：给裸方块加建筑层次，消除"迷你世界格子感"
    const capMat = new T.MeshStandardMaterial({ color: new T.Color(P.wall[1]).multiplyScalar(0.8), roughness: 0.85, metalness: 0.1 });
    const trimMat = new T.MeshStandardMaterial({ color: new T.Color(P.wall[0]).multiplyScalar(1.15), roughness: 0.8, metalness: 0.08 });
    const windowMat = new T.MeshStandardMaterial({ color: 0x0c1620, roughness: 0.18, metalness: 0.7, emissive: new T.Color(P.sky), emissiveIntensity: 0.18 });
    const mullionMat = new T.MeshStandardMaterial({ color: new T.Color(P.wall[1]).multiplyScalar(0.9), roughness: 0.7, metalness: 0.2 });
    const sillMat = new T.MeshStandardMaterial({ color: new T.Color(P.wall[0]).multiplyScalar(0.92), roughness: 0.85, metalness: 0.05 });
    const isWall = (yy, xx) => yy >= 0 && yy < size && xx >= 0 && xx < size && map[yy][xx] === 1;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const t = map[y][x];
        if (t === 0) continue;
        const px = wx(x), pz = wz(y);
        if (t === 1) {
          // 墙体主体（圆角盒，弱化硬棱）
          const mesh = new T.Mesh(rboxGeo(CELL * 0.995, wallH, CELL * 0.995, 0.06, 3), wallMat);
          mesh.position.set(px, wallH / 2, pz); mesh.castShadow = true; mesh.receiveShadow = true;
          group.add(mesh);
          // 顶面压顶条（凸出的檐口，打破格子平顶）
          const cap = new T.Mesh(boxGeo(CELL * 1.04, 0.14, CELL * 1.04), capMat);
          cap.position.set(px, wallH + 0.02, pz); cap.castShadow = true; group.add(cap);
          // 腰线（墙高中部横向装饰带）
          const belt = new T.Mesh(boxGeo(CELL * 1.01, 0.09, CELL * 1.01), trimMat);
          belt.position.set(px, wallH * 0.55, pz); group.add(belt);
          // 踢脚线
          const base = new T.Mesh(boxGeo(CELL * 1.015, 0.18, CELL * 1.015), capMat);
          base.position.set(px, 0.09, pz); group.add(base);
          // 外露面窗洞：深色玻璃 + 石材窗框 + 十字窗棂 + 窗台，真正的建筑开窗
          const faces = [[0, 1, 'n'], [0, -1, 's'], [1, 0, 'e'], [-1, 0, 'w']];
          for (const [dx, dy, dir] of faces) {
            if (isWall(y + dy, x + dx)) continue; // 相邻是墙则不露面
            const alongZ = (dir === 'n' || dir === 's');
            const sign = (dir === 'n' || dir === 'e') ? 1 : -1;
            const surf = alongZ ? pz + sign * CELL / 2 : px + sign * CELL / 2;
            const wy = wallH * 0.62;
            const win = new T.Group();
            // 窗框（外凸石材）
            const fr = new T.Mesh(boxGeo(1.08, 1.12, 0.12), mullionMat);
            fr.castShadow = true;
            // 玻璃（凹陷）
            const glass = new T.Mesh(boxGeo(0.88, 0.92, 0.06), windowMat);
            glass.position.z = sign * 0.05;
            // 十字窗棂
            const barV = new T.Mesh(boxGeo(0.06, 0.92, 0.08), mullionMat); barV.position.z = sign * 0.09;
            const barH = new T.Mesh(boxGeo(0.88, 0.06, 0.08), mullionMat); barH.position.z = sign * 0.09;
            // 窗台（外凸）
            const sill = new T.Mesh(boxGeo(1.2, 0.12, 0.26), sillMat);
            sill.position.set(0, -0.6, sign * 0.12); sill.castShadow = true;
            win.add(fr, glass, barV, barH, sill);
            if (alongZ) {
              win.position.set(px, wy, surf);
            } else {
              win.position.set(surf, wy, pz);
              win.rotation.y = Math.PI / 2;
            }
            group.add(win);
          }
        }
        else if (t === 2) { const mesh = new T.Mesh(rboxGeo(CELL*0.96, crateH, CELL*0.96, 0.07, 3), woodMat); mesh.position.set(px, crateH/2, pz); mesh.castShadow = true; group.add(mesh); }
        else { const mesh = new T.Mesh(rboxGeo(CELL*0.96, metalH, CELL*0.96, 0.08, 3), metalMat); mesh.position.set(px, metalH/2, pz); mesh.castShadow = true; group.add(mesh); }
      }
    }

    /* ===== CF 式建筑地标：在部分墙格上加高塔楼/屋顶水箱/天线，制造天际线与纵深 ===== */
    {
      const lnd = NS.mulberry32(NS.hash32(mapId + '_landmark'));
      const towerMat = new T.MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0.05 });
      const roofMat = new T.MeshStandardMaterial({ color: new T.Color(P.wall[1]).multiplyScalar(0.62), roughness: 0.85 });
      const tankMat = new T.MeshStandardMaterial({ color: 0x6a5538, roughness: 0.7, metalness: 0.3 });
      const rustMat = steel(0x7a4a30, 0.8, 0.35);
      let towers = 0;
      // 扫描内部墙格，间隔选取若干座 2~3 层塔楼（避开出生角与中央通道）
      const mid = size >> 1;
      for (let y = 2; y < size - 2 && towers < 9; y++) {
        for (let x = 2; x < size - 2 && towers < 9; x++) {
          if (map[y][x] !== 1) continue;
          if (Math.abs(x - mid) < 3 && Math.abs(y - mid) < 3) continue;
          if (lnd() > 0.16) continue;
          towers++;
          const px = wx(x), pz = wz(y);
          const extra = CELL * (1 + (lnd() > 0.5 ? 1 : 0)); // 再加高 1~2 层
          const tw = CELL * 0.98;
          // 塔身（在原墙顶继续向上）
          const body = new T.Mesh(rboxGeo(tw, extra, tw, 0.06, 3), towerMat);
          body.position.set(px, wallH + extra / 2, pz); body.castShadow = true; body.receiveShadow = true;
          group.add(body);
          // 顶部檐口 + 女儿墙（四边矮墙，形成天台轮廓）
          const topY = wallH + extra;
          const slab = new T.Mesh(boxGeo(tw * 1.07, 0.16, tw * 1.07), roofMat);
          slab.position.set(px, topY + 0.02, pz); slab.castShadow = true; group.add(slab);
          const parapetH = 0.34;
          for (const [ox, oz, w, d] of [[0, CELL/2*0.94, tw, 0.1], [0, -CELL/2*0.94, tw, 0.1], [CELL/2*0.94, 0, 0.1, tw], [-CELL/2*0.94, 0, 0.1, tw]]) {
            const pr = new T.Mesh(boxGeo(w, parapetH, d), roofMat);
            pr.position.set(px + ox, topY + parapetH/2, pz + oz); pr.castShadow = true; group.add(pr);
          }
          // 屋顶装备：水箱 / 天线 / 通风帽（随机其一）
          const eq = lnd();
          if (eq < 0.42) {
            const tank = new T.Mesh(cylGeo(0.42, 0.42, 0.7, 12), tankMat);
            tank.position.set(px, topY + 0.45, pz); tank.castShadow = true; group.add(tank);
            const lid = new T.Mesh(cylGeo(0.45, 0.45, 0.08, 12), rustMat);
            lid.position.set(px, topY + 0.84, pz); group.add(lid);
          } else if (eq < 0.78) {
            const mast = new T.Mesh(cylGeo(0.035, 0.05, 1.8, 8), lam(0x3a3f44));
            mast.position.set(px, topY + 0.9, pz); mast.castShadow = true; group.add(mast);
            for (let a = 0; a < 3; a++) {
              const arm = new T.Mesh(boxGeo(0.5, 0.03, 0.03), lam(0x4a4f54));
              arm.position.set(px, topY + 1.2 + a * 0.22, pz); arm.rotation.y = a * 1.2; group.add(arm);
            }
          } else {
            const vent = new T.Mesh(cylGeo(0.3, 0.34, 0.45, 10), rustMat);
            vent.position.set(px, topY + 0.3, pz); vent.castShadow = true; group.add(vent);
            const cap = new T.Mesh(cylGeo(0.4, 0.4, 0.07, 10), lam(0x5a5f64));
            cap.position.set(px, topY + 0.56, pz); group.add(cap);
          }
        }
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
    // 战术弹药箱（军绿箱体 + 黄黑警示条纹 + 提手），通用战术补给元素
    const ammoBoxMat = lam(0x3a4a30), warnMat = lam(0xd8b020);
    for (let i = 0; i < 5; i++) {
      const p = pickSpot(); if (!p) continue;
      const box = new T.Group();
      const body = new T.Mesh(boxGeo(0.9, 0.5, 0.6), ammoBoxMat); body.position.y = 0.25; body.castShadow = true;
      const stripe = new T.Mesh(boxGeo(0.92, 0.1, 0.62), warnMat); stripe.position.y = 0.34;
      const handle = new T.Mesh(new T.TorusGeometry(0.1, 0.025, 6, 10, Math.PI), lam(0x2a2e34));
      handle.position.y = 0.52; handle.rotation.x = Math.PI / 2;
      box.add(body, stripe, handle);
      box.position.set(wx(p.x), 0, wz(p.y));
      box.rotation.y = deco() * Math.PI * 2;
      group.add(box);
    }
    // 地面战術标线：中央十字路面上喷涂的黄黑警示线 + 阵营分界线，增强"设计的地图"感
    {
      const laneMat = new T.MeshBasicMaterial({ color: 0x2a2a24, transparent: true, opacity: 0.32, depthWrite: false });
      const yellowMat = new T.MeshBasicMaterial({ color: 0xd8b830, transparent: true, opacity: 0.42, depthWrite: false });
      const mid = size >> 1;
      const cpx = wx(mid), cpz = wz(mid);
      const span = size * CELL;
      // 中央十字路（沿 X 与 Z 两条长条）
      const roadX = new T.Mesh(new T.PlaneGeometry(span, CELL * 1.7), laneMat);
      roadX.rotation.x = -Math.PI / 2; roadX.position.set(0, 0.012, cpz); group.add(roadX);
      const roadZ = new T.Mesh(new T.PlaneGeometry(CELL * 1.7, span), laneMat);
      roadZ.rotation.x = -Math.PI / 2; roadZ.position.set(cpx, 0.013, 0); group.add(roadZ);
      // 中心圆靶标
      const ring = new T.Mesh(new T.RingGeometry(1.5, 1.75, 32), yellowMat);
      ring.rotation.x = -Math.PI / 2; ring.position.set(cpx, 0.015, cpz); group.add(ring);
      const ring2 = new T.Mesh(new T.RingGeometry(0.7, 0.82, 32), yellowMat);
      ring2.rotation.x = -Math.PI / 2; ring2.position.set(cpx, 0.015, cpz); group.add(ring2);
      // 黄黑白斜纹警示带（路口四角）
      for (let q = 0; q < 4; q++) {
        const sx = q % 2 ? 1 : -1, sz = q < 2 ? 1 : -1;
        const hz = new T.Mesh(new T.PlaneGeometry(CELL * 1.7, 0.35), yellowMat);
        hz.rotation.x = -Math.PI / 2;
        hz.position.set(cpx + sx * CELL * 0.9, 0.016, cpz + sz * CELL * 0.9); group.add(hz);
      }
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
      // 沙袋掩体（多层堆叠，交错排列，更像真实战壕掩体）
      const sandMat = lam(0x9a8a5a), sandMat2 = lam(0x8a7a4c);
      for (let i = 0; i < 8; i++) {
        const p = pickSpot(); if (!p) continue;
        const stack = new T.Group();
        const layers = 2 + Math.floor(deco() * 2); // 2~3 层
        for (let L = 0; L < layers; L++) {
          const cnt = 3 - (L > 1 ? 1 : 0);
          for (let k = 0; k < cnt; k++) {
            const bag = new T.Mesh(boxGeo(0.7, 0.32, 0.46), (k + L) % 2 ? sandMat : sandMat2);
            bag.position.set((k - (cnt - 1) / 2) * 0.72, 0.16 + L * 0.32, L % 2 ? 0.04 : -0.04);
            bag.rotation.y = (deco() - 0.5) * 0.12; bag.castShadow = true;
            stack.add(bag);
          }
        }
        stack.position.set(wx(p.x), 0, wz(p.y));
        stack.rotation.y = deco() * Math.PI * 2;
        group.add(stack);
      }
    } else if (mapId === 'factory') {
      // 工业管道：横竖交错的粗管 + 红色阀门
      const pipeCol = [0x5a6670, 0x6a4a3a, 0x4a6a5a];
      for (let i = 0; i < 10; i++) {
        const p = pickSpot(); if (!p) continue;
        const pipe = new T.Mesh(cylGeo(0.16, 0.16, 2.6, 10), lam(NS.pick(pipeCol)));
        pipe.position.set(wx(p.x), 1.3, wz(p.y));
        pipe.rotation.z = Math.PI / 2;
        pipe.castShadow = true;
        const valve = new T.Mesh(new T.TorusGeometry(0.22, 0.05, 8, 14), lam(0x8a2a20));
        valve.position.set(wx(p.x), 1.3, wz(p.y));
        group.add(pipe, valve);
      }
    } else if (mapId === 'lab') {
      // 发光管线 + 培养罐（科幻生化感）
      const tubeCol = [0x2af0c0, 0x4da3ff, 0x55ff88];
      for (let i = 0; i < 8; i++) {
        const p = pickSpot(); if (!p) continue;
        const c = new T.Color(NS.pick(tubeCol));
        const tube = new T.Mesh(cylGeo(0.05, 0.05, 2.4, 8), lam(c.getHex(), { emissive: c, emissiveIntensity: 0.9 }));
        tube.position.set(wx(p.x), 1.2, wz(p.y));
        tube.rotation.z = Math.PI / 2;
        group.add(tube);
      }
      for (let i = 0; i < 4; i++) {
        const p = pickSpot(); if (!p) continue;
        const tank = new T.Mesh(cylGeo(0.5, 0.5, 2.2, 14), lam(0x1a3a34, { emissive: new T.Color(0x1a7a5a), emissiveIntensity: 0.5 }));
        tank.position.set(wx(p.x), 1.1, wz(p.y));
        tank.castShadow = true;
        group.add(tank);
      }
    }

    // 注：全局光照已在 three-render.js 的 init 中统一配置（太阳光+半球光+环境光+补光），
    // 这里不再重复添加，避免两套光照叠加导致过曝。
    return { group, sky: P.sky, fog: P.fog };
  };

  /* ============================================================
   * 人物模型（面朝 +Z，脚底 y=0）
   * ============================================================ */
  const SKIN = 0xd9a066;
  const SKIN_TEX = M.skinTexture();

  // 圆角盒：真·8角圆润（RoundedBox），用于躯干护甲/靴子/破布等，彻底告别方块感
  function rbox(parent, w, h, d, mat, x, y, z) {
    const r = Math.min(w, h, d) * 0.34;
    const m = new T.Mesh(rboxGeo(w, h, d, r, 6), mat);
    m.position.set(x || 0, y || 0, z || 0);
    parent.add(m);
    return m;
  }
  function buildHumanoid(o) {
    const root = new T.Group();
    const parts = {};
    const matSkin = lam(o.skin, { map: SKIN_TEX });
    const matPants = lam(o.pants, o.camo ? { map: o.camo } : null);
    const matShirt = lam(o.shirt, o.camo ? { map: o.camo } : null);
    const matVest = lam(o.vest);
    const matHelm = lam(o.helm);
    const matBoot = lam(o.boot);

    // 腿（圆润大腿+小腿，pivot 在髋部；护膝改圆角，靴子改圆角胶囊）
    parts.legL = new T.Group(); parts.legL.position.set(-0.12, 0.84, 0);
    parts.legR = new T.Group(); parts.legR.position.set(0.12, 0.84, 0);
    [parts.legL, parts.legR].forEach(leg => {
      const thigh = new T.Mesh(cylGeo(0.105, 0.09, 0.42, 14), matPants); thigh.position.y = -0.21;
      const shin = new T.Mesh(cylGeo(0.07, 0.06, 0.42, 14), matPants); shin.position.y = -0.62;
      // 护膝：半球贴合膝盖，圆润不突兀
      const knee = new T.Mesh(new T.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), matVest);
      knee.position.set(0, -0.42, 0.06);
      leg.add(thigh, shin, knee);
      // 靴子：圆角胶囊（主体 + 前后圆头），告别方盒
      rbox(leg, 0.14, 0.11, 0.27, matBoot, 0, -0.84, 0.05);
      const toe = new T.Mesh(sphGeo(0.065, 12), matBoot); toe.position.set(0, -0.86, 0.17); leg.add(toe);
    });
    root.add(parts.legL, parts.legR);

    // 躯干（圆润胸→腰曲线 + 圆角护甲 + 圆柱弹匣袋 + 圆柱护颈 + 半球肩甲）
    parts.torso = new T.Group(); parts.torso.position.set(0, 1.14, 0);
    const chest = new T.Mesh(cylGeo(0.22, 0.19, 0.44, 16), matShirt); chest.position.y = 0.02;
    const waist = new T.Mesh(cylGeo(0.19, 0.17, 0.2, 16), matShirt); waist.position.y = -0.3;
    parts.torso.add(chest, waist);
    // 战术背心：圆角盒，贴合躯干曲线
    rbox(parts.torso, 0.42, 0.3, 0.34, matVest, 0, 0.04, 0.04);
    // 弹匣袋：三个圆角小袋（圆柱切面，圆润）
    for (let i = 0; i < 3; i++) {
      const pouch = new T.Mesh(cylGeo(0.045, 0.045, 0.06, 12), matVest);
      pouch.position.set(-0.1 + i * 0.1, -0.08, 0.2); pouch.rotation.x = Math.PI / 2;
      parts.torso.add(pouch);
    }
    // 护颈：圆柱
    const collar = new T.Mesh(cylGeo(0.16, 0.18, 0.07, 16), matVest); collar.position.set(0, 0.2, 0); parts.torso.add(collar);
    // 肩垫（护肩）：半球贴合肩部
    for (const s of [-1, 1]) {
      const pauld = new T.Mesh(new T.SphereGeometry(0.09, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), matVest);
      pauld.position.set(s * 0.25, 0.18, 0); pauld.rotation.x = -0.15; parts.torso.add(pauld);
    }
    root.add(parts.torso);

    // 手臂（圆润，pivot 在肩，前伸持枪）
    parts.armL = new T.Group(); parts.armL.position.set(-0.27, 1.42, 0);
    parts.armR = new T.Group(); parts.armR.position.set(0.27, 1.42, 0);
    [parts.armL, parts.armR].forEach(arm => {
      const upper = new T.Mesh(cylGeo(0.07, 0.065, 0.3, 16), matShirt); upper.position.y = -0.15;
      const fore = new T.Mesh(cylGeo(0.06, 0.055, 0.28, 16), matShirt); fore.position.y = -0.43;
      const hand = new T.Mesh(sphGeo(0.06, 14), matSkin); hand.position.y = -0.57;
      arm.add(upper, fore, hand);
    });
    parts.armL.rotation.x = -1.0; parts.armR.rotation.x = -1.0;
    root.add(parts.armL, parts.armR);

    // 头（球形 + 半球头盔 + 弧形护目镜）
    parts.head = new T.Group(); parts.head.position.set(0, 1.72, 0);
    const face = new T.Mesh(sphGeo(0.15, 20), matSkin); face.position.set(0, 0, 0);
    parts.head.add(face);
    const helm = new T.Mesh(new T.SphereGeometry(0.17, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), matHelm);
    helm.position.set(0, 0.02, 0); parts.head.add(helm);
    // 头盔前檐：弧形（半圆环切片），非方盒
    const brim = new T.Mesh(new T.TorusGeometry(0.16, 0.025, 8, 16, Math.PI * 0.7), matHelm);
    brim.position.set(0, 0.01, 0.12); brim.rotation.x = Math.PI / 2; parts.head.add(brim);
    // 耳罩：圆柱
    for (const s of [-1, 1]) {
      const earcup = new T.Mesh(cylGeo(0.05, 0.05, 0.05, 14), matHelm);
      earcup.position.set(s * 0.17, 0.0, 0); earcup.rotation.x = Math.PI / 2; parts.head.add(earcup);
    }
    // 护目镜：弧形（半圆环），非方盒
    const goggle = new T.Mesh(new T.TorusGeometry(0.11, 0.02, 8, 16, Math.PI * 0.85), lam(0x14181d, { emissive: new T.Color(0x1a2a3a), emissiveIntensity: 0.35 }));
    goggle.position.set(0, 0.0, 0.13); goggle.rotation.y = Math.PI; goggle.rotation.x = -Math.PI / 2 + 0.0; parts.head.add(goggle);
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

  /* 生化幽灵：真正的怪物（非军人）。灰绿发光皮肤 + 驼背前倾 + 长臂利爪 + 尖牙红眼 + 背刺 + 破布衣服 */
  M.buildZombie = function () {
    const root = new T.Group();
    const parts = {};
    const matSkin = lam(0x7fae4a, { emissive: new T.Color(0x2a4a14), emissiveIntensity: 0.45 }); // 灰绿发光皮肤
    const matDark = lam(0x2a3520);     // 利爪/骨刺
    const matCloth = lam(0x4a3426);    // 破布
    const matFang = lam(0xe8e0d0);     // 尖牙

    // 腿（瘦长、微前倾；脚改圆角胶囊）
    parts.legL = new T.Group(); parts.legL.position.set(-0.13, 0.86, 0);
    parts.legR = new T.Group(); parts.legR.position.set(0.13, 0.86, 0);
    [parts.legL, parts.legR].forEach(leg => {
      const thigh = new T.Mesh(cylGeo(0.1, 0.09, 0.44, 14), matSkin); thigh.position.y = -0.22;
      const shin = new T.Mesh(cylGeo(0.07, 0.06, 0.44, 14), matSkin); shin.position.y = -0.64;
      rbox(leg, 0.13, 0.09, 0.3, matDark, 0, -0.86, 0.08);
      const toe = new T.Mesh(sphGeo(0.06, 12), matDark); toe.position.set(0, -0.87, 0.22); leg.add(toe);
      leg.add(thigh, shin);
    });
    root.add(parts.legL, parts.legR);

    // 躯干（驼背前倾 + 肌肉纹路 + 破布）
    parts.torso = new T.Group(); parts.torso.position.set(0, 1.18, 0);
    parts.torso.rotation.x = 0.32;
    const chest = new T.Mesh(cylGeo(0.24, 0.2, 0.46, 16), matSkin); chest.position.y = 0.02;
    const waist = new T.Mesh(cylGeo(0.2, 0.16, 0.22, 16), matSkin); waist.position.y = -0.3;
    parts.torso.add(chest, waist);
    // 腹肌纹路：用圆柱切片贴合，替代方盒
    for (let i = 0; i < 3; i++) {
      const abs = new T.Mesh(cylGeo(0.09, 0.09, 0.02, 12), lam(0x3a4a28)); abs.position.set(0, -0.06 - i * 0.08, 0.21); abs.rotation.x = Math.PI / 2;
      parts.torso.add(abs);
    }
    // 破布：圆角盒贴合驼背
    rbox(parts.torso, 0.42, 0.3, 0.22, matCloth, 0, 0.05, -0.04);
    root.add(parts.torso);

    // 长臂 + 三指利爪（前伸，攻击姿态）
    parts.armL = new T.Group(); parts.armL.position.set(-0.3, 1.5, 0.05);
    parts.armR = new T.Group(); parts.armR.position.set(0.3, 1.5, 0.05);
    [parts.armL, parts.armR].forEach(arm => {
      const upper = new T.Mesh(cylGeo(0.08, 0.07, 0.36, 12), matSkin); upper.position.y = -0.18;
      const fore = new T.Mesh(cylGeo(0.065, 0.055, 0.34, 12), matSkin); fore.position.y = -0.52;
      arm.add(upper, fore);
      for (let i = 0; i < 3; i++) {
        const claw = new T.Mesh(new T.ConeGeometry(0.022, 0.16, 6), matDark);
        claw.position.set(-0.03 + i * 0.03, -0.74, 0.02); claw.rotation.x = -Math.PI / 2;
        arm.add(claw);
      }
    });
    parts.armL.rotation.x = -1.35; parts.armR.rotation.x = -1.35;
    root.add(parts.armL, parts.armR);

    // 头（狰狞：骷髅脸 + 尖牙 + 发光红眼）
    parts.head = new T.Group(); parts.head.position.set(0, 1.72, 0.05);
    const skull = new T.Mesh(sphGeo(0.16, 14), matSkin); skull.position.set(0, 0, 0); parts.head.add(skull);
    for (let i = 0; i < 4; i++) {
      const fang = new T.Mesh(new T.ConeGeometry(0.02, 0.09, 6), matFang);
      fang.position.set(-0.06 + i * 0.04, -0.07, 0.12); fang.rotation.x = Math.PI;
      parts.head.add(fang);
    }
    const eyeMat = new T.MeshBasicMaterial({ color: 0xff2211 });
    for (const s of [-1, 1]) {
      const eye = new T.Mesh(sphGeo(0.035, 10), eyeMat);
      eye.position.set(s * 0.07, 0.02, 0.12); parts.head.add(eye);
    }
    root.add(parts.head);

    // 背刺（一排，从肩到背）
    for (let i = 0; i < 4; i++) {
      const spike = new T.Mesh(new T.ConeGeometry(0.05, 0.3, 8), matDark);
      spike.position.set(0, 1.12 + i * 0.12, -0.2 - i * 0.03);
      spike.rotation.x = -0.5;
      root.add(spike);
    }

    parts.root = root;
    parts.kind = 'zombie';
    return parts;
  };

  /* 角色个体差异化：基于 GLB 军人做「体型 + 肤色 + 护目镜 + 额带 + 肩甲 + 背包 + 战术背心 + 臂章」的程序化差异，
   * 让每个士兵都是不同的人。模型正面朝 -X（与程序化骨架一致）。
   * 注意：inner 是 finalizeSoldier 缩放过的 GLB 节点，追加体型差异必须乘在原有 scale 上（不能覆盖）。 */
  M.stylizeSoldier = function (holderClone, seed, team, charId) {
    const rnd = NS.lcg(NS.hash32(seed || 'soldier'));
    const LK = (charId && CHAR_LOOK[charId]) || null;
    const inner = holderClone.children[0];
    // 阵营主色调（对标 CF 敌我辨识：蓝队冷蓝 / 红队暖橙），保持原创配色
    const teamColor = team === 'a' ? 0x4da3ff : 0xff8a3d;
    // 1) 体型：高矮 + 胖瘦（乘在 base scale 上）；指定英雄角色时按角色设定体型（女性角色更纤细）
    const height = LK && LK.h ? LK.h : (0.92 + rnd() * 0.14);
    const build = LK && LK.build ? LK.build : (0.92 + rnd() * 0.16);
    const sx0 = inner.scale.x || 1, sy0 = inner.scale.y || 1, sz0 = inner.scale.z || 1;
    inner.scale.set(sx0 * build, sy0 * height, sz0 * build);
    inner.updateMatrixWorld(true);
    const b0 = new T.Box3().setFromObject(inner);
    inner.position.y -= b0.min.y;
    inner.position.x -= (b0.min.x + b0.max.x) / 2;
    inner.position.z -= (b0.min.z + b0.max.z) / 2;
    inner.updateMatrixWorld(true);
    // 2) 阵营制服染色 + 肤色/装备个体差异（对标 CF：保卫者冷蓝灰战术服 / 潜伏者沙黄作战服）
    //    仅对低饱和制服材质做轻度染色，保留皮肤与装备纹理；同时整体提亮避免暗光下糊成黑块
    const uniformTint = new T.Color(LK ? LK.main : (team === 'a' ? 0x3f5c7a : 0x8a6a3c));
    holderClone.traverse(o => {
      if (!o.isMesh) return;
      if (o.material && o.material.clone) o.material = o.material.clone();
      const m = o.material;
      if (m.color && m.color.isColor) {
        m.color.offsetHSL((rnd() - 0.5) * 0.04, (rnd() - 0.5) * 0.12, (rnd() - 0.5) * 0.08);
        const hsl = {}; m.color.getHSL(hsl);
        if (hsl.s < 0.42 && hsl.l > 0.12 && hsl.l < 0.72) m.color.lerp(uniformTint, 0.32);
        m.color.offsetHSL(0, 0, 0.04); // 战场可读性：避免人物与灰暗地面/墙体黏在一起
      }
    });
    // 包围盒（体型缩放后，脚底已落地、水平已居中）
    const box = new T.Box3().setFromObject(holderClone);
    const size = box.getSize(new T.Vector3());
    const H = size.y, W = size.z;              // H≈1.7~1.95 身高，W≈0.68 肩宽
    const headY = box.max.y - H * 0.085;       // 面部高度（额头下方）
    const frontX = -W * 0.17;                  // 面部/胸口正面（-X）
    // 3) 战术护目镜（阵营主色发光，贴面部正面，敌我一眼可辨）
    const goggle = new T.Mesh(rboxGeo(0.05, 0.058, W * 0.34, 0.018, 2), new T.MeshBasicMaterial({ color: teamColor }));
    goggle.position.set(frontX - 0.012, headY, 0);
    holderClone.add(goggle);
    // 4) 额带（个体差异，贴在护目镜上方）
    const band = new T.Mesh(boxGeo(0.03, 0.04, W * 0.4), lam(NS.pick([0x3a5a42, 0x6a4a30, 0x2c3a44, 0x5a3a5a, 0x4a4a30, 0x3a4a5a, 0x6a2a2a])));
    band.position.set(frontX - 0.004, headY + 0.07, 0);
    holderClone.add(band);
    // 4b) CF 式头盔夜视仪支架 + 战术面罩与滤毒罐（强化正面剪影与防护感）
    const gearMat = lam(0x20252a);
    const nvg = new T.Mesh(rboxGeo(0.055, 0.035, W * 0.18, 0.008, 2), gearMat);
    nvg.position.set(frontX - 0.01, headY + 0.115, 0); holderClone.add(nvg);
    const nvgLens = new T.Mesh(boxGeo(0.012, 0.022, W * 0.1), new T.MeshBasicMaterial({ color: teamColor }));
    nvgLens.position.set(frontX - 0.038, headY + 0.115, 0); holderClone.add(nvgLens);
    const mask = new T.Mesh(rboxGeo(0.052, 0.09, W * 0.28, 0.022, 2), gearMat);
    mask.position.set(frontX - 0.015, headY - 0.075, 0); holderClone.add(mask);
    for (const sz of [-1, 1]) {
      const filter = new T.Mesh(cylGeo(0.022, 0.022, 0.028, 8), lam(0x353b40));
      filter.rotation.z = Math.PI / 2;
      filter.position.set(frontX - 0.045, headY - 0.078, sz * W * 0.085); holderClone.add(filter);
    }
    // 4c) 护膝 + 靴口束带 + 阵营肩部识别条（四肢与肩部也有阵营色，远距可辨）
    const kneeMat = lam(0x262c32);
    for (const sz of [-1, 1]) {
      const knee = new T.Mesh(rboxGeo(0.055, 0.085, 0.095, 0.024, 2), kneeMat);
      knee.position.set(frontX - 0.015, H * 0.27, sz * W * 0.19); holderClone.add(knee);
      const bootBand = new T.Mesh(boxGeo(0.16, 0.028, 0.09), lam(0x1b1f24));
      bootBand.position.set(0.02, H * 0.062, sz * W * 0.19); holderClone.add(bootBand);
      const shoulderStripe = new T.Mesh(boxGeo(0.09, 0.022, 0.02), new T.MeshBasicMaterial({ color: teamColor }));
      shoulderStripe.position.set(0.015, headY - H * 0.155, sz * W * 0.42); holderClone.add(shoulderStripe);
    }
    // 5) 战术背心 + 弹匣包 + 胸口徽章（贴身包裹躯干）
    const vestMat = lam(NS.pick([0x232a22, 0x2a2620, 0x1e242c]));
    const pouchMat = lam(NS.pick([0x3a3226, 0x2c2c24, 0x322a20]));
    const torsoY = headY - H * 0.3;
    const vest = new T.Mesh(rboxGeo(0.2, H * 0.22, W * 0.5, 0.06, 2), vestMat);
    vest.position.set(0.0, torsoY, 0); holderClone.add(vest);
    for (let i = -1; i <= 1; i++) {
      const pouch = new T.Mesh(rboxGeo(0.04, H * 0.07, W * 0.12, 0.016, 2), pouchMat);
      pouch.position.set(frontX + 0.02, torsoY - H * 0.035, i * W * 0.12); holderClone.add(pouch);
    }
    const patch = new T.Mesh(boxGeo(0.02, 0.045, W * 0.14), new T.MeshBasicMaterial({ color: teamColor }));
    patch.position.set(frontX + 0.045, torsoY + H * 0.065, 0); holderClone.add(patch);
    // 6) 肩甲（随机 0~2 片，贴在左右肩）
    const shoulderMat = lam(NS.pick([0x2a3a4a, 0x4a3a2a, 0x3a2a3a, 0x1f3b5c, 0x4a4a4a]));
    const shCount = Math.floor(rnd() * 3);
    for (let i = 0; i < shCount; i++) {
      const pauld = new T.Mesh(rboxGeo(0.17, 0.07, 0.14, 0.03, 2), shoulderMat);
      const side = i === 0 ? -1 : (i === 1 ? 1 : (rnd() < 0.5 ? -1 : 1));
      pauld.position.set(0.01, headY - H * 0.155, side * W * 0.4);
      pauld.rotation.x = -0.38 * side;
      holderClone.add(pauld);
    }
    // 7) 背包（随机，背在身后 +X 侧）
    if (rnd() < 0.55) {
      const pack = new T.Mesh(rboxGeo(0.14, H * 0.23, W * 0.48, 0.04, 2), lam(NS.pick([0x2a3a34, 0x3a3228, 0x2a2a34])));
      pack.position.set(W * 0.26, headY - H * 0.32, 0);
      holderClone.add(pack);
      const roll = new T.Mesh(new T.CylinderGeometry(0.048, 0.048, W * 0.42, 8), lam(0x4a4436));
      roll.rotation.x = Math.PI / 2;
      roll.position.set(W * 0.27, headY - H * 0.19, 0); holderClone.add(roll);
    }
    // 8) 兵种外形差异：突击 / 侦察 / 重装 / 医疗，剪影一眼可分，消除同阵营克隆感
    const roleR = NS.lcg(NS.hash32('role|' + (seed || 'soldier')));
    const role = Math.floor(roleR() * 4);
    const torsoY2 = headY - H * 0.3;
    if (role === 0) {
      // 突击兵：大号双联弹匣包 + 头盔护耳 + 侧挂手雷
      for (const sz of [-1, 1]) {
        const ear = new T.Mesh(rboxGeo(0.09, 0.11, 0.05, 0.018, 2), gearMat);
        ear.position.set(0.0, headY - 0.01, sz * W * 0.31); holderClone.add(ear);
        const mag = new T.Mesh(rboxGeo(0.06, 0.16, 0.075, 0.012, 2), pouchMat);
        mag.position.set(frontX + 0.03, torsoY2 - H * 0.055, sz * W * 0.17); holderClone.add(mag);
      }
      for (let i = 0; i < 2; i++) {
        const gren = new T.Mesh(new T.SphereGeometry(0.036, 8, 6), lam(0x4a5a3a));
        gren.position.set(0.02, torsoY2 - H * 0.02, (i ? 1 : -1) * W * 0.33); holderClone.add(gren);
      }
    } else if (role === 1) {
      // 侦察兵：后背战术披风 + 无线电天线 + 帽檐
      const cape = new T.Mesh(boxGeo(0.025, H * 0.36, W * 0.46), lam(team === 'a' ? 0x2f4356 : 0x6b5a3e));
      cape.position.set(W * 0.25, torsoY2 - H * 0.09, 0); cape.rotation.z = -0.14; holderClone.add(cape);
      for (const sz of [-1, 1]) {
        const strap = new T.Mesh(boxGeo(0.03, H * 0.32, 0.025), gearMat);
        strap.position.set(W * 0.24, torsoY2 - H * 0.05, sz * W * 0.18); holderClone.add(strap);
      }
      const ant = new T.Mesh(new T.CylinderGeometry(0.006, 0.008, H * 0.38, 6), gearMat);
      ant.position.set(W * 0.31, headY + H * 0.14, W * 0.14); holderClone.add(ant);
      const brim = new T.Mesh(boxGeo(0.12, 0.022, W * 0.42), gearMat);
      brim.position.set(frontX - 0.035, headY + 0.075, 0); holderClone.add(brim);
    } else if (role === 2) {
      // 重装兵：加厚双肩甲 + 前胸防弹板 + 大号行军包
      for (const sz of [-1, 1]) {
        const pauld = new T.Mesh(rboxGeo(0.21, 0.12, 0.18, 0.035, 2), lam(0x2b3238));
        pauld.position.set(0.01, headY - H * 0.145, sz * W * 0.44);
        pauld.rotation.x = -0.30 * sz; holderClone.add(pauld);
      }
      const plate = new T.Mesh(rboxGeo(0.07, H * 0.24, W * 0.58, 0.025, 2), lam(0x313940));
      plate.position.set(frontX + 0.015, torsoY2, 0); holderClone.add(plate);
      const pack = new T.Mesh(rboxGeo(0.15, H * 0.26, W * 0.52, 0.04, 2), lam(0x3c4038));
      pack.position.set(W * 0.27, torsoY2 - H * 0.02, 0); holderClone.add(pack);
      for (const dy of [-0.06, 0.06]) {
        const belt = new T.Mesh(boxGeo(0.16, 0.026, W * 0.54), gearMat);
        belt.position.set(W * 0.27, torsoY2 - H * 0.02 + dy, 0); holderClone.add(belt);
      }
    } else {
      // 医疗兵：白底红十字胸包 + 头盔白条 + 医疗背包
      const white = lam(0xd8dcd4), red = lam(0xb83a32);
      const kit = new T.Mesh(rboxGeo(0.09, 0.14, 0.16, 0.02, 2), white);
      kit.position.set(frontX + 0.01, torsoY2 - H * 0.04, W * 0.16); holderClone.add(kit);
      for (const horiz of [true, false]) {
        const cross = new T.Mesh(boxGeo(0.012, horiz ? 0.028 : 0.09, horiz ? 0.09 : 0.028), red);
        cross.position.set(frontX - 0.038, torsoY2 - H * 0.04, W * 0.16); holderClone.add(cross);
      }
      const stripe = new T.Mesh(boxGeo(0.055, 0.028, W * 0.38), white);
      stripe.position.set(frontX - 0.006, headY + 0.10, 0); holderClone.add(stripe);
      const medPack = new T.Mesh(rboxGeo(0.14, H * 0.20, W * 0.42, 0.03, 2), white);
      medPack.position.set(W * 0.28, torsoY2 - H * 0.02, 0); holderClone.add(medPack);
    }
    // 9) 臂章（发光，个体/阵营辨识点，左右上臂各一）
    const armMat = new T.MeshBasicMaterial({ color: teamColor, blending: T.AdditiveBlending, depthWrite: false });
    for (const sz of [-1, 1]) {
      const armBand = new T.Mesh(boxGeo(0.08, 0.035, 0.016), armMat);
      armBand.position.set(0.02, headY - H * 0.3, sz * W * 0.45);
      holderClone.add(armBand);
    }
    // 10) 英雄角色专属外形：按角色 id 套用独立头饰 / 背饰 / 主色 / 发光标识（每个角色都不同）
    if (LK) applyCharLook(holderClone, charId, LK, H, W, headY, frontX, team);
    return holderClone;
  };

  /* ---------- 英雄角色个性化外观数据：20 名角色各自的头饰 / 背饰 / 主色 / 体型 ---------- */
  const CHAR_LOOK = {
    judgement: { h: 0.99, build: 0.86, main: 0x24395c, accent: 0xffe08a, hair: 0xd8dde6, head: 'officer', back: 'halfcape' },
    zero:      { h: 0.98, build: 0.84, main: 0xe8e6e0, accent: 0xff9a4a, hair: 0xf2f0ea, head: 'hood', back: 'scarf', face: 'mask' },
    kui:       { h: 0.97, build: 0.86, main: 0x3a2452, accent: 0x7fd0ff, hair: 0x9a6ad8, head: 'twintails', face: 'mask' },
    sakura:    { h: 0.96, build: 0.84, main: 0xf2e6ea, accent: 0xff8fb0, hair: 0xff9ab8, head: 'nurse', back: 'veil' },
    hitomi:    { h: 0.98, build: 0.86, main: 0x1e4a5a, accent: 0xffd15a, hair: 0x2ad0e0, head: 'eyepatch', back: 'pauldron1' },
    butterfly: { h: 0.96, build: 0.84, main: 0x2a2a5a, accent: 0xffd15a, hair: 0x4a3a6a, head: 'buns', back: 'wings-butterfly' },
    angel:     { h: 0.98, build: 0.85, main: 0xf2f4f8, accent: 0xffe08a, hair: 0xf2e2b0, head: 'halo', back: 'wings-angel' },
    avenger:   { h: 1.00, build: 1.05, main: 0x5a1a14, accent: 0xffb84d, hair: 0x201418, head: 'oni', back: 'pelt' },
    fallen:    { h: 0.98, build: 0.85, main: 0x2a1a3a, accent: 0xff6a9a, hair: 0x1a1420, head: 'fallenhalo', back: 'wings-bat' },
    phantom:   { h: 1.00, build: 0.94, main: 0x1a2a3a, accent: 0x5fd8ff, hair: 0x101820, head: 'hood', face: 'visor', back: 'cloak-glow' },
    thunder:   { h: 1.02, build: 1.02, main: 0x1a3348, accent: 0xffe08a, hair: 0x2a2e38, head: 'thunderhelm', back: 'coil' },
    whiteshark: { h: 1.00, build: 1.00, main: 0x6a90b0, accent: 0xffffff, hair: 0xdfe8f2, head: 'shark', back: 'fin' },
    mandala:   { h: 0.97, build: 0.88, main: 0x6a3a2a, accent: 0xffd15a, hair: 0x3a2a22, head: 'flowercrown', back: 'skirt' },
    pandora:   { h: 0.97, build: 0.84, main: 0x3a1a4a, accent: 0x7fd0ff, hair: 0xd06ab0, head: 'horns', back: 'cube' },
    lan:       { h: 0.97, build: 0.84, main: 0x8a1a2a, accent: 0xffe08a, hair: 0x18141c, head: 'bunpin', back: 'sash' },
    longer:    { h: 0.98, build: 0.86, main: 0x8a3a12, accent: 0xffe08a, hair: 0xd85a2a, head: 'dragon', back: 'tail' },
    kong:      { h: 0.94, build: 0.82, main: 0x2a3a6a, accent: 0xffd15a, hair: 0xe8eef8, head: 'headphones', back: 'shortcape' },
    ironrider: { h: 1.05, build: 1.12, main: 0x3a4048, accent: 0xffd15a, hair: 0x20242a, head: 'knight', back: 'banner' },
    jinge:     { h: 1.03, build: 1.06, main: 0x8a6420, accent: 0xff7a3a, hair: 0x1a1410, head: 'general', back: 'cape' },
    queen:     { h: 0.99, build: 0.86, main: 0x5a1a4a, accent: 0xffd15a, hair: 0xf2d8a0, head: 'queen', back: 'royalcape' }
  };
  M.CHAR_LOOK = CHAR_LOOK;

  /* 按角色设定在军人模型上叠加专属头饰/背饰/面饰/发光纹章（模型正面朝 -X，+X 为背后，Z 为左右） */
  function applyCharLook(root, id, LK, H, W, headY, frontX, team) {
    const topY = H, fX = frontX;
    const add = (geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new T.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      if (sx !== undefined) m.scale.set(sx || 1, sy || 1, sz || 1);
      root.add(m); return m;
    };
    const lamM = (c, o) => lam(c, o);
    const glowM = (c, i) => new T.MeshStandardMaterial({ color: c, emissive: new T.Color(c), emissiveIntensity: i === undefined ? 0.75 : i, roughness: 0.35, metalness: 0.4 });
    const mainM = lamM(LK.main);
    const mainSM = new T.MeshStandardMaterial({ color: LK.main, roughness: 0.52, metalness: 0.34 });
    const accM = glowM(LK.accent, 0.55);
    const hairM = lamM(LK.hair || 0x1c1a1e);
    const darkM = lamM(0x161a1f);
    const hw = W * 0.17;                      // 头部半宽
    const headCy = headY + H * 0.012;         // 头部中心高度（约在额头处）

    // ---- 通用：主色腰封 + 发光胸章 + 领口环 ----
    add(rboxGeo(0.21, 0.05, W * 0.44, 0.02, 2), mainSM, 0, headY - H * 0.44, 0);
    add(boxGeo(0.018, 0.055, W * 0.15), accM, fX + 0.012, headY - H * 0.27, 0.0);

    // ---- 面饰 ----
    if (LK.face === 'mask') {
      add(rboxGeo(0.05, 0.105, W * 0.3, 0.02, 2), darkM, fX - 0.012, headY - 0.05, 0);
    } else if (LK.face === 'visor') {
      add(rboxGeo(0.03, 0.036, W * 0.34, 0.012, 2), accM, fX - 0.02, headY + 0.01, 0);
    }

    // ---- 头饰 ----
    switch (LK.head) {
      case 'officer': {
        add(cylGeo(0.155, 0.17, 0.1, 16), mainM, 0, topY + 0.02, 0);
        add(cylGeo(0.172, 0.172, 0.035, 16), accM, 0, topY - 0.022, 0);
        const brim = add(boxGeo(0.15, 0.02, W * 0.3), mainSM, fX - 0.05, topY - 0.05, 0);
        brim.rotation.z = 0.28;
        add(boxGeo(0.016, 0.05, 0.07), accM, fX - 0.005, topY + 0.035, 0);
        for (const sz of [-1, 1]) add(boxGeo(0.075, 0.03, 0.018), accM, 0, headY - H * 0.16, sz * W * 0.42);
        add(boxGeo(0.05, 0.3, 0.11), hairM, W * 0.17, headY - 0.12, 0, 0, 0, -0.12);
        break;
      }
      case 'hood': {
        add(sphGeo(0.2, 14), mainSM, 0.02, headCy, 0, 0, 0, 0, 0.95, 1.02, 0.9);
        add(new T.TorusGeometry(W * 0.19, 0.04, 7, 16), mainM, 0.01, headY - H * 0.13, 0, Math.PI / 2, 0, 0);
        add(boxGeo(0.08, 0.34, W * 0.34), mainSM, W * 0.21, headY - H * 0.16, 0).rotation.z = 0.16;
        break;
      }
      case 'twintails': {
        for (const sz of [-1, 1]) {
          add(sphGeo(0.075, 10), hairM, 0.01, topY - 0.03, sz * hw * 1.05);
          const tail = add(cylGeo(0.045, 0.022, H * 0.34, 8), hairM, W * 0.14, headY - H * 0.14, sz * W * 0.27);
          tail.rotation.x = sz * 0.25; tail.rotation.z = -0.34;
          add(boxGeo(0.03, 0.04, 0.06), accM, topY - 0.04, sz * hw * 1.15);
        }
        add(sphGeo(0.185, 12), hairM, 0.035, headCy + 0.03, 0, 0, 0, 0, 0.95, 0.85, 1.02);
        break;
      }
      case 'nurse': {
        add(sphGeo(0.185, 12), hairM, 0.035, headCy + 0.02, 0, 0, 0, 0, 0.94, 0.86, 1.0);
        add(cylGeo(0.12, 0.135, 0.075, 14), lamM(0xf6f4f0), 0.01, topY + 0.005, 0);
        add(boxGeo(0.016, 0.05, 0.02), lamM(0xd83a3a), fX + 0.01, topY + 0.02, 0);
        add(boxGeo(0.016, 0.02, 0.065), lamM(0xd83a3a), fX + 0.01, topY + 0.02, 0);
        add(sphGeo(0.085, 10), lamM(0xffc2d4), W * 0.16, headY - 0.02, hw * 0.9);
        break;
      }
      case 'eyepatch': {
        add(sphGeo(0.18, 12), hairM, 0.03, headCy + 0.025, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        add(rboxGeo(0.03, 0.07, 0.075, 0.02, 2), darkM, fX - 0.02, headY + 0.005, hw * 0.62);
        add(new T.TorusGeometry(hw * 1.02, 0.012, 5, 16), darkM, 0.01, headY + 0.02, 0, 0, Math.PI / 2, 0);
        add(rboxGeo(0.17, 0.075, 0.13, 0.025, 2), mainSM, -0.01, headY - H * 0.165, W * 0.34).rotation.x = -0.3;
        break;
      }
      case 'buns': {
        for (const sz of [-1, 1]) {
          add(sphGeo(0.08, 10), hairM, 0.01, topY + 0.01, sz * hw * 1.12);
          add(new T.TorusGeometry(0.05, 0.014, 6, 12), accM, 0.01, topY - 0.03, sz * hw * 0.92, Math.PI / 2, 0, 0);
        }
        add(sphGeo(0.18, 12), hairM, 0.035, headCy + 0.01, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        break;
      }
      case 'halo': {
        add(new T.TorusGeometry(0.16, 0.022, 8, 22), new T.MeshBasicMaterial({ color: 0xffe9a0 }), 0, topY + 0.16, 0, Math.PI / 2, 0, 0);
        add(sphGeo(0.185, 12), hairM, 0.035, headCy + 0.015, 0, 0, 0, 0, 0.95, 0.82, 1.0);
        add(boxGeo(0.1, 0.3, 0.1), hairM, W * 0.18, headY - 0.15, 0);
        break;
      }
      case 'oni': {
        add(sphGeo(0.19, 12), hairM, 0.02, headCy + 0.03, 0, 0, 0, 0, 0.95, 0.9, 1.02);
        add(rboxGeo(0.06, 0.13, W * 0.32, 0.025, 2), lamM(0xa8241c), fX - 0.03, headY - 0.035, 0);
        for (const sz of [-1, 1]) {
          add(new T.ConeGeometry(0.035, 0.15, 7), lamM(0xe8dcc8), fX - 0.03, headY + 0.075, sz * hw * 0.72, 0, 0, sz * -0.35);
          add(boxGeo(0.045, 0.06, 0.02), new T.MeshBasicMaterial({ color: 0xffd45a }), fX - 0.065, headY + 0.005, sz * hw * 0.55);
        }
        break;
      }
      case 'fallenhalo': {
        add(new T.TorusGeometry(0.155, 0.02, 8, 22), glowM(0xb45aff, 1.1), 0.02, topY + 0.15, 0, 0.42, 0, 0.25);
        add(sphGeo(0.185, 12), hairM, 0.03, headCy + 0.01, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        add(new T.ConeGeometry(0.035, 0.17, 7), darkM, 0.0, topY + 0.05, hw * 0.55, 0, 0, 0.15);
        break;
      }
      case 'thunderhelm': {
        add(sphGeo(0.2, 14), mainSM, 0.02, headCy + 0.04, 0, 0, 0, 0, 1.0, 0.86, 1.02);
        add(cylGeo(0.205, 0.215, 0.055, 16), mainSM, 0.02, headY - 0.02, 0, 0, 0, 0, 1.0, 1.0, 1.02);
        add(rboxGeo(0.03, 0.04, W * 0.36, 0.012, 2), accM, fX - 0.03, headY + 0.015, 0);
        for (const sz of [-1, 1]) {
          add(cylGeo(0.014, 0.014, 0.22, 6), accM, 0.03, topY + 0.1, sz * hw * 0.8);
          add(new T.ConeGeometry(0.03, 0.09, 6), accM, 0.03, topY + 0.245, sz * hw * 0.8);
        }
        break;
      }
      case 'shark': {
        add(sphGeo(0.2, 14), lamM(0x7a9ab8), 0.02, headCy + 0.045, 0, 0, 0, 0, 0.98, 0.9, 0.95);
        const dorsal = add(new T.ConeGeometry(0.085, 0.2, 4), lamM(0x8fb0cc), 0.03, topY + 0.15, 0);
        dorsal.scale.set(1, 1, 0.55);
        add(boxGeo(0.06, 0.09, W * 0.3), lamM(0xf0f4f8), fX - 0.055, headY - 0.05, 0);
        for (const sz of [-1, 1]) {
          const tooth = add(new T.ConeGeometry(0.022, 0.07, 5), lamM(0xffffff), fX - 0.075, headY - 0.055, sz * W * 0.075);
          tooth.rotation.z = Math.PI;
          add(boxGeo(0.02, 0.018, 0.055), new T.MeshBasicMaterial({ color: 0x101418 }), fX - 0.035, headY + 0.045, sz * hw * 0.62);
        }
        break;
      }
      case 'flowercrown': {
        add(sphGeo(0.19, 12), hairM, 0.035, headCy + 0.02, 0, 0, 0, 0, 0.95, 0.86, 1.0);
        for (let i = 0; i < 7; i++) {
          const a = -1.25 + i * (2.5 / 6);
          add(sphGeo(0.042, 8), glowM(i % 2 ? 0xff9a5a : 0xffd15a, 0.35), 0.005, topY - 0.015 + Math.cos(a) * 0.02, Math.sin(a) * hw * 1.08);
        }
        add(new T.TorusGeometry(0.17, 0.02, 6, 18), lamM(0x3a8a4a), 0, topY - 0.02, 0, Math.PI / 2, 0, 0);
        break;
      }
      case 'horns': {
        for (const sz of [-1, 1]) {
          add(new T.ConeGeometry(0.04, 0.2, 7), glowM(0x6a2a8a, 0.35), 0.02, topY + 0.09, sz * hw * 0.78, 0, 0, sz * -0.42);
        }
        add(sphGeo(0.185, 12), hairM, 0.04, headCy + 0.01, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        add(boxGeo(0.09, 0.42, W * 0.16), hairM, W * 0.22, headY - H * 0.2, 0).rotation.z = 0.14;
        break;
      }
      case 'bunpin': {
        add(sphGeo(0.085, 10), hairM, 0.02, topY + 0.055, 0);
        add(cylGeo(0.012, 0.012, 0.32, 6), accM, 0.02, topY + 0.06, 0, 0, 0, Math.PI / 2);
        add(sphGeo(0.19, 12), hairM, 0.04, headCy + 0.01, 0, 0, 0, 0, 0.95, 0.86, 1.0);
        add(cylGeo(0.035, 0.02, H * 0.34, 8), hairM, W * 0.2, headY - H * 0.23, hw * 0.75).rotation.x = 0.16;
        break;
      }
      case 'dragon': {
        for (const sz of [-1, 1]) {
          add(new T.ConeGeometry(0.038, 0.21, 7), glowM(0xd8a23a, 0.4), 0.02, topY + 0.1, sz * hw * 0.7, 0, 0, sz * -0.35);
        }
        add(sphGeo(0.19, 12), hairM, 0.04, headCy + 0.01, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        for (let i = 0; i < 4; i++) add(new T.ConeGeometry(0.04, 0.12, 6), hairM, W * 0.14 + i * 0.035, topY - 0.13 - i * 0.02, 0, 0, 0, -0.9);
        break;
      }
      case 'headphones': {
        add(new T.TorusGeometry(hw * 1.1, 0.026, 7, 18, Math.PI), accM, 0.02, headY + 0.03, 0, 0, Math.PI / 2, 0);
        for (const sz of [-1, 1]) {
          add(cylGeo(0.075, 0.075, 0.055, 12), mainSM, 0.02, headY + 0.02, sz * hw * 1.12, Math.PI / 2, 0, 0);
          add(cylGeo(0.045, 0.045, 0.062, 12), accM, 0.02, headY + 0.02, sz * hw * 1.15, Math.PI / 2, 0, 0);
          add(sphGeo(0.07, 10), hairM, 0.01, topY - 0.03, sz * hw * 0.95);
          add(cylGeo(0.04, 0.02, H * 0.3, 8), hairM, W * 0.16, headY - H * 0.14, sz * W * 0.28).rotation.x = sz * 0.28;
        }
        add(sphGeo(0.185, 12), hairM, 0.035, headCy + 0.03, 0, 0, 0, 0, 0.95, 0.85, 1.0);
        break;
      }
      case 'knight': {
        add(cylGeo(0.185, 0.2, 0.24, 16), mainSM, 0.01, topY - 0.1, 0);
        add(sphGeo(0.19, 14), mainSM, 0.01, topY + 0.01, 0, 0, 0, 0, 1.0, 0.58, 1.0);
        add(rboxGeo(0.03, 0.036, W * 0.34, 0.01, 2), accM, fX - 0.035, headY + 0.012, 0);
        add(boxGeo(0.04, 0.07, W * 0.2), darkM, fX - 0.03, headY - 0.055, 0);
        add(new T.ConeGeometry(0.04, 0.18, 6), accM, 0.02, topY + 0.14, 0);
        break;
      }
      case 'general': {
        add(sphGeo(0.2, 14), mainSM, 0.02, headCy + 0.045, 0, 0, 0, 0, 0.98, 0.85, 1.0);
        add(cylGeo(0.205, 0.215, 0.05, 16), accM, 0.02, headY - 0.005, 0);
        for (let i = 0; i < 5; i++) add(new T.ConeGeometry(0.028, 0.12 + (i === 2 ? 0.05 : 0), 6), lamM(0xd8342a), 0.02, topY + 0.12 + (i === 2 ? 0.03 : 0), -W * 0.13 + i * W * 0.065, 0, 0, 0.1);
        add(rboxGeo(0.09, 0.3, W * 0.5, 0.03, 2), accM, fX + 0.035, headY - H * 0.28, 0);
        break;
      }
      case 'queen': {
        add(cylGeo(0.15, 0.17, 0.1, 16), accM, 0, topY + 0.035, 0, 0, 0, 0, 1, 0.7, 1);
        for (let i = 0; i < 5; i++) {
          const z = -0.14 + i * 0.07;
          add(new T.ConeGeometry(0.026, 0.13 + (i === 2 ? 0.06 : i === 1 || i === 3 ? 0.03 : 0), 6), accM, 0, topY + 0.13 + (i === 2 ? 0.03 : 0), z);
        }
        add(sphGeo(0.03, 8), glowM(0xff4a7a, 1.0), fX - 0.055, topY + 0.09, 0);
        add(sphGeo(0.19, 12), hairM, 0.04, headCy + 0.005, 0, 0, 0, 0, 0.95, 0.88, 1.0);
        add(boxGeo(0.09, H * 0.42, W * 0.2), hairM, W * 0.22, headY - H * 0.24, 0).rotation.z = 0.12;
        break;
      }
    }

    // ---- 背饰 ----
    switch (LK.back) {
      case 'halfcape': {
        add(boxGeo(0.035, H * 0.36, W * 0.42), mainSM, W * 0.27, headY - H * 0.22, 0).rotation.z = -0.1;
        add(boxGeo(0.04, 0.03, W * 0.44), accM, W * 0.3, headY - H * 0.4, 0);
        break;
      }
      case 'scarf': {
        add(boxGeo(0.035, H * 0.4, W * 0.2), lamM(0xe6e2da), W * 0.26, headY - H * 0.26, W * 0.1).rotation.z = -0.15;
        add(boxGeo(0.035, H * 0.28, W * 0.16), accM, W * 0.3, headY - H * 0.2, W * 0.17).rotation.z = -0.2;
        break;
      }
      case 'veil': {
        add(boxGeo(0.03, H * 0.46, W * 0.52), lamM(0xf4f0f2), W * 0.26, headY - H * 0.3, 0, 0, 0, -0.12);
        add(boxGeo(0.034, 0.035, W * 0.54), accM, W * 0.3, headY - H * 0.5, 0);
        break;
      }
      case 'pauldron1': {
        add(rboxGeo(0.2, 0.11, 0.17, 0.03, 2), mainSM, 0.0, headY - H * 0.135, -W * 0.44).rotation.x = 0.34;
        add(boxGeo(0.05, 0.036, 0.16), accM, 0.02, headY - H * 0.105, -W * 0.43);
        add(boxGeo(0.035, H * 0.32, W * 0.18), mainSM, W * 0.25, headY - H * 0.24, W * 0.16).rotation.z = -0.12;
        break;
      }
      case 'wings-butterfly': {
        for (const sz of [-1, 1]) {
          for (let i = 0; i < 2; i++) {
            const wm = glowM(i ? 0x7fb8ff : LK.accent, 0.42);
            const wg = add(rboxGeo(0.02, H * (0.3 - i * 0.08), W * (0.42 - i * 0.1), 0.012, 2), wm, W * 0.28 + i * 0.01, headY - H * (0.14 + i * 0.06), sz * W * (0.24 + i * 0.04));
            wg.rotation.x = sz * (0.42 + i * 0.34); wg.rotation.z = -0.14;
          }
          add(sphGeo(0.05, 8), glowM(0xffd15a, 0.8), W * 0.29, headY - H * 0.11, sz * W * 0.05);
        }
        break;
      }
      case 'wings-angel': {
        const fm = lamM(0xf4f2ea);
        for (const sz of [-1, 1]) {
          for (let i = 0; i < 4; i++) {
            const fw = add(rboxGeo(0.03, H * (0.4 - i * 0.06), W * 0.13, 0.014, 2), fm, W * 0.28 + i * 0.012, headY - H * (0.1 + i * 0.05), sz * W * (0.13 + i * 0.07));
            fw.rotation.x = sz * (0.16 + i * 0.3); fw.rotation.z = -0.2;
            add(boxGeo(0.012, H * 0.2, 0.018), accM, W * 0.3 + i * 0.012, headY - H * (0.08 + i * 0.05), sz * W * (0.14 + i * 0.07)).rotation.x = sz * (0.16 + i * 0.3);
          }
        }
        break;
      }
      case 'pelt': {
        add(rboxGeo(0.13, H * 0.38, W * 0.56, 0.04, 2), lamM(0x3a2a22), W * 0.25, headY - H * 0.25, 0);
        for (const sz of [-1, 1]) add(rboxGeo(0.22, 0.12, 0.19, 0.035, 2), glowM(0xb8341c, 0.32), 0.0, headY - H * 0.13, sz * W * 0.44).rotation.x = -0.32 * sz;
        break;
      }
      case 'wings-bat': {
        for (const sz of [-1, 1]) {
          for (let i = 0; i < 3; i++) {
            const bw = add(rboxGeo(0.022, H * (0.3 - i * 0.05), W * 0.16, 0.012, 2), lamM(0x3a2248), W * 0.27 + i * 0.012, headY - H * (0.11 + i * 0.05), sz * W * (0.14 + i * 0.085));
            bw.rotation.x = sz * (0.2 + i * 0.34); bw.rotation.z = -0.2;
            add(new T.ConeGeometry(0.018, 0.1, 5), glowM(0xff6a9a, 0.9), W * 0.29 + i * 0.012, headY - H * (0.02 + i * 0.05), sz * W * (0.14 + i * 0.085)).rotation.x = sz * 0.4;
          }
        }
        break;
      }
      case 'cloak-glow': {
        add(boxGeo(0.03, H * 0.52, W * 0.56), new T.MeshStandardMaterial({ color: 0x16222e, roughness: 0.6, metalness: 0.2, transparent: true, opacity: 0.86 }), W * 0.27, headY - H * 0.33, 0, 0, 0, -0.1);
        add(boxGeo(0.036, 0.03, W * 0.58), accM, W * 0.31, headY - H * 0.57, 0);
        for (const sz of [-1, 1]) add(boxGeo(0.02, H * 0.36, 0.022), accM, W * 0.295, headY - H * 0.3, sz * W * 0.2, 0, 0, -0.1);
        break;
      }
      case 'coil': {
        add(rboxGeo(0.16, H * 0.24, W * 0.46, 0.035, 2), mainSM, W * 0.26, headY - H * 0.29, 0);
        for (const sz of [-1, 1]) add(new T.TorusGeometry(0.1, 0.026, 6, 14), accM, W * 0.31, headY - H * 0.3, sz * W * 0.17, 0, Math.PI / 2, 0);
        add(cylGeo(0.02, 0.02, 0.34, 6), accM, W * 0.28, headY - H * 0.11, -W * 0.17);
        break;
      }
      case 'fin': {
        const fg = add(new T.ConeGeometry(0.11, 0.34, 4), lamM(0x7a9ab8), W * 0.3, headY - H * 0.2, 0, 0, 0, -0.5);
        fg.scale.set(0.5, 1, 1);
        add(rboxGeo(0.12, H * 0.1, W * 0.4, 0.03, 2), lamM(0xf0f4f8), W * 0.25, headY - H * 0.18, 0);
        for (const sz of [-1, 1]) add(rboxGeo(0.05, 0.11, 0.16, 0.02, 2), lamM(0x7a9ab8), W * 0.12, H * 0.7, sz * W * 0.46).rotation.x = -0.2 * sz;
        break;
      }
      case 'skirt': {
        add(cylGeo(W * 0.28, W * 0.5, H * 0.36, 14), mainSM, 0, headY - H * 0.52, 0);
        add(new T.TorusGeometry(W * 0.48, 0.02, 6, 18), accM, 0, headY - H * 0.69, 0, Math.PI / 2, 0, 0);
        add(new T.TorusGeometry(W * 0.24, 0.02, 6, 16), accM, 0, headY - H * 0.36, 0, Math.PI / 2, 0, 0);
        break;
      }
      case 'cube': {
        add(boxGeo(0.11, 0.11, 0.11), glowM(0x9a5aff, 0.9), W * 0.33, headY - H * 0.2, W * 0.22);
        for (let i = 0; i < 3; i++) add(new T.TorusGeometry(0.09 + i * 0.035, 0.008, 5, 16), accM, W * 0.33, headY - H * 0.2, W * 0.22, i * 0.9, i * 0.7, 0);
        break;
      }
      case 'sash': {
        add(boxGeo(0.035, H * 0.5, W * 0.2), lamM(0x8a1a2a), W * 0.25, headY - H * 0.33, W * 0.14).rotation.z = -0.1;
        add(boxGeo(0.04, 0.032, W * 0.2), accM, W * 0.275, headY - H * 0.58, W * 0.17);
        add(cylGeo(W * 0.27, W * 0.4, H * 0.3, 14), mainSM, 0, headY - H * 0.5, 0);
        break;
      }
      case 'tail': {
        for (let i = 0; i < 5; i++) {
          add(new T.ConeGeometry(0.065 - i * 0.008, 0.16, 7), i === 4 ? glowM(0xffb84d, 0.6) : lamM(0xc85a1c), W * 0.26 + i * 0.075, headY - H * 0.3 - i * 0.075, 0, 0, 0, -1.15 + i * 0.1);
        }
        break;
      }
      case 'shortcape': {
        add(boxGeo(0.03, H * 0.24, W * 0.5), mainSM, W * 0.26, headY - H * 0.18, 0, 0, 0, -0.14);
        add(boxGeo(0.034, 0.026, W * 0.52), accM, W * 0.285, headY - H * 0.3, 0);
        break;
      }
      case 'banner': {
        add(cylGeo(0.018, 0.018, H * 0.62, 6), darkM, W * 0.3, headY - H * 0.18, 0);
        add(boxGeo(0.02, H * 0.32, W * 0.3), mainSM, W * 0.33, headY - H * 0.1, W * 0.16);
        add(boxGeo(0.024, 0.03, W * 0.3), accM, W * 0.332, headY - H * 0.25, W * 0.16);
        for (const sz of [-1, 1]) add(rboxGeo(0.34, 0.14, 0.24, 0.04, 2), mainSM, 0.01, headY - H * 0.125, sz * W * 0.45).rotation.x = -0.4 * sz;
        break;
      }
      case 'cape': {
        add(boxGeo(0.035, H * 0.56, W * 0.62), lamM(0x9c1f1a), W * 0.27, headY - H * 0.34, 0, 0, 0, -0.1);
        add(boxGeo(0.04, 0.034, W * 0.64), accM, W * 0.31, headY - H * 0.62, 0);
        add(rboxGeo(0.3, 0.12, 0.26, 0.04, 2), accM, 0.01, headY - H * 0.115, -W * 0.45).rotation.x = 0.38;
        add(rboxGeo(0.3, 0.12, 0.26, 0.04, 2), accM, 0.01, headY - H * 0.115, W * 0.45).rotation.x = -0.38;
        break;
      }
      case 'royalcape': {
        add(boxGeo(0.035, H * 0.64, W * 0.66), lamM(0x4a1240), W * 0.28, headY - H * 0.38, 0, 0, 0, -0.1);
        add(boxGeo(0.042, 0.045, W * 0.68), accM, W * 0.32, headY - H * 0.7, 0);
        for (const sz of [-1, 1]) add(boxGeo(0.022, H * 0.56, 0.026), accM, W * 0.3, headY - H * 0.36, sz * W * 0.31, 0, 0, -0.1);
        add(cylGeo(W * 0.3, W * 0.44, H * 0.28, 14), lamM(0x4a1240), 0, headY - H * 0.51, 0);
        break;
      }
    }
    // 阵营识别色脚环（保持敌我辨识）
    add(new T.TorusGeometry(0.3, 0.018, 5, 20), new T.MeshBasicMaterial({ color: team === 'a' ? 0x4da3ff : 0xff8a3d, transparent: true, opacity: 0.55 }), 0, 0.03, 0, Math.PI / 2, 0, 0);
  }

  /* 生化感染化军人：克隆写实 GLB 军人 → 灰绿病变皮肤 + 红眼发光 + 驼背前倾 + 前伸利爪 + 血迹，
   * 保持"真人被感染"的真实感，而非卡通怪物。模型正面朝 -X。 */
  M.stylizeZombie = function (holderClone, seed) {
    const rnd = NS.lcg(NS.hash32(seed || 'zombie'));
    const inner = holderClone.children[0];
    // 1) 体型：僵尸更高瘦、略驼（乘在 base scale 上）
    const height = 0.98 + rnd() * 0.1;
    const build = 0.86 + rnd() * 0.12;
    const sx0 = inner.scale.x || 1, sy0 = inner.scale.y || 1, sz0 = inner.scale.z || 1;
    inner.scale.set(sx0 * build, sy0 * height, sz0 * build);
    inner.updateMatrixWorld(true);
    const b0 = new T.Box3().setFromObject(inner);
    inner.position.y -= b0.min.y;
    inner.position.x -= (b0.min.x + b0.max.x) / 2;
    inner.position.z -= (b0.min.z + b0.max.z) / 2;
    inner.updateMatrixWorld(true);
    // 2) 感染化着色：材质整体染灰绿病变色 + 微红自发光（病变皮肤透红），保留原迷彩/装备纹理
    holderClone.traverse(o => {
      if (!o.isMesh) return;
      if (o.material && o.material.clone) o.material = o.material.clone();
      const m = o.material;
      if (m.color && m.color.isColor) {
        m.color.offsetHSL((rnd() - 0.5) * 0.03, -0.35, -0.12);
        m.color.lerp(new T.Color(0x6e8a3c), 0.58);
      }
      if (m.emissive && m.emissive.isColor) {
        m.emissive.set(0x1a0a06); m.emissiveIntensity = 0.22;
      } else if (m.emissiveIntensity !== undefined) {
        m.emissive = new T.Color(0x1a0a06); m.emissiveIntensity = 0.22;
      }
    });
    // 包围盒
    const box = new T.Box3().setFromObject(holderClone);
    const size = box.getSize(new T.Vector3());
    const H = size.y, W = size.z;
    const headY = box.max.y - H * 0.085;
    const frontX = -W * 0.17;
    // 3) 发光红眼（感染标志，贴面部正面）
    const eyeMat = new T.MeshBasicMaterial({ color: 0xff2a12, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.95 });
    for (const s of [-1, 1]) {
      const eye = new T.Mesh(sphGeo(0.024, 10), eyeMat);
      eye.position.set(frontX - 0.018, headY, s * W * 0.085);
      holderClone.add(eye);
    }
    // 4) 头部红光晕（感染灵光，收在头部附近）
    const halo = new T.Mesh(sphGeo(W * 0.19, 12), new T.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0.08, depthWrite: false, blending: T.AdditiveBlending }));
    halo.position.set(0.0, headY - H * 0.02, 0);
    holderClone.add(halo);
    // 5) 血迹（前胸/肩随机暗红斑块，小而贴合身体）
    const bloodMat = lam(0x3a0e08);
    const blobs = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < blobs; i++) {
      const br = 0.035 + rnd() * 0.045;
      const b = new T.Mesh(sphGeo(br, 8), bloodMat);
      b.scale.set(0.55, 0.8 + rnd() * 0.6, 1);
      b.position.set(frontX - 0.005, headY - H * (0.16 + rnd() * 0.34), (rnd() - 0.5) * W * 0.42);
      holderClone.add(b);
    }
    // 6) 前伸利爪（感染后指甲变异为长爪，朝正面 -X 伸出）
    const clawMat = lam(0x8a7a5e);
    const handY = headY - H * 0.36;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const claw = new T.Mesh(new T.ConeGeometry(0.018, 0.22, 6), clawMat);
        claw.position.set(frontX - 0.12, handY + (i - 1) * 0.03, s * W * 0.3);
        claw.rotation.z = Math.PI / 2;
        holderClone.add(claw);
      }
    }
    // 7) 撕裂战服 + 暗红血管/伤口（与人类士兵形成清晰的轮廓与色彩差异）
    const woundMat = new T.MeshBasicMaterial({ color: 0x6b0e08, transparent: true, opacity: 0.85, depthWrite: false });
    const ribMat = lam(0xa89474);
    for (let i = 0; i < 4; i++) {
      const z = (rnd() - 0.5) * W * 0.42;
      const y = headY - H * (0.24 + i * 0.055);
      const tear = new T.Mesh(boxGeo(0.012, 0.012 + rnd() * 0.025, 0.055 + rnd() * 0.05), woundMat);
      tear.position.set(frontX - 0.016, y, z); tear.rotation.x = (rnd() - 0.5) * 0.9; holderClone.add(tear);
    }
    for (let i = 0; i < 2; i++) {
      const rib = new T.Mesh(rboxGeo(0.018, 0.014, 0.09, 0.004, 2), ribMat);
      rib.position.set(frontX - 0.022, headY - H * 0.29 + i * 0.035, -0.02); holderClone.add(rib);
    }
    // 8) 下颌獠牙 + 破损袖口布条（近景辨识度）
    const toothMat = lam(0xc9bfa0);
    for (const s of [-1, 1]) {
      const fang = new T.Mesh(new T.ConeGeometry(0.009, 0.045, 5), toothMat);
      fang.rotation.z = Math.PI;
      fang.position.set(frontX - 0.03, headY - 0.125, s * W * 0.06); holderClone.add(fang);
    }
    for (let i = 0; i < 3; i++) {
      const rag = new T.Mesh(boxGeo(0.012, 0.09 + rnd() * 0.06, 0.032), lam(0x2a2c22));
      rag.position.set(frontX - 0.02, headY - H * 0.42, (i - 1) * W * 0.28);
      rag.rotation.x = (rnd() - 0.5) * 0.5; holderClone.add(rag);
    }
    return holderClone;
  };

  /* ============================================================
   * 武器模型（枪口朝 +Z，机匣在 z≈0）
   * ============================================================ */
  const GUN_METAL = 0x23262c;
  const GUN_METAL2 = 0x1e2126;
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
  function chrome(rough) { return new T.MeshStandardMaterial({ color: 0x8d959e, roughness: rough || 0.34, metalness: 0.82 }); }

  M.buildGun = function (w) {
    const g = new T.Group();
    const cat = w.cat || 'rifle';
    const rar = w.rarity || 0;
    const isHero = rar >= 3;
    const accent = NS.RARITY ? NS.RARITY[rar].color : '#ffffff';
    const acc = new T.Color(accent);

    // 每把枪基于 id 哈希做独特差异化（皮肤色 / 配件组合）
    const rnd = NS.lcg(NS.hash32(w.id || w.name || 'x'));
    // ---- 经典旗舰武器专属配色（CF 英雄级质感）----
    const SIGS = {
      thunder:     { body: 0x9aa8b8, glow: 0x3fc8ff },
      flame:       { body: 0x5e1512, glow: 0xff6a1c },
      m200:        { body: 0x1b1d24, glow: 0x3fa8ff },
      star:        { body: 0x2c3c72, glow: 0x6fe4ff },
      barrett:     { body: 0x332f2a, glow: 0xff4636 },
      dragonblade: { body: 0x3b3b42, glow: 0xff9a2e },
      kylin:       { body: 0x4d3b26, glow: 0xffb63a },
      cop:         { body: 0x4d525c, glow: 0xffd25a },
      colt:        { body: 0x565b66, glow: 0xffd25a },
      gatling:     { body: 0x3f3b34, glow: 0xff5a26 },
      /* ---- CF 端游英雄级扩展配色 ---- */
      blackdragon: { body: 0x1b1e26, glow: 0xff3a2a },
      blackknight: { body: 0x24272f, glow: 0xffd25a },
      death:       { body: 0x2e2038, glow: 0xb44dff },
      rose:        { body: 0xc98aa0, glow: 0xff7ab8 },
      wusheng:     { body: 0x2c4a32, glow: 0xffc24d },
      prism:       { body: 0x8894c4, glow: 0x7df0ff },
      azure:       { body: 0x1d4658, glow: 0x36d6ff },
      dragonblood: { body: 0x52161a, glow: 0xff4636 },
      shadow:      { body: 0xc2cedc, glow: 0x5fc8ff },
      darksoldier: { body: 0x1c1c24, glow: 0xc03aff },
      qilin:       { body: 0x4e3c24, glow: 0xffd24d },
      mech:        { body: 0x6a5a3c, glow: 0xffa53a },
      blackshark:  { body: 0x1c2a3c, glow: 0x3fa8ff },
      supernova:   { body: 0x2a3f6c, glow: 0x6fd8ff },
      apocalypse:  { body: 0xc6cad4, glow: 0xffd76a },
      goldrose:    { body: 0x8a6a2c, glow: 0xffd86a },
      xuanwu:      { body: 0x22382e, glow: 0x6fe0a0 },
      white:       { body: 0xc4cad2, glow: 0xffe0a0 },
      zhuque:      { body: 0x7a1c14, glow: 0xff7a2a },
      fire91:      { body: 0x5c1c14, glow: 0xff6a1c },
      tianlong:    { body: 0x2c1e1e, glow: 0xffd24d },
      judge:       { body: 0xd4d8e2, glow: 0x7fb8ff },
      aurora:      { body: 0x781818, glow: 0xff3a2a },
      bzhuque:     { body: 0x6c1612, glow: 0xff5a2a },
      coil:        { body: 0x5c6672, glow: 0xbfd8ff },
      inferno:     { body: 0x6c4c1e, glow: 0xff8a2a },
      thunder12:   { body: 0x2a303a, glow: 0x5fc8ff },
      shura:       { body: 0x2c1a1a, glow: 0xff4a2a },
      tianshen:    { body: 0xd0d4dc, glow: 0x6fd0ff },
      qingtian:    { body: 0x36486a, glow: 0x6fd8ff },
      longxiao:    { body: 0x581c16, glow: 0xff6a2a },
      butterfly:   { body: 0x8a4a8c, glow: 0xff8ae0 }
    };
    // 让新英雄级武器套用最贴合的基础枪型
    const SIG_V = { shadow: 1, darksoldier: 1, qilin: 1, mech: 1, blackshark: 1, fire91: 3, white: 3, apocalypse: 0, tianlong: 0, judge: 0, aurora: 1, bzhuque: 1, coil: 2, thunder12: 1, shura: 1, tianshen: 1 };
    const sig = w.sig || null;
    const sigStyle = sig ? SIGS[sig] : null;
    // 皮肤色库：让每把枪主色各不相同（金属军械色系）
    const SKINS = [0x262c34, 0x2f2f27, 0x282932, 0x30271f, 0x272f23, 0x2e211d, 0x1f2a34, 0x2e2c1f, 0x232b34, 0x2c2430];
    let body;
    if (isHero) body = new T.Color(0x6b5327);                          // 英雄级暗金
    else if (rar >= 4) body = new T.Color(0x7a5620);                   // 传说橙金
    else {
      body = new T.Color(SKINS[Math.floor(rnd() * SKINS.length)]);     // 每把枪独特皮肤色
      if (rar >= 2) body.lerp(new T.Color(acc), 0.3);                  // 稀有度色融入
    }
    if (sigStyle) body = new T.Color(sigStyle.body);
    else body.offsetHSL((rnd() - 0.5) * 0.05, (rnd() - 0.2) * 0.1, (rnd() - 0.5) * 0.06);

    // 材质：英雄级更高金属度 + 金色发光；普通武器也保留金属反光与微光纹路
    // 加金属拉丝纹理，告别纯色塑料感
    const bodyTex = M.gunMetalTexture(body.getHex());
    const matBody = new T.MeshStandardMaterial({ color: body, map: bodyTex, roughness: isHero ? 0.3 : 0.44, metalness: isHero ? 0.7 : 0.48 });
    const matDark = new T.MeshStandardMaterial({ color: 0x2a2e35, map: M.gunMetalTexture(0x2a2e35), roughness: 0.56, metalness: 0.35 });
    const matSteel = new T.MeshStandardMaterial({ color: 0x555e68, map: M.gunMetalTexture(0x555e68), roughness: 0.36, metalness: 0.62 });
    const matChrome = chrome();
    // 发光能量色：普通青 / 精英绿 / 稀有蓝 / 英雄金 / 传说橙 / 史诗红（鲜明科技感，且亮度高利于 bloom）
    const GLOW_COLORS = [0x55e0ff, 0x4fd17a, 0x4da3ff, 0xffc24d, 0xffb84d, 0xff4d6a];
    const glowColor = new T.Color(sigStyle ? sigStyle.glow : (GLOW_COLORS[rar] || 0x55e0ff));
    const glowI = sigStyle ? 1.6 : (isHero ? 1.4 : (rar >= 2 ? 0.55 : 0));            // 普通武器保持硬朗军械质感，稀有以上才带能量纹路
    const matGlow = energyMat(glowColor, glowI);
    const matWood = lam(WOOD); const matWood2 = lam(WOOD2);
    const matDiagDark = new T.MeshStandardMaterial({ color: 0x22262c, roughness: 0.55, metalness: 0.35 });
    const matDiagSteel = new T.MeshStandardMaterial({ color: 0x6c7680, roughness: 0.38, metalness: 0.68 });
    const matDiagChrome = new T.MeshStandardMaterial({ color: 0xa7afb8, roughness: 0.28, metalness: 0.85 });
    const matDiagRail = new T.MeshStandardMaterial({ color: 0x2b3037, roughness: 0.6, metalness: 0.3 });

    // 差异化配件（每把枪随机组合，保证"每把不一样"）
    const hasSilencer = !sig && rnd() < 0.22 && (cat === 'pistol' || cat === 'smg' || cat === 'rifle');
    const hasScope = !sig && rnd() < 0.4 && (cat === 'rifle' || cat === 'sniper');
    const hasGrip = !sig && rnd() < 0.35 && (cat === 'rifle' || cat === 'smg');
    const hasLaser = !sig && rnd() < 0.45 && (cat === 'rifle' || cat === 'smg' || cat === 'pistol');
    const hasHolo = !sig && rnd() < 0.3 && cat === 'rifle';

    // 外形变体：独立哈希派生 0/1/2/3，让同类武器外观明显分化（告别千枪一面）
    const vRnd = NS.lcg(NS.hash32((w.id || w.name || 'x') + '::v'));
    let v = Math.floor(vRnd() * 4); // 0..3
    if (sig && SIG_V[sig] !== undefined) v = SIG_V[sig];

    function box(w2, h2, d2, mat, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(boxGeo(w2, h2, d2), mat); m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      g.add(m); return m;
    }
    function cyl(rt, rb, h, mat, x, y, z, alongZ) {
      const m = new T.Mesh(cylGeo(rt, rb, h, 32), mat); m.position.set(x || 0, y || 0, z || 0);
      if (alongZ) m.rotation.x = Math.PI / 2; g.add(m); return m;
    }
    // 圆角机匣：真·8角圆润（RoundedBox），告别方块感
    function rbox(w2, h2, d2, mat, x, y, z, rz) {
      const r = Math.min(w2, h2, d2) * 0.34;
      const m = new T.Mesh(rboxGeo(w2, h2, d2, r, 6), mat); m.position.set(x || 0, y || 0, z || 0);
      if (rz) m.rotation.z = rz;
      g.add(m); return m;
    }
    // 【真实枪形核心】侧视轮廓拉伸：用真实枪械侧面剪影挤出有机枪身，彻底告别方块拼装。
    // pts = [[z, y], ...] 侧视轮廓点（z=枪长方向从枪托到枪口，y=高度），depth=枪身宽度。
    // 沿 X 轴居中挤出；Bevel 让所有边缘带真实倒角高光。
    function profile(pts, depth, mat, x, y, z, bevel) {
      const shape = new T.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const bv = bevel === undefined ? 0.008 : bevel;
      const geo = new T.ExtrudeGeometry(shape, {
        depth: depth, bevelEnabled: true, bevelThickness: bv, bevelSize: bv,
        bevelSegments: 2, steps: 1, curveSegments: 2
      });
      geo.translate(0, 0, -depth / 2);
      const m = new T.Mesh(geo, mat);
      m.rotation.y = -Math.PI / 2; // shape.x→world.z(枪长)，挤出轴→world.x(枪宽)
      m.position.set(x || 0, y || 0, z || 0);
      g.add(m); return m;
    }
    // 圆柱化长细节（导轨/机匣顶部）：用细长圆角盒，避免硬直角
    function tube(r, len, mat, x, y, z) {
      const m = new T.Mesh(cylGeo(r, r, len, 20), mat);
      m.rotation.x = Math.PI / 2; m.position.set(x || 0, y || 0, z || 0);
      g.add(m); return m;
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


    // 新增英雄级的标志性装饰件集合（在基础枪型之上叠加）
    function wingPair(color, y, z, span, h, tilt, ox) {
      const base = ox === undefined ? 0.07 : ox;
      const k = 0.52;
      const c0 = new T.Color(color);
      const deep = c0.clone().multiplyScalar(0.62);
      const wmat = new T.MeshStandardMaterial({ color: deep, emissive: c0, emissiveIntensity: 0.3, roughness: 0.4, metalness: 0.55, side: T.DoubleSide });
      const wmat2 = new T.MeshStandardMaterial({ color: new T.Color(color).multiplyScalar(0.45), emissive: c0, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0.55, side: T.DoubleSide });
      const emat = new T.MeshBasicMaterial({ color: c0, transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      for (const sx of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const ln = span * k * (1 - i * 0.34), hh = h * k * (1 - i * 0.3);
          const w = new T.Mesh(boxGeo(ln, hh, 0.012), i ? wmat2 : wmat);
          w.position.set(sx * (base + ln * 0.42 + i * 0.03), y + i * hh * 0.5, z - i * 0.012);
          w.rotation.set(0.18, sx * 0.45, sx * (tilt + i * 0.42)); g.add(w);
          const edge = new T.Mesh(boxGeo(ln * 0.7, 0.01, 0.014), emat);
          edge.position.copy(w.position); edge.rotation.copy(w.rotation); edge.position.y -= hh * 0.32; g.add(edge);
        }
      }
    }
    const SIG_EXTRA = {
      blackdragon() {
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2.4; const s = new T.Mesh(sphGeo(0.031 - i * 0.0015, 8), matDark); s.position.set(Math.cos(a) * 0.062, 0.018 + Math.sin(a) * 0.062, 0.08 + i * 0.065); g.add(s); }
        box(0.095, 0.08, 0.15, matDark, 0, 0.085, 0.68);
        sigCone(0.02, 0.12, matGoldS, -0.035, 0.15, 0.63, -0.5, 0, 0.35); sigCone(0.02, 0.12, matGoldS, 0.035, 0.15, 0.63, -0.5, 0, -0.35);
        energySphere(0.015, -0.032, 0.09, 0.757); energySphere(0.015, 0.032, 0.09, 0.757);
        strip(0.018, 0.012, 0.5, 0, 0.072, 0.05); sigRing(0.86, 0.048, 0.012);
      },
      blackknight() {
        box(0.1, 0.03, 0.3, matGoldS, 0, 0.064, 0.05);
        for (const sx of [-1, 1]) {
          sigCone(0.024, 0.28, matBladeS, sx * 0.105, 0.1, -0.06, 0, 0, sx * 1.15);
          box(0.02, 0.016, 0.3, matGlowC, sx * 0.055, 0.04, 0.05);
          box(0.016, 0.05, 0.05, matGoldS, sx * 0.06, 0.03, -0.02);
        }
        box(0.05, 0.05, 0.05, matGoldS2, 0, 0.1, 0.04);
        sigRing(0.74, 0.038, 0.008);
      },
      death() {
        const sc = new T.Mesh(new T.TorusGeometry(0.16, 0.02, 8, 14, Math.PI * 0.82), matBladeS); sc.position.set(0.06, 0.01, 0.58); sc.rotation.set(0.3, 0.5, 0.4); g.add(sc);
        box(0.04, 0.04, 0.32, matDark, -0.02, 0.05, 0.5);
        g.userData.core = energySphere(0.055, 0, 0.078, 0.1);
        strip(0.016, 0.012, 0.44, 0.05, 0.03, 0.02); strip(0.016, 0.012, 0.44, -0.05, 0.03, 0.02); sigRing(0.8, 0.044, 0.01);
      },
      rose() {
        for (let i = 0; i < 4; i++) {
          const r = new T.Mesh(sphGeo(0.033, 10), energyMat(0xff7ab8, 1.25)); r.position.set((i % 2 ? 1 : -1) * 0.06, 0.095, -0.1 + i * 0.14); g.add(r);
          const l = new T.Mesh(sphGeo(0.02, 8), energyMat(0x6be07a, 0.8)); l.position.set((i % 2 ? -1 : 1) * 0.056, 0.082, -0.08 + i * 0.14); g.add(l);
        }
        wingPair(0xff9ecb, 0.11, -0.12, 0.32, 0.2, 0.6);
        strip(0.016, 0.012, 0.46, 0, 0.07, 0.03); sigRing(0.79, 0.04, 0.01);
      },
      wusheng() {
        profile([[0.24, -0.05], [0.62, -0.03], [0.9, -0.045], [0.62, -0.072], [0.24, -0.078]], 0.018, matBladeS, 0, 0, 0, 0.003);
        box(0.1, 0.03, 0.2, matGoldS, 0, 0.072, 0.02);
        g.userData.core = energySphere(0.04, 0, 0.082, -0.06);
        strip(0.018, 0.012, 0.46, 0.05, 0.035, 0.03); strip(0.018, 0.012, 0.46, -0.05, 0.035, 0.03); sigRing(0.8, 0.04, 0.01);
      },
      prism() {
        const cols = [0x7df0ff, 0xff7ad8, 0xffe08a];
        for (let i = 0; i < 3; i++) {
          const c = new T.Mesh(new T.ConeGeometry(0.03, 0.12, 4), new T.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0.78, blending: T.AdditiveBlending, depthWrite: false }));
          c.position.set((i - 1) * 0.05, 0.118, 0.02 + i * 0.12); c.rotation.y = Math.PI / 4; g.add(c);
          box(0.01, 0.012, 0.4, new T.MeshBasicMaterial({ color: cols[i] }), (i - 1) * 0.05, 0.067, 0.04);
        }
        sigRing(0.76, 0.04, 0.01);
      },
      azure() {
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2.2; const s = new T.Mesh(sphGeo(0.028, 8), energyMat(0x36d6ff, 1.4)); s.position.set(Math.cos(a) * 0.06, 0.015 + Math.sin(a) * 0.06, 0.08 + i * 0.07); g.add(s); }
        box(0.09, 0.075, 0.13, matBody, 0, 0.082, 0.69); sigCone(0.018, 0.14, matGoldS, 0, 0.17, 0.64, -0.4, 0, 0);
        energySphere(0.015, -0.03, 0.092, 0.76); energySphere(0.015, 0.03, 0.092, 0.76);
        strip(0.016, 0.01, 0.46, 0, 0.07, 0.03); sigRing(0.85, 0.046, 0.01);
      },
      dragonblood() {
        for (const sx of [-1, 1]) { sigCone(0.024, 0.2, matGoldS, sx * 0.045, 0.17, 0.18, -0.3, 0, sx * -0.4); box(0.012, 0.012, 0.36, matGlowC, sx * 0.055, 0.03, 0.04); }
        g.userData.core = energySphere(0.05, 0, 0.085, 0.0); g.userData.core.material.color.setHex(0xff3a3a);
        strip(0.018, 0.012, 0.46, 0, 0.062, 0.03); sigRing(0.8, 0.04, 0.01);
      },
      shadow() {
        profile([[-0.42, -0.04], [-0.4, -0.068], [0.0, -0.074], [0.3, -0.064], [0.5, -0.032], [0.28, -0.047], [0.0, -0.05], [-0.4, -0.032]], 0.016, matBladeS, 0, 0, 0, 0.003);
        wingPair(0x5fc8ff, 0.125, -0.14, 0.34, 0.18, 0.55);
        g.userData.core = energySphere(0.045, 0, 0.08, 0.02);
        strip(0.016, 0.01, 0.46, 0, 0.066, 0.03); sigRing(0.82, 0.04, 0.01);
      },
      darksoldier() {
        for (const sx of [-1, 1]) { sigCone(0.026, 0.26, matGoldS, sx * 0.052, 0.17, -0.02, 0.1, 0, sx * -0.55); box(0.03, 0.05, 0.04, matGoldS2, sx * 0.06, 0.09, -0.02); }
        box(0.11, 0.022, 0.18, matGoldS, 0, 0.066, -0.02);
        box(0.014, 0.02, 0.44, matGlowC, 0.054, 0.034, 0.05); box(0.014, 0.02, 0.44, matGlowC, -0.054, 0.034, 0.05);
        g.userData.core = energySphere(0.04, 0, 0.082, 0.06); sigRing(0.8, 0.042, 0.01);
      },
      qilin() {
        box(0.095, 0.085, 0.2, matGoldS, 0, 0.105, 0.3); box(0.075, 0.06, 0.15, matGoldS, 0, 0.1, 0.45); box(0.055, 0.03, 0.12, matGoldS2, 0, 0.072, 0.49);
        for (const sx of [-1, 1]) { sigCone(0.026, 0.24, matGoldS, sx * 0.05, 0.2, 0.25, -0.55, 0, sx * -0.3); energySphere(0.017, sx * 0.036, 0.127, 0.47); }
        g.userData.core = energySphere(0.036, 0, 0.11, 0.3);
        strip(0.014, 0.012, 0.5, 0.05, 0.025, 0.02); strip(0.014, 0.012, 0.5, -0.05, 0.025, 0.02); sigRing(0.84, 0.042, 0.008);
      },
      mech() {
        const gm = new T.MeshStandardMaterial({ color: 0xc89a4a, roughness: 0.35, metalness: 0.9 });
        for (const zz of [0.08, 0.26]) { const gear = new T.Mesh(new T.TorusGeometry(0.055, 0.014, 6, 12), gm); gear.position.set(0.062, 0.02, zz); gear.rotation.y = Math.PI / 2; g.add(gear); }
        for (let i = 0; i < 6; i++) box(0.018, 0.02, 0.02, gm, 0.066, 0.02 + Math.cos(i / 6 * 6.28) * 0.066, 0.26 + Math.sin(i / 6 * 6.28) * 0.066);
        cyl(0.014, 0.014, 0.34, gm, -0.052, -0.02, 0.32, true);
        g.userData.core = energySphere(0.04, 0.02, 0.08, -0.04);
        strip(0.016, 0.012, 0.44, 0, 0.068, 0.02); sigRing(0.78, 0.04, 0.01);
      },
      blackshark() {
        profile([[-0.2, 0.06], [-0.02, 0.19], [0.1, 0.2], [0.18, 0.075], [0.0, 0.06]], 0.022, matSteel, 0, 0, 0.02, 0.003);
        for (let i = 0; i < 5; i++) sigCone(0.012, 0.05, matBladeS, -0.03 + (i % 2) * 0.06, 0.048, 0.62 + i * 0.02, Math.PI, 0, 0);
        g.userData.core = energySphere(0.045, 0, 0.085, 0.06);
        strip(0.018, 0.012, 0.46, 0.05, 0.03, 0.03); strip(0.018, 0.012, 0.46, -0.05, 0.03, 0.03); sigRing(0.82, 0.042, 0.01);
      },
      supernova() {
        sigRing(0.76, 0.064, 0.01); sigRing(0.66, 0.045, 0.01);
        for (let i = 0; i < 4; i++) box(0.012, 0.012, 0.26, matGlowC, 0, 0.07, 0.02, 0, i * Math.PI / 4, 0);
        g.userData.core = energySphere(0.055, 0, 0.075, -0.02);
        strip(0.016, 0.01, 0.46, 0, 0.066, 0.04);
      },
      apocalypse() {
        wingPair(0xfff1c8, 0.14, -0.1, 0.42, 0.22, 0.5);
        const halo = new T.Mesh(new T.TorusGeometry(0.075, 0.011, 8, 24), matGlowC); halo.rotation.x = Math.PI / 2; halo.position.set(0, 0.158, 0.12); g.add(halo);
        g.userData.core = energySphere(0.045, 0, 0.085, -0.04);
        strip(0.018, 0.012, 0.46, 0.05, 0.03, 0.03); strip(0.018, 0.012, 0.46, -0.05, 0.03, 0.03); sigRing(0.8, 0.04, 0.008);
      },
      goldrose() {
        for (let i = 0; i < 4; i++) {
          const r = new T.Mesh(sphGeo(0.034, 10), matGoldS); r.position.set((i % 2 ? 1 : -1) * 0.06, 0.095 - (i % 2) * 0.03, -0.06 + i * 0.15); g.add(r);
          const l = new T.Mesh(boxGeo(0.05, 0.012, 0.03), energyMat(0x6be07a, 0.8)); l.position.set((i % 2 ? -1 : 1) * 0.062, 0.085 - (i % 2) * 0.03, -0.04 + i * 0.15); l.rotation.z = i % 2 ? 0.5 : -0.5; g.add(l);
        }
        g.userData.core = energySphere(0.04, 0, 0.085, 0.08);
        strip(0.016, 0.012, 0.44, 0, 0.07, 0.03); sigRing(0.78, 0.04, 0.01);
      },
      xuanwu() {
        for (let i = 0; i < 4; i++) { box(0.105, 0.02, 0.085, matGoldS2, 0, 0.072, -0.12 + i * 0.095); box(0.07, 0.03, 0.06, matDark, 0, 0.088, -0.12 + i * 0.095); }
        for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const s = new T.Mesh(sphGeo(0.022, 8), energyMat(0x6fe0a0, 1.2)); s.position.set(Math.cos(a) * 0.056, 0.02 + Math.sin(a) * 0.056, 0.56); g.add(s); }
        g.userData.core = energySphere(0.042, 0, 0.08, 0.02);
        strip(0.016, 0.012, 0.44, 0.05, 0.025, 0.03); strip(0.016, 0.012, 0.44, -0.05, 0.025, 0.03); sigRing(0.8, 0.04, 0.01);
      },
      white() {
        wingPair(0xf0f4f8, 0.12, -0.12, 0.36, 0.18, 0.55);
        g.userData.core = energySphere(0.042, 0, 0.082, 0.02);
        strip(0.018, 0.012, 0.44, 0, 0.068, 0.03); sigRing(0.78, 0.042, 0.01);
      },
      zhuque() {
        wingPair(0xff7a2a, 0.13, -0.13, 0.4, 0.24, 0.6);
        box(0.08, 0.06, 0.16, matGoldS, 0, 0.1, 0.4); sigCone(0.02, 0.14, matGoldS, 0, 0.16, 0.34, -0.4, 0, 0);
        g.userData.core = energySphere(0.045, 0, 0.1, -0.02);
        strip(0.016, 0.012, 0.44, 0, 0.07, 0.03); sigRing(0.8, 0.042, 0.01);
      },
      fire91() {
        for (let i = 0; i < 3; i++) sigCone(0.03, 0.22 + i * 0.05, energyMat(0xff7a2a, 1.7), (i - 1) * 0.05, 0.035, 0.66 + i * 0.02, Math.PI / 2 - 0.15, 0, 0);
        g.userData.core = energySphere(0.045, 0, 0.06, 0.05);
        strip(0.016, 0.012, 0.4, 0, 0.068, 0.03); sigRing(0.7, 0.035, 0.01);
      },
      tianlong() {
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2.4; const s = new T.Mesh(sphGeo(0.024, 8), matGoldS); s.position.set(Math.cos(a) * 0.045, 0.012 + Math.sin(a) * 0.045, 0.34 + i * 0.075); g.add(s); }
        box(0.085, 0.065, 0.14, matGoldS, 0, 0.035, 0.95);
        sigCone(0.018, 0.11, matGoldS, -0.032, 0.085, 0.91, -0.5, 0, 0.4); sigCone(0.018, 0.11, matGoldS, 0.032, 0.085, 0.91, -0.5, 0, -0.4);
        g.userData.core = energySphere(0.036, 0, 0.14, -0.22);
        strip(0.014, 0.012, 0.46, 0, 0.05, 0.2); sigRing(1.12, 0.036, 0.01);
      },
      judge() {
        wingPair(0xdfe8ff, 0.17, -0.16, 0.42, 0.24, 0.55);
        const halo = new T.Mesh(new T.TorusGeometry(0.08, 0.011, 8, 24), matGlowC); halo.rotation.x = Math.PI / 2; halo.position.set(0, 0.205, 0.02); g.add(halo);
        g.userData.core = energySphere(0.038, 0, 0.145, 0.14);
        strip(0.014, 0.012, 0.5, 0, 0.058, 0.1); sigRing(1.12, 0.036, 0.01);
      },
      aurora() {
        box(0.045, 0.045, 0.14, matDark, 0, -0.06, 0.72);
        const beam = new T.Mesh(boxGeo(0.01, 0.01, 0.8), new T.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.65, blending: T.AdditiveBlending, depthWrite: false })); beam.position.set(0, -0.06, 1.14); g.add(beam);
        for (const zz of [0.9, 0.98, 1.06]) box(0.06, 0.02, 0.03, matGlowC, 0, -0.05, zz);
        g.userData.core = energySphere(0.04, 0, 0.15, -0.2);
        strip(0.02, 0.014, 0.46, 0.066, 0.036, 0.0); strip(0.02, 0.014, 0.46, -0.066, 0.036, 0.0); sigRing(1.2, 0.05, 0.0);
      },
      bzhuque() {
        wingPair(0xff5a2a, 0.16, -0.2, 0.46, 0.26, 0.6);
        box(0.09, 0.07, 0.16, matGoldS, 0, 0.06, 0.2);
        for (let i = 0; i < 4; i++) sigCone(0.03, 0.2 + i * 0.04, energyMat(0xff7a2a, 1.6), (i % 2 ? 1 : -1) * 0.08, 0.1 - i * 0.025, -0.08 - i * 0.05, -0.9, 0, (i % 2 ? 1 : -1) * 0.7);
        g.userData.core = energySphere(0.05, 0, 0.15, -0.02);
        strip(0.02, 0.014, 0.46, 0.066, 0.036, 0.0); strip(0.02, 0.014, 0.46, -0.066, 0.036, 0.0); sigRing(1.2, 0.05, 0.0);
      },
      coil() {
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2.6; const s = new T.Mesh(sphGeo(0.024, 8), matChrome); s.position.set(Math.cos(a) * 0.052, 0.012 + Math.sin(a) * 0.052, 0.28 + i * 0.06); g.add(s); }
        box(0.085, 0.06, 0.14, matChrome, 0, 0.05, 0.94);
        g.userData.core = energySphere(0.045, 0, 0.07, -0.06);
        strip(0.016, 0.01, 0.4, 0, 0.072, 0.05); sigRing(1.04, 0.04, 0.01);
      },
      inferno() {
        const drum = new T.Mesh(cylGeo(0.075, 0.075, 0.075, 18), matDark); drum.rotation.x = Math.PI / 2; drum.position.set(0, -0.11, 0.06); g.add(drum);
        const drumR = new T.Mesh(new T.TorusGeometry(0.075, 0.012, 8, 22), matGoldS); drumR.position.set(0, -0.11, 0.1); g.add(drumR);
        box(0.075, 0.06, 0.12, matGoldS, 0, 0.085, 0.42);
        sigCone(0.018, 0.1, matGoldS, -0.028, 0.13, 0.38, -0.5, 0, 0.4); sigCone(0.018, 0.1, matGoldS, 0.028, 0.13, 0.38, -0.5, 0, -0.4);
        g.userData.core = energySphere(0.042, 0, 0.09, -0.02);
        strip(0.016, 0.012, 0.34, 0, 0.07, 0.02); sigRing(0.58, 0.034, 0.0);
      },
      thunder12() {
        const drum = new T.Mesh(cylGeo(0.085, 0.085, 0.08, 18), matDark); drum.rotation.x = Math.PI / 2; drum.position.set(0, -0.1, 0.02); g.add(drum);
        for (const zz of [0.0, 0.06]) { const dr = new T.Mesh(new T.TorusGeometry(0.085, 0.012, 8, 22), matGlowC); dr.position.set(0, -0.1, zz); g.add(dr); }
        for (let i = 0; i < 4; i++) box(0.02, 0.022, 0.1, matGlowC, (i % 2 ? 1 : -1) * 0.07, 0.06, 0.3 + i * 0.06, 0, 0, (i % 2 ? 1 : -1) * 0.5);
        g.userData.core = energySphere(0.045, 0, 0.075, -0.06); sigRing(0.78, 0.04, 0.0);
      },
      shura() {
        profile([[0.1, -0.05], [0.36, -0.035], [0.44, -0.02], [0.34, -0.06], [0.1, -0.085]], 0.016, matBladeS, 0, 0, 0, 0.002);
        g.userData.core = energySphere(0.036, 0, 0.056, -0.03); g.userData.core.material.color.setHex(0xff3a2a);
        strip(0.014, 0.012, 16 * 0.01, 0, 0.045, 0.0);
      },
      tianshen() {
        wingPair(0xffe0a0, 0.062, -0.06, 0.24, 0.12, 0.5, 0.11);
        for (const sx of [-1, 1]) box(0.014, 0.02, 0.18, matGlowC, sx * 0.052, 0.03, 0.0);
        box(0.05, 0.05, 0.05, matGoldS, 0, 0.062, -0.04);
        g.userData.core = energySphere(0.036, 0, 0.06, 0.02);
      }
    };

    /* ============================================================
     * 经典旗舰武器专属建模（雷神 / 火麒麟 / M200-幻神 / 星神 / 毁灭 /
     * 屠龙 / 麒麟刺 / COP357 / 双持柯尔特 / 炼狱加特林）
     * ============================================================ */
    let sigBuilt = false;
    const matGoldS = new T.MeshStandardMaterial({ color: 0xc7902f, roughness: 0.3, metalness: 0.86 });
    const matGoldS2 = new T.MeshStandardMaterial({ color: 0x91651f, roughness: 0.4, metalness: 0.82 });
    const matGlowC = matGlowCore;
    const matBladeS = new T.MeshStandardMaterial({ color: 0xcfdbe6, roughness: 0.24, metalness: 0.55, emissive: 0x16222e, emissiveIntensity: 0.6, map: M.gunMetalTexture(0xcfdbe6) });
    function sigCone(r, h, mat, x, y, z, rx, ry, rz) {
      const m = new T.Mesh(new T.ConeGeometry(r, h, 8), mat); m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      g.add(m); return m;
    }
    // 竖直面轮廓挤出（刀刃 / 异形件）
    function vprofile(pts, depth, mat, x, y, z, bevel) {
      const shape = new T.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const bv = bevel === undefined ? 0.003 : bevel;
      const geo = new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, steps: 1, curveSegments: 2 });
      geo.translate(0, 0, -depth / 2);
      const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m;
    }
    function sigRing(z, r, y) {
      const mat = new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
      const ring = new T.Mesh(new T.TorusGeometry(r, 0.007, 8, 24), mat);
      ring.position.set(0, y || 0, z); g.add(ring); return ring;
    }
    function energySphere(r, x, y, z) {
      const e = new T.Mesh(sphGeo(r, 12), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }));
      e.position.set(x || 0, y || 0, z || 0); g.add(e); return e;
    }

    if (sig === 'thunder') {
      // M4A1-雷神：银蓝机匣 + 金饰 + 四叉消焰器 + 电弧核心
      profile([[-0.44,0.035],[-0.44,-0.02],[-0.32,-0.03],[-0.30,-0.005],[-0.16,-0.005],[-0.16,-0.03],[0.14,-0.03],[0.14,-0.015],[0.38,-0.015],[0.38,0.015],[0.14,0.03],[-0.16,0.055],[-0.30,0.045],[-0.44,0.05]], 0.09, matBody);
      profile([[-0.47,0.05],[-0.30,0.056],[-0.30,0.005],[-0.47,0.0]], 0.075, matSteel, 0, 0, 0, 0.004);
      profile([[-0.16,0.055],[0.14,0.04],[0.17,0.064],[-0.16,0.074]], 0.07, matSteel, 0, 0, 0, 0.004);
      box(0.1, 0.03, 0.09, matGoldS, 0, 0.0, 0.2);
      profile([[0.16,-0.03],[0.42,-0.03],[0.42,0.035],[0.16,0.04]], 0.078, matDark, 0, 0, 0, 0.006);
      for (let i = 0; i < 4; i++) box(0.086, 0.012, 0.03, matGlowC, 0, 0.005, 0.21 + i * 0.05);
      profile([[-0.09,-0.03],[0.01,-0.03],[-0.01,-0.17],[-0.11,-0.17]], 0.055, matDark, 0, 0, 0, 0.005);
      profile([[0.04,-0.03],[0.11,-0.03],[0.12,-0.15],[0.06,-0.19],[-0.01,-0.17]], 0.05, matDark, 0, 0, 0, 0.005);
      box(0.058, 0.016, 0.05, matGoldS, 0.07, -0.1, 0.09);
      cyl(0.02, 0.02, 0.34, matSteel, 0, 0.008, 0.58, true);
      cyl(0.038, 0.038, 0.1, matSteel, 0, 0.008, 0.77, true);
      cyl(0.042, 0.042, 0.03, matGoldS, 0, 0.008, 0.73, true);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; box(0.02, 0.02, 0.17, matGoldS, Math.cos(a) * 0.042, 0.008 + Math.sin(a) * 0.042, 0.85); }
      profile([[-0.14,0.07],[0.14,0.058],[0.14,0.08],[-0.14,0.092]], 0.05, matDark, 0, 0, 0, 0.002);
      for (let i = 0; i < 5; i++) box(0.04, 0.014, 0.026, matSteel, 0, 0.088, -0.12 + i * 0.055);
      // 两侧能量核心盘
      for (const sx of [-1, 1]) {
        const c = new T.Mesh(cylGeo(0.036, 0.036, 0.018, 16), energyMat(glowColor, 2.0));
        c.rotation.z = Math.PI / 2; c.position.set(sx * 0.056, 0.012, 0.0); g.add(c);
        const ringC = new T.Mesh(new T.TorusGeometry(0.04, 0.008, 8, 20), matGoldS);
        ringC.rotation.y = Math.PI / 2; ringC.position.set(sx * 0.058, 0.012, 0.0); g.add(ringC);
      }
      // 电弧：机匣四角锯齿闪电
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
        box(0.009, 0.012, 0.08, matGlowC, sx * 0.06, 0.022, -0.09 + i * 0.055, 0, 0, sx * (i % 2 ? 0.55 : -0.55));
      }
      strip(0.016, 0.01, 0.5, 0, 0.074, 0.04);
      strip(0.01, 0.016, 0.36, 0.052, 0.02, -0.08); strip(0.01, 0.016, 0.36, -0.052, 0.02, -0.08);
      g.userData.core = energySphere(0.04, 0.0, 0.0, 0.02);
      sigRing(0.93, 0.05, 0.008);
      sigBuilt = true;
    } else if (sig === 'flame') {
      // AK47-火麒麟：赤红枪身 + 木质护木 + 麒麟头与金角 + 喷焰翼刃
      profile([[-0.38,0.04],[-0.38,-0.02],[-0.28,-0.04],[-0.12,-0.04],[-0.10,-0.02],[0.16,-0.02],[0.24,-0.035],[0.32,-0.01],[0.32,0.04],[0.12,0.055],[-0.10,0.06],[-0.24,0.05]], 0.09, matBody);
      profile([[-0.43,0.055],[-0.26,0.068],[-0.2,0.02],[-0.24,-0.02],[-0.41,-0.04]], 0.072, matWood, 0, 0, 0, 0.006);
      profile([[0.18,-0.02],[0.46,-0.02],[0.46,0.045],[0.2,0.058]], 0.082, matWood2, 0, 0, 0, 0.006);
      profile([[0.02,-0.04],[0.1,-0.04],[0.13,-0.14],[0.11,-0.23],[0.04,-0.25],[0.0,-0.15]], 0.055, matDark, 0, 0, 0, 0.005);
      box(0.064, 0.055, 0.22, matBody, 0, -0.028, 0.04);
      box(0.068, 0.008, 0.2, matGoldS, 0, -0.004, 0.04);
      box(0.068, 0.008, 0.2, matGoldS2, 0, -0.052, 0.04);
      profile([[-0.12,-0.04],[-0.02,-0.04],[-0.03,-0.17],[-0.13,-0.17]], 0.055, matDark, 0, 0, 0, 0.005);
      cyl(0.02, 0.02, 0.56, matSteel, 0, 0.0, 0.64, true);
      cyl(0.03, 0.03, 0.09, matGoldS, 0, 0.0, 0.95, true);
      cyl(0.014, 0.014, 0.36, matSteel, 0, 0.052, 0.5, true);
      // 麒麟头
      box(0.095, 0.09, 0.2, matGoldS, 0, 0.115, 0.3);
      box(0.072, 0.058, 0.15, matGoldS, 0, 0.1, 0.45);
      box(0.056, 0.03, 0.12, matGoldS2, 0, 0.07, 0.49);
      for (const sx of [-1, 1]) {
        sigCone(0.03, 0.28, matGoldS, sx * 0.052, 0.215, 0.24, -0.55, 0, sx * -0.28);
        sigCone(0.02, 0.16, matGoldS2, sx * 0.04, 0.18, 0.33, -0.3, 0, sx * 0.35);
        energySphere(0.019, sx * 0.037, 0.128, 0.465);
        for (let i = 0; i < 3; i++) {
          const f = new T.Mesh(new T.ConeGeometry(0.032, 0.24 + i * 0.05, 6), energyMat(glowColor, 1.7));
          f.position.set(sx * 0.085, 0.075 - i * 0.03, 0.05 - i * 0.1);
          f.rotation.set(-0.95 - i * 0.15, 0, sx * 0.72); g.add(f);
        }
      }
      strip(0.014, 0.012, 0.5, 0.05, 0.022, 0.02); strip(0.014, 0.012, 0.5, -0.05, 0.022, 0.02);
      strip(0.012, 0.012, 0.46, 0, 0.058, 0.5);
      g.userData.core = energySphere(0.038, 0, 0.115, 0.3);
      sigRing(0.99, 0.045, 0.0);
      sigBuilt = true;
    } else if (sig === 'm200') {
      // M200-幻神：黑金轻狙 —— 细长重管 + 六边形消音器 + 大倍率瞄准镜 + 镂空枪托 + 折叠脚架 + 幽蓝光效
      // 机匣（黑金主体）
      profile([[-0.28,0.05],[-0.28,-0.035],[-0.15,-0.052],[-0.1,-0.02],[0.18,-0.02],[0.18,-0.045],[0.32,-0.028],[0.32,0.045],[0.14,0.064],[-0.14,0.064],[-0.22,0.052]], 0.105, matBody);
      box(0.11, 0.02, 0.26, matGoldS, 0, 0.052, 0.02);
      for (const sx of [-1, 1]) box(0.012, 0.028, 0.32, matGoldS2, sx * 0.056, 0.016, 0.02);
      // 细长枪管 + 六边形消音器 + 金箍
      cyl(0.024, 0.028, 0.74, matSteel, 0, 0.014, 0.68, true);
      const sup = new T.Mesh(new T.CylinderGeometry(0.052, 0.052, 0.36, 6), matDark); sup.rotation.x = Math.PI / 2; sup.position.set(0, 0.014, 1.16); g.add(sup);
      const supR1 = new T.Mesh(new T.CylinderGeometry(0.062, 0.062, 0.038, 6), matGoldS); supR1.rotation.x = Math.PI / 2; supR1.position.set(0, 0.014, 0.985); g.add(supR1);
      const supR2 = new T.Mesh(new T.CylinderGeometry(0.058, 0.058, 0.024, 6), matGoldS2); supR2.rotation.x = Math.PI / 2; supR2.position.set(0, 0.014, 1.325); g.add(supR2);
      // 消音器侧面散热槽（幽蓝发光缝）
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) box(0.01, 0.012, 0.07, matGlowC, sx * 0.046, 0.014, 1.06 + i * 0.1);
      sigRing(1.345, 0.04, 0.014);
      // 大倍率瞄准镜：主镜筒 + 物镜喇叭口 + 目镜 + 调节旋钮 + 镀膜镜片
      cyl(0.042, 0.042, 0.5, matDark, 0, 0.155, 0.06, true);
      cyl(0.062, 0.046, 0.11, matDark, 0, 0.155, 0.34, true);
      cyl(0.056, 0.044, 0.09, matDark, 0, 0.155, -0.22, true);
      cyl(0.048, 0.048, 0.026, matGoldS, 0, 0.155, 0.275, true);
      cyl(0.046, 0.046, 0.022, matGoldS, 0, 0.155, -0.17, true);
      box(0.046, 0.05, 0.05, matGoldS2, 0, 0.212, 0.05);
      box(0.05, 0.04, 0.05, matDark, 0.05, 0.155, 0.05); box(0.05, 0.04, 0.05, matDark, -0.05, 0.155, 0.05);
      for (const zz of [-0.08, 0.16]) { box(0.036, 0.06, 0.05, matDark, 0, 0.105, zz); box(0.05, 0.018, 0.06, matSteel, 0, 0.082, zz); }
      const lensF = new T.Mesh(new T.CircleGeometry(0.056, 24), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      lensF.position.set(0, 0.155, 0.398); g.add(lensF);
      const lensB = new T.Mesh(new T.CircleGeometry(0.044, 24), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      lensB.position.set(0, 0.155, -0.268); lensB.rotation.y = Math.PI; g.add(lensB);
      // 镂空枪托：上梁 + 贴腮板 + 下撑杆 + 缓冲垫 + 尾部单脚架
      box(0.066, 0.042, 0.3, matDark, 0, 0.026, -0.42);
      box(0.088, 0.052, 0.26, matDark, 0, 0.078, -0.44);
      box(0.094, 0.014, 0.2, matGoldS2, 0, 0.108, -0.44);
      box(0.028, 0.05, 0.03, matChrome, 0.05, 0.07, -0.36);
      box(0.06, 0.04, 0.32, matDark, 0, -0.132, -0.44, -0.34, 0, 0);
      box(0.1, 0.2, 0.05, matDark, 0, -0.022, -0.66);
      box(0.104, 0.03, 0.058, matGoldS, 0, 0.062, -0.66); box(0.104, 0.03, 0.058, matGoldS2, 0, -0.105, -0.66);
      cyl(0.014, 0.014, 0.12, matSteel, 0, -0.13, -0.6, false);
      box(0.05, 0.03, 0.06, matSteel, 0, -0.075, -0.59);
      // 握把 / 扳机护圈 / 弹匣
      profile([[-0.15,-0.045],[-0.05,-0.045],[-0.04,-0.17],[-0.055,-0.25],[-0.125,-0.25],[-0.14,-0.17]], 0.06, matDark, 0, 0, 0, 0.006);
      box(0.02, 0.012, 0.11, matSteel, 0, -0.1, 0.06); box(0.02, 0.05, 0.014, matSteel, 0, -0.075, 0.11);
      box(0.016, 0.034, 0.016, matGoldS, 0, -0.07, 0.035, 0.3, 0, 0);
      box(0.072, 0.13, 0.11, matDark, 0, -0.105, 0.02);
      box(0.078, 0.022, 0.116, matGoldS, 0, -0.176, 0.02);
      // 枪机拉柄 + 抛壳窗
      box(0.014, 0.03, 0.12, matDark, 0.054, 0.02, -0.04);
      box(0.03, 0.018, 0.06, matSteel, 0.062, 0.026, -0.09);
      const boltKnob = new T.Mesh(sphGeo(0.024, 12), matChrome); boltKnob.position.set(0.088, 0.026, -0.11); g.add(boltKnob);
      // 折叠两脚架（收拢在护木下方）
      box(0.06, 0.03, 0.05, matSteel, 0, -0.03, 0.46);
      for (const sx of [-1, 1]) {
        box(0.022, 0.022, 0.3, matGoldS2, sx * 0.036, -0.045, 0.6, 0, sx * 0.05, 0);
        const foot = new T.Mesh(sphGeo(0.022, 10), matDark); foot.position.set(sx * 0.05, -0.05, 0.75); g.add(foot);
      }
      // 幽蓝能量灯带 + 能量核心
      strip(0.014, 0.01, 0.42, 0.054, 0.02, 0.03); strip(0.014, 0.01, 0.42, -0.054, 0.02, 0.03);
      strip(0.014, 0.01, 0.24, 0, 0.12, -0.44);
      strip(0.012, 0.01, 0.3, 0, 0.01, 0.44);
      g.userData.core = energySphere(0.04, 0, 0.12, 0.18);
      sigBuilt = true;
    } else if (sig === 'star') {
      // Kar98K-星神：深蓝枪身 + 金色件 + 长镜星芒 + 星空光条
      profile([[-0.5,0.04],[-0.5,-0.03],[-0.36,-0.046],[-0.2,-0.02],[0.06,-0.02],[0.2,-0.03],[0.28,0.005],[0.28,0.04],[0.06,0.05],[-0.2,0.05],[-0.36,0.045]], 0.088, matBody);
      box(0.078, 0.058, 0.64, matWood2, 0, -0.018, 0.52);
      box(0.088, 0.068, 0.3, matWood, 0, -0.012, -0.4);
      box(0.094, 0.03, 0.22, matGoldS, 0, 0.034, -0.4);
      box(0.09, 0.016, 0.5, matGoldS2, 0, -0.048, 0.46);
      cyl(0.02, 0.02, 0.62, matSteel, 0, 0.022, 0.63, true);
      box(0.05, 0.065, 0.04, matGoldS, 0, 0.048, 0.95);
      cyl(0.018, 0.018, 0.22, matGoldS, 0, 0.022, -0.02, true);
      box(0.03, 0.02, 0.06, matChrome, 0.062, 0.02, -0.06);
      box(0.03, 0.05, 0.03, matGoldS, 0.082, 0.02, -0.06);
      box(0.06, 0.07, 0.15, matGoldS2, 0, -0.012, 0.17);
      // 瞄准镜
      cyl(0.036, 0.036, 0.44, matDark, 0, 0.132, 0.06, true);
      cyl(0.052, 0.052, 0.075, matGoldS, 0, 0.132, 0.29, true);
      cyl(0.05, 0.05, 0.075, matDark, 0, 0.132, -0.17, true);
      box(0.03, 0.055, 0.05, matDark, 0, 0.095, -0.08); box(0.03, 0.055, 0.05, matDark, 0, 0.095, 0.16);
      energySphere(0.04, 0, 0.132, 0.33);
      // 两侧六芒星徽记
      for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
        box(0.01, 0.014, 0.13, matGlowC, sx * 0.056, 0.0, -0.16, Math.PI / 3 * i, 0, 0);
      }
      strip(0.014, 0.012, 0.46, 0, 0.072, 0.02);
      strip(0.012, 0.014, 0.4, 0.052, -0.005, 0.1); strip(0.012, 0.014, 0.4, -0.052, -0.005, 0.1);
      g.userData.core = energySphere(0.03, 0, 0.07, 0.06);
      sigRing(1.02, 0.04, 0.022);
      sigBuilt = true;
    } else if (sig === 'barrett') {
      // 巴雷特-毁灭：重炮机匣 + 方形制退器 + 大狙镜 + 毁灭红光
      profile([[-0.28,0.055],[-0.28,-0.035],[-0.16,-0.05],[-0.13,-0.015],[0.16,-0.015],[0.16,-0.04],[0.26,-0.03],[0.26,0.045],[0.1,0.065],[-0.16,0.065],[-0.2,0.055]], 0.13, matBody);
      box(0.105, 0.1, 0.24, matDark, 0, -0.05, 0.02);
      box(0.11, 0.03, 0.22, matGoldS2, 0, 0.045, 0.02);
      cyl(0.034, 0.034, 0.92, matSteel, 0, 0.01, 0.76, true);
      box(0.11, 0.085, 0.24, matSteel, 0, 0.01, 1.21);
      box(0.12, 0.03, 0.16, matGoldS, 0, 0.01, 1.13);
      for (let i = 0; i < 3; i++) for (const sx of [-1, 1]) box(0.012, 0.03, 0.036, matGlowC, sx * 0.058, 0.01, 1.14 + i * 0.06);
      box(0.05, 0.05, 0.26, matSteel, 0, 0.07, 0.5);
      box(0.09, 0.13, 0.34, matDark, 0, -0.045, -0.38);
      box(0.1, 0.05, 0.2, matWood, 0, 0.048, -0.42);
      box(0.12, 0.03, 0.08, matGoldS, 0, -0.112, -0.5);
      cyl(0.042, 0.042, 0.42, matDark, 0, 0.152, 0.05, true);
      cyl(0.06, 0.06, 0.09, matChrome, 0, 0.152, 0.3, true);
      cyl(0.056, 0.056, 0.08, matChrome, 0, 0.152, -0.2, true);
      box(0.03, 0.05, 0.05, matDark, 0, 0.11, -0.08); box(0.03, 0.05, 0.05, matDark, 0, 0.11, 0.16);
      box(0.03, 0.04, 0.26, matDark, 0, 0.104, 0.22);
      profile([[-0.13,-0.05],[-0.03,-0.05],[-0.04,-0.2],[-0.14,-0.2]], 0.06, matDark, 0, 0, 0, 0.005);
      box(0.085, 0.16, 0.12, matDark, 0, -0.12, -0.02);
      for (const sx of [-1, 1]) box(0.035, 0.24, 0.04, matDark, sx * 0.09, -0.16, 0.62, 0.25, 0, sx * 0.2);
      strip(0.02, 0.014, 0.5, 0.068, 0.035, 0.0); strip(0.02, 0.014, 0.5, -0.068, 0.035, 0.0);
      strip(0.02, 0.012, 0.5, 0, 0.078, 0.0);
      energySphere(0.045, 0, 0.152, 0.33);
      g.userData.core = energySphere(0.04, 0, 0.02, 0.3);
      sigRing(1.36, 0.055, 0.01);
      sigBuilt = true;
    } else if (sig === 'dragonblade') {
      // 尼泊尔-屠龙：弯刀 + 龙首护手 + 金柄 + 熔岩刃光
      box(0.046, 0.24, 0.05, matDark, 0, -0.16, 0);
      for (let i = 0; i < 4; i++) box(0.052, 0.012, 0.056, matGoldS, 0, -0.23 + i * 0.045, 0);
      box(0.056, 0.022, 0.06, matGoldS, 0, -0.28, 0);
      box(0.15, 0.036, 0.075, matGoldS, 0, -0.03, 0);
      for (const sx of [-1, 1]) {
        sigCone(0.03, 0.14, matGoldS, sx * 0.075, 0.0, 0, 0, 0, sx * -1.1);
        energySphere(0.012, sx * 0.058, -0.035, 0.042);
      }
      // 弧形刀身
      vprofile([[0.02,0.0],[0.075,0.0],[0.105,0.1],[0.1,0.3],[0.075,0.46],[0.025,0.62],[-0.01,0.66],[-0.03,0.52],[-0.05,0.34],[-0.065,0.16],[-0.058,0.06]], 0.028, matBladeS, 0.01, 0.005, 0, 0.004);
      vprofile([[0.08,0.02],[0.106,0.1],[0.101,0.3],[0.076,0.46],[0.026,0.62],[0.04,0.45],[0.066,0.28],[0.064,0.08]], 0.012, new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.62, blending: T.AdditiveBlending, depthWrite: false }), 0.011, 0.005, 0, 0.002);
      box(0.012, 0.42, 0.034, energyMat(glowColor, 1.6), 0.0, 0.3, 0);
      // 刀背锯齿（龙鳞）
      for (let i = 0; i < 5; i++) sigCone(0.014, 0.06, matGoldS, -0.04 - i * 0.002, 0.14 + i * 0.075, 0, 0, 0, 0.9);
      sigBuilt = true;
    } else if (sig === 'kylin') {
      // 指虎-麒麟刺：四指环 + 金鳞护手 + 四根发光尖刺
      for (let i = 0; i < 4; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(0.033, 0.011, 8, 18), matGoldS);
        ring.position.set(-0.066 + i * 0.044, -0.02, 0); g.add(ring);
      }
      box(0.21, 0.036, 0.065, matBody, 0, -0.078, -0.005);
      for (let i = 0; i < 3; i++) box(0.19, 0.018, 0.055, i % 2 ? matGoldS2 : matGoldS, 0, -0.02 - i * 0.028, -0.04 - i * 0.015);
      for (let i = 0; i < 4; i++) {
        const spike = new T.Mesh(new T.ConeGeometry(0.017, 0.26, 8), matBladeS);
        spike.rotation.x = Math.PI / 2; spike.position.set(-0.066 + i * 0.044, 0.022, 0.15); g.add(spike);
        box(0.016, 0.018, 0.11, matGlowC, -0.066 + i * 0.044, 0.022, 0.065);
        box(0.026, 0.045, 0.03, matGoldS, -0.066 + i * 0.044, 0.02, 0.02);
      }
      strip(0.014, 0.02, 0.016, 0.1, 0.01, 0); strip(0.014, 0.02, 0.016, -0.1, 0.01, 0);
      energySphere(0.03, 0, -0.075, 0.0);
      sigBuilt = true;
    } else if (sig === 'cop') {
      // COP 357-猎魔：四管 2x2 排列 + 厚实铰链机匣 + 高置握把
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        cyl(0.02, 0.02, 0.27, matSteel, sx * 0.023, sy * 0.022, 0.11, true);
        const bore = new T.Mesh(cylGeo(0.012, 0.012, 0.022, 10), matGlowC); bore.rotation.x = Math.PI / 2; bore.position.set(sx * 0.023, sy * 0.022, 0.243); g.add(bore);
      }
      box(0.104, 0.094, 0.055, matGoldS, 0, 0, 0.185);
      box(0.104, 0.094, 0.045, matGoldS2, 0, 0, -0.005);
      box(0.108, 0.02, 0.19, matGoldS, 0, 0.05, 0.09);
      box(0.108, 0.02, 0.19, matGoldS2, 0, -0.05, 0.09);
      rbox(0.1, 0.09, 0.14, matBody, 0, 0, -0.085);
      box(0.082, 0.065, 0.055, matDark, 0, 0, -0.17);
      box(0.03, 0.06, 0.04, matChrome, 0, 0.065, -0.17, -0.4);
      profile([[-0.11,-0.03],[-0.03,-0.03],[-0.06,-0.2],[-0.16,-0.19]], 0.062, matDark, 0, -0.02, 0, 0.006);
      box(0.066, 0.15, 0.03, matGoldS2, -0.085, -0.115, 0.0, 0.26);
      box(0.02, 0.012, 0.075, matSteel, 0, -0.1, 0.055);
      box(0.02, 0.052, 0.014, matSteel, 0, -0.078, 0.09);
      box(0.016, 0.038, 0.02, matGoldS, 0, -0.078, 0.03, 0.3);
      box(0.018, 0.026, 0.032, matGlowC, 0, 0.06, 0.21);
      box(0.054, 0.022, 0.028, matDark, 0, 0.06, -0.13);
      strip(0.106, 0.01, 0.07, 0, 0.02, -0.085);
      energySphere(0.024, 0, -0.06, -0.05);
      sigBuilt = true;
    } else if (sig === 'colt') {
      // 柯尔特-双持：左右两把 1911 风格手枪，银滑套 + 金护板
      for (const sx of [-1, 1]) {
        const ox = sx * 0.108, oy = sx < 0 ? -0.012 : 0.0;
        box(0.062, 0.064, 0.34, matSteel, ox, oy + 0.012, 0.05);
        box(0.066, 0.012, 0.31, matGoldS, ox, oy + 0.045, 0.05);
        cyl(0.021, 0.021, 0.05, matChrome, ox, oy + 0.008, 0.24, true);
        for (let i = 0; i < 5; i++) box(0.066, 0.046, 0.012, matDark, ox, oy + 0.012, -0.06 - i * 0.022);
        box(0.032, 0.032, 0.036, matGoldS, ox, oy + 0.052, -0.115);
        box(0.016, 0.022, 0.024, matGlowC, ox, oy + 0.072, -0.085);
        box(0.014, 0.024, 0.022, matGlowC, ox, oy + 0.072, 0.2);
        box(0.06, 0.05, 0.22, matDark, ox, oy - 0.028, 0.03);
        box(0.062, 0.17, 0.08, matWood2, ox, oy - 0.09, -0.06, -0.26, 0, 0);
        box(0.066, 0.022, 0.086, matGoldS, ox, oy - 0.176, -0.09);
        box(0.03, 0.012, 0.085, matSteel, ox, oy - 0.078, 0.035);
        box(0.03, 0.055, 0.014, matSteel, ox, oy - 0.055, 0.076);
        box(0.014, 0.04, 0.016, matGoldS, ox, oy - 0.058, 0.028, 0.3);
        box(0.064, 0.022, 0.14, matGoldS2, ox, oy - 0.008, 0.06);
        strip(0.07, 0.008, 0.22, ox, oy + 0.02, 0.05);
      }
      g.userData.core = energySphere(0.035, 0, 0.0, 0.09);
      sigBuilt = true;
    } else if (sig === 'gatling') {
      // 加特林-炼狱：六管旋转 + 金箍 + 供弹弹鼓 + 双握把 + 炼狱红光
      profile([[-0.3,0.06],[-0.3,-0.04],[-0.16,-0.055],[-0.12,-0.02],[0.12,-0.02],[0.12,0.05],[-0.02,0.08],[-0.2,0.075]], 0.16, matBody, 0, 0, -0.1);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2;
        cyl(0.02, 0.02, 0.84, matSteel, Math.cos(a) * 0.062, 0.02 + Math.sin(a) * 0.062, 0.45, true);
      }
      const rotor = new T.Mesh(cylGeo(0.108, 0.108, 0.1, 18), matGoldS); rotor.rotation.x = Math.PI / 2; rotor.position.set(0, 0.02, 0.1); g.add(rotor);
      for (const z of [0.22, 0.52, 0.8]) cyl(0.098, 0.098, 0.055, z === 0.52 ? matGoldS : matDark, 0, 0.02, z, true);
      for (const z of [0.34, 0.64]) {
        const ring = new T.Mesh(new T.TorusGeometry(0.088, 0.013, 8, 24), matGlowC); ring.position.set(0, 0.02, z); g.add(ring);
      }
      rbox(0.18, 0.2, 0.24, matDark, 0, 0.17, -0.12);
      box(0.07, 0.06, 0.42, matDark, 0.13, 0.05, -0.06);
      for (let i = 0; i < 6; i++) box(0.022, 0.03, 0.042, matGoldS, 0.13, 0.088, 0.1 - i * 0.055);
      box(0.036, 0.042, 0.32, matGoldS2, 0, 0.17, 0.14);
      box(0.03, 0.07, 0.03, matDark, 0, 0.13, -0.0); box(0.03, 0.07, 0.03, matDark, 0, 0.13, 0.28);
      box(0.06, 0.14, 0.078, matDark, 0, -0.11, -0.06);
      box(0.06, 0.14, 0.078, matDark, 0, -0.11, -0.2);
      box(0.09, 0.12, 0.26, matDark, 0, -0.02, -0.4);
      box(0.094, 0.03, 0.24, matGoldS2, 0, 0.036, -0.4);
      for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) box(0.012, 0.02, 0.05, matGlowC, sx * 0.088, 0.02, 0.24 + i * 0.11);
      strip(0.02, 0.014, 0.36, 0.086, 0.06, -0.08); strip(0.02, 0.014, 0.36, -0.086, 0.06, -0.08);
      g.userData.core = energySphere(0.05, 0, 0.02, 0.1);
      sigRing(0.88, 0.085, 0.02);
      sigBuilt = true;
    }

    if (!sigBuilt) switch (cat) {
      case 'sniper': {
        if (v === 1) {
          // 重狙（巴雷特式）：粗枪管 + 大型制退器 + 重型机匣
          profile([[-0.250,0.045],[-0.250,-0.030],[-0.150,-0.040],[-0.125,-0.010],[0.125,-0.010],[0.138,-0.030],[0.250,-0.020],[0.250,0.035],[0.125,0.050],[-0.125,0.055],[-0.188,0.045]], 0.120, matBody, 0, 0, 0);
          box(0.08, 0.08, 0.22, matDark, 0, -0.04, 0.04);
          cyl(0.04, 0.04, 0.9, matSteel, 0, 0, 0.68, true);
          cyl(0.055, 0.055, 0.12, matChrome, 0, 0, 1.16, true);   // 大制退器
          box(0.06, 0.05, 0.07, matChrome, 0.06, 0.02, -0.14);    // 枪栓
          box(0.08, 0.12, 0.3, matDark, 0, -0.05, -0.3);          // 重型枪托
          box(0.1, 0.06, 0.18, matWood, 0, 0.05, -0.36);          // 托腮板
          cyl(0.04, 0.04, 0.36, matDark, 0, 0.14, 0.02, true);    // 瞄准镜
          cyl(0.056, 0.056, 0.08, matChrome, 0, 0.14, 0.22, true);
          cyl(0.05, 0.05, 0.06, matChrome, 0, 0.14, -0.18, true);
          box(0.05, 0.16, 0.07, matDark, 0, -0.13, 0.1, -0.15);
          box(0.05, 0.1, 0.08, matDark, 0, -0.11, -0.1);          // 弹匣
          box(0.05, 0.16, 0.03, matDark, -0.14, -0.15, 0.5);      // 两脚架
          box(0.05, 0.16, 0.03, matDark, 0.14, -0.15, 0.5);
          strip(0.02, 0.012, 0.46, 0.06, 0.075, 0);
          strip(0.014, 0.02, 0.46, 0, 0, 0);
          muzzleRing(1.2, 0.05);
        } else if (v === 2) {
          // 无托狙击（bullpup）：弹匣后置 + 前置长枪管 + 一体化托
          profile([[-0.250,0.045],[-0.250,-0.030],[-0.150,-0.040],[-0.125,-0.010],[0.125,-0.010],[0.138,-0.030],[0.250,-0.020],[0.250,0.035],[0.125,0.050],[-0.125,0.055],[-0.188,0.045]], 0.110, matBody, 0, 0, 0);                  // 一体化机匣
          box(0.07, 0.07, 0.18, matDark, 0, -0.04, -0.08);
          cyl(0.028, 0.028, 0.7, matSteel, 0, 0, 0.55, true);     // 枪管
          cyl(0.032, 0.032, 0.08, matChrome, 0, 0, 0.92, true);   // 制退器
          box(0.05, 0.15, 0.09, matDark, 0, -0.11, -0.06, 0.1);   // 后置弹匣
          box(0.06, 0.1, 0.24, matDark, 0, -0.04, -0.3);          // 枪托
          box(0.08, 0.05, 0.14, matWood, 0, 0.04, -0.36);         // 托腮
          cyl(0.035, 0.035, 0.3, matDark, 0, 0.13, 0.08, true);   // 镜
          cyl(0.048, 0.048, 0.06, matChrome, 0, 0.13, 0.24, true);
          cyl(0.042, 0.042, 0.05, matChrome, 0, 0.13, -0.08, true);
          box(0.05, 0.15, 0.07, matDark, 0, -0.13, 0.02, -0.15);  // 握把
          strip(0.02, 0.012, 0.46, 0, 0.07, 0);
          strip(0.012, 0.02, 0.46, 0, 0, 0);
          muzzleRing(0.94, 0.032);
        } else {
          // AWM 枪栓式（经典）：长枪管 + 枪栓 + 托腮枪托 + 两脚架
          profile([[-0.220,0.050],[-0.220,-0.040],[-0.110,-0.050],[0.110,-0.040],[0.220,-0.020],[0.220,0.030],[0.110,0.050],[-0.110,0.055]], 0.100, matBody, 0, 0, 0);
          box(0.07, 0.07, 0.2, matDark, 0, -0.04, 0.05);
          cyl(0.026, 0.026, 0.85, matSteel, 0, 0, 0.64, true);
          cyl(0.03, 0.03, 0.09, matChrome, 0, 0, 1.06, true);
          box(0.05, 0.05, 0.06, matChrome, 0.05, 0.02, -0.12);
          box(0.06, 0.1, 0.28, matWood, 0, -0.05, -0.28);
          box(0.09, 0.05, 0.16, matWood2, 0, 0.05, -0.34);
          cyl(0.035, 0.035, 0.34, matDark, 0, 0.12, 0.02, true);
          cyl(0.05, 0.05, 0.08, matChrome, 0, 0.12, 0.2, true);
          cyl(0.045, 0.045, 0.06, matChrome, 0, 0.12, -0.16, true);
          box(0.05, 0.16, 0.07, matDark, 0, -0.12, 0.1, -0.15);
          box(0.04, 0.04, 0.3, matDark, 0, 0.075, -0.05);
          box(0.04, 0.16, 0.03, matDark, -0.12, -0.14, 0.5);
          box(0.04, 0.16, 0.03, matDark, 0.12, -0.14, 0.5);
          box(0.05, 0.09, 0.08, matDark, 0, -0.1, -0.1);
          strip(0.02, 0.012, 0.4, 0.046, 0.062, 0);
          strip(0.012, 0.02, 0.4, 0, 0, 0);
          muzzleRing(1.08, 0.034);
        }
        break;
      }
      case 'shotgun': {
        if (v === 1) {
          // 半自动霰弹枪：弹匣供弹 + 长机匣 + 战术托
          profile([[-0.230,0.045],[-0.230,-0.030],[-0.138,-0.040],[-0.115,-0.010],[0.115,-0.010],[0.127,-0.030],[0.230,-0.020],[0.230,0.035],[0.115,0.050],[-0.115,0.055],[-0.173,0.045]], 0.100, matBody, 0, 0, 0);
          cyl(0.034, 0.034, 0.5, matSteel, 0, 0, 0.44, true);
          cyl(0.036, 0.036, 0.05, matChrome, 0, 0, 0.7, true);
          box(0.06, 0.12, 0.09, matDark, 0, -0.1, -0.02, 0.12);   // 直弹匣
          box(0.07, 0.09, 0.24, matDark, 0, -0.03, -0.26);        // 战术托
          box(0.08, 0.05, 0.06, matDark, 0, -0.03, -0.38);        // 托垫
          box(0.05, 0.13, 0.07, matDark, 0, -0.11, 0.1, -0.15);   // 握把
          box(0.05, 0.04, 0.26, matDark, 0, 0.06, 0.08);          // 上导轨
          strip(0.018, 0.012, 0.4, 0, 0.06, 0);
          strip(0.012, 0.02, 0.4, 0, 0, 0);
          muzzleRing(0.72, 0.034);
        } else if (v === 2) {
          // 短管双管霰弹枪（竖排双管）
          profile([[-0.150,0.050],[-0.150,-0.040],[-0.075,-0.050],[0.075,-0.040],[0.150,-0.020],[0.150,0.030],[0.075,0.050],[-0.075,0.055]], 0.090, matBody, 0, 0, 0);
          cyl(0.028, 0.028, 0.42, matSteel, 0, 0.03, 0.34, true);  // 上管
          cyl(0.028, 0.028, 0.42, matSteel, 0, -0.03, 0.34, true); // 下管
          cyl(0.03, 0.03, 0.04, matChrome, 0, 0, 0.56, true);      // 枪口
          box(0.07, 0.1, 0.22, matWood2, 0, -0.04, -0.24);         // 短木托
          box(0.06, 0.12, 0.06, matDark, 0, -0.11, 0.04, -0.15);   // 握把
          strip(0.016, 0.012, 0.26, 0, 0.055, 0);
          muzzleRing(0.58, 0.03);
        } else {
          // 泵动霰弹枪（经典）：粗枪管 + 弹仓 + 木质泵 + 木托
          profile([[-0.190,0.050],[-0.190,-0.040],[-0.095,-0.050],[0.095,-0.040],[0.190,-0.020],[0.190,0.030],[0.095,0.050],[-0.095,0.055]], 0.090, matBody, 0, 0, 0);
          cyl(0.034, 0.034, 0.55, matSteel, 0, 0, 0.46, true);
          cyl(0.028, 0.028, 0.42, matDark, 0, -0.04, 0.4, true);
          cyl(0.032, 0.032, 0.05, matChrome, 0, 0, 0.74, true);
          box(0.07, 0.06, 0.18, matWood, 0, -0.02, 0.16);
          box(0.07, 0.1, 0.26, matWood2, 0, -0.04, -0.26);
          box(0.05, 0.13, 0.07, matDark, 0, -0.11, 0.1, -0.15);
          strip(0.018, 0.012, 0.34, 0, 0.05, 0);
          muzzleRing(0.76, 0.032);
        }
        break;
      }
      case 'mg': {
        if (v === 1) {
          // 加特林：多管旋转 + 圆筒机匣
          profile([[-0.200,0.050],[-0.200,-0.040],[-0.100,-0.050],[0.100,-0.040],[0.200,-0.020],[0.200,0.030],[0.100,0.050],[-0.100,0.055]], 0.130, matBody, 0, 0, -0.05);            // 机匣
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2;
            cyl(0.022, 0.022, 0.6, matSteel, Math.cos(a) * 0.055, Math.sin(a) * 0.055, 0.28, true);
          }
          cyl(0.09, 0.09, 0.16, matChrome, 0, 0, 0.32, true);    // 枪管箍
          cyl(0.028, 0.028, 0.05, matChrome, 0, 0, 0.6, true);    // 枪口
          box(0.08, 0.1, 0.24, matDark, 0, -0.03, -0.26);        // 托
          box(0.06, 0.14, 0.08, matDark, 0, -0.13, 0.02, -0.15); // 握把
          box(0.1, 0.12, 0.24, matDark, 0, 0.14, -0.05);         // 供弹箱
          strip(0.02, 0.014, 0.38, 0, 0.075, 0);
          muzzleRing(0.62, 0.05);
        } else if (v === 2) {
          // 重机枪（RPK式）：长粗枪管 + 大弹鼓 + 提把
          profile([[-0.240,0.045],[-0.240,-0.030],[-0.144,-0.040],[-0.120,-0.010],[0.120,-0.010],[0.132,-0.030],[0.240,-0.020],[0.240,0.035],[0.120,0.050],[-0.120,0.055],[-0.180,0.045]], 0.120, matBody, 0, 0, 0);
          cyl(0.032, 0.032, 0.8, matSteel, 0, 0, 0.6, true);
          cyl(0.035, 0.035, 0.06, matChrome, 0, 0, 1.0, true);
          box(0.08, 0.1, 0.14, matDark, 0, -0.09, -0.04);        // 大弹鼓
          cyl(0.06, 0.06, 0.1, matDark, 0, -0.12, 0.02, true);    // 弹鼓圆柱
          box(0.05, 0.05, 0.26, matDark, 0, 0.13, 0.02);          // 提把
          box(0.07, 0.1, 0.26, matDark, 0, -0.02, -0.3);          // 托
          box(0.06, 0.14, 0.08, matDark, 0, -0.12, 0.1, -0.15);
          strip(0.02, 0.014, 0.44, 0, 0.075, 0);
          muzzleRing(1.02, 0.034);
        } else {
          // M249 轻机枪：粗枪管 + 弹链盒 + 提把 + 两脚架
          profile([[-0.250,0.045],[-0.250,-0.030],[-0.150,-0.040],[-0.125,-0.010],[0.125,-0.010],[0.138,-0.030],[0.250,-0.020],[0.250,0.035],[0.125,0.050],[-0.125,0.055],[-0.188,0.045]], 0.130, matBody, 0, 0, 0);
          cyl(0.034, 0.034, 0.7, matSteel, 0, 0, 0.58, true);
          cyl(0.036, 0.036, 0.05, matChrome, 0, 0, 0.94, true);
          box(0.1, 0.13, 0.32, matDark, 0, 0.09, -0.03);
          box(0.05, 0.05, 0.24, matDark, 0, 0.15, 0.02);
          box(0.04, 0.22, 0.04, matDark, -0.13, -0.15, 0.45);
          box(0.04, 0.22, 0.04, matDark, 0.13, -0.15, 0.45);
          box(0.06, 0.14, 0.08, matDark, 0, -0.12, 0.08, -0.15);
          strip(0.02, 0.014, 0.46, 0, 0.075, 0);
          strip(0.014, 0.02, 0.46, 0, 0, 0);
          muzzleRing(0.96, 0.035);
        }
        break;
      }
      case 'smg': {
        if (v === 1) {
          // P90 bullpup：顶部弹匣
          profile([[-0.210,0.050],[-0.210,-0.040],[-0.105,-0.050],[0.105,-0.040],[0.210,-0.020],[0.210,0.030],[0.105,0.050],[-0.105,0.055]], 0.150, matBody, 0, 0, 0);
          cyl(0.022, 0.022, 0.26, matSteel, 0, 0, 0.32, true);
          cyl(0.024, 0.024, 0.04, matChrome, 0, 0, 0.46, true);
          box(0.07, 0.06, 0.3, matDark, 0, 0.12, 0);
          box(0.06, 0.12, 0.08, matDark, 0, -0.1, 0.1, -0.15);
          box(0.08, 0.09, 0.2, matDark, 0, -0.02, -0.26);       // 后托
          strip(0.02, 0.012, 0.4, 0.066, 0.05, 0);
          muzzleRing(0.48, 0.024);
        } else if (v === 2) {
          // UZI 短突：短胖机匣 + 前握把 + 折叠托
          profile([[-0.160,0.050],[-0.160,-0.040],[-0.080,-0.050],[0.080,-0.040],[0.160,-0.020],[0.160,0.030],[0.080,0.050],[-0.080,0.055]], 0.120, matBody, 0, 0, 0);
          cyl(0.02, 0.02, 0.3, matSteel, 0, 0, 0.3, true);
          cyl(0.022, 0.022, 0.05, matChrome, 0, 0, 0.46, true);
          box(0.06, 0.13, 0.08, matDark, 0, -0.1, 0.08, 0.1);   // 前倾弹匣
          box(0.05, 0.11, 0.05, matDark, 0, -0.09, 0.16, -0.15); // 前握把
          box(0.05, 0.07, 0.18, matDark, 0, 0.02, -0.24);       // 折叠托
          box(0.07, 0.04, 0.04, matDark, 0, 0.02, -0.32);       // 托垫
          strip(0.016, 0.012, 0.28, 0, 0.07, 0);
          muzzleRing(0.48, 0.022);
        } else {
          // MP5 风格：直弹匣 + 消焰器 + 折叠托
          profile([[-0.180,0.050],[-0.180,-0.040],[-0.090,-0.050],[0.090,-0.040],[0.180,-0.020],[0.180,0.030],[0.090,0.050],[-0.090,0.055]], 0.100, matBody, 0, 0, 0);
          cyl(0.02, 0.02, 0.38, matSteel, 0, 0, 0.35, true);
          cyl(0.02, 0.02, 0.06, matChrome, 0, 0, 0.56, true);
          box(0.05, 0.15, 0.09, matDark, 0, -0.1, -0.02);
          box(0.05, 0.12, 0.06, matDark, 0, -0.1, 0.1, -0.15);
          box(0.05, 0.06, 0.2, matDark, 0, 0.03, -0.26);
          strip(0.016, 0.012, 0.32, 0, 0.06, 0);
          muzzleRing(0.58, 0.02);
        }
        break;
      }
      case 'pistol': {
        if (v === 1) {
          // 沙漠之鹰：大套筒 + 长枪管
          box(0.06, 0.07, 0.26, steel(0xaab4c0, 0.3, 0.95), 0, 0, 0);
          cyl(0.02, 0.02, 0.08, matChrome, 0, 0, 0.16, true);
          box(0.055, 0.14, 0.08, matDark, 0, -0.09, -0.02, -0.22);
          box(0.03, 0.05, 0.02, matChrome, 0, 0.05, 0.04);
          box(0.05, 0.03, 0.02, matChrome, 0, 0.05, -0.11);
          strip(0.014, 0.012, 0.2, 0, 0.05, 0);
        } else if (v === 2) {
          // 左轮：转轮 + 长枪管 + 木握把
          rbox(0.05, 0.06, 0.22, matBody, 0, 0, 0);             // 枪身
          cyl(0.018, 0.018, 0.14, matSteel, 0, 0, 0.16, true);  // 枪管
          cyl(0.03, 0.03, 0.07, matChrome, 0, 0, -0.04, true);  // 转轮
          cyl(0.035, 0.035, 0.06, matChrome, 0, 0, -0.04, true);// 转轮外圈
          box(0.05, 0.12, 0.07, matWood2, 0, -0.08, -0.02, -0.2);
          box(0.03, 0.04, 0.02, matChrome, 0, 0.04, 0.2);       // 准星
          strip(0.012, 0.012, 0.16, 0, 0.04, 0);
        } else {
          // 格洛克：方套筒
          rbox(0.06, 0.07, 0.2, matBody, 0, 0, 0);
          cyl(0.02, 0.02, 0.08, matChrome, 0, 0, 0.13, true);
          box(0.055, 0.14, 0.08, matDark, 0, -0.09, -0.02, -0.22);
          box(0.03, 0.05, 0.02, matChrome, 0, 0.05, 0.04);
          box(0.05, 0.03, 0.02, matChrome, 0, 0.05, -0.09);
          strip(0.014, 0.012, 0.16, 0, 0.05, 0);
        }
        break;
      }
      case 'melee': {
        const n = w.name || '';
        if (sig === 'qingtian') {
          // 擎天：长柄 + 宽大铁锹铲头 + 蓝光刃缘
          box(0.045, 0.5, 0.045, matWood2, 0, -0.16, 0);
          box(0.06, 0.05, 0.07, matSteel, 0, 0.09, 0);
          box(0.026, 0.3, 0.03, matSteel, 0, 0.24, 0);
          box(0.25, 0.28, 0.028, matSteel, 0, 0.3, 0);
          box(0.05, 0.3, 0.036, matGoldS2, 0, 0.3, 0);
          box(0.22, 0.04, 0.036, matGoldS, 0, 0.44, 0);
          box(0.2, 0.02, 0.034, matGlowC, 0, 0.175, 0);
          strip(0.035, 0.22, 0.034, 0.112, 0.3, 0); strip(0.035, 0.22, 0.034, -0.112, 0.3, 0);
          g.userData.core = energySphere(0.045, 0, -0.02, 0);
        } else if (sig === 'longxiao') {
          // 龙啸：长柄战斧 + 双月斧刃 + 龙首
          box(0.05, 0.54, 0.05, matWood2, 0, -0.16, 0);
          for (let i = 0; i < 4; i++) box(0.056, 0.014, 0.056, matGoldS, 0, -0.32 + i * 0.055, 0);
          for (const sx of [-1, 1]) {
            vprofile([[sx * 0.02, 0.2], [sx * 0.22, 0.16], [sx * 0.26, 0.08], [sx * 0.2, 0.0], [sx * 0.02, 0.05]], 0.034, matBladeS, 0, 0, 0, 0.004);
            box(0.012, 0.16, 0.04, matGlowC, sx * 0.19, 0.08, 0, 0, 0, sx * 0.25);
          }
          box(0.1, 0.1, 0.085, matGoldS, 0, 0.23, 0);
          sigCone(0.024, 0.2, matGoldS, -0.04, 0.34, 0, 0, 0, 0.45); sigCone(0.024, 0.2, matGoldS, 0.04, 0.34, 0, 0, 0, -0.45);
          energySphere(0.02, -0.03, 0.25, 0.05); energySphere(0.02, 0.03, 0.25, 0.05);
          g.userData.core = energySphere(0.05, 0, 0.08, 0);
        } else if (sig === 'butterfly') {
          // 炽芒蝶刃：双流光蝶翼刃 + 能量核心
          for (const sx of [-1, 1]) {
            vprofile([[sx * 0.02, 0.04], [sx * 0.13, 0.2], [sx * 0.2, 0.38], [sx * 0.15, 0.5], [sx * 0.07, 0.4], [sx * 0.02, 0.2]], 0.018, matBladeS, 0, 0, 0, 0.003);
            strip(0.012, 0.26, 0.02, sx * 0.135, 0.3, 0.004);
            const glowB = new T.Mesh(boxGeo(0.022, 0.3, 0.022), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false }));
            glowB.position.set(sx * 0.14, 0.3, 0.0); glowB.rotation.z = sx * -0.34; g.add(glowB);
            box(0.05, 0.1, 0.05, matGoldS, sx * 0.055, 0.02, 0);
          }
          box(0.1, 0.04, 0.06, matGoldS2, 0, 0.0, 0);
          box(0.05, 0.16, 0.05, matDark, 0, -0.1, 0);
          g.userData.core = energySphere(0.05, 0, 0.03, 0.02);
        } else if (n.indexOf('太刀') >= 0 || n.indexOf('弯刀') >= 0 || n.indexOf('青龙') >= 0 || n.indexOf('砍刀') >= 0 || n.indexOf('军刀') >= 0) {
          // 长刀：弧形刀刃 + 刀柄 + 护手
          const blade = new T.Mesh(boxGeo(0.055, 0.55, 0.02), steel(0xd4dee8, 0.22, 0.98));
          blade.position.set(0, 0.32, 0); blade.rotation.z = 0.25; g.add(blade);
          strip(0.012, 0.5, 0.024, 0, 0.32, 0);
          box(0.04, 0.22, 0.04, lam(0x2a2a26), 0, -0.12, 0);      // 刀柄
          box(0.1, 0.04, 0.05, matSteel, 0, -0.02, 0);           // 护手
        } else if (n.indexOf('斧') >= 0) {
          // 斧头：木柄 + 双刃斧头
          box(0.05, 0.4, 0.05, matWood, 0, -0.15, 0);
          box(0.3, 0.16, 0.06, steel(0x8a94a0, 0.3, 0.85), 0, 0.1, 0);
          strip(0.02, 0.1, 0.08, 0, 0.1, 0);
        } else if (n.indexOf('镰刀') >= 0) {
          // 镰刀：弯曲刀刃 + 长柄
          box(0.05, 0.45, 0.05, lam(0x2a2a26), 0, -0.18, 0);
          const sBlade = new T.Mesh(new T.TorusGeometry(0.16, 0.03, 8, 16, Math.PI), steel(0xd4dee8, 0.22, 0.98));
          sBlade.position.set(0, 0.06, 0); sBlade.rotation.z = -Math.PI / 2; g.add(sBlade);
          strip(0.012, 0.3, 0.03, 0, 0.06, 0);
        } else if (n.indexOf('锤') >= 0 || n.indexOf('警棍') >= 0) {
          // 战锤/警棍：长柄 + 锤头
          box(0.04, 0.42, 0.04, lam(0x2a2a26), 0, -0.14, 0);
          box(0.14, 0.14, 0.14, steel(0x7a8290, 0.3, 0.85), 0, 0.12, 0);
          strip(0.012, 0.08, 0.16, 0, 0.12, 0);
        } else if (n.indexOf('指虎') >= 0 || n.indexOf('爪刃') >= 0) {
          // 指虎/爪刃：多爪
          for (let i = 0; i < 3; i++) {
            const claw = new T.Mesh(boxGeo(0.025, 0.16, 0.02), steel(0xd4dee8, 0.22, 0.98));
            claw.position.set(-0.04 + i * 0.04, 0.08, 0); claw.rotation.z = 0.3; g.add(claw);
          }
          box(0.12, 0.05, 0.06, matSteel, 0, -0.03, 0);
        } else {
          // 匕首：直刃 + 柄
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
        if (v === 1) {
          // AK 式：真实枪形轮廓（固定木托 + 木护木 + 弯弹匣）
          profile([[-0.42,0.04],[-0.42,-0.015],[-0.28,-0.025],[-0.26,0.0],[-0.14,0.0],[-0.14,-0.02],[0.16,-0.02],[0.16,-0.01],[0.40,-0.01],[0.40,0.02],[0.16,0.035],[-0.14,0.06],[-0.28,0.05],[-0.42,0.055]], 0.085, matBody);
          profile([[-0.44,0.055],[-0.26,0.055],[-0.26,0.008],[-0.45,0.01]], 0.075, matWood2, 0,0,0, 0.004); // 固定木托
          profile([[0.16,-0.02],[0.40,-0.02],[0.40,0.025],[0.16,0.03]], 0.09, matWood, 0,0,0, 0.004);       // 木护木
          profile([[-0.08,-0.02],[0.02,-0.02],[-0.01,-0.16],[-0.12,-0.16]], 0.055, matDark, 0,0,0, 0.005); // 握把
          profile([[0.05,-0.02],[0.12,-0.02],[0.18,-0.14],[0.10,-0.19],[0.02,-0.17]], 0.05, lam(0x4a3a28), 0,0,0, 0.005); // 弯弹匣
          tube(0.022, 0.30, matSteel, 0, 0.008, 0.53);
          tube(0.027, 0.055, matChrome, 0, 0.008, 0.69);
          box(0.03,0.05,0.025, matChrome, 0, 0.075, 0.62);
          strip(0.018, 0.01, 0.44, 0, 0.068, 0.02);
          strip(0.012, 0.018, 0.44, 0, 0, 0.02);
          muzzleRing(0.72, 0.036);
        } else if (v === 2) {
          // 无托步枪（bullpup）：真实枪形轮廓（一体化机匣 + 前置短枪管 + 后置弹匣）
          profile([[-0.44,0.04],[-0.44,-0.02],[-0.30,-0.03],[-0.28,-0.005],[-0.14,-0.005],[-0.14,-0.03],[0.14,-0.03],[0.14,-0.015],[0.40,-0.015],[0.40,0.018],[0.14,0.035],[-0.14,0.058],[-0.30,0.048],[-0.44,0.055]], 0.088, matBody);
          profile([[-0.12,-0.03],[-0.02,-0.03],[-0.04,-0.17],[-0.14,-0.17]], 0.055, matDark, 0,0,0, 0.005); // 握把
          profile([[-0.28,-0.03],[-0.19,-0.03],[-0.18,-0.16],[-0.27,-0.16]], 0.05, matDark, 0,0,0, 0.005); // 后置弹匣
          tube(0.022, 0.32, matSteel, 0, 0.008, 0.53);
          tube(0.027, 0.06, matChrome, 0, 0.008, 0.70);
          profile([[0.14,0.035],[0.40,0.018],[0.40,0.04],[0.14,0.055]], 0.05, matDark, 0,0,0, 0.002); // 皮轨
          box(0.04,0.05,0.11, matDark, 0, 0.082, 0.02); // 提把
          box(0.03,0.05,0.025, matChrome, 0, 0.075, 0.60); // 准星
          strip(0.018, 0.01, 0.44, 0, 0.075, 0.04);
          strip(0.012, 0.018, 0.44, 0, 0, 0.04);
          muzzleRing(0.74, 0.03);
        } else if (v === 3) {
          // 卡宾短突（SCAR式）：真实枪形轮廓（短枪管 + 战术托 + 粗护木）
          profile([[-0.40,0.045],[-0.40,-0.02],[-0.28,-0.03],[-0.26,-0.005],[-0.14,-0.005],[-0.14,-0.03],[0.12,-0.03],[0.12,-0.015],[0.34,-0.015],[0.34,0.02],[0.12,0.035],[-0.14,0.06],[-0.28,0.05],[-0.40,0.055]], 0.086, matBody);
          profile([[-0.42,0.05],[-0.26,0.052],[-0.26,0.008],[-0.43,0.012]], 0.072, matDark, 0,0,0, 0.004); // 战术托
          tube(0.024, 0.26, matSteel, 0, 0.012, 0.44);
          tube(0.028, 0.055, matChrome, 0, 0.012, 0.58);
          profile([[0.06,-0.03],[0.34,-0.03],[0.34,0.025],[0.06,0.03]], 0.095, matDark, 0,0,0, 0.005); // 粗护木
          profile([[-0.06,-0.03],[0.03,-0.03],[0.0,-0.16],[-0.09,-0.16]], 0.055, matDark, 0,0,0, 0.005); // 握把
          profile([[0.01,-0.03],[0.09,-0.03],[0.10,-0.15],[0.04,-0.17]], 0.05, matDark, 0,0,0, 0.005); // 弹匣
          profile([[0.06,0.03],[0.34,0.025],[0.34,0.045],[0.06,0.05]], 0.05, matDark, 0,0,0, 0.002); // 皮轨
          box(0.03,0.05,0.025, matChrome, 0, 0.065, 0.50);
          strip(0.018, 0.01, 0.4, 0, 0.068, 0.02);
          strip(0.012, 0.018, 0.4, 0, 0, 0.02);
          muzzleRing(0.62, 0.032);
        } else {
          // M4 式：真实枪形轮廓（伸缩托 + 皮轨护木 + 直弹匣）——实验室验证剪影
          profile([[-0.44,0.035],[-0.44,-0.02],[-0.32,-0.03],[-0.30,-0.005],[-0.16,-0.005],[-0.16,-0.03],[0.14,-0.03],[0.14,-0.015],[0.38,-0.015],[0.38,0.015],[0.14,0.03],[-0.16,0.055],[-0.30,0.045],[-0.44,0.05]], 0.085, matBody);
          profile([[-0.46,0.045],[-0.30,0.05],[-0.30,0.005],[-0.46,0.0]], 0.07, matDark, 0,0,0, 0.004); // 伸缩托
          profile([[-0.09,-0.03],[0.01,-0.03],[-0.01,-0.17],[-0.11,-0.17]], 0.055, matDark, 0,0,0, 0.005); // 前倾握把
          profile([[0.04,-0.03],[0.11,-0.03],[0.12,-0.15],[0.06,-0.19],[-0.01,-0.17]], 0.05, matDark, 0,0,0, 0.005); // 微弯弹匣
          tube(0.022, 0.30, matSteel, 0, 0.008, 0.52);
          tube(0.027, 0.06, matChrome, 0, 0.008, 0.68);
          profile([[0.14,0.03],[0.38,0.015],[0.38,0.035],[0.14,0.05]], 0.05, matDark, 0,0,0, 0.002); // 皮轨
          box(0.02,0.05,0.025, matChrome, 0, 0.06, 0.60);
          strip(0.018, 0.01, 0.44, 0, 0.068, 0.04);
          strip(0.012, 0.018, 0.44, 0, 0, 0.04);
          muzzleRing(0.72, 0.036);
        }
        // 通用配件（按每把枪哈希随机组合）
        if (hasScope) { cyl(0.03, 0.03, 0.2, matDark, 0, 0.13, 0.02, true); cyl(0.036, 0.036, 0.04, matChrome, 0, 0.13, 0.13, true); }
        if (hasHolo) { box(0.04, 0.04, 0.06, matDark, 0, 0.12, -0.02); box(0.03, 0.03, 0.01, matGlow, 0, 0.12, 0.015); }
        if (hasSilencer) { cyl(0.03, 0.03, 0.22, matDark, 0, 0.02, 0.72, true); }
        if (hasGrip) box(0.04, 0.1, 0.04, matDark, 0, -0.11, 0.26);
        if (hasLaser) { const ls = new T.Mesh(boxGeo(0.03, 0.03, 0.07), matDark); ls.position.set(0.03, -0.06, 0.28); g.add(ls); const lp = new T.Mesh(sphGeo(0.012, 8), matGlow); lp.position.set(0.03, -0.06, 0.32); g.add(lp); }
        break;
      }
    }

    /* ============================================================
     * CF 端游英雄级武器扩展装饰
     * 新增英雄级沿用所属类别的基础枪型（经 SIG_V 指定），
     * 这里叠加各自的标志性部件：龙纹 / 羽翼 / 光刃 / 齿轮 / 弹鼓等
     * ============================================================ */
    if (!sigBuilt && sig && SIG_EXTRA[sig]) SIG_EXTRA[sig]();

    // 通用写实细节：机械瞄具（照门/准星护翼）、导轨齿、抛壳窗与枪机、拉机柄、机匣铆钉
    if (cat === 'rifle' || cat === 'smg' || cat === 'mg' || cat === 'shotgun') {
      const topY = 0.052;
      // 顶部皮轨齿（前后两段，中间留出瞄具位置）
      for (let i = 0; i < 7; i++) box(0.036, 0.014, 0.028, matDiagRail, 0, topY + 0.006, 0.20 + i * 0.036);
      for (let i = 0; i < 3; i++) box(0.036, 0.014, 0.028, matDiagRail, 0, topY + 0.006, -0.20 - i * 0.036);
      // 照门座（后部）：底座 + 两侧护耳 + 觇孔片
      box(0.062, 0.026, 0.07, matDiagDark, 0, topY + 0.012, -0.09);
      box(0.014, 0.04, 0.05, matDiagDark, -0.026, topY + 0.036, -0.09);
      box(0.014, 0.04, 0.05, matDiagDark, 0.026, topY + 0.036, -0.09);
      box(0.03, 0.034, 0.008, matDiagSteel, 0, topY + 0.04, -0.09);
      // 准星座（前部）：底座 + 两侧护翼 + 准星柱
      box(0.058, 0.022, 0.06, matDiagDark, 0, topY + 0.008, 0.585);
      box(0.012, 0.05, 0.04, matDiagDark, -0.026, topY + 0.034, 0.585);
      box(0.012, 0.05, 0.04, matDiagDark, 0.026, topY + 0.034, 0.585);
      box(0.008, 0.036, 0.012, matDiagSteel, 0, topY + 0.036, 0.585);
      // 抛壳窗（右侧机匣）：深色凹槽 + 枪机亮面 + 拉机柄
      box(0.012, 0.03, 0.13, matDiagDark, 0.046, 0.02, 0.02);
      box(0.01, 0.016, 0.07, matDiagChrome, 0.05, 0.022, 0.03);
      box(0.045, 0.014, 0.022, matDiagSteel, 0.052, 0.036, -0.03);
      box(0.012, 0.03, 0.03, matDiagDark, -0.05, 0.03, 0.0);
      // 快慢机（左侧机匣）：小圆柄
      const sel = new T.Mesh(cylGeo(0.014, 0.014, 0.016, 10), matDiagSteel);
      sel.rotation.z = Math.PI / 2; sel.position.set(-0.05, -0.005, -0.11); g.add(sel);
      box(0.02, 0.012, 0.05, matDiagDark, -0.058, -0.002, -0.095, 0.5);
      // 机匣铆钉 / 销钉（两侧）
      for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
        const pin = new T.Mesh(cylGeo(0.007, 0.007, 0.012, 8), matDiagSteel);
        pin.rotation.z = Math.PI / 2; pin.position.set(sx * 0.045, 0.0 - (i % 2) * 0.012, -0.26 + i * 0.11); g.add(pin);
      }
      // 握把防滑底盖 + 弹匣井加强箍
      box(0.058, 0.016, 0.062, matDiagDark, 0, -0.165, 0.0);
      box(0.07, 0.03, 0.11, matDiagDark, 0, -0.03, 0.06);
    }
    if (cat === 'sniper') {
      // 狙击枪：枪管散热槽 + 两脚架收拢 + 弹匣卡榫 + 拉机柄球头
      for (let i = 0; i < 5; i++) box(0.03, 0.008, 0.022, matDiagDark, 0, 0.034, 0.52 + i * 0.06);
      const knob = new T.Mesh(sphGeo(0.024, 10), matDiagChrome); knob.position.set(0.075, 0.025, -0.14); g.add(knob);
      box(0.02, 0.016, 0.07, matDiagSteel, 0.045, 0.025, -0.12);
    }
    // 稀有度装饰条 + 英雄级金色光效
    if (rar > 0 && !sig) box(0.018, 0.018, 0.5, energyMat(acc, 0.9), 0.055, 0.05, 0);
    if (isHero && !sig) {
      // 英雄级：金色包边光晕 + 强发光能量环
      const halo = new T.Mesh(sphGeo(0.2, 16), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.2, depthWrite: false, blending: T.AdditiveBlending }));
      halo.position.set(0, 0, 0.1); g.add(halo);
      const ring = new T.Mesh(new T.TorusGeometry(0.14, 0.012, 8, 24), energyMat(glowColor, 1.6));
      ring.rotation.x = Math.PI / 2; ring.position.set(0, 0, 0.05); g.add(ring);
      // 能量核心：开火时随枪口脉动放大（由 three-render 的 updateViewmodel 驱动）
      const core = new T.Mesh(sphGeo(0.035, 10), new T.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending }));
      core.position.set(0.055, 0.05, 0.05); g.add(core);
      g.userData.core = core;
    }

    g.traverse(o2 => { if (o2.isMesh) { o2.castShadow = true; } });
    return g;
  };
  /* ============================================================
   * 外部 GLB 模型加载（写实军人，AI 生成）
   * 关键：file:// 协议（Electron 桌面应用）下 XHR 无法加载 .glb，
   *       因此优先用内联 base64 数据（js/lib/soldier-glb-data.js），
   *       彻底规避 file:// 的跨域/安全策略，保证真人模型一定加载成功。
   * ============================================================ */
  /* ============================================================
   * 写实军人静态 GLB → 可动程序化骨架（无骨骼也能做动作）
   * root └ inner ─┬ legL / legR / upper └ head
   * 行走摆腿、上身前倾扭转、开火后坐、受击侧闪、跳跃、蹲伏、倒地
   * ============================================================ */
  M.buildSoldierRig = function (holderClone) {
    try {
      holderClone.updateMatrixWorld(true);
      const meshes = [];
      holderClone.traverse(o => { if (o.isMesh) meshes.push(o); });
      if (!meshes.length) return null;
      const vcount = m => (m.geometry && m.geometry.attributes && m.geometry.attributes.position) ? m.geometry.attributes.position.count : 0;
      let main = meshes[0];
      for (const m of meshes) if (vcount(m) > vcount(main)) main = m;
      const mainBox = new T.Box3().setFromObject(main);
      const H = mainBox.max.y - mainBox.min.y;
      const y0 = mainBox.min.y;
      const hipY = y0 + H * 0.47;
      const neckY = y0 + H * 0.865;
      const zMid = (mainBox.min.z + mainBox.max.z) / 2;
      const geo = main.geometry.index ? main.geometry.toNonIndexed() : main.geometry;
      const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
      const mw = main.matrixWorld;
      const nmat = new T.Matrix3().getNormalMatrix(mw);
      const v = new T.Vector3(), n = new T.Vector3();
      const buckets = { legL: { p: [], n: [], u: [] }, legR: { p: [], n: [], u: [] }, upper: { p: [], n: [], u: [] }, head: { p: [], n: [], u: [] } };
      const tip = { x: 1e9, y: 0, z: 0 };
      let legXSum = 0, legN = 0;
      const count = pos.count;
      for (let i = 0; i + 2 < count; i += 3) {
        let cx = 0, cy = 0, cz = 0;
        const vs = [];
        for (let k = 0; k < 3; k++) {
          v.fromBufferAttribute(pos, i + k).applyMatrix4(mw);
          cx += v.x / 3; cy += v.y / 3; cz += v.z / 3;
          vs.push([v.x, v.y, v.z]);
        }
        let key;
        if (cy >= neckY) key = 'head';
        else if (cy < hipY) key = cz < zMid ? 'legL' : 'legR';
        else key = 'upper';
        if (key === 'legL' || key === 'legR') { legXSum += cx; legN++; }
        if (key === 'upper' && cx < tip.x) { tip.x = cx; tip.y = cy; tip.z = cz; }
        const b = buckets[key];
        for (let k = 0; k < 3; k++) {
          b.p.push(vs[k][0], vs[k][1], vs[k][2]);
          if (nor) { n.fromBufferAttribute(nor, i + k).applyMatrix3(nmat).normalize(); b.n.push(n.x, n.y, n.z); }
          if (uv) b.u.push(uv.getX(i + k), uv.getY(i + k));
        }
      }
      const bodyX = legN ? legXSum / legN : (mainBox.min.x + mainBox.max.x) / 2; // 躯干中心（枪口在 -X 方向）
      const genGeo = (b, px, py) => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
        if (b.n.length) g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
        if (b.u.length) g.setAttribute('uv', new T.Float32BufferAttribute(b.u, 2));
        g.translate(-px, -py, 0);
        return g;
      };
      const mat = main.material;
      const legL = new T.Group(), legR = new T.Group(), upper = new T.Group(), head = new T.Group();
      legL.position.set(0, hipY, 0); legR.position.set(0, hipY, 0); upper.position.set(0, hipY, 0);
      head.position.set(0, neckY - hipY, 0);
      const addPart = (grp, b, py) => {
        const mesh = new T.Mesh(genGeo(b, bodyX, py), mat);
        mesh.castShadow = true; mesh.receiveShadow = true; grp.add(mesh);
      };
      addPart(legL, buckets.legL, hipY);
      addPart(legR, buckets.legR, hipY);
      addPart(upper, buckets.upper, hipY);
      addPart(head, buckets.head, neckY);
      // 配件（护目镜/头盔带/肩甲/背包/臂章/红眼/血块/利爪）：按高度归属到 头 / 上身 / 腿
      for (const m of meshes) {
        if (m === main) continue;
        const mb = new T.Box3().setFromObject(m);
        const cy = (mb.min.y + mb.max.y) / 2;
        const cz = (mb.min.z + mb.max.z) / 2;
        const wp = new T.Vector3(), wq = new T.Quaternion(), ws = new T.Vector3();
        m.matrixWorld.decompose(wp, wq, ws);
        const nm = new T.Mesh(m.geometry, m.material);
        nm.castShadow = m.castShadow; nm.receiveShadow = m.receiveShadow;
        nm.quaternion.copy(wq); nm.scale.copy(ws);
        if (cy >= neckY - H * 0.015) { nm.position.set(wp.x - bodyX, wp.y - neckY, wp.z); head.add(nm); }
        else if (cy >= hipY) { nm.position.set(wp.x - bodyX, wp.y - hipY, wp.z); upper.add(nm); }
        else if (cz < zMid) { nm.position.set(wp.x - bodyX, wp.y - hipY, wp.z); legL.add(nm); }
        else { nm.position.set(wp.x - bodyX, wp.y - hipY, wp.z); legR.add(nm); }
      }
      upper.add(head);
      const inner = new T.Group();
      inner.add(legL, legR, upper);
      const root = new T.Group();
      root.add(inner);
      root.userData.rig = { legL: legL, legR: legR, upper: upper, head: head, inner: inner };
      root.userData.metrics = {
        hipY: hipY, neckY: neckY, height: H, y0: y0, zMid: zMid,
        tip: { x: (isFinite(tip.x) ? tip.x : mainBox.min.x) - bodyX, y: tip.y - hipY, z: tip.z },
      };
      root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      return root;
    } catch (e) { return null; }
  };

  M.soldierGltf = null;
  // 把 GLTFLoader 解析出的 scene 适配为「1.8 米高、脚底落地」的 holder
  function finalizeSoldier(model, cb) {
    model.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(model);
    const size = box.getSize(new T.Vector3());
    if (size.y <= 0) { if (cb) cb(null); return; }
    const scale = 1.8 / size.y; // 目标身高 1.8 游戏单位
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
  }
  // 从 base64 字符串解析 GLB（绕过 file:// 的 XHR 限制）
  function loadGltfFromBase64(b64, loader, cb) {
    try {
      const bin = atob(b64);
      const buf = new ArrayBuffer(bin.length);
      const view = new Uint8Array(buf);
      for (let i = 0; i < bin.length; i++) view[i] = bin.charCodeAt(i);
      loader.parse(buf, '', (gltf) => {
        finalizeSoldier(gltf.scene || gltf, cb);
      }, (err) => { if (cb) cb(null); });
    } catch (e) { if (cb) cb(null); }
  }
  M.loadSoldierGltf = function (url, cb) {
    if (M.soldierGltf) { if (cb) cb(M.soldierGltf); return; }
    if (!T.GLTFLoader) { if (cb) cb(null); return; }
    const loader = new T.GLTFLoader();
    // 1) 优先：内联 base64（Electron file:// 下唯一可靠路径）
    const b64 = window.__SOLDIER_GLB_BASE64__;
    if (b64) { loadGltfFromBase64(b64, loader, cb); return; }
    // 2) 兜底：URL 加载（http 服务器环境下）
    loader.load(url, (gltf) => {
      finalizeSoldier(gltf.scene || gltf, cb);
    }, undefined, () => { if (cb) cb(null); });
  };

  /* ============================================================
   * 英雄角色服饰装饰 3D（大厅角色台佩戴 / 第一人称枪械挂饰）
   * 角色高度按 2.08 归一：脚底 y=0，头顶约 y=2.0，正面朝 +Z
   * ============================================================ */
  M.buildLookDecos = function (look) {
    const g = new T.Group();
    look = look || {};
    const mat = (col, rough, metal, emi, emiI) => {
      const m = new T.MeshStandardMaterial({ color: col, roughness: rough === undefined ? 0.45 : rough, metalness: metal === undefined ? 0.3 : metal });
      if (emi !== undefined) { m.emissive = new T.Color(emi); m.emissiveIntensity = emiI === undefined ? 0.8 : emiI; }
      return m;
    };
    const glow = (col, op) => new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op || 0.7, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const put = (geo, mt, x, y, z, rx, ry, rz, sx, sy, sz) => {
      const m = new T.Mesh(geo, mt);
      m.position.set(x || 0, y || 0, z || 0);
      if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; if (rz) m.rotation.z = rz;
      if (sx !== undefined || sy !== undefined || sz !== undefined) m.scale.set(sx || 1, sy || 1, sz || 1);
      g.add(m); return m;
    };
    const bx = (w, h, d, mt, x, y, z, rx, ry, rz) => put(boxGeo(w, h, d), mt, x, y, z, rx, ry, rz);
    const cy = (rt, rb, h, mt, x, y, z, rx, ry, rz, seg) => put(cylGeo(rt, rb, h, seg || 14), mt, x, y, z, rx, ry, rz);
    const sp = (r, mt, x, y, z, sx, sy, sz) => put(sphGeo(r, 12), mt, x, y, z, 0, 0, 0, sx, sy, sz);
    const tor = (r, t, mt, x, y, z, rx, ry, rz) => put(new T.TorusGeometry(r, t, 8, 24), mt, x, y, z, rx, ry, rz);

    const HY = 1.9; // 头部中心高度

    /* ----- 头饰 ----- */
    const head = look.head;
    if (head === 'head_bunny') {
      const pink = mat(0xff9ecb, 0.5, 0.1, 0xff9ecb, 0.25), white = mat(0xfff2f8, 0.55, 0.05);
      tor(0.155, 0.022, pink, 0, HY + 0.09, 0, Math.PI / 2, 0, 0);
      for (const sx of [-1, 1]) {
        const ear = sp(0.075, pink, sx * 0.085, HY + 0.3, -0.01, 0.62, 2.0, 0.5); ear.rotation.z = sx * -0.2;
        const inn = sp(0.05, white, sx * 0.085, HY + 0.3, 0.02, 0.55, 1.9, 0.35); inn.rotation.z = sx * -0.2;
      }
    } else if (head === 'head_cap') {
      const green = mat(0x5c7a4a, 0.6, 0.15), gold = mat(0xffd15a, 0.3, 0.85, 0xffd15a, 0.3);
      cy(0.15, 0.165, 0.11, green, 0, HY + 0.12, 0, 0, 0, 0, 18);
      bx(0.24, 0.028, 0.17, green, 0, HY + 0.07, 0.14);
      sp(0.028, gold, 0, HY + 0.14, 0.155, 1, 1, 0.5);
    } else if (head === 'head_santa') {
      const red = mat(0xd8342a, 0.55, 0.1, 0xa01810, 0.4), white = mat(0xffffff, 0.7, 0.02, 0xffffff, 0.2);
      cy(0.02, 0.16, 0.27, red, 0.03, HY + 0.22, -0.01, 0, 0, -0.28, 16);
      tor(0.155, 0.04, white, 0, HY + 0.1, 0, Math.PI / 2, 0, 0);
      sp(0.055, white, 0.11, HY + 0.35, 0.0);
    } else if (head === 'head_cowboy') {
      const brown = mat(0xa87a42, 0.65, 0.1), dark = mat(0x6a4322, 0.7, 0.1);
      cy(0.13, 0.15, 0.17, brown, 0, HY + 0.16, 0, 0, 0, 0, 18);
      cy(0.31, 0.33, 0.026, brown, 0, HY + 0.075, 0.01, 0, 0, 0, 24);
      cy(0.152, 0.152, 0.03, dark, 0, HY + 0.1, 0, 0, 0, 0, 18);
    } else if (head === 'head_crown') {
      const gold = mat(0xffd15a, 0.25, 0.9, 0xffb030, 0.45), gem = mat(0xff4a5a, 0.2, 0.6, 0xff4a5a, 0.9);
      cy(0.15, 0.16, 0.1, gold, 0, HY + 0.13, 0, 0, 0, 0, 18);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * 0.72 + i * (Math.PI * 1.44 / 4);
        cy(0.001, 0.032, 0.09, gold, Math.sin(a) * 0.135, HY + 0.21, Math.cos(a) * 0.135, 0, 0, 0, 6);
        sp(0.022, gem, Math.sin(a) * 0.14, HY + 0.13, Math.cos(a) * 0.14);
      }
    }

    /* ----- 面饰 ----- */
    const face = look.face;
    if (face === 'face_shades') {
      const dark = mat(0x141a28, 0.18, 0.75, 0x2a5a9a, 0.5), frame = mat(0x2a2a32, 0.35, 0.8);
      for (const sx of [-1, 1]) {
        bx(0.082, 0.046, 0.022, dark, sx * 0.066, HY + 0.02, 0.152, 0, sx * 0.12, 0);
        bx(0.02, 0.02, 0.03, frame, sx * 0.155, HY + 0.03, 0.1, 0, 0, 0);
      }
      bx(0.036, 0.014, 0.02, frame, 0, HY + 0.032, 0.158);
    } else if (face === 'face_mask') {
      const grey = mat(0x8a9ab0, 0.6, 0.15);
      put(rboxGeo(0.17, 0.115, 0.08, 0.03, 4), grey, 0, HY - 0.055, 0.13);
      bx(0.02, 0.06, 0.03, grey, -0.09, HY - 0.03, 0.09);
      bx(0.02, 0.06, 0.03, grey, 0.09, HY - 0.03, 0.09);
    } else if (face === 'face_skull') {
      const white = mat(0xe8e8e8, 0.55, 0.1), black = mat(0x101010, 0.5, 0.1);
      put(rboxGeo(0.17, 0.125, 0.075, 0.03, 4), white, 0, HY - 0.05, 0.135);
      for (const sx of [-1, 1]) { sp(0.026, black, sx * 0.045, HY - 0.035, 0.172, 1, 1.15, 0.4); }
      bx(0.05, 0.014, 0.02, black, 0, HY - 0.085, 0.172);
    } else if (face === 'face_gasmask') {
      const olive = mat(0x6a7a42, 0.55, 0.25, 0x304018, 0.3), dark = mat(0x242a1c, 0.5, 0.5), lens = mat(0x4de0ff, 0.15, 0.5, 0x4de0ff, 1.2);
      put(rboxGeo(0.2, 0.17, 0.11, 0.04, 4), olive, 0, HY - 0.03, 0.14);
      for (const sx of [-1, 1]) {
        cy(0.042, 0.042, 0.03, lens, sx * 0.06, HY + 0.035, 0.195, Math.PI / 2, 0, 0, 14);
        cy(0.034, 0.038, 0.05, dark, sx * 0.062, HY - 0.085, 0.185, 0, 0, sx * 0.35, 12);
      }
      tor(0.155, 0.02, dark, 0, HY + 0.04, 0, Math.PI / 2, 0, 0);
    } else if (face === 'face_eyepatch') {
      const black = mat(0x1a1a1e, 0.5, 0.15), strap = mat(0x2a2a30, 0.6, 0.1);
      bx(0.09, 0.075, 0.022, black, 0.066, HY + 0.022, 0.152, 0, 0, 0.1);
      tor(0.157, 0.012, strap, 0, HY + 0.03, 0, Math.PI / 2, 0, 0.24);
    }

    /* ----- 背饰（双翼 / 推进翼）----- */
    const back = look.back;
    if (back) {
      const BCOL = { back_angel: 0xf3e6c4, back_devil: 0x7a2bd6, back_flame: 0xff5a1e, back_thunder: 0x4fc0ff, back_mech: 0x6fb0ff }[back] || 0xbfe8ff;
      const metal = back === 'back_mech' ? 0.85 : (back === 'back_devil' ? 0.6 : 0.3);
      const wm = mat(BCOL, 0.3, metal, BCOL, back === 'back_angel' ? 0.16 : 0.7);
      const wg = glow(BCOL, back === 'back_flame' ? 0.42 : 0.24);
      if (back === 'back_mech') {
        for (const sx of [-1, 1]) {
          cy(0.04, 0.055, 0.4, mat(0x6a7a92, 0.3, 0.9), sx * 0.17, 1.38, -0.19, 0, 0, sx * -0.16, 10);
          cy(0.075, 0.05, 0.22, mat(0x3a465c, 0.35, 0.85), sx * 0.19, 1.22, -0.2, 0, 0, 0, 12);
          cy(0.055, 0.055, 0.03, wg, sx * 0.19, 1.11, -0.2, 0, 0, 0, 12);
          for (let i = 0; i < 3; i++) {
            const a = 0.62 - i * 0.34, len = 0.46 - i * 0.05;
            const cx = sx * (0.19 + Math.cos(a) * len * 0.5), cyy = 1.5 + Math.sin(a) * len * 0.5;
            bx(len, 0.07, 0.028, wm, cx, cyy, -0.21 - i * 0.02, 0, 0, sx * a);
          }
        }
        cy(0.07, 0.07, 0.09, mat(0x51607a, 0.35, 0.85), 0, 1.45, -0.18, Math.PI / 2, 0, 0, 12);
      } else {
        // 羽翼：每侧 5 根由长到短的锥形羽片扇形展开（替代原先的白色薄板）
        for (const sx of [-1, 1]) {
          sp(0.075, back === 'back_devil' ? mat(0x2a0a4a, 0.5, 0.5, 0x5a1aa0, 0.45) : wm, sx * 0.16, 1.5, -0.185, 1, 1.25, 0.55);
          for (let i = 0; i < 5; i++) {
            const a = 0.86 - i * 0.27;                 // 最上最斜 → 最下最平
            const len = 0.78 - i * 0.085;
            const bx0 = sx * 0.15, by0 = 1.47 - i * 0.012;
            const cx = bx0 + sx * Math.cos(a) * len * 0.5;
            const cyy = by0 + Math.sin(a) * len * 0.5;
            const f = new T.Mesh(cylGeo(0.006, 0.06, len, 7), wm);
            f.position.set(cx, cyy, -0.2 - i * 0.016); f.rotation.z = sx * (a - Math.PI / 2); f.scale.z = 0.5;
            f.castShadow = true; g.add(f);
            // 羽缘能量线
            const fg = new T.Mesh(cylGeo(0.002, 0.024, len * 0.82, 6), wg);
            fg.position.set(cx, cyy, -0.184 - i * 0.016); fg.rotation.z = f.rotation.z; fg.scale.z = 0.4; g.add(fg);
          }
        }
      }
    }

    /* ----- 戒指 / 手环（右手腕，A-Pose 近似位置）----- */
    const ring = look.ring;
    if (ring) {
      const RC = { ring_dragon: 0xff4a4a, ring_holy: 0xffd15a, ring_snake: 0xc8d6e6, ring_blood: 0xff7a3a, ring_angel: 0x9fe8ff }[ring] || 0xffd15a;
      const rm = mat(RC, 0.25, 0.85, RC, 0.9);
      tor(0.04, 0.012, rm, 0.16, 1.66, 0.21, Math.PI / 2, 0, 0.25);
      sp(0.022, glow(RC, 0.85), 0.16, 1.68, 0.235);
      if (ring === 'ring_angel') {
        for (const sx of [-1, 1]) sp(0.028, rm, 0.16 + sx * 0.05, 1.685, 0.2, 1, 1.5, 0.4);
      }
    }
    const br = look.bracelet;
    if (br) {
      const BC = { br_thunder: 0x5fc8ff, br_gold: 0xffd15a, br_gale: 0x6be07a }[br] || 0x5fc8ff;
      const bm = mat(BC, 0.28, 0.85, BC, 0.8);
      tor(0.058, 0.018, bm, 0.3, 1.56, 0.12, Math.PI / 2, 0, 0.4);
      tor(0.059, 0.007, glow(BC, 0.7), 0.3, 1.56, 0.12, Math.PI / 2, 0, 0.4);
    }

    /* ----- 挂饰（腰间挂件）----- */
    const charm = look.charm;
    if (charm) {
      const CC = { charm_cat: 0xffd15a, charm_dino: 0x6be07a, charm_dragon: 0xffb84d, charm_heart: 0xff6a9a }[charm] || 0xffd15a;
      const cm = mat(CC, 0.4, 0.5, CC, 0.5);
      const cx2 = -0.19, cy2 = 1.1, cz2 = 0.13;
      bx(0.012, 0.1, 0.012, mat(0xc8c8d0, 0.3, 0.9), cx2, cy2 - 0.05, cz2);
      sp(0.052, cm, cx2, cy2 - 0.13, cz2 + 0.01);
      if (charm === 'charm_cat') {
        for (const sx of [-1, 1]) cy(0.001, 0.022, 0.05, cm, cx2 + sx * 0.035, cy2 - 0.09, cz2 + 0.01, 0, 0, sx * -0.3, 6);
      } else if (charm === 'charm_dino') {
        for (let i = 0; i < 3; i++) cy(0.001, 0.016, 0.035, cm, cx2, cy2 - 0.11 - i * 0.022, cz2 - 0.04, 0.6, 0, 0, 6);
      } else if (charm === 'charm_heart') {
        sp(0.04, cm, cx2 - 0.03, cy2 - 0.12, cz2 + 0.01);
        sp(0.04, cm, cx2 + 0.03, cy2 - 0.12, cz2 + 0.01);
        cy(0.001, 0.045, 0.07, cm, cx2, cy2 - 0.16, cz2 + 0.01, 0, 0, 0, 8);
      }
    }
    // 士兵 GLB 的正面为本地 -X（第一人称手臂/枪口均朝 -X）：本组按「+Z 为正面」建模，
    // 绕 Y 轴旋转 -90° 后 +Z→-X，与模型本地坐标系完全对齐（大厅舞台/decoGrp 与模型共用同一旋转）。
    // 之前误用 +180°，导致背饰翻到身前、头饰转到脑后（大厅角色胸前出现白色板片）。
    g.rotation.y = -Math.PI / 2;
    return g;
  };

  // 第一人称枪械挂饰（挂在枪身护木一侧，随枪模一起摆动）
  M.buildGunCharm = function (def) {
    const g = new T.Group();
    const col = new T.Color(def && def.color ? def.color : '#ffd15a');
    const mMat = new T.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.55, emissive: col, emissiveIntensity: 0.28 });
    const chain = new T.MeshStandardMaterial({ color: 0xc8c8d0, roughness: 0.3, metalness: 0.9 });
    const gold = new T.MeshStandardMaterial({ color: 0xffe08a, roughness: 0.25, metalness: 0.9 });
    const id = (def && def.id) || 'charm_cat';
    const c1 = new T.Mesh(cylGeo(0.004, 0.004, 0.05, 6), chain); c1.position.set(0, -0.025, 0); g.add(c1);
    if (id === 'charm_cat') {
      const head = new T.Mesh(sphGeo(0.027, 12), mMat); head.position.set(0, -0.07, 0); head.scale.set(1.05, 0.95, 0.9); g.add(head);
      for (const sx of [-1, 1]) { const ear = new T.Mesh(cylGeo(0.001, 0.014, 0.03, 6), mMat); ear.position.set(sx * 0.018, -0.042, 0); ear.rotation.z = sx * -0.25; g.add(ear); }
      const bell = new T.Mesh(sphGeo(0.01, 8), gold); bell.position.set(0, -0.1, 0.012); g.add(bell);
    } else if (id === 'charm_dino') {
      const head = new T.Mesh(sphGeo(0.026, 12), mMat); head.position.set(0, -0.065, 0); head.scale.set(1.15, 0.9, 0.9); g.add(head);
      for (let i = 0; i < 3; i++) { const sp2 = new T.Mesh(cylGeo(0.001, 0.009, 0.022, 6), mMat); sp2.position.set(0, -0.045 - i * 0.013, -0.018); sp2.rotation.x = 0.5; g.add(sp2); }
    } else if (id === 'charm_dragon') {
      const head = new T.Mesh(cylGeo(0.024, 0.014, 0.06, 8), mMat); head.position.set(0, -0.075, 0); g.add(head);
      for (const sx of [-1, 1]) { const horn = new T.Mesh(cylGeo(0.001, 0.008, 0.035, 6), mMat); horn.position.set(sx * 0.014, -0.04, 0); horn.rotation.z = sx * 0.5; g.add(horn); }
      const eye = new T.Mesh(sphGeo(0.007, 8), new T.MeshBasicMaterial({ color: 0xffe08a })); eye.position.set(0, -0.072, 0.02); g.add(eye);
    } else {
      const h1 = new T.Mesh(sphGeo(0.02, 10), mMat); h1.position.set(-0.013, -0.068, 0); g.add(h1);
      const h2 = new T.Mesh(sphGeo(0.02, 10), mMat); h2.position.set(0.013, -0.068, 0); g.add(h2);
      const h3 = new T.Mesh(cylGeo(0.001, 0.024, 0.04, 8), mMat); h3.position.set(0, -0.088, 0); g.add(h3);
    }
    return g;
  };

  // 供 three-world.js 复用的底层构建工具（几何缓存/材质/画布纹理）
  M._kit = {
    CELL: CELL, wx: wx, wz: wz, boxGeo: boxGeo, cylGeo: cylGeo, sphGeo: sphGeo, rboxGeo: rboxGeo,
    lam: lam, steel: steel, addBox: addBox, addCyl: addCyl, cv: cv, texOf: texOf, noiseOn: noiseOn
  };

})();
