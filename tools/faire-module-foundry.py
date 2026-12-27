"""Range le module Foundry (dossier foundry/) dans foundry/bones-and-blades.zip. À relancer après chaque changement du module, en montant sa version dans module.json."""
import pathlib, zipfile

DOSSIER = pathlib.Path(__file__).resolve().parent.parent / 'foundry'
ZIP = DOSSIER / 'bones-and-blades.zip'
with zipfile.ZipFile(ZIP, 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(DOSSIER.rglob('*')):
        if f.is_file() and f != ZIP:
            info = zipfile.ZipInfo(f.relative_to(DOSSIER).as_posix(), (2026, 1, 1, 0, 0, 0)); info.compress_type = zipfile.ZIP_DEFLATED      # date fixe : même contenu, même fichier
            z.writestr(info, f.read_bytes().replace(b'\r\n', b'\n'))
print(ZIP, ZIP.stat().st_size, 'octets')
