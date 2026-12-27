// À la fin de la création : ouvre la fiche du personnage. Ce qui attend l'envoi vers le compte part d'abord.
window.ouvrirSaFiche = async () => {
    const id = localStorage.getItem('dnd-active-char'); if (!id) return;
    document.activeElement?.blur(); if (window.SyncQueue) await window.SyncQueue.quitter();
    sessionStorage.removeItem('bnb-creation');          // la création est finie : revenir en arrière ne la relance pas
    location.href = 'fiche/index.html?perso=' + encodeURIComponent(id);
};
