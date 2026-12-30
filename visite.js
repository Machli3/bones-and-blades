// =====================================================
// visite.js — la visite guidée : une chose éclairée à la fois, avec une note à côté
//
// Sur la fiche ouverte, elle montre les vrais blocs. Partout ailleurs (sans compte,
// à l'accueil, côté MJ), elle montre des photos d'une fiche d'exemple, IMG/visite.
// Elle tient dans une fenêtre par-dessus la page : rien ne peut être changé par erreur.
//
//   Visite.decouvrir('joueur' | 'mj', { compte })   la visite de départ
//   Visite.montrer(etapes, { retour })              une partie de l'aide ; `retour(finie)` à la fin
// =====================================================
(function () {
    'use strict';
    const SITE = new URL('.', document.currentScript.src).href;         // la fiche est dans un dossier à part
    const PHOTO = { l: 1280, h: 800 };
    const { OU, CIBLES, VISITES } = window.Visites;

    let boite = null, etapes = [], ici = 0, options = {}, avant = null;
    const un = (s) => boite.querySelector(s);
    const sombre = () => document.body.classList.contains('theme-dark');
    const image = () => new Promise(r => { const t = setTimeout(r, 250); requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(t); r(); })); });

    // ---------- La vraie fiche ----------
    /** On peut montrer la vraie fiche si c'est la sienne, ouverte normalement. */
    function surLaFiche() {
        const V = window.M && window.M.V;
        return !!V && V.ecran === 'fiche' && !window.M.coteMJ && !V.mj && !V.lecture && !V.partie;
    }
    const visible = (e) => e.getClientRects().length > 0;
    function trouver(repere) {
        const fiche = document.getElementById('fiche');
        if (repere[0] !== '=') return [...fiche.querySelectorAll(repere)].find(visible);
        const titre = repere.slice(1);
        return [...fiche.querySelectorAll('main .bloc')].find(b => visible(b) && (b.querySelector('h2')?.textContent || '').trim().startsWith(titre));
    }
    /** Jusqu'où descend le bandeau, quand il reste collé en haut de l'écran. */
    const basDuBandeau = () => { const b = document.querySelector('#fiche .bandeau'); return /sticky|fixed/.test(getComputedStyle(b).position) ? b.getBoundingClientRect().bottom : 0; };
    /** La place de la chose à l'écran, ou null si cette fiche ne l'a pas. */
    async function placeVraie(cle) {
        const cible = CIBLES[cle];
        if (!cible || !surLaFiche()) return null;
        const { V } = window.M, onglet = cible[0] === 'scores' && innerWidth > 960 ? 'combat' : cible[0];
        if (onglet && !V.tableau && V.onglet !== onglet) { V.onglet = onglet; window.M.dessiner(); }
        const el = trouver(cible[1]);
        if (!el) return null;
        // Le bandeau du haut reste collé à l'écran : le bloc se pose juste en dessous, ou au milieu s'il est petit.
        const enHaut = !!el.closest('.bandeau');
        if (!enHaut && getComputedStyle(el.closest('.des') || el).position !== 'fixed') {
            const colle = document.querySelector('#fiche .bandeau').offsetHeight, h = el.offsetHeight, milieu = (innerHeight + colle - h) / 2;
            scrollBy({ top: el.getBoundingClientRect().top - (h > innerHeight * .4 ? colle + 30 : milieu), behavior: 'instant' });
        }
        await image();
        const r = el.getBoundingClientRect(), titre = el.matches('.bloc, .carac') ? 16 : 4, haut = Math.max(8, r.top - titre, enHaut ? 0 : basDuBandeau() + 6), gauche = Math.max(8, r.left - 4);
        // Un bloc plus grand que l'écran : on éclaire son début, la note garde sa place.
        const reste = innerHeight - un('.vis-note').offsetHeight - 60 - haut;
        return { x: gauche, y: haut, l: Math.min(innerWidth - 8, r.right + 4) - gauche, h: Math.max(44, Math.min(r.bottom + 4 - haut, Math.max(reste, innerHeight * .3))) };
    }

    // ---------- Les photos ----------
    function placePhoto(cle) {
        const [page, x, y, l, h] = OU[cle], L = innerWidth, H = innerHeight, large = L >= 1000;
        const z = large ? Math.min(L / PHOTO.l, H / PHOTO.h) : Math.min(.95, (L - 40) / l);
        const dx = large ? (L - PHOTO.l * z) / 2 : Math.min(0, Math.max(L - PHOTO.l * z, L / 2 - (x + l / 2) * z));
        const dy = large ? 0 : Math.min(0, Math.max(H - PHOTO.h * z, H * .3 - (y + h / 2) * z));
        const p = un('.vis-photo');
        p.style.backgroundImage = `url("${SITE}IMG/visite/${page}-${sombre() ? 'sombre' : 'clair'}.webp")`;
        p.style.transform = `translate(${dx}px, ${dy}px) scale(${z})`;
        return { x: dx + x * z, y: dy + y * z, l: l * z, h: h * z };
    }

    // ---------- Une étape ----------
    async function placer() {
        const n = ici, cle = etapes[n][0], vraie = await placeVraie(cle);
        if (!boite || n !== ici) return;                    // on a déjà tourné la page
        boite.classList.toggle('en-photo', !vraie);
        const t = vraie || placePhoto(cle), note = un('.vis-note'), nl = note.offsetWidth, nh = note.offsetHeight, L = innerWidth, H = innerHeight;
        Object.assign(un('.vis-trou').style, { left: t.x + 'px', top: t.y + 'px', width: t.l + 'px', height: t.h + 'px' });
        // La note va dessous, dessus, à droite ou à gauche : la première place où elle tient.
        const enL = Math.max(12, Math.min(L - nl - 12, t.x)), enH = Math.max(10, Math.min(H - nh - 10, t.y));
        const places = [[enL, t.y + t.h + 20], [enL, t.y - nh - 20], [t.x + t.l + 22, enH], [t.x - nl - 22, enH]];
        const [x, y] = places.find(([a, b]) => a >= 8 && b >= 8 && a + nl <= L - 8 && b + nh <= H - 8) || [12, H - nh - 10];
        note.style.left = x + 'px'; note.style.top = y + 'px';
    }
    const bouton = (fait, texte, plein) => `<button type="button" class="${plein ? 'bb-btn bb-btn-plein' : 'bb-lien'}" data-visite="${fait}">${texte}</button>`;
    function etape(i) {
        ici = i;
        const [, titre, texte] = etapes[i], fin = i === etapes.length - 1, seule = etapes.length === 1;
        const sortir = options.retour ? bouton('sortir', 'Retour à l’aide') : bouton('sortir', fin && options.compte ? 'Fermer' : 'Passer');
        const suite = !fin ? bouton('suite', 'Suivant', true) : options.compte ? bouton('compte', 'Créer mon compte', true) : bouton('fin', seule ? 'Compris' : options.retour ? 'Terminé' : 'À moi de jouer', true);
        un('.vis-note').innerHTML = `<h2 tabindex="-1">${titre}</h2><p>${texte}</p><footer>${fin && !options.retour && !options.compte ? '<span></span>' : sortir}${seule ? '' : `<small>${i + 1} sur ${etapes.length}</small>`}${suite}</footer>`;
        placer();
        un('.vis-note h2').focus({ preventScroll: true });
    }

    // ---------- Ouvrir, fermer ----------
    const suivreTaille = () => { if (boite) placer(); };
    function fermer(finie) {
        const b = boite; if (!b) return;
        boite = null; removeEventListener('resize', suivreTaille); b.close(); b.remove();
        // La fiche revient où elle était.
        if (avant && window.M.V.onglet !== avant.onglet) { window.M.V.onglet = avant.onglet; window.M.dessiner(); }
        if (avant) scrollTo(0, avant.y);
        const { retour } = options; avant = null; options = {};
        if (retour) retour(finie);
    }
    function montrer(liste, plus = {}) {
        if (boite) fermer(false);
        etapes = liste; options = plus; avant = surLaFiche() ? { onglet: window.M.V.onglet, y: scrollY } : null;
        boite = document.createElement('dialog'); boite.id = 'visite'; boite.className = 'bb'; boite.setAttribute('aria-label', 'Visite guidée');
        boite.innerHTML = '<div class="vis-photo"></div><div class="vis-trou"></div><div class="vis-note" aria-live="polite"></div>';
        boite.addEventListener('click', (e) => {
            const b = e.target.closest('[data-visite]'), quoi = b && b.dataset.visite;
            if (quoi === 'suite') etape(ici + 1);
            else if (quoi === 'compte') { const { compte } = options; fermer(true); compte(); }
            else if (quoi) fermer(quoi === 'fin');
        });
        boite.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowRight' && ici < etapes.length - 1) etape(ici + 1);
            if (e.key === 'ArrowLeft' && ici) etape(ici - 1);
        });
        boite.addEventListener('cancel', (e) => { e.preventDefault(); fermer(false); });
        document.body.append(boite); boite.showModal(); addEventListener('resize', suivreTaille);
        etape(0);
    }

    window.Visite = { montrer, decouvrir: (role, plus) => montrer(VISITES[role] || VISITES.joueur, plus) };
})();
