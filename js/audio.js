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
  A.footstep = function (dist) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    // 可选距离参数：Bot 脚步按距离衰减（玩家自身不传，音量不变）
    const att = 1 / (1 + (dist || 0) * 0.22);
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.07);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380 + Math.random() * 220;
    const g = ctx.createGain(); env(g, t0, 0.004, 0.16 * att, 0.06);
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

  /* 背景音乐：原创 CF 风格合成配乐（WebAudio 精确调度，不使用任何受版权保护的原曲）
   *  lobby  — 史诗大厅主题：慢速战鼓 + 铺底合成弦乐 + 拨弦琶音 + 英雄旋律（D 小调）
   *  battle — 战斗主题：132BPM 驱动鼓组 + 16 分贝斯 + 金属和弦切音 + 电子主音
   *  zombie — 生化主题：108BPM 低沉心跳鼓 + 半音/三全音不安旋律 + 厚重铺底
   * ============================================================ */
  A.playMusic = function (mood) {
    A.stopMusic();
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx;
    const out = ctx.createGain();
    out.gain.value = 0.0001;
    out.connect(A.master);
    const isZombie = mood === 'zombie';
    const isBattle = mood === 'battle' || isZombie;
    out.gain.linearRampToValueAtTime(isZombie ? 0.24 : isBattle ? 0.22 : 0.18, ctx.currentTime + 1.2);
    // 并联延迟：制造空间与余韵
    const delay = ctx.createDelay(1.5); delay.delayTime.value = isZombie ? 0.27 : isBattle ? 0.21 : 0.31;
    const fb = ctx.createGain(); fb.gain.value = isZombie ? 0.42 : isBattle ? 0.26 : 0.36;
    const wet = ctx.createGain(); wet.gain.value = isZombie ? 0.36 : 0.3;
    delay.connect(fb); fb.connect(delay); delay.connect(wet); wet.connect(out);
    const st = { gain: out, delay: delay, timer: null, mood: mood, next: 0, step: 0 };
    A._music = st;

    const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
    const noise = (function () {
      const b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    })();
    function noiseSrc(t, dur) { const s2 = ctx.createBufferSource(); s2.buffer = noise; s2.loop = true; s2.start(t); s2.stop(t + dur); return s2; }
    function fade(g, t, a, peak, hold, rel) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + a);
      if (hold > 0) g.gain.setValueAtTime(peak, t + a + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + rel);
    }
    function kick(t, v) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      const g = ctx.createGain(); fade(g, t, 0.004, v, 0, 0.24);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.3);
    }
    function snare(t, v) {
      const s2 = noiseSrc(t, 0.22); const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
      const g = ctx.createGain(); fade(g, t, 0.002, v, 0, 0.16);
      s2.connect(bp); bp.connect(g); g.connect(out);
      const o = ctx.createOscillator(); o.type = 'triangle';
      o.frequency.setValueAtTime(195, t); o.frequency.exponentialRampToValueAtTime(120, t + 0.07);
      const g2 = ctx.createGain(); fade(g2, t, 0.002, v * 0.6, 0, 0.08);
      o.connect(g2); g2.connect(out); o.start(t); o.stop(t + 0.12);
    }
    function hat(t, v, open) {
      const s2 = noiseSrc(t, open ? 0.16 : 0.05); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7600;
      const g = ctx.createGain(); fade(g, t, 0.002, v, 0, open ? 0.14 : 0.035);
      s2.connect(hp); hp.connect(g); g.connect(out);
    }
    function crash(t, v) {
      const s2 = noiseSrc(t, 1.2); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5000;
      const g = ctx.createGain(); fade(g, t, 0.005, v, 0, 1.1);
      s2.connect(hp); hp.connect(g); g.connect(out);
    }
    function tom(t, f, v) {
      const o = ctx.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.16);
      const g = ctx.createGain(); fade(g, t, 0.004, v, 0, 0.2);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.26);
    }
    function bass(t, f, dur, v) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f * 0.5;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(isBattle ? 900 : 520, t);
      lp.frequency.exponentialRampToValueAtTime(isBattle ? 260 : 180, t + dur); lp.Q.value = 3;
      const g = ctx.createGain(); fade(g, t, 0.008, v, Math.max(0, dur - 0.06), 0.06);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
      o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
    }
    function pad(t, freqs, dur, v) {
      for (let i = 0; i < freqs.length; i++) {
        for (const det of [-6, 6]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = freqs[i]; o.detune.value = det;
          const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = isZombie ? 720 : isBattle ? 1500 : 1100; lp.Q.value = 0.6;
          const g = ctx.createGain(); fade(g, t, isBattle ? 0.05 : 0.35, v, Math.max(0, dur - 0.5), 0.6);
          o.connect(lp); lp.connect(g); g.connect(out); g.connect(delay);
          o.start(t); o.stop(t + dur + 0.8);
        }
      }
    }
    function pluck(t, f, dur, v, type, dark) {
      const o = ctx.createOscillator(); o.type = type || 'square'; o.frequency.value = f;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
      lp.frequency.setValueAtTime(dark ? 1400 : 3200, t); lp.frequency.exponentialRampToValueAtTime(dark ? 420 : 900, t + dur);
      const g = ctx.createGain(); fade(g, t, 0.004, v, Math.max(0, dur * 0.25), dur * 0.75 + 0.06);
      o.connect(lp); lp.connect(g); g.connect(out); g.connect(delay);
      o.start(t); o.stop(t + dur + 0.15);
    }
    function lead(t, f, dur, v) {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f * 1.005;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = isZombie ? 1500 : isBattle ? 2600 : 2000; lp.Q.value = 1.2;
      const g = ctx.createGain(); fade(g, t, 0.02, v, Math.max(0, dur - 0.1), 0.12);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 5.4; const lg = ctx.createGain(); lg.gain.value = f * 0.006;
      lfo.connect(lg); lg.connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.2);
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); g.connect(delay);
      o.start(t); o2.start(t); o.stop(t + dur + 0.2); o2.stop(t + dur + 0.2);
    }
    function stab(t, freqs, dur, v) {
      for (const f of freqs) {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(700, t + dur);
        const g = ctx.createGain(); fade(g, t, 0.006, v, 0, dur + 0.05);
        o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.12);
      }
    }

    // ---------- 乐谱 ----------
    const Dm = { root: 38, notes: [50, 57, 62, 65] };
    const Bb = { root: 34, notes: [46, 53, 58, 62] };
    const F  = { root: 41, notes: [53, 60, 65, 69] };
    const C  = { root: 36, notes: [48, 55, 60, 64] };
    const Am = { root: 33, notes: [45, 52, 57, 61] };
    const lobbyChords = [Dm, Dm, Bb, Bb, F, F, C, C];
    const battleChords = [Dm, Dm, Bb, C, Dm, F, Bb, Am];
    const zombieChords = [Dm, Dm, Bb, Am, Dm, Dm, Bb, C];
    const lobbyLead = [
      [0, 0, 69, 6], [0, 6, 65, 4], [0, 10, 64, 6],
      [1, 0, 62, 8], [1, 8, 64, 4], [1, 12, 65, 4],
      [2, 0, 69, 6], [2, 6, 72, 6], [2, 12, 70, 4],
      [3, 0, 69, 10], [3, 12, 65, 4],
      [4, 0, 72, 6], [4, 6, 69, 4], [4, 10, 67, 6],
      [5, 0, 65, 8], [5, 8, 67, 4], [5, 12, 69, 4],
      [6, 0, 72, 6], [6, 6, 74, 6], [6, 12, 72, 4],
      [7, 0, 69, 12],
    ];
    const battleLead = [
      [0, 0, 62, 3], [0, 3, 65, 3], [0, 6, 69, 4], [0, 10, 72, 3], [0, 13, 69, 3],
      [1, 0, 67, 3], [1, 3, 65, 3], [1, 6, 62, 6],
      [2, 0, 65, 3], [2, 3, 69, 3], [2, 6, 74, 4], [2, 10, 72, 3], [2, 13, 69, 3],
      [3, 0, 67, 3], [3, 3, 64, 3], [3, 6, 67, 3], [3, 9, 72, 5],
      [4, 0, 74, 3], [4, 3, 72, 3], [4, 6, 69, 4], [4, 10, 65, 3], [4, 13, 69, 3],
      [5, 0, 72, 3], [5, 3, 69, 3], [5, 6, 65, 4], [5, 10, 67, 3], [5, 13, 69, 3],
      [6, 0, 70, 3], [6, 3, 69, 3], [6, 6, 65, 4], [6, 10, 62, 5],
      [7, 0, 64, 3], [7, 3, 67, 3], [7, 6, 69, 6],
    ];
    // 生化主题旋律：长音 + 半音/三全音下行，营造压迫不安感
    const zombieLead = [
      [0, 0, 62, 10], [0, 10, 63, 4],
      [1, 0, 62, 6], [1, 6, 65, 8],
      [2, 0, 67, 6], [2, 6, 65, 4], [2, 10, 63, 6],
      [3, 0, 62, 12],
      [4, 0, 69, 6], [4, 6, 68, 4], [4, 10, 65, 6],
      [5, 0, 63, 8], [5, 8, 62, 8],
      [6, 0, 70, 4], [6, 4, 69, 4], [6, 8, 65, 4], [6, 12, 63, 4],
      [7, 0, 62, 12],
    ];
    const bpm = isZombie ? 108 : isBattle ? 132 : 96;
    const stepDur = 60 / bpm / 4;
    const totalSteps = 16 * 8;
    const leadScore = isZombie ? zombieLead : isBattle ? battleLead : lobbyLead;
    const chords = isZombie ? zombieChords : isBattle ? battleChords : lobbyChords;
    st.next = ctx.currentTime + 0.12;
    st.step = 0;
    function sched() {
      if (A._music !== st) return;
      const now = ctx.currentTime;
      while (st.next < now + 0.2) {
        const t = st.next, step = st.step;
        const bar = Math.floor(step / 16) % 8, s2 = step % 16;
        const ch = chords[bar];
        if (s2 === 0) {
          pad(t, ch.notes.map(midi), totalSteps / 8 * stepDur * 0.98, isZombie ? 0.036 : isBattle ? 0.022 : 0.03);
          if ((isBattle || isZombie) && bar % 4 === 0) crash(t, isZombie ? 0.09 : 0.12);
          if (!isBattle && !isZombie && (bar === 0 || bar === 4)) { crash(t, 0.08); kick(t, 0.55); }
        }
        if (isZombie) {
          // 生化：四拍心跳底鼓 + 军鼓 + 低音铺底 + 长音主旋律，行进感更沉重
          if (s2 % 4 === 0) kick(t, s2 === 0 ? 0.66 : 0.56);
          if (s2 === 4 || s2 === 12) snare(t, 0.3);
          if (s2 % 2 === 0) hat(t, s2 % 4 === 0 ? 0.1 : 0.065, false);
          if (s2 === 14 && bar % 2 === 1) hat(t, 0.1, true);
          if (s2 >= 8 && (bar === 3 || bar === 7)) tom(t, s2 % 2 ? 96 : 78, 0.32);
          if (s2 % 2 === 0) bass(t, midi(ch.root + ((s2 % 8 === 6) ? 12 : 0)), stepDur * 1.9, 0.24);
          if (s2 === 0 || s2 === 8) stab(t, ch.notes.map(n => midi(n + 12)), 0.22, 0.032);
          for (const n of leadScore) if (n[0] === bar && n[1] === s2) lead(t, midi(n[2]), n[3] * stepDur * 0.92, 0.048);
        } else if (isBattle) {
          if (s2 === 0 || s2 === 4 || s2 === 8 || s2 === 12) kick(t, 0.62);
          if (s2 === 6 || s2 === 14) kick(t, 0.42);
          if (s2 === 4 || s2 === 12) snare(t, 0.34);
          if (s2 % 2 === 0) hat(t, s2 % 4 === 0 ? 0.12 : 0.08, false);
          else if (s2 % 4 === 3) hat(t, 0.055, false);
          if (s2 === 14 && bar % 2 === 1) hat(t, 0.11, true);
          if (bar === 7 && s2 >= 12) tom(t, s2 === 12 ? 150 : s2 === 13 ? 125 : s2 === 14 ? 100 : 82, 0.4);
          if (s2 % 2 === 0) bass(t, midi(ch.root + ((s2 === 6 || s2 === 14) ? 12 : (s2 === 10 ? 7 : 0))), stepDur * 1.7, 0.2);
          if (s2 === 0 || s2 === 3 || s2 === 8 || s2 === 11) stab(t, ch.notes.map(n => midi(n + 12)), 0.16, 0.035);
          for (const n of leadScore) if (n[0] === bar && n[1] === s2) lead(t, midi(n[2]), n[3] * stepDur * 0.92, 0.045);
        } else {
          if (s2 === 0) kick(t, 0.5);
          if (s2 === 8) kick(t, 0.36);
          if (s2 === 4 || s2 === 12) snare(t, 0.2);
          if (s2 % 2 === 0) hat(t, 0.04, false);
          if (bar === 7 && s2 >= 12) tom(t, s2 === 12 ? 130 : s2 === 13 ? 108 : s2 === 14 ? 92 : 78, 0.28);
          if (s2 === 0 || s2 === 6 || s2 === 8 || s2 === 14) bass(t, midi(ch.root + (s2 === 14 ? 12 : 0)), stepDur * 3.4, 0.18);
          const arpPat = [0, 1, 2, 3, 2, 1, 2, 3];
          const an = ch.notes[arpPat[(s2 >> 1) % 8]] + 12;
          if (s2 % 2 === 0) pluck(t, midi(an), stepDur * 2.2, 0.028, 'triangle', true);
          for (const n of leadScore) if (n[0] === bar && n[1] === s2) lead(t, midi(n[2]), n[3] * stepDur * 0.9, 0.055);
        }
        st.step = (st.step + 1) % totalSteps;
        st.next += stepDur;
      }
    }
    st.timer = setInterval(sched, 30);
    sched();
  };
  /* 音乐强度：紧张阶段（C4 倒计时/回合最后 15 秒）提升配乐音量，平稳/大厅保持基准 */
  A.setMusicEnergy = function (v) {
    const m = A._music;
    if (!m || !A.ctx || !m.gain) return;
    try { m.gain.gain.setTargetAtTime(v, A.ctx.currentTime, 0.35); } catch (e) {}
  };
  A.stopMusic = function () {
    const m = A._music; if (!m) return;
    A._music = null;
    clearInterval(m.timer); clearTimeout(m.timer);
    try {
      if (A.ctx) { m.gain.gain.cancelScheduledValues(A.ctx.currentTime); m.gain.gain.setTargetAtTime(0.0001, A.ctx.currentTime, 0.12); }
    } catch (e) {}
    setTimeout(function () { try { m.gain.disconnect(); if (m.delay) m.delay.disconnect(); } catch (e) {} }, 420);
  };

  /* 投掷物音效：闪光弹爆鸣 / 烟雾弹释放 / 燃烧弹铺开 */
  A.flashBang = function (dist) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const v = Math.max(0.1, 0.85 / (1 + (dist || 0) * 0.12));
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.5);
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 2400;
    const g = ctx.createGain(); env(g, t0, 0.004, v, 0.42);
    src.connect(hp); hp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.5);
    // 耳鸣余音
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(3100, t0);
    const g2 = ctx.createGain(); env(g2, t0 + 0.02, 0.03, v * 0.28, 1.1);
    o.connect(g2); g2.connect(A.sfxGain); o.start(t0); o.stop(t0 + 1.2);
  };
  A.smokePop = function (dist) {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const v = Math.max(0.08, 0.55 / (1 + (dist || 0) * 0.15));
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.9);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(700, t0); bp.frequency.exponentialRampToValueAtTime(260, t0 + 0.8); bp.Q.value = 0.8;
    const g = ctx.createGain(); env(g, t0, 0.05, v, 0.85);
    src.connect(bp); bp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.95);
  };
  A.fireBurst = function () {
    if (!A.ctx || !A.enabled) return;
    const ctx = A.ctx, t0 = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, 0.8);
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 460; bp.Q.value = 0.5;
    const g = ctx.createGain(); env(g, t0, 0.04, 0.34, 0.75);
    src.connect(bp); bp.connect(g); g.connect(A.sfxGain); src.start(t0); src.stop(t0 + 0.85);
  };

  /* 战场环境音：分地图氛围（风声底噪 + 远处零星交火）+ 场景低频底噪（工厂/生化基地/货轮）
   *  dust 沙漠：干风 + 远枪声；factory 工厂：机械低鸣 + 低沉回响；lab 生化基地：电流嗡鸣 + 指示灯滴答
   *  ship 货轮：海浪起伏 + 远处狙击；festival 新春广场：微风 + 零星步枪（始终很轻，只做氛围） */
  const AMB_PRESETS = {
    dust: { wind: 320, q: 0.6, windVol: 0.55, hum: 0, humF: 0, kinds: ['rifle', 'rifle', 'smg', 'sniper', 'mg'], farVol: 0.32, gap: [3200, 5200] },
    factory: { wind: 170, q: 0.85, windVol: 0.42, hum: 55, humF: 110, kinds: ['rifle', 'mg', 'smg', 'rifle', 'sniper'], farVol: 0.3, gap: [3000, 4800] },
    lab: { wind: 120, q: 1.3, windVol: 0.3, hum: 50, humF: 150, kinds: ['smg', 'rifle', 'pistol', 'smg'], farVol: 0.26, gap: [3400, 5400] },
    ship: { wind: 430, q: 0.38, windVol: 0.62, hum: 44, humF: 66, kinds: ['sniper', 'rifle', 'smg', 'mg'], farVol: 0.3, gap: [3600, 6000], swell: true },
    festival: { wind: 240, q: 0.5, windVol: 0.38, hum: 0, humF: 0, kinds: ['rifle', 'smg', 'pistol', 'shotgun'], farVol: 0.28, gap: [3200, 5000] },
  };
  A.AMB_PRESETS = AMB_PRESETS;
  A.ambientStart = function (mapId) {
    if (!A.ctx || !A.enabled || A._amb) return;
    const ctx = A.ctx;
    const pre = AMB_PRESETS[mapId] || AMB_PRESETS.dust;
    try {
      const g = ctx.createGain(); g.gain.value = 0.055; g.connect(A.master);
      // 风声：循环噪声 + 缓慢起伏的带通滤波
      const len = Math.floor(ctx.sampleRate * 3.0);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.96 + w * 0.04; d[i] = last * 3.2; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = pre.wind; bp.Q.value = pre.q;
      const wg = ctx.createGain(); wg.gain.value = pre.windVol;
      src.connect(bp); bp.connect(wg); wg.connect(g); src.start();
      const amb = { gain: g, src: src, timers: [], extras: [], stopped: false };
      A._amb = amb;
      // 场景低频底噪（机械/电流/船体共鸣）：两枚三角波经低通，很轻
      if (pre.hum) {
        const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 210;
        const hg = ctx.createGain(); hg.gain.value = 0.028; lp2.connect(hg); hg.connect(g);
        for (const f of [pre.hum, pre.humF]) {
          const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
          o.connect(lp2); o.start(); amb.extras.push(o);
        }
        if (mapId === 'lab') {
          // 生化基地：设备指示灯规律滴答 + 极慢调制
          const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
          const lg = ctx.createGain(); lg.gain.value = 0.012; lfo.connect(lg); lg.connect(hg.gain); lfo.start(); amb.extras.push(lfo);
          const beep = () => {
            if (A._amb !== amb) return;
            A._blip(1480, 0.05, 0.05, 'sine');
            amb.timers.push(setTimeout(beep, 4200 + Math.random() * 3500));
          };
          amb.timers.push(setTimeout(beep, 2600));
        }
      }
      // 货轮：海浪缓慢起伏（0.16Hz LFO 调制风声增益）
      if (pre.swell) {
        const lfo = ctx.createOscillator(); lfo.frequency.value = 0.16;
        const lg = ctx.createGain(); lg.gain.value = 0.3; lfo.connect(lg); lg.connect(wg.gain); lfo.start(); amb.extras.push(lfo);
      }
      // 远处交火：随机 3~8 秒一次，声源很远（低通 + 低音量）
      const farFire = () => {
        if (!A._amb || A._amb !== amb) return;
        const kinds = pre.kinds;
        const k = kinds[Math.floor(Math.random() * kinds.length)];
        A.gunshot({ kind: k, dist: 22 + Math.random() * 20, vol: pre.farVol, pitch: (Math.random() * 2 - 1) * 3 });
        if (Math.random() < 0.35) setTimeout(() => { if (A._amb === amb) A.gunshot({ kind: 'rifle', dist: 30, vol: 0.24, pitch: Math.random() * 3 }); }, 140 + Math.random() * 200);
        amb.timers.push(setTimeout(farFire, pre.gap[0] + Math.random() * pre.gap[1]));
      };
      amb.timers.push(setTimeout(farFire, 1800 + Math.random() * 2000));
    } catch (e) { A._amb = null; }
  };
  A.ambientStop = function () {
    const amb = A._amb; if (!amb) return;
    A._amb = null;
    for (const t of amb.timers || []) clearTimeout(t);
    for (const o of amb.extras || []) { try { o.stop(); } catch (e) {} }
    try { amb.src.stop(); } catch (e) {}
    try { amb.gain.disconnect(); } catch (e) {}
  };
})();
