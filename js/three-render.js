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
  let worldGroup = null;
  let charMap = {};        // bot.id -> {model, parts, kind, lastX, lastY, phase}
  let viewmodel = null;    // 第一人称枪模
  let viewmodelWpn = null; // 当前武器 id
  let muzzleGlow = null;   // 枪口发光 sprite
  let muzzleLight = null;  // 枪口点光源
  let particles = [];      // 特效粒子
  let glowTex = null;
  let recoil = 0, bobT = 0, reloadAnim = 0;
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

  /* ---------- 初始化 ---------- */
  R.init = function (canvas) {
    if (renderer) return;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(66, canvas.clientWidth / canvas.clientHeight, 0.1, 200);
    scene.add(camera); // 关键：让相机的子节点（枪模）进入场景图
    glowTex = makeGlow();
    muzzleGlow = makeSprite(0xffffff, 0.55);
    muzzleGlow.visible = false;
    muzzleLight = new T.PointLight(0xffb85c, 0, 8);
    camera.add(muzzleGlow, muzzleLight);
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
    scene.background = new T.Color(w.sky);
    scene.fog = new T.Fog(w.fog, 18, 70);
    charMap = {};
    viewmodel = null; viewmodelWpn = null;
  };

  R.dispose = function () {
    for (const k in charMap) { const m = charMap[k]; scene.remove(m.model); }
    charMap = {};
    if (viewmodel) { camera.remove(viewmodel); viewmodel = null; }
    if (worldGroup) { scene.remove(worldGroup); worldGroup = null; }
    for (const p of particles) scene.remove(p.sprite);
    particles = [];
    if (scene.fog) scene.fog = null;
    viewmodelWpn = null;
  };

  /* ---------- 角色实例 ---------- */
  function charFor(bot) {
    let c = charMap[bot.id];
    if (!c) {
      const p = bot.kind === 'zombie' ? NS.Models3D.buildZombie() : NS.Models3D.buildSoldier(bot.team);
      scene.add(p.root);
      c = charMap[bot.id] = { model: p.root, parts: p, kind: bot.kind, team: bot.team, lastX: bot.x, lastY: bot.y, phase: 0 };
    } else if (c.kind !== bot.kind || c.team !== bot.team) {
      scene.remove(c.model);
      const p = bot.kind === 'zombie' ? NS.Models3D.buildZombie() : NS.Models3D.buildSoldier(bot.team);
      scene.add(p.root);
      c = charMap[bot.id] = { model: p.root, parts: p, kind: bot.kind, team: bot.team, lastX: bot.x, lastY: bot.y, phase: 0 };
    }
    return c;
  }

  /* ---------- 特效粒子 ---------- */
  function spawn(type, x, y, z, n) {
    const colors = { spark: 0xffd060, blood: 0xc02020, fire: 0xff7a20, smoke: 0x555555 };
    for (let i = 0; i < n; i++) {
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
      if (p.life >= p.max) { scene.remove(p.sprite); particles.splice(i, 1); continue; }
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
    if (P.dead) { if (viewmodel) viewmodel.visible = false; if (muzzleGlow) muzzleGlow.visible = false; return; }
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    if (!viewmodel || viewmodelWpn !== P.weapon) {
      if (viewmodel) camera.remove(viewmodel);
      viewmodel = NS.Models3D.buildGun(w);
      viewmodel.scale.setScalar(1.15);
      viewmodel.rotation.y = Math.PI; // 枪口朝前（-Z）
      viewmodel.rotation.z = -0.06;
      viewmodel.position.set(0.32, -0.34, -0.65);
      camera.add(viewmodel);
      viewmodelWpn = P.weapon;
    }
    viewmodel.visible = true;

    // 移动晃动 + 后坐力 + 换弹动画
    const moving = !!NS._moving;
    bobT += moving ? 0.14 : 0.02;
    const bobX = moving ? Math.sin(bobT) * 0.015 : 0;
    const bobY = moving ? Math.abs(Math.cos(bobT)) * 0.012 : 0;
    recoil = P.flash > 0 ? 1 : Math.max(0, recoil - 0.12);
    reloadAnim = P.reloading ? Math.min(1, reloadAnim + 0.08) : Math.max(0, reloadAnim - 0.1);
    viewmodel.position.set(0.32 + bobX, -0.34 + bobY - reloadAnim * 0.18 + recoil * 0.03, -0.65 + recoil * 0.12);
    viewmodel.rotation.x = recoil * 0.12 - reloadAnim * 0.5;
    viewmodel.rotation.z = recoil * 0.04;

    // 枪口火光 + 光源
    if (P.flash > 0) {
      muzzleGlow.position.set(0.32, -0.28, -1.05);
      muzzleGlow.visible = true;
      muzzleGlow.material.opacity = 0.6 + Math.random() * 0.4;
      const s = 0.5 + Math.random() * 0.5;
      muzzleGlow.scale.set(s, s, 1);
      muzzleLight.position.set(0.32, -0.28, -1.0);
      muzzleLight.intensity = 2.5;
    } else {
      muzzleGlow.visible = false;
      muzzleLight.intensity = 0;
    }
  }

  /* ---------- 主渲染帧 ---------- */
  R.frame = function (G, dt) {
    if (!renderer || !worldGroup) return;
    const P = G.player;

    // 相机（第一人称，lookAt 方案）
    const jump = P.onGround ? 0 : Math.sin(Math.max(0, (0.4 - (P.jumpT || 0))) / 0.8 * Math.PI) * 0.55;
    const px = wx(P.x), pz = wz(P.y), py = EYE + jump;
    camera.position.set(px, py, pz);
    const pitchRad = (P.pitch || 0) * Math.PI / 180;
    const Rr = 20;
    camera.lookAt(px + Math.cos(P.ang) * Rr, py + Math.tan(pitchRad) * Rr, pz + Math.sin(P.ang) * Rr);
    camera.fov = P.fov || 66;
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
      m.rotation.x = 0;
      m.rotation.y = Math.PI / 2 - bot.ang;

      // 移动检测 → 走路摆腿摆臂
      const moved = Math.hypot(bot.x - c.lastX, bot.y - c.lastY);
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
      if (!pr._mesh) { pr._mesh = new T.Mesh(new T.SphereGeometry(0.1, 8, 8), new T.MeshBasicMaterial({ color: 0x3a4a3a })); scene.add(pr._mesh); }
      pr._mesh.position.set(wx(pr.x), 0.9, wz(pr.y));
    }

    // 爆炸特效监听（在 modes explode 后由 main 触发，这里只做粒子更新）
    updateParticles(dt);
    updateViewmodel(G);

    renderer.render(scene, camera);
  };

  // 供 modes/外部触发爆炸、命中特效
  R.explode = function (x, y) { spawn('fire', wx(x), 0.5, wz(y), 22); spawn('smoke', wx(x), 0.5, wz(y), 8); };
  R.hit = function (x, y) { spawn('spark', wx(x), 1.0, wz(y), 4); spawn('blood', wx(x), 1.2, wz(y), 3); };

  R.resize = function (canvas) {
    if (!renderer) return;
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  };
})();
