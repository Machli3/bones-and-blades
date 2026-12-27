// =====================================================
// multiclasse.js — plusieurs classes sur une seule fiche
//
// Chargé à la demande (charger.js) : la fiche ne le paie qu'au moment où le
// joueur ouvre la fenêtre des classes, ou monte de niveau.
//
// Le MODÈLE. Une fiche multiclassée garde la liste de ses classes dans la clé
// de personnage `dnd-classes` :
//     [{ id, nom, niveau, sousClasse, sousClasseId }, …]
// Le champ « Classe » de la fiche continue d'afficher « Guerrier 3 / Roublard 2 »
// et le champ « Niveau » la somme : l'export, l'impression, la carte de héros et
// l'accueil, qui lisent ces deux champs, n'ont rien à changer.
//
// MIGRATION SANS PERTE. Une fiche d'avant n'a pas `dnd-classes` : sa liste est
// alors DÉDUITE du texte du champ « Classe » et du niveau. Cette déduction n'est
// jamais écrite d'office — comme pour l'édition (edition.js), seul un geste du
// joueur enregistre. Tant qu'il ne touche à rien, la fiche reste exactement
// celle qu'il connaît, sur tous ses appareils.
//
// LES RÈGLES viennent du dépôt, jamais de la mémoire (règle 6). Tout est lu
// dans `data/srd/<édition>/fr/` :
//   · la table des emplacements d'incantateur multiclassé — structurée en 2024,
//     à plat dans le texte en 2014, reconstituée ici puis VÉRIFIÉE (20 lignes de
//     9 rangs, croissantes) ; au moindre doute on ne propose rien plutôt que de
//     proposer faux ;
//   · les prérequis — table dédiée en 2014, `primary_ability` de chaque classe
//     en 2024, avec le minimum (13) lu dans le texte de la règle ;
//   · l'arrondi de la moitié des niveaux de Paladin et de Rôdeur, qui change
//     d'une édition à l'autre : lu dans la phrase elle-même ;
//   · les maîtrises de multiclassage — table dédiée en 2014. La 2024 renvoie à
//     la description de chaque classe, que le SRD ne détaille pas : on affiche
//     alors les maîtrises de départ, en le disant.
//
// Ce module PROPOSE, il n'impose pas : les emplacements calculés ne remplacent
// ceux de la fiche que si le joueur clique dessus. Une saisie manuelle (objet,
// don, règle maison) n'est jamais écrasée en silence.
// =====================================================
(function () {
    'use strict';

    const CLE = 'dnd-classes';
    const MAX_CLASSES = 6;          // au-delà, ce n'est plus une fiche, c'est une farce

    const CARACS = {
        force: 'str', dexterite: 'dex', constitution: 'con',
        intelligence: 'int', sagesse: 'wis', charisme: 'cha'
    };
    const NOM_CARAC = {
        str: 'Force', dex: 'Dextérité', con: 'Constitution',
        int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme'
    };

    const $ = (id) => document.getElementById(id);

    const entier = (v, d) => { const n = parseInt(v, 10); return isNaN(n) ? (d || 0) : n; };
    /** Comparaison insensible aux accents, à la casse et aux espaces. */
    const plier = (s) => String(s == null ? '' : s).normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'").trim().toLowerCase();

    const champ = (id) => String(($(id) || {}).value || '');
    const poser = (id, valeur, evenements) => {
        const el = $(id);
        if (!el || String(el.value) === String(valeur)) return false;
        el.value = valeur;
        (evenements || ['input']).forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));
        return true;
    };
    const lire  = (cle) => (window.SheetStore && window.SheetStore.get) ? window.SheetStore.get(cle) : null;
    const ecrire = (cle, v) => { if (window.SheetStore && window.SheetStore.set) window.SheetStore.set(cle, v); };

    // =====================================================
    // 1. LE MODÈLE — la liste des classes du personnage
    // =====================================================

    function normaliser(x) {
        if (!x) return null;
        const nom = String(x.nom || x.name || '').trim();
        if (!nom) return null;
        return {
            id: String(x.id || '') || null,
            nom,
            niveau: Math.max(1, Math.min(20, entier(x.niveau != null ? x.niveau : x.level, 1))),
            sousClasse: String(x.sousClasse || x.subclass || '').trim(),
            sousClasseId: String(x.sousClasseId || '') || null
        };
    }

    /** « Guerrier 3 / Roublard 2 », « Magicien », « Barde 5 » → liste de classes.
     *  C'est la migration des fiches d'avant : rien n'est perdu, même un nom
     *  inconnu des règles (classe maison tapée à la main) devient une entrée. */
    function analyserTexte(texte, niveauTotal) {
        const brut = String(texte || '').trim();
        if (!brut) return [];
        const morceaux = brut.split(/\s*(?:\/|\||,|·|;)\s*/).map(s => s.trim()).filter(Boolean);
        const out = [];
        morceaux.forEach(m => {
            // Le niveau peut être collé au nom : « Guerrier 3 », « Guerrier niv. 3 ».
            const r = /^(.*?)[\s,]*(?:niv\.?|niveau)?\s*(\d{1,2})\s*$/i.exec(m);
            const nom = (r ? r[1] : m).trim().replace(/[\s,]+$/, '');
            if (!nom) return;
            out.push({ nom, niveau: r ? Math.max(1, Math.min(20, entier(r[2], 1))) : 0 });
        });
        if (!out.length) return [];
        // Une seule classe sans chiffre : elle porte tout le niveau du personnage.
        const sansChiffre = out.filter(c => !c.niveau);
        if (sansChiffre.length === 1 && out.length === 1) {
            out[0].niveau = Math.max(1, Math.min(20, entier(niveauTotal, 1)));
        } else {
            // Plusieurs classes dont certaines sans chiffre : on répartit ce qui
            // reste, à parts égales, plutôt que de perdre la classe.
            const connu = out.reduce((t, c) => t + c.niveau, 0);
            const reste = Math.max(0, entier(niveauTotal, 1) - connu);
            const part = sansChiffre.length ? Math.max(1, Math.floor(reste / sansChiffre.length)) : 0;
            sansChiffre.forEach(c => { c.niveau = Math.max(1, part); });
        }
        return out.slice(0, MAX_CLASSES).map(normaliser).filter(Boolean);
    }

    /** La liste des classes : celle qui est enregistrée, sinon celle qu'on déduit
     *  de la fiche. Cette déduction n'est jamais écrite toute seule. */
    function liste() {
        const brut = lire(CLE);
        if (Array.isArray(brut) && brut.length) {
            const l = brut.map(normaliser).filter(Boolean).slice(0, MAX_CLASSES);
            if (l.length) return l;
        }
        const l = analyserTexte(champ('char-class'), entier(champ('char-level'), 1));
        // La sous-classe de la fiche appartient à la première classe.
        const sub = champ('char-subclass').trim();
        if (l.length && sub && !l[0].sousClasse) l[0].sousClasse = sub;
        return l;
    }

    /** Vrai si la liste est déjà enregistrée (et pas seulement déduite). */
    const enregistree = () => Array.isArray(lire(CLE)) && (lire(CLE) || []).length > 0;

    const total = (l) => (l || liste()).reduce((t, c) => t + c.niveau, 0);

    /** « Guerrier 3 / Roublard 2 » — et simplement « Guerrier » quand il n'y a
     *  qu'une classe, pour ne rien changer aux fiches qui n'ont pas bougé. */
    function texte(l) {
        const c = l || liste();
        if (!c.length) return '';
        if (c.length === 1) return c[0].nom;
        return c.map(x => `${x.nom} ${x.niveau}`).join(' / ');
    }

    /** Enregistre la liste ET remet la fiche d'accord avec elle (champ Classe,
     *  champ Niveau, sous-classe de la classe principale). */
    function definir(l) {
        const propre = (l || []).map(normaliser).filter(Boolean).slice(0, MAX_CLASSES);
        if (!propre.length) return false;
        ecrire(CLE, propre);
        poser('char-class', texte(propre));
        poser('char-level', total(propre));
        poser('char-subclass', propre[0].sousClasse || '', ['input', 'change']);
        try {
            document.dispatchEvent(new CustomEvent('classes:change', { detail: { classes: propre } }));
        } catch (e) { /* un navigateur sans CustomEvent ne bloque pas l'écriture */ }
        return true;
    }

    // =====================================================
    // 2. LES RÈGLES — lues dans data/srd/, vérifiées, jamais devinées
    // =====================================================

    const cacheTables = new Map();      // édition → promesse

    const editionSRD = () => (window.SRD && window.SRD.getEdition) ? window.SRD.getEdition() : '2024';

    function parcourir(n, visite) {
        if (!n || typeof n !== 'object') return;
        visite(n);
        (n.children || []).forEach(c => parcourir(c, visite));
    }
    /** Tous les paragraphes de texte d'un nœud et de sa descendance. */
    function paragraphes(racine) {
        const out = [];
        parcourir(racine, n => (n.content || []).forEach(c => { if (typeof c === 'string') out.push(c); }));
        return out;
    }

    // ---------- 2a. Table des emplacements d'incantateur multiclassé ----------

    /** Une grille brute (20 lignes de 10 cellules) → [null, {1:2}, {1:3}, …].
     *  Refuse tout ce qui ne ressemble pas à la table officielle : mieux vaut ne
     *  rien proposer que proposer des emplacements faux. */
    function grilleValide(lignes) {
        if (!Array.isArray(lignes) || lignes.length !== 20) return null;
        const out = [null];
        let precedent = 0;
        for (let i = 0; i < 20; i++) {
            const ligne = (lignes[i] || []).map(x => String(x == null ? '' : x).trim());
            if (ligne.length !== 10) return null;
            if (entier(ligne[0], -1) !== i + 1) return null;          // colonne « Niveau »
            const rangs = {};
            let somme = 0;
            for (let r = 1; r <= 9; r++) {
                const cellule = ligne[r];
                if (/^[—–-]+$/.test(cellule) || cellule === '') continue;
                const n = entier(cellule, -1);
                if (n < 0 || n > 9) return null;
                if (n) { rangs[r] = n; somme += n; }
            }
            if (somme < precedent) return null;                       // le total ne redescend jamais
            precedent = somme;
            out.push(rangs);
        }
        // Le premier niveau donne des emplacements, le vingtième plus que le premier.
        if (!out[1] || !out[1][1] || !out[20] || !out[20][9]) return null;
        return out;
    }

    /** Le texte à plat du PDF 2014 : « Niveau 1er 2e … 1 2 ———————— 2 3 … ».
     *  Les tirets peuvent être collés les uns aux autres : on les redéploie. */
    function grilleDepuisTexte(brut) {
        const sansEntete = String(brut || '').replace(/Niveau(?:\s+\d+\s*(?:er|e|re)\b)+/gi, ' ');
        const cellules = [];
        sansEntete.trim().split(/\s+/).forEach(jeton => {
            if (/^[—–-]+$/.test(jeton)) { for (let i = 0; i < jeton.length; i++) cellules.push('—'); }
            else if (jeton) cellules.push(jeton);
        });
        if (cellules.length !== 200) return null;
        const lignes = [];
        for (let i = 0; i < 20; i++) lignes.push(cellules.slice(i * 10, i * 10 + 10));
        return grilleValide(lignes);
    }

    function tableEmplacements(racine) {
        // 1) Une vraie table structurée (2024) : en-têtes « Niveau », 1 à 9.
        let lignes = null;
        parcourir(racine, n => (n.content || []).forEach(c => {
            if (lignes || !c || typeof c !== 'object' || !c.table) return;
            const h = (c.table.headers || []).map(x => String(x).trim());
            if (h.length !== 10 || !/niveau/i.test(h[0])) return;
            if (h.slice(1).join(',') !== '1,2,3,4,5,6,7,8,9') return;
            lignes = c.table.rows;
        }));
        if (lignes) { const g = grilleValide(lignes); if (g) return g; }

        // 2) Le texte à plat (2014), sous le titre qui l'annonce.
        let brut = '';
        parcourir(racine, n => {
            if (brut || !/emplacements?\s+par\s+niveau\s+de\s+sort/i.test(n.name || '')) return;
            brut = (n.content || []).filter(c => typeof c === 'string').join(' ');
        });
        return brut ? grilleDepuisTexte(brut) : null;
    }

    // ---------- 2b. Arrondi de la moitié des niveaux ----------

    /** 2014 « arrondir à l'inférieur », 2024 « arrondir au supérieur ». La phrase
     *  elle-même tranche : aucune des deux valeurs n'est écrite ici en dur. */
    function arrondiDemi(racine) {
        const t = paragraphes(racine).join(' ');
        if (/moiti[ée][^.]{0,80}arrondir\s+au\s+sup[ée]rieur/i.test(t)) return 'sup';
        if (/moiti[ée][^.]{0,80}arrondir\s+[àa]\s+l[’']inf[ée]rieur/i.test(t)) return 'inf';
        if (/arrondir\s+au\s+sup[ée]rieur/i.test(t)) return 'sup';
        if (/arrondir\s+[àa]\s+l[’']inf[ée]rieur/i.test(t)) return 'inf';
        return null;
    }

    // ---------- 2c. Prérequis ----------

    /** « Force 13 ou Dextérité 13 », « Dextérité et Sagesse » → { mode, caracs, valeur } */
    function analyserPrerequis(txt, minimumParDefaut) {
        const s = String(txt || '');
        const caracs = [];
        let valeur = 0;
        const rx = /(Force|Dext[ée]rit[ée]|Constitution|Intelligence|Sagesse|Charisme)\s*(\d{1,2})?/gi;
        let m;
        while ((m = rx.exec(s))) {
            const k = CARACS[plier(m[1])];
            if (k && caracs.indexOf(k) === -1) caracs.push(k);
            if (m[2]) valeur = Math.max(valeur, entier(m[2], 0));
        }
        if (!caracs.length) return null;
        const mode = /\bou\b/i.test(s) ? 'ou' : 'et';
        return { mode, caracs, valeur: valeur || entier(minimumParDefaut, 0) };
    }

    /** La valeur minimale exigée, lue dans le texte de la règle (13). */
    function minimumPrerequis(racine) {
        let valeur = 0;
        parcourir(racine, n => {
            if (valeur || !/pr[ée]requis/i.test(n.name || '')) return;
            const t = (n.content || []).filter(c => typeof c === 'string').join(' ');
            const m = /valeur\s+(?:minimale\s+)?de\s+(\d{1,2})\b/i.exec(t) || /\b(\d{1,2})\b/.exec(t);
            if (m) valeur = entier(m[1], 0);
        });
        return valeur;
    }

    /** La table « Prérequis de multiclassage » (2014) : deux lignes à plat,
     *  les noms de classes d'un côté, les valeurs de l'autre, dans le même ordre. */
    function prerequisDepuisTable(racine) {
        let noeud = null;
        parcourir(racine, n => {
            if (!noeud && /pr[ée]requis\s+de\s+multiclassage/i.test(n.name || '')) noeud = n;
        });
        if (!noeud) return null;
        const lignes = (noeud.content || []).filter(c => typeof c === 'string');
        if (lignes.length < 2) return null;
        const noms = lignes.slice(0, -1).join(' ').replace(/^\s*Classe\s+/i, '').trim().split(/\s+/);
        const valeurs = lignes[lignes.length - 1].replace(/^\s*Valeur[^A-ZÀ-Ý]*/i, '');
        const rx = /(Force|Dext[ée]rit[ée]|Constitution|Intelligence|Sagesse|Charisme)\s+(\d{1,2})(?:\s+(ou|et)\s+(Force|Dext[ée]rit[ée]|Constitution|Intelligence|Sagesse|Charisme)\s+(\d{1,2}))?/gi;
        const trouves = [];
        let m;
        while ((m = rx.exec(valeurs))) trouves.push(m[0]);
        if (!noms.length || noms.length !== trouves.length) return null;   // désaccord : on n'invente pas
        const map = new Map();
        noms.forEach((nom, i) => {
            const p = analyserPrerequis(trouves[i], 0);
            if (p) map.set(plier(nom), p);
        });
        return map.size === noms.length ? map : null;
    }

    // ---------- 2d. Maîtrises de multiclassage ----------

    // ---------- 2e. Assemblage ----------

    async function construire() {
        const ed = editionSRD();
        const t = {
            edition: ed, racine: null,
            emplacements: null, arrondi: null,
            prerequis: null, prerequisSource: null, minimum: 0,
            avertissements: []
        };
        if (!window.SRD || !window.SRD.entry) {
            t.avertissements.push('La base de règles n’est pas chargée : rien ne peut être calculé.');
            return t;
        }
        let racine = null;
        try { racine = await window.SRD.entry('rules', 'multiclassage'); }
        catch (e) { racine = null; }
        if (!racine) {
            t.avertissements.push('La section « Multiclassage » est introuvable dans les règles '
                + (ed === '2024' ? '2024' : '2014') + ' : les emplacements ne sont pas calculés.');
            return t;
        }
        t.racine = racine;

        t.emplacements = tableEmplacements(racine);
        if (!t.emplacements) {
            t.avertissements.push('La table « Incantateur multiclassé » n’a pas pu être relue '
                + 'telle quelle : les emplacements ne sont pas proposés. Saisis-les à la main.');
        }

        t.arrondi = arrondiDemi(racine);
        if (!t.arrondi) {
            t.avertissements.push('La règle d’arrondi des demi-lanceurs n’a pas été retrouvée : '
                + 'les niveaux de Paladin et de Rôdeur ne sont pas comptés.');
        }

        t.minimum = minimumPrerequis(racine);
        const parTable = prerequisDepuisTable(racine);
        if (parTable) { t.prerequis = parTable; t.prerequisSource = 'table'; }
        else {
            // 2024 : la caractéristique principale de chaque classe fait foi.
            const map = new Map();
            try {
                (await window.SRD.category('classes')).forEach(c => {
                    if (!c || !c.primary_ability) return;
                    const p = analyserPrerequis(c.primary_ability, t.minimum);
                    if (p) map.set(plier(c.name), p);
                });
            } catch (e) { /* liste indisponible : on le dira plus bas */ }
            if (map.size) { t.prerequis = map; t.prerequisSource = 'classe'; }
            else t.avertissements.push('Les prérequis de multiclassage ne sont pas lisibles dans '
                + 'cette édition : vérifie-les toi-même.');
        }

        return t;
    }

    function tables() {
        const ed = editionSRD();
        if (!cacheTables.has(ed)) {
            const p = construire().catch(e => { cacheTables.delete(ed); throw e; });
            cacheTables.set(ed, p);
        }
        return cacheTables.get(ed);
    }

    // =====================================================
    // 3. LES CALCULS
    // =====================================================

    /** Retrouve la fiche de règle d'une classe d'après son nom saisi.
     *  Renvoie une Map(plier(nom) → entrée SRD ou perso). */
    async function catalogue() {
        try { return await window.SRD.category('classes'); }
        catch (e) { return []; }
    }
    function trouverClasse(cat, entree) {
        if (!entree) return null;
        if (entree.id) { const parId = cat.find(c => c.id === entree.id); if (parId) return parId; }
        const q = plier(entree.nom);
        if (!q) return null;
        let meilleur = null, longueur = 0;
        cat.forEach(c => {
            const f = plier(c.name);
            if (f && (q === f || q.indexOf(f) !== -1) && f.length > longueur) { meilleur = c; longueur = f.length; }
        });
        return meilleur;
    }

    /** Ce qu'on sait d'une classe : sa fiche (contenu perso), sinon son dé de vie et sa magie, connus par son nom. */
    function faits(cat, entree) {
        const cls = trouverClasse(cat, entree), ecrite = cls ? null : window.ClassesConnues.ecrire(entree && entree.nom);
        return cls || (ecrite && ecrite.id ? ecrite : null);
    }

    /** Le niveau d'incantateur à porter dans la table multiclassée.
     *  Les classes comptées sont celles que les données déclarent : `full` en
     *  entier, `half` pour moitié. La magie de pacte a sa propre réserve et
     *  n'entre pas ici — c'est ce que dit la règle. */
    function niveauIncantateur(entrees, cat, t) {
        let entierNiv = 0, demi = 0, tiers = 0;
        const notes = [];
        entrees.forEach(e => {
            const cls = faits(cat, e);
            const type = (cls && cls.spellcasting && cls.spellcasting.type) || null;
            if (type === 'full') entierNiv += e.niveau;
            else if (type === 'half') demi += e.niveau;
            else if (type === 'third') { tiers += e.niveau; notes.push(e.nom); }
        });
        if (!t.arrondi) return { niveau: entierNiv, notes, demiIgnore: demi > 0 || tiers > 0 };
        const arr = t.arrondi === 'sup' ? Math.ceil : Math.floor;
        return { niveau: entierNiv + arr(demi / 2) + arr(tiers / 3), notes, demiIgnore: false };
    }

    /** La magie de pacte : elle vient de la table de SA classe, pas de la table
     *  multiclassée. Le niveau qui compte est celui de cette classe seule. */
    function magieDePacte(entrees, cat) {
        let meilleur = null;
        entrees.forEach(e => {
            const cls = faits(cat, e);
            if (!cls || !cls.spellcasting || cls.spellcasting.type !== 'pact') return;
            const inf = window.SRD.levelInfo(cls, e.niveau, null);
            const cs = inf && inf.class_specific;
            if (!cs || !entier(cs.spell_slots_count, 0)) return;
            const p = { classe: cls.name, rang: entier(cs.slot_level, 1), nombre: entier(cs.spell_slots_count, 0) };
            if (!meilleur || p.rang > meilleur.rang) meilleur = p;
        });
        return meilleur;
    }

    /** Les dés de vie, regroupés par taille : « 3d10 + 2d8 ». */
    function desDeVie(entrees, cat) {
        const parDe = new Map();
        const inconnues = [];
        entrees.forEach(e => {
            const cls = faits(cat, e);
            const de = cls && entier(cls.hit_die, 0);
            if (!de) { inconnues.push(e.nom); return; }
            parDe.set(de, (parDe.get(de) || 0) + e.niveau);
        });
        const groupes = [...parDe.entries()].sort((a, b) => b[0] - a[0])
            .map(([de, n]) => ({ de, nombre: n }));
        return { groupes, texte: groupes.map(g => `${g.nombre}d${g.de}`).join(' + '), inconnues };
    }

    /** Ce que les règles proposent comme emplacements pour cette liste de classes. */
    async function proposition(entrees) {
        const l = (entrees && entrees.length) ? entrees : liste();
        const t = await tables();
        const cat = await catalogue();
        const inc = niveauIncantateur(l, cat, t);
        const pacte = magieDePacte(l, cat);
        const avert = t.avertissements.slice();
        if (inc.demiIgnore) avert.push('Les demi-lanceurs ne sont pas comptés faute de règle d’arrondi lisible.');
        if (inc.notes.length) avert.push(`Les tiers-lanceurs (${inc.notes.join(', ')}) ne figurent pas dans la `
            + 'table officielle : ils sont comptés au tiers, à vérifier avec ton MJ.');
        const parRang = (t.emplacements && inc.niveau >= 1 && inc.niveau <= 20)
            ? Object.assign({}, t.emplacements[inc.niveau]) : null;
        return {
            edition: t.edition,
            niveauIncantateur: inc.niveau,
            parRang, pacte,
            arrondi: t.arrondi,
            desDeVie: desDeVie(l, cat),
            avertissements: avert
        };
    }

    /** Les prérequis manquants, d'après les caractéristiques de la fiche.
     *  La règle exige la valeur dans CHAQUE classe que l'on cumule. */
    async function prerequisManquants(entrees) {
        const l = (entrees && entrees.length) ? entrees : liste();
        if (l.length < 2) return [];                 // une seule classe : rien à remplir
        const t = await tables();
        if (!t.prerequis) return [];
        const score = (k) => entier(champ('stat-' + k), 10) || 10;
        const out = [];
        l.forEach(e => {
            const p = t.prerequis.get(plier(e.nom))
                || [...t.prerequis.entries()].filter(([n]) => plier(e.nom).indexOf(n) !== -1)
                    .sort((a, b) => b[0].length - a[0].length).map(([, v]) => v)[0];
            if (!p) return;                          // classe maison : aucun prérequis connu
            const ok = p.mode === 'ou'
                ? p.caracs.some(k => score(k) >= p.valeur)
                : p.caracs.every(k => score(k) >= p.valeur);
            if (ok) return;
            const detail = p.caracs.map(k => `${NOM_CARAC[k]} ${p.valeur} (tu as ${score(k)})`)
                .join(p.mode === 'ou' ? ' ou ' : ' et ');
            out.push(`${e.nom} demande ${detail}.`);
        });
        return out;
    }

    window.Multiclasse = { liste, definir, enregistree, proposition, prerequisManquants, desDeVie, trouverClasse };
})();
