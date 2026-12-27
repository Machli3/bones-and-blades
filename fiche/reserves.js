// Les munitions qui se décomptent, et la bourse avec ce qui entre et ce qui sort.
(function () {
    const { esc, V } = M, VALEUR = { Cuivre: 1, Argent: 10, 'Électrum': 50, Or: 100, Platine: 1000 }, s = (n) => n > 1 ? 's' : '';
    const objet = (nom) => M.P.objets.find(o => o.nom === nom);

    // ---------- Munitions ----------
    M.munitions = (a) => a.mun ? +(objet(a.mun)?.qte || 0) : +a.ammo || 0;
    /** Avant un jet pour toucher : prend une munition. Rend false s'il n'y en a plus, sinon ce qu'il faut dire. */
    M.aDesMunitions = (cle, type) => { const a = type === 'attaque' && String(cle).startsWith('toucher:') && M.P.attaques[+cle.slice(8)]; return !a || (!a.mun && a.ammo === '') || M.munitions(a) > 0; };
    M.tirer = (cle, type) => {
        const a = type === 'attaque' && cle.startsWith('toucher:') && M.P.attaques[+cle.slice(8)]; if (!a || (!a.mun && a.ammo === '')) return '';
        if (!a.mun) { if (!+a.ammo) { M.outils.annoncer('Plus de munitions', null, `${a.nom} : son compteur est à zéro.`); return false; } a.ammo = +a.ammo - 1; return `. Munitions : reste ${a.ammo}`; }
        const o = objet(a.mun); if (!o || +o.qte <= 0) { M.outils.annoncer(`Plus de munitions`, null, `${a.mun} : il n’en reste aucune dans le sac.`); return false; }
        o.qte = +o.qte - 1; M.P.tirees[a.mun] = (M.P.tirees[a.mun] || 0) + 1; return `. ${a.mun} : reste ${o.qte}`;
    };
    // Après le combat, on retrouve la moitié de ce qu'on a tiré.
    M.ramasser = () => Object.entries(M.P.tirees).map(([nom, n]) => `<p class="ramasser"><span class="pale">${esc(nom)} : ${n} tirée${s(n)}.</span> <button type="button" class="bb-lien" data-ramasser="${esc(nom)}">Fin du combat, ramasser la moitié</button></p>`).join('');

    // ---------- Bourse ----------
    const dire = (p) => Object.entries(p).filter(x => x[1]).sort((a, b) => VALEUR[b[0]] - VALEUR[a[0]]).map(([k, n]) => `${Math.abs(n)} ${k.toLowerCase()}`).join(', '); M.direPieces = dire;
    const gagne = (p) => Object.entries(p).reduce((t, [k, n]) => t + n * VALEUR[k], 0);
    const ligne = (m) => `<li><span>${esc(m.quoi)}</span><b class="${gagne(m.pieces) < 0 ? 'sort' : 'entre'}">${gagne(m.pieces) < 0 ? '−' : '+'} ${dire(m.pieces)}</b></li>`;
    M.mouvements = () => { const l = M.P.mouvements; return l.length ? `<h3>Derniers mouvements</h3><ul class="mouvements">${l.slice(0, 3).map(ligne).join('')}</ul>${l.length > 3 ? '<button type="button" class="bb-lien" data-mouvements="1">Tout voir</button>' : ''}` : ''; };
    M.recevoir = (quoi, pieces) => { Object.entries(pieces).forEach(([k, n]) => { M.P.pieces[k] += n; }); M.P.mouvements.unshift({ quoi, pieces }); };
    /** Payer : d'abord avec les pièces demandées ; s'il en manque, on fait l'appoint avec les autres. */
    function payer(quoi, pieces) {
        const P = M.P, prix = gagne(pieces), avant = Object.assign({}, P.pieces);
        if (prix > gagne(P.pieces)) return false;
        if (Object.entries(pieces).every(([k, n]) => P.pieces[k] >= n)) Object.entries(pieces).forEach(([k, n]) => { P.pieces[k] -= n; });
        else {                                       // on paie en commençant par les petites pièces, puis on rend la monnaie
            let reste = prix; const ordre = Object.keys(VALEUR);
            for (const k of ordre) { const n = Math.min(P.pieces[k], Math.floor(reste / VALEUR[k])); P.pieces[k] -= n; reste -= n * VALEUR[k]; }
            if (reste) { const k = ordre.find(x => P.pieces[x] && VALEUR[x] > reste); P.pieces[k]--; let rendu = VALEUR[k] - reste; for (const x of ['Or', 'Argent', 'Cuivre']) { P.pieces[x] += Math.floor(rendu / VALEUR[x]); rendu %= VALEUR[x]; } }
        }
        const change = {}; Object.keys(VALEUR).forEach(k => { if (P.pieces[k] !== avant[k]) change[k] = P.pieces[k] - avant[k]; });
        P.mouvements.unshift({ quoi, pieces: Object.fromEntries(Object.entries(pieces).map(([k, n]) => [k, -n])) }); return change;
    }
    M.ouvrirBourse = () => {
        const { ouvrir, champ, annoncer, avantFen } = M.outils;
        ouvrir('Payer ou recevoir', `<div class="choix sens"><label class="puce"><input type="radio" name="sens" value="paye" checked>Je paie</label><label class="puce"><input type="radio" name="sens" value="recoit">Je reçois</label></div>
            <div class="monnaie">${Object.keys(VALEUR).reverse().map(k => champ([k, `${k}<small class="pale"> ${M.P.pieces[k]}</small>`, 'number', 'min="0" placeholder="0" inputmode="numeric"'], {})).join('')}</div>${champ(['quoi', 'Pour quoi ?', 'text', 'maxlength="60" placeholder="Une nuit à l’auberge"'], {})}<p id="souci" role="alert"></p>`, {
            garder: 'Valider', valider: (f) => {
                const p = {}, dit = (t) => { document.getElementById('souci').textContent = t; return true; }; Object.keys(VALEUR).forEach(k => { const n = Math.floor(+f[k]) || 0; if (n > 0) p[k] = n; });
                if (!Object.keys(p).length) return dit('Écris un montant.');
                const quoi = f.quoi.trim() || (f.sens === 'paye' ? 'Dépense' : 'Gain');
                if (f.sens === 'recoit') { M.recevoir(quoi, p); annoncer(`${dire(p)} reçu`, null, quoi, avantFen()); return; }
                const c = payer(quoi, p); if (!c) return dit('Il n’y a pas assez dans la bourse.');
                annoncer(`${dire(p)} payé`, null, Object.keys(p).some(k => c[k] !== -p[k]) || Object.keys(c).length > Object.keys(p).length ? quoi + '. La fiche a fait la monnaie.' : quoi, avantFen());
            } });
    };
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.ramasser) { const avant = M.outils.copie(), n = Math.floor(M.P.tirees[d.ramasser] / 2), o = objet(d.ramasser); if (o) o.qte = +o.qte + n; delete M.P.tirees[d.ramasser]; M.outils.annoncer(n ? `${n} retrouvée${s(n)}` : 'Rien à retrouver', null, d.ramasser, avant); M.dessiner(); }
        if (d.mouvements) M.outils.ouvrir('Ma bourse, tous les mouvements', `<ul class="mouvements">${M.P.mouvements.map(ligne).join('')}</ul>`, { garder: 'Fermer', fermer: '' });
    });
})();
