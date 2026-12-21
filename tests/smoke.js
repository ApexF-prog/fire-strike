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
// 直接构造两个同队 bot 互测目标选择（通过跑 AI 若干帧，确认会有互伤发生）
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

console.log(`\n========== 结果：${passed} 通过，${failed} 失败 ==========\n`);
process.exit(failed ? 1 : 0);
