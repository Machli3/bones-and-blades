// =====================================================
// recherche.js — « Chercher partout » : tes personnages, ta fiche, les règles, tes créations et les pages du site,
// dans une seule fenêtre. S'ouvre avec Ctrl + K, « / » ou un bouton `data-partout`. Sans rien taper : favoris et dernières lectures.
// =====================================================
(function () {
    'use strict';
    const M = window.M, A = window.Adresses, I = window.Icones;
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/’/g, "'").toLowerCase();
    const lire = (k, vide) => { try { return JSON.parse(localStorage.getItem(k)) || vide; } catch (e) { return vide; } };
    const NOMS = { rules: 'Règle', spells: 'Sort', feats: 'Don', conditions: 'État', 'magic-items': 'Objet magique', equipment: 'Équipement', masteries: 'Botte d’arme', classes: 'Classe', subclasses: 'Sous-classe',
        races: 'Espèce', subraces: 'Sous-espèce', backgrounds: 'Historique', monsters: 'Monstre' };
    const edition = () => M ? (M.edition === '5e' ? '2014' : '2024') : window.Edition ? window.Edition.active() : localStorage.getItem('dnd-srd-edition') || '2024';
    const visiteur = () => !M && document.body.classList.contains('est-visiteur');
    const dessin = (cat) => cat === 'rules' ? I.menu('livre') : I.svg(cat) || I.menu('livre');

    // ---------- Ce qu'on peut trouver ---------- { nom, quoi, aussi (texte où chercher), rang, ico, et comment y aller }
    const versRegles = (cat, id, ed) => ({ href: A.lien(A.fiche(cat, id, ed)) });
    const index = {};                                       // une édition → sa liste, lue une seule fois
    async function livres(ed) {
        if (!index[ed]) index[ed] = fetch(A.lien(`data/srd/${ed}/fr/index.json`)).then(r => r.json()).then(d => d.entries.map(e =>
            ({ nom: e.n, quoi: NOMS[e.c] + (e.s ? ', ' + e.s : ''), aussi: plat(e.f), rang: e.c === 'rules' ? .4 : .3, ico: dessin(e.c), ...versRegles(e.c, e.i, ed) }))).catch(() => { delete index[ed]; return []; });
        return index[ed];
    }
    const creations = (ed) => Object.entries(lire('dnd-homebrew', {})).filter(([t, l]) => NOMS[t] && Array.isArray(l)).flatMap(([t, l]) => l.filter(e => e && e.name && (!e.edition || e.edition === ed)).map(e =>
        ({ nom: e.name + (e.autre_nom ? ' ou ' + e.autre_nom : ''), quoi: NOMS[t] + ' à toi' + (e.parent_name ? ', ' + e.parent_name : ''), aussi: '', rang: .2, ico: dessin(t), ...versRegles(t, e.id, ed) })));
    const persos = () => visiteur() ? [] : lire('dnd-character-list', []).filter(c => c && c.name && !c.deleted_at).map(c =>
        ({ nom: c.name, quoi: 'Personnage' + (c.class ? ', ' + c.class : ''), aussi: '', rang: 0, ico: I.svg('Humanoïde'), perso: c.id }));
    const PAGES = [['Règles du jeu', 'regles', 'livre'], ['Mon contenu', 'contenu', 'plume'], ['Écran du MJ', 'mj', 'mj']];
    const pages = () => visiteur() ? [] : PAGES.map(([nom, aller, ico]) => ({ nom, quoi: 'Page du site', aussi: '', rang: .1, ico: I.menu(ico), aller }));
    const surLaFiche = () => M && M.toutChercher && !M.coteMJ ? M.toutChercher().map(([nom, ou, page, ouvre, texte]) => ({ nom, quoi: ou + (ou === 'Partie de la fiche' ? '' : ', sur ta fiche'), aussi: plat(texte), rang: 0, ico: I.menu('perso'), page, ouvre })) : [];

    // ---------- La fenêtre ----------
    let f = null, tour = 0;
    const ligne = (x) => {
        const dedans = `${x.ico}<span><strong>${esc(x.nom)}</strong><small>${esc(x.quoi)}</small></span>`;
        if (x.href) return `<li><a href="${esc(x.href)}">${dedans}</a></li>`;
        if (x.ouvre != null) return `<li><button type="button" class="trouve" data-aller="${esc(x.page)}" data-ouvre="${esc(x.ouvre)}">${dedans}</button></li>`;
        return `<li><button type="button" ${x.perso ? `data-heros="${esc(x.perso)}"` : `data-page="${x.aller}"`}>${dedans}</button></li>`;
    };
    const groupe = (titre, l) => l.length ? `<h3>${titre}</h3><ul>${l.map(ligne).join('')}</ul>` : '';
    function accueil() {
        const lues = (k, n) => lire(k, []).slice(0, n).map(x => ({ nom: x.nom, quoi: [NOMS[x.cat], { 2014: '5e', 2024: '5.5e' }[x.ed]].filter(Boolean).join(', '), ico: dessin(x.cat), ...versRegles(x.cat, x.id, x.ed || edition()) }));
        return groupe('Tes favoris', lues('dnd-regles-favoris', 8)) + groupe('Lu récemment', lues('dnd-regles-recents', 6)) || '<p>Un personnage, un sort, une règle, un objet : tape les premières lettres.</p>';
    }
    async function dessiner() {
        const moi = ++tour, q = plat(f.querySelector('input').value).trim(), la = f.querySelector('.partout-liste');
        if (!q) { la.innerHTML = accueil(); return; }
        const ed = edition(), tout = [...persos(), ...surLaFiche(), ...pages(), ...creations(ed), ...await livres(ed)];
        if (moi !== tour || !f) return;                     // on a continué à taper
        const vus = new Set(), l = [];
        for (const x of tout) {
            const n = plat(x.nom), i = n.indexOf(q);
            const r = n === q ? -1 : i === 0 ? 0 : i > 0 && /[^a-z0-9]/.test(n[i - 1]) ? 1 : i > 0 ? 2 : q.length > 2 && x.aussi.includes(q) ? 3 : null;
            if (r !== null) l.push([r + x.rang, x]);
        }
        l.sort((a, b) => a[0] - b[0] || a[1].nom.localeCompare(b[1].nom, 'fr'));
        const bons = l.map(x => x[1]).filter(x => { const k = x.nom + '|' + x.quoi; return !vus.has(k) && vus.add(k); }).slice(0, 40);
        la.innerHTML = bons.length ? `<ul>${bons.map(ligne).join('')}</ul>` : '<p>Rien de ce nom. Essaie un mot plus court.</p>';
        la.scrollTop = 0;
    }
    function ouvrir() {
        if (f) return;
        f = document.createElement('dialog'); f.className = 'bb partout'; f.setAttribute('aria-label', 'Chercher partout');
        f.innerHTML = `<div class="partout-haut"><input type="search" placeholder="Chercher partout" aria-label="Chercher partout" autocomplete="off" spellcheck="false"><button type="button" class="bb-lien" data-fermer>Fermer</button></div><div class="partout-liste"></div>`;
        document.body.append(f); f.showModal();
        const champ = f.querySelector('input'), choix = () => [...f.querySelectorAll('.partout-liste a, .partout-liste button')];
        champ.addEventListener('input', dessiner);
        f.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') { e.preventDefault(); f.close(); return; }      // du premier coup, même avec un mot tapé
            const l = choix(), i = l.indexOf(document.activeElement);
            if (e.key === 'ArrowDown') { e.preventDefault(); (l[i + 1] || l[0] || champ).focus(); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? l[i - 1] : champ).focus(); }
            else if (e.key === 'Enter' && document.activeElement === champ && champ.value.trim() && l[0]) { e.preventDefault(); l[0].click(); }
        });
        f.addEventListener('click', (e) => {
            const b = e.target.closest('a, button');
            if (e.target === f || (b && 'fermer' in b.dataset)) return f.close();
            if (!b || A.ailleurs(e)) return;
            if (b.matches('a')) { e.preventDefault(); aller(b.getAttribute('href')); }
            else if (b.dataset.heros) heros(b.dataset.heros);
            else if (b.dataset.page) { if (M) M.partir(b.dataset.page); else document.querySelector(`[data-aller="${b.dataset.page}"]`).click(); }
            f.close();                                      // « .trouve » : la fiche s'occupe du reste (fiche/recherche.js)
        });
        f.addEventListener('close', () => { f.remove(); f = null; });
        dessiner(); champ.focus();
    }
    function aller(href) {
        const adresse = href.slice(href.indexOf('#'));
        if (M) M.partir('regles', adresse); else location.hash = adresse;
    }
    async function heros(id) {
        const carte = !M && [...document.querySelectorAll('#character-list .heros')].find(x => x.dataset.id === id);
        if (carte) return carte.click();
        if (M && window.FICHE.id === id) return;
        if (M) window.FICHE.garder();
        location.href = A.lien('fiche/?perso=' + encodeURIComponent(id));
    }

    document.addEventListener('click', (e) => { if (e.target.closest('[data-partout]')) ouvrir(); });
    document.addEventListener('keydown', (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'k') return;
        e.preventDefault();
        if (!document.querySelector('dialog[open], .dlg-voile, #pj-tutorial:not(.hidden), .pjw-voile')) ouvrir();
    });
    window.Recherche = { ouvrir };
})();
