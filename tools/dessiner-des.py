"""Fabrique les dessins du résultat d'un dé, en trois styles : aquarelle, sceau de cire, parchemin.
Usage : python tools/dessiner-des.py <dossier>"""
import sys, os, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import distance_transform_edt, gaussian_filter
N, S = 720, 2; T = N * S; rng = np.random.default_rng(7); OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)

def bruit(t, n=T):
    a = gaussian_filter(rng.random((n // 4, n // 4)), t / 4, mode='wrap'); a = (a - a.min()) / (a.max() - a.min())
    return np.asarray(Image.fromarray((a * 255).astype('uint8')).resize((n, n), Image.BICUBIC)) / 255
GROS, MOYEN, FIN = bruit(90), bruit(24), bruit(5)
def sortir(rgb, a, nom):
    im = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).astype('uint8'), 'RGBA').resize((N, N), Image.LANCZOS); im.save(f'{OUT}/{nom}.webp', quality=86, method=6)

# ---------- Aquarelle : des aplats de couleur, un trait de plume épais et vivant ----------
def trait(d, a, b, large=11):
    n = max(8, int(math.dist(a, b) / 7)); ph = rng.random(3) * 6.28; nx, ny = -(b[1] - a[1]), b[0] - a[0]; l = math.hypot(nx, ny) or 1
    for i in range(n * 4 + 1):
        t = i / (n * 4); o = 3.2 * math.sin(t * 5 + ph[0]) + 1.6 * math.sin(t * 13 + ph[1]); r = large * (.62 + .38 * math.sin(math.pi * min(1, t * 1.1 + .05)) + .12 * math.sin(t * 9 + ph[2])) / 2
        x, y = a[0] + (b[0] - a[0]) * t + nx / l * o, a[1] + (b[1] - a[1]) * t + ny / l * o; d.ellipse([x - r, y - r, x + r, y + r], fill=255)
def hexa(r=.445, dep=-90, n=6, cx=.5, cy=.5): return [(cx + r * math.cos(math.radians(dep + 360 / n * i)), cy + r * math.sin(math.radians(dep + 360 / n * i))) for i in range(n)]
def formes():
    H = hexa(); a, b, c = (.5, .235), (.735, .64), (.265, .64)
    d20 = [([a, b, c], 0), ([H[0], a, H[1]], 1), ([H[0], H[5], a], 0), ([a, H[1], b], 2), ([a, c, H[5]], 1), ([H[1], H[2], b], 3), ([H[5], c, H[4]], 2), ([b, H[2], H[3]], 4), ([c, H[3], H[4]], 3), ([c, b, H[3]], 3)]
    d4 = [([(.5, .07), (.93, .8), (.07, .8)], 0)]; m = (.5, .09); d4 = [([m, (.92, .74), (.4, .9)], 2), ([m, (.4, .9), (.07, .72)], 0)]
    d4 = [([(.5, .08), (.93, .82), (.07, .82)], 0)]
    d6 = [([(.1, .3), (.72, .3), (.72, .92), (.1, .92)], 0), ([(.1, .3), (.3, .09), (.91, .09), (.72, .3)], 1), ([(.72, .3), (.91, .09), (.91, .7), (.72, .92)], 3)]
    q = hexa(.45); g, dr, ba, ha = (.2, .62), (.8, .62), (.5, .95), (.5, .05)
    d8 = [([ha, (.86, .68), (.14, .68)], 0), ([ha, (.95, .4), (.86, .68)], 2), ([ha, (.14, .68), (.05, .4)], 1), ([(.14, .68), (.86, .68), (.5, .95)], 3)]
    d10 = [([ha, (.74, .57), (.5, .7), (.26, .57)], 0), ([ha, (.95, .42), (.95, .54), (.74, .57)], 2), ([ha, (.26, .57), (.05, .54), (.05, .42)], 1), ([(.95, .54), (.5, .95), (.5, .7), (.74, .57)], 4), ([(.05, .54), (.26, .57), (.5, .7), (.5, .95)], 3)]
    P, E = hexa(.27, -90, 5), hexa(.455, -90, 10); d12 = [(P, 0)] + [([P[i], E[2 * i], E[2 * i + 1], E[(2 * i + 2) % 10], P[(i + 1) % 5]], [1, 3, 4, 3, 1][i]) for i in range(5)]
    return dict(d20=d20, d4=d4, d6=d6, d8=d8, d10=d10, d12=d12)
TONS = {'': [(243, 226, 186), (231, 205, 156), (211, 176, 124), (180, 138, 90), (150, 107, 66)], '-or': [(252, 219, 128), (243, 196, 84), (222, 162, 48), (190, 124, 28), (156, 94, 20)], '-sang': [(214, 88, 70), (190, 60, 50), (158, 40, 36), (124, 26, 26), (94, 16, 18)]}
ENCRE = {'': (44, 28, 18), '-or': (62, 34, 10), '-sang': (40, 8, 8)}
def aquarelle(faces, teinte, nom, large=13):
    rgb = np.zeros((T, T, 3)); a = np.zeros((T, T)); plume = Image.new('L', (T, T)); d = ImageDraw.Draw(plume); vus = set()
    for poly, ton in faces:
        m = Image.new('L', (T, T)); ImageDraw.Draw(m).polygon([(x * T, y * T) for x, y in poly], fill=255); m = np.asarray(m) > 0
        bord = np.clip(distance_transform_edt(m) / (T * .05), 0, 1); lav = .86 + .14 * bord + (GROS - .5) * .22 + (MOYEN - .5) * .08 + (FIN - .5) * .05                  # la couleur s'amasse au bord, comme de l'eau qui sèche
        c = np.array(TONS[teinte][ton]); rgb[m] = (c * lav[..., None])[m]; a[m] = 1
        for i in range(len(poly)):
            k = tuple(sorted([poly[i], poly[(i + 1) % len(poly)]])); 
            if k not in vus: vus.add(k); trait(d, (k[0][0] * T, k[0][1] * T), (k[1][0] * T, k[1][1] * T), large)
    e = np.asarray(plume.filter(ImageFilter.GaussianBlur(1.2))) / 255; e = np.clip(e * 1.15 - (FIN > .8) * .12, 0, 1)[..., None]
    sortir(rgb * (1 - e) + np.array(ENCRE[teinte]) * e, np.maximum(a, e[..., 0]), nom)
def soleil(nom):
    f = []; n = 16
    for i in range(n):
        w = 360 / n; a = -90 + i * w; grand = i % 2 == 0; r = .485 if grand else .4; p = lambda deg, r: (.5 + r * math.cos(math.radians(deg)), .5 + r * math.sin(math.radians(deg)))
        f += [([p(a - w * .46, .27), p(a, r), p(a, .27)], 1 if grand else 2), ([p(a, .27), p(a, r), p(a + w * .46, .27)], 2 if grand else 3)]
    aquarelle(f, '-or', nom, 9)

# ---------- Sceau de cire : une vraie matière, avec du relief et un reflet ----------
Y, X = np.mgrid[0:T, 0:T] / T - .5; R, A = np.hypot(X, Y), np.arctan2(Y, X)
def sceau(couleur, nom):
    bord = .415 + sum(k * np.sin(A * n + p) for n, k, p in [(3, .012, 1), (5, .014, 2.2), (8, .008, .4), (13, .004, 3)])
    dedans = R < bord; dist = distance_transform_edt(dedans) / T
    h = .055 * np.sqrt(np.clip(1 - (1 - np.clip(dist / .075, 0, 1)) ** 2, 0, 1)); h -= .03 / (1 + np.exp((R - .315) / .0045))                                        # le bourrelet, puis le creux du cachet
    for r in (.297, .283): h += .0075 * np.exp(-((R - r) / .0032) ** 2)
    n = 24; h += .010 * np.exp(-((R - .335) / .006) ** 2) * 0; pt = np.abs(((A / (2 * math.pi) * 40) % 1) - .5) * 2 * math.pi * .268 / 40; h += .008 * np.exp(-(((R - .268) / .0045) ** 2 + (pt / .0045) ** 2))
    h = gaussian_filter(h, 2.2) + (gaussian_filter(MOYEN, 6) - .5) * .008 * (R > .31); gy, gx = np.gradient(h * T); nz = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1); nx, ny = -gx * nz, -gy * nz
    L = np.array([-.48, -.62, .62]); L /= np.linalg.norm(L); dif = np.clip(nx * L[0] + ny * L[1] + nz * L[2], 0, 1); H = L + [0, 0, 1]; H /= np.linalg.norm(H); spec = np.clip(nx * H[0] + ny * H[1] + nz * H[2], 0, 1) ** 46
    c = np.array(couleur, float); rgb = c * (.28 + 1.05 * dif[..., None]) * (.94 + .12 * GROS[..., None]) + np.array([255, 236, 214]) * (spec * .42)[..., None]
    sortir(rgb, np.clip(dist * T / 3, 0, 1), nom)

