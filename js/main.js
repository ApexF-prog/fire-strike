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
  // 性能监控：F3 开关面板，每 0.5 秒采样一次帧率/帧耗时/渲染统计
  let perfOn = false, perfAcc = 0, perfFrames = 0, perfWorst = 0;
  // CF 手感：后坐力 + 弹道散布累积
  let recoilPitch = 0, recoilYaw = 0, bloom = 0;

  function $(id) { return document.getElementById(id); }
  // 统一清空按键与开火状态：切窗口、暂停、潜能弹窗、结算/回大厅时调用，防止卡键与恢复后自动连发
  function clearInput() {
    keys = {}; mouseDown = false; NS._moving = false;
    if (NS.G) NS.G.plantKey = false;
  }
  NS.clearInput = clearInput;

  function setupCanvas() {
    canvas = $('game');
    NS.Render3D.init(canvas);
    window.addEventListener('resize', () => NS.Render3D.resize(canvas));
  }

  /* ---------- CF 移速表（单位/秒，近战=100 基准） ---------- */
  const MOVE_TABLE = { melee: 100, pistol: 92, smg: 90, rifle: 88, shotgun: 82, sniper: 76, mg: 70, grenade: 92 };
  function cfMoveSpeed(cat) { return (MOVE_TABLE[cat] || 88) / 100 * 4.2; } // 4.2 为基准世界速度

  /* ---------- 输入 ---------- */
  function bindInput() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) { e.preventDefault(); return; } // 忽略长按重复触发（换弹/切枪只触发一次）
      keys[e.code] = true;
      if (e.code === 'F3') { NS.Perf.toggle(); e.preventDefault(); return; } // 性能监控面板（大厅/对局均可开关）
      if (state !== 'playing') return;
      const Gm = NS.G;
      // 爆破阵亡观战：A/D 或 ←/→ 切换存活队友的第一人称视角
      if (Gm && Gm.cfg.bomb && Gm.player.dead) {
        if (e.code === 'KeyA' || e.code === 'ArrowLeft') { NS.Modes.cycleSpectate(-1); e.preventDefault(); return; }
        if (e.code === 'KeyD' || e.code === 'ArrowRight') { NS.Modes.cycleSpectate(1); e.preventDefault(); return; }
        if (e.code === 'Tab') { NS.UI.toggleScoreboard(Gm); e.preventDefault(); return; }
        if (e.code === 'Escape') { unlock(); showPause(); return; }
        e.preventDefault(); return;
      }
      // 潜能选择面板：1/2 选择，Z/X 刷新对应选项（暂停战场）
      if (Gm && Gm.potential && Gm.potential.pending) {
        if (e.code === 'Digit1' || e.code === 'Numpad1') NS.Modes.choosePotential(0);
        if (e.code === 'Digit2' || e.code === 'Numpad2') NS.Modes.choosePotential(1);
        if (e.code === 'KeyZ') NS.Modes.refreshPotential(0);
        if (e.code === 'KeyX') NS.Modes.refreshPotential(1);
        e.preventDefault(); return;
      }
      if (e.code === 'AltLeft' || e.code === 'AltRight') {
        if (Gm && Gm.cfg.potential) NS.Modes.openPotential();
        e.preventDefault(); return;
      }
      // 刀战：禁止切到枪械/投掷物、禁止换弹
      if (Gm && Gm.cfg.meleeOnly && (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit4' || e.code === 'KeyQ' || e.code === 'KeyR')) { e.preventDefault(); return; }
      // CF 键位：按下触发型
      if (e.code === 'KeyR') { NS.Modes.reload(); e.preventDefault(); }
      if (e.code === 'Digit1') NS.Modes.switchWeapon('primary');
      if (e.code === 'Digit2') NS.Modes.switchWeapon('secondary');
      if (e.code === 'Digit3') NS.Modes.switchWeapon('melee');
      if (e.code === 'Digit4') NS.Modes.switchWeapon('grenade');
      if (e.code === 'KeyQ') NS.Modes.quickSwitch();
      if (e.code === 'KeyG') NS.Modes.throwGrenade();
      if (e.code === 'KeyE') { if (NS.G && NS.G.cfg.bomb) NS.Modes.plant(true); }
      if (e.code === 'KeyF') NS.Modes.inspect();
      if (e.code === 'KeyK') NS.Modes.inspect(); // 文档 5.6：K 键检视
      if (e.code === 'Tab') { NS.UI.toggleScoreboard(NS.G); e.preventDefault(); }
      if (e.code === 'Escape') { unlock(); showPause(); }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Tab') NS.UI.hideScoreboard(); if (e.code === 'KeyE' && NS.G) NS.G.plantKey = false; });
    // 鼠标：左键开火、右键开镜（pointer lock 后生效）
    canvas.addEventListener('mousedown', (e) => {
      if (state !== 'playing' || !NS.G || NS.G.paused || (NS.G.potential && NS.G.potential.pending)) return;
      e.preventDefault();
      // 阵亡观战中点击鼠标：切换下一名存活队友
      if (NS.G.cfg.bomb && NS.G.player.dead) { NS.Modes.cycleSpectate(e.button === 2 ? -1 : 1); return; }
      // 未锁定则先锁定；但若锁定失败也要能开火（关键修复）
      if (!locked) { lock(); }
      if (e.button === 2) {
        const G0 = NS.G;
        const pw = G0 ? NS.weapons[G0.player.weapon] : null;
        if (pw && pw.cat === 'sniper') NS.Modes.cycleZoom();
        else if (pw && pw.cat === 'melee') NS.Modes.meleeAttack(true);
        else NS.Modes.aim(true);
        return;
      }
      if (e.button === 0) {
        mouseDown = true;
        const G = NS.G; if (!G) return;
        const w = NS.weapons[G.player.weapon];
        // 非自动武器（狙击/霰弹/手枪/近战）点射；自动武器进入连发状态
        if (w && !w.auto) NS.Modes.fire();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) mouseDown = false;
      if (e.button === 2) {
        const G0 = NS.G;
        const pw = G0 ? NS.weapons[G0.player.weapon] : null;
        if (!pw || (pw.cat !== 'sniper' && pw.cat !== 'melee')) NS.Modes.aim(false); // 狙击/近战：松开右键不关镜
      }
    });
    // 滚轮切枪（上/下循环切换 主武器→副武器→近战→投掷物）
    canvas.addEventListener('wheel', (e) => {
      if (state !== 'playing') return;
      e.preventDefault();
      NS.Modes.cycleWeapon(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
    // 阻止浏览器默认右键菜单（游戏内右键是开镜）
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('mousemove', (e) => {
      if (!locked || state !== 'playing') return;
      const sens = (NS.save.settings.sens || 1);
      const G = NS.G; if (!G) return;
      // 狙击枪开镜灵敏度单独降低（文档 1.3.2）
      const w = NS.weapons[G.player.weapon];
      let aimMul = 1;
      if (G.player.aiming) {
        if (w && w.cat === 'sniper') aimMul = (G.player.zoomLvl >= 2) ? 0.16 : 0.34;
        else aimMul = 0.45;
      }
      // 水平：0.0022 弧度/像素；垂直：同为 0.126°/像素（与水平手感 1:1，可上下自由瞄准）
      G.player.ang = NS.angNorm(G.player.ang + e.movementX * 0.0022 * sens * aimMul);
      G.player.pitch = NS.clamp(G.player.pitch - e.movementY * (0.0022 * 57.2958) * sens * aimMul, -85, 85);
    });
    canvas.addEventListener('click', () => { if (state === 'playing' && !locked) lock(); });
  }
  function lock() { try { canvas.requestPointerLock && canvas.requestPointerLock(); } catch (e) {} }
  function unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} }
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; });
  // pointer lock 出错时的兜底（极少数环境）
  document.addEventListener('pointerlockerror', () => { locked = false; });
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });

  /* ---------- 对局流程 ---------- */
  let pendingMatch = null;
  function startMatch(modeId, mapId) {
    NS.Audio.resume();
    modeId = (modeId && NS.MODES[modeId]) ? modeId : 'tdm';
    mapId = (mapId && NS.MAPS[mapId]) ? mapId : NS.pick(Object.keys(NS.MAPS));
    const cfg = NS.MODES[modeId] || NS.MODES.tdm;
    const ld = $('loading');
    // 加载过渡：模式/地图名 + 进度条 + 小提示（约 0.85 秒）
    if (NS.UI.hideStage) NS.UI.hideStage();
    if (ld) {
      $('lobby').style.display = 'none';
      $('result').style.display = 'none';
      $('pause').style.display = 'none';
      $('hud').style.display = 'none';
      ld.style.display = 'flex';
      $('ld-mode').textContent = cfg.name || '团队竞技';
      $('ld-map').textContent = (NS.MAPS[mapId] || {}).name || '战场';
      const tips = [
        '按住 Shift 静步移动，脚步声更小；Ctrl 蹲伏射击更稳',
        '右键开镜：狙击枪点一下开镜（×2）、再点放大（×4）、再点关镜',
        '瞄准头部造成爆头伤害，命中标记会变金色',
        '击杀敌人有概率掉落弹药箱 / 医疗包 / 防弹衣，靠近自动拾取',
        '爆破模式：作为潜伏者前往 A/B 包点，按住 E 安放 C4',
        '按 F 检视武器 · 按住 Tab 查看实时战绩 · 按 Q 快速切枪 · 滚轮切换武器',
        '连杀可触发双杀 / 三杀 / 五杀播报，保持连杀不断',
      ];
      $('ld-tip').textContent = '提示：' + tips[Math.floor(Math.random() * tips.length)];
      const fill = $('ld-fill'), pct = $('ld-pct');
      const t0 = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / 820);
        if (fill) fill.style.width = (p * 100) + '%';
        if (pct) pct.textContent = Math.round(p * 100) + '%';
        if (p < 1) requestAnimationFrame(step);
      };
      if (fill) fill.style.width = '0%';
      if (pct) pct.textContent = '0%';
      requestAnimationFrame(step);
    }
    clearTimeout(pendingMatch);
    pendingMatch = setTimeout(() => beginMatch(modeId, mapId), ld ? 900 : 0);
  }

  function beginMatch(modeId, mapId) {
    // 新对局重置输入/后坐力/散布残留（上一局结算时按住的左键、未归零的 bloom 不带入新局）
    clearInput(); recoilPitch = 0; recoilYaw = 0; bloom = 0; lastTimeStr = '';
    lastEnergy = 0; lastScoreA = -1; lastScoreB = -1;
    if (NS.UI && NS.UI.hidePotential) NS.UI.hidePotential();
    NS.Modes.setup(modeId, mapId);
    NS.Render3D.loadWorld(NS.G);
    state = 'playing';
    window.__loopFrames = 0;
    $('lobby').style.display = 'none';
    $('result').style.display = 'none';
    $('loading').style.display = 'none';
    $('hud').style.display = 'block';
    $('pause').style.display = 'none';
    lock();
    NS.UI.hideToast();
    NS.Audio.ambientStart(NS.G.mapId);
    NS.Audio.roundStart();
    const modeLabel = NS.G.cfg && NS.G.cfg.bomb ? '爆破模式' : (NS.G.cfg && NS.G.cfg.name ? NS.G.cfg.name : '团队竞技');
    if (NS.UI.banner) NS.UI.banner('战斗开始', modeLabel + ' · ' + (NS.MAPS[NS.G.mapId] ? NS.MAPS[NS.G.mapId].name : '') + (NS.G.cfg.bomb ? ' · 前往 A/B 包点按住 E 安放 C4' : ''), '', 2800);
    if (NS._afterStart) { try { NS._afterStart(NS.G); } catch (e) {} NS._afterStart = null; }
  }
  function showPause() {
    if (state !== 'playing') return;
    clearInput();
    NS.UI.hideScoreboard();
    $('pause').style.display = 'flex';
    NS.G.paused = true;
  }
  NS.resumeGame = function () { clearInput(); $('pause').style.display = 'none'; NS.G.paused = false; lock(); };
  NS.quitGame = function () { endToLobby(); };

  function endToLobby() {
    state = 'lobby';
    clearTimeout(pendingMatch);
    clearInput(); locked = false;
    NS.UI.hideScoreboard();
    if (NS.UI.hidePotential) NS.UI.hidePotential();
    unlock();
    NS.Audio.ambientStop();
    NS.Render3D.dispose();
    NS.G = null;
    $('hud').style.display = 'none';
    $('pause').style.display = 'none';
    $('result').style.display = 'none';
    $('lobby').style.display = 'flex';
    NS.UI.show('home');
    NS.Audio.playMusic('lobby');
  }
  NS.startMatch = startMatch;
  NS.endToLobby = endToLobby;
  // 后坐力/散布接口（modes 开火时累积）
  NS.addRecoil = function (w) {
    // 垂直上抬（文档 5.1.2：AK47 0.3 / M4A1 0.2 / AWM 1.0 / HK417 0.18）
    let vRecoil = 0.2;
    if (w.cat === 'sniper') vRecoil = 1.0;
    else if (w.cat === 'shotgun') vRecoil = 0.7;
    else if (w.cat === 'mg') vRecoil = 0.22;
    else if (w.cat === 'pistol') vRecoil = 0.28;
    else if (w.cat === 'smg') vRecoil = 0.15;
    else if (w.cat === 'rifle') vRecoil = (w.dmg >= 34 ? 0.3 : 0.2); // 高伤步枪(类AK)上抬更大
    recoilPitch = Math.min(3.5, recoilPitch + vRecoil);
    // 水平随机偏移
    const hRecoil = w.cat === 'rifle' ? 0.12 : w.cat === 'mg' ? 0.08 : 0.05;
    recoilYaw += (Math.random() * 2 - 1) * hRecoil;
    recoilYaw = NS.clamp(recoilYaw, -0.4, 0.4);
    // 弹道散布累积（连射递增，文档 5.1.1）
    bloom = Math.min(1.0, bloom + w.spread * 6);
  };
  NS.getBloom = function () { return bloom; };

  /* ---------- 更新 ---------- */
  function update(dt) {
    const G = NS.G; if (!G) return;
    if (G.paused) return;
    if (G.potential && G.potential.pending) { clearInput(); return; } // 选潜能时冻结战场并清空输入
    const P = G.player;
    if (!P.dead) {
      const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
      // CF 移速表：按武器类别映射（近战100/手枪92/冲锋枪90/步枪88/霰弹82/狙击76/机枪70）
      let speed = cfMoveSpeed(w.cat);
      // 技能修正（疾步 +12%）
      if (w.skills && w.skills.includes('movespeed')) speed *= 1.12;
      // 英雄级角色移速加成
      if (NS.Eco && NS.Eco.charBonus) { const cb = NS.Eco.charBonus(); if (cb && cb.speed) speed *= 1 + cb.speed; }
      if (G._speedBuff) speed *= G._speedBuff; // 潜能：身法强化
      if (P.infected && G._zSpeed) speed *= G._zSpeed; // 潜能：迷你生化
      const crouching = !!(keys['ControlLeft'] || keys['ControlRight'] || keys['KeyC']);
      const walking = !!(keys['ShiftLeft'] || keys['ShiftRight']);
      P.crouch = crouching;
      P.walk = walking;
      // 蹲伏/起立平滑过渡（0=站立 1=全蹲），镜头高度由 Render3D 平滑插值
      const ctgt = crouching ? 1 : 0;
      P.crouchH = (P.crouchH || 0) + (ctgt - (P.crouchH || 0)) * Math.min(1, dt * 13);
      if (crouching) speed *= 0.5;        // 蹲伏移速 50%
      else if (walking) speed *= 0.6;       // 静步移速 60%
      let mx = 0, my = 0;
      if (keys['KeyW'] || keys['ArrowUp']) my += 1;
      if (keys['KeyS'] || keys['ArrowDown']) my -= 1;
      if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
      if (keys['KeyD'] || keys['ArrowRight']) mx += 1;
      const moving = !!(mx || my);
      NS._moving = moving;
      if (mx || my) {
        const len = Math.hypot(mx, my);
        mx /= len; my /= len; // 斜向无减速（文档 2.2.1）
        const fwdX = Math.cos(P.ang), fwdY = Math.sin(P.ang);
        const rightX = Math.cos(P.ang + Math.PI / 2), rightY = Math.sin(P.ang + Math.PI / 2);
        let vx = (fwdX * my + rightX * mx) * speed * dt;
        let vy = (fwdY * my + rightY * mx) * speed * dt;
        if (NS.Engine.canMove(P.x + vx, P.y + vy, 0.25)) { P.x += vx; P.y += vy; }
        else if (NS.Engine.canMove(P.x + vx, P.y, 0.25)) P.x += vx;
        else if (NS.Engine.canMove(P.x, P.y + vy, 0.25)) P.y += vy;
        bob += dt * (walking ? 4 : 10);
        // 脚步声：静步微弱/无声，跑步清晰
        if (!walking && !crouching && Math.random() < dt * 6) NS.Audio.footstep();
      }
      // 跳跃（空格）：起跳初速 + 重力，落地带缓冲下沉
      if (keys['Space'] && P.onGround) {
        P.onGround = false; P.jumpT = 0.42; P.vy = 4.55; NS.Audio.jump();
        P.jumpHold = true;
        if (crouching) { P.crouch = false; P.crouchH = Math.min(P.crouchH || 0, 0.35); } // 蹲跳立即起跳
      }
      if (!P.onGround) {
        P.jumpT = (P.jumpT || 0) - dt;
        if (P.jumpT <= -0.43) { P.onGround = true; P.jumpT = 0; P.landT = 0.22; NS.Audio.footstep(); }
      }
      if (P.landT > 0) P.landT = Math.max(0, P.landT - dt);
    }
    // 连发（自动武器按住左键）
    if (mouseDown) {
      const w = NS.weapons[P.weapon];
      if (w && w.auto) NS.Modes.fire();
    }
    // 后坐力恢复（文档 5.1.2：射击停止后 80%/秒恢复）
    recoilPitch = Math.max(0, recoilPitch - recoilPitch * 0.8 * dt * 10);
    recoilYaw *= 0.9;
    bloom = Math.max(0, bloom - bloom * 0.8 * dt * 10);
    NS.Modes.update(dt);
    if (G.ended && !G.resultShown) { G.resultShown = true; setTimeout(() => finishMatch(), 800); }
  }

  function finishMatch() {
    // 结算延时期间玩家可能已退出对局（G 置空 / 状态变更），此时不应再弹结算
    if (state !== 'playing' || !NS.G) return;
    const res = NS.Modes.finish();
    if (!res) return;
    state = 'result';
    clearInput();
    unlock();
    NS.Audio.ambientStop();
    $('hud').style.display = 'none';
    $('result').style.display = 'flex';
    NS.UI.renderResult(res);
  }

  /* ---------- 渲染 ---------- */
  function render(dt) {
    const G = NS.G; if (!G) return;
    // 将后坐力叠加到镜头 pitch（视觉上抬），yaw 横向抖动
    if (recoilPitch > 0 || recoilYaw !== 0) {
      G.player.recoilPitch = recoilPitch;
      G.player.recoilYaw = recoilYaw;
    } else {
      G.player.recoilPitch = 0;
      G.player.recoilYaw = 0;
    }
    NS.Render3D.frame(G, dt);
    drawMinimap(G);
    updateHUD(G);
  }

  let minimapCache = null, minimapCacheKey = '';
  function drawMinimap(G) {
    const mc = $('minimap'); if (!mc) return;
    const ctx = mc.getContext('2d');
    const S = mc.width;
    const m = G.map, h = m.length, w = m[0].length;
    // 静态墙体缓存（世界坐标，每格 6px）
    const CS = 6;
    const key = G.mapId + ':' + h + ':' + w;
    if (!minimapCache || minimapCacheKey !== key) {
      minimapCache = document.createElement('canvas');
      minimapCache.width = w * CS; minimapCache.height = h * CS;
      const c2 = minimapCache.getContext('2d');
      c2.fillStyle = '#0a1018'; c2.fillRect(0, 0, w * CS, h * CS);
      const m2 = m, meta = m.meta;
      const outSet = new Set((meta && meta.outCells) || []);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const v = m2[y][x];
        // 地图形状外圈：按深色底（海水为深蓝）绘制，雷达上呈现真实不规则轮廓而非方块
        if (outSet.has(y * w + x)) {
          if (v === 6) { c2.fillStyle = '#10314a'; c2.fillRect(x * CS, y * CS, CS, CS); }
          continue;
        }
        if (v > 0) {
          if (v === 4) { c2.fillStyle = '#173d4e'; c2.fillRect(x * CS, y * CS, CS, CS); }
          else if (v === 5) { c2.fillStyle = '#7c98be'; c2.fillRect(x * CS, y * CS, CS, CS); c2.fillStyle = 'rgba(200,225,255,0.32)'; c2.fillRect(x * CS, y * CS, CS, 1); }
          else if (v === 6) { c2.fillStyle = '#1a4a66'; c2.fillRect(x * CS, y * CS, CS, CS); }
          else { c2.fillStyle = '#4a6688'; c2.fillRect(x * CS, y * CS, CS, CS); c2.fillStyle = 'rgba(160,200,240,0.28)'; c2.fillRect(x * CS, y * CS, CS, 1); }
        }
      }
      if (meta && meta.tunnels) {
        c2.fillStyle = 'rgba(80,200,230,0.55)';
        for (const t of meta.tunnels) {
          if (t.vertical) c2.fillRect(t.x * CS + 1, t.y0 * CS, CS - 2, (t.y1 - t.y0 + 1) * CS);
          else c2.fillRect(t.x0 * CS, t.y * CS + 1, (t.x1 - t.x0 + 1) * CS, CS - 2);
        }
      }
      // 爆破点 A/B 标记（固定 13px 字号，不随地图尺寸变化）
      if (G.bombSites) {
        c2.font = 'bold 15px Arial'; c2.textAlign = 'center'; c2.textBaseline = 'middle';
        ['a', 'b'].forEach(function (k) {
          const st2 = G.bombSites[k]; if (!st2) return;
          const px = (st2.x + 0.5) * CS, py = (st2.y + 0.5) * CS;
          c2.strokeStyle = 'rgba(255,200,80,0.95)'; c2.lineWidth = 2;
          c2.beginPath(); c2.arc(px, py, 13, 0, Math.PI * 2); c2.stroke();
          c2.fillStyle = 'rgba(255,200,80,0.95)'; c2.fillText(k.toUpperCase(), px, py + 1);
        });
      }
      // 街道网格
      c2.strokeStyle = 'rgba(120,160,200,0.08)'; c2.lineWidth = 1;
      for (let k = 0; k < w; k += 6) { c2.beginPath(); c2.moveTo(k * CS, 0); c2.lineTo(k * CS, h * CS); c2.stroke(); }
      for (let k = 0; k < h; k += 6) { c2.beginPath(); c2.moveTo(0, k * CS); c2.lineTo(w * CS, k * CS); c2.stroke(); }
      minimapCacheKey = key;
    }
    const P = G.player;
    // 阵亡观战时雷达跟随被观战队友
    const MV = (P.dead && G.spectate && !G.spectate.dead) ? G.spectate : P;
    const sx = (MV.x + 0.5) * CS, sy = (MV.y + 0.5) * CS; // 玩家像素坐标
    const zoom = w > 30 ? 1.0 : 1.35; // 雷达放大倍数（大地图适当缩小视野）
    ctx.save();
    ctx.clearRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#080d14'; ctx.fillRect(0, 0, S, S);
    // 旋转雷达：玩家朝向始终朝上
    ctx.translate(S / 2, S / 2);
    ctx.rotate(-MV.ang - Math.PI / 2);
    ctx.scale(zoom * 2.2, zoom * 2.2);
    ctx.translate(-sx, -sy);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(minimapCache, 0, 0);
    // 已安放的 C4：闪烁红点 + 脉冲圈
    if (G.bombPlanted) {
      const bx = (G.bombX + 0.5) * CS, by = (G.bombY + 0.5) * CS;
      const ph = (Math.sin(performance.now() / 160) + 1) / 2;
      ctx.fillStyle = 'rgba(255,60,40,0.95)';
      ctx.beginPath(); ctx.arc(bx, by, 4.5 + ph * 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,90,60,' + (0.85 - ph * 0.6) + ')'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(bx, by, 6 + ph * 10, 0, Math.PI * 2); ctx.stroke();
    }
    // 视野扇形
    ctx.fillStyle = 'rgba(120,220,255,0.14)';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.arc(sx, sy, 52, MV.ang - 0.62, MV.ang + 0.62); ctx.closePath(); ctx.fill();
    // 实体点
    const dotR = 2.6 / zoom;
    for (const b of G.bots) {
      if (b.dead) continue;
      const bx = (b.x + 0.5) * CS, by = (b.y + 0.5) * CS;
      const d = Math.hypot(b.x - P.x, b.y - P.y);
      if (b.kind === 'zombie') ctx.fillStyle = '#8cf24d';
      else if (b.team === 'a') ctx.fillStyle = '#4da3ff';
      else ctx.fillStyle = d < 22 ? '#ff5246' : 'rgba(255,82,70,0.0)';
      if (b.team === 'b' && d >= 22) continue; // 雷达只显示附近敌人
      ctx.beginPath(); ctx.arc(bx, by, dotR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.5 / zoom; ctx.stroke();
    }
    ctx.restore();
    // 中心玩家三角
    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // 雷达扫描线
    const t = performance.now() / 1000;
    ctx.save();
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); ctx.clip();
    const grd = ctx.createConicGradient ? null : null;
    ctx.strokeStyle = 'rgba(120,220,255,0.18)'; ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      ctx.beginPath(); ctx.arc(S / 2, S / 2, 20 + k * 22, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  let lastTimeStr = '', lastEnergy = 0, lastScoreA = -1, lastScoreB = -1;
  // 比分变化时弹跳高亮（端游式得分反馈）
  function setScoreBump(id, v, prev) {
    const el = $(id); if (!el) return v;
    if (v !== prev) {
      el.textContent = v;
      if (prev >= 0) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    }
    return v;
  }
  // 性能监控模块（F3）：采样帧耗时并展示渲染统计；window.__perf 供验证读取
  const Perf = (NS.Perf = { last: null, on: false });
  Perf.sample = function (dt) {
    perfAcc += dt; perfFrames++;
    if (dt * 1000 > perfWorst) perfWorst = dt * 1000;
    if (perfAcc >= 0.5) {
      const st = (NS.Render3D && NS.Render3D.stats) ? NS.Render3D.stats() : {};
      const data = {
        fps: Math.round((perfFrames / perfAcc) * 10) / 10,
        frameMs: Math.round((perfAcc / perfFrames) * 1000 * 10) / 10,
        worstMs: Math.round(perfWorst * 10) / 10,
        calls: st.calls || 0, tris: st.tris || 0, geoms: st.geoms || 0, textures: st.textures || 0,
        bloom: !!st.bloom, pixelRatio: st.pixelRatio || 1, state: state,
      };
      Perf.last = data;
      if (perfOn) renderPerf(data);
      perfAcc = 0; perfFrames = 0; perfWorst = 0;
    }
  };
  Perf.toggle = function (force) {
    perfOn = force === undefined ? !perfOn : !!force;
    Perf.on = perfOn;
    const el = $('perf-panel'); if (el) el.style.display = perfOn ? 'block' : 'none';
    perfAcc = 0; perfFrames = 0; perfWorst = 0;
    return perfOn;
  };
  function renderPerf(d) {
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('pf-fps', d.fps.toFixed(1));
    set('pf-ms', d.frameMs.toFixed(1) + ' ms');
    set('pf-worst', d.worstMs.toFixed(1) + ' ms');
    set('pf-calls', String(d.calls));
    set('pf-tris', d.tris >= 10000 ? (d.tris / 1000).toFixed(1) + 'k' : String(d.tris));
    set('pf-post', d.bloom ? 'Bloom + 调色' : '直出');
    set('pf-dpr', '×' + d.pixelRatio);
    const fpsEl = $('pf-fps'); if (fpsEl) fpsEl.className = d.fps < 30 ? 'bad' : d.fps < 50 ? 'warn' : 'good';
  }
  function updateHUD(G) {
    const P = G.player;
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    const hpRatio = Math.max(0, P.hp / P.maxHp);
    $('hp-val').textContent = Math.max(0, Math.ceil(P.hp));
    const hb = $('hp-bar');
    hb.style.width = (hpRatio * 100) + '%';
    hb.style.background = hpRatio < 0.3 ? 'linear-gradient(180deg,#ff8a7a,#d63a2c 55%,#8c1c14)' : (hpRatio < 0.6 ? 'linear-gradient(180deg,#ffd66e,#e09a28 55%,#9a6412)' : 'linear-gradient(180deg,#7bf08a,#2fb24c 55%,#1a7a34)');
    const hw = $('hp-wrap');
    if (hw) hw.classList.toggle('low', hpRatio < 0.3);
    // 护甲
    const ac = Math.max(0, Math.ceil(P.armor || 0));
    const acv = $('ac-val'); if (acv) acv.textContent = ac;
    const acb = $('ac-bar'); if (acb) acb.style.width = Math.max(0, Math.min(100, ac)) + '%';
    // 低血量红边
    const lv = $('low-hp-vignette');
    if (lv) { lv.style.opacity = hpRatio < 0.3 ? 0.62 : 0; lv.classList.toggle('on', hpRatio < 0.3); }
    // 弹药
    const e = NS.Modes.__eff(w);
    const ammoEl = $('ammo');
    const meleeW = w.cat === 'melee';
    ammoEl.textContent = meleeW ? '—' : P.ammo;
    ammoEl.classList.toggle('low', !meleeW && w.mag > 0 && P.ammo <= Math.max(1, Math.ceil(e.mag * 0.2)));
    $('reserve').textContent = meleeW ? '—' : P.reserve;
    $('wpn-name').textContent = w.name;
    $('wpn-name').style.color = NS.RARITY[w.rarity].color;
    $('wpn-name').style.borderRightColor = NS.RARITY[w.rarity].color;
    lastScoreA = setScoreBump('score-a', G.score.a, lastScoreA);
    lastScoreB = setScoreBump('score-b', G.score.b, lastScoreB);
    const bombOn = G.cfg.bomb;
    const zOn = !!G.cfg.zombie;
    // 爆破回合数显示
    const rt = $('round-tag');
    if (rt) {
      rt.style.display = bombOn ? 'inline-block' : 'none';
      if (bombOn) rt.textContent = '第' + G.round + '回合';
    }
    // 出生保护提示（爆破回合开局 3 秒无敌）
    const ph = $('protect-hint');
    if (ph) {
      const pt = P.protectT || 0;
      const showP = bombOn && !P.dead && pt > 0;
      ph.style.display = showP ? 'block' : 'none';
      if (showP) ph.textContent = '出生保护 ' + pt.toFixed(1) + 's';
    }
    // 阵亡观战条
    const spb = $('spectate-bar');
    if (spb) {
      const showSp = !!(bombOn && P.dead);
      spb.style.display = showSp ? 'flex' : 'none';
      if (showSp) {
        const sn = $('spec-name');
        const sp = G.spectate;
        if (sn) sn.textContent = sp ? ((sp.name || '队友') + (NS.weapons[sp.weapon] ? ' · ' + NS.weapons[sp.weapon].name : '')) : '等待队友…';
      }
    }
    const tagA = $('tb-tag-a'), tagB = $('tb-tag-b');
    if (tagA) tagA.textContent = zOn ? '人类' : (bombOn ? '潜伏者' : '保卫者');
    if (tagB) tagB.textContent = zOn ? '幽灵' : (bombOn ? '保卫者' : '潜伏者');
    let tl, tstr;
    if (bombOn && G.bombPlanted) {
      tl = Math.max(0, Math.ceil(G.bombTimer));
      tstr = tl + 's';
    } else {
      tl = Math.max(0, Math.ceil(G.timeLeft));
      tstr = NS.pad(Math.floor(tl / 60)) + ':' + NS.pad(tl % 60);
    }
    if (tstr !== lastTimeStr) {
      $('time').textContent = tstr; lastTimeStr = tstr;
      const urgent = (bombOn && G.bombPlanted && G.bombTimer <= 15) || (!bombOn && G.timeLeft <= 15);
      $('time').classList.toggle('urgent', urgent);
      // 音乐强度随局势变化：最后 15 秒 / C4 倒计时提升配乐音量（各主题不同基准）
      if (NS.Audio._music && NS.Audio.setMusicEnergy) {
        const mood = NS.Audio._music.mood;
        const base = mood === 'battle' ? 0.22 : mood === 'zombie' ? 0.24 : 0.18;
        const target = urgent ? base * 1.45 : base;
        if (Math.abs(target - lastEnergy) > 0.005) { lastEnergy = target; NS.Audio.setMusicEnergy(target); }
      }
    }
    // 爆破 HUD：C4 状态 / 安放进度 / 包点提示
    const bsEl = $('bomb-status');
    if (bsEl) {
      if (bombOn && G.bombPlanted) {
        bsEl.style.display = 'flex';
        bsEl.classList.toggle('urgent', G.bombTimer <= 10);
        $('bs-text').textContent = G.defuser ? '对方正在拆除 C4' : ('C4 已安放 · 包点 ' + (G.bombSite || 'A'));
        $('bs-timer').textContent = Math.max(0, G.bombTimer).toFixed(1);
      } else bsEl.style.display = 'none';
    }
    const pb = $('plant-bar'), sh = $('site-hint');
    if (pb) {
      if (bombOn && !G.bombPlanted && !P.dead && G.plantProg > 0.02) {
        pb.style.display = 'block';
        const pct = Math.min(100, Math.round(G.plantProg / 3.2 * 100));
        $('pb-fill').style.width = pct + '%';
        $('pb-pct').textContent = pct + '%';
      } else pb.style.display = 'none';
    }
    if (sh) {
      if (bombOn && !G.bombPlanted && !P.dead && G.nearSite) {
        sh.style.display = 'block';
        sh.innerHTML = '已进入包点 <b>' + G.nearSite + '</b> · 按住 <kbd>E</kbd> 安放 C4';
      } else if (bombOn && G.bombPlanted && G.defuser) {
        sh.style.display = 'block';
        sh.innerHTML = '防守方正在拆除 C4 · 剩余 <b>' + Math.max(0, G.defuseProg < 0 ? 5 : 5 - G.defuseProg).toFixed(1) + 's</b>';
      } else sh.style.display = 'none';
    }
    const kcn = $('kc-num'); if (kcn) kcn.textContent = P.kills;
    // 动态准星
    const ch = $('crosshair');
    ch.style.opacity = P.reloading ? '0.3' : '1';
    const bloomNow = NS.getBloom ? NS.getBloom() : 0;
    let gap = 3 + bloomNow * 12;
    if (NS._moving) gap += 4;
    if (!P.onGround) gap += 7;
    if (P.crouch) gap = Math.max(2, gap - 2);
    if (P.aiming) gap = 1;
    ch.style.setProperty('--ch-gap', Math.round(gap) + 'px');
    if (P.aiming) ch.classList.add('ads'); else ch.classList.remove('ads');
    // 狙击镜 / 机瞄 overlay
    const scoped = !!(P.aiming && !P.dead && w.cat === 'sniper');
    const scEl = $('scope');
    if (scEl) {
      scEl.classList.toggle('on', scoped);
      if (scoped) {
        const scA = $('sc-ammo'); if (scA) scA.textContent = P.ammo;
        const scW = $('sc-wpn'); if (scW) scW.textContent = w.name;
        const scM = $('sc-mag'); if (scM) scM.textContent = (P.zoomLvl >= 2 ? '×4' : '×2');
      }
    }
    const rdEl = $('reddot');
    const hasDot = !!(P.aiming && !P.dead && w.cat !== 'sniper' && w.cat !== 'melee' && w.cat !== 'grenade' && w.cat !== 'knife');
    if (rdEl) rdEl.classList.toggle('on', hasDot);
    ch.style.display = (scoped || hasDot || P.dead) ? 'none' : '';
    const rdl = $('reddot'); if (P.dead && rdl) rdl.classList.remove('on');
    // 换弹进度条
    const rh = $('reload-hint');
    if (P.reloading) {
      const total = P.reloadTotal || P.reloadT || 1;
      const pct = Math.max(0, Math.min(100, (1 - P.reloadT / total) * 100));
      rh.style.display = 'block';
      rh.style.background = 'linear-gradient(90deg, #ffcb5a ' + Math.round(pct) + '%, rgba(30,30,30,0.85) ' + Math.round(pct) + '%)';
    } else rh.style.display = 'none';
    const hm = $('hitmarker');
    if (G.hitmarker > 0) {
      hm.classList.add('on');
      hm.classList.toggle('hs', !!G.headshot);
      hm.classList.toggle('kill', !!G.killMark);
    } else { hm.classList.remove('on'); hm.classList.remove('hs'); hm.classList.remove('kill'); }
    $('damage-flash').style.opacity = (G.damageFlash > 0 ? Math.min(0.95, 0.45 + G.damageFlash * 1.1) : 0);
    // 受击反馈：血条/数字闪红
    if (hw) hw.classList.toggle('hurt', P.hurt > 0);
    // 受击方向指示：屏幕边缘红色弧形箭头，按攻击者方位角实时旋转
    const hd = $('hit-dir');
    if (hd) {
      const arc = hd.querySelector('.hd-arc');
      if (G.hurtDirT > 0) {
        hd.style.transform = 'rotate(' + Math.round((G.hurtAng || 0) * 57.2958) + 'deg)';
        if (arc) arc.style.opacity = String(Math.min(1, G.hurtDirT * 2.4));
      } else if (arc) arc.style.opacity = '0';
    }
    // 闪光弹致盲白屏
    const fb = $('flash-blind');
    if (fb) {
      const bt = G.blindT || 0;
      fb.style.opacity = bt > 0 ? String(Math.min(1, bt / 1.4) * 0.97) : '0';
    }
    // 武器快捷栏
    const wb = $('weapon-bar');
    if (wb) {
      const lo = NS.save.loadout;
      const setSlot = (slot, id, extra) => {
        const el = wb.querySelector('.wb-slot[data-slot="' + slot + '"]');
        if (!el) return;
        const wobj = NS.weapons[id];
        const nm = wobj ? wobj.name : '—';
        el.classList.toggle('active', P.weapon === id || (slot === 'grenade' && wobj && wobj.throw && P.weapon === id));
        const sp = el.querySelector('span'); if (sp) sp.textContent = nm + (extra || '');
        if (wobj) el.style.setProperty('--slot-col', NS.RARITY[wobj.rarity].color);
      };
      setSlot('primary', lo.primary);
      setSlot('secondary', lo.secondary);
      setSlot('melee', lo.melee);
      const gEl = wb.querySelector('.wb-slot[data-slot="grenade"]');
      if (gEl) {
        gEl.classList.toggle('active', !!(w && w.throw));
        const nl = P.nadeList || [];
        const cur = w && w.throw ? w : (nl.length ? NS.weapons[nl[0]] : null);
        const sp = gEl.querySelector('span');
        if (sp) sp.textContent = cur ? (cur.name + ' ×' + nl.length) : '无投掷物';
        gEl.style.setProperty('--slot-col', cur ? NS.RARITY[cur.rarity].color : '#6b7280');
      }
    }
    // 刀战 / 生化角色提示
    const mh = $('melee-hint');
    if (mh) {
      const show = !!G.cfg.meleeOnly || w.cat === 'melee';
      mh.style.display = show ? 'block' : 'none';
      if (show) mh.textContent = (G.cfg.meleeOnly ? '刀战 · ' : '') + '左键轻击 / 右键重击';
    }
    const wbEl = $('weapon-bar');
    if (wbEl) wbEl.classList.toggle('melee-lock', !!G.cfg.meleeOnly);
    if (G.cfg.zombie) {
      const zr = $('zombie-role');
      zr.style.display = 'block';
      const role = P.kind === 'ultimate' ? '终极猎手' : P.kind === 'hunter' ? '幽灵猎手' : P.infected ? (P.kind === 'terminator' ? '终结者' : '幽灵') : '人类';
      zr.textContent = role + '：' + (P.kind === 'ultimate' ? 'G 四连斩 · 左键轻击 / 右键重击' : P.kind === 'hunter' ? '近身击杀彻底消灭幽灵' : P.infected ? '感染所有人类' : '存活到时间结束 · 拾取补给箱可变猎手');
      zr.style.color = P.kind === 'ultimate' ? '#ff8a5a' : P.kind === 'hunter' ? '#ffd45a' : P.infected ? '#8cf24d' : '#ffd98a';
    } else $('zombie-role').style.display = 'none';
  }

  /* ---------- 主循环 ---------- */
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTime) / 1000 || 0.016);
    lastTime = ts;
    fpsAcc += dt; fpsFrames++;
    if (fpsAcc >= 1) { const fl = $('fps-label'); if (fl) fl.textContent = 'FPS ' + Math.round(fpsFrames / fpsAcc); fpsAcc = 0; fpsFrames = 0; }
    if (state === 'playing') { NS.Perf.sample(dt); update(dt); render(dt); }
    if (window.__loopLimit && state === 'playing' && ++window.__loopFrames > window.__loopLimit) { document.title = 'DONE'; return; }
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
    $('lobby').style.display = 'flex';
    $('hud').style.display = 'none';
    lastTime = performance.now();
    requestAnimationFrame(loop);
    // 调试/截图入口：index.html#play-tdm 可直接进对局（跳过大厅）
    if (location.hash && location.hash.indexOf('#play-') === 0) {
      const parts = location.hash.slice(6).split(',');
      const mid = parts[0];
      window.__loopLimit = 40; window.__loopFrames = 0;
      setTimeout(() => {
        NS._afterStart = (G) => {
          if (parts[1] && NS.weapons[parts[1]]) {
            const wid = parts[1], w = NS.weapons[wid], e2 = NS.Modes.__eff(w);
            G.player.weapon = wid; G.player.ammo = e2.mag; G.player.reserve = e2.mag * 4;
            if (parts[2] === 'ads') { G.player.aiming = true; if (w.cat === 'sniper') G.player.zoomLvl = 1; }
          }
          // 调试：第 5 段 sb=显示战绩面板；god=锁血；blind=闪光致盲；hurt=受击方向；perf=打开性能面板
          if (parts[4] === 'sb') setTimeout(() => { if (NS.G) NS.UI.toggleScoreboard(NS.G); }, 420);
          if ((parts[4] || '').indexOf('perf') >= 0) NS.Perf.toggle(true);
          if ((parts[4] || '').indexOf('god') >= 0) { G.player.maxHp = 9999; G.player.hp = 9999; }
          // 调试：pot=把回合计时压到潜能发放点（截图/校验潜能面板）
          if ((parts[4] || '').indexOf('pot') >= 0) G.timeLeft = 149;
          if (parts[4] === 'blind') { G.blindT = 9; G.player.hp = 60; G.player.hurt = 0.16; G.damageFlash = 0.34; G.hurtAng = -1.1; G.hurtDirT = 0.75; }
          // 调试机位：第 6 段 "x:y:ang:pitch" 直接摆放玩家相机（截图巡检地图/地标用）
          if (parts[5]) {
            const c = parts[5].split(':');
            if (!isNaN(+c[0])) G.player.x = +c[0];
            if (!isNaN(+c[1])) G.player.y = +c[1];
            if (c[2] !== undefined && c[2] !== '' && !isNaN(+c[2])) G.player.ang = +c[2];
            if (c[3] !== undefined && c[3] !== '' && !isNaN(+c[3])) G.player.pitch = +c[3];
          }
        };
        NS.startMatch(NS.MODES[mid] ? mid : 'tdm', parts[3] && NS.MAPS[parts[3]] ? parts[3] : 'dust');
      }, 120);
    }
    // 调试/截图入口：index.html#chars 或 #chars-<角色id> 直接打开角色页（3D 预览该角色）
    if (location.hash && location.hash.indexOf('#chars') === 0) {
      const cid = location.hash.slice(6).replace(/^-/, '');
      setTimeout(() => {
        if (cid && NS.Eco && NS.charMap && NS.charMap[cid]) NS.Eco.setChar(cid);
        NS.UI.show('chars');
      }, 160);
    }
    // 调试/截图入口：index.html#wh 直接打开个人仓库（#wh-throw 切到投掷武器页，#wh-all 全部）
    if (location.hash && location.hash.indexOf('#wh') === 0) {
      const sub = location.hash.slice(3).replace(/^-/, '');
      setTimeout(() => {
        NS.UI.show('arsenal');
        if (sub) setTimeout(() => {
          const b = document.querySelector('#screen .wh-ctabs [data-ctab="' + sub + '"]');
          if (b) b.click();
        }, 80);
      }, 160);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
