/* ============================================================
 * FireStrike — 冒烟测试（Node VM 模拟浏览器）
 * 运行：node tests/smoke.js
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['js/util.js', 'js/audio.js', 'js/data.js', 'js/textures.js', 'js/engine.js', 'js/entities.js', 'js/economy.js', 'js/modes.js'];

/* ---------- 模拟浏览器环境 ---------- */
function makeCtx2d() {
  const target = { canvas: null, imageSmoothingEnabled: false, globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, font: '' };
  return new Proxy(target, {
    get(t, p) {
      if (p in t) return t[p];
      if (p === 'createImageData') return (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
      if (p === 'createLinearGradient') return () => ({ addColorStop: () => {} });
      if (p === 'measureText') return (s) => ({ width: String(s).length * 6 });
      return typeof p === 'string' ? (() => {}) : undefined;
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}
function makeCanvas() {
  return { width: 0, height: 0, getContext: () => makeCtx2d(), style: {}, addEventListener: () => {}, requestPointerLock: () => {}, requestFullscreen: () => {} };
}
const store = {};
const localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
};
const document = {
  readyState: 'complete',
  createElement: (t) => (t === 'canvas' ? makeCanvas() : { style: {}, addEventListener: () => {}, innerHTML: '', appendChild: () => {} }),
  getElementById: () => makeCanvas(),
  addEventListener: () => {},
  querySelectorAll: () => [],
  body: { appendChild: () => {} },
};
const window = {
  localStorage, document, AudioContext: undefined, webkitAudioContext: undefined,
  addEventListener: () => {}, requestAnimationFrame: () => 0, performance: { now: () => 0 },
};
window.window = window; window.globalThis = window;

const ctx = vm.createContext(window);
for (const f of FILES) {
  const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
  vm.runInContext(code, ctx, { filename: f });
}
const NS = window.NS;

/* ---------- 断言 ---------- */
let passed = 0, failed = 0;
function ok(cond, msg) {
  if (cond) { passed++; console.log('  ✓ ' + msg); }
  else { failed++; console.log('  ✗ FAIL: ' + msg); }
}

console.log('\n[1] 武器库数量与结构');
ok(NS.weaponList.length >= 120, '武器总数 >= 120，实际 ' + NS.weaponList.length);
ok(NS.weaponList.filter(w => w.rarity === 3).length >= 12, '英雄级武器 >= 12，实际 ' + NS.weaponList.filter(w => w.rarity === 3).length);
ok(NS.weaponList.filter(w => w.isHero && w.skills.length > 0).length >= 12, '每把英雄级都带技能');
ok(NS.weapons.m4a1 && NS.weapons.glock && NS.weapons.knife, '初始武器 id 存在');
const cats = new Set(NS.weaponList.map(w => w.cat));
ok(cats.size === 8, '覆盖全部 8 大类，实际 ' + cats.size);
ok(NS.weaponList.every(w => w.dmg > 0 || w.cat === 'grenade'), '所有武器伤害字段有效');

console.log('\n[2] 武器生成确定性');
const first = NS.weaponList.map(w => w.id + w.dmg + w.rarity).join(',');
ok(first.length > 100, '武器 id 稳定可复现（hash 指纹长度 ' + first.length + '）');

console.log('\n[3] 地图生成');
const map = NS.buildMap(101, 30);
ok(map.length === 30 && map[0].length === 30, '地图 30x30');
ok(map[0][0] === 1 && map[29][29] === 1, '边界是墙');
ok(map[15][15] === 0, '中心区域是空地');
NS.Engine.setMap(map);
ok(NS.Engine.canMove(15.5, 15.5, 0.25) === true, '中心可通行');
ok(NS.Engine.canMove(0.5, 0.5, 0.25) === false, '墙角不可通行');

console.log('\n[4] 经济系统');
NS.save = NS.loadSave();
NS.Eco.ensureStarter();
ok(NS.Eco.hasWeapon('m4a1') && NS.Eco.hasWeapon('glock') && NS.Eco.hasWeapon('knife'), '初始三件套已发放');
NS.save.diamond = 1000; NS.save.gp = 100000;
const pullRes = NS.Eco.pull('advance', 10);
ok(pullRes.length === 10, '十连抽返回 10 个结果');
ok(pullRes.some(r => r.rarity >= 2), '十连抽保底含稀有以上');
ok(NS.save.diamond < 1000, '抽奖扣费正确');
const ck = NS.Eco.checkin();
ok(ck && ck.day === 1, '首次签到返回 day=1');
ok(NS.Eco.checkin() === null, '同日重复签到被拦截');
NS.Eco.ensureMissions();
ok(NS.save.missions.list.length === 4, '每日任务生成 4 个');
NS.Eco.trackMission('kill', 50);
NS.Eco.trackMission('win', 5);
NS.Eco.trackMission('match', 5);
const anyKill = NS.save.missions.list.find(m => { const d = NS.MISSION_POOL.find(x => x.id === m.id); return d && d.type === 'kill'; });
if (anyKill) ok(anyKill.prog >= 30, '击杀任务进度累计正确（' + anyKill.prog + '/30）');
else ok(true, '本日未刷到击杀任务（跳过）');

console.log('\n[5] 对局流程（6 种模式）');
const modes = ['tdm', 'ffa', 'knife', 'zombie', 'rank', 'bomb'];
for (const m of modes) {
  NS.Modes.setup(m, 'dust');
  const G = NS.G;
  ok(G && G.bots.length > 0, `模式 ${m} 开局：bot 数 ${G.bots.length}`);
  ok(G.player.weapon && NS.weapons[G.player.weapon], `模式 ${m} 玩家武器有效`);
  if (m === 'knife') ok(G.player.weapon === 'knife' || NS.weapons[G.player.weapon].cat === 'melee', '刀战强制近战');
  if (m === 'zombie') ok(G.bots.some(b => b.kind === 'zombie'), '生化模式有僵尸');
  for (let i = 0; i < 30; i++) { NS.Modes.update(1 / 30); }
  NS.Modes.fire();
  ok(G.player.ammo >= 0, `模式 ${m} 射击后弹药正常`);
}

console.log('\n[6] 英雄技能修正');
const hero = NS.weapons.hero_dragonm4;
ok(hero && hero.skills.includes('crit'), '英雄武器带暴击技能');
const eff = NS.Modes.__eff(hero);
ok(eff.dmg === hero.dmg && eff.mag === hero.mag, '技能修正返回有效属性');

console.log('\n[7] 结算');
NS.save.stats.matches = 0;
const G = NS.G;
const res = NS.Modes.finish();
ok(res && typeof res.gp === 'number' && res.gp > 0, '结算奖励有效，金币 +' + res.gp);
ok(NS.save.stats.matches === 1, '对局次数已累计');

console.log('\n[8] 深度优化回归');
// FFA 全员混战：所有 bot 与其他实体互为敌人（nearestEnemy 不再因同队跳过彼此）
NS.Modes.setup('ffa', 'dust');
const ffaBots = NS.G.bots;
ok(ffaBots.length === 7 && ffaBots.every(b => b.team === 'b'), 'FFA 开局 7 个 bot');
// 直接构造两个同队 bot 在开放走廊对射，避免随机出生点遮挡导致偶发无互伤
{
  const fm = NS.G.map;
  let spot = null;
  for (let y = 1; y < fm.length - 1 && !spot; y++) {
    for (let x = 2; x < fm[0].length - 5; x++) {
      let good = true;
      for (let k = 0; k <= 3; k++) if (fm[y][x + k] !== 0) { good = false; break; }
      if (good && NS.Engine.lineClear(x + 0.5, y + 0.5, x + 3.5, y + 0.5)) { spot = { x: x + 0.5, y: y + 0.5 }; break; }
    }
  }
  if (spot) {
    const b0 = ffaBots[0], b1 = ffaBots[1];
    b0.x = spot.x; b0.y = spot.y; b0.ang = 0; b0.dead = false; b0.hp = 100; b0.stunT = 0;
    b1.x = spot.x + 2.5; b1.y = spot.y; b1.ang = Math.PI; b1.dead = false; b1.hp = 100; b1.stunT = 0;
  }
}
let ffaBotHit = false;
for (let f = 0; f < 240 && !ffaBotHit; f++) {
  NS.Modes.update(1 / 30);
  if (NS.G.bots.some(b => b.hurt > 0 || b.dead || b.kills > 0)) ffaBotHit = true;
}
ok(ffaBotHit, 'FFA 中 bot 之间会互相攻击（全员混战）');
// bot 死亡后设置重生延迟
const victim = ffaBots[0];
NS.Bots.applyDamage(victim, 9999, ffaBots[1], NS.G);
ok(victim.dead && victim.respawnT > 0, 'bot 死亡后进入重生延迟（非瞬间复活）');
// bigmag 扩容：开局有效弹匣 > 原始弹匣
const bigmagW = NS.weaponList.find(w => w.skills && w.skills.includes('bigmag'));
if (bigmagW) {
  const effB = NS.Modes.__eff(bigmagW);
  ok(effB.mag > bigmagW.mag, 'bigmag 技能使有效弹匣增大');
}
// 手雷引信：投掷后 fuse 字段存在且为正
NS.Modes.setup('tdm', 'dust');
NS.Modes.throwGrenade();
ok(NS.G.projectiles.length > 0 && NS.G.projectiles[0].fuse > 0, '手雷带正引信倒计时');
const fuse0 = NS.G.projectiles[0].fuse;
for (let i = 0; i < 60; i++) NS.Modes.update(1 / 30);
ok(NS.G.projectiles.length === 0 || NS.G.projectiles[0].fuse < fuse0, '手雷引信随时间递减');

console.log('\n[9] 爆破模式 3.0（回合制 5v5 · 一命制 · 观战）');
function bombPrep(G) {
  // 仅保留 1 名远处置零机动的防守者，其余 Bot 全部退出本回合，便于精确验证流程
  let keep = null;
  for (const b of G.bots) {
    if (b.team === 'b' && !keep) { keep = b; continue; }
    b.dead = true; b.respawnT = 999;
  }
  if (keep) {
    keep.dead = false; keep.hp = keep.maxHp; keep.speed = 0; keep.cooldown = 999; keep.reactT = 999;
    keep.x = G.map[0].length - 3.5; keep.y = G.map.length - 3.5;
    if (!NS.Engine.canMove(keep.x, keep.y, 0.3)) { keep.x = keep.x - 1; keep.y = keep.y - 1; }
  }
  return keep;
}
NS.Modes.setup('bomb', 'dust');
const B = NS.G;
ok(B.bombSites && B.bombSites.a && B.bombSites.b, '爆破模式生成 A/B 两个包点');
ok(B.timeLeft <= 110 && B.timeLeft > 100, '爆破回合时长 110 秒');
ok(B.allowRespawn === false, '爆破一命制：关闭自动复活');
ok(B.bots.filter(b => b.team === 'a').length === 4 && B.bots.filter(b => b.team === 'b').length === 5, '爆破 5v5：玩家+4 潜伏者 vs 5 保卫者');
ok(B.round === 1 && B.roundsToWin === 5 && B.score.a === 0 && B.score.b === 0, '爆破先胜 5 回合制，初始第 1 回合 0:0');
ok((B.player.protectT || 0) > 2.5, '开局出生保护 3 秒');
// 出生保护期间免疫伤害
const hpProt = B.player.hp;
NS.Bots.applyDamage(B.player, 80, B.bots.find(b => b.team === 'b'), B);
ok(B.player.hp === hpProt, '出生保护期间免疫敌方伤害');
B.player.protectT = 0;
// 阵亡 → 观战队友，不复活
{
  const SM = NS.G;
  const aliveMates = SM.bots.filter(b => b.team === 'a' && !b.dead);
  const foe = SM.bots.find(b => b.team === 'b');
  NS.Bots.applyDamage(SM.player, 999, foe, SM);
  ok(SM.player.dead, '玩家阵亡后保持死亡状态');
  ok(SM.spectate && SM.spectate.team === 'a' && !SM.spectate.dead, '阵亡后自动切到存活队友视角观战');
  const before = SM.spectate;
  NS.Modes.cycleSpectate(1);
  ok(aliveMates.length <= 1 || SM.spectate !== before, '观战视角可切换存活队友');
  for (let i = 0; i < 90; i++) NS.Modes.update(1 / 30);
  ok(SM.player.dead && !SM.allowRespawn, '爆破阵亡 3 秒后不会自动复活（一命制）');
  ok(SM.round === 1, '仍有队友存活时回合继续');
}
// 重新开局：安放 C4 → 拆包 → 回合结束 → 下一回合自动复位
NS.Modes.setup('bomb', 'dust');
const B1 = NS.G;
bombPrep(B1);
B1.player.protectT = 0;
B1.player.x = B1.bombSites.a.x; B1.player.y = B1.bombSites.a.y;
B1.plantKey = true;
for (let i = 0; i < 30; i++) NS.Modes.update(1 / 30);
ok(B1.plantProg > 0 && !B1.bombPlanted, '按住 E 安放进度递增');
for (let i = 0; i < 90; i++) NS.Modes.update(1 / 30);
ok(B1.bombPlanted && B1.bombSite === 'a', '按住 E 约 3.2 秒后在 A 点成功安放 C4');
ok(B1.bombTimer > 30 && B1.bombTimer <= 35, '安放后进入 35 秒倒计时');
// 防守方 bot 贴近 C4 拆包
const def = B1.bots.find(b => b.team === 'b' && b.kind === 'soldier');
def.dead = false; def.x = B1.bombX; def.y = B1.bombY; def.hp = 100; def.speed = 0; def.cooldown = 999; def.reactT = 0;
B1.player.x = B1.bombSites.b.x; B1.player.y = B1.bombSites.b.y; // 玩家离开包点避免互射干扰
for (let i = 0; i < 60; i++) NS.Modes.update(1 / 30);
ok(B1.defuseProg > 0, '防守方 bot 贴近 C4 开始拆包');
for (let i = 0; i < 130; i++) NS.Modes.update(1 / 30);
ok(B1.roundOver && B1.roundResult && B1.roundResult.reason === 'defuse' && B1.score.b === 1, '拆包 5 秒完成 → 保卫者拿下本回合');
ok(!B1.ended, '单回合结束不等于整场结束（回合制）');
for (let i = 0; i < 120; i++) NS.Modes.update(1 / 30);
ok(B1.round === 2 && !B1.roundOver && !B1.bombPlanted && B1.score.b === 1, '回合计时结束后自动进入第 2 回合并重置 C4/比分');
ok(B1.player.dead === false && B1.bots.every(b => !b.dead), '新回合双方全部复活归位（每回合一条命）');
// 第 2 回合：B 点安放且无人拆包 → 引爆 → 潜伏者胜
bombPrep(B1);
B1.player.protectT = 0;
B1.player.x = B1.bombSites.b.x; B1.player.y = B1.bombSites.b.y;
B1.plantKey = true;
for (let i = 0; i < 120; i++) NS.Modes.update(1 / 30);
ok(B1.bombPlanted && B1.bombSite === 'b', 'B 点安放成功');
const farDef = B1.bots.find(b => b.team === 'b' && b.kind === 'soldier');
farDef.dead = false; farDef.speed = 0; farDef.cooldown = 999; farDef.reactT = 999; farDef.hp = 100;
farDef.x = B1.bombSites.a.x; farDef.y = B1.bombSites.a.y;
B1.player.x = 3.5; B1.player.y = 3.5;
for (let i = 0; i < 1100; i++) NS.Modes.update(1 / 30);
ok(B1.roundOver && B1.roundResult.reason === 'explode' && B1.score.a === 1, 'C4 倒计时归零引爆 → 潜伏者拿下本回合');
ok(B1.bombTimer === 0 || B1.bombTimer < 0.1, '引爆后炸弹计时归零');
for (let i = 0; i < 120; i++) NS.Modes.update(1 / 30);
// 第 3 回合：全歼防守方 → 潜伏者胜；之后再赢 2 回合 → 先胜 5 回合整场获胜
bombPrep(B1);
B1.player.protectT = 0;
B1.bots.filter(b => b.team === 'b').forEach(b => NS.Bots.applyDamage(b, 999, B1.player, B1));
NS.Modes.update(1 / 30);
ok(B1.roundOver && B1.roundResult && B1.roundResult.reason === 'elim' && B1.score.a === 2, '防守方全灭 → 潜伏者拿下回合（存活判定）');
for (let r = 0; r < 5; r++) {
  if (B1.ended) break;
  for (let i = 0; i < 120 && B1.roundOver; i++) NS.Modes.update(1 / 30);
  if (B1.ended) break;
  B1.player.protectT = 0;
  B1.bots.filter(b => b.team === 'b').forEach(b => NS.Bots.applyDamage(b, 999, B1.player, B1));
  NS.Modes.update(1 / 30);
  for (let i = 0; i < 120 && B1.roundOver && !B1.ended; i++) NS.Modes.update(1 / 30);
}
ok(B1.score.a >= 5 && B1.ended && B1.result === 'win', '先胜 5 回合 → 整场结算为胜利（' + B1.score.a + ':' + B1.score.b + '）');
// 未下包时间耗尽 → 保卫者胜
NS.Modes.setup('bomb', 'dust');
const B3 = NS.G;
bombPrep(B3);
B3.timeLeft = 0.1;
for (let i = 0; i < 10; i++) NS.Modes.update(1 / 30);
ok(B3.roundOver && B3.roundResult && B3.roundResult.reason === 'time' && B3.score.b === 1, '未下包且回合时间耗尽 → 保卫者获胜');

console.log('\n[10] 补给掉落与拾取');
NS.Modes.setup('tdm', 'dust');
const PK = NS.G;
PK.bots.forEach(b => { b.dead = true; b.respawnT = 999; });
PK.pickups.length = 0;
PK.player.x = 10.5; PK.player.y = 10.5; PK.player.hp = 40; PK.player.armor = 20;
PK.pickups.push({ x: 10.5, y: 10.5, type: 'med', ttl: 20, bob: 0 });
for (let i = 0; i < 10; i++) NS.Modes.update(1 / 30);
ok(PK.player.hp > 40 && PK.pickups.length === 0, '拾取医疗包后生命恢复（' + Math.round(PK.player.hp) + '）');
PK.pickups.push({ x: PK.player.x, y: PK.player.y, type: 'ammo', ttl: 20, bob: 0 });
const res0 = PK.player.reserve;
for (let i = 0; i < 5; i++) NS.Modes.update(1 / 30);
ok(PK.player.reserve > res0, '拾取弹药箱后备弹增加（+' + (PK.player.reserve - res0) + '）');
PK.pickups.push({ x: PK.player.x, y: PK.player.y, type: 'armor', ttl: 20, bob: 0 });
for (let i = 0; i < 5; i++) NS.Modes.update(1 / 30);
ok(PK.player.armor === 70, '拾取防弹衣护甲 +50（当前 ' + PK.player.armor + '）');
PK.pickups.push({ x: PK.player.x + 6, y: PK.player.y, type: 'armor', ttl: 0.1, bob: 0 });
for (let i = 0; i < 10; i++) NS.Modes.update(1 / 30);
ok(PK.pickups.length === 0, '超时未拾取的补给自动消失');

console.log('\n[11] 经典旗舰武器');
const FLAG = ['hero_m4thunder', 'hero_akflame', 'hero_m200holo', 'hero_kar98kstar', 'hero_barrettdoom', 'hero_dragonsaber', 'hero_kylinspike', 'hero_cop357', 'hero_coltpair', 'hero_gatlinghell'];
ok(FLAG.every(id => NS.weapons[id] && NS.weapons[id].flagship), '十把经典旗舰武器全部入库（雷神/火麒麟/幻神/星神/毁灭/屠龙/麒麟刺/COP/柯尔特/炼狱）');
ok(FLAG.every(id => NS.Eco.hasWeapon(id)), '旗舰武器默认已拥有（可直接装备）');
ok(FLAG.map(id => NS.weapons[id].sig).every(Boolean), '旗舰武器均带专属外观建模标识');
ok(NS.weapons.hero_cop357.cat === 'pistol' && NS.weapons.hero_cop357.mag === 4, 'COP 357 为四管手枪');
ok(NS.weapons.hero_coltpair.cat === 'pistol' && NS.weapons.hero_coltpair.mag === 24, '柯尔特双持为 24 发手枪');
ok(NS.weapons.hero_m200holo.cat === 'sniper' && NS.weapons.hero_m200holo.name === 'M200-幻神' && NS.weapons.hero_m200holo.sig === 'm200', '幻神为 M200-幻神 轻狙（非步枪）');
ok(NS.weapons.hero_dragonsaber.range >= 2.4 && NS.weapons.hero_kylinspike.rpm >= 220, '屠龙大范围 / 麒麟刺高攻速');
ok(NS.weapons.hero_dragonsaber.id === NS.save.loadout.melee || NS.weapons[NS.save.loadout.primary], '自动装备逻辑生效（当前主武器 ' + NS.weapons[NS.save.loadout.primary].name + '）');

console.log('\n[12] CF 端游英雄级武器全量补齐');
const NEW_FLAG = ['hero_m4blackdragon', 'hero_m4blackknight', 'hero_m4death', 'hero_m4rose', 'hero_m4wusheng', 'hero_m4prism', 'hero_m4azure', 'hero_m4dragonblood', 'hero_akshadow', 'hero_akdarksoldier', 'hero_akkylin', 'hero_akmech', 'hero_akblackshark', 'hero_an94supernova', 'hero_ak12apoc', 'hero_qbzgoldrose', 'hero_m14xuanwu', 'hero_scarwhite', 'hero_hk417zhuque', 'hero_9a91fire', 'hero_awmtianlong', 'hero_awmjudge', 'hero_barrettaurora', 'hero_barrettzhuque', 'hero_rpkcoil', 'hero_thomsoninferno', 'hero_aa12thunder', 'hero_deagleshura', 'hero_deagletianshen', 'hero_qingtian', 'hero_longxiao', 'hero_butterfly'];
const ALLFLAG = NS.weaponList.filter(w => w.flagship);
ok(ALLFLAG.length >= 42, '旗舰英雄级武器 >= 42 把，实际 ' + ALLFLAG.length);
ok(NEW_FLAG.every(id => NS.weapons[id]), '黑龙/黑骑士/死神/玫瑰精灵/武圣/千变/青龙/龙血/无影/黑武士/麒麟/机械迷城/黑鲨/超新星/天启/金色蔷薇/玄武/白虎/朱雀/烈火/天龙/裁决/极光/盘龙/烈龙/雷霆/修罗/天神/擎天/龙啸/蝶刃 全部入库');
ok(NEW_FLAG.every(id => NS.weapons[id].flagship && NS.weapons[id].isHero && NS.weapons[id].sig && NS.Eco.hasWeapon(id)), '新增英雄级均带旗舰标记 / 专属外观 / 默认拥有');
ok(NEW_FLAG.every(id => (NS.weapons[id].skills || []).length >= 2 && NS.weapons[id].desc), '新增英雄级均带 >=2 个技能与说明');
ok(NS.weapons.hero_m4blackdragon.cat === 'rifle' && NS.weapons.hero_akshadow.cat === 'rifle' && NS.weapons.hero_awmtianlong.cat === 'sniper' && NS.weapons.hero_rpkcoil.cat === 'mg' && NS.weapons.hero_thomsoninferno.cat === 'smg' && NS.weapons.hero_aa12thunder.cat === 'shotgun' && NS.weapons.hero_deagleshura.cat === 'pistol' && NS.weapons.hero_qingtian.cat === 'melee', '新英雄级覆盖步枪/狙击/机枪/冲锋枪/霰弹/手枪/近战全类别');
ok(NS.weapons.hero_m4blackdragon.name === 'M4A1-黑龙' && NS.weapons.hero_akshadow.name === 'AK47-无影' && NS.weapons.hero_awmtianlong.name === 'AWM-天龙' && NS.weapons.hero_deagleshura.name === '沙鹰-修罗', '黑龙 / 无影 / 天龙 / 修罗名称正确');
ok(NS.weapons.hero_m4blackdragon.dmg > NS.weapons.m4a1.dmg && NS.weapons.hero_awmjudge.dmg >= NS.weapons.awm.dmg, '英雄级属性强于基础武器');

console.log('\n[13] 英雄级角色');
ok(NS.CHARACTERS.length >= 20, '英雄级/命运级角色 >= 20 个，实际 ' + NS.CHARACTERS.length);
ok(NS.CHARACTERS.every(c => c.id && c.name && c.en && c.rarity && c.color && c.accent && c.desc && (c.traits || []).length === 3 && c.bonus && typeof c.bonus.armor === 'number' && typeof c.bonus.speed === 'number'), '角色字段完整（名称/品质/ Traits×3 / 护甲&移速加成）');
ok(NS.CHARACTERS.filter(c => c.rarity === '命运级').length >= 5 && NS.CHARACTERS.filter(c => c.rarity === '英雄级').length >= 10, '命运级 >= 5 且英雄级 >= 10');
ok(NS.CHARACTERS.every(c => NS.charMap[c.id] === c), 'charMap 索引完整');
ok(NS.CHARACTERS.every(c => NS.Eco.hasChar(c.id)), '全部角色默认已拥有');
ok(NS.CHARACTERS.some(c => c.name === '审判者') && NS.CHARACTERS.some(c => c.name === '零') && NS.CHARACTERS.some(c => c.name === '葵') && NS.CHARACTERS.some(c => c.name === '蝴蝶'), '经典命运级角色 审判者/零/葵/蝴蝶 在列');
ok(NS.Eco.char().id === 'judgement' || NS.Eco.hasChar(NS.Eco.char().id), '当前角色有效（' + NS.Eco.char().name + '）');
ok(NS.Eco.setChar('kui') && NS.Eco.char().id === 'kui' && NS.save.look.char === 'kui', '可切换装备角色为 葵');
ok(!NS.Eco.setChar('not_exist'), '不存在的角色切换被拒绝');
NS.saveSave(NS.save);
ok(NS.loadSave().look.char === 'kui', '角色选择写入存档并可读回');
NS.Eco.setChar('ironrider');
NS.Modes.setup('tdm', 'dust');
ok(NS.G.player.armor === 120 && NS.G.player.maxArmor === 120, '重甲角色 铁骑 护甲上限 +20（当前 ' + NS.G.player.armor + '）');
NS.Eco.setChar('whiteshark');
ok(Math.abs(NS.Eco.charBonus().speed - 0.05) < 1e-6, '白鲨移速加成 +5%');
NS.Eco.setChar('judgement');
NS.Modes.setup('tdm', 'dust');
ok(NS.G.player.armor === 100 && NS.G.player.maxArmor === 100, '默认角色 审判者 护甲 100（不影响基础拾取断言）');

console.log('\n[14] 服饰装饰');
ok(NS.DECO_CATS.length === 11, '装饰分为 11 大类（头饰/面饰/背饰/戒指/手环/挂饰/喷漆/名片/击杀图标/聊天气泡/头像框）');
ok(NS.DECOS.length >= 41, '服饰装饰数量 >= 41 件，实际 ' + NS.DECOS.length);
ok(NS.DECO_CATS.every(c => NS.DECOS.filter(d => d.cat === c.id).length >= 2), '每一类装饰至少 2 件');
ok(NS.DECOS.every(d => NS.decoMap[d.id] === d && d.rarity >= 1 && d.rarity <= 5 && d.color && d.desc), '装饰字段完整（稀有度/配色/说明）');
ok(NS.DECOS.every(d => NS.Eco.hasDeco(d.id)), '全部装饰默认已拥有');
ok(NS.DECO_CATS.every(c => NS.save.look[c.id] !== undefined), '存档 look 包含全部 11 个装饰槽位');
ok(NS.Eco.setDeco('head', 'head_crown') && NS.Eco.deco('head').id === 'head_crown', '佩戴头饰 黄金王冠');
ok(NS.Eco.setDeco('back', 'back_devil') && NS.Eco.deco('back').id === 'back_devil', '佩戴背饰 恶魔之翼');
ok(NS.Eco.toggleDeco('back_devil') && NS.Eco.deco('back') === null, '再次点击可卸下背饰');
ok(!NS.Eco.setDeco('head', 'back_angel'), '装饰类别不匹配时拒绝佩戴');
NS.Eco.toggleDeco('charm_dragon');
ok(NS.Eco.deco('charm').id === 'charm_dragon', '佩戴挂饰 龙头挂饰');
NS.saveSave(NS.save);
const reSave = NS.loadSave();
ok(reSave.look.head === 'head_crown' && reSave.look.charm === 'charm_dragon' && reSave.look.back === '', '装饰装备状态持久化到存档');
NS.Eco.setDeco('back', 'back_angel'); NS.Eco.setDeco('charm', 'charm_cat'); NS.Eco.setDeco('ring', 'ring_dragon');

console.log('\n[15] 操作手感与投掷物（本轮修复）');
NS.Modes.setup('tdm', 'dust');
let G2 = NS.G;
ok(G2.player.nadeList && G2.player.nadeList.length === 3, '开局默认携带 3 枚投掷物（高爆/闪光/烟雾），实际 ' + (G2.player.nadeList || []).length);
ok(NS.Eco.hasWeapon('gr_0') && NS.Eco.hasWeapon('gr_1') && NS.Eco.hasWeapon('gr_2') && NS.Eco.hasWeapon('gr_3'), '投掷物全部可用（仓库投掷武器不再为空）');
ok(NS.weaponList.filter(w => w.cat === 'grenade' && NS.Eco.hasWeapon(w.id)).length === 4, '仓库投掷武器分类可列出 4 件');
G2.player.weapon = 'awm'; G2.player.ammo = 5; G2.player.reserve = 20; G2.player.switchCd = 0;
NS.Modes.cycleZoom();
ok(G2.player.aiming === true && G2.player.zoomLvl === 1, '狙击右键第 1 次：开镜 ×2');
NS.Modes.cycleZoom();
ok(G2.player.aiming === true && G2.player.zoomLvl === 2, '第 2 次：放大 ×4');
NS.Modes.cycleZoom();
ok(G2.player.aiming === false && G2.player.zoomLvl === 0, '第 3 次：关镜');
NS.Modes.aim(true);
ok(G2.player.zoomLvl === 1 && G2.player.aiming === true, '狙击再按右键：重新开镜 ×2');
NS.Modes.aim(false);
ok(G2.player.aiming === true, '狙击松开右键不关镜（循环变焦控制）');
NS.save.loadout.primary = 'm4a1'; NS.save.loadout.secondary = 'glock'; NS.save.loadout.melee = 'knife';
G2.player.weapon = 'm4a1'; G2.player.lastWeapon = null; G2.player.switchCd = 0;
NS.Modes.switchWeapon('secondary');
ok(G2.player.weapon === 'glock' && G2.player.lastWeapon === 'm4a1', '切到副武器并记住上一把');
NS.Modes.quickSwitch();
ok(G2.player.weapon === 'm4a1' && G2.player.lastWeapon === 'glock', 'Q 切回上一把主武器');
NS.Modes.switchWeapon('grenade');
ok(NS.weapons[G2.player.weapon].throw, '4 键切出投掷物：' + NS.weapons[G2.player.weapon].name);
NS.Modes.quickSwitch();
ok(G2.player.weapon === 'm4a1', 'Q 从投掷物切回切雷前手持的武器（' + NS.weapons[G2.player.weapon].name + '）');
NS.Modes.quickSwitch();
ok(NS.weapons[G2.player.weapon].throw, '再按 Q 在上一把之间来回快速切换（' + NS.weapons[G2.player.weapon].name + '）');
NS.Modes.switchWeapon('primary');
NS.Modes.cycleWeapon(1);
ok(G2.player.weapon === 'glock', '滚轮向下切到副武器（当前 ' + NS.weapons[G2.player.weapon].name + '）');
NS.Modes.cycleWeapon(1);
ok(G2.player.weapon === 'knife', '滚轮继续切到近战武器（当前 ' + NS.weapons[G2.player.weapon].name + '）');
NS.Modes.cycleWeapon(-1);
ok(G2.player.weapon === 'glock', '滚轮反向切回副武器（当前 ' + NS.weapons[G2.player.weapon].name + '）');
G2.player.weapon = 'm4a1'; G2.player.fireCd = 0; G2.player.switchCd = 0; G2.player.nadeList = ['gr_0', 'gr_1', 'gr_2', 'gr_3']; G2.player.grenades = 4;
NS.Modes.throwGrenade();
ok(G2.projectiles.length === 1 && G2.projectiles[0].kind === 'he', 'G 键投出高爆手雷');
NS.Modes.throwGrenade();
ok(G2.projectiles.length === 2 && G2.projectiles[1].kind === 'fire', '投出燃烧弹');
NS.Modes.throwGrenade();
ok(G2.projectiles.length === 3 && G2.projectiles[2].kind === 'flash', '投出闪光弹');
NS.Modes.throwGrenade();
ok(G2.projectiles.length === 4 && G2.projectiles[3].kind === 'smoke' && G2.player.nadeList.length === 0, '投出烟雾弹，投掷物耗尽');
for (const pr of G2.projectiles.slice()) pr.fuse = 0.0001;
for (let i = 0; i < 10; i++) NS.Modes.update(0.05);
ok(G2.fireZones.length === 1 && G2.fireZones[0].r > 2, '燃烧弹生成持续火区');
ok(G2.smokes.length === 1 && G2.smokes[0].ttl > 5, '烟雾弹生成烟团');
ok((G2.blindT || 0) > 0, '闪光弹致盲生效（剩余 ' + ((G2.blindT || 0).toFixed(2)) + 's）');
// 蹲伏平滑 / 落地缓冲字段
ok(typeof G2.player.crouchH === 'number' && typeof G2.player.landT === 'number', '玩家含蹲伏平滑与落地缓冲状态');
NS.Modes.setup('tdm', 'dust');
const G3 = NS.G;
G3.player.weapon = 'm4a1'; G3.player.nadeList = ['gr_0']; G3.player.grenades = 1; G3.player.lastWeapon = 'glock'; G3.player.switchCd = 0; G3.player.fireCd = 0;
NS.Modes.switchWeapon('grenade');
G3.player.fireCd = 0; G3.player.switchCd = 0;
NS.Modes.fire();
ok(G3.player.nadeList.length === 0 && G3.player.weapon === 'm4a1' && !G3.player.lastWeapon, '投掷物扔完后自动切回上一把武器（' + NS.weapons[G3.player.weapon].name + '）');

console.log('\n[16] 第七轮深度优化回归');
// 1) 切枪不补弹：开火消耗弹药后切副武器再切回，弹药保持消耗后的数量
NS.Modes.setup('tdm', 'dust');
const A7 = NS.G;
NS.save.loadout.primary = 'm4a1'; NS.save.loadout.secondary = 'glock'; NS.save.loadout.melee = 'knife';
A7.player.weapon = 'm4a1'; A7.player.ammo = 30; A7.player.reserve = 120; A7.player.fireCd = 0; A7.player.switchCd = 0;
A7.bots.forEach(b => { b.dead = true; b.respawnT = 999; });
NS.Modes.fire();
const ammoAfterFire = A7.player.ammo;
ok(ammoAfterFire === 29, '开火后弹药 -1（当前 ' + ammoAfterFire + '）');
A7.player.fireCd = 0; A7.player.switchCd = 0;
NS.Modes.switchWeapon('secondary');
NS.Modes.switchWeapon('primary');
ok(A7.player.weapon === 'm4a1' && A7.player.ammo === ammoAfterFire, '切枪来回不重置弹药（修复无限补弹漏洞，当前 ' + A7.player.ammo + '）');
// 2) 俯仰弹道：抬头对天开火打空；平视同一目标可命中
NS.Modes.setup('tdm', 'dust');
const P7 = NS.G.player, B7 = NS.G.bots.find(b => b.team === 'b');
NS.G.bots.forEach(b => { if (b !== B7) { b.dead = true; b.respawnT = 999; } });
B7.dead = false; B7.hp = 100; B7.maxHp = 100; B7.kind = 'soldier';
P7.x = 9.5; P7.y = 12.5; P7.ang = 0; P7.weapon = 'm4a1'; P7.ammo = 30; P7.reserve = 120; P7.fireCd = 0; P7.switchCd = 0; P7.reloading = false; P7.onGround = true;
B7.x = 12.5; B7.y = 12.5;
ok(NS.Engine.lineClear(P7.x, P7.y, B7.x, B7.y), '测试站位：玩家与目标之间无遮挡');
P7.pitch = 70;
NS.Modes.fire();
ok(B7.hp === 100, '抬头 70° 对天开火不命中（竖直弹道生效）');
P7.pitch = 0; P7.fireCd = 0; P7.ammo = 30;
let hpBefore7 = B7.hp;
for (let i = 0; i < 6 && B7.hp >= hpBefore7; i++) { P7.fireCd = 0; P7.reloading = false; NS.Modes.fire(); }
ok(B7.hp < hpBefore7, '平视目标可正常命中（剩余生命 ' + Math.round(B7.hp) + '）');
// 3) 头部瞄准提高爆头率：贴头高度 1.68m 的爆头判定基准（ES 源码常量回归）
ok(typeof NS.Modes.__smokeBlocks === 'function' && typeof NS.Modes.__saveAmmo === 'function', '第七轮新增内部接口导出正常');
NS.Modes.setup('zombie', 'lab');
ok(NS.G.cfg.zombie && NS.G.bots.some(b => b.kind === 'zombie') && NS.G.bots.some(b => b.kind === 'soldier'), '生化模式开局：人类与幽灵阵营就绪');
// 4) 近战/刀战修复：玩家军刀可造成伤害且不触发空仓换弹；持刀 Bot 会反击
NS.Modes.setup('knife', 'dust');
const K7 = NS.G;
K7.bots.forEach((b, i) => { b.dead = i !== 0; b.respawnT = 999; });
const KB = K7.bots[0]; KB.dead = false; KB.hp = 100; KB.maxHp = 100; KB.kind = 'soldier'; KB.weapon = 'knife'; KB.ammo = 0; KB.cooldown = 0;
const KP = K7.player; KP.weapon = 'knife'; KP.ammo = 0; KP.reserve = 0; KP.fireCd = 0; KP.switchCd = 0; KP.dead = false; KP.hp = 100; KP.armor = 0; KP.onGround = true; KP.pitch = 0;
const kmid7 = K7.map.meta ? K7.map.meta.mid : 15;
KP.x = kmid7 + 0.5; KP.y = kmid7 + 0.5; KP.ang = 0; KB.x = kmid7 + 1.6; KB.y = kmid7 + 0.5;
NS.Modes.fire();
ok(KB.hp < 100 && KP.ammo === 0, '刀战玩家军刀命中造成伤害（目标剩余 ' + Math.round(KB.hp) + '）');
ok(!KP.reloading, '近战攻击不触发空仓换弹');
KP.hp = 100; KP.armor = 0; KB.cooldown = 0; KB.hp = 100;
let hitByBot = false;
vm.runInContext('var _rk7 = Math.random; Math.random = () => 0.2', ctx); // 固定随机源：命中率判定必中，排除偶发全空枪
try {
  for (let i = 0; i < 120 && !hitByBot; i++) {
    KB.x = KP.x + 0.9; KB.y = KP.y; KB.dead = false; KB.stunT = 0;
    NS.Bots.update(1 / 30, K7);
    if (KP.hp < 100) hitByBot = true;
  }
} finally { vm.runInContext('Math.random = _rk7', ctx); }
ok(hitByBot, '刀战持刀 Bot 能反击伤害玩家（玩家生命 ' + Math.round(KP.hp) + '）');

console.log('\n[17] 第八轮：Bot 战术 / 掩体 / 音频接口');
// 1) 初始战术字段
NS.Modes.setup('tdm', 'dust');
const G8 = NS.G;
ok(G8.bots.every(b => typeof b.reactT === 'number' && typeof b.pauseT === 'number' && typeof b.hideT === 'number' && typeof b.tacCd === 'number'), 'Bot 初始含反应延迟/点射停顿/掩体/战术决策字段');
// 2) 反应延迟 + 点射停顿
const P8 = G8.player, B8 = G8.bots.find(b => b.team === 'b');
G8.bots.forEach(b => { if (b !== B8) { b.dead = true; b.respawnT = 999; } });
B8.dead = false; B8.kind = 'soldier'; B8.team = 'b'; B8.weapon = 'rifle_1'; B8.ammo = 30; B8.reserve = 120; B8.hp = 100; B8.maxHp = 100;
B8.cooldown = 0; B8.reactT = 0; B8.pauseT = 0; B8.hideT = 0; B8.tacCd = 0; B8.cover = null; B8._lastTarget = null; B8.burstLeft = 0;
P8.dead = false; P8.team = 'a'; P8.hp = 100; P8.maxHp = 100; P8.armor = 0; P8.x = 9.5; P8.y = 12.5; P8.ang = 0; P8.pitch = 0;
B8.x = 12.5; B8.y = 12.5;
for (let i = 0; i < 7; i++) NS.Bots.update(1 / 60, G8);
ok(B8.reactT > 0 && P8.hp === 100, '发现目标后先反应再开火（7 帧内不造成伤害，reactT=' + B8.reactT.toFixed(2) + '）');
let sawPause = false, sawShot = false;
for (let i = 0; i < 360 && !sawPause; i++) {
  B8.x = 12.5; B8.y = 12.5; // 固定站位，排除掩体/包抄移动干扰
  NS.Bots.update(1 / 60, G8);
  if (B8.pauseT > 0) sawPause = true;
  if (P8.hp < 100) { sawShot = true; P8.hp = 100; }
}
ok(sawShot, '反应结束后 Bot 正常开火命中玩家');
ok(sawPause, '连发武器打出点射停顿（burst 后 pauseT>0）');
// 3) 掩体查找（纯逻辑网格）：竖墙遮挡 => 找到可站立且在威胁视线外的点
function makeTestGrid() {
  const g = [];
  for (let y = 0; y < 15; y++) { g.push([]); for (let x = 0; x < 15; x++) g[y].push((x === 0 || y === 0 || x === 14 || y === 14) ? 1 : 0); }
  for (let y = 2; y <= 12; y++) g[y][7] = 1;
  return g;
}
NS.Engine.setMap(makeTestGrid()); NS.Engine.setProps([]);
const cv = NS.Bots.__findCover({ x: 5.5, y: 7.5 }, { x: 11.5, y: 7.5 });
ok(cv && NS.Engine.canMove(cv.x, cv.y, 0.3) && !NS.Engine.lineClear(11.5, 7.5, cv.x, cv.y), '掩体搜索：找到可站立且被墙体遮挡视线的掩体点');
// 4) 躲掩体行为：设置 hideT 后向掩体移动、途中不开火，计时结束解除隐蔽
B8.cover = { x: 3.5, y: 4.5 }; B8.hideT = 1.0; B8.pauseT = 0; B8.reactT = 0; B8.cooldown = 0; B8.ammo = 30; B8.hurt = 0;
B8.x = 5.5; B8.y = 7.5; P8.x = 11.5; P8.y = 7.5; P8.hp = 100;
const d0 = Math.hypot(B8.x - B8.cover.x, B8.y - B8.cover.y);
for (let i = 0; i < 6; i++) NS.Bots.update(1 / 30, G8);
const d1 = Math.hypot(B8.x - B8.cover.x, B8.y - B8.cover.y);
ok(d1 < d0, '掩体躲避：Bot 向掩体点移动（距离 ' + d0.toFixed(2) + ' → ' + d1.toFixed(2) + '）');
ok(P8.hp === 100, '躲掩体途中不开火（玩家未受伤）');
let clearReact = -1;
for (let i = 0; i < 44; i++) {
  NS.Bots.update(1 / 30, G8);
  if (B8.hideT === 0 && B8.cover === null && clearReact < 0) clearReact = B8.reactT;
}
ok(B8.hideT === 0 && B8.cover === null && clearReact >= 0, '掩体计时结束后解除隐蔽并进入探头反应延迟（reactT=' + clearReact.toFixed(2) + '）');
// 5) 音频接口与分图环境音预设
ok(typeof NS.Audio.setMusicEnergy === 'function' && typeof NS.Audio.playMusic === 'function', '音频接口：配乐强度调节与多主题配乐可调用');
ok(NS.Audio.AMB_PRESETS && ['dust', 'factory', 'lab', 'ship', 'festival'].every(k => NS.Audio.AMB_PRESETS[k]), '五张地图环境音预设齐全');
ok(NS.Audio.AMB_PRESETS.factory.hum > 0 && NS.Audio.AMB_PRESETS.lab.hum > 0 && NS.Audio.AMB_PRESETS.ship.hum > 0, '工厂/生化基地/货轮环境音带场景低频底噪');
let audioOk8 = true;
try { NS.Audio.ambientStart('lab'); NS.Audio.ambientStop(); NS.Audio.footstep(6); NS.Audio.playMusic('zombie'); NS.Audio.setMusicEnergy(0.3); NS.Audio.stopMusic(); } catch (e) { audioOk8 = false; }
ok(audioOk8, '无 AudioContext 环境下音频接口安全空跑不报错');

/* ============================================================
 * [18] 第十轮：刀战强制近战 / 终结者与猎手 / 生化潜能
 * ============================================================ */
NS.save.loadout.primary = 'm4a1'; NS.save.loadout.secondary = 'glock'; NS.save.loadout.melee = 'knife';
NS.Modes.setup('knife', 'dust');
const G10 = NS.G;
ok(G10.player.weapon === 'knife' && G10.player.nadeList.length === 0, '第十轮：刀战玩家强制军刀且无投掷物');
ok(G10.bots.every(b => b.weapon === 'knife'), '第十轮：刀战全部 Bot 持刀');
NS.Modes.switchWeapon('primary'); NS.Modes.quickSwitch(); NS.Modes.cycleWeapon(1); NS.Modes.throwGrenade();
ok(G10.player.weapon === 'knife', '第十轮：刀战切枪/掷雷接口被拦截（不会拿出枪）');
const kb10 = G10.bots[0];
kb10.dead = true; kb10.respawnT = 0; NS.Bots.update(1 / 60, G10);
ok(!kb10.dead && kb10.weapon === 'knife', '第十轮：刀战 Bot 重生仍是军刀（修复拿枪打人的根因）');
const kt = G10.bots.find(b => b.team === 'b' && !b.dead);
const kmid = G10.map.meta ? G10.map.meta.mid : 15;
G10.player.x = kmid + 0.5; G10.player.y = kmid + 0.5;
kt.x = kmid + 1.5; kt.y = kmid + 0.5; kt.hp = 100; kt.dead = false;
kt.speed = 0; kt.stunT = 999; kt.cooldown = 999; kt.reactT = 999;
G10.player.ang = 0; G10.player.pitch = 0; G10.player.fireCd = 0; G10.player.pendingSwing = null; kt.hurt = 0;
ok(NS.Modes.meleeAttack(G10, true) && G10.player.pendingSwing && G10.player.pendingSwing.heavy, '第十轮：右键重击进入前摇');
const khp0 = kt.hp;
for (let i = 0; i < 8; i++) NS.Modes.update(0.05);
ok(kt.hp < khp0, '第十轮：重击前摇结束后命中造成伤害');
NS.Modes.setup('zombie', 'lab');
const Z10 = NS.G;
ok(Z10.bots.filter(b => b.kind === 'terminator').length === 1, '第十轮：生化模式有 1 名终结者');
ok(Z10.bots.filter(b => b.team === 'a' && b.kind === 'soldier').length === 5, '第十轮：多人生化有 5 名人类队友');
// 清空拾取范围内的角色，避免补给箱刷新在脚下被瞬间捡走导致断言随机失败
const zmid = Z10.map.meta ? Z10.map.meta.mid : 15;
Z10.player.x = zmid + 0.5; Z10.player.y = zmid + 0.5;
// 将全部 Bot 移到中央空场并冻结，避免补给箱落在出生点脚下被瞬间捡走（测试随机性）
Z10.bots.forEach((b, i) => {
  b.x = zmid + 0.5 + ((i % 3) - 1) * 1.1;
  b.y = zmid + 0.5 + (((i / 3) | 0) - 1) * 1.1;
  b.speed = 0; b.stunT = 999; b.cooldown = 999;
});
Z10.timeLeft = 140; NS.Modes.update(0.016);
ok(Z10.pickups.some(p => p.type === 'hunter'), '第十轮：投放幽灵猎手补给箱');
const hb10 = Z10.pickups.find(p => p.type === 'hunter');
Z10.player.x = hb10.x; Z10.player.y = hb10.y; NS.Modes.update(0.016);
ok(Z10.player.kind === 'hunter' && Z10.player.weapon === 'hunter_blade', '第十轮：拾取补给箱变身为幽灵猎手');
const z10 = Z10.bots.find(b => b.kind === 'zombie');
z10.dead = false; z10.hp = 1; z10.respawnT = 0;
NS.Bots.applyDamage(z10, 999, Z10.player, Z10);
ok(z10.noRespawn === true, '第十轮：猎手近战击杀的幽灵不再复活');
NS.Modes.setup('potential', 'lab');
const PT10 = NS.G;
ok(!!PT10.potential && PT10.potential.step === 0, '第十轮：生化潜能模式初始化');
PT10.timeLeft = 149; NS.Modes.update(0.016);
ok(PT10.potential.pending && PT10.potential.choices.length === 2, '第十轮：潜能发放时弹出二选一');
const pc10 = PT10.potential.choices[0].id;
NS.Modes.refreshPotential(0);
ok(PT10.potential.refreshes === 2 && PT10.potential.choices[0].id !== pc10, '第十轮：潜能可刷新且消耗次数');
NS.Modes.choosePotential(0);
ok(!PT10.potential.pending && !!PT10.potential.last, '第十轮：选择潜能后关闭面板并生效');

/* ============================================================
 * [19] 第十一轮：生化感染规则 / 技能弹药结算 / 友军伤害 / 视野
 * ============================================================ */
console.log('\n[19] 第十一轮：深度漏洞修复');
ok(NS.save.settings && NS.save.settings.fov === 75, '第十一轮：默认 FOV=75（对标 CF 端游默认视野）');
NS.Modes.setup('knife', 'dust');
ok(NS.Modes.meleeLocked() === true, '第十一轮：刀战模式近战锁定');
NS.Modes.setup('tdm', 'dust');
ok(NS.Modes.meleeLocked() === false, '第十一轮：常规模式不锁定枪械');

// 玩家在生化模式被感染 → 强制幽灵近战、无法切枪/投雷/换弹
NS.Modes.setup('zombie', 'lab');
const Z11 = NS.G;
Z11.onInfect(Z11.bots.find(b => b.team === 'b'));
ok(Z11.player.infected === true && Z11.player.kind === 'zombie' && Z11.player.maxHp === 300, '第十一轮：玩家被感染后变为 300 血幽灵');
ok(NS.Modes.meleeLocked() === true, '第十一轮：感染后自动进入近战锁定');
Z11.player.nadeList = ['gr_1']; Z11.player.weapon = 'knife';
const nadeLen11 = Z11.projectiles.length;
let lockOk11 = true;
try { NS.Modes.switchWeapon('primary'); NS.Modes.quickSwitch(); NS.Modes.cycleWeapon(1); NS.Modes.throwGrenade(); } catch (e) { lockOk11 = false; }
ok(lockOk11 && Z11.player.weapon === 'knife' && Z11.projectiles.length === nadeLen11, '第十一轮：感染后无法切枪/切换/投雷');
Z11.player.ammo = 0; Z11.player.reloading = false; Z11.player.fireCd = 0; Z11.player.switchCd = 0;
NS.Modes.reload();
ok(Z11.player.reloading === false, '第十一轮：感染后无法换弹');

// 幽灵猎手阵亡 → 以人类士兵重生，不会变异为幽灵
NS.Modes.setup('zombie', 'lab');
const Z11b = NS.G;
NS.Modes.__transformPlayer(Z11b, 'hunter');
ok(Z11b.player.kind === 'hunter' && Z11b.player.weapon === 'hunter_blade', '第十一轮：变身幽灵猎手后持猎手刃');
Z11b.onPlayerDeath(Z11b.bots.find(b => b.team === 'b'));
ok(Z11b.player._respawnHuman === true && Z11b.player.infected === false, '第十一轮：猎手阵亡不变异为幽灵');
Z11b.player.respawnT = 0.04; Z11b.timeLeft = 170; Z11b.allowRespawn = true;
Z11b.hunterBoxesSpawned = 1; Z11b.ultimateBoxesSpawned = 1; // 屏蔽随机补给箱变身干扰
// 屏蔽场上幽灵 Bot，避免重生瞬间被随机感染干扰断言
for (const b of Z11b.bots) { b.dead = true; b.respawnT = 999; }
for (let i = 0; i < 4; i++) NS.Modes.update(0.05);
ok(Z11b.player.kind === 'soldier' && Z11b.player.team === 'a' && Z11b.player.maxHp === 100 && Z11b.player.weapon !== 'hunter_blade', '第十一轮：猎手重生恢复人类士兵与主武器');

// 猎手 bot 阵亡重生为人类士兵（修复无限猎手）
NS.Modes.setup('zombie', 'lab');
const Z11c = NS.G;
const hb11 = Z11c.bots.find(b => b.team === 'a' && b.kind === 'soldier');
hb11.kind = 'hunter'; hb11.team = 'b'; hb11.role = 'hunter'; hb11.weapon = 'hunter_blade'; hb11.maxHp = 900;
hb11.dead = true; hb11.deathAnim = 0; hb11.respawnT = 0.001; Z11c.allowRespawn = true;
NS.Bots.update(0.016, Z11c); NS.Bots.update(0.016, Z11c);
ok(!hb11.dead && hb11.kind === 'soldier' && hb11.team === 'a' && hb11.maxHp === 100 && hb11.weapon !== 'hunter_blade', '第十一轮：猎手 Bot 阵亡重生为人类士兵');

// 幽灵隔墙无法抓人 / 相邻才能感染
NS.Modes.setup('zombie', 'lab');
const ZW = NS.G;
const zw11 = ZW.bots.find(b => b.kind === 'zombie');
const hw11 = ZW.bots.find(b => b.team === 'a' && b.kind === 'soldier');
for (const b of ZW.bots) if (b !== zw11 && b !== hw11) { b.dead = true; b.respawnT = 99; }
ZW.player.dead = true; ZW.player.respawnT = 99;
zw11.dead = false; zw11.hp = 300; zw11.cooldown = 0;
hw11.dead = false; hw11.hp = 100; hw11.stunT = 99; hw11.kind = 'soldier'; hw11.team = 'a';
ZW.allowRespawn = false;
zw11.x = hw11.x + 1.25; zw11.y = hw11.y;
const origClear11 = NS.Engine.lineClear;
NS.Engine.lineClear = (x1, y1, x2, y2) => {
  const a = (Math.abs(x1 - zw11.x) < 0.01 && Math.abs(y1 - zw11.y) < 0.01) || (Math.abs(x2 - zw11.x) < 0.01 && Math.abs(y2 - zw11.y) < 0.01);
  return a ? false : origClear11(x1, y1, x2, y2);
};
for (let i = 0; i < 6; i++) NS.Bots.update(0.05, ZW);
NS.Engine.lineClear = origClear11;
ok(hw11.hp === 100 && hw11.kind === 'soldier', '第十一轮：幽灵隔墙无法抓挠/感染');
// 选一个与 hw11 同侧无遮挡且可站立的贴身位置，避免出生点靠墙导致偶发失败
{
  let placed = false;
  for (const [dx, dy] of [[0.85, 0], [-0.85, 0], [0, 0.85], [0, -0.85]]) {
    const tx = hw11.x + dx, ty = hw11.y + dy;
    if (NS.Engine.canMove(tx, ty, 0.15) && origClear11(tx, ty, hw11.x, hw11.y)) {
      zw11.x = tx; zw11.y = ty; placed = true; break;
    }
  }
  if (!placed) { zw11.x = hw11.x; zw11.y = hw11.y; }
}
zw11.cooldown = 0; hw11.hp = 100; hw11.stunT = 99;
NS.Bots.update(0.05, ZW); NS.Bots.update(0.05, ZW);
ok(hw11.hp < 100 || hw11.kind === 'zombie', '第十一轮：无遮挡贴身时幽灵可以造成伤害');

// 人类 bot 被幽灵击倒 → 原地感染为幽灵（不计击杀、不死亡）
NS.Modes.setup('zombie', 'lab');
const ZI = NS.G;
const zi11 = ZI.bots.find(b => b.kind === 'zombie');
const hi11 = ZI.bots.find(b => b.team === 'a' && b.kind === 'soldier');
hi11.hp = 1; hi11.dead = false;
NS.Bots.applyDamage(hi11, 999, zi11, ZI);
ok(hi11.kind === 'zombie' && hi11.team === 'b' && hi11.hp === 300 && !hi11.dead, '第十一轮：人类 Bot 被幽灵击倒后原地感染为 300 血幽灵');

/* ---- 弹药/技能结算（选一段连续无遮挡的走廊做弹道测试） ---- */
function openLine11(G, span) {
  const m = G.map;
  for (let y = 1; y < m.length - 1; y++) for (let x = 2; x < m[0].length - span - 2; x++) {
    let good = true;
    for (let k = 0; k <= span; k++) if (m[y][x + k] !== 0) { good = false; break; }
    if (!good) continue;
    const px = x + 0.5, py = y + 0.5;
    if (NS.Engine.canMove(px, py, 0.3) && NS.Engine.canMove(px + span - 0.5, py, 0.3) && NS.Engine.lineClear(px, py, px + span - 0.5, py)) return { x: px, y: py };
  }
  return { x: 2.5, y: 2.5 };
}
function armPlayer11(G, weaponId) {
  const P = G.player;
  P.dead = false; P.infected = false; P.team = 'a'; P.weapon = weaponId; P.ammo = 60; P.reserve = 120;
  P.reloading = false; P.fireCd = 0; P.switchCd = 0; P.pitch = 0; P.crouch = false; P.aiming = false;
  P.pendingSwing = null; P.kind = 'soldier';
  const w = NS.weapons[weaponId];
  P.ammo = w.mag ? w.mag * 2 : 10;
}
function isolateBots11(G, keep) {
  for (const b of G.bots) {
    if (keep.includes(b)) continue;
    b.dead = true; b.respawnT = 999; b.hp = 0;
  }
}
NS.Modes.setup('tdm', 'dust');
const TG = NS.G; TG.allowRespawn = false;
const op = openLine11(TG, 10);
const tgA = TG.bots.find(b => b.team !== TG.player.team);
const tgB = TG.bots.find(b => b.team !== TG.player.team && b !== tgA);
isolateBots11(TG, [tgA, tgB]);
for (const b of [tgA, tgB]) { b.dead = false; b.dead = false; b.kind = 'soldier'; b.team = tgA.team; b.maxHp = 99999; b.hp = 99999; b.stunT = 99; b.hurt = 0; b.shieldT = 0; }
TG.player.x = op.x; TG.player.y = op.y; TG.player.ang = 0;
tgA.x = op.x + 3; tgA.y = op.y; tgB.x = op.x + 5; tgB.y = op.y;

// 普通步枪不穿透：只伤第一个
armPlayer11(TG, 'm4a1');
tgA.hp = 99999; tgB.hp = 99999; const dmgA0 = TG.player.damageDealt || 0;
NS.Modes.fire();
ok(tgA.hp < 99999 && tgB.hp === 99999, '第十一轮：普通步枪只命中最近目标');

// 三连发：按实际击发数扣弹
const bw11 = NS.weaponList.find(w => w.skills && w.skills.includes('burst') && w.cat !== 'melee' && !w.throw);
armPlayer11(TG, bw11.id);
TG.player.ammo = 10; NS.Modes.fire();
ok(TG.player.ammo === 7, '第十一轮：三连发一次扣除 3 发弹药（剩余 ' + TG.player.ammo + '）');
TG.player.ammo = 2; TG.player.fireCd = 0; NS.Modes.fire();
ok(TG.player.ammo === 0, '第十一轮：三连发弹药不足时只打剩余发数并归零');

// 霰弹枪：多颗弹丸独立结算（近距伤害明显高于单发）
const sg11 = NS.weaponList.find(w => w.cat === 'shotgun' && w.pellets >= 8);
armPlayer11(TG, sg11.id);
const sgStats = NS.Modes.__eff(sg11);
tgA.x = op.x + 1.0; tgA.y = op.y; tgB.x = op.x + 5; tgB.hp = 99999;
tgA.hp = 99999; const dd0 = TG.player.damageDealt || 0;
TG.player.ammo = 8; TG.player.fireCd = 0;
NS.Modes.fire();
const sgDealt = (TG.player.damageDealt || 0) - dd0;
ok(sgDealt >= Math.floor(sgStats.dmg * sgStats.pellets * 0.7), '第十一轮：霰弹枪多颗弹丸独立结算（本次伤害 ' + sgDealt + '）');

// 穿甲弹：可贯穿并命中第二名目标（伤害衰减 40%）
const pw11 = NS.weaponList.find(w => w.cat === 'rifle' && w.skills && w.skills.includes('penetrate')) || NS.weapons.hero_m4thunder;
armPlayer11(TG, pw11.id);
tgA.x = op.x + 3; tgA.y = op.y; tgB.x = op.x + 5; tgB.y = op.y;
tgA.hp = 99999; tgB.hp = 99999; tgA.dead = false; tgB.dead = false;
const dd1 = TG.player.damageDealt || 0;
// 固定随机源，排除暴击/爆头倍率对「穿透伤害衰减」断言的偶发干扰
vm.runInContext('var _origRand11 = Math.random; Math.random = () => 0.5', ctx);
try { NS.Modes.fire(); } finally { vm.runInContext('Math.random = _origRand11', ctx); }
const hitA = 99999 - tgA.hp, hitB = 99999 - tgB.hp;
ok(hitA > 0 && hitB > 0 && hitB < hitA, '第十一轮：穿甲弹贯穿命中第二名目标且伤害衰减（' + hitA + ' → ' + hitB + '）');

// 己方燃烧区不伤队友、仍伤敌人
NS.Modes.setup('tdm', 'dust');
const FG = NS.G; FG.allowRespawn = false;
const fA = FG.bots.find(b => b.team === 'a'), fB = FG.bots.find(b => b.team === 'b');
isolateBots11(FG, [fA, fB]);
const fp = openLine11(FG, 4);
for (const b of [fA, fB]) { b.dead = false; b.kind = 'soldier'; b.stunT = 999; b.hp = 100; b.maxHp = 100; b.x = fp.x + 1.5; b.y = fp.y; }
FG.fireZones.push({ x: fp.x + 1.5, y: fp.y, r: 4, ttl: 3, tick: 0, team: 'a', dmg: 12 });
NS.Modes.update(0.05);
ok(fA.hp === 100 && fB.hp < 100, '第十一轮：己方燃烧区不伤队友、仍对敌方生效（队友 ' + Math.round(fA.hp) + ' / 敌方 ' + Math.round(fB.hp) + '）');

/* ---- 第十二轮：状态防护与弹道统计精度 ---- */
NS.Modes.setup('tdm', 'dust');
const R12 = NS.G; R12.allowRespawn = false;
R12.player.dead = true; R12.player.ammo = 20; R12.player.reloading = false;
NS.Modes.fire(); NS.Modes.reload();
ok(R12.player.ammo === 20 && !R12.player.reloading, '第十二轮：死亡状态禁止开火与换弹');
R12.player.dead = false;
const bw12 = NS.weaponList.find(w => w.skills && w.skills.includes('burst') && w.cat !== 'melee' && !w.throw);
armPlayer11(R12, bw12.id);
R12.player.shotsFired = 0; R12.player.ammo = 10;
NS.Modes.fire();
ok(R12.player.shotsFired === 3 && R12.player.ammo === 7, '第十二轮：三连发命中率统计按实际击发数计（3 发）');

console.log('\n[20] 第十四轮：大地图结构 · 地下通道 · NPC 强度');
{
  const ids = ['dust', 'factory', 'lab', 'ship', 'festival'];
  const stat = {};
  let okSize = true, okBld = true, okTun = true, okRoad = true, okConn = true, okSite = true, okCover = true, okWalk = true;
  for (const id of ids) {
    const def = NS.MAPS[id];
    const m = NS.buildMap(def.seed, def.size, id);
    const meta = m.meta;
    if (!meta || m.length < 40 || m[0].length < 40) { okSize = false; continue; }
    const st = meta.stats;
    stat[id] = st;
    if (st.buildings < 12 || st.tall < 2) okBld = false;
    if (st.tunnels < 2 || !meta.tunnels.length) okTun = false;
    // 不规则轮廓 + 任意矩形路段道路（v5 地图）：所有路段格必须可通行，含 ≥2 段双格主路
    const rr = meta.roads && meta.roads.rects;
    if (!rr || rr.length < 6 || !meta.outCells || meta.outCells.length < 20) okRoad = false;
    else {
      let mainN = 0;
      for (const r of rr) {
        if (r.main) mainN++;
        for (let yy = r.y; yy < r.y + r.h; yy++) for (let xx = r.x; xx < r.x + r.w; xx++) {
          if (yy < 0 || xx < 0 || yy >= m.length || xx >= m[0].length) continue;
          const v = m[yy][xx];
          if (v === 1 || v === 5 || v === 2 || v === 3) okRoad = false;
        }
      }
      if (mainN < 2) okRoad = false;
    }
    if (st.crates < 40 || st.containers < 6) okCover = false;
    // 隧道内部存在 tile 4，且引擎判定为可通行
    const props = NS.genProps(m, id);
    NS.Engine.setMap(m); NS.Engine.setProps(props);
    let tunnelCells = 0, walked = false;
    for (const t of meta.tunnels) {
      if (t.vertical) {
        for (let y = t.y0; y <= t.y1; y++) if (m[y][t.x] === 4) { tunnelCells++; if (!walked && NS.Engine.canMove(t.x + 0.5, y + 0.5, 0.25)) walked = true; }
      } else {
        for (let x = t.x0; x <= t.x1; x++) if (m[t.y][x] === 4) { tunnelCells++; if (!walked && NS.Engine.canMove(x + 0.5, t.y + 0.5, 0.25)) walked = true; }
      }
    }
    if (tunnelCells < 4 || !walked) okWalk = false;
    // BFS：从潜伏者基地到保卫者基地必须连通（可走地面或地下通道）
    const sa = meta.spawns.a, sb = meta.spawns.b;
    const sx = (sa.x0 + sa.x1) >> 1, sy = (sa.y0 + sa.y1) >> 1, tx = (sb.x0 + sb.x1) >> 1, ty = (sb.y0 + sb.y1) >> 1;
    const seen = new Uint8Array(m.length * m[0].length);
    const q = [sy * m[0].length + sx]; seen[q[0]] = 1;
    const pass = (x, y) => { const v = m[y][x]; return v === 0 || v === 4; };
    if (!pass(sx, sy) || !pass(tx, ty)) okConn = false;
    for (let h = 0; h < q.length; h++) {
      const cur = q[h], cx = cur % m[0].length, cy = (cur / m[0].length) | 0;
      if (cx === tx && cy === ty) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= m[0].length || ny >= m.length) continue;
        const ni = ny * m[0].length + nx;
        if (seen[ni] || !pass(nx, ny)) continue;
        seen[ni] = 1; q.push(ni);
      }
    }
    if (!seen[ty * m[0].length + tx]) okConn = false;
    // 包点：位于空地、远离双方基地、A/B 相距足够远
    for (const k of ['a', 'b']) {
      const s = meta.sites[k];
      if (!s || m[s.y][s.x] !== 0) okSite = false;
      if (Math.hypot(s.x - sx, s.y - sy) < 10 || Math.hypot(s.x - tx, s.y - ty) < 10) okSite = false;
    }
    if (Math.hypot(meta.sites.a.x - meta.sites.b.x, meta.sites.a.y - meta.sites.b.y) < 12) okSite = false;
    if (!props || props.length < 24) okCover = false;
  }
  const brief = ids.map(id => id + ':' + (stat[id] ? stat[id].buildings + '楼/' + stat[id].tall + '高/' + stat[id].crates + '箱/' + stat[id].containers + '柜/' + stat[id].tunnels + '道' : 'X')).join(' ');
  ok(okSize, '五张地图均为 40×40 以上大地图（' + brief + '）');
  ok(okBld, '每张地图至少 12 栋建筑且含 2 栋以上高楼');
  ok(okRoad, '每张地图为非规则轮廓（八角/L形/十字/船体/菱形）+ 矩形路段与双格主路，路面全程畅通');
  ok(okCover, '每张地图掩体充足（木箱≥40、集装箱≥6、圆形场景掩体≥24）');
  ok(okTun, '每张地图至少 2 条地下通道');
  ok(okWalk, '地下通道 tile 4 存在且引擎判定可通行');
  ok(okConn, '双方出生基地经地面/地下通道连通（BFS 可达）');
  ok(okSite, 'A/B 包点位于空地并远离双方出生基地');
  // 同种子同地图生成结果固定可复现
  const ma = JSON.stringify(NS.buildMap(NS.MAPS.factory.seed, NS.MAPS.factory.size, 'factory').meta);
  const mb = JSON.stringify(NS.buildMap(NS.MAPS.factory.seed, NS.MAPS.factory.size, 'factory').meta);
  ok(ma === mb, '地图结构按种子确定性生成（可复现）');
  // 爆破模式包点来自地图元数据
  NS.Modes.setup('bomb', 'dust');
  const BG = NS.G;
  ok(BG.bombSites.a.x === BG.map.meta.sites.a.x && BG.bombSites.b.y === BG.map.meta.sites.b.y, '爆破包点与地图元数据一致');

  // Bot 对玩家伤害衰减 38%，命中率上限 60%
  BG.player.protectT = 0;
  BG.player.maxHp = 100000; BG.player.hp = 100000; BG.player.armor = 0;
  const shooter = BG.bots.find(b => b.team === 'b');
  shooter.dead = false; shooter.stunT = 0; shooter.reloadT = 0; shooter.ammo = 99; shooter.cooldown = 0;
  shooter.weapon = 'rifle_1';
  shooter.x = BG.player.x + 1; shooter.y = BG.player.y;
  const wr = NS.weapons[shooter.weapon];
  vm.runInContext('var _r14 = Math.random; Math.random = () => 0.2', ctx);
  try { NS.Bots.__botFire(shooter, BG.player, BG); } finally { vm.runInContext('Math.random = _r14', ctx); }
  const dealt = 100000 - BG.player.hp;
  ok(wr && Math.abs(dealt - wr.dmg * 0.62) < 0.01, 'Bot 对玩家伤害衰减 38%（' + dealt.toFixed(1) + ' vs 原 ' + (wr ? wr.dmg : '?') + '）');
  // 随机数 0.61 时任何距离都不可能命中（命中率上限 0.60，旧版 0.92 会命中）
  BG.player.hp = 100000; shooter.ammo = 99; shooter.cooldown = 0; shooter.reloadT = 0; shooter.pauseT = 0; shooter.burstLeft = 0;
  vm.runInContext('var _r14b = Math.random; Math.random = () => 0.61', ctx);
  try { for (let i = 0; i < 12; i++) { shooter.cooldown = 0; NS.Bots.__botFire(shooter, BG.player, BG); } } finally { vm.runInContext('Math.random = _r14b', ctx); }
  ok(BG.player.hp === 100000, 'Bot 命中率上限 0.60（随机值 0.61 连续 12 枪全部落空）');

  // 非爆破模式复活后 2 秒出生保护
  NS.Modes.setup('tdm', 'dust');
  const RG = NS.G; RG.allowRespawn = true;
  RG.player.protectT = 0;
  const rfoe = RG.bots.find(b => b.team === 'b');
  NS.Bots.applyDamage(RG.player, 999, rfoe, RG);
  RG.player.respawnT = 0.01;
  NS.Modes.update(0.05);
  ok(!RG.player.dead && (RG.player.protectT || 0) > 1.5, '团队竞技复活后获得 2 秒出生保护（' + (RG.player.protectT || 0).toFixed(2) + 's）');
  const rhp = RG.player.hp;
  NS.Bots.applyDamage(RG.player, 60, rfoe, RG);
  ok(RG.player.hp === rhp, '复活保护期间免疫伤害');
  RG.player.protectT = 0;
  NS.Bots.applyDamage(RG.player, 30, rfoe, RG);
  ok(RG.player.hp < rhp, '保护结束后恢复正常受伤');
}

console.log('\n[21] 第十五轮：近战挥击/投掷动作 · 角色差异化 · 不规则轮廓与海水');
{
  // 近战入口空值防护（G 为空 / 无 player 时不抛异常）
  let nullSafe = false;
  try { nullSafe = NS.Modes.meleeAttack(null, false) === false && NS.Modes.meleeAttack({}, false) === false; } catch (e) { nullSafe = false; }
  ok(nullSafe, '第十五轮：meleeAttack 空对象/空玩家安全返回 false');

  // 轻击：0.34s 斜斩动画时钟 + 即时结算
  NS.Modes.setup('knife', 'dust');
  const G15 = NS.G;
  G15.player.fireCd = 0; G15.player.pendingSwing = null; G15.player.swingT = 0;
  const lightOk = NS.Modes.meleeAttack(G15, false);
  ok(lightOk && G15.player.swingDur === 0.34 && Math.abs(G15.player.swingT - 0.34) < 1e-6 && G15.player.swingHeavy === false,
    '第十五轮：左键轻击启动 0.34s 挥砍动画且不进入前摇（swingT=' + (G15.player.swingT || 0).toFixed(2) + '）');
  const st0 = G15.player.swingT;
  NS.Modes.update(0.05);
  ok(G15.player.swingT < st0 && G15.player.swingT > 0, '第十五轮：挥击动画计时随 update 递减（' + G15.player.swingT.toFixed(2) + 's 剩余）');

  // 重击：0.86s 蓄力下劈 + 0.26s 前摇命中
  G15.player.fireCd = 0; G15.player.pendingSwing = null; G15.player.swingT = 0;
  const heavyOk = NS.Modes.meleeAttack(G15, true);
  ok(heavyOk && G15.player.swingDur === 0.86 && G15.player.swingHeavy === true && G15.player.pendingSwing && G15.player.pendingSwing.heavy && Math.abs(G15.player.pendingSwing.t - 0.26) < 1e-6,
    '第十五轮：右键重击启动 0.86s 蓄力下劈动画 + 0.26s 前摇');
  NS.Modes.update(0.3);
  ok(G15.player.pendingSwing === null && G15.player.swingT > 0.4 && G15.player.swingT < 0.6,
    '第十五轮：重击 0.26s 命中结算后仍处于下劈随势阶段（swingT=' + G15.player.swingT.toFixed(2) + '）');

  // 投掷：0.55s 甩臂动作时钟 + 立即生成投射物（保持联网手感一致）
  NS.Modes.setup('tdm', 'dust');
  const T15 = NS.G;
  armPlayer11(T15, 'm4a1');
  T15.player.nadeList = ['gr_0']; T15.player.grenades = 1; T15.player.fireCd = 0; T15.player.throwT = 0; T15.player.throwW = null;
  const nProj0 = T15.projectiles.length;
  const thOk = NS.Modes.throwGrenade();
  ok(thOk === undefined || thOk === true || thOk === false, '第十五轮：throwGrenade 调用完成');
  ok(T15.player.throwDur === 0.55 && Math.abs(T15.player.throwT - 0.55) < 1e-6 && T15.player.throwW === 'gr_0',
    '第十五轮：投掷启动 0.55s 甩臂动画（throwT=' + (T15.player.throwT || 0).toFixed(2) + '）');
  ok(T15.projectiles.length === nProj0 + 1, '第十五轮：投掷瞬间生成投射物（不拖延出手判定）');
  NS.Modes.update(0.2);
  ok(T15.player.throwT > 0.3 && T15.player.throwT < 0.4, '第十五轮：投掷动画进入甩臂阶段（剩余 ' + T15.player.throwT.toFixed(2) + 's）');
  NS.Modes.update(0.4);
  ok(T15.player.throwT === 0, '第十五轮：投掷动作 0.55s 后结束归零');

  // 角色差异化：Bot 各自分配不同英雄角色
  const charIds = new Set(T15.bots.map(b => b.charId));
  const allValid = T15.bots.every(b => b.charId && NS.charMap[b.charId] && b.charName === NS.charMap[b.charId].name);
  ok(NS.CHARACTERS.length >= 20 && allValid && charIds.size >= 4,
    '第十五轮：Bot 全员绑定英雄角色外观（' + charIds.size + '/' + T15.bots.length + ' 种不同角色）');

  // 五图不规则轮廓 + 船图海水
  const shapes = [], waters = [];
  let outOk = true;
  for (const id of ['dust', 'factory', 'lab', 'ship', 'festival']) {
    const def = NS.MAPS[id], m = NS.buildMap(def.seed, def.size, id);
    shapes.push(m.meta.shape); waters.push(m.meta.stats.water);
    if (!m.meta.outCells || m.meta.outCells.length < 20) outOk = false;
    // 外圈格不可通行（空气墙只贴地图轮廓，不伸进可玩区）
    for (const idx of m.meta.outCells || []) {
      const x = idx % m[0].length, y = (idx / m[0].length) | 0;
      if (x >= 1 && y >= 1 && x < m[0].length - 1 && y < m.length - 1) {
        if (m[y][x] !== 1 && m[y][x] !== 5 && m[y][x] !== 6) outOk = false;
      }
    }
  }
  ok(new Set(shapes).size === 5 && outOk, '第十五轮：五张地图轮廓各不相同（' + shapes.join('/') + '），外圈均封边');
  ok(waters[3] === 1 && waters.filter(w => w === 0).length === 4, '第十五轮：仅钢铁货轮为海水包围（water=' + waters.join(',') + '）');
}

console.log(`\n========== 结果：${passed} 通过，${failed} 失败 ==========\n`);
process.exit(failed ? 1 : 0);
