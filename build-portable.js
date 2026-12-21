/* ============================================================
 * FireStrike — 免安装绿色版打包脚本（零网络依赖）
 * 原理：Electron 启动时自动加载 resources/app/ 作为应用入口。
 * 只需复制 electron/dist + 把游戏代码放进 resources/app/ 即可。
 * 产出：release/火线突击-桌面版/火线突击.exe  （双击即玩）
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'node_modules', 'electron', 'dist');
const OUT = path.join(ROOT, 'release', '火线突击-桌面版');
const APP = path.join(OUT, 'resources', 'app');

function rmrf(p) { if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true }); }
function cp(src, dst) {
  const st = fs.statSync(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const n of fs.readdirSync(src)) cp(path.join(src, n), path.join(dst, n));
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

console.log('[1/5] 清理旧产物...');
rmrf(OUT);

console.log('[2/5] 复制 Electron 运行时...');
cp(DIST, OUT);
// 删除默认示例应用，避免干扰
const defApp = path.join(OUT, 'resources', 'default_app.asar');
if (fs.existsSync(defApp)) fs.unlinkSync(defApp);

console.log('[3/5] 写入游戏代码到 resources/app/...');
fs.mkdirSync(APP, { recursive: true });
// 应用清单：Electron 入口
const pkg = {
  name: 'firestrike',
  version: '1.0.0',
  main: 'electron-main.js',
  productName: '火线突击 FIRE STRIKE',
  dependencies: {}
};
fs.writeFileSync(path.join(APP, 'package.json'), JSON.stringify(pkg, null, 2));

// 需要打包的文件/目录
const items = [
  'index.html', 'style.css', 'electron-main.js', 'electron-preload.js',
  'js', 'assets'
];
for (const it of items) {
  const src = path.join(ROOT, it);
  if (fs.existsSync(src)) cp(src, path.join(APP, it));
}

console.log('[4/5] 重命名主程序为 火线突击.exe...');
const exeSrc = path.join(OUT, 'electron.exe');
const exeDst = path.join(OUT, '火线突击.exe');
if (fs.existsSync(exeSrc)) fs.renameSync(exeSrc, exeDst);

console.log('[5/5] 写启动说明...');
const readme = [
  '火线突击 FIRE STRIKE — 桌面版',
  '',
  '双击「火线突击.exe」即可开始游戏（无需浏览器、无需联网）。',
  '',
  '操作：WASD 移动 / 鼠标左键开火 / 右键开镜 / R 换弹 / 空格跳跃 / Ctrl 蹲下 / Shift 冲刺',
  '',
  '注意：请保持整个「火线突击-桌面版」文件夹完整，不要单独移动 exe。',
  '',
  '可选：右键「火线突击.exe」→ 发送到 → 桌面快捷方式，即可在桌面一键启动。'
].join('\n');
fs.writeFileSync(path.join(OUT, '使用说明.txt'), readme, 'utf8');

console.log('\n✅ 打包完成！');
console.log('   位置：' + exeDst);
const size = fs.statSync(exeDst).size;
console.log('   主程序大小：' + (size / 1024 / 1024).toFixed(1) + ' MB');
