"""Fabrique les images du site : favicon, icônes d'application et image de partage. Le site local doit tourner (localhost:8123)."""
import subprocess, sys, tempfile, pathlib
from PIL import Image
ICI = pathlib.Path(__file__).parent; EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'; BASE = 'http://localhost:8123/fiche/partage/'

def photo(page, sortie, l, h, attendre=4000):
    """Ouvre une page sans fenêtre, à la bonne taille, et la prend en photo (fond transparent)."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profil:
        subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', f'--user-data-dir={profil}', '--default-background-color=00000000', f'--window-size={l},{h}', f'--virtual-time-budget={attendre}', f'--screenshot={sortie}', BASE + page], check=True, capture_output=True, timeout=90)

def icones():
    for nom, page in (('grand', 'icone.html?crane'), ('esperluette', 'icone.html?crane-esperluette'), ('appli', 'icone.html?appli')):
        photo(page, ICI / f'_{nom}.png', 1024, 1024)
    ouvre = lambda n: Image.open(ICI / f'_{n}.png').convert('RGBA').crop((0, 0, 1024, 1024))
    petit, moyen, appli = ouvre('grand'), ouvre('esperluette'), ouvre('appli')
    petites = [(petit if t < 48 else moyen).resize((t, t), Image.LANCZOS) for t in (16, 32, 48)]
    petites[1].save(ICI / 'favicon-32.png', optimize=True); petites[2].save(ICI / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=petites[:2])
    for t in (180, 192, 512): appli.convert('RGB').resize((t, t), Image.LANCZOS).save(ICI / f'icone-{t}.png', optimize=True)
    for f in ICI.glob('_*.png'): f.unlink()

def partage():
    photo('partage-image.html', ICI / '_p.png', 1200, 630, 9000)
    Image.open(ICI / '_p.png').convert('RGB').crop((0, 0, 1200, 630)).save(ICI / 'partage.jpg', quality=88, optimize=True, progressive=True); (ICI / '_p.png').unlink()

quoi = sys.argv[1:] or ['icones', 'partage']
if 'icones' in quoi: icones()
if 'partage' in quoi: partage()
