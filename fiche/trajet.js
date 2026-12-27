// Retour arrière et retour avant : chaque page ouverte s'ajoute à l'historique du navigateur. Une fenêtre ouverte se ferme d'abord.
(function () {
    const { V } = M, ici = () => V.ecran === 'accueil' ? 'accueil' : V.lecture ? 'lecture/' + V.onglet + '/' + V.lecture : V.mj ? 'mj/' + V.mjPage : 'fiche/' + V.onglet;
    let vu = '', retour = false, rouvre = false;
    const noter = (faire, lieu) => { try { history[faire]({ bb: lieu }, ''); } catch (e) { /* page intégrée sans historique : les boutons suffisent */ } };
    const dessiner = M.dessiner;
    M.dessiner = () => { dessiner(); const l = ici(); if (l === vu) return; if (!vu) noter('replaceState', l); else if (!retour) noter('pushState', l); vu = l; };
    addEventListener('popstate', (e) => {
        if (rouvre) { rouvre = false; return; }
        const fen = document.getElementById('fenetre'), livre = document.getElementById('livre');
        if (fen.open || livre.open) { rouvre = true; history.forward(); (fen.open ? fen.querySelector('[data-fen="annuler"]') : livre.querySelector('[data-livre="fermer"]')).click(); return; }
        const [ecran, page, q] = (e.state?.bb || (M.coteMJ ? 'mj/table' : 'fiche/combat')).split('/'); if (ecran !== 'lecture') M.finLecture(); else { retour = true; if (V.lecture !== q) { M.finLecture(); V.ecran = 'fiche'; M.lire(q); } }
        V.ecran = ecran === 'accueil' ? 'accueil' : 'fiche'; V.mj = ecran === 'mj'; if (V.mj) V.mjPage = page; else if (page) V.onglet = page;
        Object.assign(V, { arranger: false, choixEtats: false, etat: '', modifier: false }); retour = true; M.dessiner(); retour = false; scrollTo(0, 0);
    });
})();
