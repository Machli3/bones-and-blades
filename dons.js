// =====================================================
// dons.js — ce qu'est un don : sa catégorie et les choix qu'il demande.
//
// Sert à « Mon contenu » (le formulaire) et à la fiche (la fenêtre des choix).
// Un don écrit avant ce fichier n'a ni catégorie ni choix : on les lit dans
// son texte. Rien n'est inventé : dans le doute, on ne propose rien.
// Un choix : { type, nombre, parmi: [], nom, niveau }
// =====================================================
(function () {
    'use strict';
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’´`‘]/g, "'").toLowerCase().trim();

    const CATEGORIES = [['origine', 'Don d’origine'], ['general', 'Don général'], ['style', 'Style de combat'], ['epique', 'Faveur épique'], ['autre', 'Autre don']];
    const TYPES = [['carac', 'Augmenter une caractéristique'], ['caracsauve', 'Caractéristique, et sa sauvegarde'], ['comp', 'Maîtriser une compétence'], ['compmieux', 'Compétence, ou expertise si déjà maîtrisée'],
        ['expertise', 'Expertise dans une compétence'], ['compoutil', 'Compétence ou outil'], ['outil', 'Maîtriser un outil'], ['langue', 'Apprendre une langue'], ['sort', 'Apprendre un sort'], ['autre', 'Un autre choix']];
    const CARACS = [['str', 'Force', 'for(?:ce)?'], ['dex', 'Dextérité', 'dex(?:terite)?'], ['con', 'Constitution', 'con(?:stitution)?'],
        ['int', 'Intelligence', 'int(?:elligence)?'], ['wis', 'Sagesse', 'sag(?:esse)?'], ['cha', 'Charisme', 'cha(?:risme)?']];
    const COMPS = ['Acrobaties', 'Arcanes', 'Athlétisme', 'Discrétion', 'Dressage', 'Escamotage', 'Histoire', 'Intimidation', 'Intuition',
        'Investigation', 'Médecine', 'Nature', 'Perception', 'Persuasion', 'Religion', 'Représentation', 'Survie', 'Tromperie'];
    const DEGATS = ['Acide', 'Contondants', 'Feu', 'Force', 'Foudre', 'Froid', 'Nécrotiques', 'Perforants', 'Poison', 'Psychiques', 'Radiants', 'Tonnerre', 'Tranchants'];
    const NOMBRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 }, NB = '(\\d|une?|deux|trois|quatre|cinq|six)';

    const caracsDans = (p) => CARACS.filter(c => new RegExp(`\\b${c[2]}\\b`).test(p)).map(c => c[1]);
    const compsDans = (p) => COMPS.filter(c => new RegExp(`\\b${plat(c)}\\b`).test(p));
    const enNombre = (m) => NOMBRES[m] || Number(m) || 1;
    /** « trois autres langues » → 3 : le nombre écrit devant ce mot. */
    const combien = (p, mot) => { const m = p.match(new RegExp(`\\b${NB} (?:[a-z]+ )?(?:${mot})`)); return m ? enNombre(m[1]) : 1; };
    const lignes = (desc) => [desc || []].flat().join('\n').replace(/<[^>]*>/g, ' ').split('\n').map(l => l.trim()).filter(Boolean);

    // ---------- La catégorie ----------
    // Tolérant : « Don d'origines », « don origine », « Dons : généraux », « Catégorie : style de combat ».
    const SORTES = "(?:(origin\\w*)|(genera(?:le?s?|ux))|((?:styles? (?:de |du )?combats?)|fighting styles?)|((?:faveurs? )?epiques?|faveurs?|epic boons?))";
    const AVEC_DON = new RegExp(`^(?:(?:categorie|type|sorte)s?(?: de dons?)? ?:? ?)?dons? ?(?:(?:de|du|des|d|l)\\b ?|['\\-:–—(] ?)*${SORTES}\\b`);
    const SEULE = new RegExp(`^(?:(?:categorie|type|sorte)s?(?: de dons?)? ?:? ?)?${SORTES}(?: feats?)?\\s*(?:$|[(:.,;])`);
    function deTitre(l) {
        const p = plat(l).replace(/^[\s•*–—-]+/, ''), m = p.match(AVEC_DON) || (p.length < 60 && p.match(SEULE));
        return !m ? '' : m[1] ? 'origine' : m[2] ? 'general' : m[3] ? 'style' : 'epique';
    }
    /** « Guérisseur (don d'origine) », « Guérisseur, don général » → [le nom, sa sorte]. */
    function duNom(nom) {
        const m = String(nom).match(/^(.+?)\s*(?:[,:–—|-]\s*|\(\s*|\[\s*)(dons?\b[^)\]]*)[)\]]?\s*$/i), c = m && deTitre(m[2]);
        return c ? [m[1].trim(), c] : [nom, ''];
    }
    function categorie(e) {
        if (e.categorie) return e.categorie;
        for (const l of lignes(e.desc).slice(0, 3)) { const c = l.length < 120 && deTitre(l); if (c) return c; }
        const p = plat(e.prerequisite);
        return /style de combat/.test(p) ? 'style' : /niveau 19/.test(p) ? 'epique' : e.edition === '2024' && /niveau 4/.test(p) ? 'general' : '';
    }
    const nommer = (c) => (CATEGORIES.find(x => x[0] === c) || ['', ''])[1];

    // ---------- Les choix, lus dans le texte ----------
    // Ce qui se décide en jouant (« quand tu touches une créature, choisis… ») n'est pas un choix à faire en prenant le don.
    const EN_JEU = /\b(lorsqu|quand\b|chaque fois|si vous (?:reussissez|echouez|touchez)|une fois par|creature|cible|ennemi|terminez|reaction|action bonus|pendant|avantage)/;
    const CHOIX = /(choisi|choix|parmi|suivante?s?\b|l'une? des)/;
    function lire(e) {
        const l = [], mettre = (type, nombre, plus) => { if (!l.some(x => x.type === type && type !== 'autre' && type !== 'sort')) l.push(Object.assign({ type, nombre, parmi: [] }, plus)); };
        const phrases = lignes(e.desc).flatMap(x => x.split(/(?<=[.!;])\s+/)), ps = phrases.map(plat);
        ps.forEach((p, i) => {
            const caracs = caracsDans(p), hausse = p.match(/\b(?:augmente[zrs]?|augmentent|gagne[zs]?|obtene[zs]|ajoute[zs]?)\b|\+ ?[12]\b/), points = [...p.matchAll(/(?:\bde |\bd'|\+ ?)(1|2|un|deux)\b(?! ?(?:m\b|metres?|valeur|carac|comp|sort|lang|outil))/g)].map(m => enNombre(m[1]));
            if (hausse && points.length && (caracs.length || /caracteristique/.test(p)) && !/ne permet pas|bonus de maitrise|vitesse|modificateur|points de vie|jets?\b/.test(p) && !EN_JEU.test(p)) {
                mettre('carac', Math.min(2, Math.max(...points)), { parmi: caracs });
                return;
            }
            if (/sauvegarde/.test(p) && /maitris/.test(p) && /(choisie|cette caracteristique|augmentee|correspondante|associee)/.test(p)) { const c = l.find(x => x.type === 'carac'); if (c) c.type = 'caracsauve'; return; }
            if (/incantation/.test(p) && caracs.length > 1 && CHOIX.test(p)) { mettre('autre', 1, { nom: 'Caractéristique d’incantation', parmi: caracs }); return; }
            if (!CHOIX.test(p) || EN_JEU.test(p)) return;
            let vu = false;
            if (/competence/.test(p) && /(maitris|expertise|double|choisi)/.test(p)) {
                const suite = ps[i + 1] || '', n = combien(p, 'competences?|maitrises?'), parmi = compsDans(p);
                if (/outils?/.test(p)) mettre('compoutil', n);
                else if (/(expertise|double)/.test(p)) mettre(/(deja|sinon|ne (?:la )?maitris)/.test(p) ? 'compmieux' : 'expertise', n, { parmi });
                else mettre(/(expertise|double)/.test(suite) && /(deja|sinon|si vous)/.test(suite) ? 'compmieux' : 'comp', n, { parmi });
                vu = true;
            } else if (/(outils?|instruments?)/.test(p) && /maitris/.test(p)) { mettre('outil', combien(p, 'outils?|instruments?')); vu = true; }
            if (/langues?\b/.test(p)) { mettre('langue', combien(p, 'langues?')); vu = true; }
            const mineurs = p.match(new RegExp(`\\b${NB} (?:[a-z]+ )?sorts? mineurs?`)), autres = p.match(new RegExp(`\\b${NB} (?:[a-z]+ )?sorts? (?:de |du )?(?:niveau |niv\\.? ?)?(\\d)`));
            if (mineurs) { l.push({ type: 'sort', nombre: enNombre(mineurs[1]), niveau: 0, parmi: [] }); vu = true; }
            if (autres) { l.push({ type: 'sort', nombre: enNombre(autres[1]), niveau: Number(autres[2]), parmi: [] }); vu = true; }
            if (vu) return;
            if (/types? de degats/.test(p)) { const d = DEGATS.filter(x => new RegExp(`\\b${plat(x).replace(/s$/, '')}s?\\b`).test(p)); mettre('autre', 1, { nom: 'Type de dégâts', parmi: d }); return; }
            const suite = phrases[i].normalize('NFC').match(/(?:choisi\p{L}*|choix|parmi|suivant\p{L}*)([^:]{0,80}) ?: ?(.+)$/iu), parmi = suite ? suite[2].replace(/[.;]$/, '').split(/,| ou | et /).map(x => x.trim().replace(/^(?:l[ea]s? |l['’])/i, '')).filter(Boolean) : [];
            if (parmi.length > 1 && parmi.every(x => x.length <= 40)) { mettre('autre', 1, { nom: suite[1].replace(/\b(?:une?|l['’]une? des?|des?|suivante?s?)\b/gi, ' ').replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase()) || 'À choisir', parmi }); return; }
            if (/(sortes?|types?) d'armes?/.test(p)) mettre('autre', combien(p, "(?:sortes?|types?) d'armes?"), { nom: 'Arme' });
        });
        // Le plus connu de tous, même si son texte n'a pas été recopié.
        if (!l.length && /^amelioration de(?:s)? caracteristiques?/.test(plat(e.name))) l.push({ type: 'carac', nombre: 2, parmi: [] });
        return l;
    }
    const choix = (e) => (Array.isArray(e.choix) ? e.choix : lire(e));

    /** Un choix en une phrase : « 2 points de caractéristique : Force, Dextérité ». */
    function dire(c) {
        const n = c.nombre || 1, s = n > 1 ? 's' : '', ou = c.parmi && c.parmi.length ? ' : ' + c.parmi.join(', ') : '';
        return { carac: `${n} point${s} de caractéristique`, caracsauve: `${n} point${s} de caractéristique et sa sauvegarde`, comp: `${n} compétence${s}`, compmieux: `${n} compétence${s} ou expertise${s}`, expertise: `${n} expertise${s}`,
            compoutil: `${n} compétence${s} ou outil${s}`, outil: `${n} outil${s}`, langue: `${n} langue${s}`, sort: `${n} sort${s} ${c.niveau ? 'de niveau ' + c.niveau : 'mineur' + s}`, autre: `${c.nom || 'Un choix'}${n > 1 ? ` (${n})` : ''}` }[c.type] + ou;
    }
    /** Le don de « Mon contenu » qui porte ce nom ; « Initié à la magie (Clerc) » retrouve « Initié à la magie ». */
    function trouver(liste, nom) {
        const net = (s) => plat(s).replace(/\s+/g, ' '), sans = net(nom).replace(/\s*\([^)]*\)\s*$/, '');
        return liste.find(d => net(d.name) === net(nom)) || liste.find(d => net(d.name).replace(/\s*\([^)]*\)\s*$/, '') === sans) || null;
    }
    // Le don d'un historique : « Don : Guérisseur », « Don d'origine : Guérisseur. », « Guérisseur (cf. chapitre 5) »…
    const TITRE_DON = /^\s*(?:dons?(?:\s*(?:d\s*['’]\s*|de\s+|des\s+)?origines?|\s+(?:accordée?s?|re[çc]us?))?|(?:origin\s+)?feats?)\s*[:|]\s*/i;
    const nomDonne = (s) => String(s || '').normalize('NFC').replace(TITRE_DON, '').replace(/\s*\((?:cf|voir)\b[^)]*\)*/gi, '').replace(/^[\s«"“]+|[\s.;,»"”]+$/g, '');
    /** Le nom du don qu'un historique donne, sa précision gardée ; '' s'il n'en donne pas. Un vieux collage l'a parfois laissé dans la description. */
    function donne(h) {
        if (!h) return '';
        return nomDonne(h.feat) || nomDonne(lignes(h.desc).find(l => l.length < 90 && TITRE_DON.test(l)));
    }
    /** Range un don d'avant dans les nouvelles cases ; la ligne « Don général » seule quitte la description. */
    function ranger(e) {
        if (!e.categorie) e.categorie = categorie(e);
        if (!Array.isArray(e.choix)) e.choix = lire(e);
        if (Array.isArray(e.desc) && e.desc.length > 1 && e.desc[0].length < 40 && deTitre(e.desc[0])) e.desc = e.desc.slice(1);
        return e;
    }
    window.Dons = { CATEGORIES, TYPES, CARACS, COMPS, categorie, deTitre, duNom, nommer, lire, choix, dire, trouver, ranger, donne, TITRE_DON };
})();
