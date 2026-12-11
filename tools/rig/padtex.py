# Meshy 색 그림의 조각 사이 검은 빈 곳을, 가장 가까운 조각 색으로 채움 (줄이거나 멀리서 볼 때 검은 줄이 번지지 않게)
# python padtex.py base.png uv.json out.png
import sys, json
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
src, uvf, out = sys.argv[1:4]
im = np.asarray(Image.open(src).convert('RGB'))
H, W = im.shape[:2]
d = json.load(open(uvf)); uv = np.array(d['uv']).reshape(-1, 2); idx = np.array(d['idx']).reshape(-1, 3)
mask = Image.new('L', (W, H), 0); dr = ImageDraw.Draw(mask)
for t in idx:
    dr.polygon([(uv[i, 0] * W, uv[i, 1] * H) for i in t], fill=255)
m = np.asarray(mask) > 0
m = ndimage.binary_erosion(m, iterations=2)  # 가장자리 2픽셀(이미 검게 섞인 곳)도 안쪽 색으로
_, (iy, ix) = ndimage.distance_transform_edt(~m, return_indices=True)
outim = im[iy, ix]
Image.fromarray(outim).save(out)
print('covered', round(m.mean(), 3))
