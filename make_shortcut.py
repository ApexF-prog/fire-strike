# -*- coding: utf-8 -*-
"""用 pywin32 创建标准的 Windows 桌面快捷方式（.lnk）"""
import os
import win32com.client

def create_shortcut():
    desktop = os.path.join(os.environ['USERPROFILE'], 'Desktop')
    exe = r'C:\Users\18776\Desktop\开发游戏\FireStrike\release\火线突击-桌面版\火线突击.exe'
    icon = r'C:\Users\18776\Desktop\开发游戏\FireStrike\assets\icon.png'
    workdir = os.path.dirname(exe)
    lnk = os.path.join(desktop, '火线突击.lnk')

    if not os.path.exists(exe):
        raise FileNotFoundError('找不到游戏主程序: ' + exe)

    shell = win32com.client.Dispatch('WScript.Shell')
    sc = shell.CreateShortCut(lnk)
    sc.Targetpath = exe
    sc.WorkingDirectory = workdir
    sc.Description = '火线突击 FIRE STRIKE — 原创 FPS 桌面游戏'
    if os.path.exists(icon):
        sc.IconLocation = icon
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
