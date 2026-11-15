# Texture prep for a Rocketbox avatar (run by tools/bake/rocketbox.ts with python3 -I):
# the head texture is a photograph with pores, blotches and fine wrinkles; game faces are smooth.
# Frequency separation: small and medium detail is damped where it is faint (skin texture) and kept
# where it is strong (eyes, brows, lips, hair strands). Writes PNGs next to the given output prefix.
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

def even_skin(img, target, amount=1.0):
    # the body texture's skin was painted darker than the head's in places, which shows as a seam
    # at the neckline: scale skin toward the head's tone by its local (blurred) mean
    a = img.astype(np.float32) / 255
    mask = is_skin(a)
    w = gauss(mask[..., None].astype(np.float32), 24)
    local = gauss(np.where(mask[..., None], a ** 2.2, 0), 24) / np.maximum(w, 1e-3)
    gain = (target / np.maximum(local, 1e-3)) ** amount
    out = np.where(mask[..., None], (a ** 2.2 * gain) ** (1 / 2.2), a)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

src, pre = sys.argv[1], sys.argv[2]   # e.g. .../Textures/f003, out/f003
head = smooth(np.asarray(Image.open(src + '_head_color.tga').convert('RGB')), 0.3, 0.55)
Image.fromarray(head).save(pre + '_head_color.png')
h = head.astype(np.float32) / 255
H, W = h.shape[:2]
band = np.zeros((H, W), bool); band[int(H * 0.585):int(H * 0.78), int(W * 0.29):int(W * 0.71)] = True
target = skin_mean(h, is_skin(h) & band)   # the head's neck and upper chest, where it meets the body
body = smooth(np.asarray(Image.open(src + '_body_color.tga').convert('RGB')), 0.5, 0.75)
Image.fromarray(even_skin(body, target)).save(pre + '_body_color.png')
for n in ('head_normal', 'body_normal'):
    Image.open(src + '_' + n + '.tga').convert('RGB').save(pre + '_' + n + '.png')
Image.open(src + '_opacity_color.tga').convert('RGBA').save(pre + '_opacity_color.png')
print('textures ok')
