// outils.js — les petites fonctions dont tout le site se sert. Chargé en premier, ici et sur la fiche.
window.Outils = {
    /** Rend un texte sans danger dans une page : « < » s'affiche, il n'ouvre plus de balise. */
    esc: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
};
