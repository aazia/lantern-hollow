"""Paints the giant-mushroom textures: 3 cap palettes, gills, stem.

Run: .venv/bin/python tools/paint/mushroom_tex.py assets/src/textures
UV layout (set by tools/blender/mushroom.py):
  cap:  u = around, image top = centre of the cap, bottom = underside of the rolled rim
        (dome takes the top 82%, the rim the rest)
  gill: u = around, image top = outer rim, bottom = next to the stem
  stem: u = around, image top = under the cap, bottom = the roots
"""
import sys, os
import numpy as np
from brush import *

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(OUT, exist_ok=True)

CAPS = {
    'lavender': dict(top='#d2c8f4', hi='#ece6ff', mid='#a596dc', low='#6c5cb0', under='#2e2468',
                     blot='#d4c8fa', edge='#43357f', tint='#8fd4e8'),
    'blue':     dict(top='#bfe2f6', hi='#e2f6ff', mid='#7fa6dc', low='#4a62aa', under='#1e2a66',
                     blot='#c4e8ff', edge='#2c3f86', tint='#a6f0e0'),
    'rose':     dict(top='#f0cfe6', hi='#ffe8f6', mid='#c79ad6', low='#8a5ca6', under='#3a2252',
                     blot='#f6d4ee', edge='#5e3478', tint='#ffc8b0'),
    'peach':    dict(top='#f4dccb', hi='#fff1e6', mid='#d9a990', low='#a8708a', under='#4a2a48',
                     blot='#fff0e2', edge='#8a5a78', tint='#ffd0c0'),
    'coral':    dict(top='#ff8c8a', hi='#ffb8b0', mid='#e2546a', low='#a8305a', under='#4a1430',
                     blot='#ff9c98', edge='#8a2448', tint='#ff7a9a'),
}


def glowcap(name, stops, line, seed, ridges=48):
    """Caps that glow (bells, funnels): soft gradient, painted ridges, brighter edge."""
    W, H = 512, 512
    rng = np.random.default_rng(seed)
    img = canvas(W, H)
    vgradient(img, stops)
    rid = np.zeros((H, W), np.float32)
    for i in range(ridges):
        x = (i + rng.uniform(-.3, .3)) * W / ridges
        cv2.line(rid, (int(x), 0), (int(x + rng.normal(0, 4)), H), 1.0, 2, cv2.LINE_AA)
    blend(img, soft(rid, 1.5), line, .35)
    blend(img, noise(W, H, 6, seed) * .6, '#ffffff', .15)
    strokes(img, 300, rng, '#ffffff', 30, 2, .15, angle=90, jitter=10)
    save(img, os.path.join(OUT, f'cap-{name}.png'))


def cap(name, p, seed):
    W, H = 1024, 512
    rng = np.random.default_rng(seed)
    img = canvas(W, H)
    DOME = .82
    # painted light from above: light crown, darker toward the rim, a lit lip, a dark underside
    vgradient(img, [(0, p['under']), (.06, p['low']), (.16, p['low']), (.3, p['mid']),
                    (.62, p['top']), (.9, p['hi']), (1, p['hi'])])
    # broad colour variation (cool sky light on the crown)
    n = noise(W, H, 3, seed)
    crown = np.linspace(1, 0, H, dtype=np.float32)[:, None] ** 2.5
    blend(img, np.clip(n - .35, 0, 1) * 1.2 * crown, p['tint'], .35)
    blend(img, np.clip(.45 - n, 0, 1) * 1.5, p['low'], .25)

    # blotches: clusters of overlapping ellipses, lighter fill + darker broken outline
    items = []
    for _ in range(34):
        f = rng.uniform(.07, .74)
        stretch = 1 / max(.22, np.sin(f / DOME * np.pi / 2))
        cx, cy = rng.random() * W, f * H
        base = rng.uniform(14, 34)
        # irregular patch: a short wandering chain of overlapping ovals (never a neat round cluster)
        px, py, heading = cx, cy, rng.uniform(0, 2 * np.pi)
        for _ in range(rng.integers(4, 8)):
            heading += rng.normal(0, .7)
            px += np.cos(heading) * base * .55 * stretch
            py += np.sin(heading) * base * .3
            items.append((px, py, base * rng.uniform(.45, .9) * stretch, base * rng.uniform(.3, .6), rng.uniform(-35, 35)))
    bm = ellipse_mask(W, H, items, blur=2)
    edge = soft(ring(bm, 3), 1.5) * np.clip(noise(W, H, 12, seed + 1) * 1.6 - .2, 0, 1)
    shade = np.linspace(.35, 1, H, dtype=np.float32)[:, None]  # blotches fade toward the rim
    blend(img, bm * (1 - shade * .5), p['blot'], .75)
    blend(img, edge, p['edge'], .7)
    # a soft inner highlight in each blotch (top-left), like a painted bevel
    blend(img, soft(np.clip(bm - np.roll(np.roll(bm, 5, 0), 5, 1), 0, 1), 3), p['hi'], .55)

    # small dark pores with a lit lower lip
    pores = []
    for _ in range(140):
        f = rng.uniform(.1, .76)
        st = 1 / max(.25, np.sin(f / DOME * np.pi / 2))
        r = rng.uniform(2.5, 6)
        pores.append((rng.random() * W, f * H, r * st, r * .8, 0))
    pm = ellipse_mask(W, H, pores, blur=1)
    lip = np.clip(np.roll(pm, 3, 0) - pm, 0, 1)
    blend(img, pm, p['edge'], .55)
    blend(img, lip, p['hi'], .6)

    # brushwork: strokes that follow the curve of the cap, light and dark
    strokes(img, 900, rng, p['hi'], 46, 3, .18, angle=0, region=(.04, .8), jitter=8)
    strokes(img, 700, rng, p['low'], 40, 3, .16, angle=0, region=(.15, .82), jitter=8)
    # the rolled rim: bright painted edge line, broken up, plus little dark notches
    rim_y = int(DOME * H)
    line = np.zeros((H, W), np.float32)
    line[rim_y + 2:rim_y + 7] = 1
    line = soft(line, 2) * np.clip(noise(W, H, 20, seed + 2) * 1.8 - .3, 0, 1)
    blend(img, line, p['hi'], .9)
    notch = np.zeros((H, W), np.float32)
    for _ in range(46):
        x = rng.random() * W
        cv2.line(notch, (int(x), rim_y + 24), (int(x + rng.normal(0, 3)), H - 6), 1.0, 2, cv2.LINE_AA)
    blend(img, soft(notch, 1.5), p['under'], .35)
    save(img, os.path.join(OUT, f'cap-{name}.png'))


