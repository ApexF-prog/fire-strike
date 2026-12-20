#!/usr/bin/env python3
# 压缩 GLB 贴图：把 4K PNG 降采样到 1024，减小体积加速网页加载
import struct, json, io, sys
from PIL import Image

SRC = sys.argv[1] if len(sys.argv) > 1 else 'soldier.glb'
DST = sys.argv[2] if len(sys.argv) > 2 else 'soldier_small.glb'
TARGET = int(sys.argv[3]) if len(sys.argv) > 3 else 1024

with open(SRC, 'rb') as f:
    data = f.read()

magic, version, length = struct.unpack('<III', data[:12])
assert hex(magic) == '0x46546c67', 'not a GLB'
off = 12
clen, ctype = struct.unpack('<II', data[off:off+8]); off += 8
gltf = json.loads(data[off:off+clen]); off += clen
blen, btype = struct.unpack('<II', data[off:off+8]); off += 8
binstart = off
bindata = bytearray(data[binstart:])

bufviews = gltf.get('bufferViews', [])
images = gltf.get('images', [])

# 收集每个 bufferView 的原始数据
chunks = []
for bv in bufviews:
    s = bv.get('byteOffset', 0)
    e = s + bv['byteLength']
    chunks.append(bytearray(bindata[s:e]))

print(f'bufferViews={len(bufviews)}, images={len(images)}')

# 降采样 image 引用的 bufferView
for i, im in enumerate(images):
    bvidx = im['bufferView']
    bv = bufviews[bvidx]
    png = bytes(chunks[bvidx])
    img = Image.open(io.BytesIO(png))
    print(f'  img{i}: {img.size} {img.mode} ({len(png)} bytes)')
    img = img.convert('RGBA')
    if max(img.size) > TARGET:
        img = img.resize((TARGET, TARGET), Image.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format='PNG', optimize=True)
    newpng = buf.getvalue()
    print(f'    -> {len(newpng)} bytes')
    chunks[bvidx] = bytearray(newpng)

# 重新排列（4 字节对齐）
newbin = bytearray()
for idx, bv in enumerate(bufviews):
    while len(newbin) % 4 != 0:
        newbin.append(0)
    bv['byteOffset'] = len(newbin)
    newbin += chunks[idx]
    bv['byteLength'] = len(chunks[idx])

# buffer 总长度
gltf['buffers'][0]['byteLength'] = len(newbin)

# 重新序列化
jsonbytes = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
while len(jsonbytes) % 4 != 0:
    jsonbytes += b' '

total = 12 + 8 + len(jsonbytes) + 8 + len(newbin)
with open(DST, 'wb') as f:
    f.write(struct.pack('<III', 0x46546c67, 2, total))
    f.write(struct.pack('<II', len(jsonbytes), 0x4e4f534a))
    f.write(jsonbytes)
    f.write(struct.pack('<II', len(newbin), 0x004e4942))
    f.write(newbin)

print(f'OK: {SRC} ({len(data)} bytes) -> {DST} ({total} bytes)')
