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
  let composer = null;     // 后处理（bloom 泛光 + 调色）
  let bloomPass = null;
  let gradePass = null;    // 电影感调色 pass
  let worldGroup = null;
  let charMap = {};        // bot.id -> {model, parts, kind, lastX, lastY, phase}
  let viewmodel = null;    // 第一人称枪模
  let viewArms = null;     // 第一人称手臂 + 战术手套
  let viewmodelWpn = null; // 当前武器 id（生化幽灵时为 '#claw'）
  const GHOST_CLAW_W = { id: 'zombie_claw', name: '幽灵利爪', cat: 'melee', rarity: 2, dmg: 0, skills: [] }; // 生化幽灵第一人称利爪伪武器
  let adsAnim = 0;         // 开镜过渡（0 腰射 → 1 开镜）
  let muzzleGlow = null;   // 枪口发光 sprite
  let muzzleFlame = null;  // 枪口外层火焰 sprite
  let muzzleStar = null;   // 枪口星芒焰（写实多层枪焰）
  let flashTex = null;     // 星芒焰纹理
  let muzzleLight = null;  // 枪口点光源
  let vmKey = null, vmRim = null; // 第一人称枪模专用近距补光（只照亮枪与手臂）
  let basePR = 1, renderScale = 1, frameTimeAcc = 0, frameTimeN = 0; // 动态分辨率
  let shockwaves = [];     // 爆炸冲击波环
  let canvasEl = null;
  let sunLight = null;     // 主方向光（太阳）
  let hemiLight = null;    // 半球光（天空色/地面色）
  let fillLight = null;    // 背光补光
  let skyDome = null;      // 3D 全景天空球（不随色调映射洗白，天空随视角自然转动）
  let cloudDome = null;    // 飘动云层穹顶（缓慢旋转）
  let cloudTex = null;
  let curAtm = null, curFogHex = 0xa2afbd, _inTunnel = null; // 当前地图大气 / 雾色 / 隧道状态
  let particles = [];      // 特效粒子
  let particlePool = [];   // 粒子精灵对象池（复用 Sprite/Material，减少运行期 GC 卡顿）
  let tracers = [];        // 曳光弹道
  let shells = [];         // 抛壳弹壳
  let decals = [];         // 弹孔贴花
  let lastShots = 0;       // 已处理的玩家开火计数（用于触发抛壳）
  let shellGeo = null, shellMat = null, holeTex = null;
  let glowTex = null;
  let softTex = null;
  let blobShadowTex = null;
  let recoil = 0, bobT = 0, reloadAnim = 0;
  let bombProp = null, bombLed = null;
  let magMesh = null, barrelGlow = null;
  let slashFx = null, slashFxHeavy = null; // 近战刀光弧：轻击银白 / 重击橙红
  let swayX = 0, swayY = 0, prevAng = 0, prevPitch = 0, barrelHeat = 0;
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
    canvasEl = canvas;
    renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
    basePR = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(basePR);
    renderer.info.autoReset = false; // 统计跨 pass 累计（见 R.frame 帧首 reset）
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    // 输出编码 sRGB：r128 必须显式设置，否则线性色直接输出导致全屏惨白/发灰
    if (T.sRGBEncoding !== undefined) renderer.outputEncoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) renderer.outputColorSpace = T.SRGBColorSpace;
    // 色调映射：ACES 让高光不过曝、暗部不死黑，画面更有质感
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(66, canvas.clientWidth / canvas.clientHeight, 0.1, 200);
    scene.add(camera); // 关键：让相机的子节点（枪模）进入场景图

    /* ===== 光照系统（CF 级：太阳光 + 环境光 + 天空光，营造立体感与阴影层次；各图参数见 ATMOS） ===== */
    // 半球光：天空蓝 + 地面暖色，提供柔和的全局光照
    hemiLight = new T.HemisphereLight(0xbcd2ec, 0x3a342a, 0.34);
    scene.add(hemiLight);
    // 环境光：补充暗部细节（较低，保留明暗对比）
    const amb = new T.AmbientLight(0xffffff, 0.03);
    scene.add(amb);
    // 主方向光（太阳）：暖色调，投射软阴影，制造明暗对比
    sunLight = new T.DirectionalLight(0xffe2b4, 2.25);
    sunLight.position.set(24, 20, 14);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 190;
    sunLight.shadow.camera.left = -56;
    sunLight.shadow.camera.right = 56;
    sunLight.shadow.camera.top = 56;
    sunLight.shadow.camera.bottom = -56;
    sunLight.shadow.bias = -0.0009;
    sunLight.shadow.normalBias = 0.035;
    scene.add(sunLight);
    // 补光（反向柔光，避免背光面死黑）
    fillLight = new T.DirectionalLight(0x8ea6c4, 0.22);
    fillLight.position.set(-14, 10, -8);
    scene.add(fillLight);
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
    softTex = (function () {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.52)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(c);
    })();
    blobShadowTex = makeBlobShadowTex();
    shellGeo = new T.CylinderGeometry(0.012, 0.012, 0.045, 6);
    shellMat = new T.MeshStandardMaterial({ color: 0xc9a246, metalness: 0.85, roughness: 0.32, emissive: new T.Color(0x3a2a08), emissiveIntensity: 0.4 });
    holeTex = (function () {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d');
      const rg = g.createRadialGradient(32, 32, 0, 32, 32, 30);
      rg.addColorStop(0, 'rgba(8,8,8,0.95)'); rg.addColorStop(0.35, 'rgba(20,18,16,0.85)'); rg.addColorStop(0.55, 'rgba(60,55,50,0.45)'); rg.addColorStop(1, 'rgba(60,55,50,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      return new T.CanvasTexture(c);
    })();
    muzzleGlow = makeSprite(0xffffff, 0.55);
    muzzleGlow.visible = false;
    muzzleFlame = makeSprite(0xff8a20, 0.6);
    muzzleFlame.visible = false;
    muzzleLight = new T.PointLight(0xffb85c, 0, 10);
    // 星芒枪口焰（多层：白热核心 + 放射芒刺，带随机旋转与缩放）
    flashTex = makeFlashTex();
    muzzleStar = new T.Sprite(new T.SpriteMaterial({ map: flashTex, color: 0xffffff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, depthTest: false }));
    muzzleStar.visible = false; muzzleStar.renderOrder = 20;
    camera.add(muzzleGlow, muzzleFlame, muzzleStar, muzzleLight);
    // 枪模专用近距补光：仅照亮 1~2.5m 内的枪身与手臂，地图远景不受影响
    vmKey = new T.PointLight(0xfff1dc, 1.55, 3.4, 1.2); vmKey.position.set(0.26, 0.34, -0.42); camera.add(vmKey);
    vmRim = new T.PointLight(0x9ec4ff, 0.85, 3.0, 1.3); vmRim.position.set(0.95, -0.22, -0.72); camera.add(vmRim);
    // 换弹时脱落的弹匣
    magMesh = new T.Mesh(new T.BoxGeometry(0.055, 0.2, 0.1), new T.MeshStandardMaterial({ color: 0x24282d, roughness: 0.5, metalness: 0.5 }));
    magMesh.visible = false; camera.add(magMesh);
    // 机枪连射后的枪管灼热光晕
    barrelGlow = makeSprite(0xff5a1e, 0); barrelGlow.visible = false; camera.add(barrelGlow);
    // 近战刀光弧（轻击银白窄弧 / 重击橙红宽弧，随挥击扫过画面）
    try {
      slashFx = new T.Mesh(new T.RingGeometry(0.30, 0.46, 28, 1, -0.4, 2.2), new T.MeshBasicMaterial({ color: 0xdff3ff, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthTest: false, depthWrite: false, side: T.DoubleSide }));
      slashFx.visible = false; slashFx.renderOrder = 19; camera.add(slashFx);
      slashFxHeavy = new T.Mesh(new T.RingGeometry(0.28, 0.54, 28, 1, -0.5, 2.4), new T.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthTest: false, depthWrite: false, side: T.DoubleSide }));
      slashFxHeavy.visible = false; slashFxHeavy.renderOrder = 19; camera.add(slashFxHeavy);
    } catch (e) { slashFx = slashFxHeavy = null; }

    // 泛光后处理（bloom）+ 电影感调色（对比/饱和/冷暖分离/暗角/颗粒）
    if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
      try {
        composer = new T.EffectComposer(renderer);
        composer.addPass(new T.RenderPass(scene, camera));
        bloomPass = new T.UnrealBloomPass(new T.Vector2(canvas.clientWidth, canvas.clientHeight), 0.5, 0.45, 0.92);
        composer.addPass(bloomPass);
        if (T.ShaderPass) {
          gradePass = new T.ShaderPass({
            uniforms: {
              tDiffuse: { value: null }, uTime: { value: 0 },
              uContrast: { value: 1.04 }, uSat: { value: 1.08 }, uVig: { value: 0.2 }
            },
            vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
            fragmentShader: [
              'uniform sampler2D tDiffuse; uniform float uTime; uniform float uContrast; uniform float uSat; uniform float uVig; varying vec2 vUv;',
              'void main(){',
              '  vec4 c = texture2D(tDiffuse, vUv); vec3 col = c.rgb;',
              '  col = (col - 0.5) * uContrast + 0.5;',
              '  float l = dot(col, vec3(0.299, 0.587, 0.114));',
              '  col = mix(vec3(l), col, uSat);',
              '  col = mix(col, col * vec3(0.93, 0.97, 1.05), (1.0 - smoothstep(0.0, 0.55, l)) * 0.5);',
              '  col = mix(col, col * vec3(1.02, 1.0, 0.97), smoothstep(0.65, 1.0, l) * 0.25);',
              '  vec2 d = vUv - 0.5; float v = smoothstep(0.86, 0.3, length(d));',
              '  col *= mix(1.0 - uVig, 1.0, v);',
              '  float n = fract(sin(dot(vUv * vec2(1234.5, 5678.9) + uTime, vec2(12.9898, 78.233))) * 43758.5453);',
              '  col += (n - 0.5) * 0.016;',
              '  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);',
              '}'
            ].join('\n')
          });
          composer.addPass(gradePass);
        }
      } catch (e) { composer = null; }
    }
    applyRenderScale();
  };

  // 星芒枪口焰纹理（8 道放射芒刺 + 白热核心）
  function makeFlashTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,245,1)');
    gr.addColorStop(0.16, 'rgba(255,236,170,0.95)');
    gr.addColorStop(0.42, 'rgba(255,150,50,0.55)');
    gr.addColorStop(1, 'rgba(255,90,10,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const len = i % 2 ? 44 : 63, w = i % 2 ? 5 : 8.5;
      g.save(); g.translate(64, 64); g.rotate(i / 8 * Math.PI * 2 + 0.18);
      const lg = g.createLinearGradient(0, 0, len, 0);
      lg.addColorStop(0, 'rgba(255,248,214,0.95)');
      lg.addColorStop(0.55, 'rgba(255,170,70,0.5)');
      lg.addColorStop(1, 'rgba(255,110,20,0)');
      g.fillStyle = lg; g.beginPath(); g.moveTo(0, -w); g.lineTo(len, 0); g.lineTo(0, w); g.closePath(); g.fill();
      g.restore();
    }
    const t = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) t.encoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  function makeSprite(color, opacity) {
    const m = new T.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: opacity, depthWrite: false, blending: T.AdditiveBlending });
    const s = new T.Sprite(m); s.scale.set(0.5, 0.5, 1); return s;
  }

  /* ---------- 渲染分辨率与后处理半分辨率 bloom ---------- */
  function applyRenderScale() {
    if (!renderer || !canvasEl) return;
    const pr = Math.max(0.55, Math.min(1.5, basePR * renderScale));
    renderer.setPixelRatio(pr);
    renderer.setSize(canvasEl.clientWidth, canvasEl.clientHeight);
    const w = canvasEl.clientWidth, h = canvasEl.clientHeight;
    if (camera) { camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
    if (composer) {
      if (composer.setPixelRatio) composer.setPixelRatio(pr);
      composer.setSize(w, h);
      // bloom 用半分辨率：泛光本身是模糊效果，半分辨率视觉几乎无差异，但 GPU 开销降为 1/4
      if (bloomPass && bloomPass.setSize) bloomPass.setSize(Math.max(1, Math.floor(w * pr * 0.5)), Math.max(1, Math.floor(h * pr * 0.5)));
    }
  }

  /* ---------- 静态几何合批：同材质 / 同阴影标记的 Mesh 合并，DrawCall 从数千降到数十 ---------- */
  function mergeStatic(root, opts) {
    if (!root || !T.BufferGeometry) return { before: 0, after: 0 };
    opts = opts || {};
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert();
    const meshes = [];
    root.traverse(o => {
      if (!o.isMesh || o === root) return;
      if (o.isSkinnedMesh || o.isInstancedMesh) return;
      if (Array.isArray(o.material)) return;
      const g = o.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      if (g.attributes.color) return;
      if (o.userData && (o.userData.core || o.userData.keep)) return;
      if (opts.keep && opts.keep(o)) return;
      meshes.push(o);
    });
    const before = meshes.length;
    if (before < 2) return { before, after: before };
    const mergedSet = new Set();
    const groups = new Map();
    for (const o of meshes) {
      const m = o.material;
      if (!m || m.isShaderMaterial || m.isRawShaderMaterial) continue;
      const key = m.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + (o.renderOrder || 0);
      let grp = groups.get(key);
      if (!grp) { grp = { mat: m, cast: !!o.castShadow, receive: !!o.receiveShadow, order: o.renderOrder || 0, items: [] }; groups.set(key, grp); }
      grp.items.push(o);
      mergedSet.add(o);
    }
    if (!mergedSet.size) return { before, after: before };
    const out = new T.Group();
    out.name = 'merged';
    const v = new T.Vector3(), n = new T.Vector3(), nm3 = new T.Matrix3(), m4 = new T.Matrix4();
    const tmpMat = new T.Matrix4();
    for (const grp of groups.values()) {
      let total = 0;
      for (const o of grp.items) {
        const g = o.geometry;
        total += g.index ? g.index.count : g.attributes.position.count;
      }
      const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
      let hasUv = false, k = 0;
      for (const o of grp.items) {
        const g = o.geometry;
        const pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv, idx = g.index;
        const count = idx ? idx.count : pa.count;
        m4.multiplyMatrices(inv, o.matrixWorld);
        nm3.getNormalMatrix(m4);
        if (ua) hasUv = true;
        for (let i = 0; i < count; i++) {
          const vi = idx ? idx.getX(i) : i;
          v.fromBufferAttribute(pa, vi).applyMatrix4(m4);
          const k3 = k * 3;
          pos[k3] = v.x; pos[k3 + 1] = v.y; pos[k3 + 2] = v.z;
          if (na) { n.fromBufferAttribute(na, vi).applyMatrix3(nm3).normalize(); nor[k3] = n.x; nor[k3 + 1] = n.y; nor[k3 + 2] = n.z; }
          else { nor[k3 + 1] = 1; }
          if (ua) { uv[k * 2] = ua.getX(vi); uv[k * 2 + 1] = ua.getY(vi); }
          k++;
        }
      }
      const bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.BufferAttribute(pos, 3));
      bg.setAttribute('normal', new T.BufferAttribute(nor, 3));
      if (hasUv) bg.setAttribute('uv', new T.BufferAttribute(uv, 2));
      bg.computeBoundingSphere();
      const mesh = new T.Mesh(bg, grp.mat);
      mesh.castShadow = grp.cast; mesh.receiveShadow = grp.receive; mesh.renderOrder = grp.order;
      mesh.userData.merged = true;
      out.add(mesh);
    }
    // 把已合并的原始网格从场景树摘除（保留 Sprites / 灯光 / 未合并网格原位）
    for (const o of mergedSet) { if (o.parent) o.parent.remove(o); }
    root.add(out);
    const after = groups.size + (before - mergedSet.size);
    root.userData.mergeInfo = { before, after };
    return { before, after };
  }

  // 释放合批生成的几何体（原始几何体多为共享缓存，不动）
  function disposeMerged(root) {
    if (!root) return;
    root.traverse(o => { if (o.isMesh && o.userData && o.userData.merged && o.geometry) o.geometry.dispose(); });
  }

  // 第一人称材质校色：只作用于枪模/手臂实例材质，不污染场景里的模型
  // 根因：gun-models.js 的 PBR() 先把基色乘 0.6、金属度又在 0.5~0.7，漫反射所剩无几，
  // 叠加 ACES 色调映射后机匣/护木/枪管几乎全黑，只剩饰条与金属高光 → 看起来像“影子/骨架”。
  function gradeFirstPersonMat(m, k, isArms) {
    if (!m || !m.isMeshStandardMaterial) return;
    if (!m.userData) m.userData = {};
    if (m.userData.fpGraded) return; // 手臂材质是静态共享的，只校色一次，避免重复叠加变白
    m.userData.fpGraded = true;
    // 狙击镜片（原始材质：极低粗糙度 + 高金属度）：原色在暗部像黑洞，单独按镀膜玻璃处理
    const isLens = !isArms && m.roughness !== undefined && m.roughness < 0.12 && (m.metalness || 0) > 0.8;
    const c = m.color;
    if (c && c.isColor) {
      // 暗色件（机匣、握把、枪托）抬得多；浅色件（饰条、镀铬）少抬，避免整把枪糊成白塑料
      const lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const kk = k * (lum > 0.24 ? 0.72 : 1.0) * (lum < 0.24 && c.r + c.g + c.b > 0 && Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) > 0.22 * (c.r + c.g + c.b) ? 0.82 : 1.0);
      // 手臂封顶更低：手套/袖口保持深色战术质感，不变成白塑料
      const cap = isArms ? 0.42 : 0.62;
      c.setRGB(Math.min(cap, c.r * kk), Math.min(cap, c.g * kk), Math.min(cap, c.b * kk));
    }
    // 降低金属度：让表面吃满漫反射主光/补光，出现明暗面与体积感，而不是只剩镜面高光
    if (m.metalness !== undefined) m.metalness = Math.min(isArms ? 0.28 : 0.42, (m.metalness || 0) * 0.5);
    if (m.roughness !== undefined) m.roughness = Math.min(0.84, Math.max(0.32, m.roughness * (isArms ? 1.0 : 1.06)));
    // 抬环境反射：导轨/机匣/袖管出现连续的环境反光层次
    if (m.envMapIntensity !== undefined) m.envMapIntensity = Math.min(1.3, (m.envMapIntensity === undefined ? 0.4 : m.envMapIntensity) * 1.9);
    if (isLens) {
      // 镀膜镜片：蓝紫玻璃底色 + 高反射 + 轻微自发光，避免狙击镜筒两端看起来是黑洞
      m.color.setRGB(0.20, 0.40, 0.62);
      m.metalness = 0.3; m.roughness = 0.09; m.envMapIntensity = 1.45;
      if (m.emissive && m.emissive.isColor && m.emissive.getHex() !== 0) m.emissiveIntensity = Math.max(0.55, m.emissiveIntensity || 0);
    }
    m.needsUpdate = true;
  }
  function boostViewmodel(root) {
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false; // 第一人称不参与太阳阴影贴图，避免站在阴影里整把枪发黑
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) gradeFirstPersonMat(m, 2.15, false);
    });
  }
  function boostViewArms(root) {
    if (!root) return;
    root.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = false; o.receiveShadow = false;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) gradeFirstPersonMat(m, 1.4, true);
    });
  }

  /* ---------- 爆炸冲击波环 ---------- */
  function spawnShockwave(x, y, z, r0, r1, dur, color) {
    if (!scene) return;
    const geo = new T.RingGeometry(0.8, 1, 44);
    const mat = new T.MeshBasicMaterial({ color: color || 0xffd6a0, transparent: true, opacity: 0.85, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending });
    const m = new T.Mesh(geo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.scale.setScalar(Math.max(0.05, r0));
    scene.add(m);
    shockwaves.push({ m, life: 0, max: dur || 0.55, r0: Math.max(0.05, r0), r1: r1 || 5 });
  }
  function updateShockwaves(dt) {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const s = shockwaves[i]; s.life += dt;
      const t = Math.min(1, s.life / s.max);
      const e = 1 - Math.pow(1 - t, 3);
      const r = s.r0 + (s.r1 - s.r0) * e;
      s.m.scale.set(r, r, 1);
      s.m.material.opacity = 0.85 * (1 - t) * (1 - t);
      if (t >= 1) {
        scene.remove(s.m);
        if (s.m.geometry) s.m.geometry.dispose();
        if (s.m.material) s.m.material.dispose();
        shockwaves.splice(i, 1);
      }
    }
  }

  /* ---------- 分地图大气参数（太阳色温/强度/方位、半球光、曝光、雾距、云量） ---------- */
  const ATMOS = {
    // 沙漠小镇：正午暖阳，通透高对比，薄云
    dust: { sun: 0xffe4b8, sunI: 2.55, sunPos: [24, 22, 14], hemiSky: 0xc7dcf4, hemiGround: 0x5a4a34, hemiI: 0.42, fill: 0x96b0cf, fillI: 0.26, exposure: 1.06, fogNear: 32, fogFar: 138, clouds: 0.55, cloudTint: '#ffffff', sunX: 0.70, sunY: 0.40, sunGlow: 1.0 },
    // 废弃工厂：阴天冷光，低角度侧逆光，雾更近更浓，云层密布
    factory: { sun: 0xdfe6f0, sunI: 1.75, sunPos: [-18, 26, 10], hemiSky: 0x9fb2c8, hemiGround: 0x34302c, hemiI: 0.5, fill: 0x7c8ea6, fillI: 0.3, exposure: 0.98, fogNear: 18, fogFar: 92, clouds: 1.0, cloudTint: '#d2d9e2', sunX: 0.42, sunY: 0.34, sunGlow: 0.4 },
    // 生化基地：冷青色调，幽暗潮湿，微光穿透
    lab: { sun: 0xcfe9ee, sunI: 1.9, sunPos: [10, 22, -16], hemiSky: 0x9fc8d8, hemiGround: 0x1c2a2c, hemiI: 0.44, fill: 0x6fb0b8, fillI: 0.34, exposure: 1.0, fogNear: 20, fogFar: 100, clouds: 0.8, cloudTint: '#bcd6dc', sunX: 0.55, sunY: 0.36, sunGlow: 0.6 },
    // 钢铁货轮：黄昏金色时刻，低角度暖橙侧光，长影
    ship: { sun: 0xffb070, sunI: 2.7, sunPos: [30, 12, 18], hemiSky: 0xdfc0a4, hemiGround: 0x2c3038, hemiI: 0.32, fill: 0x7f97b8, fillI: 0.26, exposure: 1.08, fogNear: 26, fogFar: 120, clouds: 0.7, cloudTint: '#ffe2c2', sunX: 0.78, sunY: 0.47, sunGlow: 1.25, warmHorizon: '#f0b882' },
    // 新春广场：暖金斜阳，红灯笼映衬暖调
    festival: { sun: 0xffc78a, sunI: 2.45, sunPos: [-22, 16, 16], hemiSky: 0xe6c2a6, hemiGround: 0x3a2a20, hemiI: 0.36, fill: 0x8a9cc0, fillI: 0.24, exposure: 1.05, fogNear: 24, fogFar: 108, clouds: 0.6, cloudTint: '#ffe4c8', sunX: 0.28, sunY: 0.43, sunGlow: 1.0, warmHorizon: '#f2c48c' },
  };
  R.ATMOS = ATMOS;
  function applyAtmosphere(mapId) {
    const a = ATMOS[mapId] || ATMOS.dust;
    if (sunLight) { sunLight.color.setHex(a.sun); sunLight.intensity = a.sunI; sunLight.position.set(a.sunPos[0], a.sunPos[1], a.sunPos[2]); }
    if (hemiLight) { hemiLight.color.setHex(a.hemiSky); hemiLight.groundColor.setHex(a.hemiGround); hemiLight.intensity = a.hemiI; }
    if (fillLight) { fillLight.color.setHex(a.fill); fillLight.intensity = a.fillI; }
    if (renderer) renderer.toneMappingExposure = a.exposure;
    return a;
  }
  R.applyAtmosphere = applyAtmosphere;

  // 飘动云层穹顶纹理：云底灰蓝阴影 + 云顶亮白，避免半透明白雾洗白天空
  function makeCloudDomeTex(tint) {
    const W = 1024, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const rnd = NS.mulberry32 ? NS.mulberry32(20261222) : Math.random;
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < 8; i++) {
      const cx = rnd() * W, cy = H * (0.26 + rnd() * 0.30), sc = 60 + rnd() * 100, al = 0.18 + rnd() * 0.20;
      for (const off of [-W, 0, W]) {
        for (let pass = 0; pass < 2; pass++) {
          for (let k = 0; k < 6; k++) {
            const px = cx + off + (k - 2.5) * sc * 0.36 + (rnd() - 0.5) * sc * 0.2;
            const py = cy + Math.sin(k * 1.7 + i) * sc * 0.12 + (pass === 0 ? 7 : 0);
            const pr = sc * (0.32 + rnd() * 0.28);
            const rg = g.createRadialGradient(px, py, 0, px, py, pr);
            const rgb = pass === 0 ? '130,158,192' : '255,255,255';
            const a = pass === 0 ? al * 0.6 : al;
            rg.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
            rg.addColorStop(0.6, 'rgba(' + rgb + ',' + (a * 0.45) + ')');
            rg.addColorStop(1, 'rgba(' + rgb + ',0)');
            g.fillStyle = rg; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
          }
        }
      }
    }
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = tint || '#ffffff'; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'source-over';
    const tex = new T.CanvasTexture(c);
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding;
    if (T.SRGBColorSpace !== undefined) tex.colorSpace = T.SRGBColorSpace;
    return tex;
  }
  function buildCloudDome(atm) {
    if (cloudDome) {
      scene.remove(cloudDome);
      if (cloudDome.material) { if (cloudDome.material.map) cloudDome.material.map.dispose(); cloudDome.material.dispose(); }
      if (cloudDome.geometry) cloudDome.geometry.dispose();
      cloudDome = null;
    }
    try {
      cloudTex = makeCloudDomeTex((atm && atm.cloudTint) || '#ffffff');
      const geo = new T.SphereGeometry(160, 32, 12);
      const c = (atm && atm.clouds) || 0.6;
      const mat = new T.MeshBasicMaterial({ map: cloudTex, transparent: true, opacity: 0.08 + 0.14 * c, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false });
      cloudDome = new T.Mesh(geo, mat);
      cloudDome.renderOrder = -2;
      cloudDome.frustumCulled = false;
      cloudDome.position.copy(camera.position);
      scene.add(cloudDome);
    } catch (e) { cloudDome = null; }
  }

  /* ---------- 加载世界 ---------- */
  R.loadWorld = function (G) {
    R.dispose();
    const w = NS.Models3D.buildWorld(G.map, G.mapId);
    worldGroup = w.group;
    scene.add(worldGroup);
    // 静态几何合批：整张地图按材质合并，DrawCall 大幅下降（同时让阴影 pass 同步受益）
    mergeStatic(worldGroup);
    const atm = applyAtmosphere(G.mapId);
    curAtm = atm; curFogHex = w.fog; _inTunnel = null;
    // 天空：3D 全景天空球（不经 ACES 洗白，随视角自然转动）+ 地平线兜底纯色
    scene.background = new T.Color(w.fog);
    scene.fog = new T.Fog(w.fog, atm.fogNear, atm.fogFar);
    buildSkyDome(w, atm);
    buildCloudDome(atm);
    charMap = {};
    viewmodel = null; viewmodelWpn = null;
  };

  function buildSkyDome(w, atm) {
    if (skyDome) {
      scene.remove(skyDome);
      if (skyDome.material) { if (skyDome.material.map) skyDome.material.map.dispose(); skyDome.material.dispose(); }
      if (skyDome.geometry) skyDome.geometry.dispose();
      skyDome = null;
    }
    const tex = makeSkyTexture(w.sky, w.fog, atm);
    const geo = new T.SphereGeometry(175, 48, 28);
    const mat = new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false });
    skyDome = new T.Mesh(geo, mat);
    skyDome.renderOrder = -100;
    skyDome.frustumCulled = false;
    skyDome.position.copy(camera.position);
    scene.add(skyDome);
  }

  // CF 端游风格全景天空：晴朗蓝天渐变 + 立体积云（云顶亮白/云底灰蓝）+ 太阳光盘与辉光
  // 等距圆柱投影绘制到 3D 天空球，抬头/转身都有正确透视与天顶层次。
  function makeSkyTexture(topColor, horizonColor, atm) {
    const W = 2048, H = 1024;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    const tc = new T.Color(topColor), hc = new T.Color(horizonColor);
    const hex = col => '#' + col.getHexString();
    const zenith = hex(tc.clone().multiplyScalar(0.62)); // 天顶深钴蓝
    const upper  = hex(tc.clone().multiplyScalar(0.94)); // 高空饱和蓝
    const mid    = hex(tc.clone().lerp(new T.Color(0x8cc8f5), 0.42)); // 平视仰角 30° 左右的明亮天蓝
    const lowMid = hex(hc.clone().lerp(new T.Color(0xc8e4ff), 0.35)); // 近地平线浅蓝白
    const hor    = hex(hc.clone().lerp(new T.Color(0xe6f3ff), 0.55)); // 地平线淡蓝白，衔接雾色
    const low    = hex(hc.clone().multiplyScalar(0.80)); // 地平线以下（被地面遮蔽）
    const warm = atm && atm.warmHorizon ? new T.Color(atm.warmHorizon) : null;
    const lowMidS = warm ? hex(hc.clone().lerp(warm, 0.34)) : lowMid;
    const horS = warm ? hex(hc.clone().lerp(warm, 0.66)) : hor;
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, zenith);
    grd.addColorStop(0.20, upper);
    grd.addColorStop(0.38, mid);
    grd.addColorStop(0.46, lowMidS);
    grd.addColorStop(0.49, horS);
    grd.addColorStop(0.515, horS);
    grd.addColorStop(1, low);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);

    // 太阳方位严格对齐主方向光 sunPos，保证天空光盘与地面投影方向一致
    const sp = (atm && atm.sunPos) || [24, 22, 14];
    const sl = Math.hypot(sp[0], sp[1], sp[2]) || 1;
    const dx = sp[0] / sl, dy = sp[1] / sl, dz = sp[2] / sl;
    let phi = Math.atan2(dz, -dx); if (phi < 0) phi += Math.PI * 2;
    const sunX = W * (phi / (Math.PI * 2));
    const sunY = H * (0.5 - Math.asin(Math.max(-1, Math.min(1, dy))) / Math.PI);
    const gs = (atm && atm.sunGlow !== undefined) ? atm.sunGlow : 1;
    const glow = g.createRadialGradient(sunX, sunY, 0, sunX, sunY, 185 * gs);
    glow.addColorStop(0, 'rgba(255,253,240,0.92)');
    glow.addColorStop(0.03, 'rgba(255,246,214,0.72)');
    glow.addColorStop(0.10, 'rgba(255,232,186,0.28)');
    glow.addColorStop(0.35, 'rgba(255,222,170,0.07)');
    glow.addColorStop(1, 'rgba(255,222,170,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,248,0.95)';
    g.beginPath(); g.arc(sunX, sunY, 9, 0, Math.PI * 2); g.fill();

    // 立体积云：灰蓝云底阴影 + 亮白云顶，块间保留蓝天（CF 端游块状积云质感）
    function cloud(cx, cy, scale, alpha) {
      const puffs = [[-0.56, 0.12, 0.38], [-0.30, -0.04, 0.46], [-0.02, -0.14, 0.52],
                     [0.28, -0.04, 0.45], [0.56, 0.10, 0.34], [0.06, 0.16, 0.42]];
      for (let pass = 0; pass < 2; pass++) {
        const oy = pass === 0 ? 14 : 0;
        const rgb = pass === 0 ? '118,152,192' : (atm && atm.warmHorizon ? '255,246,236' : '255,255,255');
        const a = pass === 0 ? alpha * 0.68 : alpha;
        for (const [px, py, pr] of puffs) {
          const x = cx + px * scale, y = cy + py * scale * 0.42 + oy, r = pr * scale;
          const rg = g.createRadialGradient(x, y, r * 0.10, x, y, r);
          rg.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
          rg.addColorStop(0.38, 'rgba(' + rgb + ',' + (a * 0.82) + ')');
          rg.addColorStop(0.72, 'rgba(' + rgb + ',' + (a * 0.28) + ')');
          rg.addColorStop(1, 'rgba(' + rgb + ',0)');
          g.fillStyle = rg;
          g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
        }
      }
    }
    const rnd = NS.mulberry32 ? NS.mulberry32(20261225) : Math.random;
    const cloudN = Math.round(12 + 8 * ((atm && atm.clouds) || 0.6));
    for (let i = 0; i < cloudN; i++) {
      const x = rnd() * W;
      const y = H * (0.26 + rnd() * 0.18); // 地平线以上 14°~43°，平视/抬头都能看到积云
      const scale = 170 + rnd() * 210;
      const alpha = 0.50 + rnd() * 0.32;
      for (const off of [-W, 0, W]) cloud(x + off, y, scale, alpha);
    }
    // 地平线薄雾带：与 scene.fog 衔接，避免天地割裂
    const haze = g.createLinearGradient(0, H * 0.44, 0, H * 0.53);
    haze.addColorStop(0, 'rgba(255,255,255,0)');
    haze.addColorStop(0.55, 'rgba(235,245,255,0.20)');
    haze.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = haze; g.fillRect(0, H * 0.44, W, H * 0.09);

    const tex = new T.CanvasTexture(c);
    tex.mapping = T.EquirectangularReflectionMapping;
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
    if (viewmodel) { camera.remove(viewmodel); disposeMerged(viewmodel); disposeMaterials(viewmodel); viewmodel = null; }
    if (viewArms) { camera.remove(viewArms); disposeMerged(viewArms); viewArms = null; }
    if (bombProp) { scene.remove(bombProp); bombProp = null; bombLed = null; }
    if (magMesh) magMesh.visible = false;
    if (barrelGlow) barrelGlow.visible = false;
    barrelHeat = 0; swayX = 0; swayY = 0;
    if (worldGroup) { scene.remove(worldGroup); disposeMerged(worldGroup); disposeMaterials(worldGroup); worldGroup = null; }
    for (const s of shockwaves) { scene.remove(s.m); if (s.m.geometry) s.m.geometry.dispose(); if (s.m.material) s.m.material.dispose(); }
    shockwaves = [];
    for (const p of particles) { scene.remove(p.sprite); p.sprite.material.dispose(); }
    particles = [];
    for (const s of particlePool) { if (s.material) s.material.dispose(); }
    particlePool = [];
    for (const t of tracers) { scene.remove(t.s); t.s.material.dispose(); }
    tracers = [];
    for (const sh of shells) scene.remove(sh.m);
    shells = [];
    for (const d of decals) { scene.remove(d.s); d.s.material.dispose(); }
    decals = [];
    lastShots = 0;
    // 清理仍在飞行的投射物网格
    for (let i = scene.children.length - 1; i >= 0; i--) {
      const o = scene.children[i];
      if (o.userData && (o.userData.isProjectile || o.userData.isPickup || o.userData.isSmoke)) {
        scene.remove(o);
        if (o.userData.isSmoke) { o.traverse(ch => { if (ch.material) ch.material.dispose(); }); }
        if (o.material) o.material.dispose();
        if (o.geometry) o.geometry.dispose();
      }
    }
    if (scene.fog) scene.fog = null;
    // 释放天空背景、天空球与飘动云层穹顶（切图不再泄漏纹理/几何）
    if (scene.background && scene.background.dispose) scene.background.dispose();
    scene.background = null;
    if (skyDome) {
      scene.remove(skyDome);
      if (skyDome.material) { if (skyDome.material.map) skyDome.material.map.dispose(); skyDome.material.dispose(); }
      if (skyDome.geometry) skyDome.geometry.dispose();
      skyDome = null;
    }
    if (cloudDome) {
      scene.remove(cloudDome);
      if (cloudDome.material) { if (cloudDome.material.map) cloudDome.material.map.dispose(); cloudDome.material.dispose(); }
      if (cloudDome.geometry) cloudDome.geometry.dispose();
      cloudDome = null; cloudTex = null;
    }
    viewmodelWpn = null;
  };

  /* ---------- 角色实例 ---------- */
  // 头顶阵营标记：蓝队/红队发光菱形（CF 式敌我辨识，加大 + 始终置顶可见）
  function addTeamMarker(root, team, kind, height) {
    const col = kind === 'terminator' ? 0x59a8ff : kind === 'ultimate' ? 0xff5a3c : kind === 'hunter' ? 0xffd45a : kind === 'zombie' ? 0xff2211 : (team === 'a' ? 0x3f9bff : 0xff3f38);
    let h = height ? height + 0.22 : 0;
    if (!h) { root.updateMatrixWorld(true); const box = new T.Box3().setFromObject(root); h = box.max.y + 0.22; }
    const geo = new T.OctahedronGeometry(0.072);
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, blending: T.AdditiveBlending });
    const m = new T.Mesh(geo, mat);
    m.position.set(0, h, 0);
    m.scale.set(1, 1.25, 1);
    m.renderOrder = 995;
    root.add(m);
    // 脚底接触阴影（blob shadow）：让角色"落地"，消除漂浮感
    addBlobShadow(root);
    return m;
  }
  // Bot 枪口焰（附着在上身枪口位置）
  function makeBotMuzzle() {
    const mf = makeSprite(0xffc060, 0.95);
    mf.scale.set(0.85, 0.85, 1);
    mf.visible = false;
    return mf;
  }
  // 头顶名牌 + 血条（Canvas 贴图 Sprite，始终可见）
  function makeNameTag(bot, height) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 76;
    const tex = new T.CanvasTexture(c);
    const mat = new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const sp = new T.Sprite(mat);
    sp.scale.set(1.28, 0.38, 1);
    sp.position.set(0, height + 0.72, 0);
    sp.renderOrder = 996;
    sp.userData.canvas = c; sp.userData.tex = tex; sp.userData.lastKey = '';
    drawNameTag(sp, bot);
    return sp;
  }
  function drawNameTag(sp, bot) {
    const key = (bot.name || '') + '|' + Math.ceil(bot.hp) + '|' + bot.team + '|' + bot.kind;
    if (sp.userData.lastKey === key) return;
    sp.userData.lastKey = key;
    const c = sp.userData.canvas, g = c.getContext('2d');
    g.clearRect(0, 0, c.width, c.height);
    const ally = bot.team === 'a' && bot.kind !== 'zombie' && bot.kind !== 'terminator';
    const col = bot.kind === 'terminator' ? '#6ab6ff' : bot.kind === 'ultimate' ? '#ff8a5a' : bot.kind === 'hunter' ? '#ffd45a' : bot.kind === 'zombie' ? '#8cf24d' : (ally ? '#7cc0ff' : '#ff6a5a');
    g.font = 'bold 30px "Microsoft YaHei", Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = 'rgba(0,0,0,0.88)'; g.strokeText(bot.name || '敌人', 128, 24);
    g.fillStyle = col; g.fillText(bot.name || '敌人', 128, 24);
    const pct = Math.max(0, Math.min(1, (bot.hp || 0) / (bot.maxHp || 100)));
    g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(26, 48, 204, 16);
    g.fillStyle = bot.kind === 'terminator' ? '#4d9de8' : bot.kind === 'ultimate' ? '#ff5a3c' : bot.kind === 'hunter' ? '#ffc850' : bot.kind === 'zombie' ? '#7de04d' : (ally ? '#3d9bff' : '#ff3d33');
    g.fillRect(29, 51, 198 * pct, 10);
    g.strokeStyle = 'rgba(255,255,255,0.6)'; g.lineWidth = 2; g.strokeRect(26, 48, 204, 16);
    sp.userData.tex.needsUpdate = true;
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
  // 克隆后的写实军人（已 stylize）→ 程序化骨架 + 阵营标记 + 名称血条 + 枪口焰
  function finishGltfChar(clone, bot) {
    const rigRoot = NS.Models3D.buildSoldierRig ? NS.Models3D.buildSoldierRig(clone) : null;
    if (!rigRoot) {
      clone.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      addTeamMarker(clone, bot.team, bot.kind);
      const mf = makeBotMuzzle(); mf.position.set(-0.55, 1.32, 0); clone.add(mf);
      scene.add(clone);
      return { root: clone, isGltf: true, kind: bot.kind, team: bot.team, muzzle: mf };
    }
    const rig = rigRoot.userData.rig, mt = rigRoot.userData.metrics;
    addTeamMarker(rigRoot, bot.team, bot.kind, mt.height);
    const nameTag = makeNameTag(bot, mt.height);
    rigRoot.add(nameTag);
    const mf = makeBotMuzzle();
    mf.position.set(mt.tip.x - 0.1, mt.tip.y + 0.02, mt.tip.z);
    rig.upper.add(mf);
    scene.add(rigRoot);
    return { root: rigRoot, isGltf: true, rigged: true, rig: rig, metrics: mt, kind: bot.kind, team: bot.team, muzzle: mf, nameTag: nameTag };
  }
  // 生化角色识别：终结者蓝化 + 护盾球；猎手/终极猎手发光双刃
  function addRoleDecor(root, bot) {
    const k = bot.kind;
    if (k === 'terminator') {
      root.traverse(o => {
        if (o.isMesh && o.material && o.material.color) o.material.color.lerp(new T.Color(0x2f74d8), 0.5);
      });
      const sh = new T.Mesh(new T.SphereGeometry(0.98, 16, 12), new T.MeshBasicMaterial({ color: 0x69baff, transparent: true, opacity: 0.15, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      sh.position.y = 1.0; sh.visible = false; root.add(sh); root.userData.shieldMesh = sh;
    } else if (k === 'hunter' || k === 'ultimate') {
      const col = k === 'ultimate' ? 0xff5a3c : 0xffd45a;
      const bladeMat = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.22, metalness: 0.86 });
      const steel = new T.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.24, metalness: 0.9 });
      const grip = new T.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.8, metalness: 0.15 });
      for (const sd of [-1, 1]) {
        const g = new T.Group();
        g.position.set(-0.44, 0.98, sd * 0.16); g.rotation.z = -0.5;
        const blade = new T.Mesh(new T.BoxGeometry(0.036, 0.66, 0.075), bladeMat); blade.position.y = 0.3; g.add(blade);
        // 刀背钢脊 + 血槽 + 护手 + 缠绳握把（对标 CF 猎手双刃的机械砍刀轮廓）
        const spine = new T.Mesh(new T.BoxGeometry(0.018, 0.62, 0.022), steel); spine.position.set(0.026, 0.3, 0); g.add(spine);
        const fuller = new T.Mesh(new T.BoxGeometry(0.01, 0.42, 0.012), grip); fuller.position.set(-0.02, 0.3, 0); g.add(fuller);
        const guard = new T.Mesh(new T.BoxGeometry(0.09, 0.032, 0.16), steel); guard.position.y = -0.02; g.add(guard);
        const handle = new T.Mesh(new T.CylinderGeometry(0.022, 0.024, 0.18, 8), grip); handle.position.y = -0.12; g.add(handle);
        root.add(g);
      }
    }
  }
  function buildParts(bot) {
    const glb = NS.Models3D.soldierGltf;
    if ((bot.kind === 'zombie' || bot.kind === 'terminator') && glb) {
      // 僵尸 / 终结者 = 写实军人 GLB 的"感染化"变体（真人感，非卡通怪物）
      const clone = glb.clone(true);
      if (NS.Models3D.stylizeZombie) NS.Models3D.stylizeZombie(clone, bot.id || 'zombie');
      addRoleDecor(clone, bot);
      return finishGltfChar(clone, bot);
    }
    if (glb) {
      // 士兵 / 猎手：写实军人 GLB + 个体差异化（体型/肤色/护目镜/头盔带/肩甲/背包/臂章）
      const clone = glb.clone(true);
      if (NS.Models3D.stylizeSoldier) NS.Models3D.stylizeSoldier(clone, bot.id || bot.weapon || 'soldier', bot.team, bot.charId || '');
      addRoleDecor(clone, bot);
      return finishGltfChar(clone, bot);
    }
    // GLB 尚未加载完成时的临时几何体兜底
    if (bot.kind === 'zombie' || bot.kind === 'terminator') {
      const p = NS.Models3D.buildZombie();
      addTeamMarker(p.root, bot.team, bot.kind);
      addRoleDecor(p.root, bot);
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
      disposeMaterials(c.model); // 角色重建（感染/换队/GLB 就绪）时释放旧模型私有材质，避免泄漏
      const p = buildParts(bot);
      p.root.userData.kind = bot.kind;
      c = charMap[bot.id] = { model: p.root, parts: p, kind: bot.kind, team: bot.team, lastX: bot.x, lastY: bot.y, phase: 0 };
    }
    return c;
  }

  /* ---------- 特效粒子（对象池复用，避免每次开火/命中新建材质触发 GC 抖动） ---------- */
  const MAX_PARTICLES = 220; // 粒子上限，防止高强度交火掉帧
  function acquireFxSprite(color, opacity) {
    let s = particlePool.pop();
    if (!s) {
      s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    }
    s.material.color.setHex(color);
    s.material.opacity = opacity;
    s.material.rotation = 0;
    s.visible = true;
    s.scale.set(0.3, 0.3, 1);
    return s;
  }
  function releaseFxSprite(s) {
    if (!s) return;
    if (s.parent) s.parent.remove(s);
    if (particlePool.length < 96) particlePool.push(s);
    else if (s.material) s.material.dispose();
  }
  function spawn(type, x, y, z, n) {
    const colors = { spark: 0xffc850, blood: 0xa81a1a, fire: 0xff5410, smoke: 0x4a4a4a };
    for (let i = 0; i < n; i++) {
      if (particles.length >= MAX_PARTICLES) {
        const old = particles.shift();
        releaseFxSprite(old.sprite);
      }
      const s = acquireFxSprite(colors[type] || 0xffffff, type === 'fire' ? 0.68 : 0.9);
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI - Math.PI / 2;
      const sp = 2 + Math.random() * 4;
      s.position.set(x, y, z);
      scene.add(s);
      particles.push({ sprite: s, type, vx: Math.cos(a) * Math.cos(e) * sp, vy: Math.sin(e) * sp + 2, vz: Math.sin(a) * Math.cos(e) * sp, life: 0, max: type === 'smoke' ? 1.2 : type === 'blood' ? 0.5 : type === 'dust' ? 0.55 : 0.4 });
    }
  }
  function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.max) { releaseFxSprite(p.sprite); particles.splice(i, 1); continue; }
      p.vy -= (p.type === 'dust' ? 1.2 : 6) * dt;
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
  // 按武器类别的第一人称基准位姿：把枪身推到镜头前方适合的位置（避免枪托插进相机）
  // scale 缩放 / base 腰射位姿 / aim 开镜位姿 / muzzleZ 枪口到原点的距离（模型局部 z * scale）
  function viewCfg(w) {
    const c = w.cat || 'rifle';
    if (c === 'sniper') return { scale: 0.96, baseX: 0.42, baseY: -0.40, baseZ: -0.9, yaw: 0.40, aimX: 0.04, aimY: -0.17, aimZ: -0.84, muzzleZ: 0.98 };
    if (c === 'pistol') return { scale: 1.08, baseX: 0.31, baseY: -0.27, baseZ: -0.7, yaw: 0.16, aimX: 0.025, aimY: -0.135, aimZ: -0.6, muzzleZ: 0.44 };
    if (c === 'melee') return { scale: 0.98, baseX: 0.38, baseY: -0.34, baseZ: -0.72, yaw: -0.5, aimX: 0.14, aimY: -0.2, aimZ: -0.62, muzzleZ: 0.3 };
    if (c === 'grenade') return { scale: 0.95, baseX: 0.36, baseY: -0.38, baseZ: -0.78, yaw: 0.4, aimX: 0.14, aimY: -0.2, aimZ: -0.66, muzzleZ: 0.3 };
    if (c === 'smg') return { scale: 0.92, baseX: 0.46, baseY: -0.42, baseZ: -0.94, yaw: 0.42, aimX: 0.045, aimY: -0.16, aimZ: -0.84, muzzleZ: 0.62 };
    if (c === 'mg') return { scale: 0.86, baseX: 0.5, baseY: -0.44, baseZ: -1.0, yaw: 0.42, aimX: 0.05, aimY: -0.17, aimZ: -0.88, muzzleZ: 0.68 };
    if (c === 'shotgun') return { scale: 0.88, baseX: 0.46, baseY: -0.42, baseZ: -0.98, yaw: 0.42, aimX: 0.045, aimY: -0.165, aimZ: -0.86, muzzleZ: 0.64 };
    return { scale: 0.9, baseX: 0.5, baseY: -0.44, baseZ: -0.98, yaw: 0.45, aimX: 0.045, aimY: -0.16, aimZ: -0.92, muzzleZ: 0.66 };
  }

  function updateViewmodel(G) {
    const P = G.player;
    if (P.dead) {
      if (viewmodel) viewmodel.visible = false;
      if (viewArms) viewArms.visible = false;
      if (magMesh) magMesh.visible = false;
      if (barrelGlow) barrelGlow.visible = false;
      if (muzzleGlow) muzzleGlow.visible = false;
      if (muzzleFlame) muzzleFlame.visible = false;
      if (muzzleStar) muzzleStar.visible = false;
      if (muzzleLight) muzzleLight.intensity = 0;
      if (slashFx) slashFx.visible = false;
      if (slashFxHeavy) slashFxHeavy.visible = false;
      return;
    }
    if (R.hideViewmodel) {
      if (viewmodel) viewmodel.visible = false;
      if (viewArms) viewArms.visible = false;
      if (magMesh) magMesh.visible = false;
      if (barrelGlow) barrelGlow.visible = false;
      if (muzzleGlow) muzzleGlow.visible = false;
      if (muzzleFlame) muzzleFlame.visible = false;
      if (muzzleStar) muzzleStar.visible = false;
      if (muzzleLight) muzzleLight.intensity = 0;
      if (slashFx) slashFx.visible = false;
      if (slashFxHeavy) slashFxHeavy.visible = false;
      return;
    }
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    // 生化幽灵玩家：第一人称切换为变异利爪（不与人类佣兵共用军刀视图模型）
    const ghostView = !!(P.kind === 'zombie' || P.kind === 'terminator');
    // 投掷动作前 0.30s：手里举着即将出手的投掷物（0.18~0.30s 甩臂），出手后再切回后续武器
    const throwEl = P.throwT > 0 ? ((P.throwDur || 0.55) - P.throwT) : 99;
    const throwHold = !ghostView && P.throwT > 0 && P.throwW && NS.weapons[P.throwW] && throwEl < 0.30;
    const viewW = ghostView ? GHOST_CLAW_W : (throwHold ? NS.weapons[P.throwW] : w);
    const viewKey = ghostView ? '#claw' : (throwHold ? '#throw_' + P.throwW : P.weapon);
    if (!viewmodel || viewmodelWpn !== viewKey) {
      if (viewmodel) { camera.remove(viewmodel); disposeMerged(viewmodel); disposeMaterials(viewmodel); }
      if (viewArms) { camera.remove(viewArms); disposeMerged(viewArms); }
      const VC0 = viewCfg(viewW);
      viewmodel = NS.Models3D.buildGun(viewW);
      viewmodel.scale.setScalar(VC0.scale);
      viewmodel.rotation.y = Math.PI + VC0.yaw; // 枪口朝前（-Z），并向准星方向内收（FPS 三分之二侧面视角）
      viewmodel.rotation.z = -0.05;
      viewmodel.position.set(VC0.baseX, VC0.baseY, VC0.baseZ);
      camera.add(viewmodel);
      viewArms = (!ghostView && NS.Models3D.buildArmsView) ? NS.Models3D.buildArmsView(viewW) : null;
      if (viewArms) { viewArms.scale.setScalar(VC0.scale); viewArms.rotation.y = VC0.yaw; viewArms.position.set(VC0.baseX, VC0.baseY, VC0.baseZ); camera.add(viewArms); }
      // 枪械挂饰（装饰页佩戴的挂饰直接挂在枪身护木侧，随枪模一起摆动；投掷物不挂）
      const charmDef = (!ghostView && !throwHold && NS.Eco && NS.Eco.deco) ? NS.Eco.deco('charm') : null;
      if (charmDef && NS.Models3D.buildGunCharm) {
        const cg = NS.Models3D.buildGunCharm(charmDef);
        cg.scale.setScalar(0.95);
        cg.position.set(0.062, -0.1, 0.22); // 挂在护木下方外侧，缩小并下移避免遮挡手臂
        viewmodel.add(cg);
      }
      // 枪模外观：提亮枪身基色与金属反射 + 合批（数十个零件合并为十几个材质批次）
      boostViewmodel(viewmodel);
      boostViewArms(viewArms);
      if (viewmodel.userData.core) viewmodel.userData.core.userData.keep = true; // 能量核心需保留独立节点做脉动动画
      mergeStatic(viewmodel, { keep: o => !!(o.userData && o.userData.core) });
      if (viewArms) mergeStatic(viewArms);
      viewmodelWpn = viewKey;
    }
    viewmodel.visible = true;
    if (viewArms) viewArms.visible = true;

    // 移动晃动 + 后坐力 + 换弹动画
    const moving = !!NS._moving;
    bobT += moving ? 0.14 : 0.02;
    const bobX = moving ? Math.sin(bobT) * 0.015 : 0;
    const bobY = moving ? Math.abs(Math.cos(bobT)) * 0.012 : 0;
    recoil = (P.flash > 0 && w.cat !== 'melee' && w.cat !== 'grenade') ? 1 : Math.max(0, recoil - 0.12);
    reloadAnim = P.reloading ? Math.min(1, reloadAnim + 0.08) : Math.max(0, reloadAnim - 0.1);
    const inspectAnim = P.inspectT > 0 ? Math.sin((1.2 - P.inspectT) / 1.2 * Math.PI) : 0;
    // 开镜：枪身向画面中心收拢（CF 式机瞄/红点），狙击枪收得更靠中
    adsAnim += ((P.aiming ? 1 : 0) - adsAnim) * Math.min(1, 0.24);
    const a = adsAnim;
    const VC = viewCfg(viewW);
    // 狙击开镜到一定程度：隐藏枪模与手臂，交给 HUD 狙击镜遮罩
    const scopedOut = (w.cat === 'sniper' && a > 0.6);
    viewmodel.visible = !scopedOut;
    if (viewArms) viewArms.visible = !scopedOut;
    if (scopedOut) {
      if (muzzleGlow) muzzleGlow.visible = false;
      if (muzzleFlame) muzzleFlame.visible = false;
      if (muzzleStar) muzzleStar.visible = false;
      if (muzzleLight) muzzleLight.intensity = 0;
      if (magMesh) magMesh.visible = false;
      if (barrelGlow) barrelGlow.visible = false;
      if (slashFx) slashFx.visible = false;
      if (slashFxHeavy) slashFxHeavy.visible = false;
      return;
    }
    // 切枪：新枪从屏幕下方抬起（投掷/挥击动作期间不叠加切枪下落）
    const swT = (P.switchCd > 0 && !(P.throwT > 0)) ? Math.min(1, P.switchCd / 0.3) : 0;
    const switchDrop = swT * 0.34;

    /* ---- 第一人称挥击 / 投掷动作：武器与手臂同帧驱动（避免“只有影子/整把枪像贴纸”） ---- */
    let ax = 0, ay = 0, az = 0, arx = 0, ary = 0, arz = 0;   // 武器附加位移 / 旋转
    let hx = 0, hy = 0, hz = 0, hrx = 0, hry = 0, hrz = 0;   // 手臂额外滞后摆动（手腕/小臂独立甩动）
    let fxOn = false, fxHeavy = false, fxK = 0, fxSweep = 0;
    const sm = t => t * t * (3 - 2 * t);
    if (viewW.cat === 'melee' && P.swingT > 0 && P.swingDur > 0) {
      const p = Math.max(0, Math.min(1, 1 - P.swingT / P.swingDur)); // 0→1 动作进度
      if (P.swingHeavy) {
        // 重击：0~0.24 后拉上举蓄力 → 0.24~0.38 抡臂下劈（0.26s 命中）→ 0.38~0.62 随势下压 → 收招
        const wu = p < 0.24 ? sm(p / 0.24) : (p < 0.30 ? 1 : (p < 0.42 ? 1 - sm((p - 0.30) / 0.12) : 0));
        const kb = p < 0.24 ? 0 : (p < 0.38 ? sm((p - 0.24) / 0.14) : (p < 0.62 ? 1 : 1 - sm((p - 0.62) / 0.38)));
        const qs = p >= 0.24 && p < 0.38 ? (p - 0.24) / 0.14 : (p < 0.24 ? 0 : 1);
        arx = 0.62 * wu - 1.05 * kb; ary = -0.50 * wu + 0.95 * kb; arz = -0.95 * wu + 2.05 * kb;
        ax = 0.18 * wu - 0.44 * kb; ay = 0.17 * wu - 0.32 * kb; az = 0.16 * wu - 0.46 * kb;
        hx = 0.05 * wu - 0.10 * kb; hy = 0.10 * wu - 0.08 * kb; hz = 0.06 * wu - 0.05 * kb;
        hrx = 0.28 * wu - 0.55 * kb; hry = -0.25 * wu + 0.42 * kb; hrz = -0.45 * wu + 0.85 * kb;
        if (p >= 0.24 && p < 0.62) { fxOn = true; fxHeavy = true; fxK = kb; fxSweep = qs; }
      } else {
        // 轻击：0~0.18 起刀反引 → 0.18~0.44 快速斜斩 → 0.44~1 收刀回位
        const wu = p < 0.18 ? sm(p / 0.18) : (p < 0.46 ? 1 - sm((p - 0.18) / 0.28) : 0);
        const k = p < 0.18 ? 0 : (p < 0.44 ? sm((p - 0.18) / 0.26) : 1 - sm((p - 0.44) / 0.56));
        arx = 0.24 * wu - 0.44 * k; ary = -0.34 * wu + 0.62 * k; arz = -0.62 * wu + 1.50 * k;
        ax = 0.10 * wu - 0.36 * k; ay = 0.08 * wu - 0.11 * k; az = 0.09 * wu - 0.30 * k;
        hx = 0.03 * wu - 0.09 * k; hy = 0.05 * wu - 0.06 * k; hz = 0.04 * wu - 0.02 * k;
        hrx = 0.14 * wu - 0.30 * k; hry = -0.18 * wu + 0.40 * k; hrz = -0.30 * wu + 0.70 * k;
        if (p >= 0.18 && p < 0.70) { fxOn = true; fxHeavy = false; fxK = k; fxSweep = Math.max(0, Math.min(1, (p - 0.18) / 0.26)); }
      }
    } else if (!ghostView && P.throwT > 0 && P.throwDur > 0) {
      // 投掷：0~0.18 右手举弹后引 → 0.18~0.30 甩臂出手（0.30s 脱手）→ 0.30~0.55 收势回位
      const e = P.throwDur - P.throwT;
      const a1 = e < 0.18 ? sm(e / 0.18) : (e < 0.30 ? 1 : 1 - sm((e - 0.30) / 0.12));
      const b1 = e < 0.18 ? 0 : (e < 0.30 ? sm((e - 0.18) / 0.12) : 1 - sm((e - 0.30) / 0.25));
      arx = 0.70 * a1 - 0.95 * b1; ary = -0.42 * a1 + 0.40 * b1; arz = -0.35 * a1 + 0.30 * b1;
      ax = 0.14 * a1 - 0.30 * b1; ay = 0.20 * a1 - 0.06 * b1; az = 0.22 * a1 - 0.40 * b1;
      hx = 0.05 * a1 - 0.08 * b1; hy = 0.12 * a1 - 0.04 * b1; hz = 0.06 * a1 - 0.10 * b1;
      hrx = 0.35 * a1 - 0.75 * b1; hry = -0.25 * a1 + 0.35 * b1; hrz = -0.30 * a1 + 0.45 * b1;
    }
    const swM = 1 - a * 0.72;
    const gx = VC.baseX + (VC.aimX - VC.baseX) * a + bobX * (1 - a * 0.75) + swayX * swM + ax;
    const gy = VC.baseY + (VC.aimY - VC.baseY) * a + bobY * (1 - a * 0.75) + swayY * swM - reloadAnim * 0.2 + recoil * 0.03 - inspectAnim * 0.2 - switchDrop + ay;
    const gz = VC.baseZ + (VC.aimZ - VC.baseZ) * a + recoil * 0.11 + az;
    viewmodel.position.set(gx, gy, gz);
    viewmodel.rotation.x = recoil * 0.11 - reloadAnim * 0.5 - inspectAnim * 0.4 - switchDrop * 0.9 - swayY * 1.5 + arx;
    viewmodel.rotation.y = Math.PI + VC.yaw * (1 - a) + swayX * 1.8 + ary;
    viewmodel.rotation.z = -0.05 * (1 - a) + recoil * 0.04 + inspectAnim * 0.7 + reloadAnim * 0.25 + swayX * 1.1 + arz;
    // 手臂跟随枪模 + 独立摆臂滞后（挥刀/甩雷时手腕小臂额外甩出一截）
    if (viewArms) {
      viewArms.position.set(gx + hx, gy + hy, gz + hz);
      viewArms.rotation.x = viewmodel.rotation.x + hrx;
      viewArms.rotation.y = (viewmodel.rotation.y - Math.PI) + hry;
      viewArms.rotation.z = viewmodel.rotation.z + hrz;
    }
    // 刀光拖尾：随挥击扫过画面，重击橙红加宽
    if (slashFx && slashFxHeavy) {
      const fx = fxOn && fxK > 0.02;
      slashFx.visible = fx && !fxHeavy;
      slashFxHeavy.visible = fx && fxHeavy;
      if (fx) {
        const m = fxHeavy ? slashFxHeavy : slashFx;
        const sc = (fxHeavy ? 1.32 : 0.92) * (0.80 + 0.30 * fxK);
        m.position.set(0.03, -0.06, -0.66);
        m.scale.set(sc, sc, 1);
        m.rotation.z = (fxHeavy ? 1.15 : 0.95) - fxSweep * (fxHeavy ? 2.35 : 2.0);
        m.material.opacity = Math.min(0.95, fxK * (fxHeavy ? 0.92 : 0.8));
      }
    }
    // 换弹：弹匣下落再插回（步枪/冲锋枪/手枪/机枪）
    if (magMesh) {
      const magGun = w.cat !== 'melee' && w.cat !== 'shotgun' && w.cat !== 'sniper';
      if (magGun && reloadAnim > 0.2 && reloadAnim < 0.96) {
        const ph = (reloadAnim - 0.2) / 0.76;
        const drop = Math.sin(Math.min(1, ph * 1.15) * Math.PI);
        magMesh.visible = true;
        magMesh.position.set(gx - 0.005, gy - 0.11 - drop * 0.42, gz + 0.03);
        magMesh.rotation.set(drop * 0.85, 0, drop * 0.55);
      } else magMesh.visible = false;
    }
    // 机枪枪管灼热：持续连射后枪管泛红发光，停火后冷却
    if (barrelGlow) {
      if (w.cat === 'mg') {
        barrelHeat = Math.min(1, barrelHeat + (P.flash > 0 ? 0.035 : -0.012));
        if (barrelHeat > 0.3) {
          barrelGlow.visible = true;
          barrelGlow.position.set(gx - 0.02, gy + 0.075, gz - VC.muzzleZ * 0.55);
          const hs = 0.3 + barrelHeat * 0.28;
          barrelGlow.scale.set(hs, hs, 1);
          barrelGlow.material.opacity = (barrelHeat - 0.3) * 0.85;
        } else barrelGlow.visible = false;
      } else { barrelHeat = 0; barrelGlow.visible = false; }
    }
    // 英雄级能量核心：开火瞬间脉动放大
    if (viewmodel.userData.core) {
      const c = viewmodel.userData.core;
      const pulse = 1 + recoil * 0.9;
      c.scale.setScalar(pulse);
      c.material.opacity = 0.7 + recoil * 0.3;
    }

    // 枪口火光 + 光源（多层：白色核心 + 橙红外焰 + 星芒；近战刀击不冒枪焰）
    if (P.flash > 0 && viewW.cat !== 'melee') {
      const f = Math.min(1, P.flash / 0.06); // 闪光衰减
      const mx = gx - 0.01, my = gy + 0.085, mz = gz - VC.muzzleZ;
      muzzleGlow.position.set(mx, my, mz);
      muzzleGlow.visible = true;
      muzzleGlow.material.opacity = (0.32 + Math.random() * 0.3) * f;
      const s = (0.3 + Math.random() * 0.26) * f + 0.12;
      muzzleGlow.scale.set(s, s, 1);
      muzzleFlame.position.set(mx, my, mz - 0.07);
      muzzleFlame.visible = true;
      muzzleFlame.material.opacity = (0.4 + Math.random() * 0.28) * f;
      const s2 = (0.56 + Math.random() * 0.42) * f;
      muzzleFlame.scale.set(s2 * 1.6, s2, 1);
      // 星芒焰：白热核心 + 放射芒刺，每发随机旋转 / 缩放，近距离覆盖枪口轮廓
      if (muzzleStar) {
        muzzleStar.position.set(mx, my + 0.005, mz - 0.05);
        muzzleStar.visible = true;
        muzzleStar.material.opacity = Math.min(1, 0.6 + Math.random() * 0.3) * Math.max(0.35, f);
        muzzleStar.material.rotation = Math.random() * Math.PI * 2;
        const s3 = (0.42 + Math.random() * 0.38) * f + 0.1;
        muzzleStar.scale.set(s3 * 1.35, s3, 1);
      }
      muzzleLight.position.set(mx, my, mz + 0.05);
      muzzleLight.intensity = 2.6 * f;
      // 枪口硝烟：每发子弹随机冒出 1~2 团灰白烟，向上升腾消散
      if (Math.random() < 0.5 && particles.length < MAX_PARTICLES - 8) {
        camera.updateMatrixWorld();
        const wm = new T.Vector3(mx, my, mz - 0.05).applyMatrix4(camera.matrixWorld);
        const sp = acquireFxSprite(0x9a9a9a, 0.38);
        sp.position.copy(wm); sp.scale.set(0.14, 0.14, 1);
        scene.add(sp);
        particles.push({ sprite: sp, type: 'smoke', vx: (Math.random() - 0.5) * 0.45, vy: 0.8 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.45, life: 0, max: 0.65 });
      }
    } else {
      muzzleGlow.visible = false;
      muzzleFlame.visible = false;
      if (muzzleStar) muzzleStar.visible = false;
      muzzleLight.intensity = 0;
    }
  }

  let camAng = 0;
  /* ---------- 主渲染帧 ---------- */
  R.frame = function (G, dt) {
    if (!renderer || !worldGroup) return;
    dt = Math.min(0.05, Math.max(0, dt || 0.016)); // 限制单帧步长，防止切后台回来特效跳变
    // 渲染统计按帧累计（含后处理各 pass）：关闭自动清零，帧首手动 reset
    if (renderer.info) renderer.info.reset();
    const P = G.player;
    // 阵亡观战（爆破回合制）：镜头切到存活队友的第一人称视角
    const SP = (P.dead && G.spectate && !G.spectate.dead) ? G.spectate : null;
    const VP = SP || P;
    camAng = VP.ang;

    // 地下通道暗适应：玩家踏入 tile 4 时压暗天光、收紧雾距
    {
      const rowT = G.map[Math.floor(VP.y)];
      const tunNow = !!(rowT && rowT[Math.floor(VP.x)] === 4);
      if (tunNow !== _inTunnel) {
        _inTunnel = tunNow;
        const a = curAtm || R.ATMOS[G.mapId] || R.ATMOS.dust;
        if (tunNow) {
          if (sunLight) sunLight.intensity = a.sunI * 0.10;
          if (hemiLight) hemiLight.intensity = a.hemiI * 0.42;
          if (fillLight) fillLight.intensity = a.fillI * 0.5;
          if (scene.fog) { scene.fog.color.setHex(0x12181d); scene.fog.near = 3; scene.fog.far = 26; }
          if (renderer) renderer.toneMappingExposure = a.exposure * 0.96;
        } else {
          applyAtmosphere(G.mapId);
          if (scene.fog) { scene.fog.color.setHex(curFogHex); scene.fog.near = a.fogNear; scene.fog.far = a.fogFar; }
        }
      }
    }

    // 相机（第一人称）：蹲伏平滑过渡 + 跳跃 + 落地缓冲 + 受击/爆炸震屏
    const w0 = NS.weapons[VP.weapon] || NS.weapons.m4a1;
    const jump = SP ? 0 : (P.onGround ? 0 : Math.sin(Math.max(0, (0.4 - (P.jumpT || 0))) / 0.8 * Math.PI) * 0.85);
    const crouchH = SP ? 0 : ((P.crouchH !== undefined) ? P.crouchH : (P.crouch ? 1 : 0));
    const landDip = SP ? 0 : (P.landT ? Math.sin(Math.min(1, P.landT / 0.22) * Math.PI) * 0.15 : 0);
    const eyeH = EYE - 0.56 * crouchH - landDip;
    const px = wx(VP.x), pz = wz(VP.y);
    let py = eyeH + jump;
    const shk = SP ? 0 : ((P.hurt > 0 ? (P.hurt / 0.16) * 0.055 : 0) + (G.shake || 0) * 0.09);
    const shX = shk ? (Math.random() - 0.5) * shk : 0, shY = shk ? (Math.random() - 0.5) * shk : 0, shZ = shk ? (Math.random() - 0.5) * shk : 0;
    camera.position.set(px + shX * 0.7, py + shY, pz + shZ * 0.7);
    // 后坐力视觉上抬（镜头向上抖动）+ 横向抖动
    const recoilPitch = SP ? 0 : (P.recoilPitch || 0) * 0.5;   // 换算到度数
    const recoilYaw = SP ? 0 : (P.recoilYaw || 0);
    const pitchRad = ((SP ? 0 : (P.pitch || 0)) + recoilPitch) * Math.PI / 180;
    const Rr = 20;
    const angWithRecoil = VP.ang + recoilYaw * 0.01;
    camera.lookAt(px + Math.cos(angWithRecoil) * Rr + shX * 1.3, py + Math.tan(pitchRad) * Rr + shY * 1.3, pz + Math.sin(angWithRecoil) * Rr + shZ * 1.3);
    // 枪模转向滞后（sway）：镜头转动时枪身稍慢半拍，增加重量感
    {
      const dA = NS.angNorm(VP.ang - prevAng), dP = ((SP ? 0 : (P.pitch || 0)) - prevPitch) / 57.3;
      prevAng = VP.ang; prevPitch = SP ? 0 : (P.pitch || 0);
      const tx = Math.max(-0.055, Math.min(0.055, dA * 1.4)), ty = Math.max(-0.045, Math.min(0.045, dP * 1.0));
      swayX += (tx - swayX) * 0.22;
      swayY += (ty - swayY) * 0.22;
    }
    // 开镜 FOV（文档 2.3.3：默认75，步枪开镜50，狙击25，冲锋枪55）
    let fov = (VP.fov && VP.fov !== 66) ? VP.fov : 75;
    if (!SP && P.aiming) {
      if (w0.cat === 'sniper') fov = (P.zoomLvl >= 2) ? 17 : 38; // 狙击镜两级：×2 / ×4
      else if (w0.cat === 'rifle' || w0.cat === 'mg') fov = 50;
      else fov = 55;
    }
    // 跑步时 FOV 微扩（文档 2.3.3：77度）
    if (NS._moving && !SP && !P.aiming) fov += 2;
    camera.fov = fov;
    camera.updateProjectionMatrix();

    // 角色同步 + 动画
    for (const bot of G.bots) {
      if (bot._bloodT > 0) bot._bloodT -= dt;
      const c = charFor(bot);
      const m = c.model, parts = c.parts;
      if (SP && bot === SP) { m.visible = false; if (parts && parts.muzzle) parts.muzzle.visible = false; continue; }
      const bwx = wx(bot.x), bwz = wz(bot.y);
      m.position.set(bwx, 0, bwz);

      if (bot.dead) {
        // 倒地动画
        if (bot.deathAnim > 0) {
          m.visible = true;
          const t = Math.min(1, 1 - bot.deathAnim / 0.6);
          const ee = t * t * (3 - 2 * t);
          m.rotation.x = -Math.PI / 2 * ee;
          m.rotation.z = 0.25 * ee * (bot.id.charCodeAt(bot.id.length - 1) % 2 ? 1 : -1);
          m.position.y = 0.14 * ee;
          if (parts.muzzle) parts.muzzle.visible = false;
          if (parts.nameTag) parts.nameTag.visible = false;
        } else {
          m.visible = false;
        }
        continue;
      }
      m.visible = true;
      const isZ = bot.kind === 'zombie' || bot.kind === 'terminator';
      if (m.userData.shieldMesh) m.userData.shieldMesh.visible = bot.shieldT > 0;
      // 移动速度（单位/秒）→ 驱动步态
      const spd = Math.hypot(bot.x - c.lastX, bot.y - c.lastY) / Math.max(0.001, dt);
      const moving = spd > 0.3;
      const moved = spd * dt;
      if (parts.rigged) {
        // 写实军人程序化骨架（枪口/正面朝 -X → 旋转 Math.PI - ang 才与 bot.ang 同向）
        const rig = parts.rig, mt = parts.metrics;
        m.rotation.set(0, Math.PI - bot.ang, 0);
        m.position.y = 0; m.position.x = bwx; m.position.z = bwz;
        // 蹲伏 / 跳跃 / 落地缓冲
        c.crouchAmt = (c.crouchAmt || 0) + ((bot.crouch ? 1 : 0) - (c.crouchAmt || 0)) * Math.min(1, dt * 11);
        const cr = c.crouchAmt;
        const jt = bot.jumpT > 0 ? Math.max(0, bot.jumpT) : 0;
        const jumpY = jt > 0 ? Math.sin((0.42 - jt) / 0.42 * Math.PI) * 0.62 : 0;
        // 步态相位：移动越快步频越快
        if (moving) c.phase += dt * (isZ ? 6.5 : 4.2 + Math.min(7.5, spd * 2.0));
        const ampT = moving ? (isZ ? 0.42 : (cr > 0.5 ? 0.32 : 0.62)) : 0;
        c.legAmp = (c.legAmp || 0) + (ampT - (c.legAmp || 0)) * Math.min(1, dt * 11);
        const k = c.legAmp / 0.62;
        const sp = Math.sin(c.phase);
        // 腿：绕 Z 轴前后摆动（负角向前踢）
        rig.legL.rotation.set(0, 0, -sp * c.legAmp + cr * 0.52 - (jt > 0 ? 0.35 : 0));
        rig.legR.rotation.set(0, 0, sp * c.legAmp - cr * 0.42 - (jt > 0 ? 0.2 : 0));
        // 上身：前倾 + 行进扭转 + 开火后坐 + 受击侧闪 + 蹲伏压低
        const kick = bot.flash > 0 ? 0.075 : 0;
        const hitWob = bot.hurt > 0 ? Math.sin(performance.now() * 0.035) * 0.14 : 0;
        const leanBase = (isZ ? 0.4 : 0.085) + (moving ? 0.05 + Math.abs(sp) * 0.03 : 0) + cr * 0.26 - kick + hitWob * 0.6;
        rig.upper.rotation.set(0, Math.sin(c.phase) * 0.16 * k + (isZ ? Math.sin(performance.now() * 0.006 + c.phase) * 0.14 : 0) + hitWob, leanBase);
        rig.upper.position.y = mt.hipY + Math.abs(sp) * 0.032 * k - cr * 0.05;
        // 头部：保持目视前方 + 待机轻微张望
        rig.head.rotation.set(0, isZ ? Math.sin(performance.now() * 0.004 + c.phase) * 0.35 : Math.sin(performance.now() * 0.0011 + c.phase * 0.7) * (moving ? 0.06 : 0.2), -(cr * 0.2) - (isZ ? 0.18 : 0) - hitWob * 0.5);
        // 整体：蹲伏下沉 + 跳跃升空
        m.position.y = -cr * 0.33 + jumpY;
      } else if (parts.isGltf) {
        m.rotation.y = Math.PI - bot.ang;
        if (moved > 0.0005) {
          c.phase += dt * (isZ ? 11 : 9);
          m.position.y = Math.abs(Math.sin(c.phase)) * 0.06;
          c.sway = Math.sin(c.phase) * (isZ ? 0.07 : 0.045);
          c.lean = isZ ? 0.45 : 0.09;
        } else {
          m.position.y *= 0.82;
          c.sway = (c.sway || 0) * 0.85;
          c.lean = (c.lean || 0) * 0.88 + (isZ ? 0.054 : 0.01);
        }
        const kick = bot.flash > 0 ? 0.06 : 0;
        const flinch = bot.hurt > 0 ? (Math.random() - 0.5) * 0.22 : 0;
        m.rotation.x = (c.lean || 0) - kick;
        m.rotation.z = (c.sway || 0) + flinch;
        m.position.y += bot.hurt > 0 ? -0.03 : 0;
      } else {
        m.rotation.y = -Math.PI / 2 + bot.ang;
        if (moved > 0.0005) {
          c.phase += dt * (isZ ? 10 : 8);
          parts.legL.rotation.x = Math.sin(c.phase) * 0.55;
          parts.legR.rotation.x = -Math.sin(c.phase) * 0.55;
          if (!isZ) { parts.armL.rotation.x = -1.0 + Math.sin(c.phase) * 0.25; parts.armR.rotation.x = -1.0 - Math.sin(c.phase) * 0.25; }
        } else {
          parts.legL.rotation.x *= 0.85; parts.legR.rotation.x *= 0.85;
          if (!isZ) { parts.armL.rotation.x = -1.0; parts.armR.rotation.x = -1.0; }
        }
        // 僵尸攻击挥臂
        if (isZ && bot.flash > 0) {
          parts.armL.rotation.x = -1.5 + Math.sin(performance.now() * 0.05) * 0.3;
          parts.armR.rotation.x = -1.5 - Math.sin(performance.now() * 0.05) * 0.3;
        }
      }
      // 枪口闪光（bot 开火）
      if (parts.muzzle) {
        if (bot.flash > 0 && bot.kind === 'soldier') {
          parts.muzzle.visible = true;
          const ms = 0.95 + Math.random() * 0.7;
          parts.muzzle.scale.set(ms, ms, 1);
          parts.muzzle.material.opacity = 0.85 + Math.random() * 0.15;
        } else parts.muzzle.visible = false;
      }
      if (parts.nameTag) { parts.nameTag.visible = true; drawNameTag(parts.nameTag, bot); }
      if (bot.flash > 0 && bot.kind === 'soldier' && parts.gun) {
        parts.gun.visible = true;
      }
      c.lastX = bot.x; c.lastY = bot.y;

      // 受击/开火特效
      if (bot.flash > 0) { spawn('spark', bwx, 1.1, bwz, 1); bot._sparkCd = 0.04; }
      if (bot.hurt > 0 && !bot._bloodT) { spawn('blood', bwx, 1.2, bwz, 2); bot._bloodT = 0.8; }
    }

    // C4 炸弹道具（已安放时显示：黑色装置 + 键盘 + 闪烁红灯 + 天线）
    if (G.bombPlanted) {
      if (!bombProp) {
        bombProp = new T.Group();
        const bodyM = new T.MeshStandardMaterial({ color: 0x1d2124, roughness: 0.62, metalness: 0.35 });
        const tanM = new T.MeshStandardMaterial({ color: 0x6b5a3a, roughness: 0.85, metalness: 0.05 });
        const body = new T.Mesh(new T.BoxGeometry(0.42, 0.1, 0.3), bodyM); body.position.y = 0.05; body.castShadow = true; bombProp.add(body);
        const pack = new T.Mesh(new T.BoxGeometry(0.3, 0.11, 0.22), tanM); pack.position.set(0, 0.1, 0); bombProp.add(pack);
        const pad = new T.Mesh(new T.BoxGeometry(0.16, 0.03, 0.12), new T.MeshStandardMaterial({ color: 0x3b4b3a, roughness: 0.5, metalness: 0.3 }));
        pad.position.set(0.08, 0.18, 0.03); pad.rotation.x = 0.35; bombProp.add(pad);
        const ant = new T.Mesh(new T.CylinderGeometry(0.008, 0.008, 0.34, 6), new T.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.7 }));
        ant.position.set(-0.16, 0.28, -0.1); bombProp.add(ant);
        bombLed = new T.Mesh(new T.SphereGeometry(0.035, 10, 10), new T.MeshBasicMaterial({ color: 0xff2a1a }));
        bombLed.position.set(0.08, 0.2, 0.02); bombProp.add(bombLed);
        scene.add(bombProp);
      }
      bombProp.visible = true;
      bombProp.position.set(wx(G.bombX), 0.03, wz(G.bombY));
      const blink = (Math.sin(performance.now() * (G.bombTimer < 10 ? 0.03 : 0.012)) > 0) ? 1 : 0.15;
      if (bombLed) bombLed.material.color.setRGB(1.0 * blink, 0.16 * blink, 0.1 * blink);
    } else if (bombProp) {
      bombProp.visible = false;
    }

    // 战场补给掉落箱（弹药/医疗/护甲：彩色箱 + 光柱，缓慢旋转，快消失时闪烁）
    for (const pk of G.pickups || []) {
      if (!pk._mesh) {
        const g = new T.Group();
        const col = pk.type === 'ammo' ? 0xe0a030 : pk.type === 'med' ? 0x3fbf5a : pk.type === 'hunter' ? 0x59b8ff : pk.type === 'ultimate' ? 0xff5a3c : 0x4a9fe0;
        const box = new T.Mesh(new T.BoxGeometry(0.44, 0.28, 0.32), new T.MeshStandardMaterial({ color: col, roughness: 0.48, metalness: 0.3, emissive: new T.Color(col), emissiveIntensity: 0.4 }));
        box.castShadow = true; g.add(box);
        const band = new T.Mesh(new T.BoxGeometry(0.46, 0.07, 0.34), new T.MeshStandardMaterial({ color: 0x1a1d22, roughness: 0.6, metalness: 0.3 }));
        g.add(band);
        const lid = new T.Mesh(new T.BoxGeometry(0.34, 0.04, 0.24), new T.MeshStandardMaterial({ color: 0xf2f2ea, roughness: 0.5 }));
        lid.position.y = 0.165; g.add(lid);
        const beacon = makeSprite(col, 0.6); beacon.position.y = 0.62; beacon.scale.set(1.0, 1.0, 1); g.add(beacon);
        g.userData.isPickup = true;
        scene.add(g); pk._mesh = g;
      }
      pk._mesh.position.set(wx(pk.x), 0.26 + Math.sin(performance.now() / 300 + pk.bob) * 0.06, wz(pk.y));
      pk._mesh.rotation.y = performance.now() / 750 + pk.bob;
      pk._mesh.visible = pk.ttl > 4 || Math.sin(performance.now() / 110) > 0;
    }

    // 投射物（手雷）视觉：按类型着色 + 拖尾光晕 + 弹跳
    const prCols = { he: 0x4a6a3a, fire: 0xff5a20, flash: 0xeaf0ff, smoke: 0x9aa2ac };
    for (const pr of G.projectiles || []) {
      if (!pr._mesh) {
        const kind = pr.kind || 'he';
        const mat = kind === 'he' ? new T.MeshStandardMaterial({ color: 0x3a4a3a, roughness: 0.5, metalness: 0.45 }) : new T.MeshBasicMaterial({ color: prCols[kind] || 0x3a4a3a });
        pr._mesh = new T.Mesh(new T.SphereGeometry(kind === 'he' ? 0.13 : 0.15, 10, 10), mat);
        const halo = makeSprite(prCols[kind] || 0xffb050, 0.75); halo.scale.set(0.75, 0.75, 1); pr._mesh.add(halo);
        pr._mesh.userData.isProjectile = true;
        scene.add(pr._mesh);
      }
      const bounce = 0.95 + Math.abs(Math.sin(performance.now() / 85 + (pr.x + pr.y))) * 0.22;
      pr._mesh.position.set(wx(pr.x), bounce, wz(pr.y));
      pr._mesh.rotation.x += dt * 9; pr._mesh.rotation.z += dt * 6;
    }

    // 烟雾弹：浓密烟团（多团软粒子，逐渐膨胀并消散）
    for (const sm of G.smokes || []) {
      if (!sm._mesh) {
        const grp = new T.Group();
        sm._puffs = [];
        for (let i = 0; i < 20; i++) {
          const mt = new T.SpriteMaterial({ map: softTex, color: 0x8a919b, transparent: true, opacity: 0, depthWrite: false });
          const sp2 = new T.Sprite(mt);
          const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * sm.r * 0.78;
          sp2.position.set(Math.cos(a) * rr, 0.45 + Math.random() * 2.0, Math.sin(a) * rr);
          const sc = 1.7 + Math.random() * 1.8;
          sp2.scale.set(sc, sc, 1);
          grp.add(sp2); sm._puffs.push({ sp: sp2, ph: Math.random() * 6.28, baseY: sp2.position.y, sc: sc });
        }
        grp.userData.isSmoke = true;
        scene.add(grp);
        sm._mesh = grp;
      }
      const appear = Math.min(1, (sm.max - sm.ttl) / 0.5);
      const fade = Math.min(1, sm.ttl / 2.4);
      const tt = performance.now() / 1000;
      sm._mesh.position.set(wx(sm.x), 0, wz(sm.y));
      for (const pf of sm._puffs) {
        pf.sp.material.opacity = 0.58 * appear * fade;
        const kk = 0.7 + 0.3 * appear + 0.045 * Math.sin(tt * 1.3 + pf.ph);
        pf.sp.scale.set(pf.sc * kk, pf.sc * kk, 1);
        pf.sp.position.y = pf.baseY + Math.sin(tt * 0.8 + pf.ph) * 0.12;
      }
    }
    // 燃烧弹：持续窜起的火焰与黑烟
    for (const fz of G.fireZones || []) {
      fz._t = (fz._t === undefined ? 0 : fz._t) - dt;
      if (fz._t <= 0) {
        fz._t = 0.065;
        const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * fz.r * 0.9;
        spawn('fire', wx(fz.x) + Math.cos(a) * rr, 0.12 + Math.random() * 0.22, wz(fz.y) + Math.sin(a) * rr, 1);
        if (Math.random() < 0.3) spawn('smoke', wx(fz.x) + Math.cos(a) * rr, 0.8, wz(fz.y) + Math.sin(a) * rr, 1);
      }
    }

    // 爆炸特效监听（在 modes explode 后由 main 触发，这里只做粒子更新）
    updateParticles(dt);
    updateTracers(dt);
    updateShockwaves(dt);
    // 抛壳：玩家每开一枪从抛壳窗弹出弹壳（向右侧上方飞出，受重力下落）
    if (P.shotsFired !== undefined && P.shotsFired !== lastShots) {
      const n = Math.min(4, P.shotsFired - lastShots);
      lastShots = P.shotsFired;
      const rx = Math.cos(P.ang + Math.PI / 2), rz = Math.sin(P.ang + Math.PI / 2);
      for (let i = 0; i < n; i++) spawnShell(rx, rz);
    }
    for (let i = shells.length - 1; i >= 0; i--) {
      const sh = shells[i]; sh.life += dt;
      sh.vy -= 8.5 * dt;
      sh.m.position.x += sh.vx * dt; sh.m.position.y += sh.vy * dt; sh.m.position.z += sh.vz * dt;
      sh.m.rotation.x += sh.spin * dt; sh.m.rotation.z += sh.spin * 0.6 * dt;
      if (sh.m.position.y < 0.02) { sh.m.position.y = 0.02; sh.vy *= -0.32; sh.vx *= 0.6; sh.vz *= 0.6; sh.spin *= 0.5; }
      if (sh.life > 2.2) { scene.remove(sh.m); shells.splice(i, 1); }
    }
    updateViewmodel(G);
    // 天空球与云穹顶始终跟随相机位置，避免走到地图边缘穿帮；云层缓慢旋转营造流动感
    if (skyDome) skyDome.position.copy(camera.position);
    if (cloudDome) { cloudDome.position.copy(camera.position); cloudDome.rotation.y += dt * 0.008; }

    // bloom 自适应降级：连续慢帧(>40ms)则临时关闭后处理保帧率，恢复后重新启用
    if (composer) {
      if (dt > 0.04) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames > 90) composer = null; // 持续卡顿则降级
      else { if (gradePass) gradePass.uniforms.uTime.value += dt; composer.render(); }
    }
    if (!composer) renderer.render(scene, camera);
    // 动态分辨率：每 40 帧评估一次平均帧耗时，慢则降采样、流畅则回升（范围 0.62~1.0）
    frameTimeAcc += dt; frameTimeN++;
    if (frameTimeN >= 40) {
      const avg = frameTimeAcc / frameTimeN;
      frameTimeAcc = 0; frameTimeN = 0;
      if (avg > 0.0235 && renderScale > 0.63) { renderScale = Math.max(0.62, renderScale - 0.12); applyRenderScale(); }
      else if (avg < 0.0135 && renderScale < 1) { renderScale = Math.min(1, renderScale + 0.08); applyRenderScale(); }
    }
  };

  function spawnShell(rx, rz) {
    if (!shellGeo) return;
    if (shells.length > 18) { scene.remove(shells[0].m); shells.shift(); }
    const m = new T.Mesh(shellGeo, shellMat);
    m.position.set(camera.position.x + rx * 0.2 + 0.12, camera.position.y - 0.16, camera.position.z + rz * 0.2 - 0.45);
    scene.add(m);
    const fx = Math.cos(camAng), fz = Math.sin(camAng);
    shells.push({ m, vx: rx * (1.6 + Math.random() * 0.9) - fx * 0.4, vy: 1.7 + Math.random() * 0.7, vz: rz * (1.6 + Math.random() * 0.9) - fz * 0.4, spin: 14 + Math.random() * 10, life: 0 });
  }
  // 子弹命中墙面：扬尘 + 火花 + 弹孔（射线步进找墙）
  R.impact = function (x, y, ang, pitch, range) {
    if (!scene || !worldGroup) return;
    const dx = Math.cos(ang), dy = Math.sin(ang);
    const maxR = Math.min(34, (range || 26) + 4);
    let hx = x + dx * maxR, hy = y + dy * maxR, hit = false;
    for (let d = 0.8; d < maxR; d += 0.22) {
      const px = x + dx * d, py = y + dy * d;
      if (NS.Engine.solidAt(px, py)) { hx = px; hy = py; hit = true; break; }
    }
    const wy = EYE + Math.tan((pitch || 0) * Math.PI / 180) * Math.hypot(hx - x, hy - y);
    const pxw = wx(hx), pzw = wz(hy);
    const iy = Math.max(0.15, Math.min(4.6, wy));
    // 尘土
    if (particles.length < MAX_PARTICLES - 4) {
      for (let i = 0; i < 3; i++) {
        const sp = acquireFxSprite(0x9a948a, 0.5);
        sp.position.set(pxw + (Math.random() - 0.5) * 0.2, iy + (Math.random() - 0.5) * 0.2, pzw + (Math.random() - 0.5) * 0.2);
        sp.scale.set(0.18, 0.18, 1);
        scene.add(sp);
        particles.push({ sprite: sp, type: 'dust', vx: (Math.random() - 0.5) * 0.8, vy: 0.5 + Math.random() * 0.6, vz: (Math.random() - 0.5) * 0.8, life: 0, max: 0.45 + Math.random() * 0.25 });
      }
    }
    // 火花 + 命中闪光
    spawn('spark', pxw, iy, pzw, 1);
    if (scene && glowTex) {
      const fl = acquireFxSprite(0xffe2b0, 0.9);
      fl.position.set(pxw - dx * 0.05, iy, pzw - dy * 0.05);
      fl.scale.set(0.42, 0.42, 1);
      scene.add(fl);
      particles.push({ sprite: fl, type: 'spark', vx: 0, vy: 0.3, vz: 0, life: 0, max: 0.11 });
    }
    // 弹孔贴花（保留最近 28 个）
    if (hit && holeTex) {
      if (decals.length > 28) { const old = decals.shift(); scene.remove(old.s); old.s.material.dispose(); }
      const sp = new T.Sprite(new T.SpriteMaterial({ map: holeTex, transparent: true, opacity: 0.92, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      sp.position.set(pxw - dx * 0.06, iy, pzw - dy * 0.06);
      const sc = 0.09 + Math.random() * 0.03;
      sp.scale.set(sc, sc, 1);
      scene.add(sp);
      decals.push({ s: sp, life: 0 });
    }
  };
  // 供 modes/外部触发爆炸、命中特效
  R.explode = function (x, y) {
    const ex = wx(x), ez = wz(y);
    spawn('fire', ex, 0.5, ez, 20); spawn('smoke', ex, 0.5, ez, 8);
    spawnShockwave(ex, 0.07, ez, 0.5, 4.8, 0.45, 0xffa050);
    if (glowTex && scene) {
      const fl = acquireFxSprite(0xffa040, 0.75); fl.position.set(ex, 0.9, ez); fl.scale.set(3.4, 3.4, 1); scene.add(fl);
      particles.push({ sprite: fl, type: 'fire', vx: 0, vy: 0.5, vz: 0, life: 0, max: 0.2 });
    }
  };
  R.bombExplode = function (x, y) {
    // 大爆炸：多层火球 + 烟柱 + 冲击闪光 + 双层冲击波环
    const ex = wx(x), ez = wz(y);
    spawn('fire', ex, 0.6, ez, 60);
    spawn('fire', ex, 2.2, ez, 34);
    spawn('smoke', ex, 1.6, ez, 36);
    spawn('smoke', ex, 3.4, ez, 24);
    spawn('spark', ex, 1.0, ez, 40);
    spawnShockwave(ex, 0.08, ez, 1.0, 13, 0.75, 0xffb060);
    spawnShockwave(ex, 0.09, ez, 0.5, 7.5, 0.5, 0xfff0c8);
    if (glowTex && scene) {
      const fl = acquireFxSprite(0xffb060, 0.8);
      fl.position.set(ex, 1.8, ez);
      fl.scale.set(8.5, 8.5, 1);
      scene.add(fl);
      particles.push({ sprite: fl, type: 'fire', vx: 0, vy: 2.2, vz: 0, life: 0, max: 0.5 });
    }
  };
  R.hit = function (x, y) { spawn('spark', wx(x), 1.0, wz(y), 4); spawn('blood', wx(x), 1.2, wz(y), 3); };
  // 投射物销毁时释放其网格（避免残留 scene）
  R.removeProjectile = function (pr) {
    if (pr && pr._mesh) { scene.remove(pr._mesh); if (pr._mesh.material) pr._mesh.material.dispose(); if (pr._mesh.geometry) pr._mesh.geometry.dispose(); pr._mesh = null; }
  };
  // 烟雾/火焰结束清理
  R.smokeEnd = function (sm) { if (sm && sm._mesh) { scene.remove(sm._mesh); sm._mesh.traverse(ch => { if (ch.material) ch.material.dispose(); }); sm._mesh = null; } };
  R.fireEnd = function (fz) { };
  // 闪光弹爆闪
  R.flashBang = function (x, y) {
    if (!scene || !glowTex) return;
    const sp = acquireFxSprite(0xffffff, 1);
    sp.position.set(wx(x), 1.6, wz(y)); sp.scale.set(9, 9, 1);
    scene.add(sp);
    particles.push({ sprite: sp, type: 'fire', vx: 0, vy: 0, vz: 0, life: 0, max: 0.28 });
  };
  // Bot 开火：枪口闪光 + 曳光弹丸 + 直线弹道（玩家被打时能清楚看到来源）
  R.botTracer = function (bx, by, bang, tx, ty) {
    if (!scene || !glowTex || !worldGroup) return;
    const sx = wx(bx) + Math.cos(bang) * 0.6, sz = wz(by) + Math.sin(bang) * 0.6, sy = 1.32;
    const ex = wx(tx) + (Math.random() - 0.5) * 0.4, ez = wz(ty) + (Math.random() - 0.5) * 0.4, ey = 1.05 + (Math.random() - 0.5) * 0.35;
    const dx = ex - sx, dy = ey - sy, dz = ez - sz;
    const len = Math.hypot(dx, dy, dz); if (len < 0.2) return;
    // 枪口焰（大号橙色光团）
    const fm = new T.SpriteMaterial({ map: glowTex, color: 0xffb050, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending });
    const fs = new T.Sprite(fm); fs.scale.set(1.15, 1.15, 1); fs.position.set(sx, sy, sz); scene.add(fs);
    tracers.push({ s: fs, fixed: true, _s0: 1.15, vx: 0, vy: 0, vz: 0, life: 0, max: 0.09 });
    // 直线弹道（细长条，止于目标前 1.2m 避免挡镜头，快速渐隐）
    const lx = dx / len, ly = dy / len, lz = dz / len;
    const cut = Math.max(0.4, len - 2.2);
    const line = new T.Mesh(new T.BoxGeometry(0.012, 0.012, cut), new T.MeshBasicMaterial({ color: 0xffc870, transparent: true, opacity: 0.42, depthWrite: false, blending: T.AdditiveBlending }));
    line.position.set(sx + lx * cut / 2, sy + ly * cut / 2, sz + lz * cut / 2);
    line.lookAt(sx + lx * cut, sy + ly * cut, sz + lz * cut);
    scene.add(line);
    tracers.push({ s: line, line: true, _op0: 0.42, vx: 0, vy: 0, vz: 0, life: 0, max: 0.11 });
    // 飞行弹丸（只飞到目标前 1m）
    const pm = new T.SpriteMaterial({ map: glowTex, color: 0xffe0a0, transparent: true, opacity: 1, depthWrite: false, blending: T.AdditiveBlending });
    const ps = new T.Sprite(pm); ps.scale.set(0.55, 0.11, 1); ps.position.set(sx, sy, sz); scene.add(ps);
    const spd = 85;
    tracers.push({ s: ps, vx: lx * spd, vy: ly * spd, vz: lz * spd, life: 0, max: Math.min(0.28, Math.max(0.06, cut / spd)) });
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
      if (t.life >= t.max) { scene.remove(t.s); t.s.material.dispose(); if (t.s.geometry) t.s.geometry.dispose(); tracers.splice(i, 1); continue; }
      const f = 1 - t.life / t.max;
      if (t.line) { t.s.material.opacity = (t._op0 || 0.55) * f; continue; }
      if (t.vx || t.vy || t.vz) {
        t.s.position.x += t.vx * dt; t.s.position.y += t.vy * dt; t.s.position.z += t.vz * dt;
      }
      t.s.material.opacity = 0.95 * f;
      if (!t.fixed) { const s = 0.5 * f + 0.15; t.s.scale.set(s * 5, 0.085, 1); }
      else { const k = 0.6 + 0.8 * f; t.s.scale.set(t._s0 * k, t._s0 * k, 1); }
    }
  }

  // 近战命中反馈：准星前方迸出火花（重击更多更亮）；挥空只留刀光
  R.meleeImpact = function (hit, heavy) {
    if (!hit || !scene || !glowTex || !camera) return;
    try {
      camera.updateMatrixWorld();
      const dir = new T.Vector3(); camera.getWorldDirection(dir);
      const base = new T.Vector3(0, -0.08, -1.25).applyMatrix4(camera.matrixWorld);
      const n = heavy ? 10 : 5;
      for (let i = 0; i < n; i++) {
        if (particles.length >= MAX_PARTICLES) { const old = particles.shift(); releaseFxSprite(old.sprite); }
        const sp = acquireFxSprite(i % 2 ? 0xfff0c8 : 0xff7a3a, 0.95);
        sp.position.copy(base);
        sp.scale.set(0.18, 0.18, 1);
        scene.add(sp);
        const spd = (heavy ? 3.4 : 2.2) * (0.45 + Math.random() * 0.7);
        const ang = Math.random() * Math.PI * 2, el = (Math.random() - 0.35) * 1.6;
        particles.push({ sprite: sp, type: 'dust', vx: dir.x * spd + Math.cos(ang) * 0.9, vy: dir.y * spd + Math.sin(el) * spd * 0.5 + 0.9, vz: dir.z * spd + Math.sin(ang) * 0.9, life: 0, max: heavy ? 0.45 : 0.32 });
      }
    } catch (e) { /* 反馈失败不影响主循环 */ }
  };

  // 调试/自动化巡检：导出第一人称视图当前位姿（枪模/手臂/刀光/投掷物）
  R.debugView = function () {
    if (!viewmodel) return null;
    return {
      key: viewmodelWpn,
      pos: [viewmodel.position.x, viewmodel.position.y, viewmodel.position.z],
      rot: [viewmodel.rotation.x, viewmodel.rotation.y, viewmodel.rotation.z],
      arms: viewArms ? {
        pos: [viewArms.position.x, viewArms.position.y, viewArms.position.z],
        rot: [viewArms.rotation.x, viewArms.rotation.y, viewArms.rotation.z],
        dPos: [viewArms.position.x - viewmodel.position.x, viewArms.position.y - viewmodel.position.y, viewArms.position.z - viewmodel.position.z],
        dRot: [viewArms.rotation.x - viewmodel.rotation.x, viewArms.rotation.y - (viewmodel.rotation.y - Math.PI), viewArms.rotation.z - viewmodel.rotation.z]
      } : null,
      slash: slashFx ? slashFx.visible : false,
      slashHeavy: slashFxHeavy ? slashFxHeavy.visible : false,
      slashOp: slashFx ? slashFx.material.opacity : 0,
      slashHeavyOp: slashFxHeavy ? slashFxHeavy.material.opacity : 0,
      slashRot: slashFx ? slashFx.rotation.z : 0
    };
  };

  // 性能指标：draw call / 三角面 / 几何体 / 纹理 / 后处理开关 / 渲染分辨率倍率
  R.stats = function () {
    const info = renderer && renderer.info;
    return {
      calls: info ? info.render.calls : 0,
      tris: info ? info.render.triangles : 0,
      geoms: info ? info.memory.geometries : 0,
      textures: info ? info.memory.textures : 0,
      bloom: !!composer,
      pixelRatio: renderer ? renderer.getPixelRatio() : 1,
      exposure: renderer ? renderer.toneMappingExposure : 1,
      fogNear: scene && scene.fog ? scene.fog.near : 0,
      fogFar: scene && scene.fog ? scene.fog.far : 0,
      sun: sunLight ? sunLight.color.getHex() : 0,
      sunI: sunLight ? sunLight.intensity : 0,
      clouds: !!cloudDome,
      inTunnel: !!_inTunnel,
      skyDome: !!skyDome,
      skyToneMapped: skyDome ? !!skyDome.material.toneMapped : true,
      skyBlue: (function () {
        if (!skyDome || !skyDome.material.map || !skyDome.material.map.image) return false;
        const img = skyDome.material.map.image, g = img.getContext('2d');
        // 多点采样避开云团，取蓝色优势最大的一点判断天空基调
        let best = -999;
        for (const v of [0.22, 0.30, 0.36, 0.42]) {
          for (const u of [0.1, 0.25, 0.4, 0.55, 0.7, 0.85]) {
            const d = g.getImageData(Math.floor(img.width * u), Math.floor(img.height * v), 1, 1).data;
            best = Math.max(best, d[2] - d[0]);
          }
        }
        return best > 40;
      })(),
      scale: renderScale,
      merge: worldGroup && worldGroup.userData.mergeInfo ? worldGroup.userData.mergeInfo : null,
    };
  };
  R.mergeStatic = mergeStatic; // 供测试/工具调用
  R.debugInfo = function () { return Object.assign({ composer: !!composer, bloom: !!bloomPass }, R.stats()); };
  R.resize = function (canvas) {
    if (!renderer) return;
    canvasEl = canvas || canvasEl;
    applyRenderScale();
  };
})();
