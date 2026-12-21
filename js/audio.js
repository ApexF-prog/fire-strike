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
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator(); o.type = 'square';
      o.frequency.value = 700 + i * 200;
      const g = ctx.createGain(); env(g, t0 + i * 0.12, 0.002, 0.15, 0.05);
      o.connect(g); g.connect(A.sfxGain); o.start(t0 + i * 0.12); o.stop(t0 + i * 0.12 + 0.08);
    }
    const o3 = ctx.createOscillator(); o3.type = 'square'; o3.frequency.value = 1200;
    const g3 = ctx.createGain(); env(g3, t0 + 0.26, 0.002, 0.2, 0.06);
    o3.connect(g3); g3.connect(A.sfxGain); o3.start(t0 + 0.26); o3.stop(t0 + 0.34);
  };

  A.hit = function () { A._blip(1400, 0.06, 0.25, 'square'); };
  A.kill = function () { A._blip(900, 0.12, 0.3, 'sawtooth'); A._blip(1400, 0.1, 0.25, 'square', 0.08); };
  A.hurt = function () { A._blip(220, 0.2, 0.35, 'sawtooth'); };
  A.pickup = function () { A._blip(660, 0.08, 0.2, 'triangle'); A._blip(990, 0.08, 0.2, 'triangle', 0.07); };
  A.click = function () { A._blip(1100, 0.04, 0.15, 'square'); };
  A.switchW = function () { A._blip(500, 0.05, 0.18, 'square'); };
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
    o.frequency.setValueAtTime(90, t0); o.frequency.linearRampToValueAtTime(60, t0 + 0.5);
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
  A.bombBeep = function () { A._blip(1600, 0.05, 0.2, 'square'); };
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
})();
