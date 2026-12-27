// =====================================================
// capacites-auto.js — comprendre le texte d'un trait ou d'une capacité.
//
// « Vous pouvez utiliser ce Souffle un nombre de fois égal à votre bonus de maîtrise, et récupérez
//   toutes les utilisations lorsque vous terminez un Repos long » → tant d'utilisations, repos long.
// Lit aussi : résistances et immunités, compétences, sauvegarde et dégâts, tables à choix (l'ascendance d'un drakéide).
// Sert à « Mon contenu » (montrer ce qui est compris) et à la fiche (fiche/regler.js, qui l'applique).
// Rien n'est inventé : dans le doute, on ne propose rien.
// =====================================================
(function () {
    'use strict';
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’´`‘]/g, "'").replace(/[\u00a0\u202f]/g, ' ').toLowerCase();
    const NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
    const CARACS = [['str', 'force', 'Force'], ['dex', 'dexterite', 'Dextérité'], ['con', 'constitution', 'Constitution'], ['int', 'intelligence', 'Intelligence'], ['wis', 'sagesse', 'Sagesse'], ['cha', 'charisme', 'Charisme']];
    const MOTS_C = '(' + CARACS.map(c => c[1]).join('|') + ')', carac = (m) => (CARACS.find(c => c[1] === m || c[1].slice(0, 3) === m) || [])[0] || '';
    const TYPES = [['acide', 'acides?'], ['contondant', 'contondants?'], ['feu', 'feu'], ['force', 'force'], ['foudre', 'foudre|electricite'], ['froid', 'froid'], ['nécrotique', 'necrotiques?'], ['perforant', 'perforants?'],
        ['poison', 'poison'], ['psychique', 'psychiques?'], ['radiant', 'radiants?|radieux'], ['tonnerre', 'tonnerre'], ['tranchant', 'tranchants?']];
    const typesDans = (p) => TYPES.filter(t => new RegExp(`\\b(?:${t[1]})\\b`).test(p)).map(t => t[0]);
    // La table des dragons des règles libres, quand elle n'a pas été collée avec le trait.
    const DRAGONS = [['Airain', 'feu'], ['Argent', 'froid'], ['Blanc', 'froid'], ['Bleu', 'foudre'], ['Bronze', 'foudre'], ['Cuivre', 'acide'], ['Noir', 'acide'], ['Or', 'feu'], ['Rouge', 'feu'], ['Vert', 'poison']];

    const lignes = (d) => [d || []].flat().join('\n').replace(/<(?:br|\/p|\/li)[^>]*>/gi, '\n').replace(/<[^>]*>/g, ' ').split('\n').map(l => l.trim()).filter(Boolean);
    const phrases = (d) => lignes(d).flatMap(l => l.split(/(?<=[.!;])\s+/));
    /** « Au niveau 3, vous pouvez… » : le niveau qu'il faut pour cette phrase (1 si rien n'est dit). */
    const niveauDe = (p) => { const m = p.match(/(?:a partir du|des le|au|atteign\w+ le|etes) (?:niveau (\d{1,2})|(\d{1,2})(?:er|e|eme)? niveau)/); return m ? +(m[1] || m[2]) : 1; };

    /** « deux fois à partir du niveau 13 et trois fois à partir du niveau 17 » : une phrase par palier, sans le « une seule fois par tour » qui suit parfois. */
    const paliers = (p) => {
        const net = p.replace(/,? (?:mais )?(?:pas plus d')?une (?:seule )?fois par (?:tour|round)\b/g, '');
        return (net.match(/\bfois\b/g) || []).length > 1 && (net.match(/\bniveau\b/g) || []).length > 1 ? net.split(/,? et (?=(?:deux|trois|quatre|cinq|six) fois|a partir|au niveau)/).map(x => (/\brepos\b/.test(x) ? x : x + ' repos')) : [net];
    };

    // ---------- Combien de fois, et quand ça revient ----------
    /** « comme indiqué dans la colonne Rages de la table » : le nombre est dans la table de la classe. */
    function lireColonne(ps) {
        for (const p of ps) {
            const m = p.match(/\bcolonne (?:de |des |du |d')?([^.,;()]+?)(?= de la table| du tableau| de votre| ci-|[.,;()]|$)/);
            if (m && /\bautant de fois\b|\bnombre de fois\b|\butilisations\b|\bnombre de (?:points|rages)\b|\bpoints? de (?:sorcellerie|ki|credo)\b/.test(p) && !/\bemplacements?\b|\bsorts? (?:mineurs?|prepares?|connus?)\b|\b(?:degats|de) d/.test(m[1])) return m[1].trim();
        }
        return '';
    }
    function lireFois(ps, nom, niveau = 20) {
        let fois = null, m;
        for (const p of ps) {
            if (/\d*d\d+ repos\b/.test(p)) continue;                      // « 2d4 repos longs » : pas un compteur ordinaire
            if ((m = p.match(/\b(cinq|\d+) fois votre niveau de \w+/) || p.match(/\bniveau de \w+ (?:multiplie par|x|×) ?(cinq|\d+)/)) && ps.some(x => /\breserve\b/.test(x))) fois = { parNiveau: NB[m[1]] || +m[1] };
            else if ((m = p.match(/\breserve est egale? a (\d+) (?:plus|\+) votre niveau\b/))) fois = { parNiveau: 1, plus: +m[1] };
            else if ((m = p.match(new RegExp(`\\bautant (?:de fois|d'utilisations) que votre (?:(bonus de maitrise)|modificateur (?:de |d')${MOTS_C})`)))) fois = m[1] ? { pb: 1 } : { mod: carac(m[2]) };
            else if ((m = p.match(new RegExp(`\\bnombre de fois\\b[^.]{0,70}?\\begale? a (\\d+) ?(?:\\+|plus) ?(?:votre )?mod(?:ificateur|\\.)? (?:de |d')${MOTS_C}`)))) fois = { mod: carac(m[2]), plus: +m[1] };
            else if (fois && !fois.n) continue;
            else if ((m = p.match(new RegExp(`(?:nombre de fois|(?:nombre d'|d')utilisations?|utiliser)\\b[^.]{0,70}?\\begale?s? a (?:votre|vos|ton) (?:(bonus de maitrise)|modificateur (?:de |d')${MOTS_C})`)))) fois = m[1] ? { pb: 1 } : { mod: carac(m[2]) };
            else if ((m = p.match(/\b(une|deux|trois|quatre|cinq|six|[1-6]) (?:seule )?fois\b/)) && /\brepos\b|\bpar jour\b|\ba l'aube\b|\b(?:utiliser|lancer|activer|recourir|entrer)\b/.test(p) && !/\bune fois (?:que?|qu'|le|la|les|un|une|votre|vos|ce|cette|ces|l')\b|\bpar tour\b|\bfois par round\b|\bplus d'une fois\b/.test(p)) { const n = NB[m[1]] || +m[1]; if (!fois || (fois.n && n > fois.n)) fois = { n }; }
            else if (!fois && /(?:ne (?:pouvez|pourrez) (?:plus|pas)|(?:devez|devrez|il faut)(?: d'abord| ensuite)? (?:terminer|finir|achever|prendre))\b[^.]*\brepos (?:court|long)/.test(p) && /\b(?:avant|jusqu|de nouveau|a nouveau|pour pouvoir|recuperer l'usage)\b/.test(p)) fois = { n: 1 };
        }
        // « Vous avez quatre dés de supériorité… un dé supplémentaire au niveau 7 ainsi qu'au niveau 15 »
        const sup = ps.map(p => p.match(/\b(?:avez|disposez de|possedez|recevez|gagnez) (\w+) des de superiorite\b/)).find(Boolean); if (sup && (NB[sup[1]] || +sup[1])) fois = { n: (NB[sup[1]] || +sup[1]) + ps.filter(p => /\bde de superiorite supplementaire\b/.test(p)).reduce((n, p) => n + [...p.matchAll(/niveaux? (\d+)(?: \([^)]*\))?(?: et (\d+))?/g)].flatMap(x => [x[1], x[2]]).filter(x => x && +x <= niveau).length, 0) };
        // « Une utilisation supplémentaire au niveau 11 » : la phrase n'est là que si ce niveau est atteint.
        if (fois?.n) fois.n += ps.filter(p => /\bune (?:autre )?utilisation supplementaire\b[^.]*\bniveau \d/.test(p)).length;
        const colonne = lireColonne(ps); if (colonne && (!fois || fois.n)) fois = { colonne, n: fois?.n || 0 };
        // « Vous récupérez les utilisations de rage dépensées… » sans dire combien : la colonne de la table porte le nom de la capacité.
        if (!fois && nom && ps.some(p => /\brecuper\w* (?:toutes )?les utilisations (?:de [a-z' ]+ )?depensees\b(?! d)/.test(p))) fois = { colonne: plat(nom), n: 0 };
        if (!fois) return {};
        // Les phrases qui parlent de repos, et d'abord celles qui disent que ça revient.
        const dits = ps.filter(p => /\brepos (?:court|long)|\bpar jour\b|\ba l'aube\b/.test(p)), rend = dits.filter(p => /recuper|retrouv|regagn|reconstitu|recharg|avant|nouveau|quota|jusqu|\bfois\b|par jour|l'aube/.test(p)), r = (rend.length ? rend : dits).join(' ');
        if (!r) return ps.some(p => /\bfois\b/.test(p) && /repos/.test(p)) ? { fois, repos: 'long' } : {};
        // « une utilisation au repos court, toutes au repos long »
        const une = r.match(/\b(une|deux|1|2)\b[^.]{0,60}\brepos court\b[^.]*(?:\btoutes?\b|\btotalite\b|\bensemble\b)[^.]*\brepos long\b/);
        if (une) return { fois, repos: 'court ou long', courtRend: NB[une[1]] || +une[1] };
        return { fois, repos: /\brepos court\b|\brepos long ou court\b/.test(r) ? 'court' : 'long' };
    }

    // ---------- Les choix dans une table ----------
    /** « Noir | Acide », « Infernal | Vous avez la Résistance aux dégâts de feu… | Représailles | Ténèbres » → [{ nom, type, cases: [[niveau, texte]] }] */
    function lireOptions(nom, desc) {
        const l = lignes(desc), tout = plat(nom + ' ' + l.join(' ')); if (!/\b(?:choisi\w*|choix|determin\w*|selectionne\w*)\b/.test(tout)) return [];
        const barres = l.filter(x => x.includes('|')).map(x => x.replace(/^\||\|$/g, '').split('|').map(y => y.trim())), tete = barres.length > 2 && barres[0].every(x => x.length < 40) && /niveau|dragon|type|lignage|heritage|ascendance|degats/.test(plat(barres[0].join(' '))) && !typesDans(plat(barres[0].slice(1).join(' '))).length ? barres[0] : null;
        const rangs = (tete ? barres.slice(1) : barres).filter(c => c[0] && c[0].length < 60 && c.length > 1);
        if (rangs.length && rangs.every(c => /^(?:niv\w*|\d+(?:er|e)?)$/.test(plat(c[0])) || /^\d/.test(c[0]))) return [];      // une table par niveau n'est pas un choix
        if (rangs.length > 1) return rangs.map(c => ({ nom: c[0], type: typesDans(c.slice(1).map(plat).filter(x => x.length < 60 || /\bdegats\b/.test(x)).join(' '))[0] || '', cases: c.slice(1).map((t, i) => [+(plat(tete?.[i + 1]).match(/niveau (\d+)/) || [0, 1])[1], t]) }));
        // Sans barres (texte d'un PDF) : « Noir Acide », « Dragon noir : acide »
        const nus = l.filter(x => x.length < 60 && !/[.!?]$/.test(x)).map(x => [x, plat(x).match(/^((?:dragon )?(?:d')?(?:airain|argent|blanc|bleu|bronze|cuivre|noir|or|rouge|vert))\b[ :(–-]+(.+)$/)]).filter(([, m]) => m && typesDans(m[2]).length === 1);
        if (nus.length > 1) return nus.map(([x, m]) => ({ nom: x.slice(0, m[1].length), type: typesDans(m[2])[0], cases: [[1, m[2]]] }));
        return /\b(?:ascendance|ancetres?|lignage|heritage)\b/.test(plat(nom)) && /draconi|\bdragons?\b/.test(tout) ? DRAGONS.map(([n, type]) => ({ nom: n, type, cases: [] })) : [];
    }
    const direOption = (o) => (o.type && !plat(o.nom).includes(plat(o.type)) ? `${o.nom} (${o.type})` : o.nom);

    // Une phrase qui nomme un sort : « le sort ténèbres », « lancer foulée brumeuse », et pas « lancer des sorts ».
    const SORT_NOMME = /\b(?:les? sorts?(?: mineurs?)?|tours? de magie|lancer|apprenez|connaissez|preparez) (?!(?:d|l|qu|n)'|(?:de|du|des|un|une|vos|votre|ce|ces|cet|cette|le|la|les|sans|que|qui|a|au|aux|sur|avec|pour|en|comme|dans|deux|trois|quatre|pas|plus|chacun|chaque|est|sont|indiques?|sous|mais|par|tous|toute?s?|certains?|supplementaires?|comment|pendant|contre|prepares?|et|ou|egalement|aussi|choisis?|mineurs?|sorts?|lances?|\d+)\b)[a-z]/;
    /** Tout ce qu'un texte dit, à ce niveau. `option` : ce qui a été choisi dans sa table. */
    function lire(nom, desc, niveau = 20, option = '') {
        const dit = phrases(lignes(desc).filter(x => !x.includes('|'))).filter(x => !/^choisi :/i.test(x)), ps = dit.map(plat), ici = ps.filter(p => niveauDe(p) <= niveau), r = { resist: [], immune: [], comps: [], textes: [] };
        const incantation = /^(?:incantation|sorts|magie de pacte)$/.test(plat(nom).trim());      // la règle générale des sorts d'une classe : rien n'y est donné d'office
        if (!incantation) Object.assign(r, lireFois(ps.flatMap(paliers).filter(p => niveauDe(p) <= niveau || /superiorite supplementaire/.test(p)), nom, niveau));
        // Le nom de la colonne, avec ses accents.
        if (r.fois?.colonne) { const i = ps.findIndex(p => p.includes('colonne') && p.includes(r.fois.colonne)); r.fois.dite = i >= 0 && ps[i].length === dit[i].length ? dit[i].substr(ps[i].lastIndexOf(r.fois.colonne), r.fois.colonne.length) : nom; }
        // « Choisissez l'une des options suivantes » : ce que donne chaque option n'est pas acquis d'office.
        let auChoix = /^(?:disciplines?|options?|manoeuvres?|manifestations?)\b/.test(plat(nom).replace(/œ/g, 'oe')); const acquis = ici.filter(p => { if (auChoix) return false; if (/\b(?:l'une?|une?|le|la) (?:des|de ces) [^.]{0,60}\b(?:suivante?s?|ci-dessous|ci-apres)\b|\bl'option ci-dessous\b/.test(p) && /\bchoi|\bobtenez l'une?\b|\bau choix\b/.test(p)) auChoix = true; return true; });
        // « Aux niveaux 3 et 5, vous apprenez un sort… une fois » : une fois par sort déjà appris.
        const paliersSort = ps.join(' ').match(/niveaux (\d+) et (\d+),? vous (?:apprenez|connaissez|obtenez)[^.]*\bsort/);
        if (paliersSort && r.fois?.n === 1) { const n = [paliersSort[1], paliersSort[2]].filter(x => +x <= niveau).length; if (n) r.fois = { n }; else { delete r.fois; delete r.repos; } }
        r.options = lireOptions(nom, desc);
        const o = r.option = r.options.find(x => direOption(x) === option) || null;
        const cases = o ? o.cases.filter(c => c[0] <= niveau).map(c => c[1]) : [];
        if (!r.fois && cases.length) Object.assign(r, lireFois(cases.flatMap(phrases).map(plat)));
        // Ce qui ne vaut qu'un moment (« pendant votre Rage… ») n'est pas une résistance de tous les jours.
        let moment = false;
        [...acquis, ...cases.flatMap(phrases).map(plat)].forEach(p => {
            if (/\b(?:pendant|durant|tant que|tant qu'|jusqu|reaction|transform\w*|entrez en|en rage|une fois active|est active|est actif)\b|^(?:lorsqu|quand|si)\w*\b/.test(p)) moment = true;
            const quoi = (rx) => { const m = p.match(rx); return m ? typesDans(p.slice(m.index)) : null; };
            const res = !moment && quoi(/\bresistan(?:ce|t)/), imm = !moment && !/\bresistan/.test(p) && /\bdegats\b/.test(p) && quoi(/\bimmunis|\bimmunite/);
            if (res) { r.resist.push(...res); if (!res.length && /type de degats|determine|correspond|associe/.test(p)) r.resistDe = true; }
            if (imm) r.immune.push(...imm);
        });
        if (r.resistDe && o?.type) r.resist.push(o.type);
        r.resist = [...new Set(r.resist)]; r.immune = [...new Set(r.immune)];
        // Compétences données d'office ; « Intuition, Perception ou Survie » est un choix.
        const D = window.Dons, choix = [];
        acquis.forEach(p => {
            const m = D && p.match(/maitris\w*\b[^.]{0,40}\bcompetences?\b(.*)$/); if (!m || /\bchoi|\bparmi\b|\bdeja\b|\bsi vous\b|\bchaque fois\b|\bconsidere/.test(p)) return;
            const l = D.COMPS.filter(c => new RegExp(`\\b${plat(c)}\\b`).test(m[1]));
            if (l.length > 1 && / ou /.test(m[1])) choix.push({ type: 'comp', nombre: 1, parmi: l }); else r.comps.push(...l);
        });
        if (D) choix.push(...D.lire({ name: nom, desc: dit.filter((x, i) => niveauDe(ps[i]) <= niveau && !/ascendance|draconi/.test(ps[i])) }).filter(c => ['comp', 'compmieux', 'expertise', 'compoutil', 'outil', 'langue', 'sort'].includes(c.type) && !(c.type === 'comp' && choix.length)));
        if (ici.some(p => /\bdons? (?:d'origines? )?(?:de votre choix|au choix)|choisi\w* un don\b/.test(p))) choix.push({ type: 'autre', nom: 'Don', nombre: 1, parmi: [], don: true });
        if (r.options.length) choix.unshift({ type: 'autre', nom: /draconi|dragon/.test(plat(nom + ' ' + dit.join(' '))) ? 'Ton dragon' : nom, nombre: 1, parmi: r.options.map(direOption), option: true });
        r.choix = choix;
        if (ici.some(p => /points? de vie (?:maximum|maximal)|maximum de (?:vos )?points? de vie/.test(p) && /augment\w* (?:de|d')\s*(?:1|un)\b/.test(p)) && ici.some(p => /(?:chaque|a chaque) (?:fois que vous gagnez un )?niveau|gagnez un niveau/.test(p))) r.pv = 1;
        // ---------- Vision, vitesse, maîtrises d'office ----------
        const metres = (m) => parseFloat(m[1].replace(',', '.'));
        const autres = [...acquis, ...cases.flatMap(phrases).map(plat)].filter(p => !/\b(?:pendant|durant|tant que|jusqu|lorsque|quand|si vous|sort|armure lourde)\b/.test(p));
        autres.forEach(p => {
            let m = p.match(/vision dans le noir[^.]*?(\d+(?:[.,]\d+)?) ?m(?:etres)?\b/) || p.match(/(\d+(?:[.,]\d+)?) ?m(?:etres)?\b[^.]*vision dans le noir/); if (m) r.vision = Math.max(r.vision || 0, metres(m));
            else if (/^vision dans le noir/.test(plat(nom)) && !r.vision && (m = p.match(/\b(\d+(?:[.,]\d+)?) ?m(?:etres)?\b/))) r.vision = metres(m);
            if ((m = p.match(/\bvitesse(?: de (?:marche|base|deplacement))?(?: de base)?(?: au sol)? (?:passe a|est (?:desormais |maintenant )?de|devient) (\d+(?:[.,]\d+)?) ?m/))) r.vitesse = metres(m);
            else if ((m = p.match(/\bvitesse(?: de (?:marche|base|deplacement))?(?: de base)?(?: au sol)? (?:augmente|est augmentee) de (\d+(?:[.,]\d+)?) ?m/))) r.vitessePlus = metres(m);
            if (/\bmaitris/.test(p) && !/\bmaitrise des styles\b|\bchoi|\bbonus de maitrise\b|\bsi vous\b|\bdeja\b/.test(p)) {
                r.armures = [['armor-light', /armures? legeres?|armures? [^.]*\blegeres?\b/], ['armor-med', /armures?[^.]*\bintermediaires?\b/], ['armor-heavy', /armures?[^.]*\blourdes?\b/], ['armor-shield', /\bboucliers?\b/], ['weapon-simple', /armes courantes/], ['weapon-martial', /armes (?:courantes (?:et|ou) )?(?:armes )?de guerre/], ['weapon-other', /\b(?:hachette|hache|epee|arc|arbalete|marteau|rapiere|lance|dague|cimeterre)s?\b/]].filter(x => x[1].test(p)).map(x => x[0]).concat(r.armures || []);
                const mot = "(?:outils? (?:de |d')|materiel (?:de |d')|kit (?:de |d')|ustensiles (?:de |d')|instruments? (?:de |d'))[^.,;(]*?", rang = ps.indexOf(p), dite = rang >= 0 && ps[rang].length === dit[rang].length ? dit[rang] : p, vus = [...p.matchAll(new RegExp('\\b' + mot + "(?= et |[.,;(]|$)", 'g'))].map(m => dite.substr(m.index, m[0].length).trim());
                if (vus.length) r.outils = [...new Set([...(r.outils || []), ...vus])];
            }
        });
        ici.forEach(p => {
            if (p.includes("caracteristique d'incantation")) { const l = CARACS.filter(c => new RegExp(`\\b${c[1]}\\b`).test(p)); if (l.length === 1) r.magie = l[0][0]; else if (l.length > 1) r.magieChoix = l.map(c => c[2]); }
        });
        if (r.magieChoix) choix.push({ type: 'autre', nom: 'Caractéristique d’incantation', nombre: 1, parmi: r.magieChoix, magie: true });
        // ---------- La défense sans armure ----------
        // « Tant que vous ne portez pas d'armure, votre CA est égale à 10 plus vos modificateurs de Dextérité et de Constitution »
        if (/ne portez (?:pas d'|ni |aucune )armure|\bsans armure\b|equipe ni d'une armure/.test(plat(nom) + ' ' + ps.join(' '))) acquis.forEach(p => {
            const m = !r.ca && p.match(/\bvotre (?:classe d'armure|ca)\b[^.]*?\b(?:egale? a|de) (\d+) ?(?:\+|plus)([^.]*)/), l = m ? CARACS.filter(c => new RegExp(`\\b${c[1]}\\b`).test(m[2])).map(c => c[0]) : [];
            if (!l.includes('dex') || l.length > 2) return; const autre = l.find(k => k !== 'dex'), nu = /(?:ne portez ni|equipe ni|ne portez pas)[^.]*\bbouclier/.test(ps.join(' '));      // « ni armure, ni bouclier »
            const genre = !autre ? 'custom' : +m[1] !== 10 ? '' : { con: 'barbarian', wis: 'monk', cha: nu ? 'bard' : 'sorcerer' }[autre]; if (genre) r.ca = { genre, base: +m[1], dite: `${m[1]} + Dextérité${autre ? ' + ' + CARACS.find(c => c[0] === autre)[2] : ''}` };
        });
        // ---------- Ce qui se lance ----------
        const tout = ps.join(' '), degats = ici.filter(p => !/\bcout\b|\bretir|\bsacrifi/.test(p)).map(p => p.match(/\b(\d*d\d+)\b([^.]{0,60}?)\bdegats?\b(.{0,40})/)).find(Boolean);
        const s = ici.map(p => p.match(new RegExp(`(?:sauvegarde|\\bjs\\b)[^.]{0,12}\\b${MOTS_C}\\b`))).find(Boolean), dd = tout.match(new RegExp(`\\bdd\\b[^.]*?\\b8\\b[^.]*?\\b(?:mod(?:ificateur|\\.)? (?:de |d')?)${MOTS_C}`));
        r.sauve = s ? carac(s[1]) : o ? carac((plat(o.cases.map(c => c[1]).join(' ')).match(/\b(?:js|jds|sauvegarde)\b[^|]{0,12}\b(for|dex|con|int|sag|cha)/) || [])[1]?.replace('sag', 'sagesse')) : '';
        r.dd = dd ? carac(dd[1]) : '';
        if (degats) {
            const paliers = [...tout.matchAll(/\b(\d{1,2})(?:er|e|eme)?(?: niveau)? ?\( ?(\d+d\d+) ?\)/g)].map(m => [+m[1], m[2]]).concat([...tout.matchAll(/\b(\d+d\d+) (?:au|a partir du|des le) (?:niveau )?(\d{1,2})/g)].map(m => [+m[2], m[1]]));
            r.monte = paliers.length > 0; r.des = paliers.filter(x => x[0] <= niveau).sort((a, b) => b[0] - a[0])[0]?.[1] || (/^d/.test(degats[1]) ? '1' + degats[1] : degats[1]);
            r.desType = typesDans(degats[2] + ' ' + degats[3])[0] || ''; r.desDe = !r.desType && /determin|type de degats|\btype\b|ascendance/.test(degats[3] + tout);
        }
        r.lancer = !!(r.des && (r.sauve || r.dd || /\b\d{1,2}(?:er|e|eme)?(?: niveau)? ?\( ?\d+d\d+ ?\)|\b\d+d\d+ (?:au|a partir du|des le) (?:niveau )?\d/.test(tout)));
        const poignee = tout.match(/nombre de d(\d+) egal a votre bonus de maitrise/); if (poignee) r.desPb = +poignee[1];
        r.soin = !!poignee && /points? de vie/.test(tout);
        // Les phrases qui donnent des sorts, pour la fiche qui connaît les tiens.
        r.textes = incantation ? [] : dit.filter((x, i) => acquis.includes(ps[i]) && SORT_NOMME.test(ps[i]) && !/^(?:pendant|jusqu)|\bne (?:pouvez|pourrez|peut)\b|\bni lancer\b|\bpar exemple\b|\blorsque vous lancez\b/.test(ps[i]) && (/\bsorts?\b/.test(ps[i]) || (/\blancer\b/.test(ps[i]) && /\bsorts?\b/.test(ps.join(' ')))) && /\b(?:connaissez|apprenez|lancer|prepares?)\b/.test(ps[i]) && !/\bchoi/.test(ps[i])).concat(cases.flatMap(c => (c.length < 60 && !/[.!?]$/.test(c) ? (typesDans(plat(c)).length && !/\s/.test(c) ? [] : ['Vous connaissez le sort ' + c]) : phrases(c).filter(x => /\bsorts?\b/.test(plat(x))))));
        // La table des sorts d'un domaine, d'un serment, d'un cercle : ceux des niveaux atteints sont toujours préparés. Plusieurs tables : c'est un choix.
        const table = lignes(desc).filter(x => /^\|? *\d+(?:er|e)? *\|/.test(x)).map(x => x.replace(/^\|/, '').split('|').map(y => y.trim()));
        if (/^(?:sorts d(?:e |u |es |')|sorts [a-z]+iques$)/.test(plat(nom)) && table.length > 1 && new Set(table.map(c => parseInt(c[0], 10))).size === table.length) r.textes.push(...table.filter(c => parseInt(c[0], 10) <= niveau).map(c => 'Vous connaissez les sorts ' + c.slice(1).join(', ')));
        return r;
    }

    const combien = (f) => (!f ? '' : f.colonne ? `le nombre d’utilisations vient de la colonne « ${f.dite.charAt(0).toUpperCase() + f.dite.slice(1)} » de ta table` : f.parNiveau ? `une réserve de ${f.plus ? f.plus + ' + ton niveau' : f.parNiveau + ' × ton niveau'}` : f.pb ? 'autant d’utilisations que ton bonus de maîtrise' : f.mod ? `autant d’utilisations que ${f.plus ? f.plus + ' + ' : ''}ton modificateur de ${CARACS.find(c => c[0] === f.mod)[2]}` : `${f.n} utilisation${f.n > 1 ? 's' : ''}`);
    const REVIENT = { court: 'repos court ou long', long: 'repos long', 'court ou long': 'une partie au repos court, tout au repos long' };
    /** Ce que la fiche fera toute seule, en mots. `classe` : une capacité de classe, dont la fiche ne demande pas les choix. */
    function dire(r, classe) {
        const l = [];
        if (r.fois) l.push(`${combien(r.fois)}, ${REVIENT[r.repos]}`);
        if (r.resist.length) l.push('résistance : ' + r.resist.join(', '));
        if (r.resistDe && !r.resist.length && !classe) l.push('résistance selon l’ascendance choisie');
        if (r.immune.length) l.push('immunité : ' + r.immune.join(', '));
        if (r.comps.length) l.push('maîtrise : ' + r.comps.join(', '));
        if (r.outils) l.push('outils : ' + r.outils.join(', '));
        if (r.armures?.length) l.push('maîtrise d’armes ou d’armures');
        if (r.ca) l.push('classe d’armure sans armure : ' + r.ca.dite);
        if (r.vision && !classe) l.push(`vision dans le noir à ${String(r.vision).replace('.', ',')} m`);
        if (r.vitesse && !classe) l.push(`vitesse de ${String(r.vitesse).replace('.', ',')} m`);
        if (r.vitessePlus && !classe) l.push(`vitesse : + ${String(r.vitessePlus).replace('.', ',')} m`);
        if (r.textes.length) l.push('les sorts cités, s’ils sont dans « Mon contenu »');
        if (r.pv && !classe) l.push('1 point de vie maximum par niveau');
        if (r.dd || r.des || r.desPb) l.push([r.dd && 'DD calculé', r.des && r.lancer && (r.monte ? 'dégâts à lancer, qui montent avec ton niveau' : `dégâts à lancer (${r.des})`), r.desPb && `dés à lancer (d${r.desPb})`].filter(Boolean).join(', '));
        if (!classe) r.choix.forEach(c => l.push(c.option ? `choix : ${c.parmi.join(', ')}` : c.don ? 'un don à choisir' : 'choix : ' + window.Dons.dire(c)));
        return l.filter(Boolean);
    }
    window.CapacitesAuto = { lire, dire, direOption, DRAGONS: DRAGONS.map(([nom, type]) => ({ nom, type })) };
})();
