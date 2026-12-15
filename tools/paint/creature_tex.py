"""Hand-painted card and eye textures for creatures (RGBA PNG).

- feather.png: a contour feather: soft vane, pale shaft, fine barbs, darker base.
- flight.png: a long flight feather (wings and tail plumes).
- fur.png: a tapered clump of strands (fluff, moth fuzz).
- moss.png: a tuft of moss fronds with tiny pale tips.
- eye_<name>.png: iris and pupil with painted catch-lights, square, centred.

Cards are painted in light neutral values; the game multiplies them by the
creature's colours. Row 0 is the TOP of the image (UV v = 1).

Run: .venv/bin/python tools/paint/creature_tex.py assets/src/textures/creatures
"""
import os, sys
import numpy as np
import cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from brush import hexc

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(5)


def save_rgba(img, alpha, name):
    rgb = (np.clip(img, 0, 1) * 255).astype(np.uint8)[..., ::-1]
    a = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    cv2.imwrite(os.path.join(OUT, name), np.dstack([rgb, a]))


def feather(w, h, name, slim=1.0, notch=True):
    """A feather pointing up (base at the bottom of the image)."""
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    v = 1 - yy / h            # 0 at the base, 1 at the tip
    x = (xx - w / 2) / (w / 2)  # -1..1 across
    # vane outline: widest at ~35%, rounded tip, slightly asymmetric
    half = (np.maximum(np.sin(np.clip(v, 0, 1) * np.pi), 0) ** (.55 * slim) * (1 - .25 * v)) * .92
    half = np.where(x < 0, half * .85, half)
    edge = np.abs(x) / np.maximum(half, 1e-3)
    alpha = np.clip((1 - edge) * 14, 0, 1) * np.clip(v * 30, 0, 1)
    # ragged barb ends: small notches along the edge
    rag = .5 + .5 * np.sin(v * 140 + np.sign(x) * 2) * np.sin(v * 37)
    alpha *= np.clip(1.15 - edge - .12 * rag, 0, 1) * 3
    alpha = np.clip(alpha, 0, 1)
    if notch:  # a couple of split gaps between barbs
        for g in rng.uniform(.35, .85, 2):
            gap = np.exp(-(((v - g) - .18 * np.abs(x)) * 260) ** 2) * (np.abs(x) > .25)
            alpha *= 1 - .9 * gap
    # barbs: fine lines sweeping up and out from the shaft
    barb = .5 + .5 * np.sin((v - .35 * np.abs(x)) * 260 + rng.uniform(0, 6))
    val = .72 + .2 * v + .08 * barb - .25 * (1 - v) ** 3
    val -= .12 * np.abs(x) ** 2
    img = np.stack([val, val, val * 1.02], -1)
    # pale shaft
    shaft = np.exp(-(x / .035) ** 2) * (v < .97)
    img = img * (1 - shaft[..., None] * .6) + shaft[..., None] * np.array([1., .97, .92]) * .6
    alpha = np.maximum(alpha, shaft * np.clip(v * 30, 0, 1) * (v < .97))
    save_rgba(img, alpha, name)


def fur(w, h, name, strands=70):
    img = np.zeros((h, w, 3), np.float32); alpha = np.zeros((h, w), np.float32)
    for i in range(strands):
        x0 = w / 2 + rng.normal(0, w * .12); bend = rng.normal(0, w * .1); L = rng.uniform(.6, 1.) * h
        pts = []
        for t in np.linspace(0, 1, 14):
            pts.append((x0 + bend * t * t, h - 1 - L * t))
        for (xa, ya), (xb, yb), t in zip(pts, pts[1:], np.linspace(0, 1, 14)):
            th = max(1, int(round((1 - t) * w * .035 + 1)))
            val = .6 + .4 * t
            cv2.line(img, (int(xa), int(ya)), (int(xb), int(yb)), (val, val, val), th, cv2.LINE_AA)
            cv2.line(alpha, (int(xa), int(ya)), (int(xb), int(yb)), 1., th, cv2.LINE_AA)
    alpha = cv2.GaussianBlur(alpha, (0, 0), .7)
    save_rgba(img, alpha, name)


def moss(w, h, name):
    img = np.zeros((h, w, 3), np.float32); alpha = np.zeros((h, w), np.float32)
    for i in range(46):
        x0 = rng.uniform(.15, .85) * w; lean = rng.normal(0, .25); L = rng.uniform(.35, 1.) * h
        xa, ya = x0, h - 1
        for k in range(10):
            t = (k + 1) / 10
            xb = x0 + lean * L * t * t; yb = h - 1 - L * t
            th = max(1, int(round((1 - t) * 4 + 1)))
            val = .55 + .4 * t
            cv2.line(img, (int(xa), int(ya)), (int(xb), int(yb)), (val * .85, val, val * .8), th, cv2.LINE_AA)
            cv2.line(alpha, (int(xa), int(ya)), (int(xb), int(yb)), 1., th, cv2.LINE_AA)
            xa, ya = xb, yb
        cv2.circle(img, (int(xa), int(ya)), 2, (1., 1., .9), -1, cv2.LINE_AA)  # tiny pale spore tip
        cv2.circle(alpha, (int(xa), int(ya)), 2, 1., -1, cv2.LINE_AA)
    save_rgba(img, alpha, name)


def eye(name, iris_out, iris_in, pupil='#08060c', size=256, slit=False):
    """Iris texture for a UV sphere (u around, v pole to pole), painted in polar form with the
    pupil at both poles."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    v = 1 - yy / size  # 1 at the top = the front pole
    u = xx / size
    r = np.minimum(v, 1 - v) * 2  # 0 at either pole (the eye may face either way), 1 at the equator
    a, b = hexc(iris_in), hexc(iris_out)
    t = np.clip(r / .5, 0, 1)
    iris = a[None, None] * (1 - t[..., None]) + b[None, None] * t[..., None]
    # radial fibres and a dark limbal ring
    fib = .85 + .15 * np.sin(u * 2 * np.pi * 38 + np.sin(u * 2 * np.pi * 7) * 2)
    iris *= fib[..., None]
    iris *= (1 - .55 * np.exp(-((r - .5) / .04) ** 2))[..., None]
    white = np.array([.93, .92, .96]) * (1 - .25 * np.clip((r - .45) / .5, 0, 1))[..., None]
    img = np.where((r < .53)[..., None], iris, white)
    pw = .24 if not slit else .24 * (.25 + .75 * np.abs(np.cos(u * 2 * np.pi)))
    pup = np.clip((pw - r) / .02, 0, 1)
    img = img * (1 - pup[..., None]) + hexc(pupil)[None, None] * pup[..., None]
    save_rgba(img, np.ones((size, size)), name)


feather(128, 256, 'feather.png')
feather(96, 512, 'flight.png', slim=1.6)
fur(128, 256, 'fur.png')
moss(256, 256, 'moss.png')
eye('eye_mossback.png', '#e0a050', '#6a3a1a')
eye('eye_gillfinch.png', '#8a6ad8', '#2a1850')
print('PAINTED', sorted(os.listdir(OUT)))
