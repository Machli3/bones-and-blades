// =====================================================
// vitrine.js — la page d'accueil publique
//
// Ce que voit un visiteur sans compte : les règles, un lanceur de dés, la fiche en
// photos, un combat d'essai, les questions. Le balisage vit dans index.html (lisible
// par les moteurs de recherche, affiché avant les scripts), le style dans
// style-vitrine.css ; ce fichier rend la page vivante. La visite guidée est dans visite.js.
// Qui la voit : le script de démarrage en décide (Demarrage.ecranVisiteur).
//
// Rien n'est enregistré. Les dés sont de simples tirages, sans 3D : la page reste
// légère sur les petits ordinateurs. Ce qui a besoin du reste du site attend `pret()`.
// =====================================================
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);

    /** `fn` quand les scripts de la page sont là (auth.js, charger.js…). */
    function pret(fn) {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fn(), { once: true });
        else fn();
    }

    /** Change d'écran. Avant auth.js, on bascule à la main les écrans du visiteur. */
    function aller(id) {
        if (typeof window.navTo === 'function') { window.navTo(id); return; }
        ['loading-screen', 'vitrine-screen', 'login-screen'].forEach(s => {
            const el = $(s);
            if (el) el.classList.toggle('hidden', s !== id);
        });
    }

    function versConnexion(onglet) {
        aller('login-screen');
        if (window.AuthEcran) window.AuthEcran.onglet(onglet);
        const suite = () => {
            if (window.AuthEcran) window.AuthEcran.onglet(onglet);
            const champ = $(onglet === 'inscription' ? 'signup-email' : 'signin-email');
            if (champ) champ.focus({ preventScroll: true });
        };
        if (window.AuthEcran && window.AuthEcran.pret) { suite(); return; }
        // Le formulaire est à l'écran, mais auth.js ne l'a pas encore branché : ses
        // boutons patientent, plutôt que d'avaler un clic sans rien faire.
        const boutons = ['btn-signin', 'btn-signup', 'btn-send-reset'].map($).filter(Boolean);
        boutons.forEach(b => { b.disabled = true; b.setAttribute('aria-busy', 'true'); });
        document.addEventListener('auth:pret', () => {
            boutons.forEach(b => { b.disabled = false; b.removeAttribute('aria-busy'); });
            suite();
        }, { once: true });
    }

    function versVitrine() {
        aller('vitrine-screen');
        window.scrollTo(0, 0);
        const titre = $('vit-titre');
        if (titre) titre.focus({ preventScroll: true });
    }

    const page = $('vitrine-screen');
    const tous = (s) => [...page.querySelectorAll(s)];
    const de = (faces) => 1 + Math.floor(Math.random() * faces);
    const signe = (n) => (n < 0 ? '−' : '+') + Math.abs(n);
    const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const presser = (selecteur, cle, valeur) => tous(selecteur).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[cle] === valeur)));
    /** Rejoue une petite animation CSS. */
    function animer(el, classe) { el.classList.remove(classe); void el.getBoundingClientRect(); el.classList.add(classe); }
    const rate = () => { if (window.showAppToast) window.showAppToast('Ça n’a pas pu se charger. Vérifie ta connexion, puis réessaie.', 'erreur'); };

    // ---------- Les règles ----------
    let edition = '5.5e', etat = '';
    const etats = {};                   // édition -> promesse des états, lus dans les règles du site

    const adresse = (suite) => `#/regles/${edition}${suite ? '/' + suite : ''}`;
    function majRegles() {
        tous('[data-ed]').forEach(b => { const on = b.dataset.ed === edition; b.setAttribute('aria-pressed', String(on)); b.classList.toggle('bb-btn-plein', on); });
        tous('[data-suite]').forEach(l => { l.setAttribute('href', adresse(l.dataset.suite)); });
        // Le livre de 2014 n'a ni chapitre « sac », ni glossaire.
        tous('[data-seul]').forEach(l => { l.hidden = l.dataset.seul !== edition; });
        tous('[data-nb5]').forEach(n => { n.textContent = edition === '5e' ? n.dataset.nb5 : n.dataset.nb55; });
        majEtat();
    }
    function lireEtats() {
        const voulue = edition;
        if (!etats[voulue]) {
            etats[voulue] = fetch(`data/srd/${voulue === '5e' ? '2014' : '2024'}/fr/conditions.json`).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(j => j.entries || j);
            etats[voulue].catch(() => { delete etats[voulue]; });
        }
        return etats[voulue];
    }
    async function majEtat() {
        presser('[data-etat]', 'etat', etat);
        const boite = $('vit-effet'), nom = etat, ed = edition;
        if (!nom) { boite.textContent = ''; return; }
        try {
            const x = (await lireEtats()).find(e => e.name === nom);
            if (nom !== etat || ed !== edition || !x) return;       // on a touché autre chose entre-temps
            // L'épuisement de 2014 a son tableau des six niveaux : on le lit dans la page des règles.
            boite.innerHTML = `<h3>${esc(nom)}</h3>` + x.desc.slice(0, 4).map(l => `<p>${esc(l)}</p>`).join('')
                + (x.desc.length > 4 || x.table ? `<p><a class="bb-lien" href="${esc(adresse('etats/' + encodeURIComponent(nom)))}">Lire la suite</a></p>` : '');
        } catch (e) { boite.innerHTML = '<p>Son effet n’a pas pu se charger. Vérifie ta connexion, puis réessaie.</p>'; }
    }
    /** Ouvre la vraie page des règles, à cette adresse. En sortir ramène ici. */
    function ouvrirRegles(ou) {
        pret(() => {
            history.pushState(null, '', ou);
            Promise.resolve(window.RulesPage.ouvrirAdresse('vitrine-screen')).catch(rate);
        });
    }

    // ---------- Les dés ----------
    const jets = [];
    function lancer(faces) {
        const nb = Number($('vit-nb').value), bonus = Number($('vit-bonus').value), avantage = Number($('vit-avantage').value);
        const deux = faces === 20 && nb === 1 && avantage !== 0;            // avantage ou désavantage : deux d20, on en garde un
        const l = Array.from({ length: deux ? 2 : nb }, () => de(faces));
        const garde = deux ? Math[avantage > 0 ? 'max' : 'min'](...l) : l.reduce((a, x) => a + x, 0), total = garde + bonus;
        const nom = `${nb}d${faces}${bonus ? signe(bonus) : ''}`, plus = bonus ? ' ' + signe(bonus) : '';
        $('vit-total').textContent = total;
        animer($('vit-total'), 'vit-roule');
        $('vit-detail').textContent = deux ? `${l.join(' et ')} : je garde ${garde}${bonus ? ', ' + signe(bonus) : ''}.`
            : `${nom} : ${l.join(' + ')}${plus}.${faces === 20 && nb === 1 && garde === 20 ? ' 20 naturel !' : ''}`;
        jets.unshift(`${nom}${deux ? (avantage > 0 ? ', avantage' : ', désavantage') : ''} : <b>${total}</b>`);
        jets.length = Math.min(5, jets.length);
        $('vit-jets').innerHTML = jets.slice(1).map(x => `<li>${x}</li>`).join('');
    }

    // ---------- La fiche en photos ----------
    const DIT = { Combat: 'Touche une attaque : le dé roule, le bonus est déjà compté.', Sorts: 'Tes sorts en cartes, et les emplacements qui se cochent tout seuls.', Capacites: 'Tes pouvoirs, tes dons et tes maîtrises.',
        Sac: 'Tes objets, ta bourse, et la monnaie rendue sans calcul.', Carnet: 'Un livre pour tes aventures, avec tes quêtes et tes rencontres.', Personnage: 'Ton portrait, ton histoire, et une carte gagnée à chaque niveau.',
        Imprimer: 'Ta fiche imprimée, et tes sorts en cartes à découper.', mj: 'Tes tables, et les fiches de tes joueurs en lecture seule.' };
    let vue = 'Combat';
    function majVue() {
        presser('[data-vue]', 'vue', vue);
        const img = $('vit-vue'), src = `IMG/visite/${vue}-${document.body.classList.contains('theme-dark') ? 'sombre' : 'clair'}.webp`;
        if (img.getAttribute('src') !== src) { img.closest('figure').classList.remove('est-absente'); img.src = src; }
        img.alt = 'La fiche, partie ' + page.querySelector(`[data-vue="${vue}"]`).textContent;
        $('vit-dit').textContent = DIT[vue];
    }

    // ---------- Le combat d'essai ----------
    // Trois héros d'exemple, avec les règles de base : bonus de maîtrise selon le
    // niveau, points de vie moyens par niveau, coup critique = dés doublés.
    const HEROS = {
        Brom: { classe: 'Barbare', arme: 'Grande hache', faces: 12, degats: 3, pv: 15, parNiveau: 10, ca: 14 },
        Elowen: { classe: 'Rôdeuse', arme: 'Arc long', faces: 8, degats: 3, pv: 12, parNiveau: 8, ca: 14 },
        'Sélène': { classe: 'Magicienne', arme: 'Trait de feu', faces: 10, degats: 0, pv: 8, parNiveau: 6, ca: 12 }
    };
    const CA_GOBELIN = 13;
    let qui = 'Brom', niveau = 1, pvMax = 14, pv = 14;
    const attaque = () => 5 + Math.floor((niveau - 1) / 4);
    // Le trait de feu gagne un dé aux niveaux 5, 11 et 17 ; les autres, une deuxième attaque au niveau 5.
    const nbDes = () => (qui !== 'Sélène' ? 1 : niveau >= 17 ? 4 : niveau >= 11 ? 3 : niveau >= 5 ? 2 : 1);
    const nbCoups = () => (qui !== 'Sélène' && niveau >= 5 ? 2 : 1);

    function majGobelin() {
        $('vit-jauge').style.width = (100 * pv / pvMax) + '%';
        $('vit-pv-gob').textContent = `${pv} points de vie sur ${pvMax}`;
        $('vit-gobelin').classList.toggle('vaincu', !pv);
        $('vit-frappe').textContent = pv ? 'Frapper' : 'Encore un';
    }
    /** Un nouveau gobelin, plus solide quand le héros a du niveau. */
    function nouveauCombat(mot) { pvMax = pv = 11 + 3 * niveau; $('vit-combat').textContent = mot; majGobelin(); }
    function majHeros(mot) {
        const h = HEROS[qui];
        presser('[data-heros]', 'heros', qui);
        $('vit-niveau-dit').textContent = niveau;
        $('vit-chiffres').innerHTML = `${h.classe}, <b>${h.pv + h.parNiveau * (niveau - 1)}</b> points de vie, armure <b>${h.ca}</b>. ${h.arme} : <b>${signe(attaque())}</b> pour toucher, <b>${nbDes()}d${h.faces}${h.degats ? signe(h.degats) : ''}</b> dégâts${nbCoups() > 1 ? ', deux attaques' : ''}.`;
        nouveauCombat(mot);
    }
    function frapper() {
        if (!pv) { nouveauCombat('Un autre gobelin prend sa place.'); return; }
        const h = HEROS[qui], recit = [];
        let touche = false;
        for (let i = 0; i < nbCoups() && pv; i++) {
            const d20 = de(20), total = d20 + attaque();
            if (d20 === 1 || (d20 < 20 && total < CA_GOBELIN)) { recit.push(`Tu fais ${total} : raté, il fallait ${CA_GOBELIN}.`); continue; }
            let degats = h.degats;
            for (let k = 0; k < nbDes() * (d20 === 20 ? 2 : 1); k++) degats += de(h.faces);
            pv = Math.max(0, pv - degats); touche = true;
            recit.push(`${d20 === 20 ? 'Coup critique !' : `Tu fais ${total} : touché.`} ${degats} dégâts.`);
        }
        $('vit-combat').textContent = recit.join(' ') + (pv ? '' : ' Le gobelin tombe !');
        majGobelin();
        $('vit-gobelin').classList.remove('touche');
        if (touche && pv) animer($('vit-gobelin'), 'touche');
    }

    // ---------- Les gestes ----------
    const calme = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const visiter = (role) => pret(() => window.charger('visite').then(() => window.Visite.decouvrir(role, { compte: () => versConnexion('inscription') })).catch(rate));
    const ficheVierge = () => pret(() => window.PrintSheet.demander({ vierge: true, edition }).catch(rate));

    // « Retour à l'accueil » vit sur la page de connexion : on écoute tout le document.
    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('[data-vitrine]');
        if (!b) return;
        if (b.dataset.vitrine === 'decouvrir') versVitrine();
        else if (b.dataset.vitrine === 'vierge') ficheVierge();
        else versConnexion(b.dataset.vitrine);
    });
    page.addEventListener('click', (e) => {
        const lien = e.target.closest('a[href^="#/regles"]');
        if (lien) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); ouvrirRegles(lien.getAttribute('href')); return; }
        const b = e.target.closest('button');
        if (!b) return;
        const d = b.dataset;
        if (d.descendre) $(d.descendre).scrollIntoView({ behavior: calme() ? 'auto' : 'smooth' });
        else if (d.ed) { edition = d.ed; majRegles(); }
        else if (d.etat) { etat = etat === d.etat ? '' : d.etat; majEtat(); }
        else if (d.de) lancer(Number(d.de));
        else if (d.vue) { vue = d.vue; majVue(); }
        else if (d.heros) { qui = d.heros; majHeros('Le gobelin revient. À toi.'); }
        else if (d.visiter) visiter(d.visiter);
        else if (b.id === 'vit-frappe') frapper();
    });
    $('vit-cherche').addEventListener('submit', (e) => {
        e.preventDefault();
        const mot = $('vit-mot').value.trim();
        if (mot) ouvrirRegles(adresse('recherche/' + encodeURIComponent(mot))); else $('vit-mot').focus();
    });
    $('vit-niveau').addEventListener('input', (e) => { niveau = Number(e.target.value); majHeros('Niveau changé : tout est recalculé.'); });

    // Au retour arrière, le navigateur peut avoir gardé la position du curseur.
    niveau = Number($('vit-niveau').value) || 1;
    majRegles(); majVue(); majHeros('Il te regarde. À toi.');
    pret(() => tous('[data-ico]').forEach(i => { i.innerHTML = window.Icones.svg(i.dataset.ico) || window.Icones.svg('Parchemin'); }));
    // Le thème change (réglage de l'appareil) : les photos aussi.
    new MutationObserver(majVue).observe(document.body, { attributes: true, attributeFilter: ['class'] });

    window.Vitrine = { versVitrine };
})();
