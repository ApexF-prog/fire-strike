/* ============================================================
 * FireStrike — entities.js
 * 人机 bot AI、投射物、命中判定
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Bots = (NS.Bots = {});
  const BOT_NAMES = ['孤狼', '猎手', '独行者', '夜鹰', '血刃', '雷霆', '寒霜', '疾影', '幽灵', '战狼', '铁壁', '疾风', '影刃', '赤瞳', '天狼', '猎隼'];

  Bots.make = function (o) {
    // 每名 Bot 分配一名英雄角色（外观/头饰/背饰/配色各不相同，游戏内一眼辨别）
    const _cs = NS.CHARACTERS || [];
    const _ch = _cs.length ? _cs[Math.floor(Math.random() * _cs.length)] : null;
    return Object.assign({
      id: 'bot_' + Math.random().toString(36).slice(2, 8),
      charId: _ch ? _ch.id : '', charName: _ch ? _ch.name : '',
      x: 0, y: 0, ang: 0, hp: 100, maxHp: 100, team: 'b',
      kind: 'soldier', weapon: 'rifle_1', name: NS.pick(BOT_NAMES),
      state: 'wander', target: null, cooldown: 0, reloadT: 0, ammo: 30,
      speed: 3.2, respawnT: 0, flash: 0, hurt: 0, dead: false, infected: false,
      kills: 0, deaths: 0, headshots: 0, dmgDealt: 0, deathAnim: 0,
      stunT: 0, crouchT: 0, crouch: false, jumpT: 0, aiT: 0, strafeT: 0,
      shieldT: 0, shieldCd: 0, noRespawn: false, role: '',
      // 战术状态：反应延迟 / 点射停顿 / 掩体躲避 / 侧翼包抄 / 脚步累计
      reactT: 0, burstLeft: 0, pauseT: 0, hideT: 0, tacCd: 0, cover: null,
      flankDir: 0, flankT: 0, stepAcc: 0, _lastTarget: null,
    }, o);
  };

  /* 给 bot 分配武器（按品质池） */
  function pickWeapon(cat, minRarity) {
    const pool = NS.weaponList.filter(w => w.cat === cat && w.rarity >= (minRarity || 0) && !w.throw);
    return (NS.pick(pool) || NS.weapons.rifle_1).id;
  }

  /* 目标选择：返回敌方实体（bot 或玩家）
   * 团队模式：跳过同队；个人/刀战(ffa)：除自己外人人皆敌，实现真正全员混战 */
  function nearestEnemy(bot, G) {
    let best = null, bd = 1e9;
    const teamMode = !!G.cfg.team;
    // 刚受击：优先锁定攻击者（反击/警觉）
    if (bot.hurt > 0 && bot.lastHitBy && !bot.lastHitBy.dead && bot.lastHitBy !== bot) {
      const a = bot.lastHitBy;
      const sameTeam = teamMode && a !== G.player && a.team === bot.team;
      if (!sameTeam) return a;
    }
    const check = (e) => {
      if (!e || e.dead || e === bot) return;
      if (teamMode && e.team === bot.team) return;
      const d = NS.dist(bot.x, bot.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    };
    for (const b of G.bots) check(b);
    if (G.player && !G.player.dead && G.player.team !== bot.team) check(G.player);
    return best;
  }

  /* 移动：朝目标推进 + 撞墙滑动 */
  function moveToward(bot, tx, ty, dt) {
    let dx = tx - bot.x, dy = ty - bot.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.01) return;
    dx /= d; dy /= d;
    const step = bot.speed * dt * (bot.crouch ? 0.55 : 1);
    // 直接尝试
    if (NS.Engine.canMove(bot.x + dx * step, bot.y + dy * step)) {
      bot.x += dx * step; bot.y += dy * step;
    } else {
      // 滑动：X 或 Y 单轴
      if (NS.Engine.canMove(bot.x + dx * step, bot.y)) bot.x += dx * step;
      else if (NS.Engine.canMove(bot.x, bot.y + dy * step)) bot.y += dy * step;
      else { // 随机绕行
        const a = Math.random() * Math.PI * 2;
        if (NS.Engine.canMove(bot.x + Math.cos(a) * step, bot.y + Math.sin(a) * step)) { bot.x += Math.cos(a) * step; bot.y += Math.sin(a) * step; }
      }
    }
    bot.ang = Math.atan2(dy, dx);
  }

  /* 掩体搜索：在 bot 周围环形采样可站立点，要求被威胁方向的墙体/掩体挡住视线
   *  返回最近的合格点 {x,y}，找不到返回 null（纯逻辑，依赖 NS.Engine） */
  function findCover(bot, threat) {
    if (!bot || !threat || typeof threat.x !== 'number') return null;
    let best = null, bs = 1e9;
    const rings = [1.6, 2.6, 3.6, 4.8];
    for (let ri = 0; ri < rings.length; ri++) {
      const r = rings[ri];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 + ri * 0.26;
        const cx = bot.x + Math.cos(a) * r, cy = bot.y + Math.sin(a) * r;
        if (!NS.Engine.canMove(cx, cy, 0.3)) continue;
        // 必须处于威胁的视线之外（墙/圆形掩体遮挡）
        if (NS.Engine.lineClear(threat.x, threat.y, cx, cy)) continue;
        const score = NS.dist(bot.x, bot.y, cx, cy) + NS.dist(cx, cy, threat.x, threat.y) * 0.08;
        if (score < bs) { bs = score; best = { x: cx, y: cy }; }
      }
    }
    return best;
  }
  Bots.__findCover = findCover;

  /* 开火：bot → 目标命中判定 */
  function botFire(bot, target, G) {
    if (bot.stunT > 0) return; // 被闪光弹致盲
    const w = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
    const isMelee = w.cat === 'melee';
    if (bot.reloadT > 0) return;
    // 近战 Bot：军刀 mag=0 不走弹药/换弹逻辑（此前永远卡在空仓 return，刀战 Bot 不会攻击）
    if (!isMelee) {
      if (bot.ammo <= 0) { bot.reloadT = w.reload; bot.ammo = w.mag; NS.Audio.reload(); return; }
      bot.ammo--;
    }
    bot.cooldown = 60 / w.rpm;
    // 连发武器点射节奏：打 4~7 发后短暂停顿（压枪/转移目标），避免无脑长按扫射
    if (!isMelee && w.auto) {
      if (!bot.burstLeft || bot.burstLeft <= 0) bot.burstLeft = 4 + Math.floor(Math.random() * 4);
      bot.burstLeft--;
      if (bot.burstLeft <= 0) bot.pauseT = 0.28 + Math.random() * 0.42;
    }
    bot.flash = 0.06;
    const d = NS.dist(bot.x, bot.y, target.x, target.y);
    if (isMelee) { if (NS.Audio.meleeSwing) NS.Audio.meleeSwing(); }
    else {
      NS.Audio.gunshot({ pitch: NS.rnd(-2, 2), kind: w.cat, dist: d, vol: 0.5 });
      // 曳光弹道 + 枪口焰：从 Bot 枪口射向目标（玩家可见「谁在打我」）
      if (NS.Render3D && NS.Render3D.botTracer) NS.Render3D.botTracer(bot.x, bot.y, bot.ang, target.x, target.y, bot);
    }
    // 命中概率随距离/弹道扩散衰减；烟雾遮挡时命中率大幅降低
    // 第十三轮平衡：整体命中率下调（旧值上限 0.92 体感像锁头），远距离衰减更明显
    let acc = NS.clamp(0.64 - (d / w.range) * 0.52 - w.spread * 3, 0.07, 0.60);
    if (NS.Modes && NS.Modes.__smokeBlocks && NS.Modes.__smokeBlocks(G, bot.x, bot.y, target.x, target.y)) acc *= 0.22;
    for (let p = 0; p < w.pellets; p++) {
      if (Math.random() < acc) {
        let dmg = w.dmg;
        if (w.hidden && (target.kind === 'zombie' || target.kind === 'terminator')) dmg *= 1.7;
        if (Math.random() < 0.05) { dmg *= 1.5; bot._hsPending = true; } // bot 偶发爆头
        if (target === G.player) dmg *= 0.62; // Bot 对玩家伤害衰减，避免一照面就被秒
        applyDamage(target, dmg, bot, G);
        bot._hsPending = false;
      }
    }
  }

  /* 统一伤害入口 */
  function applyDamage(target, dmg, src, G) {
    if (!target || target.dead) return;
    // 出生保护（爆破回合开局 3 秒无敌）：玩家受保护期间免疫一切伤害
    if (target === G.player && (G.player.protectT || 0) > 0) return;
    // 终结者护盾：开启时伤害大幅降低
    if (target.kind === 'terminator' && target.shieldT > 0) dmg *= 0.32;
    // 幽灵方潜能：硬化躯体 / 终结者的恩赐（玩家为幽灵时）
    if (target === G.player && G.player.infected) {
      if (G._zHard) dmg *= G._zHard;
      if (G._zShield && G._pShieldT > 0) dmg *= 0.5;
    }
    // 敌方 bot 潜能成长
    if (target !== G.player && G._botPotBuff && (target.kind === 'zombie' || target.kind === 'terminator')) dmg *= (1 - G._botPotBuff);
    if (target === G.player && (G.player.armor || 0) > 0) {
      const absorb = Math.min(G.player.armor, Math.ceil(dmg * 0.5));
      G.player.armor -= absorb;
      dmg -= absorb;
      if (absorb > 0 && NS.Audio.armorHit) NS.Audio.armorHit();
    }
    target.hp -= dmg;
    target.hurt = 0.1 * (target === G.player ? 1 : 1.6); // bot 受击硬直略长，便于观察受击反馈
    if (target !== G.player && src) {
      target.lastHitBy = src;
      src.dmgDealt = (src.dmgDealt || 0) + Math.round(dmg);
      if (src !== G.player && src._hsPending) src.headshots = (src.headshots || 0) + 1;
    }
    if (NS.Render3D) NS.Render3D.hit(target.x, target.y);
    if (target === G.player) { NS.Audio.hurt(); if (G.onPlayerHurt) G.onPlayerHurt(src); }
    if (target.hp <= 0) {
      target.hp = 0;
      if (target === G.player) { if (G.onPlayerDeath) { G.onPlayerDeath(src); } return; }
      // 生化：普通人类士兵被幽灵击倒 → 立即感染为幽灵（猎手/终极猎手免疫，不记击杀）
      if (G.cfg && G.cfg.zombie && src && (src.kind === 'zombie' || src.kind === 'terminator') && target.kind === 'soldier' && G.onBotInfect) {
        G.onBotInfect(src, target);
        return;
      }
      Bots.kill(target, src, G);
    }
  }

  Bots.kill = function (bot, killer, G) {
    bot.dead = true;
    bot.deathAnim = 0.6;
    bot.deaths = (bot.deaths || 0) + 1;
    bot.crouch = false; bot.crouchT = 0; bot.jumpT = 0; bot.stunT = 0;
    bot.respawnT = 2.5; // 死亡后延迟 2.5 秒重生：重生后 respawnT 残留负值会让下次死亡瞬间复活
    bot.hp = 0;
    const kw = killer && (killer === G.player ? G.player.weapon : killer.weapon);
    if (G.onKill) G.onKill(killer, bot, kw);
    NS.Audio.kill();
  };

  /* 重生 */
  function respawn(bot, G) {
    // 猎手近战彻底击杀的幽灵不再复活（CF 终结者规则）
    if (bot.noRespawn) return;
    const spawns = G.spawns || [];
    const s = NS.pick(spawns[bot.team] || spawns.b || [{ x: 2, y: 2 }]);
    bot.x = s.x + NS.rnd(-0.5, 0.5); bot.y = s.y + NS.rnd(-0.5, 0.5);
    // 生化：幽灵猎手 / 终极猎手阵亡后以人类士兵身份重返战场（猎手不会变异成幽灵，避免无限猎手）
    if (G.cfg.zombie && (bot.kind === 'hunter' || bot.kind === 'ultimate')) {
      bot.kind = 'soldier'; bot.role = 'soldier'; bot.team = 'a'; bot.maxHp = 100; bot.shieldT = 0;
    }
    bot.dead = false; bot.hp = bot.maxHp; bot.ammo = NS.weapons[bot.weapon] ? NS.weapons[bot.weapon].mag : 30;
    bot.reloadT = 0; bot.cooldown = 0; bot.deathAnim = 0;
    bot.reactT = 0; bot.burstLeft = 0; bot.pauseT = 0; bot.hideT = 0; bot.tacCd = 0; bot.cover = null;
    bot.flankT = 0; bot.stepAcc = 0; bot._lastTarget = null; bot._px = undefined; bot._py = undefined;
    // 根因修复：此前无条件随机发枪，刀战 Bot 重生后拿枪射击
    if (G.cfg.meleeOnly) bot.weapon = 'knife';
    else if (bot.kind === 'hunter') bot.weapon = 'hunter_blade';
    else if (bot.kind === 'ultimate') bot.weapon = 'ultimate_blade';
    else if (bot.kind === 'zombie' || bot.kind === 'terminator') bot.weapon = 'knife';
    else if (bot.kind === 'soldier') bot.weapon = pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'mg', 'pistol']), Math.random() < 0.3 ? 2 : 0);
  }

  /* AI 主更新 */
  Bots.update = function (dt, G) {
    for (const bot of G.bots) {
      if (bot.flash > 0) bot.flash -= dt;
      if (bot.hurt > 0) bot.hurt -= dt;
      if (bot.cooldown > 0) bot.cooldown -= dt;
      if (bot.reloadT > 0) { bot.reloadT -= dt; }
      if (bot.stunT > 0) bot.stunT -= dt;
      if (bot.crouchT > 0) { bot.crouchT -= dt; if (bot.crouchT <= 0) bot.crouch = false; }
      if (bot.jumpT > 0) bot.jumpT -= dt;
      if (bot.reactT > 0) bot.reactT -= dt;
      if (bot.pauseT > 0) bot.pauseT -= dt;
      if (bot.tacCd > 0) bot.tacCd -= dt;
      if (bot.flankT > 0) bot.flankT -= dt;
      // 掩体躲避计时结束：解锁掩体并短暂停顿后探头（反应延迟）
      if (bot.hideT > 0) {
        bot.hideT -= dt;
        if (bot.hideT <= 0) { bot.hideT = 0; bot.cover = null; bot.crouch = false; bot.crouchT = 0; bot.reactT = 0.12; }
      }
      if (bot.dead) {
        if (bot.deathAnim > 0) bot.deathAnim -= dt;
        bot.respawnT -= dt;
        if (bot.respawnT <= 0 && G.allowRespawn) respawn(bot, G);
        continue;
      }
      // 幽灵 / 终结者：近身感染
      if (bot.kind === 'zombie' || bot.kind === 'terminator') {
        const term = bot.kind === 'terminator';
        if (term) {
          // 终结者周期性护盾（可被持续火力磨穿，护盾期间伤害仅 32%）
          bot.shieldCd = (bot.shieldCd || 0) - dt;
          if (bot.shieldCd <= 0) { bot.shieldT = 4.5; bot.shieldCd = 14 * (G._zCd || 1); }
          if (bot.shieldT > 0) bot.shieldT -= dt;
        }
        const t = nearestEnemy(bot, G);
        if (t) {
          const d = NS.dist(bot.x, bot.y, t.x, t.y);
          bot.speed = (term ? 3.0 : 3.6) + (bot.hp < 40 ? 0.6 : 0);
          const reach = term ? 1.75 : 1.3;
          // 必须无遮挡才能抓挠：此前隔墙也能抓人感染
          if (d < reach && NS.Engine.lineClear(bot.x, bot.y, t.x, t.y)) {
            if (bot.cooldown <= 0) {
              bot.cooldown = term ? 0.65 : 0.8;
              bot.flash = 0.1;
              let dmg = (term ? 26 : 18) * (G._botPotBuff ? 1 + G._botPotBuff * 2 : 1);
              // 幽灵猎手 / 终极猎手对爪击有减伤；感染判定在 applyDamage / onPlayerDeath 内按“被击倒”统一结算
              if (t.kind === 'hunter' || t.kind === 'ultimate') dmg *= 0.85;
              applyDamage(t, t === G.player ? dmg : dmg + 4, bot, G);
              NS.Audio.zombie(d);
            }
          } else {
            // 追击：距离近时冲刺，并带蛇形走位（更难被点射命中）
            const near = d < 5.5;
            bot.speed = (near ? (term ? 3.8 : 4.4) : (term ? 3.0 : 3.6)) + (bot.hp < 40 ? 0.6 : 0);
            const zig = near ? Math.sin(performance.now() / 240 + (bot.id.charCodeAt(bot.id.length - 1) || 0)) * 0.7 : 0;
            moveToward(bot, t.x + Math.cos(bot.ang + Math.PI / 2) * zig, t.y + Math.sin(bot.ang + Math.PI / 2) * zig, dt);
            if (Math.random() < dt * 0.3) NS.Audio.zombie(d);
          }
        } else {
          // 无目标游荡
          const a = bot.ang + NS.rnd(-1, 1) * dt;
          const sx = bot.x + Math.cos(a) * bot.speed * dt, sy = bot.y + Math.sin(a) * bot.speed * dt;
          if (NS.Engine.canMove(sx, sy)) { bot.x = sx; bot.y = sy; bot.ang = a; }
        }
        continue;
      }
      // 士兵
      const t = nearestEnemy(bot, G);
      // 爆破目标：潜伏者(攻)带包进攻包点并安放 C4；保卫者(守)驻守包点、下包后回防拆弹
      let obj = null;
      if (G.cfg.bomb && G.bombSites) {
        if (G.bombPlanted) obj = { x: G.bombX, y: G.bombY };
        else {
          if (!bot.site) bot.site = bot.team === 'a' ? (bot._sitePick || 'a') : (Math.random() < 0.5 ? 'a' : 'b');
          obj = G.bombSites[bot.site];
        }
      }
      // 潜伏者 Bot 进攻：前往包点 → 无人阻挡时安放 C4（4.2 秒）
      if (G.cfg.bomb && !G.bombPlanted && bot.team === 'a' && obj && G.roundPhase !== 'over') {
        const wA = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
        const db = NS.dist(bot.x, bot.y, obj.x, obj.y);
        if (db > 1.3) {
          moveToward(bot, obj.x, obj.y, dt);
          if (t) {
            const dd = NS.dist(bot.x, bot.y, t.x, t.y);
            if (dd < wA.range * 0.85 && NS.Engine.lineClear(bot.x, bot.y, t.x, t.y)) {
              bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
              if (bot.cooldown <= 0) botFire(bot, t, G);
            }
          }
          bot.plantT = 0;
          continue;
        }
        // 到达包点：先清掉看得见的敌人，否则蹲下安放
        const threat = t && NS.dist(bot.x, bot.y, t.x, t.y) < wA.range * 0.8 && NS.Engine.lineClear(bot.x, bot.y, t.x, t.y);
        if (threat) {
          bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
          if (bot.cooldown <= 0) botFire(bot, t, G);
          bot.plantT = Math.max(0, (bot.plantT || 0) - dt * 0.5);
        } else {
          bot.ang = Math.atan2(obj.y - bot.y, obj.x - bot.x);
          bot.plantT = (bot.plantT || 0) + dt;
          if (bot.plantT >= 4.2) {
            bot.plantT = 0;
            G.bombPlanted = true; G.bombSite = bot.site || 'a'; G.bombX = obj.x; G.bombY = obj.y;
            G.bombTimer = G.bombTotal; G.bombBeepT = 1; G.defuseProg = 0; G.defuser = null; G.bombPlanter = bot;
            if (NS.Audio.plantDone) NS.Audio.plantDone();
            if (NS.Audio.bombBeep) NS.Audio.bombBeep();
            if (NS.UI && NS.UI.banner) NS.UI.banner('C4 已安放', (bot.name || '潜伏者') + ' 在 ' + String(G.bombSite).toUpperCase() + ' 点安放了 C4 · 守住直到引爆', 'lose', 2400);
            if (NS.UI && NS.UI.killfeed) NS.UI.killfeed(bot.name || '潜伏者', 'C4 已安放 · 包点 ' + String(G.bombSite).toUpperCase(), '爆破', { ally: false });
          }
        }
        continue;
      }
      if (G.cfg.bomb && G.bombPlanted && bot.team === 'b' && obj) {
        const db = NS.dist(bot.x, bot.y, obj.x, obj.y);
        if (db > 0.85) moveToward(bot, obj.x, obj.y, dt);
        else bot.ang = NS.angNorm(Math.atan2(obj.y - bot.y, obj.x - bot.x));
        // 回防途中若近距离发现敌人，边打边撤向 C4
        if (t && bot.cooldown <= 0) {
          const dd2 = NS.dist(bot.x, bot.y, t.x, t.y);
          const w2 = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
          if (dd2 < w2.range * 0.7 && NS.Engine.lineClear(bot.x, bot.y, t.x, t.y)) {
            bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
            botFire(bot, t, G);
          }
        }
        continue;
      }
      if (!t) { // 游荡 / 前往驻守包点
        if (obj) {
          const db = NS.dist(bot.x, bot.y, obj.x, obj.y);
          if (db > 1.6) moveToward(bot, obj.x, obj.y, dt);
          else if (Math.random() < dt * 1.2) bot.ang += NS.rnd(-0.8, 0.8);
        } else if (Math.random() < dt * 0.5) {
          const a = Math.random() * Math.PI * 2;
          const sx = bot.x + Math.cos(a) * bot.speed * dt * 0.5, sy = bot.y + Math.sin(a) * bot.speed * dt * 0.5;
          if (NS.Engine.canMove(sx, sy)) { bot.x = sx; bot.y = sy; }
        }
        continue;
      }
      const d = NS.dist(bot.x, bot.y, t.x, t.y);
      const w = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
      const los = NS.Engine.lineClear(bot.x, bot.y, t.x, t.y);
      const meleeBot = w.cat === 'melee';
      // 目标切换 → 反应延迟（先发现再开火，避免瞬间秒人；近战不设延迟）
      // 第十三轮平衡：反应时间整体拉长到 0.32~0.62 秒
      if (t !== bot._lastTarget) { bot._lastTarget = t; bot.reactT = meleeBot ? 0 : NS.rnd(0.32, 0.62); }
      // 战术决策：受击/残血/点射停顿/换弹时寻找掩体；远距离时侧翼包抄
      if (bot.tacCd <= 0 && !meleeBot) {
        bot.tacCd = 0.7 + Math.random() * 0.9;
        const wantCover = bot.hideT <= 0 && (bot.hp < bot.maxHp * 0.45 || bot.pauseT > 0.1 || bot.reloadT > 0 || (bot.hurt > 0 && Math.random() < 0.4));
        if (wantCover && Math.random() < 0.62) {
          const c = findCover(bot, t);
          if (c) { bot.cover = c; bot.hideT = 1.0 + Math.random() * 1.3; }
        } else if (bot.hideT <= 0 && d > 6.5 && Math.random() < 0.4) {
          bot.flankT = 1.6 + Math.random() * 1.6;
          bot.flankDir = Math.random() < 0.5 ? -1 : 1;
        }
      }
      // 掩体行为：躲到视线外 → 蹲伏并换弹 → 计时结束探头再战（敌人贴近 2.4m 内则放弃掩体）
      if (bot.hideT > 0 && bot.cover && !meleeBot && d > 2.4) {
        if (NS.dist(bot.x, bot.y, bot.cover.x, bot.cover.y) > 0.35) moveToward(bot, bot.cover.x, bot.cover.y, dt);
        else {
          bot.crouch = true; bot.crouchT = 0.3;
          if (los) bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
        }
        if (bot.reloadT <= 0 && bot.ammo < w.mag * 0.5) { bot.reloadT = w.reload; bot.ammo = w.mag; NS.Audio.reload(); }
        continue;
      }
      if (d < w.range && los && !(bot.stunT > 0)) {
        bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
        // 战斗走位增强：偶尔蹲下压枪 / 起跳探头（不再站桩僵硬）
        bot.aiT = (bot.aiT || 0) - dt;
        if (bot.aiT <= 0) {
          bot.aiT = 1.1 + Math.random() * 2.2;
          if (Math.random() < 0.34) { bot.crouch = true; bot.crouchT = 0.9 + Math.random() * 0.9; }
          if (Math.random() < 0.22 && bot.jumpT <= 0) bot.jumpT = 0.42;
        }
        // 交战中横向走位（不站桩，贴近真人手感）
        bot.strafeT = (bot.strafeT || 0) - dt;
        if (bot.strafeT <= 0) {
          bot.strafeT = 0.45 + Math.random() * 1.0;
          bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
          bot.strafeMove = Math.random() < 0.72;
        }
        if (bot.strafeMove && bot.cooldown < (60 / w.rpm) * 0.6) {
          const pa = Math.atan2(t.y - bot.y, t.x - bot.x) + Math.PI / 2;
          const stepS = bot.speed * 0.6 * dt;
          const sx = Math.cos(pa) * bot.strafeDir * stepS, sy = Math.sin(pa) * bot.strafeDir * stepS;
          if (NS.Engine.canMove(bot.x + sx, bot.y + sy)) { bot.x += sx; bot.y += sy; }
          else bot.strafeDir *= -1;
          bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
        }
        // 保持中距或推进；侧翼包抄中改为绕向目标侧后方
        if (bot.flankT > 0 && d > 5.2 && !meleeBot) {
          const fx = t.x - bot.x, fy = t.y - bot.y, fl = Math.hypot(fx, fy) || 1;
          const tx = t.x + (-fy / fl) * bot.flankDir * 3.4, ty = t.y + (fx / fl) * bot.flankDir * 3.4;
          if (NS.Engine.canMove(tx, ty, 0.3) && NS.Engine.canMove((bot.x + tx) / 2, (bot.y + ty) / 2, 0.28)) moveToward(bot, tx, ty, dt);
          else { bot.flankDir *= -1; moveToward(bot, t.x, t.y, dt); }
        } else if (d > w.range * 0.45 && Math.random() < dt * 0.5) moveToward(bot, t.x, t.y, dt);
        else if (d < w.range * 0.2 && Math.random() < dt * 0.5) moveToward(bot, bot.x - (t.x - bot.x), bot.y - (t.y - bot.y), dt);
        if (bot.cooldown <= 0 && bot.reactT <= 0 && bot.pauseT <= 0) botFire(bot, t, G);
      } else if (obj && bot.team === 'b' && !G.bombPlanted) {
        // 没看到敌人时先回包点驻守
        moveToward(bot, obj.x, obj.y, dt);
      } else {
        moveToward(bot, t.x, t.y, dt);
      }
    }

    // Bot 脚步声：按实际位移累计步幅，靠近玩家时播放（距离衰减，蹲伏步距更大更轻）
    for (const bot of G.bots) {
      if (bot.dead || bot.kind === 'zombie') { bot._px = bot.x; bot._py = bot.y; bot.stepAcc = 0; continue; }
      if (bot._px !== undefined) {
        const mv = Math.hypot(bot.x - bot._px, bot.y - bot._py);
        if (mv > 0.002 && mv < 2) {
          bot.stepAcc = (bot.stepAcc || 0) + mv;
          const stride = bot.crouch ? 1.25 : 0.85;
          if (bot.stepAcc >= stride) {
            bot.stepAcc = 0;
            const dd = NS.dist(bot.x, bot.y, G.player.x, G.player.y);
            if (dd < 16 && NS.Audio.footstep) NS.Audio.footstep(dd * (bot.crouch ? 1.6 : 1));
          }
        }
      }
      bot._px = bot.x; bot._py = bot.y;
    }

    // 防扎堆：存活 bot 之间保持最小间距（互相推开，避免叠在一起）
    for (const bot of G.bots) {
      if (bot.dead) continue;
      for (const o of G.bots) {
        if (o === bot || o.dead) continue;
        const dx = bot.x - o.x, dy = bot.y - o.y;
        const dd = Math.hypot(dx, dy);
        if (dd > 0.0001 && dd < 0.72) {
          const push = (0.72 - dd) * 0.5;
          const nx = bot.x + dx / dd * push, ny = bot.y + dy / dd * push;
          if (NS.Engine.canMove(nx, ny)) { bot.x = nx; bot.y = ny; }
        }
      }
    }
  };

  /* 烟雾遮挡（供 modes.js / 渲染层复用） */
  NS.Bots.smokeBlocked = function (G, x1, y1, x2, y2) {
    const smokes = G && G.smokes; if (!smokes || !smokes.length) return false;
    const dx = x2 - x1, dy = y2 - y1; const len2 = dx * dx + dy * dy || 1e-6;
    for (const sm of smokes) {
      if (sm.ttl < 0.4) continue;
      let t = ((sm.x - x1) * dx + (sm.y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + dx * t, cy = y1 + dy * t;
      if (Math.hypot(sm.x - cx, sm.y - cy) < sm.r * 0.85) return true;
    }
    return false;
  };

  /* 渲染用精灵列表 */
  Bots.sprites = function (G) {
    const out = [];
    for (const bot of G.bots) {
      if (bot.dead && bot.deathAnim <= 0) continue;
      const c1 = bot.kind === 'zombie' ? (bot.hp < 40 ? '#8a5a2a' : '#4f7a3a') : (bot.team === 'a' ? '#2d6bb8' : '#b83a2a');
      const tex = NS.Tex.sprite(bot.kind === 'zombie' ? 'zombie' : 'soldier', c1);
      out.push({
        x: bot.x, y: bot.y, tex, scale: 1.0, vmove: 0,
        alpha: bot.dead ? Math.max(0, bot.deathAnim / 0.6) : 1,
        hurt: bot.hurt > 0, flash: bot.flash > 0, dead: false,
      });
    }
    return out;
  };

  NS.Bots.applyDamage = applyDamage;
  NS.Bots.pickWeapon = pickWeapon;
  NS.Bots.__botFire = botFire; // 供冒烟测试直接校验命中率/伤害衰减
})();
