"""Change l'adresse publique du site partout où elle est écrite en entier.

    python tools/changer-adresse.py https://mon-domaine.com/
"""
import pathlib, re, sys

RACINE = pathlib.Path(__file__).resolve().parent.parent
FICHIERS = ['index.html', 'robots.txt', 'sitemap.xml', 'README.md']

if len(sys.argv) != 2 or not re.fullmatch(r'https://[a-z0-9.-]+/([\w-]+/)*', sys.argv[1]):
    sys.exit('Donne une adresse complète, qui finit par « / » : https://mon-domaine.com/')
nouvelle = sys.argv[1]
ancienne = re.search(r'<link rel="canonical" href="([^"]+)"', (RACINE / 'index.html').read_text(encoding='utf-8')).group(1)
for nom in FICHIERS:
    texte = (RACINE / nom).read_bytes().decode('utf-8')
    print(nom, ':', texte.count(ancienne), 'adresse(s) changée(s)')
    (RACINE / nom).write_bytes(texte.replace(ancienne, nouvelle).encode('utf-8'))
