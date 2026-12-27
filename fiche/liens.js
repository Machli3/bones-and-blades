// Les noms cités dans une description de la fiche (sort, don, état, objet, monstre…) s'ouvrent au clic dans une petite fenêtre, sans quitter la page.
// Ce qu'on connaît : la fiche, « Mon contenu », et le contenu libre déjà chargé ici. La reconnaissance est dans ../liens-textes.js.
(function () {
    const { esc } = M, GENRE = { spells: 'Sort', feats: 'Don', conditions: 'État', 'magic-items': 'Objet magique', equipment: 'Équipement', classes: 'Classe', races: 'Espèce', backgrounds: 'Historique', monsters: 'Monstre' };
    const RUBRIQUES = { spells: ['spells'], feats: ['feats'], conditions: ['conditions'], 'magic-items': ['magic-items'], equipment: ['equipment'], classes: ['classes', 'subclasses'], races: ['races', 'subraces'], backgrounds: ['backgrounds'], monsters: ['monsters'] };
    const texte = (t) => [t || []].flat().filter(x => typeof x === 'string').join('\n\n').replace(/<[^>]*>/g, '').trim();
    const ecole = (s) => +s.niveau ? `Sort de niveau ${s.niveau}` : 'Sort mineur';
    let lu = '', lire = null, fiches = new Map(), rendus = new Map();

    /** Tout ce qui peut être cité : clé « spells/12 » → { cat, nom, voir() }. Refait seulement quand quelque chose a changé. */
    function preparer() {
        let brut = ''; try { brut = localStorage.getItem('dnd-homebrew') || ''; } catch { /* navigation privée */ }
        const cle = [M.edition, brut.length, brut.slice(-200), ...M.P.sorts.map(s => s.nom), '/', ...(M.P.mesEtats || []).map(e => e.nom)].join('|'); if (cle === lu) return;
        lu = cle; fiches = new Map(); rendus = new Map(); const L = [], ed = M.edition === '5.5e' ? '2024' : '2014';
        const a = (cat, nom, voir, id0) => { if (!nom) return; const id = String(L.length); L.push({ cat, id, nom }); fiches.set(id, { cat, nom, voir, adresse: id0 ? window.Adresses.lien(window.Adresses.fiche(cat, id0, ed)) : '' }); };
        let mien = {}; try { mien = JSON.parse(brut) || {}; } catch { /* rien */ }
        const court = window.Adresses.court, sortA = (nom) => (Array.isArray(mien.spells) ? mien.spells : []).find(x => x?.name && court(x.name) === court(nom))?.id;
        // Le sort de la fiche d'abord : c'est sa version à toi.
        M.P.sorts.forEach(s => a('spells', s.nom, () => { const x = M.P.sorts.find(y => y.nom === s.nom) || s; return [[ecole(x), x.temps, x.portee].filter(Boolean).join(', '), M.descSort(x), []]; }, sortA(s.nom)));
        (M.P.mesEtats || []).forEach(e => a('conditions', e.nom, () => ['', e.regle || e.desc || '', []]));
        M.ETATS.forEach(e => a('conditions', e.nom, () => ['', e.regle || e.desc || '', []], court(e.nom)));
        Object.entries(RUBRIQUES).forEach(([cat, ks]) => ks.flatMap(k => Array.isArray(mien[k]) ? mien[k] : []).filter(x => x?.name && (!x.edition || x.edition === ed)).forEach(x => a(cat, x.name, () => [
            cat === 'spells' ? [ecole({ niveau: x.level }), x.school, x.casting_time, x.range].filter(y => typeof y === 'string' && y).join(', ') : cat === 'feats' ? [window.Dons.nommer(window.Dons.categorie(x)), x.prerequisite && 'prérequis : ' + x.prerequisite].filter(Boolean).join(', ') : cat === 'monsters' ? [x.type, x.ac && 'CA ' + x.ac, x.hp && x.hp + ' PV'].filter(Boolean).join(', ') : '',
            [texte(cat === 'feats' ? window.Dons.ranger({ ...x, desc: [x.desc || []].flat() }).desc : x.desc), texte(x.higher_levels)].filter(Boolean).join('\n\n'), [x.traits, x.features, x.actions].flatMap(l => Array.isArray(l) ? l : []).filter(y => y?.name).map(y => [y.name + (y.level ? `, niveau ${y.level}` : ''), texte(y.text || y.desc)])], x.id)));
        (M.OBJETS[M.edition] || []).forEach(o => a(o.magique ? 'magic-items' : 'equipment', o.nom, () => [o.sous || '', o.desc, []], court(o.nom)));
        (M.BETES[M.edition] || []).forEach(b => a('monsters', b.nom, () => [`Puissance ${b.fpd}, CA ${b.ca}, ${b.pv} PV, vitesse ${b.vitesse}`, '', [...(b.traits || []), ...(b.attaques || []).map(x => [x.nom, x.texte])]], court(b.nom)));
        lire = window.LiensTextes.lecteur(L);
    }
    /** Une description en HTML, ses noms connus cliquables. `sauf` : le nom de ce qu'on lit, qui ne se cite pas lui-même. */
    M.relier = (t, sauf = '') => {
        if (!t) return ''; preparer(); const cle = sauf + '\u0000' + t; if (rendus.has(cle)) return rendus.get(cle);
        const T = window.LiensTextes, brut = (x) => T.relier(String(x), lire(x, { sauf }), esc, (l, s) => { const ou = fiches.get(l.id).adresse; return ou ? `<a href="${esc(ou)}" draggable="false" class="lien-texte" data-lien="${l.id}">${s}</a>` : `<button type="button" class="lien-texte" data-lien="${l.id}">${s}</button>`; });
        const h = !String(t).includes('|') ? brut(t) : T.blocs(t).map((b, i, L) => (b.texte == null ? (b.titre ? `<b>${esc(b.titre)}</b>` : '') + T.enSpans(b, brut, esc) : brut(b.texte) + (L[i + 1]?.texte != null || L[i + 1]?.titre ? '\n' : ''))).join('').replace(/\n{3,}/g, '\n\n');
        rendus.set(cle, h); return h;
    };

    // ---------- La petite fenêtre ----------
    let fen = null, chemin = [];
    function montrer() {
        const x = chemin.at(-1), [sous, desc, parties] = x.voir(), avant = chemin.at(-2);
        fen.innerHTML = `<h2>${esc(x.nom)}</h2><p class="pale">${esc([GENRE[x.cat] !== 'Sort' && GENRE[x.cat], sous].filter(Boolean).join('. '))}</p>${desc ? `<p class="recit">${M.relier(desc, x.nom)}</p>` : parties.length ? '' : '<p class="pale">Pas de description ici.</p>'}${parties.map(([n, t]) => `<p class="recit"><b>${esc(n)}.</b> ${M.relier(t, x.nom)}</p>`).join('')}
            <p class="valider">${avant ? `<button type="button" class="bb-lien" data-lien-retour="1">Revenir à ${esc(avant.nom)}</button>` : ''}<button type="button" class="bb-btn bb-btn-plein" data-lien-fermer="1">Fermer</button></p>`;
        fen.setAttribute('aria-label', x.nom); if (!fen.open) fen.showModal(); fen.scrollTop = 0;
    }
    const fermer = () => { chemin = []; fen.close(); };
    // En premier (« true ») : le lien ne doit ni tourner une carte, ni déplier la ligne où il se trouve.
    document.addEventListener('click', (e) => {
        const b = e.target.closest?.('[data-lien], [data-lien-retour], [data-lien-fermer]'); if (!b) return;
        if (window.Adresses.ailleurs(e)) { e.stopImmediatePropagation(); return; }       // dans un nouvel onglet : la page des règles
        e.preventDefault(); e.stopImmediatePropagation(); if (b.dataset.lienFermer) return fermer();
        if (b.dataset.lienRetour) { chemin.pop(); return montrer(); }
        const x = fiches.get(b.dataset.lien); if (!x) return;
        if (!fen) { fen = document.createElement('dialog'); fen.id = 'lien-lu'; fen.className = 'bb'; fen.addEventListener('close', () => { chemin = []; }); M.fermerDehors(fen, fermer); document.body.append(fen); }
        if (!fen.open) chemin = []; chemin.push(x); montrer();
    }, true);
})();
