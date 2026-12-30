// Le menu de la fiche et de l'écran du MJ : le même qu'à l'accueil, une page à gauche avec ses rubriques.
// Son habillage vient de ../style-menu.css. Chaque réglage s'applique tout de suite.
(function () {
    const { V, esc } = M, F = window.FICHE;
    // Mêmes fonds et mêmes noms qu'à l'accueil (cosmetics.js) : le choix vaut pour tout le site.
    const FONDS = [['cuir', 'Comme le thème'], ['velin', 'Vélin'], ['carte', 'Vieille carte'], ['bois', 'Table de taverne'], ['pierre', 'Donjon'], ['foret', 'Sous-bois'], ['nuit', 'Ciel étoilé'], ['braise', 'Braises'], ['encre', 'Papier marbré']];
    const DESSINS = { affichage: 'couleurs', sauvegardes: 'coffre' };
    const svg = (n) => window.Icones.menu(DESSINS[n] || n);
    const lire = () => { try { return JSON.parse(localStorage.getItem('bb-fiche-options')) || {}; } catch { return {}; } };
    const noter = (plus) => localStorage.setItem('bb-fiche-options', JSON.stringify(Object.assign(lire(), plus)));
    const systeme = matchMedia('(prefers-color-scheme: dark)');
    const theme = () => localStorage.getItem('dnd-theme-mode') || (localStorage.getItem('dnd-theme-darkmode') === 'true' ? 'sombre' : 'clair');
    const sombre = () => theme() === 'sombre' || (theme() === 'auto' && systeme.matches);
    const taille = () => { const t = parseInt(localStorage.getItem('dnd-theme-texte'), 10); return t >= 90 && t <= 130 ? t : 100; };

    const dyslexie = () => localStorage.getItem('dnd-theme-dyslexie') === '1';

    /** Pose les réglages gardés sur cet appareil. Appelé à l'ouverture, puis à chaque changement. */
    M.appliquerReglages = () => {
        const o = lire(); V.fond = Math.max(0, M.FONDS.indexOf(localStorage.getItem('dnd-bg-style') || 'cuir')); V.effets = o.effets !== false; V.tableau = !!o.tableau;
        document.body.classList.toggle('theme-dark', sombre()); document.documentElement.style.fontSize = taille() === 100 ? '' : taille() + '%';
        document.documentElement.classList.toggle('police-dyslexie', dyslexie());
    };
    systeme.addEventListener('change', () => { M.appliquerReglages(); M.dessiner(); });

    // ---------- Les rubriques ----------
    const ligne = (titre, aide = '') => `<span>${titre}${aide ? `<small>${aide}</small>` : ''}</span>`;
    /** Une ligne qui mène ailleurs : le menu se ferme, puis la fenêtre s'ouvre. */
    const action = (attr, titre, aide) => `<button type="button" class="mn-ligne mn-action" data-part="1" ${attr}>${ligne(titre, aide)}</button>`;
    const choix = (nom, titre, aide, liste, actuel) => `<div class="mn-ligne">${ligne(titre, aide)}<span class="mn-choix" role="radiogroup" aria-label="${titre}">${liste.map(([v, t]) => `<button type="button" role="radio" data-regle="${nom}" data-v="${v}" aria-checked="${v === actuel}" class="${v === actuel ? 'is-on' : ''}">${t}</button>`).join('')}</span></div>`;
    const coche = (nom, titre, aide, on) => `<label class="mn-ligne">${ligne(titre, aide)}<input type="checkbox" data-regle="${nom}"${on ? ' checked' : ''}></label>`;
    const edition = (qui) => choix('edition', qui, 'La fiche, la recherche et l’impression les suivent.', [['5e', '5e'], ['5.5e', '5.5e']], M.edition);

    const RUBRIQUES = {
        perso: () => M.coteMJ ? action('data-inviter="1"', 'Inviter mes joueurs', 'Un lien ou un QR code pour rejoindre ta table') + action('data-m="regler"', 'Régler la table', 'Son nom, son code, ce que les joueurs se montrent') + action('data-table="liste"', 'Changer de table', 'En ouvrir une autre, en créer, en supprimer') + edition('Ses règles')
            : action('data-partager="fiche"', 'Partager la fiche', 'Un lien : un ami la lit, sans compte') + edition('Ses règles')
            + (F.copie() ? `<h3>En cas de souci</h3>${action('data-c="secours"', 'Copie de secours', 'Voir ce qui a changé aujourd’hui, et revenir en arrière')}` : ''),
        affichage: () => choix('theme', 'Thème', theme() === 'auto' ? `Suit ton appareil : en ce moment, ${sombre() ? 'cuir' : 'papier'}.` : `Toujours en ${sombre() ? 'cuir' : 'papier'}.`, [['clair', 'Papier'], ['sombre', 'Cuir'], ['auto', 'Auto']], theme())
            + choix('texte', 'Taille du texte', '', [['90', 'Petit'], ['100', 'Normal'], ['115', 'Grand'], ['130', 'Énorme']], String(taille()))
            + coche('dyslexie', 'Police pour la dyslexie', 'Des lettres plus faciles à distinguer', dyslexie())
            + (M.coteMJ ? '' : `<h3>Sur la fiche</h3>${coche('effets', 'Effets des états', 'Givre du Paralysé, chaînes de l’Entravé…', V.effets)}${choix('tableau', 'La fiche', V.tableau ? 'Tout est visible d’un coup' : 'Une partie à la fois', [['', 'En onglets'], ['1', 'Sur une seule page']], V.tableau ? '1' : '')}`)
            + `<h3>Le fond du site</h3><div class="mn-cartes" role="radiogroup" aria-label="Fond de page">${FONDS.map(([f, nom]) => { const on = M.FONDS[V.fond] === f; return `<button type="button" role="radio" class="bb-carte${on ? ' is-on' : ''}" data-regle="fond" data-v="${f}" aria-checked="${on}"><span class="mn-apercu" style="background-image:url('../IMG/fonds/${f === 'cuir' && !sombre() ? 'velin' : f}.webp')"></span>${nom}</button>`; }).join('')}</div><p class="mn-aide">Ces réglages ne valent que pour cet appareil.</p>`,
        des: () => action('data-mes-des="1"', 'Choisir mes dés', 'Leur matière, leur couleur, leur qualité'),
        imprimer: () => window.MenuImprimer.html(M.coteMJ ? '' : F.id),
        sauvegardes: () => window.MenuImprimer.html(F.id, 'sauvegardes') + '<h3>En ajouter un</h3>' + action('data-c="importer"', 'Importer un personnage'),
        aide: () => '<div class="menu-aide"></div><h3>Informations légales</h3>' + action('data-legal-open="mentions"', 'Qui fait ce site') + action('data-legal-open="confidentialite"', 'Ce que deviennent tes données') + action('data-legal-open="cgu"', 'Conditions d’utilisation'),
        compte: () => M.ligne.connecte() ? `<div class="mn-ligne">${ligne('Connecté avec', esc(M.ligne.adresse()))}</div>${action('data-mon-compte="donnees"', 'Télécharger mes données', 'Tout ce que le site garde sur toi, dans un fichier')}<div class="mn-boutons"><button type="button" class="bb-btn" data-mon-compte="deconnecter">Se déconnecter</button><button type="button" class="bb-lien danger" data-mon-compte="supprimer">Supprimer mon compte</button></div>`
            : '<p>Tu n’es pas connecté : tes personnages restent sur cet appareil.</p>' + action('data-h="accueil"', 'Me connecter', 'À l’accueil')
    };
    const TITRES = { perso: M.coteMJ ? 'La table' : 'Ce personnage', affichage: 'Apparence', des: 'Dés', imprimer: 'Imprimer', sauvegardes: 'Sauvegardes', aide: 'Aide et infos', compte: 'Mon compte' };
    const ALLER = [['data-h="accueil"', 'maison', 'Accueil'], ...(M.coteMJ ? [['data-partout', 'loupe', 'Chercher']] : []), ['data-vers="regles"', 'livre', 'Règles du jeu'], ['data-vers="contenu"', 'plume', 'Mon contenu'], ...(M.coteMJ ? [] : [['data-vers="mj"', 'mj', 'Écran du MJ']])];
    const SITE = [['data-raccourcis', 'clavier', 'Raccourcis clavier'], ['data-installer', 'appli', 'Sur téléphone']];
    const EN_BAS = ['compte', 'aide'];          // après « Aller à » : on y va rarement

    const boite = document.createElement('dialog'); boite.id = 'menu-fiche'; boite.className = 'mn bb'; boite.setAttribute('aria-label', 'Options'); document.body.append(boite);
    let ici = 'perso';
    const titre = () => ici === 'perso' ? esc(M.coteMJ ? M.tableMJ() : M.P.nom) : TITRES[ici];
    const remplir = () => { boite.querySelector('.mn-page').innerHTML = `<section class="mn-rubrique"><h2>${titre()}</h2>${RUBRIQUES[ici]()}</section>`; if (ici === 'aide') remplirAide(); };
    /** Les visites et la recherche (../aide.js) ; à la fin d'une visite, le menu se rouvre ici. */
    const remplirAide = () => M.chargerVisite().then(() => { const b = boite.querySelector('.menu-aide'); if (b) window.Aide.remplir(b, { fermer: () => boite.close(), rouvrir: () => { M.ouvrirMenu(); montrer('aide', true); }, role: M.coteMJ ? 'mj' : 'joueur' }); }).catch(() => {});
    function montrer(nom, entrer) {
        ici = nom; boite.dataset.vue = entrer ? 'rubrique' : 'liste'; remplir(); boite.querySelector('.mn-page').scrollTop = 0;
        boite.querySelectorAll('[data-rubrique]').forEach(b => { const on = b.dataset.rubrique === nom; b.classList.toggle('is-on', on); if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
    }
    const bouton = (k) => `<button type="button" data-rubrique="${k}">${svg(k)}${TITRES[k]}</button>`, lien = ([a, d, t]) => `<button type="button" data-part="1" ${a}>${svg(d)}${t}</button>`;
    M.ouvrirMenu = () => {
        const rubriques = Object.keys(RUBRIQUES).filter(k => !(M.coteMJ && (k === 'sauvegardes' || k === 'perso' && !M.P.groupe)));
        boite.innerHTML = `<header class="mn-tete"><button type="button" class="bb-lien mn-retour">← Options</button><h2>Options</h2><button type="button" class="mn-fermer" aria-label="Fermer les options">${svg('fermer')}</button></header>
            <nav class="mn-liste" aria-label="Rubriques">${rubriques.filter(k => !EN_BAS.includes(k)).map(bouton).join('')}<h3>Aller à</h3>${ALLER.map(lien).join('')}<h3 class="mn-bas">Le site</h3>${SITE.map(lien).join('')}${EN_BAS.map(bouton).join('')}<div class="mn-signature">Bones &amp; Blades, forgé dé après dé</div></nav><div class="mn-page"></div>`;
        montrer(rubriques[0], false); boite.showModal(); boite.querySelector('.mn-fermer').focus({ preventScroll: true });
    };

    const REGLER = {
        theme: (v) => { localStorage.setItem('dnd-theme-mode', v); localStorage.setItem('dnd-theme-darkmode', String(sombre())); if (localStorage.getItem('dnd-bg-style') === 'velin') localStorage.removeItem('dnd-bg-style'); },      // le papier et le cuir vont avec le thème
        texte: (v) => { if (v === '100') localStorage.removeItem('dnd-theme-texte'); else localStorage.setItem('dnd-theme-texte', v); },
        dyslexie: (v) => { if (v) localStorage.setItem('dnd-theme-dyslexie', '1'); else localStorage.removeItem('dnd-theme-dyslexie'); },
        fond: (v) => { if (v === 'cuir') localStorage.removeItem('dnd-bg-style'); else localStorage.setItem('dnd-bg-style', v); }, effets: (v) => noter({ effets: v }), tableau: (v) => noter({ tableau: !!v }), edition: (v) => { M.edition = v; }
    };
    function regler(nom, v) {
        REGLER[nom](v); M.appliquerReglages(); M.dessiner(); if (!['effets', 'dyslexie'].includes(nom)) { remplir(); boite.querySelector(`[data-regle="${nom}"][data-v="${v}"]`)?.focus({ preventScroll: true }); }
    }
    // Les pages légales se lisent ici, dans une fenêtre (../legal.js) : on ne quitte pas la fiche.
    const poser = (balise, plus) => new Promise((bon, rate) => { const e = Object.assign(document.createElement(balise), plus); e.onload = bon; e.onerror = () => { e.remove(); rate(Error('chargement')); }; document.head.append(e); });
    let legal = null;
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-legal-open]'); if (!b) return;
        try { await (legal = legal || Promise.all([poser('link', { rel: 'stylesheet', href: '../style-legal.css' }), poser('script', { src: '../legal.js' })])); window.Legal.open(b.dataset.legalOpen); }
        catch { legal = null; M.outils.annoncer('Cette page ne s’ouvre pas', null, 'Vérifie ta connexion, puis réessaie.'); }
    });
    window.MenuImprimer.brancher(boite, (quoi, id) => { boite.close(); M.atelier(quoi, id); });
    boite.addEventListener('change', (e) => { if (e.target.type === 'checkbox') regler(e.target.dataset.regle, e.target.checked); });
    /** Règles, contenu, compte : ces pages sont à côté. En sortir ramène ici (voir « aller » dans ../menu.js). */
    function partir(ou, adresse = '') {
        F.garder(); if (ou === 'mj') { location.href = './?mj=1'; return; }
        localStorage.setItem('dnd-srd-edition', M.edition === '5e' ? '2014' : '2024');
        try { sessionStorage.setItem('bb-ou-j-etais', JSON.stringify({ id: F.id, onglet: V.onglet, ouverts: [...V.ouverts], y: scrollY })); } catch { /* on reviendra en haut */ }
        location.href = `../?aller=${ou}&retour=${M.coteMJ ? 'mj:' + (M.P.groupe ? M.tableId() : '') : encodeURIComponent(F.id)}${adresse}`;
    }
    M.partir = partir;
    /** De retour : le même onglet, les mêmes lignes ouvertes, à la même hauteur. */
    M.reprendre = () => {
        let x = null; try { x = JSON.parse(sessionStorage.getItem('bb-ou-j-etais')); sessionStorage.removeItem('bb-ou-j-etais'); } catch { /* rien à reprendre */ }
        if (!x || x.id !== F.id) return; V.onglet = x.onglet; x.ouverts.forEach(o => V.ouverts.add(o)); M.dessiner(); scrollTo(0, x.y);
        // Les lettres arrivent parfois après : la page s'allonge, on se replace si personne n'a encore bougé.
        const la = scrollY; document.fonts.ready.then(() => { if (scrollY === la) scrollTo(0, x.y); });
    };
    boite.addEventListener('click', (e) => {
        if (e.target === boite && e.clientX > boite.getBoundingClientRect().right) return boite.close();       // un clic à côté ferme
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
        if (b.classList.contains('mn-fermer')) return boite.close();
        if (b.classList.contains('mn-retour')) { boite.dataset.vue = 'liste'; return boite.querySelector('.mn-liste .is-on').focus({ preventScroll: true }); }
        if (d.rubrique) return montrer(d.rubrique, true);
        if (d.regle) return regler(d.regle, d.v);
        if (d.part) boite.close();          // la suite (data-c, data-m, data-jets…) est écoutée par la page
        if (d.monCompte) { boite.close(); M.atelier(d.monCompte); }
        if (d.vers) partir(d.vers);
    });
})();
