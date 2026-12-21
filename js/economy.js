/* ============================================================
 * FireStrike — economy.js
 * 货币、抽奖、签到、任务、活动、军衔、仓库/装备、排位段位
 * 所有数据操作基于 NS.save
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Eco = (NS.Eco = {});

  function today() { const d = new Date(); return d.getFullYear() + '-' + NS.pad(d.getMonth() + 1) + '-' + NS.pad(d.getDate()); }
  const VAL = [60, 120, 260, 600, 1500, 3000]; // 各稀有度折算价值(gp)

  Eco.addGp = function (n) { NS.save.gp += n; };
  Eco.addDiamond = function (n) { NS.save.diamond += n; };
  Eco.spendGp = function (n) { if (NS.save.gp < n) return false; NS.save.gp -= n; return true; };
  Eco.spendDiamond = function (n) { if (NS.save.diamond < n) return false; NS.save.diamond -= n; return true; };

  /* 等级 / 军衔 */
  Eco.addXp = function (n) {
    NS.save.xp += n;
    let leveled = false;
    while (NS.save.level < 16 && NS.save.xp >= NS.xpForLevel(NS.save.level)) {
      NS.save.xp -= NS.xpForLevel(NS.save.level);
      NS.save.level++;
      NS.save.gp += 300; NS.save.diamond += 20;
      leveled = true;
    }
    return leveled;
  };
  Eco.rankName = function () {
    const lv = Math.min(NS.save.level, 16);
    return (NS.MILITARY_RANKS.find(r => r.level === lv) || NS.MILITARY_RANKS[15]).name;
  };

  /* ---------- 抽奖 ---------- */
  function rollRarity(pool, pity) {
    // 保底：pity 达到阈值则必出稀有+
    if (pity >= 60) return NS.rndInt(3, 5);
    const w = pool.weights;
    let total = 0; for (const x of w) total += x;
    let r = Math.random() * total;
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }
  function weaponOfRarity(rarity, excludeHero) {
    let pool = NS.weaponList.filter(w => w.rarity === rarity);
    if (excludeHero) pool = pool.filter(w => !w.isHero);
    if (!pool.length) pool = NS.weaponList.filter(w => w.rarity === rarity);
    return NS.pick(pool);
  }
  Eco.pull = function (boxKey, count) {
    const pool = NS.GACHA[boxKey];
    if (!pool) return [];
    // 原子扣费
    const needGp = pool.cost.gp * count, needDm = pool.cost.diamond * count;
    if (NS.save.gp < needGp || NS.save.diamond < needDm) return null;
    NS.save.gp -= needGp; NS.save.diamond -= needDm;
    const results = [];
    const guarantee = pool.guarantee;
    for (let i = 0; i < count; i++) {
      NS.save.pity[pool.pityKey] = (NS.save.pity[pool.pityKey] || 0) + 1;
      const pity = NS.save.pity[pool.pityKey];
      let r = rollRarity(pool, pity);
      // 十连保底：第10抽至少保证稀有+
      if (count === 10 && i === 9 && r < guarantee) r = guarantee;
      if (r >= guarantee) NS.save.pity[pool.pityKey] = 0;
      const w = weaponOfRarity(r, r === 3); // 英雄级仅从手工池出
      const dup = !!NS.save.weapons[w.id];
      let refund = 0;
      if (dup) refund = Math.floor(VAL[w.rarity] * 0.35);
      else NS.save.weapons[w.id] = { owned: 1 };
      if (dup) NS.save.gp += refund;
      else if (w.rarity >= 4) NS.save.diamond += 10;
      results.push({ weapon: w, dup, refund, rarity: w.rarity });
      NS.Eco.trackMission('gacha', 1);
    }
    return results;
  };

  /* ---------- 每日签到 ---------- */
  Eco.checkin = function () {
    const t = today();
    if (NS.save.checkin.last === t) return null;
    NS.save.checkin.last = t;
    NS.save.checkin.day = (NS.save.checkin.day || 0) + 1;
    const day = NS.save.checkin.day;
    const rewards = [
      { gp: 500, diamond: 0 }, { gp: 800, diamond: 5 }, { gp: 1000, diamond: 10 }, { gp: 1500, diamond: 15 },
      { gp: 2000, diamond: 20 }, { gp: 2500, diamond: 30 }, { gp: 3000, diamond: 50, weapon: 'hero_blade' },
    ];
    const r = rewards[(day - 1) % rewards.length];
    NS.save.gp += r.gp; NS.save.diamond += r.diamond;
    if (r.weapon) NS.save.weapons[r.weapon] = { owned: 1 };
    return { day, ...r };
  };

  /* ---------- 任务 ---------- */
  Eco.ensureMissions = function () {
    const t = today();
    if (NS.save.missions.last === t && NS.save.missions.list.length) return;
    NS.save.missions.last = t;
    const pool = NS.shuffle(NS.MISSION_POOL).slice(0, 4);
    NS.save.missions.list = pool.map(m => ({ id: m.id, prog: 0, claimed: false }));
  };
  Eco.trackMission = function (type, n) {
    if (!NS.save.missions.list) return;
    for (const m of NS.save.missions.list) {
      const def = NS.MISSION_POOL.find(d => d.id === m.id);
      if (def && def.type === type && !m.claimed) m.prog = Math.min(def.need, m.prog + n);
    }
  };
  Eco.claimMission = function (id) {
    const m = NS.save.missions.list.find(x => x.id === id);
    if (!m || m.claimed) return null;
    const def = NS.MISSION_POOL.find(d => d.id === id);
    if (m.prog < def.need) return null;
    m.claimed = true;
    NS.save.gp += def.reward.gp; NS.save.diamond += def.reward.diamond;
    return def.reward;
  };

  /* ---------- 活动 ---------- */
  Eco.activityProgress = function (type, n) {
    for (const a of NS.ACTIVITIES) {
      if (a.type !== type || a.type === 'double') continue;
      const rec = NS.save.activities[a.id] = NS.save.activities[a.id] || { prog: 0, claimed: false };
      if (!rec.claimed) rec.prog = Math.min(a.need, rec.prog + n);
    }
  };
  Eco.claimActivity = function (id) {
    const a = NS.ACTIVITIES.find(x => x.id === id);
    if (!a) return null;
    const rec = NS.save.activities[id] = NS.save.activities[id] || { prog: 0, claimed: false };
    if (rec.claimed || (a.need && rec.prog < a.need)) return null;
    rec.claimed = true;
    if (a.reward) {
      NS.save.gp += a.reward.gp || 0; NS.save.diamond += a.reward.diamond || 0;
      if (a.reward.weapon) NS.save.weapons[a.reward.weapon] = { owned: 1 };
    }
    return a;
  };

  /* ---------- 仓库 / 装备 ---------- */
  Eco.hasWeapon = function (id) {
    // 投掷物为制式携带装备（高爆/燃烧/闪光/烟雾），默认全部可用，不再出现「投掷武器为空」
    const w = NS.weapons[id];
    if (w && w.cat === 'grenade') return true;
    return !!NS.save.weapons[id];
  };
  Eco.ownedList = function () { return NS.weaponList.filter(w => NS.save.weapons[w.id]); };
  Eco.ensureStarter = function () {
    if (!NS.save.weapons.m4a1) NS.save.weapons.m4a1 = { owned: 1 };
    if (!NS.save.weapons.glock) NS.save.weapons.glock = { owned: 1 };
    if (!NS.save.weapons.knife) NS.save.weapons.knife = { owned: 1 };
    // 旧存档迁移：昔日误建的 hero_m4holo 更正为 M200-幻神
    if (NS.save.weapons.hero_m4holo) { delete NS.save.weapons.hero_m4holo; if (!NS.save.weapons.hero_m200holo) NS.save.weapons.hero_m200holo = { owned: 1, trial: 1 }; }
    const lo0 = NS.save.loadout;
    if (lo0) for (const k of ['primary', 'secondary', 'melee']) if (lo0[k] === 'hero_m4holo') lo0[k] = 'hero_m200holo';
    // 经典旗舰武器默认开通（英雄体验卡），开局即可在仓库/大厅装备使用
    let granted = false;
    NS.weaponList.forEach(w => {
      if (w.flagship && !NS.save.weapons[w.id]) { NS.save.weapons[w.id] = { owned: 1, trial: 1 }; granted = true; }
    });
    // 新获得旗舰武器且玩家还停在初始三件套：自动装备一套经典旗舰（雷神 / COP / 屠龙）
    const lo = NS.save.loadout || (NS.save.loadout = {});
    if (granted && lo.primary === 'm4a1' && lo.secondary === 'glock' && lo.melee === 'knife') {
      lo.primary = 'hero_m4thunder'; lo.secondary = 'hero_cop357'; lo.melee = 'hero_dragonsaber';
    }
    // 背包投掷位默认配置：高爆手雷 / 闪光弹 / 烟雾弹 各 1 枚
    if (!NS.save.nades || !NS.save.nades.length) NS.save.nades = ['gr_0', 'gr_2', 'gr_3'];
    // 英雄级角色 / 全部服饰装饰默认开通（开局即可在大厅、仓库与装饰页装备）
    if (!NS.save.characters) NS.save.characters = {};
    if (!NS.save.decos) NS.save.decos = {};
    if (!NS.save.look) NS.save.look = {};
    let chGranted = false;
    if (NS.CHARACTERS) NS.CHARACTERS.forEach(c => { if (!NS.save.characters[c.id]) { NS.save.characters[c.id] = { owned: 1 }; chGranted = true; } });
    if (NS.DECOS) NS.DECOS.forEach(d => { if (!NS.save.decos[d.id]) NS.save.decos[d.id] = { owned: 1 }; });
    if (!NS.save.look.char || !NS.charMap || !NS.charMap[NS.save.look.char]) NS.save.look.char = 'judgement';
    // 首次开通时为大厅角色预装一套展示装饰（天使之翼 / 魔龙戒指 / 幸运猫挂饰）
    if (chGranted && NS.DECO_CATS && !NS.DECO_CATS.some(c => NS.save.look[c.id])) {
      NS.save.look.back = 'back_angel'; NS.save.look.ring = 'ring_dragon'; NS.save.look.charm = 'charm_cat';
    }
    ['m4a1', 'glock', 'knife'].forEach(id => { if (!NS.weapons[id]) { /* 兜底 id */ } });
  };
  Eco.setLoadout = function (slot, id) {
    NS.save.loadout[slot] = id;
    NS.saveSave(NS.save);
  };
  Eco.weapon = function (id) { return NS.weapons[id] || NS.weapons.m4a1; };

  /* ---------- 英雄级角色 / 服饰装饰 ---------- */
  Eco.hasChar = function (id) { return !!NS.save.characters[id]; };
  Eco.char = function () {
    const id = NS.save.look && NS.save.look.char;
    return (id && NS.charMap && NS.charMap[id]) || NS.CHARACTERS[0];
  };
  Eco.charBonus = function () {
    const c = Eco.char();
    return (c && c.bonus) || { armor: 0, speed: 0 };
  };
  Eco.setChar = function (id) {
    if (!NS.charMap || !NS.charMap[id]) return false;
    if (!NS.save.characters[id]) NS.save.characters[id] = { owned: 1 };
    if (!NS.save.look) NS.save.look = {};
    NS.save.look.char = id;
    NS.saveSave(NS.save);
    return true;
  };
  Eco.hasDeco = function (id) { return !!NS.save.decos[id]; };
  Eco.deco = function (cat) {
    const id = NS.save.look && NS.save.look[cat];
    return (id && NS.decoMap && NS.decoMap[id]) || null;
  };
  Eco.setDeco = function (cat, id) {
    if (!NS.save.look) NS.save.look = {};
    if (!id) { NS.save.look[cat] = ''; NS.saveSave(NS.save); return true; }
    if (!NS.decoMap || !NS.decoMap[id]) return false;
    if (NS.decoMap[id].cat !== cat) return false;
    if (!NS.save.decos[id]) NS.save.decos[id] = { owned: 1 };
    NS.save.look[cat] = id;
    NS.saveSave(NS.save);
    return true;
  };
  Eco.toggleDeco = function (id) {
    const d = NS.decoMap && NS.decoMap[id];
    if (!d) return false;
    if (NS.save.look && NS.save.look[d.cat] === id) return Eco.setDeco(d.cat, '');
    return Eco.setDeco(d.cat, id);
  };

  /* ---------- 排位段位 ---------- */
  Eco.rankInfo = function () {
    const rp = NS.save.rankPoints;
    for (const r of NS.RANKS) if (rp < r.max) return r;
    return NS.RANKS[NS.RANKS.length - 1];
  };
  Eco.applyRankResult = function (win) {
    const gain = win ? 28 : -14;
    NS.save.rankPoints = Math.max(0, NS.save.rankPoints + gain);
    return gain;
  };

  /* ---------- 对局结算 ---------- */
  Eco.rewardMatch = function (modeId, won, kills, timeSec) {
    const cfg = NS.MODES[modeId] || NS.MODES.tdm;
    const base = cfg.ranked ? 180 : 120;
    const weekend = new Date().getDay() === 0 || new Date().getDay() === 6;
    let gp = Math.floor((base + kills * 25) * (won ? 1.5 : 0.8) * (weekend ? 2 : 1));
    const diamond = won ? (cfg.ranked ? 15 : 6) : 2;
    const xp = Math.floor((base + kills * 20) * (won ? 1.4 : 0.9));
    NS.save.gp += gp; NS.save.diamond += diamond;
    const leveled = Eco.addXp(xp);
    NS.save.stats.kills += kills; NS.save.stats.matches++;
    if (won) NS.save.stats.wins++;
    if (kills > NS.save.stats.bestKills) NS.save.stats.bestKills = kills;
    NS.save.stats.playTime += Math.floor(timeSec / 60);
    Eco.trackMission('match', 1);
    if (won) Eco.trackMission('win', 1);
    Eco.activityProgress('match', 1);
    return { gp, diamond, xp, leveled, weekend };
  };
})();
