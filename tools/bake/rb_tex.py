# Texture prep for a Rocketbox avatar (run by tools/bake/rocketbox.ts with python3 -I):
# the head texture is a photograph with pores, blotches and fine wrinkles; game faces are smooth.
# Frequency separation: small and medium detail is damped where it is faint (skin texture) and kept
# where it is strong (eyes, brows, lips, hair strands). Writes PNGs next to the given output prefix.
# An optional JSON argument recolours the clothes painted into the body texture: each entry picks
# pixels by hue (degrees), saturation and value, optionally inside a UV box, and paints them a new
# linear colour that keeps the original's folds and seams (its light and shade relative to the
# region's median), with optional wear: a lighter `fade` colour on raised folds and in patches,
# fine `grain` and broad `mottle`.
import sys
import numpy as np
from PIL import Image

def box(a, r):
    # box blur of radius r along both axes (edges clamped)
    for ax in (0, 1):
        p = np.pad(a, [(r + 1, r) if i == ax else (0, 0) for i in range(a.ndim)], mode='edge')
        c = np.cumsum(p, axis=ax)
        a = (np.take(c, range(2 * r + 1, c.shape[ax]), axis=ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), axis=ax)) / (2 * r + 1)
    return a

def gauss(a, s):
    r = max(1, int(round(s * 0.9)))
    return box(box(box(a, r), r), r)

def smooth(img, fine, coarse):
    a = img.astype(np.float32) / 255
    lo1 = gauss(a, 3); lo2 = gauss(a, 14)
    hi = a - lo1; mid = lo1 - lo2
    lum = lambda x: np.abs(x @ np.array([0.3, 0.59, 0.11], np.float32))[..., None]
    k1 = np.clip((lum(hi) - 0.015) / 0.05, 0, 1); k2 = np.clip((lum(mid) - 0.03) / 0.08, 0, 1)
    out = lo2 + mid * (coarse + (1 - coarse) * k2) + hi * (fine + (1 - fine) * k1)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

def skin_mean(a, mask):
    return (a[mask] ** 2.2).mean(0)

def is_skin(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return (r > b * 1.3) & (r > g * 1.1) & (a.sum(-1) > 0.45)

def even_skin(img, target, amount=1.0, skip=None):
    # the body texture's skin was painted darker than the head's in places, which shows as a seam
    # at the neckline: scale skin toward the head's tone by its local (blurred) mean
    a = img.astype(np.float32) / 255
    mask = is_skin(a)
    if skip is not None: mask &= ~skip
    w = gauss(mask[..., None].astype(np.float32), 24)
    local = gauss(np.where(mask[..., None], a ** 2.2, 0), 24) / np.maximum(w, 1e-3)
    gain = (target / np.maximum(local, 1e-3)) ** amount
    out = np.where(mask[..., None], (a ** 2.2 * gain) ** (1 / 2.2), a)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

def hsv(a):
    mx, mn = a.max(-1), a.min(-1); d = mx - mn + 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    h = np.where(mx == r, (g - b) / d % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    return h, d / (mx + 1e-6), mx

def recolour(img, rules, touched=None):
    a = img.astype(np.float32) / 255
    h, sat, val = hsv(a)
    H, W = a.shape[:2]
    lin = a ** 2.2
    lum = lin @ np.array([0.3, 0.59, 0.11], np.float32)
    out = lin.copy()
    for r in rules:
        h0, h1 = r['hue']
        m = ((h >= h0) & (h <= h1)) if h0 <= h1 else ((h >= h0) | (h <= h1))
        m &= (sat >= r.get('sat', [0, 1])[0]) & (sat <= r.get('sat', [0, 1])[1]) & (val >= r.get('val', [0, 1])[0]) & (val <= r.get('val', [0, 1])[1])
        if 'box' in r:   # u0, v0, u1, v1 (v from the top of the image)
            u0, v0, u1, v1 = r['box']; bx = np.zeros((H, W), bool); bx[int(v0 * H):int(v1 * H), int(u0 * W):int(u1 * W)] = True; m &= bx
        if not m.any(): continue
        L = lum
        if r.get('dilate'):   # remove thin dark lines (stripes): the brightest value nearby
            k = r['dilate']; L = L.copy()
            for dy in range(-k, k + 1):
                L = np.maximum(L, np.roll(lum, dy, axis=0))
        if r.get('blur'): L = gauss(L[..., None], r['blur'])[..., 0]
        rel = (L / np.median(L[m])) ** r.get('contrast', 0.8)
        col = np.broadcast_to(np.array(r['to'], np.float32), (H, W, 3))
        if r.get('grain') or r.get('mottle') or 'fade' in r:
            rng = np.random.default_rng(len(r.get('name', '')))
            n = rng.standard_normal((H, W, 1)).astype(np.float32)
            fine = gauss(n, 1)[..., 0]; fine /= fine.std()
            broad = gauss(n, 20)[..., 0]; broad /= broad.std()
            if 'fade' in r:   # worn where raised (lighter in the source) and in uneven patches
                t = np.clip((rel - 1) * 1.6 + broad * 0.18 + 0.15, 0, 1)[..., None]
                col = col * (1 - t) + np.array(r['fade'], np.float32) * t
            rel = rel * (1 + r.get('grain', 0) * fine + r.get('mottle', 0) * broad)
        out[m] = col[m] * rel[m][:, None]
        if touched is not None: touched |= m
        print('recoloured', r.get('name', ''), int(m.sum()), 'px')
    return (np.clip(out, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)

src, pre = sys.argv[1], sys.argv[2]
import json
cfg = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}   # e.g. .../Textures/f003, out/f003
head = smooth(np.asarray(Image.open(src + '_head_color.tga').convert('RGB')), *cfg.get('head_smooth', [0.3, 0.55]))
Image.fromarray(head).save(pre + '_head_color.png')
h = head.astype(np.float32) / 255
H, W = h.shape[:2]
band = np.zeros((H, W), bool); band[int(H * 0.6):int(H * 0.8), int(W * 0.36):int(W * 0.64)] = True   # (blonde hair also passes for skin: keep to the middle)
target = skin_mean(h, is_skin(h) & band)   # the head's neck and upper chest, where it meets the body
body = smooth(np.asarray(Image.open(src + '_body_color.tga').convert('RGB')), 0.5, 0.75)
# clothes first (pink or brown cloth would pass for skin), then the skin around them
touched = np.zeros(body.shape[:2], bool)
if 'recolour' in cfg: body = recolour(body, cfg['recolour'], touched)
body = even_skin(body, target, skip=touched)
Image.fromarray(body).save(pre + '_body_color.png')
for n in ('head_normal', 'body_normal'):
    nm = np.asarray(Image.open(src + '_' + n + '.tga').convert('RGB')).astype(np.float32)
    # relief that belonged to the old clothes (a knit's stripes) is blurred away inside the given boxes
    if n == 'body_normal' and cfg.get('flatten_normal'):
        Hn, Wn = nm.shape[:2]; bl = gauss(nm, 8)
        for u0, v0, u1, v1 in cfg['flatten_normal']:
            sl = (slice(int(v0 * Hn), int(v1 * Hn)), slice(int(u0 * Wn), int(u1 * Wn)))
            nm[sl] = bl[sl]
    Image.fromarray((nm + 0.5).clip(0, 255).astype(np.uint8)).save(pre + '_' + n + '.png')
Image.open(src + '_opacity_color.tga').convert('RGBA').save(pre + '_opacity_color.png')
print('textures ok')
