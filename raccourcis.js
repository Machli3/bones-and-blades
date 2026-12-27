// =====================================================
// raccourcis.js — les raccourcis clavier, et la fenêtre qui les montre (accueil, règles, « Mon contenu » et fiche).
// Tout élément `data-raccourcis` ouvre la fenêtre. Aucun raccourci ne marche pendant qu'on écrit.
// =====================================================
(function () {
    'use strict';
    const fiche = !!window.M, un = (s) => document.querySelector(s);
    const clic = (s) => { const b = un(s); if (b) b.click(); return !!b; };
    const montre = (id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); };
    /** Le menu n'existe pas pour un visiteur : les raccourcis qui en partent non plus. */
    const menuLa = () => fiche || (un('#btn-settings-toggle') || { getClientRects: () => [] }).getClientRects().length > 0;
    const attendre = async (s) => { for (let i = 0; i < 60; i++) { const e = un(s); if (e && e.getClientRects().length) return e; await new Promise(r => setTimeout(r, 60)); } return null; };

    async function chercher() {
        if (montre('homebrew-screen')) { const c = un('#hb-mot'); if (c && c.getClientRects().length) return c.focus(); }
        if (!montre('rules-screen')) return window.Recherche.ouvrir();
        const c = await attendre('#rules-search'); if (c) { c.focus(); c.select(); }
    }
    const TOUCHES = [
        { t: '/', dessin: 'livre', dit: 'Chercher', aide: fiche ? '' : 'Dans la page ouverte, sinon partout', faire: fiche ? null : chercher },          // la fiche a déjà le sien (gestes.js)
        { t: 'Ctrl K', dessin: 'loupe', dit: 'Chercher partout', aide: 'Personnages, règles, sorts, tes créations' },
        { t: 'o', dessin: 'couleurs', dit: 'Ouvrir les options', faire: () => fiche ? window.M.ouvrirMenu() : menuLa() && clic('#btn-settings-toggle') },
        { t: 'r', dessin: 'livre', dit: 'Aller aux règles', faire: () => fiche ? window.M.partir('regles') : menuLa() ? clic('[data-aller="regles"]') : window.RulesPage.open('home-screen') },
        { t: 'c', dessin: 'plume', dit: 'Aller à mon contenu', faire: () => fiche ? window.M.partir('contenu') : menuLa() && clic('[data-aller="contenu"]') },
        ...(fiche ? [{ t: 'p', dessin: 'partie', dit: 'Mode partie', aide: 'Encore « p » pour revenir à la fiche', faire: () => !window.M.coteMJ && !window.M.V.lecture && window.M.modePartie(!window.M.V.partie) }] : []),
        { t: '?', dessin: 'clavier', dit: 'Voir cette liste', faire: () => montrer() },
        { t: 'Échap', dessin: 'aide', dit: 'Fermer ce qui est ouvert' },
        { t: 'Entrée', dessin: 'trophee', dit: 'Valider', aide: fiche ? 'Dans la case des points de vie : 5 soigne, -5 blesse' : '' },
        { t: 'Molette', dessin: 'appli', dit: 'Ouvrir un lien dans un nouvel onglet', aide: 'Clique dessus avec la molette de la souris' }
    ];

    function montrer() {
        if (un('dialog.raccourcis')) return;
        const f = document.createElement('dialog'); f.className = 'bb appli-aide raccourcis'; f.setAttribute('aria-labelledby', 'rac-titre');
        f.innerHTML = `<h2 id="rac-titre">${window.Icones.menu('clavier')}Raccourcis clavier</h2><ul>${TOUCHES.map(x => `<li>${window.Icones.menu(x.dessin)}<span>${x.dit}${x.aide ? `<small>${x.aide}</small>` : ''}</span><kbd>${x.t}</kbd></li>`).join('')}</ul><button type="button" class="bb-btn bb-btn-plein">Compris</button>`;
        f.addEventListener('click', (e) => { if (e.target === f || e.target.closest('button')) f.close(); });
        f.addEventListener('close', () => f.remove());
        document.body.append(f); f.showModal();
    }

    document.addEventListener('click', (e) => { if (e.target.closest('[data-raccourcis]')) montrer(); });
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented || window.parent !== window) return;
        if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
        if (un('dialog[open], .dlg-voile, #pj-tutorial:not(.hidden), .pjw-voile') || montre('settings-dropdown')) return;
        const x = TOUCHES.find(x => x.t === e.key.toLowerCase()); if (!x || !x.faire) return;
        e.preventDefault(); x.faire();
    });
    window.Raccourcis = { montrer };
})();
