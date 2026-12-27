// =====================================================
// rules-page.js — l'écran des règles
//
// Deux parties : « Les règles » (un sommaire de livre, puis des pages à lire) et
// « Monstres, objets, sorts » (des rayons qu'on trie). Écran à part entière
// (#rules-screen), affiché par window.navTo comme l'accueil et la fiche.
// Le rangement des règles vient de regles-livre.js, le tri de regles-rayons.js,
// et le texte d'une fiche de SRD.renderEntry, partagé avec la loupe de la fiche.
// =====================================================
(function () {
    'use strict';
    const { plat } = window.ReglesLivre, { RAYONS, ORDRE } = window.ReglesRayons;
    const $ = (id) => document.getElementById(id);
    const esc = (s) => window.SRD.esc(s);
    const telephone = () => window.matchMedia('(max-width: 860px)').matches;
    /** « Amis, ou Faux amis » : l'autre nom d'une création, en petit. */
    const ouNom = (e) => e.autre_nom ? ` <small class="rg-ou">ou ${esc(e.autre_nom)}</small>` : '';
    const nomRayon = (cat) => window.SRD.categoryLabel(cat);

    let built = false, lastScreen = 'home-screen';
    let vue = { v: 'sommaire' };   // ce qui est affiché : { v: sommaire | theme | regle | rayon | fiche | listes | cherche, … }
    let L = null, etats = [];      // le livre de l'édition lue, et ses états
    let tour = 0;                  // la dernière page demandée gagne
    let perime = false;            // « Mon contenu » a changé pendant qu'on était ailleurs

    // ---------- Retour en arrière ----------
    // Chaque page ouverte est notée dans l'historique du navigateur : sa flèche
    // « retour » (ou le geste du téléphone) rend la page d'avant, à la même hauteur.
    // `jeton` écarte les notes laissées par la page avant un rechargement.
    const jeton = Date.now();
    const note = () => { const r = history.state && history.state.regles; return r && r.jeton === jeton ? r : null; };
    const hauteurs = () => [$('rules-screen').scrollTop, window.scrollY];
    const remonter = (h) => { $('rules-screen').scrollTop = h ? h[0] : 0; window.scrollTo(0, h ? h[1] : 0); };
    /** Dans une longue liste, la hauteur ne suffit pas (le navigateur devine celle des lignes cachées) : on retient aussi la ligne lue. */
    /** Où est cette ligne à l'écran, sans compter une animation en cours. */
    const posee = (el) => { let y = -window.scrollY; for (let x = el; x; x = x.offsetParent) y += x.offsetTop; return y; };
    function repere() {
        const l = [...document.querySelectorAll('#rules-page .rg-livres [data-id]')].map(b => b.closest('li')), li = l.find(x => x.getBoundingClientRect().bottom > 150);
        return li ? [li.querySelector('[data-id]').dataset.id, posee(li)] : null;
    }
    async function retrouver(r) {
        remonter(r.haut);
        for (let i = 0; r.repere && i < 8; i++) {
            const b = document.querySelector(`#rules-page .rg-livres [data-id="${CSS.escape(r.repere[0])}"]`), ecart = b ? posee(b.closest('li')) - r.repere[1] : 0;
            if (Math.abs(ecart) > 1) window.scrollBy({ top: ecart, behavior: 'instant' });
            await new Promise(f => requestAnimationFrame(f));      // les lignes qui arrivent à l'écran prennent leur vraie taille
        }
    }
    // Chaque note a son adresse (adresses.js) : on peut la copier, la garder, l'ouvrir dans un autre onglet.
    const A = window.Adresses;
    const adresse = (r) => A.nue() + (r.contenu ? '' : A.regles(r.vue, r.ed, r.etat));
    const poser = (faire, r) => history[faire]({ regles: r }, '', adresse(r));
    const renoter = (plus) => { const r = note(); if (r && !r.contenu) poser('replaceState', Object.assign({}, r, plus)); };
    const reperer = () => renoter({ haut: hauteurs(), repere: repere(), vue });
    function noter(suite) {
        const ici = note();
        reperer();
        poser('pushState', Object.assign({ jeton, n: (ici ? ici.n : 0) + 1, seul: !!(ici && ici.seul), ed: window.SRD.getEdition() }, suite));
    }
    const page = (v) => [v.v, v.id, v.sous, v.cat, v.q].join('|');       // la même page, ou une autre ?
    /** Ouvre une page et la note. */
    async function aller(v) {
        noter({ vue: v });
        await afficher(v);
        if (vue === v && !v.sous) remonter();
        arriver();
    }
    /** La page qui s'ouvre se pose comme les autres du site (arrivees.js). */
    const arriver = () => window.Arrivees.page($('rules-page'));
    /** L'adresse ouverte directement (lien, nouvel onglet, page rechargée). `seul` : aucune page du site derrière elle.
     *  Rechargée, la page a gardé sa note : la liste dépliée et la hauteur reviennent. */
    function deLAdresse() {
        const a = A.lireRegles(), s = history.state || {}, avant = s.regles && !s.regles.contenu ? s.regles : null;
        if (!a || s.legal || s.contenu) return null;
        poser('replaceState', Object.assign({}, avant || { vue: a.vue, etat: a.etat }, { jeton, n: 0, seul: true, prof: 0, ed: a.ed || window.SRD.getEdition() }));
        return note();
    }
    /** Montre la page d'une note, à la hauteur où on l'a laissée. */
    async function rendre(r) {
        lireEnEdition(r.ed);
        const v = r.vue;
        await afficher(v, !!r.haut);
        if (vue !== v) return;
        if (r.haut) await retrouver(r); else if (!v.sous) remonter();
        if (r.etat && !r.haut) { const e = parNom(etats, r.etat); if (e) montrerMemo(e.id); }
    }
    // La hauteur est notée dès qu'on s'arrête de défiler : une page rechargée la retrouve.
    let arret;
    window.addEventListener('scroll', () => {
        clearTimeout(arret);
        arret = setTimeout(() => { const r = note(); if (r && !r.contenu && page(r.vue) === page(vue) && !$('rules-screen').classList.contains('hidden')) reperer(); }, 200);
    }, { passive: true });
    window.addEventListener('popstate', async () => {
        clearTimeout(arret);
        if (!built) return;
        const r = note() || deLAdresse(), visible = !$('rules-screen').classList.contains('hidden');
        if (r && r.contenu) { if ($('homebrew-screen')) window.navTo('homebrew-screen'); }
        else if (r) {
            window.navTo('rules-screen');
            if (r.ed === window.SRD.getEdition() && page(r.vue) === page(vue)) { if (r.etat) montrerMemo(r.etat); else cacherMemo(); return; }
            await rendre(r);
        }
        else if (visible) window.navTo(lastScreen);
    });
    function versContenu(type, action, id) {
        if (!window.Homebrew) return;
        noter({ contenu: true });
        window.Homebrew.open('rules-screen', type, action, id);
    }

    // ---------- Favoris et fiches consultées (LOT 6.5) ----------
    // Deux listes par appareil, hors personnage : l'étoile d'une fiche (page
    // Règles comme loupe de la fiche) et les 20 dernières fiches ouvertes.
    // Chaque entrée garde son édition : une fiche 2014 se rouvre en 2014.
    const CLE_FAVORIS = 'dnd-regles-favoris', CLE_RECENTS = 'dnd-regles-recents', MAX_RECENTS = 20;
    const lireListe = (cle) => {
        try { const v = JSON.parse(localStorage.getItem(cle) || '[]'); return Array.isArray(v) ? v.filter(x => x && x.cat && x.id) : []; }
        catch (e) { return []; }
    };
    const ecrireListe = (cle, liste) => { try { localStorage.setItem(cle, JSON.stringify(liste)); } catch (e) {} };
    const memeFiche = (a, b) => a.cat === b.cat && String(a.id) === String(b.id) && (a.ed || '') === (b.ed || '');
    const fiche = (f) => ({ cat: String(f.cat), id: String(f.id), nom: String(f.nom || ''), sub: String(f.sub || ''), ed: String(f.ed || '') });

    const Favoris = {
        liste: () => lireListe(CLE_FAVORIS),
        recents: () => lireListe(CLE_RECENTS),
        est: (f) => lireListe(CLE_FAVORIS).some(x => memeFiche(x, f)),
        /** Ajoute ou retire ; rend vrai si la fiche est désormais en favori. */
        basculer(f) {
            const liste = lireListe(CLE_FAVORIS);
            const i = liste.findIndex(x => memeFiche(x, f));
            if (i >= 0) liste.splice(i, 1); else liste.unshift(fiche(f));
            ecrireListe(CLE_FAVORIS, liste);
            document.dispatchEvent(new CustomEvent('regles:favoris', { detail: { fiche: fiche(f), favori: i < 0 } }));
            return i < 0;
        },
        consulter(f) {
            if (!f || !f.cat || !f.id) return;
            const liste = lireListe(CLE_RECENTS).filter(x => !memeFiche(x, f));
            liste.unshift(Object.assign(fiche(f), { quand: Date.now() }));
            ecrireListe(CLE_RECENTS, liste.slice(0, MAX_RECENTS));
        },
        /** Le bouton étoile d'une fiche, à poser dans son titre. */
        etoile(f) {
            const on = Favoris.est(f);
            const libelle = on ? 'Retirer des favoris' : 'Ajouter aux favoris';
            return `<button type="button" class="rw-etoile no-print" data-cat="${esc(f.cat)}" data-id="${esc(f.id)}"`
                + ` data-nom="${esc(f.nom || '')}" data-sub="${esc(f.sub || '')}" data-ed="${esc(f.ed || '')}"`
                + ` aria-pressed="${on}" aria-label="${libelle}" title="${libelle}">${on ? '★' : '☆'}</button>`;
        }
    };

    // Toutes les étoiles du site passent ici : page Règles et loupe de la fiche.
    document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('.rw-etoile');
        if (!b) return;
        e.preventDefault();
        e.stopPropagation();
        const on = Favoris.basculer({ cat: b.dataset.cat, id: b.dataset.id, nom: b.dataset.nom, sub: b.dataset.sub, ed: b.dataset.ed });
        const libelle = on ? 'Retirer des favoris' : 'Ajouter aux favoris';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.setAttribute('aria-label', libelle);
        b.title = libelle;
        b.textContent = on ? '★' : '☆';
        b.classList.remove('s-allume', 's-eteint'); void b.offsetWidth; b.classList.add(on ? 's-allume' : 's-eteint');      // l'animation repart à chaque clic
        if (window.showAppToast) window.showAppToast(on ? 'Ajouté à tes favoris' : 'Retiré de tes favoris', 'info');
    });

    // ---------- L'écran (fabriqué une seule fois) ----------
    function build() {
        if (built) return;
        built = true;
        const scr = document.createElement('div');
        scr.id = 'rules-screen';
        scr.className = 'screen-view hidden';
        scr.innerHTML = `<div class="bb rg" id="rg">
            <header class="rg-haut">
                <button type="button" class="bb-lien" id="rules-back">Quitter</button>
                <div class="rg-edition" role="group" aria-label="Édition des règles">
                    <button type="button" data-ed="2014" title="Règles 5e (2014)">5e</button><button type="button" data-ed="2024" title="Règles 5.5e (2024)">5.5e</button>
                </div>
                <div class="rg-outils"><button type="button" class="bb-lien" id="rules-homebrew" title="Tes créations : modifier, exporter">Mon contenu</button><button type="button" class="bb-btn rg-creer" id="rules-import">Importer un pack</button></div>
            </header>
            <p class="rg-note" id="rules-ed-note" hidden></p>
            <div class="rg-cherche"><label for="rules-search" id="rules-quoi">Que cherches-tu ?</label>
                <input type="search" id="rules-search" placeholder="abri, bougie, loup…" autocomplete="off"></div>
            <nav class="rg-parties" aria-label="Parties"><a data-va="sommaire">Les règles</a><a data-va="rayon">Tout le contenu</a></nav>
            <main id="rules-page"></main>
            <aside class="rg-memo" id="rules-memo" aria-live="polite" hidden></aside>
            <footer class="rg-pied" id="rules-foot"></footer>
        </div>`;
        document.body.appendChild(scr);

        $('rules-back').addEventListener('click', () => {
            const r = note();
            if (r && !r.seul) history.go(-r.n); else window.navTo(lastScreen);   // quitte les règles d'un coup
        });
        $('rules-homebrew').addEventListener('click', () => versContenu());
        // Le pack s'ajoute sans quitter les règles, puis on montre le rayon qu'il a rempli.
        $('rules-import').addEventListener('click', async () => {
            const r = await window.Packs.choisir();
            if (!r) return;
            lireEnEdition(r.ed);
            if (RAYONS[r.cat]) aller({ v: 'rayon', cat: r.cat }); else afficher(vue, true);
        });
        // En descendant, la recherche reste en haut : la feuille de style veut savoir quand on a quitté l'en-tête.
        new IntersectionObserver(([x]) => $('rg').classList.toggle('rg-descendu', !x.isIntersecting && x.boundingClientRect.top < 0)).observe(scr.querySelector('.rg-haut'));
        scr.addEventListener('click', clic);
        scr.addEventListener('keydown', (e) => { if (e.key === 'Escape') fermerMemo(); });

        let attente;
        $('rules-search').addEventListener('input', () => { clearTimeout(attente); attente = setTimeout(chercherTape, 140); });

        // De retour de « Mon contenu » : sa page sort de l'historique, et l'écran se met à jour.
        document.addEventListener('screen:change', (e) => {
            if (!['rules-screen', 'legal-screen', 'loading-screen'].includes(e.detail.id)) {
                A.titre('');
                if (A.ou() === 'regles') history.replaceState(null, '', A.nue());      // l'écran affiché n'est plus celui des règles : son adresse non plus
            }
            if (e.detail.id !== 'rules-screen') return;
            const r = note();
            if (r && r.contenu) history.back();
            else if (perime) afficher(vue, true);
            perime = false;
        });
        document.addEventListener('srd-homebrew-change', () => {
            if ($('rules-screen').classList.contains('hidden')) perime = true; else afficher(vue, true);
        });
        document.addEventListener('regles:favoris', () => { if (vue.v === 'listes' && !scr.classList.contains('hidden')) afficher(vue, true); });
    }

    function clic(e) {
        const de = (sel) => e.target.closest(sel);
        if (A.ailleurs(e)) return;
        let b = de('.rw-etoile'); if (b) return;                                   // les étoiles ont leur propre écouteur
        if ((b = de('[data-etat]'))) { e.preventDefault(); memo(b.dataset.etat); return; }
        if ((b = de('.rg-fermer'))) { fermerMemo(); return; }
        if ((b = de('[data-ed]')) && b.closest('.rg-edition')) { changerEdition(b.dataset.ed); return; }
        if ((b = de('[data-creer]'))) { versContenu(b.dataset.creer, b.dataset.action || 'nouveau', b.dataset.id); return; }
        if ((b = de('.rg-livres [aria-expanded]'))) { e.preventDefault(); deplier(b).then(() => renoter({ vue })); return; }
        if ((b = de('[data-f], [data-tri], [data-ranger]'))) { trier(b.dataset); return; }
        // Liens écrits par SRD.renderEntry : un état, une sous-classe, un sort reconnu dans le texte…
        if ((b = de('.rw-link'))) { e.preventDefault(); suivre(b.dataset.cat, b.dataset.id); return; }
        if ((b = de('[data-va]'))) {
            e.preventDefault();
            const d = b.dataset, v = { v: d.va };
            if (d.id) v.id = d.id;
            if (d.sous) v.sous = d.sous;
            if (d.va === 'rayon') v.cat = d.cat || dernierRayon;
            else if (d.cat) v.cat = d.cat;
            if (d.dans) lireEnEdition(d.dans);
            aller(v);
        }
    }
    /** Ouvre une fiche d'après sa catégorie : une règle, un état ou une fiche de rayon. */
    async function suivre(cat, id) {
        if (cat === 'conditions') { await charger(); memo(id); return; }
        if (cat === 'rules') { await charger(); const o = L.ou.get(id); aller(o ? { v: 'regle', id: o.p.id, sous: o.x === o.p.n ? '' : o.x.id } : { v: 'regle', id }); return; }
        aller({ v: 'fiche', cat, id });
    }

    // ---------- L'édition lue ----------
    /** Passe la LECTURE dans une édition — jamais le personnage (edition.js remet la sienne en partant). */
    function lireEnEdition(ed) {
        if (!ed || ed === window.SRD.getEdition()) return;
        if (window.Edition) window.Edition.consulter(ed); else window.SRD.setEdition(ed);
    }
    async function changerEdition(ed) {
        if (ed === window.SRD.getEdition()) return;
        const nom = vue.v === 'regle' && L && L.pages.get(vue.id) ? L.pages.get(vue.id).n.name : '';
        lireEnEdition(ed);
        renoter({ etat: '' });
        // La même règle dans l'autre édition, si elle existe sous ce nom.
        if (nom) {
            await charger();
            const p = [...L.pages.values()].find(x => plat(x.n.name) === plat(nom));
            if (p) vue = { v: 'regle', id: p.id };
        }
        renoter({ vue, ed });
        afficher(vue, true);
    }
    /** Quand une fiche de personnage est ouverte, on le dit : lire l'autre édition ne la change pas. */
    function habiller() {
        const ed = window.SRD.getEdition();
        $('rg').querySelectorAll('.rg-edition [data-ed]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ed === ed)));
        let perso = null;
        try { perso = localStorage.getItem('dnd-active-char'); } catch (e) {}
        const sienne = perso && window.Edition ? window.Edition.du(perso) : null, court = { 2014: '5e', 2024: '5.5e' };
        $('rules-ed-note').hidden = !sienne || sienne === ed;
        $('rules-ed-note').textContent = sienne ? `Tu lis les règles ${court[ed]}. Ton personnage, lui, joue en ${court[sienne]} : ça ne change pas.` : '';
        // Le pied de page porte l'attribution EXACTE du document (edition.js), et rien d'autre au
        // sujet de Wizards of the Coast. La mention « compatible 5e », elle, est autorisée.
        $('rules-foot').innerHTML = (window.Edition ? window.Edition.attributionHtml(ed) : '') + '<span>Compatible avec la 5<sup>e</sup> édition.</span>';
        const table = ['rayon', 'fiche'].includes(vue.v), regles = ['sommaire', 'theme', 'regle'].includes(vue.v);
        A.titre({ sommaire: 'Les règles', rayon: nomRayon(vue.cat), listes: 'Tes favoris', cherche: `« ${vue.q} »` }[vue.v] || $('rules-page').querySelector('h1')?.firstChild.textContent.trim());
        $('rg').querySelectorAll('.rg-parties a').forEach((a, i) => {
            a.href = A.regles(i ? { v: 'rayon', cat: dernierRayon } : { v: 'sommaire' }, ed); if (i ? table : regles) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
        // Une seule barre : dans un rayon elle trie sa liste, ailleurs elle cherche partout.
        const dans = vue.v === 'rayon' && RAYONS[vue.cat], c = $('rules-search');
        $('rules-quoi').textContent = dans ? 'Chercher parmi les ' + dans.plusieurs : 'Que cherches-tu ?';
        c.placeholder = dans ? 'Un mot du nom' : 'abri, bougie, loup…';
        if (dans) { if (document.activeElement !== c) c.value = reglage(vue.cat).mot; }
        else if (vue.v !== 'cherche') c.value = '';
        else if (document.activeElement !== $('rules-search')) $('rules-search').value = vue.q;
    }

    const lienEtat = (e, texte) => `<a href="${esc(A.fiche('conditions', e.id, window.SRD.getEdition()))}" class="rg-etat" data-etat="${esc(e.id)}">${texte || esc(e.name)}</a>`;
    // ---------- Les textes : un état cité s'ouvre sur place ----------
    function enrichir(texte) {
        const mots = etats.filter(e => e.name.length > 4).map(e => e.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/é$/, 'é(?:e|s|es)?'));
        if (!mots.length) return esc(texte);
        return esc(texte).replace(new RegExp(`(?<![\\p{L}])(${mots.join('|')})(?![\\p{L}])`, 'gu'), (m) => {
            const e = etats.find(x => plat(m).startsWith(plat(x.name)));
            return e ? lienEtat(e, m) : m;
        });
    }
    const contenu = (blocs) => (blocs || []).map(b => b && b.table
        ? `<div class="rg-table"><table>${b.table.title ? `<caption>${esc(b.table.title)}</caption>` : ''}<tr>${b.table.headers.map(h => `<th>${esc(h)}</th>`).join('')}</tr>${b.table.rows.map(r => `<tr>${r.map(c => `<td>${enrichir(c)}</td>`).join('')}</tr>`).join('')}</table></div>`
        : `<p>${enrichir(b)}</p>`).join('');
    const parties = (n, rang) => (n.children || []).map(c => `<h${rang} id="rg-n-${esc(c.id)}">${esc(c.name)}</h${rang}>${contenu(c.content)}${parties(c, 3)}`).join('');
    const va = (v, texte, plus, ed) => `<a href="${esc(A.regles(v, ed || window.SRD.getEdition()))}" data-va="${v.v}"${['id', 'sous', 'cat'].map(k => v[k] ? ` data-${k}="${esc(v[k])}"` : '').join('')}${plus || ''}>${texte}</a>`;

    // ---------- Les pages ----------
    async function charger() {
        // L'index sert aux liens dans les textes : sans lui, le premier état ouvert n'en aurait pas.
        const [livre, liste] = await Promise.all([window.ReglesLivre.charger(), window.SRD.category('conditions'), window.SRD.index()]);
        if (livre.ed !== window.SRD.getEdition()) return charger();
        L = livre;
        etats = liste.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    /** `rejoue` : on revient sur une page déjà vue, rien ne doit défiler ni se compter tout seul. */
    async function afficher(v, rejoue) {
        vue = v || { v: 'sommaire' };
        const mien = ++tour, page = $('rules-page');
        cacherMemo();
        habiller();
        try {
            await charger();
            if (mien !== tour) return;
            const html = await ({ sommaire, theme, regle, rayon, fiche: seule, listes, cherche }[vue.v] || sommaire)(vue, rejoue);
            if (mien !== tour) return;
            page.innerHTML = html;
            if (vue.v === 'rayon') { dessinerRayon(); await Promise.all((vue.ouverts || []).map(id => { const b = page.querySelector(`.rg-livres [data-id="${CSS.escape(id)}"]`); return b && deplier(b, true); })); if (mien !== tour) return; }
            if (vue.v === 'fiche' && ficheLue) remplir($('rg-fiche'), vue.cat, ficheLue, rejoue, true);
            habiller();
            if (vue.v === 'regle' && vue.sous && !rejoue) {
                const c = $('rg-n-' + vue.sous);
                if (c) { c.scrollIntoView(); c.classList.add('rg-vise'); } else remonter();
            }
            const r = note();
            if (rejoue && r && r.etat) montrerMemo(r.etat);
            montrerRayon(page);
            const actif = page.querySelector('.rg-cote [aria-current]');
            if (actif && !telephone()) actif.closest('.rg-cote').scrollTop = actif.offsetTop - 200;
        } catch (err) {
            if (mien === tour) page.innerHTML = `<div class="rg-resultats"><h1 class="bb-titre">Impossible d’ouvrir cette page</h1><p style="white-space:pre-line">${esc(err.diagnostic || err.message)}</p></div>`;
        }
    }

    /** Sur téléphone, les rayons défilent de côté : celui qu'on lit doit se voir. */
    function montrerRayon(page) {
        const on = page.querySelector('.rg-rayon.is-on');
        if (on && telephone()) on.parentNode.scrollLeft = on.offsetLeft - 60;
    }
    function sommaire() {
        const lus = Favoris.recents().filter(f => f.nom && f.cat !== 'conditions').slice(0, 6), nb = Favoris.liste().length;
        return `<section class="rg-etats bb-cadre"><h2>Un état vient de tomber ?</h2><p>Touche-le, son effet s’affiche tout de suite.</p>
                <div class="rg-mots">${etats.map(e => lienEtat(e)).join('')}
                <button type="button" class="bb-lien rg-creer" data-creer="conditions">Créer un état</button></div></section>
            ${lus.length || nb ? `<section class="rg-reperes"><h2 class="rg-titre">Lu récemment</h2><p>${lus.map(lienFiche).join('')}${va({ v: 'listes' }, nb ? `Tes favoris (${nb})` : 'Tout voir')}</p></section>` : ''}
            <div class="rg-sommaire">${L.themes.map(t => `<section class="rg-theme"><h2 class="rg-titre">${va({ v: 'theme', id: t.id }, esc(t.nom))}</h2><p>${esc(t.sous)}</p>
                <ul class="rg-lignes">${(t.id === 'glossaire' ? [] : t.pages.slice(0, 5)).map(p => `<li>${va({ v: 'regle', id: p.id }, esc(p.n.name))}</li>`).join('')}
                ${t.pages.length > 5 ? `<li>${va({ v: 'theme', id: t.id }, `Tout le chapitre<small>${t.pages.length}</small>`, ' class="rg-tout"')}</li>` : ''}</ul></section>`).join('')}</div>`;
    }
    const absent = () => `<div class="rg-resultats"><h1 class="bb-titre">Cette page n’est pas dans la ${window.SRD.getEdition() === '2024' ? '5.5e' : '5e'}</h1><p>Elle porte peut-être un autre nom. Cherche-la au-dessus, ou reviens au ${va({ v: 'sommaire' }, 'sommaire')}.</p></div>`;
    function theme({ id }) {
        const t = L.themes.find(x => x.id === id);
        return !t ? absent() : `<div class="rg-resultats"><p class="rg-chemin">${va({ v: 'sommaire' }, '← Sommaire')}</p><h1 class="rg-titre">${esc(t.nom)}</h1><p><i>${esc(t.sous)}</i></p>
            <ul class="rg-lignes">${t.pages.map(p => `<li>${va({ v: 'regle', id: p.id }, esc(p.n.name))}</li>`).join('')}</ul></div>`;
    }
    function regle({ id }, rejoue) {
        const o = !L.pages.has(id) && L.ou.get(id);                 // l'adresse d'une sous-partie : sa page
        const p = o ? o.p : L.pages.get(id);
        if (!p) return absent();
        if (o) { vue.id = p.id; if (o.x !== p.n) vue.sous = o.x.id; }
        const t = L.themes.find(x => x.id === p.theme), i = t.pages.indexOf(p), av = t.pages[i - 1], ap = t.pages[i + 1];
        const f = { cat: 'rules', id: p.n.id, nom: p.n.name, sub: t.nom, ed: L.ed };
        if (!rejoue) {
            Favoris.consulter(f);
            document.dispatchEvent(new CustomEvent('regles:fiche', { detail: { cat: 'rules', id: p.n.id, box: null } }));
        }
        return `<div class="rg-lire"><details class="rg-cote"${telephone() ? '' : ' open'}><summary>${esc(t.nom)}</summary><ul>${t.pages.map(x => `<li>${va({ v: 'regle', id: x.id }, esc(x.n.name), x === p ? ' aria-current="page"' : '')}</li>`).join('')}</ul></details>
            <article class="rg-texte"><p class="rg-chemin">${va({ v: 'sommaire' }, '← Sommaire')}, ${va({ v: 'theme', id: t.id }, esc(t.nom))}</p>
            <h1 class="rg-titre">${esc(p.n.name)} ${Favoris.etoile(f)}</h1>${contenu(p.n.content)}${parties(p.n, 2)}
            <nav class="rg-suite" aria-label="Règles voisines">${av ? va({ v: 'regle', id: av.id }, `<small>← Avant</small>${esc(av.n.name)}`, ' class="bb-cadre"') : '<span></span>'}${ap ? va({ v: 'regle', id: ap.id }, `<small>Après →</small>${esc(ap.n.name)}`, ' class="bb-cadre"') : ''}</nav></article></div>`;
    }

    // ---------- Favoris et déjà lu ----------
    function lienFiche(f) {
        const d = f.ed ? ` data-dans="${esc(f.ed)}"` : '';
        if (f.cat === 'conditions') return `<a href="${esc(A.fiche('conditions', f.id, f.ed || window.SRD.getEdition()))}" data-etat="${esc(f.id)}">${esc(f.nom)}</a>`;
        if (f.cat === 'rules') {
            const o = L.ed === f.ed && L.ou.get(f.id);
            return va({ v: 'regle', id: o ? o.p.id : f.id, sous: o && o.x !== o.p.n ? o.x.id : '' }, esc(f.nom), d, f.ed);
        }
        return va({ v: 'fiche', cat: f.cat, id: f.id }, esc(f.nom), d, f.ed);
    }
    function listes() {
        const court = { 2014: '5e', 2024: '5.5e' };
        const lignes = (l, vide) => l.length ? `<ul class="rg-lus">${l.map(f => `<li>${lienFiche(f)} <em>${[f.cat === 'rules' ? 'Règle' : nomRayon(f.cat), court[f.ed]].filter(Boolean).join(', ')}</em>${Favoris.etoile(f)}</li>`).join('')}</ul>` : `<p>${vide}</p>`;
        return `<div class="rg-resultats"><p class="rg-chemin">${va({ v: 'sommaire' }, '← Sommaire')}</p>
            <h1 class="rg-titre">Tes favoris</h1>${lignes(Favoris.liste(), 'Rien pour l’instant. Touche l’étoile à côté d’un titre pour le retrouver ici.')}
            <h2 class="rg-titre">Lu récemment</h2>${lignes(Favoris.recents(), 'Rien pour l’instant.')}</div>`;
    }

    // ---------- La recherche : règles, états et fiches ensemble ----------
    function chercherTape() {
        const q = $('rules-search').value.trim();
        if (vue.v === 'rayon' && $('rg-tri')) {
            reglage(vue.cat).mot = $('rules-search').value; dessinerRayon();
            if ($('rg-tri').getBoundingClientRect().top < 0) $('rg-livres').scrollIntoView();
            return;
        }
        if (q.length < 2) { if (vue.v === 'cherche') history.back(); return; }
        const v = { v: 'cherche', q };
        if (vue.v === 'cherche') { renoter({ vue: v, etat: '' }); afficher(v, true); } else aller(v);
    }
    async function cherche({ q }) {
        const k = plat(q), out = [], ajouter = (rang, nom, quoi, lien, extrait) => out.push({ rang, nom, quoi, lien, extrait });
        const rang = (n) => n === k ? 0 : n.startsWith(k) ? 1 : 2;
        etats.forEach(e => { const n = plat(e.name); if (n.includes(k)) ajouter(rang(n), e.name, 'état', { etat: e.id }, [].concat(e.desc || [])[0] || ''); });
        (await window.SRD.search(q, { limit: 60 })).filter(r => !['rules', 'conditions'].includes(r.category)).forEach(r =>
            ajouter(plat(r.name).includes(k) ? rang(plat(r.name)) + .2 : 5, r.name, nomRayon(r.category), { v: 'fiche', cat: r.category, id: r.id }, r.subtitle || r.snippet));
        // Les mots de tous les jours : « sauter » mène à « Saut en longueur ».
        L.raccourcis.forEach(r => { if (plat(r.nom).includes(k) && !plat(r.ou.x.name).includes(k)) ajouter(.5, r.nom, r.ou.x.name, { v: 'regle', id: r.ou.p.id, sous: r.ou.x === r.ou.p.n ? '' : r.ou.x.id }, ''); });
        L.pages.forEach(p => (function v(x) {
            if (/\[État\]$/.test(x.name)) return;                                 // déjà trouvé comme état
            const n = plat(x.name), textes = (x.content || []).filter(b => typeof b === 'string'), ici = textes.find(b => plat(b).includes(k));
            const lien = { v: 'regle', id: p.id, sous: x === p.n ? '' : x.id }, g = p.theme === 'glossaire' ? .5 : 0, quoi = L.themes.find(t => t.id === p.theme).nom;
            if (n.includes(k)) ajouter(rang(n) + g + .1, x.name, quoi, lien, textes[0] || '');
            else if (ici && k.length > 2) ajouter(4 + g, x.name, quoi, lien, ici);
            (x.children || []).forEach(v);
        })(p.n));
        out.sort((a, b) => a.rang - b.rang);
        const surligner = (s) => { const i = plat(s).indexOf(k); return i < 0 || plat(s).length !== s.length ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + k.length)) + '</mark>' + esc(s.slice(i + k.length)); };
        const couper = (s) => { s = String(s); const i = Math.max(0, plat(s).indexOf(k) - 60), c = (i ? s.slice(i).replace(/^\S*\s/, '') : s).slice(0, 170); return (i ? '… ' : '') + surligner(c) + (s.length > i + 170 ? ' …' : ''); };
        return `<div class="rg-resultats"><p role="status">${out.length ? `${out.length} résultat${out.length > 1 ? 's' : ''} pour « ${esc(q)} »` : `Rien pour « ${esc(q)} ». Essaie un mot plus court.`}</p><ul>${out.slice(0, 60).map(r => {
            const dedans = `<strong>${surligner(r.nom)}</strong> <em>${esc(r.quoi)}</em><br>${couper(r.extrait || '')}`;
            return `<li>${r.lien.etat ? `<a href="${esc(A.fiche('conditions', r.lien.etat, window.SRD.getEdition()))}" data-etat="${esc(r.lien.etat)}">${dedans}</a>` : va(r.lien, dedans)}</li>`;
        }).join('')}</ul></div>`;
    }

    // ---------- Les rayons ----------
    let dernierRayon = 'monsters', fiches = [], nombres = {}, raccourci = null;
    const reglages = {};                                   // rayon → les choix, gardés quand on change de rayon
    const reglage = (cat) => reglages[cat] || (reglages[cat] = { choix: {}, mot: '', ranger: 0, plus: false });
    const valeurs = (f, e) => [].concat(f.get(e)).filter(v => v !== '' && v != null);

    async function rayon(v) {
        // Un rayon propre à une édition (les bottes d'armes) n'existe pas dans l'autre.
        const la = (c) => RAYONS[c] && (!RAYONS[c].edition || RAYONS[c].edition === window.SRD.getEdition());
        const cat = dernierRayon = la(v.cat) ? v.cat : v.cat === 'masteries' ? 'equipment' : 'monsters', R = RAYONS[cat], visiteur = document.body.classList.contains('est-visiteur');
        v.cat = cat;
        fiches = await window.SRD.category(cat);
        nombres = {};
        (await window.SRD.index()).forEach(e => { if (!e.sous) nombres[e.c] = (nombres[e.c] || 0) + 1; });      // une sous-classe n'est pas une classe de plus
        raccourci = R.perso ? R.perso(fiches) : null;
        const creer = `<div class="rg-actions rg-creer"><button type="button" class="bb-btn bb-btn-plein" data-creer="${cat}">Créer ${R.un}</button><button type="button" class="bb-lien" data-creer="${cat}" data-action="coller">Coller un texte</button>
            ${R.aussi ? `<button type="button" class="bb-lien" data-creer="${R.aussi[0]}">Créer ${R.aussi[1]}</button>` : ''}</div>`;
        const vide = `<section class="rg-vide"><h2>Le rayon est vide</h2><p>${visiteur ? 'Ce rayon se remplit avec ce que chaque table apporte : connecte-toi pour créer ou importer tes contenus.'
            : `Ici, c’est ta table qui apporte ses livres : crée ${R.un}, colle un texte que tu as, ou importe le pack d’un ami (en haut à droite).`}</p>${creer}</section>`;
        return `<div class="rg-rayons"><nav aria-label="Rayons">${ORDRE.filter(la).map(c => `<div class="rg-rayon${c === cat ? ' is-on' : ''}">${va({ v: 'rayon', cat: c }, `${window.Icones.svg(c)}${esc(nomRayon(c))}<span>${nombres[c] || ''}</span>`, c === cat ? ' aria-current="page"' : '')}<button type="button" class="rg-plus rg-creer" data-creer="${c}" aria-label="Créer ${RAYONS[c].un}" title="Créer ${RAYONS[c].un}">+</button></div>`).join('')}</nav>
            <section><div class="rg-tete"><h1 class="rg-titre">${esc(nomRayon(cat))}</h1>${fiches.length ? creer : ''}</div>${fiches.length ? `<div id="rg-tri"><div id="rg-facettes"></div></div><div id="rg-livres"></div>` : vide}</section></div>`;
    }
    /** Dans une même ligne, les choix s'ajoutent (niveau 1 OU 2) ; d'une ligne à l'autre, ils se combinent (ET). */
    function garder(cat, sauf) {
        const G = reglage(cat), m = plat(G.mot.trim());
        return fiches.filter(e => (!m || plat(e.name + ' ' + (e.autre_nom || '')).includes(m))
            && RAYONS[cat].facettes.every(f => f.k === sauf || !(G.choix[f.k] || []).length || valeurs(f, e).some(v => G.choix[f.k].includes(v))));
    }
    function facette(cat, f) {
        const pris = reglage(cat).choix[f.k] || [], compte = new Map();
        garder(cat, f.k).forEach(e => new Set(valeurs(f, e)).forEach(v => compte.set(v, (compte.get(v) || 0) + 1)));
        const rang = (v) => { const i = f.ordre ? f.ordre.indexOf(v) : -1; return i < 0 ? 99 : i; };
        f.vals = f.tous || [...new Set(fiches.flatMap(e => valeurs(f, e)))].sort((a, b) => f.num ? a - b : rang(a) - rang(b) || String(a).localeCompare(String(b), 'fr'));
        if (!f.vals.length) return '';
        return `<div class="rg-facette" role="group" aria-label="${f.nom}"><span class="rg-fnom">${f.nom}</span><div class="rg-choix">${f.vals.map((v, i) => {
            const n = compte.get(v) || 0, on = pris.includes(v), dit = f.dire ? f.dire(v) : v, rond = f.forme === 'ronds' && dit.length < 4, ico = window.Icones.svg(f.icone || v);
            return `<button type="button" class="${rond ? 'rg-rond' : ico ? 'rg-mot rg-tuile' : 'rg-mot'}" data-f="${f.k}" data-i="${i}" aria-pressed="${on}"${!n && !on ? ' disabled' : ''}${f.lire ? ` aria-label="${esc(f.lire(v))}" title="${esc(f.lire(v))} : ${n}"` : ''}>${ico}<span>${esc(dit)}</span>${rond ? '' : `<small>${n}</small>`}</button>`;
        }).join('')}</div></div>`;
    }
    function dessinerRayon() {
        const cat = vue.cat, R = RAYONS[cat];
        if (!$('rg-tri')) return;
        const G = reglage(cat), foc = document.activeElement && document.activeElement.dataset, cle = foc && foc.f ? [foc.f, foc.i] : null;
        const devant = R.facettes.filter(f => !f.plus), derriere = R.facettes.filter(f => f.plus), caches = derriere.reduce((n, f) => n + (G.choix[f.k] || []).length, 0);
        const nbChoix = Object.values(G.choix).reduce((n, l) => n + l.length, 0) + (G.mot ? 1 : 0), rg = R.ranger[G.ranger] || R.ranger[0];
        if ($('rules-search').value !== G.mot) $('rules-search').value = G.mot;
        const l = garder(cat).map(e => ({ e, val: rg.val(e) }));
        $('rg-facettes').classList.toggle('is-ouvert', !!G.filtres);
        const nbF = nbChoix - (G.mot ? 1 : 0);
        $('rg-facettes').innerHTML = (devant.length ? `<button type="button" class="bb-btn rg-filtrer" data-tri="filtres" aria-expanded="${!!G.filtres}">${G.filtres ? 'Cacher les filtres' : 'Filtrer' + (nbF ? ` (${nbF})` : '')}</button>` : '') + (raccourci ? `<button type="button" class="rg-raccourci" data-tri="perso">${esc(raccourci.nom)} <small>${esc(raccourci.aide)}</small></button>` : '')
            + devant.map(f => facette(cat, f)).join('') + (G.plus ? derriere.map(f => facette(cat, f)).join('') : '')
            + `<div class="rg-bilan">${derriere.length ? `<button type="button" class="bb-lien" data-tri="plus" aria-expanded="${G.plus}">${G.plus ? 'Moins de choix' : 'Plus de choix' + (caches ? ` (${caches} en cours)` : '')}</button>` : ''}${nbChoix ? '<button type="button" class="bb-lien" data-tri="effacer">Tout effacer</button>' : ''}</div>`
            + `<div class="rg-ranger"><p role="status"><strong>${l.length}</strong> ${l.length > 1 ? R.plusieurs : R.un.replace(/^une? /, '')} sur ${fiches.length}</p>${R.ranger.length > 1 ? `<div role="group" aria-label="Ranger par"><span>Ranger par</span><span class="rg-bascule">${R.ranger.map((r, i) => `<button type="button" data-ranger="${i}" aria-pressed="${r === rg}">${r.nom}</button>`).join('')}</span></div>` : ''}</div>`;
        l.sort((a, b) => (typeof a.val === 'number' ? a.val - b.val : String(a.val).localeCompare(String(b.val), 'fr')) || a.e.name.localeCompare(b.e.name, 'fr'));
        const groupes = [];
        l.forEach(({ e }) => { const g = rg.titre ? rg.titre(e) : ''; if (!groupes.length || groupes[groupes.length - 1].g !== g) groupes.push({ g, l: [] }); groupes[groupes.length - 1].l.push(e); });
        $('rg-livres').innerHTML = groupes.map(({ g, l }) => `${g ? `<h2 class="rg-groupe">${esc(g)}</h2>` : ''}<ul class="rg-livres">${l.map(e =>
            `<li><a href="${esc(A.fiche(cat, e.id, window.SRD.getEdition()))}" aria-expanded="false" data-id="${esc(e.id)}">${R.vignette ? R.vignette(e) : R.icone ? window.Icones.svg(...R.icone(e)) || '<i></i>' : ''}<strong>${esc(e.name)}${ouNom(e)}</strong><span>${esc(R.resume(e).filter(Boolean).join(', '))}</span></a><div class="rg-detail" hidden></div></li>`).join('')}</ul>`).join('')
            || '<p class="rg-vide">Rien ne correspond. <button type="button" class="bb-lien" data-tri="effacer">Tout effacer</button></p>';
        if (G.mot.trim().length > 1) $('rg-livres').insertAdjacentHTML('beforeend', `<p class="rg-partout"><button type="button" class="bb-lien" data-tri="partout">Chercher « ${esc(G.mot.trim())} » partout</button></p>`);
        if (cle) { const b = $('rg-facettes').querySelector(`[data-f="${cle[0]}"][data-i="${cle[1]}"]`); if (b) b.focus({ preventScroll: true }); }
    }
    function trier(d) {
        const G = reglage(vue.cat);
        if (d.f) {
            const v = RAYONS[vue.cat].facettes.find(f => f.k === d.f).vals[+d.i], l = G.choix[d.f] || (G.choix[d.f] = []), i = l.indexOf(v);
            if (i < 0) l.push(v); else l.splice(i, 1);
        } else if (d.ranger) G.ranger = +d.ranger;
        else if (d.tri === 'partout') return aller({ v: 'cherche', q: G.mot.trim() });
        else if (d.tri === 'filtres') G.filtres = !G.filtres;
        else if (d.tri === 'plus') G.plus = !G.plus;
        else if (d.tri === 'perso') { G.choix = JSON.parse(JSON.stringify(raccourci.choix)); G.mot = ''; }
        else { G.choix = {}; G.mot = ''; }
        vue.ouverts = [];
        renoter({ vue });
        dessinerRayon();
    }

    // ---------- Une fiche : dépliée dans son rayon, ou seule sur sa page ----------
    async function deplier(b, rejoue) {
        const box = b.nextElementSibling, ouvrir = b.getAttribute('aria-expanded') !== 'true', id = b.dataset.id, cat = vue.cat;
        b.setAttribute('aria-expanded', String(ouvrir));
        box.hidden = !ouvrir;
        vue.ouverts = (vue.ouverts || []).filter(x => x !== id).concat(ouvrir ? [id] : []);
        if (!ouvrir) return;
        if (!box.dataset.pret) {
            box.dataset.pret = '1';
            const e = await window.SRD.entry(cat, id);
            if (e) remplir(box, cat, e, rejoue, false);
        }
        if (!rejoue) window.Arrivees.deplier(box);
    }
    function remplir(box, cat, e, rejoue, titre) {
        const ed = window.SRD.getEdition(), f = { cat, id: e.id, nom: e.name, sub: RAYONS[cat] ? RAYONS[cat].resume(e).filter(Boolean).join(', ') : '', ed };
        const perso = e.source === 'perso' ? `<button type="button" class="bb-lien rg-creer" data-creer="${esc(e._type || cat)}" data-action="modifier" data-id="${esc(e.id)}">Modifier</button>` : '';
        box.innerHTML = `${titre ? `<h1 class="rg-titre">${esc(e.name)} ${Favoris.etoile(f)}${ouNom(e)}</h1>` : Favoris.etoile(f)}${window.SRD.renderEntry(cat, e)}${perso ? `<div class="rg-actions">${perso}</div>` : ''}`;
        if (rejoue) return;
        Favoris.consulter(f);
        // Les secrets des monstres (secrets-monde.js) et les exploits écoutent l'ouverture d'une fiche.
        document.dispatchEvent(new CustomEvent('regles:fiche', { detail: { cat, id: e.id, box } }));
    }
    let ficheLue = null;
    /** Une adresse peut porter le nom court d'une fiche (« etats/a-terre ») au lieu de son numéro. */
    const parNom = (liste, id) => liste.find(x => x.id === id) || liste.find(x => A.court(x.name) === A.court(String(id).replace(/^perso-/, '')));
    async function seule({ cat, id }) {
        ficheLue = await window.SRD.entry(cat, id);
        if (!ficheLue) { const e = parNom(await window.SRD.category(cat), id); ficheLue = e && await window.SRD.entry(cat, e.id); }
        if (!ficheLue) return String(id).startsWith('perso-') ? `<div class="rg-resultats"><h1 class="bb-titre">Cette création n’est pas ici</h1><p>Elle appartient au contenu de celui qui l’a faite. Si c’est la tienne, connecte-toi ; sinon, demande-lui son pack.</p></div>` : absent();
        const e = ficheLue, parent = e.parent && e.parent_name ? ', ' + va({ v: 'fiche', cat, id: e.parent }, esc(e.parent_name)) : '';
        return `<article class="rg-texte rg-seule"><p class="rg-chemin">${va({ v: 'rayon', cat }, esc(nomRayon(cat)))}${parent}</p><div id="rg-fiche" class="rg-detail"></div></article>`;
    }

    // ---------- Le mémo d'un état : à côté du texte, sans quitter la page ----------
    // Chaque état ouvert est noté lui aussi : la flèche « retour » rend l'état d'avant, puis la page.
    function memo(id) {
        const r = note();
        if (!etats.some(x => x.id === id) || (r && r.etat === id)) return;
        if (r) noter({ vue, etat: id, prof: r.etat ? r.prof + 1 : 1 });
        montrerMemo(id);
    }
    function montrerMemo(id) {
        const e = etats.find(x => x.id === id);
        if (!e) return;
        const f = { cat: 'conditions', id: e.id, nom: e.name, sub: 'État', ed: window.SRD.getEdition() }, m = $('rules-memo');
        m.innerHTML = `<div class="rg-memo-haut"><h2>${esc(e.name)}</h2>${Favoris.etoile(f)}<button type="button" class="rg-fermer" aria-label="Fermer" title="Fermer">×</button></div>
            <div class="rg-memo-texte rg-detail">${window.SRD.renderEntry('conditions', e)}${e.source === 'perso' ? `<button type="button" class="bb-lien rg-creer" data-creer="conditions" data-action="modifier" data-id="${esc(e.id)}">Modifier</button>` : ''}</div>`;
        const nouveau = m.hidden;
        m.hidden = false;
        m.scrollTop = 0;
        if (nouveau) window.Arrivees.glisser(m); else window.Arrivees.deplier(m.querySelector('.rg-memo-texte'));
        Favoris.consulter(f);
        document.dispatchEvent(new CustomEvent('regles:fiche', { detail: { cat: 'conditions', id: e.id, box: m } }));
    }
    const cacherMemo = () => { $('rules-memo').hidden = true; };
    /** La croix referme tout d'un coup, même après plusieurs états ouverts à la suite. */
    function fermerMemo() { const r = note(); cacherMemo(); if (r && r.etat) history.go(-r.prof); }

    // ---------- Ouverture ----------
    async function open(fromScreen, cat, id) {
        build();
        lastScreen = fromScreen || ($('app-screen') && !$('app-screen').classList.contains('hidden') ? 'app-screen' : 'home-screen');
        // On ouvre sur l'édition en vigueur : celle du personnage si une fiche est ouverte, la dernière lue sinon.
        if (window.Edition && window.SRD.getEdition() !== window.Edition.active()) window.SRD.setEdition(window.Edition.active());
        window.navTo('rules-screen');
        const etat = cat === 'conditions' && id;
        let v = { v: 'sommaire' };
        if (cat === 'rules' && id) { await charger(); const o = L.ou.get(id); v = { v: 'regle', id: o ? o.p.id : id, sous: o && o.x !== o.p.n ? o.x.id : '' }; }
        else if (RAYONS[cat]) v = id ? { v: 'fiche', cat, id } : { v: 'rayon', cat };
        ouvrir(v);
        await afficher(v);
        if (!v.sous) remonter();
        arriver();
        if (etat) memo(id);
        if (!telephone() && v.v === 'sommaire' && !etat) $('rules-search').focus({ preventScroll: true });
    }
    function ouvrir(v) {
        poser('pushState', { jeton, n: 1, vue: v, ed: window.SRD.getEdition() });
        history.scrollRestoration = 'manual';              // c'est `remonter` qui rend la hauteur ; vaut pour les pages ouvertes ensuite
    }

    /** Ouvre la page que demande l'adresse. */
    async function ouvrirAdresse(fromScreen) {
        build();
        lastScreen = fromScreen && fromScreen !== 'loading-screen' ? fromScreen : 'home-screen';
        const r = deLAdresse(); if (!r) return;
        history.scrollRestoration = 'manual';
        window.navTo('rules-screen');
        await rendre(r);
        if (!r.haut) arriver();
    }

    /** Après une création : la nouvelle fiche, à la place du formulaire. */
    async function revenir(cat, id, ed) {
        const r = note();
        lireEnEdition(ed);                                 // créée pour l'autre édition : on la lit dans la sienne
        const v = RAYONS[cat] ? { v: 'fiche', cat, id } : { v: 'sommaire' };
        if (r) poser('replaceState', { jeton, n: r.n, seul: r.seul, vue: v, ed: window.SRD.getEdition() });
        perime = false;
        vue = v;
        window.navTo('rules-screen');
        await afficher(v);
        remonter();
        arriver();
        if (cat === 'conditions') montrerMemo(id);
    }

    window.RulesPage = { open, ouvrirAdresse, revenir };

    // Le bouton « Règles du jeu » de l'accueil passe par charger.js, qui charge ce module (LOT 10).
})();
