#!/usr/bin/env python3
"""Наклейки на землю и стены (ULDecals): атлас 4×2 ячейки по 512 точек, в каждой — множитель цвета (белое ничего
не меняет, тёмное темнит): накладываются умножением, без света и без прозрачной сортировки.

    python3 tools/decals_build.py assets/world/decals/decals.png

Ячейки: 0, 1 — масляные пятна; 2, 3 — трещины; 4 — след гари; 5 — грязь; 6 — рыжий подтёк (на стену, сверху
вниз); 7 — следы шин (вдоль ячейки).
"""
import sys

import numpy as np
from PIL import Image, ImageFilter

N = 512
rng = np.random.default_rng(11)
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32) / N


def vnoise(freq, seed):
    r = np.random.default_rng(seed)
    g = r.random((freq + 1, freq + 1))
    x = np.arange(N) * freq / N
    i0 = np.floor(x).astype(int)
    f = x - i0
    f = f * f * (3 - 2 * f)
    a = g[i0][:, i0] * (1 - f)[None, :] + g[i0][:, i0 + 1] * f[None, :]
    b = g[i0 + 1][:, i0] * (1 - f)[None, :] + g[i0 + 1][:, i0 + 1] * f[None, :]
    return a * (1 - f)[:, None] + b * f[:, None]


def fbm(seed, oct_=5):
    return sum(vnoise(4 * 2 ** k, seed + k) * 0.5 ** k for k in range(oct_)) / sum(0.5 ** k for k in range(oct_))


def soft(a, s):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s)), dtype=np.float32) / 255


def blob(seed, rough=0.35):
    r = np.hypot(xx - 0.5, yy - 0.5) * 2
    n = fbm(seed)
    m = np.clip((1.0 - r + (n - 0.5) * rough * 2) * 2.2 - 0.6, 0, 1)
    return m * (r < 1)


def stain(seed, col, k):
    m = blob(seed)
    inner = blob(seed + 7, 0.5) ** 1.5
    a = np.clip(m * 0.55 + inner * 0.35, 0, 1) * k
    return a, col


def cracks(seed):
    r = np.random.default_rng(seed)
    im = Image.new("L", (N, N), 0)
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    def walk(x, y, ang, ln, w, depth):
        for _ in range(ln):
            nx = x + np.cos(ang) * 6
            ny = y + np.sin(ang) * 6
            d.line([(x, y), (nx, ny)], fill=255, width=max(1, int(w)))
            x, y = nx, ny
            ang += r.normal(0, 0.35)
            w *= 0.985
            if depth < 3 and r.random() < 0.06:
                walk(x, y, ang + r.choice([-1, 1]) * r.uniform(0.5, 1.2), int(ln * 0.5), w * 0.7, depth + 1)
            if not (20 < x < N - 20 and 20 < y < N - 20):
                break
    for _ in range(2):
        walk(N / 2 + r.uniform(-40, 40), N / 2 + r.uniform(-40, 40), r.uniform(0, 6.28), 60, 4.0, 0)
    a = np.asarray(im, dtype=np.float32) / 255
    halo = soft(a, 5) * 0.5
    edge = np.clip(1 - np.hypot(xx - 0.5, yy - 0.5) * 2.1, 0, 1)
    return np.clip(a * 0.85 + halo, 0, 1) * np.clip(edge * 3, 0, 1), (0.16, 0.15, 0.14)


def scorch(seed):
    r = np.hypot(xx - 0.5, yy - 0.5) * 2
    n = fbm(seed)
    a = np.clip((1 - r) * 1.6 + (n - 0.5) * 0.9, 0, 1) ** 1.3
    speck = (vnoise(128, seed + 3) > 0.72) * np.clip(1.2 - r, 0, 1) * 0.4
    return np.clip(a * 0.7 + speck * 0.7, 0, 1), (0.18, 0.16, 0.14)


def leak(seed):
    # подтёк: сверху пятно, вниз — полосы разной длины, к низу слабее
    r = np.random.default_rng(seed)
    a = np.zeros((N, N), np.float32)
    for _ in range(14):
        x0 = r.uniform(0.15, 0.85)
        w = r.uniform(0.01, 0.05)
        ln = r.uniform(0.3, 0.95)
        band = np.exp(-((xx - x0 - (yy * r.uniform(-0.03, 0.03))) / w) ** 2)
        fall = np.clip(1 - yy / ln, 0, 1) ** 0.8
        a = np.maximum(a, band * fall * r.uniform(0.4, 0.9))
    top = np.clip(1 - yy * 6, 0, 1) * np.clip(1 - np.abs(xx - 0.5) * 2.6, 0, 1)
    n = fbm(seed + 5)
    return np.clip((a + top * 0.6) * (0.7 + 0.6 * n), 0, 1) * np.clip(np.minimum(xx, 1 - xx) * 12, 0, 1), (0.42, 0.28, 0.17)


def tracks(seed):
    # две колеи вдоль ячейки (сверху вниз) с поперечным рисунком протектора
    a = np.zeros((N, N), np.float32)
    for cx in (0.3, 0.7):
        band = np.clip(1 - np.abs(xx - cx) / 0.085, 0, 1) ** 0.6
        tread = 0.6 + 0.4 * (np.sin(yy * 2 * np.pi * 26 + np.abs(xx - cx) * 40) > 0.2)
        a = np.maximum(a, band * tread)
    n = fbm(seed)
    return np.clip(a * (0.5 + 0.7 * n), 0, 1), (0.36, 0.3, 0.24)


cells = [
    stain(1, (0.3, 0.28, 0.25), 0.62),
    stain(2, (0.34, 0.31, 0.27), 0.55),
    cracks(3),
    cracks(4),
    scorch(5),
    stain(6, (0.52, 0.43, 0.32), 0.6),
    leak(7),
    tracks(8),
]
at = np.ones((2 * N, 4 * N, 3), np.float32)
for i, (a, col) in enumerate(cells):
    cx, cy = i % 4, i // 4
    a = soft(a, 1.2)
    for c in range(3):
        at[cy * N:(cy + 1) * N, cx * N:(cx + 1) * N, c] = 1 - a * (1 - col[c])
# по краю каждой ячейки — белая рамка (уменьшенные копии текстуры не тянут соседей)
for cx in range(5):
    at[:, max(cx * N - 4, 0):cx * N + 4] = 1
for cy in range(3):
    at[max(cy * N - 4, 0):cy * N + 4, :] = 1
Image.fromarray((at * 255).astype(np.uint8)).save(sys.argv[1])
print(sys.argv[1], at.shape)
