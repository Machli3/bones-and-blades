// Lancer un sort : au niveau qu'on veut, avec ce qu'il gagne ; et en ajouter un depuis « Mon contenu ». Les niveaux se lisent dans ../sorts-niveaux.js.
(function () {
    const { esc, signe, V } = M, F = window.FICHE, N = window.SortsNiveaux, bouton = (attr, t, cls = 'bb-btn') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    V.lances = {};                                  // le dernier niveau de chaque sort lancé : ses dés suivent
    const lus = new Map();
    /** Le sort coupé en deux : ce qu'il fait, et ce qu'il gagne à plus haut niveau. */
    function lire(s) {
        const cle = [s.niveau, s.desc, s.plus].join('\u0000'); if (lus.has(cle)) return lus.get(cle);
        const { reste, plus } = N.extraire(s.desc || ''), r = { desc: reste, paliers: N.lire(s.plus || plus, +s.niveau) }; lus.set(cle, r); return r;
    }
    M.descSort = (s) => lire(s).desc;
    const auNiveau = (s, rang) => N.lancer({ niveau: s.niveau, degats: s.degats, paliers: lire(s).paliers }, rang);
    /** Le niveau auquel compter ses dés : celui du personnage pour un sort mineur, sinon celui du dernier lancer. */
    const rangDe = (s) => +s.niveau ? Math.max(+s.niveau, V.lances[s.nom] || 0) : M.P.niveau;
    M.desSort = (s) => { const r = rangDe(s); return { degats: auNiveau(s, r).degats, mot: +s.niveau && r > +s.niveau ? `, niveau ${r}` : '' }; };
    M.paliersSort = (s) => { const l = lire(s).paliers; return l.length ? `<div class="paliers"><h4>À plus haut niveau</h4><ul>${l.map(x => `<li><b>${esc(N.nommer(x.quand))}</b> ${M.relier(x.effet, s.nom)}</li>`).join('')}</ul></div>` : ''; };

    // ---------- Lancer ----------
    function partir(s, rang, avant, rituel) {
        M.outils.fermer();
        const P = M.P, n = +s.niveau, r = n ? rang : P.niveau, { degats, plus } = auNiveau(s, r); if (n && !rituel) P.emp[rang - 1][1]++;
        V.lances[s.nom] = r; if (s.conc) P.conc = s.nom; M.effetSort(s, n ? rang : 0);
        M.outils.annoncer(s.nom + ' lancé', null, [rituel ? 'En rituel : aucun emplacement dépensé.' : n ? `Un emplacement de niveau ${rang} dépensé.` : '', n && !rituel ? plus.map(t => t.replace(/\.$/, '')).join('. ') + (plus.length ? '.' : '') : ''].filter(Boolean).join(' '), avant);
        V.dernier.gestes = [s.genre === 'attack' && [`data-jet="${esc(s.nom)}, toucher" data-cle="sortatt" data-type="attaque"`, 'Toucher ' + signe(M.val('sortatt').total)], /\d/.test(degats) && [`data-formule="${esc(degats)}" data-nom="${esc(s.nom)}"`, `${s.type ? 'Dégâts' : 'Effet'} ${esc(degats)}`]].filter(Boolean);
    }
    M.lancerSort = (nom) => {
        const P = M.P, s = P.sorts.find(x => x.nom === nom), n = +s.niveau, avant = M.outils.copie();
        if (!n) { partir(s, 0, avant); return M.dessiner(); }
        const rangs = P.emp.map(([max, pris], i) => ({ r: i + 1, max, reste: max - pris })).filter(x => x.r >= n && x.max), libres = rangs.filter(x => x.reste > 0);
        if (!libres.length && !s.rituel) { M.outils.fermer(); M.outils.annoncer(s.nom, null, 'Plus aucun emplacement assez haut.'); return M.dessiner(); }
        if (rangs.length === 1 && !s.rituel) { partir(s, libres[0].r, avant); return M.dessiner(); }          // rien à choisir
        const ligne = (valeur, titre, reste, detail, libre, coche) => `<label class="rang-sort${libre ? '' : ' vide'}"><input type="radio" name="rang" value="${valeur}"${coche ? ' checked' : ''}${libre ? '' : ' disabled'}><span><b>${titre}</b><small>${reste}</small>${detail}</span></label>`;
        M.outils.ouvrir('Lancer ' + esc(s.nom), `<p class="pale">Quel emplacement dépenses-tu ? C’est un sort de niveau ${n}.</p><div class="rangs-sort">${rangs.map(x => { const { degats, plus } = auNiveau(s, x.r);
            return ligne(x.r, 'Niveau ' + x.r, x.reste > 0 ? `Il en reste ${x.reste} sur ${x.max}` : 'Il n’en reste plus', `${/\d/.test(degats) ? `<em>${s.type ? 'Dégâts' : 'Effet'} ${esc(degats)} ${esc(s.type)}</em>` : ''}${plus.map(t => `<span class="gagne">${esc(t)}</span>`).join('')}`, x.reste > 0, x === libres[0]); }).join('')}${s.rituel ? ligne('rituel', 'En rituel', 'Aucun emplacement, 10 minutes de plus', '', true, !libres.length) : ''}</div>`,
            { garder: 'Lancer', valider: (f) => { const r = f.rang === 'rituel'; partir(M.P.sorts.find(x => x.nom === nom), r ? n : +f.rang, M.outils.avantFen(), r); } });
    };

    // ---------- Ajouter un sort ----------
    M.choisirSort = () => {
        const ed = M.edition === '5.5e' ? '2024' : '2014', prises = new Set(M.P.sorts.map(s => s.nom)), autre = (s) => !!s.edition && s.edition !== ed; let miens = [];
        try { miens = (JSON.parse(localStorage.getItem('dnd-homebrew')) || {}).spells || []; } catch { /* rien d'écrit */ }
        miens = miens.filter(s => s?.name && !prises.has(s.name)).sort((a, b) => autre(a) - autre(b) || a.level - b.level || a.name.localeCompare(b.name, 'fr'));
        if (!miens.length) return M.outils.ouvrirFiche('sorts', -1);
        M.outils.ouvrir('Ajouter un sort', `<h3>Un sort de « Mon contenu »</h3>${miens.length > 8 ? '<input type="search" id="quel-sort" placeholder="Son nom" aria-label="Chercher un sort" autocomplete="off">' : ''}
            <div class="armes-sac">${miens.map((s, i) => `<button type="button" class="arme-sac" data-sort="${i}"><span><b>${esc(s.name)}</b><small>${[+s.level ? 'Niveau ' + s.level : 'Sort mineur', s.school, autre(s) && `écrit pour la ${s.edition === '2024' ? '5.5e' : '5e'}`].filter(Boolean).map(esc).join(', ')}</small></span></button>`).join('')}</div>
            <h3>Ou un autre</h3><div class="choix">${bouton('data-sort="main"', 'Écrire le sort moi-même')}</div>`, { garder: 'Fermer', fermer: '' });
        const corps = document.querySelector('#fenetre .corps-fen'), plat = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        corps.oninput = (e) => { if (e.target.id === 'quel-sort') corps.querySelectorAll('.arme-sac').forEach((b, i) => { b.hidden = !plat(miens[i].name).includes(plat(e.target.value.trim())); }); };
        corps.onclick = (e) => {
            const d = e.target.closest('button')?.dataset; if (!d?.sort) return; e.stopPropagation(); if (d.sort === 'main') return M.outils.ouvrirFiche('sorts', -1);
            const avant = M.outils.avantFen(), x = F.enLigne('sorts', N.versFiche(miens[+d.sort])); M.P.sorts.push(x); V.ouverts.add('sorts/' + x.nom); M.outils.fermer(); M.outils.annoncer(`${x.nom} est dans ton grimoire`, null, '', avant); M.dessiner();
        };
    };
})();
