/* ============================================================
 * FireStrike — Electron preload（安全桥接）
 * 暴露最小化 API 给渲染进程（当前游戏纯本地运行，无需额外能力）
 * ============================================================ */
'use strict';
const { contextBridge } = require('electron');

// 预留：后续需要读写本地存档文件、截屏、全屏切换等能力时可在此扩展
contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  isElectron: true,
});
