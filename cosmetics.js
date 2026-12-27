// =====================================================
// cosmetics.js — le fond du site
//
// Applique le choix au démarrage, puis remplit la rubrique « Fond » du menu
// (menu.js). Réglé PAR APPAREIL, sous le préfixe `dnd-`.
// =====================================================
(function () {
    'use strict';
    const get = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    const del = (k) => { try { localStorage.removeItem(k); } catch (e) {} };
    const poser = (k, v) => v ? set(k, v) : del(k);
    const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const $ = (id) => document.getElementById(id);

    // L'ordre est celui des échantillons dans IMG/fonds/apercus.webp (style-decor.css).
    const FONDS = [['', 'Comme le thème'], ['velin', 'Vélin'], ['carte', 'Vieille carte'], ['bois', 'Table de taverne'], ['pierre', 'Donjon'], ['foret', 'Sous-bois'], ['nuit', 'Ciel étoilé'], ['braise', 'Braises'], ['encre', 'Papier marbré']];
    // ---------- Appliquer ----------
    const clair = () => !document.body.classList.contains('theme-dark');
    function appliquer() {
        const connu = (cle) => FONDS.some(x => x[0] === cle) ? cle : '';
        // Une image à soi passe devant le fond choisi.
        const image = get('dnd-custom-background-image');
        document.body.setAttribute('data-bg', image ? '' : connu(get('dnd-bg-style') || '') || (clair() ? 'velin' : ''));     // sans choix, le fond suit le thème
    }
    // ---------- Dessiner ----------
    const carte = (quoi, cle, nom, choisie, apercu) =>
        `<button type="button" class="bb-carte${choisie ? ' is-on' : ''}" data-deco="${quoi}" data-cle="${esc(cle)}" aria-pressed="${choisie}">${apercu}${esc(nom)}</button>`;

    function maj() {
        if (!$('deco-fonds')) return;
        const image = !!get('dnd-custom-background-image');
        const fond = get('dnd-bg-style') || '';
        $('deco-fonds').innerHTML = FONDS.map(([c, n], i) => carte('fond', c, n, !image && c === fond, `<span class="mn-apercu" data-fond="${c}" style="--rang:${!c && clair() ? 1 : i}"></span>`)).join('');
        $('btn-change-bg').textContent = image ? 'Changer mon image' : 'Mettre une image à moi';
        $('btn-reset-bg').hidden = !image;

    }

    async function choisir(quoi, cle) {
        if (quoi === 'fond') {
            // Une image à soi passe devant tous les fonds : en choisir un, c'est la retirer.
            if (get('dnd-custom-background-image') && !await window.Dialogue.confirmer({
                titre: 'Retirer ton image de fond ?', message: 'Ce fond prendra sa place. Ton image restera dans tes fichiers, pas sur le site.', confirmer: 'Changer le fond'
            })) return;
            del('dnd-custom-background-image');
            window.applySavedBackground?.();
            poser('dnd-bg-style', cle);
        }
        appliquer();
        maj();
        // Les échantillons viennent d'être redessinés : on rend sa place au clavier.
        document.querySelector(`#settings-dropdown [data-deco="${quoi}"][data-cle="${CSS.escape(cle)}"]`)?.focus({ preventScroll: true });
    }

    function init() {
        appliquer();
        const menu = $('settings-dropdown');
        if (!menu) return;
        menu.addEventListener('click', (e) => {
            const b = e.target.closest('[data-deco]');
            if (b) choisir(b.dataset.deco, b.dataset.cle);
        });
        document.addEventListener('menu:rubrique', maj);
        document.addEventListener('theme:change', () => { appliquer(); maj(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.Cosmetics = { maj: () => { appliquer(); maj(); } };
})();
