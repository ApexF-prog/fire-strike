/* ============================================================
 * FireStrike — ui.js
 * 大厅 UI：首页/模式/军械库/抽奖/签到/任务/活动/排位/结算
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const UI = (NS.UI = {});

  function $(id) { return document.getElementById(id); }
  const R = (c, name) => `<span style="color:${c}">${name}</span>`;

  UI.init = function () {
    const lobby = $('lobby');
    if (lobby) lobby.addEventListener('click', (e) => {
      const b = e.target.closest('[data-nav]');
      if (b) UI.show(b.dataset.nav);
    });
    const snd = $('cf-sound');
    if (snd) snd.addEventListener('click', () => {
      const v = NS.save.settings.vol > 0 ? 0 : 0.7;
      NS.save.settings.vol = v; NS.saveSave(NS.save); NS.Audio.setVol(v);
      if (v > 0) { NS.Audio.playMusic('lobby'); } else if (NS.Audio.stopMusic) NS.Audio.stopMusic();
      UI.toast(v > 0 ? '音效已开启' : '音效已静音');
    });
    const sc = $('screen');
    if (sc) sc.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (a) UI.toast(a.dataset.act === 'clan' ? '战队系统筹备中，敬请期待' : '组队功能开发中，可先单人匹配');
    });
    buildTicker();
    UI.show('home');
  };

  /* ---------- CF 大厅：状态 / 常量 / 图标 ---------- */
  const CAT_LABEL = { rifle: '步枪', smg: '冲锋枪', sniper: '狙击枪', shotgun: '霰弹枪', mg: '机枪', pistol: '手枪', melee: '近战', grenade: '投掷' };
  const GUN_SVG = {
    rifle: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M4 24h30v10H22L12 46H4z"/><rect x="34" y="24" width="88" height="14" rx="1"/><rect x="122" y="27" width="84" height="5"/><rect x="116" y="23" width="46" height="10" rx="1"/><rect x="182" y="19" width="5" height="9"/><rect x="64" y="15" width="46" height="7" rx="1"/><rect x="70" y="22" width="6" height="4"/><rect x="96" y="22" width="6" height="4"/><path d="M72 38h20l-4 22H68z"/><path d="M46 38h14l-6 19H40z"/></g></svg>',
    sniper: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M2 26h30v10H20l-10 16H2z"/><rect x="32" y="26" width="72" height="12" rx="1"/><rect x="104" y="29" width="110" height="4"/><rect x="206" y="26" width="8" height="10"/><rect x="54" y="13" width="54" height="9" rx="4"/><rect x="46" y="15" width="10" height="5" rx="2"/><rect x="106" y="15" width="10" height="5" rx="2"/><rect x="62" y="22" width="5" height="5"/><rect x="94" y="22" width="5" height="5"/><path d="M64 38h18l-4 16H60z"/><path d="M40 38h12l-6 18H34z"/><rect x="128" y="33" width="26" height="4"/><rect x="150" y="33" width="3" height="16"/><rect x="134" y="33" width="3" height="16"/></g></svg>',
    smg: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M14 26h26v8H28l-8 14h-8z"/><rect x="40" y="24" width="84" height="14" rx="1"/><rect x="124" y="27" width="44" height="6"/><rect x="164" y="23" width="6" height="12"/><rect x="58" y="17" width="40" height="6" rx="1"/><path d="M86 38h16l3 20H88z"/><path d="M48 38h13l-5 18H40z"/><rect x="108" y="38" width="10" height="16" rx="1"/></g></svg>',
    shotgun: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M4 24h28v10H22L12 46H4z"/><rect x="32" y="24" width="86" height="13" rx="1"/><rect x="118" y="25" width="96" height="5"/><rect x="118" y="32" width="78" height="4"/><rect x="124" y="35" width="38" height="8" rx="2"/><path d="M64 37h18l-4 17H60z"/><path d="M42 37h12l-6 18H36z"/></g></svg>',
    mg: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M4 22h30v10H22L12 46H4z"/><rect x="34" y="22" width="92" height="15" rx="1"/><rect x="126" y="26" width="88" height="6"/><rect x="206" y="22" width="8" height="12"/><rect x="70" y="37" width="34" height="20" rx="2"/><rect x="120" y="32" width="34" height="6"/><path d="M46 37h14l-6 18H40z"/><rect x="56" y="14" width="44" height="7" rx="1"/><path d="M168 32l-8 22h4l8-22z"/><path d="M178 32l8 22h-4l-8-22z"/></g></svg>',
    pistol: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><rect x="58" y="16" width="104" height="16" rx="2"/><rect x="150" y="19" width="20" height="5"/><rect x="58" y="31" width="62" height="5"/><path d="M66 34h34l-8 26H56z"/><path d="M104 34h12l-2 8h-12z"/><rect x="128" y="34" width="8" height="7"/><rect x="140" y="34" width="8" height="7"/><rect x="70" y="13" width="8" height="4"/><rect x="142" y="13" width="8" height="4"/></g></svg>',
    melee: '<svg viewBox="0 0 220 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><path d="M30 32 C74 21 130 16 198 21 C162 30 120 37 80 41 L56 43 Z"/><path d="M16 29h14v13H16z"/><path d="M10 26h6v19h-6z"/><path d="M36 36l24 -1 -3 5 -21 1z" opacity=".5"/></g></svg>',
    grenade: '<svg viewBox="0 0 120 64" preserveAspectRatio="xMidYMid meet"><g fill="currentColor"><ellipse cx="56" cy="38" rx="24" ry="22"/><rect x="46" y="10" width="20" height="10" rx="2"/><rect x="66" y="8" width="16" height="5" rx="2"/><rect x="78" y="8" width="5" height="22" rx="2"/><path d="M34 30h44v4H34z" opacity=".4"/></g></svg>',
  };

  let curScreen = 'home';
  let cfBag = 1, cfEquipTab = 'equip', cfRankTab = 'rank', cfMatchMode = 'bomb', cfMatchMap = '', cfTeam = 'b';
  const cfPassClaimed = {};
  const PAGE_TITLES = { mode: '模式选择', arsenal: '个人仓库', chars: '英雄角色', decos: '服饰装饰', gacha: '幸运抽奖', checkin: '每日签到', mission: '每日任务', activity: '限时活动', rank: '排位信息', shop: '商城', pass: '火线通行证', event: '赛事中心' };
  const NAV_FNS = {
    home: () => renderHome(), mode: renderMode, arsenal: renderArsenal, gacha: renderGacha,
    checkin: renderCheckin, mission: renderMission, activity: renderActivity, rank: renderRank,
    shop: renderShop, pass: renderPass, event: renderEvent, chars: renderChars, decos: renderDecos,
  };

  function topbar() {
    const s = NS.save, info = NS.Eco.rankInfo();
    const set = (id, v) => { const e = $(id); if (e) e.textContent = v; };
    set('gp', NS.fmt(s.gp));
    set('diamond', NS.fmt(s.diamond));
    set('cfp', NS.fmt(1000 + s.level * 120 + Math.floor((s.stats.kills || 0) / 3)));
    set('lobby-name', s.name);
    set('lobby-level', 'Lv.' + s.level + ' ' + NS.Eco.rankName());
    set('lobby-rank', info.tier);
    set('cf-lv-num', String(30 + s.level));
    set('cf-lv-name', NS.Eco.rankName() + ' · ' + s.name);
    const badge = $('cf-lv-num'), fr = NS.Eco.deco ? NS.Eco.deco('frame') : null;
    if (badge && fr) badge.style.boxShadow = '0 0 0 2px ' + fr.color + ', 0 0 .7em ' + fr.color + '99';
    const at = $('cf-active-time');
    if (at) {
      const sec = Math.floor(s.stats.playTime || 0) + (s.stats.matches || 0) * 135;
      at.textContent = Math.floor(sec / 60) + '分钟' + (sec % 60) + '秒';
    }
  }

  UI.show = function (screen) {
    if (!NAV_FNS[screen]) screen = 'home';
    curScreen = screen;
    topbar();
    const navKey = screen === 'mode' ? 'home' : screen;
    document.querySelectorAll('#cf-nav [data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === navKey));
    const el = $('screen'); if (!el) return;
    if (screen !== 'home') stage3DDispose();
    if (screen !== 'arsenal' && typeof armory3DDispose === 'function') armory3DDispose();
    const isWh = screen === 'arsenal';
    el.className = screen === 'home' ? 'cf-home-wrap' : (isWh ? 'cf-page wh-host' : 'cf-page');
    const body = NAV_FNS[screen]();
    if (screen === 'home' || isWh) el.innerHTML = body;
    else el.innerHTML = `<div class="cf-page-bar"><button class="cf-back" data-nav="home">◂ 返回大厅</button><span class="cf-page-title">${PAGE_TITLES[screen] || ''}</span><span class="cf-page-sub">CROSSFIRE · ${NS.save.name}</span></div>` + body;
    if (screen === 'home') bindHome(el);
    if (screen === 'arsenal') bindArsenal(el);
    if (screen === 'chars') bindChars(el);
    if (screen === 'decos') bindDecos(el);
    if (screen === 'gacha') bindGacha(el);
    if (screen === 'mode') bindMode(el);
    if (screen === 'checkin') bindCheckin(el);
    if (screen === 'mission') bindMission(el);
    if (screen === 'activity') bindActivity(el);
    if (screen === 'shop') bindShop(el);
    if (screen === 'pass') bindPass(el);
    if (screen === 'event') bindEvent(el);
  };
  UI.hideStage = function () { stage3DDispose(); };

  /* ---------- 首页 = 穿越火线式角色大厅 ---------- */
  function bagWeapons(k) {
    const lo = NS.save.loadout;
    if (k === 1) return { primary: NS.weapons[lo.primary], secondary: NS.weapons[lo.secondary], melee: NS.weapons[lo.melee] };
    const rnd = NS.mulberry32(4242 + k * 97);
    const prim = NS.weaponList.filter(w => ['rifle', 'sniper', 'smg', 'shotgun', 'mg'].includes(w.cat) && w.rarity >= 2);
    const sec = NS.weaponList.filter(w => w.cat === 'pistol' && w.rarity >= 1);
    const mel = NS.weaponList.filter(w => w.cat === 'melee' && w.rarity >= 1);
    return { primary: prim[Math.floor(rnd() * prim.length)], secondary: sec[Math.floor(rnd() * sec.length)], melee: mel[Math.floor(rnd() * mel.length)] };
  }
  function wcardHtml(w) {
    if (!w) return '';
    const r = NS.RARITY[w.rarity];
    return `<div class="cf-wcard" data-wid="${w.id}" title="${w.name} · ${CAT_LABEL[w.cat]}">
      <div class="cf-wc-top"><b>${w.name}</b><span class="cf-wc-rar" style="background:${r.color}">${r.name}</span></div>
      <div class="cf-wc-art">${GUN_SVG[w.cat] || GUN_SVG.rifle}</div>
      <div class="cf-wc-foot"><span class="cf-wc-cat">${CAT_LABEL[w.cat]}</span><span class="cf-wc-lv">${w.isHero ? '英雄级' : 'Lv.' + (6 + w.rarity * 3)}</span></div>
    </div>`;
  }
  function bagInnerHtml() {
    const bw = bagWeapons(cfBag);
    return wcardHtml(bw.primary) + wcardHtml(bw.secondary) + wcardHtml(bw.melee);
  }
  function throwSlotsHtml() {
    const gs = NS.weaponList.filter(w => w.cat === 'grenade');
    return ['高爆手雷', '烟雾弹', '闪光弹'].map((nm, i) => {
      const w = gs.find(g => g.name === nm) || gs[i] || gs[0];
      return `<div class="cf-tcard" title="${w ? w.name : nm}"><div class="cf-tc-art">${GUN_SVG.grenade}</div><span>${nm}</span></div>`;
    }).join('');
  }
  function teamSlotsHtml() {
    const nm = NS.save.name || '战士';
    const fr = NS.Eco.deco ? NS.Eco.deco('frame') : null;
    const style = fr ? ` style="border-color:${fr.color};box-shadow:0 0 .5em ${fr.color}88"` : '';
    let html = `<div class="cf-tslot me" title="${nm}"${style}>${nm.slice(0, 1)}</div>`;
    for (let i = 0; i < 4; i++) html += `<div class="cf-tslot">＋</div>`;
    return html;
  }
  function matchMeta() {
    const m = NS.MODES[cfMatchMode] || NS.MODES.bomb;
    const maps = Object.keys(NS.MAPS).length;
    const mapName = cfMatchMap && NS.MAPS[cfMatchMap] ? NS.MAPS[cfMatchMap].name : '沙漠小镇';
    const tag = (cfMatchMode === 'bomb' || m.ranked) ? '枪王排位' : (m.zombie ? '生化生存' : (m.team ? '团队对抗' : '竞技'));
    const nm = cfMatchMode === 'bomb' ? '爆破模式' : m.name;
    return { tag, name: nm, sub: mapName + ' 及其他 ' + Math.max(0, maps - 1) + ' 张地图' };
  }
  function rankCrestSvg() {
    return `<svg viewBox="0 0 120 150" preserveAspectRatio="xMidYMid meet">
      <defs>
        <linearGradient id="rgGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff4cc"/><stop offset=".45" stop-color="#f2c14e"/><stop offset="1" stop-color="#9a5f16"/></linearGradient>
        <linearGradient id="rgPurple" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d695ff"/><stop offset="1" stop-color="#5a2396"/></linearGradient>
        <linearGradient id="rgWing" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffedbc"/><stop offset="1" stop-color="#b47a22"/></linearGradient>
      </defs>
      <path d="M60 20 L18 6 L25 28 L7 29 L20 50 L4 57 L24 74 L40 62 Z" fill="url(#rgWing)" stroke="#5c3407" stroke-width="1.4"/>
      <path d="M60 20 L102 6 L95 28 L113 29 L100 50 L116 57 L96 74 L80 62 Z" fill="url(#rgWing)" stroke="#5c3407" stroke-width="1.4"/>
      <path d="M60 16 L98 30 L92 84 L60 122 L28 84 L22 30 Z" fill="url(#rgGold)" stroke="#5c3407" stroke-width="2"/>
      <path d="M60 26 L88 37 L83 80 L60 108 L37 80 L32 37 Z" fill="url(#rgPurple)" stroke="#f6d47c" stroke-width="1.6"/>
      <path d="M60 40 l7 16 17 2 -13 12 4 17 -15 -9 -15 9 4 -17 -13 -12 17 -2 z" fill="url(#rgGold)" stroke="#5c2a00" stroke-width="1"/>
      <circle cx="60" cy="67" r="6" fill="#fff2c8"/>
      <path d="M36 118 L60 128 L84 118 L80 138 L60 146 L40 138 Z" fill="url(#rgGold)" stroke="#5c3407" stroke-width="1.5"/>
    </svg>`;
  }
  function rankBodyHtml() {
    const rp = NS.save.rankPoints || 0, lv = NS.save.level || 1, st = NS.save.stats || {};
    if (cfRankTab === 'clan') {
      return `<div class="cf-rank-empty"><div class="cf-crest-mini">${rankCrestSvg()}</div><b>尚未加入战队</b><p>加入战队后可参与战队排位赛，与队友并肩作战，赢取战队专属荣誉。</p><button class="cf-gold-btn" data-act="clan">查找战队</button></div>`;
    }
    if (cfRankTab === 'detail') {
      const kd = st.deaths ? (st.kills / st.deaths).toFixed(2) : (st.kills || 0).toFixed(2);
      const rows = [['等级', 'Lv.' + lv + ' ' + NS.Eco.rankName()], ['总击杀', st.kills || 0], ['总死亡', st.deaths || 0], ['K/D', kd], ['对局数', st.matches || 0], ['胜场', st.wins || 0], ['最高击杀', st.bestKills || 0], ['排位积分', rp]];
      return `<div class="cf-detail-grid">${rows.map(([a, b]) => `<div class="cf-detail-row"><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="cf-rank-tip">详细战斗数据随对局实时更新</div>`;
    }
    const info = NS.Eco.rankInfo();
    const tierLv = Math.max(1, Math.min(9, 1 + Math.floor(rp / 40) + Math.floor(lv / 3)));
    const pct = Math.min(99.9, 55 + rp * 0.045 + lv * 1.4);
    const curIdx = NS.RANKS.indexOf(info);
    const lo = curIdx > 0 ? NS.RANKS[curIdx - 1].max : 0;
    const hi = info.max === Infinity ? Math.max(rp + 100, 900) : info.max;
    const rankNo = Math.max(1, 94743 - rp * 17 - lv * 233 - (st.wins || 0) * 41);
    const progA = Math.round(lo + (hi - lo) * 0.38);
    const progB = Math.round(lo + (hi - lo) * 0.42);
    return `
      <div class="cf-rank-card">
        <div class="cf-rank-badge">${rankCrestSvg()}</div>
        <div class="cf-rank-side">
          <div class="cf-season"><b>S1</b><i>2026</i></div>
          <div class="cf-rank-pct"><span>排名</span><b>${pct.toFixed(2)}%</b></div>
          <div class="cf-rank-tier"><b style="color:#ffe1a0">${info.tier} ${tierLv} 等级</b><span>${progA} / ${progB}</span></div>
          <div class="cf-rp-track"><i style="width:${Math.min(100, Math.max(4, (rp - lo) / (hi - lo) * 100))}%"></i></div>
          <div class="cf-rank-no">第 ${rankNo.toLocaleString()} 名</div>
        </div>
      </div>
      <div class="cf-rank-rewards">
        <div class="cf-rr-tile"><i>★</i><span>S1 传奇武器</span></div>
        <div class="cf-rr-tile"><i>◈</i><span>专属头像框</span></div>
        <div class="cf-rr-tile"><i>▤</i><span>赛季名片</span></div>
      </div>
      <div class="cf-ladder">
        <div class="cf-ladder-title">段位晋级之路</div>
        <div class="cf-ladder-row">${NS.RANKS.map(r => `<span class="cf-ladder-chip ${r.tier === info.tier ? 'on' : ''}">${r.tier}</span>`).join('')}</div>
      </div>
      <div class="cf-rank-actions">
        <button data-nav="rank">排名</button><button data-nav="mission">我的战绩</button><button data-nav="checkin">赛季印记</button>
      </div>
      <div class="cf-rank-gifts">
        <button data-nav="checkin">奖励</button><button data-nav="activity">荣誉勋章</button><button data-nav="rank">赛季印记</button>
      </div>`;
  }

  function renderHome() {
    const s = NS.save.stats || {};
    const ch = NS.Eco.char();
    const chB = ch.bonus || { armor: 0, speed: 0 };
    const cardD = NS.Eco.deco ? NS.Eco.deco('card') : null;
    const lookChips = ['head', 'face', 'back', 'ring', 'bracelet', 'charm'].map(k => {
      const d = NS.Eco.deco ? NS.Eco.deco(k) : null;
      if (!d) return '';
      const c = NS.DECO_CATS.find(x => x.id === k) || { icon: '✦' };
      return `<span style="border-color:${d.color}77;color:${d.color}"><i>${c.icon}</i>${d.name}</span>`;
    }).join('');
    const namecard = cardD ? `<div class="cf-namecard" style="border-color:${cardD.color};background:linear-gradient(90deg, ${cardD.color}66, rgba(8, 20, 48, .25))"><span>${NS.save.name || '战士'}</span><em>${cardD.name}</em></div>` : '';
    const bags = [1, 2, 3, 4, 5, 6, 7].map(k => `<button data-bag="${k}" class="${k === cfBag ? 'on' : ''}">${k}</button>`).join('');
    const itemTab = cfEquipTab === 'item';
    const equipBody = itemTab
      ? `<div class="cf-items">${[['防弹衣', 'AC +100', '⛨'], ['防弹头盔', 'HS-01', '⛑'], ['C4 爆破装置', '爆破模式', '✹'], ['高爆手雷', '× 1', '✚'], ['连杀徽章', '荣耀', '★']].map(([a, b, c]) => `<div class="cf-item"><i>${c}</i><span>${a}</span><b>${b}</b></div>`).join('')}</div><div class="cf-autosave"><i>▣</i>功能道具自动生效</div>`
      : `<div class="cf-bag-tabs">${bags}</div>
         <div class="cf-wcards" id="cf-wcards">${bagInnerHtml()}</div>
         <div class="cf-throw" id="cf-throw">${throwSlotsHtml()}</div>
         <div class="cf-autosave"><i>▣</i>背包自动保存 · 当前背包 ${cfBag}</div>`;
    return `
    <div class="cf-home">
      <aside class="cf-left">
        <div class="cf-equip cf-panel">
          <div class="cf-tabs">
            <button data-eqt="equip" class="${itemTab ? '' : 'on'}">装备信息</button>
            <button data-eqt="item" class="${itemTab ? 'on' : ''}">功能道具</button>
          </div>
          ${equipBody}
        </div>
        <div class="cf-team cf-panel">
          <div class="cf-team-head"><span>组队 (0/5)</span><button data-act="findteam">寻找队友</button><button data-act="recruit">招募队友</button></div>
          <div class="cf-team-slots">${teamSlotsHtml()}</div>
        </div>
        <div class="cf-reward-bar"><span>奖励道具待确认</span><b>3 ▸</b></div>
      </aside>

      <section class="cf-center">
        <div class="cf-char-head"><i>✦</i><b style="color:${ch.color}">${ch.name}</b><em>· ${ch.rarity} · ${ch.en}</em></div>
        ${namecard}
        <div class="cf-char-links"><button data-nav="chars">更换角色</button><button data-nav="decos">服饰装饰</button></div>
        ${lookChips ? `<div class="cf-look-chips">${lookChips}</div>` : ''}
        <div class="cf-holo"></div>
        <div class="cf-stage-shadow"></div>
        <canvas id="cf-stage"></canvas>
        <div class="cf-team-tags">
          <button class="cf-tag ${cfTeam === 'b' ? 'on' : ''}" data-cfteam="b"><i>◆</i>潜伏者</button>
          <button class="cf-tag ${cfTeam === 'a' ? 'on' : ''}" data-cfteam="a"><i>◆</i>保卫者</button>
        </div>
        <div class="cf-char-meta"><span>角色 · ${ch.name}</span><span>${ch.rarity}</span><span>护甲 +${chB.armor || 0} / 移速 +${Math.round((chB.speed || 0) * 100)}%</span><span>战绩 ${s.kills || 0} 杀 / ${s.wins || 0} 胜</span></div>
      </section>

      <aside class="cf-right">
        <div class="cf-rank cf-panel">
          <div class="cf-tabs cf-rtabs">
            <button data-rt="rank" class="${cfRankTab === 'rank' ? 'on' : ''}">我的排位信息</button>
            <button data-rt="clan" class="${cfRankTab === 'clan' ? 'on' : ''}">战队排位信息</button>
            <button data-rt="detail" class="${cfRankTab === 'detail' ? 'on' : ''}">详细信息</button>
          </div>
          <div class="cf-rank-body" id="cf-rank-body">${rankBodyHtml()}</div>
        </div>
        <div class="cf-match">
          <div class="cf-match-box" id="cf-match-box">
            <span class="cf-mb-tag">${matchMeta().tag}</span>
            <div class="cf-mb-name">${matchMeta().name}</div>
            <div class="cf-mb-map">${matchMeta().sub}</div>
            <button class="cf-mb-arrow">▾</button>
          </div>
          <button class="cf-match-go" id="cf-match-go">匹配</button>
        </div>
        <div class="cf-right-links">
          <button data-nav="mode">全部模式</button>
          <button data-nav="activity">版本活动</button>
        </div>
      </aside>
    </div>`;
  }

  function bindHome(el) {
    el.querySelectorAll('[data-bag]').forEach(b => b.addEventListener('click', () => {
      cfBag = +b.dataset.bag;
      el.querySelectorAll('[data-bag]').forEach(x => x.classList.toggle('on', +x.dataset.bag === cfBag));
      const wc = $('cf-wcards'); if (wc) wc.innerHTML = bagInnerHtml();
      const as = el.querySelector('.cf-autosave'); if (as) as.innerHTML = '<i>▣</i>背包自动保存 · 当前背包 ' + cfBag;
    }));
    el.querySelectorAll('[data-eqt]').forEach(b => b.addEventListener('click', () => { cfEquipTab = b.dataset.eqt; UI.show('home'); }));
    el.querySelectorAll('[data-rt]').forEach(b => b.addEventListener('click', () => {
      cfRankTab = b.dataset.rt;
      el.querySelectorAll('[data-rt]').forEach(x => x.classList.toggle('on', x.dataset.rt === cfRankTab));
      const rb = $('cf-rank-body'); if (rb) rb.innerHTML = rankBodyHtml();
    }));
    el.querySelectorAll('[data-cfteam]').forEach(b => b.addEventListener('click', () => {
      cfTeam = b.dataset.cfteam;
      el.querySelectorAll('[data-cfteam]').forEach(x => x.classList.toggle('on', x.dataset.cfteam === cfTeam));
      stageSetTeam(cfTeam);
    }));
    el.querySelectorAll('.cf-wcard').forEach(c => c.addEventListener('click', () => UI.show('arsenal')));
    const box = $('cf-match-box');
    if (box) box.addEventListener('click', openModePick);
    const go = $('cf-match-go');
    if (go) go.addEventListener('click', () => {
      if (go.disabled) return;
      go.textContent = '匹配中'; go.disabled = true;
      if (NS.Audio.click) NS.Audio.click();
      setTimeout(() => NS.startMatch(cfMatchMode, cfMatchMap || undefined), 380);
    });
    stage3DInit($('cf-stage'));
  }

  function openModePick() {
    const mp = $('cf-modepick'); if (!mp) return;
    const modeItems = Object.values(NS.MODES).map(m => `<div class="cf-mp-item ${m.id === cfMatchMode ? 'on' : ''}" data-mpm="${m.id}"><b><i>${m.icon}</i>${m.name}</b><span>${m.desc}</span></div>`).join('');
    const curMap = cfMatchMap || 'dust';
    const mapItems = Object.keys(NS.MAPS).map(k => `<button class="cf-mp-map ${k === curMap ? 'on' : ''}" data-mpmap="${k}">${NS.MAPS[k].name}</button>`).join('');
    mp.innerHTML = `<div class="cf-modal-panel">
      <div class="cf-modal-title">选择模式与地图</div>
      <div class="cf-mp-grid">${modeItems}</div>
      <div class="cf-mp-maps"><span>地图</span>${mapItems}</div>
      <button class="cf-modal-close">关闭</button>
    </div>`;
    mp.style.display = 'flex';
    mp.querySelectorAll('[data-mpm]').forEach(it => it.addEventListener('click', () => {
      cfMatchMode = it.dataset.mpm; closeModePick(); UI.show('home');
    }));
    mp.querySelectorAll('[data-mpmap]').forEach(it => it.addEventListener('click', () => {
      cfMatchMap = it.dataset.mpmap; closeModePick(); UI.show('home');
    }));
    mp.querySelector('.cf-modal-close').onclick = closeModePick;
    mp.onclick = (e) => { if (e.target === mp) closeModePick(); };
  }
  function closeModePick() { const mp = $('cf-modepick'); if (mp) mp.style.display = 'none'; }
  UI.openModePick = openModePick;

  function buildTicker() {
    const tr = $('cf-ticker-track'); if (!tr) return;
    const heroes = NS.weaponList.filter(w => w.isHero).map(w => w.name);
    const chars = (NS.CHARACTERS || []).map(c => c.name);
    const names = ['夜刃', '孤狼', '刀锋', '疾风', '冷月', '战狼', '烈火', '幽灵', '铁血', '雷霆'];
    const maps = Object.keys(NS.MAPS).map(k => NS.MAPS[k].name);
    const msgs = [];
    for (let i = 0; i < 6; i++) {
      if (i % 2 === 0) msgs.push(`<span>恭喜 <b>${NS.pick(names)}${NS.rndInt(10, 99)}</b> 在 幸运抽奖 中获得 <em>${NS.pick(heroes)}</em></span>`);
      else if (i % 4 === 1 && chars.length) msgs.push(`<span>恭喜 <b>${NS.pick(names)}${NS.rndInt(10, 99)}</b> 解锁英雄角色 <em>${NS.pick(chars)}</em>，闪耀战场！</span>`);
      else msgs.push(`<span>系统：<b>${NS.pick(names)}${NS.rndInt(10, 99)}</b> 在 ${NS.pick(maps)} 完成 ${NS.rndInt(3, 9)} 连杀，主宰战场！</span>`);
    }
    const row = msgs.join('');
    tr.innerHTML = row + row;
  }

  /* ---------- 商城 / 通行证 / 赛事中心 ---------- */
  function renderShop() {
    const list = NS.weaponList.slice().sort((a, b) => b.rarity - a.rarity || NS.hash32(a.id) - NS.hash32(b.id)).slice(0, 24);
    const price = (r) => [1200, 2600, 5200, 9800, 16800, 28800][r] || 1200;
    const items = list.map(w => {
      const r = NS.RARITY[w.rarity];
      const owned = NS.Eco.hasWeapon(w.id);
      return `<div class="cf-shop-item" style="border-color:${r.color}55">
        <div class="cf-shop-art" style="color:${r.color}">${GUN_SVG[w.cat] || GUN_SVG.rifle}</div>
        <div class="cf-shop-name" style="color:${r.color}">${w.name}</div>
        <div class="cf-shop-type">${r.name} · ${CAT_LABEL[w.cat]}</div>
        <div class="cf-shop-price">${NS.fmt(price(w.rarity))} 金币</div>
        <button class="cf-shop-buy" data-buy="${w.id}" data-price="${price(w.rarity)}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : '购买'}</button>
      </div>`;
    }).join('');
    const chars = NS.CHARACTERS.slice(0, 8).map(c => {
      const owned = NS.Eco.hasChar(c.id);
      const p = c.rarity === '命运级' ? 3880 : 2880;
      return `<div class="cf-shop-item" style="border-color:${c.color}55">
        <div class="cf-shop-art cf-shop-ava" style="background:radial-gradient(circle at 35% 28%, ${c.accent}, ${c.color} 62%, #08142c)">${c.name.slice(0, 1)}</div>
        <div class="cf-shop-name" style="color:${c.color}">${c.name}</div>
        <div class="cf-shop-type">${c.rarity} · ${c.en}</div>
        <div class="cf-shop-price">${NS.fmt(p)} 钻石</div>
        <button class="cf-shop-buy" data-buychar="${c.id}" data-price="${p}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : '购买'}</button>
      </div>`;
    }).join('');
    const decos = NS.DECOS.filter(d => d.rarity >= 3).slice(0, 12).map(d => {
      const owned = NS.Eco.hasDeco(d.id);
      const p = d.rarity >= 4 ? 1880 : 980;
      const cat = NS.DECO_CATS.find(c => c.id === d.cat);
      return `<div class="cf-shop-item" style="border-color:${d.color}55">
        <div class="cf-shop-art cf-shop-deco" style="color:${d.color}"><i>${cat ? cat.icon : '✦'}</i></div>
        <div class="cf-shop-name" style="color:${d.color}">${d.name}</div>
        <div class="cf-shop-type">${cat ? cat.name : ''} · ${NS.RARITY[d.rarity].name}</div>
        <div class="cf-shop-price">${NS.fmt(p)} 金币</div>
        <button class="cf-shop-buy" data-buydeco="${d.id}" data-price="${p}" ${owned ? 'disabled' : ''}>${owned ? '已拥有' : '购买'}</button>
      </div>`;
    }).join('');
    return `<div class="cf-shop-bar"><span>今日热卖 · 稀有以上武器限时上架</span><b>金币 <i>${NS.fmt(NS.save.gp)}</i></b></div><div class="cf-shop-grid">${items}</div>
      <div class="cf-shop-bar"><span>英雄角色 · 命运级 / 英雄级角色永久上架</span><b>钻石 <i>${NS.fmt(NS.save.diamond)}</i></b></div><div class="cf-shop-grid">${chars}</div>
      <div class="cf-shop-bar"><span>极品装饰 · 头饰 / 面饰 / 背饰 / 挂饰与专属外观</span><b>金币 <i>${NS.fmt(NS.save.gp)}</i></b></div><div class="cf-shop-grid">${decos}</div>`;
  }
  function bindShop(el) {
    el.querySelectorAll('[data-buychar]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.buychar, p = +b.dataset.price, c = NS.charMap[id];
      if (!c || NS.Eco.hasChar(id)) return;
      if (!NS.Eco.spendDiamond(p)) { UI.toast('钻石不足，先去打几局吧'); return; }
      NS.save.characters[id] = { owned: 1 }; NS.saveSave(NS.save);
      UI.toast('购买成功：' + c.name);
      if (NS.Audio.gacha) NS.Audio.gacha(3);
      UI.show('shop');
    }));
    el.querySelectorAll('[data-buydeco]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.buydeco, p = +b.dataset.price, d = NS.decoMap[id];
      if (!d || NS.Eco.hasDeco(id)) return;
      if (!NS.Eco.spendGp(p)) { UI.toast('金币不足，先去打几局吧'); return; }
      NS.save.decos[id] = { owned: 1 }; NS.saveSave(NS.save);
      UI.toast('购买成功：' + d.name);
      if (NS.Audio.gacha) NS.Audio.gacha(3);
      UI.show('shop');
    }));
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.buy, price = +b.dataset.price, w = NS.weapons[id];
      if (!w || NS.Eco.hasWeapon(id)) return;
      if (!NS.Eco.spendGp(price)) { UI.toast('金币不足，先去打几局吧'); return; }
      NS.save.weapons[id] = { owned: 1, upgrade: 0 };
      NS.saveSave(NS.save);
      UI.toast('购买成功：' + w.name);
      if (NS.Audio.gacha) NS.Audio.gacha(3);
      UI.show('shop');
    }));
  }

  function renderPass() {
    const passLv = 30 + (NS.save.level || 1);
    let tiers = '';
    for (let i = 1; i <= 10; i++) {
      const lvNeed = i * 5, done = passLv >= lvNeed, claimed = !!cfPassClaimed[i];
      const reward = i % 5 === 0 ? '英雄武器箱' : (i % 2 === 0 ? '钻石 ' + (i * 10) : '金币 ' + (i * 300));
      tiers += `<div class="cf-pass-cell ${done ? 'done' : ''} ${claimed ? 'claimed' : ''}">
        <div class="cf-pc-lv">Lv.${lvNeed}</div>
        <div class="cf-pc-ico">${i % 5 === 0 ? '★' : '◆'}</div>
        <div class="cf-pc-rw">${reward}</div>
        <button data-pass="${i}" ${!done || claimed ? 'disabled' : ''}>${claimed ? '已领取' : (done ? '领取' : '未解锁')}</button>
      </div>`;
    }
    const frac = (passLv % 5) / 5;
    return `<div class="cf-pass-head">
        <div class="cf-pass-lv"><b>${passLv}</b><span>通行证等级</span></div>
        <div class="cf-pass-info"><b>火线通行证 · 第 1 赛季</b><p>完成每日任务与对局获取通行证经验，解锁专属武器、金币与钻石奖励。</p>
          <div class="cf-pass-prog"><i style="width:${Math.round((frac || 1) * 100)}%"></i></div>
          <span>每 5 级解锁一档奖励，当前进度 ${(frac * 5).toFixed(1)} / 5</span></div>
        <div class="cf-pass-badge">精英<br>通行证</div>
      </div>
      <div class="cf-pass-track">${tiers}</div>`;
  }
  function bindPass(el) {
    el.querySelectorAll('[data-pass]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.pass;
      if (i % 5 === 0) NS.Eco.addGp(2000);
      else if (i % 2 === 0) NS.Eco.addDiamond(i * 10);
      else NS.Eco.addGp(i * 300);
      cfPassClaimed[i] = true;
      NS.saveSave(NS.save);
      if (NS.Audio.gacha) NS.Audio.gacha(2);
      UI.toast('通行证奖励已领取！');
      UI.show('pass');
    }));
  }

  function renderEvent() {
    const events = [
      { n: '城市争霸赛 S1', d: '5v5 爆破模式 · 周末开启，冠军独享英雄武器', s: '报名中', c: '#ffd166' },
      { n: '生化生存挑战', d: '坚持 5 分钟，赢取限定称号与钻石奖励', s: '进行中', c: '#8cf24d' },
      { n: '狙击之王邀请赛', d: '狙击枪限定 · 1v1 巅峰对决', s: '即将开始', c: '#4da3ff' },
      { n: '刀战擂台', d: '近战武器白刃战 · 连胜奖励翻倍', s: '报名中', c: '#ff8a5c' },
    ];
    return `<div class="cf-event-grid">${events.map(e => `<div class="cf-event-card">
        <div class="cf-ev-banner"><i>CF</i><span style="color:${e.c}">${e.s}</span></div>
        <b>${e.n}</b><p>${e.d}</p>
        <button data-ev="${e.n}">立即报名</button>
      </div>`).join('')}</div>`;
  }
  function bindEvent(el) {
    el.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => UI.toast('已报名：' + b.dataset.ev + '（赛事系统筹备中）')));
  }

  /* ---------- 大厅 3D 角色展示 ---------- */
  let stage3D = null;
  function stageSetTeam(team) {
    if (!stage3D) return;
    const warm = team === 'b';
    if (stage3D.rim) stage3D.rim.color.setHex(warm ? 0xff9a4a : 0x4da8ff);
    if (stage3D.rim2) stage3D.rim2.color.setHex(warm ? 0xffc070 : 0x66c2ff);
    if (stage3D.ring) stage3D.ring.material.color.setHex(warm ? 0xffa040 : 0x3fa8ff);
  }
  function stage3DDispose() {
    if (!stage3D) return;
    cancelAnimationFrame(stage3D.raf);
    clearTimeout(stage3D.fallback);
    if (stage3D.onResize) window.removeEventListener('resize', stage3D.onResize);
    try { stage3D.renderer.dispose(); } catch (e) {}
    stage3D = null;
  }
  function stage3DInit(canvas, charId, opts) {
    if (!canvas || !window.THREE) return;
    stage3DDispose();
    const noDeco = !!(opts && opts.noDeco);
    const cid = charId || (NS.Eco && NS.Eco.char ? NS.Eco.char().id : '') || 'judgement';
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    const scene = new T.Scene();
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 40);
    cam.position.set(0, 1.12, 4.9); cam.lookAt(0, 1.0, 0);
    scene.add(new T.HemisphereLight(0x9cc4ff, 0x141c30, 1.05));
    const key = new T.DirectionalLight(0xfff1df, 2.0); key.position.set(2.4, 3.6, 3.6); scene.add(key);
    const rim = new T.DirectionalLight(0xff9a4a, 2.4); rim.position.set(-2.8, 2.6, -2.4); scene.add(rim);
    const rim2 = new T.DirectionalLight(0x66b8ff, 1.1); rim2.position.set(2.6, 1.4, -2.8); scene.add(rim2);
    const fill = new T.DirectionalLight(0xbfd8ff, 0.7); fill.position.set(-1.6, 1.2, 3.0); scene.add(fill);
    const ring = new T.Mesh(new T.RingGeometry(0.66, 0.78, 72), new T.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.015; scene.add(ring);
    const ring2 = new T.Mesh(new T.RingGeometry(0.9, 0.93, 72), new T.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.35, side: T.DoubleSide, depthWrite: false }));
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.012; scene.add(ring2);
    const grp = new T.Group(); scene.add(grp);
    const decoGrp = new T.Group(); grp.add(decoGrp);
    const token = {};
    stage3D = { renderer, scene, cam, grp, decoGrp, canvas, raf: 0, model: null, t: 0, rim, rim2, ring, ring2, token, fallback: 0, onResize: null, baseRot: Math.PI / 2 + 0.32, charId: cid };
    // 角色外观：服饰装饰（头饰 / 面饰 / 背饰 / 戒指 / 手环 / 挂饰）+ 角色主题光环色
    try {
      // 角色页展示“角色本体外形”：不叠加账号级服饰（大翅膀等会遮住各角色专属头饰/背饰）
      const dg = (!noDeco && NS.Models3D && NS.Models3D.buildLookDecos) ? NS.Models3D.buildLookDecos(NS.save.look || {}) : null;
      if (dg) decoGrp.add(dg);
    } catch (e) {}
    const chStage = (NS.charMap && NS.charMap[cid]) || (NS.Eco && NS.Eco.char ? NS.Eco.char() : null);
    if (chStage && chStage.color) ring2.material.color.set(chStage.color);
    const place = (m) => {
      if (!stage3D || stage3D.token !== token) return;
      if (stage3D.model) grp.remove(stage3D.model);
      m.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(m);
      const size = box.getSize(new T.Vector3());
      const s = 2.08 / (size.y || 1.8);
      m.scale.setScalar(s);
      const c = box.getCenter(new T.Vector3());
      m.position.set(-c.x * s, -box.min.y * s, -c.z * s);
      grp.add(m);
      stage3D.model = m;
    };
    if (NS.Models3D && NS.Models3D.loadSoldierGltf) {
      NS.Models3D.loadSoldierGltf('assets/models/soldier.glb', (holder) => {
        if (!holder || !stage3D || stage3D.token !== token) return;
        const cl = holder.clone(true);
        try { if (NS.Models3D.stylizeSoldier) NS.Models3D.stylizeSoldier(cl, 'lobby_' + cid, cfTeam, cid); } catch (e) {}
        place(cl);
        clearTimeout(stage3D.fallback);
      });
    }
    stage3D.fallback = setTimeout(() => {
      if (stage3D && stage3D.token === token && !stage3D.model && NS.Models3D && NS.Models3D.buildSoldier) place(NS.Models3D.buildSoldier('b'));
    }, 900);
    const resize = () => {
      if (!stage3D) return;
      const w = canvas.clientWidth || 480, h = canvas.clientHeight || 620;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
    };
    resize();
    stage3D.onResize = resize;
    window.addEventListener('resize', resize);
    stageSetTeam(cfTeam);
    let last = 0;
    const loop = (ts) => {
      if (!stage3D || stage3D.token !== token) return;
      const dt = Math.min(0.05, (ts - last) / 1000 || 0.016); last = ts;
      stage3D.t += dt;
      const t = stage3D.t;
      if (stage3D.model) {
        stage3D.model.rotation.y = stage3D.baseRot + Math.sin(t * 0.5) * 0.48;
        stage3D.model.position.y = Math.sin(t * 1.4) * 0.01;
        decoGrp.rotation.y = stage3D.model.rotation.y;
        decoGrp.position.y = stage3D.model.position.y;
      }
      ring.rotation.z = t * 0.35;
      ring.material.opacity = 0.42 + Math.sin(t * 2.2) * 0.16;
      ring2.rotation.z = -t * 0.22;
      renderer.render(scene, cam);
      stage3D.raf = requestAnimationFrame(loop);
    };
    stage3D.raf = requestAnimationFrame(loop);
  }

  /* ---------- 英雄角色 ---------- */
  function renderChars() {
    const cur = NS.Eco.char();
    const curB = cur.bonus || { armor: 0, speed: 0 };
    const cards = NS.CHARACTERS.map(c => {
      const owned = NS.Eco.hasChar(c.id);
      const eq = cur.id === c.id;
      const b = c.bonus || { armor: 0, speed: 0 };
      return `<div class="cf-charcard ${eq ? 'on' : ''}" data-char="${c.id}" style="--ca:${c.color};--cb:${c.accent};border-color:${eq ? c.color : c.color + '44'}">
        <div class="cf-cc-top">
          <div class="cf-char-ava" style="background:radial-gradient(circle at 35% 28%, ${c.accent}, ${c.color} 62%, #08142c)">${c.name.slice(0, 1)}</div>
          <div class="cf-cc-id">
            <b style="color:${c.color}">${c.name}</b>
            <span class="cf-cc-en">${c.en}</span>
            <em class="cf-cc-rar ${c.rarity === '命运级' ? 'destiny' : ''}">${c.rarity}</em>
          </div>
        </div>
        <p class="cf-cc-desc">${c.desc}</p>
        <div class="cf-cc-traits">${(c.traits || []).map(t => `<span>${t}</span>`).join('')}</div>
        <div class="cf-cc-bonus"><span>护甲加成 <b>+${b.armor || 0}</b></span><span>移速加成 <b>+${Math.round((b.speed || 0) * 100)}%</b></span></div>
        <button class="cf-cc-btn" data-setchar="${c.id}" ${eq ? 'disabled' : ''}>${eq ? '当前使用' : (owned ? '装备角色' : '未拥有')}</button>
      </div>`;
    }).join('');
    return `<div class="cf-chars-stage">
        <canvas id="cf-char-stage"></canvas>
        <div class="cf-chars-stage-tip"><b style="color:${cur.color}">${cur.name}</b><em>${cur.en}</em><span>${cur.rarity} · ${(cur.traits || []).slice(0, 3).join(' / ')}</span></div>
      </div>
      <div class="cf-cur-char" style="border-color:${cur.color}66">
        <div class="cf-cur-ava" style="background:radial-gradient(circle at 35% 28%, ${cur.accent}, ${cur.color} 62%, #08142c)">${cur.name.slice(0, 1)}</div>
        <div class="cf-cur-info">
          <span class="cf-cur-tag">当前角色</span>
          <b style="color:${cur.color}">${cur.name} <i>${cur.en}</i></b>
          <p>${cur.desc}</p>
          <div class="cf-cc-traits">${(cur.traits || []).map(t => `<span>${t}</span>`).join('')}</div>
        </div>
        <div class="cf-cur-bonus">
          <div><span>护甲上限</span><b>${100 + (curB.armor || 0)}</b></div>
          <div><span>移速加成</span><b>+${Math.round((curB.speed || 0) * 100)}%</b></div>
          <div><span>角色品质</span><b>${cur.rarity}</b></div>
          <div><span>角色数量</span><b>${NS.CHARACTERS.length}</b></div>
        </div>
      </div>
      <div class="cf-char-grid">${cards}</div>`;
  }
  function bindChars(el) {
    const st = $('cf-char-stage');
    if (st) { const cur0 = NS.Eco.char(); stage3DInit(st, cur0 && cur0.id, { noDeco: true }); }
    el.querySelectorAll('[data-setchar]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.setchar;
      if (!NS.Eco.hasChar(id)) { UI.toast('该角色尚未拥有'); return; }
      if (NS.Eco.setChar(id)) {
        if (NS.Audio.gacha) NS.Audio.gacha(2);
        UI.toast('已切换角色：' + NS.charMap[id].name);
        UI.show('chars');
      }
    }));
  }

  /* ---------- 服饰装饰 ---------- */
  let decoCat = 'head';
  function renderDecos() {
    const cat = NS.DECO_CATS.find(c => c.id === decoCat) || NS.DECO_CATS[0];
    const list = NS.DECOS.filter(d => d.cat === cat.id);
    const eqCount = NS.DECO_CATS.filter(c => NS.Eco.deco(c.id)).length;
    const tabs = NS.DECO_CATS.map(c => {
      const eq = NS.Eco.deco(c.id);
      return `<button class="cat-tab ${c.id === cat.id ? 'active' : ''} ${eq ? 'has-on' : ''}" data-dcat="${c.id}"><i>${c.icon}</i>${c.name}${eq ? '<em>已佩戴</em>' : ''}</button>`;
    }).join('');
    const cards = list.map(d => {
      const r = NS.RARITY[d.rarity] || NS.RARITY[1];
      const cur = NS.Eco.deco(d.cat);
      const eq = !!cur && cur.id === d.id;
      const owned = NS.Eco.hasDeco(d.id);
      return `<div class="cf-deco-card ${eq ? 'on' : ''}" style="--dc:${d.color};border-color:${eq ? d.color : d.color + '44'}">
        <div class="cf-dc-art" style="color:${d.color}"><i>${cat.icon}</i></div>
        <div class="cf-dc-top"><b style="color:${d.color}">${d.name}</b><span class="cf-dc-rar" style="background:${r.color}">${r.name}</span></div>
        <p class="cf-dc-desc">${d.desc}</p>
        <button class="cf-dc-btn" data-deco="${d.id}" ${!owned ? 'disabled' : ''}>${eq ? '卸下' : (owned ? '佩戴' : '未拥有')}</button>
      </div>`;
    }).join('');
    return `<div class="cf-deco-head">
        <div class="cf-deco-title"><b>我的装扮</b><span>已佩戴 <i>${eqCount}</i> / ${NS.DECO_CATS.length} 项 · 头饰 / 面饰 / 背饰 / 戒指 / 手环 / 挂饰会实时出现在角色大厅，挂饰还会挂在枪身；喷漆 / 名片 / 击杀图标 / 聊天气泡 / 头像框用于大厅与战场展示。</span></div>
      </div>
      <div class="cat-tabs cf-deco-tabs">${tabs}</div>
      <div class="cf-deco-grid">${cards}</div>`;
  }
  function bindDecos(el) {
    el.querySelectorAll('[data-dcat]').forEach(b => b.addEventListener('click', () => {
      decoCat = b.dataset.dcat;
      UI.show('decos');
    }));
    el.querySelectorAll('[data-deco]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.deco;
      if (b.disabled) { UI.toast('该装饰尚未拥有'); return; }
      if (NS.Eco.toggleDeco(id)) {
        const d = NS.decoMap[id];
        const on = NS.save.look[d.cat] === id;
        if (NS.Audio.click) NS.Audio.click();
        UI.toast((on ? '已佩戴：' : '已卸下：') + d.name);
        UI.show('decos');
      }
    }));
  }

  /* ---------- 模式选择 ---------- */
  function renderMode() {
    const cards = Object.values(NS.MODES).map(m => {
      const tag = m.zombie ? '生化生存' : (m.bomb ? '下包 / 拆包' : (m.team ? '团队对抗' : '个人混战'));
      const goal = m.goal === 'kill' ? ('目标 ' + m.goalVal + ' 击杀') : (m.zombie ? '存活到时间结束' : '回合制');
      return `
      <div class="mode-card mode-${m.id}" data-mode="${m.id}">
        <div class="mode-icon">${m.icon}</div>
        <div class="mode-name">${m.name}</div>
        <div class="mode-desc">${m.desc}</div>
        <div class="mode-meta"><span>${tag}</span><span>${goal}</span></div>
        <div class="mode-go">进入战场 ▸</div>
      </div>`;
    }).join('');
    return `<h2>选择模式</h2><div class="mode-grid">${cards}</div>`;
  }
  function bindMode(el) {
    el.querySelectorAll('.mode-card').forEach(c => c.addEventListener('click', () => {
      NS.startMatch(c.dataset.mode);
    }));
  }

  /* ---------- 个人仓库（CF 端游仓库页复刻） ---------- */
  const WH_ICON = {
    gear: '<svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2zm0 2.1a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/><path d="M10.7 2h2.6l.4 2.2 1.3.8 2.1-.8 1.3 2.3-1.6 1.5v1.6l1.6 1.5-1.3 2.3-2.1-.8-1.3.8-.4 2.2h-2.6l-.4-2.2-1.3-.8-2.1.8-1.3-2.3 1.6-1.5V10l-1.6-1.5 1.3-2.3 2.1.8 1.3-.8.4-2.2z" opacity=".8"/></svg>',
    view: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="5.4"/><path d="M14.7 14.7L20 20"/></svg>'
  };
  let whBag = 1, whSideTab = 'bag', whMainTab = 'weapon', whCatTab = 'all', whSortKey = 'default', whQuery = '', whSel = null;
  let armory3D = null;             // 3D 预览渲染器（详情弹窗）
  const WH_BLUE = ['star', 'butterfly', 'inferno', 'pluto', 'aurora'];
  const WH_PURPLE = ['death', 'blackknight', 'longxiao', 'shadow', 'shura'];
  const WH_SIDE = [['bag', '背包'], ['char', '角色'], ['item', '功能道具'], ['hall', '展厅']];
  const WH_MAIN = [['weapon', '武器'], ['char', '角色'], ['item', '道具'], ['stash', '暂存箱'], ['market', '交易所'], ['museum', '火线珍藏馆'], ['showroom', '展厅']];
  const WH_CATS = [['all', '全部'], ['primary', '主武器'], ['secondary', '副武器'], ['melee', '近身武器'], ['throw', '投掷武器']];

  function whInCat(w, tab) {
    if (tab === 'all') return true;
    if (tab === 'primary') return w.cat === 'rifle' || w.cat === 'sniper' || w.cat === 'smg' || w.cat === 'shotgun' || w.cat === 'mg';
    if (tab === 'secondary') return w.cat === 'pistol';
    if (tab === 'melee') return w.cat === 'melee';
    if (tab === 'throw') return w.cat === 'grenade';
    return true;
  }
  function whLevel(w) { return 3 + Math.round((w.dmg || 30) / 6) + (w.flagship ? 2 : 0); }
  function whPal(w) { return WH_PURPLE.indexOf(w.sig) >= 0 ? ' r-purple' : (WH_BLUE.indexOf(w.sig) >= 0 ? ' r-blue' : ''); }
  function whBagSlots(k) {
    if (k === 1) {
      const lo = NS.save.loadout;
      if (!NS.save.nades) NS.save.nades = NS.weaponList.filter(w => w.cat === 'grenade').slice(0, 3).map(w => w.id);
      return { primary: lo.primary, secondary: lo.secondary, melee: lo.melee, nades: NS.save.nades };
    }
    const sets = NS.save.bagSets || (NS.save.bagSets = {});
    if (!sets[k]) {
      const b = bagWeapons(k);
      sets[k] = { primary: b.primary && b.primary.id, secondary: b.secondary && b.secondary.id, melee: b.melee && b.melee.id, nades: (NS.save.nades || []).slice() };
    }
    return sets[k];
  }
  function whThumbCanvas(id, cls, w2, h2) {
    return `<canvas class="${cls || 'wh-thumb'}" data-thumb="${id}" width="${w2 || 360}" height="${h2 || 140}"></canvas>`;
  }
  function whBadgesHtml(w) {
    const r = NS.RARITY[w.rarity] || NS.RARITY[0];
    let h = `<i class="wh-badge" style="color:${r.color};border-color:${r.color}" title="${r.name}">${r.short}</i>`;
    if (w.flagship) h += `<i class="wh-badge wh-b-v" title="英雄级 V 标">V</i>`;
    h += w.isHero ? `<i class="wh-badge wh-b-h" title="英雄级">★</i>` : `<i class="wh-badge wh-b-s" title="制式装备">制</i>`;
    return h;
  }
  function whLeftBagHtml() {
    const b = whBagSlots(whBag);
    const rows = [['primary', '主武器'], ['secondary', '副武器'], ['melee', '近身武器']].map(function (p) {
      const w = b[p[0]] && NS.weapons[b[p[0]]];
      if (!w) return `<div class="wh-lcard empty"><span class="wh-lcard-empty">${p[1]} · 未装备<br><em>选中右侧武器点击「装备」</em></span></div>`;
      const r = NS.RARITY[w.rarity] || NS.RARITY[0];
      return `<div class="wh-lcard" data-wid="${w.id}">
        <div class="wh-lcard-name">${w.name}</div>
        <div class="wh-lcard-art">${whThumbCanvas(w.id, 'wh-lthumb', 380, 150)}</div>
        <div class="wh-lbadges">${whBadgesHtml(w)}</div>
        <div class="wh-lcard-foot"><span class="wh-lcat">${CAT_LABEL[w.cat] || ''}</span><b class="wh-plus">+${whLevel(w)}</b></div>
        <button class="wh-unbind" data-unbind="${p[0]}">解除</button>
      </div>`;
    }).join('');
    const nades = (b.nades || []).slice(0, 3);
    while (nades.length < 3) nades.push(null);
    const nhtml = nades.map(function (id, i) {
      const w = id && NS.weapons[id];
      return `<div class="wh-ncard${w ? '' : ' empty'}" data-nslot="${i}">
        ${w ? `<span class="wh-ncard-name">${w.name}</span><div class="wh-ncard-art">${whThumbCanvas(w.id, 'wh-nthumb', 220, 130)}</div><button class="wh-unbind wh-unbind-s" data-nunbind="${i}">解除</button>` : '<span class="wh-ncard-empty">投掷位</span>'}
      </div>`;
    }).join('');
    return `<div class="wh-lpanel">${rows}<div class="wh-nades">${nhtml}</div>
      <div class="wh-lpanel-foot"><button class="wh-allunbind" data-act="unbindall">全部解除</button></div></div>`;
  }
  function whLeftOtherHtml() {
    if (whSideTab === 'char') {
      const c = NS.Eco.char();
      const n = Object.keys(NS.save.characters || {}).length;
      return `<div class="wh-lpanel"><div class="wh-info-card">
        <div class="wh-info-title">当前出战角色</div>
        <div class="wh-info-name" style="color:${c.color}">${c.name}<em>${c.en || ''}</em></div>
        <div class="wh-info-traits">${(c.traits || []).map(t => `<span>${t}</span>`).join('')}</div>
        <div class="wh-info-desc">${c.desc || ''}</div>
        <div class="wh-info-line">护甲加成 <b>+${(c.bonus && c.bonus.armor) || 0}</b></div>
        <div class="wh-info-line">移速加成 <b>+${Math.round(((c.bonus && c.bonus.speed) || 0) * 100)}%</b></div>
        <div class="wh-info-line">已拥有英雄角色 <b>${n}</b> / ${(NS.CHARACTERS || []).length}</div>
        <button class="wh-linkbtn" data-goto="chars">前往角色页更换 ▸</button>
      </div></div>`;
    }
    if (whSideTab === 'item') {
      const items = [['复活币', 12 + NS.save.level * 2, '阵亡后可原地复活一次'], ['拆弹器', 6 + Math.floor(NS.save.level / 2), '拆弹时间缩短 20%'], ['防弹衣', 18 + NS.save.level, '开局护甲 +25'], ['闪光护目镜', 9 + NS.save.level, '闪光致盲时间 -30%'], ['步枪弹匣', 14 + NS.save.level, '主武器弹匣 +1']];
      return `<div class="wh-lpanel"><div class="wh-info-card">
        <div class="wh-info-title">功能道具</div>
        ${items.map(it => `<div class="wh-item-row"><span class="wh-item-ic">◆</span><div><b>${it[0]}</b><em>${it[2]}</em></div><span class="wh-item-n">×${it[1]}</span></div>`).join('')}
        <button class="wh-linkbtn" data-goto="shop">前往商城补给 ▸</button>
      </div></div>`;
    }
    return `<div class="wh-lpanel"><div class="wh-info-card">
      <div class="wh-info-title">展厅</div>
      <div class="wh-info-desc">展厅用于陈列你的稀有武器与角色搭配。当前已收藏英雄级武器 <b>${NS.weaponList.filter(w => w.flagship && NS.Eco.hasWeapon(w.id)).length}</b> 把。</div>
      <div class="wh-placeholder"><span>展台布景筹备中</span></div>
      <button class="wh-linkbtn" data-goto="decos">前往装饰页 ▸</button>
    </div></div>`;
  }
  function whPaintLeft() {
    const host = $('wh-leftbody'); if (!host) return;
    host.innerHTML = whSideTab === 'bag' ? whLeftBagHtml() : whLeftOtherHtml();
    whFillThumbs();
  }
  function whGridList() {
    const q = whQuery.trim().toLowerCase();
    let list = NS.weaponList.filter(w => NS.Eco.hasWeapon(w.id) && whInCat(w, whCatTab));
    if (q) list = list.filter(w => w.name.toLowerCase().indexOf(q) >= 0 || (CAT_LABEL[w.cat] || '').indexOf(q) >= 0 || w.id.toLowerCase().indexOf(q) >= 0);
    list = list.slice();
    if (whSortKey === 'rarity') list.sort((a, b) => (b.rarity - a.rarity) || (b.dmg - a.dmg));
    else if (whSortKey === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'zh-Hans-CN'));
    else if (whSortKey === 'cat') list.sort((a, b) => NS.CAT_ORDER.indexOf(a.cat) - NS.CAT_ORDER.indexOf(b.cat));
    else list.sort((a, b) => ((b.flagship ? 1 : 0) - (a.flagship ? 1 : 0)) || (b.rarity - a.rarity));
    return list;
  }
  function whGridHtml() {
    const list = whGridList();
    const b = whBagSlots(whBag);
    if (!whSel || !list.some(w => w.id === whSel)) whSel = list[0] ? list[0].id : null;
    const cards = list.map(function (w) {
      const eq = b.primary === w.id || b.secondary === w.id || b.melee === w.id;
      const r = NS.RARITY[w.rarity] || NS.RARITY[0];
      const s = NS.save.weapons[w.id] || {};
      return `<div class="wh-card${whPal(w)}${whSel === w.id ? ' sel' : ''}${eq ? ' eq' : ''}" data-id="${w.id}" title="${w.name}">
        <div class="wh-card-name"><i class="wh-dot" style="background:${r.color}"></i>${w.name}</div>
        <div class="wh-card-art">${whThumbCanvas(w.id, 'wh-thumb', 340, 140)}</div>
        ${eq ? '<span class="wh-eqtag">已装备</span>' : ''}
        <div class="wh-card-foot"><span class="wh-ccat">${CAT_LABEL[w.cat] || ''}</span><b class="wh-plus">+${whLevel(w)}</b></div>
        <span class="wh-qty">${s.count || 1}</span>
        <div class="wh-card-ops">
          <button class="wh-op" data-op="equip" data-id="${w.id}" title="${eq ? '已装备' : '装备'}"${eq ? ' disabled' : ''}>${WH_ICON.gear}</button>
          <button class="wh-op" data-op="view" data-id="${w.id}" title="查看详情">${WH_ICON.view}</button>
        </div>
      </div>`;
    }).join('');
    return cards || `<div class="wh-empty">没有符合条件的武器</div>`;
  }
  function whRenderGrid() {
    const g = $('wh-grid'); if (!g) return;
    g.innerHTML = whGridHtml();
    const c = $('wh-count'); if (c) c.textContent = '共 ' + g.querySelectorAll('.wh-card').length + ' 件';
    whFillThumbs();
  }
  function whMainOtherHtml() {
    const map = {
      char: ['角色仓库', '英雄级角色拥有专属护甲与移速加成，可在角色页更换出战角色。', 'chars', '前往角色页'],
      item: ['道具仓库', '功能道具与补给品可在商城购买，战斗中自动生效。', 'shop', '前往商城'],
      stash: ['暂存箱', '抽奖与活动获得的物品会先进入暂存箱，再领取到仓库。', 'gacha', '前往幸运抽奖'],
      market: ['交易所', '交易所即将开放，敬请期待。', '', ''],
      museum: ['火线珍藏馆', '收藏全部英雄级武器即可点亮珍藏馆图鉴。', 'shop', '前往商城'],
      showroom: ['展厅', '展厅展示你的稀有武器与角色搭配。', 'decos', '前往装饰页']
    };
    const m = map[whMainTab] || map.market;
    return `<div class="wh-otherbox"><div class="wh-other-title">${m[0]}</div><div class="wh-other-desc">${m[1]}</div>${m[2] ? `<button class="wh-linkbtn" data-goto="${m[2]}">${m[3]} ▸</button>` : ''}</div>`;
  }
  function whRenderMain() {
    const g = $('wh-grid'), other = $('wh-other');
    const showWeapon = whMainTab === 'weapon';
    if (g) g.style.display = showWeapon ? '' : 'none';
    if (other) { other.style.display = showWeapon ? 'none' : ''; other.innerHTML = showWeapon ? '' : whMainOtherHtml(); }
    const ct = document.querySelector('#screen .wh-ctabs'), sr = document.querySelector('#screen .wh-search');
    if (ct) ct.style.display = showWeapon ? '' : 'none';
    if (sr) sr.style.display = showWeapon ? '' : 'none';
    if (showWeapon) whRenderGrid();
  }
  function renderArsenal() {
    if (!whSel) whSel = NS.save.loadout.primary;
    const sideTabs = WH_SIDE.map(s => `<button class="${whSideTab === s[0] ? 'on' : ''}" data-sidetab="${s[0]}">${s[1]}</button>`).join('');
    const nums = [1, 2, 3, 4, 5, 6, 7].map(n => `<button class="wh-num${whBag === n ? ' on' : ''}" data-bag="${n}">${n}</button>`).join('');
    const mTabs = WH_MAIN.map(t => `<button class="${whMainTab === t[0] ? 'on' : ''}" data-mtab="${t[0]}">${t[1]}</button>`).join('');
    const cTabs = WH_CATS.map(c => `<button class="${whCatTab === c[0] ? 'on' : ''}" data-ctab="${c[0]}">${c[1]}</button>`).join('');
    return `<div class="wh">
      <aside class="wh-left">
        <div class="wh-ltabs">${sideTabs}</div>
        <div class="wh-bagnums">
          <span class="wh-ghost">❖</span>
          <div class="wh-nums">${nums}</div>
          <span class="wh-arrows"><i>▲</i><i>▼</i></span>
          <button class="wh-special" data-act="special">特有效果</button>
        </div>
        <div class="wh-leftbody" id="wh-leftbody"></div>
      </aside>
      <section class="wh-main">
        <div class="wh-topline">
          <span class="wh-banner"><b>成长武器!</b> 怀旧庆典打折活动！！怀旧道具半价优惠！！<em>[点击查看打折商品]</em></span>
          <span class="wh-topright" data-goto="event">赛事中心</span>
        </div>
        <div class="wh-mtabs">${mTabs}<span class="wh-mtabs-r"><button class="wh-blue" data-act="cloud">云仓库</button><button class="wh-blue" data-act="vault">私人金库</button></span></div>
        <div class="wh-ctabs">${cTabs}
          <span class="wh-sortwrap">
            <select id="wh-sort" title="排序方式">
              <option value="default"${whSortKey === 'default' ? ' selected' : ''}>默认排序</option>
              <option value="rarity"${whSortKey === 'rarity' ? ' selected' : ''}>按品质排序</option>
              <option value="name"${whSortKey === 'name' ? ' selected' : ''}>按名称排序</option>
              <option value="cat"${whSortKey === 'cat' ? ' selected' : ''}>按类别排序</option>
            </select>
            <button class="wh-sq" data-act="view" title="卡片视图">▦</button>
            <button class="wh-sq" data-act="list" title="排列视图">⇅</button>
          </span>
        </div>
        <div class="wh-search">
          <div class="wh-sinput">${WH_ICON.view}<input id="wh-q" type="text" placeholder="请输入武器名称搜索" value="${(whQuery || '').replace(/"/g, '&quot;')}" autocomplete="off"></div>
          <span class="wh-count" id="wh-count">共 0 件</span>
        </div>
        <div class="wh-grid" id="wh-grid"></div>
        <div class="wh-other" id="wh-other" style="display:none"></div>
        <div class="wh-bottombar">
          <button data-act="exp">转换为经验值</button>
          <button data-act="vault2">金库保管</button>
          <button data-act="repair">全部修理</button>
          <button data-act="del">选择删除</button>
        </div>
      </section>
      <div class="wh-modal" id="wh-modal" style="display:none"></div>
    </div>`;
  }
  function whEquip(id) {
    const w = NS.weapons[id]; if (!w) return;
    if (!NS.Eco.hasWeapon(id)) { UI.toast('该武器尚未拥有，去商城或抽奖获取吧'); return; }
    if (w.cat === 'grenade') {
      const b = whBagSlots(whBag);
      const nl = (b.nades || []).slice(0, 3);
      while (nl.length < 3) nl.push(null);
      let idx = nl.indexOf(id);
      if (idx < 0) idx = nl.indexOf(null);
      if (idx < 0) idx = 0;
      nl[idx] = id;
      b.nades = nl;
      if (whBag === 1) NS.save.nades = nl;
      NS.saveSave(NS.save);
      UI.toast('已装备 ' + w.name + ' 到 ' + whBag + ' 号背包投掷位');
      whPaintLeft(); whRenderGrid();
      const mx0 = $('wh-modal'); if (mx0 && mx0.style.display !== 'none') whCloseView();
      return;
    }
    const slot = w.cat === 'melee' ? 'melee' : w.cat === 'pistol' ? 'secondary' : 'primary';
    if (whBag === 1) NS.Eco.setLoadout(slot, id);
    else { whBagSlots(whBag)[slot] = id; NS.saveSave(NS.save); }
    UI.toast('已装备 ' + w.name + ' 到 ' + whBag + ' 号背包');
    whPaintLeft(); whRenderGrid();
    const mx = $('wh-modal'); if (mx && mx.style.display !== 'none') whCloseView();
  }
  function whUnbind(slot) {
    const b = whBagSlots(whBag);
    const cur = b[slot]; if (!cur) return;
    const nm = NS.weapons[cur] ? NS.weapons[cur].name : '';
    if (whBag === 1) {
      const def = { primary: 'm4a1', secondary: 'glock', melee: 'knife' }[slot];
      if (cur === def) { UI.toast('该位置已是制式装备'); return; }
      NS.Eco.setLoadout(slot, def);
      UI.toast('已解除 ' + nm + '，换回制式装备');
    } else {
      b[slot] = null; NS.saveSave(NS.save);
      UI.toast('已解除 ' + nm);
    }
    whPaintLeft(); whRenderGrid();
  }
  function whUnbindNade(i) {
    const b = whBagSlots(whBag);
    if (!b.nades || !b.nades[i]) return;
    b.nades[i] = null; NS.saveSave(NS.save);
    UI.toast('已解除投掷武器');
    whPaintLeft(); whRenderGrid();
  }
  function whOpenView(id) {
    const w = NS.weapons[id]; if (!w) return;
    const m = $('wh-modal'); if (!m) return;
    m.innerHTML = `<div class="wh-modal-box">
      <div class="wh-modal-head"><b style="color:${(NS.RARITY[w.rarity] || NS.RARITY[0]).color}">${w.name}</b><span class="wh-modal-cat">${NS.CAT_BASE[w.cat].name}${w.isHero ? ' · 英雄级' : ''}</span><button class="wh-modal-x" data-act="closeview">✕</button></div>
      <div class="wh-modal-body">
        <div class="wh-modal-3d"><canvas id="armory-canvas"></canvas><div class="armory-3d-hint">自动旋转展示 · 点击右侧装备</div></div>
        <div class="wh-modal-info armory-info" id="armory-info"></div>
      </div>
      <div class="wh-modal-foot">
        <button class="wh-linkbtn" data-op="equip" data-id="${w.id}">装备到 ${whBag} 号背包</button>
        <button class="wh-linkbtn ghost" data-act="closeview">关闭</button>
      </div>
    </div>`;
    m.style.display = 'flex';
    armory3DInit($('armory-canvas'));
    armory3DShow(id);
    renderArmoryInfo(id);
  }
  function whCloseView() {
    const m = $('wh-modal'); if (m) { m.style.display = 'none'; m.innerHTML = ''; }
    armory3DDispose();
  }
  function whAct(act) {
    if (act === 'closeview') { whCloseView(); return; }
    if (act === 'unbindall') {
      const b = whBagSlots(whBag);
      if (whBag === 1) {
        b.primary = 'm4a1'; b.secondary = 'glock'; b.melee = 'knife';
        NS.Eco.setLoadout('primary', 'm4a1'); NS.Eco.setLoadout('secondary', 'glock'); NS.Eco.setLoadout('melee', 'knife');
      } else { b.primary = null; b.secondary = null; b.melee = null; NS.saveSave(NS.save); }
      UI.toast('已全部解除');
      whPaintLeft(); whRenderGrid();
      return;
    }
    const msg = {
      special: '特有效果：英雄级武器专属特效已全部开启',
      cloud: '云仓库：跨端同步已开启，仓库数据已云端备份',
      vault: '私人金库：已开启，可存放珍稀武器',
      exp: '转换为经验值：当前无可分解武器（英雄级体验卡不可分解）',
      vault2: '金库保管：暂无选中武器需要保管',
      repair: '全部修理完成，所有装备耐久已恢复至 100%',
      del: '选择删除：先点击卡片选中，再点击底部按钮操作',
      view: '当前为卡片视图',
      list: '当前为默认排列'
    }[act];
    if (msg) UI.toast(msg);
  }
  /* ---------- 仓库卡片缩略图（离屏 WebGL 批量渲染枪模） ---------- */
  let whThumb = null, whThumbQueue = [], whThumbBusy = false;
  const whThumbCache = {};
  function whThumbReady() {
    if (whThumb) return whThumb;
    if (!window.THREE || !NS.Models3D) return null;
    const T = window.THREE;
    const c = document.createElement('canvas');
    const renderer = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1); renderer.setSize(340, 140, false);
    renderer.setClearColor(0x000000, 0);
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
    const scene = new T.Scene();
    scene.add(new T.AmbientLight(0xcfe0ff, 1.15));
    const key = new T.DirectionalLight(0xfff2e0, 2.15); key.position.set(3, 5, 4); scene.add(key);
    const rim = new T.DirectionalLight(0x8fb4ff, 1.25); rim.position.set(-3, 1, -3); scene.add(rim);
    const under = new T.DirectionalLight(0xffd090, 0.8); under.position.set(0, -2, 2); scene.add(under);
    const cam = new T.PerspectiveCamera(30, 340 / 140, 0.05, 60); cam.position.set(0, 0.06, 3.45);
    whThumb = { renderer, scene, cam, c };
    return whThumb;
  }
  function whPaintThumb(id) {
    const th = whThumbReady(); const w = NS.weapons[id];
    if (!th || !w) return null;
    const T = window.THREE;
    const m = NS.Models3D.buildGun(w);
    const box = new T.Box3().setFromObject(m);
    const size = box.getSize(new T.Vector3());
    const ry = w.cat === 'melee' ? 0.16 : (w.cat === 'grenade' ? 0.30 : (w.cat === 'pistol' ? 0.40 : 0.52));
    const rz = w.cat === 'melee' ? 0.20 : 0.05;
    // 按相机视野把旋转后的投影尺寸居中放大：长枪尽量占满卡片，手枪/匕首/手雷不被上下裁切
    const visH = 2 * 3.45 * Math.tan(15 * Math.PI / 180), visW = visH * (340 / 140);
    const projW = Math.abs(size.x * Math.cos(ry)) + Math.abs(size.z * Math.sin(ry));
    const projH = size.y + projW * 0.16;
    const s = Math.min(visW * 0.9 / Math.max(projW, 1e-4), visH * 0.78 / Math.max(projH, 1e-4));
    m.scale.setScalar(s);
    const c = box.getCenter(new T.Vector3());
    m.position.set(-c.x * s, -c.y * s, -c.z * s);
    m.rotation.y = ry;
    m.rotation.z = rz;
    th.scene.add(m);
    th.renderer.render(th.scene, th.cam);
    const url = th.c.toDataURL('image/png');
    th.scene.remove(m);
    return url;
  }
  function whFillThumbs() {
    document.querySelectorAll('canvas[data-thumb]').forEach(function (cv) {
      const id = cv.dataset.thumb;
      if (whThumbCache[id]) { whDrawThumb(cv, whThumbCache[id]); return; }
      const has = whThumbQueue.some(q => q.id === id);
      if (!has) whThumbQueue.push({ id });
      cv.dataset.queued = '1';
    });
    whKickThumbs();
  }
  function whDrawThumb(cv, url) {
    const img = new Image();
    img.onload = function () { try { const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height); } catch (e) { } };
    img.src = url;
  }
  function whKickThumbs() {
    if (whThumbBusy) return;
    if (!whThumbQueue.length) return;
    whThumbBusy = true;
    const step = function () {
      const job = whThumbQueue.shift();
      if (!job) { whThumbBusy = false; return; }
      try {
        if (whThumbCache[job.id]) {
          document.querySelectorAll('canvas[data-thumb="' + job.id + '"]').forEach(cv => whDrawThumb(cv, whThumbCache[job.id]));
        } else {
          const url = whPaintThumb(job.id);
          if (url) {
            whThumbCache[job.id] = url;
            document.querySelectorAll('canvas[data-thumb="' + job.id + '"]').forEach(cv => whDrawThumb(cv, url));
          }
        }
      } catch (e) { }
      setTimeout(step, 12);
    };
    setTimeout(step, 12);
  }
  function bindArsenal(el) {
    if (armory3D && !document.body.contains(armory3D.canvas)) armory3DDispose();
    const root = el.querySelector('.wh'); if (!root) return;
    root.addEventListener('click', function (e) {
      const t = e.target; if (!t || !t.closest) return;
      const st = t.closest('[data-sidetab]');
      if (st) { whSideTab = st.dataset.sidetab; root.querySelectorAll('[data-sidetab]').forEach(b => b.classList.toggle('on', b === st)); whPaintLeft(); return; }
      const nb = t.closest('[data-bag]');
      if (nb) { whBag = +nb.dataset.bag; root.querySelectorAll('[data-bag]').forEach(b => b.classList.toggle('on', b === nb)); whPaintLeft(); whRenderGrid(); return; }
      const mt = t.closest('[data-mtab]');
      if (mt) { whMainTab = mt.dataset.mtab; root.querySelectorAll('[data-mtab]').forEach(b => b.classList.toggle('on', b === mt)); whRenderMain(); return; }
      const ct = t.closest('[data-ctab]');
      if (ct) { whCatTab = ct.dataset.ctab; root.querySelectorAll('[data-ctab]').forEach(b => b.classList.toggle('on', b === ct)); whRenderGrid(); return; }
      const ub = t.closest('[data-unbind]');
      if (ub) { e.stopPropagation(); whUnbind(ub.dataset.unbind); return; }
      const nu = t.closest('[data-nunbind]');
      if (nu) { e.stopPropagation(); whUnbindNade(+nu.dataset.nunbind); return; }
      const eqb = t.closest('[data-op="equip"]');
      if (eqb) { e.stopPropagation(); if (!eqb.disabled) whEquip(eqb.dataset.id); return; }
      const vwb = t.closest('[data-op="view"]');
      if (vwb) { e.stopPropagation(); whOpenView(vwb.dataset.id); return; }
      const actEl = t.closest('[data-act]');
      if (actEl) { whAct(actEl.dataset.act); return; }
      const go = t.closest('[data-goto]');
      if (go) { UI.show(go.dataset.goto); return; }
      const card = t.closest('.wh-card[data-id]');
      if (card) {
        whSel = card.dataset.id;
        root.querySelectorAll('.wh-card').forEach(c => c.classList.toggle('sel', c.dataset.id === whSel));
        return;
      }
    });
    root.addEventListener('dblclick', function (e) {
      const card = e.target.closest ? e.target.closest('.wh-card[data-id]') : null;
      if (card) whOpenView(card.dataset.id);
    });
    const sel = root.querySelector('#wh-sort');
    if (sel) sel.addEventListener('change', function () { whSortKey = sel.value; whRenderGrid(); });
    const q = root.querySelector('#wh-q');
    if (q) q.addEventListener('input', function () { whQuery = q.value; whRenderGrid(); });
    whPaintLeft();
    whRenderMain();
  }

  /* ---------- 仓库详情 3D 预览 ---------- */
  function armory3DInit(canvas) {
    if (!canvas || !window.THREE || !NS.Models3D) return;
    if (armory3D && armory3D.canvas === canvas) return;
    if (armory3D) armory3DDispose();
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x0b1c40, 1);
    const scene = new T.Scene();
    scene.add(new T.AmbientLight(0xcfe0ff, 1.2));
    const key = new T.DirectionalLight(0xfff2e0, 2.1); key.position.set(3, 5, 4); scene.add(key);
    const rim = new T.DirectionalLight(0x8fb4ff, 1.2); rim.position.set(-3, 1, -3); scene.add(rim);
    const under = new T.DirectionalLight(0xffd090, 0.75); under.position.set(0, -2, 2); scene.add(under);
    const cam = new T.PerspectiveCamera(45, 1, 0.05, 60);
    cam.position.set(0, 0.08, 1.9);
    armory3D = { renderer, scene, cam, model: null, canvas, raf: 0, composer: null };
    if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
      try {
        armory3D.composer = new T.EffectComposer(renderer);
        armory3D.composer.addPass(new T.RenderPass(scene, cam));
        armory3D.composer.addPass(new T.UnrealBloomPass(new T.Vector2(420, 300), 0.7, 0.5, 0.9));
      } catch (e) { armory3D.composer = null; }
    }
    let lw = 0, lh = 0;
    function fit() {
      const w = canvas.clientWidth || 420, h = canvas.clientHeight || 300;
      if (w === lw && h === lh) return;
      lw = w; lh = h;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      if (armory3D && armory3D.composer) armory3D.composer.setSize(w, h);
    }
    fit();
    function loop() {
      if (!armory3D) return;
      fit();
      if (armory3D.model) armory3D.model.rotation.y += 0.008;
      if (armory3D.composer) armory3D.composer.render();
      else renderer.render(scene, cam);
      armory3D.raf = requestAnimationFrame(loop);
    }
    armory3D.raf = requestAnimationFrame(loop);
  }
  function armory3DShow(id) {
    if (!armory3D) return;
    const w = NS.weapons[id]; if (!w) return;
    if (armory3D.model) armory3D.scene.remove(armory3D.model);
    const T = window.THREE;
    const model = NS.Models3D.buildGun(w);
    const box = new T.Box3().setFromObject(model);
    const size = box.getSize(new T.Vector3());
    const max = Math.max(size.x, size.y, size.z) || 1;
    const fit = w.cat === 'melee' ? 1.55 : (w.cat === 'grenade' ? 1.15 : (w.cat === 'pistol' ? 1.5 : 2.1));
    const s = fit / max;
    model.scale.setScalar(s);
    const c = box.getCenter(new T.Vector3());
    model.position.set(-c.x * s, -c.y * s, -c.z * s);
    model.rotation.y = w.cat === 'melee' ? -0.22 : -0.7;
    armory3D.scene.add(model);
    armory3D.model = model;
  }
  function armory3DDispose() {
    if (!armory3D) return;
    cancelAnimationFrame(armory3D.raf);
    armory3D.renderer.dispose();
    armory3D = null;
  }
  function renderArmoryInfo(id) {
    const el = $('armory-info'); const w = NS.weapons[id];
    if (!el || !w) return;
    const r = NS.RARITY[w.rarity];
    const bar = (label, val, color) => `<div class="ai-bar"><span>${label}</span><div class="ai-track"><i style="width:${Math.max(4, Math.min(100, val))}%;background:${color}"></i></div></div>`;
    const acc = Math.max(5, 100 - (w.spread || 0) * 420);
    const skills = (w.skills || []).map(k => NS.SKILLS[k] ? `<div class="ai-skill"><b>${NS.SKILLS[k].icon} ${NS.SKILLS[k].name}</b><span>${NS.SKILLS[k].desc}</span></div>` : '').join('');
    el.innerHTML = `
      <div class="ai-head"><b style="color:${r.color}">${w.name}</b><span class="rarity" style="background:${r.color}">${r.name}</span></div>
      <div class="ai-cat">${NS.CAT_BASE[w.cat].name}${w.isHero ? ' · 英雄级' : ''}</div>
      <div class="ai-bars">
        ${bar('伤害', w.dmg / 50 * 100, '#ff7a4a')}
        ${bar('射速', w.rpm / 1100 * 100, '#ffd15a')}
        ${bar('精准', acc, '#5ad8ff')}
        ${bar('机动', Math.min(100, w.move * 92), '#6be07a')}
        ${bar('弹匣', (w.mag || 1) / 120 * 100, '#c89bff')}
      </div>
      <div class="ai-nums"><span>单发伤害 <b>${w.dmg}</b></span><span>射速 <b>${w.rpm}/分</b></span><span>弹匣 <b>${w.mag || '—'}</b></span><span>射程 <b>${w.range}m</b></span></div>
      ${skills ? '<div class="ai-skills">' + skills + '</div>' : '<div class="ai-desc">' + (w.desc || '') + '</div>'}`;
  }

  /* ---------- 抽奖 ---------- */
  let lastPull = null;
  function renderGacha() {
    const boxes = Object.values(NS.GACHA).map(b => {
      const cost = b.cost.gp ? `${NS.fmt(b.cost.gp)} 金币` : `${NS.fmt(b.cost.diamond)} 钻石`;
      const pity = NS.save.pity[b.pityKey] || 0;
      return `
        <div class="gacha-box">
          <div class="gb-name">${b.name}</div>
          <div class="gb-desc">${b.desc}</div>
          <div class="gb-cost">${cost}</div>
          <div class="gb-pity">保底进度 ${pity}/60</div>
          <button class="pull-btn" data-box="${b.pityKey}" data-n="1">单抽</button>
          <button class="pull-btn gold" data-box="${b.pityKey}" data-n="10">十连抽</button>
        </div>`;
    }).join('');
    let resHtml = '';
    if (lastPull) {
      resHtml = `<div class="pull-result"><h3>本次抽奖结果</h3><div class="pull-grid">${lastPull.map(r => {
        const c = NS.RARITY[r.rarity].color;
        return `<div class="pull-item" style="border-color:${c}"><div style="color:${c}">${r.weapon.name}</div><small>${r.rarity >= 3 ? '⭐英雄/传说' : NS.RARITY[r.rarity].name}${r.dup ? ' · 重复+' + r.refund + '金币' : ''}</small></div>`;
      }).join('')}</div></div>`;
    }
    return `<h2>武器补给</h2><div class="gacha-grid">${boxes}</div>${resHtml}`;
  }
  function bindGacha(el) {
    el.querySelectorAll('.pull-btn').forEach(b => b.addEventListener('click', () => {
      const key = b.dataset.box, n = +b.dataset.n;
      const res = NS.Eco.pull(key, n);
      if (!res) { UI.toast('货币不足，先去打几局吧'); return; }
      lastPull = res;
      const top = Math.max(...res.map(r => r.rarity));
      NS.Audio.gacha(top);
      NS.saveSave(NS.save);
      UI.show('gacha');
    }));
  }

  /* ---------- 签到 ---------- */
  function renderCheckin() {
    const day = NS.save.checkin.day, last = NS.save.checkin.last;
    const canClaim = last !== todayStr();
    const rewards = [
      ['500 金币', ''], ['800 金币', '◆5'], ['1000 金币', '◆10'], ['1500 金币', '◆15'],
      ['2000 金币', '◆20'], ['2500 金币', '◆30'], ['3000 金币', '✦英雄刀'],
    ];
    const grid = rewards.map((r, i) => {
      const claimed = i < day;
      const today = i === day && canClaim;
      return `<div class="ck ${claimed ? 'done' : today ? 'today' : ''}"><div>Day ${i + 1}</div><div>${r[0]}</div><div>${r[1]}</div></div>`;
    }).join('');
    return `<h2>每日签到</h2><p>已连续签到 ${day} 天</p><div class="ck-grid">${grid}</div>
      <button class="big-btn" id="ck-btn" ${canClaim ? '' : 'disabled'}>${canClaim ? '签到领奖' : '今日已签到'}</button>`;
  }
  function bindCheckin(el) {
    const b = el.querySelector('#ck-btn');
    if (b) b.addEventListener('click', () => { const r = NS.Eco.checkin(); if (r) { UI.toast('签到成功！获得 ' + (r.gp ? r.gp + '金币 ' : '') + (r.diamond ? r.diamond + '钻石' : '')); NS.saveSave(NS.save); UI.show('checkin'); } });
  }
  function todayStr() { const d = new Date(); return d.getFullYear() + '-' + NS.pad(d.getMonth() + 1) + '-' + NS.pad(d.getDate()); }

  /* ---------- 任务 ---------- */
  function renderMission() {
    NS.Eco.ensureMissions();
    const list = NS.save.missions.list.map(m => {
      const def = NS.MISSION_POOL.find(d => d.id === m.id);
      const pct = Math.min(100, (m.prog / def.need * 100) | 0);
      return `<div class="mission"><div>${def.name}</div><div class="bar"><i style="width:${pct}%"></i></div>
        <div>${m.prog}/${def.need} · 奖励 ${def.reward.gp ? def.reward.gp + '金币' : ''}${def.reward.diamond ? ' +' + def.reward.diamond + '◆' : ''}</div>
        <button class="mini-btn" data-claim="${m.id}" ${m.claimed || m.prog < def.need ? 'disabled' : ''}>${m.claimed ? '已领取' : '领取'}</button></div>`;
    }).join('');
    return `<h2>每日任务</h2><div class="mission-list">${list || '暂无任务'}</div>`;
  }
  function bindMission(el) {
    el.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
      const r = NS.Eco.claimMission(b.dataset.claim);
      if (r) { UI.toast('领取成功！+' + (r.gp || 0) + '金币' + (r.diamond ? ' +' + r.diamond + '◆' : '')); NS.saveSave(NS.save); UI.show('mission'); }
    }));
  }

  /* ---------- 活动 ---------- */
  function renderActivity() {
    const list = NS.ACTIVITIES.map(a => {
      const rec = NS.save.activities[a.id] || { prog: 0, claimed: false };
      let body = '';
      if (a.type === 'double') body = `<div class="act-tag">进行中</div>`;
      else body = `<div class="bar"><i style="width:${Math.min(100, rec.prog / a.need * 100)}%"></i></div><div>${rec.prog}/${a.need}</div>`;
      return `<div class="mission"><h4>${a.name}</h4><p>${a.desc}</p>${body}
        ${a.reward ? `<button class="mini-btn" data-claim="${a.id}" ${rec.claimed || (a.need && rec.prog < a.need) ? 'disabled' : ''}>${rec.claimed ? '已领取' : '领取'}</button>` : ''}</div>`;
    }).join('');
    return `<h2>限时活动</h2><div class="mission-list">${list}</div>`;
  }
  function bindActivity(el) {
    el.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
      const a = NS.Eco.claimActivity(b.dataset.claim);
      if (a) { UI.toast('活动奖励已到账！'); NS.saveSave(NS.save); UI.show('activity'); }
    }));
  }

  /* ---------- 排位 ---------- */
  function renderRank() {
    const info = NS.Eco.rankInfo();
    const rp = NS.save.rankPoints;
    const ladder = NS.RANKS.map(r => `<div class="rank-row ${r.tier === info.tier ? 'cur' : ''}" style="color:${r.color}">${r.tier} <span>${r.max === Infinity ? '∞' : r.max}</span></div>`).join('');
    return `<h2>排位模式</h2>
      <div class="rank-now" style="border-color:${info.color}"><div class="big-tier" style="color:${info.color}">${info.tier}</div><div>积分 ${rp}</div></div>
      <div class="rank-ladder">${ladder}</div>
      <p class="hint">进入「开战」选择排位模式，胜场 +28 积分，败场 -14 积分，冲击王者之巅！</p>`;
  }

  /* ---------- 结算 ---------- */
  UI.renderResult = function (res) {
    if (!res) return;
    const el = $('result');
    const kd = res.deaths ? (res.kills / res.deaths).toFixed(2) : String(res.kills);
    const modeName = NS.G && NS.MODES[NS.G.mode] ? NS.MODES[NS.G.mode].name : '对局';
    // 本局击杀王
    let mvpName = '你', mvpKills = res.kills;
    if (NS.G && NS.G.bots) for (const b of NS.G.bots) if ((b.kills || 0) > mvpKills) { mvpKills = b.kills; mvpName = b.name || '对手'; }
    const isMvp = mvpName === '你';
    const mvpHtml = mvpKills > 0 ? `<div class="r-mvp ${isMvp ? 'me' : ''}"><span>本局击杀王</span><b>${mvpName}</b><i>${mvpKills} 杀</i></div>` : '';
    el.innerHTML = `
      <div class="result-card ${res.won ? 'win' : 'lose'}">
        <div class="r-ribbon">${modeName} · 战斗结算</div>
        <div class="r-title">${res.won ? '胜 利' : '战 败'}</div>
        <div class="r-sub">${res.won ? 'MISSION COMPLETE · 佣兵凯旋' : 'MISSION FAILED · 整备再战'}</div>
        ${mvpHtml}
        <div class="r-stats">
          <div class="stat"><b>${res.kills}</b><span>击杀</span></div>
          <div class="stat"><b>${res.deaths}</b><span>死亡</span></div>
          <div class="stat"><b>${kd}</b><span>K/D</span></div>
          <div class="stat"><b>${res.headshots || 0}</b><span>爆头</span></div>
          <div class="stat"><b>${res.accuracy || 0}%</b><span>命中率</span></div>
          <div class="stat"><b>${res.gp}</b><span>金币</span></div>
          <div class="stat"><b>${res.diamond}</b><span>钻石</span></div>
        </div>
        <div class="r-reward">+${res.xp} 经验${res.leveled ? ' · ⬆️ 升级！' : ''}${res.rankChange ? ' · 排位 ' + (res.rankChange > 0 ? '+' : '') + res.rankChange : ''}${res.weekend ? ' · 周末双倍生效' : ''}</div>
        ${(function () { const sp = NS.Eco && NS.Eco.deco ? NS.Eco.deco('spray') : null; return sp && res.won ? `<div class="r-spray" style="color:${sp.color};border-color:${sp.color}66"><i>✎</i>${sp.name} · 胜利喷涂已留在战场</div>` : ''; })()}
        <div class="r-btns"><button class="big-btn" onclick="NS.startMatch('${NS.G ? NS.G.mode : 'tdm'}')">再来一局</button><button class="big-btn ghost" onclick="NS.endToLobby()">返回大厅</button></div>
      </div>`;
  };

  /* ---------- 击杀播报 ---------- */
  UI.killfeed = function (killer, victim, weapon, opt) {
    const el = $('killfeed'); if (!el) return;
    opt = opt || {};
    const d = document.createElement('div');
    d.className = 'kf' + (opt.ally ? ' ally' : '');
    const isMe = killer === '你';
    if (opt.hs) d.classList.add('head');
    const ki = (!opt.ally && NS.Eco && NS.Eco.deco) ? NS.Eco.deco('killicon') : null;
    const kiHtml = ki ? `<span class="k-ico" style="color:${ki.color}">✹</span>` : '';
    d.innerHTML = `${kiHtml}<span class="k">${killer}</span>${opt.hs ? '<span class="hs">爆头</span>' : ''}<span class="wpn">${weapon || '—'}</span><span class="v">${victim}</span>`;
    if (ki) d.style.borderRightColor = ki.color;
    if (isMe) d.style.borderRightColor = '#ffd166';
    el.appendChild(d);
    while (el.children.length > 6) el.removeChild(el.firstChild);
    setTimeout(() => { if (d.parentNode) d.parentNode.removeChild(d); }, 4200);
  };

  /* ---------- 回合横幅 ---------- */
  let bannerT = null;
  UI.banner = function (main, sub, cls, dur) {
    const el = $('banner'); if (!el) return;
    el.querySelector('.b-main').textContent = main || '';
    el.querySelector('.b-sub').textContent = sub || '';
    el.className = 'show ' + (cls || '');
    clearTimeout(bannerT);
    bannerT = setTimeout(() => { el.className = cls || ''; }, dur || 1800);
  };

  /* ---------- 连杀提示 ---------- */
  let streakT = null;
  UI.streak = function (n) {
    const el = $('streak'); if (!el) return;
    if (n < 2) return;
    const map = { 2: '双杀', 3: '三杀', 4: '四杀', 5: '五杀', 6: '六杀', 7: '七杀', 8: '八杀', 9: '九杀', 10: '十杀', 11: '超神', 12: '主宰战场' };
    const icon = n >= 10 ? '★ ' : n >= 5 ? '✦ ' : '';
    el.innerHTML = `<span class="st-ico">${icon}</span>${n} 连杀 <em>${map[n] || '战神降临'}</em>`;
    el.classList.remove('big'); void el.offsetWidth; if (n >= 5) el.classList.add('big');
    el.classList.add('show');
    clearTimeout(streakT);
    streakT = setTimeout(() => el.classList.remove('show'), 1700);
  };

  /* ---------- Tab 战绩面板（CF 端游风格：双方队伍 / 击杀 / 死亡 / 爆头 / 伤害） ---------- */
  function sbRows(arr, nameA) {
    const maxK = Math.max(1, ...arr.map(r => r.k));
    return arr.map(function (r, i) {
      const rank = i + 1;
      const cls = (r.me ? 'self ' : '') + (rank <= 3 ? 'top' + rank : '');
      return `<div class="sb-row ${cls}">
        <span class="sb-rank">${r.me ? '<i class="sb-star">★</i>' : rank}</span>
        <span class="sb-name">${r.name}${r.me ? '<em>你</em>' : ''}</span>
        <span class="sb-k">${r.k}</span>
        <span class="sb-d">${r.d}</span>
        <span class="sb-hs">${r.hs || 0}</span>
        <span class="sb-dmg">${r.dmg || 0}</span>
      </div>`;
    }).join('') || '<div class="sb-empty">暂无队员</div>';
  }
  UI.toggleScoreboard = function (G) {
    const el = $('scoreboard-panel'); if (!el || !G) return;
    const P = G.player;
    const bombOn = !!G.cfg.bomb, zOn = !!G.cfg.zombie;
    const nameA = zOn ? '人类' : (bombOn ? '潜伏者' : '保卫者'), nameB = zOn ? '幽灵' : (bombOn ? '保卫者' : '潜伏者');
    const head = `<div class="sb-row sb-head"><span class="sb-rank">#</span><span class="sb-name">玩家</span><span class="sb-k">击杀</span><span class="sb-d">死亡</span><span class="sb-hs">爆头</span><span class="sb-dmg">伤害</span></div>`;
    const meRow = { name: '你', k: P.kills || 0, d: P.deaths || 0, hs: P.headshots || 0, dmg: P.damageDealt || 0, me: true };
    let body = '';
    if (G.cfg.team) {
      const teamRows = (team) => {
        const arr = G.bots.filter(b => b.team === team && (zOn || b.kind !== 'zombie')).map(b => ({ name: (b.kind === 'zombie' ? '☠ ' : '') + (b.name || '敌人'), k: b.kills || 0, d: b.deaths || 0, hs: b.headshots || 0, dmg: b.dmgDealt || 0, me: false }));
        if (P.team === team) arr.push(meRow);
        arr.sort((a, b) => (b.k - a.k) || (b.dmg - a.dmg));
        return sbRows(arr, nameA);
      };
      body = `<div class="sb-cols">
        <div class="sb-team sb-team-a"><div class="sb-team-title ta"><span>${nameA}</span><b>${G.score.a}</b></div>${head}${teamRows('a')}</div>
        <div class="sb-team sb-team-b"><div class="sb-team-title tb"><span>${nameB}</span><b>${G.score.b}</b></div>${head}${teamRows('b')}</div>
      </div>`;
    } else {
      const arr = G.bots.filter(b => b.kind !== 'zombie' || b.team === 'b').map(b => ({ name: (b.kind === 'zombie' ? '☠ ' : '') + (b.name || '对手'), k: b.kills || 0, d: b.deaths || 0, hs: b.headshots || 0, dmg: b.dmgDealt || 0, me: false }));
      arr.push(meRow);
      arr.sort((a, b) => (b.k - a.k) || (b.dmg - a.dmg));
      body = `<div class="sb-team sb-single"><div class="sb-team-title ta"><span>${G.cfg.zombie ? '生化模式' : '个人竞技'} · 全员混战</span><b>${P.kills || 0}/${G.cfg.goalVal || 30}</b></div>${head}${sbRows(arr, nameA)}</div>`;
    }
    const modeName = NS.MODES[G.mode] ? NS.MODES[G.mode].name : '对局';
    const mapName = NS.MAPS[G.mapId] ? NS.MAPS[G.mapId].name : '';
    const timeStr = G.timeLeft > 0 ? NS.pad(Math.floor(G.timeLeft / 60)) + ':' + NS.pad(Math.floor(G.timeLeft % 60)) : '--:--';
    el.innerHTML = `<div class="sb-top"><span class="sb-title">战 绩 面 板</span><span class="sb-meta">${modeName} · ${mapName} · <b>${timeStr}</b></span></div>
      <div class="sb-hint">按住 <kbd>Tab</kbd> 查看 · 松开关闭</div>${body}`;
    el.style.display = 'block';
  };
  UI.hideScoreboard = function () {
    const el = $('scoreboard-panel'); if (el) el.style.display = 'none';
  };

  /* ---------- Toast ---------- */
  let toastT = null;
  UI.toast = function (msg) {
    const t = $('toast');
    const bub = NS.Eco && NS.Eco.deco ? NS.Eco.deco('bubble') : null;
    if (bub) { t.style.borderColor = bub.color; t.style.boxShadow = '0 0 .9em ' + bub.color + '88'; }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  };
  UI.hideToast = function () { $('toast').classList.remove('show'); };

  /* ---------- 伤害飘字（命中敌人在准星附近弹出数字，爆头/暴击金色） ---------- */
  UI.floatDamage = function (amount, head) {
    const layer = $('dmg-layer'); if (!layer) return;
    while (layer.children.length >= 22) layer.removeChild(layer.firstChild);
    const el = document.createElement('span');
    el.className = 'dmg-num' + (head ? ' head' : '');
    el.textContent = head ? (amount + '!') : String(amount);
    el.style.setProperty('--dx', Math.round((Math.random() * 2 - 1) * 46) + 'px');
    el.style.top = (50 + Math.round((Math.random() * 2 - 1) * 3)) + '%';
    layer.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 760);
  };

  /* 生化潜能：二选一面板（点击卡片或按 1/2 选择，Z/X 刷新） */
  UI.showPotential = function (p, side) {
    const el = $('potential-panel'); if (!el) return;
    const stage = $('pt-stage'); if (stage) stage.textContent = '第 ' + Math.min(4, p.step) + ' / 4 次 · ' + (side === 'zombie' ? '幽灵潜能' : '人类潜能');
    const rf = $('pt-refresh'); if (rf) rf.textContent = p.refreshes;
    const cards = el.querySelectorAll('.pt-card');
    for (let i = 0; i < cards.length; i++) {
      const c = p.choices[i], card = cards[i];
      if (!c) continue;
      const b = card.querySelector('b'), t = card.querySelector('p');
      if (b) b.textContent = c.name;
      if (t) t.textContent = c.desc;
      card.dataset.pid = c.id;
    }
    el.style.display = 'block';
  };
  UI.hidePotential = function () { const el = $('potential-panel'); if (el) el.style.display = 'none'; };
  (function bindPotential() {
    const bind = () => {
      const el = $('potential-panel'); if (!el || el.dataset.bound) return;
      el.dataset.bound = '1';
      el.querySelectorAll('.pt-card').forEach(card => {
        card.addEventListener('click', e => {
          if (e.target.classList.contains('pt-re')) return;
          NS.Modes.choosePotential(Number(card.dataset.i));
        });
        const re = card.querySelector('.pt-re');
        if (re) re.addEventListener('click', e => { e.stopPropagation(); NS.Modes.refreshPotential(Number(card.dataset.i)); });
      });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
  })();
})();
