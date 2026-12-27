// Le groupe : ce que le MJ m'envoie, l'initiative, mes alliés (le butin est dans butin.js). Ma fiche ne change que si j'accepte.
(function () {
    const { esc, V } = M, B = M.BLOCS, G = () => M.P.groupe;
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const bloc = (titre, contenu, action = '', cls = '') => `<section class="bloc ${cls}"><h2>${titre}</h2>${action ? `<span class="action">${action}</span>` : ''}${contenu}</section>`;
    const GENRES = M.GENRES = { objet: 'Objet', argent: 'Argent', document: 'Document' };
    const gravure = M.gravure = (x) => /^data:image\/[a-z+]+;base64,[\w+/=]+$/.test(x.photo || '') ? `<img class="d photo" src="${x.photo}" alt="">` : M.dessin('etat-' + (x.image || 'Coffre'));
    const recus = () => G() ? G().envois.filter(e => e.a === 'moi' && e.statut === 'attente') : [];
    M.enAttente = () => recus().length;
    /** L'image d'une chose, avec sa couleur. */
    M.imageDe = (x) => `<div class="image" style="--c:${esc(x.couleur || '#c9762f')}">${gravure(x)}</div>`;
    M.detail = (x) => x.genre === 'argent' ? M.direPieces(x.pieces) : '';
    const DU_GROUPE = ['recus', 'ordre', 'allies', 'butin', 'partage'];
    M.blocVu = (k) => DU_GROUPE.includes(k) ? !!G() && (k !== 'recus' || recus().length > 0) : k === 'table' ? false : k === 'docs' ? M.P.docs.length > 0 : true;
    /** Ce que le joueur doit savoir : son tour, les envois du MJ, la prochaine séance. L'affichage est dans notifs.js. */
    M.annonces = () => {
        if (V.mj || V.lecture || V.ecran !== 'fiche' || !G()) return [];
        const g = G(), L = [], plein = 'bb-btn bb-btn-plein', titre = (t) => `<h3>${t}</h3>`;
        if (g.seance && V.seanceVue !== g.seance.quand) L.push({ cle: 'seance' + g.seance.quand, image: M.imageDe({ image: 'Sablier', couleur: '#d0a040' }), marque: 'Prochaine séance', corps: titre(esc(M.jourSeance(g.seance.quand))), choix: bouton('data-seance="agenda"', 'Dans mon agenda', plein) + bouton('data-seance="vue"', 'C’est noté') });
        if (V.onglet !== 'groupe') recus().slice().reverse().forEach(e => { const k = 'envoi' + (g.envois.length - g.envois.indexOf(e)); if (!V.plusTard?.[k]) L.push({ cle: k, image: M.imageDe(e.x), marque: 'Le MJ t’envoie', corps: titre(esc(e.x.nom)), choix: bouton('data-page="groupe"', 'Voir', plein) + bouton(`data-plus-tard="${k}"`, 'Plus tard') }); });
        if (g.ordre[g.tour]?.moi) L.push({ cle: 'tour' + g.round, cls: 'a-toi', image: M.imageDe({ image: 'Épée', couleur: '#a5423a' }), marque: `Tour ${g.round}`, corps: titre('À toi de jouer'), choix: bouton('data-tour-groupe="1"', 'J’ai fini mon tour', plein) });
        return L;
    };

    /** Le MJ voit tout. Entre joueurs, il faut que le MJ le permette et que l'allié le veuille. */
    const montre = (a, k) => V.mj || (G().permis[k] && a.partage[k]);
    const vie = M.vieAllie = (a) => montre(a, 'pv') ? `<div class="barre${a.pv <= a.max / 4 ? ' bas' : ''}"><i style="width:${Math.max(0, Math.min(100, a.pv / a.max * 100))}%"></i></div><span class="pale">${a.pv} / ${a.max} points de vie</span>` : '<span class="pale">Points de vie non partagés</span>';
    M.etatsAllie = (a) => montre(a, 'etats') && a.etats.length ? `<span class="ses-etats">${a.etats.map(n => { const e = M.etat(n); return e ? `<span title="${esc(n)}" style="--c:${esc(e.couleur)}">${M.image(e)}<span>${esc(n)}</span></span>` : ''; }).join('')}</span>` : '';
    /** Moi, vu par les autres : seulement ce que je partage. */
    M.moi = () => { const P = M.P; return { nom: P.nom, qui: P.classe, pv: P.pv, max: M.val('pvmax').total, etats: P.etats, partage: G().partage }; };
    M.listeOrdre = () => { const g = G(); return `<ol class="ordre">${g.ordre.map((o, i) => o.max && o.pv <= 0 ? '' : `<li class="${i === g.tour ? 'actif' : ''} ${o.camp || ''}"${i === g.tour ? ' aria-current="true"' : ''}><b>${o.val}</b><span class="nom">${esc(o.moi ? M.P.nom : o.nom)}${o.moi ? ' (toi)' : ''}</span>${i === g.tour ? '<span class="marque">joue</span>' : ''}</li>`).join('')}</ol>`; };

    Object.assign(B, {
        recus: ['Reçu du MJ', () => recus().length ? bloc('Le MJ te propose', recus().map(e => { const i = G().envois.indexOf(e), x = e.x; return `<article class="carte-recue">${M.imageDe(x)}<div><span class="marque">${GENRES[x.genre]}</span><h3>${esc(x.nom)}${x.qte > 1 ? ' × ' + x.qte : ''}</h3>${x.genre === 'argent' ? M.pieces(x.pieces) : ''}${x.desc ? `<p class="recit">${esc(x.desc)}</p>` : ''}<div class="choix">${bouton(`data-accepter="${i}"`, 'Accepter', 'bb-btn bb-btn-plein')}${bouton(`data-refuser="${i}"`, 'Refuser', 'bb-btn')}</div></div></article>`; }).join(''), '', 'recus') : ''],
        ordre: ['Initiative', () => { const g = G(); if (!g) return ''; const moi = g.ordre.findIndex(o => o.moi);
            return bloc('Initiative', g.ordre.length ? `<p class="pale">Tour ${g.round}</p>${M.listeOrdre()}${moi < 0 ? bouton('data-mon-init="1"', 'Lancer mon initiative', 'bb-btn bb-btn-plein') : moi === g.tour ? bouton('data-tour-groupe="1"', 'J’ai fini mon tour', 'bb-btn bb-btn-plein') : ''}` : '<p class="pale">Pas de combat en cours.</p>'); }],
        allies: ['Mes alliés', () => G() ? bloc('Mes alliés', G().allies.map(a => `<div class="allie"><div class="tete"><span class="nom">${esc(a.nom)}</span><span class="pale">${esc(a.qui)}</span></div>${vie(a)}${M.etatsAllie(a)}</div>`).join('')) : ''],
        partage: ['Ce que je montre', () => { const g = G(); if (!g) return ''; const c = (k, t) => `<label class="ligne ressource${g.permis[k] ? '' : ' interdit'}"><span><span class="nom">${t}</span><br><span class="pale">${!g.permis[k] ? 'Le MJ garde ça secret à cette table' : g.partage[k] ? 'Tes alliés les voient' : 'Tes alliés ne les voient pas'}</span></span><input type="checkbox" data-partage="${k}"${g.partage[k] && g.permis[k] ? ' checked' : ''}${g.permis[k] ? '' : ' disabled'} aria-label="${t}"></label>`;
            return bloc('Ce que je montre à mes alliés', `${c('pv', 'Mes points de vie')}${c('etats', 'Mes états')}<p class="pale">Ton MJ peut toujours lire ta fiche. Toi seul peux la changer.</p>`, bouton('data-quitter="1"', 'Quitter la table')); }],
        table: ['Jouer avec ma table', () => G() ? '' : bloc('Jouer avec ma table', `<p>Entre le code de ta table. Si tu ne l’as pas, demande-le à ton MJ.</p><form id="rejoindre"><input name="code" placeholder="6 lettres ou chiffres" class="saisie-code" minlength="6" maxlength="6" aria-label="Le code de la table" autocomplete="off" autocapitalize="characters" required><button class="bb-btn">Rejoindre</button></form><p id="souci-code" role="alert"></p>`)],
        docs: ['Documents reçus', () => M.P.docs.length ? bloc('Documents reçus', M.P.docs.map((x, i) => `<button type="button" class="doc" data-doc="${i}"><span class="image" style="--c:${esc(x.couleur || '#d0a040')}">${gravure(x)}</span><span class="nom">${esc(x.nom)}</span></button>`).join(''), '', 'docs') : '']
    });
    Object.defineProperty(M.ONGLETS, 'groupe', { enumerable: true, get: () => { if (!G()) return ['table']; const b = G().butin, plein = b && (b.objets.length || M.direPieces(b.pieces)); return ['recus', ...(plein ? ['butin'] : []), ['ordre', 'partage'], ['allies'], ...(plein ? [] : ['butin'])]; } });      // un butin à partager passe devant
    M.ONGLETS.carnet.splice(1, 0, 'docs');
    M.teteGroupe = () => G() ? `<div class="tete-groupe"><p>Table « ${esc(G().nom)} »</p><div class="date-groupe">${G().seance ? `<span>${esc(M.jourSeance(G().seance.quand))}</span>${bouton('data-seance="agenda"', 'Mettre dans mon agenda')}` : '<span class="pale">Pas encore de prochaine séance</span>'}</div></div>` : '';

    const ranger = M.ranger = (o) => { const l = M.P.objets, d = l.find(x => x.nom === o.nom); if (d) d.qte = +d.qte + (+o.qte || 1); else l.push({ nom: o.nom, qte: +o.qte || 1, desc: o.desc || '', image: o.image, photo: o.photo, couleur: o.couleur }); };
    function accepter(e, avant) {
        const P = M.P, x = e.x; e.statut = 'accepte'; let ou = '';
        if (x.genre === 'objet') { ranger(x); ou = 'Rangé dans ton sac.'; }
        if (x.genre === 'argent') { M.recevoir(x.nom, x.pieces); ou = `${M.direPieces(x.pieces)} dans ta bourse.`; }
        if (x.genre === 'document') { P.docs.unshift({ nom: x.nom, desc: x.desc, image: x.image, photo: x.photo, couleur: x.couleur }); ou = 'Il est dans ton carnet.'; }
        M.outils.annoncer(x.nom, null, ou, avant);
    }
    /** Le butin partagé auquel j'ai dit oui : il se range tout seul. */
    M.recevoirAccords = () => { G().envois.filter(e => e.a === 'moi' && e.statut === 'accorde').forEach(e => accepter(e)); };
    /** Le tour suivant ; après le dernier, on recommence en haut de la liste. */
    M.tourGroupe = () => { const g = G(); if (!g.ordre.length) return; if (g.enLigne && !V.mj && !g.ordre[g.tour]?.moi) return; M.geste({ fini: 'j:' + M.ligneJoueur.nom() }); g.lance = true; let tours = g.ordre.length; do { g.tour++; if (g.tour >= g.ordre.length) { g.tour = 0; g.round++; } } while (g.ordre[g.tour].max && g.ordre[g.tour].pv <= 0 && --tours); const o = g.ordre[g.tour]; M.outils.annoncer(o.moi && !V.mj ? 'À toi de jouer' : `Au tour de ${o.moi ? M.P.nom : o.nom}`, null, `Tour ${g.round}`); };
    M.inscrire = (o) => { if (o.moi) M.geste({ init: o.val }); const g = G(), actif = g.ordre[g.tour]; g.ordre.push(o); g.ordre.sort((a, b) => b.val - a.val); g.tour = g.lance === false ? 0 : Math.max(0, g.ordre.indexOf(actif)); };      // tant que personne n'a joué, la plus haute initiative commence

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return; const P = M.P, g = G(), avant = M.outils.copie(), dire = M.outils.annoncer;
        if (d.accepter) accepter(g.envois[+d.accepter], avant);
        else if (d.refuser) { const x = g.envois[+d.refuser]; x.statut = 'refuse'; dire('Refusé', null, `${x.x.nom} : ta fiche n’a pas changé.`, avant); }
        else if (d.monInit) { const val = M.outils.jet('Initiative', 'init', 'test'); M.inscrire({ nom: P.nom, val, moi: true }); }
        else if (d.tourGroupe) M.tourGroupe();
        else if (d.doc) { const x = P.docs[+d.doc]; return M.outils.ouvrir(esc(x.nom), `<div class="lettre">${M.imageDe(x)}<p class="recit">${esc(x.desc)}</p></div>`, { garder: 'Fermer', fermer: '', suite: bouton(`data-jeter-doc="${d.doc}"`, 'Supprimer', 'bb-lien danger') }); }
        else if (d.jeterDoc) { const [x] = P.docs.splice(+d.jeterDoc, 1), a = M.outils.avantFen(); M.outils.fermer(); dire(`${x.nom} supprimé`, null, '', a); }
        else if (d.quitter) return M.outils.ouvrir('Quitter la table ?', '<p>Tu ne verras plus le groupe, et il ne te verra plus. Ce que tu as déjà accepté reste sur ta fiche.</p>', { garder: 'Quitter', valider: () => { const enLigne = G().enLigne; M.P.groupe = null; dire('Tu as quitté la table', null, 'Pour revenir, entre son code.', enLigne ? null : M.outils.avantFen()); } });
        else if (d.plusTard) V.plusTard = { ...V.plusTard, [d.plusTard]: true };
        else return;
        M.dessiner();
    });
    document.addEventListener('change', (e) => { const k = e.target.dataset?.partage; if (k) { G().partage[k] = e.target.checked; M.dessiner(); } });
})();
