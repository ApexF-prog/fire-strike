/* ============================================================
 * patch-exe.js — 给 Electron 主程序写入自定义图标与版本信息
 * 解决：桌面/资源管理器里 exe 图标为空白或显示 Electron 默认图标
 * 用法：node patch-exe.js <exe路径> [ico路径]
 * ============================================================ */
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('resedit');

const BRAND = '穿越火线1';
const EN = 'CROSSFIRE';

function patch(exePath, icoPath) {
  const exeBuf = fs.readFileSync(exePath);
  const icoBuf = fs.readFileSync(icoPath);

  const exe = R.NtExecutable.from(exeBuf, { ignoreCert: true });
  const res = R.NtExecutableResource.from(exe);

  // ---- 1. 替换图标资源（所有图标组）----
  const groups = R.Resource.IconGroupEntry.fromEntries(res.entries);
  const iconFile = R.Data.IconFile.from(icoBuf);
  const icons = iconFile.icons.map(it => it.data);
  console.log('  [icon] 图标组:', groups.map(g => `id=${g.id} lang=${g.lang} n=${g.icons.length}`).join(', '));
  console.log('  [icon] 新图标尺寸数:', icons.length);
  if (groups.length === 0) {
    R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, icons);
  } else {
    for (const g of groups) {
      R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, g.id, g.lang, icons);
    }
  }

  // ---- 2. 改写版本信息（产品名 / 文件描述 / 原始文件名）----
  const vis = R.Resource.VersionInfo.fromEntries(res.entries);
  console.log('  [ver] 版本资源数:', vis.length);
  let first = true;
  for (const vi of vis) {
    const langs = vi.getAllLanguagesForStringValues();
    for (const lang of langs) {
      const cur = vi.getStringValues(lang) || {};
      const next = Object.assign({}, cur, {
        CompanyName: BRAND + ' 原创工作室',
        FileDescription: BRAND + ' — 第一人称射击游戏',
        InternalName: 'crossfire-client',
        OriginalFilename: BRAND + '.exe',
        ProductName: BRAND,
        LegalCopyright: '© ' + new Date().getFullYear() + ' ' + BRAND + ' 原创项目（非官方）',
      });
      if (first) {
        console.log('  [ver] 原字段:', JSON.stringify(Object.keys(cur)));
        first = false;
      }
      vi.setStringValues(lang, next, true);
    }
    vi.setFileVersion(1, 0, 0, 0);
    vi.setProductVersion(1, 0, 0, 0);
    vi.outputToResourceEntries(res.entries);
  }

  // ---- 3. 写回 ----
  res.outputResource(exe);
  const outBuf = Buffer.from(exe.generate());
  fs.writeFileSync(exePath, outBuf);
  console.log('  [ok] 已写入图标与版本信息 ->', exePath, '(' + (outBuf.length / 1024 / 1024).toFixed(1) + ' MB)');
}

const target = process.argv[2] || path.join(__dirname, 'release', '穿越火线1-桌面版', '穿越火线1.exe');
const ico = process.argv[3] || path.join(__dirname, 'assets', 'icon.ico');
console.log('patch-exe:', target);
patch(target, ico);
