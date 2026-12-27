// =====================================================
// contenu-adresses.js : chaque écran de « Mon contenu » a son adresse
//
// La liste des sorts, « Créer un sort », « Coller un texte »… : chacun est noté
// dans l'historique du navigateur. Sa flèche « retour » (ou le geste du
// téléphone) rend l'écran d'avant, avec ce qu'on y avait déjà écrit.
//
// Un écran : { type, vue: liste | nouveau | coller | modele | modifier, id, parent }
//   + mere   le numéro de l'écran de sa classe (ou de sa race), quand on en vient
//   + n      combien d'écrans depuis l'entrée dans « Mon contenu »
//   + liste  le numéro de la dernière liste vue
// =====================================================
(function () {
    'use strict';
    const NOMS = { classes: 'classes', subclasses: 'sous-classes', races: 'races', subraces: 'sous-races', backgrounds: 'historiques', feats: 'dons',
        spells: 'sorts', 'magic-items': 'objets-magiques', equipment: 'equipement', masteries: 'bottes', monsters: 'monstres', conditions: 'etats' };
    const ici = () => (history.state && history.state.contenu) || null;
    let muet = null;                      // un retour voulu par le site : rien à redessiner

    function adresse(e) {
        const u = new URL(location.href);
        ['contenu', 'faire', 'id'].forEach(k => u.searchParams.delete(k));
        if (e) {
            u.searchParams.set('contenu', NOMS[e.type]);
            if (e.vue !== 'liste') u.searchParams.set('faire', e.vue);
            if (e.id) u.searchParams.set('id', e.id);
        }
        return u.pathname + u.search + u.hash;
    }
    /** L'écran que demande l'adresse, quand on l'ouvre directement. */
    function lue() {
        const q = new URLSearchParams(location.search), type = Object.keys(NOMS).find(k => NOMS[k] === q.get('contenu'));
        if (!type) return null;
        const vue = q.get('faire');
        return { type, vue: ['nouveau', 'coller', 'modele', 'modifier'].includes(vue) ? vue : 'liste', id: q.get('id') || undefined };
    }
    /** Note un écran de plus. Venu des règles, le premier prend la place de la note qu'elles ont laissée. */
    function noter(e) {
        const a = ici(), regles = history.state && history.state.regles, place = !a && regles && regles.contenu, n = a ? a.n + 1 : 1;
        const etat = { contenu: Object.assign({}, e, { n, liste: e.vue === 'liste' ? n : a ? a.liste : 0 }) };
        if (place) history.replaceState(Object.assign({ regles }, etat), '', adresse(e)); else history.pushState(etat, '', adresse(e));
        return n;
    }
    /** Recule de k écrans sans rien afficher. */
    const reculer = (k) => k > 0 ? new Promise(r => { muet = r; history.go(-k); }) : Promise.resolve();
    /** L'écran affiché n'est plus « Mon contenu » : son adresse non plus. */
    function nettoyer() {
        if (!new URLSearchParams(location.search).has('contenu')) return;
        const s = Object.assign({}, history.state); delete s.contenu;
        history.replaceState(Object.keys(s).length ? s : null, '', adresse(null));
    }
    /** `montrer(écran)` redessine ; `sortir()` : on a reculé plus loin que « Mon contenu ». */
    function suivre(montrer, sortir) {
        window.addEventListener('popstate', () => {
            if (muet) { const r = muet; muet = null; r(); return; }
            const e = ici();
            if (e) montrer(e); else setTimeout(() => { if (!ici()) sortir(); });      // les règles s'affichent d'abord, si on en venait
        });
    }
    window.ContenuAdresses = { ici, lue, noter, reculer, nettoyer, suivre };
})();
