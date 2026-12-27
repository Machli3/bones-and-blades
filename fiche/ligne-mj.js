// Le MJ, relié à sa table en ligne. La table vit toujours sur son appareil ; la base en garde une copie que les joueurs partagent.
// Le MJ écrit la table. Il reçoit les fiches et ne les change jamais.
(function () {
    const { V, ligne: X, esc, bouton } = M, F = window.FICHE, G = () => M.P?.groupe, clone = (x) => JSON.parse(JSON.stringify(x));
    // L : { id, version, base (la dernière version commune), vues, entete }
    let L = null, arret = null, enCours = false, encore = false, attente = 0, etat = '', dernierPrive = '', ailleurs = [];
    const cle = (t = M.tableId()) => 'dnd-ligne-mj_' + t, garderLien = () => { try { localStorage.setItem(cle(), JSON.stringify(L)); } catch { /* table.js le dit déjà */ } }, lireLien = (t) => { try { return JSON.parse(localStorage.getItem(cle(t))); } catch { return null; } };
    const dehors = (j) => j.genre === 'ligne', idDe = (g, o) => (!o.max && g.joueurs.some(j => j.nom === o.nom) ? 'j:' : 'm:') + o.nom;

    /** Ce que la base partage : ni notes, ni banque, ni points de vie des monstres. */
    function projeter(g) {
        g.butin.objets.forEach(o => { o.id = o.id || L?.base?.butin.objets.find(x => x.nom === o.nom)?.id || M.neufId(); }); g.envois.forEach(v => { v.id = v.id || M.neufId(); }); if (g.envois.length > 80) g.envois = g.envois.filter((v, i) => i < 60 || v.statut === 'attente' || v.statut === 'accorde');
        return X.nettoyer({ permis: g.permis, seance: g.seance, round: g.round, lance: g.lance, ordre: g.ordre.map(o => ({ id: idDe(g, o), nom: o.nom, val: o.val, camp: o.camp, mort: !!o.max && o.pv <= 0 })), actif: g.ordre[g.tour] ? idDe(g, g.ordre[g.tour]) : '', butin: g.butin, envois: g.envois,
            autres: g.joueurs.map((j, i) => [j, g.allies?.[i]]).filter(([j, a]) => !dehors(j) && a).map(([j, a]) => ({ nom: j.nom, qui: a.qui, ...(g.permis.pv && j.partage?.pv ? { pv: a.pv, max: a.max } : {}), ...(g.permis.etats && j.partage?.etats ? { etats: a.etats } : {}) })) });
    }
    /** L'inverse : la table reprend ce qui vient de la base, et garde ses secrets. */
    function appliquer(g, e) {
        const avant = new Map(g.ordre.map(o => [idDe(g, o), o])); e = clone(e); [...e.butin.objets, ...e.envois.map(v => v.x)].forEach(x => { x.photo = X.vraie(x.photo); });
        g.ordre = e.ordre.map(({ id, mort, ...o }) => ({ ...avant.get(id), ...o })); g.tour = Math.max(0, e.ordre.findIndex(o => o.id === e.actif)); Object.assign(g, { permis: e.permis, seance: e.seance, round: e.round, lance: e.lance, envois: e.envois, butin: e.butin });
    }
    const prive = (g) => { const t = { notes: g.notes, ordre: g.ordre, tour: g.tour, joueurs: g.joueurs.filter(j => !dehors(j)), banque: M.P.banque, rencontres: g.rencontres || [] }; return JSON.parse(JSON.stringify(t, (k, v) => k === 'photo' ? X.refDe(v) : v)); };

    // ---------- Recevoir ----------
    function recevoirJoueurs(g, l) {
        const venus = [], partis = [];
        l.forEach(x => {
            let j = g.joueurs.find(y => dehors(y) && y.u === x.u && y.perso === x.perso); const nom = String(x.nom).slice(0, 80);
            if (!j) { j = { genre: 'ligne', u: x.u, perso: x.perso, nom, data: {} }; g.joueurs.push(j); venus.push(nom); }
            if (j.nom !== nom) { M.renommerJoueur(g, j.nom, nom); g.ordre.forEach(o => { if (o.nom === j.nom && !o.max) o.nom = nom; }); if (L.base) L.base = renommerBase(L.base, j.nom, nom); j.nom = nom; }
            Object.entries(x.fiche || {}).forEach(([k, v]) => { if (v == null) delete j.data[k]; else if (/^dnd-[\w-]+$/.test(k)) j.data[k] = String(v); }); if (!Object.keys(j.data).length || !j.vu) j.vu = { ...X.resume(x.resume), fiche: null };
            j.partage = { pv: !!x.partage?.pv, etats: !!x.partage?.etats }; j.recu = Date.parse(x.maj) || Date.now(); L.vues[`${x.u}/${x.perso}`] = x.v;
        });
        g.joueurs.filter(j => dehors(j) && !l.some(x => x.u === j.u && x.perso === j.perso)).forEach(j => { partis.push(j.nom); M.oterJoueur(g, j.nom); delete L.vues[`${j.u}/${j.perso}`]; });
        return { venus, partis };
    }
    function renommerBase(b, de, a) { b = clone(b); M.renommerJoueur(b, de, a); b.ordre.forEach(o => { if (o.id === 'j:' + de) { o.id = 'j:' + a; o.nom = a; } }); if (b.actif === 'j:' + de) b.actif = 'j:' + a; return b; }
    function integrer(r) {
        const g = G(), { venus, partis } = recevoirJoueurs(g, r.joueurs || []); let bouge = venus.length || partis.length || (r.joueurs || []).some(x => Object.keys(x.fiche || {}).length);
        if (r.etat) {
            const autre = X.nettoyer(r.etat), base = L.base || projeter(g), des = autre.butin.des, avantDes = base.butin.des?.n; appliquer(g, X.fusion(base, projeter(g), autre));
            // « Annuler » garde une copie de la table : elle aussi suit ce que les joueurs viennent de faire.
            if (V.avant) try { const P = JSON.parse(V.avant); if (P.groupe) { P.groupe.joueurs = clone(g.joueurs); appliquer(P.groupe, X.fusion(base, projeter(P.groupe), autre)); V.avant = JSON.stringify(P); } } catch { V.avant = null; }
            L.base = autre; L.version = r.version; bouge = true;
            if (des && des.n !== avantDes) M.outils.annoncer(des.nom, null, des.jets.map(j => `${j.q} ${j.d}`).join(', ') + (des.jets[0] ? `. Il va à ${des.jets[0].q}.` : ''));
        }
        if (venus.length) M.outils.annoncer(`${venus.join(', ')} rejoi${venus.length > 1 ? 'gnent' : 'nt'} la table`, null, venus.length > 1 ? 'Leurs fiches se mettent à jour toutes seules.' : 'Sa fiche se met à jour toute seule.'); else if (partis.length) M.outils.annoncer(`${partis.join(', ')} quitte${partis.length > 1 ? 'nt' : ''} la table`, null, '');
        if (bouge) M.relireJoueurs(); return bouge;
    }

    // ---------- Un aller-retour ----------
    const bientot = (delai = 150) => { clearTimeout(attente); attente = setTimeout(aller, delai); };
    async function aller() {
        if (!L || !X.connecte()) return montrer(L ? 'NON_CONNECTE' : ''); if (enCours) { encore = true; return; } if (X.occupe()) return bientot(900); enCours = true; const la = L;
        try {
            do {
                encore = false; const r = await X.appel('groupe_lire', { p_id: L.id, p_version: L.version, p_vues: L.vues }); if (L !== la || !G()) return;
                if (r.etat) await X.chercherPhotos(L.id, r.etat).catch(() => {}); if (L !== la || !G()) return;
                if (X.occupe()) { attente = setTimeout(aller, 900); return; }      // on ne change rien sous ses doigts
                if (integrer(r)) { M.dessiner(); garderLien(); F.garder(); }
                await publier(la); montrer('ok');
            } while (encore && L === la);
        } catch (e) { if (L !== la) return; if (e.code === 'FERMEE') return detacher('Cette table n’est plus en ligne', 'Elle reste sur cet appareil, avec la dernière fiche de chacun.'); if (!e.code) console.error('[ligne]', e); montrer(e.code || 'REFUS'); } finally { enCours = false; }
    }
    async function publier(la) {
        const g = G(), e = projeter(g), p = prive(g), textePrive = JSON.stringify(p), entete = [g.nom, g.code, M.edition].join('|'), change = !X.egal(e, L.base); if (!change && textePrive === dernierPrive && entete === L.entete) return;
        await X.envoyerPhotos(L.id, [e, p]); if (L !== la) return; let r;
        try { r = await X.appel('groupe_publier', { p_id: L.id, p_version: L.version, p_code: g.code, p_nom: g.nom, p_edition: M.edition, p_etat: change ? e : null, p_prive: textePrive === dernierPrive ? null : p }); }
        catch (x) { if (x.code === 'CONFLIT') { encore = true; return; } if (x.code === 'CODE_PRIS') { g.code = M.nouveauCode(); encore = true; return; } throw x; }
        if (L !== la) return; dernierPrive = textePrive; L.entete = entete; L.version = r.version;
        if (r.etat) { const n = X.nettoyer(r.etat); appliquer(G(), X.fusion(e, projeter(G()), n)); L.base = n; } else if (change) L.base = e; garderLien();
    }
    /** Un mot discret sous le nom de la table. */
    const DIT = { ok: 'En ligne', RESEAU: 'Pas de réseau, ça repartira tout seul', NON_CONNECTE: 'Reconnecte-toi pour jouer en ligne', TROP_GROS: 'Trop lourd pour partir en ligne, allège tes images', PAS_PRETE: 'En ligne bientôt' };
    function montrer(e) { if (e === etat) return; etat = e; const s = document.getElementById('dit-ligne'); if (s) s.textContent = dire(); }
    const dire = () => L ? DIT[etat] || (etat ? 'La table ne part pas, nouvel essai bientôt' : 'Connexion…') : '';

    // ---------- Ouvrir, fermer ----------
    function brancher() { arret?.(); arret = X.connecte() ? X.ecouter(L.id, () => bientot()) : null; bientot(50); }
    /** Au démarrage de la table : si elle était en ligne, on reprend. */
    function demarrer() { L = lireLien(); if (L?.id) brancher(); else L = null; const s = document.getElementById('dit-ligne'); if (s) s.textContent = dire(); }
    async function ouvrir() {
        const g = G(); let r; L = null; const e = projeter(g);
        for (let k = 0; ; k++) { g.code = g.code || M.nouveauCode(); try { r = await X.appel('groupe_creer', { p_code: g.code, p_nom: g.nom, p_edition: M.edition, p_etat: e, p_prive: {} }); break; } catch (x) { if (x.code !== 'CODE_PRIS' || k > 4) throw x; g.code = ''; } }
        L = { id: r.id, version: r.version, base: e, vues: {}, entete: '' }; dernierPrive = ''; garderLien(); F.garder(); montrer('ok'); brancher();
    }
    /** La table quitte la base. Chaque joueur reste ici avec sa dernière fiche, comme un fichier reçu. */
    function detacher(titre, mot) {
        arret?.(); arret = null; L = null; etat = ''; localStorage.removeItem(cle()); const g = G(); if (!g) return;
        g.joueurs.forEach(j => { if (dehors(j)) { j.genre = 'fichier'; delete j.u; delete j.perso; j.nomConnu = j.nomFiche; } }); M.relireJoueurs(); M.outils.annoncer(titre, null, mot); if (!document.querySelector('dialog[open]')) M.dessiner(); F.garder();
    }
    const aFermer = () => { try { return JSON.parse(localStorage.getItem('dnd-lignes-a-fermer')) || []; } catch { return []; } };
    async function effacer(id) { const l = [...new Set([...aFermer(), id])].filter(Boolean); for (const x of [...l]) try { await X.appel('groupe_supprimer', { p_id: x }); l.splice(l.indexOf(x), 1); } catch { /* pas de réseau : on réessaiera à la prochaine ouverture */ } if (l.length) localStorage.setItem('dnd-lignes-a-fermer', JSON.stringify(l)); else localStorage.removeItem('dnd-lignes-a-fermer'); }
    function fermer() { const id = L?.id; detacher('La table n’est plus en ligne', 'Elle reste sur cet appareil, avec la dernière fiche de chacun.'); effacer(id); }
    const sortir = (j) => { if (L && dehors(j)) X.appel('groupe_sortir', { p_id: L.id, p_user: j.u, p_perso: j.perso }).then(() => bientot()).catch(e => { M.outils.annoncer('Il est encore à la table', null, X.dire(e)); bientot(); }); };

    // ---------- Mes tables, sur un autre appareil ----------
    async function chercherAilleurs() { if (aFermer().length) await effacer(); try { const r = await X.appel('groupes_a_moi', {}), la = new Set(M.tables().map(t => lireLien(t.id)?.id)), perdues = new Set(aFermer()); ailleurs = r.mj.filter(t => !la.has(t.id) && !perdues.has(t.id)); if (ailleurs.length && !G()) M.dessiner(); } catch { ailleurs = []; } }
    async function reprendre(id) {
        const r = await X.appel('groupe_reprendre', { p_id: id }); if (!r) throw Object.assign(new Error(), { code: 'FERMEE' }); await X.chercherPhotos(id, [r.etat, r.prive]).catch(() => {}); const p = r.prive || {}, e = X.nettoyer(r.etat);
        const t = { nom: r.nom, edition: r.edition, code: r.code, notes: String(p.notes || ''), joueurs: p.joueurs || [], ordre: p.ordre || [], tour: p.tour || 0, banque: p.banque || [], rencontres: p.rencontres || [], round: 1, lance: false, butin: { pieces: {}, objets: [], parts: {}, accords: {} }, envois: [], permis: e.permis, seance: null };
        [...t.banque, ...t.rencontres.flatMap(r => r.butin.objets)].forEach(x => { x.photo = X.vraie(x.photo); }); e.ordre.filter(o => o.id.startsWith('j:') && !t.joueurs.some(j => 'j:' + j.nom === o.id)).forEach(o => t.joueurs.push({ genre: 'provisoire', nom: o.nom })); appliquer(t, e); t.joueurs = t.joueurs.filter(j => j.genre !== 'provisoire');
        const la = M.creerTable(r.nom, r.edition, t); if (!la) return ''; localStorage.setItem(cle(la), JSON.stringify({ id, version: 0, base: e, vues: {}, entete: '' })); return la;
    }

    document.addEventListener('click', async (ev) => {
        const b = ev.target.closest('button'), d = b?.dataset; if (!d?.ligne) return; ev.stopPropagation(); const s = document.getElementById('souci-ligne') || document.getElementById('souci');
        if (d.ligne === 'voir') { const o = b.parentElement.querySelector('output'), cache = o.textContent === '······'; o.textContent = cache ? G().code : '······'; b.textContent = cache ? 'Cacher' : 'Voir'; return; }
        if (d.ligne === 'copier') { try { await navigator.clipboard.writeText(G().code); b.textContent = 'Copié'; } catch { b.textContent = 'Touche « Voir », puis recopie-le'; } return; }
        if (d.ligne === 'inviter') { b.parentElement.innerHTML = window.Partage.bloc(new URL('../#table=' + G().code, location.href).href, 'QR code pour rejoindre la table') + '<p class="pale">Ce lien contient le code : ne le donne qu’à tes joueurs.</p>'; return; }
        if (d.ligne === 'fermer') return M.outils.ouvrir('Retirer la table d’Internet ?', '<p>Tes joueurs ne la verront plus sur leur fiche. Elle reste entière sur cet appareil, et tu gardes la dernière fiche de chacun.</p>', { garder: 'La retirer', fermer: 'La laisser', valider: () => setTimeout(fermer) });
        b.disabled = true; const dit = b.textContent; b.textContent = 'Un instant…';
        try { if (d.ligne === 'ouvrir') { await ouvrir(); document.querySelectorAll('.en-ligne').forEach(x => { x.innerHTML = carte(); }); } if (d.ligne === 'reprendre') { const la = await reprendre(d.q); if (la) { location.href = './?mj=1&table=' + la; return; } } }
        catch (x) { if (!x.code) console.error(x); if (s) s.textContent = X.dire(x); else { M.outils.annoncer('Ça n’a pas marché', null, X.dire(x)); M.dessiner(); } } if (b.isConnected) { b.disabled = false; b.textContent = dit; }
    }, true);
    document.addEventListener('click', (e) => { if (e.target.closest('[data-inviter]')) M.outils.ouvrir('Inviter mes joueurs', M.blocLigne(), { garder: 'Fermer', fermer: '' }); });
    /** Le bloc « en ligne » des fenêtres : le code à donner, ou le bouton pour ouvrir la table. */
    const carte = () => L ? `<p>Donne ce code à tes joueurs. Ils l’entrent sur leur fiche, onglet « Groupe », et leur fiche arrive ici.</p><div class="le-code"><output>······</output>${bouton('data-ligne="voir"', 'Voir')}${bouton('data-ligne="copier"', 'Copier')}</div><p>Plus simple encore : ils ouvrent un lien, ou lisent un QR code avec leur téléphone.</p><div class="invite-table">${bouton('data-ligne="inviter"', 'Inviter par lien ou QR code', 'bb-btn')}</div>`
        : X.connecte() ? `<p>Mets la table en ligne : tes joueurs la rejoignent avec un code, et leurs fiches se mettent à jour toutes seules.</p>${bouton('data-ligne="ouvrir"', 'Mettre la table en ligne', 'bb-btn')}<p class="pale">Tes notes, ta banque et la vie des monstres restent invisibles pour eux.</p><p id="souci-ligne" role="alert"></p>`
        : '<p>Pour jouer chacun sur son écran, connecte-toi à ton compte depuis l’accueil, puis reviens ici.</p>';
    M.blocLigne = () => `<h3>Chacun sur son écran</h3><div class="en-ligne">${carte()}</div>`;
    M.tablesAilleurs = () => ailleurs.map(t => `<article class="bloc une-table"><h2>${esc(t.nom)}</h2><p>${+t.joueurs ? `${+t.joueurs} joueur${t.joueurs > 1 ? 's' : ''} en ligne` : 'Personne pour l’instant'}</p><p class="pale">Gardée sur ton compte, pas encore sur cet appareil</p><p class="gestes-table">${bouton(`data-ligne="reprendre" data-q="${esc(t.id)}"`, 'La reprendre ici', 'bb-btn')}</p></article>`).join('');
    M.ligneMJ = { id: () => L?.id, demarrer, bientot, sortir, dire, actif: () => !!L, chercherAilleurs, supprimer: (t) => { const l = lireLien(t); if (!l) return; if (cle(t) === cle() && L) { arret?.(); arret = null; L = null; } localStorage.removeItem(cle(t)); effacer(l.id); } };
})();
