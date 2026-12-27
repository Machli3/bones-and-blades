// =====================================================
// menu.js — le menu des options : les rubriques à gauche, leurs réglages à droite
//
// Le contenu est écrit dans index.html. D'autres fichiers y branchent leurs réglages :
// confort.js (lecture), cosmetics.js (décor), legal.js (informations légales),
// script.js (sauvegardes, boutons de la fiche). Ici : ouvrir, fermer, changer de rubrique.
// Pour ouvrir ou fermer d'ailleurs, il suffit de retirer ou poser la classe `hidden`.
// =====================================================
(function () {
    'use strict';
    const CLE = 'dnd-menu-rubrique';
    const DESSINS = {
        menu: 'M4 9C12 7 20 10 28 8M5 16C12 15 21 17 27 16M4 24C13 22 20 25 28 23',
        fermer: 'M7 7C13 13 19 19 25 26M25 6C19 13 13 19 6 25',
        perso: 'M16 4C11 4 10 8 10 11C10 16 13 19 16 19C19 19 22 16 22 11C22 8 21 4 16 4M4 29C5 23 9 21 13 20M28 29C27 23 23 21 19 20',
        affichage: 'M3 16C9 7 23 7 29 16C23 25 9 25 3 16M16 11C10 11 10 21 16 21C22 21 22 11 16 11M16 15V17',
        couleurs: 'M16 4C7 4 3 11 4 17C5 25 11 29 16 28C19 27 17 23 19 21C22 18 28 22 28 15C28 8 23 4 16 4M10 13H10.4M16 9H16.4M22 12H22.4M10 20H10.4',
        des: 'M16 3L28 10V22L16 29L4 22V10L16 3M16 9L9 20H23L16 9M16 3V9M4 10L16 9L28 10M4 22L9 20L16 29L23 20L28 22',
        coffre: 'M4 14C4 8 7 6 10 6H22C25 6 28 8 28 14V26H4V14M4 15H28M13 13H19V19H13V13M16 15.5V17',
        imprimer: 'M9 12V4H23V12M9 24H4V13C4 12 5 12 6 12H27C28 12 28 13 28 14V24H23M9 19H23V29H9V19M12 23H20M12 26H18M24 16H24.4',
        aide: 'M10 11C10 4 22 4 22 11C22 16 16 15 16 21M16 26V26.4',
        compte: 'M11 4C4 4 4 15 11 15C18 15 18 4 11 4M15 13L27 26M22 21L25 18M25 24L28 21',
        livre: 'M16 8C12 5 7 5 3 6V26C7 25 12 25 16 28C20 25 25 25 29 26V6C25 5 20 5 16 8M16 8V28M7 11L12 12M7 16L12 17M20 12L25 11M20 17L25 16',
        appli: 'M10 3C14 3 18 3 22 3C24 4 24 5 24 7V25C24 28 23 29 21 29H11C9 29 8 28 8 26V6C8 4 9 3 10 3M14 25H18M16 8V17M12 14L16 18L20 14',
        mj: 'M5 24C4 18 4 13 4 9C7 12 9 14 11 16C13 12 15 8 16 5C17 8 19 12 21 16C23 14 25 12 28 9C28 13 28 18 27 24C20 23 12 23 5 24M6 28C12 27 20 27 26 28',
        plume: 'M5 28C9 20 14 14 21 10M8 22C5 12 12 5 27 4C28 17 21 25 11 22M14 15V10M18 12L23 13M12 17L18 18',
        trophee: 'M10 4H22C23 13 21 18 16 19C11 18 9 13 10 4M10 7H4C4 12 7 14 11 14M22 7H28C28 12 25 14 21 14M16 19V25M10 28C12 25 20 25 22 28H10'
    };
    const dessin = (nom) => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${DESSINS[nom]}"/></svg>`;

    /** Le menu de la fiche envoie ici avec « ?aller=regles&retour=<personnage> ». On ouvre la page demandée ;
     *  dès qu'on en sort, on retourne à la fiche (ou à l'écran du MJ). */
    async function venirDeLaFiche(aller, rubrique) {
        const q = new URLSearchParams(location.search), ou = q.get('aller') || (q.has('contenu') ? 'contenu' : ''), retour = q.get('retour') || '';
        if (!ou) return;
        const html = document.documentElement, pause = () => new Promise(r => setTimeout(r, 80));
        const ecran = () => (document.querySelector('.screen-view:not(.hidden)') || {}).id;
        for (let i = 0; i < 100 && (!ecran() || ecran() === 'loading-screen' || document.readyState !== 'complete'); i++) await pause();
        const page = { regles: 'rules-screen', contenu: 'homebrew-screen' }[ou], menu = document.getElementById('settings-dropdown');
        // « Mon contenu » rechargé, mais personne n'est connecté : l'écran d'accueil d'abord.
        if (!q.get('aller') && ecran() !== 'home-screen') { html.classList.remove('en-route'); return; }
        try { if (page) { if (window.charger && !(ou === 'regles' ? window.RulesPage : window.Homebrew)) await window.charger(ou === 'regles' ? 'regles' : 'contenu-perso'); aller(ou); } else rubrique(ou); } catch (e) { console.error('[menu]', e); }
        const la = () => page ? ['rules-screen', 'homebrew-screen'].includes(ecran()) : !menu.classList.contains('hidden');
        for (let i = 0; i < 100 && !la(); i++) await pause();
        html.classList.remove('en-route');
        if (!la() || !retour) return;
        while (la()) await pause();
        html.classList.add('en-route');
        location.replace('fiche/index.html?' + (retour.startsWith('mj:') ? 'mj=1&table=' + encodeURIComponent(retour.slice(3)) : 'perso=' + encodeURIComponent(retour)));
    }

    // La flèche « suivant » ramène dans « Mon contenu » après un rechargement de l'accueil.
    window.addEventListener('popstate', () => { if (history.state && history.state.contenu && !document.getElementById('homebrew-screen')) window.Homebrew.open('home-screen'); });

    document.addEventListener('DOMContentLoaded', () => {
        const menu = document.getElementById('settings-dropdown');
        const bouton = document.getElementById('btn-settings-toggle');
        const voile = document.querySelector('.settings-container .mn-voile');
        if (!menu || !bouton) return;
        document.querySelectorAll('.settings-container [data-dessin]').forEach(b => b.insertAdjacentHTML('afterbegin', dessin(b.dataset.dessin)));

        const onglets = [...menu.querySelectorAll('[data-rubrique]')];
        const ficheOuverte = () => !document.getElementById('app-screen').classList.contains('hidden');
        const fermer = () => menu.classList.add('hidden');

        /** Montre une rubrique. `entrer` : sur téléphone, on passe de la liste à la rubrique. */
        function montrer(nom, entrer) {
            const choisi = onglets.find(b => b.dataset.rubrique === nom && !b.hidden) || onglets.find(b => !b.hidden);
            onglets.forEach(b => {
                const on = b === choisi;
                b.classList.toggle('is-on', on);
                if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
                document.getElementById('mn-' + b.dataset.rubrique).hidden = !on;
            });
            if (choisi.dataset.rubrique === 'imprimer') document.querySelector('#mn-imprimer > div').innerHTML = window.MenuImprimer.html(ficheOuverte() ? localStorage.getItem('dnd-active-char') : '');
            menu.dataset.vue = entrer ? 'rubrique' : 'liste';
            menu.querySelector('.mn-page').scrollTop = 0;
            try { sessionStorage.setItem(CLE, choisi.dataset.rubrique); } catch (e) {}
            document.dispatchEvent(new CustomEvent('menu:rubrique', { detail: { nom: choisi.dataset.rubrique } }));
        }

        let ouvert = false;
        function suivre() {
            const maintenant = !menu.classList.contains('hidden');
            if (maintenant === ouvert) return;
            ouvert = maintenant;
            bouton.setAttribute('aria-expanded', String(ouvert));
            voile.classList.toggle('hidden', !ouvert);
            if (!ouvert) return;
            // Les réglages d'un personnage n'ont de sens que sur sa fiche.
            const fiche = ficheOuverte();
            onglets.forEach(b => { if (['perso', 'des'].includes(b.dataset.rubrique)) b.hidden = !fiche; });
            // Ces couleurs et ces cases n'agissent que sur l'ancienne fiche.
            menu.querySelectorAll('[data-ancienne-fiche]').forEach(x => { x.hidden = !fiche; });
            onglets.find(b => b.dataset.rubrique === 'couleurs').lastChild.textContent = document.querySelector('#mn-couleurs > h2').textContent = fiche ? 'Fond et couleurs' : 'Fond';
            const nom = (document.getElementById('char-name') || {}).value;
            document.getElementById('mn-nom').textContent = (nom || '').trim() || 'Ce personnage';
            let derniere = null;
            try { derniere = sessionStorage.getItem(CLE); } catch (e) {}
            montrer(derniere, false);
            if (window.charger) window.charger('confort').catch(() => {});
            setTimeout(() => menu.querySelector('.mn-fermer').focus({ preventScroll: true }), 40);
        }
        new MutationObserver(suivre).observe(menu, { attributes: true, attributeFilter: ['class'] });

        menu.addEventListener('click', (e) => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.rubrique) {
                montrer(b.dataset.rubrique, true);
                if (b.offsetParent === null) menu.querySelector('.mn-retour').focus({ preventScroll: true });
            }
            if (b.classList.contains('mn-retour')) {
                menu.dataset.vue = 'liste';
                menu.querySelector('.mn-liste .is-on').focus({ preventScroll: true });
            }
            if (b.dataset.aller) aller(b.dataset.aller);
            if (b.id === 'btn-mes-donnees') window.Legal.exportAll();
        });

        window.MenuImprimer.brancher(menu, (quoi, id) => {
            fermer();
            // Sur l'ancienne fiche, celle du personnage ouvert s'imprime sans détour.
            if (ficheOuverte() && id === localStorage.getItem('dnd-active-char')) document.getElementById(quoi === 'cartes' ? 'btn-cartes-sorts' : 'btn-export-pdf').click();
            else window.MenuImprimer.ouvrir(quoi, id);
        });

        /** Quitter le menu pour une autre page du site, et pouvoir revenir là d'où l'on vient. */
        function aller(ou) {
            const ecran = [...document.querySelectorAll('.screen-view')].find(x => !x.classList.contains('hidden'));
            const ici = ecran ? ecran.id : 'home-screen';
            fermer();
            if (ou === 'mj') { location.href = 'fiche/index.html?mj=1'; return; }
            if (ou === 'regles' && ici !== 'rules-screen') window.RulesPage.open(ici === 'app-screen' ? ici : 'home-screen');
            if (ou === 'contenu' && ici !== 'homebrew-screen') window.Homebrew.open(['app-screen', 'rules-screen'].includes(ici) ? ici : 'home-screen');
        }

        document.addEventListener('click', (e) => { if (e.target.closest('[data-menu-close]')) fermer(); });
        venirDeLaFiche(aller, (nom) => { menu.classList.remove('hidden'); setTimeout(() => montrer(nom, true)); });
        // La page derrière ne défile pas, et ne bouge pas non plus.
        ['wheel', 'touchmove'].forEach(t => voile.addEventListener(t, (e) => e.preventDefault(), { passive: false }));
        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape' || menu.classList.contains('hidden')) return;
            fermer();
            bouton.focus({ preventScroll: true });
        });
    });

})();
