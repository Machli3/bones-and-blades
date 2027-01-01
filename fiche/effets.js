// Les effets du moment : un sort qu'on lance s'anime, un emplacement dépensé s'éteint, un état arrive à sa façon,
// la fiche s'assombrit à zéro point de vie, et les pages glissent quand on change d'onglet.
// Rien ici ne bloque un clic, et rien ne bouge si l'appareil demande moins d'animations.
(function () {
    const { V } = M, calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches, AIR = { easing: 'cubic-bezier(.2,.8,.3,1)' };

    // ---------- Lancer un sort ----------
    // À chaque gravure son mouvement (les dessins sont choisis dans cartes.js, les mouvements écrits dans effets.css).
    const MOUVEMENTS = { Flammes: 'monte', Éclair: 'claque', Flocon: 'givre', Potion: 'verse', Crâne: 'tremble', Soleil: 'rayonne', Lune: 'rayonne', Cible: 'rayonne', Charmé: 'bat', Feuille: 'pousse', Toile: 'pousse', Invisible: 'disparait', Ailes: 'envole', Bouclier: 'pose', Épée: 'tranche' };
    // Ce qui s'échappe du dessin, et vers où : 'haut', 'bas' ou 'autour'.
    const ECLATS = { monte: ['goutte', 'haut'], claque: ['etoile', 'autour'], givre: ['etoile', 'autour'], verse: ['goutte', 'bas'], rayonne: ['etoile', 'autour'], pousse: ['feuille', 'haut'], envole: ['feuille', 'bas'], ouvre: ['etoile', 'haut'] };
    const hasard = (a, b) => a + Math.random() * (b - a);
    function eclats(mouvement) {
        const [dessin, sens] = ECLATS[mouvement] || []; if (!dessin) return '';
        return Array.from({ length: 9 }, (_, i) => {
            const a = i / 9 * 6.28, x = sens === 'autour' ? Math.cos(a) * hasard(7, 11) : hasard(-6, 6), y = sens === 'autour' ? Math.sin(a) * hasard(7, 11) : hasard(6, 11) * (sens === 'haut' ? -1 : 1);
            return `<svg class="eclat" viewBox="0 0 100 100" style="--x:${x.toFixed(1)}rem;--y:${y.toFixed(1)}rem;--t:${hasard(-70, 70).toFixed(0)}deg;--g:${hasard(1.1, 2.1).toFixed(2)}rem;--d:${hasard(.2, .5).toFixed(2)}s"><path d="${M.ENCRE[dessin]}"/></svg>`;
        }).join('');
    }
    let enCours = null;
    const ranger = () => { enCours?.remove(); enCours = null; };
    /** Le dessin du sort quitte sa carte, joue sa scène au milieu de l'écran, puis s'efface. Plus le niveau est haut, plus il est grand. */
    M.effetSort = (s, rang) => {
        ranger(); if (calme()) return;
        const image = M.gravureSort(s), mouvement = MOUVEMENTS[image] || 'ouvre', x = enCours = document.createElement('div');
        x.className = `bb effet-sort ${mouvement}`; x.setAttribute('aria-hidden', 'true'); x.style.setProperty('--rang', rang);
        x.innerHTML = `<div class="scene-sort"><i class="lueur"></i><div class="trajet">${M.dessin('etat-' + image)}</div>${eclats(mouvement)}</div>`;
        document.body.append(x);
        const carte = [...document.querySelectorAll('#fiche details')].find(d => d.dataset.cle === 'sorts/' + s.nom)?.querySelector('.gravure-sort')?.getBoundingClientRect(), trajet = x.querySelector('.trajet'), la = trajet.getBoundingClientRect();
        if (carte?.width && carte.bottom > 0 && carte.top < innerHeight) trajet.animate([{ transform: `translate(${carte.x + carte.width / 2 - la.x - la.width / 2}px, ${carte.y + carte.height / 2 - la.y - la.height / 2}px) scale(${(carte.width / la.width).toFixed(2)})` }, { transform: 'none' }], { duration: 300, ...AIR });
        x.addEventListener('animationend', (e) => { if (e.target === x && enCours === x) ranger(); });
    };
    // Pressé ? Le geste suivant le fait partir : il ne se mélange jamais aux dés.
    document.addEventListener('pointerdown', ranger, true);

    // ---------- Ce qui a changé entre deux dessins de la fiche ----------
    const DUREE = 1100, ARRIVEES = {
        pousse: [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.9)', offset: .6 }, { transform: 'none' }],
        gagne: [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }],
        tombe: [{ transform: 'translateY(-42px)' }, { transform: 'translateY(9px)', offset: .35 }, { transform: 'translateY(-5px)', offset: .55 }, { transform: 'translateY(3px)', offset: .75 }, { transform: 'none' }],
        claque: [{ opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: .1, offset: .2 }, { opacity: 1, offset: .3 }, { opacity: .3, offset: .5 }, { opacity: 1 }],
        ouvre: [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)', offset: .45 }, { transform: 'scaleY(.1)', offset: .6 }, { transform: 'none', offset: .75 }, { transform: 'none' }],
        balance: [{ transform: 'translateY(-42px)' }, { transform: 'translateX(-14px)', offset: .35 }, { transform: 'translateX(10px)', offset: .6 }, { transform: 'translateX(-5px)', offset: .8 }, { transform: 'none' }],
        descend: [{ opacity: 0, transform: 'translateY(-24px)' }, { opacity: 1, transform: 'none' }]
    };
    const PAR_MOTIF = { coulures: 'pousse', racines: 'pousse', tentacules: 'pousse', flammes: 'pousse', crocs: 'pousse', feuillage: 'pousse', glace: 'gagne', fissures: 'gagne', toiles: 'gagne', runes: 'gagne', chaines: 'tombe', eclairs: 'claque', yeux: 'ouvre', cloches: 'balance', coeurs: 'balance' };
    // L'heure de chaque événement : si la fiche se redessine entre-temps (la table en ligne, la fenêtre agrandie), l'animation reprend où elle en était.
    const nes = new Map(), eteints = new Map(); let sablier = -DUREE, chute = -DUREE;
    const jouer = (el, images, age, options = AIR) => { if (el) el.animate(images, { duration: DUREE, fill: 'backwards', ...options }).currentTime = age; };
    /** Son dessin se pose comme un tampon ; sa frise arrive au bord du bandeau. */
    function arriver(f) {
        const P = M.P, frises = P.etats.slice(0, 3).filter(n => M.etat(n)?.motif), maintenant = performance.now();
        for (const [nom, debut] of nes) {
            const age = maintenant - debut; if (age >= DUREE) { nes.delete(nom); continue; }
            jouer([...f.querySelectorAll('.jeton[data-voir]')].find(j => j.dataset.voir === nom)?.querySelector('i'), [{ transform: 'scale(2.3) rotate(-16deg)', opacity: 0 }, { transform: 'scale(.9)', opacity: 1, offset: .28 }, { transform: 'none', offset: .4 }, { transform: 'none' }], age);
            const rang = frises.indexOf(nom); if (!V.effets || rang < 0) continue;
            jouer(f.querySelectorAll('.frises .frise')[rang], ARRIVEES[PAR_MOTIF[M.etat(nom).motif] || 'descend'], age, { easing: 'ease-out' });
        }
    }
    /** La flamme de l'emplacement vacille et s'éteint, un filet de fumée monte. */
    function eteindre(rond, age) {
        const x = document.createElement('span'); x.className = 'bougie'; x.setAttribute('aria-hidden', 'true');
        x.innerHTML = '<i></i><svg viewBox="0 0 20 40"><path pathLength="1" d="M10 38C4 31 16 27 10 20C5 14 14 10 10 2"/></svg>';
        rond.append(x); x.getAnimations({ subtree: true }).forEach(a => { a.currentTime = age; }); setTimeout(() => x.remove(), DUREE - age);
    }
    const place = (r) => r.dataset.i + '/' + r.dataset.j, allumes = (f) => new Set([...f.querySelectorAll('.rond[data-rond="emp"]:not(.pris)')].map(place));

    // ---------- À zéro point de vie ----------
    const tampons = new Map();                      // chaque succès ou échec noté : son heure, ou null tant que le gros dé est à l'écran
    let voile = null;
    /** Le bord de la fiche s'assombrit, deux battements de cœur, puis reste sombre tant qu'on n'est pas relevé. */
    function assombrir(etat, tombe) {
        if (!etat) { if (voile) { const v = voile; voile = null; v.classList.add('part'); setTimeout(() => v.remove(), calme() ? 0 : 700); } return; }
        if (!voile) { voile = document.createElement('div'); voile.setAttribute('aria-hidden', 'true'); document.body.append(voile); }
        voile.className = 'voile-mort' + (tombe || voile.classList.contains('tombe') ? ' tombe' : '') + (etat === 'fin' ? ' fin' : '');
    }
    const rondMort = (f, cle) => { const [k, j] = cle.split('/'); return f.querySelector(`.rond[data-mort="${k}"][data-j="${j}"]:not(.pris)`); };
    function tamponner(f) {
        for (const [cle, debut] of tampons) {
            const rond = rondMort(f, cle), age = performance.now() - debut; if (!rond || (debut !== null && age >= DUREE)) { tampons.delete(cle); continue; }
            rond.classList.toggle('attend', debut === null); if (debut === null) continue;
            jouer(rond, [{ transform: 'scale(3.4) rotate(-24deg)', opacity: 0 }, { transform: 'scale(.78)', opacity: 1, offset: .2 }, { transform: 'scale(1.12)', offset: .32 }, { transform: 'none', offset: .45 }, { transform: 'none' }], age, { easing: 'ease-in' });
            jouer(rond.closest('.ronds'), [{ transform: 'none' }, { transform: 'none', offset: .2 }, { transform: 'translateY(3px)', offset: .25 }, { transform: 'none', offset: .4 }, { transform: 'none' }], age, {});
        }
    }
    /** Le tampon attend que le gros dé soit rangé : sinon il tomberait derrière. */
    function apresLeDe() {
        if (document.querySelector('.grand-jet')) return setTimeout(apresLeDe, 80);
        tampons.forEach((debut, cle) => { if (debut === null) tampons.set(cle, performance.now()); }); tamponner(document.getElementById('fiche'));
    }

    // ---------- Changer d'onglet ----------
    /** La page arrive du côté de l'onglet touché, comme une feuille qu'on pousse. */
    function glisser(f, sens) {
        (f.querySelector('.page') || f.querySelector('.scores'))?.animate([{ transform: `translateX(${sens * 2.4}rem) rotate(${sens * .35}deg)`, opacity: .15 }, { transform: 'none', opacity: 1 }], { duration: 240, ...AIR });
    }
    const rangOnglet = (f) => [...f.querySelectorAll('.onglets [role="tab"]')].findIndex(b => b.dataset.page === V.onglet);

    let qui = '', etats = [], epuise = 0, pv = 0, mort = [0, 0], onglet = '', rang = 0; const dessiner = M.dessiner;
    M.dessiner = () => {
        const f = document.getElementById('fiche'), avant = allumes(f); dessiner(); const P = M.P, surFiche = P && V.ecran === 'fiche' && !V.mj && !V.lecture;
        const mourant = surFiche && V.effets && P.pv <= 0 && M.val('pvmax').total > 0 && P.mort[0] < 3 ? (P.mort[1] >= 3 ? 'fin' : 'oui') : ''; if (!P) return assombrir('');
        const maintenant = performance.now(), ici = [V.ecran, V.mj, V.lecture, P.nom].join(), suite = ici === qui && !calme();
        if (suite) {
            P.etats.forEach(n => { if (!etats.includes(n)) nes.set(n, maintenant); }); nes.forEach((_, n) => { if (!P.etats.includes(n)) nes.delete(n); }); arriver(f);
            const pris = [...f.querySelectorAll('.rond.pris[data-rond="emp"]')]; pris.forEach(r => { if (avant.has(place(r))) eteints.set(place(r), maintenant); });
            eteints.forEach((debut, p) => { const ronds = pris.filter(r => place(r) === p), age = maintenant - debut; if (!ronds.length || age >= DUREE) eteints.delete(p); else ronds.forEach(r => eteindre(r, age)); });
            ['ok', 'ko'].forEach((k, n) => { for (let j = mort[n]; j < P.mort[n]; j++) tampons.set(k + '/' + j, null); }); tamponner(f); if ([...tampons.values()].includes(null)) setTimeout(apresLeDe, 60);
            if (pv > 0 && P.pv <= 0) chute = maintenant; if (maintenant - chute < DUREE) jouer(f.querySelector('.bloc.mort'), [{ clipPath: 'inset(-1.2rem 50% -1rem 50%)', opacity: 0 }, { clipPath: 'inset(-1.2rem 50% -1rem 50%)', opacity: 0, offset: .25 }, { clipPath: 'inset(-1.2rem -1rem -1rem -1rem)', opacity: 1, offset: .8 }, { clipPath: 'inset(-1.2rem -1rem -1rem -1rem)', opacity: 1 }], maintenant - chute);
            if (surFiche && !V.tableau && onglet !== V.onglet) glisser(f, Math.sign(rangOnglet(f) - rang) || 1);
            if (P.epuise !== epuise) sablier = maintenant; if (maintenant - sablier < DUREE) jouer(f.querySelector('.jeton[data-voir="epuise"] svg'), [{ transform: 'rotate(-180deg)' }, { transform: 'rotate(12deg)', offset: .6 }, { transform: 'none' }], maintenant - sablier);
        } else { nes.clear(); eteints.clear(); sablier = chute = -DUREE; tampons.clear(); }
        assombrir(mourant, suite && pv > 0);
        qui = ici; etats = [...P.etats]; epuise = P.epuise; pv = P.pv; mort = [...P.mort]; onglet = V.onglet; rang = rangOnglet(f);
    };
})();
