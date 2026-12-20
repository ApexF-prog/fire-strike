/* ============================================================
 * FireStrike — engine.js
 * 光线投射 3D 引擎（Wolfenstein/DOOM 风格，零依赖）
 * ============================================================ */
(function () {
  'use strict';
  const NS = window.NS;
  const Engine = (NS.Engine = {});

  let canvas, ctx, W, H;
  let map, mapW, mapH;
  let zbuf = [];
  const TEX = 64; // 贴图像素
  const MAX_DEPTH = 24;

  Engine.setup = function (cv, internalW, aspect) {
    canvas = cv;
    W = internalW;
    H = Math.floor(internalW / aspect);
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    zbuf = new Array(W);
    ctx.imageSmoothingEnabled = false;
  };

  Engine.setMap = function (grid) {
    map = grid;
    mapH = grid.length;
    mapW = grid[0].length;
  };

  Engine.mapW = () => mapW;
  Engine.mapH = () => mapH;

  function isWall(x, y) {
    if (x < 0 || y < 0 || x >= mapW || y >= mapH) return 1;
    return map[y | 0][x | 0] || 0;
  }

  /* 主渲染：camera = {x,y,ang,pitch,fov,weapon,flash}，sprites 数组 */
  Engine.render = function (camera, sprites) {
    const dirX = Math.cos(camera.ang), dirY = Math.sin(camera.ang);
    const fovScale = Math.tan((camera.fov * Math.PI / 180) / 2);
    const planeX = -dirY * fovScale, planeY = dirX * fovScale;

    // 天空 / 地面（含 pitch 水平线偏移）
    const horizon = H / 2 + camera.pitch;
    const skyG = ctx.createLinearGradient(0, 0, 0, horizon);
    skyG.addColorStop(0, '#1a2430'); skyG.addColorStop(1, '#39465a');
    ctx.fillStyle = skyG; ctx.fillRect(0, 0, W, horizon);
    const flG = ctx.createLinearGradient(0, horizon, 0, H);
    flG.addColorStop(0, '#4a4438'); flG.addColorStop(1, '#241f18');
    ctx.fillStyle = flG; ctx.fillRect(0, horizon, W, H - horizon);

    for (let x = 0; x < W; x++) {
      const cameraX = (2 * x) / W - 1;
      const rayDirX = dirX + planeX * cameraX;
      const rayDirY = dirY + planeY * cameraX;

      let mapX = camera.x | 0, mapY = camera.y | 0;
      const deltaX = Math.abs(1 / rayDirX), deltaY = Math.abs(1 / rayDirY);
      let stepX, stepY, sideX, sideY;
      if (rayDirX < 0) { stepX = -1; sideX = (camera.x - mapX) * deltaX; } else { stepX = 1; sideX = (mapX + 1 - camera.x) * deltaX; }
      if (rayDirY < 0) { stepY = -1; sideY = (camera.y - mapY) * deltaY; } else { stepY = 1; sideY = (mapY + 1 - camera.y) * deltaY; }

      let side = 0, hit = 0, guard = 0;
      while (!hit && guard++ < 64) {
        if (sideX < sideY) { sideX += deltaX; mapX += stepX; side = 0; } else { sideY += deltaY; mapY += stepY; side = 1; }
        if (mapX < 0 || mapY < 0 || mapX >= mapW || mapY >= mapH) { hit = 1; break; }
        if (map[mapY][mapX] > 0) { hit = map[mapY][mapX]; }
      }

      const perp = side === 0 ? sideX - deltaX : sideY - deltaY;
      zbuf[x] = perp;
      const lineH = H / perp;
      let drawStart = horizon - lineH / 2;
      let drawEnd = horizon + lineH / 2;

      // 墙纹理
      let wallX = side === 0 ? camera.y + perp * rayDirY : camera.x + perp * rayDirX;
      wallX -= Math.floor(wallX);
      let texX = (wallX * TEX) | 0;
      if ((side === 0 && rayDirX > 0) || (side === 1 && rayDirY < 0)) texX = TEX - texX - 1;
      const tex = NS.Tex.wall(hit || 1, hit * 77 + 13);

      // 雾化 + 侧壁阴影
      const fog = Math.max(0.1, 1 - perp / MAX_DEPTH);
      if (drawStart < 0) drawStart = 0;
      if (drawEnd >= H) drawEnd = H - 1;
      if (drawEnd > drawStart) {
        ctx.drawImage(tex, texX, 0, 1, TEX, x, drawStart, 1, drawEnd - drawStart);
        if (side === 1) {
          ctx.fillStyle = `rgba(0,0,0,${0.28 + 0.4 * (1 - fog)})`;
          ctx.fillRect(x, drawStart, 1, drawEnd - drawStart);
        }
        const fa = 0.8 * (1 - fog);
        if (fa > 0.02) { ctx.fillStyle = `rgba(8,12,26,${fa})`; ctx.fillRect(x, drawStart, 1, drawEnd - drawStart); }
      }
    }

    // 精灵
    drawSprites(camera, sprites, horizon, dirX, dirY, planeX, planeY);

    // 返回 zbuffer 供战斗逻辑命中判定复用
    return zbuf;
  };

  function drawSprites(cam, sprites, horizon, dirX, dirY, planeX, planeY) {
    const invDet = 1 / (planeX * dirY - dirX * planeY);
    const order = sprites.map((s, i) => {
      const dx = s.x - cam.x, dy = s.y - cam.y;
      return { i, d: dx * dx + dy * dy };
    }).sort((a, b) => b.d - a.d);

    for (const o of order) {
      const sp = sprites[o.i];
      if (!sp || sp.dead) continue;
      const sx = sp.x - cam.x, sy = sp.y - cam.y;
      const transformX = invDet * (dirY * sx - dirX * sy);
      const transformY = invDet * (-planeY * sx + planeX * sy);
      if (transformY <= 0.05) continue;
      const screenX = (W / 2) * (1 + transformX / transformY);
      const scale = sp.scale || 1;
      const spriteH = Math.abs(H / transformY) * scale;
      const spriteW = spriteH * ((sp.tex.width) / (sp.tex.height));
      const vMove = sp.vmove || 0;
      let drawStartY = horizon - spriteH / 2 + cam.pitch * 0.6 + vMove * spriteH;
      const drawEndY = drawStartY + spriteH;
      let drawStartX = screenX - spriteW / 2;
      const drawEndX = screenX + spriteW / 2;

      // 逐列绘制并做 zbuffer 遮挡
      for (let stripe = drawStartX; stripe < drawEndX; stripe++) {
        const tx = (stripe - drawStartX) / spriteW;
        if (tx < 0 || tx > 1) continue;
        const sxI = stripe | 0;
        if (sxI < 0 || sxI >= W) continue;
        if (transformY > zbuf[sxI]) continue;
        const texX = (tx * sp.tex.width) | 0;
        if (sp.alpha < 1) ctx.globalAlpha = sp.alpha;
        ctx.drawImage(sp.tex, texX, 0, 1, sp.tex.height, sxI, drawStartY, 1, spriteH);
        ctx.globalAlpha = 1;
      }
    }
  }

  /* 屏幕中心射线命中测试（射击判定用）：返回命中墙距离或 null */
  Engine.rayHit = function (cam, maxDist) {
    const dirX = Math.cos(cam.ang), dirY = Math.sin(cam.ang);
    let mapX = cam.x | 0, mapY = cam.y | 0;
    const deltaX = Math.abs(1 / dirX), deltaY = Math.abs(1 / dirY);
    let stepX, stepY, sideX, sideY;
    if (dirX < 0) { stepX = -1; sideX = (cam.x - mapX) * deltaX; } else { stepX = 1; sideX = (mapX + 1 - cam.x) * deltaX; }
    if (dirY < 0) { stepY = -1; sideY = (cam.y - mapY) * deltaY; } else { stepY = 1; sideY = (mapY + 1 - cam.y) * deltaY; }
    let dist = 0, guard = 0;
    while (guard++ < 64) {
      if (sideX < sideY) { sideX += deltaX; mapX += stepX; dist = sideX - deltaX; } else { sideY += deltaY; mapY += stepY; dist = sideY - deltaY; }
      if (dist > maxDist) return null;
      if (mapX < 0 || mapY < 0 || mapX >= mapW || mapY >= mapH) return null;
      if (map[mapY][mapX] > 0) return { dist, type: map[mapY][mapX], x: mapX, y: mapY };
    }
    return null;
  };

  /* 两点视线检测（DDA 网格步进） */
  Engine.lineClear = function (x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.001) return true;
    const steps = Math.ceil(dist / 0.1);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x1 + dx * t, y = y1 + dy * t;
      if (isWall(x, y) !== 0) return false;
    }
    return true;
  };

  /* 移动碰撞检测 */
  Engine.canMove = function (x, y, radius) {
    const r = radius || 0.22;
    return isWall(x - r, y - r) === 0 && isWall(x + r, y - r) === 0 && isWall(x - r, y + r) === 0 && isWall(x + r, y + r) === 0;
  };
  Engine.solidAt = function (x, y) { return isWall(x, y) !== 0; };
})();
