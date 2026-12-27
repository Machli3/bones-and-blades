// Le MJ ouvre la fiche d'un joueur, telle que le joueur la voit, sans pouvoir y toucher.
(function () {
    const F = window.FICHE, { esc, V } = M; let rendre = null;
    M.lire = (q) => {
        const j = M.joueur(q); if (!j) return; const p = M.P; rendre = F.emprunter(j); if (!rendre) { M.outils.annoncer('Fiche introuvable', null, 'Ce personnage n’est plus sur cet appareil.'); return M.dessiner(); }
        V.monP = p; V.lecture = q; V.mj = false; V.onglet = 'combat'; V.dernier = null; Object.assign(V, { modifier: false, arranger: false, tableau: false, etat: '', choixEtats: false }); scrollTo(0, 0); M.dessiner();
    };
    /** Rend au MJ sa table. Appelé aussi par le retour arrière. */
    M.finLecture = () => { if (!V.lecture || V.recue) return; rendre?.(); rendre = null; V.monP = null; V.lecture = ''; V.mj = true; V.dernier = null; };

    const dessiner = M.dessiner;
    M.dessiner = () => {
        dessiner(); document.body.classList.toggle('lecture', !!V.lecture); if (!V.lecture) return;
        document.querySelector('.bandeau .coin').innerHTML = '<button type="button" class="bb-btn" data-lecture="fin">' + (V.recue ? 'Fermer' : 'Ma table') + '</button>';
        document.getElementById('fiche').insertAdjacentHTML('afterbegin', `<p class="bande-lecture">Tu lis la fiche ${/^[aeiouyéèêàh]/i.test(M.P.nom) ? 'd’' : 'de '}${esc(M.P.nom)}. Tu ne peux rien y changer.${V.recue === 'court' ? ' Les textes longs sont raccourcis : demande le lien pour tout lire.' : ''}</p>`);
    };
    // En lecture : naviguer et déplier. Tout le reste s'arrête ici, les dés aussi.
    const LIBRE = ['page', 'toutes', 'pile', 'mouvements', 'lecture', 'fen', 'trouve', 'aller', 'voir', 'trophee'];
    document.addEventListener('click', (e) => {
        if (!V.lecture) return; const b = e.target.closest('button'), dans = e.target.closest('#fiche'); if (!b) { if (dans && e.target.closest('input')) e.preventDefault(); return; }
        const d = b.dataset; if (d.lecture) { if (V.recue) { location.href = '../'; return; } M.finLecture(); scrollTo(0, 0); return M.dessiner(); }
        if (!dans || LIBRE.some(k => k in d) || d.s === 'rayon' || /^-?\d+$/.test(d.livre || '')) return;
        e.stopImmediatePropagation(); e.preventDefault(); M.outils.annoncer('En lecture seulement', null, 'Seul le joueur change sa fiche.'); M.dessiner();
    }, true);
    document.addEventListener('pointerdown', (e) => { if (V.lecture && e.target.closest('[data-glisse]')) e.stopImmediatePropagation(); }, true);
    document.addEventListener('beforeinput', (e) => { if (V.lecture && (e.target.closest('#livre') || e.target.id === 'montant')) e.preventDefault(); }, true);
    document.addEventListener('keydown', (e) => { if (V.lecture && (e.key === '/' || e.target.id === 'montant')) e.stopImmediatePropagation(); }, true);
})();
