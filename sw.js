// =====================================================
// Service worker : LA MÉMOIRE D'ABORD.
//   • ce qui est dans le cache de cette version s'affiche tout de suite, sans
//     attendre le réseau : la fiche compte plus de 80 fichiers ;
//   • ce qui n'y est pas encore vient du réseau, puis y est rangé ;
//   • sur l'ordinateur de travail (localhost), réseau d'abord : on voit
//     toujours ses dernières modifications.
//
// Conséquence : CHANGER `VERSION` À CHAQUE PUBLICATION, sinon les joueurs
// gardent l'ancienne.
//
// À l'installation, l'essentiel est mis en cache : une fiche s'ouvre hors
// ligne dès la première visite, même si le joueur n'a pas tout parcouru.
//
// Une nouvelle version ne prend JAMAIS la main toute seule : elle attend, et
// la page propose un bandeau « Nouvelle version — recharger » (index.html).
// C'est le clic du joueur qui envoie `PRENDRE_LA_MAIN`.
//
// `srd-data-v3` appartient à srd-data.js (les règles hors connexion) : on n'y
// touche jamais, ni pour écrire ni pour purger.
// =====================================================
const VERSION = 'v60';
const CACHE = 'dnd-companion-' + VERSION;
const DELAI_RESEAU = 2500;
// Le seul fichier d'ailleurs qu'on garde : sans lui, un joueur connecté ne retrouve pas ses personnages hors ligne.
const CONNEXION = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

// L'essentiel : de quoi afficher l'accueil et ouvrir une fiche sans réseau.
// Les modules chargés à la demande (charger.js, LOT 10) y sont aussi : la page
// ne les demande qu'au premier usage, et ce premier usage peut être hors ligne.
// Le reste (cartes de sorts, cimetière, images…) entre dans le cache à la
// première visite, puisque chaque réponse reçue y est recopiée.
const ESSENTIEL = [
    './', './index.html',
    './style.css', './style-modele.css', './style-menu.css', './style-pinceau.css', './style-decor.css', './style-vitrine.css', './style-connexion.css', './fiche/traits.css', './style-accueil.css', './accueil-persos.js', './fiche/', './fiche/index.html',
    './outils.js', './toasts.js', './charger.js', './dialogues.js', './arrivees.js', './auth.js',
    './dons.js', './capacites-auto.js', './liens-textes.js', './adresses.js', './equipement-depart.js', './srd-data.js', './contenu-compte.js', './edition.js', './srd-autocomplete.js', './calcul.js', './glisser-liste.js', './accueil-liste.js', './script.js',
    './armor.js', './dessins.js', './dessins-heros.js', './qr.js', './partage.js', './recherche.js', './raccourcis.js', './menu-imprimer.js', './menu.js', './installer.js', './cosmetics.js', 
    './multiclasse.js', './niveau/plan.js', './niveau/sorts.js', './niveau/pages.js', './niveau/appliquer.js', './niveau/ecran.js',
    './confort.js', './seance.js', './vitrine.js', './visites.js', './visite.js', './aide.js', './style-visite.css', './fiche/premiere-visite.js',
    // À la demande (LOT 10)
    './fiche-dessin.js', './print-sheet.js', './foundry-export.js', './sheet-io.js', './homebrew.js', './contenu-adresses.js', './sous-contenu.js', './contenu-soin.js', './choix-dessin.js', './contenu-ecrans.js', './coller-texte.js', './coller-contenu.js', './packs.js', './createur-objet.js', './regles-livre.js', './regles-rayons.js', './rules-page.js',
    './classes-connues.js', './assistant-objets.js', './pj-tutorial.js', './legal.js',
    './style-regles.css', './style-contenu-perso.css', './style-createur.css', './style-export-import.css',
    './style-legal.css', './style-assistant.css', './style-multiclasse.css',
    
    './style-imprimer.css', './style-fiche.css',
    // La fiche elle-même (dossier fiche/). Les dés 3D, trop lourds, entrent dans le cache quand ils servent.
    './fiche/encre.js', './fiche/dessins.js', './fiche/betes-donnees.js', './fiche/objets-donnees.js', './fiche/calculs.js', './fiche/nettoyer.js', './fiche/donnees.js', './fiche/contenu.js',
    './fiche/lien.js', './fiche/invite.js', './fiche/ecran.js', './fiche/table.js', './fiche/etats.js', './fiche/livre-anime.js', './fiche/livre.js', './fiche/recherche.js', './fiche/reserves.js', './fiche/preparer.js',
    './fiche/cartes.js', './fiche/betes.js', './fiche/ligne.js', './fiche/ligne-mj.js', './fiche/ligne-joueur.js', './fiche/groupe.js', './fiche/glisser.js', './fiche/pieces.js',
    './fiche/seance.js', './fiche/butin.js', './fiche/mj.js', './fiche/mj-tables.js', './fiche/mj-combat.js', './fiche/mj-banque.js', './fiche/monstres.js', './fiche/rencontres.js',
    './fiche/sac.js', './fiche/armes.js', './fiche/sorts.js', './fiche/dons.js', './fiche/liens.js', './fiche/dehors.js', './fiche/equipement.js', './sorts-niveaux.js', './fiche/arranger.js', './fiche/complements.js', './fiche/regler.js', './fiche/bottes.js', './fiche/especes.js', './fiche/menu.js', './fiche/atelier.js', './fiche/personnage.js', './fiche/carte-image.js', './fiche/arcanes.js',
    './fiche/lecture.js', './fiche/partie.js', './fiche/partager.js', './fiche/secours.js', './fiche/jets-partages.js', './fiche/notifs.js', './fiche/mouvement.js', './fiche/effets.js', './fiche/trajet.js', './fiche/des-3d.js', './fiche/historique.js', './fiche/deplacer.js', './fiche/resultat.js',
    './fiche/trophees.js', './fiche/gestes.js', './fiche/ecran.css', './fiche/livre.css', './fiche/groupe.css', './fiche/mj.css', './fiche/persos.css',
    './fiche/clair.css', './fiche/mouvement.css', './fiche/effets.css', './fiche/des-3d.css', './fiche/resultat.css', './fiche/fiche.css', './fiche/personnage.css', './fiche/trophees.css', './fiche/menu.css', './fiche/partie.css',
    './fiche/gravures/aquarelle-d20-or.webp', './fiche/gravures/sceau.webp', './fiche/gravures/sceau-or.webp', './fiche/gravures/soleil.webp',
    './manifest.webmanifest', './IMG/logo-192.png', './IMG/fonds/cuir.webp', './IMG/fonds/velin.webp', './fiche/partage/favicon.ico', './fiche/partage/appli-192.png',
    './fonts/OpenDyslexic-Regular.woff2', './fonts/OpenDyslexic-Bold.woff2'
];

