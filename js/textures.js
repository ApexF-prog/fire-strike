/* ============================================================
 * FireStrike — textures.js
 * 程序化生成贴图与精灵（零图片资源）
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Tex = (NS.Tex = { _wall: {}, _sprite: {} });

  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function ctx2(c) { return c.getContext('2d'); }

  /* 像素噪声填充 */
  function noiseFill(ctx, w, h, base, variance, alpha) {
    const img = ctx.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const d = (Math.random() * 2 - 1) * variance;
      img.data[i] = NS.clamp(base[0] + d, 0, 255);
      img.data[i + 1] = NS.clamp(base[1] + d, 0, 255);
      img.data[i + 2] = NS.clamp(base[2] + d, 0, 255);
      img.data[i + 3] = alpha;
    }
    ctx.putImageData(img, 0, 0);
  }

  /* 墙体贴图 */
  Tex.wall = function (type, seed) {
    const key = type + '_' + seed;
    if (Tex._wall[key]) return Tex._wall[key];
    const rnd = NS.mulberry32(seed);
    const S = 64;
    const c = canvas(S, S), g = ctx2(c);
    if (type === 1) { // 砖墙
      g.fillStyle = '#3a2f28'; g.fillRect(0, 0, S, S);
      const brickH = 12, brickW = 30;
      for (let y = 0; y < S; y += brickH) {
        const off = (y / brickH % 2) * (brickW / 2);
        for (let x = -brickW; x < S + brickW; x += brickW) {
          const shade = 0.75 + rnd() * 0.5;
          g.fillStyle = `rgb(${70 * shade | 0},${52 * shade | 0},${42 * shade | 0})`;
          g.fillRect(x + off, y, brickW - 2, brickH - 2);
        }
      }
      g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(0, 0, S, S);
    } else if (type === 2) { // 木箱
      g.fillStyle = '#6b4a2b'; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#8a6438'; g.lineWidth = 4;
      g.strokeRect(2, 2, S - 4, S - 4);
      g.beginPath(); g.moveTo(2, 2); g.lineTo(S - 2, S - 2); g.moveTo(S - 2, 2); g.lineTo(2, S - 2);
      g.stroke();
      for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${rnd() * 0.12})`; g.fillRect(rnd() * S, rnd() * S, 2, 2); }
    } else { // 金属
      g.fillStyle = '#46525c'; g.fillRect(0, 0, S, S);
      for (let y = 0; y < S; y += 8) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(0, y, S, 1); }
      for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, 0, 2, S); }
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 2; g.strokeRect(1, 1, S - 2, S - 2);
      // 铆钉
      g.fillStyle = '#2b333a';
      [[6, 6], [S - 6, 6], [6, S - 6], [S - 6, S - 6]].forEach(p => { g.beginPath(); g.arc(p[0], p[1], 3, 0, 7); g.fill(); });
    }
    Tex._wall[key] = c;
    return c;
  };

  /* 人物精灵：soldier(阵营色) / zombie / player 分身 */
  Tex.sprite = function (kind, color1, color2) {
    const key = kind + '_' + color1;
    if (Tex._sprite[key]) return Tex._sprite[key];
    const W = 64, H = 96;
    const c = canvas(W, H), g = ctx2(c);
    if (kind === 'zombie') {
      // 僵尸
      g.fillStyle = color1 || '#4f7a3a';
      g.fillRect(16, 28, 32, 40); // 躯干
      g.fillStyle = '#3c5c2c';
      g.fillRect(8, 30, 10, 26); g.fillRect(46, 30, 10, 26); // 手臂
      // 爪子
      g.fillStyle = '#c8e0b0';
      g.fillRect(4, 24, 8, 8); g.fillRect(52, 24, 8, 8);
      // 头
      g.fillStyle = color1 || '#4f7a3a';
      g.beginPath(); g.arc(32, 18, 12, 0, 7); g.fill();
      // 发光眼睛
      g.fillStyle = '#ff5a2a';
      g.fillRect(24, 14, 5, 5); g.fillRect(36, 14, 5, 5);
      // 腿
      g.fillStyle = '#3c5c2c';
      g.fillRect(18, 68, 12, 26); g.fillRect(34, 68, 12, 26);
      // 血渍
      g.fillStyle = '#a02020';
      g.fillRect(22, 40, 8, 6); g.fillRect(38, 30, 6, 5);
    } else {
      // 士兵
      const shirt = color1 || '#2d4a7a';
      const skin = color2 || '#d9a066';
      g.fillStyle = shirt;
      g.fillRect(16, 28, 32, 40); // 躯干
      g.fillStyle = NS.shade ? NS.shade(shirt, -30) : '#243b60';
      g.fillRect(8, 30, 10, 30); g.fillRect(46, 30, 10, 30); // 手臂
      // 双手持枪
      g.fillStyle = '#222';
      g.fillRect(20, 44, 24, 6); g.fillRect(28, 40, 8, 6);
      // 头
      g.fillStyle = skin;
      g.beginPath(); g.arc(32, 17, 10, 0, 7); g.fill();
      // 头盔
      g.fillStyle = shirt;
      g.beginPath(); g.arc(32, 14, 11, Math.PI, 0); g.fill();
      g.fillStyle = skin; g.fillRect(22, 17, 20, 5);
      // 腿
      g.fillStyle = '#222';
      g.fillRect(18, 68, 12, 26); g.fillRect(34, 68, 12, 26);
      // 战术背带
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(16, 30); g.lineTo(48, 52); g.stroke();
    }
    Tex._sprite[key] = c;
    return c;
  };

  /* 武器视图模型（第一人称，居中朝上，枪口指向准星） */
  Tex.gun = function (cat, rarity) {
    const key = 'gun_' + cat + '_' + rarity;
    if (Tex._sprite[key]) return Tex._sprite[key];
    const W = 320, H = 280;
    const c = canvas(W, H), g = ctx2(c);
    const col = ['#8a8f98', '#4fd17a', '#4da3ff', '#c87bff', '#ffb84d', '#ff4d6a'][rarity || 0];
    g.clearRect(0, 0, W, H);
    const cx = W / 2;
    const barrel = { rifle: 130, smg: 100, sniper: 175, shotgun: 120, mg: 120, pistol: 70, melee: 90, grenade: 60 }[cat] || 120;
    const top = 150 - barrel;

    g.save();
    // 枪托/后握把（底部）
    g.fillStyle = '#2b241c';
    g.fillRect(cx - 20, 205, 40, 34);
    // 主枪身（中部）
    g.fillStyle = '#33383f';
    g.fillRect(cx - 24, 120, 48, 92);
    g.fillStyle = '#262a30';
    g.fillRect(cx - 24, 120, 48, 24);
    // 稀有度描边/装饰条
    if (rarity >= 2) { g.fillStyle = col; g.fillRect(cx - 24, 128, 48, 7); }
    // 弹匣（下方）
    g.fillStyle = '#1b1e23';
    if (cat === 'mg') g.fillRect(cx - 26, 196, 52, 60);
    else g.fillRect(cx - 12, 200, 24, 38);
    // 扳机护圈
    g.strokeStyle = '#1b1e23'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx + 16, 196, 12, 0, Math.PI); g.stroke();
    // 枪管（朝上，指向准星）
    g.fillStyle = '#1f2329';
    g.fillRect(cx - 8, top, 16, barrel);
    // 枪管高光
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(cx - 8, top, 5, barrel);
    // 枪口
    g.fillStyle = '#0e1014';
    g.fillRect(cx - 11, top - 8, 22, 12);
    // 准星
    g.fillStyle = col;
    g.fillRect(cx - 2, top + 6, 4, 12);
    // 狙击镜 / 特殊配件
    if (cat === 'sniper') { g.fillStyle = '#14171c'; g.fillRect(cx - 14, 120, 28, 26); g.fillStyle = col; g.fillRect(cx - 14, 131, 28, 3); }
    if (cat === 'shotgun') { g.fillStyle = '#1f2329'; g.fillRect(cx - 26, top, 14, barrel * 0.6); g.fillRect(cx + 12, top, 14, barrel * 0.6); }
    if (cat === 'mg') { g.fillStyle = '#14171c'; g.fillRect(cx - 30, top + 20, 10, 50); }
    // 稀有度光环
    if (rarity >= 3) { g.strokeStyle = col; g.lineWidth = 3; g.globalAlpha = 0.5; g.strokeRect(cx - 30, top - 6, 60, 60); g.globalAlpha = 1; }
    g.restore();
    Tex._sprite[key] = c;
    return c;
  };

  NS.shade = function (hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) + amt, gg = ((n >> 8) & 0xff) + amt, b = (n & 0xff) + amt;
    r = NS.clamp(r, 0, 255); gg = NS.clamp(gg, 0, 255); b = NS.clamp(b, 0, 255);
    return `rgb(${r},${gg},${b})`;
  };
})();
