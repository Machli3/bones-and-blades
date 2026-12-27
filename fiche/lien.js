// Sur l'ancienne fiche : ouvre le même personnage dans la nouvelle. Ce qui attend l'envoi vers le compte part d'abord.
document.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-nouvelle-fiche]')) return; const id = localStorage.getItem('dnd-active-char'); if (!id) return;
    document.activeElement?.blur(); if (window.SyncQueue) await window.SyncQueue.quitter();
    location.href = 'fiche/index.html?perso=' + encodeURIComponent(id);
});
