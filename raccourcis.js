// =====================================================
// raccourcis.js — les raccourcis clavier, et la fenêtre où l'on choisit ses touches (accueil, règles, « Mon contenu » et fiche).
// Tout élément `data-raccourcis` ouvre la fenêtre. Aucun raccourci ne marche pendant qu'on écrit.
// Les touches choisies sont gardées dans « bb-raccourcis » : { geste: touche }, seulement celles qui changent.
// =====================================================
(function () {
    'use strict';
    const CLE = 'bb-raccourcis', fiche = !!window.M, un = (s) => document.querySelector(s);
    const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const clic = (s) => { const b = un(s); if (b) b.click(); return !!b; };
    const montre = (id) => { const e = document.getElementById(id); return e && !e.classList.contains('hidden'); };
    /** Le menu n'existe pas pour un visiteur : les raccourcis qui en partent non plus. */
    const menuLa = () => fiche || (un('#btn-settings-toggle') || { getClientRects: () => [] }).getClientRects().length > 0;

    const GESTES = [
        { id: 'chercher', t: '/', dit: 'Chercher', aide: 'Un personnage, un sort, une règle…', faire: () => window.Recherche.ouvrir() },
        { id: 'options', t: 'o', dit: 'Ouvrir les options', faire: () => fiche ? window.M.ouvrirMenu() : menuLa() && clic('#btn-settings-toggle') },
        { id: 'regles', t: 'r', dit: 'Aller aux règles', faire: () => fiche ? window.M.partir('regles') : menuLa() ? clic('[data-aller="regles"]') : window.RulesPage.open('home-screen') },
        { id: 'contenu', t: 'c', dit: 'Aller à mon contenu', faire: () => fiche ? window.M.partir('contenu') : menuLa() && clic('[data-aller="contenu"]') },
        { id: 'partie', t: 'p', dit: 'Mode partie', aide: fiche ? 'La même touche ramène à la fiche' : 'Sur la fiche d’un personnage', faire: () => fiche && !window.M.coteMJ && !window.M.V.lecture && window.M.modePartie(!window.M.V.partie) },
        { id: 'liste', t: '?', dit: 'Voir cette liste', faire: () => montrer() }
    ];
    const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
    const touche = (g) => lire()[g.id] || g.t;
    const direTouche = (t) => t.length === 1 ? t.toUpperCase() : t;
    /** Une touche déjà prise change de place avec l'ancienne. Rend le geste avec qui on a échangé. */
    function changer(g, t) {
        const choix = lire(), autre = GESTES.find(x => x !== g && touche(x) === t), avant = touche(g);
        choix[g.id] = t; if (autre) choix[autre.id] = avant;
        GESTES.forEach(x => { if (choix[x.id] === x.t) delete choix[x.id]; });
        if (Object.keys(choix).length) localStorage.setItem(CLE, JSON.stringify(choix)); else localStorage.removeItem(CLE);
        return autre;
    }

    // ---------- La fenêtre ----------
    function montrer() {
        if (un('dialog.raccourcis')) return;
        const f = document.createElement('dialog'); f.className = 'bb appli-aide raccourcis'; f.setAttribute('aria-labelledby', 'rac-titre');
        f.innerHTML = '<h2 id="rac-titre">Raccourcis clavier</h2><p class="rac-mode">Touche une lettre pour la changer.</p><ul></ul><p class="rac-dit" role="status"></p><div class="rac-bas"><button type="button" class="bb-btn bb-btn-plein" data-rac="fermer">Fermer</button><button type="button" class="bb-lien" data-rac="origine">Remettre les touches du début</button></div>';
        let attend = null; const dit = (m) => { f.querySelector('.rac-dit').textContent = m; };
        const remplir = () => {
            f.querySelector('ul').innerHTML = GESTES.map(g => { const on = attend === g, t = direTouche(touche(g)); return `<li${on ? ' class="attend"' : ''}><button type="button" class="rac-touche" data-geste="${g.id}" aria-label="${g.dit} : touche ${esc(t)}. La changer">${on ? '…' : esc(t)}</button><span>${g.dit}${g.aide ? `<small>${g.aide}</small>` : ''}</span></li>`; }).join('');
            f.querySelector('[data-rac="origine"]').hidden = !Object.keys(lire()).length;
        };
        const viser = (id) => f.querySelector(`[data-geste="${id}"]`).focus();
        f.addEventListener('click', (e) => {
            const b = e.target.closest('button'), d = b ? b.dataset : {};
            if (e.target === f || d.rac === 'fermer') return f.close();
            if (d.rac === 'origine') { localStorage.removeItem(CLE); attend = null; remplir(); return dit('Les touches du début sont revenues.'); }
            if (!d.geste) return; const g = GESTES.find(x => x.id === d.geste);
            attend = attend === g ? null : g; remplir(); viser(g.id); dit(attend ? `Appuie sur la touche que tu veux pour «\u00a0${g.dit}\u00a0».` : '');
        });
        f.addEventListener('keydown', (e) => {
            if (!attend || e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'CapsLock', 'Dead', 'AltGraph'].includes(e.key)) return;
            e.preventDefault(); e.stopPropagation(); const g = attend, t = e.key.toLowerCase();
            if (e.key === 'Escape') { attend = null; remplir(); viser(g.id); return dit(''); }
            if (t.length !== 1 || t === ' ') return dit('Choisis une lettre, un chiffre ou un signe.');
            const autre = changer(g, t); attend = null; remplir(); viser(g.id);
            dit(autre ? `« ${autre.dit} » avait cette touche : il prend ${direTouche(touche(autre))}.` : 'C’est noté.');
        });
        f.addEventListener('cancel', (e) => { if (attend) e.preventDefault(); });
        f.addEventListener('close', () => f.remove());
        remplir(); document.body.append(f); f.showModal(); f.querySelector('[data-rac="fermer"]').focus();
    }

    document.addEventListener('click', (e) => { if (e.target.closest('[data-raccourcis]')) montrer(); });
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.defaultPrevented || window.parent !== window) return;
        if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable]')) return;
        if (un('dialog[open], .dlg-voile, #pj-tutorial:not(.hidden), .pjw-voile') || montre('settings-dropdown')) return;
        const k = e.key.toLowerCase(), g = GESTES.find(x => touche(x) === k); if (!g) return;
        e.preventDefault(); g.faire();
    });
    window.Raccourcis = { montrer };
})();
