// Les tables de jeu, gardées sur cet appareil (« dnd-table-mj » pour la première, « dnd-table-mj_… » pour les autres).
// Le MJ les ouvre avec « ?mj=1&table=… » ; sans nom de table, il choisit dans sa liste (mj-tables.js).
// Un joueur est un personnage de cet appareil, une fiche exportée par un ami, un ami en ligne (ligne-mj.js), ou quelques chiffres écrits à la main.
// Ici on ne fait que LIRE les fiches : rien de ce que fait le MJ n'écrit dans un personnage.
(function () {
    const F = window.FICHE, { V } = M, RACINE = 'dnd-table-mj', PREMIERE = 'principale', adresse = new URLSearchParams(location.search); M.coteMJ = adresse.has('mj');
    let CLE = RACINE;      // la clé de la table ouverte
    const cleDe = (id) => id === PREMIERE ? RACINE : RACINE + '_' + id, idDe = (cle) => cle === RACINE ? PREMIERE : cle.slice(RACINE.length + 1), estTable = (k) => k === RACINE || k.startsWith(RACINE + '_');
    const clone = (x) => JSON.parse(JSON.stringify(x)), occupe = () => F.pause || V.lecture || document.querySelector('dialog[open]');
    const neuve = () => ({ version: 1, nom: 'Ma table', edition: localStorage.getItem('dnd-srd-edition') === '2024' ? '5.5e' : '5e', code: '', seance: null, permis: { pv: true, etats: true }, notes: '', joueurs: [], ordre: [], round: 1, tour: 0, lance: false, butin: { pieces: {}, objets: [], parts: {}, accords: {} }, envois: [], banque: [], rencontres: [] });
    const lire = () => { try { const t = JSON.parse(localStorage.getItem(CLE)); return t && Array.isArray(t.joueurs) ? Object.assign(neuve(), t) : null; } catch { return null; } };
    /** Toutes les tables, la dernière ouverte en premier. */
    M.tables = () => Object.keys(localStorage).filter(estTable).map(k => { try { const t = JSON.parse(localStorage.getItem(k)); return t && Array.isArray(t.joueurs) ? Object.assign(neuve(), t, { id: idDe(k) }) : null; } catch { return null; } }).filter(Boolean).sort((a, b) => (b.ouverte || 0) - (a.ouverte || 0));
    M.tableId = () => idDe(CLE);
    M.creerTable = (nom, edition, plus) => { const id = Date.now().toString(36); try { localStorage.setItem(cleDe(id), JSON.stringify({ ...neuve(), nom, edition, ouverte: Date.now(), ...plus })); return id; } catch { M.outils.annoncer('La table n’a pas été créée', null, 'La mémoire du navigateur est pleine.'); return ''; } };
    /** Si c'est la table ouverte, on la lâche d'abord : sans cela elle s'enregistrerait de nouveau en partant. */
    M.supprimerTable = (id) => { M.ligneMJ?.supprimer(id); if (M.P.groupe && cleDe(id) === CLE) lacher(); localStorage.removeItem(cleDe(id)); };
    function lacher() { M.P.groupe = null; history.replaceState(history.state, '', 'index.html?mj=1&table='); }
    function ecrire(texte) { try { localStorage.setItem(CLE, texte); return true; } catch { M.outils.annoncer('La table n’a pas été gardée', null, 'La mémoire du navigateur est pleine. Allège une image, puis réessaie.'); M.dessiner(); return false; } }

    // ---------- Lire la fiche d'un joueur ----------
    /** Charge sa fiche à la place de celle qui est ouverte. Rend de quoi tout remettre comme avant, ou rien si elle n'existe plus. */
    F.emprunter = (j) => {
        const avant = { P: M.P, edition: M.edition, portrait: M.portrait, album: M.album }, id = F.id; let ok = false;
        try { F.id = j.genre === 'ici' ? j.id : 'fichier'; F.source = j.genre === 'ici' ? null : j.data; ok = j.genre !== 'main' && F.lire(); } catch (e) { console.error('[table] fiche illisible', e); } finally { F.id = id; F.source = null; }
        const rendre = () => { Object.assign(M, avant); }; if (!ok) rendre(); return ok && rendre;
    };
    M.avecFiche = (nom, fn) => { const rendre = F.emprunter(M.joueur(nom)); if (!rendre) return null; try { return fn(M.P); } finally { rendre(); } };
    M.joueur = (nom) => M.P.groupe.joueurs.find(j => j.nom === nom);
    /** Ce que la table montre d'un joueur : son état du moment, relu dans sa fiche. */
    function resume(j) {
        if (j.genre === 'main') return { ...j, etats: [], fiche: { ca: j.ca, init: j.init, passive: j.passive } };
        const rendre = F.emprunter(j); if (!rendre) return { ...j.vu, nom: j.nom, partage: j.partage, absent: true };      // un joueur en ligne : sa fiche est encore en route
        try { const P = M.P, v = (k) => M.val(k).total; j.vu = { qui: M.direClasse(P), pv: P.pv, max: v('pvmax'), etats: P.etats.slice(), fiche: { ca: v('ca'), init: v('init'), passive: v('passive'), niveau: P.niveau } }; j.nomFiche = P.nom; } catch (e) { console.error('[table] fiche illisible', e); rendre(); return { qui: '', pv: 0, max: 1, etats: [], ...j.vu, nom: j.nom, partage: j.partage, absent: true }; } finally { rendre(); }
        return { ...j.vu, nom: j.nom, partage: j.partage };
    }
    /** Deux joueurs ne portent jamais le même nom à la table : c'est lui qui les distingue. */
    M.nomLibre = (nom, joueurs) => { const base = String(nom || '').replace(/\//g, ' ').trim() || 'Sans nom', pris = (n) => ['moi', 'table'].includes(n.toLowerCase()) || joueurs.some(j => j.nom === n); let n = base, k = 2; while (pris(n)) n = `${base} ${k++}`; return n; };

    /** Remplace un nom par un autre partout où la table s'en sert. */
    M.renommerJoueur = renommer;
    function renommer(g, de, a) {
        const cle = (o) => { if (o && de in o) { o[a] = o[de]; delete o[de]; } };
        g.envois.forEach(e => { if (e.a === de) e.a = a; }); g.butin.objets.forEach(o => cle(o.pris)); cle(g.butin.parts); cle(g.butin.accords);
    }
    function relire(g) {
        g.allies = g.joueurs.map(resume);
        // Un joueur a changé de nom sur sa fiche : la table suit.
        g.joueurs.forEach((j, i) => { if (j.genre === 'ligne' || !j.nomFiche || j.nomFiche === j.nomConnu) return; if (j.nomConnu) { const n = M.nomLibre(j.nomFiche, g.joueurs.filter(x => x !== j)); renommer(g, j.nom, n); g.ordre.forEach(o => { if (o.nom === j.nom && !o.max) o.nom = n; }); j.nom = g.allies[i].nom = n; } j.nomConnu = j.nomFiche; });
        return g;
    }
    M.relireJoueurs = () => relire(M.P.groupe);

    // ---------- Côté MJ ----------
    M.demarrerMJ = () => {
        F.id = 'fichier'; F.source = { 'dnd-sheet-char-name': 'MJ' }; F.lire(); F.source = null; F.id = '';      // une fiche vide, pour les dés
        // Une seule table : on y entre. Plusieurs, ou aucune : le MJ choisit.
        const L = M.tables(), voulue = adresse.has('table') ? adresse.get('table') : L.length === 1 ? L[0].id : ''; V.mj = true; if (voulue) CLE = cleDe(voulue);
        const t = voulue && lire(); if (!t) { M.P.groupe = null; V.mjPage = 'tables'; M.dessiner(); M.ligneMJ.chercherAilleurs(); return; }
        t.ouverte = Date.now(); M.edition = t.edition; M.portrait = ''; V.mj = true; V.mjPage = innerWidth > 960 && t.joueurs.length ? 'combat' : 'table'; M.P.banque = t.banque; delete t.banque; M.P.groupe = relire(t); dernier = ''; garderMJ();
        document.title = `${t.nom}, écran du MJ`; V.jets = M.H.jets.slice(0, 3); M.dessiner(); M.ligneMJ.demarrer();
    };
    let dernier = '';
    const surDisque = () => { const { allies, ...t } = M.P.groupe; return JSON.stringify({ ...t, edition: M.edition, banque: M.P.banque }); };
    function garderMJ() { const s = surDisque(); if (s !== dernier && ecrire(s)) { dernier = s; M.ligneMJ.bientot(900); } }

    // ---------- Côté joueur : le même personnage, ouvert sur cet appareil ----------
    let vuGroupe = null;
    const moi = (t) => t?.joueurs.find(j => j.genre === 'ici' && j.id === F.id);
    function rejoindre() {
        if (M.ligneJoueur?.rejoindre()) { vuGroupe = null; return; }      // une table en ligne passe devant celles de cet appareil
        CLE = cleDe(M.tables().find(moi)?.id || PREMIERE);      // la table où il joue ; s'il est à plusieurs, la dernière ouverte
        const t = lire(), j = moi(t); vuGroupe = null; if (!j) { M.P.groupe = null; if (V.onglet === 'groupe' && !M.ligne.connecte()) V.onglet = 'combat'; return; }
        const g = { nom: t.nom, code: t.code, seance: t.seance, permis: t.permis, partage: j.partage, round: t.round, tour: t.tour, lance: t.lance, ordre: t.ordre, butin: t.butin, envois: t.envois };
        renommer(g, j.nom, 'moi'); g.ordre.forEach(o => { if (o.nom === j.nom && !o.max) o.moi = true; }); g.allies = t.joueurs.filter(x => x !== j).map(resume); V.seanceVue = j.seanceVue; M.P.groupe = g; vuGroupe = JSON.stringify(g) + V.seanceVue; M.recevoirAccords();
    }
    function garderJoueur() {
        const g = M.P.groupe, s = JSON.stringify(g) + V.seanceVue; if (vuGroupe === null || s === vuGroupe) return; const t = lire(), j = moi(t); if (!j) { M.P.groupe = null; vuGroupe = null; return; }
        if (!g) { M.oterJoueur(t, j.nom); vuGroupe = null; }
        else { const h = clone(g); renommer(h, 'moi', j.nom); h.ordre.forEach(o => { if (o.moi) { o.nom = j.nom; delete o.moi; } }); Object.assign(t, { round: h.round, tour: h.tour, lance: h.lance, ordre: h.ordre, butin: h.butin, envois: h.envois }); j.partage = h.partage; j.seanceVue = V.seanceVue; vuGroupe = s; }
        ecrire(JSON.stringify(t));
    }
    M.oterJoueur = (t, nom) => {
        t.joueurs = t.joueurs.filter(j => j.nom !== nom); const i = t.ordre.findIndex(o => o.nom === nom && !o.max); if (i >= 0) { t.ordre.splice(i, 1); if (i < t.tour) t.tour--; if (t.tour >= t.ordre.length) t.tour = 0; }
        t.butin.objets.forEach(o => { if (o.pris) delete o.pris[nom]; }); if (t.butin.parts) delete t.butin.parts[nom]; if (t.butin.accords) delete t.butin.accords[nom]; t.envois = t.envois.filter(e => e.a !== nom);
    };

    // ---------- Garder et relire ----------
    const ouvrir = F.ouvrir, garder = F.garder;
    F.ouvrir = () => { const ok = ouvrir(); if (ok) rejoindre(); return ok; };
    F.garder = () => { garder(); if (!M.coteMJ && M.ligneJoueur?.actif()) { if (M.P && !F.pause && !V.lecture && !document.getElementById('fenetre').open) M.ligneJoueur.garder(); return; } if (F.pause || V.lecture || !M.P?.groupe && vuGroupe === null) return; if (M.coteMJ) garderMJ(); else if (!document.getElementById('fenetre').open) garderJoueur(); };
    addEventListener('pagehide', () => F.garder()); document.addEventListener('visibilitychange', () => { if (document.hidden) F.garder(); });
    // L'autre côté de la table, ou la fiche d'un joueur, vient de changer dans un autre onglet.
    let attente = 0;
    addEventListener('storage', (e) => {
        const table = !!e.key && (M.coteMJ && M.P?.groupe ? e.key === CLE : estTable(e.key)); if (!e.key || !M.P || !(table || (M.P.groupe?.joueurs || []).some(j => j.genre === 'ici' && e.key.startsWith(j.id + '_')))) return;
        clearTimeout(attente); attente = setTimeout(function suite() {
            if (occupe()) { attente = setTimeout(suite, 800); return; }
            if (!M.coteMJ) rejoindre(); else if (!M.P.groupe) { /* la liste se redessine */ } else if (table) { const t = lire(); if (!t) { lacher(); M.dessiner(); return; } M.P.banque = t.banque; delete t.banque; M.P.groupe = relire(t); dernier = surDisque(); } else M.relireJoueurs();
            M.dessiner();
        }, 200);
    });
})();
