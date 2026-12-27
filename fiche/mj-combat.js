// Le combat côté MJ : l'ordre de jeu, les monstres avec leurs points de vie, leurs attaques et leurs états. Les joueurs ne voient que l'ordre.
(function () {
    const { esc, V, signe } = M, G = () => M.P.groupe;
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;

    function ligne(o, i) {
        const g = G(), joue = i === g.tour, a = g.allies.find(x => x.nom === o.nom), nom = o.nom, mort = o.max && o.pv <= 0;
        const gere = o.max && V.gere === nom, resume = o.max ? (mort ? 'Hors combat' : [`${o.pv} / ${o.max} PV`, o.ca && `CA ${o.ca}`].filter(Boolean).join(', ')) : '';
        const ennemi = o.max ? `<div class="vie-ligne">${bouton(`data-m="un" data-n="-1" data-i="${i}" aria-label="Un point de vie de moins pour ${esc(nom)}"`, '−', 'plus-moins')}<div class="barre${o.pv <= o.max / 4 ? ' bas' : ''}"><i style="width:${largeur(o.pv, o.max)}"></i><input type="range" min="0" max="${o.max}" value="${o.pv}" data-vie="${i}" aria-label="Points de vie de ${esc(nom)}"></div>${bouton(`data-m="un" data-n="1" data-i="${i}" aria-label="Un point de vie de plus pour ${esc(nom)}"`, '+', 'plus-moins')}</div>
            ${gere ? `<div class="gerer-monstre">
            <div class="actions-monstre"><div class="coups"><input type="number" min="0" inputmode="numeric" placeholder="0" aria-label="Combien, pour ${esc(nom)}" data-coup="${i}">${bouton(`data-m="degats" data-i="${i}"`, 'Dégâts', 'puce moins')}${bouton(`data-m="soin" data-i="${i}"`, 'Soin', 'puce plus')}${bouton(`data-m="etats" data-i="${i}"`, 'États')}${o.fiche ? bouton(`data-m="bete" data-q="${esc(o.fiche)}"`, 'Lire sa fiche') : ''}</div>
            ${(o.attaques || []).length && !mort ? `<div class="attaques-monstre">${o.attaques.map(x => `<span><b>${esc(x.nom)}</b>${bouton(`data-attaque data-formule="1d20${signe(x.toucher)}" data-nom="${esc(nom)}, ${esc(x.nom.toLowerCase())}"`, `Toucher ${signe(x.toucher)}`, 'puce')}${x.de ? bouton(`data-formule="${x.de}" data-nom="${esc(nom)}, dégâts"`, `Dégâts ${x.de}`, 'puce') : ''}</span>`).join('')}</div>` : ''}</div></div>` : ''}
            ${(o.etats || []).length ? M.etatsAllie({ etats: o.etats, partage: { etats: true } }) : ''}` : a ? M.vieAllie(a) : '';
        return `<li class="${joue ? 'actif' : ''}${o.camp ? ' ennemi' : ''}${mort ? ' mort-monstre' : ''}"${joue ? ' aria-current="true"' : ''}><b class="init">${o.val}</b><div class="corps-combat"><div class="tete"><span class="nom">${esc(nom)}</span>${joue ? '<span class="marque">joue</span>' : ''}${o.max ? `<span class="resume-monstre pale">${resume}</span>${bouton(`data-m="gerer" data-i="${i}" aria-expanded="${!!gere}"`, gere ? 'Fermer' : 'Attaques et états')}` : ''}${bouton(`data-m="sortir" data-i="${i}" aria-label="Enlever ${esc(nom)} du combat"`, '×', 'oter')}</div>${ennemi}</div></li>`;
    }
    M.combatMJ = () => {
        const g = G(), manque = M.gens().filter(q => !g.ordre.some(o => o.nom === q && !o.max));
        return `<section class="bloc combat-mj"><h2>Combat</h2><div class="choix sens">${bouton('data-m="pj"', 'Ajouter mes joueurs', 'bb-btn')}${bouton('data-m="monstre"', 'Ajouter un monstre', 'bb-btn')}${bouton('data-m="autre"', 'Quelqu’un d’autre')}</div>${g.ordre.length ? `<ol class="ordre-mj">${g.ordre.map(ligne).join('')}</ol>` : '<p class="pale">Pas de combat en cours. Ajoute tes joueurs et tes monstres pour commencer.</p>'}
            ${g.ordre.length && manque.length ? `<p class="pale">Pas encore d’initiative : ${esc(manque.map(M.nomDe).join(', '))}.</p>` : ''}<div class="choix">${g.ordre.length ? bouton('data-m="fini"', 'Finir le combat') : ''}</div><p class="pale">Les joueurs voient l’ordre et les noms, jamais les points de vie des monstres. Fais glisser la barre d’un monstre pour changer ses points de vie.</p></section>${M.blocRencontres()}`;
    };

    /** Plusieurs exemplaires partagent la même initiative, et portent un numéro. */
    const auCombat = M.entrerAuCombat = (nom, n, x) => {
        const g = G(), val = x.val ?? M.outils.de(20) + (x.mod || 0), deja = Math.max(0, ...g.ordre.map(o => o.nom === nom ? 1 : o.nom.replace(/ \d+$/, '') === nom ? +/\d+$/.exec(o.nom)[0] : 0));
        for (let k = 1; k <= n; k++) M.inscrire({ nom: n > 1 || deja ? `${nom} ${deja + k}` : nom, val, camp: x.camp, max: x.pv, pv: x.pv, ca: x.ca, etats: [], attaques: x.attaques, fiche: x.fiche });
        return val;
    };
    function entrer(nom, n, x) {
        const avant = M.outils.avantFen(), val = auCombat(nom, n, x);
        M.outils.annoncer(`${nom}${n > 1 ? ' × ' + n : ''} entre${n > 1 ? 'nt' : ''} dans le combat`, null, `Initiative ${val}.`, avant);
    }
    const monstre = () => M.choisirMonstre((b, n) => entrer(b.nom, n, { mod: b.init, pv: b.pv, ca: b.ca, camp: 'ennemi', attaques: b.attaques, fiche: b.nom }));
    /** Mes joueurs : on coche qui se bat, et on écrit l'initiative lancée à la table. Vide : l'écran la lance. */
    function joueurs() {
        const g = G(), la = M.gens().filter(q => !g.ordre.some(o => o.nom === q && !o.max)), bonus = (q) => +g.allies.find(a => a.nom === q).fiche?.init || 0;
        if (!g.joueurs.length) { M.outils.annoncer('Personne à la table', null, 'Ajoute d’abord tes joueurs, dans « La table ».'); return M.dessiner(); }
        if (!la.length) { M.outils.annoncer('Tous tes joueurs sont déjà là', null, ''); return M.dessiner(); }
        M.outils.ouvrir('Ajouter mes joueurs', `<p>Écris l’initiative que chacun annonce. Si tu laisses vide, l’écran lance pour lui.</p>${la.map((q, i) => `<div class="un-pj"><label class="case-oui"><input type="checkbox" name="q${i}" checked>${esc(M.nomDe(q))}</label><input type="number" name="v${i}" placeholder="Initiative" aria-label="Initiative de ${esc(M.nomDe(q))}"></div>`).join('')}`, { garder: 'Ajouter', valider: (f) => {
            const mis = la.filter((q, i) => f['q' + i]); la.forEach((q, i) => { if (f['q' + i]) M.inscrire({ nom: q, val: f['v' + i] === '' ? M.outils.de(20) + bonus(q) : +f['v' + i] }); });
            if (mis.length) M.outils.annoncer('Dans le combat', null, mis.map(M.nomDe).join(', '), M.outils.avantFen());
        } });
    }
    const autre = () => M.outils.ouvrir('Ajouter quelqu’un', `${M.outils.champ(['nom', 'Son nom', 'text', 'required maxlength="60"'], {})}<div class="grille">${M.outils.champ(['val', 'Initiative', 'number', 'placeholder="Vide : l’écran lance"'], {})}${M.outils.champ(['pv', 'Points de vie', 'number', 'min="1"'], {})}${M.outils.champ(['ca', 'CA', 'number', 'min="1"'], {})}</div><label class="case-oui"><input type="checkbox" name="ennemi" checked>C’est un ennemi</label>`, {
        garder: 'Ajouter', valider: (f) => { entrer(f.nom.trim(), 1, { val: f.val === '' ? undefined : +f.val, pv: +f.pv || 0, ca: +f.ca || 0, camp: f.ennemi ? 'ennemi' : '' }); } });
    const etats = (i) => { const o = G().ordre[i]; M.outils.ouvrir(`États : ${esc(o.nom)}`, `<div class="planche-monstre">${M.ETATS.map(e => `<label class="case-oui"><input type="checkbox" name="e-${esc(e.nom)}"${(o.etats || []).includes(e.nom) ? ' checked' : ''}>${esc(e.nom)}</label>`).join('')}</div>`, { valider: (f) => { G().ordre[i].etats = M.ETATS.map(e => e.nom).filter(n => f['e-' + n]); } }); };

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.m) return; const g = G(), i = +d.i, o = g?.ordre[i], avant = M.outils.copie();
        if (d.m === 'monstre') return monstre(); if (d.m === 'pj') return joueurs(); if (d.m === 'autre') return autre(); if (d.m === 'etats') return etats(i); if (d.m === 'bete') return M.lireMonstre(d.q);
        if (d.m === 'gerer') { V.gere = V.gere === o.nom ? '' : o.nom; return M.dessiner(); }
        if (d.m === 'degats' || d.m === 'soin') {
            const c = document.querySelector(`[data-coup="${i}"]`), n = Math.abs(parseInt(c.value, 10) || 0); if (!n) return c.focus();
            const mal = d.m === 'degats'; o.pv = Math.max(0, Math.min(o.max, o.pv + (mal ? -n : n))); M.outils.annoncer(mal ? `${o.nom} : ${n} dégâts` : `${o.nom} : soin de ${n}`, null, o.pv ? `Il lui reste ${o.pv} points de vie.` : 'Hors combat.', avant);
        }
        else if (d.m === 'un') o.pv = Math.max(0, Math.min(o.max, o.pv + +d.n));
        else if (d.m === 'sortir') { g.ordre.splice(i, 1); if (i < g.tour) g.tour--; if (g.tour >= g.ordre.length) g.tour = 0; M.outils.annoncer(`${o.nom} quitte le combat`, null, '', avant); }
        else if (d.m === 'fini') { g.ordre = []; g.tour = 0; g.round = 1; g.lance = false; M.outils.annoncer('Combat terminé', null, '', avant); }
        else return;
        M.dessiner();
    });
    // La barre se tire au doigt ou à la souris. On ne redessine qu'en la lâchant.
    let avantVie = null;
    // La barre de vie suit la souris ou le doigt en continu ; le chiffre, lui, reste entier. Au clavier, elle avance point par point.
    const largeur = (pv, max) => `calc(.375rem + (100% - .75rem) * ${(pv / max).toFixed(4)})`;
    const glisse = (e) => e.target.dataset?.vie !== undefined && { o: G().ordre[+e.target.dataset.vie], b: e.target.closest('.barre') };
    document.addEventListener('pointerdown', (e) => { if (glisse(e)) e.target.step = 'any'; }, true);
    document.addEventListener('input', (e) => {
        const x = glisse(e); if (!x) return; const { o, b } = x, brut = +e.target.value; avantVie = avantVie || M.outils.copie(); o.pv = Math.round(brut);
        b.querySelector('i').style.width = largeur(brut, o.max); b.classList.toggle('bas', o.pv <= o.max / 4); e.target.closest('li').querySelector('.resume-monstre').textContent = `${o.pv} / ${o.max} PV${o.ca ? ', CA ' + o.ca : ''}`;
    });
    // On lâche : la barre finit doucement sa course sur le point de vie le plus proche.
    document.addEventListener('change', (e) => {
        const x = glisse(e); if (!x) return; const { o, b } = x, avant = avantVie || M.outils.copie(); avantVie = null;
        b.classList.add('se-pose'); b.querySelector('i').style.width = largeur(o.pv, o.max);
        setTimeout(() => { M.dejaVu?.(); M.outils.annoncer(`${o.nom} : ${o.pv} points de vie`, null, o.pv ? '' : 'Hors combat.', avant); M.dessiner(); }, 80);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset?.coup) document.querySelector(`[data-m="degats"][data-i="${e.target.dataset.coup}"]`).click(); });
})();
