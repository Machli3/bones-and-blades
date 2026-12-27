"""Allège fiche/encre.js sans changer un seul trait.

Un dessin est une suite de points. Écrits « de combien on avance » au lieu de « où on est »,
les nombres sont plus courts et le fichier se compresse bien mieux.
Le script vérifie que chaque point retombe exactement au même endroit, sinon il n'écrit rien.

    python -X utf8 tools/alleger-encre.py      (depuis la racine du projet)
"""
import gzip
import re

FICHIER = 'fiche/encre.js'
DESSIN = re.compile(r'''(["'])(M[-\d][-\d MLlZ]*)\1''')


def points(d):
    """Tous les points d'un dessin, à leur vraie place."""
    r, x, y, dx, dy = [], 0, 0, 0, 0
    for lettre, suite in re.findall(r'([MLlZ])([^MLlZ]*)', d):
        n = [int(v) for v in re.findall(r'-?\d+', suite)]
        if lettre == 'Z':
            r.append('Z')
            x, y = dx, dy
            continue
        for i in range(0, len(n), 2):
            x, y = (x + n[i], y + n[i + 1]) if lettre == 'l' else (n[i], n[i + 1])
            if lettre == 'M' and i == 0:
                dx, dy = x, y
                r.append('M')
            r.append((x, y))
    return r


def alleger(d):
    r, x, y, dx, dy, trait = [], 0, 0, 0, 0, False
    for p in points(d):
        if p == 'Z':
            r.append('Z')
            x, y, trait = dx, dy, False
        elif p == 'M':
            trait = None                      # le point suivant ouvre un trait
        elif trait is None:
            x, y = dx, dy = p
            r.append(f'M{x} {y}')
            trait = False
        else:
            a, b = p[0] - x, p[1] - y
            r.append(('' if trait else 'l') + (' ' if trait and a >= 0 else '') + str(a) + (' ' if b >= 0 else '') + str(b))
            (x, y), trait = p, True
    return ''.join(r)


avant = open(FICHIER, encoding='utf-8', newline='').read()
nombre = 0


def remplacer(m):
    global nombre
    court = alleger(m[2])
    assert points(court) == points(m[2]), 'un dessin aurait changé'
    nombre += 1
    return m[1] + court + m[1]


apres = DESSIN.sub(remplacer, avant)
open(FICHIER, 'w', encoding='utf-8', newline='').write(apres)
poids = lambda t: len(gzip.compress(t.encode())) // 1024
print(f'{nombre} dessins, {poids(avant)} Ko -> {poids(apres)} Ko une fois compressé')
