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
    const nav = $('lobby-nav');
    // 用简洁的符号图标替代 emoji，提升统一感与质感
    const items = [
      ['home', '◈', '首页'], ['mode', '⚔', '开战'], ['arsenal', '⌖', '军械库'], ['gacha', '◇', '抽奖'],
      ['checkin', '◉', '签到'], ['mission', '▤', '任务'], ['activity', '✦', '活动'], ['rank', '♛', '排位'],
    ];
    nav.innerHTML = items.map(([k, ic, t]) => `<button data-nav="${k}"><span class="nav-ic">${ic}</span>${t}</button>`).join('');
    nav.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      UI.show(b.dataset.nav);
    });
    UI.show('home');
  };

  function topbar() {
    $('lobby-name').textContent = NS.save.name;
    $('lobby-level').textContent = 'Lv.' + NS.save.level + ' ' + NS.Eco.rankName();
    $('gp').textContent = NS.fmt(NS.save.gp);
    $('diamond').textContent = NS.fmt(NS.save.diamond);
    $('lobby-rank').textContent = NS.Eco.rankInfo().tier;
  }

  UI.show = function (screen) {
    topbar();
    document.querySelectorAll('#lobby-nav button').forEach(b => b.classList.toggle('active', b.dataset.nav === screen));
    const el = $('screen');
    const fn = {
      home: renderHome, mode: renderMode, arsenal: renderArsenal, gacha: renderGacha,
      checkin: renderCheckin, mission: renderMission, activity: renderActivity, rank: renderRank,
    }[screen] || renderHome;
    el.innerHTML = fn();
    if (screen === 'arsenal') bindArsenal(el);
    if (screen === 'gacha') bindGacha(el);
    if (screen === 'mode') bindMode(el);
    if (screen === 'home') bindHome(el);
    if (screen === 'checkin') bindCheckin(el);
    if (screen === 'mission') bindMission(el);
    if (screen === 'activity') bindActivity(el);
  };

  /* ---------- 首页 ---------- */
  function renderHome() {
    const s = NS.save.stats;
    const kd = s.deaths ? (s.kills / s.deaths).toFixed(2) : (s.kills ? s.kills.toFixed(2) : '0.00');
    const qm = Object.values(NS.MODES).map(m => {
      const tag = m.zombie ? '生存' : (m.team ? (m.bomb ? '爆破' : '对抗') : '混战');
      return `<div class="qm qm-${m.id}" data-mode="${m.id}"><i>${m.icon}</i><b>${m.name}</b><span>${tag}</span></div>`;
    }).join('');
    return `
      <div class="home">
        <div class="home-hero">
          <div class="hero-badge">CROSSFIRE · 佣兵战场</div>
          <h1 class="logo">穿越火线 <span>CROSSFIRE</span></h1>
          <div class="logo-sub">佣兵集合 · 战火重燃</div>
          <p class="tagline">第一人称射击 · 六大模式 · 百种武器 · 英雄级技能</p>
          <button class="big-btn" data-act="mode">开始游戏</button>
        </div>
        <div class="quick-modes">${qm}</div>
        <div class="stat-grid">
          <div class="stat"><b>${s.kills}</b><span>总击杀</span></div>
          <div class="stat"><b>${kd}</b><span>K/D</span></div>
          <div class="stat"><b>${s.wins}</b><span>胜场</span></div>
          <div class="stat"><b>${s.matches}</b><span>对局</span></div>
          <div class="stat"><b>${s.bestKills}</b><span>最高击杀</span></div>
        </div>
        <div class="home-actions">
          <button data-act="checkin">每日签到</button>
          <button data-act="gacha">武器补给</button>
          <button data-act="arsenal">军械库</button>
          <button data-act="rank">排位</button>
        </div>
        <div class="settings">
          <label>音量</label><input type="range" id="vol-slider" min="0" max="100" value="${Math.round(NS.save.settings.vol * 100)}">
        </div>
      </div>`;
  }
  function bindHome(el) {
    el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => UI.show(b.dataset.act)));
    el.querySelectorAll('.qm[data-mode]').forEach(b => b.addEventListener('click', () => NS.startMatch(b.dataset.mode)));
    const vs = el.querySelector('#vol-slider');
    if (vs) vs.addEventListener('input', () => { NS.save.settings.vol = vs.value / 100; NS.saveSave(NS.save); NS.Audio.setVol(NS.save.settings.vol); });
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

  /* ---------- 军械库 ---------- */
  let arsenalCat = 'rifle';
  let arsenalSel = null;           // 当前选中武器 id
  let armory3D = null;             // 3D 预览渲染器
  function renderArsenal() {
    const cats = NS.CAT_ORDER.map(c => `<button class="cat-tab" data-cat="${c}">${NS.CAT_BASE[c].name}</button>`).join('');
    const loadout = NS.save.loadout;
    return `
      <h2>军械库</h2>
      <div class="loadout-bar">
        <div class="slot"><span>主武器</span><b>${NS.weapons[loadout.primary].name}</b></div>
        <div class="slot"><span>副武器</span><b>${NS.weapons[loadout.secondary].name}</b></div>
        <div class="slot"><span>近战</span><b>${NS.weapons[loadout.melee].name}</b></div>
      </div>
      <div class="armory-preview">
        <canvas id="armory-canvas"></canvas>
        <div class="armory-3d-hint">点击下方武器查看 3D 外观 · 自动旋转</div>
        <div class="armory-info" id="armory-info"></div>
      </div>
      <div class="cat-tabs">${cats}</div>
      <div id="weapon-list"></div>`;
  }
  function weaponListHtml(cat) {
    const list = NS.weaponList.filter(w => w.cat === cat);
    const loadout = NS.save.loadout;
    return list.map(w => {
      const owned = NS.Eco.hasWeapon(w.id);
      const equipped = loadout.primary === w.id || loadout.secondary === w.id || loadout.melee === w.id;
      const slot = loadout.primary === w.id ? 'primary' : loadout.secondary === w.id ? 'secondary' : loadout.melee === w.id ? 'melee' : null;
      const r = NS.RARITY[w.rarity];
      const skills = (w.skills || []).map(s => NS.SKILLS[s] ? `<span class="skill" title="${NS.SKILLS[s].desc}">${NS.SKILLS[s].icon}${NS.SKILLS[s].name}</span>` : '').join('');
      return `
        <div class="wpn ${owned ? 'owned' : 'locked'} ${arsenalSel === w.id ? 'sel' : ''}" data-id="${w.id}">
          <div class="wpn-head">
            <span class="wpn-name" style="color:${r.color}">${w.name}</span>
            <span class="rarity" style="background:${r.color}">${r.name}</span>
          </div>
          <div class="wpn-stats">
            伤害${w.dmg} · 射速${w.rpm} · 弹匣${w.mag || '—'} · 精准${(100 - w.spread * 400 | 0)}%
          </div>
          <div class="wpn-skills">${skills || '<i>无技能</i>'}</div>
          <div class="wpn-foot">
            <button class="mini-btn" ${equipped ? 'disabled' : ''} data-equip="${w.id}" data-slot="${w.cat === 'melee' ? 'melee' : w.cat === 'pistol' ? 'secondary' : 'primary'}">${equipped ? '已装备' : (owned ? '装备' : '未拥有')}</button>
          </div>
        </div>`;
    }).join('');
  }
  function bindArsenal(el) {
    const wl = $('weapon-list');
    const render = () => { wl.innerHTML = weaponListHtml(arsenalCat); };
    el.querySelectorAll('.cat-tab').forEach(b => b.addEventListener('click', () => {
      arsenalCat = b.dataset.cat;
      el.querySelectorAll('.cat-tab').forEach(x => x.classList.toggle('active', x === b));
      render();
    }));
    el.querySelectorAll('.cat-tab')[0].classList.add('active');
    render();
    // 3D 预览
    armory3DInit($('armory-canvas'));
    const first = NS.weaponList.find(w => w.cat === arsenalCat);
    if (first) selectWeapon(first.id);
    // 点击卡片选中 → 3D 展示；点装备按钮 → 装备
    wl.addEventListener('click', (e) => {
      const eq = e.target.closest('[data-equip]');
      if (eq && !eq.disabled) {
        if (!NS.Eco.hasWeapon(eq.dataset.equip)) { UI.toast('该武器尚未拥有，去抽奖获取吧'); return; }
        NS.Eco.setLoadout(eq.dataset.slot, eq.dataset.equip);
        UI.toast('已装备 ' + NS.weapons[eq.dataset.equip].name);
        UI.show('arsenal');
        return;
      }
      const card = e.target.closest('.wpn[data-id]');
      if (card) selectWeapon(card.dataset.id);
    });
  }
  function selectWeapon(id) {
    arsenalSel = id;
    const wl = $('weapon-list');
    if (wl) wl.querySelectorAll('.wpn[data-id]').forEach(c => c.classList.toggle('sel', c.dataset.id === id));
    armory3DShow(id);
    renderArmoryInfo(id);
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

  /* ---------- 军械库 3D 武器预览 ---------- */
  function armory3DInit(canvas) {
    if (!canvas || !window.THREE || !NS.Models3D) return;
    if (armory3D && armory3D.canvas === canvas) return;
    if (armory3D) armory3DDispose();
    const T = window.THREE;
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new T.Scene();
    scene.add(new T.AmbientLight(0xffffff, 0.95));
    const key = new T.DirectionalLight(0xffffff, 1.5); key.position.set(3, 5, 4); scene.add(key);
    const rim = new T.DirectionalLight(0x8fb4ff, 0.9); rim.position.set(-3, 1, -3); scene.add(rim);
    const under = new T.DirectionalLight(0xffd090, 0.5); under.position.set(0, -2, 2); scene.add(under);
    const cam = new T.PerspectiveCamera(45, 1, 0.05, 60);
    cam.position.set(0, 0.25, 2.1);
    armory3D = { renderer, scene, cam, model: null, canvas, raf: 0, composer: null };
    // 泛光后处理：让发光能量纹路 / 英雄级光效更炫
    if (T.EffectComposer && T.UnrealBloomPass && T.RenderPass) {
      try {
        armory3D.composer = new T.EffectComposer(renderer);
        armory3D.composer.addPass(new T.RenderPass(scene, cam));
        armory3D.composer.addPass(new T.UnrealBloomPass(new T.Vector2(420, 300), 0.7, 0.5, 0.9));
      } catch (e) { armory3D.composer = null; }
    }
    function size() {
      const w = canvas.clientWidth || 420, h = canvas.clientHeight || 300;
      renderer.setSize(w, h, false);
      cam.aspect = w / h; cam.updateProjectionMatrix();
      if (armory3D.composer) armory3D.composer.setSize(w, h);
    }
    size();
    function loop() {
      if (!armory3D) return;
      if (armory3D.model) armory3D.model.rotation.y += 0.012;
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
    const s = 1.5 / max;
    model.scale.setScalar(s);
    const c = box.getCenter(new T.Vector3());
    model.position.set(-c.x * s, -c.y * s, -c.z * s);
    model.rotation.y = -0.7;
    armory3D.scene.add(model);
    armory3D.model = model;
  }
  function armory3DDispose() {
    if (!armory3D) return;
    cancelAnimationFrame(armory3D.raf);
    armory3D.renderer.dispose();
    armory3D = null;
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
      ['500 金币', ''], ['800 金币', '💎5'], ['1000 金币', '💎10'], ['1500 金币', '💎15'],
      ['2000 金币', '💎20'], ['2500 金币', '💎30'], ['3000 金币', '🔪英雄刀'],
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
        <div>${m.prog}/${def.need} · 奖励 ${def.reward.gp ? def.reward.gp + '金币' : ''}${def.reward.diamond ? ' +' + def.reward.diamond + '💎' : ''}</div>
        <button class="mini-btn" data-claim="${m.id}" ${m.claimed || m.prog < def.need ? 'disabled' : ''}>${m.claimed ? '已领取' : '领取'}</button></div>`;
    }).join('');
    return `<h2>每日任务</h2><div class="mission-list">${list || '暂无任务'}</div>`;
  }
  function bindMission(el) {
    el.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () => {
      const r = NS.Eco.claimMission(b.dataset.claim);
      if (r) { UI.toast('领取成功！+' + (r.gp || 0) + '金币' + (r.diamond ? ' +' + r.diamond + '💎' : '')); NS.saveSave(NS.save); UI.show('mission'); }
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
    d.innerHTML = `<span class="k">${killer}</span>${opt.hs ? '<span class="hs">爆头</span>' : ''}<span class="wpn">${weapon || '—'}</span><span class="v">${victim}</span>`;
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

  /* ---------- Tab 战绩面板 ---------- */
  UI.toggleScoreboard = function (G) {
    const el = $('scoreboard-panel'); if (!el || !G) return;
    const bombOn = !!G.cfg.bomb;
    const nameA = bombOn ? '潜伏者' : '佣兵', nameB = bombOn ? '佣兵' : '潜伏者';
    const row = (name, k, d, cls) => `<div class="sb-row ${cls || ''}"><span>${name}</span><span>${k}</span><span>${d}</span></div>`;
    const head = `<div class="sb-row sb-head"><span>玩家</span><span>击杀</span><span>死亡</span></div>`;
    let body = '';
    if (G.cfg.team) {
      const teamRows = (team) => {
        const arr = G.bots.filter(b => b.team === team).map(b => ({ name: (b.kind === 'zombie' ? '☠ ' : '') + (b.name || '敌人'), k: b.kills || 0, d: b.deaths || 0, me: false }));
        if (G.player.team === team) arr.push({ name: '★ 你', k: G.player.kills, d: G.player.deaths, me: true });
        arr.sort((a, b) => b.k - a.k);
        return arr.map(r => row(r.name, r.k, r.d, r.me ? 'self' : '')).join('');
      };
      body = `<div class="sb-team sb-team-a"><div class="sb-team-title ta">${nameA} · ${G.score.a}</div>${head}${teamRows('a')}</div>`
        + `<div class="sb-team sb-team-b"><div class="sb-team-title tb">${nameB} · ${G.score.b}</div>${head}${teamRows('b')}</div>`;
    } else {
      const arr = G.bots.map(b => ({ name: b.name || '对手', k: b.kills || 0, d: b.deaths || 0, me: false }));
      arr.push({ name: '★ 你', k: G.player.kills, d: G.player.deaths, me: true });
      arr.sort((a, b) => b.k - a.k);
      body = `<div class="sb-team"><div class="sb-team-title ta">个人竞技 · 混战</div>${head}${arr.map(r => row(r.name, r.k, r.d, r.me ? 'self' : '')).join('')}</div>`;
    }
    el.innerHTML = `<div class="sb-title">战 绩 面 板</div><div class="sb-mode">${NS.MODES[G.mode] ? NS.MODES[G.mode].name : '对局'} · ${NS.MAPS[G.mapId] ? NS.MAPS[G.mapId].name : ''}</div>${body}`;
    el.style.display = 'block';
  };
  UI.hideScoreboard = function () {
    const el = $('scoreboard-panel'); if (el) el.style.display = 'none';
  };

  /* ---------- Toast ---------- */
  let toastT = null;
  UI.toast = function (msg) {
    const t = $('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  };
  UI.hideToast = function () { $('toast').classList.remove('show'); };
})();
