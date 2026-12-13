"""Original procedural imagery for the motion2d demo (no external assets).

  silk-ember.jpg / silk-tide.jpg   domain-warped fractal noise "liquid silk" plates (1920x1080)
  dunes-sky.jpg + dunes-1..3.png   layered dune planes with alpha, oversized for parallax (2240x1260)

Deterministic: fixed seeds.  Usage:  python3 scripts/make-images.py
"""
import os
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')
os.makedirs(OUT, exist_ok=True)


def vnoise(x, y, seed):
    xi, yi = np.floor(x), np.floor(y)
    fx, fy = x - xi, y - yi
    ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)

    def h(i, j):
        v = np.sin(i * 127.1 + j * 311.7 + seed * 74.7) * 43758.5453
        return v - np.floor(v)
    a, b = h(xi, yi), h(xi + 1, yi)
    c, d = h(xi, yi + 1), h(xi + 1, yi + 1)
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy


def fbm(x, y, seed, octaves=5):
    s, amp, norm = 0.0, 1.0, 0.0
    for o in range(octaves):
        s = s + amp * vnoise(x * (2 ** o), y * (2 ** o), seed + o * 13)
        norm += amp
        amp *= 0.5
    return s / norm


def ramp(t, stops):
    """stops: [(pos, (r,g,b)), ...] → colour per pixel."""
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (3,))
    for (p0, c0), (p1, c1) in zip(stops[:-1], stops[1:]):
        m = (t >= p0) & (t <= p1)
        k = ((t - p0) / max(p1 - p0, 1e-6))[m][:, None]
        k = k * k * (3 - 2 * k)
        out[m] = np.array(c0) * (1 - k) + np.array(c1) * k
    return out


def silk(name, seed, stops, scale=0.75, warp=0.55, angle=0.5, octaves=3):
    W, H = 1920, 1080
    y, x = np.mgrid[0:H, 0:W].astype(np.float64)
    u, v = x / W * scale * 16 / 9, y / H * scale
    # rotate the field so the folds run diagonally
    ru, rv = u * np.cos(angle) - v * np.sin(angle), u * np.sin(angle) + v * np.cos(angle)
    q1 = fbm(ru, rv, seed, octaves)
    q2 = fbm(ru + 5.2, rv + 1.3, seed + 3, octaves)
    r1 = fbm(ru + warp * 4 * q1 + 1.7, rv + warp * 4 * q2 + 9.2, seed + 7, octaves)
    r2 = fbm(ru + warp * 4 * q1 + 8.3, rv + warp * 4 * q2 + 2.8, seed + 11, octaves)
    f = fbm(ru + warp * 4 * r1, rv + warp * 4 * r2, seed + 17, octaves)
    # sheen: derivative of the field reads as light on folds
    gy, gx = np.gradient(f)
    sheen = np.clip((gx * 0.7 - gy * 0.7) * 900, -1, 1) ** 2
    t = np.clip((f - 0.3) / 0.42, 0, 1) ** 1.35
    col = ramp(t, stops)
    col = col + np.clip(sheen, 0, 1)[..., None] * np.array(stops[-1][1]) * 0.35
    # gentle vignette
    d = np.sqrt(((x / W - 0.5) * 1.3) ** 2 + (y / H - 0.5) ** 2)
    col *= np.clip(1.15 - d * 0.9, 0.35, 1)[..., None]
    Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=92)


def dunes():
    W, H = 2240, 1260
    y, x = np.mgrid[0:H, 0:W].astype(np.float64)
    # sky: dusk gradient + low sun glow
    sky = ramp(y / H, [(0, (14, 16, 28)), (0.45, (58, 40, 52)), (0.72, (196, 108, 64)), (1, (240, 178, 120))])
    sun = np.exp(-(((x - W * 0.62) / 150) ** 2 + ((y - H * 0.58) / 150) ** 2))
    sky = sky + sun[..., None] * np.array([255, 214, 170]) * 0.85
    Image.fromarray(np.clip(sky, 0, 255).astype(np.uint8)).save(os.path.join(OUT, 'dunes-sky.jpg'), quality=92)
    layers = [  # (crest height %, amplitude px, frequency, colour top, colour bottom, seed)
        (0.58, 120, 1.4, (120, 64, 52), (70, 36, 36), 3),
        (0.70, 150, 1.0, (72, 38, 38), (36, 20, 24), 5),
        (0.83, 170, 0.75, (30, 16, 20), (12, 8, 12), 9),
    ]
    xs = np.arange(W) / W
    for i, (base, amp, freq, ctop, cbot, seed) in enumerate(layers, 1):
        crest = H * base - amp * (fbm(xs * freq * 3, np.full_like(xs, 0.37 * i), seed, 4) - 0.5) * 2.4
        crest = crest - 0.45 * amp * np.abs(np.sin(xs * np.pi * freq * 1.7 + seed))  # sharper ridges
        depth = np.clip((y - crest[None, :]) / (H - crest.min()), 0, 1)
        col = np.array(ctop) * (1 - depth[..., None]) + np.array(cbot) * depth[..., None]
        # rim light along the crest facing the sun
        rim = np.exp(-np.clip(y - crest[None, :], 0, None) / 5.0) * (y >= crest[None, :])
        col = col + rim[..., None] * np.array([255, 190, 140]) * (0.75 - 0.2 * i)
        alpha = np.clip((y - crest[None, :]) * 1.5 + 0.5, 0, 1) * 255
        rgba = np.dstack([np.clip(col, 0, 255), alpha]).astype(np.uint8)
        Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, f'dunes-{i}.png'), optimize=True)


if __name__ == '__main__':
    silk('silk-ember.jpg', 4, [(0, (8, 6, 10)), (0.35, (70, 14, 18)), (0.62, (190, 70, 34)), (0.85, (246, 160, 92)), (1, (255, 236, 210))])
    silk('silk-tide.jpg', 21, [(0, (4, 8, 16)), (0.35, (10, 38, 66)), (0.62, (28, 112, 136)), (0.85, (126, 200, 206)), (1, (232, 248, 250))], angle=-0.6, warp=0.5)
    dunes()
    print('ok', sorted(os.listdir(OUT)))
