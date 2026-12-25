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

  /* 强制近战锁定：刀战模式，或生化模式中玩家已变为幽灵 / 猎手 / 终极猎手（禁止切枪、扔雷、换弹） */
  function meleeLocked(G) {
    const P = G && G.player; if (!P) return false;
    if (G.cfg.meleeOnly) return true;
    return !!(G.cfg.zombie && (P.infected || P.kind === 'hunter' || P.kind === 'ultimate' || P.kind === 'zombie' || P.kind === 'terminator'));
  }
  Modes.meleeLocked = function () { return NS.G ? meleeLocked(NS.G) : false; };

  /* ---------- 生化潜能：人类 / 幽灵两套二选一池 ----------
   * 规则参考 CF 生化潜能模式：每 30 秒一次，最多 4 次，第 4 次由战斗经验解锁。 */
  const POTENTIALS = {
    human: [
      { id: 'vanguard', name: '身先士卒', desc: '立即变身为幽灵猎手，近身可彻底消灭幽灵。', apply: G => Modes.__transformPlayer(G, 'hunter') },
      { id: 'executor', name: '执行者', desc: '立即变身为幽灵猎手，并额外获得 200 点生命。', apply: G => { Modes.__transformPlayer(G, 'hunter'); G.player.maxHp += 200; G.player.hp += 200; } },
      { id: 'heroism', name: '英雄主义', desc: '累计造成 1500 伤害后自动变身为终极猎手。', apply: G => { G._heroDmgNeed = 1500; } },
      { id: 'lucky', name: '幸运一击', desc: '击杀幽灵时有 50% 概率掉落补给箱。', apply: G => { G._lucky = true; } },
      { id: 'scope', name: '瞄准镜', desc: '对 35 米以外的目标伤害提升 50%。', apply: G => { G._longRange = true; } },
      { id: 'swift', name: '身法强化', desc: '移动速度提升 18%。', apply: G => { G._speedBuff = 1.18; } },
      { id: 'armor', name: '强化护甲', desc: '生命上限与当前生命各增加 80。', apply: G => { G.player.maxHp += 80; G.player.hp += 80; } },
      { id: 'ultimate', name: '终极觉醒', desc: '立即变身为终极猎手，按 G 释放四连斩。', apply: G => Modes.__transformPlayer(G, 'ultimate') },
    ],
    zombie: [
      { id: 'mini', name: '迷你生化', desc: '体型更难打中，移动速度 +25%，攻击速度 +30%。', apply: G => { G._zSpeed = 1.25; G._zAtk = 1.3; } },
      { id: 'flame', name: '烈焰庆典', desc: '每 10 秒向附近人类释放一次地狱火球。', apply: G => { G._zFlame = true; } },
      { id: 'gift', name: '终结者的恩赐', desc: '周期性获得护盾，护盾期间受到伤害减半。', apply: G => { G._zShield = true; } },
      { id: 'gene', name: '基因突变', desc: '终结者护盾冷却缩短 40%。', apply: G => { G._zCd = 0.6; } },
      { id: 'hard', name: '硬化躯体', desc: '作为幽灵时受到的伤害 -30%。', apply: G => { G._zHard = 0.7; } },
      { id: 'rage', name: '狂暴', desc: '作为幽灵时攻击力 +35%。', apply: G => { G._zDmg = 1.35; } },
    ],
  };
  function initPotential(G) {
    G.potential = { step: 0, nextAt: 150, exp: 0, refreshes: 3, pending: false, choices: [], last: '', side: 'human' };
  }
  Modes.__initPotential = initPotential;
  function potentialSide(G) {
    const P = G.player;
    return (P.infected || P.kind === 'zombie' || P.kind === 'terminator') ? 'zombie' : 'human';
  }
  function openPotential(G) {
    const p = G.potential; if (!p || p.pending) return;
    p.side = potentialSide(G);
    const pool = POTENTIALS[p.side].slice();
    NS.shuffle(pool);
    p.choices = pool.slice(0, 2);
    p.pending = true;
    if (NS.UI && NS.UI.showPotential) NS.UI.showPotential(p, p.side);
    try { if (document.exitPointerLock) document.exitPointerLock(); } catch (e) {}
  }
  function updatePotential(G, dt) {
    const p = G.potential; if (!p) return;
    p.exp = G.player.damageDealt || 0;
    if (p.step < 3 && G.timeLeft <= p.nextAt) {
      p.nextAt -= 30; p.step++; openPotential(G);
    } else if (p.step === 3 && p.exp >= 1200) {
      p.step++; openPotential(G);
    }
    // 敌方 bot 同步成长（简化为整体强度提升）
    if (G._botPotApplied !== p.step) { G._botPotApplied = p.step; G._botPotBuff = Math.min(0.24, p.step * 0.06); }
    // 幽灵潜能：地狱火球 / 周期性护盾
    const P = G.player;
    if (P.infected && !P.dead) {
      if (G._zFlame) {
        G._flameT = (G._flameT || 0) - dt;
        if (G._flameT <= 0) {
          G._flameT = 10;
          let near = null, nd = 6;
          for (const b of G.bots) {
            if (b.dead || b.team !== 'a') continue;
            const d = NS.dist(P.x, P.y, b.x, b.y);
            if (d < nd) { nd = d; near = b; }
          }
          if (near && NS.Bots.applyDamage) { NS.Bots.applyDamage(near, 24, P, G); if (NS.Render3D && NS.Render3D.explode) NS.Render3D.explode(near.x, near.y); }
        }
      }
      if (G._zShield) {
        if ((G._pShieldT || 0) > 0) G._pShieldT -= dt;
        else {
          G._pShieldCd = (G._pShieldCd || 0) - dt;
          if (G._pShieldCd <= 0) { G._pShieldT = 4; G._pShieldCd = 12; }
        }
      }
    }
  }
  Modes.openPotential = function () { const G = NS.G; if (G && G.cfg.potential && G.potential && !G.potential.pending) openPotential(G); };
  Modes.choosePotential = function (i) {
    const G = NS.G, p = G && G.potential;
    if (!p || !p.pending) return;
    const c = p.choices[i]; if (!c) return;
    p.pending = false; p.last = c.name;
    c.apply(G);
    if (NS.UI && NS.UI.hidePotential) NS.UI.hidePotential();
    if (NS.UI && NS.UI.toast) NS.UI.toast('已获得潜能：' + c.name);
    if (NS.Audio && NS.Audio.killConfirm) NS.Audio.killConfirm();
    try { const cv = document.getElementById('game'); if (cv && cv.requestPointerLock) cv.requestPointerLock(); } catch (e) {}
  };
  Modes.refreshPotential = function (i) {
    const G = NS.G, p = G && G.potential;
    if (!p || !p.pending || p.refreshes <= 0 || !p.choices[i]) return;
    p.refreshes--;
    const pool = POTENTIALS[p.side].filter(x => x.id !== p.choices[i].id);
    NS.shuffle(pool); p.choices[i] = pool[0] || p.choices[i];
    if (NS.UI && NS.UI.showPotential) NS.UI.showPotential(p, p.side);
  };

  /* 地图出生点扫描 */
  function findSpawns(map) {
    const h = map.length, w = map[0].length;
    const a = [], b = [];
    // 新地图：按元数据里的双方基地（左下 A / 右上 B）收集出生点，避免全图随机分布
    const meta = map.meta;
    if (meta && meta.spawns && meta.spawns.a && meta.spawns.b) {
      for (const key of ['a', 'b']) {
        const z = meta.spawns[key], arr = key === 'a' ? a : b;
        for (let y = Math.max(1, z.y0); y <= Math.min(h - 2, z.y1); y++) {
          for (let x = Math.max(1, z.x0); x <= Math.min(w - 2, z.x1); x++) {
            if (map[y][x] === 0) arr.push({ x: x + 0.5, y: y + 0.5 });
          }
        }
      }
      if (a.length && b.length) return { a: a, b: b };
    }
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
    const map = NS.buildMap(mapDef.seed, mapDef.size, mapId);
    NS.Engine.setMap(map);
    // 场景掩体（沙袋/路障/军车/岗楼）→ 圆形碰撞体，逻辑与渲染同源
    const props = NS.genProps ? NS.genProps(map, mapId) : [];
    NS.Engine.setProps(props);
    const spawns = findSpawns(map);
    const meleeOnly = !!cfg.meleeOnly;
    const isBomb = !!cfg.bomb;

    const mapMid = { x: map[0].length / 2, y: map.length / 2 };
    const pSpawn = pickOpenSpawn(map, spawns.a, mapMid);
    const _cb = (NS.Eco && NS.Eco.charBonus) ? NS.Eco.charBonus() : { armor: 0, speed: 0 };
    const _maxArmor = 100 + (_cb.armor || 0);
    const G = {
      mode: modeId, cfg, mapId, map, spawns, props,
      // 爆破模式为回合制一命制：阵亡后不自动复活，只能观战队友
      allowRespawn: !isBomb,
      player: {
        x: pSpawn.x, y: pSpawn.y, ang: pSpawn.ang || 0, pitch: 0,
        hp: 100, maxHp: 100, armor: _maxArmor, maxArmor: _maxArmor, team: 'a',
        weapon: meleeOnly ? ((NS.weapons[NS.save.loadout.melee] && NS.weapons[NS.save.loadout.melee].cat === 'melee') ? NS.save.loadout.melee : 'knife') : (NS.save.loadout.primary || 'm4a1'),
        ammo: 30, reserve: 120, reloading: false, reloadT: 0, fireCd: 0, switchCd: 0,
        dead: false, respawnT: 0, kills: 0, deaths: 0, infected: false, streak: 0, streakTimer: 0,
        kind: 'soldier', role: 'soldier', pendingSwing: null, comboLeft: 0, comboElapsed: 0,
        velY: 0, onGround: true, speed: 4.2, flash: 0, hurt: 0, fov: (NS.save.settings.fov && NS.save.settings.fov !== 66) ? NS.save.settings.fov : 75,
        grenades: 0, nadeList: [], aiming: false, zoomLvl: 0, lastWeapon: null, inspectT: 0, crouch: false, crouchH: 0, landT: 0, walk: false, hits: 0, headshots: 0, shotsFired: 0, damageDealt: 0,
        ammoCache: {},
        protectT: isBomb ? 3.0 : 0,
      },
      bots: [], score: { a: 0, b: 0 }, timeLeft: cfg.zombie ? (cfg.goalVal || 120) : (cfg.goal === 'kill' ? 180 : (cfg.bomb ? 110 : 120)),
      projectiles: [], bombPlanted: false, bombTimer: 0, bombX: 0, bombY: 0, plantProg: 0, bombTotal: 35,
      bombSites: cfg.bomb ? NS.bombSites(map) : null, bombSite: null, nearSite: null, plantKey: false, defuseProg: 0, defuser: null, bombBeepT: 0,
      bombDefused: false, bombPlanter: null,
      // 爆破回合制状态
      round: 1, roundsToWin: isBomb ? 5 : 0, roundPhase: 'live', roundOver: false, roundEndT: 0, roundResult: null, spectate: null,
      pickups: [],
      hitmarker: 0, result: null, ended: false, endTimer: 0,
      blindT: 0, hurtAng: 0, hurtDirT: 0, damageFlash: 0, shake: 0, smokes: [], fireZones: [],
    };
    // 初始化玩家弹药（用技能修正后的有效弹匣，bigmag 扩容在开局即生效）
    const w = NS.weapons[G.player.weapon];
    const e0 = effStats(w);
    G.player.ammo = e0.mag; G.player.reserve = e0.mag * 4;
    // 投掷物：读取背包投掷位配置（默认 高爆手雷 / 闪光弹 / 烟雾弹 各 1 枚），不再为空
    const nadeDefault = ['gr_0', 'gr_2', 'gr_3'];
    let nadeIds = (NS.save.nades && NS.save.nades.length ? NS.save.nades : nadeDefault).filter(id => id && NS.weapons[id] && NS.weapons[id].throw);
    if (!nadeIds.length) nadeIds = nadeDefault.slice();
    G.player.nadeList = nadeIds.slice();
    G.player.grenades = G.player.nadeList.length;
    // 刀战：全程仅近战，不携带任何投掷物（避免 4 键 / G 键绕开限制）
    if (meleeOnly) { G.player.nadeList = []; G.player.grenades = 0; }

    // 生成 bot：爆破模式 5v5（玩家 + 4 名潜伏者队友 vs 5 名保卫者）
    const teamBots = isBomb ? { a: 4, b: 5 } : (cfg.team ? { a: 3, b: 4 } : { a: 0, b: 7 }); // ffa 全部敌对
    const zombieMode = !!cfg.zombie;
    const botCount = zombieMode ? { human: 5, zombie: 4 } : { human: teamBots.b, zombie: 0 };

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
      // 幽灵方：1 名终结者（高血/护盾/强攻）+ 普通幽灵；人类方 5 名队友
      for (let i = 0; i < botCount.zombie; i++) {
        const s = pickSpawn(spawns.b);
        const b = mkBot(s.x, s.y, 'b', i === 0 ? 'terminator' : 'zombie', 'knife');
        if (i === 0) { b.maxHp = 1400; b.hp = 1400; b.speed = 3.0; b.shieldT = 0; b.shieldCd = 8; }
      }
      G.timeLeft = cfg.goalVal;
      G.hunterBoxesSpawned = 0; G.ultimateBoxesSpawned = 0;
      if (cfg.potential) initPotential(G);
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

    // 爆破模式：进攻方 Bot 分组打 A/B 点，防守方 Bot 分组驻守 A/B 点
    if (isBomb) {
      let ai2 = 0, di2 = 0;
      for (const b of G.bots) {
        if (b.team === 'a') b._sitePick = (ai2++ % 2) ? 'b' : 'a';
        else b.site = (di2++ % 2) ? 'b' : 'a';
      }
    }
    // 回调
    G.onKill = (killer, victim, kw) => {
      const vicName = victim && victim.name ? victim.name : '敌人';
      const kName = killer === G.player ? '你' : (killer && killer.name ? killer.name : '敌人');
      const wName = NS.weapons[kw] ? NS.weapons[kw].name : '';
      const meleeKill = !!(kw && NS.weapons[kw] && NS.weapons[kw].cat === 'melee');
      if (cfg.zombie && victim && (victim.kind === 'zombie' || victim.kind === 'terminator') && meleeKill) victim.noRespawn = true;
      if (NS.UI && NS.UI.killfeed) NS.UI.killfeed(kName, vicName, wName, { hs: !!G._pendingHead, ally: killer !== G.player && killer && killer.team === G.player.team });
      G._pendingHead = false;
      if (killer === G.player) {
        G.player.kills++;
        if (!cfg.bomb) G.score.a++; // 爆破模式比分记录的是回合胜场，不按击杀累加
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
        if (!cfg.bomb) G.score[killer.team === 'a' ? 'a' : 'b']++;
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
      if (cfg.zombie && G._lucky && Math.random() < 0.5) {
        G.pickups.push({ x: victim.x, y: victim.y, type: 'ammo', ttl: 24, bob: Math.random() * 6.28 });
      }
    };
    G.onPlayerHurt = (src) => {
      G.player.hurt = 0.16; G.damageFlash = 0.34;
      // 受击方向：攻击者相对玩家朝向的方位角（屏幕空间，右正），驱动红色弧形箭头精确指向来源
      if (src && typeof src.x === 'number') {
        const relN = NS.angNorm(Math.atan2(src.y - G.player.y, src.x - G.player.x) - G.player.ang);
        G.hurtAng = relN; G.hurtDirT = 0.75;
        const a = Math.abs(relN);
        G.hurtDir = a < Math.PI / 4 ? 'r' : a > Math.PI * 3 / 4 ? 'l' : (relN > 0 ? 'b' : 't');
      }
    };
    G.onPlayerDeath = (src) => {
      G.player.dead = true; G.player.deaths++;
      // 爆破模式一命制：阵亡后不复活，镜头自动切到存活队友观战
      if (cfg.bomb) { G.player.respawnT = 0; pickSpectate(G); }
      else G.player.respawnT = 3;
      NS.save.stats.deaths++;
      if (cfg.zombie) G.onInfect(src);
      else Eco_inc('death', 0);
    };
    G.onInfect = (src) => {
      // 幽灵猎手 / 终极猎手阵亡不变异（重生时恢复人类士兵）；已被感染的玩家再次阵亡保持幽灵身份重生
      const P0 = G.player;
      if (P0.kind === 'hunter' || P0.kind === 'ultimate') { P0._respawnHuman = true; return; }
      if (P0.infected) return;
      // 玩家被感染 → 转为幽灵（原阵营/装备/投掷物清空，避免感染后仍持枪或扔雷）
      G.player.infected = true;
      G.player.team = 'b';
      G.player.kind = 'zombie'; G.player.role = 'zombie';
      G.player.maxHp = 300; G.player.hp = 300;
      G.player.weapon = 'knife'; G.player.ammo = 0; G.player.reserve = 0;
      G.player.ammoCache = {}; G.player.reloading = false; G.player.pendingSwing = null;
      G.player.nadeList = []; G.player.grenades = 0; G.player.lastWeapon = null;
      G.player.aiming = false; G.player.zoomLvl = 0; G.player.comboLeft = 0;
      if (NS.UI && NS.UI.toast) NS.UI.toast('你被感染了 · 现在感染所有人类');
    };
    G.onBotInfect = (zombie, human) => {
      if (!human || human.dead) return;
      // 人类 bot 被幽灵击倒 → 原地转化为幽灵（满血 300、军刀），不再记入击杀/连杀
      human.kind = 'zombie'; human.team = 'b'; human.role = 'zombie';
      human.maxHp = 300; human.hp = 300; human.weapon = 'knife';
      human.ammo = 0; human.dead = false; human.deathAnim = 0; human.respawnT = 0;
      human.noRespawn = false; human.shieldT = 0;
      human.crouch = false; human.crouchT = 0; human.reactT = 0.35; human.cover = null; human.hideT = 0;
      human.lastHitBy = null; human._lastTarget = null; human.burstLeft = 0; human.pauseT = 0;
      if (NS.UI && NS.UI.killfeed) NS.UI.killfeed(zombie && zombie.name ? zombie.name : '幽灵', (human.name || '佣兵') + ' 被感染', '感染', { ally: false });
      if (NS.UI && NS.UI.toast) NS.UI.toast((human.name || '佣兵') + ' 被感染为幽灵');
    };

    NS.G = G;
    // 爆破模式：进入第 1 回合（复位双方位置/装备、给出生保护、播报回合开始）
    if (isBomb) startRound(G);
    NS.Audio.playMusic(cfg.zombie ? 'zombie' : 'battle');
    return G;
  };
  function Eco_inc(t, n) { NS.Eco.trackMission(t, n); NS.Eco.activityProgress(t, n); }

  /* ---------- 玩家武器逻辑 ---------- */
  function playerFire(G, dt) {
    const P = G.player;
    if (P.dead || P.reloading || P.switchCd > 0 || P.fireCd > 0) return;
    const w = NS.weapons[P.weapon] || NS.weapons.m4a1;
    const s = effStats(w);
    // 幽灵 / 猎手 / 终极猎手 / 刀战：不能使用枪械与投掷物
    if (meleeLocked(G) && w.cat !== 'melee') return;

    if (w.throw) { // 投掷（按武器类型生效：高爆 / 燃烧 / 闪光 / 烟雾）
      playerThrow(G, P, w.id);
      return;
    }
    const isMelee = w.cat === 'melee';
    // 近战：左键轻击（右键重击走 Modes.meleeAttack），不消耗弹药、不触发空仓
    if (isMelee) { meleeAttack(G, false); return; }
    if (P.ammo <= 0) { NS.Audio.empty(); P.reloading = true; P.reloadT = s.reload; P.reloadTotal = s.reload; return; }

    P.fireCd = 60 / s.rpm;
    // 三连发：每轮点射按实际击发数扣弹（弹药不足时打完剩余弹药后自动换弹）
    const burst = w.skills && w.skills.includes('burst') ? 3 : 1;
    const shots = Math.min(burst, P.ammo);
    P.ammo = Math.max(0, P.ammo - shots);
    P.flash = 0.06;
    P.shotsFired = (P.shotsFired || 0) + shots;
    // 后坐力 + 弹道散布（CF 手感核心；近战挥砍不抬镜）
    if (NS.addRecoil && !isMelee) NS.addRecoil(w);
    if (NS.Render3D && NS.Render3D.tracer) NS.Render3D.tracer(P.x, P.y, P.ang, P.pitch);
    if (NS.Render3D && NS.Render3D.impact && w.cat !== 'melee') NS.Render3D.impact(P.x, P.y, P.ang, P.pitch, s.range);
    if (w.cat === 'melee') NS.Audio.meleeSwing();
    else NS.Audio.gunshot({ pitch: NS.rnd(-1, 1), kind: w.cat, dist: 0, vol: 0.8 });
    for (let b = 0; b < shots; b++) shootOnce(G, P, w, s);
  }

  // 烟雾遮挡：视线线段是否穿过烟团
  function smokeBlocks(G, x1, y1, x2, y2) {
    const smokes = G.smokes; if (!smokes || !smokes.length) return false;
    const dx = x2 - x1, dy = y2 - y1; const len2 = dx * dx + dy * dy || 1e-6;
    for (const sm of smokes) {
      if (sm.ttl < 0.4) continue;
      let t = ((sm.x - x1) * dx + (sm.y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + dx * t, cy = y1 + dy * t;
      if (Math.hypot(sm.x - cx, sm.y - cy) < sm.r * 0.85) return true;
    }
    return false;
  }
  Modes.__smokeBlocks = smokeBlocks;
  function shootOnce(G, P, w, s, dmgMul, heavy) {
    const isMelee = w.cat === 'melee';
    const cfgv = cfg(G);
    // 竖直弹道：子弹沿视线俯仰角飞行，在目标距离处的高度决定命中/爆头（抬头打空、低头打地、平视打上身）
    const pitRad = (P.pitch || 0) * Math.PI / 180;
    const eyeH = 1.62 - 0.56 * (P.crouchH !== undefined ? P.crouchH : (P.crouch ? 1 : 0));
    const moving = !!NS._moving;
    const bloomNow = NS.getBloom ? NS.getBloom() : 0;
    // 弹道锥：静态最准，移动扩大（文档 5.1.1）
    let spreadMul = 1;
    if (moving) spreadMul = 3;           // 移动射击散布 x3
    if (!P.onGround) spreadMul = 5;      // 跳跃射击 x5
    if (P.crouch) spreadMul = 0.7;       // 蹲伏 -30%
    const aimMul = P.aiming ? 0.35 : 1;
    const isShotgun = !isMelee && w.cat === 'shotgun';
    // 霰弹每颗弹丸的独立散射角（随移动/跳跃扩大，蹲伏/开镜收束）
    const pelletSpread = (0.105 + s.spread * 0.55) * spreadMul * aimMul;
    const penetrate = !isMelee && !!(w.skills && w.skills.includes('penetrate'));

    // 沿当前弹道扫描合法目标，按距离升序返回（穿甲弹取前两名依次贯穿）
    function scan(angOff) {
      const out = [];
      for (const bot of G.bots) {
        if (bot.dead) continue;
        if (cfgv.zombie) { if (bot.team === P.team) continue; } else if (bot.team === P.team) continue;
        const d = NS.dist(P.x, P.y, bot.x, bot.y);
        if (d > s.range) continue;
        let vy = 1.2;
        if (!isMelee) {
          vy = eyeH + Math.tan(pitRad) * d;
          const topH = bot.kind === 'zombie' ? 2.05 : 1.86;
          if (vy < 0.06 || vy > topH) continue;
        }
        const ang = Math.atan2(bot.y - P.y, bot.x - P.x);
        const diff = Math.abs(NS.angNorm(ang - P.ang - (angOff || 0)));
        let cone;
        if (isMelee) cone = heavy ? 0.62 : 0.5;
        else if (isShotgun) cone = 0.026 + 0.26 / Math.max(1.5, d); // 单颗弹丸判定：躯干角宽
        else cone = (s.spread * 6 + bloomNow * 0.15) * spreadMul * aimMul + 0.02;
        if (diff > cone) continue;
        if (!NS.Engine.lineClear(P.x, P.y, bot.x, bot.y)) continue;
        if (smokeBlocks(G, P.x, P.y, bot.x, bot.y)) continue; // 烟团内不可见
        out.push({ bot: bot, d: d, vy: vy });
      }
      out.sort((a, b) => a.d - b.d);
      return out;
    }

    const pellets = isMelee ? 1 : Math.max(1, (s.pellets | 0) || 1);
    const acc = new Map(); // bot -> { dmg, head, crit }：同一次射击的多颗弹丸合并结算
    let anyHit = false, anyHead = false, anyCrit = false;
    for (let p = 0; p < pellets; p++) {
      const angOff = pellets > 1 ? (Math.random() * 2 - 1) * pelletSpread : 0;
      const cands = scan(angOff);
      if (!cands.length) continue;
      const list = penetrate ? cands.slice(0, 2) : [cands[0]];
      for (let ci = 0; ci < list.length; ci++) {
        const hit = list[ci], bot = hit.bot;
        let dmg = s.dmg * (0.9 + Math.random() * 0.2) * (dmgMul || 1);
        // 猎手专属近战对幽灵额外伤害
        if (w.hidden && (bot.kind === 'zombie' || bot.kind === 'terminator')) dmg *= 1.7;
        if (G._longRange && hit.d > 35) dmg *= 1.5;
        if (P.infected && w.id === 'knife') dmg *= 2.2 * (G._zDmg || 1) * (G._zAtk || 1);
        if (ci > 0) dmg *= 0.6; // 穿甲弹：穿透后的后续目标伤害衰减 40%
        // 暴击 / 爆头：竖直瞄准越贴近头部（头心 1.68m / 幽灵 1.74m）爆头率越高
        let isCrit = false, isHead = false;
        if (!isMelee) {
          const headY = bot.kind === 'zombie' ? 1.74 : 1.68;
          const aimHead = NS.clamp(1 - Math.abs(hit.vy - headY) / 0.34, 0, 1);
          const critChance = 0.06 + (w.skills && w.skills.includes('crit') ? 0.22 : 0) + aimHead * 0.14;
          const headChance = 0.05 + (w.skills && w.skills.includes('headshot') ? 0.2 : 0) + aimHead * 0.5;
          if (Math.random() < critChance) { isCrit = true; dmg *= 2; }
          if (Math.random() < headChance) { isHead = true; dmg *= (w.skills && w.skills.includes('headshot') ? 2 : 1.6); }
        }
        let e = acc.get(bot);
        if (!e) { e = { bot: bot, dmg: 0, head: false, crit: false }; acc.set(bot, e); }
        e.dmg += dmg;
        if (isHead) e.head = true;
        if (isCrit) e.crit = true;
        anyHit = true;
        if (isHead) anyHead = true;
        if (isCrit) anyCrit = true;
      }
    }
    if (!anyHit) return;
    let total = 0;
    for (const e of acc.values()) {
      const dmgR = Math.round(e.dmg);
      if (dmgR <= 0) continue;
      G._pendingHead = e.head || e.crit;
      NS.Bots.applyDamage(e.bot, dmgR, P, G);
      total += dmgR;
      if (e.head || e.crit) P.headshots = (P.headshots || 0) + 1;
    }
    if (total <= 0) return;
    P.hits = (P.hits || 0) + 1;
    // 伤害飘字：命中敌方时在准星附近弹出伤害数字（爆头/暴击金色，端游式打击反馈）
    if (NS.UI && NS.UI.floatDamage) NS.UI.floatDamage(total, anyHead || anyCrit);
    P.damageDealt = (P.damageDealt || 0) + total;
    if (w.skills && w.skills.includes('lifesteal')) P.hp = Math.min(P.maxHp, P.hp + Math.round(total * 0.08));
    G.hitmarker = 0.08; G.killMark = false;
    G.headshot = anyHead || anyCrit; // 爆头/暴击时 HUD 命中标记变金色
    if (w.cat === 'melee') NS.Audio.meleeHit(); else NS.Audio.hitmark(anyHead || anyCrit);
    if (anyHead) Eco_inc('headshot', 1);
  }
  function cfg(G) { return G.cfg; }

  /* ---------- 近战：左键轻击 / 右键重击 ----------
   * 轻击：快、范围小；重击：0.26s 前摇、伤害约 2 倍、范围更大（CF 白刃战手感） */
  function meleeAttack(G, heavy) {
    if (!G || !G.player) return false;
    const P = G.player;
    if (P.dead || P.reloading || P.switchCd > 0 || P.fireCd > 0 || P.pendingSwing) return false;
    const w = NS.weapons[P.weapon] || NS.weapons.knife;
    if (w.cat !== 'melee') return false;
    if (G.cfg.meleeOnly && w.cat !== 'melee') return false;
    P.fireCd = heavy ? 0.86 : 60 / effStats(w).rpm;
    P.flash = heavy ? 0.34 : 0.12;
    P.heavySwing = !!heavy;
    // 第一人称挥击动画时钟：0.34s 轻击斜斩 / 0.86s 重击蓄力下劈（渲染层读取）
    P.swingDur = heavy ? 0.86 : 0.34;
    P.swingT = P.swingDur;
    P.swingHeavy = !!heavy;
    if (NS.Audio.meleeSwing) NS.Audio.meleeSwing(!!heavy);
    // 轻击即时判定（手感跟手）；重击有 0.26s 前摇，命中在 update 中结算
    if (heavy) P.pendingSwing = { heavy: true, t: 0.26, w: w.id };
    else resolveMelee(G, { heavy: false, w: w.id });
    return true;
  }
  Modes.meleeAttack = meleeAttack;
  function resolveMelee(G, sw) {
    const P = G.player, w = NS.weapons[sw.w] || NS.weapons.knife;
    const s = effStats(w);
    s.range = w.range * (sw.heavy ? 1.3 : 1);
    const d0 = P.damageDealt || 0;
    shootOnce(G, P, w, s, sw.heavy ? 2.0 : 1, sw.heavy);
    const hit = (P.damageDealt || 0) > d0;
    // 命中反馈：重击镜头猛震、轻击轻震；挥空只有刀风
    if (hit && G) G.shake = Math.max(G.shake || 0, sw.heavy ? 0.85 : 0.34);
    if (NS.Render3D && NS.Render3D.meleeImpact) NS.Render3D.meleeImpact(hit, !!sw.heavy);
  }

  /* ---------- 投掷物 ---------- */
  function nadeSpec(id) {
    if (id === 'gr_1') return { kind: 'fire', range: 8, dmg: 12, fuse: 1.15, radius: 3.2 };
    if (id === 'gr_2') return { kind: 'flash', range: 10, dmg: 0, fuse: 1.0, radius: 14 };
    if (id === 'gr_3') return { kind: 'smoke', range: 10, dmg: 0, fuse: 0.9, radius: 4.2 };
    return { kind: 'he', range: 9, dmg: 110, fuse: 1.5, radius: 4.2 };
  }
  function spawnNade(G, P, id, ang) {
    const sp = nadeSpec(id);
    const a = ang === undefined ? P.ang : ang;
    const dirX = Math.cos(a), dirY = Math.sin(a);
    G.projectiles.push({ x: P.x + dirX * 0.5, y: P.y + dirY * 0.5, dirX, dirY, dist: 0, maxDist: sp.range, dmg: sp.dmg, fuse: sp.fuse, team: P.team, kind: sp.kind, nadeId: id, radius: sp.radius });
  }
  function autoBack(G, P) {
    if (meleeLocked(G)) {
      P.weapon = P.kind === 'hunter' ? 'hunter_blade' : (P.kind === 'ultimate' ? 'ultimate_blade' : 'knife');
      P.ammo = 0; P.reserve = 0; P.reloading = false; P.lastWeapon = null;
      return;
    }
    const lo = NS.save.loadout || {};
    let id = (P.lastWeapon && NS.weapons[P.lastWeapon] && !NS.weapons[P.lastWeapon].throw) ? P.lastWeapon : null;
    if (!id) id = (lo.primary && NS.weapons[lo.primary]) ? lo.primary : 'm4a1';
    const w = NS.weapons[id]; if (!w) return;
    saveAmmo(P, P.weapon);
    P.weapon = id; P.aiming = false; P.zoomLvl = 0; P.lastWeapon = null; P.reloading = false;
    loadAmmo(P, w); P.switchCd = 0.35;
    NS.Audio.switchW();
  }
  // 玩家投出一枚投掷物（从携带列表取）
  function playerThrow(G, P, explicitId) {
    if (P.dead || meleeLocked(G)) return false;
    const list = P.nadeList || (P.nadeList = []);
    let id = explicitId;
    if (!id) {
      if (!list.length) { NS.Audio.empty(); return false; }
      id = list[0];
    }
    const idx = list.indexOf(id);
    if (idx >= 0) list.splice(idx, 1);
    else if (list.length) { id = list.shift(); }
    P.grenades = list.length;
    spawnNade(G, P, id);
    P.fireCd = 0.85;
    // 投掷动画时钟：0.55s（0~0.18s 后拉起手、0.18~0.30s 甩臂出手、0.30~0.55s 收势）
    P.throwDur = 0.55; P.throwT = 0.55; P.throwW = id;
    NS.Audio.click();
    const w0 = NS.weapons[id];
    if (w0 && NS.UI && NS.UI.toast) NS.UI.toast('已投出 ' + w0.name + (list.length ? ' · 剩余 ' + list.length + ' 枚' : ''));
    const cw = NS.weapons[P.weapon];
    if (cw && cw.throw) {
      if (list.length) { P.weapon = list[0]; P.ammo = 1; P.reserve = 0; P.switchCd = 0.3; }
      else autoBack(G, P); // 扔完自动切回上一把武器
    }
    return true;
  }

  /* 每把武器独立弹药状态：切枪不补弹（修复 1↔2/Q/滚轮 无限补弹漏洞） */
  function saveAmmo(P, id) {
    if (!id || !NS.weapons[id] || NS.weapons[id].throw) return;
    if (!P.ammoCache) P.ammoCache = {};
    P.ammoCache[id] = { ammo: P.ammo, reserve: P.reserve };
  }
  function loadAmmo(P, w) {
    if (w.throw) { P.ammo = 1; P.reserve = 0; return; }
    const c = P.ammoCache && P.ammoCache[w.id];
    if (c) { P.ammo = c.ammo; P.reserve = c.reserve; }
    else { const e = effStats(w); P.ammo = e.mag; P.reserve = e.mag * 4; }
  }
  Modes.__saveAmmo = saveAmmo;

  /* 切枪 */
  Modes.switchWeapon = function (slot) {
    const G = NS.G; if (!G || G.player.dead) return;
    const P = G.player;
    if (meleeLocked(G)) {
      if (slot !== 'melee') return;
      if (P.kind === 'hunter' || P.kind === 'ultimate') return; // 猎手专属双刃不可被普通近战覆盖
    }
    let id;
    if (slot === 'grenade') {
      const list = P.nadeList || [];
      if (!list.length) { NS.Audio.empty(); if (NS.UI && NS.UI.toast) NS.UI.toast('没有可用的投掷武器'); return; }
      id = list[0];
    } else id = NS.save.loadout[slot];
    if (!id || !NS.weapons[id]) return;
    if (P.weapon === id) return;
    if (P.weapon && NS.weapons[P.weapon] && !NS.weapons[P.weapon].throw) P.lastWeapon = P.weapon;
    saveAmmo(P, P.weapon);
    const w = NS.weapons[id];
    P.weapon = id;
    P.aiming = false; P.zoomLvl = 0;
    loadAmmo(P, w);
    P.reloading = false;
    P.switchCd = w.skills && w.skills.includes('fastdraw') ? 0.15 : 0.3;
    NS.Audio.switchW();
  };

  /* Q 快速切枪（切回上一把武器，主武器/副武器/近战/投掷物均可互换） */
  Modes.quickSwitch = function () {
    const G = NS.G; if (!G || G.player.dead) return;
    if (meleeLocked(G)) return;
    const P = G.player;
    const lo = NS.save.loadout || {};
    let last = P.lastWeapon;
    if (!last || !NS.weapons[last] || last === P.weapon) {
      if (lo.primary && lo.primary !== P.weapon && NS.weapons[lo.primary]) last = lo.primary;
      else return;
    }
    const lw = NS.weapons[last];
    if (lw.throw && !(P.nadeList && P.nadeList.length)) last = (lo.primary && NS.weapons[lo.primary]) ? lo.primary : 'm4a1';
    if (last === P.weapon) return;
    const prev = P.weapon;
    saveAmmo(P, prev);
    const w = NS.weapons[last];
    P.weapon = last; P.aiming = false; P.zoomLvl = 0;
    loadAmmo(P, w);
    P.reloading = false;
    P.switchCd = w.skills && w.skills.includes('fastdraw') ? 0.15 : 0.3;
    if (prev && NS.weapons[prev]) {
      if (NS.weapons[prev].throw) { if (P.nadeList && P.nadeList.indexOf(prev) >= 0) P.lastWeapon = prev; }
      else P.lastWeapon = prev;
    }
    NS.Audio.switchW();
  };

  /* 滚轮切枪：主武器 → 副武器 → 近战 → 投掷物 循环 */
  Modes.cycleWeapon = function (dir) {
    const G = NS.G; if (!G || G.player.dead) return;
    if (meleeLocked(G)) return;
    const P = G.player;
    const lo = NS.save.loadout || {};
    const order = ['primary', 'secondary', 'melee'];
    if (P.nadeList && P.nadeList.length) order.push('grenade');
    let cur = 'primary';
    if (P.weapon === lo.secondary) cur = 'secondary';
    else if (P.weapon === lo.melee) cur = 'melee';
    else if (NS.weapons[P.weapon] && NS.weapons[P.weapon].throw) cur = 'grenade';
    const i = Math.max(0, order.indexOf(cur));
    for (let k = 1; k <= order.length; k++) {
      const ns = order[((i + (dir > 0 ? k : -k)) % order.length + order.length) % order.length];
      if (ns === 'grenade') { if (P.weapon === P.nadeList[0]) continue; Modes.switchWeapon('grenade'); return; }
      const id = lo[ns]; if (!id || !NS.weapons[id] || id === P.weapon) continue;
      Modes.switchWeapon(ns); return;
    }
  };

  /* 右键开镜（非狙击：按住开镜；狙击枪走循环变焦） */
  Modes.aim = function (flag) {
    const G = NS.G; if (!G || G.player.dead) return;
    const P = G.player;
    const w = NS.weapons[P.weapon];
    if (w && w.cat === 'sniper') { if (flag) Modes.cycleZoom(); return; }
    const now = !!flag && !!w && w.cat !== 'melee' && w.cat !== 'grenade';
    if (P.aiming !== now) { P.aiming = now; if (!now) P.zoomLvl = 0; NS.Audio.click(); }
  };
  /* 狙击枪右键循环变焦：点一下开镜 ×2 → 再点放大 ×4 → 再点关镜 */
  Modes.cycleZoom = function () {
    const G = NS.G; if (!G || G.player.dead) return;
    const P = G.player;
    const w = NS.weapons[P.weapon];
    if (!w || w.cat !== 'sniper') return;
    if (P.reloading || P.switchCd > 0) return;
    P.zoomLvl = ((P.zoomLvl || 0) + 1) % 3;
    P.aiming = P.zoomLvl > 0;
    NS.Audio.click();
  };

  /* F 检视武器（视觉动画占位） */
  Modes.inspect = function () {
    const G = NS.G; if (!G || G.player.dead) return;
    G.player.inspectT = 1.2;
    NS.Audio.switchW();
  };

  /* G 投掷手雷（快捷投掷当前第一枚投掷物） */
  Modes.throwGrenade = function () {
    const G = NS.G; if (!G) return;
    if (G.player.kind === 'ultimate') {
      const P = G.player;
      if (P.dead || P.comboLeft > 0) return;
      P.comboLeft = 4; P.comboElapsed = -0.15;
      if (NS.Audio.meleeSwing) NS.Audio.meleeSwing(true);
      if (NS.UI && NS.UI.toast) NS.UI.toast('四连斩！');
      return;
    }
    if (meleeLocked(G)) return; // 刀战 / 幽灵 / 猎手禁止投雷
    playerThrow(G, G.player);
  };

  /* 按住 E 安放 C4（松开取消，进度回落） */
  Modes.plant = function (flag) { const G = NS.G; if (G) G.plantKey = flag !== false; };

  /* 暴露有效属性计算给 HUD 使用 */
  Modes.__eff = effStats;

  /* 换弹 */
  function reload(G) {
    const P = G.player;
    if (P.reloading || P.dead || meleeLocked(G)) return;
    const w = NS.weapons[P.weapon]; if (!w || w.mag <= 0) return;
    const e = effStats(w);
    if (P.reserve <= 0 || P.ammo >= e.mag) return;
    P.reloading = true;
    P.reloadT = e.reload; P.reloadTotal = e.reload;
    NS.Audio.reload();
  }

  /* ---------- 爆破回合制：观战 / 回合开始 / 回合结算 ---------- */
  function pickSpectate(G, dir) {
    const P = G.player;
    const mates = G.bots.filter(b => !b.dead && b.team === (P.team || 'a'));
    if (!mates.length) { G.spectate = null; return; }
    if (!dir || !G.spectate || G.spectate.dead) { G.spectate = mates[0]; return; }
    let i = mates.indexOf(G.spectate);
    if (i < 0) i = 0;
    G.spectate = mates[(i + dir + mates.length) % mates.length];
  }
  Modes.cycleSpectate = function (dir) {
    const G = NS.G; if (!G || !G.cfg.bomb || !G.player.dead) return;
    pickSpectate(G, dir || 1);
  };

  function startRound(G) {
    const P = G.player;
    const mid = { x: G.map[0].length / 2, y: G.map.length / 2 };
    G.roundOver = false; G.roundEndT = 0; G.roundResult = null; G.roundPhase = 'live';
    G.timeLeft = 110; G.bombPlanted = false; G.bombDefused = false; G.bombTimer = 0; G.bombX = 0; G.bombY = 0;
    G.plantProg = 0; G.plantKey = false; G.defuseProg = 0; G.defuser = null; G.bombSite = null; G.nearSite = null;
    G.bombPlanter = null; G.spectate = null; G.projectiles.length = 0; G.smokes.length = 0; G.fireZones.length = 0; G.pickups.length = 0;
    // 玩家复位：回潜伏者基地，满血满甲，出生保护 3 秒
    P.dead = false; P.infected = false; P.kind = 'soldier'; P.role = 'soldier'; P.team = 'a';
    P.maxHp = 100; P.hp = 100; P.armor = P.maxArmor || 100; P.protectT = 3.0;
    P.reloading = false; P.reloadT = 0; P.fireCd = 0; P.switchCd = 0; P.pendingSwing = null; P.comboLeft = 0;
    P.pitch = 0; P.recoilPitch = 0; P.recoilYaw = 0; P.aiming = false; P.zoomLvl = 0; P.blindT = 0; P.inspectT = 0; P.hurt = 0; P.flash = 0;
    P.streak = 0; P.streakTimer = 0; P.respawnT = 0; P.onGround = true; P.crouch = false; P.crouchH = 0; P.walk = false;
    P.swingT = 0; P.swingDur = 0; P.swingHeavy = false; P.throwT = 0; P.throwDur = 0; P.throwW = null;
    const s0 = pickOpenSpawn(G.map, G.spawns.a, mid);
    P.x = s0.x; P.y = s0.y; P.ang = s0.ang || 0;
    const lo = NS.save.loadout || {};
    P.weapon = (lo.primary && NS.weapons[lo.primary]) ? lo.primary : 'm4a1';
    P.ammoCache = {};
    const pe = effStats(NS.weapons[P.weapon]);
    P.ammo = pe.mag; P.reserve = pe.mag * 4;
    const nadeDefault = ['gr_0', 'gr_2', 'gr_3'];
    let nadeIds = (NS.save.nades && NS.save.nades.length ? NS.save.nades : nadeDefault).filter(id => id && NS.weapons[id] && NS.weapons[id].throw);
    if (!nadeIds.length) nadeIds = nadeDefault.slice();
    P.nadeList = nadeIds.slice(); P.grenades = P.nadeList.length;
    // 双方 Bot 全部回到各自基地，满血满弹，清除上一回合战斗状态
    let idxA = 0;
    for (const b of G.bots) {
      b.dead = false; b.hp = b.maxHp; b.deathAnim = 0; b.deaths = b.deaths || 0;
      const sp = pickOpenSpawn(G.map, G.spawns[b.team] || G.spawns.b, mid);
      let bx = sp.x + (Math.random() - 0.5) * 1.2, by = sp.y + (Math.random() - 0.5) * 1.2;
      if (!NS.Engine.canMove(bx, by, 0.3)) { bx = sp.x; by = sp.y; }
      b.x = bx; b.y = by; b.ang = sp.ang || Math.atan2(mid.y - by, mid.x - bx);
      b.reloadT = 0; b.cooldown = 0; b.reactT = 0; b.burstLeft = 0; b.pauseT = 0; b.hideT = 0; b.tacCd = 0; b.cover = null;
      b.flankT = 0; b.stunT = 0; b.hurt = 0; b.flash = 0; b.shieldT = 0; b._lastTarget = null; b.lastHitBy = null; b.plantT = 0; b.site = null; b._sitePick = null;
      if (b.kind === 'soldier') {
        b.team = b.team === 'a' ? 'a' : 'b';
        b.weapon = NS.Bots.pickWeapon(NS.pick(['rifle', 'smg', 'shotgun']), 0);
        b.ammo = NS.weapons[b.weapon] ? NS.weapons[b.weapon].mag : 30;
        if (b.team === 'a') b._sitePick = (idxA++ % 2) ? 'b' : 'a';
        else b.site = (Math.random() < 0.5) ? 'a' : 'b';
      }
      b._px = undefined; b._py = undefined;
    }
    G.bombSites = NS.bombSites(G.map);
    if (NS.UI && NS.UI.banner) {
      NS.UI.banner('第 ' + G.round + ' 回合', '潜伏者进攻 · 消灭保卫者或安放 C4 获胜 · 先胜 ' + G.roundsToWin + ' 回合', 'win', 2400);
    }
    if (NS.UI && NS.UI.toast) NS.UI.toast('回合 ' + G.round + ' 开始 · 出生保护 3 秒');
  }
  Modes.__startRound = startRound;

  function endRound(G, winner, reason) {
    if (G.roundOver) return;
    G.roundOver = true; G.roundPhase = 'over'; G.roundResult = { winner: winner, reason: reason };
    G.roundEndT = 3.6;
    G.plantKey = false; G.defuseProg = 0; G.defuser = null;
    if (winner === 'a') G.score.a++; else G.score.b++;
    const won = winner === (G.player.team || 'a');
    let sub = '';
    if (reason === 'explode') sub = 'C4 引爆 · 潜伏者获胜';
    else if (reason === 'defuse') sub = 'C4 被拆除 · 保卫者获胜';
    else if (reason === 'elim') sub = (winner === 'a' ? '保卫者' : '潜伏者') + '全灭 · ' + (winner === 'a' ? '潜伏者' : '保卫者') + '获胜';
    else if (reason === 'time') sub = '回合时间耗尽 · 保卫者获胜';
    if (NS.UI && NS.UI.banner) NS.UI.banner(won ? '回合胜利' : '回合失败', sub + ' · 比分 ' + G.score.a + ' : ' + G.score.b, won ? 'win' : 'lose', 3000);
  }
  Modes.__endRound = endRound;

  /* ---------- 主更新 ---------- */
  Modes.update = function (dt) {
    const G = NS.G; if (!G) return;
    const P = G.player;
    const cfgv = G.cfg;
    // 爆破回合结束：冻结战场 3.6 秒后进入下一回合，或达到胜场数后结算整场
    if (cfgv.bomb && G.roundOver) {
      G.roundEndT -= dt;
      if (P.hurt > 0) P.hurt -= dt;
      if (G.roundEndT <= 0) {
        if (G.score.a >= G.roundsToWin || G.score.b >= G.roundsToWin) {
          G.result = G.score.a >= G.roundsToWin ? 'win' : 'lose';
          G.ended = true;
        } else {
          G.round++; startRound(G);
        }
      }
      return;
    }
    if (G.hitmarker > 0) { G.hitmarker -= dt; if (G.hitmarker <= 0) { G.headshot = false; G.killMark = false; } }
    if (G.damageFlash > 0) G.damageFlash -= dt;
    if (G.hurtDirT > 0) G.hurtDirT -= dt;
    if (G.blindT > 0) G.blindT = Math.max(0, G.blindT - dt);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 2.4);
    if (P.flash > 0) P.flash -= dt;
    if (P.hurt > 0) P.hurt -= dt;
    if (P.protectT > 0) P.protectT = Math.max(0, P.protectT - dt);
    if (P.fireCd > 0) P.fireCd -= dt;
    if (P.swingT > 0) P.swingT = Math.max(0, P.swingT - dt);
    if (P.throwT > 0) P.throwT = Math.max(0, P.throwT - dt);
    if (P.switchCd > 0) P.switchCd -= dt;
    if (P.inspectT > 0) P.inspectT -= dt;
    if (P.pendingSwing) {
      P.pendingSwing.t -= dt;
      if (P.pendingSwing.t <= 0) { const sw = P.pendingSwing; P.pendingSwing = null; resolveMelee(G, sw); }
    }
    if (P.comboLeft > 0) {
      P.comboElapsed += dt;
      const need = (4 - P.comboLeft) * 0.18;
      if (P.comboElapsed >= need) {
        const w = NS.weapons.ultimate_blade;
        shootOnce(G, P, w, Modes.__eff(w), 1.7, true);
        P.flash = 0.16; P.comboLeft--;
        P.swingDur = 0.2; P.swingT = 0.2; P.swingHeavy = true;
        if (P.comboLeft <= 0) P.comboElapsed = 0;
      }
    }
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
        // 猎手 / 终极猎手阵亡后以人类士兵身份重生（CF 生化规则）
        if (P._respawnHuman) {
          P._respawnHuman = false;
          P.kind = 'soldier'; P.role = 'soldier'; P.team = 'a'; P.infected = false;
          P.maxHp = 100; P.armor = P.maxArmor || 100;
          const lo0 = NS.save.loadout || {};
          P.weapon = (lo0.primary && NS.weapons[lo0.primary]) ? lo0.primary : 'm4a1';
          P.ammoCache = {};
          if (NS.UI && NS.UI.toast) NS.UI.toast('已重返战场 · 人类佣兵');
        }
        const s = pickOpenSpawn(G.map, G.spawns[P.infected ? 'b' : 'a'], { x: G.map[0].length / 2, y: G.map.length / 2 });
        P.x = s.x; P.y = s.y; P.ang = s.ang || 0; P.dead = false; P.hp = P.maxHp; P.armor = P.maxArmor || 100;
        const w = NS.weapons[P.weapon]; const e = effStats(w);
        P.ammo = e.mag; P.reserve = e.mag * 4; P.reloading = false;
        P.ammoCache = {}; // 重生补给：所有武器弹药重置（含切枪缓存）
        P.protectT = Math.max(P.protectT || 0, 2.0); // 复活后 2 秒出生保护，避免刚复活就被集火秒杀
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
      // 猎手/终极猎手补给箱由 updateZombie 处理（变身），不当成弹药/护甲拾取
      if (pk.type === 'hunter' || pk.type === 'ultimate') continue;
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

    // 烟雾弹烟团 / 燃烧弹火区
    for (let i = G.smokes.length - 1; i >= 0; i--) {
      const sm = G.smokes[i]; sm.ttl -= dt;
      if (sm.ttl <= 0) { if (NS.Render3D && NS.Render3D.smokeEnd) NS.Render3D.smokeEnd(sm); G.smokes.splice(i, 1); }
    }
    for (let i = G.fireZones.length - 1; i >= 0; i--) {
      const fz = G.fireZones[i]; fz.ttl -= dt;
      if (fz.ttl <= 0) { if (NS.Render3D && NS.Render3D.fireEnd) NS.Render3D.fireEnd(fz); G.fireZones.splice(i, 1); continue; }
      fz.tick = (fz.tick === undefined ? 0.2 : fz.tick) - dt;
      if (fz.tick <= 0) {
        fz.tick = 0.45;
        for (const bot of G.bots) {
          if (bot.dead) continue;
          if (G.cfg.team && bot.team === fz.team) continue; // 己方燃烧区不伤队友
          if (NS.dist(fz.x, fz.y, bot.x, bot.y) < fz.r) NS.Bots.applyDamage(bot, fz.dmg, G.player, G);
        }
        if (!P.dead && fz.team !== P.team && NS.dist(fz.x, fz.y, P.x, P.y) < fz.r) {
          P.hp -= Math.round(fz.dmg * 0.6);
          if (P.hp <= 0) { P.hp = 0; if (G.onPlayerDeath) G.onPlayerDeath(null); }
          else if (G.onPlayerHurt) G.onPlayerHurt({ x: fz.x, y: fz.y });
        }
      }
    }

    // 爆破模式
    if (cfgv.bomb) updateBomb(G, dt);
    // 生化：补给箱 / 猎手变身 / 潜能
    if (cfgv.zombie) updateZombie(G, dt);

    // 倒计时（C4 已安放后由炸弹倒计时接管）
    if (!(cfgv.bomb && G.bombPlanted)) {
      G.timeLeft -= dt;
      if (G.timeLeft <= 0) G.timeLeft = 0;
    }

    checkEnd(G);
  };

  /* ---------- 生化：补给箱 / 猎手 / 终极猎手 ---------- */
  function humanAlive(G) {
    return G.bots.filter(b => !b.dead && b.team === 'a' && (b.kind === 'soldier' || b.kind === 'hunter' || b.kind === 'ultimate')).length
      + (!G.player.dead && !G.player.infected && G.player.team === 'a' ? 1 : 0);
  }
  function spawnSupply(G, type) {
    const arr = (G.spawns.a || []).filter(s => NS.Engine.canMove(s.x, s.y, 0.4));
    const s = NS.pick(arr.length ? arr : (G.spawns.a || [{ x: 2.5, y: 2.5 }]));
    G.pickups.push({ x: s.x, y: s.y, type: type, ttl: 30, bob: Math.random() * 6.28 });
  }
  function transformBot(bot, type) {
    const ult = type === 'ultimate';
    bot.kind = ult ? 'ultimate' : 'hunter'; bot.role = bot.kind;
    bot.team = 'a'; bot.maxHp = ult ? 900 : 600; bot.hp = bot.maxHp;
    bot.weapon = ult ? 'ultimate_blade' : 'hunter_blade';
    bot.ammo = 0; bot.speed = ult ? 4.3 : 4.0; bot.noRespawn = false;
    bot._lastTarget = null; bot.reactT = 0; bot.cover = null; bot.hideT = 0;
  }
  function transformPlayer(G, type) {
    const P = G.player, ult = type === 'ultimate';
    P.kind = ult ? 'ultimate' : 'hunter'; P.role = P.kind;
    P.maxHp = ult ? 900 : 600; P.hp = P.maxHp;
    P.weapon = ult ? 'ultimate_blade' : 'hunter_blade';
    P.ammo = 0; P.reserve = 0; P.reloading = false; P.ammoCache = {}; P.pendingSwing = null;
    P.nadeList = []; P.grenades = 0;
    if (NS.Audio.killConfirm) NS.Audio.killConfirm();
    if (NS.UI && NS.UI.banner) NS.UI.banner(ult ? '终极猎手' : '幽灵猎手', ult ? '绯刃在手 · 按 G 释放四连斩' : '近身击杀可彻底消灭幽灵', 'win', 2400);
  }
  function updateZombie(G, dt) {
    const P = G.player, tLeft = G.timeLeft, hum = humanAlive(G);
    // 补给箱投放：按时间与存活人类数触发（CF 终结者规则）
    if (!G.hunterBoxesSpawned && (tLeft <= 150 || hum <= 3)) {
      G.hunterBoxesSpawned = 1;
      const n = Math.min(3, Math.max(1, hum));
      for (let i = 0; i < n; i++) spawnSupply(G, 'hunter');
      if (NS.UI && NS.UI.banner) NS.UI.banner('猎手补给箱已投放', '拾取蓝色补给箱可变身幽灵猎手', 'win', 2600);
    }
    if (!G.ultimateBoxesSpawned && (tLeft <= 100 || hum <= 2)) {
      G.ultimateBoxesSpawned = 1;
      const n = Math.min(2, Math.max(1, hum - 1));
      for (let i = 0; i < n; i++) spawnSupply(G, 'ultimate');
      if (NS.UI && NS.UI.banner) NS.UI.banner('终极猎手补给箱已投放', '拾取可变身终极猎手 · 按 G 释放四连斩', 'win', 2600);
    }
    // 人类拾取补给箱变身
    for (let i = G.pickups.length - 1; i >= 0; i--) {
      const pk = G.pickups[i];
      if (pk.type !== 'hunter' && pk.type !== 'ultimate') continue;
      if (!P.dead && !P.infected && P.team === 'a' && NS.dist(P.x, P.y, pk.x, pk.y) < 1.0) {
        transformPlayer(G, pk.type); G.pickups.splice(i, 1); continue;
      }
      for (const b of G.bots) {
        if (b.dead || b.team !== 'a' || b.kind !== 'soldier') continue;
        if (NS.dist(b.x, b.y, pk.x, pk.y) < 1.0) { transformBot(b, pk.type); G.pickups.splice(i, 1); break; }
      }
    }
    // 英雄主义潜能：累计伤害达标后自动变终极猎手
    if (G.potential) updatePotential(G, dt);
    if (G._heroDmgNeed && !P.infected && P.kind === 'hunter' && P.damageDealt >= G._heroDmgNeed) {
      G._heroDmgNeed = 0; transformPlayer(G, 'ultimate');
    }
  }
  Modes.__transformPlayer = transformPlayer;

  function explode(G, pr) {
    const kind = pr.kind || 'he';
    const px = pr.x, py = pr.y;
    const dPlayer = NS.dist(G.player.x, G.player.y, px, py);
    if (kind === 'smoke') {
      const sm = { x: px, y: py, r: pr.radius || 4.2, ttl: 14, max: 14 };
      G.smokes.push(sm);
      NS.Audio.smokePop && NS.Audio.smokePop(dPlayer);
      return;
    }
    if (kind === 'flash') {
      const R = pr.radius || 14;
      if (NS.Render3D && NS.Render3D.flashBang) NS.Render3D.flashBang(px, py);
      NS.Audio.flashBang && NS.Audio.flashBang(dPlayer);
      if (!G.player.dead && dPlayer < R) {
        const rel = Math.abs(NS.angNorm(Math.atan2(py - G.player.y, px - G.player.x) - G.player.ang));
        const facing = rel < Math.PI * 0.62 ? 1 : 0.45; // 背对闪光效果减弱
        G.blindT = Math.max(G.blindT || 0, (1 - dPlayer / R * 0.55) * 2.8 * facing);
      }
      for (const bot of G.bots) {
        if (bot.dead || bot.kind === 'zombie') continue;
        const d = NS.dist(px, py, bot.x, bot.y);
        if (d < R) bot.stunT = Math.max(bot.stunT || 0, (1 - d / R * 0.55) * 3.2);
      }
      return;
    }
    if (kind === 'fire') {
      const fz = { x: px, y: py, r: pr.radius || 3.2, ttl: 6.0, tick: 0.25, team: pr.team, dmg: pr.dmg || 12 };
      G.fireZones.push(fz);
      if (NS.Render3D && NS.Render3D.explode) NS.Render3D.explode(px, py);
      NS.Audio.explode(dPlayer * 0.5);
      NS.Audio.fireBurst && NS.Audio.fireBurst();
      return;
    }
    // 高爆手雷
    NS.Audio.explode(dPlayer);
    if (NS.Render3D) NS.Render3D.explode(px, py);
    const radius = pr.radius || 4.2;
    for (const bot of G.bots) {
      if (bot.dead) continue;
      if (G.cfg.team && bot.team === pr.team) continue; // 己方手雷不伤队友（TDM / 生化人类阵营）
      const d = NS.dist(px, py, bot.x, bot.y);
      if (d < radius && NS.Engine.lineClear(px, py, bot.x, bot.y)) NS.Bots.applyDamage(bot, Math.round(pr.dmg * (1 - d / radius)), G.player, G);
    }
    if (dPlayer < radius && pr.team !== G.player.team && !G.player.dead) {
      G.player.hp -= Math.round(pr.dmg * 0.6);
      if (G.player.hp <= 0) { G.player.hp = 0; if (G.onPlayerDeath) G.onPlayerDeath(null); }
      else if (G.onPlayerHurt) G.onPlayerHurt(null);
    }
    if (dPlayer < radius * 1.8) G.shake = Math.max(G.shake || 0, (1 - dPlayer / (radius * 1.8)) * 0.7);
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
            G.bombTimer = G.bombTotal; G.bombBeepT = 1; G.defuseProg = 0; G.defuser = null; G.bombPlanter = P;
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
          G.bombDefused = true;
          NS.Audio.bombDefused();
          endRound(G, 'b', 'defuse');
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
        if (!P.dead && NS.dist(P.x, P.y, bx, by) < R) { P.hp = 0; if (G.onPlayerDeath) G.onPlayerDeath(null); }
        Eco_inc('bombExplode', 1);
        endRound(G, 'a', 'explode');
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
      const zombies = G.bots.filter(b => !b.dead && (b.kind === 'zombie' || b.kind === 'terminator')).length + (!G.player.dead && G.player.infected ? 1 : 0);
      const humans = G.bots.filter(b => !b.dead && b.team === 'a' && (b.kind === 'soldier' || b.kind === 'hunter' || b.kind === 'ultimate')).length + (!G.player.dead && !G.player.infected && G.player.team === 'a' ? 1 : 0);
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
        // ffa/knife：以玩家击杀数或最高击杀判定（时间到：击杀数不低于全场最高即胜，平局判玩家胜）
        const topBot = Math.max(0, ...G.bots.map(b => b.kills));
        if (G.player.kills >= goal) { G.result = 'win'; G.ended = true; }
        else if (G.timeLeft <= 0) { G.result = G.player.kills >= topBot ? 'win' : 'lose'; G.ended = true; }
        else if (topBot >= goal) { G.result = 'lose'; G.ended = true; }
      }
      if (!G.ended && G.timeLeft <= 0) { G.result = G.score.a >= G.score.b ? 'win' : 'lose'; G.ended = true; }
    }
    if (cfgv.bomb) {
      if (G.roundOver) return;
      // 回合制一命：任意一方全灭即结束回合；C4 已安放后攻方全灭不判负，等引爆或拆除
      if (G.bombPlanted) {
        if (aliveB === 0) endRound(G, 'a', 'elim');
        return;
      }
      if (aliveB === 0) endRound(G, 'a', 'elim');
      else if (aliveA === 0) endRound(G, 'b', 'elim');
      else if (G.timeLeft <= 0) endRound(G, 'b', 'time');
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
