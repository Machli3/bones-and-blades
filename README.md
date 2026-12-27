# Bones & Blades

Fiche de personnage pour D&D 5e et 5.5e, en français : elle calcule, lance les dés, et se joue à plusieurs avec un écran du MJ.

Site en ligne : <https://bones-and-blades.fr/>

Tout est en **HTML, CSS et JavaScript simples**, sans étape de construction. Le site s'installe comme une application et fonctionne hors ligne. Les comptes et le jeu à plusieurs passent par Supabase.

## Lancer en local

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Puis ouvrir <http://localhost:8123/>. Un double-clic sur `index.html` ne suffit pas : les dés 3D et les règles ont besoin d'un serveur.

## Où se trouve quoi

| Dossier | Contenu |
|---|---|
| *(racine)* | L'accueil, la connexion (`auth.js`), les règles, « Mon contenu » (`homebrew.js`), l'impression (`print-sheet.js`, `cartes-sorts.js`), l'export et l'import (`sheet-io.js`, `foundry-export.js`). `charger.js` ne charge ces morceaux que quand ils servent. |
| `foundry/` | Le module pour Foundry VTT : il met à jour un personnage à partir de l'export du site. Après un changement, monter sa version dans `module.json` puis lancer `tools/faire-module-foundry.py` |
| `fiche/` | La fiche de personnage et l'écran du MJ. `donnees.js` lit et enregistre un personnage, `calculs.js` fait les totaux, `table.js` et `ligne*.js` gèrent le jeu à plusieurs, `trophees.js` les trophées. |
| `fiche/des3d/` | Les dés 3D de la fiche. Voir son `CREDITS.md`. |
| `fiche/partage/` | Les icônes et l'image montrée quand on partage le lien. |
| `data/srd/` | Règles, états, équipement, objets magiques et monstres, en éditions 2014 et 2024. |
| `fonts/` | La police OpenDyslexic (menu, Affichage), avec sa licence. |
| `docs/` | Les fichiers SQL de la base Supabase. |
| `tools/` | Les scripts qui fabriquent les images et les données. |

## Ce que le site fournit, et ce qu'il ne fournit pas

Seules les règles libres (SRD 5.1 et 5.2.1 de Wizards of the Coast, licence CC BY 4.0) sont incluses. Les classes, races, historiques, dons et sorts ne sont **pas** fournis : chacun écrit les siens dans « Mon contenu », gardé sur son appareil et sur son compte (`contenu-compte.js`).

## Supabase

L'adresse et la clé sont en tête d'`auth.js`. Cette clé est faite pour être publique : ce sont les règles d'accès de la base qui protègent les données. Pour refaire la base de zéro : `docs/base-1-personnages.sql`, puis `docs/base-2-groupe.sql` et `docs/base-3-sauvegarde.sql` (une copie des fiches chaque nuit).

## Publier

GitHub Pages met en ligne la branche `main`. À chaque publication, augmenter `VERSION` dans `sw.js` : c'est ce qui prévient les joueurs qu'une nouvelle version est là.

Changer d'adresse :

```powershell
python tools/changer-adresse.py https://nouvelle-adresse/
```

Il faut ensuite ajouter la nouvelle adresse dans Supabase (Authentication, URL Configuration), sinon les liens reçus par mail ne marchent plus.

Les mails « Mot de passe oublié » partent par Resend, branché dans Supabase (Authentication, Emails, SMTP Settings). La clé secrète n'est que là-bas, jamais dans ce dépôt. Le texte du mail est dans `docs/mails/mot-de-passe.html` : après un changement, le recoller dans Supabase.

Le lien du formulaire de contact se change à un seul endroit : `FORMULAIRE`, en haut de `legal.js`.

Le fichier `CNAME` donne le nom de domaine à GitHub Pages.

## Crédits

- Règles : System Reference Document 5.1 et 5.2.1, © Wizards of the Coast LLC, CC BY 4.0. Bones & Blades n'est ni édité ni approuvé par Wizards of the Coast.
- Dés 3D : voir `fiche/des3d/CREDITS.md`.
- Police OpenDyslexic : SIL Open Font License 1.1, voir `fonts/OFL.txt`.
