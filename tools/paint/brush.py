"""Small hand-painting kit for procedural textures (numpy + OpenCV).

Images are float32 RGB in sRGB 0..1, shape (H, W, 3). Row 0 is the TOP of the image,
which is UV v = 1 (Blender / glTF convention). Horizontal wrap-around is supported so
textures tile around lathe-shaped models (u = angle).
"""
import numpy as np
import cv2


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def canvas(w, h, col='#808080'):
    return np.ones((h, w, 3), np.float32) * hexc(col)


def ramp(stops, n):
    """stops: [(t, '#hex'), ...] with t in 0..1 -> (n, 3) colours."""
    ts = np.array([s[0] for s in stops], np.float32)
    cs = np.stack([hexc(s[1]) for s in stops])
    x = np.linspace(0, 1, n, dtype=np.float32)
    return np.stack([np.interp(x, ts, cs[:, k]) for k in range(3)], 1)


def vgradient(img, stops):
    """Gradient along v: t=0 at the image BOTTOM (v=0), t=1 at the top (v=1)."""
    h = img.shape[0]
    g = ramp(stops, h)[::-1]
    img[:] = g[:, None, :]
    return img


def noise(w, h, cells, seed, wrap=True, octaves=4):
    """Smooth value noise 0..1; tileable horizontally when wrap is True."""
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        cx = max(2, int(cells * 2 ** o))
        cy = max(2, int(cells * 2 ** o * h / w))
        g = rng.random((cy, cx)).astype(np.float32)
        if wrap:
            big = cv2.resize(np.tile(g, (1, 3)), (w * 3, h), interpolation=cv2.INTER_CUBIC)
            layer = big[:, w:2 * w]
        else:
            layer = cv2.resize(g, (w, h), interpolation=cv2.INTER_CUBIC)
        out += layer * amp
        tot += amp
        amp *= 0.5
    out /= tot
    return np.clip((out - out.min()) / (np.ptp(out) + 1e-6), 0, 1)


def blend(img, mask, col, alpha=1.0):
    """Paint colour through a 0..1 mask."""
    m = np.clip(mask * alpha, 0, 1)[..., None]
    c = hexc(col) if isinstance(col, str) else col
    img[:] = img * (1 - m) + c * m
    return img


def _shifts(w, wrap):
    return (-w, 0, w) if wrap else (0,)


def ellipse_mask(w, h, items, blur=0, wrap=True):
    """items: [(x, y, rx, ry, angle_deg), ...] in pixels -> anti-aliased mask."""
    m = np.zeros((h, w), np.uint8)
    for x, y, rx, ry, a in items:
        for s in _shifts(w, wrap):
            cv2.ellipse(m, (int(x + s), int(y)), (max(1, int(rx)), max(1, int(ry))), a, 0, 360, 255, -1, cv2.LINE_AA)
    mf = m.astype(np.float32) / 255
    if blur:
        mf = soft(mf, blur, wrap)
    return mf


def soft(mask, r, wrap=True):
    k = int(r) * 2 + 1
    if wrap:
        big = np.tile(mask, (1, 3))
        big = cv2.GaussianBlur(big, (k, k), 0)
        return big[:, mask.shape[1]:2 * mask.shape[1]]
    return cv2.GaussianBlur(mask, (k, k), 0)


def ring(mask, width, wrap=True):
    """Outline band of a mask (for painted blotch edges)."""
    k = np.ones((width * 2 + 1, width * 2 + 1), np.uint8)
    m8 = (mask > .5).astype(np.uint8)
    if wrap:
        big = np.tile(m8, (1, 3))
        d = cv2.dilate(big, k)[:, mask.shape[1]:2 * mask.shape[1]]
    else:
        d = cv2.dilate(m8, k)
    return np.clip(d.astype(np.float32) - m8, 0, 1)


def strokes(img, n, rng, col, length, width, alpha, angle=None, region=None, wrap=True, jitter=25):
    """Short painted brush strokes. region: (y0, y1) as fractions of height (0=top)."""
    h, w = img.shape[:2]
    layer = np.zeros((h, w), np.float32)
    y0, y1 = region or (0, 1)
    for _ in range(n):
        x = rng.random() * w
        y = (y0 + rng.random() * (y1 - y0)) * h
        a = np.deg2rad((angle if angle is not None else rng.random() * 180) + rng.normal(0, jitter))
        L = length * (0.5 + rng.random())
        dx, dy = np.cos(a) * L / 2, np.sin(a) * L / 2
        th = max(1, int(width * (0.6 + rng.random() * .8)))
        for s in _shifts(w, wrap):
            cv2.line(layer, (int(x - dx + s), int(y - dy)), (int(x + dx + s), int(y + dy)), float(alpha * (0.5 + rng.random() * .5)), th, cv2.LINE_AA)
    layer = np.clip(layer, 0, 1)
    return blend(img, layer, col)


def save(img, path):
    out = (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)
    cv2.imwrite(path, cv2.cvtColor(out, cv2.COLOR_RGB2BGR))
