// « Ma page » et « Sous la main » : on choisit ce qu'on y met, et on le déplace en le glissant.
(function () {
    const { esc, V, dessin } = M, bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const nom = (k) => M.BLOCS[k][0], poignee = `<span class="poignee" aria-hidden="true">${dessin('poignee')}</span>`;

    M.maPage = (mesures) => {
        const p = M.P.page, vus = (l) => l.filter(k => M.BLOCS[k] && M.blocVu(k)), reste = Object.keys(M.BLOCS).filter(k => !p.cols.flat().includes(k) && M.blocVu(k));
        const colonnes = (cas) => `<div class="deux-colonnes${V.arranger ? ' en-rangement' : ''}">${p.cols.map((c, i) => `<div class="colonne" data-tri="page/${i}">${vus(c).map((k, n, l) => cas(k, i, n, l.length)).join('')}</div>`).join('')}</div>`;
        if (!V.arranger) return `${mesures}<div class="arranger"><span class="pale">Glisse un bloc par son titre pour le déplacer.</span>${bouton('data-fait="arranger"', `${dessin('crayon')}Arranger ma page`, 'puce')}</div>${p.cols.flat().length ? '' : '<p class="feuille">Ta page est vide. Touche « Arranger ma page » pour y mettre ce que tu veux.</p>'}${colonnes((k) => `<div class="case" data-glisse="page/${k}" data-prise=".bloc > h2" data-dit="${esc(nom(k))}">${M.BLOCS[k][1]()}</div>`)}`;
        return `<section class="bloc atelier"><h2>Arranger ma page</h2><div class="nom-et-fini"><label class="champ">Son nom<input id="nom-page" maxlength="14" value="${esc(p.nom)}"></label>${bouton('data-fait="arranger"', 'J’ai fini', 'bb-btn bb-btn-plein')}</div>
                <h3>À mettre sur ta page</h3><p class="pale">Touche un bloc pour l’ajouter, ou glisse-le où tu veux.</p><div class="reserve-blocs">${reste.map(k => `<div class="tuile" data-glisse="page/${k}" data-dit="${esc(nom(k))}">${poignee}<span>${nom(k)}</span>${bouton(`data-p="mettre" data-k="${k}" aria-label="Ajouter ${esc(nom(k))}"`, '+', 'mettre')}</div>`).join('') || '<p class="pale">Tout est déjà sur ta page.</p>'}</div></section>
            ${colonnes((k, c, n, total) => `<div class="case" data-glisse="page/${k}" data-dit="${esc(nom(k))}"><div class="tete-case">${poignee}<b>${nom(k)}</b><span class="gestes">${bouton(`data-p="haut" data-k="${k}" aria-label="Monter ${esc(nom(k))}"${n ? '' : ' disabled'}`, '↑', '')}${bouton(`data-p="bas" data-k="${k}" aria-label="Descendre ${esc(nom(k))}"${n < total - 1 ? '' : ' disabled'}`, '↓', '')}${bouton(`data-p="cote" data-k="${k}" aria-label="Changer ${esc(nom(k))} de colonne"`, c ? '←' : '→', 'cote')}${bouton(`data-p="oter" data-k="${k}" aria-label="Enlever ${esc(nom(k))}"`, '×', '')}</span></div><div class="apercu-case" inert>${M.BLOCS[k][1]()}</div></div>`)}`;
    };
    const ou = (k) => M.P.page.cols.findIndex(c => c.includes(k));
    const enlever = (k) => { const c = M.P.page.cols[ou(k)]; if (c) c.splice(c.indexOf(k), 1); };
    M.TRI.page = (k, col, avantK) => { enlever(k); const c = M.P.page.cols[+col], i = avantK ? c.indexOf(avantK) : c.length; c.splice(i, 0, k); M.dessiner(); };

    // ---------- Sous la main ----------
    M.triFavoris = (articles) => `<div class="tri-favoris${V.enCartes ? ' en-cartes" data-axe="x' : ''}" data-tri="fav/0" data-recoit="ligne">${articles}</div>`;
    M.TRI.fav = (id, _, avantId) => { const l = M.P.favoris.filter(x => x !== id), i = avantId ? l.indexOf(avantId) : l.length; l.splice(i, 0, id); M.P.favoris = l; M.dessiner(); };
    const SORTES = [['attaques', 'Attaques'], ['sorts', 'Sorts'], ['capacites', 'Capacités'], ['objets', 'Objets']];
    function choisir() {
        M.outils.ouvrir('Sous la main', `<p>Coche ce que tu veux garder à portée de main.</p>${SORTES.map(([k, t]) => `<h3>${t}</h3><div class="cocher">${M.P[k].map(x => { const id = k + '/' + x.nom; return `<label class="case-oui"><input type="checkbox" name="${esc(id)}"${M.P.favoris.includes(id) ? ' checked' : ''}>${esc(x.nom)}</label>`; }).join('')}</div>`).join('')}`, {
            valider: (f) => { const pris = Object.keys(f).filter(id => f[id]); M.P.favoris = [...M.P.favoris.filter(id => pris.includes(id)), ...pris.filter(id => !M.P.favoris.includes(id))]; } });
        document.getElementById('fenetre').classList.add('large');
    }

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.p) return; const k = d.k, cols = M.P.page.cols, i = ou(k), c = cols[i];
        if (d.p === 'favoris') return choisir();
        if (d.p === 'mettre') cols[cols[0].length <= cols[1].length ? 0 : 1].push(k);
        if (d.p === 'oter') enlever(k);
        if (d.p === 'cote') { enlever(k); cols[1 - i].push(k); }
        if (d.p === 'haut' || d.p === 'bas') { const n = c.indexOf(k), v = c.map((x, j) => j).filter(j => M.blocVu(c[j]) && (d.p === 'haut' ? j < n : j > n)), j = d.p === 'haut' ? v.pop() : v[0]; if (j !== undefined) { c.splice(n, 1); c.splice(j, 0, k); } }
        M.dessiner(); document.querySelector(`[data-p="${d.p}"][data-k="${k}"]:not(:disabled)`)?.focus();
    });
})();
