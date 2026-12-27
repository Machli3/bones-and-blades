// Les dessins de la maquette : icônes au trait, états et leurs effets au bord de la fiche.
window.M = window.M || {};
(function () {
    const D = M.DESSINS = {
        str: 'M2 3.2h6v2.8h-6ZM2.6 3.2l.5 -.8h4M4.6 6v3.6h.9V6M3 4.2h2.6M3 5h1.6',
        dex: 'M1.4 8.6L8.2 1.8M8.8 1.2l-2.6 .7l1.9 1.9ZM1.4 8.6l-.3 -1.7l1.5 -1.5l.3 1.7ZM1.4 8.6l1.7 .3l1.5 -1.5l-1.7 -.3',
        con: 'M5 8.9C1.2 6 .8 4 1.3 2.9C2 1.3 4.2 1.3 5 3.2C5.8 1.3 8 1.3 8.7 2.9C9.2 4 8.8 6 5 8.9Z',
        int: 'M5 3C3.8 2 2.2 1.9 .9 2.2V7.9C2.3 7.6 3.9 7.8 5 8.7C6.1 7.8 7.7 7.6 9.1 7.9V2.2C7.8 1.9 6.2 2 5 3V8.7M1.9 3.6l2 .4M1.9 4.9l2 .4M6.1 4l2 -.4M6.1 5.3l2 -.4',
        wis: 'M.8 5.2C2.6 2.8 7.4 2.8 9.2 5.2C7.4 7.6 2.6 7.6 .8 5.2ZM5 3.6a1.6 1.6 0 1 0 .01 0M2 3l-.7 -.9M4 2.2l-.2 -1M6 2.2l.2 -1M8 3l.7 -.9',
        cha: 'M1.4 7.6L1 3L3.3 5L5 2L6.7 5L9 3L8.6 7.6ZM1.5 8.6h7',
        scores: 'M2 1.2h6v7.6h-6ZM3.2 3h3.6M3.2 4.6h3.6M3.2 6.2h2.2',
        combat: 'M1.4 1.4L7 7M8.6 1.4L3 7M5.8 8.2l2.4 -2.4M4.2 8.2L1.8 5.8M7.2 7.2l1.5 1.5M2.8 7.2L1.3 8.7',
        sorts: 'M5 .9L6 4L9.1 5L6 6L5 9.1L4 6L.9 5L4 4ZM8 1.3v1.4M7.3 2h1.4M2 7.3v1.2M1.4 7.9h1.2',
        capacites: 'M5 1C6.8 3 7.8 4.4 7.6 6.2C7.4 8 6.2 9 5 9C3.6 9 2.5 8 2.4 6.4C2.3 5.2 3 4.5 3.4 3.6C3.9 4.2 4.1 4.6 4.2 5C4.9 4 5.2 2.6 5 1Z',
        sac: 'M2.4 3.6C1.6 5 1.4 7 2 8.8h6C8.6 7 8.4 5 7.6 3.6ZM2.4 3.6C3 2.4 7 2.4 7.6 3.6M3.6 2.7C3.6 .9 6.4 .9 6.4 2.7M3.4 5.6h3.2v1.8H3.4Z',
        carnet: 'M8.6 1C5.5 1.4 3.4 3.4 2.6 6.6L1.4 9M2.6 6.6C5 6.8 7.6 5 8.6 1M4.6 3.9l.4 1.7M6 2.6l.5 1.6',
        d20: 'M5 .5L9 2.7V7.3L5 9.5L1 7.3V2.7ZM5 2.4L7.6 6.6H2.4ZM5 .5V2.4M9 2.7L5 2.4L1 2.7L2.4 6.6L1 7.3M9 2.7L7.6 6.6L9 7.3M2.4 6.6L5 9.5L7.6 6.6',
        etoile: 'M5 1.2L6 3.9L8.9 4L6.6 5.8L7.4 8.6L5 7L2.6 8.6L3.4 5.8L1.1 4L4 3.9Z',
        perso: 'M1.4 1.6h3v3h-3ZM5.6 1.6h3v3h-3ZM1.4 5.6h3v3h-3ZM7.1 5.6v3M5.6 7.1h3',
        groupe: 'M5 1.4a1.5 1.5 0 1 0 .01 0M2.6 8.8C2.6 4.4 7.4 4.4 7.4 8.8ZM1.9 2.8a1.1 1.1 0 1 0 .01 0M.6 7.4C.6 5.6 1.6 5.2 2.6 5.4M8.1 2.8a1.1 1.1 0 1 0 .01 0M9.4 7.4C9.4 5.6 8.4 5.2 7.4 5.4',
        plus: 'M5 1.8C5.1 4 4.9 6 5 8.2M1.8 5C4 4.9 6 5.1 8.2 5',
        crayon: 'M1.6 8.4L2.2 6.2L7 1.4L8.6 3L3.8 7.8ZM6.2 2.2L7.8 3.8',
        menu: 'M2 3.1C4 2.8 6 3.3 8 3M2 5.1C4.4 4.9 6 5.2 8 5M2 7.1C4 6.8 6.4 7.3 8 7',
        heros: 'M5 1.2a1.9 1.9 0 1 0 .01 0M1.5 8.9C1.7 6 3.2 5.4 5 5.4C6.8 5.4 8.3 6 8.5 8.9ZM3.6 5.6L5 7.2L6.4 5.6',
        maison: 'M1 5.2L5 1.4L9 5.2M2.2 4.4V8.7H7.8V4.4M4.1 8.7V6.2H5.9V8.7',
        livre: 'M5 2.6C3.8 1.7 2.3 1.6 1 1.9V8C2.3 7.8 3.8 7.9 5 8.8C6.2 7.9 7.7 7.8 9 8V1.9C7.7 1.6 6.2 1.7 5 2.6V8.6M2.3 3.5L3.8 3.8M2.3 5.1L3.8 5.4M6.2 3.8L7.7 3.5M6.2 5.4L7.7 5.1',
        poignee: 'M3.6 2h.01M6.4 2h.01M3.6 5h.01M6.4 5h.01M3.6 8h.01M6.4 8h.01',
        concentration: 'M5 5C5 4.4 5.9 4.4 5.9 5.1C5.9 6.2 4 6.3 4 4.9C4 3.2 6.9 3 7 5.1C7.1 7.4 3 7.7 2.9 4.9C2.8 2 7.2 1.5 8.1 4.4C8.6 6.4 7.4 8.2 5.6 8.6'
    };
    // Les traits viennent d'encre.js : la même chose, repassée à la plume. Une gravure a sa couleur (--c) posée dessous.
    M.dessin = (k) => { const g = M.ENCRE_ETATS[k.replace('etat-', '')];
        return g ? `<svg class="d gravure" viewBox="0 0 240 240" aria-hidden="true"><path class="lavis" d="${g[1]}"/><path d="${g[0]}"/></svg>` : M.ENCRE[k] ? `<svg class="d" viewBox="0 0 100 100" aria-hidden="true"><path d="${M.ENCRE[k]}"/></svg>`
            : `<svg class="d trait" viewBox="0 0 10 10" aria-hidden="true"><path d="${D[k]}"/></svg>`; };

    // Chaque état : son dessin, sa règle en clair, ce qui passe en désavantage, sa couleur et le motif des coins.
    const E = (nom, trait, regle, desav, couleur, motif) => ({ nom, trait, regle, desav, couleur, motif });
    M.ETATS = [
        E('À terre', 'M1 8.6h8M2.2 6a.9 .9 0 1 0 .01 0M3.2 7L6 6.8L8.6 7.6M6 6.8L7.4 5.4M5 1.2v3.2M3.9 3.4L5 4.6L6.1 3.4', 'Tu rampes. Tes attaques ont un désavantage, et on te touche plus facilement au contact.', ['attaque'], '#9a7647', 'racines'),
        E('Agrippé', 'M3 8.8V6.2L1.8 4.6C1.5 4 2.2 3.6 2.7 4.1L3.4 4.9V2.2C3.4 1.5 4.3 1.5 4.3 2.2V4.3V1.5C4.3 .9 5.2 .9 5.2 1.5V4.3V1.9C5.2 1.3 6.1 1.3 6.1 1.9V4.5V2.8C6.1 2.2 7 2.2 7 2.8V6.4L6.4 8.8Z', 'Quelqu’un te tient : ta vitesse tombe à zéro.', [], '#a5583c', 'tentacules'),
        E('Assourdi', 'M3 4C3 1 7.2 1 7.2 4C7.2 5.6 5.8 5.8 5.6 7.2C5.4 8.8 3.6 8.8 3.4 7.4M4.2 4.2C4.2 2.6 6 2.6 6 4C6 4.8 5 4.8 5 5.6M1.4 8.8L8.8 1.2', 'Tu n’entends plus rien. Les tests qui demandent d’entendre échouent.', [], '#b08d57', 'cloches'),
        E('Aveuglé', D.wis + 'M1.6 8.4L8.4 1.6', 'Tu ne vois plus. Tes attaques ont un désavantage, celles qui te visent ont l’avantage.', ['attaque'], '#7d6a8c', 'ombre'),
        E('Charmé', D.con, 'Tu ne peux pas attaquer la personne qui t’a charmé, et elle te parle avec l’avantage.', [], '#c25a78', 'coeurs'),
        E('Effrayé', 'M5 1a4 4 0 1 0 .01 0M3.4 3.8v.9M6.6 3.8v.9M3.6 7.2C4 5.8 6 5.8 6.4 7.2ZM2.8 2.9l1 -.5M7.2 2.9l-1 -.5', 'Tant que tu vois ce qui te fait peur : désavantage aux attaques et aux tests, et tu n’oses pas t’en approcher.', ['attaque', 'test'], '#8263b5', 'yeux'),
        E('Empoisonné', 'M4 1.2h2M4.3 1.2v2.6L2.3 7.4C1.9 8.2 2.3 8.9 3.1 8.9h3.8C7.7 8.9 8.1 8.2 7.7 7.4L5.7 3.8V1.2M3.1 6.2h3.8M4.4 7.5h.01M5.6 7.1h.01', 'Désavantage aux attaques et aux tests de caractéristique.', ['attaque', 'test'], '#6f9a3e', 'coulures'),
        E('Entravé', 'M3.9 4.4L2 6.3C.9 7.4 2.6 9.1 3.7 8L5 6.7M6.1 5.6L8 3.7C9.1 2.6 7.4 .9 6.3 2L5 3.3M3.8 6.2L6.2 3.8', 'Tu ne bouges plus. Désavantage aux attaques et aux sauvegardes de Dextérité.', ['attaque', 'save:dex'], '#8a8378', 'chaines'),
        E('Étourdi', 'M1.2 5.6C3 7.2 7 7.2 8.8 5.6M2 2.2v1.8M1.1 3.1h1.8M5 .9v2.2M3.9 2h2.2M8 2.2v1.8M7.1 3.1h1.8M3 8.6C4 8 6 8 7 8.6', 'Tu ne peux rien faire. Tu rates les sauvegardes de Force et de Dextérité.', [], '#d0a040', 'astres'),
        E('Inconscient', 'M1 5.6C1.8 6.6 3.2 6.6 4 5.6M5.4 5.6C6.2 6.6 7.6 6.6 8.4 5.6M6.4 1h2L6.4 3.4h2M4.3 2h1.2L4.3 3.6h1.2M3.6 8.2h2.4', 'Tu es à terre et tu lâches tout. Un coup au contact est un coup critique.', [], '#5f7396', 'ombre'),
        E('Invisible', 'M5 1.2a1.5 1.5 0 1 0 .01 0M2.4 8.8C2.4 4.6 7.6 4.6 7.6 8.8', 'On ne te voit pas. Tes attaques ont l’avantage, celles qui te visent un désavantage.', [], '#7fa9b0', 'brume'),
        E('Incapable d’agir', 'M5 1.2a3.8 3.8 0 1 0 .01 0M2.3 2.3L7.7 7.7', 'Ni action, ni action bonus, ni réaction.', [], '#8c7a66', 'ombre'),
        E('Paralysé', 'M5 .8v8.4M1.4 2.9L8.6 7.1M8.6 2.9L1.4 7.1M4 1.6L5 2.6L6 1.6M4 8.4L5 7.4L6 8.4M1.6 4.2L2.9 3.8L2.6 2.4M8.4 5.8L7.1 6.2L7.4 7.6M8.4 4.2L7.1 3.8L7.4 2.4M1.6 5.8L2.9 6.2L2.6 7.6', 'Tu es figé sur place. Tu rates les sauvegardes de Force et de Dextérité.', [], '#6fa8c8', 'glace'),
        E('Pétrifié', 'M1.4 8.6L1 5.6L2.6 2.4L5.6 1.2L8.2 3L9 6.4L8 8.6ZM5.4 1.4L4.6 3.8L5.8 5.2L4.4 8.4M5.8 5.2L7.8 5.8', 'Tu es changé en pierre. Tu ne sens plus rien et tu résistes à tous les dégâts.', [], '#8f8778', 'fissures')
    ];
    M.ETATS.forEach(e => { D['etat-' + e.nom] = e.trait; });
    // Les états inventés par le joueur (M.P.mesEtats) passent d'abord ; l'épuisement et la concentration ont leur propre fenêtre.
    M.etat = (nom) => (M.P?.mesEtats || []).find(e => e.nom === nom) || M.ETATS.find(e => e.nom === nom);
    /** L'image d'un état : une photo importée, ou une gravure de la banque. */
    M.image = (e) => /^data:image\/[a-z+]+;base64,[\w+/=]+$/.test(e.photo || '') ? `<img class="d photo" src="${e.photo}" alt="">` : M.dessin('etat-' + (e.image || e.nom));
    // Ces états empêchent de se concentrer.
    M.COUPENT = ['Incapable d’agir', 'Étourdi', 'Paralysé', 'Pétrifié', 'Inconscient'];
    // La banque d'effets, avec un nom clair. La banque d'images, elle, est dans encre.js.
    M.EFFETS = { '': 'Aucun', flammes: 'Flammes', glace: 'Glace', eclairs: 'Éclairs', pluie: 'Pluie', brume: 'Brume', ombre: 'Ombre', coulures: 'Coulures', crocs: 'Crocs', yeux: 'Yeux', tentacules: 'Tentacules', chaines: 'Chaînes', toiles: 'Toiles', racines: 'Racines', fissures: 'Fissures', feuillage: 'Feuillage', plumes: 'Plumes', coeurs: 'Cœurs', astres: 'Astres', cloches: 'Cloches', runes: 'Runes' };

    // L'effet : une frise à l'encre qui pend sous le bandeau, derrière la fiche. Elle ne cache jamais rien.
    M.effet = (nom) => { const e = typeof nom === 'string' ? M.etat(nom) : nom; if (!e || !e.motif) return ''; const [encre, lavis] = M.FRISES[e.motif], m = (u) => `-webkit-mask-image:${u};mask-image:${u}`.replace(/"/g, '&quot;');
        return `<div class="frise" style="--c:${M.esc(e.couleur)}">${lavis ? `<i class="lavis" style="${m(lavis)}"></i>` : ''}<i style="${m(encre)}"></i></div>`; };
})();
