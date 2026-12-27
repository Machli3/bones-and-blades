// Le joueur, relié à une table en ligne. Il envoie sa fiche et ses gestes ; il reçoit la table telle qu'il a le droit de la voir.
// Tout est d'abord gardé ici (« dnd-ligne_… ») : une coupure ne perd rien, et chaque geste ne compte qu'une fois.
(function () {
    const F = window.FICHE, { V, ligne: X } = M, clone = (x) => JSON.parse(JSON.stringify(x)), cle = () => 'dnd-ligne_' + F.id;
    let L = null, pose = null, arret = null, enCours = false, encore = false, aPoser = false, minuteurFiche = 0, attente = 0, dit = '';
    const lire = () => { try { const l = JSON.parse(localStorage.getItem(cle())); return l?.id ? l : null; } catch { return null; } };
    const garderLien = () => { try { localStorage.setItem(cle(), JSON.stringify(L)); } catch { /* mémoire pleine : la fiche le dit déjà */ } };

    // ---------- De la base vers l'écran ----------
    /** Les gestes pas encore partis comptent déjà à l'écran. */
    function avecMesGestes(e) {
        const b = e.butin; L.file.forEach(({ geste: g }) => {
            Object.entries(g.pris || {}).forEach(([id, n]) => { const o = b.objets.find(x => x.id === id); if (o) { if (n) o.pris[L.moi] = n; else delete o.pris[L.moi]; } });
            if ('part' in g) { if (g.part) b.parts[L.moi] = g.part; else delete b.parts[L.moi]; } if ('accord' in g) { if (g.accord) b.accords[L.moi] = true; else b.accords = {}; }
            if (g.depot) { const o = b.objets.find(x => x.nom === g.depot.nom); if (o) o.qte += g.depot.qte; else b.objets.push({ ...g.depot, pris: {} }); }
            Object.entries(g.reponses || {}).forEach(([id, s]) => { const v = e.envois.find(x => x.id === id); if (v) v.statut = s; });
        }); return e;
    }
    function poser() {
        const e = avecMesGestes(X.nettoyer(L.etat)), moi = 'j:' + L.moi;
        const g = { enLigne: true, nom: L.nom, code: '', seance: e.seance, permis: e.permis, partage: { ...L.partage }, round: e.round, lance: e.lance, tour: Math.max(0, e.ordre.findIndex(o => o.id === e.actif)), butin: e.butin, envois: e.envois,
            ordre: e.ordre.map(o => ({ nom: o.nom, val: o.val, camp: o.camp, ...(o.id === moi ? { moi: true } : {}), ...(o.mort ? { max: 1, pv: 0 } : {}) })),
            allies: L.allies.map(X.allie).map(a => ({ pv: 0, max: 1, etats: [], ...a, partage: { pv: 'pv' in a, etats: 'etats' in a } })) };
        [...g.butin.objets, ...g.envois.map(v => v.x)].forEach(x => { x.photo = X.vraie(x.photo); });
        M.renommerJoueur(g, L.moi, 'moi'); M.P.groupe = g; pose = clone(g); V.seanceVue = L.seanceVue; aPoser = false; M.recevoirAccords();
        const d = e.butin.des; if (d && d.n !== L.desVu) { if (L.desVu !== undefined && d.jets[0]?.q === L.moi) setTimeout(M.disputeGagnee); if (L.desVu !== undefined) M.outils.annoncer(d.nom, null, `${d.jets.map(j => `${j.q === L.moi ? 'Toi' : j.q} ${j.d}`).join(', ')}.${d.jets[0]?.q === L.moi ? ' Il est pour toi.' : d.jets[0] ? ` Il va à ${d.jets[0].q}.` : ''}`); L.desVu = d.n; garderLien(); } else if (!d && L.desVu === undefined) { L.desVu = ''; garderLien(); }
    }
    /** Appelé à l'ouverture de la fiche, à la place de la table de cet appareil. */
    function rejoindre() {
        const avant = L?.id; L = lire(); if (!L) { pose = null; arreter(); return false; }
        if (L.etat) poser(); else M.P.groupe = null; if (avant !== L.id || !arret) { arreter(); arret = X.connecte() ? X.ecouter(L.id, bientot) : null; } prevoirFiche(600); return true;
    }
    function arreter() { arret?.(); arret = null; }
    const bientot = () => { clearTimeout(attente); attente = setTimeout(aller, 120); };
    function essayerDePoser() {
        if (!aPoser || !L) return; if (X.occupe()) return void setTimeout(essayerDePoser, 700);
        F.garder(); if (!L || L.file.length) return bientot();      // je viens d'agir : on envoie d'abord, on relit après
        poser(); M.dessiner();
    }

    // ---------- De l'écran vers la base ----------
    function geste(g) { if (!L) return; L.file.push({ cle: M.neufId(), geste: g }); garderLien(); bientot(); }
    /** Compare la table à ce qu'on avait posé : seul ce qui est à moi part. */
    function garder() {
        const g = M.P.groupe; if (!g) { if (pose) quitter(); return; } if (!pose || !g.enLigne) return;
        const d = {}, b = g.butin, a = pose.butin, pris = {}, rep = {};
        a.objets.forEach(o => { const x = b.objets.find(y => y.id === o.id); if (x && (x.pris?.moi || 0) !== (o.pris?.moi || 0)) pris[o.id] = x.pris?.moi || 0; });
        pose.envois.forEach(v => { const x = g.envois.find(y => y.id === v.id); if (x && x.statut !== v.statut) rep[v.id] = x.statut; });
        if (Object.keys(pris).length) d.pris = pris; if (Object.keys(rep).length) d.reponses = rep; if (!X.egal(b.parts?.moi, a.parts?.moi)) d.part = b.parts?.moi || null;
        if (!!b.accords?.moi !== !!a.accords?.moi) { d.accord = !!b.accords.moi; d.butin_n = L.butin_n; }
        const partage = !X.egal(g.partage, L.partage); if (partage) L.partage = { ...g.partage }; const vue = V.seanceVue !== L.seanceVue; if (vue) L.seanceVue = V.seanceVue;
        pose = clone(g); if (Object.keys(d).length) geste(d); else if (partage || vue) garderLien(); prevoirFiche(partage ? 300 : 2500);
    }

    // ---------- Ma fiche, pour le MJ : seulement les lignes qui ont changé ----------
    function prevoirFiche(delai) { if (!L || (minuteurFiche && delai > 1000)) return; clearTimeout(minuteurFiche); minuteurFiche = setTimeout(() => { minuteurFiche = 0; L.ficheAEnvoyer = true; bientot(); }, delai); }
    async function envoyerFiche() {
        const id = F.id + '_', la = {}; Object.keys(localStorage).forEach(k => { if (k.startsWith(id + 'dnd-') && !/avatar|portraits|background/.test(k)) la[k.slice(id.length)] = localStorage.getItem(k); });
        const P = M.P, resume = { qui: M.direClasse(P), pv: P.pv, max: M.val('pvmax').total, etats: P.etats.slice() }, sceau = X.empreinte(JSON.stringify([resume, L.partage, P.nom])), envoye = L.envoye || {}, change = {}, neuf = {};
        Object.entries(la).forEach(([k, v]) => { neuf[k] = X.empreinte(v); if (neuf[k] !== envoye[k]) change[k] = v; }); Object.keys(envoye).forEach(k => { if (!(k in la)) change[k] = null; });
        L.ficheAEnvoyer = false; if (!Object.keys(change).length && sceau === L.sceau) return;
        try { const r = await X.appel('groupe_fiche', { p_id: L.id, p_perso: F.id, p_nom: P.nom, p_fiche: change, p_resume: resume, p_partage: L.partage }); L.envoye = neuf; L.sceau = sceau; if (r.nom !== L.moi) { L.moi = r.nom; L.version = 0; } garderLien(); }
        catch (e) { if (e.code === 'TROP_GROS') { L.envoye = neuf; if (dit !== 'gros') { dit = 'gros'; M.outils.annoncer('Ta fiche est trop lourde pour ton MJ', null, 'Allège tes textes les plus longs. Ici, rien n’est perdu.'); } } else { L.ficheAEnvoyer = true; throw e; } }
    }

    // ---------- Un aller-retour ----------
    async function aller() {
        if (!L || !X.connecte()) return; if (enCours) { encore = true; return; } enCours = true; const la = L.id;
        try {
            do {
                encore = false;
                while (L?.file.length) {
                    const f = L.file[0], envoi = clone(f.geste); if (envoi.depot) await X.envoyerPhotos(L.id, envoi.depot);
                    try { await X.appel('groupe_geste', { p_id: L.id, p_perso: F.id, p_cle: f.cle, p_geste: envoi }); } catch (e) { if (e.code !== 'REFUS' && e.code !== 'TROP_GROS') throw e; M.outils.annoncer('Ce geste n’a pas été reçu', null, X.dire(e)); }
                    L.file = L.file.filter(x => x.cle !== f.cle); garderLien();
                }
                if (L?.ficheAEnvoyer && !V.lecture) await envoyerFiche(); if (!L) return;
                const r = await X.appel('groupe_lire', { p_id: L.id, p_perso: F.id, p_version: L.version || 0 }); if (!L || L.id !== la) return;
                if (r.etat) await X.chercherPhotos(L.id, r.etat).catch(() => {});
                const allies = r.allies || []; if (r.etat || !X.egal(allies, L.allies) || r.nom !== L.nom || r.moi !== L.moi) aPoser = true;
                if (r.etat) L.etat = r.etat; Object.assign(L, { version: r.version, butin_n: r.butin_n, nom: String(r.nom).slice(0, 60), moi: r.moi, allies }); garderLien();
            } while (encore || L.file.length);
            essayerDePoser();
        } catch (e) { if (e.code === 'FERMEE' && L?.id === la) perdue(); else if (!e.code) console.error('[ligne]', e); } finally { enCours = false; }
    }
    function oublier() { arreter(); localStorage.removeItem(cle()); L = null; pose = null; }
    function perdue() { const nom = L.nom; oublier(); if (!M.P) return; if (V.monP) V.monP.groupe = null; else M.P.groupe = null; if (V.onglet === 'groupe') V.onglet = 'combat'; M.outils.annoncer('Tu n’es plus à cette table', null, `« ${nom} » : le MJ l’a fermée, ou t’en a retiré. Ce que tu as reçu reste sur ta fiche.`); if (!document.querySelector('dialog[open]')) M.dessiner(); }
    function quitter() { const id = L?.id; oublier(); if (id) X.appel('groupe_sortir', { p_id: id, p_user: null, p_perso: F.id }).catch(() => {}); }

    /** Entrer avec le code du MJ. */
    async function entrer(code) {
        const r = await X.appel('groupe_rejoindre', { p_code: code, p_perso: F.id, p_nom: M.P.nom }); await lier(r.id); V.onglet = 'groupe'; M.dessiner();
    }
    async function lier(id) { L = { id, moi: '', nom: '', version: 0, butin_n: 0, etat: null, allies: [], file: [], partage: { pv: true, etats: true }, seanceVue: V.seanceVue, ficheAEnvoyer: true }; garderLien(); arreter(); arret = X.ecouter(id, bientot); while (enCours) await new Promise(r => setTimeout(r, 60)); await aller(); if (L && L.etat && !M.P.groupe) poser(); }
    /** Ce personnage joue déjà à une table, rejointe depuis un autre appareil : on la retrouve. */
    async function retrouver() { if (L || M.coteMJ || !X.connecte() || !F.id || !M.P || M.P.groupe) return; try { const r = await X.appel('groupes_a_moi', {}), la = (r.joueur || []).find(x => x.perso === F.id); if (la && !L) await lier(la.id); if (la && !X.occupe()) M.dessiner(); } catch { /* pas de base, pas de réseau : la fiche marche seule */ } }

    document.addEventListener('submit', async (e) => {
        if (e.target.id !== 'rejoindre') return; e.preventDefault(); const f = e.target, b = f.querySelector('button'), s = document.getElementById('souci-code'); s.textContent = ''; b.disabled = true;
        try { await entrer(f.elements.code.value.trim().toUpperCase()); M.outils.annoncer(`Tu es à la table « ${L.nom} »`, null, 'Ton MJ peut lire ta fiche. Toi seul peux la changer.'); M.dessiner(); } catch (x) { if (!x.code) console.error(x); const la = document.getElementById('souci-code'); if (la) la.textContent = X.dire(x); } finally { b.disabled = false; }
    });
    addEventListener('storage', (e) => { if (e.key !== cle() || !M.P || M.coteMJ) return; const l = lire(); if (!l && L) { arreter(); L = null; pose = null; M.P.groupe = null; if (!X.occupe()) M.dessiner(); } else if (l) { L = l; aPoser = true; essayerDePoser(); } });
    /** Venu par le lien du MJ, avec ce personnage choisi sur l'accueil : on entre tout de suite. */
    async function repondre() {
        const i = window.Partage.invitation(); if (!i || M.coteMJ || !F.id || !M.P || i.perso !== F.id) return;
        if (L || M.P.groupe) { window.Partage.oublier(); M.outils.annoncer('Déjà à une table', null, `${M.P.nom} joue à la table « ${M.P.groupe?.nom || L.nom} ». Quitte-la d’abord, puis rouvre l’invitation.`); return M.dessiner(); }
        try { await entrer(i.code); window.Partage.oublier(); M.outils.annoncer(`Tu es à la table « ${L.nom} »`, null, 'Ton MJ peut lire ta fiche. Toi seul peux la changer.'); }
        catch (x) { if (!x.code) console.error(x); if (x.code !== 'RESEAU') window.Partage.oublier(); M.outils.annoncer('Tu n’es pas entré à la table', null, X.dire(x)); } M.dessiner();
    }
    addEventListener('load', () => setTimeout(async () => { await retrouver(); await repondre(); }, 1200));

    M.geste = (g) => { if (!M.P.groupe?.enLigne || V.mj) return false; geste(g); return true; };
    M.ligneJoueur = { id: () => L?.id, nom: () => L?.moi, rejoindre, garder, actif: () => !!L };
})();
