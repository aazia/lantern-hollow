"""Screen-effect textures. For now one: the ghost frost (survival.md §16.6,
decisions/2026-12-16-visuals-ghost-look.md), which creeps in from the edges of the view while you're a ghost.

Run: .venv/bin/python tools/paint/fx_tex.py assets/src/textures/fx
Writes frost.png: 256 px, tiles seamlessly (built from periodic, spectrum-shaped noise). It's a mask, not a picture.
The shader colours it, so the colours stay in src/ui/ghost-look.ts:
- R: crystal: painted frost feathers (spine, barbs, smaller barbs), like frost on a pane. It shapes the frost's front and its
  bright needles.
- G: which of the two frost colours (teal or lavender): broad, soft patches.
- B: dark detail: thin gaps hugging each crystal, so the frost has depth instead of reading milky.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/src/textures/fx'
N = 256
rng = np.random.default_rng(20261216)

fy = np.fft.fftfreq(N)[:, None]
fx = np.fft.fftfreq(N)[None, :]
fr = np.hypot(fx, fy) + 1e-9


def periodic(spectrum):
    """White noise shaped by a spectrum: periodic in both directions, so the texture tiles."""
    w = np.fft.fft2(rng.standard_normal((N, N)))
    n = np.real(np.fft.ifft2(w * spectrum))
    n -= n.mean()
    return n / (n.std() + 1e-9)


def band(lo, hi):
    return np.exp(-((np.log(fr) - np.log((lo * hi) ** 0.5)) ** 2) / (2 * (np.log(hi / lo) / 2.5) ** 2))


def norm(a):
    a = a - a.min()
    return a / (a.max() + 1e-9)


# crystal: frost feathers painted as strokes: a gently curving spine with barbs branching off at about 60 degrees,
# shorter toward the tip, and smaller feathers growing off the barbs. Painted at 4x on a wrapping canvas
# (every stroke is drawn at the 9 tile offsets) and shrunk, so it tiles and the needles stay fine.
S = N * 4
canvas = Image.new('L', (S, S), 0)
draw = ImageDraw.Draw(canvas)


def line(a, b, width, value):
    for ox in (-S, 0, S):
        for oy in (-S, 0, S):
            draw.line([(a[0] + ox, a[1] + oy), (b[0] + ox, b[1] + oy)], fill=value, width=width)


def feather(x, y, angle, length, depth, value):
    steps = 14
    bend = rng.uniform(-0.25, 0.25)
    pts = []
    for i in range(steps + 1):
        t = i / steps
        a = angle + bend * t
        pts.append((x + np.cos(a) * length * t, y + np.sin(a) * length * t))
    w = max(1, int(3 * depth + 1))
    for p0, p1 in zip(pts, pts[1:]):
        line(p0, p1, w, value)
    if depth == 0:
        return
    for i in range(2, steps, 2 if depth > 1 else 3):
        t = i / steps
        bx, by = pts[i]
        for side in (-1, 1):
            if rng.random() < 0.15:
                continue
            ba = angle + bend * t + side * rng.uniform(0.85, 1.2)
            bl = length * (1 - t) * rng.uniform(0.35, 0.55)
            feather(bx, by, ba, bl, depth - 1, int(value * 0.8))


for _ in range(52):
    feather(rng.uniform(0, S), rng.uniform(0, S), rng.uniform(0, 2 * np.pi), rng.uniform(0.18, 0.42) * S, 2, int(rng.uniform(170, 255)))
crystal = np.asarray(canvas.filter(ImageFilter.GaussianBlur(1.6)).resize((N, N), Image.LANCZOS), np.float32) / 255
patch = norm(periodic(band(0.004, 0.02)))
crystal = norm(np.clip(crystal * 1.4, 0, 1) * (0.55 + 0.6 * patch) + 0.10 * norm(periodic(band(0.05, 0.3))))

hue = norm(periodic(band(0.004, 0.015)))
hue = np.clip((hue - 0.5) * 1.6 + 0.5, 0, 1)

# dark detail: the thin gaps hugging each crystal, so the frost has depth instead of reading milky
soft = np.asarray(Image.fromarray((crystal * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.5)), np.float32) / 255
dark = norm(np.clip(soft - crystal, 0, 1) ** 0.7)

img = np.stack([crystal, hue, dark], -1)
os.makedirs(OUT, exist_ok=True)
Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'frost.png'), optimize=True)
print('wrote', os.path.join(OUT, 'frost.png'))
