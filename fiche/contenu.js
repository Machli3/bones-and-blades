// Ce que tu as créé dans « Mon contenu » sur l'accueil : tes objets et tes monstres, prêts à servir ici.
(function () {
    const lire = () => { try { return JSON.parse(localStorage.getItem('dnd-homebrew')) || {}; } catch { return {}; } };
    const ici = (x) => x && x.name && (!x.edition || x.edition === (M.edition === '5.5e' ? '2024' : '2014'));
    const texte = (t) => (Array.isArray(t) ? t.join('\n') : String(t || '')).replace(/<[^>]*>/g, '').trim();
    const image = (x) => x.category === 'weapon' ? ['Épée', '#a5423a'] : x.category === 'armor' ? ['Bouclier', '#5b98c0'] : /anneau/i.test(x.type || x.name) ? ['Anneau', '#c9762f'] : /potion/i.test(x.type || x.name) ? ['Potion', '#a5423a'] : ['Coffre', '#c9762f'];
    Object.defineProperty(M, 'MES_OBJETS', { get: () => { const h = lire();
        return ['magic-items', 'equipment'].flatMap(k => (Array.isArray(h[k]) ? h[k] : []).filter(ici).map(x => { const [i, c] = image(x); return { nom: x.name, desc: texte(x.desc), image: i, couleur: c, magique: k === 'magic-items' }; })); } });
    /** Les dés de vie, un groupe par taille : [[10, 3], [8, 1]] pour 3d10 et 1d8. Une seule classe : le dé de la fiche. */
    M.desDeVie = () => {
        const P = M.P, seul = [[P.dvDe, P.dvMax]], connues = Array.isArray(lire().classes) ? lire().classes : [];
        let classes; try { classes = JSON.parse(localStorage.getItem(window.FICHE.id + '_dnd-classes')); } catch { classes = null; }
        if (!Array.isArray(classes) || classes.length < 2) return seul;
        const des = {};
        for (const c of classes) { const k = connues.find(x => x.id === c.id || x.name === c.nom); if (!k?.hit_die) return seul; des[k.hit_die] = (des[k.hit_die] || 0) + c.niveau; }
        return Object.entries(des).map(([d, n]) => [+d, n]).sort((a, b) => b[0] - a[0]);
    };
    M.direDesDeVie = () => M.desDeVie().map(([d, n]) => `${n}d${d}`).join(' et ');
    M.mesMonstres = () => (Array.isArray(lire().monsters) ? lire().monsters : []).filter(ici);
})();
