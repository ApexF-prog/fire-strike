# -*- coding: utf-8 -*-
"""生成高质量多尺寸应用图标：assets/icon.png + assets/icon.ico"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

S = 1024  # 4x supersample
DIR = os.path.dirname(os.path.abspath(__file__))
OUT_PNG = os.path.join(DIR, 'assets', 'icon.png')
OUT_ICO = os.path.join(DIR, 'assets', 'icon.ico')


def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


img = Image.new('RGBA', (S, S), (0, 0, 0, 0))

# 背景：深色金属渐变（上亮下暗）
bg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
bd = ImageDraw.Draw(bg)
for y in range(S):
    t = y / (S - 1)
    r = int(26 * (1 - t) + 10 * t)
    g = int(34 * (1 - t) + 13 * t)
    b = int(46 * (1 - t) + 18 * t)
    bd.line([(0, y), (S, y)], fill=(r, g, b, 255))
# 顶部高光弧
hl = Image.new('RGBA', (S, S), (0, 0, 0, 0))
hd = ImageDraw.Draw(hl)
hd.ellipse([-S * 0.3, -S * 0.75, S * 1.3, S * 0.45], fill=(120, 160, 210, 26))
bg = Image.alpha_composite(bg, hl)
# 斜向碳纤纹理
tex = Image.new('RGBA', (S, S), (0, 0, 0, 0))
td = ImageDraw.Draw(tex)
for i in range(-S, S * 2, 36):
    td.line([(i, 0), (i - S, S)], fill=(255, 255, 255, 7), width=10)
bg = Image.alpha_composite(bg, tex)

# 中央橙色瞄准环（发光层）
glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)
cx = cy = S / 2
R1 = S * 0.30
for w, a in [(90, 40), (56, 80), (38, 150)]:
    gd.ellipse([cx - R1, cy - R1, cx + R1, cy + R1], outline=(255, 120, 40, a), width=w)
glow = glow.filter(ImageFilter.GaussianBlur(26))
img = Image.alpha_composite(img, bg)
img = Image.alpha_composite(img, glow)

d = ImageDraw.Draw(img)
# 准星环（外圈橙，内圈亮黄）
ring_r = S * 0.285
ring_w = int(S * 0.055)
d.ellipse([cx - ring_r, cy - ring_r, cx + ring_r, cy + ring_r], outline=(255, 88, 32, 255), width=ring_w)
d.ellipse([cx - ring_r + ring_w * 0.42, cy - ring_r + ring_w * 0.42, cx + ring_r - ring_w * 0.42, cy + ring_r - ring_w * 0.42],
          outline=(255, 168, 72, 255), width=int(ring_w * 0.22))
# 四个方向准星刻度
tick_len = S * 0.16
tick_w = int(S * 0.05)
for (dx, dy) in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
    x1 = cx + dx * (ring_r + S * 0.075)
    y1 = cy + dy * (ring_r + S * 0.075)
    x2 = x1 + dx * tick_len
    y2 = y1 + dy * tick_len
    d.line([(x1, y1), (x2, y2)], fill=(255, 236, 210, 255), width=tick_w)
    d.line([(x1 + dx * 4, y1 + dy * 4), (x2 + dx * 4, y2 + dy * 4)], fill=(255, 128, 44, 255), width=max(2, tick_w // 4))
# 中心火点
dot_r = S * 0.052
d.ellipse([cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r], fill=(255, 244, 225, 255))
d.ellipse([cx - dot_r * 0.5, cy - dot_r * 0.5, cx + dot_r * 0.5, cy + dot_r * 0.5], fill=(255, 76, 30, 255))

# 下方 "CF" 标识
font_path = r'C:\Windows\Fonts\impact.ttf'
if os.path.exists(font_path):
    f = ImageFont.truetype(font_path, int(S * 0.20))
    txt = 'CF'
    bb = d.textbbox((0, 0), txt, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    tx = cx - tw / 2 - bb[0]
    ty = S * 0.745 - th / 2 - bb[1]
    d.text((tx + 5, ty + 7), txt, font=f, fill=(0, 0, 0, 190))
    d.text((tx, ty), txt, font=f, fill=(255, 244, 228, 255))
    d.text((tx, ty), txt, font=f, fill=None, stroke_width=2, stroke_fill=(255, 110, 44, 255))

# 圆角裁切
mask = rounded_mask(S, int(S * 0.19))
img.putalpha(mask)
img256 = img.resize((256, 256), Image.LANCZOS)
img256.save(OUT_PNG)

# 多尺寸 ICO
sizes = [16, 24, 32, 48, 64, 128, 256]
img.resize((256, 256), Image.LANCZOS).save(OUT_ICO, format='ICO', sizes=[(s, s) for s in sizes])
print('saved', OUT_PNG, os.path.getsize(OUT_PNG), OUT_ICO, os.path.getsize(OUT_ICO))
