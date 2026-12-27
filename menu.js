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
    };
    const dessin = (nom) => window.Icones.menu(nom) || `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${DESSINS[nom]}"/></svg>`;

    /** Le menu de la fiche envoie ici avec « ?aller=regles&retour=<personnage> ». On ouvre la page demandée ;
     *  dès qu'on en sort, on retourne à la fiche (ou à l'écran du MJ). */
    async function venirDeLaFiche(aller, rubrique) {
        const q = new URLSearchParams(location.search), ou = window.Adresses.ou() || q.get('aller') || '', retour = q.get('retour') || '';
        if (!ou) return;
        const html = document.documentElement, pause = () => new Promise(r => setTimeout(r, 80));
        const ecran = () => (document.querySelector('.screen-view:not(.hidden)') || {}).id;
        for (let i = 0; i < 100 && (!ecran() || ecran() === 'loading-screen' || document.readyState !== 'complete'); i++) await pause();
        const page = { regles: 'rules-screen', contenu: 'homebrew-screen' }[ou], menu = document.getElementById('settings-dropdown');
        // « Mon contenu » rechargé, mais personne n'est connecté : l'écran d'accueil d'abord.
        // (Les règles, elles, se lisent sans compte.)
        if (!q.get('aller') && ou !== 'regles' && ecran() !== 'home-screen') { html.classList.remove('en-route'); return; }
        try { if (page) { if (window.charger && !(ou === 'regles' ? window.RulesPage : window.Homebrew)) await window.charger(ou === 'regles' ? 'regles' : 'contenu-perso'); if (window.Adresses.ou() === 'regles') window.RulesPage.ouvrirAdresse(ecran()); else aller(ou); } else rubrique(ou); } catch (e) { console.error('[menu]', e); }
        const la = () => page ? ['rules-screen', 'homebrew-screen'].includes(ecran()) : !menu.classList.contains('hidden');
        for (let i = 0; i < 100 && !la(); i++) await pause();
        html.classList.remove('en-route');
        if (!la() || !retour) return;
        while (la()) await pause();
        html.classList.add('en-route');
        location.replace('fiche/?' + (retour.startsWith('mj:') ? 'mj=1&table=' + encodeURIComponent(retour.slice(3)) : 'perso=' + encodeURIComponent(retour)));
    }

    // La flèche « suivant », ou une adresse collée dans la barre, ramène dans les règles ou dans « Mon contenu » après un rechargement de l'accueil.
    window.addEventListener('popstate', () => { if (window.Adresses.ou() === 'regles' && !document.getElementById('rules-screen')) window.RulesPage.ouvrirAdresse((document.querySelector('.screen-view:not(.hidden)') || {}).id); });
    window.addEventListener('popstate', () => { if (history.state && history.state.contenu && !document.getElementById('homebrew-screen')) window.Homebrew.open('home-screen'); });

    document.addEventListener('DOMContentLoaded', () => {
        const menu = document.getElementById('settings-dropdown');
        const bouton = document.getElementById('btn-settings-toggle');
        const voile = document.querySelector('.settings-container .mn-voile');
        if (!menu || !bouton) return;
        document.querySelectorAll('[data-dessin]').forEach(b => b.insertAdjacentHTML('afterbegin', dessin(b.dataset.dessin)));

        const onglets = [...menu.querySelectorAll('[data-rubrique]')];
        const fermer = () => menu.classList.add('hidden');

        /** Montre une rubrique. `entrer` : sur téléphone, on passe de la liste à la rubrique. */
        function montrer(nom, entrer) {
            const choisi = onglets.find(b => b.dataset.rubrique === nom) || onglets[0];
            onglets.forEach(b => {
                const on = b === choisi;
                b.classList.toggle('is-on', on);
                if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
                document.getElementById('mn-' + b.dataset.rubrique).hidden = !on;
            });
            ['imprimer', 'sauvegardes'].filter(r => r === choisi.dataset.rubrique).forEach(r => { document.querySelector(`#mn-${r} > .mn-quel`).innerHTML = window.MenuImprimer.html('', r); });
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
            window.MenuImprimer.ouvrir(quoi, id);
        });

        /** Quitter le menu pour une autre page du site, et pouvoir revenir là d'où l'on vient. */
        function aller(ou) {
            const ecran = [...document.querySelectorAll('.screen-view')].find(x => !x.classList.contains('hidden'));
            const ici = ecran ? ecran.id : 'home-screen';
            fermer();
            if (ou === 'mj') { location.href = 'fiche/?mj=1'; return; }
            if (ou === 'regles' && ici !== 'rules-screen') window.RulesPage.open('home-screen');
            if (ou === 'contenu' && ici !== 'homebrew-screen') window.Homebrew.open(ici === 'rules-screen' ? ici : 'home-screen');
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
