/* ============================================================
 * 穿越火线1 CROSSFIRE — 免安装绿色版打包脚本（零网络依赖）
 * 原理：Electron 启动时自动加载 resources/app/ 作为应用入口。
 * 步骤：复制 electron/dist → 写入游戏代码 → 重命名 exe →
 *       写入自定义图标与版本信息（resedit）→ 生成启动说明。
 * 产出：release/穿越火线1-桌面版/穿越火线1.exe  （双击即玩）
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'node_modules', 'electron', 'dist');
const OUT = path.join(ROOT, 'release', '穿越火线1-桌面版');
const APP = path.join(OUT, 'resources', 'app');
const BRAND = '穿越火线1';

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

console.log('[1/6] 清理旧产物...');
rmrf(OUT);
rmrf(path.join(ROOT, 'release', '火线突击-桌面版'));

console.log('[2/6] 复制 Electron 运行时...');
cp(DIST, OUT);
// 删除默认示例应用，避免干扰
const defApp = path.join(OUT, 'resources', 'default_app.asar');
if (fs.existsSync(defApp)) fs.unlinkSync(defApp);

console.log('[3/6] 写入游戏代码到 resources/app/...');
fs.mkdirSync(APP, { recursive: true });
// 应用清单：Electron 入口
const pkg = {
  name: 'crossfire-client',
  version: '1.0.0',
  main: 'electron-main.js',
  productName: BRAND,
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

console.log('[4/6] 重命名主程序为 ' + BRAND + '.exe...');
const exeSrc = path.join(OUT, 'electron.exe');
const exeDst = path.join(OUT, BRAND + '.exe');
if (fs.existsSync(exeSrc)) fs.renameSync(exeSrc, exeDst);

console.log('[5/6] 写入自定义图标与版本信息...');
const ico1Path = path.join(ROOT, 'assets', 'icon1.ico');
const icoPath = fs.existsSync(ico1Path) ? ico1Path : path.join(ROOT, 'assets', 'icon.ico');
try {
  execFileSync(process.execPath, [path.join(ROOT, 'patch-exe.js'), exeDst, icoPath], { stdio: 'inherit' });
} catch (e) {
  console.warn('  [warn] 图标写入失败（不影响运行）:', e.message);
}

console.log('[6/6] 写启动说明...');
const readme = [
  BRAND + ' · CROSSFIRE — 桌面版',
  '',
  '双击「' + BRAND + '.exe」即可开始游戏（无需浏览器、无需联网）。',
  '',
  '操作：WASD 移动 / 鼠标左键开火 / 右键开镜 / R 换弹 / 空格跳跃 / Ctrl 蹲下 / Shift 冲刺 / 数字键 1-3 切枪',
  '',
  '注意：请保持整个「' + BRAND + '-桌面版」文件夹完整，不要单独移动 exe。',
  '',
  '可选：右键「' + BRAND + '.exe」→ 发送到 → 桌面快捷方式，即可在桌面一键启动。'
].join('\n');
fs.writeFileSync(path.join(OUT, '使用说明.txt'), readme, 'utf8');

console.log('\n✅ 打包完成！');
console.log('   位置：' + exeDst);
const size = fs.statSync(exeDst).size;
console.log('   主程序大小：' + (size / 1024 / 1024).toFixed(1) + ' MB');
