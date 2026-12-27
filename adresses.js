// =====================================================
// adresses.js : chaque chose du site a son adresse, qui se lit
//
//   #/regles/5.5e                              le sommaire des règles
//   #/regles/5.5e/classes                      un rayon
//   #/regles/5.5e/classes/perso-barbare        une fiche (« perso- » : une création à soi)
//   #/regles/5.5e/etats/a-terre                un état
//   #/regles/5.5e/livre/renversement           une règle ; /chapitre/…, /favoris, /recherche/…
//   #/mon-contenu/classes/modifier/perso-barbare
//
// Après le « # », rien ne part au serveur : l'adresse marche donc partout, même
// hors ligne, et un lien partagé montre l'aperçu du site.
// Lues par menu.js (à l'ouverture), rules-page.js et contenu-adresses.js.
// =====================================================
(function () {
    'use strict';
    const RACINE = new URL('.', document.currentScript.src).pathname;      // le dossier du site, d'où qu'on écrive le lien
    const NOMS = { classes: 'classes', subclasses: 'sous-classes', races: 'especes', subraces: 'sous-especes', backgrounds: 'historiques', feats: 'dons',
        spells: 'sorts', 'magic-items': 'objets-magiques', equipment: 'equipement', masteries: 'bottes', monsters: 'monstres', conditions: 'etats' };
    const PAGES = { regle: 'livre', theme: 'chapitre', listes: 'favoris', cherche: 'recherche' };
    const EDITIONS = { 2014: '5e', 2024: '5.5e' };
    const TITRE = document.title;
    // « bones-and-blades.fr/fiche/ », pas « /fiche/index.html ».
    if (/\/index\.html$/.test(location.pathname)) history.replaceState(history.state, '', location.pathname.replace(/index\.html$/, '') + location.search + location.hash);
    const cle = (o, v) => Object.keys(o).find(k => o[k] === v);

    /** « À terre » → « a-terre » */
    const court = (nom) => String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const ecrire = (morceaux) => '#/' + morceaux.filter(Boolean).map(encodeURIComponent).join('/');
    /** Les morceaux de l'adresse ouverte, ou d'une autre ; vide si ce n'est pas une adresse du site. */
    function morceaux(hash) {
        const h = hash === undefined ? location.hash : hash;
        try { return h.startsWith('#/') ? h.slice(2).split('/').filter(Boolean).map(decodeURIComponent) : []; } catch (e) { return []; }
    }

    /** La page des règles `v` (celle de rules-page.js) dans l'édition `ed` ; `etat` : l'état ouvert par-dessus. */
    function regles(v, ed, etat) {
        const tete = ['regles', EDITIONS[ed]];
        if (etat) return ecrire([...tete, NOMS.conditions, etat]);
        if (v.v === 'rayon' && (v.ouverts || []).length) return ecrire([...tete, NOMS[v.cat], v.ouverts[v.ouverts.length - 1]]);     // la dernière fiche dépliée
        if (v.v === 'rayon' || v.v === 'fiche') return ecrire([...tete, NOMS[v.cat], v.id]);
        return ecrire([...tete, PAGES[v.v], v.id || v.q, v.sous]);
    }
    /** Une fiche, une règle ou un état. `id` peut être son nom court. */
    const fiche = (cat, id, ed) => cat === 'conditions' ? regles({}, ed, id) : regles(cat === 'rules' ? { v: 'regle', id } : { v: 'fiche', cat, id }, ed);

    /** L'inverse : { vue, ed, etat }, ou null si l'adresse ne parle pas des règles. */
    function lireRegles(hash) {
        const m = morceaux(hash); if (m[0] !== 'regles') return null;
        const ed = cle(EDITIONS, m[1]) || '', [ou, id, sous] = m.slice(ed ? 2 : 1), dite = cle(NOMS, ou), page = cle(PAGES, ou);
        const cat = { subclasses: 'classes', subraces: 'races' }[dite] || dite;          // une sous-classe se lit au rayon des classes
        if (cat === 'conditions') return { vue: { v: 'sommaire' }, ed, etat: id || '' };
        if (cat) return { vue: id ? { v: 'fiche', cat, id } : { v: 'rayon', cat }, ed, etat: '' };
        if (page === 'cherche') return { vue: id ? { v: 'cherche', q: id } : { v: 'sommaire' }, ed, etat: '' };
        if (page && (id || page === 'listes')) return { vue: Object.assign({ v: page }, id && { id }, sous && { sous }), ed, etat: '' };
        return { vue: { v: 'sommaire' }, ed, etat: '' };
    }

    /** Un écran de « Mon contenu » (contenu-adresses.js). */
    const contenu = (e) => ecrire(['mon-contenu', NOMS[e.type], e.vue !== 'liste' && e.vue, e.id]);
    function lireContenu() {
        // Les adresses d'avant (« ?contenu=sorts&faire=modifier&id=… ») s'ouvrent encore.
        const q = new URLSearchParams(location.search), m = morceaux();
        const [ou, faire, id] = m[0] === 'mon-contenu' ? m.slice(1) : q.has('contenu') ? [q.get('contenu'), q.get('faire'), q.get('id')] : [];
        const type = cle(NOMS, { races: 'especes', 'sous-races': 'sous-especes' }[ou] || ou);
        return type ? { type, vue: ['lire', 'nouveau', 'coller', 'modele', 'modifier', 'corbeille', 'verifier'].includes(faire) ? faire : 'liste', id: id || undefined } : null;
    }

    /** L'adresse de la page sans ce qu'elle montre des règles ou de « Mon contenu ». */
    function nue() {
        const q = new URLSearchParams(location.search);
        ['contenu', 'faire', 'id'].forEach(k => q.delete(k));
        return location.pathname + (String(q) ? '?' + q : '') + (location.hash.startsWith('#/') ? '' : location.hash);
    }
    /** Le nom de l'onglet : « Barbare, Bones & Blades ». */
    const titre = (t) => { document.title = t ? t + ', Bones & Blades' : TITRE; };
    /** Ctrl, Maj ou ⌘ + clic : le navigateur ouvre le lien ailleurs, on le laisse faire. */
    const ailleurs = (e) => (e.ctrlKey || e.metaKey || e.shiftKey) && !!e.target.closest('a[href]');

    window.Adresses = { regles, fiche, lireRegles, contenu, lireContenu, nue, titre, court, ailleurs, lien: (h) => RACINE + h,
        ou: () => ({ regles: 'regles', 'mon-contenu': 'contenu' })[morceaux()[0]] || (new URLSearchParams(location.search).has('contenu') ? 'contenu' : '') };
})();
