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


def arc(pts, n=10):
    """Catmull-Rom outline through control points."""
    P = [pts[0]] + list(pts) + [pts[-1]]; out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = [np.array(P[j], np.float32) for j in (i - 1, i, i + 1, i + 2)]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return np.array(out + [np.array(pts[-1], np.float32)])


# Luna moth wings, in wing space: x = 0 at the body going out to the right, y going back
# (toward the tail). The 3D wing uses the same box, so UVs are a straight projection.
LUNA_FORE = dict(box=(0, -.24, .56, .12), outline=[(.02, -.06), (.2, -.16), (.42, -.21), (.53, -.18), (.5, -.05), (.37, .07), (.18, .09), (.03, .04)],
                 spot=(.3, -.07, .036), veins_from=(.02, -.02), lead=True)
LUNA_HIND = dict(box=(0, .0, .37, .82), outline=[(.03, .04), (.2, .05), (.33, .12), (.35, .24), (.32, .34), (.3, .46), (.28, .6), (.28, .71), (.31, .78),
                                                 (.27, .8), (.23, .72), (.22, .6), (.23, .46), (.22, .37), (.14, .31), (.06, .22)],
                 spot=(.19, .16, .03), veins_from=(.03, .06))


LUNA_PAL = dict(root='#8cc878', edge='#d6f2b0', vein='#c8c860', margin='#f0d890', lead='#7a2e58', hair='#f6f2ea',
                rings=(('#6a2a4a', 1.0), ('#f0c860', .82), ('#2a1a20', .66)), window='#eef8e4', blot=.2, scales=0)


