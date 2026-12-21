/* ============================================================
 * FireStrike — data.js
 * 数据层：武器库(120+)、地图、段位、模式、任务/活动、抽奖池
 * 全部数据驱动，保证"丰富多样"是真的而非糊弄。
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;

  /* ---------- 稀有度 ---------- */
  const RARITY = [
    { id: 0, name: '普通', color: '#b9c0c9', short: '普' },
    { id: 1, name: '精英', color: '#4fd17a', short: '精' },
    { id: 2, name: '稀有', color: '#4da3ff', short: '稀' },
    { id: 3, name: '英雄', color: '#c87bff', short: '英' },
    { id: 4, name: '传说', color: '#ffb84d', short: '传' },
    { id: 5, name: '史诗', color: '#ff4d6a', short: '史' },
  ];

  /* ---------- 武器技能 ---------- */
  const SKILLS = {
    fastreload: { name: '极速换弹', desc: '换弹速度 +40%', icon: '⚡' },
    bigmag: { name: '弹夹扩容', desc: '弹匣容量 +50%', icon: '📦' },
    crit: { name: '致命暴击', desc: '暴击率 +25%，暴击伤害 2x', icon: '💥' },
    penetrate: { name: '穿甲弹', desc: '可穿透敌人，命中后继续飞行', icon: '🎯' },
    lifesteal: { name: '嗜血', desc: '命中回复伤害 8% 生命', icon: '🩸' },
    burst: { name: '三连发', desc: '每次开火射出 3 发', icon: '🔱' },
    movespeed: { name: '疾步', desc: '移动速度 +12%', icon: '💨' },
    headshot: { name: '爆头专精', desc: '爆头伤害 +50%', icon: '🎯' },
    fastdraw: { name: '快拔', desc: '切枪速度 +50%', icon: '🔫' },
    ricochet: { name: '弹幕', desc: '霰弹弹丸 +50%', icon: '🧨' },
    steady: { name: '稳定', desc: '后坐力 -50%，弹道更稳', icon: '🎯' },
    vamp: { name: '摄魂', desc: '击杀回复 15 点生命', icon: '💜' },
  };

  /* ---------- 类别基础属性 ---------- */
  const CAT_BASE = {
    rifle:   { name: '步枪',   dmg: 30, rpm: 620, mag: 30, reload: 2.0, spread: 0.015, range: 40, pellets: 1, move: 0.92, auto: true },
    smg:     { name: '冲锋枪', dmg: 21, rpm: 940, mag: 40, reload: 1.7, spread: 0.026, range: 22, pellets: 1, move: 0.97, auto: true },
    sniper:  { name: '狙击枪', dmg: 95, rpm: 48,  mag: 5,  reload: 2.6, spread: 0.002, range: 60, pellets: 1, move: 0.78, auto: false },
    shotgun: { name: '霰弹枪', dmg: 10, rpm: 72,  mag: 8,  reload: 2.8, spread: 0.12, range: 13, pellets: 8, move: 0.85, auto: false },
    mg:      { name: '机枪',   dmg: 27, rpm: 720, mag: 100, reload: 3.2, spread: 0.034, range: 30, pellets: 1, move: 0.72, auto: true },
    pistol:  { name: '手枪',   dmg: 26, rpm: 400, mag: 12, reload: 1.4, spread: 0.02, range: 18, pellets: 1, move: 1.0, auto: false },
    melee:   { name: '近战',   dmg: 55, rpm: 130, mag: 0, reload: 0, spread: 0, range: 1.7, pellets: 1, move: 1.02, auto: false },
    grenade: { name: '投掷',   dmg: 100, rpm: 50, mag: 1, reload: 0, spread: 0.03, range: 9, pellets: 1, move: 1.0, auto: false, throw: true },
  };

  const CAT_ORDER = ['rifle', 'smg', 'sniper', 'shotgun', 'mg', 'pistol', 'melee', 'grenade'];

  /* 命名素材（原创，非任何商业作品） */
  const PREFIX = ['赤焰', '苍穹', '龙牙', '疾风', '雷霆', '冰魄', '幽冥', '圣光', '裂空', '幻影', '灭世', '星陨', '猎鹰', '破晓', '极夜', '熔岩', '白虹', '影袭', '天启', '末日'];
  const MODEL = {
    rifle: ['M4', 'AK', 'M16', 'SCAR', 'FAMAS', 'AUG', 'G36', 'HK416', '95式', 'G3', 'FAL', 'TAR', 'ACR', 'AR15', 'GALIL', 'SA80'],
    smg: ['UZI', 'MP5', 'P90', 'UMP', 'VECTOR', 'MP7', 'MPX', 'Bizon', 'Scorpion', 'PP90', 'AUG-9', 'Sterling', 'CBJ', 'TMP'],
    sniper: ['AWM', '巴雷特', 'M200', 'SVD', 'Kar98', 'M24', 'AWP', 'VSS', 'DSR', 'L115', 'TAC50', 'M40', 'NTW', 'AMR'],
    shotgun: ['M870', 'SPAS', 'KSG', 'M1014', 'AA12', '870', 'S686', 'Striker', 'Super90', 'Ithaca', 'S12K', 'USAS'],
    mg: ['M249', 'MG3', '加特林', 'M60', 'RPK', 'Negev', 'PKM', 'L86', 'M240', 'DP28', 'LSAT', 'HMG'],
    pistol: ['格洛克', '沙漠之鹰', 'M1911', 'USP', 'P226', 'CZ75', 'P92', 'FN57', 'M9', 'Python', 'VP70', 'P250', 'Tec9', 'G18'],
    melee: ['军刀', '匕首', '砍刀', '斧头', '警棍', '镰刀', '太刀', '弯刀', '指虎', '战锤', '军刺', '爪刃', '电锯', '青龙刀'],
    grenade: ['手雷', '燃烧弹', '闪光弹', '高爆雷'],
  };
  const SUFFIX = ['', '-S', '-X', '-R', '·精英', '·战术', '·定制', '·改', '·典藏', '·RS', '·GT', '·特种'];

  /* 手工英雄级武器（独特命名 + 专属技能） */
  const HERO_WEAPONS = [
    { id: 'hero_dragonm4', name: '龙牙·灭世', cat: 'rifle', dmg: 42, rpm: 660, mag: 38, reload: 1.1, spread: 0.009, range: 46, move: 0.95, skills: ['crit', 'fastreload'], desc: '龙牙军团制式步枪，暴击与换弹双绝。' },
    { id: 'hero_thunderak', name: '雷霆·裁决', cat: 'rifle', dmg: 40, rpm: 600, mag: 36, reload: 1.15, spread: 0.010, range: 44, move: 0.94, skills: ['penetrate', 'steady'], desc: '穿甲弹贯穿敌阵，弹道稳如磐石。' },
    { id: 'hero_icesniper', name: '冰魄·霜语', cat: 'sniper', dmg: 125, rpm: 55, mag: 7, reload: 1.7, spread: 0.001, range: 66, move: 0.82, skills: ['headshot', 'fastreload'], desc: '一枪封喉，爆头即死。' },
    { id: 'hero_phantomawm', name: '幻影·幽灵', cat: 'sniper', dmg: 118, rpm: 52, mag: 6, reload: 1.6, spread: 0.001, range: 64, move: 0.84, skills: ['penetrate', 'vamp'], desc: '穿透狙杀，杀敌回血。' },
    { id: 'hero_hellshotgun', name: '灭世·烈焰', cat: 'shotgun', dmg: 16, rpm: 85, mag: 12, reload: 1.9, spread: 0.10, range: 16, pellets: 12, move: 0.9, skills: ['ricochet', 'lifesteal'], desc: '弹幕如雨，嗜血回生。' },
    { id: 'hero_godmg', name: '圣光·审判', cat: 'mg', dmg: 35, rpm: 780, mag: 150, reload: 2.1, spread: 0.022, range: 34, move: 0.78, skills: ['bigmag', 'steady'], desc: '圣光制裁，火力压制。' },
    { id: 'hero_windsmg', name: '疾风·突袭', cat: 'smg', dmg: 27, rpm: 1080, mag: 60, reload: 1.1, spread: 0.018, range: 26, move: 1.0, skills: ['movespeed', 'fastreload'], desc: '疾风骤雨，冲锋首选。' },
    { id: 'hero_eaglepistol', name: '猎鹰·破晓', cat: 'pistol', dmg: 40, rpm: 460, mag: 15, reload: 0.8, spread: 0.012, range: 22, move: 1.02, skills: ['fastdraw', 'crit'], desc: '快拔连击，副武器之王。' },
    { id: 'hero_blade', name: '裂空·太刀', cat: 'melee', dmg: 95, rpm: 150, mag: 0, reload: 0, spread: 0, range: 2.1, move: 1.06, skills: ['movespeed', 'vamp'], desc: '刀光如电，一刀一个。' },
    { id: 'hero_doomak', name: '末日·天启', cat: 'rifle', dmg: 45, rpm: 640, mag: 35, reload: 1.2, spread: 0.010, range: 45, move: 0.93, skills: ['burst', 'lifesteal'], desc: '三连点射，吸血续命。' },
    { id: 'hero_star', name: '星陨·陨星', cat: 'sniper', dmg: 130, rpm: 50, mag: 6, reload: 1.8, spread: 0.001, range: 68, move: 0.8, skills: ['crit', 'penetrate'], desc: '陨星坠落，暴击贯穿。' },
    { id: 'hero_meteormg', name: '熔岩·狂暴', cat: 'mg', dmg: 33, rpm: 820, mag: 140, reload: 2.2, spread: 0.024, range: 32, move: 0.76, skills: ['crit', 'bigmag'], desc: '狂暴火舌，灼烧一切。' },
    /* ---- 经典旗舰武器：形神对标 CF 经典英雄级（原创建模与特效） ---- */
    { id: 'hero_m4thunder', name: 'M4A1-雷神', cat: 'rifle', dmg: 38, rpm: 720, mag: 38, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['penetrate', 'fastreload'], sig: 'thunder', flagship: true, desc: '雷神降临。电磁加速枪管配高射速，穿甲弹可连穿敌阵，电弧环绕枪身。' },
    { id: 'hero_akflame', name: 'AK47-火麒麟', cat: 'rifle', dmg: 46, rpm: 600, mag: 38, reload: 1.2, spread: 0.010, range: 45, move: 0.93, skills: ['crit', 'lifesteal'], sig: 'flame', flagship: true, desc: '烈焰麒麟盘踞枪口。单发威力冠绝步枪，暴击并附带嗜血回复。' },
    { id: 'hero_m200holo', name: 'M200-幻神', cat: 'sniper', dmg: 120, rpm: 52, mag: 10, reload: 1.45, spread: 0.001, range: 70, move: 0.86, skills: ['penetrate', 'fastreload'], sig: 'm200', flagship: true, desc: '黑金轻狙之王。六边形消音器压制枪声，高穿透可连穿掩体，切枪换弹行云流水，开镜稳如磐石。' },
    { id: 'hero_kar98kstar', name: 'Kar98K-星神', cat: 'sniper', dmg: 128, rpm: 58, mag: 8, reload: 1.75, spread: 0.001, range: 68, move: 0.86, skills: ['headshot', 'fastreload'], sig: 'star', flagship: true, desc: '星神之眼。栓动狙击的极致，爆头专精并大幅加快换弹。' },
    { id: 'hero_barrettdoom', name: '巴雷特-毁灭', cat: 'sniper', dmg: 165, rpm: 42, mag: 5, reload: 2.2, spread: 0.001, range: 72, move: 0.76, skills: ['penetrate', 'crit'], sig: 'barrett', flagship: true, desc: '毁灭者重炮。大口径穿甲弹一枪贯穿，命中即暴击。' },
    { id: 'hero_dragonsaber', name: '尼泊尔-屠龙', cat: 'melee', dmg: 125, rpm: 140, mag: 0, reload: 0, spread: 0, range: 2.5, move: 1.07, skills: ['movespeed', 'vamp'], sig: 'dragonblade', flagship: true, desc: '屠龙长刀。攻击范围极大，疾步突进，击杀回血。' },
    { id: 'hero_kylinspike', name: '指虎-麒麟刺', cat: 'melee', dmg: 78, rpm: 230, mag: 0, reload: 0, spread: 0, range: 1.9, move: 1.08, skills: ['movespeed', 'crit'], sig: 'kylin', flagship: true, desc: '麒麟刺指虎。四连尖刺近身快攻，攻速与暴击并存。' },
    { id: 'hero_cop357', name: 'COP 357-猎魔', cat: 'pistol', dmg: 44, rpm: 560, mag: 4, reload: 0.85, spread: 0.014, range: 24, move: 1.04, skills: ['fastdraw', 'crit'], sig: 'cop', flagship: true, desc: '四管袖珍重炮。四发齐装，近中距离爆发极高。' },
    { id: 'hero_coltpair', name: '柯尔特-双持', cat: 'pistol', dmg: 32, rpm: 620, mag: 24, reload: 1.3, spread: 0.014, range: 24, move: 1.02, skills: ['fastdraw', 'steady'], sig: 'colt', flagship: true, desc: '双持柯尔特。24 发大容量，快拔双枪压制。' },
    { id: 'hero_gatlinghell', name: '加特林-炼狱', cat: 'mg', dmg: 36, rpm: 880, mag: 200, reload: 2.6, spread: 0.020, range: 36, move: 0.74, skills: ['bigmag', 'crit'], sig: 'gatling', flagship: true, desc: '炼狱火神炮。200 发弹链持续倾泻，弹幕即炼狱。' },
  ];

  /* 生成器：按类别 + 稀有度生成武器，LCG 确定性差异化 */
  function genWeapon(id, cat, rarity, seed) {
    const b = CAT_BASE[cat];
    const r = Math.min(rarity, 5);
    const rnd = NS.lcg(NS.hash32(id));
    const jitter = (lo, hi) => lo + rnd() * (hi - lo);
    const dmgMul = [1, 1.08, 1.16, 1.30, 1.42, 1.55][r];
    const reloadMul = [1, 0.95, 0.90, 0.76, 0.70, 0.64][r];
    const magMul = [1, 1, 1.1, 1.25, 1.32, 1.42][r];
    const spreadMul = [1, 0.98, 0.95, 0.9, 0.85, 0.8][r];
    const rangeMul = [1, 1.05, 1.12, 1.22, 1.3, 1.4][r];
    const dmg = Math.round(b.dmg * dmgMul * jitter(0.96, 1.06));
    const rpm = Math.round(b.rpm * jitter(0.94, 1.08) * (r >= 4 ? 1.05 : 1));
    const mag = b.mag === 0 ? 0 : Math.round(b.mag * magMul * jitter(0.95, 1.1));
    const reload = +(b.reload * reloadMul * jitter(0.92, 1.06)).toFixed(2);
    const spread = +(b.spread * spreadMul).toFixed(4);
    const range = +(b.range * rangeMul * jitter(0.96, 1.05)).toFixed(1);
    const pellets = Math.max(1, b.pellets + (cat === 'shotgun' && r >= 3 ? Math.round(rnd() * 3) : 0));
    const move = +Math.min(1.05, b.move * jitter(0.99, 1.03)).toFixed(2);

    // 技能：英雄级必有 1-2，传说/史诗概率 1-2
    let skills = [];
    if (r === 3) skills = NS.pick([[ 'crit', 'fastreload' ], ['steady', 'bigmag'], ['movespeed', 'fastdraw'], ['vamp', 'headshot'], ['lifesteal', 'steady']]);
    else if (r === 4) skills = [NS.pick(['crit', 'steady', 'fastreload', 'bigmag', 'penetrate'])];
    else if (r === 5) skills = NS.shuffle(['crit', 'steady', 'fastreload', 'bigmag', 'penetrate', 'lifesteal', 'headshot']).slice(0, 2);

    const name = NS.pick(PREFIX) + '·' + NS.pick(MODEL[cat]) + NS.pick(SUFFIX);
    return {
      id, name, cat, rarity: r, dmg, rpm, mag, reload, spread, range, pellets, move,
      auto: b.auto, throw: !!b.throw, skills, isHero: r === 3,
      desc: `${RARITY[r].name}级${CAT_BASE[cat].name}，` + (skills.length ? `附带技能【${skills.map(s => SKILLS[s].name).join('、')}】。` : `战场可靠之选。`),
    };
  }

  /* 经典初始武器（真实枪械型号名，非任何游戏商标） */
  const STARTER_WEAPONS = [
    { id: 'm4a1', name: 'M4A1', cat: 'rifle', rarity: 0, dmg: 31, rpm: 640, mag: 30, reload: 2.0, spread: 0.015, range: 40, pellets: 1, move: 0.92, auto: true, skills: [], isHero: false, desc: '均衡可靠的经典步枪，新兵标配。' },
    { id: 'ak47', name: 'AK47', cat: 'rifle', rarity: 1, dmg: 36, rpm: 580, mag: 30, reload: 2.1, spread: 0.02, range: 40, pellets: 1, move: 0.9, auto: true, skills: [], isHero: false, desc: '威力强劲，后坐力略大。' },
    { id: 'awm', name: 'AWM', cat: 'sniper', rarity: 2, dmg: 100, rpm: 46, mag: 5, reload: 2.5, spread: 0.001, range: 62, pellets: 1, move: 0.78, auto: false, skills: [], isHero: false, desc: '一枪致命的大口径狙击步枪。' },
    { id: 'glock', name: '格洛克18', cat: 'pistol', rarity: 0, dmg: 24, rpm: 420, mag: 17, reload: 1.3, spread: 0.02, range: 16, pellets: 1, move: 1.0, auto: false, skills: [], isHero: false, desc: '轻巧可靠的制式手枪。' },
    { id: 'knife', name: '军刀', cat: 'melee', rarity: 0, dmg: 55, rpm: 130, mag: 0, reload: 0, spread: 0, range: 1.7, pellets: 1, move: 1.02, auto: false, skills: [], isHero: false, desc: '近身白刃战的可靠伙伴。' },
  ];

  /* 构建武器库：保证 ≥120 把，且 id 稳定（可复现） */
  const DIST = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 4, 4, 5]; // 加权稀有度
  function buildWeapons() {
    const list = [];
    const map = {};
    for (const s of STARTER_WEAPONS) { map[s.id] = s; list.push(s); }
    let seq = 0;
    for (const cat of CAT_ORDER) {
      if (cat === 'grenade') {
        // 投掷物固定几款
        const g = [
          { name: '高爆手雷', dmg: 100, range: 9, skills: [] },
          { name: '燃烧弹', dmg: 70, range: 8, skills: [] },
          { name: '闪光弹', dmg: 0, range: 10, skills: [] },
          { name: '烟雾弹', dmg: 0, range: 10, skills: [] },
        ];
        g.forEach((e, i) => {
          const id = 'gr_' + i;
          const w = { id, name: e.name, cat, rarity: i < 2 ? 2 : 1, dmg: e.dmg, rpm: 50, mag: 1, reload: 0, spread: 0.03, range: e.range, pellets: 1, move: 1.0, auto: false, throw: true, skills: [], isHero: false, desc: '投掷类武器，范围杀伤。' };
          map[id] = w; list.push(w);
        });
        continue;
      }
      // 每类数量
      const counts = { rifle: 24, smg: 18, sniper: 16, shotgun: 14, mg: 12, pistol: 18, melee: 14 };
      for (let i = 0; i < counts[cat]; i++) {
        seq++;
        const r = DIST[(seq * 7 + NS.hash32(cat + i)) % DIST.length];
        const id = cat + '_' + (i + 1);
        const w = genWeapon(id, cat, r, seq);
        map[id] = w; list.push(w);
      }
    }
    // 注入英雄级武器
    for (const h of HERO_WEAPONS) {
      const w = Object.assign({}, h, { rarity: 3, isHero: true, auto: CAT_BASE[h.cat].auto, throw: false });
      map[h.id] = w; list.push(w);
    }
    return { list, map };
  }

  /* ---------- 地图（ASCII 网格，可复现、保证可玩） ---------- */
  const MAPS = {
    dust: { name: '沙漠小镇', size: 30, seed: 101, legend: { '#': 1, 'C': 2, 'M': 3 } },
    factory: { name: '废弃工厂', size: 30, seed: 202, legend: { '#': 1, 'C': 2, 'M': 3 } },
    lab: { name: '生化基地', size: 30, seed: 303, legend: { '#': 1, 'C': 2, 'M': 3 } },
    ship: { name: '钢铁货轮', size: 30, seed: 404, legend: { '#': 1, 'C': 2, 'M': 3 } },
    festival: { name: '新春广场', size: 30, seed: 505, legend: { '#': 1, 'C': 2, 'M': 3 } },
  };

  /* 程序化生成地图：以「街区 + 楼群 + 掩体」的方式生成，保证连通、可玩、有建筑感
   *  - 纵横街道（6 格宽一循环）永远留空 → 全图连通、不会卡死
   *  - 每个街区内部放置 2~4 格宽的真实体量建筑（墙=1）
   *  - 木箱堆(2)/金属集装箱(3) 成组摆放，留出绕行空间
   */
  function buildMap(seed, size) {
    const rnd = NS.mulberry32(seed);
    const g = [];
    for (let y = 0; y < size; y++) {
      g[y] = [];
      for (let x = 0; x < size; x++) g[y][x] = 0;
    }
    // 边界墙
    for (let x = 0; x < size; x++) { g[0][x] = 1; g[size - 1][x] = 1; }
    for (let y = 0; y < size; y++) { g[y][0] = 1; g[y][size - 1] = 1; }

    const mid = size >> 1;
    const isCenter = (x, y) => Math.abs(x - mid) < 3 && Math.abs(y - mid) < 3; // 中央广场
    const isSpawn = (x, y) => {
      const cs = [[1, 1], [size - 2, size - 2], [1, size - 2], [size - 2, 1]];
      for (const [cx, cy] of cs) if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) return true;
      return false;
    };
    const inRect = (x, y, rx, ry, rw, rh) => x >= rx && x < rx + rw && y >= ry && y < ry + rh;

    // 街区划分：街道 = 坐标 % 6 === 0 的整行/整列（宽 1 格），街区 = 两条街道之间（5x5）
    const blocks = [];
    for (let by = 1; by < size - 1; by += 6) {
      for (let bx = 1; bx < size - 1; bx += 6) {
        const bw = Math.min(5, size - 1 - bx);
        const bh = Math.min(5, size - 1 - by);
        if (bw < 3 || bh < 3) continue;
        blocks.push({ bx, by, bw, bh });
      }
    }

    const canPlace = (rx, ry, rw, rh) => {
      if (rx < 2 || ry < 2 || rx + rw > size - 2 || ry + rh > size - 2) return false;
      for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) {
        if (g[y][x] !== 0) return false;
        if (isCenter(x, y) || isSpawn(x, y)) return false;
        if (x % 6 === 0 || y % 6 === 0) return false; // 街道必须畅通
      }
      return true;
    };
    const fill = (rx, ry, rw, rh, t) => {
      for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) g[y][x] = t;
    };

    // ---- 1) 楼群：每个街区一栋，带随机退界/内院 ----
    for (const b of blocks) {
      const r = rnd();
      // 每个街区类型：0.58 建筑 / 0.24 木箱堆 / 0.18 金属集装箱区
      if (r < 0.60) {
        // 建筑体量 2x2 ~ 3x3（最大 5 格街区留 1 格退界），偶尔做 L 形
        const bw = 2 + (rnd() < 0.42 ? 1 : 0);
        const bh = 2 + (rnd() < 0.42 ? 1 : 0);
        const ox = b.bx + 1 + Math.floor(rnd() * Math.max(1, b.bw - bw - 1));
        const oy = b.by + 1 + Math.floor(rnd() * Math.max(1, b.bh - bh - 1));
        if (canPlace(ox, oy, bw, bh)) {
          fill(ox, oy, bw, bh, 1);
          // 内院（3x3 建筑中间留一格露天天井 → 形状不再是死方块）
          if (bw === 3 && bh === 3 && rnd() < 0.34) g[oy + 1][ox + 1] = 0;
          // L 形切角
          if (bw >= 3 && bh >= 3 && rnd() < 0.30) {
            const cx = rnd() < 0.5 ? ox : ox + bw - 1;
            const cy = rnd() < 0.5 ? oy : oy + bh - 1;
            g[cy][cx] = 0;
          }
        }
      } else if (r < 0.84) {
        // 木箱堆：2x2 / 2x1 / 1x2，并在一侧加一个散箱
        const horiz = rnd() < 0.5;
        const w = horiz ? 3 : 2, h = horiz ? 2 : 3;
        const ox = b.bx + 1 + Math.floor(rnd() * Math.max(1, b.bw - w - 1));
        const oy = b.by + 1 + Math.floor(rnd() * Math.max(1, b.bh - h - 1));
        if (canPlace(ox, oy, w, h)) fill(ox, oy, w, h, 2);
      } else {
        // 金属集装箱：长条 3x1 或 1x3
        const horiz = rnd() < 0.5;
        const w = horiz ? 3 : 1, h = horiz ? 1 : 3;
        const ox = b.bx + 1 + Math.floor(rnd() * Math.max(1, b.bw - w - 1));
        const oy = b.by + 1 + Math.floor(rnd() * Math.max(1, b.bh - h - 1));
        if (canPlace(ox, oy, w, h)) {
          fill(ox, oy, w, h, 3);
          // 集装箱旁再放 1 个木箱
          const tx = ox + (horiz ? 0 : 2), ty = oy + (horiz ? 2 : 0);
          if (canPlace(tx, ty, 1, 1)) g[ty][tx] = 2;
        }
      }
    }

    // ---- 2) 街道旁散落的单箱/路障（不挡街道主干，只贴着街区边缘）----
    for (let y = 2; y < size - 2; y++) {
      for (let x = 2; x < size - 2; x++) {
        if (g[y][x] !== 0 || isCenter(x, y) || isSpawn(x, y)) continue;
        // 只放在街区内部（非街道），且 4 邻中有墙 → 像贴墙堆放的补给箱
        if (x % 6 === 0 || y % 6 === 0) continue;
        if (rnd() > 0.05) continue;
        const nWall = (g[y - 1] && g[y - 1][x] === 1) + (g[y + 1] && g[y + 1][x] === 1) +
                      (g[y][x - 1] === 1) + (g[y][x + 1] === 1);
        if (nWall >= 1) g[y][x] = 2;
      }
    }

    // ---- 3) 四个角出生点空地（最后兜底清空）----
    [[1, 1], [size - 2, size - 2], [1, size - 2], [size - 2, 1]].forEach(([cx, cy]) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1) g[ny][nx] = 0;
      }
    });
    // 中央 5x5 广场保持空旷（只有中心靶标），清掉任何意外落点
    for (let y = mid - 2; y <= mid + 2; y++) for (let x = mid - 2; x <= mid + 2; x++) {
      if (x > 0 && y > 0 && x < size - 1 && y < size - 1) g[y][x] = 0;
    }
    return g;
  }

  /* ---------- 段位 ---------- */
  const RANKS = [
    { tier: '青铜', max: 100, color: '#b9773b' },
    { tier: '白银', max: 200, color: '#a9b4c2' },
    { tier: '黄金', max: 320, color: '#f0c14b' },
    { tier: '铂金', max: 460, color: '#4dd9c4' },
    { tier: '钻石', max: 640, color: '#4da3ff' },
    { tier: '大师', max: 860, color: '#c87bff' },
    { tier: '王者', max: Infinity, color: '#ff4d6a' },
  ];

  /* ---------- 模式 ---------- */
  const MODES = {
    tdm: { id: 'tdm', name: '团队竞技', desc: '两方对垒，率先达到目标击杀数的一方获胜。', icon: '⚔', team: true, goal: 'kill', goalVal: 20 },
    ffa: { id: 'ffa', name: '个人竞技', desc: '全员混战，无队友，击杀最多者获胜。', icon: '⌖', team: false, goal: 'kill', goalVal: 20 },
    knife: { id: 'knife', name: '刀战', desc: '仅限近战武器，白刃相接，先到目标击杀获胜。', icon: '†', team: false, goal: 'kill', goalVal: 15, meleeOnly: true },
    zombie: { id: 'zombie', name: '生化模式', desc: '人类 vs 生化幽灵。被感染则化为幽灵，坚持到时间结束或消灭全部幽灵。', icon: '☠', team: true, goal: 'survive', goalVal: 120, zombie: true },
    rank: { id: 'rank', name: '排位模式', desc: '积分排位，胜负影响段位，冲击王者之巅。', icon: '♛', team: true, goal: 'kill', goalVal: 15, ranked: true },
    bomb: { id: 'bomb', name: '爆破模式', desc: '进攻方安放 C4，防守方拆解，回合制对决。', icon: '☢', team: true, goal: 'bomb', bomb: true },
  };

  /* ---------- 任务 ---------- */
  const MISSION_POOL = [
    { id: 'kill30', name: '击杀 30 名敌人', need: 30, type: 'kill', reward: { gp: 800, diamond: 0 } },
    { id: 'win3', name: '赢得 3 场胜利', need: 3, type: 'win', reward: { gp: 1200, diamond: 5 } },
    { id: 'play5', name: '完成 5 场比赛', need: 5, type: 'match', reward: { gp: 1000, diamond: 0 } },
    { id: 'head20', name: '爆头 20 次', need: 20, type: 'headshot', reward: { gp: 900, diamond: 5 } },
    { id: 'gacha1', name: '抽奖 1 次', need: 1, type: 'gacha', reward: { gp: 500, diamond: 5 } },
    { id: 'zombie10', name: '生化模式击杀 10 只幽灵', need: 10, type: 'zombieKill', reward: { gp: 1100, diamond: 5 } },
    { id: 'knife5', name: '刀战击杀 5 名敌人', need: 5, type: 'knifeKill', reward: { gp: 700, diamond: 3 } },
  ];

  /* ---------- 活动 ---------- */
  const ACTIVITIES = [
    { id: 'newbie', name: '新手冲刺', desc: '累计完成 5 场比赛，领取新手礼包（含英雄级武器体验卡）。', need: 5, type: 'match', reward: { gp: 3000, diamond: 100, weapon: 'hero_windsmg' } },
    { id: 'weekend', name: '周末双倍', desc: '周末期间对局金币奖励翻倍。', type: 'double' },
    { id: 'killer', name: '王牌杀手', desc: '累计击杀 100 名敌人，领取限定宝箱。', need: 100, type: 'kill', reward: { gp: 5000, diamond: 0, box: 'king' } },
    { id: 'zombieHunter', name: '幽灵猎手', desc: '生化模式击杀 30 只幽灵，领取钻石奖励。', need: 30, type: 'zombieKill', reward: { gp: 2000, diamond: 200 } },
  ];

  /* ---------- 抽奖池 ---------- */
  const GACHA = {
    normal: { name: '普通补给箱', cost: { gp: 800, diamond: 0 }, weights: [42, 30, 18, 7, 3, 0.2], pityKey: 'normal', guarantee: 2, desc: '基础武器补给，含英雄级概率。' },
    advance: { name: '高级补给箱', cost: { gp: 0, diamond: 60 }, weights: [18, 28, 28, 14, 9, 3], pityKey: 'advance', guarantee: 2, desc: '高概率稀有以上，史诗级等你来抽。' },
    king: { name: '王者宝箱', cost: { gp: 0, diamond: 200 }, weights: [0, 8, 28, 32, 22, 10], pityKey: 'king', guarantee: 3, desc: '必出稀有以上，冲击传说史诗。' },
  };

  /* 军衔 */
  const MILITARY_RANKS = [
    { level: 1, name: '列兵' }, { level: 2, name: '上等兵' }, { level: 3, name: '下士' }, { level: 4, name: '中士' },
    { level: 5, name: '上士' }, { level: 6, name: '军士长' }, { level: 7, name: '少尉' }, { level: 8, name: '中尉' },
    { level: 9, name: '上尉' }, { level: 10, name: '少校' }, { level: 11, name: '中校' }, { level: 12, name: '上校' },
    { level: 13, name: '少将' }, { level: 14, name: '中将' }, { level: 15, name: '上将' }, { level: 16, name: '元帅' },
  ];
  function xpForLevel(lv) { return Math.floor(200 * Math.pow(1.25, lv - 1)); }

  /* 爆破点 A/B（逻辑与渲染共用，确定性）：坐标即逻辑世界坐标（格中心），与 three-world 地面喷涂对齐 */
  function bombSites(map) {
    const size = map.length, mid = size >> 1;
    function freeNear(gx, gy) {
      for (let r = 0; r < 8; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          const x = gx + dx, y = gy + dy;
          if (x > 1 && y > 1 && x < size - 2 && y < size - 2 && map[y][x] === 0) return { x, y };
        }
      }
      return { x: mid, y: mid };
    }
    return { a: freeNear(mid - 6, mid + 1), b: freeNear(mid + 6, mid - 1) };
  }

  /* 场景掩体/道具布点（逻辑与渲染共用，确定性的）：
   * 返回 [{x,y(格坐标), r(格), kind, rot, s(缩放)}]
   * 只贴着墙体/箱子摆放，圆形碰撞体写入 Engine.setProps，视觉由 three-world.js 负责 */
  function genProps(map, mapId) {
    const size = map.length, mid = size >> 1;
    const rnd = NS.mulberry32(NS.hash32(mapId + '_props'));
    const out = [];
    const solid = (x, y) => (x < 0 || y < 0 || x >= size || y >= size) ? true : map[y][x] !== 0;
    const isSpawn = (x, y) => {
      const cs = [[1, 1], [size - 2, size - 2], [1, size - 2], [size - 2, 1]];
      for (const [cx, cy] of cs) if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) return true;
      return false;
    };
    const isCenter = (x, y) => Math.abs(x - mid) <= 3 && Math.abs(y - mid) <= 3;
    const mix = {
      dust: [['sandbag', 0.34], ['drums', 0.22], ['hedgehog', 0.14], ['barrier', 0.12], ['wire', 0.18]],
      factory: [['barrier', 0.30], ['drums', 0.28], ['wire', 0.20], ['hedgehog', 0.22]],
      lab: [['barrier', 0.30], ['drums', 0.28], ['hedgehog', 0.22], ['wire', 0.20]],
      ship: [['barrier', 0.30], ['drums', 0.28], ['wire', 0.24], ['hedgehog', 0.18]],
      festival: [['sandbag', 0.30], ['drums', 0.20], ['barrier', 0.22], ['hedgehog', 0.14], ['wire', 0.14]],
    }[mapId] || null;
    const table = mix || [['sandbag', 0.3], ['drums', 0.25], ['barrier', 0.2], ['hedgehog', 0.1], ['wire', 0.15]];
    const pickKind = () => {
      let r = rnd(), acc = 0;
      for (const [k, w] of table) { acc += w; if (r <= acc) return k; }
      return table[0][0];
    };
    const radiusOf = { sandbag: 0.36, drums: 0.30, hedgehog: 0.28, barrier: 0.34, wire: 0.30, watchtower: 0.5, truck: 0.42 };

    // 1) 贴墙掩体：沿街边/墙根摆放，向墙体一侧偏移，留出通道
    for (let y = 2; y < size - 2; y++) {
      for (let x = 2; x < size - 2; x++) {
        if (solid(x, y)) continue;
        if (isCenter(x, y) || isSpawn(x, y)) continue;
        // 找一个实心邻居
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => solid(x + dx, y + dy));
        if (!nb.length) continue;
        if (rnd() > 0.40) continue;
        if (out.length >= 30) break;
        const kind = pickKind();
        const lane = (x % 6 === 0 || y % 6 === 0);
        let r = radiusOf[kind];
        if (lane && r > 0.28) r = 0.28;
        const d = nb[Math.floor(rnd() * nb.length)];
        // 贴着墙：向实心邻居方向偏移 0.5 - r - 0.06，避免超出本格
        const off = Math.max(0, 0.5 - r - 0.08);
        const px = x + 0.5 + d[0] * off;
        const py = y + 0.5 + d[1] * off;
        if (out.some(p => Math.hypot(p.x - px, p.y - py) < p.r + r + 0.35)) continue;
        out.push({ x: px, y: py, r: r, kind: kind, rot: Math.atan2(-d[1], -d[0]) + (rnd() - 0.5) * 0.25, s: 0.9 + rnd() * 0.25 });
      }
    }

    // 2) 军车：沿某条街边停 1 辆（占 3 格长、可绕行）
    {
      for (let tries = 0; tries < 24; tries++) {
        const horiz = rnd() < 0.5;
        const gy = Math.round((4 + rnd() * (size - 8)) / 6) * 6;
        const gx = 4 + Math.floor(rnd() * (size - 10));
        const cx = horiz ? gx + 1.5 : gx + 0.5, cy = horiz ? gy + 0.5 : gy + 1.5;
        if (Math.abs(cx - mid) < 4 && Math.abs(cy - mid) < 4) continue;
        if (isSpawn(Math.floor(cx), Math.floor(cy))) continue;
        let ok = true;
        for (let k = -1; k <= 1; k++) {
          const fx = horiz ? gx + 1 + k : gx, fy = horiz ? gy : gy + 1 + k;
          if (fx < 2 || fy < 2 || fx >= size - 2 || fy >= size - 2 || solid(fx, fy)) { ok = false; break; }
        }
        if (!ok) continue;
        if (out.some(p => Math.hypot(p.x - cx, p.y - cy) < 2.4)) continue;
        out.push({ x: cx, y: cy, r: radiusOf.truck, kind: 'truck', rot: horiz ? 0 : Math.PI / 2, s: 1 });
        break;
      }
    }

    // 3) 岗楼/瞭望塔：中央广场四角方向各找一处空地
    {
      let placed = 0;
      for (const [sx, sy] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) {
        if (placed >= 2) break;
        for (let rad = 4; rad <= 7 && placed < 2; rad++) {
          const gx = Math.round(mid + sx * rad) + 0.5, gy = Math.round(mid + sy * rad) + 0.5;
          if (gx < 2 || gy < 2 || gx >= size - 2 || gy >= size - 2) continue;
          if (solid(gx | 0, gy | 0)) continue;
          if (out.some(p => Math.hypot(p.x - gx, p.y - gy) < p.r + 0.7)) continue;
          out.push({ x: gx, y: gy, r: radiusOf.watchtower, kind: 'watchtower', rot: Math.atan2(-sy, -sx), s: 1 });
          placed++;
          break;
        }
      }
    }
    // 4) 燃烧桶（带火光氛围 + 圆形碰撞）
    {
      let placed = 0;
      for (let tries = 0; tries < 90 && placed < 3; tries++) {
        const x = 2 + Math.floor(rnd() * (size - 4)), y = 2 + Math.floor(rnd() * (size - 4));
        if (solid(x, y) || isCenter(x, y) || isSpawn(x, y)) continue;
        if (x % 6 === 0 || y % 6 === 0) continue;
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => solid(x + dx, y + dy));
        if (!nb.length) continue;
        const px = x + 0.5, py = y + 0.5;
        if (out.some(p => Math.hypot(p.x - px, p.y - py) < p.r + 0.8)) continue;
        out.push({ x: px, y: py, r: 0.26, kind: 'firebarrel', rot: rnd() * 6.28, s: 1 });
        placed++;
      }
    }
    return out;
  }

  const wb = buildWeapons();
  Object.assign(NS, {
    RARITY, SKILLS, CAT_BASE, CAT_ORDER,
    weaponList: wb.list, weapons: wb.map,
    MAPS, buildMap, genProps, bombSites, RANKS, MODES, MISSION_POOL, ACTIVITIES, GACHA, MILITARY_RANKS, xpForLevel,
  });
})();
