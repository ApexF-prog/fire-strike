/* ============================================================
 * FireStrike — modes.js
 * 对局流程：开局布阵、玩家战斗、bot 驱动、胜负判定、结算
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Modes = (NS.Modes = {});

  /* 技能修正后的武器有效属性 */
  function effStats(w) {
    const s = { dmg: w.dmg, rpm: w.rpm, mag: w.mag, reload: w.reload, spread: w.spread, range: w.range, pellets: w.pellets, move: w.move, auto: w.auto };
    if (!w.skills) return s;
    if (w.skills.includes('bigmag')) s.mag = Math.round(s.mag * 1.5);
    if (w.skills.includes('fastreload')) s.reload *= 0.6;
    if (w.skills.includes('steady')) s.spread *= 0.5;
    if (w.skills.includes('movespeed')) s.move = Math.min(1.1, s.move * 1.12);
    if (w.skills.includes('ricochet')) s.pellets = Math.round(s.pellets * 1.5);
    return s;
  }

  /* 地图出生点扫描 */
  function findSpawns(map) {
    const h = map.length, w = map[0].length;
    const a = [], b = [];
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (map[y][x] !== 0) continue;
      if (x < w / 2) a.push({ x: x + 0.5, y: y + 0.5 }); else b.push({ x: x + 0.5, y: y + 0.5 });
    }
    return { a, b };
  }
  function pickSpawn(arr) { return NS.pick(arr.length ? arr : [{ x: 2.5, y: 2.5 }]); }
  // 出生点优选：在候选点中挑选周围开阔（3x3 空地最多）的位置，并朝向地图中心
  function pickOpenSpawn(map, arr, toward) {
    if (!arr || !arr.length) return { x: 2.5, y: 2.5, ang: 0 };
    let best = arr[0], bestScore = -1;
    for (let i = 0; i < 26; i++) {
      const s = NS.pick(arr);
      const cx = Math.floor(s.x), cy = Math.floor(s.y);
      let open = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const row = map[cy + dy];
        if (row && row[cx + dx] === 0) open++;
      }
      if (open > bestScore) { bestScore = open; best = s; if (open === 9) break; }
    }
    const out = { x: best.x, y: best.y, ang: 0 };
    if (toward) out.ang = Math.atan2(toward.y - best.y, toward.x - best.x);
    return out;
  }

  /* 开局 */
  Modes.setup = function (modeId, mapId) {
    const cfg = NS.MODES[modeId] || NS.MODES.tdm;
    const mapDef = NS.MAPS[mapId] || NS.MAPS.dust;
    const map = NS.buildMap(mapDef.seed, mapDef.size);
    NS.Engine.setMap(map);
    // 场景掩体（沙袋/路障/军车/岗楼）→ 圆形碰撞体，逻辑与渲染同源
    const props = NS.genProps ? NS.genProps(map, mapId) : [];
    NS.Engine.setProps(props);
    const spawns = findSpawns(map);
    const meleeOnly = !!cfg.meleeOnly;

    const mapMid = { x: map[0].length / 2, y: map.length / 2 };
    const pSpawn = pickOpenSpawn(map, spawns.a, mapMid);
    const _cb = (NS.Eco && NS.Eco.charBonus) ? NS.Eco.charBonus() : { armor: 0, speed: 0 };
    const _maxArmor = 100 + (_cb.armor || 0);
    const G = {
      mode: modeId, cfg, mapId, map, spawns, props, allowRespawn: true,
      player: {
        x: pSpawn.x, y: pSpawn.y, ang: pSpawn.ang || 0, pitch: 0,
        hp: 100, maxHp: 100, armor: _maxArmor, maxArmor: _maxArmor, team: 'a',
        weapon: meleeOnly ? 'knife' : (NS.save.loadout.primary || 'm4a1'),
        ammo: 30, reserve: 120, reloading: false, reloadT: 0, fireCd: 0, switchCd: 0,
        dead: false, respawnT: 0, kills: 0, deaths: 0, infected: false, streak: 0, streakTimer: 0,
        velY: 0, onGround: true, speed: 4.2, flash: 0, hurt: 0, fov: NS.save.settings.fov || 66,
        grenades: 2, aiming: false, lastWeapon: null, inspectT: 0, crouch: false, walk: false, hits: 0, headshots: 0, shotsFired: 0,
      },
      bots: [], score: { a: 0, b: 0 }, timeLeft: cfg.zombie ? (cfg.goalVal || 120) : (cfg.goal === 'kill' ? 180 : (cfg.bomb ? 110 : 120)),
      projectiles: [], bombPlanted: false, bombTimer: 0, bombX: 0, bombY: 0, plantProg: 0, bombTotal: 35,
      bombSites: cfg.bomb ? NS.bombSites(map) : null, bombSite: null, nearSite: null, plantKey: false, defuseProg: 0, defuser: null, bombBeepT: 0,
      pickups: [],
      hitmarker: 0, result: null, ended: false, endTimer: 0,
    };
    // 初始化玩家弹药（用技能修正后的有效弹匣，bigmag 扩容在开局即生效）
    const w = NS.weapons[G.player.weapon];
    const e0 = effStats(w);
    G.player.ammo = e0.mag; G.player.reserve = e0.mag * 4;

    // 生成 bot
    const teamBots = cfg.team ? { a: 3, b: 4 } : { a: 0, b: 7 }; // ffa 全部敌对
    const zombieMode = !!cfg.zombie;
    const botCount = zombieMode ? { human: 4, zombie: 3 } : { human: teamBots.b, zombie: 0 };

    let ai = 0;
    const mkBot = (x, y, team, kind, weapon) => {
      const ww = NS.weapons[weapon];
      const hp = kind === 'zombie' ? 300 : 100;
      const b = NS.Bots.make({ x, y, team, kind, weapon, hp, maxHp: hp, ammo: ww ? ww.mag : 30, speed: kind === 'zombie' ? 3.6 : 3.2 + Math.random() * 0.8 });
      b.name = NS.pick(['孤狼', '猎手', '夜鹰', '血刃', '寒霜', '疾影', '幽灵', '战狼', '铁壁', '天狼', '猎隼', '影刃']) + ai++;
      G.bots.push(b); return b;
    };

    if (zombieMode) {
      // 人类 bot（队友）
      for (let i = 0; i < botCount.human; i++) { const s = pickSpawn(spawns.a); mkBot(s.x, s.y, 'a', 'soldier', NS.Bots.pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'mg']), 1)); }
      // 僵尸 bot（敌方）
      for (let i = 0; i < botCount.zombie; i++) { const s = pickSpawn(spawns.b); mkBot(s.x, s.y, 'b', 'zombie', 'knife'); }
      G.timeLeft = cfg.goalVal;
    } else if (cfg.team) {
      // 队友
      for (let i = 0; i < teamBots.a; i++) { const s = pickSpawn(spawns.a); mkBot(s.x, s.y, 'a', 'soldier', NS.Bots.pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'mg']), 1)); }
      // 敌人
      for (let i = 0; i < botCount.human; i++) { const s = pickSpawn(spawns.b); mkBot(s.x, s.y, 'b', 'soldier', NS.Bots.pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'mg', 'pistol']), 1)); }
    } else {
      // ffa / knife：全敌对，分散出生
      for (let i = 0; i < botCount.human; i++) {
        const s = pickSpawn(i % 2 ? spawns.b : spawns.a);
        const w2 = meleeOnly ? 'knife' : NS.Bots.pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'pistol']), 1);
        mkBot(s.x, s.y, 'b', 'soldier', w2);
      }
      // ffa 给玩家单独团队，其余都是敌人；把玩家视为独立
    }

    // 回调
    G.onKill = (killer, victim, kw) => {
      const vicName = victim && victim.name ? victim.name : '敌人';
      const kName = killer === G.player ? '你' : (killer && killer.name ? killer.name : '敌人');
      const wName = NS.weapons[kw] ? NS.weapons[kw].name : '';
      if (NS.UI && NS.UI.killfeed) NS.UI.killfeed(kName, vicName, wName, { hs: !!G._pendingHead, ally: killer !== G.player && killer && killer.team === G.player.team });
      G._pendingHead = false;
      if (killer === G.player) {
        G.player.kills++;
        G.score.a++;
        NS.save.stats.kills++;
        Eco_inc('kill', 1);
        const wk = NS.weapons[kw] || NS.weapons[G.player.weapon];
        if (wk && wk.skills && wk.skills.includes('vamp')) G.player.hp = Math.min(G.player.maxHp, G.player.hp + 15);
        G.hitmarker = 0.16; G.killMark = true;
        NS.Audio.killConfirm();
        G.player.streak = (G.player.streak || 0) + 1;
        G.player.streakTimer = 10;
        if (NS.UI && NS.UI.streak) NS.UI.streak(G.player.streak);
        if (G.player.streak >= 2) NS.Audio.streakSfx(G.player.streak);
      } else if (killer && killer.team) {
        killer.kills++;
        G.score[killer.team === 'a' ? 'a' : 'b']++;
      }
      if (victim === G.player) { G.player.streak = 0; G.player.streakTimer = 0; }
      // 击杀掉落：弹药箱 / 医疗包 / 防弹衣（生化与刀战不掉落）
      if (victim && victim !== G.player && victim.kind === 'soldier' && !cfg.zombie && !cfg.meleeOnly) {
        if (Math.random() < 0.42) {
          const roll = Math.random();
          let type = 'ammo';
          if (G.player.hp < 55) type = roll < 0.6 ? 'med' : (roll < 0.82 ? 'armor' : 'ammo');
          else type = roll < 0.46 ? 'ammo' : (roll < 0.76 ? 'med' : 'armor');
          G.pickups.push({ x: victim.x, y: victim.y, type: type, ttl: 24, bob: Math.random() * 6.28 });
        }
      }
      if (cfg.zombie) { /* 感染类击杀 */ }
    };
    G.onPlayerHurt = (src) => {
      G.player.hurt = 0.12; G.damageFlash = 0.3;
      // 受击方向：来源相对玩家朝向的角度差 → 上/下/左/右（用于边缘指示）
      if (src && typeof src.x === 'number') {
        const rel = Math.atan2(src.y - G.player.y, src.x - G.player.x) - G.player.ang;
        const relN = NS.angNorm(rel);
        const a = Math.abs(relN);
        G.hurtDir = a < Math.PI / 4 ? 'r' : a > Math.PI * 3 / 4 ? 'l' : (relN > 0 ? 'b' : 't');
        G.hurtDirT = 0.5;
      }
    };
    G.onPlayerDeath = (src) => {
      G.player.dead = true; G.player.deaths++; G.player.respawnT = 3;
      NS.save.stats.deaths++;
      if (cfg.zombie) G.onInfect(src);
      else Eco_inc('death', 0);
    };
    G.onInfect = (src) => {
      // 玩家被感染 → 转为僵尸
      G.player.infected = true;
      G.player.team = 'b';
      G.player.maxHp = 300; G.player.hp = 300;
      G.player.weapon = 'knife'; G.player.ammo = 0; G.player.reserve = 0;
    };
    G.onBotInfect = (zombie, human) => {
      if (human.dead) return;
      human.kind = 'zombie'; human.team = 'b'; human.maxHp = 300; human.hp = 300; human.weapon = 'knife';
    };

    NS.G = G;
    NS.Audio.playMusic(cfg.zombie ? 'lobby' : 'battle');
    return G;
  };
  function Eco_inc(t, n) { NS.Eco.trackMission(t, n); NS.Eco.activityProgress(t, n); }

  /* ---------- 玩家武器逻辑 ---------- */
  function playerFire(G, dt) {
    const P = G.player;
    if (P.dead || P.reloading || P.switchCd > 0 || P.fireCd > 0) return;
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    const s = effStats(w);

    if (w.throw) { // 投掷
      if (P.grenades <= 0) { NS.Audio.empty(); return; }
      P.grenades--;
      const dirX = Math.cos(P.ang), dirY = Math.sin(P.ang);
      G.projectiles.push({ x: P.x + dirX * 0.5, y: P.y + dirY * 0.5, dirX, dirY, dist: 0, maxDist: s.range, dmg: w.dmg, fuse: 0.9, team: P.team });
      P.fireCd = 0.8;
      NS.Audio.click();
      return;
    }
    if (P.ammo <= 0) { NS.Audio.empty(); P.reloading = true; P.reloadT = s.reload; P.reloadTotal = s.reload; return; }

    P.fireCd = 60 / s.rpm;
    P.ammo--;
    P.flash = 0.06;
    P.shotsFired = (P.shotsFired || 0) + 1;
    // 后坐力 + 弹道散布（CF 手感核心）
    if (NS.addRecoil) NS.addRecoil(w);
    if (NS.Render3D && NS.Render3D.tracer) NS.Render3D.tracer(P.x, P.y, P.ang, P.pitch);
    if (NS.Render3D && NS.Render3D.impact && w.cat !== 'melee') NS.Render3D.impact(P.x, P.y, P.ang, P.pitch, s.range);
    if (w.cat === 'melee') NS.Audio.meleeSwing();
    else NS.Audio.gunshot({ pitch: NS.rnd(-1, 1), kind: w.cat, dist: 0, vol: 0.8 });
    const burst = w.skills && w.skills.includes('burst') ? 3 : 1;
    for (let b = 0; b < burst; b++) shootOnce(G, P, w, s);
  }

  function shootOnce(G, P, w, s) {
    // 命中判定：找最近且在弹道锥形内的敌人
    let hit = null, hd = 1e9;
    for (const bot of G.bots) {
      if (bot.dead) continue;
      if (cfg(G).zombie) { if (bot.team === P.team) continue; } else if (bot.team === P.team) continue;
      const d = NS.dist(P.x, P.y, bot.x, bot.y);
      if (d > s.range) continue;
      const ang = Math.atan2(bot.y - P.y, bot.x - P.x);
      const diff = Math.abs(NS.angNorm(ang - P.ang));
      // 弹道锥：静态最准，移动扩大（文档 5.1.1）
      const moving = !!NS._moving;
      const bloomNow = NS.getBloom ? NS.getBloom() : 0;
      let spreadMul = 1;
      if (moving) spreadMul = 3;           // 移动射击散布 x3
      if (!P.onGround) spreadMul = 5;      // 跳跃射击 x5
      if (P.crouch) spreadMul = 0.7;       // 蹲伏 -30%
      const aimMul = P.aiming ? 0.35 : 1;
      const cone = (w.cat === 'melee' ? 0.5 : (s.spread * 6 + bloomNow * 0.15) * spreadMul * aimMul + 0.02);
      if (diff > cone) continue;
      if (!NS.Engine.lineClear(P.x, P.y, bot.x, bot.y)) continue;
      if (d < hd) { hd = d; hit = bot; }
    }
    if (!hit) return;
    let dmg = s.dmg * (0.9 + Math.random() * 0.2);
    // 暴击 / 爆头
    let isCrit = false, isHead = false;
    if (w.cat !== 'melee') {
      const headChance = 0.1 + (w.skills && w.skills.includes('crit') ? 0.25 : 0);
      if (Math.random() < headChance) { isCrit = true; dmg *= 2; }
      if (Math.random() < (0.08 + (w.skills && w.skills.includes('headshot') ? 0.2 : 0))) { isHead = true; dmg *= (w.skills && w.skills.includes('headshot') ? 2 : 1.6); }
    }
    G._pendingHead = isHead || isCrit;
    P.hits = (P.hits || 0) + 1;
    if (isHead || isCrit) P.headshots = (P.headshots || 0) + 1;
    NS.Bots.applyDamage(hit, Math.round(dmg), P, G);
    if (w.skills && w.skills.includes('lifesteal')) P.hp = Math.min(P.maxHp, P.hp + Math.round(dmg * 0.08));
    G.hitmarker = 0.08; G.killMark = false;
    G.headshot = isHead || isCrit; // 爆头/暴击时 HUD 命中标记变金色
    if (w.cat === 'melee') NS.Audio.meleeHit(); else NS.Audio.hitmark(isHead || isCrit);
    if (isHead) Eco_inc('headshot', 1);
    if (w.cat === 'melee' || w.cat === 'knife') Eco_inc('knifeKill', 0); // 击杀在 onKill 记
  }
  function cfg(G) { return G.cfg; }

  /* 切枪 */
  Modes.switchWeapon = function (slot) {
    const G = NS.G; if (!G || G.player.dead) return;
    let id;
    if (slot === 'grenade') id = 'gr_0'; // 高爆手雷
    else id = NS.save.loadout[slot];
    if (!id || !NS.weapons[id]) return;
    if (G.player.weapon === id) return;
    G.player.lastWeapon = G.player.weapon;
    const w = NS.weapons[id];
    G.player.weapon = id;
    G.player.aiming = false;
    if (w.throw) { G.player.ammo = G.player.grenades; G.player.reserve = 0; }
    else { const e = effStats(w); G.player.ammo = e.mag; G.player.reserve = e.mag * 4; }
    G.player.reloading = false;
    G.player.switchCd = w.skills && w.skills.includes('fastdraw') ? 0.15 : 0.3;
    NS.Audio.switchW();
  };

  /* Q 快速切枪（切回上一个武器） */
  Modes.quickSwitch = function () {
    const G = NS.G; if (!G || G.player.dead) return;
    const last = G.player.lastWeapon;
    if (!last || !NS.weapons[last] || last === G.player.weapon) return;
    G.player.lastWeapon = G.player.weapon;
    const w = NS.weapons[last];
    G.player.weapon = last;
    G.player.aiming = false;
    if (w.throw) { G.player.ammo = G.player.grenades; G.player.reserve = 0; }
    else { const e = effStats(w); G.player.ammo = e.mag; G.player.reserve = e.mag * 4; }
    G.player.reloading = false;
    G.player.switchCd = w.skills && w.skills.includes('fastdraw') ? 0.15 : 0.3;
    NS.Audio.switchW();
  };

  /* 右键开镜 */
  Modes.aim = function (flag) {
    const G = NS.G; if (!G || G.player.dead) return;
    G.player.aiming = !!flag;
    NS.Audio.click();
  };

  /* F 检视武器（视觉动画占位） */
  Modes.inspect = function () {
    const G = NS.G; if (!G || G.player.dead) return;
    G.player.inspectT = 1.2;
    NS.Audio.switchW();
  };

  /* 投掷手雷 */
  Modes.throwGrenade = function () {
    const G = NS.G; if (!G) return;
    const P = G.player;
    if (P.dead || P.grenades <= 0) { NS.Audio.empty(); return; }
    P.grenades--;
    const dirX = Math.cos(P.ang), dirY = Math.sin(P.ang);
    G.projectiles.push({ x: P.x + dirX * 0.5, y: P.y + dirY * 0.5, dirX, dirY, dist: 0, maxDist: 9, dmg: 90, fuse: 1.4, team: P.team });
    NS.Audio.click();
  };

  /* 按住 E 安放 C4（松开取消，进度回落） */
  Modes.plant = function (flag) { const G = NS.G; if (G) G.plantKey = flag !== false; };

  /* 暴露有效属性计算给 HUD 使用 */
  Modes.__eff = effStats;

  /* 换弹 */
  function reload(G) {
    const P = G.player;
    if (P.reloading || P.dead) return;
    const w = NS.weapons[P.weapon]; if (!w || w.mag <= 0) return;
    const e = effStats(w);
    if (P.reserve <= 0 || P.ammo >= e.mag) return;
    P.reloading = true;
    P.reloadT = e.reload; P.reloadTotal = e.reload;
    NS.Audio.reload();
  }

  /* ---------- 主更新 ---------- */
  Modes.update = function (dt) {
    const G = NS.G; if (!G) return;
    const P = G.player;
    const cfgv = G.cfg;
    if (G.hitmarker > 0) { G.hitmarker -= dt; if (G.hitmarker <= 0) { G.headshot = false; G.killMark = false; } }
    if (G.damageFlash > 0) G.damageFlash -= dt;
    if (G.hurtDirT > 0) G.hurtDirT -= dt;
    if (P.flash > 0) P.flash -= dt;
    if (P.hurt > 0) P.hurt -= dt;
    if (P.fireCd > 0) P.fireCd -= dt;
    if (P.switchCd > 0) P.switchCd -= dt;
    if (P.inspectT > 0) P.inspectT -= dt;
    if (P.streakTimer > 0) { P.streakTimer -= dt; if (P.streakTimer <= 0) P.streak = 0; }

    // 换弹完成
    if (P.reloading) {
      P.reloadT -= dt;
      if (P.reloadT <= 0) {
        const w = NS.weapons[P.weapon];
        const mag = effStats(w).mag; // bigmag 扩容后弹匣容量
        const need = mag - P.ammo;
        const take = Math.min(need, P.reserve);
        P.ammo += take; P.reserve -= take;
        P.reloading = false;
      }
    }

    // 玩家死亡重生
    if (P.dead) {
      P.respawnT -= dt;
      if (P.respawnT <= 0 && G.allowRespawn) {
        const s = pickOpenSpawn(G.map, G.spawns[P.infected ? 'b' : 'a'], { x: G.map[0].length / 2, y: G.map.length / 2 });
        P.x = s.x; P.y = s.y; P.ang = s.ang || 0; P.dead = false; P.hp = P.maxHp; P.armor = P.maxArmor || 100;
        const w = NS.weapons[P.weapon]; const e = effStats(w);
        P.ammo = e.mag; P.reserve = e.mag * 4; P.reloading = false;
      }
    }

    // 跳跃为纯视觉效果，由 main.js 处理（此处不做物理位移）

    // bot 更新
    NS.Bots.update(dt, G);

    // 战场补给：旋转展示、超时消失、玩家靠近拾取
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      pk.ttl -= dt;
      if (pk.ttl <= 0) { G.pickups.splice(i, 1); continue; }
      if (P.dead) continue;
      if (NS.dist(P.x, P.y, pk.x, pk.y) < 0.95) {
        let got = '';
        if (pk.type === 'ammo') {
          const w = NS.weapons[P.weapon]; const e = effStats(w);
          const add = Math.max(e.mag, 24);
          P.reserve = Math.min(e.mag * 6, P.reserve + add);
          got = '弹药补给 +' + add;
        } else if (pk.type === 'med') {
          if (P.hp >= P.maxHp) continue;
          P.hp = Math.min(P.maxHp, P.hp + 35); got = '医疗包 生命 +35';
        } else {
          if ((P.armor || 0) >= (P.maxArmor || 100)) continue;
          P.armor = Math.min(P.maxArmor || 100, (P.armor || 0) + 50); got = '防弹衣 护甲 +50';
        }
        NS.Audio.pickup();
        if (NS.UI && NS.UI.toast) NS.UI.toast(got);
        Eco_inc('pickup', 1);
        G.pickups.splice(i, 1);
      }
    }

    // 投射物（手雷）
    const dropProjectile = (idx) => {
      const pr = G.projectiles[idx];
      if (NS.Render3D && NS.Render3D.removeProjectile) NS.Render3D.removeProjectile(pr);
      G.projectiles.splice(idx, 1);
    };
    for (let i = G.projectiles.length - 1; i >= 0; i--) {
      const pr = G.projectiles[i];
      // 手雷引信：倒计时到点即引爆（即使未撞墙/未达最大距离）
      if (pr.fuse > 0) {
        pr.fuse -= dt;
        if (pr.fuse <= 0) { explode(G, pr); dropProjectile(i); continue; }
      }
      const step = 14 * dt;
      let moved = 0;
      for (let k = 0; k < 4 && moved < step; k++) {
        const inc = Math.min(0.08, step - moved);
        const nx = pr.x + pr.dirX * inc, ny = pr.y + pr.dirY * inc;
        if (!NS.Engine.canMove(nx, ny, 0.1) || pr.dist + inc >= pr.maxDist) { explode(G, pr); dropProjectile(i); break; }
        pr.x = nx; pr.y = ny; pr.dist += inc; moved += inc;
      }
    }

    // 爆破模式
    if (cfgv.bomb) updateBomb(G, dt);

    // 倒计时（C4 已安放后由炸弹倒计时接管）
    if (!(cfgv.bomb && G.bombPlanted)) {
      G.timeLeft -= dt;
      if (G.timeLeft <= 0) G.timeLeft = 0;
    }

    checkEnd(G);
  };

  function explode(G, pr) {
    NS.Audio.explode(NS.dist(G.player.x, G.player.y, pr.x, pr.y));
    if (NS.Render3D) NS.Render3D.explode(pr.x, pr.y);
    const radius = 4;
    for (const bot of G.bots) {
      if (bot.dead) continue;
      const d = NS.dist(pr.x, pr.y, bot.x, bot.y);
      if (d < radius) NS.Bots.applyDamage(bot, Math.round(pr.dmg * (1 - d / radius)), G.player, G);
    }
    if (NS.dist(pr.x, pr.y, G.player.x, G.player.y) < radius && pr.team !== G.player.team) {
      G.player.hp -= Math.round(pr.dmg * 0.6);
    }
  }

  function updateBomb(G, dt) {
    const P = G.player;
    const sites = G.bombSites || NS.bombSites(G.map);
    if (!G.bombPlanted) {
      // 玩家（潜伏者）寻找所在包点
      let near = null;
      for (const k of ['a', 'b']) {
        const s = sites[k];
        if (s && NS.dist(P.x, P.y, s.x, s.y) < 2.6) near = { k: k, s: s };
      }
      G.nearSite = near ? near.k.toUpperCase() : null;
      if (near && !P.dead && P.team === 'a') {
        if (G.plantKey) {
          if (G.plantProg === 0) NS.Audio.plantStart();
          G.plantProg += dt;
          if (G.plantProg >= 3.2) {
            G.plantProg = 0; G.plantKey = false;
            G.bombPlanted = true; G.bombSite = near.k; G.bombX = near.s.x; G.bombY = near.s.y;
            G.bombTimer = G.bombTotal; G.bombBeepT = 1; G.defuseProg = 0; G.defuser = null;
            NS.Audio.plantDone();
            NS.Audio.bombBeep();
            if (NS.UI && NS.UI.banner) NS.UI.banner('C4 已安放', '包点 ' + G.bombSite + ' · 守住直到引爆', 'win', 2200);
            if (NS.UI && NS.UI.killfeed) NS.UI.killfeed('你', 'C4 已安放 · 包点 ' + G.bombSite, '爆破', { ally: true });
            Eco_inc('bombPlant', 1);
          }
        } else if (G.plantProg > 0) G.plantProg = Math.max(0, G.plantProg - dt * 2.5);
      } else if (G.plantProg > 0) G.plantProg = Math.max(0, G.plantProg - dt * 2.5);
    } else {
      G.nearSite = null;
      G.bombTimer -= dt;
      // 滴答声：最后 10 秒加速
      G.bombBeepT -= dt;
      if (G.bombBeepT <= 0) {
        const urgent = G.bombTimer <= 10;
        G.bombBeepT = G.bombTimer > 10 ? 1 : Math.max(0.14, G.bombTimer / 10 * 0.55 + 0.12);
        NS.Audio.bombBeep(urgent);
      }
      // 防守方 bot 拆包：最近的一名防守者贴近 C4 持续 5 秒即拆除
      let defuser = null, dd = 1e9;
      for (const b of G.bots) {
        if (b.dead || b.team !== 'b' || b.kind === 'zombie') continue;
        const d = NS.dist(b.x, b.y, G.bombX, G.bombY);
        if (d < dd) { dd = d; defuser = b; }
      }
      if (defuser && dd < 1.35) {
        if (G.defuseProg === 0) {
          NS.Audio.plantStart();
          if (NS.UI && NS.UI.banner) NS.UI.banner('对方正在拆除 C4', '回防！还剩 ' + Math.ceil(G.bombTimer) + ' 秒', 'lose', 1600);
        }
        G.defuser = defuser; G.defuseProg += dt;
        G.defuseBeepT = (G.defuseBeepT || 0) - dt;
        if (G.defuseBeepT <= 0) { G.defuseBeepT = 0.42; NS.Audio.bombBeep(false); }
        if (G.defuseProg >= 5) {
          G.bombDefused = true; G.result = 'lose'; G.ended = true;
          NS.Audio.bombDefused();
          if (NS.UI && NS.UI.banner) NS.UI.banner('C4 已被拆除', '防守方获胜', 'lose', 2200);
        }
      } else { G.defuser = null; G.defuseProg = Math.max(0, G.defuseProg - dt * 1.5); }
      // 引爆
      if (!G.ended && G.bombTimer <= 0) {
        G.bombTimer = 0;
        const bx = G.bombX, by = G.bombY;
        NS.Audio.explode(NS.dist(P.x, P.y, bx, by));
        if (NS.Render3D && NS.Render3D.bombExplode) NS.Render3D.bombExplode(bx, by);
        G.damageFlash = 0.9; G.bombFlash = 1;
        const R = 9;
        for (const b of G.bots) {
          if (b.dead) continue;
          const d = NS.dist(b.x, b.y, bx, by);
          if (d < R) NS.Bots.applyDamage(b, 500, P, G);
        }
        if (P.team === 'a') { G.result = 'win'; G.ended = true; if (NS.UI && NS.UI.banner) NS.UI.banner('C4 引爆', '目标已被摧毁 · 潜伏者获胜', 'win', 2400); }
        else if (!P.dead && NS.dist(P.x, P.y, bx, by) < R) { P.hp = 0; G.onPlayerDeath && G.onPlayerDeath(null); }
        Eco_inc('bombExplode', 1);
      }
    }
  }

  /* 胜负判定 */
  function checkEnd(G) {
    if (G.ended) { if (G.endTimer > 0) G.endTimer -= 1 / 60; return; }
    const cfgv = G.cfg;
    const aliveA = G.bots.filter(b => !b.dead && b.team === 'a').length + (G.player.dead || G.player.team !== 'a' ? 0 : 1);
    const aliveB = G.bots.filter(b => !b.dead && b.team === 'b').length + (G.player.team === 'b' && !G.player.dead ? 1 : 0);

    if (cfgv.zombie) {
      const zombies = G.bots.filter(b => b.kind === 'zombie' && !b.dead).length + (G.player.infected ? 1 : 0);
      const humans = G.bots.filter(b => b.kind === 'soldier' && b.team === 'a' && !b.dead).length + (G.player.infected ? 0 : 1);
      if (zombies === 0) { G.result = G.player.infected ? 'lose' : 'win'; G.ended = true; }
      else if (humans === 0) { G.result = G.player.infected ? 'win' : 'lose'; G.ended = true; }
      else if (G.timeLeft <= 0) { G.result = G.player.infected ? 'lose' : 'win'; G.ended = true; } // 时间到人类存活=胜；玩家已感染(僵尸方)则判负
      return;
    }
    const goal = cfgv.goalVal;
    if (cfgv.goal === 'kill') {
      if (cfgv.team) {
        if (G.score.a >= goal) { G.result = 'win'; G.ended = true; }
        else if (G.score.b >= goal) { G.result = 'lose'; G.ended = true; }
      } else {
        // ffa/knife：以玩家击杀数或最高击杀判定
        if (G.player.kills >= goal) { G.result = 'win'; G.ended = true; }
        else if (G.timeLeft <= 0) { G.result = G.player.kills >= goal * 0.5 ? 'win' : 'lose'; G.ended = true; }
        else { const topBot = Math.max(0, ...G.bots.map(b => b.kills)); if (topBot >= goal) { G.result = 'lose'; G.ended = true; } }
      }
      if (!G.ended && G.timeLeft <= 0) { G.result = G.score.a >= G.score.b ? 'win' : 'lose'; G.ended = true; }
    }
    if (cfgv.bomb) {
      // 爆破模式：防守方全灭 → 潜伏者胜；未下包时进攻方全灭或超时 → 防守方胜
      if (G.bombDefused) { G.result = 'lose'; G.ended = true; }
      else if (aliveB === 0) { G.result = 'win'; G.ended = true; }
      else if (aliveA === 0 && !G.bombPlanted) { G.result = 'lose'; G.ended = true; }
      else if (G.timeLeft <= 0 && !G.bombPlanted) { G.result = 'lose'; G.ended = true; }
    }
  }

  /* 结算 */
  Modes.finish = function () {
    const G = NS.G; if (!G || G.finished) return null;
    G.finished = true;
    const won = G.result === 'win';
    const r = NS.Eco.rewardMatch(G.mode, won, G.player.kills, G.cfg.goalVal - G.timeLeft + 1);
    if (G.cfg.ranked) r.rankChange = NS.Eco.applyRankResult(won);
    NS.Audio[won ? 'win' : 'lose']();
    const acc = G.player.shotsFired ? Math.min(100, Math.round((G.player.hits || 0) / G.player.shotsFired * 100)) : 0;
    return { won, kills: G.player.kills, deaths: G.player.deaths, headshots: G.player.headshots || 0, accuracy: acc, ...r, result: G.result };
  };

  /* 玩家开火/换弹对外接口 */
  Modes.fire = function () { const G = NS.G; if (G) playerFire(G, 1 / 60); };
  Modes.reload = function () { const G = NS.G; if (G) reload(G); };
})();
