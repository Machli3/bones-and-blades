// Les trophées : vingt-deux médaillons peints, gagnés par le personnage. Chacun peut se poser sur une de ses arcanes.
// Ils sont gardés avec la fiche : P.sceaux = { gagnes: { id: date }, neufs: [ids], poses: { niveau: id }, compte: { … } }.
// Les images se repeignent avec tools/trophees/peindre.mjs.
(function () {
    const { esc, V } = M, F = window.FICHE, G = () => M.P.groupe;
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const LISTE = [
        ['Les dés', [['beni', 'Béni', 'Ton premier 20 naturel'], ['maudit', 'Maudit', 'Ton premier 1 naturel'], ['destin', 'Le destin hésite', 'Un 20 et un 1 sur le même jet, avec avantage ou désavantage'], ['trois', 'Trois fois béni', 'Trois 20 naturels dans la même journée', 3], ['lourde', 'Main lourde', '50 dégâts en un seul jet']]],
        ['La survie', [['fil', 'Sur le fil', 'Te relever après être tombé à 0 point de vie'], ['souffle', 'Un souffle', 'Finir un combat, ou te reposer, avec 1 seul point de vie'], ['increvable', 'Increvable', 'Réussir trois jets contre la mort'], ['sec', 'À sec', 'Dépenser ton dernier emplacement de sort']]],
        ['L’aventure', [['pas', 'Premier pas', 'Atteindre le niveau 2'], ['veteran', 'Vétéran', 'Atteindre le niveau 10', 10], ['legende', 'Légende', 'Atteindre le niveau 20', 20], ['parole', 'Parole tenue', 'Terminer dix quêtes', 10], ['chroniqueur', 'Chroniqueur', 'Écrire un souvenir sur dix arcanes', 10]]],
        ['Le groupe', [['compagnons', 'Compagnons', 'Rejoindre une table'], ['fidele', 'Fidèle', 'Lancer les dés à ta table dix jours différents', 10], ['grandcoeur', 'Grand cœur', 'Poser dix fois un objet de ton sac au butin commun', 10], ['parle', 'Les dés ont parlé', 'Gagner aux dés un objet disputé']]],
        ['Les secrets', [['dragon', 'Dragon', 'Posséder l’équivalent de 10 000 pièces d’or'], ['mule', 'Mule', 'Porter plus que ta force ne le permet'], ['collectionneur', 'Collectionneur', 'Être lié à trois objets magiques'], ['nuit', 'Oiseau de nuit', 'Lancer les dés entre 3 h et 5 h du matin']]]
    ];
    const TOUS = Object.fromEntries(LISTE.flatMap(([famille, l]) => l.map(([id, nom, quoi, sur]) => [id, { id, nom, quoi, sur, famille, secret: famille === 'Les secrets' }]))), image = (id) => `trophees/${id}.webp`;
    const jour = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

    /** Relit ce qui était gardé, et ne laisse passer que ce qui est connu. */
    M.lireSceaux = (x) => {
        const o = (v) => v && typeof v === 'object' ? v : {}, c = o(x?.compte), textes = (l) => (Array.isArray(l) ? l : []).filter(t => typeof t === 'string');
        return { gagnes: Object.fromEntries(Object.entries(o(x?.gagnes)).filter(([k, t]) => Object.hasOwn(TOUS, k) && +t > 0).map(([k, t]) => [k, +t])), neufs: textes(x?.neufs).filter(k => Object.hasOwn(TOUS, k)),
            poses: Object.fromEntries(Object.entries(o(x?.poses)).filter(([n, k]) => n >= 1 && n <= 20 && Object.hasOwn(TOUS, k))), compte: { vingts: { jour: String(c.vingts?.jour || ''), n: +c.vingts?.n || 0 }, jours: textes(c.jours), quetes: textes(c.quetes), dons: +c.dons || 0 } };
    };

    // ---------- Gagner ----------
    let surs = {}, avant = null;            // surs : ce que les dés ont donné ; « Annuler » ne le reprend pas, car le dé a vraiment roulé
    const joue = () => M.P && !V.mj && !V.lecture && !M.coteMJ && V.ecran !== 'accueil';
    function gagner(id, sur) {
        const S = M.P.sceaux; if (S.gagnes[id]) return false; S.gagnes[id] = Date.now(); S.neufs.push(id); if (sur) surs[id] = S.gagnes[id]; F.bientot(); return true;
    }
    const enOr = (p) => (p.Platine || 0) * 10 + (p.Or || 0) + (p['Électrum'] || 0) / 2 + (p.Argent || 0) / 10 + (p.Cuivre || 0) / 100;
    /** En kilos. Un poids écrit en livres (« 3 lb ») est converti ; cinquante pièces pèsent une livre. */
    function charge(P) {
        const kilos = (t) => { const m = String(t || '').match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) * (/lb|livre/i.test(t) ? .5 : 1) : 0; };
        return P.objets.reduce((s, o) => s + kilos(o.poids) * (+o.qte || 0), 0) + Object.values(P.pieces).reduce((s, n) => s + (+n || 0), 0) / 100;
    }
    /** Ce qui se lit sur la fiche. Rappelé à chaque dessin : il faut que ce soit léger. */
    function verifier() {
        const P = M.P, S = P.sceaux, g = G(); if (avant?.id !== F.id) { avant = null; surs = {}; }
        Object.entries(surs).forEach(([k, t]) => { if (!S.gagnes[k]) S.gagnes[k] = t; });
        P.quetesListe.forEach(q => { const i = S.compte.quetes.indexOf(q.nom); if (q.fait && i < 0) S.compte.quetes.push(q.nom); if (!q.fait && i >= 0) S.compte.quetes.splice(i, 1); });
        const annule = V.dernier?.nom === 'Annulé', places = P.emp.reduce((s, e) => s + e[0], 0), prises = P.emp.reduce((s, e) => s + e[1], 0);
        const si = { pas: P.niveau >= 2, veteran: P.niveau >= 10, legende: P.niveau >= 20, increvable: P.mort[0] >= 3, sec: places > 0 && prises >= places, parole: S.compte.quetes.length >= 10, chroniqueur: Object.keys(M.album?.mots || {}).length >= 10, compagnons: !!g, fidele: S.compte.jours.length >= 10, grandcoeur: S.compte.dons >= 10,
            dragon: enOr(P.pieces) >= 10000, mule: charge(P) > P.scores.str * 7.5, collectionneur: P.objets.filter(o => o.harmo).length >= 3,
            fil: avant && !annule && avant.assomme && P.pv > 0, souffle: avant && !annule && avant.combat && g && !g.ordre.length && P.pv === 1 };
        Object.keys(si).forEach(k => { if (si[k]) gagner(k); });
        avant = { id: F.id, assomme: P.pv <= 0 && P.etats.includes('Inconscient'), combat: !!g?.ordre.length };
    }
    /** Ce que disent les dés. */
    const noterJet = M.noterJet;
    M.noterJet = (j) => {
        noterJet(j); if (!joue()) return; const S = M.P.sceaux, C = S.compte, h = new Date().getHours(), deja = S.neufs.length;
        if (j.naturel === 20) { gagner('beni', true); C.vingts = { jour: aujourdhui(), n: C.vingts.jour === aujourdhui() ? C.vingts.n + 1 : 1 }; if (C.vingts.n >= 3) gagner('trois', true); }
        if (j.naturel === 1) gagner('maudit', true);
        if (j.ecarte != null && j.faces === 20 && [j.naturel, j.ecarte].sort((a, b) => a - b).join() === '1,20') gagner('destin', true);
        if (j.total >= 50 && j.faces !== 20 && j.faces !== 100 && !/soin|jet libre/i.test(j.nom)) gagner('lourde', true);
        if (h >= 3 && h < 5) gagner('nuit', true);
        if (G() && !C.jours.includes(aujourdhui())) { C.jours.push(aujourdhui()); if (C.jours.length >= 10) gagner('fidele'); }
        F.bientot(); if (S.neufs.length > deja) annoncer();
    };
    document.addEventListener('click', (e) => { if (e.target.closest('[data-repos]') && joue() && M.P.pv === 1 && M.val('pvmax').total > 1) gagner('souffle'); }, true);
    /** Un objet de mon sac posé pour les autres (butin.js). */
    M.donAuGroupe = () => { if (joue()) M.P.sceaux.compte.dons++; };
    /** Un objet disputé, et c'est moi qui l'ai (butin.js, ligne-joueur.js). */
    M.disputeGagnee = () => { if (joue()) gagner('parle', true); };

    const dessiner = M.dessiner;
    M.dessiner = () => { if (joue()) verifier(); dessiner(); incliner(); };
    // Il arrive dans la pile des notifications, et attend d'être regardé.
    const annonces = M.annonces;
    M.annonces = () => {
        const L = annonces(); if (joue() && V.ecran === 'fiche') M.P.sceaux.neufs.forEach(id => { const t = TOUS[id]; L.push({ cle: 'trophee' + id, cls: 'gagne', image: `<img class="medaille" src="${image(id)}" alt="">`, marque: t.secret ? 'Trophée secret' : 'Nouveau trophée', corps: `<h3>${t.nom}</h3>`, choix: bouton(`data-trophee="${id}"`, 'Le regarder', 'bb-btn bb-btn-plein') }); });
        return L;
    };
    function annoncer() { if (document.querySelector('dialog[open]')) return; const p = document.querySelector('.pile-notifs'); if (!p) return M.dessiner(); p.outerHTML = M.notifs(); M.montrerNotifs(); }

    // ---------- La collection ----------
    const avance = (t) => { const P = M.P, C = P.sceaux.compte, n = { trois: C.vingts.jour === aujourdhui() ? C.vingts.n : 0, veteran: P.niveau, legende: P.niveau, parole: C.quetes.length, chroniqueur: Object.keys(M.album?.mots || {}).length, fidele: C.jours.length, grandcoeur: C.dons }[t.id]; return t.sur ? ` <span class="avance">${Math.min(n, t.sur)} sur ${t.sur}</span>` : ''; };
    function place(t) {
        const S = M.P.sceaux, a = S.gagnes[t.id], cache = !a && t.secret, nom = cache ? 'Secret' : t.nom;
        return `<li><button type="button" class="trophee${a ? '' : cache ? ' cache' : ' a-gagner'}${S.neufs.includes(t.id) ? ' neuf' : ''}" data-trophee="${t.id}" aria-label="${esc(nom)}${a ? '' : ', pas encore gagné'}"><img src="${image(t.id)}" alt="" loading="lazy" width="512" height="512"><span class="nom">${nom}</span></button></li>`;
    }
    M.BLOCS.trophees = ['Mes trophées', () => {
        const n = Object.keys(M.P.sceaux.gagnes).length, total = Object.keys(TOUS).length;
        return `<section class="bloc bloc-trophees"><h2>Mes trophées</h2><p>Ce que ton personnage a vécu. Pose-les sur tes arcanes, ils racontent ton histoire. <span class="pale">${n} sur ${total}.</span></p>${LISTE.map(([famille, l]) => `<h3>${famille}</h3><ul class="trophees">${l.map(x => place(TOUS[x[0]])).join('')}</ul>`).join('')}</section>`;
    }];
    M.ONGLETS.heros.push('trophees');

    // ---------- Le regarder de près, et le poser sur une carte ----------
    const ROMAIN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX'];
    function poser(id) {
        const S = M.P.sceaux; if (!S.gagnes[id] || V.lecture) return ''; const ici = +Object.keys(S.poses).find(n => S.poses[n] === id) || 0;
        return `<h3>Le poser sur une arcane</h3><p class="pale">${ici ? `Il est sur ta carte ${ROMAIN[ici - 1]}. Touche-la encore pour le retirer.` : 'Une carte porte un seul trophée.'}</p><div class="choix cartes-ou">${Array.from({ length: M.P.niveau }, (_, i) => bouton(`data-pose="${i + 1}" data-id="${id}" aria-pressed="${ici === i + 1}" aria-label="Arcane ${i + 1}${S.poses[i + 1] && ici !== i + 1 ? ', porte déjà ' + TOUS[S.poses[i + 1]].nom : ''}"`, ROMAIN[i], `puce${ici === i + 1 ? ' on' : ''}${S.poses[i + 1] && ici !== i + 1 ? ' prise-ici' : ''}`)).join('')}</div>`;
    }
    function montrer(id) {
        const t = TOUS[id], S = M.P.sceaux, a = S.gagnes[id], cache = !a && t.secret, neuf = S.neufs.includes(id); if (neuf) { S.neufs = S.neufs.filter(k => k !== id); F.bientot(); }
        M.outils.ouvrir(cache ? 'Un secret' : t.nom, `<div class="montre-trophee${a ? '' : cache ? ' cache' : ' a-gagner'}${neuf ? ' neuve' : ''}"><div class="grand-trophee" style="--img:url('${image(id)}')"><img src="${image(id)}" alt="" width="512" height="512">${a ? '<span class="reflet-trophee"></span>' : ''}</div></div>
            <p class="centre">${cache ? 'Personne ne sait encore comment on le gagne.' : t.quoi + '.'}${a || cache ? '' : avance(t)}</p>${a ? `<p class="centre pale">Gagné le ${jour(a)}</p>` : ''}<div id="ou-poser">${poser(id)}</div>`, { garder: 'Fermer', fermer: '' });
        incliner();
    }
    /** Le médaillon suit la souris ou le doigt, et la lumière glisse dessus. */
    function incliner() {
        const v = document.querySelector('.montre-trophee'), m = v?.querySelector('.grand-trophee'); if (!m || v.dataset.pret || matchMedia('(prefers-reduced-motion: reduce)').matches) return; v.dataset.pret = '1';
        v.addEventListener('pointermove', (e) => { const r = v.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; m.style.setProperty('--ry', x * 34 + 'deg'); m.style.setProperty('--rx', -y * 34 + 'deg'); m.style.setProperty('--lx', 50 + x * 90 + '%'); m.style.setProperty('--ly', 50 + y * 90 + '%'); });
        v.addEventListener('pointerleave', () => ['--rx', '--ry', '--lx', '--ly'].forEach(k => m.style.removeProperty(k)));
    }
    document.addEventListener('click', (e) => {
        const t = e.target.closest('[data-trophee]')?.dataset.trophee, p = e.target.closest('[data-pose]')?.dataset; if (t) return montrer(t); if (!p) return;
        const S = M.P.sceaux, n = p.pose, deja = S.poses[n] === p.id; Object.keys(S.poses).forEach(k => { if (S.poses[k] === p.id) delete S.poses[k]; }); if (!deja) S.poses[n] = p.id;
        document.getElementById('ou-poser').innerHTML = poser(p.id); document.querySelector(`[data-pose="${n}"]`).focus();
    });
    /** Pour les arcanes : le trophée posé sur la carte du niveau n. */
    M.tropheeSur = (n) => { const id = M.P.sceaux.poses[n]; return id && M.P.sceaux.gagnes[id] ? { nom: TOUS[id].nom, image: image(id) } : null; };
})();
