"""Rebuild public/hero-plate.png + hero-rings.png from the original sticker sheet (python3 tools/extract_hero.py sheet.png)."""
import sys
from PIL import Image
import numpy as np
from scipy import ndimage as ndi
src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads/fcceed92-image.png'
im = Image.open(src).convert('RGBA')
ox, oy, x1, y1 = 300, 30, 765, 565
c = np.array(im.crop((ox, oy, x1, y1))); H, W = c.shape[:2]
a = c[..., 3].astype(float) / 255
r, g, b = [c[..., i].astype(float) for i in range(3)]
red = np.clip((r - (g + b) / 2 - 60) / 80, 0, 1) * a
yellow = (r > 200) & (g > 140) & (b < 150) & (a > 0.3)
dark = np.clip((140 - (r + g + b) / 3) / 80, 0, 1) * a * (1 - red)
def box(x0, y0, x1_, y1_):
    m = np.zeros((H, W), bool); m[max(0, y0 - oy):y1_ - oy, max(0, x0 - ox):x1_ - ox] = True; return m
mb = box(620, 390, 740, 530)
blob = ndi.binary_dilation(yellow & mb, iterations=6) & mb
red[blob | ((red > 0.05) & mb)] = 0
dark[ndi.binary_dilation(yellow & mb, iterations=3) & mb & (dark < 0.9)] = 0
for m in (box(402, 376, 664, 416), box(488, 472, 592, 506), box(752, 0, 800, 600), box(610, 505, 800, 600), box(738, 135, 800, 150)):
    dark[m] = 0; red[m] = 0
# the corner hidden under the personal mark: rebuild it by mirroring the left side of the (symmetric) plate
cx = 231.5
for x in range(300, 440):
    xm = int(round(2 * cx - x))
    if 0 <= xm < W: dark[345:408, x] = dark[345:408, xm]
for layer in (dark, red):                                      # drop stray specks left by the cleanup
    lab, n = ndi.label(layer > 0.15)
    sizes = ndi.sum(np.ones_like(layer), lab, range(1, n + 1))
    for i, sz in enumerate(sizes, 1):
        if sz < 120: layer[lab == i] = 0
MY_BOX = (170, 146, 300, 206)             # crop coords: the word "MY" (the year is typed there instead)
dark[MY_BOX[1]:MY_BOX[3], MY_BOX[0]:MY_BOX[2]] = 0
CUT = (345, 372)                           # empty name strip under SPORT: the name moves into the pill, so close the gap
def cut(a): return np.concatenate([a[:CUT[0]], a[CUT[1]:]])
def save(mask, name):
    out = np.zeros((H, W, 4), np.uint8); out[..., 3] = (np.clip(mask, 0, 1) * 255).astype(np.uint8); Image.fromarray(out).save(name)
save(dark, 'public/hero-plate.png'); save(red, 'public/hero-rings.png')
bg = Image.new('RGBA', (W, H), (255, 255, 255, 255))
for f, col in (('public/hero-rings.png', (214, 30, 30, 255)), ('public/hero-plate.png', (20, 20, 20, 255))):
    m = Image.open(f).split()[3]; l = Image.new('RGBA', (W, H), col); l.putalpha(m); bg.alpha_composite(l)
bg.save('/tmp/hero_assets_view.png')
# white interior of the plate + year pill (covers the rings behind it) and a white die-cut halo around everything
dark, red = cut(dark), cut(red); H = dark.shape[0]
save(dark, 'public/hero-plate.png'); save(red, 'public/hero-rings.png')
solid = ndi.binary_fill_holes(ndi.binary_closing(dark > 0.3, iterations=2))
lab, n = ndi.label(solid)
for i in range(1, n + 1):
    if (lab == i).sum() < 400: solid[lab == i] = False
save(solid.astype(float), 'public/hero-fill.png')
halo = ndi.binary_dilation(solid | (dark > 0.3) | (red > 0.3), iterations=7)
halo = ndi.binary_closing(halo, iterations=3)
save(halo.astype(float), 'public/hero-halo.png')
print('ok', solid.sum(), halo.sum())
