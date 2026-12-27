// =====================================================
// dessins.js — les petits dessins peints du site (menu, règles, « Mon contenu »).
//
// Ils sont rangés sur des planches (dessins/*.webp), peintes par tools/dessins/peindre.mjs.
// `Icones.svg('Dragon')` rend le dessin, ou '' s'il n'existe pas (on garde alors le mot seul) ;
// `Icones.menu('livre')` rend un dessin du menu.
// =====================================================
(function () {
    'use strict';
    const LARGEUR = 12, places = {}; Object.entries(window.DESSINS_PEINTS).forEach(([p, l]) => { places[p] = new Map(l.map((n, i) => [n, i])); });
    /** Un carré qui montre la planche (style-pinceau.css) à la place du dessin. */
    function morceau(planche, nom, classe) {
        const i = places[planche].get(nom); if (i === undefined) return '';
        const n = places[planche].size, l = Math.min(LARGEUR, n), h = Math.ceil(n / LARGEUR), part = (k, sur) => sur > 1 ? +(k / (sur - 1) * 100).toFixed(3) + '%' : '0';
        return `<i class="${classe}" aria-hidden="true" style="--l:${l * 100}% ${h * 100}%;--ou:${part(i % LARGEUR, l)} ${part(Math.floor(i / LARGEUR), h)}"></i>`;
    }

    // Le même dessin sert à plusieurs mots.
    const MEMES = {
        // Les rayons des règles et les types de « Mon contenu »
        monsters: 'Dragon', 'magic-items': 'Objet merveilleux', equipment: 'Matériel d’aventurier', spells: 'Baguette', classes: 'Armures', subclasses: 'Barbare',
        races: 'Elfe', subraces: 'Nain', backgrounds: 'Parchemin',
        'Arme': 'Armes', 'Armure': 'Armures', 'Variable': 'Courant',
        'Artificier': 'Artificiel', 'Humain': 'Humanoïde', 'Goliath': 'Géant', 'Dressage': 'Bête',
        'Don général': 'feats', 'Style de combat': 'Guerrier', 'Autre don': 'Objet merveilleux', 'Sauvegarde': 'Armures', 'Sort': 'Baguette', 'Outil': 'Outils',
        'Savoir lancer des sorts': 'Baguette', 'Lance des sorts': 'Baguette', 'Caractéristique': 'Force', 'Maîtrise': 'Armes',
        'Évocation': 'Élémentaire', 'Nécromancie': 'Mort-vivant', 'Plus de temps': 'Histoire', 'Rituel': 'Arcanes',
        'Grimpe': 'Athlétisme', 'De guerre': 'Guerrier', 'Courante': 'Géant', 'À distance': 'Rôdeur', 'Corps à corps': 'Armes'
    };
    // Un objet magique a derrière lui un halo de la couleur de sa rareté.
    const RARETES = { 'Peu courant': 'peu', 'Rare': 'rare', 'Très rare': 'tres', 'Légendaire': 'legende', 'Artefact': 'artefact' };
    function svg(nom, rarete) {
        if (/^Niveau \d+$/.test(nom)) nom = 'Niveau';
        return morceau('regles', places.regles.has(nom) ? nom : MEMES[nom], 'ico' + (RARETES[rarete] ? ' ico-' + RARETES[rarete] : ''));
    }

    const ESPECES = [[/elfe|elfique|drow/, 'Elfe'], [/nain/, 'Nain'], [/halfelin|hobbit/, 'Halfelin'], [/drak|dragon/, 'Drakéide'], [/gnome/, 'Gnome'], [/\borc|orque/, 'Orc'],
        [/tief|diabl|demon/, 'Tieffelin'], [/aasimar|celest|ange/, 'Aasimar'], [/goliath|geant/, 'Goliath'], [/humain/, 'Humain']];
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    /** Le dessin d'une espèce, d'après son nom ; une silhouette si on ne la connaît pas. */
    const espece = (nom) => (ESPECES.find(([r]) => r.test(plat(nom))) || [0, 'Humanoïde'])[1];

    window.Icones = { svg, espece, menu: (nom) => morceau('menu', nom, 'mn-peint') };
})();