def gills(seed=7):
    W, H = 1024, 256
    rng = np.random.default_rng(seed)
    img = canvas(W, H)
    vgradient(img, [(0, '#5a2236'), (.25, '#b4526a'), (.6, '#ee8a86'), (.88, '#ffc8b8'), (1, '#ffe6dc')])
    dark = np.zeros((H, W), np.float32)
    light = np.zeros((H, W), np.float32)
    N = 110
    for i in range(N):
        x = (i + rng.uniform(-.25, .25)) * W / N
        start = 0 if i % 3 == 0 else rng.uniform(.25, .6)  # short gills between long ones
        y0 = int(H * (1 - start))
        cv2.line(dark, (int(x), 0), (int(x + rng.normal(0, 2)), y0), 1.0, 3, cv2.LINE_AA)
        cv2.line(light, (int(x + 4), 2), (int(x + 4), y0 - 4), 1.0, 1, cv2.LINE_AA)
    fade = np.linspace(.45, 1, H, dtype=np.float32)[:, None]  # gill lines darker toward the stem
    blend(img, soft(dark, 1) * fade, '#5a1626', .75)
    blend(img, soft(light, .5), '#ffe6d6', .45)
    blend(img, noise(W, H, 8, seed) * .5, '#ff7a5a', .25)
    save(img, os.path.join(OUT, 'gills.png'))


def stem(seed=11):
    W, H = 512, 1024
    rng = np.random.default_rng(seed)
    img = canvas(W, H)
    # bottom (t=0) roots in shadow and moss -> pale middle -> warm light from the gills at the top
    vgradient(img, [(0, '#263c34'), (.05, '#2e2a5c'), (.16, '#5e52a0'), (.42, '#b9acdf'),
                    (.75, '#e8def6'), (.93, '#f6e8f2'), (1, '#ffcdb6')])
    n = noise(W, H, 4, seed)
    blend(img, np.clip(n - .5, 0, 1) * 1.6, '#ffffff', .18)
    blend(img, np.clip(.5 - n, 0, 1) * 1.6, '#5e52a0', .2)
    strokes(img, 500, rng, '#fff6ff', 90, 3, .2, angle=90, jitter=6)
    strokes(img, 400, rng, '#6a5cae', 80, 3, .18, angle=90, region=(.25, 1), jitter=6)
    pores = []
    for _ in range(170):
        f = rng.uniform(.3, .95) ** .7
        r = rng.uniform(2, 7)
        pores.append((rng.random() * W, f * H, r * .8, r, 0))
    pm = ellipse_mask(W, H, pores, blur=1)
    blend(img, pm, '#4a3e86', .6)
    blend(img, np.clip(np.roll(pm, 3, 0) - pm, 0, 1), '#f4ecff', .55)
    # moss creeping up the roots
    moss = np.clip((np.linspace(-1.6, 1, H, dtype=np.float32)[:, None] - .78) * 6 + (noise(W, H, 10, seed + 3) - .5) * 2.5, 0, 1)
    blend(img, moss, '#2e5a36', .85)
    blend(img, moss * np.clip(noise(W, H, 40, seed + 4) - .55, 0, 1) * 3, '#8fd06a', .7)
    save(img, os.path.join(OUT, 'stem.png'))


for i, (k, p) in enumerate(CAPS.items()):
    cap(k, p, 100 + i)
gills()
stem()
glowcap('bell', [(0, '#0a3a48'), (.3, '#1a8a90'), (.7, '#5fe0d8'), (1, '#c8fff6')], '#0e5a66', 301)
glowcap('funnel', [(0, '#4a2418'), (.35, '#b0583a'), (.75, '#f0a070'), (1, '#ffe0c0')], '#7a3a20', 302, ridges=36)
print('painted', sorted(os.listdir(OUT)))
