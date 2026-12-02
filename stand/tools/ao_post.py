#!/usr/bin/env python3
"""Тёмные углы на земле (ULSunShadow): из карты высот (--as-test=aobake → height_<место>_raw.png) — затенение у
подножия стен, ограды, техники, ящиков и под деревьями. Дописывается в картинку запечённых теней
assets/world/tex/shadow_<место>.png вторым каналом (L — тень солнца, A — затенение); у картинок без него
канал A равен 1 — шейдер ничего не затемняет.

    python3 tools/ao_post.py <height_место_raw.png> <assets/world/tex/shadow_место.png> <сторона поля, м>

Высота на снимке — 0…8 м, закодирована в sRGB. Затеняет то, что выше 0,5 м (мелкий хлам и край поля — нет);
два размытия: узкое (контакт у самого подножия) и широкое (общая тень рядом с постройкой).
"""
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

HMAX = 8.0
NEAR_M, NEAR_K = 0.35, 0.44      # узкое: σ, м; сила
FAR_M, FAR_K = 1.4, 0.32         # широкое


def blur(a, sigma_px):
    f = Image.fromarray(np.clip(a * 255.0, 0, 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(sigma_px))
    return np.asarray(f, dtype=np.float32) / 255.0


def main():
    src, dst, span = sys.argv[1], sys.argv[2], float(sys.argv[3])
    a = np.asarray(Image.open(src).convert("RGB"), dtype=np.float32)[:, :, 0] / 255.0
    h = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4) * HMAX
    if os.path.exists(dst):
        sh = Image.open(dst).convert("L")
    else:
        sh = Image.new("L", (h.shape[1], h.shape[0]), 255)
    px = sh.size[0]
    occ = np.clip((h - 0.5) / 0.9, 0.0, 1.0)
    occ = occ * occ * (3 - 2 * occ)
    occ_im = Image.fromarray((occ * 255).astype(np.uint8), "L")
    if occ_im.size[0] != px:
        occ_im = occ_im.resize((px, px), Image.LANCZOS)
    occ = np.asarray(occ_im, dtype=np.float32) / 255.0
    mpp = span / px
    near = blur(occ, NEAR_M / mpp)
    far = blur(occ, FAR_M / mpp)
    ao = 1.0 - NEAR_K * near - FAR_K * far
    ao = np.clip(ao, 0.35, 1.0)
    out = Image.merge("LA", (sh, Image.fromarray((ao * 255 + 0.5).astype(np.uint8), "L")))
    out.save(dst, optimize=True)
    v = ao
    print("%s: %dx%d, затенено (<0,9) %.1f %% земли, самое тёмное %.2f" % (os.path.basename(dst), px, px, 100.0 * float((v < 0.9).mean()), float(v.min())))


if __name__ == "__main__":
    main()
