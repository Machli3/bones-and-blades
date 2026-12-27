// Les pièces dessinées : une par métal, avec son emblème. Et le partage de l'argent du butin.
(function () {
    const { esc } = M, bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const METAUX = { Platine: ['#b9cdd6', 'M20 10.5L22.2 17.8L29.5 20L22.2 22.2L20 29.5L17.8 22.2L10.5 20L17.8 17.8Z'], Or: ['#dfa93a', 'M12.8 26L11.6 14.6L16.6 18.6L20 12L23.4 18.6L28.4 14.6L27.2 26Z'], 'Électrum': ['#c5bd6b', 'M22.5 10.5L14.5 21.3H19.4L17.6 29.6L25.8 18.2H20.8Z'], Argent: ['#c3c4c0', 'M23.6 11C16 12 12.6 19 15.4 24.6C17.6 28.8 22.6 30 26.6 27.4C20.6 26.4 18.2 17.4 23.6 11Z'], Cuivre: ['#c0703e', 'M13 27.4C12.6 18 18 12.4 27.4 12.6C27.6 21.6 22 27.6 13 27.4ZM13 27.4L22.6 17.4M17.2 23L16.8 19M20 20.2L23.4 20.6'] };
    const ORDRE = Object.keys(METAUX);
    const une = M.piece = (k) => `<svg class="piece-dessin" viewBox="0 0 40 40" aria-hidden="true" style="--m:${METAUX[k][0]}"><path class="metal" d="M19.4 1.8C29.6 1.2 38 9 38.2 19.4C38.4 30 30.4 38 20.2 38.2C9.8 38.4 1.8 30.6 1.8 20C1.8 9.8 9.2 2.4 19.4 1.8Z"/><path class="cercle" d="M20.4 5.4C28.6 5.2 34.8 11.6 34.6 20C34.4 28.4 28.2 34.6 19.8 34.6C11.4 34.6 5.4 28.2 5.4 19.8C5.6 11.8 12 5.6 20.4 5.4Z"/><path class="embleme" d="${METAUX[k][1]}"/></svg>`;
    /** Une somme, en pièces : plus il y en a, plus la pile est haute. */
    M.pieces = (p, cls = '') => { const l = ORDRE.filter(k => p[k] > 0); return l.length ? `<span class="somme ${cls}">${l.map(k => `<span class="metal-de"><span class="pile">${une(k).repeat(p[k] >= 10 ? 3 : p[k] >= 3 ? 2 : 1)}</span><span class="combien"><b>${p[k]}</b><small>${k.toLowerCase()}</small></span></span>`).join('')}</span>` : ''; };

    /** La part de quelqu'un : part égale, rien, tout, ou le montant qu'on veut. Le reste se partage tout seul entre les autres. */
    M.choisirPart = (q) => {
        const b = M.P.groupe.butin, gens = M.gens(), moi = q === 'moi' && !M.V.mj, autresFixes = Object.fromEntries(Object.entries(b.parts || {}).filter(([x]) => x !== q)), max = {};
        ORDRE.forEach(k => { max[k] = (b.pieces[k] || 0) - Object.values(autresFixes).reduce((s, p) => s + (p[k] || 0), 0); });
        const la = ORDRE.filter(k => max[k] > 0), egale = M.partDe(q, autresFixes); let egales = !b.parts?.[q], part = Object.assign({}, M.partDe(q));
        M.outils.ouvrir(moi ? 'Ma part' : `La part de ${esc(M.nomDe(q))}`, `<div class="choix sens" id="rapides">${[['egale', 'Part égale'], ['rien', 'Rien'], ['tout', 'Tout']].map(([k, t]) => `<button type="button" class="puce" data-r="${k}">${t}</button>`).join('')}</div>
            <div class="mes-pieces">${la.map(k => `<div class="une-somme">${une(k)}<span class="nom">${k}<br><small class="pale">sur ${max[k]}</small></span><button type="button" class="plus-moins" data-r="moins" data-k="${k}" aria-label="Une pièce de moins, ${k}">−</button><input type="number" name="${k}" min="0" max="${max[k]}" inputmode="numeric" aria-label="${k}"><button type="button" class="plus-moins" data-r="plus" data-k="${k}" aria-label="Une pièce de plus, ${k}">+</button></div>`).join('')}</div><div id="reste-part" role="status"></div>`, {
            garder: 'Garder ce montant', valider: () => { b.parts = Object.assign({}, autresFixes, egales ? {} : { [q]: part }); M.butinBouge(); } });
        const form = document.querySelector('#fenetre form');
        const voir = (saisie) => {
            la.forEach(k => { const c = form.elements[k]; if (c !== saisie) c.value = part[k] || 0; }); form.querySelectorAll('#rapides button').forEach(x => x.classList.toggle('on', x.dataset.r === 'egale' && egales));
            const fixes = Object.assign({}, autresFixes, { [q]: part }), libres = gens.filter(x => !fixes[x]), leur = libres.length ? M.partDe(libres[0], fixes) : {}, perdu = {};
            ORDRE.forEach(k => { const n = (b.pieces[k] || 0) - Object.values(fixes).reduce((s, p) => s + (p[k] || 0), 0) - libres.length * (leur[k] || 0); if (n > 0) perdu[k] = n; });
            document.getElementById('reste-part').innerHTML = (libres.length ? `<p>${libres.length > 1 ? `Chacun des ${libres.length} autres` : esc(M.nomDe(libres[0]))} reçoit</p>${M.pieces(leur) || '<p class="pale">rien</p>'}` : '') + (M.direPieces(perdu) ? `<p class="pale">Ça ne tombe pas juste : ${M.direPieces(perdu)} reste sur la table.</p>` : ''); M.rouler(document.getElementById('reste-part'));
        };
        form.addEventListener('click', (e) => { const x = e.target.closest('[data-r]'); if (!x) return; e.stopPropagation(); const { r, k } = x.dataset; egales = r === 'egale';
            if (r === 'egale') part = Object.assign({}, egale); if (r === 'rien') part = {}; if (r === 'tout') part = Object.assign({}, max); if (k) part[k] = Math.max(0, Math.min(max[k], (part[k] || 0) + (r === 'plus' ? 1 : -1))); voir(); });
        form.addEventListener('input', (e) => { const k = e.target.name; if (!la.includes(k)) return; egales = false; part[k] = Math.max(0, Math.min(max[k], Math.floor(+e.target.value) || 0)); if (+e.target.value > max[k]) e.target.value = max[k]; voir(e.target); });
        voir();
    };
})();
