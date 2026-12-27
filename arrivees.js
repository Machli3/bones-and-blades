// =====================================================
// arrivees.js : chaque page du site se met en place quand on y arrive
//
// Les morceaux visibles se posent l'un après l'autre, de haut en bas et de
// gauche à droite, comme sur la fiche (fiche/mouvement.js). Rien ne bouge si
// l'appareil demande moins d'animations.
// =====================================================
(function () {
    'use strict';
    const ECRANS = ['home-screen', 'rules-screen', 'homebrew-screen', 'legal-screen', 'login-screen'];
    const ENTIERS = 'button, a, p, h1, h2, h3, table, li, form, label, .heros, .auth-card, .reprise';     // jamais découpés
    const DUREE = 420, ECOUTE = 1200;
    const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    let avant = '', guette = null, fin = 0;

    /** Les morceaux à poser : un grand cadre se découpe en ce qu'il contient, un petit arrive en entier. */
    function morceaux(el, liste) {
        for (const x of el.children) {
            const r = x.getBoundingClientRect();
            if (!r.width || !r.height || r.top > innerHeight || r.bottom < 0) continue;
            if (r.height > innerHeight * .3 && x.children.length && !x.matches(ENTIERS)) morceaux(x, liste);
            else liste.push([x, r]);
        }
        return liste;
    }

    function poser(ecran, faits, debut) {
        for (const [x, r] of morceaux(ecran, [])) {
            if (faits.has(x)) continue;
            faits.add(x);
            const heros = x.matches('.heros');
            const a = x.animate([{ opacity: 0, transform: heros ? 'translateY(1.6rem) rotate(-3deg)' : 'translateY(1.1rem)' }, { opacity: 1, transform: 'none' }], {
                duration: DUREE, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards',
                delay: Math.max(0, r.top) / innerHeight * 300 + Math.max(0, r.left) / innerWidth * 180
            });
            // L'accueil se redessine quand le compte a répondu : les cartes reprennent là où elles en étaient.
            if (heros) a.currentTime = performance.now() - debut;
        }
    }

    function arriver(id) {
        // Ouvert à la molette, un onglet attend derrière : il se met en place quand on le regarde.
        if (document.hidden) { document.addEventListener('visibilitychange', () => arriver(avant), { once: true }); return; }
        clearTimeout(fin);
        if (guette) guette.disconnect();
        guette = null;
        const ecran = document.getElementById(id);
        if (!ecran || !ECRANS.includes(id) || calme()) return;
        const faits = new WeakSet(), debut = performance.now();
        poser(ecran, faits, debut);
        // Une page qui va chercher son texte l'affiche un peu après : ce qui arrive se pose aussi.
        guette = new MutationObserver(() => poser(ecran, faits, debut));
        guette.observe(ecran, { childList: true, subtree: true });
        fin = setTimeout(() => { guette.disconnect(); guette = null; }, ECOUTE);
    }

    // ---------- Dans un écran ----------
    const COURBE = 'cubic-bezier(.2,.8,.3,1)';
    /** Une page change dans l'écran déjà là (une fiche des règles, une rubrique de « Mon contenu »). */
    function page(el) { if (el && !guette && !calme() && !document.hidden) poser(el, new WeakSet(), performance.now()); }
    /** Ce qui se déplie : chaque ligne descend à sa place, l'une après l'autre. */
    function deplier(el) {
        if (!el || calme()) return;
        const l = el.children.length === 1 ? el.firstElementChild.children : el.children;
        [...(l.length ? l : [el])].slice(0, 14).forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(-.7rem)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: i * 28, easing: COURBE, fill: 'backwards' }));
    }
    /** Un volet : il vient du bord, à droite sur ordinateur, en bas sur téléphone. */
    function glisser(el) {
        if (!el || calme()) return;
        el.animate([{ opacity: 0, transform: innerWidth > 860 ? 'translateX(2rem)' : 'translateY(3rem)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: COURBE });
    }
    window.Arrivees = { page, deplier, glisser };

    document.addEventListener('screen:change', (e) => {
        const id = e.detail && e.detail.id;
        if (!id || id === avant) return;
        avant = id;
        if (ECRANS.includes(id)) arriver(id);
    });
})();
