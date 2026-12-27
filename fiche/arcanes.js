// Les arcanes : une carte par niveau, à la manière d'un tarot. Chaque carte garde le personnage tel qu'il était à ce niveau.
// La carte du niveau en cours suit la fiche ; elle se fige toute seule quand on passe au niveau suivant.
(function () {
    const { esc } = M, F = window.FICHE;
    const NOMS = [['Le Départ', 'Clé'], ['Le Sentier', 'Patte'], ['Le Serment', 'Anneau'], ['La Taverne', 'Chope'], ['Le Feu', 'Flammes'], ['Le Rempart', 'Bouclier'], ['La Route', 'Vent'], ['Le Savoir', 'Livre'], ['La Chasse', 'Griffes'], ['L’Acier', 'Épée'],
        ['La Nuit', 'Lune'], ['L’Épreuve', 'Crâne'], ['L’Hiver', 'Flocon'], ['Le Piège', 'Toile'], ['Le Temps', 'Sablier'], ['La Foudre', 'Éclair'], ['L’Envol', 'Ailes'], ['Le Trésor', 'Coffre'], ['Le Zénith', 'Soleil'], ['La Couronne', 'Couronne']];
    const ROMAIN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
    const matiere = (n) => n < 5 ? 'terre' : n < 11 ? 'bronze' : n < 17 ? 'nuit' : 'pourpre';
    const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    const image = (s) => /^data:image\/(png|jpe?g|webp);base64,[\w+/=]+$/.test(s || '') ? s : '';
    const empreinte = (s) => { let h = 7; for (let i = 0; i < s.length; i += 13) h = (h * 31 + s.charCodeAt(i)) >>> 0; return 'p' + h.toString(36) + s.length.toString(36); };

    // ---------- Ce que garde une carte ----------
    M.album = null; let photoVue = '';
    M.lireAlbum = (a) => { const garder = (o, f) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => f(v, +k))), niv = (n) => Number.isInteger(n) && n >= 1 && n <= 20; M.album = { cartes: garder(a?.cartes, (c, n) => niv(n) && c && typeof c === 'object'), photos: garder(a?.photos, image), mots: garder(a?.mots, (t, n) => niv(n) && typeof t === 'string'), vu: +a?.vu || 0 }; if (!a?.vu) M.album.vu = M.P.niveau; photoVue = M.portrait ? empreinte(M.portrait) : ''; };
    /** Met à jour la carte du niveau en cours, puis rend l'album prêt à être enregistré. */
    M.frapper = (calc) => {
        const P = M.P, A = M.album, avant = A.cartes[P.niveau], photo = photoVue ? A.photos[photoVue] ? photoVue : avant?.photo || '' : '';
        A.cartes[P.niveau] = { depuis: avant?.depuis || Date.now(), nom: P.nom, classe: M.direClasse(P), espece: P.espece, scores: Object.assign({}, P.scores), pv: calc.pvmax, ca: calc.ca, arme: P.attaques[0]?.nom || '', photo };
        const servent = Object.values(A.cartes).map(c => c.photo); Object.keys(A.photos).forEach(k => { if (!servent.includes(k) && k !== photoVue) delete A.photos[k]; });
        return A;
    };
    /** Une petite copie du portrait entre dans l'album : la grande peut changer ensuite sans toucher aux anciennes cartes. */
    M.noterPhoto = async (garder) => {
        photoVue = M.portrait ? empreinte(M.portrait) : ''; if (!photoVue || M.album.photos[photoVue]) return;
        try { const k = photoVue, petite = await M.reduireImage(await (await fetch(M.portrait)).blob(), 260, 260); M.album.photos[k] = petite; if (k === photoVue) M.dessiner(); if (garder) F.ecrire(F.ALBUM, JSON.stringify(M.frapper({ pvmax: M.val('pvmax').total, ca: M.val('ca').total }))); } catch { /* sans photo, la carte montre son dessin */ }
    };

    // ---------- Dessiner une carte ----------
    const dessinDe = (n) => M.dessin('etat-' + NOMS[n - 1][1]);
    const dos = (n) => `<span class="dos-arcane"><span class="croisillons"></span><span class="chiffre-dos">${ROMAIN[n - 1]}</span></span>`;
    const photoDe = (n) => { const c = M.album.cartes[n]; return c ? n === M.P.niveau && M.portrait ? M.portrait : image(M.album.photos[c.photo]) : ''; };
    function devant(n) {
        const c = M.album.cartes[n], p = photoDe(n), t = M.tropheeSur(n);
        return `<span class="devant-arcane"><span class="chiffre-arcane">${ROMAIN[n - 1]}</span>${p ? `<span class="fenetre-arcane"><img src="${p}" alt=""></span><span class="petit-sceau">${dessinDe(n)}</span>` : `<span class="fenetre-arcane sans-photo">${dessinDe(n)}</span>`}${t ? `<img class="trophee-pose" src="${t.image}" alt="Trophée : ${esc(t.nom)}">` : ''}<span class="titre-arcane">${NOMS[n - 1][0]}</span><span class="qui-arcane">${c ? esc(c.nom) : 'Avant l’album'}</span></span>`;
    }
    const quand = (n) => {
        const c = M.album.cartes[n], suite = Object.keys(M.album.cartes).map(Number).filter(k => k > n && k <= M.P.niveau).sort((a, b) => a - b)[0]; if (!c) return '';
        return n === M.P.niveau ? `Depuis le ${jour(c.depuis)}` : suite && jour(M.album.cartes[suite].depuis) !== jour(c.depuis) ? `Du ${jour(c.depuis)} au ${jour(M.album.cartes[suite].depuis)}` : `Le ${jour(c.depuis)}`;
    };
    function verso(n) {
        const c = M.album.cartes[n], mot = M.album.mots[n];
        return `<span class="verso-arcane"><b>${ROMAIN[n - 1]}. ${NOMS[n - 1][0]}</b>${c ? `<span>${esc(c.classe)}</span><span class="scores-arcane">${M.CARACS.map(([k, t]) => `<span><small>${t.slice(0, 3)}</small>${+c.scores?.[k] || 10}</span>`).join('')}</span><span>${+c.pv || 0} points de vie, CA ${+c.ca || 0}</span>${c.arme ? `<span>${esc(c.arme)}</span>` : ''}${mot ? `<em>« ${esc(mot)} »</em>` : ''}<small>${quand(n)}</small>` : mot ? `<em>« ${esc(mot)} »</em>` : '<span>Ce niveau a été vécu avant l’album : la carte garde son dessin, sans les chiffres.</span>'}</span>`;
    }
    const carte = (n, cls = '') => { const a = n <= M.P.niveau; return `<span class="arcane ${matiere(n)} ${cls}">${a ? devant(n) : dos(n)}</span>`; };

    M.BLOCS.arcanes = ['Mes arcanes', () => { const N = M.P.niveau;
        return `<section class="bloc bloc-arcanes"><h2>Mes arcanes</h2><p>Une carte par niveau. Chacune garde ton personnage tel qu’il était, et ce que tu veux retenir de ce niveau. <span class="pale">${N} sur 20.</span></p>
            <div class="album">${NOMS.map(([nom], i) => { const n = i + 1; return n <= N ? `<button type="button" class="place${n === N ? ' en-cours' : ''}" data-arcane="${n}" aria-label="Arcane ${n}, ${nom}${n === N ? ', ton niveau en cours' : ''}">${carte(n)}</button>` : n === N + 1 && !M.V.lecture && !M.P.forme ? `<button type="button" class="place prochaine" data-c="niveau" aria-label="Monter au niveau ${n}">${carte(n)}<span class="appel">Monter au niveau ${n}</span></button>` : `<span class="place a-venir" role="img" aria-label="Carte à gagner au niveau ${n}">${carte(n)}</span>`; }).join('')}</div></section>`; }];

    // ---------- Regarder une carte de près : un clic la retourne ----------
    function montrer(n, neuve) {
        const m = neuve && n > 1 ? n - 1 : n;      // une carte neuve : le souvenir porte sur le niveau qu'on vient de finir
        M.outils.ouvrir(neuve ? 'Une nouvelle carte !' : `Arcane ${ROMAIN[n - 1]}`, `<div class="scene-arcane${neuve ? ' neuve' : ''}"><button type="button" class="tourne" data-tourne aria-label="Retourner la carte"><span class="arcane ${matiere(n)}">${devant(n)}</span><span class="arcane ${matiere(n)} au-dos">${verso(n)}</span></button></div><p class="pale centre">${neuve ? `Niveau ${n} : ${NOMS[n - 1][0]} rejoint ton album. ` : ''}Touche la carte pour la retourner.</p>${M.V.lecture ? '' : `<label class="champ mot-arcane">${neuve ? `Qu’est-ce qui t’a marqué au niveau ${m} ?` : 'Qu’est-ce qui t’a marqué à ce niveau ?'}<textarea data-mot="${m}" rows="2" maxlength="140" placeholder="On a tué le dragon, j’y ai laissé mon épée.">${esc(M.album.mots[m] || '')}</textarea></label>`}<p class="centre"><button type="button" class="bb-btn" data-image-arcane="${n}">Enregistrer l’image</button> <span class="pale" id="dit-image" role="status"></span></p>`, { garder: neuve ? 'Superbe' : 'Fermer', fermer: '' });
        if (n > 1 || n < M.P.niveau) document.querySelector('#fenetre .valider').insertAdjacentHTML('afterbegin', `${n > 1 ? `<button type="button" class="bb-lien" data-arcane="${n - 1}">Précédente</button>` : ''}${n < M.P.niveau ? `<button type="button" class="bb-lien" data-arcane="${n + 1}">Suivante</button>` : ''}`);
        document.querySelector('.tourne').focus({ preventScroll: true });
    }
    // Le souvenir s'enregistre pendant qu'on l'écrit, et s'affiche au dos de la carte.
    let attente = 0; const garderMots = () => { if (!attente) return; clearTimeout(attente); attente = 0; F.ecrire(F.ALBUM, JSON.stringify(M.album)); };
    document.addEventListener('input', (e) => { const n = +e.target.dataset?.mot; if (!n) return; const t = e.target.value.replace(/\s+/g, ' ').trim(); if (t) M.album.mots[n] = t; else delete M.album.mots[n]; if (!document.querySelector('.neuve')) document.querySelector('.au-dos').innerHTML = verso(n); clearTimeout(attente); attente = setTimeout(garderMots, 400); });
    document.addEventListener('change', (e) => { if (e.target.dataset?.mot) garderMots(); }); addEventListener('pagehide', garderMots);

    async function enregistrer(n) {
        const dit = document.getElementById('dit-image'), c = M.album.cartes[n]; dit.textContent = 'Un instant…';
        try {
            const b = await M.carteEnImage({ chiffre: ROMAIN[n - 1], titre: NOMS[n - 1][0], matiere: matiere(n), gravure: M.ENCRE_ETATS[NOMS[n - 1][1]], photo: photoDe(n), trophee: M.tropheeSur(n)?.image, nom: c?.nom || M.P.nom, classe: c?.classe, scores: c && M.CARACS.map(([k, t]) => [t.slice(0, 3), +c.scores?.[k] || 10]), combat: c && `${+c.pv || 0} points de vie, CA ${+c.ca || 0}`, arme: c?.arme, mot: M.album.mots[n], date: quand(n) || `Niveau ${n}` });
            const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${(c?.nom || M.P.nom).replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'carte'} - ${ROMAIN[n - 1]} ${NOMS[n - 1][0]}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); dit.textContent = 'Elle est dans tes téléchargements.';
        } catch (e) { console.error('[arcanes]', e); dit.textContent = 'L’image n’a pas pu être faite.'; }
    }
    document.addEventListener('click', (e) => { const i = e.target.closest('[data-image-arcane]'); if (i) enregistrer(+i.dataset.imageArcane); const a = e.target.closest('[data-arcane]'), t = e.target.closest('[data-tourne]'); if (a) montrer(+a.dataset.arcane); if (t) t.classList.toggle('retournee'); });

    // Un niveau vient d'être gagné, ici ou sur l'ancienne fiche : sa carte se montre une fois.
    const dessiner = M.dessiner;
    M.dessiner = () => {
        dessiner(); const A = M.album, n = M.P?.niveau; if (!A || M.V.ecran === 'accueil' || M.V.lecture || n <= A.vu || document.querySelector('dialog[open]')) return;
        A.vu = n; M.frapper({ pvmax: M.val('pvmax').total, ca: M.val('ca').total }); F.ecrire(F.ALBUM, JSON.stringify(A)); montrer(n, true);
    };
})();
