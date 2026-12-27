// Les rencontres prêtes : le MJ compose un combat à l'avance (monstres, butin, notes), voit s'il est dur pour son groupe, puis le lance en un clic.
// Elles sont gardées avec la table (« rencontres ») et ne partent jamais chez les joueurs.
(function () {
    const { esc, V } = M, G = () => M.P.groupe, PIECES = ['Platine', 'Or', 'Électrum', 'Argent', 'Cuivre'], MAX = 20;
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const toutes = () => (G().rencontres = G().rencontres || []), trouver = (id) => toutes().find(r => r.id === id), pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

    // ---------- La difficulté ----------
    // Expérience d'un monstre selon sa puissance, pour ceux qui ne la donnent pas (tes créations).
    const XP = { 0: 10, .125: 25, .25: 50, .5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
    // Pour un personnage de niveau 1, 2, 3… : l'expérience à partir de laquelle un combat devient facile, moyen, difficile, mortel.
    const SEUILS = {
        '5e': [[25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400], [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400], [350, 750, 1100, 1700], [450, 900, 1400, 2100], [550, 1100, 1600, 2400], [600, 1200, 1900, 2800],
            [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500], [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700], [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200], [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500], [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]],
        // En 5.5e, ce sont des plafonds : faible, modérée, élevée.
        '5.5e': [[50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100],
            [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]]
    };
    /** En 5e, plus les monstres sont nombreux, plus le combat est dur. Un petit groupe le sent plus, un grand moins. */
    function multiplier(monstres, joueurs) {
        const L = [.5, 1, 1.5, 2, 2.5, 3, 4, 5], rang = monstres <= 1 ? 1 : monstres === 2 ? 2 : monstres <= 6 ? 3 : monstres <= 10 ? 4 : monstres <= 14 ? 5 : 6;
        return L[rang + (joueurs < 3 ? 1 : joueurs >= 6 ? -1 : 0)];
    }
    /** niveaux : ceux des joueurs. Rend le palier atteint, et l'expérience gagnée. */
    M.difficulte = (monstres, niveaux, edition) => {
        const n = monstres.reduce((s, m) => s + m.n, 0), xp = monstres.reduce((s, m) => s + m.n * m.xp, 0); if (!n || !niveaux.length) return { xp, n, rang: -1, nom: '' };
        const ancien = edition !== '5.5e', T = SEUILS[ancien ? '5e' : '5.5e'], somme = T[0].map((_, i) => niveaux.reduce((s, v) => s + T[Math.max(1, Math.min(20, v)) - 1][i], 0));
        if (ancien) { const poids = xp * multiplier(n, niveaux.length), rang = somme.filter(s => poids >= s).length - 1; return { xp, n, rang, nom: ['Sans danger', 'Facile', 'Moyenne', 'Difficile', 'Mortelle'][rang + 1], paliers: ['Facile', 'Moyenne', 'Difficile', 'Mortelle'] }; }
        const rang = somme.filter(s => xp > s).length; return { xp, n, rang, nom: ['Faible', 'Modérée', 'Élevée', 'Extrême'][rang], paliers: ['Faible', 'Modérée', 'Élevée', 'Extrême'] };
    };
    /** Le niveau d'un joueur : sur sa fiche, sinon les chiffres écrits après sa classe (« Mage 3, Guerrier 2 » : 5). */
    const niveauDe = (a) => a.fiche?.niveau || Math.min(20, (String(a.qui || '').match(/\d+/g) || []).reduce((s, x) => s + +x, 0)) || 1;
    const groupeDe = (r) => r.pour ? Array(r.pour.n).fill(r.pour.niv) : G().allies.map(niveauDe);
    const direNiveaux = (l) => { const a = Math.min(...l), b = Math.max(...l); return `${pluriel(l.length, 'joueur')} de niveau ${a === b ? a : `${a} à ${b}`}`; };
    const nombre = (n) => n.toLocaleString('fr-FR');
    function jauge(r) {
        const l = groupeDe(r), d = M.difficulte(r.monstres, l, M.edition); if (!d.n) return '<p class="pale">Ajoute un monstre pour voir la difficulté.</p>'; if (!l.length) return '<p class="pale">Ta table est vide : choisis « Un autre groupe » pour voir la difficulté.</p>';
        return `<p class="dit-difficulte"><b>${d.nom}</b> pour ${direNiveaux(l)}</p><ol class="jauge" aria-hidden="true">${d.paliers.map((p, i) => `<li class="n${i}${i <= d.rang ? ' plein' : ''}${i === d.rang ? ' ici' : ''}">${p}</li>`).join('')}</ol><p class="pale">${nombre(d.xp)} points d’expérience, soit ${nombre(Math.floor(d.xp / l.length))} chacun. C’est une estimation : l’état du groupe et le terrain comptent aussi.</p>`;
    }

    // ---------- La liste ----------
    const direMonstres = (r) => r.monstres.map(m => `${m.n > 1 ? m.n + ' × ' : ''}${esc(m.nom)}`).join(', '), aButin = (r) => r.butin.objets.length > 0 || PIECES.some(k => r.butin.pieces[k] > 0);
    const direButin = (r) => [r.butin.objets.map(o => `${o.qte > 1 ? o.qte + ' × ' : ''}${esc(o.nom)}`).join(', '), M.direPieces(r.butin.pieces)].filter(Boolean).join(', ');
    function carte(r) {
        const l = groupeDe(r), d = M.difficulte(r.monstres, l, M.edition);
        return `<article class="rencontre"><div class="tete"><h3>${esc(r.nom)}</h3>${d.nom ? `<span class="marque">${d.nom}</span>` : ''}</div><p>${direMonstres(r) || '<span class="pale">Pas encore de monstre</span>'}</p>${aButin(r) ? `<p class="pale">Butin : ${direButin(r)}</p>` : ''}
            <div class="choix sens">${d.n ? bouton(`data-r="lancer" data-id="${r.id}" aria-label="Lancer ${esc(r.nom)}"`, 'Lancer', 'bb-btn') : ''}${bouton(`data-r="ouvrir" data-id="${r.id}" aria-label="Modifier ${esc(r.nom)}"`, 'Modifier')}${bouton(`data-r="copier" data-id="${r.id}" aria-label="Copier ${esc(r.nom)}"`, 'Copier')}</div></article>`;
    }
    /** Une rencontre a été lancée, et son butin attend encore. */
    const attendu = () => toutes().filter(r => r.aPoser && aButin(r)).map(r => `<section class="bloc butin-attendu"><h2>Butin de « ${esc(r.nom)} »</h2><p>${direButin(r)}</p>${bouton(`data-r="poser" data-id="${r.id}"`, 'Le mettre au butin commun', 'bb-btn')}${bouton(`data-r="garder" data-id="${r.id}"`, 'Pas cette fois')}</section>`).join('');
    M.blocRencontres = () => {
        const r = V.rencontre && trouver(V.rencontre); if (r) return editeur(r); const L = toutes();
        return `${attendu()}<section class="bloc" id="rencontres"><h2>Rencontres prêtes</h2><div class="choix sens">${bouton('data-r="creer"', 'Préparer une rencontre', 'bb-btn')}</div>${L.length ? `<div class="les-rencontres">${L.map(carte).join('')}</div>` : '<p class="pale">Compose un combat à l’avance, avec ses monstres et son butin. Le jour venu, tu le lances en un clic.</p>'}</section>`;
    };

    // ---------- Composer ----------
    const compteur = (genre, i, n, nom) => `<span class="compteur">${bouton(`data-r="moins" data-genre="${genre}" data-i="${i}" aria-label="${n > 1 ? 'Un de moins' : 'Enlever'} : ${esc(nom)}"`, n > 1 ? '−' : '×', 'plus-moins')}<b>${n}</b>${bouton(`data-r="plus" data-genre="${genre}" data-i="${i}" aria-label="Un de plus : ${esc(nom)}"`, '+', 'plus-moins')}</span>`;
    function editeur(r) {
        const p = r.pour, banque = M.P.banque.some(x => x.genre === 'objet');
        return `<section class="bloc editeur-rencontre" id="rencontres"><h2>Ma rencontre</h2><label class="champ">Son nom<input data-r-champ="nom" value="${esc(r.nom)}" maxlength="60"></label>
            <h3>Les monstres</h3>${r.monstres.map((m, i) => `<div class="ligne range"><span><span class="nom">${esc(m.nom)}</span><br><span class="pale">${[m.fpd && `puissance ${esc(m.fpd)}`, m.ca && `CA ${m.ca}`, `${m.pv} PV`].filter(Boolean).join(', ')}</span></span>${compteur('monstres', i, m.n, m.nom)}</div>`).join('')}<div class="choix sens">${bouton('data-r="monstre"', 'Ajouter un monstre', 'bb-btn')}</div>
            <h3>La difficulté</h3><div class="choix sens">${bouton(`data-r="pour" data-qui="table" aria-pressed="${!p}"`, 'Ma table', `puce${p ? '' : ' on'}`)}${bouton(`data-r="pour" data-qui="autre" aria-pressed="${!!p}"`, 'Un autre groupe', `puce${p ? ' on' : ''}`)}</div>${p ? `<div class="grille autre-groupe"><label class="champ">Combien de joueurs<input type="number" data-r-champ="n" min="1" max="12" value="${p.n}"></label><label class="champ">Leur niveau<input type="number" data-r-champ="niv" min="1" max="20" value="${p.niv}"></label></div>` : ''}<div id="jauge-rencontre" role="status">${jauge(r)}</div>
            <h3>Le butin</h3>${r.butin.objets.map((o, i) => `<div class="ligne range"><span class="nom">${esc(o.nom)}</span>${compteur('objets', i, o.qte, o.nom)}</div>`).join('')}<div class="choix sens">${bouton('data-r="objet"', 'Prendre dans le jeu', 'bb-btn')}${banque ? bouton('data-r="banque"', 'Prendre dans ma banque', 'bb-btn') : ''}</div>
            <div class="monnaie">${PIECES.map(k => `<label class="champ">${k}<input type="number" min="0" max="999999" inputmode="numeric" placeholder="0" data-r-piece="${k}" value="${r.butin.pieces[k] || ''}"></label>`).join('')}</div>
            <h3>Mes notes</h3><textarea data-r-champ="note" rows="3" aria-label="Notes sur cette rencontre" placeholder="Le terrain, ce que veulent les monstres…">${esc(r.note || '')}</textarea><p class="pale">Tes joueurs ne voient rien de cette page. Quand tu lances, ils voient seulement le nom des monstres.</p>
            <div class="choix fin-rencontre">${bouton('data-r="fini"', 'J’ai fini', 'bb-btn bb-btn-plein')}${r.monstres.length ? bouton(`data-r="lancer" data-id="${r.id}"`, 'Lancer maintenant', 'bb-btn') : ''}${bouton('data-r="supprimer"', 'Supprimer', 'bb-lien danger')}</div></section>`;
    }
    const montrer = () => { M.dessiner(); document.getElementById('rencontres')?.scrollIntoView({ block: 'start' }); };
    function ajouterMonstre(r, b, n) {
        const deja = r.monstres.find(m => m.nom === b.nom); if (deja) { deja.n = Math.min(MAX, deja.n + n); return; }
        r.monstres.push({ nom: b.nom, n, fpd: b.fpd, xp: +b.src.xp || XP[+b.src.cr] || XP[puissance(b.fpd)] || 0, pv: b.pv, ca: b.ca, init: b.init, attaques: b.attaques });
    }
    const puissance = (t) => { const [a, b] = String(t).split('/').map(Number); return b ? a / b : a; };
    const objet = (o, qte) => ({ nom: o.nom, desc: o.desc || '', image: o.image, photo: o.photo || '', couleur: o.couleur, qte });
    const ajouterObjet = (r, o, qte) => { const d = r.butin.objets.find(x => x.nom === o.nom); if (d) return d.qte += qte; r.butin.objets.push(objet(o, qte)); return qte; };
    function depuisBanque(r) {
        const L = M.P.banque.filter(x => x.genre === 'objet');
        M.outils.ouvrir('Prendre dans ma banque', `${L.map((x, i) => `<label class="case-oui"><input type="checkbox" name="b${i}">${esc(x.nom)}${x.qte > 1 ? ` × ${x.qte}` : ''}</label>`).join('')}<p class="pale">C’est une copie : l’objet reste dans ta banque. Ton secret n’est pas copié.</p>`, { garder: 'Ajouter', valider: (f) => L.forEach((x, i) => { if (f['b' + i]) ajouterObjet(r, x, x.qte); }) });
    }

    // ---------- Lancer ----------
    function lancer(r) {
        const g = G(), avant = M.outils.copie(), enCours = g.ordre.length > 0, n = r.monstres.reduce((s, m) => s + m.n, 0);
        r.monstres.forEach(m => M.entrerAuCombat(m.nom, m.n, { mod: m.init, pv: m.pv, ca: m.ca, camp: 'ennemi', attaques: m.attaques, fiche: m.nom })); r.aPoser = aButin(r); V.rencontre = '';
        const manque = M.gens().some(q => !g.ordre.some(o => o.nom === q && !o.max));
        M.outils.annoncer(`« ${r.nom} » ${enCours ? 'arrive en renfort' : 'commence'}`, null, `${pluriel(n, 'monstre')}, initiative lancée.${manque ? ' Ajoute maintenant tes joueurs.' : ''}`, avant); M.dessiner(); scrollTo(0, 0);
    }
    function poser(r) {
        const avant = M.outils.copie(), b = G().butin; r.butin.objets.forEach(o => M.mettreAuButin(objet(o), o.qte)); PIECES.forEach(k => { if (r.butin.pieces[k] > 0) b.pieces[k] = (b.pieces[k] || 0) + r.butin.pieces[k]; }); M.butinBouge(); r.aPoser = false;
        M.outils.annoncer('Le butin est sur la table', null, 'Tes joueurs peuvent se le partager.', avant); M.dessiner();
    }

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.r || !G()) return; const r = trouver(d.id || V.rencontre), avant = M.outils.copie();
        if (d.r === 'creer') { const neuve = { id: M.neufId(), nom: M.nomLibre('Nouvelle rencontre', toutes()), monstres: [], butin: { pieces: {}, objets: [] }, note: '', pour: G().allies.length ? null : { n: 4, niv: 1 } }; toutes().unshift(neuve); V.rencontre = neuve.id; montrer(); const c = document.querySelector('[data-r-champ="nom"]'); if (innerWidth > 960) { c.focus(); c.select(); } return; }
        if (!r) return;
        if (d.r === 'ouvrir') { V.rencontre = r.id; return montrer(); }
        if (d.r === 'fini') { V.rencontre = ''; return montrer(); }
        if (d.r === 'copier') { const c = JSON.parse(JSON.stringify(r)); c.id = M.neufId(); c.nom = M.nomLibre(r.nom, toutes()); c.aPoser = false; toutes().splice(toutes().indexOf(r) + 1, 0, c); M.outils.annoncer(`${c.nom} est prête`, null, '', avant); return M.dessiner(); }
        if (d.r === 'supprimer') { toutes().splice(toutes().indexOf(r), 1); V.rencontre = ''; M.outils.annoncer(`${r.nom} supprimée`, null, '', avant); return montrer(); }
        if (d.r === 'monstre') return M.choisirMonstre((b, n) => ajouterMonstre(trouver(r.id), b, n));
        if (d.r === 'objet') return M.piocher({ dans: 'Dans le butin', a: (nom) => r.butin.objets.some(o => o.nom === nom), mettre: (o) => ajouterObjet(r, o, 1) });
        if (d.r === 'banque') return depuisBanque(r);
        if (d.r === 'lancer') return lancer(r); if (d.r === 'poser') return poser(r);
        if (d.r === 'garder') { r.aPoser = false; return M.dessiner(); }
        if (d.r === 'pour') { if (d.qui === 'table') r.pour = null; else if (!r.pour) { const l = groupeDe(r); r.pour = { n: l.length || 4, niv: l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 1 }; } return M.dessiner(); }
        if (d.r === 'plus' || d.r === 'moins') { const L = d.genre === 'monstres' ? r.monstres : r.butin.objets, x = L[+d.i], k = d.genre === 'monstres' ? 'n' : 'qte'; if (!x) return; x[k] = Math.min(d.genre === 'monstres' ? MAX : 9999, x[k] + (d.r === 'plus' ? 1 : -1)); if (x[k] < 1) L.splice(+d.i, 1); return M.dessiner(); }
    });
    // On écrit sans rien redessiner, pour ne pas perdre le curseur. Seule la difficulté se met à jour.
    document.addEventListener('input', (e) => {
        const d = e.target.dataset; if (!d || !(d.rChamp || d.rPiece) || !G()) return; const r = trouver(V.rencontre), v = e.target.value; if (!r) return;
        if (d.rPiece) { const n = Math.max(0, Math.min(999999, Math.floor(+v) || 0)); if (n) r.butin.pieces[d.rPiece] = n; else delete r.butin.pieces[d.rPiece]; }
        else if (d.rChamp === 'nom') r.nom = v.trim() || 'Sans nom'; else if (d.rChamp === 'note') r.note = v;
        else { r.pour[d.rChamp] = Math.max(1, Math.min(d.rChamp === 'n' ? 12 : 20, Math.floor(+v) || 1)); document.getElementById('jauge-rencontre').innerHTML = jauge(r); }
    });
})();
