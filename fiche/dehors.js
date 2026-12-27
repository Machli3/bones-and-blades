// Cliquer à côté d'une fenêtre la ferme. Le clic doit commencer ET finir dehors : sélectionner un texte en débordant ne ferme rien.
(function () {
    /** `fermer` : ce qu'on fait ; `forme` : la partie visible, quand la fenêtre est plus grande que ce qu'on voit (le livre). */
    M.fermerDehors = (fen, fermer, forme = () => fen) => {
        let parti = false;
        const dehors = (e) => { if (e.target !== fen) return false; const r = forme().getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
        fen.addEventListener('pointerdown', (e) => { parti = dehors(e); });
        fen.addEventListener('click', (e) => { const oui = parti && dehors(e); parti = false; if (oui) fermer(); });
    };
})();
