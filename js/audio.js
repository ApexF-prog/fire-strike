/* ============================================================
 * FireStrike — audio.js
 * 程序化合成音效（Web Audio，零资源文件）
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const A = (NS.Audio = { ctx: null, master: null, sfxGain: null, vol: 0.7, enabled: true, _music: null });

  A.init = function () {
    if (A.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      A.ctx = new AC();
      A.master = A.ctx.createGain();
      A.master.gain.value = A.vol;
      A.master.connect(A.ctx.destination);
      A.sfxGain = A.ctx.createGain();
      A.sfxGain.gain.value = 1;
      A.sfxGain.connect(A.master);
    } catch (e) { A.ctx = null; }
  };
  A.resume = function () { if (A.ctx && A.ctx.state === 'suspended') A.ctx.resume(); };
  A.setVol = function (v) { A.vol = v; if (A.master) A.master.gain.value = v; };

  function env(g, t0, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0001), t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  }
  function noiseBuffer(ctx, dur) {
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  /* 枪声：三层合成（高频爆裂 crack + 中频枪体 bang + 低频冲击 thump）+ 距离衰减 */
  A.gunshot = function (opts) {
    if (!A.ctx || !A.enabled) return;
    const o = Object.assign({ pitch: 0, vol: 0.9, kind: 'rifle', dist: 0 }, opts);
    const ctx = A.ctx, t0 = ctx.currentTime;
    const pr = Math.pow(2, o.pitch / 12);
    const vol = Math.max(0.04, o.vol / (1 + o.dist * 0.2));
    const K = o.kind;
    const far = Math.min(9000, 1400 + o.dist * 380);
    // 1) 高频爆裂：短噪声 highpass（枪口压力波）
    {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.08);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass';
      hp.frequency.value = (K === 'sniper' ? 1300 : K === 'shotgun' ? 800 : K === 'pistol' ? 1700 : 2100) * pr;
      const g = ctx.createGain(); env(g, t0, 0.0015, vol * 0.95, K === 'sniper' ? 0.09 : 0.05);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = far;
      src.connect(hp); hp.connect(g); g.connect(lp); lp.connect(A.sfxGain);
      src.start(t0); src.stop(t0 + 0.1);
    }
    // 2) 中频枪体：带通噪声
    {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.24);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = (K === 'sniper' ? 560 : K === 'shotgun' ? 380 : K === 'pistol' ? 860 : K === 'smg' ? 1100 : 760) * pr;
      bp.Q.value = K === 'smg' ? 0.9 : 0.6;
      const g = ctx.createGain(); env(g, t0, 0.003, vol * 0.85, K === 'sniper' ? 0.3 : 0.16);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = far;
      src.connect(bp); bp.connect(g); g.connect(lp); lp.connect(A.sfxGain);
      src.start(t0); src.stop(t0 + 0.26);
    }
    // 3) 低频冲击：三角波下滑
    {
      const o2 = ctx.createOscillator(); o2.type = 'triangle';
      o2.frequency.setValueAtTime((K === 'sniper' ? 130 : K === 'shotgun' ? 150 : 170) * pr, t0);
      o2.frequency.exponentialRampToValueAtTime(46, t0 + 0.11);
      const g2 = ctx.createGain(); env(g2, t0, 0.004, vol * 1.15, 0.13);
      o2.connect(g2); g2.connect(A.sfxGain); o2.start(t0); o2.stop(t0 + 0.16);
    }
    // 4) 狙击/霰弹：拖尾回声
    if (K === 'sniper' || K === 'shotgun') {
      const r = ctx.createBufferSource(); r.buffer = noiseBuffer(ctx, 0.5);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2200, t0 + 0.04);
      lp.frequency.exponentialRampToValueAtTime(240, t0 + 0.45);
      const g3 = ctx.createGain(); env(g3, t0 + 0.02, 0.02, vol * 0.5, 0.42);
      r.connect(lp); lp.connect(g3); g3.connect(A.sfxGain); r.start(t0); r.stop(t0 + 0.5);
    }
  };

  /* 命中反馈 / 击杀确认 / 连杀语音音 */
  A.hitmark = function (head) {
    A._blip(head ? 1950 : 1320, 0.035, 0.22, 'square');
    if (head) A._blip(2700, 0.05, 0.16, 'triangle', 0.03);
  };
  A.killConfirm = function () {
    A._blip(980, 0.06, 0.26, 'square');
    A._blip(1480, 0.09, 0.24, 'square', 0.055);
  };
  A.streakSfx = function (n) {
    if (!A.ctx || !A.enabled) return;
    const base = 520 + Math.min(n, 8) * 60;
    A._blip(base, 0.1, 0.24, 'triangle');
    A._blip(base * 1.5, 0.14, 0.22, 'triangle', 0.08);
    A._blip(base * 2, 0.2, 0.2, 'sine', 0.16);
  };

  A.reload = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    // 弹匣释放（咔）→ 上弹（沉）→ 拉机柄（咔嗒）
    const click = (t, f, v, type) => {
      const o = ctx.createOscillator(); o.type = type || 'square'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(60, f * 0.45), t + 0.045);
      const g = ctx.createGain(); env(g, t, 0.0015, v, 0.055);
      o.connect(g); g.connect(A.sfxGain); o.start(t); o.stop(t + 0.08);
    };
    click(t0, 1400, 0.18);
    {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.08);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2400; bp.Q.value = 1.2;
      const g = ctx.createGain(); env(g, t0 + 0.03, 0.004, 0.16, 0.07);
      src.connect(bp); bp.connect(g); g.connect(A.sfxGain); src.start(t0 + 0.03); src.stop(t0 + 0.12);
    }
    click(t0 + 0.34, 520, 0.22, 'triangle');
    click(t0 + 0.72, 900, 0.2);
    click(t0 + 0.80, 1650, 0.24);
    {
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.06);
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3000;
      const g = ctx.createGain(); env(g, t0 + 0.82, 0.003, 0.16, 0.05);
      src.connect(hp); hp.connect(g); g.connect(A.sfxGain); src.start(t0 + 0.82); src.stop(t0 + 0.9);
    }
  };

  A.hit = function () { A._blip(1400, 0.06, 0.25, 'square'); };
  A.kill = function () { A._blip(900, 0.12, 0.3, 'sawtooth'); A._blip(1400, 0.1, 0.25, 'square', 0.08); };
  A.hurt = function () { A._blip(220, 0.2, 0.35, 'sawtooth'); };
  A.pickup = function () { A._blip(660, 0.08, 0.2, 'triangle'); A._blip(990, 0.08, 0.2, 'triangle', 0.07); };
  A.click = function () { A._blip(1100, 0.04, 0.15, 'square'); };
  A.switchW = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    // 枪背带摩擦 + 上膛声
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.12);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 0.8;
    const g = ctx.createGain(); env(g, t0, 0.01, 0.1, 0.1);
    src.connect(bp); bp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.14);
    A._blip(760, 0.045, 0.2, 'square', 0.05);
    A._blip(1180, 0.05, 0.18, 'square', 0.13);
  };
  A.meleeSwing = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.24);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.6;
    bp.frequency.setValueAtTime(420, t0); bp.frequency.exponentialRampToValueAtTime(2400, t0 + 0.12); bp.frequency.exponentialRampToValueAtTime(600, t0 + 0.22);
    const g = ctx.createGain(); env(g, t0, 0.03, 0.24, 0.18);
    src.connect(bp); bp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.26);
  };
  A.meleeHit = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(190, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.09);
    const g = ctx.createGain(); env(g, t0, 0.003, 0.3, 0.1);
    o.connect(g); g.connect(A.sfxGain); o.start(t0); o.stop(t0 + 0.12);
    A._blip(2100, 0.04, 0.12, 'square', 0.01);
  };
  A.armorHit = function () {
    // 护甲挡下的金属叮当声
    A._blip(2450, 0.06, 0.14, 'triangle');
    A._blip(3300, 0.09, 0.1, 'sine', 0.012);
  };
  A.footstep = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.07);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380 + Math.random() * 220;
    const g = ctx.createGain(); env(g, t0, 0.004, 0.16, 0.06);
    src.connect(lp); lp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.08);
  };
  A.jump = function () { A._blip(300, 0.08, 0.15, 'triangle'); };
  A.empty = function () { A._blip(800, 0.03, 0.12, 'square'); };
  A.zombie = function (dist) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime, v = Math.max(0.05, 0.5 / (1 + dist * 0.2));
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    const base = 70 + Math.random() * 45;
    o.frequency.setValueAtTime(base, t0); o.frequency.linearRampToValueAtTime(base * 0.62, t0 + 0.5);
    const g = ctx.createGain(); env(g, t0, 0.05, v, 0.5);
    o.connect(g); g.connect(A.sfxGain); o.start(t0); o.stop(t0 + 0.6);
  };
  A.explode = function (dist) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime, v = Math.max(0.08, 0.7 / (1 + dist * 0.2));
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.6);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(2200, t0);
    lp.frequency.exponentialRampToValueAtTime(120, t0 + 0.5);
    const g = ctx.createGain(); env(g, t0, 0.008, v, 0.55);
    src.connect(lp); lp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.6);
  };
  A.bombBeep = function (urgent) {
    if (urgent) { A._blip(2250, 0.05, 0.28, 'square'); A._blip(2250, 0.05, 0.24, 'square', 0.09); }
    else A._blip(1600, 0.05, 0.2, 'square');
  };
  A.plantStart = function () { A._blip(700, 0.05, 0.2, 'square'); A._blip(900, 0.05, 0.2, 'square', 0.1); A._blip(1100, 0.05, 0.2, 'square', 0.2); };
  A.plantDone = function () {
    if (!A.ctx || !A.enabled) return;
    // 三连上行确认音 + 警报低鸣
    [880, 1100, 1320].forEach(function (f, i) { A._blip(f, 0.09, 0.26, 'square', i * 0.08); });
    A._blip(180, 0.7, 0.22, 'sawtooth', 0.24);
  };
  A.bombDefused = function () {
    if (!A.ctx || !A.enabled) return;
    [1320, 1100, 880, 660].forEach(function (f, i) { A._blip(f, 0.11, 0.26, 'triangle', i * 0.1); });
  };
  A.roundStart = function () {
    if (!A.ctx || !A.enabled) return;
    // 回合开始号角：低沉长音
    A._blip(196, 0.55, 0.26, 'sawtooth');
    A._blip(294, 0.5, 0.18, 'sawtooth', 0.05);
    A._blip(392, 0.45, 0.16, 'triangle', 0.12);
  };
  A.gacha = function (rarity) {
    // 抽奖音效：稀有度越高越华丽
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const seq = rarity >= 5 ? [523, 659, 784, 1046, 1318] : rarity >= 4 ? [523, 659, 784, 1046] : rarity >= 3 ? [523, 659, 784] : [523, 659];
    seq.forEach((f, i) => A._blip(f, 0.14, 0.28, 'triangle', i * 0.11));
    if (rarity >= 4) { A._blip(1568, 0.5, 0.35, 'sine', seq.length * 0.11); }
    // 噪声闪耀
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.4);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 4000;
    const g = ctx.createGain(); env(g, t0 + seq.length * 0.11, 0.01, rarity >= 4 ? 0.3 : 0.15, 0.4);
    src.connect(hp); hp.connect(g); g.connect(A.sfxGain); src.start(t0 + seq.length * 0.11); src.stop(t0 + 0.9);
  };
  A.win = function () { [523, 659, 784, 1046].forEach((f, i) => A._blip(f, 0.18, 0.3, 'triangle', i * 0.13)); };
  A.lose = function () { [392, 330, 262].forEach((f, i) => A._blip(f, 0.2, 0.3, 'triangle', i * 0.15)); };

  A._blip = function (freq, dur, vol, type, delay) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(); o.type = type || 'square'; o.frequency.value = freq;
    const g = ctx.createGain(); env(g, t0, 0.005, vol || 0.2, dur);
    o.connect(g); g.connect(A.sfxGain); o.start(t0); o.stop(t0 + dur + 0.02);
  };

  /* 背景音乐：程序化循环（战斗主题） */
  A.playMusic = function (mood) {
    A.stopMusic();
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx;
    const g = ctx.createGain(); g.gain.value = 0.12; g.connect(A.master);
    A._music = { gain: g, timer: null, mood: mood };
    const bass = [55, 55, 65.4, 49, 55, 55, 73.4, 82.4];
    const lead = mood === 'lobby' ? [220, 262, 330, 294] : [174, 220, 262, 196, 174, 262, 330, 294];
    let bi = 0, li = 0;
    function loop() {
      if (!A._music) return;
      const t0 = ctx.currentTime;
      // 低音
      const b = ctx.createOscillator(); b.type = 'sawtooth'; b.frequency.value = bass[bi % bass.length];
      const bp = ctx.createGain(); env(bp, t0, 0.01, 0.6, 0.42);
      const blp = ctx.createBiquadFilter(); blp.type = 'lowpass'; blp.frequency.value = 300;
      b.connect(blp); blp.connect(bp); bp.connect(g); b.start(t0); b.stop(t0 + 0.45);
      // 主旋律
      if (li % 2 === 0) {
        const l = ctx.createOscillator(); l.type = 'square'; l.frequency.value = lead[li % lead.length];
        const lp = ctx.createGain(); env(lp, t0, 0.02, 0.22, 0.4);
        const llp = ctx.createBiquadFilter(); llp.type = 'lowpass'; llp.frequency.value = 1800;
        l.connect(llp); llp.connect(lp); lp.connect(g); l.start(t0); l.stop(t0 + 0.42);
      }
      bi++; li++;
      A._music.timer = setTimeout(loop, 460);
    }
    loop();
  };
  A.stopMusic = function () { if (A._music) { clearTimeout(A._music.timer); try { A._music.gain.disconnect(); } catch (e) {} A._music = null; } };

  /* 战场环境音：风声底噪 + 远处零星交火 / 爆炸（始终很轻，只做氛围） */
  A.ambientStart = function () {
    if (!A.ctx || !A.enabled || A._amb) return;
    const ctx = A.ctx;
    try {
      const g = ctx.createGain(); g.gain.value = 0.055; g.connect(A.master);
      // 风声：循环噪声 + 缓慢起伏的带通滤波
      const len = Math.floor(ctx.sampleRate * 3.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.96 + w * 0.04; d[i] = last * 3.2; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.6;
      const wg = ctx.createGain(); wg.gain.value = 0.55;
      src.connect(bp); bp.connect(wg); wg.connect(g); src.start();
      const amb = { gain: g, src: src, timers: [], stopped: false };
      A._amb = amb;
      // 远处交火：随机 3~8 秒一次，声源很远（低通 + 低音量）
      const farFire = () => {
        if (!A._amb || A._amb !== amb) return;
        const kinds = ['rifle', 'rifle', 'smg', 'sniper', 'mg'];
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        A.gunshot({ kind: k, dist: 22 + Math.random() * 20, vol: 0.32, pitch: (Math.random() * 2 - 1) * 3 });
        if (Math.random() < 0.35) setTimeout(() => { if (A._amb === amb) A.gunshot({ kind: 'rifle', dist: 30, vol: 0.24, pitch: Math.random() * 3 }); }, 140 + Math.random() * 200);
        amb.timers.push(setTimeout(farFire, 3200 + Math.random() * 5200));
      };
      amb.timers.push(setTimeout(farFire, 1800 + Math.random() * 2000));
    } catch (e) { A._amb = null; }
  };
  A.ambientStop = function () {
    const amb = A._amb; if (!amb) return;
    A._amb = null;
    for (const t of amb.timers || []) clearTimeout(t);
    try { amb.src.stop(); } catch (e) {}
    try { amb.gain.disconnect(); } catch (e) {}
  };
})();
