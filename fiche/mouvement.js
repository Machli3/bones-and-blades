// Ce qui bouge : les chiffres roulent quand ils changent, les barres glissent, et la fiche se met en place quand on l'ouvre.
(function () {
    const { V } = M, calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const SANS = '.des, .onglets, .livre, #livre, textarea, select, svg, .envol, .la-seance, .date-groupe, [contenteditable]', RANGEE = '[data-glisse], .metal-de, .ligne, li, .joueur, .allie, .sac-de, article, .rang';
    const sansChiffre = (t) => t.replace(/\d+/g, '#').trim(), nomDe = (x, s) => sansChiffre(x?.querySelector(s)?.textContent || '');

    /** Repère chaque chiffre affiché par l'endroit où il se trouve : son bloc, sa ligne, les mots autour. */
    function lire(racine) {
        const textes = new Map(), barres = new Map(), fois = {}, cle = (el, quoi) => { const k = [nomDe(el.closest('.bloc, .bandeau'), 'h2, h1'), nomDe(el.closest(RANGEE), '.nom, h3, small'), quoi].join('|'); fois[k] = (fois[k] || 0) + 1; return k + '|' + fois[k]; };
        const w = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (/\d/.test(n.data) && !p.closest(SANS)) textes.set(cle(p, p.tagName + sansChiffre(n.data)), { n, t: n.data }); }
        racine.querySelectorAll('.barre > i').forEach(i => { if (!i.closest('.vie')) barres.set(cle(i, 'barre'), { n: i, t: i.style.width }); });
        return { textes, barres };
    }
    /** Un nombre en compteur : chaque chiffre défile jusqu'au bon, comme sur une roue. */
    function compteur(avant, apres) {
        const monte = +apres > +avant, a = avant.padStart(apres.length, ' ').slice(-apres.length), boite = document.createElement('x-roule');
        [...apres].forEach((c, i) => {
            if (a[i] === c) return boite.append(c);
            const col = document.createElement('x-chiffre'), bande = document.createElement('x-bande'), suite = []; let x = a[i] === ' ' ? 0 : +a[i]; if (a[i] === ' ') suite.push(' ');
            for (let k = 0; k < 10; k++) { if (a[i] !== ' ' || k) suite.push(x); if (x === +c && k) break; x = (x + (monte ? 1 : 9)) % 10; }
            const file = monte ? suite : suite.slice().reverse(), n = file.length; const cale = document.createElement('x-cale'); cale.textContent = c; col.append(cale); bande.append(...file.map(y => { const s = document.createElement('x-pas'); s.textContent = y; return s; })); col.append(bande); boite.append(col);
            const haut = 'translateY(0)', bas = `translateY(${-(n - 1) / n * 100}%)`; bande.animate([{ transform: monte ? haut : bas }, { transform: monte ? bas : haut }], { duration: 520 + (apres.length - i) * 90, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'both' });
        });
        return boite;
    }
    function rouler({ n, t }, avant) {
        const A = avant.match(/\d+/g), B = t.match(/\d+/g); if (A.length !== B.length || !n.isConnected) return;
        const tout = document.createElement('x-roule'); let k = 0; t.split(/(\d+)/).forEach(m => { if (!/^\d+$/.test(m)) return tout.append(m); const a = A[k++]; tout.append(a === m ? m : compteur(a, m)); });
        n.replaceWith(tout); setTimeout(() => { if (tout.isConnected) tout.replaceWith(n); }, 1000);
    }
    const jouer = (avant, la) => {
        let reste = 60; la.textes.forEach((x, k) => { const a = avant.textes.get(k); if (a && a.t !== x.t && reste-- > 0) rouler(x, a.t); });
        la.barres.forEach((x, k) => { const a = avant.barres.get(k); if (a && a.t !== x.t) x.n.animate([{ width: a.t }, { width: x.t }], { duration: 650, easing: 'ease-out' }); });
    };
    const memoire = new WeakMap();
    /** Pour une fenêtre : à appeler après avoir réécrit un morceau. */
    M.rouler = (el) => { const la = lire(el), avant = memoire.get(el); memoire.set(el, la); if (avant && !calme()) jouer(avant, la); };

    /** L'ouverture : le bandeau descend, puis les cadres se posent de gauche à droite et de haut en bas. */
    function ouvrir(f) {
        const poser = (el, delai, de, duree = 460) => el.animate([{ opacity: 0, ...de }, { opacity: 1, transform: 'none' }], { duration: duree, delay: delai, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' });
        const b = f.querySelector('.bandeau'); if (b) poser(b, 0, { transform: 'translateY(-1.6rem)' }, 520);
        const m = f.querySelector('.medaillon'); if (m) poser(m, 180, { transform: 'scale(.6) rotate(-14deg)' }, 620);
        const v = f.querySelector('.vie'); if (v) { const i = v.querySelector('.barre i'), s = v.querySelector('strong')?.firstChild; i?.animate([{ width: 0 }, { width: i.style.width }], { duration: 900, delay: 260, easing: 'ease-out', fill: 'backwards' }); if (s?.nodeType === 3) rouler({ n: s, t: s.data }, s.data.replace(/\d/g, '0')); }
        const posables = [...f.querySelectorAll('.moment > *, .scores > div > *, .mesures.petit, .onglets, .tete-groupe, .bloc, .mes-tables > :not(.grille-tables), .grille-tables > *')].filter(x => { const r = x.getBoundingClientRect(); return r.width && r.top < innerHeight && !x.parentElement.closest('.bloc'); });
        posables.forEach(x => { const r = x.getBoundingClientRect(); poser(x, 160 + Math.max(0, r.top) / innerHeight * 520 + Math.max(0, r.left) / innerWidth * 300, { transform: 'translateY(1.3rem)' }); });
        // À l'accueil : l'enseigne arrive par la gauche, les boutons par le haut, puis les héros un par un, comme des cartes qu'on pose.
        f.querySelectorAll('.enseigne > *').forEach((x, i) => poser(x, i * 70, { transform: x.tagName === 'NAV' ? 'translateY(-1rem)' : 'translateX(-1.2rem)' }));
        f.querySelectorAll('.heros').forEach((x, i) => { if (x.getBoundingClientRect().top < innerHeight) poser(x, 420 + Math.min(i, 9) * 90, { transform: 'translateY(1.6rem) rotate(-3deg)' }, 420); });
        const d = f.querySelector('.des'); if (d) poser(d, 900, { transform: 'translateY(1rem)' });
    }

    let page = '', lieu = '', vus = null; const dessiner = M.dessiner;
    M.dessiner = () => {
        dessiner(); const f = document.getElementById('fiche'), ici = [V.ecran, V.mj, V.lecture].join(), p = [ici, V.onglet, V.mjPage, M.edition, V.tableau, V.modifier].join(), la = lire(f), avant = vus; vus = la;
        if (!calme()) { if (ici !== lieu) ouvrir(f); else if (p === page && avant) jouer(avant, la); }
        page = p; lieu = ici; M.montrerNotifs();
    };
    // Quand on tire une barre à la main, le chiffre et la barre suivent déjà : rien à rejouer en la lâchant.
    M.dejaVu = () => { vus = lire(document.getElementById('fiche')); };
    document.addEventListener('input', (e) => { if (e.target.dataset?.vie !== undefined) vus = lire(document.getElementById('fiche')); });
})();
