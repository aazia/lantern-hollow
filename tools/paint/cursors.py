"""The cursor set (CLAUDE.md §3, assets.md §18.1b): hand-painted, big and cute, one image per
state (default, hover, talk, grab, busy) at 32, 64 and 128 px, each with a soft dark outline so
it reads on night scenes and bright UI alike. Painted large (8x the 128 px size) and shrunk.

Run: .venv/bin/python tools/paint/cursors.py assets/src/ui/cursors
Writes <state>-<size>.png and cursors.json (hotspots per size, and the CSS fallback per state).

Shapes, all original:
- default: a leaning liberty-cap mushroom, lavender cap with a salmon gill rim and pale stem,
  a warm sparkle at the cap's tip (the hotspot).
- hover: the same, glowing, with a brighter sparkle and two small ones.
- talk: the pointer with a little cream speech bubble of three dots.
- grab: a chunky closed mitten hand (hotspot in the palm).
- busy: a firefly with a ring of fading spores around it (hotspot at its middle).
"""
import json
import math
import os
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/src/ui/cursors'
SIZES = (32, 64, 128)
M = 1024  # master canvas; 1 unit = the whole cursor
OUTLINE = (27, 18, 48)  # deep plum, softer than black

LAV_HI, LAV, LAV_SH = (214, 200, 255), (170, 148, 240), (112, 86, 196)
SALMON, SALMON_SH = (255, 154, 122), (214, 98, 82)
STEM, STEM_SH = (246, 236, 220), (200, 178, 168)
CREAM = (255, 246, 228)
AMBER = (255, 196, 96)


def P(x, y):
    return (x * M, y * M)


def mask_poly(pts):
    im = Image.new('L', (M, M), 0)
    ImageDraw.Draw(im).polygon([P(*p) for p in pts], fill=255)
    return np.asarray(im, np.float32) / 255


def mask_ellipse(cx, cy, rx, ry, rot=0.0, n=96):
    c, s = math.cos(rot), math.sin(rot)
    pts = [(cx + rx * math.cos(t) * c - ry * math.sin(t) * s, cy + rx * math.cos(t) * s + ry * math.sin(t) * c)
           for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    return mask_poly(pts)


YY, XX = np.mgrid[0:M, 0:M].astype(np.float32) / M


class Layer:
    """Straight-alpha RGBA painting, composited front to back with over()."""

    def __init__(self):
        self.rgb = np.zeros((M, M, 3), np.float32)
        self.a = np.zeros((M, M), np.float32)

    def over(self, mask, col, alpha=1.0):
        """Paint col (an rgb tuple, or an (M, M, 3) array) over everything, through mask."""
        m = np.clip(mask * alpha, 0, 1)
        col = np.asarray(col, np.float32)
        if col.ndim == 1:
            col = col[None, None]
        out_a = m + self.a * (1 - m)
        safe = np.maximum(out_a, 1e-6)[..., None]
        self.rgb = (col * m[..., None] + self.rgb * (self.a * (1 - m))[..., None]) / safe
        self.a = out_a

    def under(self, mask, col, alpha=1.0):
        """Paint behind everything already there (outlines, glows)."""
        m = np.clip(mask * alpha, 0, 1)
        col = np.asarray(col, np.float32)[None, None]
        out_a = self.a + m * (1 - self.a)
        safe = np.maximum(out_a, 1e-6)[..., None]
        self.rgb = (self.rgb * self.a[..., None] + col * (m * (1 - self.a))[..., None]) / safe
        self.a = out_a


def blur(mask, r):
    return cv2.GaussianBlur(np.clip(mask, 0, 1).astype(np.float32), (0, 0), r * M)


def grow(mask, r):
    """Dilate a mask by r units with a round brush, soft-edged."""
    k = int(r * M) * 2 + 1
    out = cv2.dilate(np.clip(mask, 0, 1).astype(np.float32), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))
    return cv2.GaussianBlur(out, (0, 0), 1.5)


def shift(mask, dx, dy):
    """Move a mask by (dx, dy) units, without wrapping round the edges."""
    return cv2.warpAffine(mask, np.float32([[1, 0, dx * M], [0, 1, dy * M]]), (M, M))


def shade(c_hi, c_lo, t):
    """Per-pixel mix between two colours by t (0 = hi)."""
    t = np.clip(t, 0, 1)[..., None]
    return np.asarray(c_hi, np.float32) * (1 - t) + np.asarray(c_lo, np.float32) * t


def outline(L, width=.034, shadow=True):
    """The soft dark outline (and a faint drop shadow) behind the whole cursor."""
    body = L.a.copy()
    L.under(grow(body, width), OUTLINE, .96)
    if shadow:
        sh = shift(blur(grow(body, width), .02), .018, .025)
        L.under(sh, (0, 0, 0), .35)


