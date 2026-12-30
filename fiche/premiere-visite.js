// La toute première fiche qu'on ouvre : la visite guidée se propose une fois, puis plus jamais.
// « bb-visite » est posé à la création du premier personnage (../script.js) : a-faire, puis faite.
// L'aide du menu charge la même visite (menu.js) : les fichiers ne viennent que si on s'en sert.
(function () {
    const poser = (balise, plus) => new Promise((bon, rate) => { const e = Object.assign(document.createElement(balise), plus); e.onload = bon; e.onerror = () => { e.remove(); rate(Error('chargement')); }; document.head.append(e); });
    let venue = null;
    /** Charge la visite et l'aide, une seule fois. */
    M.chargerVisite = () => venue = venue || poser('link', { rel: 'stylesheet', href: '../style-visite.css' })
        .then(() => ['visites', 'visite', 'aide'].reduce((avant, f) => avant.then(() => poser('script', { src: `../${f}.js` })), Promise.resolve()))
        .catch((e) => { venue = null; throw e; });

    const lire = () => { try { return localStorage.getItem('bb-visite'); } catch { return ''; } };
    if (lire() !== 'a-faire' || M.coteMJ) return;
    const libre = () => M.P && !M.V.lecture && !M.V.mj && M.V.ecran === 'fiche' && document.querySelector('#fiche .vie') && !document.querySelector('dialog[open]');
    let essais = 0;
    const attendre = setInterval(async () => {
        if (++essais > 120) return clearInterval(attendre);
        if (!libre()) return;
        clearInterval(attendre);
        try { await M.chargerVisite(); if (!libre()) return; localStorage.setItem('bb-visite', 'faite'); window.Visite.decouvrir('joueur'); } catch { /* sans réseau : à la prochaine ouverture */ }
    }, 500);
})();
