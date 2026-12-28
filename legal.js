// =====================================================
// Pages légales — mentions, confidentialité, CGU
//
// Écran à part entière (#legal-screen), comme les Règles : on reste en page
// unique. Atteignable depuis le menu ☰ ET depuis le pied de l'accueil et de
// l'écran de connexion — les mentions légales doivent être lisibles AVANT
// d'avoir un compte.
//
// L'éditeur est un particulier : son nom n'est pas affiché. On le joint par un
// formulaire, dont l'adresse se colle à UN SEUL endroit, juste en dessous
// (FORMULAIRE). Tant qu'elle manque, un trou surligné se voit à l'écran.
//
// La politique de confidentialité porte le bouton d'export de toutes les
// données : c'est le droit à la portabilité (RGPD, art. 20), et il se sert
// de la passerelle SheetStore comme le lot 2.
// =====================================================
(function () {
    'use strict';

    const MAJ = '27 décembre 2026';         // dernière relecture du texte
    const FORMULAIRE = 'https://docs.google.com/forms/d/e/1FAIpQLScKsEG3seN5LVcDjY6sXLmCRRcl1D8KNGYyePf0hPca8AwrmQ/viewform';      // le formulaire Google
    const CONTACT = 'le formulaire de contact';
    const esc = window.Outils.esc;
    const txt = (s) => esc(s).replaceAll(CONTACT, /^https:\/\//.test(FORMULAIRE)
        ? `<a href="${esc(FORMULAIRE)}" target="_blank" rel="noopener">${CONTACT}</a>`
        : '<mark class="legal-todo">[À COMPLÉTER : lien du formulaire de contact]</mark>');

    // =====================================================
    // Les documents
    // Chaque bloc : {h} titre · {p} paragraphe · {ul} liste · {note} encadré
    //               {dl} définitions · {action} bouton
    // =====================================================

    const DOCS = [
        {
            id: 'mentions', tab: 'Mentions légales', title: 'Mentions légales',
            intro: 'Qui édite ce site, qui l’héberge, et comment nous joindre.',
            blocks: [
                { h: 'Éditeur du site' },
                { p: 'Bones & Blades est un site gratuit, édité par un particulier, sans activité '
                   + 'professionnelle. Comme la loi française le permet dans ce cas, son nom et son adresse ne '
                   + 'sont pas affichés ici : ce sont les coordonnées de l’hébergeur, ci-dessous, qui le sont.' },
                { dl: [['Nous écrire', 'Par ' + CONTACT + '.']] },

                { h: 'Hébergement' },
                { p: 'Le site (pages, images, code) est hébergé par :' },
                { dl: [
                    ['Hébergeur', 'GitHub, Inc. (service GitHub Pages)'],
                    ['Adresse', '88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis'],
                    ['Contact', 'https://support.github.com']
                ] },
                { p: 'Les comptes et les fiches de personnage sont stockés chez Supabase, qui assure '
                   + 'l’authentification et la base de données :' },
                { dl: [
                    ['Prestataire', 'Supabase Pte. Ltd.'],
                    ['Adresse', '65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513'],
                    ['Région d’hébergement', 'eu-central-1 (Francfort, Allemagne)']
                ] },

                { h: 'Propriété intellectuelle' },
                { p: 'Le code, la mise en page, les illustrations et les textes propres au site sont '
                   + 'protégés par le droit d’auteur. Toute reproduction sans autorisation est interdite, '
                   + 'à l’exception de ce que la loi permet (courte citation, copie privée).' },
                { p: 'Les règles du jeu affichées proviennent du System Reference Document 5.1 '
                   + '(édition 2014) et du System Reference Document 5.2.1 (édition 2024), publiés en '
                   + 'version française officielle par Wizards of the Coast sous licence Creative Commons '
                   + 'Attribution 4.0 (CC BY 4.0). Cette licence autorise l’usage, la modification et la '
                   + 'redistribution, y compris commerciale, à condition de citer la source. La déclaration '
                   + 'ci-dessous est celle que le document officiel exige, mot pour mot ; le site l’affiche '
                   + 'aussi sous chaque fiche de règle, au pied de la page Règles, sur l’impression et sur '
                   + 'les cartes de sorts.' },
                // Texte recopié du document, jamais réécrit : il vit dans edition.js.
                { note: (window.Edition && window.Edition.attribution('2024'))
                     || 'Cette œuvre inclut du matériel issu du System Reference Document 5.2.1.' },
                { p: 'Dungeons & Dragons, D&D et les logos associés sont des marques de Wizards of the '
                   + 'Coast LLC. Ce site n’est ni édité, ni approuvé, ni soutenu par Wizards of the '
                   + 'Coast. Le contenu du Manuel des Joueurs qui ne figure pas dans le SRD n’est pas '
                   + 'fourni ici : chacun saisit le sien dans son contenu personnel, qui reste privé.' },
                { p: 'La police OpenDyslexic, proposée dans le menu pour faciliter la lecture, est '
                   + 'distribuée sous licence SIL Open Font License 1.1 — Copyright (c) 2019-07-29, '
                   + 'Abbie Gonzalez, avec le nom de police réservé « OpenDyslexic » ; Copyright (c) '
                   + '12/2012 - 2019. Le texte complet de la licence accompagne les fichiers de la police '
                   + '(fonts/OFL.txt).' },
                { p: 'La police Caveat, qui prête son écriture manuscrite à la fiche imprimée, est '
                   + 'distribuée sous licence SIL Open Font License 1.1 — Copyright 2014 The Caveat Project '
                   + 'Authors (https://github.com/googlefonts/caveat). Elle est servie par Google Fonts, '
                   + 'comme les autres polices du site.' },

                { h: 'Contenu signalé' },
                { p: 'Pour signaler un contenu illicite ou une atteinte à vos droits, passez par '
                   + CONTACT + ', en précisant l’adresse de la page, la nature '
                   + 'du problème et vos coordonnées. Le signalement est traité dans les meilleurs '
                   + 'délais.' }
            ]
        },

        {
            id: 'confidentialite', tab: 'Confidentialité', title: 'Politique de confidentialité',
            intro: 'Quelles données sont conservées, pourquoi, combien de temps, et ce que vous pouvez exiger.',
            blocks: [
                { note: 'En deux phrases : le site stocke ce que vous écrivez sur vos fiches, plus votre '
                      + 'adresse e-mail si vous créez un compte. Rien n’est vendu, rien n’est utilisé pour '
                      + 'de la publicité, et vous pouvez tout récupérer ou tout effacer quand vous voulez.' },

                { h: 'Responsable du traitement' },
                { p: 'Le responsable du traitement est l’éditeur du site, un particulier, joignable par '
                   + CONTACT + '.' },

                { h: 'Ce qui est collecté' },
                { p: 'Sans compte, le site fonctionne entièrement dans votre navigateur : vos '
                   + 'fiches vivent dans le stockage local de l’appareil et ne partent nulle part.' },
                { p: 'Avec un compte, sont enregistrés :' },
                { ul: [
                    'votre adresse e-mail et un mot de passe, jamais conservé en clair (Supabase le '
                    + 'remplace par une empreinte cryptographique) ;',
                    'si vous vous connectez avec Discord ou Google : l’identifiant de votre compte chez ce '
                    + 'service, et l’adresse e-mail, le nom et l’image de profil qu’il transmet. Aucun mot de '
                    + 'passe n’est alors créé sur le site ;',
                    'le contenu de vos fiches de personnage : nom, caractéristiques, sorts, inventaire, '
                    + 'journal de bord, notes, trophées gagnés, image de portrait si vous en ajoutez une ;',
                    'si vous rejoignez ou menez une table en ligne : votre place à la table, et ce qui s’y '
                    + 'échange (objets, argent, documents, butin, ordre du combat, jets de dés que vous partagez) ;',
                    'si vous nous écrivez : votre message, et le moyen de vous répondre que vous indiquez ;',
                    'les dates de création et de dernière modification de chaque personnage ;',
                    'des données techniques enregistrées par l’hébergeur pour la sécurité du service '
                    + '(adresse IP, horodatage des connexions), conservées par Supabase selon ses propres '
                    + 'durées.'
                ] },
                { p: 'Votre contenu personnel (classes, sorts, monstres que vous créez) est enregistré sur votre '
                   + 'appareil et, si vous êtes connecté, sur votre compte pour que vous le retrouviez ailleurs. '
                   + 'Vous seul pouvez le lire depuis le site. Ce que vous supprimez est vidé de notre base (et des copies de secours en trente jours environ) ; seul son '
                   + 'identifiant (tiré de son nom) y reste, pour l’effacer aussi de vos autres appareils.' },
                { p: 'Le site est gratuit et ne vend rien : aucune donnée bancaire n’est demandée.' },

                { h: 'Pourquoi, et sur quelle base légale' },
                { dl: [
                    ['Fournir le service (compte, sauvegarde, synchronisation)',
                     'Exécution du contrat qui vous lie au site (art. 6.1.b du RGPD).'],
                    ['Sécurité, prévention des abus, journaux techniques',
                     'Intérêt légitime du responsable de traitement (art. 6.1.f).'],
                    ['Répondre à vos messages',
                     'Intérêt légitime, ou exécution du contrat selon la demande.']
                ] },
                { p: 'Il n’y a ni profilage, ni décision automatisée, ni revente de données, ni publicité '
                   + 'ciblée. Le site ne vous piste pas d’un site à l’autre.' },

                { h: 'Qui y a accès' },
                { ul: [
                    'vous ;',
                    'Supabase, en qualité de sous-traitant, pour héberger la base et gérer les comptes ;',
                    'Resend, seulement si vous demandez un nouveau mot de passe : ce service envoie le mail, et voit '
                    + 'donc votre adresse e-mail, mais rien de vos fiches ;',
                    'GitHub, qui héberge les pages du site et voit passer votre adresse IP quand vous les ouvrez ;',
                    'Google Fonts (les polices d’écriture) et jsDelivr (un morceau de code) : votre '
                    + 'navigateur va y chercher des fichiers, ils voient donc votre adresse IP, mais rien de vos fiches ;',
                    'Discord ou Google, seulement si vous choisissez de vous connecter avec l’un d’eux : ce '
                    + 'service sait alors que vous utilisez le site, mais ne reçoit rien de vos fiches ;',
                    'Google, si vous nous écrivez : le formulaire de contact et ses réponses sont chez lui ;',
                    'les autorités, uniquement sur réquisition légale.'
                ] },
                { p: 'Si vous rejoignez une table en ligne, le MJ de cette table peut lire votre fiche entière, sans '
                   + 'pouvoir la modifier. Les autres joueurs voient votre nom et votre classe, ainsi que vos points de '
                   + 'vie et vos états si vous le voulez bien. Vos jets de dés sont montrés à la table ; vous choisissez '
                   + 'à qui, ou à personne, et ils sont effacés au bout d’un jour. Vous pouvez quitter la table à tout moment : votre fiche '
                   + 'est alors retirée de la table en ligne ; le MJ peut en garder la dernière copie sur son appareil.' },
                { p: 'Si vous partagez une fiche — un export, une carte de héros, un lien —, les informations que vous '
                   + 'choisissez de montrer deviennent visibles par les personnes à qui vous l’envoyez. '
                   + 'C’est vous qui décidez ce que vous partagez. Une fiche partagée par un lien est contenue dans '
                   + 'le lien lui-même : nous n’en gardons aucune copie, et un lien déjà envoyé ne peut pas être repris.' },

                { h: 'Où sont les données' },
                { p: 'Votre compte et vos fiches sont hébergés à Francfort, en Allemagne, donc dans l’Union européenne.' },
                { p: 'Si vous demandez un nouveau mot de passe, le mail part d’Irlande, mais Resend garde la trace de '
                   + 'l’envoi (votre adresse e-mail et le contenu de ce mail) aux États-Unis.' },

                { h: 'Combien de temps' },
                { dl: [
                    ['Compte et fiches', 'tant que le compte existe. La suppression du compte efface les '
                     + 'personnages associés.'],
                    ['Compte resté inactif', 'il est gardé, pour que vous retrouviez vos personnages même des '
                     + 'années plus tard. Vous pouvez le supprimer quand vous voulez.'],
                    ['Copies de secours', 'chaque nuit, une copie des fiches et du contenu personnel modifiés, gardée '
                     + 'trente jours environ pour réparer une erreur. Un personnage effacé définitivement ou un compte '
                     + 'supprimé emporte ses copies.'],
                    ['Messages reçus par le formulaire', 'le temps de vous répondre, et un an au plus.'],
                    ['Journaux techniques', 'selon les durées fixées par Supabase, GitHub et Resend.'],
                    ['Données stockées localement', 'jusqu’à ce que vous vidiez le stockage de votre '
                     + 'navigateur. Elles ne dépendent que de vous.']
                ] },

                { h: 'Vos droits' },
                { p: 'Vous disposez d’un droit d’accès, de rectification, d’effacement, de limitation, '
                   + 'd’opposition et de portabilité, ainsi que du droit de définir des directives sur le '
                   + 'sort de vos données après votre décès.' },
                { p: 'Pour l’essentiel, vous n’avez besoin de demander la permission à personne :' },
                { ul: [
                    'accès et portabilité : le bouton ci-dessous vous rend tout, immédiatement ;',
                    'rectification : vos fiches sont modifiables à tout moment ;',
                    'effacement : supprimez un personnage depuis l’accueil, ou votre compte entier depuis '
                    + 'le menu, rubrique « Mon compte ».'
                ] },
                { action: 'export' },
                { p: 'Pour toute autre demande, passez par ' + CONTACT + '. Une réponse '
                   + 'vous parviendra dans un délai d’un mois, porté à trois mois si la demande est '
                   + 'complexe — vous en serez informé. Une preuve d’identité pourra vous être demandée '
                   + 'en cas de doute sérieux.' },
                { p: 'Si la réponse ne vous satisfait pas, vous pouvez saisir la Commission nationale de '
                   + 'l’informatique et des libertés : CNIL, 3 place de Fontenoy, TSA 80715, 75334 Paris '
                   + 'Cedex 07, ou www.cnil.fr.' },

                { h: 'Cookies et stockage local' },
                { p: 'Le site ne dépose aucun cookie publicitaire ni aucune mesure d’audience. Il n’y a '
                   + 'donc pas de bandeau de consentement : il n’y a rien à consentir.' },
                { ul: [
                    'stockage local (localStorage) : vos fiches, vos réglages, votre contenu personnel. '
                    + 'Strictement nécessaire au fonctionnement ;',
                    'jeton de session déposé par Supabase quand vous êtes connecté, pour vous garder '
                    + 'authentifié. Strictement nécessaire lui aussi ;',
                    'si vous vous connectez avec Discord ou Google, leur page de connexion applique ses propres '
                    + 'cookies et sa propre politique de confidentialité ;',
                    'aucun outil de suivi publicitaire ni de mesure d’audience.'
                ] },

                { h: 'Sécurité' },
                { p: 'Les échanges avec le serveur sont chiffrés (HTTPS). L’accès aux données est cloisonné '
                   + 'par compte au niveau de la base : personne ne peut lire les fiches d’un autre, sauf le MJ '
                   + 'd’une table que vous avez rejointe. Les '
                   + 'mots de passe sont stockés sous forme d’empreinte, jamais en clair.' },
                { p: 'Aucun système n’est infaillible. En cas de violation de données susceptible '
                   + 'd’engendrer un risque pour vos droits, la CNIL sera notifiée dans les 72 heures et '
                   + 'vous serez prévenu si le risque est élevé.' },

                { h: 'Mineurs' },
                { p: 'La création d’un compte est réservée aux personnes âgées d’au moins '
                   + '15 ans. En dessous, l’accord d’un titulaire de l’autorité parentale est requis. '
                   + 'Le site peut être utilisé sans compte, et donc sans aucune donnée transmise, à tout '
                   + 'âge.' },

                { h: 'Modifications' },
                { p: 'Cette politique peut évoluer. La date de dernière mise à jour figure en haut de la '
                   + 'page ; un changement important sera signalé dans le site.' }
            ]
        },

        {
            id: 'cgu', tab: 'CGU', title: 'Conditions générales d’utilisation',
            intro: 'Ce que le site vous propose, et ce qu’il attend de vous.',
            blocks: [
                { h: 'Objet' },
                { p: 'Les présentes conditions régissent l’utilisation du site Bones & Blades, qui met à '
                   + 'disposition une fiche de personnage pour le jeu de rôle Dungeons & Dragons 5e, une '
                   + 'consultation des règles du SRD, et des outils de table.' },
                { p: 'Utiliser le site vaut acceptation de ces conditions. Si elles ne vous conviennent '
                   + 'pas, n’utilisez pas le site.' },

                { h: 'Le service' },
                { p: 'Le site est utilisable sans compte : tout fonctionne alors dans votre navigateur, y '
                   + 'compris hors connexion. La création d’un compte ajoute la sauvegarde en ligne et la '
                   + 'synchronisation entre appareils.' },
                { p: 'Le site est gratuit : la consultation des règles, la fiche de personnage, les dés, le jeu à '
                   + 'plusieurs, l’usage hors connexion, et l’export comme l’import de vos fiches.' },

                { h: 'Votre compte' },
                { ul: [
                    'les informations que vous donnez à l’inscription doivent être exactes ;',
                    'votre mot de passe est personnel : vous êtes responsable de ce qui se fait depuis '
                    + 'votre compte ;',
                    'si vous vous connectez avec Discord ou Google, c’est la sécurité de ce compte-là qui '
                    + 'protège aussi le vôtre ;',
                    'prévenez-nous par ' + CONTACT + ' si vous soupçonnez un accès non autorisé ;',
                    'un compte est ouvert à une personne : ne le partagez pas.'
                ] },

                { h: 'Ce que vous écrivez reste à vous' },
                { p: 'Les fiches, notes, journaux et contenus que vous créez vous appartiennent. Le site ne '
                   + 's’en attribue aucun droit : la seule autorisation qu’il obtient est celle, technique '
                   + 'et limitée, de les stocker et de vous les réafficher afin de rendre le service. '
                   + 'Cette autorisation s’éteint quand vous supprimez le contenu.' },
                { p: 'Vous êtes responsable de ce que vous saisissez, et notamment de ne pas y recopier des '
                   + 'textes protégés dont vous n’avez pas les droits. Le contenu personnel saisi dans le '
                   + 'site n’est visible que de vous, sauf ce que vous choisissez de partager. À une table en ligne, le MJ '
                   + 'peut lire votre fiche entière.' },

                { h: 'Usages interdits' },
                { ul: [
                    'publier ou stocker un contenu illicite, haineux, ou portant atteinte aux droits '
                    + 'd’autrui ;',
                    'tenter d’accéder aux données d’un autre utilisateur ;',
                    'perturber le service, le sonder, le contourner ou le surcharger automatiquement ;',
                    'utiliser le site pour redistribuer massivement du contenu sous droit d’auteur.'
                ] },

                { h: 'Disponibilité' },
                { p: 'Le site est fourni tel quel, sans garantie de disponibilité continue. Des '
                   + 'interruptions sont possibles : maintenance, panne de l’hébergeur, ou simple arrêt du '
                   + 'projet. L’éditeur s’engage à faire son possible pour prévenir à l’avance des '
                   + 'interruptions prévisibles.' },
                { note: 'C’est précisément pour cette raison que l’export de fiche est gratuit et le '
                      + 'restera : vos personnages doivent pouvoir survivre au site. Prenez '
                      + 'l’habitude d’en exporter une copie de temps en temps : menu, rubrique « Sauvegardes ».' },

                { h: 'Responsabilité' },
                { p: 'L’éditeur ne peut être tenu responsable de la perte de données résultant du '
                   + 'fonctionnement de votre navigateur, du vidage de son stockage, ou d’une défaillance '
                   + 'de l’hébergeur. Sa responsabilité ne saurait être engagée au-delà de ce que la loi '
                   + 'impose, et les dispositions protectrices du consommateur restent pleinement '
                   + 'applicables.' },

                { h: 'Suspension et fermeture' },
                { p: 'Vous pouvez supprimer votre compte à tout moment depuis le menu, rubrique « Mon compte ». '
                   + 'L’éditeur peut suspendre ou fermer un compte en cas de manquement grave aux '
                   + 'présentes conditions, après vous en avoir informé sauf urgence ou obligation légale.' },

                { h: 'Modification des conditions' },
                { p: 'Ces conditions peuvent être modifiées. La version applicable est celle publiée sur '
                   + 'cette page ; les changements importants vous seront signalés.' },

                { h: 'Droit applicable' },
                { p: 'Ces conditions sont soumises au droit français. En cas de litige, une solution '
                   + 'amiable sera recherchée en premier lieu ; à défaut, les tribunaux compétents seront '
                   + 'saisis selon les règles de droit commun. Si vous êtes consommateur, vous conservez '
                   + 'le droit de saisir la juridiction de votre lieu de résidence.' }
            ]
        }
    ];

    const BY_ID = Object.fromEntries(DOCS.map(d => [d.id, d]));

    // =====================================================
    // Rendu
    // =====================================================

    const ancre = (i) => 'legal-partie-' + i;       // l'endroit visé par le sommaire

    function renderBlocks(blocks) {
        return blocks.map((b, i) => {
            if (b.h) return `<h2 class="legal-h" id="${ancre(i)}">${txt(b.h)}</h2>`;
            if (b.p) return `<p>${txt(b.p)}</p>`;
            if (b.ul) return `<ul class="legal-ul">${b.ul.map(li => `<li>${txt(li)}</li>`).join('')}</ul>`;
            if (b.note) return `<div class="legal-note bb-cadre">${txt(b.note)}</div>`;
            if (b.dl) return `<dl class="legal-dl">${b.dl.map(([k, v]) =>
                `<div><dt>${txt(k)}</dt><dd>${txt(v)}</dd></div>`).join('')}</dl>`;
            if (b.action === 'export') return `
                <div class="legal-action bb-cadre no-print">
                    <button type="button" class="bb-btn bb-btn-plein" data-legal-act="export">
                        Exporter toutes mes données</button>
                    <span class="legal-action-note">Un fichier JSON, lisible par une machine comme par
                        vous : tous vos personnages, votre contenu personnel et vos réglages.</span>
                    <div class="legal-out" role="status"></div>
                </div>`;
            return '';
        }).join('');
    }

    function renderDoc(id) {
        const d = BY_ID[id] || DOCS[0];
        return `<h1 class="legal-title">${txt(d.title)}</h1>
            <p class="legal-intro">${txt(d.intro)}</p>
            <p class="legal-maj">Dernière mise à jour : ${txt(MAJ)}</p>
            ${renderBlocks(d.blocks)}`;
    }

    /** Le sommaire de côté : les parties du document affiché. */
    function renderSommaire(id) {
        return (BY_ID[id] || DOCS[0]).blocks.map((b, i) => b.h
            ? `<li><button type="button" data-partie="${ancre(i)}">${txt(b.h)}</button></li>` : '').join('');
    }

    // =====================================================
    // L'adresse et le retour
    // La page s'ouvre par UNE étape dans l'historique : la flèche du navigateur,
    // le geste du téléphone et notre bouton « Retour » font donc la même chose.
    // Passer d'un document à l'autre n'ajoute pas d'étape.
    // =====================================================

    const docDeLAdresse = () => { const m = /^#legal-([a-z]+)$/.exec(location.hash); return m && BY_ID[m[1]] ? m[1] : null; };
    const adresseSans = () => location.pathname + location.search;
    const affichee = () => { const el = document.getElementById('legal-screen'); return !!el && !el.classList.contains('hidden'); };

    function noter(id, nouvelle) {
        // `parNous` : il y a, juste avant dans l'historique, une page du site où revenir.
        const parNous = nouvelle || !!(history.state && history.state.legal && history.state.legal.parNous);
        history[nouvelle ? 'pushState' : 'replaceState']({ legal: { parNous } }, '', adresseSans() + '#legal-' + id);
    }

    function quitter() {
        if (history.state && history.state.legal && history.state.legal.parNous) { history.back(); return; }
        window.navTo(lastScreen);                       // arrivée par un lien direct : rien derrière
    }

    window.addEventListener('popstate', () => {
        if (surFiche) return;
        const id = docDeLAdresse();
        if (id) { build(); if (!affichee()) retenirEcran(); show(id); window.navTo('legal-screen'); }
        else if (affichee()) { window.navTo(lastScreen); window.scrollTo(0, hauteur); }
    });

    // =====================================================
    // L'écran
    // =====================================================

    const surFiche = !!window.M;            // sur la fiche, la page s'ouvre dans une fenêtre
    let fenetre = null;
    let built = false;
    let lastScreen = 'home-screen';
    let current = 'mentions';
    let hauteur = 0;                        // où en était la page qu'on quitte

    function build() {
        if (built) return;
        built = true;
        const scr = document.createElement('div');
        scr.id = 'legal-screen';
        scr.className = 'screen-view hidden';
        scr.innerHTML = `
            <div class="bb legal-wrap">
                <header class="legal-top no-print">
                    <button type="button" class="bb-lien" data-legal-act="back">Retour</button>
                    <nav class="legal-tabs" aria-label="Documents légaux">
                        ${DOCS.map(d => `<button type="button" class="legal-tab" data-legal-doc="${d.id}">${txt(d.tab)}</button>`).join('')}
                    </nav>
                </header>
                <div class="legal-lire">
                    <details class="legal-cote no-print"><summary>Dans cette page</summary><ul id="legal-sommaire"></ul></details>
                    <article class="legal-doc" id="legal-doc"></article>
                </div>
            </div>`;
        if (surFiche) { scr.className = ''; fenetre = document.createElement('dialog'); fenetre.className = 'legal-fenetre'; fenetre.setAttribute('aria-label', 'Informations légales'); fenetre.append(scr); document.body.append(fenetre); }
        else document.body.appendChild(scr);

        scr.addEventListener('click', async (e) => {
            const tab = e.target.closest('.legal-tab');
            if (tab) { show(tab.dataset.legalDoc); if (!surFiche) noter(current); return; }
            const partie = e.target.closest('[data-partie]');
            if (partie) {
                const but = document.getElementById(partie.dataset.partie), cote = partie.closest('details');
                if (cote && !grandEcran.matches) cote.open = false;
                const doux = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                if (but) but.scrollIntoView({ behavior: doux ? 'smooth' : 'auto', block: 'start' });
                return;
            }
            const act = e.target.closest('[data-legal-act]')?.dataset.legalAct;
            if (act === 'back') { if (surFiche) fenetre.close(); else quitter(); return; }
            if (act === 'export') {
                if (surFiche) { fenetre.close(); window.M.atelier('donnees'); return; } await exportAll(e.target.closest('.legal-action')); return; }
        });
    }

    // Le sommaire est toujours ouvert à côté du texte ; sur téléphone, il se déplie.
    const grandEcran = window.matchMedia('(min-width: 861px)');
    const reglerSommaire = () => { const c = document.querySelector('#legal-screen .legal-cote'); if (c) c.open = grandEcran.matches; };
    grandEcran.addEventListener('change', reglerSommaire);

    function show(id) {
        current = BY_ID[id] ? id : 'mentions';
        document.getElementById('legal-doc').innerHTML = renderDoc(current);
        document.getElementById('legal-sommaire').innerHTML = renderSommaire(current);
        document.querySelectorAll('#legal-screen .legal-tab').forEach(t => {
            if (t.dataset.legalDoc === current) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current');
        });
        reglerSommaire();
        (surFiche ? fenetre : window).scrollTo(0, 0);
    }

    /** Le droit à la portabilité, en un bouton. */
    async function exportAll(box) {
        const out = box && box.querySelector('.legal-out');
        const btn = box && box.querySelector('[data-legal-act="export"]');
        const say = (msg, cls) => { if (out) { out.className = 'legal-out' + (cls ? ' ' + cls : ''); out.textContent = msg; } else window.showAppToast(msg, cls === 'is-err' ? 'erreur' : 'reussite'); dit = msg; };
        let dit = '';
        if (!window.SheetStore || !window.SheetStore.portability) {
            say('L’export n’a pas pu se charger. Recharge la page et réessaie.', 'is-err');
            return dit;
        }
        if (btn) { btn.disabled = true; btn.textContent = 'Rassemblement…'; }
        try {
            const data = await window.SheetStore.portability();
            const n = (data.characters || []).length;
            const text = JSON.stringify(data, null, 1);
            const name = 'mes-donnees-bones-and-blades-'
                + new Date().toISOString().slice(0, 10) + '.json';
            if (window.SheetIO && window.SheetIO.download) window.SheetIO.download(name, text);
            else {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
                a.download = name; document.body.appendChild(a); a.click(); a.remove();
            }
            say(n ? `Fichier téléchargé : ${n} personnage${n > 1 ? 's' : ''}, `
                    + `votre contenu personnel et vos réglages.`
                  : 'Fichier téléchargé. Il est presque vide : aucun personnage n’est enregistré '
                    + 'sur cet appareil ni sur ce compte.', 'is-ok');
        } catch (err) {
            say('L’export a échoué : ' + err.message, 'is-err');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = 'Exporter toutes mes données'; }
        }
        return dit;
    }

    // =====================================================
    // Les portes d'entrée : le pied de page et le menu
    // =====================================================

    function footHtml() {
        return `<nav class="legal-foot no-print" aria-label="Informations légales">
            ${DOCS.map(d => `<button type="button" class="legal-foot-link" data-legal-open="${d.id}">${txt(d.title)}</button>`).join('<span class="legal-foot-sep" aria-hidden="true">·</span>')}
        </nav>`;
    }

    function mountFooters() {
        const spots = [
            document.querySelector('#home-screen .accueil-persos'),
            document.querySelector('#login-screen .cnx-pied'),
            document.querySelector('#vitrine-screen .vit-pied')
        ];
        spots.forEach(el => {
            if (!el || el.querySelector(':scope > .legal-foot')) return;
            el.insertAdjacentHTML('beforeend', footHtml());
        });
    }

    /** Retient l'écran affiché, pour y revenir. */
    function retenirEcran(from) {
        const visible = ['home-screen', 'app-screen', 'rules-screen', 'homebrew-screen', 'login-screen', 'vitrine-screen']
            .find(id => { const el = document.getElementById(id); return el && el.getClientRects().length; });     // vraiment à l'écran
        lastScreen = from || visible || 'home-screen';
        hauteur = window.scrollY;
    }

    /** Ouvre la page depuis n'importe où. */
    function open(docId, from) {
        build();
        if (surFiche) { fenetre.showModal(); show(docId); return; }
        const deja = affichee(), direct = !!docDeLAdresse();
        if (!deja) retenirEcran(from);
        // Noter d'abord : le navigateur retient la hauteur de la page au moment où on la quitte.
        noter(BY_ID[docId] ? docId : current, !deja && !direct);
        show(docId || current);
        window.navTo('legal-screen');
    }

    // Un seul écouteur pour toutes les portes d'entrée, où qu'elles soient.
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-legal-open]');
        if (!b || surFiche) return;                     // là-bas, c'est fiche/menu.js
        e.preventDefault();
        document.getElementById('settings-dropdown')?.classList.add('hidden');
        open(b.dataset.legalOpen);
    });

    // La feuille d'impression du site force l'affichage de la fiche
    // (#app-screen), pour que « Enregistrer en PDF » marche depuis n'importe où.
    // Sans ce marqueur, imprimer les mentions légales sortirait le personnage.
    document.addEventListener('screen:change', (e) => {
        const ici = !!(e.detail && e.detail.id === 'legal-screen');
        // On s'en va (menu, connexion…) : l'adresse ne doit plus parler d'ici, sinon
        // recharger la page ramènerait aux mentions légales.
        if (!ici && document.body.classList.contains('legal-active') && docDeLAdresse()) history.replaceState(null, '', adresseSans());
        document.body.classList.toggle('legal-active', ici);
    });

    function init() {
        // `legal-screen` doit exister dans la liste des écrans, sinon navTo
        // ne saurait pas le masquer en repartant.
        if (window.APP_SCREENS && !window.APP_SCREENS.includes('legal-screen')) {
            window.APP_SCREENS.push('legal-screen');
        } else if (typeof APP_SCREENS !== 'undefined' && !APP_SCREENS.includes('legal-screen')) {
            APP_SCREENS.push('legal-screen');
        }
        build();
        mountFooters();
        // Lien direct : /#legal-cgu ouvre les CGU.
        const demande = docDeLAdresse();
        // Un visiteur (vitrine, LOT 9.3) revient là d'où il vient, pas sur un accueil vide.
        const retour = (document.body.classList.contains('est-visiteur') && window.Demarrage && window.Demarrage.ecranVisiteur)
            ? window.Demarrage.ecranVisiteur() : 'home-screen';
        if (demande) setTimeout(() => open(demande, retour), 0);
    }

    if (surFiche) { /* rien à préparer : open() suffit */ }
    else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();

    window.Legal = { open, exportAll };
})();
