/* ============================================================
 * FireStrike — util.js
 * 基础工具：命名空间、确定性哈希、随机、数学、存档、格式化
 * ============================================================ */
(function () {
  'use strict';
  const NS = (window.NS = window.NS || {});
  NS.VERSION = '1.0.0';

  /* ---------- 确定性哈希与伪随机 ---------- */
  function hash32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function lcg(seed) {
    let s = seed >>> 0;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  /* ---------- 数学工具 ---------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  function angNorm(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }

  /* ---------- 随机工具（非确定性，用于战斗） ---------- */
  const rnd = (a, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
  const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* ---------- 数字格式化 ---------- */
  function fmt(n) {
    n = Math.floor(n);
    if (n >= 100000000) return (n / 100000000).toFixed(1).replace(/\.0$/, '') + '亿';
    if (n >= 10000) return (n / 10000).toFixed(1).replace(/\.0$/, '') + '万';
    return String(n);
  }
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }

  /* ---------- 存档 ---------- */
  const SAVE_KEY = 'firestrike_save_v1';
  const DEFAULTS = {
    name: '战士', level: 1, xp: 0,
    gp: 5000, diamond: 300,
    rankPoints: 0, rankTier: '青铜', rankStars: 0,
    weapons: {}, // id -> {owned:1, upgrade:0}
    loadout: { primary: 'm4a1', secondary: 'glock', melee: 'knife' },
    characters: {}, // 角色 id -> {owned:1}
    decos: {},      // 服饰装饰 id -> {owned:1}
    look: { char: 'judgement', head: '', face: '', back: '', ring: '', bracelet: '', charm: '', spray: '', card: '', killicon: '', bubble: '', frame: '' },
    checkin: { day: 0, last: '' },
    pity: { normal: 0, advance: 0, king: 0 },
    missions: { last: '', list: [], done: {} },
    activities: {},
    stats: { kills: 0, matches: 0, wins: 0, deaths: 0, bestKills: 0, playTime: 0 },
    settings: { vol: 0.7, sens: 1.0, fov: 75, quality: 'high', crosshair: '#57f04d' },
    tutorial: false,
  };
  function deepMerge(base, over) {
    const out = Array.isArray(base) ? base.slice() : { ...base };
    for (const k in over) {
      if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base && typeof base[k] === 'object' && !Array.isArray(base[k])) {
        out[k] = deepMerge(base[k], over[k]);
      } else out[k] = over[k];
    }
    return out;
  }
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULTS));
      return deepMerge(JSON.parse(JSON.stringify(DEFAULTS)), JSON.parse(raw));
    } catch (e) { return JSON.parse(JSON.stringify(DEFAULTS)); }
  }
  function saveSave(s) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {} }

  Object.assign(NS, {
    hash32, mulberry32, lcg,
    clamp, lerp, dist, angNorm,
    rnd, rndInt, pick, shuffle,
    fmt, pad,
    SAVE_KEY, DEFAULTS, deepMerge, loadSave, saveSave,
  });
})();
