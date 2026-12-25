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

    /* ---- CF 端游英雄级武器（V标）全收录：原创建模与特效 ---- */
    { id: 'hero_m4blackdragon', name: 'M4A1-黑龙', cat: 'rifle', dmg: 40, rpm: 720, mag: 38, reload: 1.05, spread: 0.008, range: 47, move: 0.95, skills: ['penetrate', 'crit'], sig: 'blackdragon', flagship: true, desc: '黑龙盘踞枪身。暗黑龙鳞附体，穿甲连射附带暴击。' },
    { id: 'hero_m4blackknight', name: 'M4A1-黑骑士', cat: 'rifle', dmg: 40, rpm: 700, mag: 38, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['fastreload', 'crit'], sig: 'blackknight', flagship: true, desc: '暗夜骑士。银翼护手与骑士纹章，换弹如风、枪枪致命。' },
    { id: 'hero_m4death', name: 'M4A1-死神', cat: 'rifle', dmg: 41, rpm: 720, mag: 38, reload: 1.0, spread: 0.008, range: 45, move: 0.95, skills: ['vamp', 'fastreload'], sig: 'death', flagship: true, desc: '死神镰刃。收割灵魂的紫色冥火，击杀吸取生命。' },
    { id: 'hero_m4rose', name: 'M4A1-玫瑰精灵', cat: 'rifle', dmg: 38, rpm: 720, mag: 36, reload: 1.05, spread: 0.008, range: 46, move: 0.96, skills: ['fastreload', 'steady'], sig: 'rose', flagship: true, desc: '玫瑰精灵。粉金花藤缠绕枪管，换弹轻盈、弹道稳健。' },
    { id: 'hero_m4wusheng', name: 'M4A1-武圣', cat: 'rifle', dmg: 42, rpm: 680, mag: 35, reload: 1.1, spread: 0.008, range: 46, move: 0.95, skills: ['crit', 'lifesteal'], sig: 'wusheng', flagship: true, desc: '武圣关羽。青龙偃月刃加身，暴击嗜血、威震华夏。' },
    { id: 'hero_m4prism', name: 'M4A1-千变', cat: 'rifle', dmg: 40, rpm: 700, mag: 36, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['fastreload', 'movespeed'], sig: 'prism', flagship: true, desc: '幻彩棱镜。流转七色棱光，换弹迅捷、身法轻盈。' },
    { id: 'hero_m4azure', name: 'M4A1-青龙', cat: 'rifle', dmg: 41, rpm: 700, mag: 38, reload: 1.05, spread: 0.008, range: 47, move: 0.95, skills: ['penetrate', 'fastreload'], sig: 'azure', flagship: true, desc: '青龙出海。青蓝龙鳞电光缠绕，穿甲弹贯穿敌阵。' },
    { id: 'hero_m4dragonblood', name: 'M4A1-龙血', cat: 'rifle', dmg: 42, rpm: 680, mag: 38, reload: 1.08, spread: 0.008, range: 46, move: 0.94, skills: ['lifesteal', 'crit'], sig: 'dragonblood', flagship: true, desc: '龙血沸腾。赤金龙角耸立机匣，嗜血暴击越战越勇。' },
    { id: 'hero_akshadow', name: 'AK47-无影', cat: 'rifle', dmg: 48, rpm: 600, mag: 38, reload: 1.15, spread: 0.010, range: 45, move: 0.93, skills: ['penetrate', 'headshot'], sig: 'shadow', flagship: true, desc: '无影无声。幻影光刃藏于枪口，穿甲爆头一击制敌。' },
    { id: 'hero_akdarksoldier', name: 'AK47-黑武士', cat: 'rifle', dmg: 47, rpm: 620, mag: 38, reload: 1.15, spread: 0.010, range: 45, move: 0.93, skills: ['crit', 'lifesteal'], sig: 'darksoldier', flagship: true, desc: '黑武士铠甲。紫电武士兜鍪加身，暴击嗜血横扫千军。' },
    { id: 'hero_akkylin', name: 'AK47-麒麟', cat: 'rifle', dmg: 46, rpm: 600, mag: 38, reload: 1.2, spread: 0.010, range: 45, move: 0.93, skills: ['steady', 'crit'], sig: 'qilin', flagship: true, desc: '金麟现世。火麒麟同源之金麟座驾，沉稳暴击。' },
    { id: 'hero_akmech', name: 'AK47-机械迷城', cat: 'rifle', dmg: 45, rpm: 640, mag: 40, reload: 1.15, spread: 0.010, range: 45, move: 0.93, skills: ['bigmag', 'steady'], sig: 'mech', flagship: true, desc: '蒸汽机械。黄铜齿轮咬合机匣，弹匣扩容火力不断。' },
    { id: 'hero_akblackshark', name: 'AK47-黑鲨', cat: 'rifle', dmg: 46, rpm: 620, mag: 38, reload: 1.15, spread: 0.010, range: 45, move: 0.93, skills: ['vamp', 'fastreload'], sig: 'blackshark', flagship: true, desc: '深海黑鲨。锯齿背鳍破浪而出，嗜血换弹迅猛。' },
    { id: 'hero_an94supernova', name: 'AN94-超新星', cat: 'rifle', dmg: 42, rpm: 660, mag: 38, reload: 1.05, spread: 0.008, range: 47, move: 0.95, skills: ['steady', 'fastreload'], sig: 'supernova', flagship: true, desc: '超新星爆发。枪口星环吞吐湛蓝星焰，点射稳准。' },
    { id: 'hero_ak12apoc', name: 'AK12-天启', cat: 'rifle', dmg: 41, rpm: 680, mag: 36, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['crit', 'fastreload'], sig: 'apocalypse', flagship: true, desc: '天启降临。圣白羽翼与金色天环展开，暴击制敌。' },
    { id: 'hero_qbzgoldrose', name: 'QBZ03-金色蔷薇', cat: 'rifle', dmg: 40, rpm: 700, mag: 36, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['crit', 'steady'], sig: 'goldrose', flagship: true, desc: '金色蔷薇绽放。鎏金花瓣镶满枪身，华贵而致命。' },
    { id: 'hero_m14xuanwu', name: 'M14EBR-玄武', cat: 'rifle', dmg: 43, rpm: 620, mag: 38, reload: 1.15, spread: 0.009, range: 46, move: 0.94, skills: ['steady', 'lifesteal'], sig: 'xuanwu', flagship: true, desc: '玄武神兽。玄甲龟盾护体，沉稳嗜血不动如山。' },
    { id: 'hero_scarwhite', name: 'ScarLight-白虎', cat: 'rifle', dmg: 40, rpm: 680, mag: 36, reload: 1.05, spread: 0.008, range: 46, move: 0.95, skills: ['crit', 'fastreload'], sig: 'white', flagship: true, desc: '白虎啸风。白虎纹章银白流光，迅捷暴击。' },
    { id: 'hero_hk417zhuque', name: 'HK417-朱雀', cat: 'rifle', dmg: 44, rpm: 600, mag: 36, reload: 1.2, spread: 0.009, range: 47, move: 0.93, skills: ['headshot', 'crit'], sig: 'zhuque', flagship: true, desc: '朱雀焚天。赤焰羽翼掠过枪膛，爆头暴击焚尽敌阵。' },
    { id: 'hero_9a91fire', name: '9A-91-烈火', cat: 'rifle', dmg: 34, rpm: 760, mag: 30, reload: 1.1, spread: 0.012, range: 36, move: 0.96, skills: ['movespeed', 'steady'], sig: 'fire91', flagship: true, desc: '烈火疾行。轻巧枪身裹挟烈焰，疾步稳射。' },
    { id: 'hero_awmtianlong', name: 'AWM-天龙', cat: 'sniper', dmg: 130, rpm: 50, mag: 8, reload: 1.6, spread: 0.001, range: 70, move: 0.86, skills: ['headshot', 'penetrate'], sig: 'tianlong', flagship: true, desc: '天龙狙神。金龙缠绕瞄准镜，爆头穿甲一枪入魂。' },
    { id: 'hero_awmjudge', name: 'AWM-裁决', cat: 'sniper', dmg: 132, rpm: 50, mag: 8, reload: 1.65, spread: 0.001, range: 70, move: 0.85, skills: ['crit', 'penetrate'], sig: 'judge', flagship: true, desc: '裁决之翼。圣白羽翼与光环映照镜片，裁决众生。' },
    { id: 'hero_barrettaurora', name: 'Barrett-极光', cat: 'sniper', dmg: 165, rpm: 42, mag: 10, reload: 2.0, spread: 0.001, range: 74, move: 0.76, skills: ['penetrate', 'fastreload'], sig: 'aurora', flagship: true, desc: '极光重炮。红色激光瞄准与超长弹匣，重狙连发不绝。' },
    { id: 'hero_barrettzhuque', name: 'Barrett-朱雀', cat: 'sniper', dmg: 162, rpm: 44, mag: 6, reload: 2.1, spread: 0.001, range: 74, move: 0.76, skills: ['penetrate', 'crit'], sig: 'bzhuque', flagship: true, desc: '朱雀重狙。火羽裹挟弹头，一击贯穿暴击。' },
    { id: 'hero_rpkcoil', name: 'RPK-盘龙', cat: 'mg', dmg: 38, rpm: 760, mag: 170, reload: 2.4, spread: 0.018, range: 38, move: 0.78, skills: ['bigmag', 'steady'], sig: 'coil', flagship: true, desc: '银龙盘绕。银龙缠绕枪管，超长弹链持续压制。' },
    { id: 'hero_thomsoninferno', name: '汤姆逊-烈龙', cat: 'smg', dmg: 30, rpm: 900, mag: 60, reload: 1.3, spread: 0.016, range: 26, move: 0.97, skills: ['movespeed', 'vamp'], sig: 'inferno', flagship: true, desc: '烈龙呼啸。弹鼓喷吐烈焰，疾步嗜血近战之王。' },
    { id: 'hero_aa12thunder', name: 'AA12-雷霆', cat: 'shotgun', dmg: 18, rpm: 95, mag: 12, reload: 1.8, spread: 0.095, range: 16, pellets: 12, move: 0.9, skills: ['ricochet', 'crit'], sig: 'thunder12', flagship: true, desc: '雷霆霰弹。蓝电缠绕弹鼓，全自动弹幕倾泻。' },
    { id: 'hero_deagleshura', name: '沙鹰-修罗', cat: 'pistol', dmg: 46, rpm: 440, mag: 9, reload: 1.0, spread: 0.014, range: 26, move: 1.03, skills: ['fastdraw', 'crit'], sig: 'shura', flagship: true, desc: '修罗之刃。黑红冥火与刺刀加身，副武器中的死神。' },
    { id: 'hero_deagletianshen', name: '沙鹰-天神', cat: 'pistol', dmg: 42, rpm: 480, mag: 12, reload: 1.0, spread: 0.014, range: 26, move: 1.03, skills: ['fastdraw', 'steady'], sig: 'tianshen', flagship: true, desc: '天神下凡。白金羽翼与圣光纹路，快拔稳射。' },
    { id: 'hero_qingtian', name: '擎天', cat: 'melee', dmg: 118, rpm: 140, mag: 0, reload: 0, spread: 0, range: 2.7, move: 1.06, skills: ['movespeed', 'crit'], sig: 'qingtian', flagship: true, desc: '擎天铁锹。开天巨铲横扫千军，范围极大。' },
    { id: 'hero_longxiao', name: '龙啸', cat: 'melee', dmg: 112, rpm: 160, mag: 0, reload: 0, spread: 0, range: 2.5, move: 1.06, skills: ['movespeed', 'lifesteal'], sig: 'longxiao', flagship: true, desc: '龙啸战斧。赤金龙首战斧劈山断岳，嗜血回生。' },
    { id: 'hero_butterfly', name: '炽芒蝶刃', cat: 'melee', dmg: 90, rpm: 220, mag: 0, reload: 0, spread: 0, range: 2.0, move: 1.09, skills: ['movespeed', 'fastdraw'], sig: 'butterfly', flagship: true, desc: '蝶刃双舞。流光双刃疾如蝶翼，攻速冠绝近战。' },
    { id: 'hero_usppluto', name: 'USP-冥王', cat: 'pistol', dmg: 42, rpm: 480, mag: 12, reload: 0.95, spread: 0.013, range: 26, move: 1.05, skills: ['fastdraw', 'headshot'], sig: 'pluto', flagship: true, desc: '冥王降临。银蓝翼纹套筒与紫红握把，快拔爆头，副武器中的暗夜君王。' },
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

  /* ---------- 地图（CF 风格大地图：多街区 + 楼群 + 地下通道 + 掩体） ---------- */
  const MAPS = {
    dust: { name: '沙漠小镇', size: 40, seed: 101, style: 'dust' },
    factory: { name: '废弃工厂', size: 42, seed: 202, style: 'factory' },
    lab: { name: '生化基地', size: 40, seed: 303, style: 'lab' },
    ship: { name: '钢铁货轮', size: 42, seed: 404, style: 'ship' },
    festival: { name: '新春广场', size: 40, seed: 505, style: 'festival' },
  };

  /* 程序化生成地图：CF 风格的「多街区 + 双车道主路 + 高楼 + 地下通道 + 大量掩体」布局
   *  - 3 纵 3 横双格主路（4m 宽）把地图切成 4x4 街区，全图四通八达
   *  - 街区内布置 2~5 格多栋建筑（tile 1 普通楼 / tile 5 高层楼），楼间留 1 格巷道
   *  - 隧道（tile 4）穿过街区、两端接主路：可通行的带顶棚暗道（渲染为地下通道/狗洞）
   *  - 木箱(2)/集装箱(3) 沿墙与巷道大量堆放，作为对枪掩体
   *  - 双方基地分置左下/右上，直线距离约 80~90m，开局不会互相看见
   *  - 元数据挂在数组属性 map.meta 上（道路/隧道/包点/出生区/统计），逻辑与渲染共用
   */
  function buildMap(seed, size, mapId) {
    mapId = mapId || 'dust';
    const N = size, mid = N >> 1;
    const rnd = NS.mulberry32((seed || 101) ^ NS.hash32(mapId + '_v3'));
    const g = [];
    for (let y = 0; y < N; y++) { g[y] = []; for (let x = 0; x < N; x++) g[y][x] = 0; }
    for (let x = 0; x < N; x++) { g[0][x] = 1; g[N - 1][x] = 1; }
    for (let y = 0; y < N; y++) { g[y][0] = 1; g[y][N - 1] = 1; }

    const STYLE = {
      dust:     { tall: 0.12, crate: 0.22, container: 0.55 },
      factory:  { tall: 0.18, crate: 0.26, container: 0.85 },
      lab:      { tall: 0.24, crate: 0.16, container: 0.45 },
      ship:     { tall: 0.14, crate: 0.22, container: 0.95 },
      festival: { tall: 0.14, crate: 0.26, container: 0.55 },
    }[mapId] || { tall: 0.14, crate: 0.2, container: 0.6 };

    // 3 纵 3 横双格宽道路
    const lines = [Math.floor(N * 0.26), mid - 1, Math.floor(N * 0.74) - 1].map(v => Math.max(2, Math.min(N - 4, v)));
    const roadX = new Set(), roadY = new Set();
    for (const v of lines) { roadX.add(v); roadX.add(v + 1); roadY.add(v); roadY.add(v + 1); }
    const isRoad = (x, y) => roadX.has(x) || roadY.has(y);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) if (isRoad(x, y)) g[y][x] = 0;

    // 区间切分：道路之间形成 4x4 街区
    const cuts = [];
    let prev = 1;
    for (const v of lines) { if (v - 1 >= prev) cuts.push([prev, v - 1]); prev = v + 2; }
    cuts.push([prev, N - 2]);

    // 出生基地（左下 / 右上）与包点（左中 / 右中，按地图类型上下错开）
    const spawnA = { x0: 2, x1: Math.max(4, lines[0] - 3), y0: N - 6, y1: N - 2 };
    const spawnB = { x0: Math.min(N - 5, lines[2] + 4), x1: N - 3, y0: 2, y1: 6 };
    const flip = (mapId === 'factory' || mapId === 'ship');
    const sites = {
      a: { x: Math.max(3, Math.min(N - 4, lines[0] + 3)), y: Math.max(3, Math.min(N - 4, mid + (flip ? 3 : -3))) },
      b: { x: Math.max(3, Math.min(N - 4, lines[2] - 2)), y: Math.max(3, Math.min(N - 4, mid + (flip ? -3 : 3))) },
    };
    for (const k of ['a', 'b']) {
      const s = sites[k];
      for (let t = 0; t < 6 && isRoad(s.x, s.y); t++) s.x += (k === 'a' ? 1 : -1);
      for (let t = 0; t < 6 && isRoad(s.x, s.y); t++) s.y += (k === 'a' ? 1 : -1);
    }
    const inSpawn = (x, y, pad) => {
      pad = pad || 0;
      for (const z of [spawnA, spawnB]) if (x >= z.x0 - pad && x <= z.x1 + pad && y >= z.y0 - pad && y <= z.y1 + pad) return true;
      return false;
    };
    const nearSite = (x, y, r) => Math.hypot(x - sites.a.x, y - sites.a.y) <= r || Math.hypot(x - sites.b.x, y - sites.b.y) <= r;
    // 包点广场清空（半径 2.6）
    for (const k of ['a', 'b']) {
      const s = sites[k];
      for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 2; x <= s.x + 2; x++) {
        if (x > 1 && y > 1 && x < N - 2 && y < N - 2 && Math.hypot(x - s.x, y - s.y) <= 2.6 && !isRoad(x, y)) g[y][x] = 0;
      }
    }

    // 街区列表
    const blocks = [];
    for (let j = 0; j < cuts.length; j++) for (let i = 0; i < cuts.length; i++) {
      blocks.push({ x0: cuts[i][0], x1: cuts[i][1], y0: cuts[j][0], y1: cuts[j][1], i: i, j: j });
    }
    const blockReserved = (b) => {
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
        if (inSpawn(x, y, 1) || nearSite(x, y, 3.2)) return true;
      }
      return false;
    };

    // 隧道：穿过街区内部、两端直接接主路（内部格 tile 4，可通行）
    const tunnels = [];
    const carveTunnel = (vertical, filter) => {
      // 隧道街区必须在内部，不能贴着地图边界（否则一端成死胡同）
      const cand = blocks.filter(b => !blockReserved(b) && filter(b) && b.x0 >= 2 && b.y0 >= 2 && b.x1 <= N - 3 && b.y1 <= N - 3).filter(b => vertical
        ? (b.y1 - b.y0) >= 5 && (b.x1 - b.x0) >= 4
        : (b.x1 - b.x0) >= 5 && (b.y1 - b.y0) >= 4);
      if (!cand.length) return null;
      const b = cand[Math.floor(rnd() * cand.length)];
      if (vertical) {
        const tx = Math.max(b.x0 + 2, Math.min(b.x1 - 2, Math.floor((b.x0 + b.x1) / 2)));
        for (let y = b.y0; y <= b.y1; y++) if (g[y][tx] === 0) g[y][tx] = 4;
        return { x: tx, y0: b.y0, y1: b.y1, vertical: true };
      }
      const ty = Math.max(b.y0 + 2, Math.min(b.y1 - 2, Math.floor((b.y0 + b.y1) / 2)));
      for (let x = b.x0; x <= b.x1; x++) if (g[ty][x] === 0) g[ty][x] = 4;
      return { y: ty, x0: b.x0, x1: b.x1, vertical: false };
    };
    const tV = carveTunnel(true, b => b.j <= 1);
    if (tV) tunnels.push(tV);
    const tH = carveTunnel(false, b => b.i >= 2);
    if (tH) tunnels.push(tH);
    // 另一条互补方向（部分地图有第二条横向/纵向暗道，增加绕后路线）
    if (mapId === 'factory' || mapId === 'lab') {
      const tV2 = carveTunnel(true, b => b.j >= 2);
      if (tV2) tunnels.push(tV2);
    }
    const inTunnel = (x, y) => g[y] && g[y][x] === 4;
    const nearTunnel = (x, y) => {
      for (const t of tunnels) {
        if (t.vertical) { if (Math.abs(x - t.x) <= 2 && y >= t.y0 - 2 && y <= t.y1 + 2) return true; }
        else { if (Math.abs(y - t.y) <= 2 && x >= t.x0 - 2 && x <= t.x1 + 2) return true; }
      }
      return false;
    };

    // 建筑占用网格（含 1 格间距）
    const occ = [];
    for (let y = 0; y < N; y++) occ[y] = new Array(N).fill(0);
    const reservedCell = (x, y) => isRoad(x, y) || inSpawn(x, y, 0) || inTunnel(x, y) || nearTunnel(x, y) || nearSite(x, y, 3.2);
    const canPlaceBuilding = (x, y, w, h) => {
      if (x < 2 || y < 2 || x + w > N - 2 || y + h > N - 2) return false;
      for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= N || yy >= N) return false;
        if (occ[yy][xx]) return false;
        if (xx >= x && xx < x + w && yy >= y && yy < y + h && reservedCell(xx, yy)) return false;
      }
      return true;
    };

    let buildingCount = 0, tallCount = 0, crateCells = 0, contCells = 0;
    for (const b of blocks) {
      const ix0 = b.x0 + 1, ix1 = b.x1 - 1, iy0 = b.y0 + 1, iy1 = b.y1 - 1;
      const iw = ix1 - ix0 + 1, ih = iy1 - iy0 + 1;
      if (iw < 2 || ih < 2) continue;
      let placedHere = 0;
      for (let k = 0; k < 30; k++) {
        const maxW = Math.min(6, iw), maxH = Math.min(6, ih);
        const bw = 2 + Math.floor(rnd() * Math.max(1, maxW - 1));
        const bh = 2 + Math.floor(rnd() * Math.max(1, maxH - 1));
        if (bw > iw || bh > ih) continue;
        const ox = ix0 + Math.floor(rnd() * (iw - bw + 1));
        const oy = iy0 + Math.floor(rnd() * (ih - bh + 1));
        if (!canPlaceBuilding(ox, oy, bw, bh)) continue;
        const tall = rnd() < STYLE.tall || (placedHere === 0 && rnd() < STYLE.tall * 2.4);
        let wrote = 0;
        for (let yy = oy; yy < oy + bh; yy++) for (let xx = ox; xx < ox + bw; xx++) {
          g[yy][xx] = tall ? 5 : 1; wrote++;
        }
        for (let yy = oy - 1; yy <= oy + bh; yy++) for (let xx = ox - 1; xx <= ox + bw; xx++) {
          if (yy >= 0 && yy < N && xx >= 0 && xx < N) occ[yy][xx] = 1;
        }
        if (wrote) { buildingCount++; placedHere++; if (tall) tallCount++; }
      }
    }

    // 隧道两侧补墙：保证暗道被建筑夹住、不露天
    for (const t of tunnels) {
      if (t.vertical) {
        for (let y = t.y0; y <= t.y1; y++) for (const dx of [-1, 1]) {
          const nx = t.x + dx;
          if (nx > 1 && nx < N - 2 && g[y][nx] === 0 && !isRoad(nx, y) && !inSpawn(nx, y, 0) && !nearSite(nx, y, 3)) g[y][nx] = 1;
        }
      } else {
        for (let x = t.x0; x <= t.x1; x++) for (const dy of [-1, 1]) {
          const ny = t.y + dy;
          if (ny > 1 && ny < N - 2 && g[ny][x] === 0 && !isRoad(x, ny) && !inSpawn(x, ny, 0) && !nearSite(x, ny, 3)) g[ny][x] = 1;
        }
      }
    }

    // 掩体：木箱(2) / 集装箱(3) —— 贴着建筑与街区边缘堆放，不堵主路、不进出生区与隧道口
    const coverOK = (x, y) => {
      if (x < 2 || y < 2 || x >= N - 2 || y >= N - 2) return false;
      if (g[y][x] !== 0) return false;
      if (isRoad(x, y)) return false;
      if (inSpawn(x, y, 1) || nearSite(x, y, 2.6) || nearTunnel(x, y)) return false;
      return true;
    };
    const adjBuilding = (x, y) => {
      const isB = (v) => v >= 1 && v !== 4;
      return (x > 0 && isB(g[y][x - 1])) || (x < N - 1 && isB(g[y][x + 1])) || (y > 0 && isB(g[y - 1][x])) || (y < N - 1 && isB(g[y + 1][x]));
    };
    for (const b of blocks) {
      // 集装箱：沿街区边缘横/竖放 2~3 格
      if (rnd() < STYLE.container) {
        const horiz = rnd() < 0.5, len = 2 + (rnd() < 0.45 ? 1 : 0);
        for (let tries = 0; tries < 10; tries++) {
          const x = b.x0 + Math.floor(rnd() * (b.x1 - b.x0 + 1));
          const y = b.y0 + Math.floor(rnd() * (b.y1 - b.y0 + 1));
          let ok = true, touch = false;
          for (let i = 0; i < len; i++) {
            const cx = x + (horiz ? i : 0), cy = y + (horiz ? 0 : i);
            if (!coverOK(cx, cy)) { ok = false; break; }
            if (adjBuilding(cx, cy)) touch = true;
          }
          if (!ok || !touch) continue;
          for (let i = 0; i < len; i++) g[y + (horiz ? 0 : i)][x + (horiz ? i : 0)] = 3;
          contCells += len;
          break;
        }
      }
      // 木箱：沿巷道散放单箱 / 双联箱
      const tries = Math.ceil((b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1) * STYLE.crate);
      for (let k = 0; k < tries; k++) {
        const x = b.x0 + Math.floor(rnd() * (b.x1 - b.x0 + 1));
        const y = b.y0 + Math.floor(rnd() * (b.y1 - b.y0 + 1));
        if (!coverOK(x, y) || !adjBuilding(x, y)) continue;
        g[y][x] = 2; crateCells++;
        if (rnd() < 0.45) {
          const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
          const d = dirs[Math.floor(rnd() * 4)];
          const nx = x + d[0], ny = y + d[1];
          if (coverOK(nx, ny) && adjBuilding(nx, ny) && (Math.abs(nx - x) + Math.abs(ny - y)) === 1) { g[ny][nx] = 2; crateCells++; }
        }
      }
    }
    // 包点广场边沿补木箱作对枪掩体（离包点中心 2 格）
    for (const k of ['a', 'b']) {
      const s = sites[k];
      for (const d of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const cx = s.x + d[0], cy = s.y + d[1];
        if (cx > 2 && cy > 2 && cx < N - 3 && cy < N - 3 && g[cy][cx] === 0 && !isRoad(cx, cy)) { g[cy][cx] = 2; crateCells++; }
      }
    }

    // 出生基地：清空，并在基地角落放两只木箱作掩体（距出生中心 > 2 格）
    for (const z of [spawnA, spawnB]) {
      for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) g[y][x] = 0;
    }
    const addCrate = (x, y) => { if (x > 1 && y > 1 && x < N - 2 && y < N - 2 && g[y][x] === 0) { g[y][x] = 2; crateCells++; } };
    addCrate(spawnA.x0, spawnA.y0);
    addCrate(spawnA.x1, spawnA.y0);
    addCrate(spawnB.x0, spawnB.y1);
    addCrate(spawnB.x1, spawnB.y1);
    // 地图中心保持空旷（兼容旧测试/出生选点）
    for (let y = mid - 2; y <= mid + 2; y++) for (let x = mid - 2; x <= mid + 2; x++) {
      if (x > 0 && y > 0 && x < N - 1 && y < N - 1 && !inTunnel(x, y)) g[y][x] = 0;
    }

    g.meta = {
      style: mapId, size: N, mid: mid,
      roads: { x: Array.from(roadX).sort((a, b) => a - b), y: Array.from(roadY).sort((a, b) => a - b), lines: lines },
      tunnels: tunnels.map(t => t.vertical ? { x: t.x, y0: t.y0, y1: t.y1, vertical: true } : { y: t.y, x0: t.x0, x1: t.x1, vertical: false }),
      sites: { a: { x: sites.a.x, y: sites.a.y }, b: { x: sites.b.x, y: sites.b.y } },
      spawns: {
        a: { x0: spawnA.x0, y0: spawnA.y0, x1: spawnA.x1, y1: spawnA.y1 },
        b: { x0: spawnB.x0, y0: spawnB.y0, x1: spawnB.x1, y1: spawnB.y1 },
      },
      stats: { buildings: buildingCount, tall: tallCount, crates: crateCells, containers: contCells, tunnels: tunnels.length },
    };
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
    knife: { id: 'knife', name: '刀战', desc: '全程只能用刀：左键轻击、右键重击，先到目标击杀获胜。', icon: '†', team: false, goal: 'kill', goalVal: 15, meleeOnly: true },
    zombie: { id: 'zombie', name: '生化模式', desc: '多人终结者：多人类对抗多幽灵，幽灵方有终结者，人类可变幽灵猎手、终极猎手。', icon: '☠', team: true, goal: 'survive', goalVal: 180, zombie: true },
    potential: { id: 'potential', name: '生化潜能', desc: '沿用多人终结者规则，每 30 秒二选一潜能，每回合最多 4 次，第 4 次靠战斗经验解锁。', icon: '✦', team: true, goal: 'survive', goalVal: 180, zombie: true, potential: true },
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
    // 新地图：包点在生成阶段已确定（左/右街区广场），与渲染贴花一致
    if (map && map.meta && map.meta.sites) return { a: map.meta.sites.a, b: map.meta.sites.b };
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
    // tile 4 为地下通道地面：不算实心
    const solid = (x, y) => {
      if (x < 0 || y < 0 || x >= size || y >= size) return true;
      const v = map[y][x];
      return v !== 0 && v !== 4;
    };
    const isTunnelCell = (x, y) => x >= 0 && y >= 0 && x < size && y < size && map[y][x] === 4;
    const meta = map.meta;
    const isSpawn = (x, y) => {
      if (meta && meta.spawns) {
        const zs = [meta.spawns.a, meta.spawns.b];
        for (const z of zs) if (x >= z.x0 - 1 && x <= z.x1 + 1 && y >= z.y0 - 1 && y <= z.y1 + 1) return true;
        return false;
      }
      const cs = [[1, 1], [size - 2, size - 2], [1, size - 2], [size - 2, 1]];
      for (const [cx, cy] of cs) if (Math.abs(x - cx) <= 2 && Math.abs(y - cy) <= 2) return true;
      return false;
    };
    const isSite = (x, y) => {
      if (!meta || !meta.sites) return false;
      return Math.hypot(x - meta.sites.a.x, y - meta.sites.a.y) < 2.8 || Math.hypot(x - meta.sites.b.x, y - meta.sites.b.y) < 2.8;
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
        if (solid(x, y) || isTunnelCell(x, y)) continue;
        if (isCenter(x, y) || isSpawn(x, y) || isSite(x, y)) continue;
        // 找一个实心邻居
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => solid(x + dx, y + dy));
        if (!nb.length) continue;
        if (rnd() > 0.44) continue;
        if (out.length >= 46) break;
        const kind = pickKind();
        const lane = (x % 6 === 0 || y % 6 === 0) || (meta && meta.roads && (meta.roads.x.indexOf(x) >= 0 || meta.roads.y.indexOf(y) >= 0));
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

    // 2) 军车：停在主路靠边一侧（只占一条车道，另一条仍可通行）
    {
      const rlines = meta && meta.roads ? meta.roads.lines : null;
      for (let tries = 0; tries < 30; tries++) {
        const horiz = rnd() < 0.5;
        let gx, gy, cx, cy;
        if (rlines) {
          const line = rlines[Math.floor(rnd() * rlines.length)];
          const along = 6 + Math.floor(rnd() * (size - 13));
          if (horiz) { gx = along; gy = line; cx = along + 1.0; cy = line + (rnd() < 0.5 ? 0.35 : 1.65); }
          else { gx = line; gy = along; cx = line + (rnd() < 0.5 ? 0.35 : 1.65); cy = along + 1.0; }
        } else {
          gy = Math.round((4 + rnd() * (size - 8)) / 6) * 6;
          gx = 4 + Math.floor(rnd() * (size - 10));
          cx = horiz ? gx + 1.5 : gx + 0.5; cy = horiz ? gy + 0.5 : gy + 1.5;
        }
        if (Math.abs(cx - mid) < 4 && Math.abs(cy - mid) < 4) continue;
        if (isSpawn(Math.floor(cx), Math.floor(cy))) continue;
        // 车身沿道路方向占 3 格：要求该方向 3 格均为空地且不是隧道
        let ok = true;
        for (let k = -1; k <= 1; k++) {
          const fx = gx + (horiz ? k : 0), fy = gy + (horiz ? 0 : k);
          if (fx < 2 || fy < 2 || fx >= size - 2 || fy >= size - 2 || solid(fx, fy) || isTunnelCell(fx, fy)) { ok = false; break; }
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
          if (solid(gx | 0, gy | 0) || isTunnelCell(gx | 0, gy | 0)) continue;
          if (isSpawn(gx | 0, gy | 0) || isSite(gx | 0, gy | 0)) continue;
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
        if (solid(x, y) || isTunnelCell(x, y) || isCenter(x, y) || isSpawn(x, y) || isSite(x, y)) continue;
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


  /* ---------- 英雄级角色（CF 端游命运级 / 英雄级角色） ---------- */
  const CHARACTERS = [
    { id: 'judgement', name: '审判者', en: 'JUDGEMENT', rarity: '命运级', color: '#7fd0ff', accent: '#ffe08a', desc: '首款英雄级角色，审判人间罪恶。应急踢腿、暗影利刃与灵魂武者三绝加身。', traits: ['应急攻击', '暗影利刃', '灵魂武者'], bonus: { armor: 0, speed: 0.02 } },
    { id: 'zero', name: '零', en: 'ZERO', rarity: '命运级', color: '#ffe08a', accent: '#ff9a4a', desc: '沉睡于意识深处的战斗本能，爆破模式女王。防摔、免疫己方手雷。', traits: ['防摔', '免疫己方手雷', '暗影利刃'], bonus: { armor: 10, speed: 0.01 } },
    { id: 'kui', name: '葵', en: 'KUI', rarity: '命运级', color: '#c87bff', accent: '#7fd0ff', desc: '神秘口罩下的生化克星，变身鬼才与表情大师，灵魂武者形态亮白夺目。', traits: ['变身鬼才', '表情大师', '灵魂武者'], bonus: { armor: 0, speed: 0.03 } },
    { id: 'sakura', name: '樱', en: 'SAKURA', rarity: '命运级', color: '#ff8fb0', accent: '#fff1c8', desc: '医疗兵樱，挑战模式的守护天使，精神强化缩短闪光并锁住子弹。', traits: ['应急攻击', '精神强化', '挑战强化'], bonus: { armor: 0, speed: 0.02 } },
    { id: 'hitomi', name: '瞳', en: 'HITOMI', rarity: '命运级', color: '#5fd8ff', accent: '#ffd15a', desc: '双形态角色，保卫者为女、潜伏者为男。专为挑战模式而生。', traits: ['双形态', '挑战强化', '暗影利刃'], bonus: { armor: 5, speed: 0.02 } },
    { id: 'butterfly', name: '蝴蝶', en: 'BUTTERFLY', rarity: '英雄级', color: '#ffd15a', accent: '#7fd0ff', desc: '东方文化雕琢的全能英雄，闪现突进、防闪防摔、免疫手雷。', traits: ['闪现', '防闪防摔', '免疫己方手雷'], bonus: { armor: 10, speed: 0.04 } },
    { id: 'angel', name: '天使', en: 'ANGEL', rarity: '英雄级', color: '#bfe8ff', accent: '#ffe08a', desc: '大天使之力加身的守护者，圣光庇佑队友。', traits: ['灵魂武者', '防摔', '圣光庇佑'], bonus: { armor: 10, speed: 0.02 } },
    { id: 'avenger', name: '复仇者', en: 'AVENGER', rarity: '英雄级', color: '#ff6a5a', accent: '#ffb84d', desc: '生化战场上的复仇烈焰，强大的猎杀本能。', traits: ['生化强化', '攻击强化', '暗影利刃'], bonus: { armor: 5, speed: 0.03 } },
    { id: 'fallen', name: '堕天使', en: 'FALLEN', rarity: '英雄级', color: '#b06bff', accent: '#ff6a9a', desc: '堕入暗影的天使，迅捷的暗夜猎手。', traits: ['暗影利刃', '移速强化', '防摔'], bonus: { armor: 0, speed: 0.04 } },
    { id: 'phantom', name: '幻影', en: 'PHANTOM', rarity: '英雄级', color: '#9ab6ff', accent: '#5fd8ff', desc: '来无影去无踪的幽灵战士，潜行与突袭的化身。', traits: ['幽灵潜行', '暗影利刃', '移速强化'], bonus: { armor: 0, speed: 0.04 } },
    { id: 'thunder', name: '雷霆', en: 'THUNDER', rarity: '英雄级', color: '#5fc8ff', accent: '#ffe08a', desc: '雷霆部队特别小组，专精生化怪物，暴走时间延长。', traits: ['暴走延长', '防摔', '攻击强化'], bonus: { armor: 10, speed: 0.02 } },
    { id: 'whiteshark', name: '白鲨', en: 'WHITE SHARK', rarity: '英雄级', color: '#8fe0ff', accent: '#ffffff', desc: '海域最强特勤，水下作战与高速突进。', traits: ['水下作战', '移速强化', '防摔'], bonus: { armor: 0, speed: 0.05 } },
    { id: 'mandala', name: '曼陀罗', en: 'MANDALA', rarity: '英雄级', color: '#ff9a6a', accent: '#ffd15a', desc: '队伍的核心领袖，领袖光环增益全队。', traits: ['领袖光环', '护甲强化', '幸运加成'], bonus: { armor: 15, speed: 0.01 } },
    { id: 'pandora', name: '潘多拉', en: 'PANDORA', rarity: '英雄级', color: '#ff7ad8', accent: '#7fd0ff', desc: '魔盒中苏醒的战士，潜能爆发越战越强。', traits: ['潜能爆发', '挑战强化', '暗影利刃'], bonus: { armor: 5, speed: 0.03 } },
    { id: 'lan', name: '兰', en: 'LAN', rarity: '英雄级', color: '#ffb0d0', accent: '#ffe08a', desc: '东方武者，身法飘逸，刀法如风。', traits: ['东方武者', '闪避强化', '移速强化'], bonus: { armor: 0, speed: 0.04 } },
    { id: 'longer', name: '龙儿', en: 'LONGER', rarity: '英雄级', color: '#ff9a4a', accent: '#ffe08a', desc: '龙族血脉的继承者，爆发力惊人。', traits: ['龙血觉醒', '暴击强化', '防摔'], bonus: { armor: 5, speed: 0.03 } },
    { id: 'kong', name: '空', en: 'KONG', rarity: '英雄级', color: '#8cf0ff', accent: '#ffd15a', desc: '甜美声线的天才少女，挑战模式的全能助手。', traits: ['挑战强化', '精神强化', '暗影利刃'], bonus: { armor: 0, speed: 0.02 } },
    { id: 'ironrider', name: '铁骑', en: 'IRON RIDER', rarity: '英雄级', color: '#a9b8cc', accent: '#ffd15a', desc: '高军衔专属重装铁骑，钢铁洪流不可阻挡。', traits: ['重甲强化', '防摔', '领袖光环'], bonus: { armor: 20, speed: 0.0 } },
    { id: 'jinge', name: '金戈', en: 'JIN GE', rarity: '英雄级', color: '#ffd15a', accent: '#ff7a3a', desc: '金戈铁马，气吞万里如虎，冲锋陷阵的猛将。', traits: ['重甲强化', '突进强化', '暴击强化'], bonus: { armor: 10, speed: 0.02 } },
    { id: 'queen', name: '女皇', en: 'QUEEN', rarity: '英雄级', color: '#ff6ab0', accent: '#ffd15a', desc: '加冕战场的女皇，华丽而危险的统治者。', traits: ['皇家威仪', '攻击强化', '移速强化'], bonus: { armor: 5, speed: 0.03 } },
  ];
  const charMap = {};
  CHARACTERS.forEach(c => { charMap[c.id] = c; });

  /* ---------- 服饰装饰（头饰 / 面饰 / 背饰 / 戒指 / 手环 / 挂饰 / 喷漆 / 名片 / 击杀图标 / 聊天气泡 / 头像框） ---------- */
  const DECO_CATS = [
    { id: 'head', name: '头饰', icon: '♛' },
    { id: 'face', name: '面饰', icon: '☼' },
    { id: 'back', name: '背饰', icon: '✦' },
    { id: 'ring', name: '戒指', icon: '◎' },
    { id: 'bracelet', name: '手环', icon: '◉' },
    { id: 'charm', name: '挂饰', icon: '❖' },
    { id: 'spray', name: '喷漆', icon: '✎' },
    { id: 'card', name: '名片', icon: '▤' },
    { id: 'killicon', name: '击杀图标', icon: '✹' },
    { id: 'bubble', name: '聊天气泡', icon: '◗' },
    { id: 'frame', name: '头像框', icon: '⬡' },
  ];
  const DECOS = [
    { id: 'head_bunny', name: '兔耳发箍', cat: 'head', rarity: 2, color: '#ff9ecb', desc: '粉白兔耳，软萌与战力并存。' },
    { id: 'head_cap', name: '特战军帽', cat: 'head', rarity: 1, color: '#6a8a5a', desc: '佣兵制式军帽，低调干练。' },
    { id: 'head_santa', name: '圣诞红帽', cat: 'head', rarity: 2, color: '#ff5a5a', desc: '节日限定，白色绒边暖意十足。' },
    { id: 'head_cowboy', name: '西部牛仔帽', cat: 'head', rarity: 2, color: '#c89a5a', desc: '荒野镖客的经典标志。' },
    { id: 'head_crown', name: '黄金王冠', cat: 'head', rarity: 4, color: '#ffd15a', desc: '尊贵王冠，璀璨夺目。' },
    { id: 'face_shades', name: '黑超墨镜', cat: 'face', rarity: 2, color: '#4a5a7a', desc: '冷峻墨镜，气场全开。' },
    { id: 'face_mask', name: '战术口罩', cat: 'face', rarity: 1, color: '#8a9ab0', desc: '防尘战术口罩，神秘感十足。' },
    { id: 'face_skull', name: '骷髅面巾', cat: 'face', rarity: 3, color: '#e8e8e8', desc: '骷髅图案面巾，凶狠凌厉。' },
    { id: 'face_gasmask', name: '防毒面具', cat: 'face', rarity: 3, color: '#7a8a4a', desc: '生化战场必备，双眼泛着幽光。' },
    { id: 'face_eyepatch', name: '独眼眼罩', cat: 'face', rarity: 2, color: '#2a2a2a', desc: '独眼佣兵的沧桑勋章。' },
    { id: 'back_angel', name: '天使之翼', cat: 'back', rarity: 4, color: '#fff1c8', desc: '圣白羽翼展开，圣洁光辉。' },
    { id: 'back_devil', name: '恶魔之翼', cat: 'back', rarity: 4, color: '#b03aff', desc: '暗紫蝠翼，邪魅狂狷。' },
    { id: 'back_flame', name: '烈焰之翼', cat: 'back', rarity: 3, color: '#ff6a2a', desc: '火焰凝成的双翼，热浪逼人。' },
    { id: 'back_thunder', name: '雷霆之翼', cat: 'back', rarity: 3, color: '#5fc8ff', desc: '电光炸裂，雷翼轰鸣。' },
    { id: 'back_mech', name: '机械飞翼', cat: 'back', rarity: 3, color: '#8fb4ff', desc: '钢铁推进翼，科技感十足。' },
    { id: 'ring_dragon', name: '魔龙戒指', cat: 'ring', rarity: 3, color: '#ff4a4a', desc: '魔龙之眼镶嵌，灼热红光。' },
    { id: 'ring_holy', name: '圣龙戒指', cat: 'ring', rarity: 3, color: '#ffd15a', desc: '圣龙鳞片铸就，金辉流转。' },
    { id: 'ring_snake', name: '银蛇戒指', cat: 'ring', rarity: 2, color: '#c8d6e6', desc: '银蛇盘绕指节，冷冽寒光。' },
    { id: 'ring_blood', name: '血阳戒指', cat: 'ring', rarity: 2, color: '#ff7a3a', desc: '血阳宝石，赤焰内蕴。' },
    { id: 'ring_angel', name: '天使之翼戒', cat: 'ring', rarity: 4, color: '#9fe8ff', desc: '羽翼环抱的圣戒，治愈光辉。' },
    { id: 'br_thunder', name: '雷霆手环', cat: 'bracelet', rarity: 3, color: '#5fc8ff', desc: '电弧跳跃的战术手环。' },
    { id: 'br_gold', name: '黄金手环', cat: 'bracelet', rarity: 2, color: '#ffd15a', desc: '纯金打造，低调奢华。' },
    { id: 'br_gale', name: '疾风手环', cat: 'bracelet', rarity: 2, color: '#6be07a', desc: '轻如疾风，灵动飘逸。' },
    { id: 'charm_cat', name: '幸运猫挂饰', cat: 'charm', rarity: 2, color: '#ffd15a', desc: '招财幸运猫，枪边的吉祥物。' },
    { id: 'charm_dino', name: '小恐龙玩偶', cat: 'charm', rarity: 2, color: '#6be07a', desc: '晃来晃去的小恐龙，火力全开。' },
    { id: 'charm_dragon', name: '龙头挂饰', cat: 'charm', rarity: 4, color: '#ffb84d', desc: '金龙首级挂饰，霸气外露。' },
    { id: 'charm_heart', name: '爱心挂饰', cat: 'charm', rarity: 1, color: '#ff6a9a', desc: '粉红爱心，甜酷反差。' },
    { id: 'spray_victory', name: '胜利喷漆', cat: 'spray', rarity: 2, color: '#ffd15a', desc: '大大的 V 字胜利手势。' },
    { id: 'spray_cf', name: 'CF 喷漆', cat: 'spray', rarity: 1, color: '#ff7a3a', desc: '经典穿越火线徽标喷漆。' },
    { id: 'spray_flame', name: '烈焰喷漆', cat: 'spray', rarity: 3, color: '#ff6a2a', desc: '熊熊烈焰图案，燃爆战场。' },
    { id: 'spray_shark', name: '鲨鱼喷漆', cat: 'spray', rarity: 3, color: '#5fc8ff', desc: '血盆大口的鲨鱼，嘲讽拉满。' },
    { id: 'card_gold', name: '黑金名片', cat: 'card', rarity: 3, color: '#ffd15a', desc: '黑金配色，沉稳尊贵。' },
    { id: 'card_flame', name: '烈焰名片', cat: 'card', rarity: 2, color: '#ff6a2a', desc: '跃动火焰背景，热血沸腾。' },
    { id: 'card_thunder', name: '雷霆名片', cat: 'card', rarity: 2, color: '#5fc8ff', desc: '雷云密布，电光四射。' },
    { id: 'kill_gold', name: '黄金爆头', cat: 'killicon', rarity: 3, color: '#ffd15a', desc: '金色爆头图标，一击封喉。' },
    { id: 'kill_flame', name: '烈焰击杀', cat: 'killicon', rarity: 2, color: '#ff6a2a', desc: '火焰包裹的击杀标识。' },
    { id: 'kill_thunder', name: '雷霆击杀', cat: 'killicon', rarity: 2, color: '#5fc8ff', desc: '闪电撕裂的击杀标识。' },
    { id: 'bubble_gold', name: '鎏金气泡', cat: 'bubble', rarity: 3, color: '#ffd15a', desc: '鎏金边框聊天气泡。' },
    { id: 'bubble_flame', name: '烈焰气泡', cat: 'bubble', rarity: 2, color: '#ff6a2a', desc: '火焰尾迹气泡。' },
    { id: 'frame_gold', name: '黄金头像框', cat: 'frame', rarity: 3, color: '#ffd15a', desc: '鎏金浮雕头像框。' },
    { id: 'frame_thunder', name: '雷霆头像框', cat: 'frame', rarity: 2, color: '#5fc8ff', desc: '电光环绕头像框。' },
  ];
  const decoMap = {};
  DECOS.forEach(d => { decoMap[d.id] = d; });

  const wb = buildWeapons();
  // 生化模式专属近战：只放进武器字典供战斗/渲染使用，不进商店列表
  wb.map.hunter_blade = { id: 'hunter_blade', name: '幽灵猎手·双刃', cat: 'melee', rarity: 3, dmg: 140, rpm: 150, mag: 0, reload: 0, spread: 0, range: 2.1, pellets: 1, move: 1.08, auto: false, skills: [], isHero: true, hidden: true, desc: '对幽灵造成额外伤害，近身击杀可彻底消灭幽灵。' };
  wb.map.ultimate_blade = { id: 'ultimate_blade', name: '终极猎手·绯刃', cat: 'melee', rarity: 3, dmg: 300, rpm: 165, mag: 0, reload: 0, spread: 0, range: 2.4, pellets: 1, move: 1.12, auto: false, skills: [], isHero: true, hidden: true, desc: '轻击横扫、重击斩杀，按 G 释放四连斩。' };
  Object.assign(NS, {
    RARITY, SKILLS, CAT_BASE, CAT_ORDER,
    weaponList: wb.list, weapons: wb.map,
    MAPS, buildMap, genProps, bombSites, RANKS, MODES, MISSION_POOL, ACTIVITIES, GACHA, MILITARY_RANKS, xpForLevel,
    CHARACTERS, charMap, DECOS, DECO_CATS, decoMap,
  });
})();
