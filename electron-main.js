/* ============================================================
 * 穿越火线1 CROSSFIRE — Electron 主进程
 * 像 CF 端游一样：独立窗口、全屏、无浏览器 UI、沉浸式
 * ============================================================ */
'use strict';
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('path');

let win = null;

// GPU 加速保障：部分集显/虚拟机默认被 Chromium 列入黑名单，导致回退软件渲染严重卡顿
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');

// 窗口/任务栏图标：优先 ico（Windows 多尺寸最清晰），回退 png
function appIcon() {
  const fs = require('fs');
  const ico1 = path.join(__dirname, 'assets', 'icon1.ico');
  if (fs.existsSync(ico1)) return ico1;
  const ico = path.join(__dirname, 'assets', 'icon.ico');
  return fs.existsSync(ico) ? ico : path.join(__dirname, 'assets', 'icon.png');
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#0b0e13',
    autoHideMenuBar: true,          // 隐藏菜单栏（像游戏客户端）
    fullscreenable: true,
    useContentSize: true,
    title: '穿越火线1 CROSSFIRE',
    icon: appIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'electron-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,   // 切窗口/失焦时不降频，避免恢复时顿卡
      // 允许 pointer lock（鼠标锁定是 FPS 核心）
      // 注意：electron 默认已支持 pointer lock，无需额外开关
    },
  });

  // 去掉默认菜单，纯游戏体验（CF 客户端无菜单栏）
  Menu.setApplicationMenu(null);

  // 加载游戏
  win.loadFile(path.join(__dirname, 'index.html'));

  // 拦截新窗口（外链用系统浏览器打开）
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  // 禁止右键默认菜单（游戏内右键是开镜）
  win.webContents.on('context-menu', () => {});

  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
