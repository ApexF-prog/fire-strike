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
    return Object.assign({
      id: 'bot_' + Math.random().toString(36).slice(2, 8),
      x: 0, y: 0, ang: 0, hp: 100, maxHp: 100, team: 'b',
      kind: 'soldier', weapon: 'rifle_1', name: NS.pick(BOT_NAMES),
      state: 'wander', target: null, cooldown: 0, reloadT: 0, ammo: 30,
      speed: 3.2, respawnT: 0, flash: 0, hurt: 0, dead: false, infected: false,
      kills: 0, deathAnim: 0,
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
    const step = bot.speed * dt;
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

  /* 开火：bot → 目标命中判定 */
  function botFire(bot, target, G) {
    const w = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
    if (bot.reloadT > 0) return;
    if (bot.ammo <= 0) { bot.reloadT = w.reload; bot.ammo = w.mag; NS.Audio.reload(); return; }
    bot.cooldown = 60 / w.rpm;
    bot.ammo--;
    bot.flash = 0.06;
    const d = NS.dist(bot.x, bot.y, target.x, target.y);
    NS.Audio.gunshot({ pitch: NS.rnd(-2, 2), kind: w.cat, dist: d, vol: 0.5 });
    // 命中概率随距离/弹道扩散衰减
    const acc = NS.clamp(0.9 - (d / w.range) * 0.55 - w.spread * 4, 0.15, 0.92);
    for (let p = 0; p < w.pellets; p++) {
      if (Math.random() < acc) {
        let dmg = w.dmg;
        if (Math.random() < 0.15) dmg *= 1.8; // bot 偶发爆头
        applyDamage(target, dmg, bot, G);
      }
    }
  }

  /* 统一伤害入口 */
  function applyDamage(target, dmg, src, G) {
    if (!target || target.dead) return;
    if (target === G.player && (G.player.armor || 0) > 0) {
      const absorb = Math.min(G.player.armor, Math.ceil(dmg * 0.5));
      G.player.armor -= absorb;
      dmg -= absorb;
    }
    target.hp -= dmg;
    target.hurt = 0.1;
    if (NS.Render3D) NS.Render3D.hit(target.x, target.y);
    if (target === G.player) { NS.Audio.hurt(); if (G.onPlayerHurt) G.onPlayerHurt(src); }
    if (target.hp <= 0) {
      target.hp = 0;
      if (target === G.player) { if (G.onPlayerDeath) { G.onPlayerDeath(src); } return; }
      Bots.kill(target, src, G);
    }
  }

  Bots.kill = function (bot, killer, G) {
    bot.dead = true;
    bot.deathAnim = 0.6;
    bot.respawnT = 2.5; // 死亡后延迟 2.5 秒重生：重生后 respawnT 残留负值会让下次死亡瞬间复活
    bot.hp = 0;
    const kw = killer && (killer === G.player ? G.player.weapon : killer.weapon);
    if (G.onKill) G.onKill(killer, bot, kw);
    NS.Audio.kill();
  };

  /* 重生 */
  function respawn(bot, G) {
    const spawns = G.spawns || [];
    const s = NS.pick(spawns[bot.team] || spawns.b || [{ x: 2, y: 2 }]);
    bot.x = s.x + NS.rnd(-0.5, 0.5); bot.y = s.y + NS.rnd(-0.5, 0.5);
    bot.dead = false; bot.hp = bot.maxHp; bot.ammo = NS.weapons[bot.weapon] ? NS.weapons[bot.weapon].mag : 30;
    bot.reloadT = 0; bot.cooldown = 0; bot.deathAnim = 0;
    if (bot.kind === 'soldier') bot.weapon = pickWeapon(NS.pick(['rifle', 'smg', 'shotgun', 'mg', 'pistol']), Math.random() < 0.3 ? 2 : 0);
  }

  /* AI 主更新 */
  Bots.update = function (dt, G) {
    for (const bot of G.bots) {
      if (bot.flash > 0) bot.flash -= dt;
      if (bot.hurt > 0) bot.hurt -= dt;
      if (bot.cooldown > 0) bot.cooldown -= dt;
      if (bot.reloadT > 0) { bot.reloadT -= dt; }
      if (bot.dead) {
        if (bot.deathAnim > 0) bot.deathAnim -= dt;
        bot.respawnT -= dt;
        if (bot.respawnT <= 0 && G.allowRespawn) respawn(bot, G);
        continue;
      }
      // 僵尸：近身感染
      if (bot.kind === 'zombie') {
        const t = nearestEnemy(bot, G);
        if (t) {
          const d = NS.dist(bot.x, bot.y, t.x, t.y);
          bot.speed = 3.6 + (bot.hp < 40 ? 0.6 : 0);
          if (d < 1.3) {
            if (bot.cooldown <= 0) {
              bot.cooldown = 0.8;
              bot.flash = 0.1;
              if (t === G.player) { applyDamage(t, 18, bot, G); if (G.onInfect) G.onInfect(bot); }
              else { applyDamage(t, 22, bot, G); if (G.onBotInfect) G.onBotInfect(bot, t); }
              NS.Audio.zombie(d);
            }
          } else {
            moveToward(bot, t.x, t.y, dt);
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
      if (!t) { // 游荡
        if (Math.random() < dt * 0.5) {
          const a = Math.random() * Math.PI * 2;
          const sx = bot.x + Math.cos(a) * bot.speed * dt * 0.5, sy = bot.y + Math.sin(a) * bot.speed * dt * 0.5;
          if (NS.Engine.canMove(sx, sy)) { bot.x = sx; bot.y = sy; }
        }
        continue;
      }
      const d = NS.dist(bot.x, bot.y, t.x, t.y);
      const w = NS.weapons[bot.weapon] || NS.weapons.rifle_1;
      const los = NS.Engine.lineClear(bot.x, bot.y, t.x, t.y);
      if (d < w.range && los) {
        bot.ang = NS.angNorm(Math.atan2(t.y - bot.y, t.x - bot.x));
        // 保持中距或推进
        if (d > w.range * 0.4 && Math.random() < dt * 0.6) moveToward(bot, t.x, t.y, dt);
        else if (d < w.range * 0.2 && Math.random() < dt * 0.6) moveToward(bot, bot.x - (t.x - bot.x), bot.y - (t.y - bot.y), dt);
        if (bot.cooldown <= 0) botFire(bot, t, G);
      } else {
        moveToward(bot, t.x, t.y, dt);
      }
    }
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
})();
