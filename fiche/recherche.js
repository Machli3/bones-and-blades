// Les jets écrits à la main (« 2d6+3 ») et la recherche dans toute la fiche.
(function () {
    const { esc, V } = M;
    M.lancerFormule = (nom, f, attaque) => {
        const morceaux = String(f).toLowerCase().replace(/\s|−/g, x => x === '−' ? '-' : '').match(/[+-]?[^+-]+/g) || []; let total = 0, ecarte = null, faces = 0; const dit = [], d20 = [], des = [], parts = [];
        for (const m of morceaux) {
            const x = m.match(/^([+-]?)(?:(\d*)d(\d+)|(\d+))$/); if (!x || +x[2] > 100 || +x[3] === 0 || +x[3] > 1000) return M.outils.annoncer('Je n’ai pas compris ce jet', null, 'Écris-le comme ceci : 2d6+3.');
            const s = x[1] === '-' ? -1 : 1, l = x[3] ? Array.from({ length: +x[2] || 1 }, () => M.outils.de(+x[3])) : [+x[4]];
            // Avantage ou désavantage : un seul d20 en devient deux, on garde le bon.
            if (+x[3] === 20 && l.length === 1 && s > 0 && ecarte == null && V.mode !== 'normal') { const b = M.outils.de(20), bon = V.mode === 'avantage' ? Math.max(l[0], b) : Math.min(l[0], b); ecarte = l[0] + b - bon; l[0] = bon; }
            const t = l.reduce((a, b) => a + b, 0);
            if (+x[3] === 20) d20.push(...l); total += s * t; if (x[3] && s > 0 && (!faces || faces === +x[3])) { faces = +x[3]; des.push(...l); } else parts.push([x[3] ? `${l.length}d${x[3]}` : 'Bonus', s * t]); dit.push((s < 0 ? '− ' : dit.length ? '+ ' : '') + l.join(' + '));
        }
        if (dit.length) { M.outils.annoncer(nom, total, dit.join(' ') + (ecarte == null ? '' : `, ${V.mode === 'avantage' ? 'avantage' : 'désavantage'} (l’autre dé : ${ecarte})`)); Object.assign(V.dernier, { faces, des, parts, ecarte }); if (d20.length === 1) Object.assign(V.dernier, { naturel: d20[0], attaque }); } else M.outils.annoncer('Écris un jet', null, 'Par exemple 2d6+3.');
    };

    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    // Chaque ligne : nom, où c'est, onglet, et ce qu'il faut ouvrir en arrivant.
    function tout() {
        const P = M.P, L = [];
        [['attaques', 'Attaque', 'combat'], ['sorts', 'Sort', 'sorts'], ['capacites', 'Capacité', 'capacites'], ['objets', 'Dans le sac', 'sac'], ['compagnons', 'Compagnon', 'combat'], ['quetesListe', 'Quête', 'carnet'], ['gens', 'Rencontre ou lieu', 'carnet']]
            .forEach(([k, ou, page]) => P[k].forEach(x => L.push([x.nom, ou, page, k + '/' + x.nom, x.desc || x.note || ''])));
        P.livre.forEach((c, i) => L.push([c.titre, 'Mon livre', 'livre', String(i), c.texte.replace(/<[^>]+>/g, ' ')]));
        P.docs.forEach(x => L.push([x.nom, 'Document reçu', 'carnet', 'docs/' + x.nom, x.desc]));
        Object.entries(M.BLOCS).filter(([k]) => M.blocVu(k)).forEach(([, b]) => L.push([b[0], 'Partie de la fiche', '', b[0], '']));
        return L;
    }
    M.ouvrirRecherche = () => {
        M.outils.ouvrir('Chercher', '<input id="quoi" type="search" placeholder="Un sort, un objet, un nom…" aria-label="Chercher dans la fiche" autocomplete="off"><div id="trouve"></div>', { garder: 'Fermer', fermer: '' });
        const c = document.getElementById('quoi'), liste = tout();
        const voir = () => { const q = plat(c.value).trim(), r = q ? liste.filter(x => plat(x[0]).includes(q)).concat(liste.filter(x => !plat(x[0]).includes(q) && plat(x[4]).includes(q))).slice(0, 12) : [];
            document.getElementById('trouve').innerHTML = r.map(x => `<button type="button" class="trouve" data-aller="${esc(x[2])}" data-ouvre="${esc(x[3])}"><span class="nom">${esc(x[0])}</span><span class="pale">${x[1]}</span></button>`).join('') || `<p class="pale">${q ? 'Rien de ce nom sur la fiche.' : 'Tape les premières lettres.'}</p>`; };
        c.oninput = voir; c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('.trouve')?.click(); } }; voir(); c.focus();
    };
    // Dans quel onglet se trouve un bloc : on les essaie, puis on descend jusqu'à lui.
    const montrer = (titre) => [...document.querySelectorAll('#fiche .bloc > h2')].find(h => h.textContent === titre && h.offsetParent);
    document.addEventListener('click', (e) => {
        const b = e.target.closest('.trouve'); if (!b) return; const { aller, ouvre } = b.dataset; M.outils.fermer();
        if (aller === 'livre') return M.ouvrirLivre(+ouvre);
        V.arranger = false; let cible = null;
        if (aller) { V.onglet = aller; V.cherche = ''; V.tousSorts = true; V.ouverts.add(ouvre); M.dessiner(); const nom = ouvre.slice(ouvre.indexOf('/') + 1); cible = [...document.querySelectorAll('main .nom, main h3')].find(x => x.textContent.trim() === nom); }
        else { M.dessiner(); cible = montrer(ouvre); for (const o of ['combat', 'sorts', 'capacites', 'sac', 'carnet', 'heros', ...(M.P.groupe ? ['groupe'] : []), 'scores', 'perso']) { if (cible) break; V.onglet = o; M.dessiner(); cible = montrer(ouvre); } }
        const bloc = cible?.closest('.rang, .ligne, .compagnon, .bloc') || cible; if (!bloc) return;
        bloc.scrollIntoView({ block: 'center' }); bloc.classList.add('trouvee'); setTimeout(() => bloc.classList.remove('trouvee'), 1800);
    });
})();
