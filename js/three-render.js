/* ============================================================
 * FireStrike — three-render.js
 * 3D 渲染器：WebGL 渲染 / 第一人称相机 / 角色动画 / 枪模 / 特效粒子
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const T = window.THREE;
  const R = (NS.Render3D = {});

  let renderer, scene, camera;
  let composer = null;     // 后处理（bloom 泛光）
  let bloomPass = null;
  let worldGroup = null;
  let charMap = {};        // bot.id -> {model, parts, kind, lastX, lastY, phase}
  let viewmodel = null;    // 第一人称枪模
  let viewArms = null;     // 第一人称手臂 + 战术手套
  let viewmodelWpn = null; // 当前武器 id
  let adsAnim = 0;         // 开镜过渡（0 腰射 → 1 开镜）
  let muzzleGlow = null;   // 枪口发光 sprite
  let muzzleFlame = null;  // 枪口外层火焰 sprite
  let muzzleLight = null;  // 枪口点光源
  let sunLight = null;     // 主方向光（太阳）
  let particles = [];      // 特效粒子
  let tracers = [];        // 曳光弹道
  let glowTex = null;
  let blobShadowTex = null;
  let recoil = 0, bobT = 0, reloadAnim = 0;
  let slowFrames = 0; // 连续慢帧计数，用于 bloom 自适应降级
  const CELL = 2, OFF = 15;
  const EYE = 1.62;
  function wx(x) { return (x - OFF) * CELL; }
  function wz(y) { return (y - OFF) * CELL; }

  /* ---------- 发光圆点纹理（粒子/枪焰共用） ---------- */
  function makeGlow() {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,230,160,0.9)');
    gr.addColorStop(0.6, 'rgba(255,160,60,0.4)');
    gr.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(c);
  }
  // 圆形软阴影纹理（黑→透明径向渐变，用于角色接触阴影）
  function makeBlobShadowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,0,0,0.55)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  /* ---------- 初始化 ---------- */
  R.init = function (canvas) {
    if (renderer) return;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    // 输出编码 sRGB：r128 必须显式设置，否则线性色直接输出导致全屏惨白/发灰
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) renderer.outputColorSpace = T.SRGBColorSpace;
    // 色调映射：ACES 让高光不过曝、暗部不死黑，画面更有质感
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.72;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(66, canvas.clientWidth / canvas.clientHeight, 0.1, 200);
    scene.add(camera); // 关键：让相机的子节点（枪模）进入场景图

    /* ===== 光照系统（CF 级：太阳光 + 环境光 + 天空光，营造立体感与阴影层次） ===== */
    // 半球光：天空蓝 + 地面暖色，提供柔和的全局光照
    const hemi = new T.HemisphereLight(0xd8e4f0, 0x4a3d2e, 0.42);
    scene.add(hemi);
    // 环境光：补充暗部细节（较低，保留明暗对比）
    const amb = new T.AmbientLight(0xffffff, 0.05);
    scene.add(amb);
    // 主方向光（太阳）：暖色调，投射软阴影，制造明暗对比
    sunLight = new T.DirectionalLight(0xffdca8, 1.7);
    sunLight.position.set(18, 28, 12);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 120;
    sunLight.shadow.camera.left = -35;
    sunLight.shadow.camera.right = 35;
    sunLight.shadow.camera.top = 35;
    sunLight.shadow.camera.bottom = -35;
    sunLight.shadow.bias = -0.0008;
    sunLight.shadow.normalBias = 0.03;
    scene.add(sunLight);
    // 补光（反向柔光，避免背光面死黑）
    const fill = new T.DirectionalLight(0x9fb4cc, 0.28);
    fill.position.set(-14, 10, -8);
    scene.add(fill);
    // 环境贴图：给 PBR 金属材质提供微弱反射（保持暗调，避免过曝）
    try {
      const envC = document.createElement('canvas'); envC.width = 256; envC.height = 128;
      const eg = envC.getContext('2d');
      const grd = eg.createLinearGradient(0, 0, 0, 128);
      grd.addColorStop(0, '#3a4654'); grd.addColorStop(0.5, '#1e2830'); grd.addColorStop(1, '#0e1216');
      eg.fillStyle = grd; eg.fillRect(0, 0, 256, 128);
      // 少量柔和光点（低亮度，仅提供金属反光细节）
      for (let i = 0; i < 8; i++) {
        eg.fillStyle = 'rgba(200,210,225,' + (0.15 + Math.random() * 0.2) + ')';
        eg.beginPath(); eg.arc(20 + i * 30, 18 + (i % 3) * 16, 6 + Math.random() * 6, 0, Math.PI * 2); eg.fill();
      }
      const envTex = new T.CanvasTexture(envC);
      envTex.mapping = T.EquirectangularReflectionMapping;
      const pmrem = new T.PMREMGenerator(renderer);
      scene.environment = pmrem.fromEquirectangular(envTex).texture;
      pmrem.dispose();
    } catch (e) { /* 环境贴图失败不影响游戏 */ }
    glowTex = makeGlow();
    blobShadowTex = makeBlobShadowTex();
    muzzleGlow = makeSprite(0xffffff, 0.55);
    muzzleGlow.visible = false;
    muzzleFlame = makeSprite(0xff8a20, 0.6);
    muzzleFlame.visible = false;
    muzzleLight = new T.PointLight(0xffb85c, 0, 10);
    camera.add(muzzleGlow, muzzleFlame, muzzleLight);

    // 泛光后处理（bloom）：让发光能量纹路 / 枪口火焰 / 英雄级光效真正"炫"起来
    if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
      try {
        composer = new T.EffectComposer(renderer);
        composer.addPass(new T.RenderPass(scene, camera));
        bloomPass = new T.UnrealBloomPass(new T.Vector2(canvas.clientWidth, canvas.clientHeight), 0.6, 0.5, 0.9);
        composer.addPass(bloomPass);
      } catch (e) { composer = null; }
    }
  };

  function makeSprite(color, opacity) {
    const m = new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: opacity, depthWrite: false, blending: T.AdditiveBlending });
    const s = new T.Sprite(m); s.scale.set(0.5, 0.5, 1); return s;
  }

  /* ---------- 加载世界 ---------- */
  R.loadWorld = function (G) {
    R.dispose();
    const w = NS.Models3D.buildWorld(G.map, G.mapId);
    worldGroup = w.group;
    scene.add(worldGroup);
    // 天空：渐变背景（顶部深蓝 → 地平线暖色），模拟真实天空层次，告别纯色惨白
    scene.background = makeSkyTexture(w.sky, w.fog);
    scene.fog = new T.Fog(w.fog, 18, 70);
    charMap = {};
    viewmodel = null; viewmodelWpn = null;
  };

  // 写实天空纹理（Canvas 生成）：蓝天渐变 + 分层体积云 + 太阳光盘与辉光
  //  equirectangular 全景，云团做水平无缝环绕，抬头/转身都有天空层次。
  function makeSkyTexture(topColor, horizonColor) {
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const tc = new T.Color(topColor), hc = new T.Color(horizonColor);
    const top = '#' + tc.clone().multiplyScalar(0.78).getHexString();
    const mid = '#' + tc.getHexString();
    const hor = '#' + tc.clone().lerp(new T.Color(hc), 0.42).getHexString();
    const low = '#' + hc.clone().multiplyScalar(0.72).getHexString();
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, top);
    grd.addColorStop(0.34, mid);
    grd.addColorStop(0.49, hor);
    grd.addColorStop(0.51, hor);
    grd.addColorStop(1, low);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);

    // 太阳（带多层辉光），位置靠近地平线上方（玩家平视可见）
    const sunX = W * 0.70, sunY = H * 0.40;
    const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, 170);
    glow.addColorStop(0, 'rgba(255,252,235,0.98)');
    glow.addColorStop(0.035, 'rgba(255,244,205,0.92)');
    glow.addColorStop(0.12, 'rgba(255,228,170,0.45)');
    glow.addColorStop(0.4, 'rgba(255,220,160,0.12)');
    glow.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,245,0.95)';
    g.beginPath(); g.arc(sunX, sunY, 11, 0, Math.PI * 2); g.fill();

    // 云团：多个柔和径向 puff 组成，水平无缝环绕
    function cloud(cx, cy, scale, alpha) {
      const puffs = [[-0.55, 0.12, 0.42], [-0.28, -0.06, 0.5], [0.02, -0.16, 0.56],
                     [0.34, -0.04, 0.48], [0.6, 0.12, 0.38], [0.05, 0.2, 0.46]];
      for (const [px, py, pr] of puffs) {
        const x = cx + px * scale, y = cy + py * scale * 0.45, r = pr * scale;
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
        rg.addColorStop(0.55, 'rgba(248,250,255,' + (alpha * 0.62) + ')');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = rg;
        g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
    }
    const rnd = NS.mulberry32 ? NS.mulberry32(20261221) : Math.random;
    for (let i = 0; i < 7; i++) {
      const x = rnd() * W;
      const y = H * (0.26 + rnd() * 0.19);
      const scale = 90 + rnd() * 130;
      const alpha = 0.20 + rnd() * 0.26;
      for (const off of [-W, 0, W]) cloud(x + off, y, scale, alpha);
    }
    // 地平线薄雾带
    const haze = g.createLinearGradient(0, H * 0.44, 0, H * 0.56);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    haze.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = haze; g.fillRect(0, H * 0.44, W, H * 0.12);

    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
    // r128 用 encoding；新版用 colorSpace。两者都设，确保 sRGB 颜色不被当线性值冲淡
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }

  // 释放模型上私有材质（stylize 均 clone 过，几何体多为共享缓存不动）
  function disposeMaterials(root) {
    root.traverse(o => {
      if (!o.isMesh && !o.isSprite) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) if (m && m.dispose) m.dispose();
    });
  }
  R.dispose = function () {
    for (const k in charMap) {
      const m = charMap[k];
      scene.remove(m.model); disposeMaterials(m.model);
    }
    charMap = {};
    if (viewmodel) { camera.remove(viewmodel); disposeMaterials(viewmodel); viewmodel = null; }
    if (viewArms) { camera.remove(viewArms); viewArms = null; }
    if (worldGroup) { scene.remove(worldGroup); disposeMaterials(worldGroup); worldGroup = null; }
    for (const p of particles) { scene.remove(p.sprite); p.sprite.material.dispose(); }
    particles = [];
    for (const t of tracers) { scene.remove(t.s); t.s.material.dispose(); }
    tracers = [];
    // 清理仍在飞行的投射物网格
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const o = scene.children[i];
      if (o.userData && o.userData.isProjectile) {
        scene.remove(o);
        if (o.material) o.material.dispose();
        if (o.geometry) o.geometry.dispose();
      }
    }
    if (scene.fog) scene.fog = null;
    viewmodelWpn = null;
  };

  /* ---------- 角色实例 ---------- */
  // 头顶阵营标记：蓝队/红队发光菱形（CF 式敌我辨识）
  function addTeamMarker(root, team, kind) {
    const col = kind === 'zombie' ? 0xff2211 : (team === 'a' ? 0x4da3ff : 0xff4d4d);
    const box = new T.Box3().setFromObject(root);
    const h = box.max.y + 0.22;
    const geo = new T.OctahedronGeometry(0.085);
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const m = new T.Mesh(geo, mat);
    m.position.set(0, h, 0);
    root.add(m);
    // 脚底接触阴影（blob shadow）：让角色"落地"，消除漂浮感
    addBlobShadow(root);
  }
  // 圆形软阴影（径向渐变），解决人物与地面的接触感
  function addBlobShadow(root) {
    if (blobShadowTex) {
      const s = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), new T.MeshBasicMaterial({ map: blobShadowTex, transparent: true, opacity: 0.7, depthWrite: false }));
      s.rotation.x = -Math.PI / 2;
      s.position.y = 0.02;
      s.renderOrder = 1;
      root.add(s);
    }
  }
  function buildParts(bot) {
    const glb = NS.Models3D.soldierGltf;
    if (bot.kind === 'zombie' && glb) {
      // 僵尸 = 写实军人 GLB 的"感染化"变体（真人感，非卡通怪物）
      const clone = glb.clone(true);
      if (NS.Models3D.stylizeZombie) NS.Models3D.stylizeZombie(clone, bot.id || 'zombie');
      clone.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      addTeamMarker(clone, bot.team, bot.kind);
      scene.add(clone);
      return { root: clone, isGltf: true, kind: bot.kind, team: bot.team };
    }
    if (glb) {
      // 士兵：写实军人 GLB + 个体差异化（体型/肤色/护目镜/头盔带/肩甲/背包/臂章）
      const clone = glb.clone(true);
      if (NS.Models3D.stylizeSoldier) NS.Models3D.stylizeSoldier(clone, bot.id || bot.weapon || 'soldier', bot.team);
      clone.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      addTeamMarker(clone, bot.team, bot.kind);
      scene.add(clone);
      return { root: clone, isGltf: true, kind: bot.kind, team: bot.team };
    }
    // GLB 尚未加载完成时的临时几何体兜底
    if (bot.kind === 'zombie') {
      const p = NS.Models3D.buildZombie();
      addTeamMarker(p.root, bot.team, 'zombie');
      scene.add(p.root);
      return p;
    }
    const p = NS.Models3D.buildSoldier(bot.team);
    addTeamMarker(p.root, bot.team, bot.kind);
    scene.add(p.root);
    return p;
  }
  function charFor(bot) {
    let c = charMap[bot.id];
    const glb = NS.Models3D.soldierGltf;
    const needRebuild = () => !c.parts.isGltf && glb; // GLB 加载完成后，把几何体兜底（士兵/僵尸）重建为写实模型 / 感染化军人
    if (!c) {
      const p = buildParts(bot);
      p.root.userData.kind = bot.kind;
      c = charMap[bot.id] = { model: p.root, parts: p, kind: bot.kind, team: bot.team, lastX: bot.x, lastY: bot.y, phase: 0 };
    } else if (c.kind !== bot.kind || c.team !== bot.team || needRebuild()) {
      scene.remove(c.model);
      const p = buildParts(bot);
      p.root.userData.kind = bot.kind;
      c = charMap[bot.id] = { model: p.root, parts: p, kind: bot.kind, team: bot.team, lastX: bot.x, lastY: bot.y, phase: 0 };
    }
    return c;
  }

  /* ---------- 特效粒子 ---------- */
  const MAX_PARTICLES = 220; // 粒子上限，防止高强度交火掉帧
  function spawn(type, x, y, z, n) {
    const colors = { spark: 0xffd060, blood: 0xc02020, fire: 0xff7a20, smoke: 0x555555 };
    for (let i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) {
        const old = particles.shift();
        scene.remove(old.sprite); old.sprite.material.dispose();
      }
      const s = makeSprite(colors[type] || 0xffffff, 0.9);
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const sp = 2 + Math.random() * 4;
      s.position.set(x, y, z);
      scene.add(s);
      particles.push({ sprite: s, type, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 2, vz: Math.sin(a) * Math.cos(e) * sp, life: 0, max: type === 'smoke' ? 1.2 : type === 'blood' ? 0.5 : 0.4 });
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { scene.remove(p.sprite); p.sprite.material.dispose(); particles.splice(i, 1); continue; }
      p.vy -= 6 * dt;
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const t = p.life / p.max;
      p.sprite.material.opacity = 0.9 * (1 - t);
      const s = 0.12 + 0.3 * (1 - t);
      p.sprite.scale.set(s, s, 1);
    }
  }

  /* ---------- 第一人称枪模 ---------- */
  function updateViewmodel(G) {
    const P = G.player;
    if (P.dead) {
      if (viewmodel) viewmodel.visible = false;
      if (viewArms) viewArms.visible = false;
      if (muzzleGlow) muzzleGlow.visible = false;
      if (muzzleFlame) muzzleFlame.visible = false;
      if (muzzleLight) muzzleLight.intensity = 0;
      return;
    }
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    if (!viewmodel || viewmodelWpn !== P.weapon) {
      if (viewmodel) camera.remove(viewmodel);
      if (viewArms) camera.remove(viewArms);
      viewmodel = NS.Models3D.buildGun(w);
      viewmodel.scale.setScalar(1.15);
      viewmodel.rotation.y = Math.PI; // 枪口朝前（-Z）
      viewmodel.rotation.z = -0.06;
      viewmodel.position.set(0.32, -0.34, -0.65);
      camera.add(viewmodel);
      viewArms = NS.Models3D.buildArmsView ? NS.Models3D.buildArmsView(w) : null;
      if (viewArms) { viewArms.position.set(0.32, -0.34, -0.65); camera.add(viewArms); }
      viewmodelWpn = P.weapon;
    }
    viewmodel.visible = true;
    if (viewArms) viewArms.visible = true;

    // 移动晃动 + 后坐力 + 换弹动画
    const moving = !!NS._moving;
    bobT += moving ? 0.14 : 0.02;
    const bobX = moving ? Math.sin(bobT) * 0.015 : 0;
    const bobY = moving ? Math.abs(Math.cos(bobT)) * 0.012 : 0;
    recoil = P.flash > 0 ? 1 : Math.max(0, recoil - 0.12);
    reloadAnim = P.reloading ? Math.min(1, reloadAnim + 0.08) : Math.max(0, reloadAnim - 0.1);
    const inspectAnim = P.inspectT > 0 ? Math.sin((1.2 - P.inspectT) / 1.2 * Math.PI) : 0;
    // 开镜：枪身向画面中心收拢（CF 式机瞄/红点），狙击枪收得更靠中
    adsAnim += ((P.aiming ? 1 : 0) - adsAnim) * Math.min(1, 0.24);
    const a = adsAnim;
    const aimX = w.cat === 'sniper' ? 0.10 : 0.05;
    const aimY = w.cat === 'sniper' ? -0.27 : -0.205;
    const aimZ = w.cat === 'sniper' ? -0.5 : -0.56;
    const gx = 0.32 + (aimX - 0.32) * a + bobX * (1 - a * 0.75);
    const gy = -0.34 + (aimY + 0.34) * a + bobY * (1 - a * 0.75) - reloadAnim * 0.18 + recoil * 0.03 - inspectAnim * 0.18;
    const gz = -0.65 + (aimZ + 0.65) * a + recoil * 0.12;
    viewmodel.position.set(gx, gy, gz);
    viewmodel.rotation.x = recoil * 0.12 - reloadAnim * 0.5 - inspectAnim * 0.4;
    viewmodel.rotation.z = -0.06 * (1 - a) + recoil * 0.04 + inspectAnim * 0.7 + reloadAnim * 0.25;
    // 手臂跟随枪模做完全相同的位姿变化（子件以枪模原点为基准）
    if (viewArms) {
      viewArms.position.set(gx, gy, gz);
      viewArms.rotation.x = viewmodel.rotation.x;
      viewArms.rotation.z = viewmodel.rotation.z + 0.06 * (1 - a);
    }
    // 英雄级能量核心：开火瞬间脉动放大
    if (viewmodel.userData.core) {
      const c = viewmodel.userData.core;
      const pulse = 1 + recoil * 0.9;
      c.scale.setScalar(pulse);
      c.material.opacity = 0.7 + recoil * 0.3;
    }

    // 枪口火光 + 光源（多层：白色核心 + 橙红外焰）
    if (P.flash > 0) {
      const f = Math.min(1, P.flash / 0.06); // 闪光衰减
      const mx = gx, my = gy + 0.07, mz = gz - 0.44;
      muzzleGlow.position.set(mx, my, mz);
      muzzleGlow.visible = true;
      muzzleGlow.material.opacity = (0.5 + Math.random() * 0.5) * f;
      const s = (0.4 + Math.random() * 0.4) * f + 0.15;
      muzzleGlow.scale.set(s, s, 1);
      muzzleFlame.position.set(mx, my, mz - 0.07);
      muzzleFlame.visible = true;
      muzzleFlame.material.opacity = (0.5 + Math.random() * 0.4) * f;
      const s2 = (0.7 + Math.random() * 0.6) * f;
      muzzleFlame.scale.set(s2 * 1.6, s2, 1);
      muzzleLight.position.set(mx, my, mz + 0.05);
      muzzleLight.intensity = 3.5 * f;
    } else {
      muzzleGlow.visible = false;
      muzzleFlame.visible = false;
      muzzleLight.intensity = 0;
    }
  }

  /* ---------- 主渲染帧 ---------- */
  R.frame = function (G, dt) {
    if (!renderer || !worldGroup) return;
    dt = Math.min(0.05, Math.max(0, dt || 0.016)); // 限制单帧步长，防止切后台回来特效跳变
    const P = G.player;

    // 相机（第一人称）
    const w0 = NS.weapons[P.weapon] || NS.weapons.m4a1;
    const jump = P.onGround ? 0 : Math.sin(Math.max(0, (0.4 - (P.jumpT || 0))) / 0.8 * Math.PI) * 0.55;
    const eyeH = P.crouch ? 1.05 : EYE;
    const px = wx(P.x), pz = wz(P.y), py = eyeH + jump;
    camera.position.set(px, py, pz);
    // 后坐力视觉上抬（镜头向上抖动）+ 横向抖动
    const recoilPitch = (P.recoilPitch || 0) * 0.5;   // 换算到度数
    const recoilYaw = (P.recoilYaw || 0);
    const pitchRad = ((P.pitch || 0) + recoilPitch) * Math.PI / 180;
    const Rr = 20;
    const angWithRecoil = P.ang + recoilYaw * 0.01;
    camera.lookAt(px + Math.cos(angWithRecoil) * Rr, py + Math.tan(pitchRad) * Rr, pz + Math.sin(angWithRecoil) * Rr);
    // 开镜 FOV（文档 2.3.3：默认75，步枪开镜50，狙击25，冲锋枪55）
    let fov = (P.fov && P.fov !== 66) ? P.fov : 75;
    if (P.aiming) {
      if (w0.cat === 'sniper') fov = 25;
      else if (w0.cat === 'rifle' || w0.cat === 'mg') fov = 50;
      else fov = 55;
    }
    // 跑步时 FOV 微扩（文档 2.3.3：77度）
    if (NS._moving && !P.aiming) fov += 2;
    camera.fov = fov;
    camera.updateProjectionMatrix();

    // 角色同步 + 动画
    for (const bot of G.bots) {
      const c = charFor(bot);
      const m = c.model, parts = c.parts;
      const bwx = wx(bot.x), bwz = wz(bot.y);
      m.position.set(bwx, 0, bwz);

      if (bot.dead) {
        // 倒地动画
        if (bot.deathAnim > 0) {
          m.visible = true;
          const t = 1 - bot.deathAnim / 0.6;
          m.rotation.x = -Math.PI / 2 * Math.min(1, t);
          m.position.y = 0.15 * t;
        } else {
          m.visible = false;
        }
        continue;
      }
      m.visible = true;
      // 僵尸（GLB 感染化）：驼背前倾姿态，更具压迫感
      const zLean = (bot.kind === 'zombie') ? 0.45 : 0;
      m.rotation.x = zLean;
      m.rotation.y = Math.PI / 2 - bot.ang;

      // 移动检测 → 动画
      const moved = Math.hypot(bot.x - c.lastX, bot.y - c.lastY);
      if (parts.isGltf) {
        // GLB 写实模型：整体起伏 + 轻微摇摆（无骨骼动画）
        if (moved > 0.0005) {
          c.phase += dt * (bot.kind === 'zombie' ? 10 : 8);
          m.position.y = Math.abs(Math.sin(c.phase)) * 0.07;
          m.rotation.z = Math.sin(c.phase) * 0.04;
        } else {
          m.position.y *= 0.8;
          m.rotation.z *= 0.8;
        }
      } else {
        if (moved > 0.0005) {
          c.phase += dt * (bot.kind === 'zombie' ? 10 : 8);
          parts.legL.rotation.x = Math.sin(c.phase) * 0.55;
          parts.legR.rotation.x = -Math.sin(c.phase) * 0.55;
          if (bot.kind !== 'zombie') { parts.armL.rotation.x = -1.0 + Math.sin(c.phase) * 0.25; parts.armR.rotation.x = -1.0 - Math.sin(c.phase) * 0.25; }
        } else {
          parts.legL.rotation.x *= 0.85; parts.legR.rotation.x *= 0.85;
          if (bot.kind !== 'zombie') { parts.armL.rotation.x = -1.0; parts.armR.rotation.x = -1.0; }
        }
        // 僵尸攻击挥臂
        if (bot.kind === 'zombie' && bot.flash > 0) {
          parts.armL.rotation.x = -1.5 + Math.sin(performance.now() * 0.05) * 0.3;
          parts.armR.rotation.x = -1.5 - Math.sin(performance.now() * 0.05) * 0.3;
        }
      }
      // 枪口闪光（bot 开火）
      if (bot.flash > 0 && bot.kind === 'soldier' && parts.gun) {
        parts.gun.visible = true;
      }
      c.lastX = bot.x; c.lastY = bot.y;

      // 受击/开火特效
      if (bot.flash > 0) { spawn('spark', bwx, 1.1, bwz, 1); bot._sparkCd = 0.04; }
      if (bot.hurt > 0) { spawn('blood', bwx, 1.2, bwz, 1); }
    }

    // 投射物（手雷）视觉
    for (const pr of G.projectiles || []) {
      if (!pr._mesh) {
        pr._mesh = new T.Mesh(new T.SphereGeometry(0.1, 8, 8), new T.MeshBasicMaterial({ color: 0x3a4a3a }));
        pr._mesh.userData.isProjectile = true;
        scene.add(pr._mesh);
      }
      pr._mesh.position.set(wx(pr.x), 0.9, wz(pr.y));
    }

    // 爆炸特效监听（在 modes explode 后由 main 触发，这里只做粒子更新）
    updateParticles(dt);
    updateTracers(dt);
    updateViewmodel(G);

    // bloom 自适应降级：连续慢帧(>40ms)则临时关闭后处理保帧率，恢复后重新启用
    if (composer) {
      if (dt > 0.04) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames > 90) composer = null; // 持续卡顿则降级
      else composer.render();
    }
    if (!composer) renderer.render(scene, camera);
  };

  // 供 modes/外部触发爆炸、命中特效
  R.explode = function (x, y) { spawn('fire', wx(x), 0.5, wz(y), 22); spawn('smoke', wx(x), 0.5, wz(y), 8); };
  R.hit = function (x, y) { spawn('spark', wx(x), 1.0, wz(y), 4); spawn('blood', wx(x), 1.2, wz(y), 3); };
  // 投射物销毁时释放其网格（避免残留 scene）
  R.removeProjectile = function (pr) {
    if (pr && pr._mesh) { scene.remove(pr._mesh); if (pr._mesh.material) pr._mesh.material.dispose(); if (pr._mesh.geometry) pr._mesh.geometry.dispose(); pr._mesh = null; }
  };
  // 曳光弹：从玩家枪口沿朝向发射发光弹道
  R.tracer = function (x, y, ang, pitch) {
    if (!scene || !glowTex) return;
    const px = wx(x), pz = wz(y), py = EYE - 0.12;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const m = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffd890, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending }));
    m.scale.set(0.5, 0.07, 1);
    m.position.set(px + dx * 0.4, py, pz + dz * 0.4);
    scene.add(m);
    const sp = 46, vy = Math.tan((pitch || 0) * Math.PI / 180) * sp;
    tracers.push({ s: m, vx: dx * sp, vy: vy, vz: dz * sp, life: 0, max: 0.32 });
  };
  function updateTracers(dt) {
    for (let i = tracers.length - 1; i >= 0; i--) {
      const t = tracers[i];
      t.life += dt;
      if (t.life >= t.max) { scene.remove(t.s); t.s.material.dispose(); tracers.splice(i, 1); continue; }
      t.s.position.x += t.vx * dt;
      t.s.position.y += t.vy * dt;
      t.s.position.z += t.vz * dt;
      t.s.material.opacity = 0.95 * (1 - t.life / t.max);
      const s = 0.5 * (1 - t.life / t.max) + 0.15;
      t.s.scale.set(s * 4, 0.06, 1);
    }
  }

  R.resize = function (canvas) {
    if (!renderer) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    if (composer) composer.setSize(canvas.clientWidth, canvas.clientHeight);
    if (bloomPass) bloomPass.setSize(canvas.clientWidth, canvas.clientHeight);
  };
})();