def luna_wing(spec, name, px=900, pal=LUNA_PAL):
    x0, y0, x1, y1 = spec['box']
    W = px; H = int(px * (y1 - y0) / (x1 - x0))
    to_px = lambda p: ((p[0] - x0) / (x1 - x0) * W, (p[1] - y0) / (y1 - y0) * H)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    X = x0 + xx / W * (x1 - x0); Y = y0 + yy / H * (y1 - y0)
    ol = np.array([to_px(p) for p in arc(spec['outline'], 14)], np.int32)
    mask = np.zeros((H, W), np.float32); cv2.fillPoly(mask, [ol], 1., cv2.LINE_AA)
    edge_d = cv2.distanceTransform((mask > .5).astype(np.uint8), cv2.DIST_L2, 5) / W * (x1 - x0)  # distance to the wing edge, world units
    r = np.hypot(X - spec['veins_from'][0], Y - spec['veins_from'][1])
    ang = np.arctan2(Y - spec['veins_from'][1], X - spec['veins_from'][0])
    # base colour: mint at the root to pale lime at the edge, with soft painted blotches
    t = np.clip(r / .45, 0, 1)
    base = hexc(pal['root'])[None, None] * (1 - t[..., None]) + hexc(pal['edge'])[None, None] * t[..., None]
    blot = cv2.GaussianBlur(rng.random((H // 8, W // 8)).astype(np.float32), (0, 0), 2); blot = cv2.resize(blot, (W, H))
    img = base * (1 - pal['blot'] / 2 + pal['blot'] * blot[..., None])
    if pal['scales']:  # fine streaks of wing scales running out from the root
        st = cv2.resize(rng.random((H // 3, W // 3)).astype(np.float32), (W, H))
        st = .5 + .5 * np.sin(ang * 160 + st * 3)
        img *= (1 - pal['scales'] / 2 + pal['scales'] * st)[..., None]
    # wing veins: radiating lines with gentle curve, slightly yellow
    vein = np.exp(-((np.sin(ang * 11 + r * 6) ) / .09) ** 2) * np.clip(r / .05, 0, 1)
    vein = np.maximum(vein, np.exp(-((r - .19) / .005) ** 2) * .7)  # a cross vein
    if spec.get('net'):  # dragonfly: long veins running out along the blade, laced with a fine net of cross veins
        warp = cv2.resize(rng.random((max(2, H // 24), max(2, W // 24))).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC)
        lon = np.exp(-(np.sin((Y + .004 * np.sin(X * 30)) * 170) / .14) ** 2)
        cross = np.exp(-(np.sin((X + .006 * warp + .02 * Y) * 330) / .1) ** 2) * .7
        vein = np.maximum(lon, cross) * (.7 + .3 * warp)
    img = img * (1 - .6 * vein[..., None]) + hexc(pal['vein'])[None, None] * .6 * vein[..., None]
    # yellow-pink margin along the outer edge
    marg = np.exp(-(edge_d / .007) ** 2)
    img = img * (1 - marg[..., None] * .7) + hexc(pal['margin'])[None, None] * marg[..., None] * .7
    # purple-maroon leading edge on the forewing (front edge = smallest y near the outline)
    if spec.get('lead') and pal['lead']:
        rows = np.where((mask > .5).any(0), (mask > .5).argmax(0), H)  # first wing row per column = front edge
        fy = y0 + rows / H * (y1 - y0)
        wdt = .022 - .03 * X  # wide at the body, thin toward the tip
        front = np.clip((fy[None, :] + wdt - Y) / .006, 0, 1) * (X < .5) * np.clip(wdt / .006, 0, 1)
        img = img * (1 - front[..., None] * .9) + hexc(pal['lead'])[None, None] * front[..., None] * .9
    # eyespot: maroon outer ring, yellow ring, dark crescent, clear pale window
    sx, sy, sr = spec['spot']
    d = np.hypot((X - sx) / 1.0, (Y - sy) / 1.25) / sr
    if spec.get('net') and pal['rings']:  # a solid dark pterostigma near the tip, long along the blade, instead of eyespot rings
        st = np.clip((1 - np.hypot((X - sx) / 2.2, Y - sy) / sr) / .15, 0, 1) * mask
        img = img * (1 - st[..., None] * .95) + hexc(pal['rings'][0][0])[None, None] * st[..., None] * .95
    if spec.get('net'):
        d = d + 99
    for col, rad in pal['rings']:
        ring = np.exp(-((d - rad) / .13) ** 2) * .92
        img = img * (1 - ring[..., None]) + hexc(col)[None, None] * ring[..., None]
    win = np.clip((.55 - d) / .08, 0, 1)
    img = img * (1 - win[..., None] * .8) + hexc(pal['window'])[None, None] * win[..., None] * .8
    # woolly white hair at the root
    hair = np.clip(1 - r / .07, 0, 1) ** 1.5
    img = img * (1 - hair[..., None] * .8) + hexc(pal['hair'])[None, None] * hair[..., None] * .8
    alpha = cv2.GaussianBlur(mask, (0, 0), 1.2)
    save_rgba(img[::-1], alpha[::-1], name)  # row 0 = top = UV v 1 = largest y... flip so v follows y


def antenna(w, h, name):
    """A feathery antenna: a shaft with comb barbs, base at the bottom."""
    img = np.zeros((h, w, 3), np.float32); alpha = np.zeros((h, w), np.float32)
    cx = w / 2
    cv2.line(img, (int(cx), h - 1), (int(cx), 0), (.95, .85, .55), 3, cv2.LINE_AA); cv2.line(alpha, (int(cx), h - 1), (int(cx), 0), 1., 3, cv2.LINE_AA)
    for yy in range(h - 6, 4, -7):
        t = 1 - yy / h; L = w * .46 * np.sin(np.pi * min(1, t * 1.1)) ** .7
        for sg in (-1, 1):
            p = (int(cx + sg * L), int(yy - L * .5))
            cv2.line(img, (int(cx), yy), p, (.92, .8, .5), 2, cv2.LINE_AA); cv2.line(alpha, (int(cx), yy), p, 1., 2, cv2.LINE_AA)
    save_rgba(img, alpha, name)


luna_wing(LUNA_FORE, 'luna_fore.png')
luna_wing(LUNA_HIND, 'luna_hind.png')
# lampwing: dusky violet to peach, cream margin, scaly, with glowing lamp spots
LAMP_PAL = dict(root='#1a1230', edge='#8a5a9e', vein='#3a2858', margin='#ffd2b0', lead=None, hair='#c8a8c0',
                rings=(('#d07a8a', 1.45), ('#3a1a30', 1.0), ('#ff9a50', .8)), window='#fff0c0', blot=.4, scales=.1)
LAMP_FORE = dict(box=(0, -.3, .6, .12), outline=[(.03, -.05), (.15, -.2), (.35, -.28), (.52, -.24), (.58, -.12), (.52, .0), (.36, .08), (.18, .08), (.04, .03)],
                 spot=(.38, -.13, .055), veins_from=(.02, -.02))
LAMP_HIND = dict(box=(0, 0, .43, .43), outline=[(.03, .04), (.18, .04), (.34, .1), (.41, .22), (.36, .34), (.22, .39), (.1, .3), (.04, .16)],
                 spot=(.25, .22, .035), veins_from=(.03, .05))
luna_wing(LAMP_FORE, 'lamp_fore.png', pal=LAMP_PAL)
luna_wing(LAMP_HIND, 'lamp_hind.png', pal=dict(LAMP_PAL, rings=(('#1a2a3a', 1.0), ('#7ff0e0', .8)), window='#e0fff8'))
antenna(96, 384, 'antenna_feather.png')
feather(128, 256, 'feather.png')
def eye_mask(name, size=256, k=1.0):
    """Tintable eye for characters: R = value (sclera light, iris fibres, dark limbal ring,
    pupil black), G = iris mask (the runtime colours it with the palette's eye colour), so
    one painting serves every character without tinting the whites. k scales the iris and
    pupil (people's eyes are big balls set deep, so only a small cap shows: k < 1)."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    v = 1 - yy / size
    u = xx / size
    r = np.minimum(v, 1 - v) * 2 / k
    t = np.clip(r / .4, 0, 1)
    fib = .88 + .12 * np.sin(u * 2 * np.pi * 34 + np.sin(u * 2 * np.pi * 6) * 2)
    iris_v = (.8 + .45 * t) * fib * (1 - .55 * np.exp(-((r - .4) / .035) ** 2))
    white = .97 * (1 - .18 * np.clip((r - .4) / .6, 0, 1))
    inside = (r < .42)
    val = np.clip(np.where(inside, iris_v, white), 0, 1)
    pup = np.clip((.16 - r) / .02, 0, 1)
    val = val * (1 - pup)
    img = np.dstack([val, inside.astype(np.float32), np.zeros_like(val)])
    cv2.imwrite(os.path.join(OUT, name), np.dstack([(img[..., ::-1] * 255).astype(np.uint8), np.full((size, size), 255, np.uint8)]))


feather(96, 512, 'flight.png', slim=1.6)
fur(128, 256, 'fur.png')
moss(256, 256, 'moss.png')
eye('eye_mossback.png', '#e0a050', '#6a3a1a')
eye('eye_gillfinch.png', '#8a6ad8', '#2a1850')
eye('eye_moth.png', '#4a3a52', '#161220')
eye_mask('eye_mask.png', size=512, k=.44)
print('PAINTED', sorted(os.listdir(OUT)))


# ---------- tintable wing masks for the creature generator (flutter plan) ----------
# R = value (dark root -> pale edge, veins, scales, blotches, margin and hair pale),
# G = leading-edge band (accent), B = eyespot rings (pattern), A = wing shape.
# The runtime colours them from the species palette, so one painting serves every species.
def wing_mask(spec, name, px=900, rings=((1.0, 1.0), (.66, .7)), blot=.2, scales=0):
    grey = lambda v: '#%02x%02x%02x' % ((int(v * 255),) * 3)
    tmp = '_m_' + name
    val = dict(root=grey(.45), edge=grey(1), vein=grey(.55), margin=grey(1), lead=None, hair=grey(1), rings=(), window=grey(1), blot=blot, scales=scales)
    blk = dict(root='#000000', edge='#000000', vein='#000000', margin='#000000', lead=None, hair='#000000', rings=(), window='#000000', blot=0, scales=0)
    luna_wing(spec, tmp + 'r.png', px, val)
    luna_wing(spec, tmp + 'g.png', px, dict(blk, lead='#ffffff'))
    luna_wing(spec, tmp + 'b.png', px, dict(blk, rings=tuple((grey(v), r) for r, v in rings)))
    ch = [cv2.imread(os.path.join(OUT, tmp + c + '.png'), cv2.IMREAD_UNCHANGED) for c in 'rgb']
    out = np.dstack([ch[2][..., 2], ch[1][..., 2], ch[0][..., 2], ch[0][..., 3]])  # BGRA order for cv2: B=rings, G=lead, R=value
    cv2.imwrite(os.path.join(OUT, name), out)
    for c in 'rgb':
        os.remove(os.path.join(OUT, tmp + c + '.png'))


wing_mask(LUNA_FORE, 'wingmask_luna_fore.png')
wing_mask(LUNA_HIND, 'wingmask_luna_hind.png')
wing_mask(LAMP_FORE, 'wingmask_round_fore.png', rings=((1.45, .8), (1.0, 1.0)), blot=.4, scales=.1)
wing_mask(LAMP_HIND, 'wingmask_round_hind.png', rings=((1.0, 1.0),), blot=.4, scales=.1)
# fairy-folk wings (Simone, Augie): two long narrow dragonfly blades a side, the forewing slimmer, the hindwing broad
# at the root; a dark pterostigma near each tip (the "ring" channel), fine veins running out along the blade
DRAGON_FORE = dict(box=(0, -.07, .6, .05), outline=[(.02, -.012), (.12, -.03), (.32, -.045), (.5, -.05), (.57, -.038), (.585, -.018),
                                                    (.56, -.002), (.42, .004), (.22, .008), (.06, .01), (.02, .006)],
                   spot=(.53, -.04, .009), veins_from=(.0, -.01), net=True)
DRAGON_HIND = dict(box=(0, -.02, .56, .1), outline=[(.02, .0), (.16, -.008), (.36, -.012), (.5, -.01), (.55, .0), (.54, .016),
                                                    (.44, .03), (.26, .05), (.1, .07), (.04, .06), (.02, .03)],
                   spot=(.5, -.004, .009), veins_from=(.0, .01), net=True)
wing_mask(DRAGON_FORE, 'wingmask_dragon_fore.png', rings=((1.0, .9),), blot=.15)
wing_mask(DRAGON_HIND, 'wingmask_dragon_hind.png', rings=((1.0, .9),), blot=.15)
