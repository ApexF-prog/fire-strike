# -*- coding: utf-8 -*-
"""用 pywin32 创建标准的 Windows 桌面快捷方式（.lnk）
图标直接指向 exe 内嵌资源（IconIndex=0），避免 png 图标在部分系统上显示空白。"""
import os
import win32com.client

BRAND = '穿越火线'

def create_shortcut():
    desktop = os.path.join(os.environ['USERPROFILE'], 'Desktop')
    exe = os.path.join(os.environ['USERPROFILE'], 'Desktop', '开发游戏', 'FireStrike', 'release', BRAND + '-桌面版', BRAND + '.exe')
    ico = os.path.join(os.environ['USERPROFILE'], 'Desktop', '开发游戏', 'FireStrike', 'assets', 'icon.ico')
    workdir = os.path.dirname(exe)
    lnk = os.path.join(desktop, BRAND + '.lnk')

    if not os.path.exists(exe):
        raise FileNotFoundError('找不到游戏主程序: ' + exe)

    # 清理旧名字快捷方式
    for old in ('火线突击.lnk',):
        p = os.path.join(desktop, old)
        if os.path.exists(p):
            try:
                os.remove(p)
                print('已移除旧快捷方式:', p)
            except Exception as e:
                print('移除旧快捷方式失败（可手动删除）:', p, e)

    shell = win32com.client.Dispatch('WScript.Shell')
    sc = shell.CreateShortCut(lnk)
    sc.Targetpath = exe
    sc.WorkingDirectory = workdir
    sc.Description = BRAND + ' CROSSFIRE — 原创 FPS 桌面游戏'
    # 优先使用 exe 内嵌图标（最稳定），回退 ico 文件
    if os.path.exists(ico):
        sc.IconLocation = ico + ',0'
    else:
        sc.IconLocation = exe + ',0'
    sc.save()

    # 验证
    check = shell.CreateShortCut(lnk)
    print('已创建桌面快捷方式:', lnk)
    print('  目标:', check.Targetpath)
    print('  工作目录:', check.WorkingDirectory)
    print('  图标:', check.IconLocation)
    print('  存在:', os.path.exists(lnk))

if __name__ == '__main__':
    create_shortcut()
