// =====================================================
// visites.js — ce que racontent la visite guidée et l'aide du menu
//
// Une étape : [quoi montrer, titre, texte]. « Quoi montrer » est un mot des listes
// OU (les photos de IMG/visite) et CIBLES (la vraie fiche).
// Qui s'en sert : visite.js (montrer les étapes) et aide.js (la liste du menu).
// =====================================================
window.Visites = (function () {
    'use strict';
    const OU = {
        pv: ['Combat', 541, 6, 332, 108], ca: ['Combat', 461, 18, 73, 82], carac: ['Combat', 15, 212, 178, 170], mod: ['Combat', 28, 237, 66, 66], sauve: ['Combat', 26, 299, 158, 37], comps: ['Combat', 212, 330, 156, 156], inspi: ['Combat', 168, 52, 56, 56], niveau: ['Combat', 270, 33, 59, 59], attaques: ['Combat', 391, 264, 873, 190], reserves: ['Combat', 391, 458, 429, 129], jets: ['Combat', 391, 594, 429, 86], repos: ['Combat', 835, 458, 429, 260], bonus: ['Combat', 835, 722, 429, 76], de: ['Combat', 1186, 706, 80, 80], etat: ['Combat', 15, 145, 134, 54], partie: ['Combat', 1109, 145, 155, 54], modifier: ['Combat', 1123, 32, 143, 54], onglets: ['Combat', 391, 206, 838, 54], chercher: ['Combat', 15, 58, 52, 48], regles: ['Combat', 64, 58, 52, 48], ouvrir: ['Combat', 15, 12, 52, 48],
        'sorts-toucher': ['Sorts', 391, 264, 873, 92], sorts: ['Sorts', 391, 360, 873, 438], preparer: ['Sorts', 547, 398, 200, 52], cartes: ['Sorts', 410, 458, 190, 52], 'sort-plus': ['Sorts', 1096, 358, 149, 40],
        capacites: ['Capacites', 391, 264, 873, 110], traits: ['Capacites', 391, 378, 429, 110], dons: ['Capacites', 835, 378, 429, 88], maitrises: ['Capacites', 835, 471, 429, 112], resistances: ['Capacites', 835, 587, 429, 88],
        bourse: ['Sac', 391, 264, 873, 112], payer: ['Sac', 1086, 262, 158, 40], sac: ['Sac', 391, 380, 873, 418], objets: ['Sac', 410, 418, 378, 52], rayons: ['Sac', 410, 478, 438, 52],
        livre: ['Carnet', 391, 264, 873, 260], quetes: ['Carnet', 391, 529, 429, 124], notes: ['Carnet', 391, 657, 429, 124], gens: ['Carnet', 835, 529, 429, 124],
        portrait: ['Personnage', 391, 264, 429, 272], histoire: ['Personnage', 835, 264, 429, 180], arcanes: ['Personnage', 391, 640, 873, 158],
        aide: ['Menu', 15, 738, 222, 52], perso: ['Menu', 15, 72, 222, 52], apparence: ['Menu', 15, 118, 222, 52], des: ['Menu', 15, 164, 222, 52], raccourcis: ['Menu', 15, 597, 222, 52], telephone: ['Menu', 15, 644, 222, 52], compte: ['Menu', 15, 690, 222, 52], mj: ['Menu', 15, 506, 222, 52],
        imprimer: ['Imprimer', 266, 294, 509, 140], sauvegardes: ['Imprimer', 15, 257, 222, 52],
        'r-cherche': ['regles', 260, 108, 760, 176], 'r-etats': ['regles', 157, 315, 960, 188], 'r-rayons': ['regles', 76, 535, 1130, 262],
        'c-types': ['contenu', 88, 168, 276, 366], 'c-creer': ['contenu', 646, 173, 424, 56], 'c-coller': ['contenu', 1072, 173, 130, 56], 'c-pack': ['contenu', 858, 32, 344, 56],
        table: ['mj', 80, 80, 820, 130]
    };
    // Et sur la vraie fiche : [onglet, repère]. Un repère qui commence par « = » est le titre d'un bloc.
    // Sans onglet, la chose est toujours à l'écran. Ce qui manque ici se montre en photo.
    const CIBLES = {
        pv: ['', '.vie'], ca: ['', '.bandeau .ca'], inspi: ['', '.inspi'], niveau: ['', '.monter'], etat: ['', '.jeton.vide'], partie: ['', '.partie-lancer'], modifier: ['', '.bandeau .outil, .outil-petit'], chercher: ['', '.loupe'], de: ['', '.des-ouvrir'], aide: ['', '.coin .menu'],
        carac: ['scores', '.carac'], mod: ['scores', '.carac .mod'], sauve: ['scores', '.carac .sauve'], comps: ['scores', '.carac:has([data-jet="Acrobaties"])'],
        attaques: ['combat', '=Attaques'], reserves: ['combat', '=Mes réserves'], repos: ['combat', '=Se reposer'], jets: ['combat', '=Mes jets tout prêts'],
        'sorts-toucher': ['sorts', '=Lancer des sorts'], sorts: ['sorts', '=Mon grimoire'], cartes: ['sorts', '.vue-sorts'], preparer: ['sorts', '[data-fait="preparer"]'], 'sort-plus': ['sorts', '[data-fiche="sorts"][data-i="-1"]'],
        capacites: ['capacites', '=Capacités de classe'], traits: ['capacites', '=Traits'], dons: ['capacites', '=Dons'], maitrises: ['capacites', '=Maîtrises'], resistances: ['capacites', '=Résistances'],
        bourse: ['sac', '=Ma bourse'], payer: ['sac', '[data-fait="bourse"]'], sac: ['sac', '=Mes affaires'], objets: ['sac', '.ajouts'], rayons: ['sac', '.rayons-sac'],
        livre: ['carnet', '=Mon livre'], quetes: ['carnet', '=Quêtes'], notes: ['carnet', '=Notes'], gens: ['carnet', '=Rencontres et lieux'],
        portrait: ['heros', '=Mon personnage'], histoire: ['heros', '=Histoire'], arcanes: ['heros', '.bloc-arcanes']
    };
    // ---------- La visite de départ : joueur ou MJ ----------
    const e = {
        pv: ['pv', 'Tes points de vie', 'Un coup reçu ? Écris le nombre, puis touche « Dégâts ». Pour te soigner, c’est « Soin ».'],
        carac: ['carac', 'Ce que tu sais faire', 'Le MJ demande un jet de Force ? Touche le rond : le dé part, et le bonus est compté.'],
        attaques: ['attaques', 'Tes attaques', 'Touche « Toucher » pour lancer l’attaque, puis « Dégâts » si elle passe.'],
        etat: ['etat', 'Il t’arrive quelque chose', 'Empoisonné, à terre, charmé… Ajoute l’état ici, la fiche te rappelle son effet.'],
        repos: ['repos', 'Souffler un peu', 'Après le combat, un repos te rend des forces. La fiche fait les comptes.'],
        sorts: ['sorts', 'Ton grimoire', 'Touche un sort pour le lire et le lancer. Les emplacements se cochent tout seuls.'],
        capacites: ['capacites', 'Tes pouvoirs', 'Ce que ta classe sait faire, avec un rond à cocher à chaque utilisation.'],
        sac: ['sac', 'Ton sac', 'Tout ce que tu portes, et ta bourse au-dessus. Le jeu a déjà ses objets, tu peux créer les tiens.'],
        livre: ['livre', 'Ton carnet', 'Écris tes aventures dans ton livre. Quêtes, notes et rencontres sont juste en dessous.'],
        niveau: ['niveau', 'Monter de niveau', 'Quand le MJ te le dit, touche le sceau. Je te guide pour chaque choix.'],
        partie: ['partie', 'Le mode partie', 'Pendant le jeu, garde juste l’essentiel sous la main.'],
        chercher: ['chercher', 'Une question en plein jeu ?', 'La loupe cherche dans ta fiche et dans les règles.'],
        modifier: ['modifier', 'Tout se corrige', 'Une case mal recopiée ? « Modifier » les ouvre toutes.'],
        fin: ['aide', 'Tu sais l’essentiel', 'Envie d’en apprendre plus ? Ouvre le menu, puis « Aide et infos » : chaque partie du site a sa visite.']
    };
    const VISITES = {
        joueur: [e.pv, e.carac, e.attaques, e.etat, e.repos, e.sorts, e.sac, e.livre, e.niveau, e.chercher, e.fin],
        mj: [['table', 'Tes tables', 'Crée une table, donne le lien à tes joueurs. Tu y vois leurs fiches, sans jamais les changer.'], ['r-cherche', 'Les règles', 'Tape un mot, la règle arrive.'], ['r-etats', 'Un état vient de tomber ?', 'Touche-le : son effet s’affiche tout de suite.'], ['c-types', 'Mon contenu', 'Tes monstres, tes objets, tes sorts maison : ils se mêlent à ceux du jeu.'], ['c-coller', 'Coller un texte', 'Tu as déjà un texte ? Colle-le, le site range tout dans les bonnes cases.'], e.fin]
    };
    // ---------- L'aide : une visite par partie, à choisir ----------
    const AIDE = [
        ['À la table', [
            ['En combat', 'Guerrier', 'Vie, armure, attaques, états, repos', [e.pv, ['ca', 'Ton armure', 'Il faut faire au moins ce nombre pour te toucher. Touche le bouclier pour voir d’où il vient.'], e.attaques, ['reserves', 'Tes réserves', 'Coche un rond à chaque utilisation. Le repos les rend.'], e.etat, e.repos, e.partie]],
            ['Lancer les dés', 'd12', 'Jets, sauvegardes, compétences, inspiration', [['mod', 'Une caractéristique', 'Touche le rond pour lancer le dé avec ce bonus.'], ['sauve', 'Les sauvegardes', 'Pour résister à un sort ou à un piège.'], ['comps', 'Les compétences', 'Touche le nom pour lancer. Le petit rond montre que tu es doué.'], ['inspi', 'L’inspiration', 'Le MJ te la donne, tu la gardes ici.'], ['jets', 'Tes jets tout prêts', 'Un jet que tu fais souvent ? Garde-le ici.'], ['de', 'Le grand dé', 'Pour lancer n’importe quel dé.']]],
            ['Les sorts', 'Magicien', 'Préparer, lancer, ajouter', [['sorts-toucher', 'Ta magie en chiffres', 'Ton bonus d’attaque, et le nombre que l’ennemi doit atteindre pour résister.'], ['preparer', 'Préparer tes sorts', 'Choisis ceux du jour. Le site compte pour toi.'], ['cartes', 'En cartes ou en liste', 'Prends la vue que tu préfères.'], e.sorts, ['sort-plus', 'Ajouter un sort', 'Écris-le, ou colle son texte : le site range tout.']]],
            ['Les capacités', 'Sceptre', 'Pouvoirs, dons, maîtrises', [e.capacites, ['traits', 'Ce qui vient de ton origine', 'Les traits de ton peuple.'], ['dons', 'Tes dons', 'Ils s’ajoutent en montant de niveau.'], ['maitrises', 'Tes maîtrises', 'Les armes, armures et outils que tu connais.'], ['resistances', 'Résistances et immunités', 'Note ici ce qui te fait moins mal.']]]
        ]],
        ['Ton héros', [
            ['Le sac et l’argent', 'Matériel d’aventurier', 'Objets, bourse, rangement', [['bourse', 'Ta bourse', 'Toutes tes pièces, de cuivre à platine.'], ['payer', 'Payer ou recevoir', 'Écris le prix, la monnaie est rendue toute seule.'], ['objets', 'Ajouter un objet', 'Prends-le dans le jeu, ou crée le tien.'], ['rayons', 'Ranger ton sac', 'Fais tes propres onglets : armes, voyage, trésors…'], e.sac]],
            ['Le carnet', 'Parchemin', 'Livre, quêtes, notes, rencontres', [['livre', 'Ton livre', 'Un chapitre par séance, et les pages se tournent.'], ['quetes', 'Tes quêtes', 'Coche-les quand elles sont finies.'], ['notes', 'Tes notes', 'Un mot de passe, une idée, un indice.'], ['gens', 'Rencontres et lieux', 'Qui tu as croisé, et où.']]],
            ['Ton personnage', 'Humanoïde', 'Portrait, histoire, arcanes, niveau', [['portrait', 'Ton portrait', 'Ajoute une photo ou un dessin.'], ['histoire', 'Son histoire', 'D’où il vient, à quoi il ressemble.'], ['arcanes', 'Tes arcanes', 'Une carte à chaque niveau : elle garde ton héros tel qu’il était.'], e.niveau]]
        ]],
        ['Autour de la fiche', [
            ['Régler le site', 'Outils', 'Apparence, dés, téléphone', [['perso', 'Ce personnage', 'Partager sa fiche, choisir ses règles.'], ['apparence', 'L’apparence', 'Papier ou cuir, taille du texte, fond du site.'], ['des', 'Tes dés', 'Leur matière et leur couleur.'], ['raccourcis', 'Les raccourcis', 'Des touches du clavier pour aller plus vite.'], ['telephone', 'Sur ton téléphone', 'Installe le site comme une appli.']]],
            ['Imprimer et sauvegarder', 'Rouleau', 'Fiche papier, cartes de sorts, copies', [['imprimer', 'Imprimer', 'Ta fiche, remplie ou vierge, et tes sorts en cartes à découper.'], ['sauvegardes', 'Garder une copie', 'Enregistre ton personnage dans un fichier.']]],
            ['Les règles', 'Intelligence', 'Chercher une règle, un état', VISITES.mj.slice(1, 3).concat([['r-rayons', 'Feuilleter', 'Les règles sont rangées par moment de jeu.']])],
            ['Mon contenu', 'Baguette', 'Créer, coller, échanger', [['c-types', 'Tes créations', 'Classes, sorts, monstres… chacun son rayon.'], ['c-creer', 'Créer', 'Remplis les cases, un aperçu te montre le résultat.'], ['c-coller', 'Coller un texte', 'Le site lit le texte et remplit les cases.'], ['c-pack', 'Échanger', 'Donne tes créations à un ami, ou prends les siennes.']]],
            ['Mener une partie', 'Géant', 'L’écran du MJ', [['mj', 'L’écran du MJ', 'Il s’ouvre depuis le menu.'], VISITES.mj[0]]]
        ]]
    ];
    const QUESTIONS = [['Modifier mes points de vie', 'pv', 'Écris le nombre entre les deux boutons, puis touche « Dégâts » ou « Soin ».', 'pv degats soin blesse'], ['Attaquer', 'attaques', e.attaques[2], 'arme frapper combat'], ['Lancer un sort', 'sorts', e.sorts[2], 'magie grimoire'], ['Préparer mes sorts', 'preparer', 'Choisis ceux du jour. Le site compte pour toi.', 'magie'], ['Ajouter un objet', 'objets', 'Prends-le dans le jeu, ou crée le tien.', 'sac inventaire equipement arme'], ['Payer quelque chose', 'payer', 'Écris le prix, la monnaie est rendue toute seule.', 'argent or piece bourse'], ['Monter de niveau', 'niveau', e.niveau[2], 'passer xp suivant'], ['Me reposer', 'repos', 'Choisis un repos court ou long.', 'dormir recuperer'], ['Comprendre ma classe d’armure', 'ca', 'Touche le bouclier pour voir d’où vient le nombre.', 'ca bouclier'], ['Lancer un dé', 'de', 'Touche le grand dé, puis choisis ton lancer.', 'des jet d20'], ['Ajouter un état', 'etat', e.etat[2], 'empoisonne terre condition'], ['Corriger ma fiche', 'modifier', 'Touche « Modifier » : toutes les cases s’ouvrent.', 'changer erreur'], ['Imprimer ma fiche', 'imprimer', 'Remplie ou vierge, et tes sorts en cartes.', 'papier pdf'], ['Changer le thème ou le texte', 'apparence', 'Papier ou cuir, et la taille du texte.', 'clair sombre taille police'], ['Noter une quête', 'quetes', 'Elle est dans ton carnet.', 'carnet mission'], ['Inviter mes joueurs', 'table', 'Crée une table, puis donne le lien.', 'mj groupe code campagne']];
    return { OU, CIBLES, VISITES, AIDE, QUESTIONS };
}());