def sparkle(L, cx, cy, r, col=(255, 240, 200), glow=.6):
    """A four-point star with a warm glow."""
    d = np.hypot(XX - cx, YY - cy)
    L.over(np.exp(-(d / (r * .9)) ** 2), AMBER, glow)
    ax, ay = np.abs(XX - cx), np.abs(YY - cy)
    star = np.clip(1 - (np.sqrt(ax) + np.sqrt(ay)) / math.sqrt(r), 0, 1) ** 1.2
    L.over(np.clip(star * 3, 0, 1), col)
    L.over(np.exp(-(d / (r * .18)) ** 2), (255, 255, 255))


def mushroom(L, glow=False):
    """The pointer: a liberty-cap mushroom leaning 45°, tip at the top left."""
    tip = (.075, .075)
    ang = math.radians(45)
    ux, uy = math.cos(ang), math.sin(ang)  # along the axis (towards the stem)
    vx, vy = -uy, ux  # across

    def at(u, v):
        return (tip[0] + ux * u + vx * v, tip[1] + uy * u + vy * v)

    CAP = .50
    cap = []
    for u in np.linspace(0, CAP, 40):  # one side, tip to rim
        w = .2 * (u / CAP) ** .62 * (1 + .12 * math.sin(math.pi * u / CAP))
        cap.append(at(u, w))
    for t in np.linspace(0, 1, 24):  # the rim, gently bell-curved
        v = .2 * 1.0 * (1 - 2 * t)
        cap.append(at(CAP + .035 * math.cos(math.pi * (t - .5)) ** 2, v * 1.0))
    for u in np.linspace(CAP, 0, 40):
        w = .2 * (u / CAP) ** .62 * (1 + .12 * math.sin(math.pi * u / CAP))
        cap.append(at(u, -w))
    capm = mask_poly(cap)

    # stem: from under the cap to the bottom right, gently curved, a little fatter at the foot
    stem_l, stem_r = [], []
    for u in np.linspace(CAP - .02, .93, 30):
        k = (u - CAP) / (.93 - CAP)
        bend = .03 * math.sin(math.pi * k)
        w = .058 + .02 * k ** 2
        stem_l.append(at(u, bend + w))
        stem_r.append(at(u, bend - w))
    foot = [at(.93 + .03 * math.cos(t), .03 * math.sin(math.pi * .5) + .078 * math.sin(t)) for t in np.linspace(math.pi / 2, -math.pi / 2, 12)]
    stemm = mask_poly(stem_l + foot[::-1] + stem_r[::-1])

    # coordinates along / across the axis for shading
    U = (XX - tip[0]) * ux + (YY - tip[1]) * uy
    V = (XX - tip[0]) * vx + (YY - tip[1]) * vy

    if glow:
        L.over(blur(grow(np.maximum(capm, stemm), .03), .035), (150, 230, 255), .55)

    L.over(stemm, shade(STEM, STEM_SH, (V + .07) / .14 * .8))
    # warm rim light on the stem's right edge
    L.over(stemm * np.clip((-V - .02) / .05, 0, 1), (255, 200, 150), .45)

    # cap: lit from the top left, lavender, darker towards the rim and the lower side
    t = np.clip(.15 + .55 * (U / CAP) + .5 * (-V / .2) * .5, 0, 1)
    L.over(capm, shade(LAV_HI, LAV_SH, t))
    # the glowing salmon gill rim along the cap's bottom edge
    rim = capm * np.clip((U - (CAP - .085)) / .03, 0, 1)
    L.over(rim, shade(SALMON, SALMON_SH, np.clip((-V + .2) / .4, 0, 1)))
    # pale spots
    for (u, v, r) in ((.17, .03, .026), (.3, -.06, .022), (.33, .08, .018)):
        L.over(mask_ellipse(*at(u, v), r, r * .85), (240, 232, 255), .85)
    # a soft highlight streak on the lit side
    L.over(capm * np.exp(-((V - .06) / .035) ** 2) * np.clip(1 - U / (CAP * .9), 0, 1), (255, 255, 255), .35)
    return tip


def pointer(L, glow=False):
    tip = mushroom(L, glow)
    outline(L)
    sparkle(L, tip[0] + .005, tip[1] + .005, .085 if glow else .06, glow=.8 if glow else .55)
    if glow:
        sparkle(L, .6, .14, .035, glow=.5)
        sparkle(L, .16, .62, .028, glow=.5)
    return tip


def draw_default():
    L = Layer(); return L, pointer(L)


def draw_hover():
    L = Layer(); return L, pointer(L, glow=True)


def draw_talk():
    L = Layer()
    tip = mushroom(L)
    # speech bubble at the top right, its tail pointing back at the cap
    bub = np.maximum(mask_ellipse(.73, .25, .215, .165), mask_poly([(.56, .33), (.5, .47), (.66, .38)]))
    L.over(bub, shade(CREAM, (236, 214, 200), np.clip((YY - .1) / .35, 0, 1)))
    outline(L)
    for i, x in enumerate((.645, .73, .815)):
        L.over(mask_ellipse(x, .25, .028, .028), (LAV_SH if i != 1 else SALMON_SH))
    sparkle(L, tip[0] + .005, tip[1] + .005, .06)
    return L, tip


