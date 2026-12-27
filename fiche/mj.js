// L'écran du MJ : pas de fiche de personnage ici. À gauche la table, à droite le combat, sa banque, le butin et ses notes.
(function () {
    const { esc, V, signe } = M, G = () => M.P.groupe;
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const bloc = (titre, contenu, action = '', cls = '') => `<section class="bloc ${cls}"><h2>${titre}</h2>${action ? `<span class="action">${action}</span>` : ''}${contenu}</section>`;
    const PAGES = [['table', 'La table', 'groupe'], ['combat', 'Combat', 'combat'], ['banque', 'Ma banque', 'perso'], ['butin', 'Butin', 'sac'], ['notes', 'Notes', 'carnet']];

    /** La fiche rapide : ce qu'un MJ cherche en pleine partie. Le reste est dans la fiche entière. */
    const rapide = (q) => M.avecFiche(q, (P) => {
        const v = (c) => M.val(c).total, passif = (c) => 10 + v('comp:' + c), liste = (l) => `<ul>${l.map(([t, n]) => `<li><span>${t}</span><b>${n}</b></li>`).join('')}</ul>`, langues = P.langues, res = [['Résistances', P.res.resist], ['Immunités', P.res.immune], ['Vulnérabilités', P.res.vulnerable]].filter(x => x[1]), noir = P.capacites.some(c => /vision dans le noir/i.test(c.nom));
        const etats = P.etats.map(n => { const e = M.etat(n); return e ? `<div>${M.image(e)}<p><b>${esc(n)}</b><br>${esc(e.regle || '')}</p></div>` : ''; }).join('') + (P.conc ? `<div>${M.dessin('concentration')}<p><b>Concentration</b><br>${esc(P.conc)}. Au moindre dégât, sauvegarde de Constitution.</p></div>` : '') + (P.epuise ? `<div>${M.dessin('etat-Sablier')}<p><b>Épuisement ${P.epuise}</b><br>${M.direEpuise()}</p></div>` : '');
        const reste = [...P.emp.map(([max, pris], i) => [`Sorts de niveau ${i + 1}`, `${max - pris} / ${max}`, max]).filter(x => x[2]), ...P.capacites.filter(c => +c.max).map(c => [esc(c.nom), `${c.actuel} / ${c.max}`])];
        const comps = Object.keys(P.comps).filter(c => P.comps[c]).sort().map(c => [esc(c), signe(v('comp:' + c))]);
        return `<p class="pale">${esc([M.direClasse(P), P.espece.toLowerCase()].filter(Boolean).join(', '))}</p><div class="barre${P.pv <= v('pvmax') / 4 ? ' bas' : ''}"><i style="width:${Math.min(100, P.pv / v('pvmax') * 100)}%"></i></div><span class="pale">${P.pv} / ${v('pvmax')} points de vie${P.temp ? `, +${P.temp} temporaires` : ''}</span>
            ${etats ? `<div class="etats-mj">${etats}</div>` : ''}
            <div class="chiffres-mj">${[['CA', v('ca')], ['Initiative', signe(v('init'))], ['Vitesse', M.metres(v('vitesse'))], ].map(([t, n]) => `<span><b>${n}</b><small>${t}</small></span>`).join('')}</div>
            ${P.emp.some(e => e[0]) || P.sorts.length ? `<p class="ses-sorts">Sorts : <b>${P.magie ? M.nomCarac(P.magie) : 'ses chiffres à la main'}</b>, sauvegarde DD <b>${v('sortdd')}</b>, attaque <b>${signe(v('sortatt'))}</b></p>` : ''}
            <h3>Tests et sauvegardes</h3><div class="scores-mj">${M.CARACS.map(([k, nom]) => `<span><small>${nom}</small><b>${signe(v('mod:' + k))}</b><em${P.sauves[k] ? ' class="oui"' : ''}>Sauv. ${signe(v('save:' + k))}</em></span>`).join('')}</div>
            <div class="duo-mj"><div><h3>Sans lancer de dé</h3>${liste([['Perception passive', v('passive')], ['Intuition passive', passif('Intuition')], ['Investigation passive', passif('Investigation')], ['Discrétion passive', passif('Discrétion')]])}</div><div><h3>Compétences maîtrisées</h3>${comps.length ? liste(comps) : '<p class="pale">Aucune.</p>'}</div>
            <div><h3>Ressources restantes</h3>${reste.length ? liste(reste) : '<p class="pale">Rien à compter.</p>'}</div><div><h3>Attaques</h3>${!P.attaques.length ? '<p class="pale">Aucune.</p>' : liste(P.attaques.map((a, i) => [esc(a.nom), a.genre === 'save' ? `DD ${esc(a.dd)}, ${esc(M.direDegats(a, i))}` : `${signe(v('toucher:' + i))}, ${esc(M.direDegats(a, i))}`]))}</div></div>
            ${res.length ? `<h3>Résistances</h3>${res.map(([t, x]) => `<p>${t} : ${esc(x)}</p>`).join('')}` : ''}${langues || noir ? `<h3>Langues et sens</h3><p>${[langues && esc(langues), noir && 'voit dans le noir'].filter(Boolean).join(', ')}</p>` : ''}`;
    });
    const grande = () => { const fen = document.getElementById('fenetre'); fen.classList.add('large'); fen.scrollTop = 0; };
    function voirFiche(q) {
        const j = M.joueur(q); if (!j) return; if (j.genre === 'main') return aLaMain(j);
        const oter = bouton(`data-m="oter-pj" data-q="${esc(q)}"`, 'Retirer de la table', 'bb-lien danger'), dedans = rapide(q);
        if (!dedans) return M.outils.ouvrir(esc(q), j.genre === 'ligne' ? '<p>Sa fiche est en route. Elle s’ouvrira ici dès qu’elle sera arrivée.</p>' : '<p>Ce personnage n’est plus sur cet appareil. La table garde seulement ce qu’elle savait de lui.</p>', { garder: 'Fermer', fermer: '', suite: oter });
        M.outils.ouvrir(esc(q), dedans + `<p class="gerer-pj">${j.genre === 'fichier' ? `<label class="bb-lien">Mettre à jour avec un nouveau fichier<input type="file" data-fichier-pj="${esc(q)}" accept=".json,application/json" hidden></label>` : ''}${oter}</p>`, { garder: 'Ouvrir la fiche entière', fermer: 'Fermer', valider: () => { setTimeout(() => M.lire(q)); } }); grande();
    }

    // ---------- Ajouter un joueur ----------
    const JOUR = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }), partage = () => ({ pv: true, etats: true });
    function entrer(j) { const g = G(); j.nom = M.nomLibre(j.nom, g.joueurs); g.joueurs.push(j); M.relireJoueurs(); }
    function ajouterJoueur() {
        const ici = (() => { try { return JSON.parse(localStorage.getItem('dnd-character-list')) || []; } catch { return []; } })().filter(c => !G().joueurs.some(j => j.genre === 'ici' && j.id === c.id));
        const miens = ici.map(c => `<div class="ligne range"><span><span class="nom">${esc(c.name)}</span><br><span class="pale">${esc(/\d/.test(c.class || '') ? c.class : `${c.class || 'Niveau'} ${c.level || 1}`)}</span></span>${bouton(`data-m="pj-ici" data-q="${esc(c.id)}" aria-label="Ajouter ${esc(c.name)}"`, 'Ajouter', 'bb-btn')}</div>`).join('');
        M.outils.ouvrir('Ajouter un joueur', `${M.blocLigne()}<h3>La fiche d’un ami, par fichier</h3><p>Il ouvre le menu de sa fiche, « Sauvegardes », et il t’envoie le fichier exporté. Tu la lis ici, et tu la remets à jour quand il t’en envoie une autre.</p><label class="bb-btn choix-fichier">Choisir son fichier<input type="file" data-fichier-pj="" accept=".json,application/json" hidden></label>
            <h3>Quelqu’un sans fiche ici</h3><p>Écris juste ce dont tu as besoin : son nom, ses points de vie, sa classe d’armure.</p>${bouton('data-m="pj-main"', 'L’écrire à la main', 'bb-btn')}${miens ? `<details class="mes-persos"><summary>Prendre un de mes personnages</summary><p class="pale">Pour essayer l’écran, ou si vous jouez à plusieurs sur cet appareil.</p>${miens}</details>` : ''}<p id="souci" role="alert"></p>`, { garder: 'J’ai fini', fermer: '' });
    }
    function aLaMain(j) {
        const c = M.outils.champ, x = j || { init: 0, passive: 10, ca: 10, pv: 10, max: 10 };
        M.outils.ouvrir(j ? esc(j.nom) : 'Un joueur, à la main', `${c(['nom', 'Son nom', 'text', 'required maxlength="60"'], x)}${c(['qui', 'Classe et niveau', 'text', 'maxlength="60" placeholder="Magicienne 6"'], x)}<div class="grille">${c(['pv', 'Points de vie', 'number', 'min="0"'], x)}${c(['max', 'Au maximum', 'number', 'min="1"'], x)}${c(['ca', 'Classe d’armure', 'number', 'min="1"'], x)}${c(['init', 'Bonus d’initiative', 'number'], x)}${c(['passive', 'Perception passive', 'number', 'min="1"'], x)}</div>`, {
            garder: j ? 'Garder' : 'Ajouter', suite: j ? bouton(`data-m="oter-pj" data-q="${esc(j.nom)}"`, 'Retirer de la table', 'bb-lien danger') : '', valider: (f) => {
                const n = { genre: 'main', nomFiche: f.nom.trim() || 'Sans nom', qui: f.qui.trim(), max: Math.max(1, +f.max || 1), ca: +f.ca || 10, init: +f.init || 0, passive: +f.passive || 10 }; n.pv = Math.max(0, Math.min(n.max, +f.pv || 0));
                if (j) { Object.assign(M.joueur(j.nom), n); M.relireJoueurs(); } else { entrer({ ...n, nom: n.nomFiche, partage: partage() }); M.outils.annoncer(`${n.nomFiche} rejoint la table`, null, '', M.outils.avantFen()); } } });
    }
    /** Le fichier exporté par un ami. On garde sa fiche avec la table, sans l'installer dans tes personnages. */
    async function lireFichier(entree) {
        const q = entree.dataset.fichierPj, file = entree.files[0], dit = (t) => { const s = document.getElementById('souci'); if (s) s.textContent = t; else { M.outils.fermer(); M.outils.annoncer('Fichier refusé', null, t); M.dessiner(); } }; if (!file) return;
        if (file.size > 25e6) return dit('Ce fichier est trop lourd pour être une fiche.'); let o; try { o = JSON.parse(await file.text()); } catch { return dit('Ce fichier n’est pas une fiche exportée.'); }
        if (!o || typeof o.data !== 'object' || !o.data || !Object.keys(o.data).some(k => k.startsWith('dnd-sheet-'))) return dit('Ce n’est pas une fiche Bones & Blades. Une fiche Foundry ou D&D Beyond s’importe d’abord depuis l’accueil.');
        const data = Object.fromEntries(Object.entries(o.data).filter(([k, v]) => k.startsWith('dnd-') && !/avatar|portraits|background/.test(k) && v != null).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])), nom = data['dnd-sheet-char-name'] || 'Sans nom', a = M.outils.avantFen();
        if (q) Object.assign(M.joueur(q), { data, recu: Date.now() }); else entrer({ genre: 'fichier', nom, data, recu: Date.now(), partage: partage() });
        if (q) M.relireJoueurs(); M.outils.fermer(); M.outils.annoncer(q ? `Fiche de ${nom} mise à jour` : `${nom} rejoint la table`, null, '', a); M.dessiner();
    }

    function table() {
        const g = G(), carte = (q) => {
            const a = g.allies.find(x => x.nom === q), f = a.fiche, j = M.joueur(q), n = g.envois.filter(e => e.a === q && e.statut === 'attente').length;
            const reperes = [`<b>${a.pv}</b> / ${a.max} PV`, f && `CA <b>${f.ca}</b>`, f && `Percep. <b>${f.passive}</b>`].filter(Boolean).map(x => `<span>${x}</span>`).join('');
            return `<article class="joueur" data-depot="${esc(q)}"><div class="tete"><h3>${bouton(`data-m="fiche" data-q="${esc(q)}" aria-label="Voir la fiche de ${esc(a.nom)}"`, esc(a.nom), 'toute-la-case')}</h3><span class="voir" aria-hidden="true">Voir</span></div><p class="pale">${esc(a.qui || '')}${j.genre === 'ligne' ? (a.absent ? ', sa fiche arrive' : ', en ligne') : a.absent ? ', fiche introuvable' : j.recu ? `, fiche du ${JOUR(j.recu)}` : ''}${n ? `, <span class="marque">${n} en attente</span>` : ''}</p><div class="barre${a.pv <= a.max / 4 ? ' bas' : ''}"><i style="width:${Math.min(100, a.pv / a.max * 100)}%"></i></div><p class="reperes">${reperes}</p>${M.etatsAllie(a)}</article>`;
        }, b = g.butin, or = M.direPieces(b.pieces), n = b.objets.reduce((s, o) => s + o.qte, 0);
        return `<div class="la-table">${bloc('La table', (M.gens().map(carte).join('') || '<p class="pale vide-table">Personne pour l’instant. Ajoute tes joueurs pour voir ici leurs points de vie, leurs états et leurs fiches.</p>') + `<p class="ajout-joueur">${bouton('data-m="ajouter-pj"', 'Ajouter un joueur', 'bb-btn')}</p><article class="joueur le-butin" data-depot="table"><div class="tete"><h3>${bouton('data-m="page" data-ou="butin" aria-label="Ouvrir le butin commun"', 'Butin commun', 'toute-la-case')}</h3><span class="voir" aria-hidden="true">Ouvrir</span></div><p class="pale">${n ? `${n} objet${n > 1 ? 's' : ''}` : or ? '' : 'La table est vide'}</p>${M.pieces(b.pieces, 'petite-somme')}</article><article class="joueur la-seance"><div class="tete"><h3>Prochaine séance</h3>${bouton('data-seance="fixer"', g.seance ? 'Changer' : 'Fixer une date')}</div>${M.blocSeance()}</article>`)}</div>`;
    }

    function notes() { return bloc('Mes notes', `<textarea id="notes-mj" rows="16" aria-label="Mes notes" placeholder="Ce qui attend le groupe, les noms à retenir…">${esc(G().notes || '')}</textarea><p class="pale">Toi seul les lis.</p>`); }

    /** Un code court, sans les signes qui se confondent (O et 0, I et 1). */
    const nouveauCode = M.nouveauCode = () => { const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(6)), n => L[n % L.length]).join(''); };
    function regler() {
        const g = G(); let code = g.code = g.code || nouveauCode(), change = false;
        M.outils.ouvrir('Régler la table', `${M.outils.champ(['nom', 'Son nom', 'text', 'required maxlength="40"'], { nom: M.tableMJ() })}
            <h3>Le code pour entrer</h3><div class="le-code"><output id="code-table">······</output><button type="button" class="bb-lien" id="voir-code">Voir</button><button type="button" class="bb-lien" id="autre-code">En tirer un autre</button></div><p class="pale" id="dit-code">${M.ligneMJ.actif() ? 'Tes joueurs l’entrent sur leur fiche, onglet « Groupe ».' : 'Il sert quand la table est en ligne : tes joueurs l’entrent sur leur fiche.'}</p>${M.ligneMJ.actif() ? `<p>La table est en ligne. ${bouton('data-ligne="fermer"', 'La retirer d’Internet')}</p>` : M.blocLigne()}
            <h3>Ce que les joueurs peuvent se montrer entre eux</h3><label class="case-oui"><input type="checkbox" name="pv"${g.permis.pv ? ' checked' : ''}>Leurs points de vie</label><label class="case-oui"><input type="checkbox" name="etats"${g.permis.etats ? ' checked' : ''}>Leurs états</label><p class="pale">Si tu coches, chacun choisit de les montrer ou non. Toi, tu vois tout dans tous les cas.</p>`, { suite: bouton('data-table="supprimer"', 'Supprimer la table', 'bb-lien danger'),
            valider: (f) => { if (change) g.code = code; g.permis = { pv: !!f.pv, etats: !!f.etats }; g.nom = f.nom.trim() || g.nom; document.title = `${g.nom}, écran du MJ`; } });
        const o = document.getElementById('code-table'), v = document.getElementById('voir-code'); let vu = false; const dire = () => { o.textContent = vu ? code : '······'; v.textContent = vu ? 'Cacher' : 'Voir'; };
        v.onclick = (e) => { e.stopPropagation(); vu = !vu; dire(); }; document.getElementById('autre-code').onclick = (e) => { e.stopPropagation(); code = nouveauCode(); change = true; vu = true; dire(); document.getElementById('dit-code').textContent = 'L’ancien code ne marchera plus dès que tu gardes celui-ci.'; };
    }

    M.tableMJ = () => G()?.nom || 'Mes tables';
    M.dessinerMJ = () => {
        const f = document.getElementById('fiche'), g = G(), actif = g.ordre[g.tour], grand = innerWidth > 960, page = grand && V.mjPage === 'table' ? 'combat' : V.mjPage;
        M.poserFond();
        f.dataset.onglet = 'mj'; f.className = 'bb cote-mj';
        f.innerHTML = `<header class="bandeau"><div class="coin">${bouton('data-fait="menu" aria-label="Menu"', M.dessin('menu'), 'menu')}${bouton('data-h="accueil" aria-label="Mes personnages" title="Mes personnages"', M.dessin('maison'), 'menu maison')}</div><div class="qui"><h1>${esc(M.tableMJ())}</h1><p>Écran du MJ<span id="dit-ligne" role="status">${M.ligneMJ.dire()}</span> ${bouton('data-m="regler"', 'Régler la table')}${bouton('data-table="liste"', 'Changer de table')}</p></div>
            ${actif ? `<div class="au-tour"><p><small>Tour ${g.round}</small><b>${esc(actif.nom)}</b></p>${bouton('data-tour-groupe="1"', 'Au suivant', 'bb-btn bb-btn-plein')}</div>` : ''}</header>
            <div class="corps-mj">${grand || page === 'table' ? table() : ''}<main><div class="onglets" role="tablist">${PAGES.map(([k, n, d]) => `<button type="button" role="tab" data-m="page" data-ou="${k}" aria-selected="${page === k}">${M.dessin(d)}<span>${n}</span></button>`).join('')}</div>
            <div class="page" role="tabpanel">${{ table: () => '', combat: M.combatMJ, banque: M.banqueMJ, butin: M.butinMJ, notes }[page]()}</div></main></div>${M.des()}`;
        M.mesurer();
    };

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.m === 'page') { V.mjPage = d.ou; scrollTo(0, 0); M.dessiner(); }
        else if (d.m === 'regler') regler();
        else if (d.m === 'fiche') voirFiche(d.q);
        else if (d.m === 'ajouter-pj') ajouterJoueur();
        else if (d.m === 'pj-main') { M.outils.fermer(); aLaMain(); }
        else if (d.m === 'pj-ici') { const a = M.outils.avantFen(), c = JSON.parse(localStorage.getItem('dnd-character-list')).find(x => x.id === d.q); entrer({ genre: 'ici', id: c.id, nom: c.name, partage: partage() }); M.outils.fermer(); M.outils.annoncer(`${c.name} rejoint la table`, null, '', a); M.dessiner(); }
        else if (d.m === 'oter-pj') { const a = M.outils.avantFen(); const j = M.joueur(d.q), loin = j.genre === 'ligne'; M.ligneMJ.sortir(j); M.oterJoueur(G(), d.q); M.relireJoueurs(); M.outils.fermer(); M.outils.annoncer(`${d.q} quitte la table`, null, 'Sa fiche n’a pas changé.', loin ? null : a); M.dessiner(); }
    });
    document.addEventListener('input', (e) => { if (e.target.id === 'notes-mj') G().notes = e.target.value; });
    document.addEventListener('change', (e) => { if (e.target.dataset?.fichierPj !== undefined) lireFichier(e.target); });
})();
