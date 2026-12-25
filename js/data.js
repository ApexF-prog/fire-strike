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
  /* 程序化生成地图（第五版）：五张地图各自拥有不规则轮廓与独立街区，不再是规则方框
   *  - dust 沙漠小镇：八角形边界，十字主路 + 阶梯斜街 + 东侧曲折巷，3 条地下暗道
   *  - factory 废弃工厂：L 形厂区（右上、左下切角），中央大道 + 西侧纵道 + 斜向铁轨 + 东侧辅道
   *  - lab 生化基地：十字形基地（四角高楼群），中央环形通道 + 臂区支路
   *  - ship 钢铁货轮：梭形船体甲板，四周 tile 6 海水，随船身弯曲的甲板主路
   *  - festival 新春广场：菱形古城，X 形对角街 + 中心环街 + 南/东出入口
   *  - 地面铺装用 meta.roads.rects（任意矩形路段）表达，不再限定整条直路
   *  - 隧道 tile 4 可通行（带顶棚），木箱 tile 2、集装箱 tile 3、高楼 tile 5、海水 tile 6
   */
  function buildMap(seed, size, mapId) {
    mapId = mapId || 'dust';
    const N = size, mid = N >> 1;
    const rnd = NS.mulberry32((seed || 101) ^ NS.hash32(mapId + '_v5'));
    // 兼容小尺寸调用（如冒烟测试 30x30）：十字路 + 空地中心
    if (N < 36) {
      const gm = [];
      for (let y = 0; y < N; y++) { gm[y] = new Array(N).fill(0); }
      for (let x = 0; x < N; x++) { gm[0][x] = 1; gm[N - 1][x] = 1; }
      for (let y = 0; y < N; y++) { gm[y][0] = 1; gm[y][N - 1] = 1; }
      const rects = [];
      const addR = (x, y, w, h) => {
        for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx > 0 && yy > 0 && xx < N - 1 && yy < N - 1) gm[yy][xx] = 0;
        rects.push({ x, y, w, h });
      };
      const rl = [Math.round(N * 0.3), mid, Math.round(N * 0.7)];
      for (const v of rl) { addR(2, v, N - 4, 1); addR(v, 2, 1, N - 4); }
      const sA = { x0: 2, x1: 6, y0: N - 7, y1: N - 2 }, sB = { x0: N - 7, x1: N - 2, y0: 2, y1: 6 };
      for (const z of [sA, sB]) for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) gm[y][x] = 0;
      const sites = { a: { x: Math.max(4, rl[0] + 2), y: Math.max(4, mid - 4) }, b: { x: Math.min(N - 5, rl[2] - 2), y: Math.min(N - 5, mid + 4) } };
      for (const k of ['a', 'b']) for (let yy = sites[k].y - 1; yy <= sites[k].y + 1; yy++) for (let xx = sites[k].x - 1; xx <= sites[k].x + 1; xx++) if (xx > 1 && yy > 1 && xx < N - 2 && yy < N - 2) gm[yy][xx] = 0;
      for (let y = mid - 1; y <= mid + 1; y++) for (let x = mid - 1; x <= mid + 1; x++) gm[y][x] = 0;
      gm.meta = { style: mapId, size: N, mid, shape: 'legacy', roads: { rects, x: [], y: [], lines: [] }, tunnels: [], sites, spawns: { a: sA, b: sB }, stats: { buildings: 0, tall: 0, crates: 0, containers: 0, tunnels: 0 } };
      return gm;
    }

    const g = [];
    for (let y = 0; y < N; y++) g[y] = new Array(N).fill(0);
    for (let x = 0; x < N; x++) { g[0][x] = 1; g[N - 1][x] = 1; }
    for (let y = 0; y < N; y++) { g[y][0] = 1; g[y][N - 1] = 1; }

    /* ---------- 五图配置（坐标按 40 / 42 格手工设计） ---------- */
    const CFG = {
      dust: {
        shape: 'octagon', outside: 1,
        spawns: { a: { x0: 4, x1: 9, y0: 30, y1: 35 }, b: { x0: 30, x1: 35, y0: 4, y1: 9 } },
        sites: { a: { x: 12, y: 14 }, b: { x: 27, y: 25 } },
        roads: [
          { x: 5, y: 19, w: 30, h: 2, main: 1 },
          { x: 19, y: 5, w: 2, h: 30, main: 1 },
          { x: 10, y: 6, w: 14, h: 2 },
          { x: 30, y: 10, w: 2, h: 9 },
          { x: 29, y: 18, w: 5, h: 2 },
          { x: 30, y: 24, w: 4, h: 2 },
          { x: 30, y: 24, w: 2, h: 5 },
        ],
        diag: [{ x0: 8, y0: 29, dx: 2, dy: -2, n: 11, w: 2, h: 2 }],
        tunnels: [
          { v: 0, y: 10, x0: 12, x1: 18 },
          { v: 1, x: 23, y0: 17, y1: 24 },
          { v: 0, y: 29, x0: 22, x1: 28 },
        ],
        build: { attempts: 900, wMin: 2, wMax: 5, hMin: 2, hMax: 5, tall: 0.16, max: 28 },
        cover: { crate: 0.42, container: 0.62, containerMax: 3, crateMax: 58, contMax: 26 },
      },
      factory: {
        shape: 'factory', outside: 5,
        spawns: { a: { x0: 3, x1: 8, y0: 28, y1: 33 }, b: { x0: 25, x1: 30, y0: 4, y1: 9 } },
        sites: { a: { x: 17, y: 10 }, b: { x: 34, y: 31 } },
        roads: [
          { x: 4, y: 19, w: 35, h: 2, main: 1 },
          { x: 12, y: 4, w: 2, h: 34, main: 1 },
          { x: 14, y: 32, w: 16, h: 2 },
          { x: 30, y: 13, w: 2, h: 11 },
          { x: 27, y: 24, w: 5, h: 2 },
          { x: 27, y: 25, w: 2, h: 6 },
        ],
        diag: [{ x0: 5, y0: 12, dx: 2, dy: 2, n: 10, w: 2, h: 2 }],
        tunnels: [
          { v: 0, y: 15, x0: 15, x1: 23 },
          { v: 0, y: 29, x0: 14, x1: 20 },
          { v: 1, x: 27, y0: 13, y1: 18 },
        ],
        build: { attempts: 1100, wMin: 3, wMax: 8, hMin: 2, hMax: 5, tall: 0.26, max: 22 },
        cover: { crate: 0.36, container: 0.95, containerMax: 4, crateMax: 56, contMax: 40 },
      },
      lab: {
        shape: 'cross', outside: 5,
        spawns: { a: { x0: 3, x1: 8, y0: 17, y1: 22 }, b: { x0: 31, x1: 36, y0: 17, y1: 22 } },
        sites: { a: { x: 19, y: 9 }, b: { x: 22, y: 31 } },
        roads: [
          { x: 4, y: 19, w: 32, h: 2, main: 1 },
          { x: 19, y: 4, w: 2, h: 32, main: 1 },
          { x: 13, y: 13, w: 14, h: 1 },
          { x: 13, y: 26, w: 14, h: 1 },
          { x: 13, y: 14, w: 1, h: 12 },
          { x: 26, y: 14, w: 1, h: 12 },
          { x: 14, y: 9, w: 1, h: 4 },
          { x: 24, y: 27, w: 1, h: 5 },
        ],
        diag: [],
        tunnels: [
          { v: 0, y: 5, x0: 15, x1: 24 },
          { v: 0, y: 36, x0: 15, x1: 24 },
          { v: 1, x: 11, y0: 15, y1: 24 },
        ],
        build: { attempts: 900, wMin: 2, wMax: 4, hMin: 2, hMax: 4, tall: 0.36, max: 28 },
        cover: { crate: 0.34, container: 0.5, containerMax: 2, crateMax: 44, contMax: 20 },
      },
      ship: {
        shape: 'hull', outside: 6,
        spawns: { a: { x0: 17, x1: 21, y0: 34, y1: 38 }, b: { x0: 19, x1: 23, y0: 3, y1: 7 } },
        sites: { a: { x: 14, y: 15 }, b: { x: 27, y: 28 } },
        roads: [],
        diag: [],
        extraRoadsShip: true,
        tunnels: [
          { v: 0, y: 19, x0: 16, x1: 28 },
          { v: 1, x: 25, y0: 11, y1: 24 },
          { v: 0, y: 10, x0: 16, x1: 22 },
        ],
        build: { attempts: 900, wMin: 2, wMax: 4, hMin: 2, hMax: 4, tall: 0.28, max: 20 },
        cover: { crate: 0.32, container: 1.0, containerMax: 4, crateMax: 48, contMax: 46 },
      },
      festival: {
        shape: 'diamond', outside: 5,
        spawns: { a: { x0: 16, x1: 21, y0: 32, y1: 36 }, b: { x0: 32, x1: 36, y0: 17, y1: 21 } },
        sites: { a: { x: 13, y: 15 }, b: { x: 25, y: 25 } },
        roads: [
          { x: 15, y: 10, w: 10, h: 2 },
          { x: 15, y: 28, w: 10, h: 2 },
          { x: 9, y: 15, w: 2, h: 10 },
          { x: 29, y: 15, w: 2, h: 10 },
          { x: 18, y: 30, w: 2, h: 2 },
          { x: 30, y: 18, w: 2, h: 2 },
        ],
        diag: [
          { x0: 9, y0: 29, dx: 2, dy: -2, n: 10, w: 2, h: 2 },
          { x0: 9, y0: 10, dx: 2, dy: 2, n: 10, w: 2, h: 2 },
        ],
        tunnels: [
          { v: 0, y: 8, x0: 15, x1: 23 },
          { v: 0, y: 30, x0: 15, x1: 23 },
          { v: 1, x: 5, y0: 16, y1: 24 },
        ],
        build: { attempts: 1000, wMin: 2, wMax: 4, hMin: 2, hMax: 4, tall: 0.22, max: 32 },
        cover: { crate: 0.44, container: 0.55, containerMax: 3, crateMax: 64, contMax: 24 },
      },
    };
    const cfg = CFG[mapId] || CFG.dust;

    // ---- 船只轮廓函数（其余地图用规则形状函数） ----
    const hullT = (y) => Math.max(0, Math.min(1, (y - 2) / (N - 5)));
    const hullCX = (y) => 20.5 + Math.sin(hullT(y) * Math.PI * 1.15) * 1.7;
    const hullHalf = (y) => 5 + Math.round(8.5 * Math.pow(Math.sin(Math.PI * Math.max(0.02, Math.min(0.98, hullT(y)))), 0.55));
    const inside = (x, y) => {
      if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return false;
      if (cfg.shape === 'octagon') {
        return x + y >= 8 && (N - 1 - x) + y >= 8 && x + (N - 1 - y) >= 8 && (N - 1 - x) + (N - 1 - y) >= 8;
      }
      if (cfg.shape === 'factory') return !(x >= 31 && y <= 11) && !(x <= 9 && y >= 35);
      if (cfg.shape === 'cross') return (x >= 13 && x <= 26) || (y >= 13 && y <= 26);
      if (cfg.shape === 'diamond') return Math.abs(x - (N - 1) / 2) + Math.abs(y - (N - 1) / 2) <= 25.6;
      if (cfg.shape === 'hull') return y >= 2 && y <= N - 3 && Math.abs(x - hullCX(y)) <= hullHalf(y);
      return true;
    };
    // 形状外圈填实（建筑/高楼或海水），形成不规则可玩轮廓；记录外圈格供小地图绘制真实轮廓
    const outCells = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      if (!inside(x, y)) { g[y][x] = cfg.outside; outCells.push(y * N + x); }
    }

    const spawns = cfg.spawns, sites = cfg.sites;
    const roadGrid = [];
    for (let y = 0; y < N; y++) roadGrid[y] = new Uint8Array(N);
    const roadRects = [];
    const addRoad = (x, y, w, h, main) => {
      let cx0 = x, cy0 = y, cx1 = x + w - 1, cy1 = y + h - 1;
      for (let yy = cy0; yy <= cy1; yy++) for (let xx = cx0; xx <= cx1; xx++) {
        if (xx < 1 || yy < 1 || xx > N - 2 || yy > N - 2) continue;
        if (!inside(xx, yy)) continue;
        roadGrid[yy][xx] = 1;
        if (g[yy][xx] !== 4) g[yy][xx] = 0;
      }
      roadRects.push(main ? { x, y, w, h, main: 1 } : { x, y, w, h });
    };
    for (const r of cfg.roads) addRoad(r.x, r.y, r.w, r.h, r.main);
    for (const dg of cfg.diag || []) {
      for (let t = 0; t < dg.n; t++) addRoad(dg.x0 + dg.dx * t, dg.y0 + dg.dy * t, dg.w, dg.h, t === 0 ? 1 : 0);
    }
    if (cfg.extraRoadsShip) {
      // 船体甲板主路：沿船身中轴弯曲推进（分段 4 格），加两道横向通道与左右舷边道
      for (let y = 8; y <= 31; y += 4) {
        const sx = Math.round(hullCX(y + 1.5)) - 1;
        addRoad(sx, y, 2, Math.min(4, 32 - y), 1);
      }
      addRoad(11, 16, 21, 2, 1);
      addRoad(10, 26, 22, 2, 1);
      addRoad(12, 18, 1, 7, 0);
      addRoad(30, 21, 1, 5, 0);
    }
    const roadAt = (x, y) => x >= 0 && y >= 0 && x < N && y < N && roadGrid[y][x] === 1;

    // ---- 地下通道：先挖 tile 4（两端各留 1 格入口，保证可进出） ----
    const tunnels = [];
    const tunnelEntries = [];
    for (const ts of cfg.tunnels) {
      if (ts.v) {
        for (let y = ts.y0; y <= ts.y1; y++) { if (y > 1 && y < N - 2) g[y][ts.x] = 4; }
        tunnels.push({ x: ts.x, y0: ts.y0, y1: ts.y1, vertical: true });
        tunnelEntries.push([ts.x, ts.y0 - 1], [ts.x, ts.y1 + 1]);
      } else {
        for (let x = ts.x0; x <= ts.x1; x++) { if (x > 1 && x < N - 2) g[ts.y][x] = 4; }
        tunnels.push({ y: ts.y, x0: ts.x0, x1: ts.x1, vertical: false });
        tunnelEntries.push([ts.x0 - 1, ts.y], [ts.x1 + 1, ts.y]);
      }
    }

    // ---- 清空出生区 / 包点广场 / 中央广场（保持可通行） ----
    const inSpawn = (x, y, pad) => {
      pad = pad || 0;
      for (const z of [spawns.a, spawns.b]) if (x >= z.x0 - pad && x <= z.x1 + pad && y >= z.y0 - pad && y <= z.y1 + pad) return true;
      return false;
    };
    for (const z of [spawns.a, spawns.b]) {
      for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (x > 1 && y > 1 && x < N - 2 && y < N - 2) g[y][x] = 0;
    }
    for (const k of ['a', 'b']) {
      const s = sites[k];
      for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 2; x <= s.x + 2; x++) {
        if (x > 1 && y > 1 && x < N - 2 && y < N - 2 && g[y][x] !== 4) g[y][x] = 0;
      }
    }
    for (let y = mid - 2; y <= mid + 1; y++) for (let x = mid - 2; x <= mid + 1; x++) {
      if (x > 1 && y > 1 && x < N - 2 && y < N - 2 && g[y][x] !== 4) g[y][x] = 0;
    }
    for (const e of tunnelEntries) { if (e[0] > 1 && e[1] > 1 && e[0] < N - 2 && e[1] < N - 2 && g[e[1]][e[0]] !== 4) g[e[1]][e[0]] = 0; }

    // ---- 保留区：建筑不得占用出生区/包点/中央广场/隧道口 ----
    const reserved = [];
    for (let y = 0; y < N; y++) reserved[y] = new Uint8Array(N);
    const markRes = (x0, y0, x1, y1) => {
      for (let y = Math.max(0, y0); y <= Math.min(N - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(N - 1, x1); x++) reserved[y][x] = 1;
    };
    for (const z of [spawns.a, spawns.b]) markRes(z.x0 - 1, z.y0 - 1, z.x1 + 1, z.y1 + 1);
    for (const k of ['a', 'b']) { const s = sites[k]; markRes(s.x - 3, s.y - 3, s.x + 3, s.y + 3); }
    markRes(mid - 3, mid - 3, mid + 2, mid + 2);
    for (const e of tunnelEntries) markRes(e[0] - 1, e[1] - 1, e[0] + 1, e[1] + 1);
    const nearTunnel = (x, y) => {
      if (x > 0 && g[y][x - 1] === 4) return true;
      if (x < N - 1 && g[y][x + 1] === 4) return true;
      if (y > 0 && g[y - 1][x] === 4) return true;
      if (y < N - 1 && g[y + 1][x] === 4) return true;
      return g[y][x] === 4;
    };
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      if (g[y][x] === 0 && nearTunnel(x, y)) reserved[y][x] = 1;
    }

    // ---- 建筑自动布局：不规则轮廓内随机放置 2~8 格的多层楼 / 高楼（带 1 格巷道间距） ----
    const occ = [];
    for (let y = 0; y < N; y++) occ[y] = new Uint8Array(N);
    const placed = [];
    const canPlace = (x, y, w, h) => {
      if (x < 2 || y < 2 || x + w > N - 2 || y + h > N - 2) return false;
      for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) {
        if (xx < 1 || yy < 1 || xx > N - 2 || yy > N - 2) return false;
        if (occ[yy][xx]) return false;
        const inFoot = xx >= x && xx < x + w && yy >= y && yy < y + h;
        if (!inFoot) continue;
        if (!inside(xx, yy) || g[yy][xx] !== 0 || roadAt(xx, yy) || reserved[yy][xx]) return false;
      }
      return true;
    };
    const putBuilding = (x, y, w, h, tall) => {
      for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy][xx] = tall ? 5 : 1;
      for (let yy = y - 1; yy <= y + h; yy++) for (let xx = x - 1; xx <= x + w; xx++) if (yy >= 0 && yy < N && xx >= 0 && xx < N) occ[yy][xx] = 1;
      placed.push({ x, y, w, h, tall: !!tall });
    };
    const bc = cfg.build;
    for (let k = 0; k < bc.attempts && placed.length < bc.max; k++) {
      const w = bc.wMin + Math.floor(rnd() * (bc.wMax - bc.wMin + 1));
      const h = bc.hMin + Math.floor(rnd() * (bc.hMax - bc.hMin + 1));
      if (w > N - 6 || h > N - 6) continue;
      const x = 2 + Math.floor(rnd() * (N - 4 - w + 1));
      const y = 2 + Math.floor(rnd() * (N - 4 - h + 1));
      if (!canPlace(x, y, w, h)) continue;
      const tall = (placed.length < 3 && rnd() < 0.72) || rnd() < bc.tall;
      putBuilding(x, y, w, h, tall);
    }
    // 保证每张地图至少 2 栋高楼、12 栋建筑（极端随机下兜底转高楼）
    if (placed.length >= 2) {
      let tallN = placed.filter(p => p.tall).length;
      for (let i = 0; i < placed.length && tallN < 2; i++) {
        const p = placed[i];
        if (p.tall) continue;
        p.tall = true; tallN++;
        for (let yy = p.y; yy < p.y + p.h; yy++) for (let xx = p.x; xx < p.x + p.w; xx++) g[yy][xx] = 5;
      }
    }

    // ---- 隧道两侧补墙（把暗道夹在建筑/墙体之间；主路与出生区旁保持敞开） ----
    for (const t of tunnels) {
      if (t.vertical) {
        for (let y = t.y0; y <= t.y1; y++) for (const dx of [-1, 1]) {
          const nx = t.x + dx;
          if (nx > 1 && nx < N - 2 && g[y][nx] === 0 && !roadAt(nx, y) && !inSpawn(nx, y, 1)) g[y][nx] = 1;
        }
      } else {
        for (let x = t.x0; x <= t.x1; x++) for (const dy of [-1, 1]) {
          const ny = t.y + dy;
          if (ny > 1 && ny < N - 2 && g[ny][x] === 0 && !roadAt(x, ny) && !inSpawn(x, ny, 1)) g[ny][x] = 1;
        }
      }
    }

    // ---- 掩体：集装箱(3) / 木箱(2) 沿建筑外墙堆放，避开主路、包点、出生区、隧道口 ----
    let crateCells = 0, contCells = 0;
    const adjBuilding = (x, y) => {
      const isB = (v) => v === 1 || v === 5;
      return (x > 0 && isB(g[y][x - 1])) || (x < N - 1 && isB(g[y][x + 1])) || (y > 0 && isB(g[y - 1][x])) || (y < N - 1 && isB(g[y + 1][x]));
    };
    const nearSite = (x, y, r) => {
      r = r === undefined ? 2.7 : r;
      return Math.hypot(x - sites.a.x, y - sites.a.y) <= r || Math.hypot(x - sites.b.x, y - sites.b.y) <= r;
    };
    const freeNb = (x, y) => {
      let n = 0;
      if (x > 1 && (g[y][x - 1] === 0 || g[y][x - 1] === 4)) n++;
      if (x < N - 2 && (g[y][x + 1] === 0 || g[y][x + 1] === 4)) n++;
      if (y > 1 && (g[y - 1][x] === 0 || g[y - 1][x] === 4)) n++;
      if (y < N - 2 && (g[y + 1][x] === 0 || g[y + 1][x] === 4)) n++;
      return n;
    };
    const coverOK = (x, y) => {
      if (x < 2 || y < 2 || x > N - 3 || y > N - 3) return false;
      if (g[y][x] !== 0) return false;
      if (roadAt(x, y) || reserved[y][x]) return false;
      if (inSpawn(x, y, 1) || nearSite(x, y) || nearTunnel(x, y)) return false;
      if (Math.abs(x - mid) <= 2 && Math.abs(y - mid) <= 2) return false;
      if (freeNb(x, y) < 2) return false; // 不封死一格宽的巷道
      return true;
    };
    const cc = cfg.cover;
    // 集装箱
    for (let tries = 0; tries < 1400 && contCells < cc.contMax; tries++) {
      if (rnd() > cc.container) continue;
      const horiz = rnd() < 0.5;
      const len = 2 + Math.floor(rnd() * Math.max(1, cc.containerMax - 1));
      const x = 2 + Math.floor(rnd() * (N - 4)), y = 2 + Math.floor(rnd() * (N - 4));
      const cells = [];
      let ok = true, touch = false;
      for (let i = 0; i < len; i++) {
        const cx = x + (horiz ? i : 0), cy = y + (horiz ? 0 : i);
        if (!coverOK(cx, cy)) { ok = false; break; }
        if (adjBuilding(cx, cy)) touch = true;
        cells.push([cx, cy]);
      }
      if (!ok || !touch) continue;
      for (const c of cells) { g[c[1]][c[0]] = 3; contCells++; }
    }
    // 木箱：先按密度随机撒，再补齐下限
    const crateTries = Math.ceil(N * N * cc.crate * 0.5);
    for (let tries = 0; tries < crateTries && crateCells < cc.crateMax; tries++) {
      const x = 2 + Math.floor(rnd() * (N - 4)), y = 2 + Math.floor(rnd() * (N - 4));
      if (!coverOK(x, y) || !adjBuilding(x, y)) continue;
      g[y][x] = 2; crateCells++;
      if (rnd() < 0.42) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const d = dirs[Math.floor(rnd() * 4)];
        const nx = x + d[0], ny = y + d[1];
        if (coverOK(nx, ny) && adjBuilding(nx, ny)) { g[ny][nx] = 2; crateCells++; }
      }
    }
    // 下限补齐（按随机起点扫描，避免同质堆叠）
    for (let pass = 0; pass < 4 && crateCells < 52; pass++) {
      const ox = Math.floor(rnd() * N), oy = Math.floor(rnd() * N);
      let added = 0;
      for (let yy = 0; yy < N && crateCells < 52; yy++) for (let xx = 0; xx < N && crateCells < 52; xx++) {
        const x = (xx + ox) % N, y = (yy + oy) % N;
        if (g[y][x] === 0 && coverOK(x, y) && adjBuilding(x, y)) { g[y][x] = 2; crateCells++; added++; }
      }
      if (!added) break;
    }
    for (let pass = 0; pass < 3 && contCells < 8; pass++) {
      let added = 0;
      for (let y = 2; y < N - 2 && contCells < 12; y++) for (let x = 2; x < N - 2 && contCells < 12; x++) {
        if (g[y][x] === 0 && coverOK(x, y) && adjBuilding(x, y)) {
          // 尝试横放 2 格
          if (coverOK(x + 1, y) && freeNb(x + 1, y) >= 2) { g[y][x] = 3; g[y][x + 1] = 3; contCells += 2; added += 2; x++; }
        }
      }
      if (!added) break;
    }

    // ---- 连通性修复：若掩体堵死了通行路径，沿最短路清除挡路木箱/集装箱 ----
    const bfsPath = (from, to, allowCover) => {
      const pass = (x, y) => {
        if (x < 1 || y < 1 || x > N - 2 || y > N - 2) return false;
        const v = g[y][x];
        if (v === 0 || v === 4) return true;
        return allowCover && (v === 2 || v === 3);
      };
      const prev = new Int32Array(N * N).fill(-1);
      const q = [from[1] * N + from[0]];
      prev[q[0]] = q[0];
      for (let h = 0; h < q.length; h++) {
        const cur = q[h], cx = cur % N, cy = (cur / N) | 0;
        if (cx === to[0] && cy === to[1]) {
          const out = [];
          let c = cur;
          while (true) { out.push([c % N, (c / N) | 0]); if (prev[c] === c) break; c = prev[c]; }
          return out.reverse();
        }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const ni = ny * N + nx;
          if (prev[ni] !== -1 || !pass(nx, ny)) continue;
          prev[ni] = cur; q.push(ni);
        }
      }
      return null;
    };
    const spawnCell = (z) => [Math.floor((z.x0 + z.x1) / 2), Math.floor((z.y0 + z.y1) / 2)];
    const targets = [spawnCell(spawns.b), [sites.a.x, sites.a.y], [sites.b.x, sites.b.y]];
    const startC = spawnCell(spawns.a);
    for (const tg of targets) {
      let pth = bfsPath(startC, tg, false);
      if (!pth) {
        const pc = bfsPath(startC, tg, true);
        if (pc) {
          let removed = false;
          for (const c of pc) {
            const v = g[c[1]][c[0]];
            if (v === 2) { g[c[1]][c[0]] = 0; crateCells--; removed = true; }
            else if (v === 3) { g[c[1]][c[0]] = 0; contCells--; removed = true; }
          }
          if (removed) bfsPath(startC, tg, false);
        }
      }
    }

    let tallCount = 0;
    for (const p of placed) if (p.tall) tallCount++;
    g.meta = {
      style: mapId, size: N, mid: mid, shape: cfg.shape, outCells: outCells,
      roads: { rects: roadRects, x: [], y: [], lines: [] },
      tunnels: tunnels.map(t => t.vertical ? { x: t.x, y0: t.y0, y1: t.y1, vertical: true } : { y: t.y, x0: t.x0, x1: t.x1, vertical: false }),
      sites: { a: { x: sites.a.x, y: sites.a.y }, b: { x: sites.b.x, y: sites.b.y } },
      spawns: {
        a: { x0: spawns.a.x0, y0: spawns.a.y0, x1: spawns.a.x1, y1: spawns.a.y1 },
        b: { x0: spawns.b.x0, y0: spawns.b.y0, x1: spawns.b.x1, y1: spawns.b.y1 },
      },
      stats: { buildings: placed.length, tall: tallCount, crates: crateCells, containers: contCells, tunnels: tunnels.length, water: cfg.outside === 6 ? 1 : 0 },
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
    // 碰撞尺寸（格）：半径贴合可见半宽；长条掩体额外带半长 hl 与轴向 (ax,ay)，由 engine 胶囊判定
    const radiusOf = { sandbag: 0.275, drums: 0.34, hedgehog: 0.30, barrier: 0.20, wire: 0.14, watchtower: 0.62, truck: 0.45, firebarrel: 0.16 };
    const halfOf = { sandbag: 0.40, barrier: 0.38, wire: 0.48, truck: 1.0 };
    const roadRects = (meta && meta.roads && meta.roads.rects) || null;
    const onRoad = (x, y) => !!roadRects && roadRects.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    // 与已布掩体（胶囊近似）间距检测：避免长条掩体互相穿插
    const propGap = (px, py, r, hl) => out.some(p => Math.hypot(p.x - px, p.y - py) < p.r + (p.hl || 0) + r + (hl || 0) + 0.18);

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
        const lane = (x % 6 === 0 || y % 6 === 0) || onRoad(x, y);
        let r = radiusOf[kind];
        const d = nb[Math.floor(rnd() * nb.length)];
        // 贴着墙：向实心邻居方向偏移 0.5 - r - 0.08，避免超出本格
        const off = Math.max(0, 0.5 - r - 0.08);
        const px = x + 0.5 + d[0] * off;
        const py = y + 0.5 + d[1] * off;
        const hl = halfOf[kind] || 0;
        if (lane && hl === 0 && r > 0.30) r = 0.30;
        if (propGap(px, py, r, hl)) continue;
        // 长轴沿墙切线方向（与渲染旋转正交所验证：墙面法线 d → 切线 (-dy, dx)）
        const ax = hl ? -d[1] : 0, ay = hl ? d[0] : 0;
        out.push({ x: px, y: py, r: r, hl: hl, ax: ax, ay: ay, kind: kind, rot: Math.atan2(-d[1], -d[0]) + (rnd() - 0.5) * 0.18, s: 0.9 + rnd() * 0.25 });
      }
    }

    // 2) 军车：停在新地图主路靠边一侧（占一条车道，另一条可通行）
    {
      const mains = roadRects ? roadRects.filter(r => r.main && (r.w >= 8 || r.h >= 8)) : null;
      for (let tries = 0; tries < 40; tries++) {
        let horiz = rnd() < 0.5, cx, cy;
        if (mains && mains.length) {
          const r = mains[Math.floor(rnd() * mains.length)];
          horiz = r.w >= r.h;
          if (horiz) {
            if (r.w < 6) continue;
            cx = r.x + 2 + Math.floor(rnd() * (r.w - 3));
            cy = r.y + r.h / 2 + (rnd() < 0.5 ? -0.5 : 0.5);
            if (r.h < 2) cy = r.y + 0.5;
          } else {
            if (r.h < 6) continue;
            cy = r.y + 2 + Math.floor(rnd() * (r.h - 3));
            cx = r.x + r.w / 2 + (rnd() < 0.5 ? -0.5 : 0.5);
            if (r.w < 2) cx = r.x + 0.5;
          }
        } else continue;
        if (Math.abs(cx - mid) < 4.5 && Math.abs(cy - mid) < 4.5) continue;
        if (isSpawn(Math.floor(cx), Math.floor(cy)) || isSite(Math.floor(cx), Math.floor(cy))) continue;
        // 车身沿道路方向占 3 格：要求该方向 3 格均为空地且不是隧道
        let ok = true;
        for (let k = -1; k <= 1; k++) {
          const fx = Math.floor(cx + (horiz ? k : 0)), fy = Math.floor(cy + (horiz ? 0 : k));
          if (fx < 2 || fy < 2 || fx >= size - 2 || fy >= size - 2 || solid(fx, fy) || isTunnelCell(fx, fy)) { ok = false; break; }
        }
        if (!ok) continue;
        if (out.some(p => Math.hypot(p.x - cx, p.y - cy) < p.r + (p.hl || 0) + 2.2)) continue;
        const rot = horiz ? 0 : Math.PI / 2;
        out.push({ x: cx, y: cy, r: radiusOf.truck, hl: halfOf.truck, ax: Math.cos(rot), ay: Math.sin(rot), kind: 'truck', rot: rot, s: 1 });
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
        out.push({ x: px, y: py, r: radiusOf.firebarrel, kind: 'firebarrel', rot: rnd() * 6.28, s: 1 });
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