def draw_grab():
    """A chunky closed mitten hand, knuckles up."""
    L = Layer()
    palm = mask_ellipse(.5, .6, .27, .25)
    fingers = [mask_ellipse(x, .37 + .02 * abs(i - 1.5), .085, .1) for i, x in enumerate((.32, .45, .58, .7))]
    thumb = mask_ellipse(.25, .62, .1, .14, math.radians(-30))
    cuff = mask_poly([(.33, .8), (.67, .8), (.66, .95), (.34, .95)])
    skin = lambda m: shade(CREAM, (226, 192, 176), np.clip((YY - .3) / .6, 0, 1) * .9 + np.clip((XX - .45) / .6, 0, 1) * .3)
    L.over(cuff, shade(LAV, LAV_SH, np.clip((XX - .3) / .4, 0, 1)))
    L.over(np.clip(np.maximum.reduce([palm, thumb] + fingers), 0, 1), skin(None))
    # finger creases (thin plum lines between the knuckles) and the thumb's edge
    for x in (.385, .515, .64):
        L.over(mask_poly([(x - .008, .33), (x + .008, .33), (x + .006, .47), (x - .006, .47)]), (120, 84, 110), .55)
    L.over(mask_ellipse(.31, .62, .05, .09, math.radians(-30)) * (1 - thumb) * palm, (120, 84, 110), .25)
    L.over(mask_ellipse(.6, .66, .07, .045), SALMON, .35)  # a little blush on the palm
    outline(L)
    sparkle(L, .82, .22, .04, glow=.5)
    return L, (.5, .55)


def draw_busy():
    """A firefly with a ring of fading spores: something is happening."""
    L = Layer()
    for i in range(9):
        a = -math.pi / 2 + i * 2 * math.pi / 10
        x, y, k = .5 + .34 * math.cos(a), .5 + .34 * math.sin(a), 1 - i / 10
        L.over(mask_ellipse(x, y, .035 + .03 * k, .035 + .03 * k), shade(AMBER, LAV, np.full((M, M), 1 - k)), .35 + .65 * k)
    # wings, body, glowing tail
    L.over(mask_ellipse(.43, .4, .09, .14, math.radians(-30)), (220, 236, 255), .75)
    L.over(mask_ellipse(.57, .4, .09, .14, math.radians(30)), (220, 236, 255), .75)
    L.over(mask_ellipse(.5, .43, .07, .09), (70, 52, 96))
    L.over(mask_ellipse(.5, .34, .055, .05), (52, 38, 72))
    L.over(mask_ellipse(.5, .58, .085, .1), shade((255, 236, 170), AMBER, np.clip((YY - .5) / .18, 0, 1)))
    outline(L)
    d = np.hypot(XX - .5, YY - .6)
    L.over(np.exp(-(d / .12) ** 2), AMBER, .45)
    L.over(mask_ellipse(.475, .325, .012, .012), (255, 255, 255))
    L.over(mask_ellipse(.525, .325, .012, .012), (255, 255, 255))
    return L, (.5, .5)


STATES = {
    'default': (draw_default, 'default'),
    'hover': (draw_hover, 'pointer'),
    'talk': (draw_talk, 'pointer'),
    'grab': (draw_grab, 'grab'),
    'busy': (draw_busy, 'wait'),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {'about': 'Cursor set (CLAUDE.md §3, assets §18.1b), painted by tools/paint/cursors.py. '
            'CSS: cursor: url(<state>-<size>.png) x y, <fallback>; hotspot [x, y] in pixels per size.',
            'sizes': {'normal': 64, 'big': 96, 'huge': 128}, 'states': {}}
    for name, (draw, fallback) in STATES.items():
        L, hot = draw()
        edge = np.clip(np.minimum.reduce([XX, YY, 1 - XX, 1 - YY]) / .025, 0, 1)
        L.a = L.a * edge
        rgba = np.dstack([np.clip(L.rgb, 0, 255), np.clip(L.a * 255, 0, 255)]).astype(np.uint8)
        big = Image.fromarray(rgba)
        meta['states'][name] = {'fallback': fallback, 'hotspot': {}}
        for s in SIZES + (96,):
            big.resize((s, s), Image.LANCZOS).save(os.path.join(OUT, f'{name}-{s}.png'), optimize=True)
            meta['states'][name]['hotspot'][str(s)] = [min(s - 1, round(hot[0] * s)), min(s - 1, round(hot[1] * s))]
    with open(os.path.join(OUT, 'cursors.json'), 'w') as f:
        json.dump(meta, f, indent=1)
        f.write('\n')
    print('cursors:', ', '.join(STATES), 'at', ', '.join(str(s) for s in SIZES + (96,)), 'px ->', OUT)


if __name__ == '__main__':
    main()
