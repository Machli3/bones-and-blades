// =====================================================
// aide.js — « Aide et infos » dans le menu : une visite par partie du site, et la
// recherche « Comment faire… ? ». Le même contenu à l'accueil (menu.js) et sur la
// fiche (fiche/menu.js) : chacun donne sa boîte, et comment fermer puis rouvrir son menu.
// Les textes sont dans visites.js, la visite elle-même dans visite.js.
// =====================================================
(function () {
    'use strict';
    const { AIDE, QUESTIONS } = window.Visites, CLE = 'bb-aide-vues';
    const PARTIES = AIDE.flatMap(([, l]) => l);
    const ico = (n) => window.Icones.svg(n) || window.Icones.svg('Parchemin');
    const plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const vues = () => { try { return JSON.parse(localStorage.getItem(CLE)) || []; } catch (e) { return []; } };
    const noterVue = (nom) => { try { localStorage.setItem(CLE, JSON.stringify([...new Set([...vues(), nom])])); } catch (e) { /* mémoire pleine */ } };

    const ligne = (attr, dessin, titre, texte = '', vue = false) => `<button type="button" class="aide-ligne" ${attr}>${ico(dessin)}<span><strong>${titre}</strong>${texte}</span>${vue ? '<em>Vu</em>' : ''}</button>`;
    const partie = (p) => ligne(`data-sujet="${PARTIES.indexOf(p)}"`, p[1], p[0], p[2], vues().includes(p[0]));

    // Les petits mots d'une question ne servent pas à chercher.
    const VIDES = new Set(['comment', 'faire', 'pour', 'est', 'ce', 'que', 'je', 'on', 'un', 'une', 'des', 'de', 'la', 'le', 'les', 'du', 'mon', 'ma', 'mes', 'mettre', 'peux', 'puis', 'ou', 'a', 'au', 'en']);
    // « PV » s'écrit partout sur la fiche, mais « points de vie » dans les textes.
    const MEMES = { pv: 'vie', ca: 'armure', dd: 'sauvegarde' };
    function liste(question) {
        const mots = plat(question).split(/[^a-z0-9]+/).filter(m => m && !VIDES.has(m)).map(m => MEMES[m] || m.replace(/(.{3,})[sx]$/, '$1'));
        if (!mots.length) return AIDE.map(([groupe, l]) => `<h3>${groupe}</h3>${l.map(partie).join('')}`).join('') + '<h3>Et aussi</h3>' + ligne('data-revoir="1"', 'Montures et véhicules', 'Refaire la visite de départ');
        const va = (t) => mots.every(m => plat(t).includes(m));
        const q = QUESTIONS.filter(x => va(x[0] + ' ' + x[2] + ' ' + x[3])), p = PARTIES.filter(x => va(x[0] + ' ' + x[2] + ' ' + x[3].map(e => e[1]).join(' ')));
        return (q.length ? '<h3>Je te montre</h3>' + q.map(x => ligne(`data-question="${QUESTIONS.indexOf(x)}"`, 'Variable', x[0])).join('') : '')
            + (p.length ? '<h3>Les visites</h3>' + p.map(partie).join('') : '') || '<p>Rien trouvé. Essaie un autre mot, comme « sac » ou « repos ».</p>';
    }

    /** Remplit `boite`. `menu` : { fermer(), rouvrir(), role } */
    function remplir(boite, menu) {
        boite.innerHTML = '<p>Choisis ce que tu veux découvrir, ou pose ta question.</p><input type="text" class="aide-cherche" placeholder="Comment modifier mes PV ?" aria-label="Chercher dans l’aide" autocomplete="off"><div class="aide-liste" role="status"></div>';
        const champ = boite.querySelector('input'), suite = boite.querySelector('.aide-liste'), montrer = () => { suite.innerHTML = liste(champ.value); };
        montrer(); champ.addEventListener('input', montrer);
        suite.addEventListener('click', (e) => {
            const b = e.target.closest('button'); if (!b) return;
            const d = b.dataset;
            menu.fermer();
            if (d.revoir) window.Visite.decouvrir(menu.role || 'joueur');
            else if (d.sujet) { const p = PARTIES[+d.sujet]; window.Visite.montrer(p[3], { retour: (finie) => { if (finie) noterVue(p[0]); menu.rouvrir(); } }); }
            else { const [titre, cle, texte] = QUESTIONS[+d.question]; window.Visite.montrer([[cle, titre, texte]], { retour: () => menu.rouvrir() }); }
        });
    }
    window.Aide = { remplir };
})();
