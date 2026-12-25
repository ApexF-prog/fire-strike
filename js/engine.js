/* ============================================================
 * FireStrike — engine.js
 * 碰撞与视线检测（逻辑层，与渲染无关）
 * 渲染由 three-render.js（WebGL）负责
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Engine = (NS.Engine = {});

  let map, mapW, mapH;
  let props = []; // 额外圆形障碍物（沙袋/路障/卡车等）：{x,y,r} 单位=格

  Engine.setMap = function (grid) {
    map = grid;
    mapH = grid.length;
    mapW = grid[0].length;
    props = [];
  };
  Engine.setProps = function (list) { props = Array.isArray(list) ? list : []; };
  Engine.getProps = () => props;

  Engine.mapW = () => mapW;
  Engine.mapH = () => mapH;

  // tile 4 = 地下通道/狗洞地面：可行走（渲染为带顶棚的暗道）；其余非 0 格均为实心
  function isWall(x, y) {
    if (x < 0 || y < 0 || x >= mapW || y >= mapH) return 1;
    const v = map[y | 0][x | 0] || 0;
    return v === 4 ? 0 : v;
  }
  Engine.tileAt = function (x, y) {
    if (x < 0 || y < 0 || x >= mapW || y >= mapH) return 1;
    return map[y | 0][x | 0] || 0;
  };
  function hitProp(x, y, pad) {
    for (let i = 0; i < props.length; i++) {
      const p = props[i];
      const dx = x - p.x, dy = y - p.y, rr = p.r + (pad || 0);
      if (dx * dx + dy * dy < rr * rr) return true;
    }
    return false;
  }

  /* 两点视线检测（网格步进采样 + 圆形掩体遮挡） */
  Engine.lineClear = function (x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return true;
    const steps = Math.ceil(dist / 0.1);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x1 + dx * t, y = y1 + dy * t;
      if (isWall(x, y) !== 0) return false;
      if (props.length && hitProp(x, y, 0)) return false;
    }
    return true;
  };

  /* 移动碰撞检测（矩形四角采样 + 圆形掩体） */
  Engine.canMove = function (x, y, radius) {
    const r = radius || 0.22;
    if (props.length && (hitProp(x, y, r) || hitProp(x - r, y - r, 0) || hitProp(x + r, y - r, 0) || hitProp(x - r, y + r, 0) || hitProp(x + r, y + r, 0))) return false;
    return isWall(x - r, y - r) === 0 && isWall(x + r, y - r) === 0 && isWall(x - r, y + r) === 0 && isWall(x + r, y + r) === 0;
  };

  Engine.solidAt = function (x, y) { return isWall(x, y) !== 0; };
})();
