// =====================================================
// dessins-heros.js — les petits dessins des classes, des espèces, des historiques, des dons et des sorts.
// Même trait que dessins.js (un carré de 32 sur 32) ; ils s'ajoutent à `Icones`.
// =====================================================
(function () {
    'use strict';
    const rond = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 0 ${x + r} ${y}A${r} ${r} 0 1 0 ${x - r} ${y}`;
    const ECU = 'M16 4C12 7 8 7 5 7C5 17 8 25 16 29C24 25 27 17 27 7C24 7 20 7 16 4',
        LIVRE = 'M16 9C12 6 7 6 3 7V26C7 25 12 25 16 28C20 25 25 25 29 26V7C25 6 20 6 16 9M16 9V28',
        BULLE = 'M4 6H28V21H16L9 28V21H4V6',
        ECLAT = 'M16 9C16.5 14 18 15.5 22 16C18 16.5 16.5 18 16 23C15.5 18 14 16.5 10 16C14 15.5 15.5 14 16 9';
    /** Une silhouette debout de h unités de haut, pieds au sol. Toute petite, elle perd ses détails. */
    const taille = (h) => { const s = h / 26, X = (n) => +(16 + n * s).toFixed(1), Y = (n) => +(28 - n * s).toFixed(1), tete = rond(16, Y(22), +(3.6 * s).toFixed(1));
        if (h < 16) return `${tete}M16 ${Y(17)}V${Y(8)}M${X(-6)} ${Y(13)}H${X(6)}M${X(-5)} 28L16 ${Y(8)}L${X(5)} 28M3 28H29`;
        return `${tete}M${X(-7)} ${Y(9)}L${X(-4)} ${Y(17)}H${X(4)}L${X(7)} ${Y(9)}M${X(-4)} ${Y(17)}L${X(-3.5)} 28M${X(4)} ${Y(17)}L${X(3.5)} 28M16 ${Y(9)}V28M3 28H29`; };

    window.Icones.ajouter({
        // Les classes
        'Barbare': 'M16 4V29M16 8C12 4 7 5 5 8C4 13 5 17 7 19C10 16 13 15 16 16M16 8C20 4 25 5 27 8C28 13 27 17 25 19C22 16 19 15 16 16M14 25H18',
        'Barde': 'M9 5C4 14 7 25 16 26C25 25 28 14 23 5M9 5C12 5 12 9 10 10M23 5C20 5 20 9 22 10M8 11H24M13 11V25M16 11V26M19 11V25M12 29H20M16 26V29',
        'Clerc': rond(21, 11, 5) + 'M16 14L4 26M18 16L6 28M4 26L6 28M21 3V6M21 16V19M13 11H16M26 11H29M15 5L17.5 7.5M27 5L24.5 7.5M27 17L24.5 14.5',
        'Druide': 'M5 29C9 22 14 16 22 9M8 25C4 22 5 18 8 18C6 14 9 11 12 12C12 7 17 6 19 8C21 4 26 3 28 4C29 7 28 11 24 13C26 15 25 20 20 20C21 23 18 26 14 24C13 27 10 27 8 25M13 17V13M18 13H22M12 19H17',
        'Guerrier': 'M5 4L22 22M5 4L6 8L20 24M5 4L9 5L24 20M18 26L26 18M24 22L28 27M27 4L18 13M27 4L23 5L16 12M27 4L26 8L19 15M14 26L6 18M13 17L8 22M15 19L10 24M8 22L4 27',
        'Moine': 'M8 15C8 11 12 11 12 14V12C12 9 16 9 16 12C16 9 20 9 20 12V13C20 10 25 10 25 14V20C25 24 22 26 21 29H11C10 25 7 23 7 19C7 16 8 15 12 16H17C20 16 20 20 17 20H14M12 14V16M16 12V16M20 13V17',
        'Paladin': ECU + ECLAT,
        'Rôdeur': 'M8 4C20 2 30 12 28 24M8 4L28 24M4 28L26 6M26 6L20 7M26 6L25 12M4 28V23M4 28H9M7 25V20M7 25H12',
        'Roublard': 'M16 3C8 6 6 14 6 22L4 29H28L26 22C26 14 24 6 16 3M16 9C11 11 10 16 11 21C13 24 19 24 21 21C22 16 21 11 16 9M13 17L15 18M19 17L17 18',
        'Ensorceleur': 'M16 3C18 8 23 10 23 15C23 19 20 21 16 21C12 21 9 19 9 15C9 12 11 11 12 8C13 11 14 11 15 11C16 8 15 6 16 3M4 22C7 28 11 29 16 29C21 29 25 28 28 22M4 22C7 22 8 24 10 25M28 22C25 22 24 24 22 25',
        'Occultiste': 'M3 17C9 9 23 9 29 17C23 25 9 25 3 17M16 11C13 14 13 20 16 23C19 20 19 14 16 11M8 9L6 4M13 7L12 2M19 7L20 2M24 9L26 4M16 27V30',
        'Magicien': 'M19 3C13 8 10 15 8 23M19 3C18 7 22 8 24 11C21 10 20 10 19 10C21 15 23 19 24 23M8 23C3 23 2 26 4 27C11 30 21 30 28 27C30 26 29 23 24 23C19 25 13 25 8 23M15 14V20M12 17H18',
        // Leur magie, leur dé de vie
        'Lanceur complet': LIVRE + 'M9.5 11C10 14.5 10.5 15 13 15.5C10.5 16 10 16.5 9.5 20C9 16.5 8.5 16 6 15.5C8.5 15 9 14.5 9.5 11M20 13H25M20 17H25M20 21H24',
        'Demi-lanceur': 'M23 3L9 18M23 3L22 8L11 20M23 3L18 4L7 16M4 15L13 24M8 19L3 25M24 16C24.5 20 26 21.5 30 22C26 22.5 24.5 24 24 28C23.5 24 22 22.5 18 22C22 21.5 23.5 20 24 16',
        'Tiers-lanceur': ECLAT + 'M6 7H6.3M26 8H26.3M7 25H7.3M25 25H25.3',
        'Magie de pacte': 'M25 15V4H7V28H15M11 9H21M11 13H21M11 17H15' + rond(21, 20, 3.5) + 'M19 23L18 29L21 27L24 29L23 23',
        'Sans magie': 'M16 3C17 11 20 15 29 16C20 17 17 21 16 29C15 21 12 17 3 16C12 15 15 11 16 3M5 5L27 27',
        d6: 'M16 3L28 9V22L16 29L4 22V9L16 3M4 9L16 15L28 9M16 15V29',
        d8: 'M16 2L28 9V23L16 30L4 23V9L16 2M16 2L28 23H4L16 2',
        d10: 'M16 2L29 14V18L16 30L3 18V14L16 2M16 2L9 17L16 21L23 17L16 2M9 17L3 15M23 17L29 15M16 21V30',
        d12: 'M16 2L24 5L29 12V20L24 27L16 30L8 27L3 20V12L8 5L16 2M16 9L23 14L20 22H12L9 14L16 9M16 2V9M29 12L23 14M24 27L20 22M8 27L12 22M3 12L9 14',
        // Les espèces et leur taille
        'Elfe': 'M16 5C11 5 10 9 10 13C10 19 13 23 16 24C19 23 22 19 22 13C22 9 21 5 16 5M10 12L2 8L10 18M22 12L30 8L22 18M13 15H13.3M19 15H19.3M14 20H18M10 12C13 11 15 9 16 5C17 9 19 11 22 12M12 23L10 29M20 23L22 29',
        'Nain': 'M9 12C9 6 12 4 16 4C20 4 23 6 23 12M7 12H25M9 12C6 19 10 26 16 30C22 26 26 19 23 12M12 19C13 17 15 17 16 18C17 17 19 17 20 19M13 15H13.3M19 15H19.3M14 22L16 27L18 22',
        'Halfelin': 'M9 14C5 13 6 8 9 8C9 4 14 3 16 5C18 3 23 4 23 8C26 8 27 13 23 14M9 14C9 21 12 25 16 25C20 25 23 21 23 14M9 14C11 14 12 12 12 10C15 13 19 13 23 14M13 17H13.3M19 17H19.3M13 21C15 22 17 22 19 21M12 24L9 29M20 24L23 29',
        'Drakéide': 'M4 29C4 19 8 12 15 9L12 3L20 8C25 9 29 14 30 18L28 21L19 21C18 23 20 26 22 29M22 13H22.3M20 21L22 18L23 21M8 15L4 12M5.5 20L2 18',
        'Gnome': 'M16 2L7 15H25L16 2M9 15C7 22 11 28 16 30C21 28 25 22 23 15M14 18C14 21 18 21 18 18M12 18H12.3M20 18H20.3M12 23C14 22 15 23 16 24C17 23 18 22 20 23',
        'Orc': 'M8 12C8 6 12 4 16 4C20 4 24 6 24 12C25 18 24 26 16 28C8 26 7 18 8 12M8 12L3 10L7 17M24 12L29 10L25 17M11 12L14 14M21 12L18 14M11 22H21M12 22L11.5 17L14 22M20 22L20.5 17L18 22',
        'Tieffelin': 'M11 9C7 9 4 6 6 2C1 5 3 14 10 14M21 9C25 9 28 6 26 2C31 5 29 14 22 14M16 6C11 6 10 10 10 14C10 20 13 25 16 26C19 25 22 20 22 14C22 10 21 6 16 6M12.5 15L15 16M19.5 15L17 16M14 21H18',
        'Aasimar': 'M10 5C10 2 22 2 22 5C22 8 10 8 10 5M16 10C12 10 11 13 11 16C11 20 14 23 16 23C18 23 21 20 21 16C21 13 20 10 16 10M4 30C5 26 9 25 13 24M28 30C27 26 23 25 19 24',
        'Très petite': taille(10), 'Petite': taille(15), 'Moyenne': taille(19), 'Grande': taille(23), 'Très grande': taille(27), 'Gigantesque': taille(35),
        // Les caractéristiques
        'Force': 'M4 9H24C27 9 28 12 29 13C25 14 21 15 20 17V21H24V26H8V21H12V17C8 16 5 13 4 9',
        'Dextérité': 'M5 28C9 17 15 10 27 4C28 13 23 21 11 22M5 28C10 22 17 14 23 9M12 20V14M17 14L23 15',
        'Constitution': 'M16 28C4 19 3 12 5 8C8 3 14 4 16 10C18 4 24 3 27 8C29 12 28 19 16 28M8 10C7.5 12 8 14 9 16',
        'Intelligence': LIVRE + 'M7 11L12 12M7 15L12 16M20 12L25 11M20 16L25 15',
        'Sagesse': 'M7 4C8 8 8 9 7 13C6 21 10 28 16 29C22 28 26 21 25 13C24 9 24 8 25 4C22 6 19 6 16 8C13 6 10 6 7 4M16 15L14.5 17L16 20L17.5 17L16 15M12 24C14 25 18 25 20 24' + rond(11.5, 13, 2.6) + rond(20.5, 13, 2.6),
        'Charisme': 'M5 24L3 9L11 15L16 5L21 15L29 9L27 24H5M5 28H27M16 17L18 19.5L16 22L14 19.5L16 17',
        // Les compétences
        'Athlétisme': 'M2 28L12 8L17 17L21 11L30 28H2M8 16L10.5 18L12.5 15L15 18M19 14L21 16L23 14',
        'Acrobaties': rond(23, 6, 3) + 'M20 11L13 18L5 15M13 18L19 22L14 29M20 11L23 16L29 15M20 11L12 9L8 4',
        'Discrétion': 'M3 12C8 9 13 11 16 13C19 11 24 9 29 12C29 20 23 23 16 18C9 23 3 20 3 12M8 14C10 13 12 14 13 16C11 17 9 17 8 14M24 14C22 13 20 14 19 16C21 17 23 17 24 14',
        'Escamotage': 'M5 9L16 5L22 22L11 26L5 9M18 8L27 10L23 27L17 25M12.5 11L16 15L14.5 20L11 16L12.5 11',
        'Arcanes': rond(16, 16, 13) + 'M16 6C17 13 19 15 26 16C19 17 17 19 16 26C15 19 13 17 6 16C13 15 15 13 16 6',
        'Histoire': 'M8 4H24M8 28H24M10 4C10 11 14 13 15 16C14 19 10 21 10 28M22 4C22 11 18 13 17 16C18 19 22 21 22 28M13 9H19M12.5 27C14 22 18 22 19.5 27',
        'Investigation': rond(13, 13, 8.5) + 'M19.5 19.5L28 28M8.5 13C8.5 10.5 10.5 8.5 13 8.5',
        'Nature': 'M16 29V15M16 22L11 18M16 19L20 16M14 21C5 24 3 16 7 13C5 8 10 4 14 6C17 2 24 4 24 9C29 11 29 19 23 20C21 22 19 21 18 20M11 29H21',
        'Religion': 'M3 12L16 4L29 12H3M7 12V25M13 12V25M19 12V25M25 12V25M4 25H28M2 29H30',
        'Intuition': 'M16 3C19 7 20 9 18 12C17 13 15 13 14 12C12 9 14 7 16 3M12 15H20V28H12V15M16 15V13M8 28H24M12 18C14.5 18 14 21 14.5 23',
        'Médecine': 'M5 14H27C27 21 23 25 20 25V28H12V25C9 25 5 21 5 14M16 14L24 3L28 5L21 14M9 18C10 20 11 21 13 22',
        'Perception': 'M3 17C9 9 23 9 29 17C23 25 9 25 3 17M9 8L7 5M16 7V3M23 8L25 5' + rond(16, 17, 4) + rond(16, 17, 1),
        'Survie': 'M16 5L29 28H3L16 5M16 5L14 2M16 5L18 2M16 14L11 28M16 14L21 28',
        'Intimidation': 'M3 10C9 5 23 5 29 10C30 18 24 26 16 26C8 26 2 18 3 10M3 10H7L9 17L12 9H20L23 17L25 10H29M9 24L11 19L14 26M18 26L21 19L23 24',
        'Persuasion': BULLE + 'M9 11H23M9 16H18',
        'Représentation': 'M6 5C12 8 20 8 26 5C28 16 24 26 16 29C8 26 4 16 6 5M10 13C11 11 13 11 14 13M18 13C19 11 21 11 22 13M10 18C12 25 20 25 22 18C18 20 14 20 10 18',
        'Tromperie': 'M24 5C20 2 14 5 17 10C20 14 27 14 26 20C25 28 11 28 8 23C6 18 14 16 18 20M24 5C28 6 29 9 27 10C24 11 21 10 20 8M27 10L30 12M27 10L28 14M24 7.5H24.3',
        // Les dons : leur sorte, ce qu'ils font choisir, ce qu'ils demandent
        'Don d’origine': 'M16 29V15M16 15C16 8 11 6 5 6C5 12 9 16 16 15M16 20C17 13 21 11 27 12C27 17 22 21 16 20M9 29H23',
        'Faveur épique': 'M11 28C4 25 2 17 6 8M21 28C28 25 30 17 26 8M6 8L10 11L5 14L10 16L6 19L12 21L10 25M26 8L22 11L27 14L22 16L26 19L20 21L22 25M16 9L17.4 13L21 13.3L18.3 15.8L19.2 20L16 17.7L12.8 20L13.7 15.8L11 13.3L14.6 13L16 9',
        'Non précisée': 'M10 11C10 3 23 3 22 11C22 15 16 15 16 21M16 27H16.3',
        'Compétence': rond(16, 16, 12.5) + 'M22 10L18 18L10 22L14 14L22 10M16 16H16.3',
        'Expertise': rond(16, 12, 8.5) + 'M10 18L8 29L16 24L24 29L22 18M16 7L17.4 10.4L21 10.7L18.3 13L19.2 16.6L16 14.7L12.8 16.6L13.7 13L11 10.7L14.6 10.4L16 7',
        'Langue': BULLE + 'M11 17L16 9L21 17M13 14H19',
        'Autre choix': 'M16 29V18M16 18C16 12 7 12 7 5M16 18C16 12 25 12 25 5M3 9L7 4L11 9M21 9L25 4L29 9',
        'Sans prérequis': 'M7 27V4H25V27M3 27H29M7 4L17 8V30L7 27M14 18V20',
        'Niveau': 'M3 28H10V22H16V16H22V10H29M5 15L14 6M14 6L8 7M14 6L13 12',
        'Autre': 'M8 16H8.3M16 16H16.3M24 16H24.3',
        // Les sorts : école, temps, particularités
        'Abjuration': ECU + rond(16, 15, 5) + 'M16 10V20M11 15H21',
        'Divination': rond(16, 13, 10) + 'M9 20L6 29H26L23 20M10 25H22M11 12C11 9 13 7 16 7',
        'Transmutation': 'M26 13C24 5 14 3 8 9L5 12M5 12V5M5 12H12M6 19C8 27 18 29 24 23L27 20M27 20V27M27 20H20',
        'Invocation': 'M4 24C8 20 24 20 28 24C24 29 8 29 4 24M16 21V8M16 8C11 8 10 3 12 2M16 8C21 8 22 3 20 2M10 17L7 11M22 17L25 11M12 25H20',
        'Enchantement': 'M16 27C8 21 5 16 7 12C9 8 14 9 16 13C18 9 23 8 25 12C27 16 24 21 16 27M4 6C6 3 9 3 11 5M28 6C26 3 23 3 21 5M16 3V7',
        'Illusion': 'M13 6C8 6 5 10 5 15C5 21 9 26 13 26C17 26 21 21 21 15C21 10 18 6 13 6M9 14H11M15 14H17M10 20C12 22 14 22 16 20M22 8C26 10 27 14 26 18C25 22 23 25 20 26M27 7C30 11 31 16 29 21',
        'Concentration': 'M16 13C11 13 11 21 16 21C21 21 21 13 16 13M16 8C5 8 5 26 16 26C27 26 27 8 16 8M16 2V5M4 7L6.5 9M28 7L25.5 9M16 17H16.3',
        'Une action': 'M7 28C7 23 5 21 5 17L8 16L10 19V7C10 5 13 5 13 7V14V5C13 3 16 3 16 5V14V6C16 4 19 4 19 6V15V9C19 7 22 7 22 9V19C22 23 20 25 20 28H7M25 6L28 4M26 11H30',
        'Une réaction': 'M14 4C10 7 6 7 3 7C3 17 6 25 14 29C22 25 25 17 25 7M14 10V22M9 14H19M30 4L20 13M20 13L21 8M20 13L25 13',
        'Vole': 'M4 22C8 9 17 4 29 5C27 9 24 10 21 11C24 11 25 12 26 13C22 15 19 15 17 15C19 16 20 17 20 18C14 21 9 20 4 27V22M4 22C8 19 11 18 14 18',
        'Une action bonus': 'M18 3L7 18H15L13 29L25 13H17L18 3',
        // Les bottes d'armes
        'Coup double': 'M19 3L7 17M19 3L18 8L9 19.5M4 15L12 22M7.5 19L3 24.5M29 9L17 23M29 9L28 14L19 25.5M14 21L22 28M17.5 25L13 30.5',
        'Écorchure': 'M7 3C12 9 14 16 12 23M14 2C20 9 21 17 18 26M21 3C27 9 28 16 25 23M8 24C5 28 6 30 8 30C10 30 11 28 8 24M27 25C25 28 25.5 29.5 27 29.5C28.5 29.5 29 28 27 25',
        'Enchaînement': 'M3 17C5 5 23 2 28 12M28 12L29.5 5M28 12L21 11' + rond(9, 20, 2.5) + 'M4 29C5 25 13 25 14 29' + rond(23, 20, 2.5) + 'M18 29C19 25 27 25 28 29',
        'Ouverture': ECU + 'M17 5L12 13L20 16L13 21L16 28',
        'Poussée': 'M2 9H10M4 15H11M2 21H9' + rond(24, 7, 3) + 'M21 11L17 20L23 23L22 30M17 20L12 29M20 13L13 14M20.5 13L29 13',
        'Ralentissement': 'M3 27H25C29 27 29 21 28 17M28 17L31 12M28 17L25.5 12M24 27C26 15 20 9 14 9.5C7 10 5 21 12 23.5C17 25 20.5 19 17 16C14.5 14 12 16 13 18.5',
        'Renversement': rond(6, 24, 3) + 'M9 23L19 21L27 13M19 21L29 21M12 22L15 14M2 29H30M24 6C18 2 11 4 9 10M9 10L7 5M9 10L14 8',
        'Sape': 'M28 3L19 11M28 3L27 9L21 15M28 3L22 4L16 10M16 10L19 11L18 14L21 15M13 14L9 18M18 19L14 23M13 14L15 17L18 19M6 16L16 26M10.5 21L4 27.5M3 25L7 29M24 20L27 21M22 23L24 26M9 7L11 9M5 10L8 11',
        'Quand tu touches': rond(13, 19, 10) + rond(13, 19, 5) + 'M13 19L27 5M27 5V1.5M27 5H30.5M23.5 8.5V5M23.5 8.5H27',
        'Quand tu rates': rond(11, 12, 8.5) + rond(11, 12, 3.5) + 'M29 9L22 28M29 9L30.5 12M29 9L26 10.5M22 28L18 30M22 28L26 30.5M12 30H30',
        'À chaque attaque': 'M6 12C9 5 19 3 25 9M25 9L25.5 3M25 9L19 9.5M26 20C23 27 13 29 7 23M7 23L6.5 29M7 23L13 22.5M21 11L12 20M21 11L20.5 14L14 21.5M10 18L15 23M12 21L9.5 23.5',
        // Les monstres
        'Nage': 'M3 9C7 5 10 5 13 9C16 13 19 13 22 9C24 6 27 6 29 8M3 17C7 13 10 13 13 17C16 21 19 21 22 17C24 14 27 14 29 16M3 25C7 21 10 21 13 25C16 29 19 29 22 25C24 22 27 22 29 24',
        'Creuse': 'M17 9L6 28M20 10L9 30M6 28L9 30M5 14C10 4 22 3 29 13C25 10 22 10 20 10L17 9C14 8 9 10 5 14'
    }, {
        // Le même dessin sert à deux mots.
        'Artificier': 'Artificiel', 'Humain': 'Humanoïde', 'Goliath': 'Géant', 'Dressage': 'Bête',
        'Don général': 'feats', 'Style de combat': 'Guerrier', 'Autre don': 'Objet merveilleux', 'Sauvegarde': 'Armure', 'Sort': 'spells', 'Outil': 'Outils',
        'Savoir lancer des sorts': 'spells', 'Lance des sorts': 'spells', 'Caractéristique': 'Force', 'Maîtrise': 'Armes',
        'Évocation': 'Élémentaire', 'Nécromancie': 'Mort-vivant',
        'Plus de temps': 'Histoire', 'Rituel': 'Arcanes',
        'Grimpe': 'Athlétisme', 'De guerre': 'Guerrier', 'Courante': 'Géant', 'À distance': 'Rôdeur', 'Corps à corps': 'Armes'
    });

    /** Le dessin d'une botte d'arme : le sien si c'est une botte du jeu, sinon celui qu'on a choisi. */
    const BOTTES = { coup_double: 'Coup double', ecorchure: 'Écorchure', enchainement: 'Enchaînement', ouverture: 'Ouverture', poussee: 'Poussée', ralentissement: 'Ralentissement', renversement: 'Renversement', sape: 'Sape' };
    window.Icones.botte = (id, choisi) => BOTTES[id] || BOTTES[choisi] || (window.Icones.svg(choisi) ? choisi : 'masteries');

    const ESPECES = [[/elfe|elfique|drow/, 'Elfe'], [/nain/, 'Nain'], [/halfelin|hobbit/, 'Halfelin'], [/drak|dragon/, 'Drakéide'], [/gnome/, 'Gnome'], [/\borc|orque/, 'Orc'],
        [/tief|diabl|demon/, 'Tieffelin'], [/aasimar|celest|ange/, 'Aasimar'], [/goliath|geant/, 'Goliath'], [/humain/, 'Humain']];
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    /** Le dessin d'une espèce, d'après son nom ; une silhouette si on ne la connaît pas. */
    window.Icones.espece = (nom) => (ESPECES.find(([r]) => r.test(plat(nom))) || [0, 'Humanoïde'])[1];
})();