# ---------- Parchemin : un bout de papier déchiré, au bord bruni ----------
def parchemin(teinte, nom):
    c, encre = {'': ((236, 216, 172), (58, 36, 20)), '-or': ((248, 214, 122), (92, 50, 10)), '-sang': ((206, 160, 134), (112, 18, 14))}[teinte]
    carre = np.maximum(np.abs(X) / .40, np.abs(Y) / .43); ondule = carre + (GROS - .5) * .10 + (MOYEN - .5) * .07 + (FIN - .5) * .035; m = ondule < 1; dist = distance_transform_edt(m) / T
    brun = np.exp(-dist / .018)[..., None]; rgb = np.array(c) * (.9 + .16 * GROS + .08 * (MOYEN - .5) + .05 * (FIN - .5))[..., None]; rgb = rgb * (1 - .62 * brun) + np.array([84, 46, 20]) * .62 * brun
    p = Image.new('L', (T, T)); d = ImageDraw.Draw(p)
    for e in (.315, .29):
        q = [(.5 - e, .5 - e * 1.06), (.5 + e, .5 - e * 1.06), (.5 + e, .5 + e * 1.06), (.5 - e, .5 + e * 1.06)]
        for i in range(4): trait(d, (q[i][0] * T, q[i][1] * T), (q[(i + 1) % 4][0] * T, q[(i + 1) % 4][1] * T), 8 if e > .3 else 4)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = .5 + sx * .3025, .5 + sy * .32; l = [(x, y - .03), (x + .03, y), (x, y + .03), (x - .03, y)]; d.polygon([(a * T, b * T) for a, b in l], fill=255)
    e = (np.asarray(p.filter(ImageFilter.GaussianBlur(1.5))) / 255 * (.85 + .15 * MOYEN))[..., None]; sortir(rgb * (1 - e) + np.array(encre) * e, np.clip(dist * T / 2.5, 0, 1), nom)

F = formes()
for k, f in F.items(): aquarelle(f, '', 'aquarelle-' + k)
for t in ('-or', '-sang'): aquarelle(F['d20'], t, 'aquarelle-d20' + t)
soleil('soleil')
for t, c in (('', (150, 30, 28)), ('-or', (214, 150, 46)), ('-sang', (74, 62, 58))): sceau(c, 'sceau' + t); parchemin(t, 'parchemin' + t)
noms = ['aquarelle-d20', 'aquarelle-d20-or', 'aquarelle-d20-sang', 'soleil', 'aquarelle-d4', 'aquarelle-d6', 'aquarelle-d8', 'aquarelle-d10', 'aquarelle-d12', 'sceau', 'sceau-or', 'sceau-sang', 'parchemin', 'parchemin-or', 'parchemin-sang']
p = Image.new('RGB', (5 * 300, 3 * 300), (38, 27, 21))
for i, n in enumerate(noms): im = Image.open(f'{OUT}/{n}.webp').resize((280, 280)); p.paste(im, (i % 5 * 300 + 10, i // 5 * 300 + 10), im)
p.save(f'{OUT}/planche.png')
