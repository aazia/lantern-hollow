"""Paints the hollow's map (M) from the real terrain: run tools/map/sample.ts first.
   .venv/bin/python tools/map/paint.py <terrain.bin> <W> <H> <out.webp>
Painted overhead in the game's night palette (CLAUDE.md §4): moss valley floor, violet hills,
the river dark and glassy with lit banks, giant mushroom caps through the forest, brush texture
and a soft vignette. No labels: the client draws names and markers from content/world/places.json.
"""
import sys, os
import numpy as np, cv2
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'paint'))
import brush as B

src, W, H, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
d = np.fromfile(src, np.float32).reshape(H, W, 2)
h, river = d[..., 0], d[..., 1]
rng = np.random.default_rng(20261215)

# land colour by height: dark teal-moss low, lighter moss on the valley floor, violet on the hills
t = np.clip((h + 1) / 14, 0, 1)
lut = B.ramp([(0, '#1d4a3c'), (.12, '#2f6a48'), (.3, '#3f7a52'), (.5, '#4a5a6a'), (.75, '#4a3a6a'), (1, '#6a5a8a')], 256)
img = lut[(t * 255).astype(int)]
# hillshade from the height field (light from the upper left), painted in, not photographic
gy, gx = np.gradient(cv2.GaussianBlur(h, (0, 0), 2.0))
shade = np.clip(.75 + (-gx * .9 + gy * .9) * 1.4, .45, 1.25)
img = img * shade[..., None]
# brush texture: broad strokes of lighter and darker moss
for col, n, a in (('#5a9a5a', 900, .18), ('#1a3a30', 700, .2), ('#7a6aa8', 300, .12)):
    img = B.strokes(img.astype(np.float32), n, rng, col, length=40, width=7, alpha=a, wrap=False)
# the river: deep glassy teal, lighter toward the banks, a lit rim, painted ripples
water = river < 0
wd = np.clip(-river / 6, 0, 1)
wcol = B.ramp([(0, '#4ab0c0'), (.35, '#1e5a78'), (1, '#0e2a44')], 256)[(wd * 255).astype(int)]
rip = B.noise(W, H, 40, 3, wrap=False)
wcol = wcol * (0.9 + .2 * rip[..., None])
img = np.where(water[..., None], wcol, img)
bank = np.exp(-(river / 0.9) ** 2)[..., None]  # a pale lit edge along both banks
img = img * (1 - .55 * bank) + B.hexc('#bff0e0') * .55 * bank
# worn clearings at the named places (content/world/places.json), so the map shows where things are
import json
MAP = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'content', 'world', 'map.json')))
PL = json.load(open(os.path.join(os.path.dirname(__file__), '..', '..', 'content', 'world', 'places.json')))['places']
k = MAP['pixelsPerMetre']
px = lambda x, z: (int((x - MAP['xMin']) * k), int((MAP['zMax'] - z) * k))
clear = np.zeros((H, W), np.float32)
for p in PL:
    if p['kind'] in ('water',):
        continue
    cv2.circle(clear, px(p['x'], p['z']), int(4.5 * k), 1.0, -1, cv2.LINE_AA)
clear = cv2.GaussianBlur(clear, (0, 0), 6) * (river > 1)
img = B.blend(img.astype(np.float32), clear * .75, '#8a9a6a')
# giant mushroom caps through the forest (not in the river or right on its banks)
caps = []
for _ in range(140):
    i, j = rng.integers(0, W), rng.integers(0, H)
    if river[j, i] < 5 or h[j, i] > 9 or clear[j, i] > .05:
        continue
    caps.append((i, j, rng.uniform(9, 22)))
for i, j, r in sorted(caps, key=lambda c: c[1]):
    cv2.circle(img, (int(i + r * .25), int(j + r * .3)), int(r), tuple(float(x) for x in B.hexc('#14202a') * .9), -1, cv2.LINE_AA)  # shadow
    cv2.circle(img, (int(i), int(j)), int(r), tuple(float(x) for x in B.hexc('#e8885a')), -1, cv2.LINE_AA)  # salmon rim
    cv2.circle(img, (int(i - r * .1), int(j - r * .12)), int(r * .8), tuple(float(x) for x in B.hexc(['#9a8ad8', '#b8a0e8', '#7a9ad8'][int(r) % 3])), -1, cv2.LINE_AA)
    cv2.circle(img, (int(i - r * .3), int(j - r * .32)), max(1, int(r * .28)), tuple(float(x) for x in B.hexc('#e8e0ff')), -1, cv2.LINE_AA)
img = cv2.GaussianBlur(img.astype(np.float32), (0, 0), .7)
# vignette and a soft painted edge
yy, xx = np.mgrid[0:H, 0:W]
v = np.clip(1 - (((xx - W / 2) / (W * .62)) ** 2 + ((yy - H / 2) / (H * .62)) ** 2), 0, 1) ** .45
img = img * (.35 + .65 * v[..., None])
img = np.clip(img, 0, 1)
os.makedirs(os.path.dirname(out), exist_ok=True)
cv2.imwrite(out, cv2.cvtColor((img * 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 86])
print('painted', out, W, H)
