// =====================================================
// menu-imprimer.js — « Imprimer » et « Exporter » dans le menu, les mêmes partout
// On choisit d'abord le personnage, puis ce qu'on en fait.
// Partagé par le menu du site (menu.js) et celui de la fiche (fiche/menu.js).
// =====================================================
(function () {
    'use strict';
    const esc = window.Outils.esc;
    const liste = () => { try { const l = JSON.parse(localStorage.getItem('dnd-character-list') || '[]'); return Array.isArray(l) ? l.filter(c => c && c.id) : []; } catch (e) { return []; } };
    const classe = (c) => /\d/.test(c.class || '') ? c.class : c.class ? `${c.class} niveau ${c.level || 1}` : `Niveau ${c.level || 1}`;

    const QUOI = {
        imprimer: { rien: 'tu pourras ensuite imprimer sa fiche et ses cartes de sorts', titre: 'Quoi imprimer ?', actions: [['imprimer', 'La fiche', 'Remplie ou vierge, sur papier ou en PDF'], ['cartes', 'Les cartes de sorts', 'À découper, neuf par feuille']] },
        sauvegardes: { rien: 'tu pourras ensuite exporter sa fiche', titre: '', actions: [['exporter', 'Exporter sa fiche', 'Pour la donner à quelqu’un ou la garder de côté']] }
    };

    /** Le contenu de la rubrique. `choisi` : le personnage coché au départ (celui de la fiche ouverte). */
    function html(choisi, rubrique = 'imprimer') {
        const Q = QUOI[rubrique];
        const l = liste(); if (!l.length) return '<p class="mn-aide">Crée d’abord un personnage : ' + Q.rien + '.</p>';
        if (!l.some(c => c.id === choisi)) choisi = l.length === 1 ? l[0].id : '';
        const action = (quoi, titre, aide) => `<button type="button" class="mn-ligne mn-action" data-imprimer="${quoi}"${choisi ? '' : ' disabled'}><span>${titre}<small>${aide}</small></span></button>`;
        return `<h3>Quel personnage ?</h3><div class="mn-persos" role="radiogroup" aria-label="Quel personnage ?">${l.map(c => `<label class="bb-carte"><input type="radio" name="mn-perso-${rubrique}" value="${esc(c.id)}"${c.id === choisi ? ' checked' : ''}><span>${esc(c.name || 'Sans nom')}<small>${esc(classe(c))}</small></span></label>`).join('')}</div>
            ${Q.titre ? `<h3>${Q.titre}</h3>` : ''}${Q.actions.map(a => action(...a)).join('')}`;
    }
    /** Branche la rubrique dans un menu : `faire(quoi, id)` reçoit le choix. */
    function brancher(menu, faire) {
        menu.addEventListener('change', (e) => { if (/^mn-perso/.test(e.target.name)) e.target.closest('.mn-rubrique').querySelectorAll('[data-imprimer]').forEach(b => { b.disabled = false; }); });
        menu.addEventListener('click', (e) => { const b = e.target.closest('[data-imprimer]'), p = b && b.closest('.mn-rubrique').querySelector('[name^="mn-perso"]:checked'); if (b && p) faire(b.dataset.imprimer, p.value); });
    }

    /** Depuis l'accueil : la fenêtre d'impression ou d'export s'ouvre dans un cadre, par-dessus la page. */
    function ouvrir(quoi, id) {
        const nom = quoi === 'exporter' ? 'L’export' : 'L’impression', boite = document.createElement('dialog'); boite.id = 'atelier'; boite.className = 'bb'; boite.setAttribute('aria-label', nom);
        boite.innerHTML = `<p class="attend" role="status"><span>${nom} se prépare…</span><button type="button" class="bb-lien">Annuler</button></p><iframe title="${nom}"></iframe>`;
        const cadre = boite.querySelector('iframe');
        const fermer = () => { removeEventListener('message', ecouter); boite.close(); boite.remove(); localStorage.removeItem('dnd-active-char'); };
        function ecouter(e) {
            if (e.origin !== location.origin || e.source !== cadre.contentWindow || !e.data) return;
            if (e.data.bb === 'pret') { boite.classList.add('pret'); cadre.focus(); }
            if (e.data.bb === 'fini') fermer();
            if (e.data.bb === 'rate') { fermer(); window.showAppToast?.(`${nom} n’a pas pu s’ouvrir. Recharge la page et réessaie.`, 'erreur'); }
        }
        addEventListener('message', ecouter);
        boite.querySelector('button').onclick = fermer; boite.addEventListener('cancel', (e) => e.preventDefault());
        cadre.src = `index.html?ancienne=1&geste=${quoi}&perso=${encodeURIComponent(id)}`;
        document.body.append(boite); boite.showModal();
    }
    window.MenuImprimer = { html, brancher, ouvrir };
})();
