// Monter de niveau, imprimer, exporter : ces fenêtres vivent dans le reste du site.
// On les ouvre ici, par-dessus la fiche, sans jamais la quitter. Quand elles ont fini, la fiche relit le personnage.
(function () {
    const F = window.FICHE, { V } = M;
    const TITRES = { niveau: 'La montée de niveau', imprimer: 'L’impression', cartes: 'Les cartes de sorts', exporter: 'L’export', importer: 'L’import', creer: 'Le créateur d’objet', donnees: 'Le fichier de tes données', deconnecter: 'La déconnexion', supprimer: 'La suppression du compte' };
    let boite = null, garde = 0;
    function fermer(suite = {}) {
        if (!boite) return; clearTimeout(garde); const b = boite; boite = null; F.pause = false; b.classList.add('sort'); setTimeout(() => { b.close(); b.remove(); if (suite.perso && suite.perso !== F.id) location.href = './?perso=' + encodeURIComponent(suite.perso); else { if (M.coteMJ) localStorage.removeItem('dnd-active-char'); else { localStorage.setItem('dnd-active-char', F.id); F.ouvrir(); } if (suite.onglet) V.onglet = suite.onglet; if (suite.cree) M.apresCreation(suite.cree); M.dessiner(); setTimeout(M.demanderDons, 300); } }, 180);
    }
    /** `perso` : un autre personnage que celui de la fiche (impression choisie dans le menu). `plus` : ce que le geste doit savoir (créateur d'objet). */
    M.atelier = (geste, perso = F.id, plus = {}) => {
        if (boite || V.lecture) return; if (M.outils) M.outils.fermer?.();
        if (geste === 'niveau' && M.P.niveau >= 20) return M.outils.annoncer('Niveau 20', null, 'Tu es déjà au plus haut niveau.');
        if (geste === 'niveau' && M.P.forme) return M.outils.annoncer('Reprends ta forme d’abord', null, 'Tu es sous une autre forme. Quitte-la, puis monte de niveau.');
        // Une case jamais remplie vaudrait 1 dé de vie là-bas : on y écrit ce que montre cette fiche.
        F.garder(); if (perso === F.id && !M.coteMJ) [['hd-max', M.P.dvMax], ['hd-size', M.P.dvDe]].forEach(([k, v]) => { if (!localStorage.getItem(`${F.id}_dnd-sheet-${k}`)) F.ecrire('dnd-sheet-' + k, String(v)); });
        F.pause = true;      // la fiche n'écrit plus rien tant que l'autre fenêtre travaille
        boite = document.createElement('dialog'); boite.id = 'atelier'; boite.className = 'bb'; boite.setAttribute('aria-label', TITRES[geste]);
        boite.innerHTML = `<p class="attend" role="status">${M.dessin('d20')}<span>${TITRES[geste]} se prépare…</span><button type="button" class="bb-lien">Annuler</button></p><iframe title="${TITRES[geste]}"></iframe>`;
        boite.querySelector('iframe').src = `../index.html?ancienne=1&geste=${geste}&perso=${encodeURIComponent(perso)}${Object.entries(plus).filter(x => x[1] !== undefined && x[1] !== '').map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('')}`;
        boite.querySelector('button').onclick = () => fermer(); boite.addEventListener('cancel', (e) => e.preventDefault());
        document.body.append(boite); boite.showModal(); garde = setTimeout(() => { const s = boite?.querySelector('.attend span'); if (s && !boite.classList.contains('pret')) s.textContent = 'C’est long… Vérifie ta connexion, ou annule et réessaie.'; }, 15000);
    };
    addEventListener('message', (e) => {
        if (e.origin !== location.origin || !boite || e.source !== boite.querySelector('iframe').contentWindow) return;
        if (e.data?.bb === 'pret') { boite.classList.add('pret'); boite.querySelector('iframe').focus(); }
        if (e.data?.bb === 'de') {
            const source = e.source, faces = e.data.faces;
            M.rouler([faces]).catch(() => null).then(r => { const n = r?.[0] || 1 + Math.floor(Math.random() * faces); M.noterDe(faces, n); M.noterJet({ nom: 'Dé de vie, nouveau niveau', total: n, detail: `1d${faces}` }); source.postMessage({ bb: 'de', n }, location.origin); });
        }
        if (e.data?.bb === 'fini') { const dit = e.data.dit; fermer(e.data); if (dit) M.outils.annoncer('Mes données', null, dit); }
        if (e.data?.bb === 'parti') { boite = null; location.replace('../'); }        // plus de compte ici : la fiche n'a rien à réécrire
        if (e.data?.bb === 'rate') { fermer(); M.outils.annoncer('Ça n’a pas marché', null, 'La fenêtre n’a pas pu s’ouvrir. Recharge la page et réessaie.'); }
    });
})();
