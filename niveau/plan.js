// niveau/plan.js — Ce qu'un niveau apporte : le plan complet, calculé sans rien écrire sur la fiche.
(function () {
    const N = window.Niveau = {}; // partagé par les fichiers du dossier niveau/ ; N.fiche : la fiche ouverte (script.js)
    const escAb = window.Outils.esc;

    // ===== MONTÉE DE NIVEAU =====
    // Applique ce qui est déductible sans ambiguïté : niveau, dé de vie
    // supplémentaire, bonus de maîtrise (recalculé par le listener existant
    // sur #char-level), et annonce les aptitudes réellement gagnées.
    //
    // Ces aptitudes sont lues dans `levels[]` / `features[].level` de la
    // classe — que celle-ci vienne du SRD ou de l'éditeur de contenu perso :
    // même forme de données, même comportement. La table codée en dur qui
    // suit ne sert plus que de secours quand les règles ne sont pas
    // chargeables (hors connexion au tout premier lancement).
    const HIT_DIE_FALLBACK = {
        barbare: 12, guerrier: 10, paladin: 10, rodeur: 10,
        barde: 8, clerc: 8, druide: 8, moine: 8, roublard: 8, occultiste: 8,
        ensorceleur: 6, magicien: 6
    };
    const classKey = (s) => String(s || '').toLowerCase()
        .normalize('NFD').replace(/[̀-ͯ]/g, '').trim().split(/[\s/,]+/)[0];

    // Retrouve la classe et la sous-classe saisies sur la fiche.

    // ===== ÉCRAN DE MONTÉE DE NIVEAU =====
    // Remplace l'ancien confirm(). Le principe : on construit d'abord un
    // PLAN (tout ce que le niveau apporte), on l'affiche, et rien n'est
    // écrit sur la fiche tant que le joueur n'a pas validé. Annuler ou
    // Échap = aucun effet de bord, pas même le niveau.
    //
    // Deux chemins depuis l'écran :
    //   « Tout appliquer »   applique le plan tel quel ;
    //   « Choisir moi-même » ouvre les cases à cocher et les réglages,
    //                        l'écran reste ouvert jusqu'à « Valider ».
    //
    // Les données viennent de SRD.levelInfo(), qui traite une classe perso
    // exactement comme une classe officielle. Une classe qui n'a que des
    // features[].level (pas de table de progression) donne donc un plan
    // valable : aptitudes + dé de vie + PV, sans emplacements de sorts.

    const LVUP_ABILITIES = [
        ['str', 'Force'], ['dex', 'Dextérité'], ['con', 'Constitution'],
        ['int', 'Intelligence'], ['wis', 'Sagesse'], ['cha', 'Charisme']
    ];
    const lvupAbName = (id) => (LVUP_ABILITIES.find(a => a[0] === id) || [, id])[1];
    const lvupNum = (id) => parseInt(document.getElementById(id)?.value, 10) || 0;
    const lvupSigned = (n) => (n >= 0 ? '+' + n : String(n));
    const lvupInt = (v) => parseInt(v, 10) || 0;

    /** Rang de sort le plus haut réellement lançable à ce niveau
     *  (emplacements classiques ou magie de pacte). 0 = pas de magie. */
    function lvupMaxRank(inf) {
        if (!inf) return 0;
        let m = 0;
        if (inf.spell_slots) Object.keys(inf.spell_slots).forEach(r => {
            if (lvupInt(inf.spell_slots[r]) > 0) m = Math.max(m, lvupInt(r));
        });
        if (inf.class_specific && lvupInt(inf.class_specific.spell_slots_count) > 0) {
            m = Math.max(m, lvupInt(inf.class_specific.slot_level));
        }
        return m;
    }

    /** Est-ce l'aptitude « Amélioration de caractéristique » ?
     *  L'identifiant SRD suffit ; le nom sert de secours pour le contenu
     *  perso. « Amélioration d'ennemi juré » (rôdeur) ne doit PAS matcher. */
    function isAsiFeature(f) {
        if (!f) return false;
        if (String(f.id || '') === 'amelioration-de-caracteristique') return true;
        return /am[ée]lioration\s+de\s+caract/i.test(String(f.name || ''));
    }

    /** Valeur d'une colonne de table de progression, où qu'elle vive :
     *  soit dans class_specific, soit directement sur la ligne. */
    function lvupColVal(inf, col) {
        if (!inf || !col) return undefined;
        if (col.field === 'class_specific') return inf.class_specific ? inf.class_specific[col.key] : undefined;
        return inf[col.field || col.key];
    }

    /** Les classes du héros, et celle qui va gagner ce niveau.
     *  `cible` peut nommer une classe déjà présente, ou une toute nouvelle
     *  (multiclassage) ; sans rien, c'est la classe principale qui monte. */
    async function lvupClasses(cible) {
        let liste = [];
        try {
            await window.charger('multiclasse');
            liste = window.Multiclasse.liste();
        } catch (e) {
            const nom = document.getElementById('char-class')?.value || '';
            liste = nom ? [{ id: null, nom, niveau: lvupNum('char-level') || 1,
                             sousClasse: document.getElementById('char-subclass')?.value || '' }] : [];
        }
        if (!liste.length) liste = [{ id: null, nom: '', niveau: lvupNum('char-level') || 1, sousClasse: '' }];
        let entree = null;
        if (cible && cible.nouvelle) {
            entree = { id: cible.id || null, nom: cible.nom || '', niveau: 0, sousClasse: '', nouvelle: true };
        } else if (cible) {
            entree = liste.find(c => (cible.id && c.id === cible.id) || c.nom === cible.nom) || null;
        }
        return { liste, entree: entree || liste[0] };
    }

    /** Construit le plan de montée. Ne touche à RIEN sur la fiche.
     *  `from` est le niveau TOTAL du personnage ; la classe qui monte, elle,
     *  a son propre niveau, et c'est lui qui commande ses aptitudes. */
    async function buildLevelUpPlan(from, cible) {
        const to = from + 1;
        const { liste: classes, entree } = await lvupClasses(cible);
        const multi = classes.length > 1 || !!(entree && entree.nouvelle);
        const className = entree.nom || document.getElementById('char-class')?.value || '';

        // La fiche de règles de CETTE classe, et sa sous-classe à elle.
        let cls = null, sub = null, cat = [];
        try {
            cat = await window.SRD.category('classes');
            cls = (window.Multiclasse && window.Multiclasse.trouverClasse)
                ? window.Multiclasse.trouverClasse(cat, entree)
                : await window.SRD.classByName(className);
            if (cls && entree.sousClasse) sub = window.SRD.subclassByName(cls, entree.sousClasse);
            // Une fiche à classe unique garde son ancien comportement : la
            // sous-classe du champ de la fiche fait foi si l'entrée n'en porte pas.
            if (cls && !sub && !multi) sub = window.SRD.subclassByName(cls, document.getElementById('char-subclass')?.value || '');
        } catch (e) { cls = null; sub = null; }

        // Le niveau DE CLASSE : c'est lui qui dit quelles aptitudes arrivent.
        const clsFrom = Math.max(0, parseInt(entree.niveau, 10) || 0);
        const clsTo = clsFrom + 1;
        const info = cls ? window.SRD.levelInfo(cls, clsTo, sub) : null;
        const prev = (cls && clsFrom >= 1) ? window.SRD.levelInfo(cls, clsFrom, sub) : null;
        const die = (cls && Number(cls.hit_die)) || HIT_DIE_FALLBACK[classKey(className)] || 0;

        const plan = {
            from, to, cls, sub, info, className,
            classes, entree, multi, catalogue: cat,
            classeNiveau: { from: clsFrom, to: clsTo },
            nouvelleClasse: clsFrom === 0,
            subName: (sub && sub.name) || '',
            die, warnings: [],
            prof: null, hitDice: null, hp: null,
            slots: [], pact: null, columns: [], features: [], asi: null
        };

        if (!cls) {
            plan.warnings.push('Cette classe n’est pas dans « Mon contenu » : ses aptitudes '
                + 'sont à noter toi-même sur la fiche. Le reste s’applique quand même.');
        }
        if (!die) plan.warnings.push('Dé de vie inconnu : renseigne-le toi-même dans le bloc Repos.');
        if (plan.nouvelleClasse) {
            plan.warnings.push(`Premier niveau de ${className || 'cette classe'} : tu ne reçois ni son `
                + 'équipement de départ, ni les points de vie maximum du niveau 1 — seulement '
                + 'ce que le multiclassage accorde. Vérifie les maîtrises gagnées (bouton ⚙ à côté de « Classe »).');
        }

        // Bonus de maîtrise. Multiclassé, il suit le niveau TOTAL du
        // personnage, jamais la table d'une seule classe (règle explicite des
        // deux éditions). Classe unique : la table de la classe fait foi, une
        // classe perso pouvant avoir sa propre progression.
        const profNow = parseInt(document.getElementById('prof-bonus')?.value, 10) || (Math.floor((from - 1) / 4) + 2);
        const profNew = (!multi && info && info.prof_bonus != null)
            ? Number(info.prof_bonus) : (Math.floor((to - 1) / 4) + 2);
        plan.prof = { from: profNow, to: profNew, changed: profNew !== profNow };

        // Dés de vie. La réserve grossit d'un dé quel que soit le cas ; en
        // revanche la fiche n'a qu'UNE taille de dé, alors que le multiclassage
        // en donne souvent plusieurs. On ne change la taille que si toutes les
        // classes s'accordent, et on le dit sinon.
        const hdMax = lvupNum('hd-max');
        plan.hitDice = { from: hdMax, to: hdMax + 1 };
        plan.desMelanges = '';
        if (multi) {
            try {
                const apres = classes.map(c => (c.nom === entree.nom)
                    ? Object.assign({}, c, { niveau: clsTo }) : c);
                if (plan.nouvelleClasse) apres.push({ id: entree.id, nom: entree.nom, niveau: 1 });
                const dv = window.Multiclasse.desDeVie(apres, await window.SRD.category('classes'));
                if (dv.groupes.length > 1) plan.desMelanges = dv.texte;
            } catch (e) { /* sans les règles, on garde le dé de la classe qui monte */ }
        }
        if (plan.desMelanges) {
            plan.warnings.push(`Tes classes n’ont pas le même dé de vie (${plan.desMelanges}). `
                + 'Au repos court, tu choisiras lequel lancer.');
        }

        // Points de vie : moyenne du dé + mod. de Constitution (minimum 1).
        const conMod = N.fiche.getModifier(lvupNum('stat-con') || 10);
        const avg = die ? Math.floor(die / 2) + 1 : 0;
        plan.hp = {
            die, conMod, average: avg,
            value: die ? Math.max(1, avg + conMod) : 0,
            current: lvupNum('hp-max')
        };

        // Emplacements de sorts. Classe unique : la table de la classe. Plusieurs
        // classes : la table « Incantateur multiclassé », lue dans les règles de
        // l'édition en vigueur (multiclasse.js). Dans les deux cas on ne PROPOSE
        // que ce qui augmente — des emplacements venus d'ailleurs ne sont jamais
        // retirés, et la case reste décochable.
        let slotsSource = (info && info.spell_slots) ? info.spell_slots : null;
        if (multi) {
            try {
                const apres = classes.map(c => (c.nom === entree.nom)
                    ? Object.assign({}, c, { niveau: clsTo }) : c);
                if (plan.nouvelleClasse) apres.push({ id: entree.id, nom: entree.nom, niveau: 1 });
                const prop = await window.Multiclasse.proposition(apres);
                if (prop.parRang) { slotsSource = prop.parRang; plan.incantateur = prop.niveauIncantateur; }
                (prop.avertissements || []).forEach(a => plan.warnings.push(a));
            } catch (e) {
                plan.warnings.push('La table des incantateurs multiclassés n’a pas pu être lue : '
                    + 'vérifie tes emplacements à la main.');
                slotsSource = null;
            }
        }
        // Classe écrite à la main : les règles ne la donnent pas, mais son nom suffit pour ses emplacements.
        if (!cls) {
            try {
                await window.charger('classes');
                const CC = window.ClassesConnues, ecrite = CC.ecrire(entree.nom), en2024 = window.SRD.getEdition() === '2024';
                const pour = (n) => (ecrite && ecrite.id && n > 0 ? CC.emplacements(ecrite, n, en2024) : null);
                const ici = pour(clsTo), pacte = ici && Object.entries(ici).find(([, x]) => x.pacte);
                if (ecrite && ecrite.id && CC.amelioration(ecrite.id, clsTo)) plan.asi = { name: en2024 && clsTo === 19 ? 'Faveur épique' : 'Amélioration de caractéristique', text: [] };
                if (!pacte) { if (!multi) slotsSource = ici; } // plusieurs classes : la table commune, ci-dessus, a déjà répondu
                else {
                    const rank = Number(pacte[0]), count = pacte[1].total, have = (N.fiche.spellSlotsData[rank - 1] || {}).total || 0;
                    const [vieux, avant] = Object.entries(pour(clsTo - 1) || {})[0] || [], oldRank = Number(vieux) || 0;
                    const oldHave = oldRank ? ((N.fiche.spellSlotsData[oldRank - 1] || {}).total || 0) : 0;
                    const clear = (oldRank && oldRank !== rank && oldHave === avant.total) ? oldRank : 0, to = Math.max(count, have);
                    if (to > have || clear) plan.pact = { rank, count, from: have, to, clear, cleared: oldHave };
                }
            } catch (e) { /* sans ce fichier, les emplacements se notent à la main */ }
        }
        if (slotsSource) {
            Object.keys(slotsSource).forEach(r => {
                const rank = parseInt(r, 10);
                if (!(rank >= 1 && rank <= 9)) return;
                const want = parseInt(slotsSource[r], 10) || 0;
                const dispo = N.fiche.spellSlotsData[rank - 1] || {};
                // Les emplacements de pacte ont leur propre ligne : on ne les
                // compte pas comme des emplacements ordinaires déjà acquis.
                const have = dispo.pacte ? 0 : (dispo.total || 0);
                if (want > have) plan.slots.push({ rank, from: have, to: want });
            });
            plan.slots.sort((a, b) => a.rank - b.rank);
        }

        // Magie de pacte (occultiste) : le rang monte et les emplacements
        // du rang précédent disparaissent — une seule et même ligne.
        // Deux garde-fous, pour ne jamais retirer des emplacements qui
        // viennent d'ailleurs (multiclassé, saisie manuelle) :
        //   · le rang visé n'est jamais RÉDUIT, seulement complété ;
        //   · l'ancien rang n'est vidé que s'il correspond exactement à ce
        //     que la magie de pacte y avait mis au niveau précédent.
        const cs = info && info.class_specific;
        const pcs = prev && prev.class_specific;
        if (cs && cs.spell_slots_count) {
            const rank = parseInt(cs.slot_level, 10) || 1;
            const count = parseInt(cs.spell_slots_count, 10) || 0;
            const have = (N.fiche.spellSlotsData[rank - 1] || {}).total || 0;
            const to = Math.max(count, have);
            const oldRank = (pcs && pcs.slot_level) ? parseInt(pcs.slot_level, 10) : 0;
            const oldCount = (pcs && pcs.spell_slots_count) ? parseInt(pcs.spell_slots_count, 10) : 0;
            const oldHave = oldRank ? ((N.fiche.spellSlotsData[oldRank - 1] || {}).total || 0) : 0;
            const clear = (oldRank && oldRank !== rank && oldCount && oldHave === oldCount) ? oldRank : 0;
            if (to > have || clear) plan.pact = { rank, count, from: have, to, clear, cleared: oldHave };
        }

        // Colonnes de la table (rages, ki, attaque sournoise…) : rappel
        // seulement, la fiche n'a pas de champ dédié pour les accueillir.
        // Les colonnes de sorts sont traitées par la ligne « Sorts », qui
        // fait bien mieux que rappeler un nombre : elle laisse le choisir.
        const skipCols = new Set(['spell_slots_count', 'slot_level',
                                  'cantrips_known', 'spells_known']);
        ((cls && cls.level_columns) || []).forEach(col => {
            if (skipCols.has(col.key)) return;
            const v = lvupColVal(info, col);
            if (v == null) return;
            const p = lvupColVal(prev, col);
            if (String(p) === String(v)) return;
            plan.columns.push({ label: col.label || col.key, from: p, to: v });
        });

        // Sorts : le niveau dit combien on en apprend, la liste de la
        // classe dit lesquels sont possibles. Les deux sont chargés ici
        // pour que l'écran n'ait plus qu'à les afficher.
        plan.spells = await buildSpellPlan(plan, prev, info);

        // Aptitudes. L'amélioration de caractéristique est mise à part :
        // c'est un choix, pas une capacité à recopier sur la fiche.
        ((info && info.features) || []).forEach(f => {
            if (isAsiFeature(f)) {
                if (!plan.asi) plan.asi = { name: f.name, text: f.text };
                return;
            }
            plan.features.push({
                id: f.id, name: f.name, text: f.text, from: f.from,
                subclass: !!f.subclass, options: f.options || null
            });
        });

        // Sous-classe : le niveau où elle se choisit, ou le rattrapage.
        plan.subclass = buildSubclassStep(plan);
        // Aptitudes qui portent un choix (style de combat, pacte, métamagie…).
        plan.features.forEach(f => { f.choice = lvupFeatureChoice(plan, f); });

        return plan;
    }

    // ---------- Les choix portés par une aptitude ----------
    // « Style de combat », « Pacte », « Métamagie » : le SRD énonce un choix
    // puis aligne ses options. Mais tous les options[] ne sont pas des
    // choix — « Sorts » du barde ou « Le ki » du moine sont des
    // sous-sections, acquises en bloc. C'est le TEXTE du parent qui
    // tranche ; au moindre doute le bloc reste facultatif et ne verrouille
    // rien, parce qu'une heuristique qui bloque une montée de niveau est
    // pire que pas d'heuristique du tout.
    const LVUP_CHOICE_STRONG =
        /choisis(?:sez|)\s+(?:l[’']\s*)?(?:un|une|deux|trois|quatre|cinq)\b|l[’'](?:une|un)\s+des|au choix/i;
    const LVUP_CHOICE_WEAK = /choisi/i;
    const LVUP_NUM_FR = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5 };

    /** Le niveau auquel une aptitude apparaît pour la première fois. */
    function lvupFirstLevel(cls, f) {
        const src = ((cls && cls.features) || []).find(x => x.id === f.id || x.name === f.name);
        if (!src) return 0;
        const list = src.levels || (src.level ? [src.level] : []);
        return list.length ? Math.min.apply(null, list.map(Number)) : 0;
    }

    function lvupFeatureChoice(plan, f) {
        const opts = Array.isArray(f.options) ? f.options : [];
        if (opts.length < 2) return null;
        const txt = (Array.isArray(f.text) ? f.text : [f.text || '']).join(' ');
        const strong = LVUP_CHOICE_STRONG.test(txt);
        if (!strong && !LVUP_CHOICE_WEAK.test(txt)) return null;

        let count = 1;
        const m = txt.match(/choisis(?:sez|)\s+(?:l[’']\s*)?(un|une|deux|trois|quatre|cinq)\b/i);
        if (m) count = LVUP_NUM_FR[m[1].toLowerCase()] || 1;
        // « Vous en recevez une autre aux niveaux 10 et 17 » : aux niveaux
        // suivants, c'est UNE de plus, pas la fournée du début.
        const first = lvupFirstLevel(plan.cls, f);
        if (first && plan.classeNiveau.to > first && /(?:une|un)\s+autre|suppl[ée]mentaire/i.test(txt)) count = 1;
        count = Math.max(1, Math.min(count, opts.length));

        // Ce qui est déjà écrit sur la fiche ne se reprend pas.
        const taken = new Set(N.fiche.traits.map(t => window.SRD.fold(t.name || '')));
        return {
            name: f.name, count, required: strong,
            options: opts.map(o => ({
                id: o.id || window.SRD.fold(o.name || ''),
                name: o.name || '',
                text: (Array.isArray(o.text) ? o.text : [o.text || '']).join(' '),
                taken: taken.has(window.SRD.fold(f.name + ' : ' + (o.name || '')))
            })),
            chosen: new Set()
        };
    }

    // ---------- La sous-classe ----------
    // Le niveau où elle se choisit se LIT dans les données : c'est le plus
    // petit niveau porté par les aptitudes des sous-classes. Aucune table à
    // écrire, et une classe perso est traitée exactement comme une autre.
    function lvupSubclassLevel(cls) {
        const subs = (cls && cls.subclasses) || [];
        const minimum = (liste) => {
            let at = 0;
            liste.forEach(s => (s.features || []).forEach(f => {
                const lv = Number(f.level) || 0;
                if (lv && (!at || lv < at)) at = lv;
            }));
            return at;
        };
        // Les sous-classes officielles fixent le niveau : une création maison ne doit
        // pas le décaler. Une classe entièrement maison suit ses propres niveaux, et
        // le niveau 3 si aucun n'est saisi.
        return minimum(subs.filter(s => s.source !== 'perso')) || minimum(subs) || (subs.length ? 3 : 0);
    }

    function buildSubclassStep(plan) {
        const subs = (plan.cls && plan.cls.subclasses) || [];
        if (!subs.length) return null;
        const at = lvupSubclassLevel(plan.cls);
        if (!at) return null;
        const typed = plan.multi
            ? String((plan.entree && plan.entree.sousClasse) || '').trim()
            : (document.getElementById('char-subclass')?.value || '').trim();
        if (plan.classeNiveau.to === at) {
            return { at, list: subs, chosen: plan.sub || null, required: !plan.sub, late: false };
        }
        // Rattrapage : le niveau est passé et la fiche n'en porte aucune.
        // Proposé, jamais imposé — un multiclassé peut avoir ses raisons.
        if (plan.classeNiveau.to > at && !typed) {
            return { at, list: subs, chosen: null, required: false, late: true };
        }
        return null;
    }

    /** Les aptitudes qu'une sous-classe donne À CE NIVEAU. */
    function lvupSubFeatures(plan, sub) {
        // Une sous-classe qu'on vient de choisir (en retard, ou maison avec des niveaux
        // plus bas ou vides) donne aussi ses aptitudes passées : sinon elles ne
        // viendraient jamais. Chacune reste décochable à l'écran.
        const rattrape = !!sub && sub !== plan.sub;
        return ((sub && sub.features) || [])
            .filter(f => Number(f.level) === plan.classeNiveau.to
                || (rattrape && (Number(f.level) || 0) < plan.classeNiveau.to))
            .map(f => ({ id: f.id, name: f.name, text: f.text, from: sub.name,
                         subclass: true, options: f.options || null }));
    }

    /** Choisir une sous-classe à l'écran : ses aptitudes du niveau rejoignent
     *  le plan aussitôt, comme si elle avait toujours été sur la fiche. */
    function lvupChooseSubclass(plan, sub) {
        plan.subclass.chosen = sub;
        plan.subName = sub ? sub.name : ((plan.sub && plan.sub.name) || '');
        plan.features = plan.features.filter(f => !f.subclass)
            .concat(lvupSubFeatures(plan, sub));
        plan.features.forEach(f => { if (!f.choice) f.choice = lvupFeatureChoice(plan, f); });
    }

    // ---------- Sorts gagnés au niveau ----------
    // Le principe est celui de Baldur's Gate 3 : à la montée, on voit la
    // liste de sa classe, on coche ce qu'on apprend, et les sorts partent
    // directement dans le grimoire. Rien n'est deviné : le nombre vient de
    // la table de progression, la liste vient des sorts qui déclarent la
    // classe. Une classe perso munie d'une colonne « Sorts connus » se
    // comporte donc comme un barde, sans une ligne de code de plus.

    // Combien de sorts une classe à grimoire copie à chaque niveau. Le SRD
    // l'écrit dans le texte de l'aptitude, pas dans une table : il n'y a
    // rien à lire, seulement à savoir.
    const SPELLBOOK_GAIN = { wizard: 2 };

    const SP_SCHOOL_FR = {
        abjuration: 'abjuration', conjuration: 'invocation', divination: 'divination',
        enchantment: 'enchantement', evocation: 'évocation', illusion: 'illusion',
        necromancy: 'nécromancie', transmutation: 'transmutation'
    };
    const spRankLabel = (r) => (r === 0 ? 'Sorts mineurs' : 'Niveau ' + r);
    const spPlural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

    async function buildSpellPlan(plan, prev, info) {
        const cls = plan.cls;
        const rankBefore = lvupMaxRank(prev);
        const rankAfter = lvupMaxRank(info);
        const cantripsUp = Math.max(0, lvupInt(info && info.cantrips_known) - lvupInt(prev && prev.cantrips_known));
        const knownUp = Math.max(0, lvupInt(info && info.spells_known) - lvupInt(prev && prev.spells_known));
        const bookUp = (cls && SPELLBOOK_GAIN[cls.id]) || 0;
        if (!cantripsUp && !knownUp && !bookUp && !rankAfter && !plan.slots.length && !plan.pact) return null;

        // Comment cette classe apprend : liste fermée de sorts connus,
        // grimoire à recopier, ou préparation dans toute la liste.
        const kind = (info && info.spells_known != null) ? 'known'
                   : (bookUp ? 'book'
                   : (((cls && cls.spellcasting) || rankAfter) ? 'prepared' : null));
        if (!kind) return null;

        const have0 = N.fiche.spells.filter(s => (parseInt(s.level, 10) || 0) === 0).length;
        const haveN = N.fiche.spells.length - have0;
        const known = new Set(N.fiche.spells.map(s => window.SRD.fold(s.name || '')));

        // Les sorts déjà connus restent dans la liste, marqués : les
        // retirer donnerait l'illusion qu'ils n'existent pas.
        let catalog = [];
        try {
            catalog = (await window.SRD.spellsForClass(cls && cls.id, rankAfter))
                .map(s => Object.assign({}, s, { known: known.has(window.SRD.fold(s.name || '')) }));
        } catch (e) { catalog = []; }

        const byId = new Map(catalog.map(s => [s.id, s]));
        const ranks = [...new Set(catalog.map(s => parseInt(s.level, 10) || 0))].sort((a, b) => a - b);

        return {
            kind, cantripsUp,
            // Sorts (hors mineurs) que le niveau octroie.
            need: kind === 'book' ? bookUp : knownUp,
            rank: rankAfter,
            newRank: rankAfter > rankBefore ? rankAfter : 0,
            // Ce qui manque VRAIMENT sur la fiche, quand la table le dit.
            missing0: info && info.cantrips_known != null
                ? Math.max(0, lvupInt(info.cantrips_known) - have0) : 0,
            missingN: info && info.spells_known != null
                ? Math.max(0, lvupInt(info.spells_known) - haveN) : 0,
            // Les listes fermées autorisent un échange à chaque niveau.
            canSwap: kind === 'known' && N.fiche.spells.length > 0,
            catalog, byId, ranks,
            mine: N.fiche.spells.map((s, i) => ({ i, name: s.name || '', level: parseInt(s.level, 10) || 0 }))
                .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'fr')),
            chosen: new Set(), swap: -1
        };
    }


    // ---------- Registre de progression : le livre ----------
    // Le panneau reprend la métaphore que le site possède déjà, celle du
    // grimoire : une double page. À gauche, ce qui ne bouge pas — le
    // niveau, le fil des étapes, et le récapitulatif VIVANT de ce qu'on
    // gagne. À droite, l'étape courante et elle seule. Un seul défilement,
    // celui de la page de droite.
    //
    // Il n'y a plus de mode « récapitulatif » et de mode « choisir » : tout
    // est actionnable en permanence. Ce qui empêche de finir n'est plus un
    // bandeau rouge mais un ⚠ sur l'étape fautive et un bouton « Terminer »
    // grisé qui, cliqué, emmène droit à cette étape.

    const LVUP_STEP_NAMES = {
        classe: 'Classe',
        recap: 'Niveau et PV', subclass: 'Sous-classe', feats: 'Aptitudes',
        asi: 'Caractéristique ou don', spells: 'Sorts'
    };

    /** Les étapes réellement utiles à CETTE montée : une seule pour un
     *  guerrier niveau 5, quatre pour un magicien niveau 4. */

    Object.assign(N, {
        LVUP_ABILITIES, lvupAbName, lvupNum, lvupSigned, lvupInt, buildLevelUpPlan, lvupChooseSubclass,
        SP_SCHOOL_FR, spRankLabel, spPlural, LVUP_STEP_NAMES, escAb
    });
})();