self.addEventListener('install', (e) => {
    // Chaque fichier est mis en cache séparément : un seul absent ne doit pas
    // faire échouer toute l'installation (addAll est tout ou rien).
    e.waitUntil(caches.open(CACHE).then(c => Promise.all(
        [...ESSENTIEL, CONNEXION].map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {}))
    )));
});

self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then(keys => Promise.all(
            keys.filter(k => k !== CACHE && k.startsWith('dnd-companion-')).map(k => caches.delete(k))))
            .then(() => self.clients.claim())
    );
});

// Le bandeau de la page demande le passage à la nouvelle version.
self.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'PRENDRE_LA_MAIN') self.skipWaiting();
});

/** Dans le cache. Une page y est rangée une fois : « ?perso=… » ne change que ce qu'elle affiche. */
const enCache = (req) => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match(req, { ignoreSearch: true }) : undefined));

/** La mémoire de CETTE version d'abord : jamais un mélange de deux versions. */
async function memoireDAbord(req) {
    const c = await caches.open(CACHE);
    const hit = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
    return hit || reseauDAbord(req);
}

/** Réseau d'abord ; le cache prend le relais au bout de DELAI_RESEAU ou en cas d'échec. */
function reseauDAbord(req) {
    return new Promise((resolve) => {
        let rendu = false;
        const rendre = (res) => { if (!rendu && res) { rendu = true; clearTimeout(minuteur); resolve(res); } };

        const minuteur = setTimeout(() => {
            enCache(req).then(hit => rendre(hit));
        }, DELAI_RESEAU);

        fetch(req).then(res => {
            if (res && res.ok) {
                const copie = res.clone();
                caches.open(CACHE).then(c => c.put(req, copie)).catch(() => {});
            }
            rendre(res);
        }).catch(() => {
            enCache(req).then(hit => {
                if (hit) return rendre(hit);
                // Une navigation sans réseau ni cache retombe sur la page d'accueil,
                // qui sait s'afficher hors ligne.
                if (req.mode === 'navigate') return caches.match('./index.html').then(p => rendre(p || Response.error()));
                rendre(Response.error());
            });
        });
    });
}

self.addEventListener('fetch', (e) => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin && req.url !== CONNEXION) return;          // CDN / Supabase : laisser passer
    const chezMoi = ['localhost', '127.0.0.1'].includes(self.location.hostname);
    e.respondWith(chezMoi ? reseauDAbord(req) : memoireDAbord(req));
});
