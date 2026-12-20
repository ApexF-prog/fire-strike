/* ============================================================
 * FireStrike — main.js
 * 主程序：输入、游戏循环、视角武器、HUD、状态机
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;

  let canvas;
  let keys = {}, mouseDown = false, locked = false;
  let lastTime = 0, bob = 0;
  let fpsAcc = 0, fpsFrames = 0;
  let state = 'lobby'; // lobby | playing | result

  function $(id) { return document.getElementById(id); }

  function setupCanvas() {
    canvas = $('game');
    NS.Render3D.init(canvas);
    window.addEventListener('resize', () => NS.Render3D.resize(canvas));
  }

  /* ---------- 输入 ---------- */
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      keys[e.code] = true;
      if (state !== 'playing') return;
      if (e.code === 'KeyR') NS.Modes.reload();
      if (e.code === 'Digit1') NS.Modes.switchWeapon('primary');
      if (e.code === 'Digit2') NS.Modes.switchWeapon('secondary');
      if (e.code === 'Digit3') NS.Modes.switchWeapon('melee');
      if (e.code === 'Digit4') NS.Modes.switchWeapon('grenade');
      if (e.code === 'KeyQ') NS.Modes.quickSwitch();
      if (e.code === 'KeyG') NS.Modes.throwGrenade();
      if (e.code === 'KeyE') { if (NS.G && NS.G.cfg.bomb) NS.Modes.plant(); }
      if (e.code === 'KeyF') NS.Modes.inspect();
      if (e.code === 'Tab') { NS.UI.toggleScoreboard(NS.G); e.preventDefault(); }
      if (e.code === 'Escape') { unlock(); showPause(); }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Tab') NS.UI.hideScoreboard(); });
    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'playing') return;
      if (!locked) { lock(); return; }
      if (e.button === 2) { NS.Modes.aim(true); return; }
      if (e.button === 0) {
        mouseDown = true;
        const G = NS.G; if (!G) return;
        const w = NS.weapons[G.player.weapon];
        if (w && w.auto) mouseDown = true; else NS.Modes.fire();
      }
    });
    window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; if (e.button === 2) NS.Modes.aim(false); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!locked || state !== 'playing') return;
      const sens = NS.save.settings.sens || 1;
      const G = NS.G; if (!G) return;
      const aimMul = G.player.aiming ? 0.45 : 1; // 开镜降灵敏度
      G.player.ang = NS.angNorm(G.player.ang + e.movementX * 0.0022 * sens * aimMul);
      G.player.pitch = NS.clamp(G.player.pitch - e.movementY * 0.0016 * sens * aimMul, -80, 80);
    });
    canvas.addEventListener('click', () => { if (state === 'playing' && !locked) lock(); });
  }
  function lock() { try { canvas.requestPointerLock(); } catch (e) {} }
  function unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} }
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });

  /* ---------- 对局流程 ---------- */
  function startMatch(modeId, mapId) {
    NS.Audio.resume();
    NS.Modes.setup(modeId, mapId || NS.pick(Object.keys(NS.MAPS)));
    NS.Render3D.loadWorld(NS.G);
    state = 'playing';
    $('lobby').style.display = 'none';
    $('result').style.display = 'none';
    $('hud').style.display = 'block';
    $('pause').style.display = 'none';
    lock();
    NS.UI.hideToast();
  }
  function showPause() {
    if (state !== 'playing') return;
    $('pause').style.display = 'flex';
    NS.G.paused = true;
  }
  NS.resumeGame = function () { $('pause').style.display = 'none'; NS.G.paused = false; lock(); };
  NS.quitGame = function () { endToLobby(); };

  function endToLobby() {
    state = 'lobby';
    unlock();
    NS.Render3D.dispose();
    NS.G = null;
    $('hud').style.display = 'none';
    $('pause').style.display = 'none';
    $('result').style.display = 'none';
    $('lobby').style.display = 'block';
    NS.UI.show('home');
    NS.Audio.playMusic('lobby');
  }
  NS.startMatch = startMatch;
  NS.endToLobby = endToLobby;

  /* ---------- 更新 ---------- */
  function update(dt) {
    const G = NS.G; if (!G) return;
    if (G.paused) return;
    const P = G.player;
    if (!P.dead) {
      const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
      const eff = NS.Modes.__eff ? NS.Modes.__eff(w) : { move: w.move };
      let speed = P.speed * eff.move;
      const crouching = !!(keys['ControlLeft'] || keys['ControlRight']);
      const walking = !!(keys['ShiftLeft'] || keys['ShiftRight']);
      P.crouch = crouching;
      P.walk = walking;
      if (crouching) speed *= 0.5;
      else if (walking) speed *= 0.6;
      let mx = 0, my = 0;
      if (keys['KeyW'] || keys['ArrowUp']) my += 1;
      if (keys['KeyS'] || keys['ArrowDown']) my -= 1;
      if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
      NS._moving = !!(mx || my);
      if (mx || my) {
        const len = Math.hypot(mx, my);
        mx /= len; my /= len;
        const fwdX = Math.cos(P.ang), fwdY = Math.sin(P.ang);
        const rightX = Math.cos(P.ang + Math.PI / 2), rightY = Math.sin(P.ang + Math.PI / 2);
        let vx = (fwdX * my + rightX * mx) * speed * dt;
        let vy = (fwdY * my + rightY * mx) * speed * dt;
        if (NS.Engine.canMove(P.x + vx, P.y + vy, 0.25)) { P.x += vx; P.y += vy; }
        else if (NS.Engine.canMove(P.x + vx, P.y, 0.25)) P.x += vx;
        else if (NS.Engine.canMove(P.x, P.y + vy, 0.25)) P.y += vy;
        bob += dt * 8;
        if (!walking && Math.random() < dt * 6) NS.Audio.footstep();
      }
      // 跳跃
      if (keys['Space'] && P.onGround) { P.onGround = false; P.jumpT = 0.4; NS.Audio.jump(); }
      if (!P.onGround) { P.jumpT = (P.jumpT || 0) - dt; if (P.jumpT <= -0.4) { P.onGround = true; } }
    }
    // 连发
    if (mouseDown && locked) {
      const w = NS.weapons[P.weapon];
      if (w && w.auto) NS.Modes.fire();
    }
    NS.Modes.update(dt);
    if (G.ended && !G.resultShown) { G.resultShown = true; setTimeout(() => finishMatch(), 800); }
  }

  function finishMatch() {
    const res = NS.Modes.finish();
    state = 'result';
    unlock();
    $('hud').style.display = 'none';
    $('result').style.display = 'flex';
    NS.UI.renderResult(res);
  }

  /* ---------- 渲染 ---------- */
  function render(dt) {
    const G = NS.G; if (!G) return;
    NS.Render3D.frame(G, dt);
    drawMinimap(G);
    updateHUD(G);
  }

  function drawMinimap(G) {
    const mc = $('minimap'); if (!mc) return;
    const ctx = mc.getContext('2d');
    const S = mc.width;
    const m = G.map, h = m.length, w = m[0].length;
    const cell = S / Math.max(w, h);
    ctx.fillStyle = 'rgba(10,14,20,0.75)';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (m[y][x] > 0) { ctx.fillStyle = 'rgba(120,130,150,0.5)'; ctx.fillRect(x * cell, y * cell, cell, cell); }
    }
    // 敌人
    for (const b of G.bots) {
      if (b.dead) continue;
      ctx.fillStyle = b.team === 'a' ? '#4da3ff' : '#ff5a4d';
      if (b.kind === 'zombie') ctx.fillStyle = '#7ee04d';
      ctx.beginPath(); ctx.arc(b.x * cell, b.y * cell, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    // 玩家
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(G.player.x * cell, G.player.y * cell, 2.6, 0, Math.PI * 2); ctx.fill();
  }

  function updateHUD(G) {
    const P = G.player;
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    const hpRatio = Math.max(0, P.hp / P.maxHp);
    $('hp-val').textContent = Math.max(0, Math.ceil(P.hp));
    const hb = $('hp-bar');
    hb.style.width = (hpRatio * 100) + '%';
    hb.style.background = hpRatio < 0.3 ? 'linear-gradient(90deg,#b03030,#ff5a4d)' : 'linear-gradient(90deg,#2fae4f,#46e07a)';
    const lv = $('low-hp-vignette');
    if (lv) lv.style.opacity = hpRatio < 0.3 ? 0.55 : 0;
    $('ammo').textContent = P.ammo + ' / ' + P.reserve;
    $('wpn-name').textContent = w.name;
    $('wpn-name').style.color = NS.RARITY[w.rarity].color;
    $('score-a').textContent = G.score.a;
    $('score-b').textContent = G.score.b;
    $('time').textContent = Math.max(0, Math.ceil(G.timeLeft));
    $('kill-count').textContent = '击杀 ' + P.kills;
    $('crosshair').style.opacity = P.reloading ? '0.3' : '1';
    if (P.reloading) $('reload-hint').style.display = 'block'; else $('reload-hint').style.display = 'none';
    if (G.hitmarker > 0) { $('hitmarker').style.opacity = '1'; } else { $('hitmarker').style.opacity = '0'; }
    $('damage-flash').style.opacity = (G.damageFlash > 0 ? 0.5 : 0);
    // 生化模式提示
    if (G.cfg.zombie) {
      $('zombie-role').style.display = 'block';
      $('zombie-role').textContent = P.infected ? '🧟 你是幽灵！感染所有人类' : '🧍 人类：存活到时间结束';
    } else $('zombie-role').style.display = 'none';
  }

  /* ---------- 主循环 ---------- */
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
    lastTime = ts;
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 1) { const fl = $('fps-label'); if (fl) fl.textContent = 'FPS ' + Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
    if (state === 'playing') { update(dt); render(dt); }
    requestAnimationFrame(loop);
  }

  /* ---------- 初始化 ---------- */
  function init() {
    NS.save = NS.loadSave();
    NS.Eco.ensureStarter();
    NS.Eco.ensureMissions();
    setupCanvas();
    bindInput();
    NS.UI.init();
    NS.Audio.init();
    NS.Audio.setVol(NS.save.settings.vol);
    if (NS.save.settings.vol > 0) NS.Audio.playMusic('lobby');
    // 后台预加载写实军人模型
    if (NS.Models3D && NS.Models3D.loadSoldierGltf) NS.Models3D.loadSoldierGltf('assets/models/soldier.glb');
    $('lobby').style.display = 'block';
    $('hud').style.display = 'none';
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
