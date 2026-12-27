// =====================================================
// homebrew.js — Éditeur de contenu personnel.
//
// Le site ne livre ni classes, ni races, ni historiques, ni dons, ni sorts :
// chacun apporte ici ce qu'il possède, à la main ou en important un fichier. Ce contenu vit dans le navigateur et le compte du
// joueur — jamais dans data/.
//
// Tout ce qui est créable ici prend EXACTEMENT la forme des données du SRD.
// L'intégration est faite une fois pour toutes dans srd-data.js : la page
// Règles, la loupe, l'autocomplétion et l'assistant de création traitent une
// entrée perso comme une entrée de plus.
//
// Écran #homebrew-screen, ouvert depuis la page Règles (« Mon contenu ») : à gauche les
// rubriques, à droite la liste d'une rubrique OU son formulaire, jamais les deux.
// Il reprend l'habillage des règles (style-regles.css).
// =====================================================
(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const esc = (s) => window.SRD.esc(s);
    const HB = () => window.SRD.homebrew;

    let built = false;
    let currentType = 'classes';
    let editing = null;          // { type, entry, isNew }
    let lastScreen = 'rules-screen';
    let retour = false;          // venu du « + » d'une rubrique des règles

    const ABILITIES = [['str', 'Force'], ['dex', 'Dextérité'], ['con', 'Constitution'],
                       ['int', 'Intelligence'], ['wis', 'Sagesse'], ['cha', 'Charisme']];
    const SKILLS = ['Acrobaties', 'Arcanes', 'Athlétisme', 'Discrétion', 'Dressage', 'Escamotage',
                    'Histoire', 'Intimidation', 'Intuition', 'Investigation', 'Médecine', 'Nature',
                    'Perception', 'Persuasion', 'Religion', 'Représentation', 'Survie', 'Tromperie'];
    const SCHOOLS = ['Abjuration', 'Divination', 'Enchantement', 'Évocation', 'Illusion',
                     'Invocation', 'Nécromancie', 'Transmutation'];
    const CASTER_TYPES = [
        ['none', 'Aucun'], ['full', 'Complet (magicien, clerc…)'],
        ['half', 'Demi-lanceur (paladin, rôdeur)'], ['third', 'Tiers-lanceur'],
        ['pact', 'Magie de pacte (occultiste)']
    ];
    // Emplacements de sorts d'un lanceur complet : une ligne par niveau, un chiffre
    // par rang de sort. Les autres types de lanceurs s'en déduisent.
    const EMPLACEMENTS = ['2', '3', '42', '43', '432', '433', '4331', '4332', '43331', '43332',
        '433321', '433321', '4333211', '4333211', '43332111', '43332111', '433321111', '433331111', '433332111', '433332211'];
    function tableEmplacements(caster) {
        if (!['full', 'half', 'pact'].includes(caster)) return null;
        const demi = (lv) => Math.floor((lv + 1) / 2);
        return Array.from({ length: 20 }, (_, i) => {
            const lv = i + 1;
            if (caster === 'pact') {
                return { level: lv, class_specific: {
                    spell_slots_count: lv < 2 ? 1 : lv < 11 ? 2 : lv < 17 ? 3 : 4, slot_level: Math.min(5, demi(lv)) } };
            }
            // Un demi-lanceur n'a pas de sorts au niveau 1 en 2014 ; il en a en 2024.
            const sans = caster === 'half' && lv === 1 && window.SRD.getEdition() === '2014';
            const ligne = sans ? '' : EMPLACEMENTS[(caster === 'half' ? demi(lv) : lv) - 1];
            return { level: lv, spell_slots: Object.fromEntries([...ligne].map((n, r) => [r + 1, Number(n)])) };
        });
    }

    // =====================================================
    // Schémas de formulaire — un par type, dans l'ordre d'affichage.
    // t : text · num · check · select · tags · paras · line · named · abil
    // =====================================================
    const BOTTES = [['coup_double', 'Coup double'], ['ecorchure', 'Écorchure'], ['enchainement', 'Enchaînement'], ['ouverture', 'Ouverture'],
        ['poussee', 'Poussée'], ['ralentissement', 'Ralentissement'], ['renversement', 'Renversement'], ['sape', 'Sape']];
    const SCHEMAS = {
        masteries: [
            { k: 'quand', t: 'select', label: 'Quand sert-elle ?', def: 'touche',
              opts: [['touche', 'Quand le coup touche'], ['rate', 'Quand le coup rate'], ['toujours', 'À chaque attaque']] },
            { k: 'weapons', t: 'tags', label: 'Les armes qui l’ont', ph: 'Épée longue, Katana' },
            { k: 'desc', t: 'paras', label: 'Ce qu’elle fait', rows: 5, ph: 'La cible fait une sauvegarde de Force. Si elle la rate, elle lâche ce qu’elle tient.' },
            { k: 'dessin', t: 'dessin', label: 'Son dessin' }
        ],
        spells: [
            { k: 'autre_nom', t: 'text', label: 'Autre nom', ph: 'S’il en a deux : on le trouve avec l’un ou l’autre' },
            { k: 'level', t: 'select', label: 'Niveau', num: true, opts: [[0, 'Sort mineur (0)'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [7, '7'], [8, '8'], [9, '9']], def: 1 },
            { k: 'school', t: 'select', label: 'École', opts: SCHOOLS.map(s => [s, s]), free: true },
            { k: 'casting_time', t: 'text', label: 'Temps d’incantation', ph: '1 action' },
            { k: 'range', t: 'text', label: 'Portée', ph: '18 mètres' },
            { k: 'components', t: 'compo', label: 'Composantes', ph: 'une pincée de soufre' },
            { k: 'duration', t: 'text', label: 'Durée', ph: 'Instantanée' },
            { k: 'ritual', t: 'check', label: 'Rituel' },
            { k: 'concentration', t: 'check', label: 'Concentration' },
            { k: 'classes', t: 'tags', label: 'Classes', ph: 'Magicien, Ensorceleur' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 },
            { k: 'paliers', t: 'paliers', label: 'À plus haut niveau' }
        ],
        monsters: [
            { k: 'size', t: 'text', label: 'Taille', ph: 'Créature de taille M' },
            { k: 'type', t: 'text', label: 'Type', ph: 'humanoïde (gobelinoïde)' },
            { k: 'alignment', t: 'text', label: 'Alignement' },
            { k: 'ac', t: 'text', label: 'Classe d’armure', ph: '15' },
            { k: 'ac_desc', t: 'text', label: 'Détail de la CA', ph: 'armure de cuir, bouclier' },
            { k: 'hp', t: 'text', label: 'Points de vie', ph: '7' },
            { k: 'hp_roll', t: 'text', label: 'Dés de vie', ph: '2d6' },
            { k: 'speed', t: 'text', label: 'Vitesse', ph: '9 m' },
            { k: 'initiative', t: 'text', label: 'Initiative (5.5e)', ph: '+2 (12)' },
            { k: 'abilities', t: 'abil', label: 'Caractéristiques' },
            { k: 'saves', t: 'text', label: 'Jets de sauvegarde' },
            { k: 'skills', t: 'text', label: 'Compétences', ph: 'Discrétion +6' },
            { k: 'vulnerabilities', t: 'text', label: 'Vulnérabilités' },
            { k: 'resistances', t: 'text', label: 'Résistances' },
            { k: 'immunities', t: 'text', label: 'Immunités' },
            { k: 'condition_immunities', t: 'text', label: 'Immunités (états)' },
            { k: 'gear', t: 'text', label: 'Équipement (5.5e)' },
            { k: 'senses', t: 'text', label: 'Sens', ph: 'vision dans le noir 18 m, Perception passive 9' },
            { k: 'languages', t: 'text', label: 'Langues' },
            { k: 'cr_display', t: 'text', label: 'Facteur de puissance', ph: '1/4' },
            { k: 'xp', t: 'num', label: 'Points d’expérience' },
            { k: 'traits', t: 'named', label: 'Traits' },
            { k: 'actions', t: 'named', label: 'Actions' },
            { k: 'bonus_actions', t: 'named', label: 'Actions bonus' },
            { k: 'reactions', t: 'named', label: 'Réactions' },
            { k: 'legendary_intro', t: 'line', label: 'Actions légendaires : la règle' },
            { k: 'legendary_actions', t: 'named', label: 'Actions légendaires' },
            { k: 'desc', t: 'paras', label: 'Description' }
        ],
        'magic-items': [
            { k: 'type', t: 'text', label: 'Type', ph: 'Arme (épée longue)' },
            { k: 'rarity', t: 'text', label: 'Rareté', ph: 'rare' },
            { k: 'attunement', t: 'check', label: 'Harmonisation requise' },
            { k: 'attunement_note', t: 'text', label: 'Précision sur l’harmonisation', ph: '(par un magicien)' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        equipment: [
            { k: 'category', t: 'select', label: 'Genre', def: 'adventuring-gear',
              opts: [['adventuring-gear', 'Objet'], ['weapon', 'Arme'], ['armor', 'Armure ou bouclier'],
                     ['tools', 'Outil'], ['mounts-and-vehicles', 'Monture ou véhicule']] },
            // `si` : le champ ne s'affiche que pour ce genre.
            { k: 'armor_category', si: 'armor', t: 'select', label: 'Type d’armure', def: 'Light',
              opts: [['Light', 'Légère (CA + Dex)'], ['Medium', 'Intermédiaire (CA + Dex, max 2)'],
                     ['Heavy', 'Lourde (CA fixe)'], ['Shield', 'Bouclier (bonus de CA)']] },
            { k: 'ac_base', si: 'armor', t: 'num', label: 'CA de base (ou bonus du bouclier)', ph: '14' },
            { k: 'str_minimum', si: 'armor', t: 'num', label: 'Force minimale', ph: 'aucune' },
            { k: 'stealth_disadvantage', si: 'armor', t: 'check', label: 'Désavantage en Discrétion' },
            { k: 'weapon_category', si: 'weapon', t: 'select', label: 'Maîtrise', def: 'Simple',
              opts: [['Simple', 'Arme courante'], ['Martial', 'Arme de guerre']] },
            { k: 'weapon_range', si: 'weapon', t: 'select', label: 'Usage', def: 'Melee',
              opts: [['Melee', 'Corps à corps'], ['Ranged', 'À distance']] },
            { k: 'cost', t: 'text', label: 'Prix', ph: '15 po' },
            { k: 'weight_kg', t: 'num', label: 'Poids (kg)', step: '0.1' },
            { k: 'damage_dice', si: 'weapon', t: 'text', label: 'Dégâts', ph: '1d8' },
            { k: 'damage_type', si: 'weapon', t: 'text', label: 'Type de dégâts', ph: 'tranchants' },
            { k: 'versatile_damage', si: 'weapon', t: 'text', label: 'Polyvalente', ph: '1d10' },
            { k: 'properties', si: 'weapon', t: 'tags', label: 'Propriétés', ph: 'légère, finesse, lancer' },
            { k: 'range_normal', si: 'weapon', t: 'num', label: 'Portée normale (m)', step: '0.5', ph: '6' },
            { k: 'range_long', si: 'weapon', t: 'num', label: 'Portée longue (m)', step: '0.5', ph: '18' },
            // Les huit du jeu, puis les tiennes.
            { k: 'mastery', si: 'weapon', t: 'select', label: 'Botte (5.5e)', def: '',
              get opts() { return [['', '—'], ...BOTTES, ...HB().list('masteries').map(b => [b.id, b.name])]; } },
            { k: 'desc', t: 'paras', label: 'Description' }
        ],
        conditions: [
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        backgrounds: [
            { k: 'skills', t: 'tags', label: 'Compétences', ph: 'Histoire, Intuition' },
            { k: 'tools', t: 'text', label: 'Outils' },
            { k: 'languages', t: 'text', label: 'Langues' },
            { k: 'ability_scores', t: 'scores', label: 'Caractéristiques à augmenter (5.5e)' },
            { k: 'feat', t: 'text', label: 'Don accordé (5.5e)' },
            { k: 'equipment_items', t: 'lines', label: 'Équipement de départ : une ligne par choix (A, B, C)', ph: 'Bâton, livre, tenue de voyage et 10 po' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 }
        ],
        feats: [
            { k: 'categorie', t: 'select', label: 'Sorte de don', opts: [['', 'Pas précisée'], ...window.Dons.CATEGORIES], def: '' },
            { k: 'prerequisite', t: 'text', label: 'Prérequis' },
            { k: 'desc', t: 'paras', label: 'Description', rows: 6 },
            { k: 'choix', t: 'choix', label: 'Ce qu’il faut choisir en le prenant' }
        ],
        races: [
            { k: 'ability_bonuses', t: 'abil', label: 'Bonus de caractéristiques', bonus: true },
            { k: 'speed', t: 'text', label: 'Vitesse', ph: '9 m' },
            { k: 'size', t: 'text', label: 'Taille', ph: 'Moyenne' },
            { k: 'languages', t: 'text', label: 'Langues', ph: 'commun et une langue au choix' },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'traits', t: 'named', label: 'Traits' }
        ],
        subraces: [
            { k: 'parent', t: 'parent', label: 'Race parente', of: 'races' },
            { k: 'ability_bonuses', t: 'abil', label: 'Bonus de caractéristiques', bonus: true },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'traits', t: 'named', label: 'Traits' }
        ],
        classes: [
            { k: 'hit_die', t: 'select', label: 'Dé de vie', num: true, opts: [[6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']], def: 8 },
            { k: 'saves', t: 'saves', label: 'Jets de sauvegarde' },
            { k: 'armor', t: 'text', label: 'Maîtrise des armures', ph: 'armures légères, boucliers' },
            { k: 'weapons', t: 'text', label: 'Maîtrise des armes', ph: 'armes courantes' },
            { k: 'tools', t: 'text', label: 'Maîtrise des outils', ph: 'aucun' },
            { k: 'skill_choose', t: 'num', label: 'Compétences au choix', ph: '2', min: 0, max: 6 },
            { k: 'skill_from', t: 'skills', label: 'Parmi' },
            { k: 'equipment_items', t: 'lines', label: 'Équipement de départ : une ligne par choix (A, B, C)', ph: 'Cotte de mailles, épée longue, bouclier et 10 po' },
            { k: 'caster', t: 'select', label: 'Lanceur de sorts', opts: CASTER_TYPES, def: 'none' },
            { k: 'cast_ability', t: 'select', label: 'Caractéristique d’incantation',
              opts: [['', '—']].concat(ABILITIES.map(a => [a[1], a[1]])) },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'features', t: 'named', label: 'Aptitudes de classe', level: true },
            { k: 'levels', t: 'levels', label: 'Table de progression' }
        ],
        subclasses: [
            { k: 'parent', t: 'parent', label: 'Classe parente', of: 'classes' },
            { k: 'desc', t: 'paras', label: 'Description' },
            { k: 'features', t: 'named', label: 'Aptitudes', level: true }
        ]
    };

    // =====================================================
    // Écran
    // =====================================================
    function build() {
        if (built) return;
        built = true;
        const scr = document.createElement('div');
        scr.id = 'homebrew-screen';
        scr.className = 'screen-view hidden';
        scr.innerHTML = `<div class="bb rg" id="hb">
            <header class="rg-haut">
                <button id="hb-back" class="bb-lien" type="button">← Retour</button>
                <div class="rg-outils">
                    <button id="hb-export" class="bb-lien" type="button" title="Choisir des créations et en faire un fichier à partager">Exporter un pack</button>
                    <button id="hb-import" class="bb-btn" type="button" title="Ouvrir le fichier d’un ami">Importer un pack</button>
                </div>
            </header>
            <h1 class="rg-titre">Mon contenu</h1>
            <div class="rg-rayons">
                <nav id="hb-types" aria-label="Rubriques"></nav>
                <section>
                    <div id="hb-liste">
                        <div class="rg-tete"><h2 class="rg-titre" id="hb-rubrique"></h2>
                            <div class="rg-actions">
                                <button id="hb-new" class="bb-btn bb-btn-plein" type="button"></button>
                                <button id="hb-new-sous" class="bb-btn" type="button"></button>
                                <button id="hb-coller" class="bb-lien" type="button">Coller un texte</button>
                                <button id="hb-dup" class="bb-lien" type="button">Partir d’un modèle</button>
                            </div>
                        </div>
                        <div id="hb-outils">
                            <input type="search" class="hb-in" id="hb-mot" placeholder="Chercher dans tout ce que tu as écrit" aria-label="Chercher dans mon contenu" autocomplete="off">
                            <select class="hb-in" id="hb-tri" aria-label="Ranger"></select>
                        </div>
                        <div id="hb-filtres" hidden></div>
                        <div id="hb-portes" class="rg-actions" hidden></div>
                        <div id="hb-entries" aria-live="polite"></div>
                    </div>
                    <article id="hb-editor" class="hb-editor" hidden></article>
                </section>
            </div>
            <footer class="rg-pied">Ce contenu reste dans ton navigateur et ton compte. Il n’est ni publié ni distribué par le site :
                n’y recopie que ce que tu as le droit d’utiliser à ta table.<span id="hb-compte" role="status"></span></footer>
        </div>`;
        document.body.appendChild(scr);

        $('hb-types').addEventListener('click', (e) => {
            const b = e.target.closest('[data-type]'); if (!b || window.Adresses.ailleurs(e)) return;
            e.preventDefault();
            retour = false;
            aller({ type: b.dataset.type, vue: 'liste' });
        });
        // D'un formulaire, « Retour » rend l'écran d'avant, comme la flèche du navigateur ; d'une liste, il quitte « Mon contenu ».
        $('hb-back').addEventListener('click', () => { if (apres) finir(null); else if (!$('hb-editor').hidden) history.back(); else sortir(); });
        $('hb-new').addEventListener('click', () => aller({ type: rubrique(), vue: 'nouveau' }));
        $('hb-new-sous').addEventListener('click', () => aller({ type: SOUS[rubrique()], vue: 'nouveau' }));
        $('hb-dup').addEventListener('click', () => aller({ vue: 'modele' }));
        $('hb-coller').addEventListener('click', () => aller({ type: rubrique(), vue: 'coller' }));
        $('hb-editor').addEventListener('click', (e) => { if (e.target.closest('.hb-lecture')) { if (!E().clicLecture(e)) onListClick(e); } else if (e.target.closest('[data-soin]')) E().clicSoin(e); else clicSous(e); });
        $('hb-portes').addEventListener('click', (e) => { const b = e.target.closest('[data-porte]'); if (b) aller({ type: rubrique(), vue: b.dataset.porte }); });
        E().brancherFiltres($('hb-filtres'), rubrique, renderEntries);
        // Ce qu'on écrit ne se perd pas d'un onglet fermé par mégarde.
        $('hb-editor').addEventListener('input', () => { touche = true; });
        window.addEventListener('beforeunload', (e) => { if (touche && !$('hb-editor').hidden && !$('homebrew-screen').classList.contains('hidden')) e.preventDefault(); });
        A().suivre((e) => { if (apres) return; ranger(); if ($('homebrew-screen').classList.contains('hidden')) window.navTo('homebrew-screen'); afficher(e); },
            () => { if (!apres && !$('homebrew-screen').classList.contains('hidden')) window.navTo($(lastScreen) ? lastScreen : 'home-screen'); });
        document.addEventListener('screen:change', (e) => { if (e.detail.id !== 'homebrew-screen') setTimeout(() => { if ($('homebrew-screen').classList.contains('hidden')) A().nettoyer(); }); });
        // Tout ce qu'on colle dans un formulaire est nettoyé au passage.
        $('hb-editor').addEventListener('paste', collerPropre);
        $('hb-export').addEventListener('click', () => window.Packs.exporter());
        $('hb-import').addEventListener('click', () => window.Packs.choisir());
        document.addEventListener('srd-homebrew-change', renderList);      // un pack importé, une autre fenêtre…
        $('hb-entries').addEventListener('click', onListClick);
        $('hb-mot').addEventListener('input', (e) => { mot = e.target.value; renderEntries(); });
        $('hb-tri').addEventListener('change', (e) => { tri = e.target.value; try { localStorage.setItem(CLE_TRI, tri); } catch (x) { /* navigation privée */ } renderEntries(); });
    }

    // Ouvert depuis l'assistant de création : un seul formulaire, puis on lui rend la main.
    let apres = null;
    function finir(fait) {
        const suite = apres;
        apres = null;
        document.body.classList.remove('hb-seul');
        suite(fait);
    }
    // ---------- D'un écran à l'autre (contenu-adresses.js) ----------
    const A = () => window.ContenuAdresses;
    const ranges = new Map();             // les formulaires quittés, avec ce qu'on y a écrit : « retour » les rend tels quels
    let numero = 0;                       // l'écran affiché
    let touche = false;                   // on a écrit dans le formulaire sans l'enregistrer
    let ecrans = null;                    // lire, corbeille, à vérifier, filtres, collage en lot (contenu-ecrans.js)
    const E = () => ecrans || (ecrans = window.ContenuEcrans({ boite: () => $('hb-editor'), aller, quitter, dessinDe, lignes, enfants, remplir, fabriquer, relire: () => { const e = A().ici(); if (e && e.vue !== 'liste') afficher(e); else renderList(); }, SOUS, UN, PLURIEL }));
    const SANS_FORMULAIRE = ['liste', 'lire', 'corbeille', 'verifier'];      // toujours redessinés : ils montrent l'état du moment
    function ranger() {
        if (!$('hb-editor').hidden) ranges.set(numero, { type: currentType, noeuds: [...$('hb-editor').childNodes], editing, touche });
        touche = false;
    }
    /** Ouvre un écran et le note. Depuis l'assistant de création, il n'y a rien à noter. */
    function aller(e) {
        e = Object.assign({ type: currentType }, e);
        if (apres) { dessiner(e); return; }
        // Ouverte depuis sa classe, une sous-classe s'en souvient d'un écran à l'autre (coller, puis relire).
        const d = A().ici(); if (d && d.mere && d.type === e.type && e.vue !== 'liste') e = Object.assign({ mere: d.mere, parent: d.parent }, e);
        const avant = A().ici();
        if (e.vue === 'modifier' && !e.mere && avant && ['lire', 'verifier'].includes(avant.vue)) e.mere = avant.n;      // une fois enregistrée, on revient d'où l'on vient
        ranger();
        const n = A().noter(e);
        [...ranges.keys()].forEach(k => { if (k >= n) ranges.delete(k); });
        numero = n;
        dessiner(e);
    }
    /** Un écran déjà vu : tel qu'on l'a laissé. */
    function afficher(e) {
        numero = e.n;
        const r = ranges.get(e.n);
        if (!r || r.type !== e.type || SANS_FORMULAIRE.includes(e.vue)) { dessiner(e); return; }
        openType(e.type);
        editing = r.editing;
        touche = r.touche;
        $('hb-editor').replaceChildren(...r.noeuds);
        dessinerSous();
        montrer(true);
    }
    function dessiner(e) {
        if (e.vue === 'liste' || !apres) openType(e.type);
        const existe = (e.vue === 'modifier' || e.vue === 'lire') && HB().get(e.type, e.id);
        if (e.vue === 'nouveau') startNew(e.parent);
        else if (e.vue === 'coller') ouvrirCollage();
        else if (e.vue === 'modele') openDuplicate();
        else if (e.vue === 'corbeille' || e.vue === 'verifier') { E()[e.vue](e.type); montrer(true); }
        else if (existe && e.vue === 'lire') { E().lire(e.type, existe); montrer(true); }
        else if (existe) openEditor(e.type, existe, false);
    }
    /** Un formulaire rempli par le site (texte collé, modèle) : l'adresse ne garde que « nouveau ». */
    function remplir(type, entree) {
        if (apres) { openEditor(type, entree, true); return; }
        aller({ type, vue: 'nouveau' });
        openEditor(type, entree, true);
    }
    /** Quitte « Mon contenu » d'un coup. */
    function sortir() { const e = A().ici(); if (e) history.go(-e.n); else window.navTo(lastScreen); }
    /** Quitte le formulaire : vers l'assistant, l'écran d'avant, ou la liste. */
    async function quitter(type) {
        touche = false;
        if (apres) { finir(null); return; }
        const e = A().ici();
        if (e && e.mere) { await A().reculer(e.n - e.mere); afficher(A().ici()); return; }       // la classe, comme on l'a laissée
        if (retour) { sortir(); return; }
        ranges.clear();
        if (e && e.liste) { await A().reculer(e.n - e.liste); numero = e.liste; openType(type); } else aller({ type, vue: 'liste' });
    }

    /** Montre la liste de la rubrique, ou son formulaire. */
    function montrer(formulaire) {
        $('hb-liste').hidden = formulaire;
        $('hb-editor').hidden = !formulaire;
        window.scrollTo(0, 0);
        setTimeout(() => window.Arrivees.page($(formulaire ? 'hb-editor' : 'hb-liste')));      // une fois rempli
    }
    const dite = (avant, apres) => window.SRD.getEdition() === '2024' ? apres : avant;      // la 5.5e dit « espèce »
    const PLURIEL = { classes: 'Classes', subclasses: 'Sous-classes', get races() { return dite('Races', 'Espèces'); }, get subraces() { return dite('Sous-races', 'Sous-espèces'); }, backgrounds: 'Historiques', feats: 'Dons',
        spells: 'Sorts', 'magic-items': 'Objets magiques', equipment: 'Équipement', masteries: 'Bottes d’armes', monsters: 'Monstres', conditions: 'États' };
    const UN = { classes: 'une classe', subclasses: 'une sous-classe', get races() { return dite('une race', 'une espèce'); }, get subraces() { return dite('une sous-race', 'une sous-espèce'); }, backgrounds: 'un historique', feats: 'un don',
        spells: 'un sort', 'magic-items': 'un objet magique', equipment: 'un objet', masteries: 'une botte d’arme', monsters: 'un monstre', conditions: 'un état' };
    // Ce que le site livre déjà : on peut en partir pour faire une variante.
    const MODELES = ['monsters', 'magic-items', 'equipment', 'conditions'];

    // Les sous-classes se rangent dans leur classe, les sous-races dans leur race : elles n'ont pas de rubrique à elles.
    const DANS = { subclasses: 'classes', subraces: 'races' }, SOUS = { classes: 'subclasses', races: 'subraces' };
    const rubrique = () => DANS[currentType] || currentType;
    const enfants = (type, id) => HB().list(SOUS[type]).filter(e => e.parent === id).sort((a, b) => francais(a.name, b.name));
    /** Celles dont la classe (ou la race) n'est pas, ou plus, dans « Mon contenu ». */
    const orphelins = (type) => { const la = new Set(HB().list(type).map(e => e.id)); return HB().list(SOUS[type]).filter(e => !la.has(e.parent)).sort((a, b) => francais(a.name, b.name)); };
    const combienDe = (type, e) => { const n = SOUS[type] ? enfants(type, e.id).length : 0; return n ? `${n} ${PLURIEL[SOUS[type]].toLowerCase().slice(0, n > 1 ? undefined : -1)}` : ''; };
    /** En haut d'une classe ouverte : ses sous-classes. */
    function dessinerSous() {
        const box = $('hb-sous'); if (!box || !editing) return;
        const sous = SOUS[editing.type], l = enfants(editing.type, editing.entry.id);
        box.innerHTML = `<h3 class="hb-lbl">${PLURIEL[sous]}</h3>${l.length ? lignes(sous, l) : `<p class="hb-note">Pas encore de ${PLURIEL[sous].toLowerCase().slice(0, -1)}.</p>`}
            <div class="rg-actions"><button type="button" class="bb-btn" data-sous="nouveau">Créer ${UN[sous]}</button><button type="button" class="bb-lien" data-sous="coller">Coller un texte</button></div>`;
    }
    function clicSous(e) {
        const b = e.target.closest('[data-sous]');
        if (b) aller({ type: SOUS[editing.type], vue: b.dataset.sous, parent: editing.entry.id, mere: numero });
        else if (e.target.closest('#hb-sous')) onListClick(e);
    }

    function openType(type) {
        currentType = type;
        editing = null;
        $('hb-editor').innerHTML = '';
        $('hb-rubrique').textContent = PLURIEL[rubrique()];
        $('hb-new').textContent = 'Créer ' + UN[rubrique()];
        const sous = SOUS[rubrique()];
        $('hb-new-sous').hidden = !sous;
        if (sous) $('hb-new-sous').textContent = 'Créer ' + UN[sous];
        $('hb-coller').hidden = !LECTURES[rubrique()];
        $('hb-dup').hidden = !MODELES.includes(type);
        renderList();
        montrer(false);
    }

    function renderList() {
        $('hb-types').innerHTML = HB().TYPES.filter(t => !DANS[t.id]).map(t => `<div class="rg-rayon${t.id === rubrique() ? ' is-on' : ''}"><a href="${window.Adresses.contenu({ type: t.id, vue: 'liste' })}" data-type="${t.id}"${t.id === rubrique() ? ' aria-current="page"' : ''}>${window.Icones.svg(t.id)}${PLURIEL[t.id]}<span>${HB().list(t.id).length || ''}</span></a></div>`).join('');
        const on = $('hb-types').querySelector('.is-on');
        $('hb-types').scrollLeft = on.offsetLeft - 60;           // sur téléphone, les rubriques défilent de côté
        $('hb-tri').innerHTML = TRIS.filter(t => !t.pour || t.pour === currentType).map(t => `<option value="${t.id}">${t.nom}</option>`).join('');
        $('hb-tri').value = triActif().id;
        renderEntries();
        dessinerSous();
    }

    // ---------- Chercher et ranger ----------
    const francais = (a, b) => a.localeCompare(b, 'fr', { numeric: true });
    const RARETES = ['courant', 'peu courant', 'rare', 'tres rare', 'legendaire', 'artefact'];
    const rarete = (e) => { const p = plat(e.rarity || ''); return RARETES.findIndex(r => p.startsWith(r)); };
    // `de` : la valeur qui range ; à égalité, l'ordre alphabétique départage.
    const TRIS = [
        { id: 'nom', nom: 'De A à Z', de: () => 0 },
        { id: 'recent', nom: 'Les plus récents d’abord', de: (e, i) => e.modifie ? -Date.parse(e.modifie) : -i },      // sans date (d'avant) : l'ordre d'ajout
        { id: 'sorte', nom: 'Par sorte de don', pour: 'feats', de: (e) => { const i = window.Dons.CATEGORIES.findIndex(c => c[0] === window.Dons.categorie(e)); return i < 0 ? 99 : i; } },
        { id: 'niveau', nom: 'Par niveau', pour: 'spells', de: (e) => Number(e.level) || 0 },
        { id: 'puissance', nom: 'Par puissance', pour: 'monsters', de: (e) => Number(e.cr) || 0 },
        { id: 'rarete', nom: 'Par rareté', pour: 'magic-items', de: rarete }
    ];
    const CLE_TRI = 'bb-contenu-tri';
    let tri = 'nom', mot = '';
    try { tri = localStorage.getItem(CLE_TRI) || 'nom'; } catch (e) { /* navigation privée */ }
    const triActif = () => TRIS.find(t => t.id === tri && (!t.pour || t.pour === currentType)) || TRIS[0];
    const plat = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").toLowerCase();

    /** « Armure d’eau » → « armure d eau », avec une espace devant : on cherche au début des mots. */
    const enMots = (t) => ' ' + plat(t).replace(/[^a-z0-9]+/g, ' ').trim();
    /** Tout ce qu'on a écrit dans une création, prêt à être cherché. */
    const textes = new WeakMap();
    function texteDe(type, e) {
        if (!textes.has(e)) {
            const l = [HB().subtitle(type, e)], muets = ['id', 'source', 'edition', 'parent', 'modifie'];
            (function lire(x) { if (typeof x === 'string') l.push(x); else if (x && typeof x === 'object') Object.keys(x).forEach(k => { if (!muets.includes(k)) lire(x[k]); }); })(e);
            textes.set(e, enMots(l.join(' ')));
        }
        return textes.get(e);
    }
    /** Les créations d'une rubrique qui contiennent tous les mots cherchés, rangées. Un mot trouvé dans le nom passe devant. */
    function trouver(type) {
        const mots = enMots(mot).split(' ').filter(Boolean).map(m => ' ' + m), t = triActif(), devant = (e) => (mots.length && !mots.every(m => enMots(e.name).includes(m)) ? 1 : 0);
        return HB().list(type).map((e, i) => [e, t.de(e, i)]).filter(([e]) => mots.every(m => texteDe(type, e).includes(m)))
            .sort((a, b) => devant(a[0]) - devant(b[0]) || a[1] - b[1] || francais(a[0].name, b[0].name)).map(x => x[0]);
    }
    /** Le dessin d'une création : celui de sa classe, de son espèce, de son école de magie… */
    function dessinDe(type, e) {
        const R = window.ReglesRayons.RAYONS, de = { subclasses: 'classes', subraces: 'races' }[type] || type;
        if (type === 'subclasses') e = HB().get(de, e.parent) || e;
        if (type === 'subraces') return window.Icones.svg(window.Icones.espece(e.name + ' ' + ((HB().get(de, e.parent) || {}).name || '')));
        return (R[de] && R[de].icone && window.Icones.svg(...R[de].icone(e))) || window.Icones.svg(type);
    }
    const ligne = (type, e) => `<li><a href="${esc(window.Adresses.contenu({ type, vue: 'lire', id: e.id }))}" data-act="lire" data-type="${type}" data-id="${esc(e.id)}">${dessinDe(type, e)}<strong>${esc(e.name)}${e.autre_nom ? ` <small class="rg-ou">ou ${esc(e.autre_nom)}</small>` : ''}</strong><span>${esc([HB().subtitle(type, e), combienDe(type, e), ED_COURT[e.edition || '']].filter(Boolean).join(', '))}</span></a>
                <button type="button" class="bb-lien" data-act="del" data-type="${type}" data-id="${esc(e.id)}" aria-label="Supprimer ${esc(e.name)}">Supprimer</button></li>`;
    const lignes = (type, l) => `<ul class="rg-livres hb-lignes">${l.map(e => ligne(type, e)).join('')}</ul>`;

    function renderEntries() {
        $('hb-outils').hidden = !HB().count();
        const type = rubrique(), l = trouver(type).filter(e => E().passe(type, e));
        E().filtres($('hb-filtres'), type);
        E().portes($('hb-portes'));
        if (!mot.trim()) {
            const seules = SOUS[type] ? orphelins(type) : [];
            $('hb-entries').innerHTML = (l.length ? lignes(type, l)
                : E().combien(type) ? '<p class="hb-rien">Rien ne correspond à ces filtres.</p>' : `<p class="hb-rien">Rien ici pour l’instant. Crée ${UN[type]}, colle un texte que tu as déjà, ou importe le pack d’un ami.</p>`)
                + (seules.length ? `<h3 class="hb-ailleurs">${PLURIEL[SOUS[type]]} sans leur ${type === 'classes' ? 'classe' : 'race'}</h3>${lignes(SOUS[type], seules)}` : '');
            return;
        }
        // Ce qu'on cherche est peut-être dans une autre rubrique : on le montre à la suite.
        const ailleurs = HB().TYPES.filter(t => t.id !== type).map(t => [t.id, trouver(t.id)]).filter(x => x[1].length);
        $('hb-entries').innerHTML = (l.length ? lignes(type, l) : `<p class="hb-rien">${ailleurs.length ? 'Rien dans cette rubrique, mais regarde dessous.' : `Aucune de tes créations ne contient « ${esc(mot.trim())} ».`}</p>`)
            + ailleurs.map(([t, x]) => `<h3 class="hb-ailleurs">${PLURIEL[t]}</h3>${lignes(t, x)}`).join('');
    }

    function onListClick(e) {
        const b = e.target.closest('[data-act]'); if (!b || window.Adresses.ailleurs(e)) return;
        e.preventDefault();
        const type = b.dataset.type, entry = HB().get(type, b.dataset.id);
        if (!entry) return;
        const dansClasse = b.closest('#hb-sous');            // depuis le formulaire de sa classe, on la modifie tout de suite
        if (b.dataset.act === 'lire') { aller(dansClasse ? { type, vue: 'modifier', id: entry.id, mere: numero } : { type, vue: 'lire', id: entry.id }); return; }
        E().jeter(type, entry, () => { const e = A().ici(); if (e && e.vue === 'lire') afficher(e); else renderList(); });
    }

    // Les règles changent d'une édition à l'autre : chaque création dit pour laquelle elle vaut.
    const ED_COURT = { '2014': '5e', '2024': '5.5e', '': '5e et 5.5e' };
    const ED_CHOIX = [['2014', '5e (2014)'], ['2024', '5.5e (2024)'], ['', 'Les deux']];
    function champEdition(entry, isNew, type) {
        if (type === 'masteries') return '<p class="hb-note">Les bottes d’armes n’existent que dans les règles 5.5e (2024).</p>';
        const cur = entry.edition != null ? entry.edition : isNew ? window.SRD.getEdition() : '';
        return `<div class="hb-field hb-large"><span class="hb-lbl">Pour quelles règles ?</span><div class="hb-chips" role="radiogroup" aria-label="Édition des règles">`
            + ED_CHOIX.map(([v, nom]) => `<label class="hb-chip"><input type="radio" name="hb-edition" value="${v}"${v === cur ? ' checked' : ''}> ${nom}</label>`).join('') + '</div></div>';
    }

    function startNew(parent) {
        const p = parent && DANS[currentType] && HB().get(DANS[currentType], parent);
        openEditor(currentType, { name: '', parent, ...(p ? { edition: p.edition } : {}) }, true);
    }

    // =====================================================
    // Formulaire
    // =====================================================
    let outilsSous = null;
    const sousContenu = () => outilsSous || (outilsSous = window.SousContenu({ field, wireForm, lireCases, montrerTrouve, allongerTout, SCHEMAS, SOUS, UN, PLURIEL, LECTURES }));
    /** `box`, dans tout ce qui suit : les cases d'UNE création. Une classe et chacune de ses sous-classes ont la leur. */
    /** Les cases d'une création, son nom et son édition compris. */
    const cases = (type, entry, isNew) => `<div class="hb-field hb-large">
                    <label class="hb-lbl">Nom</label>
                    <input class="hb-in" data-k="name" value="${esc(entry.name || '')}" placeholder="Son nom">
                </div>
                ${champEdition(entry, isNew, type)}
                ${SCHEMAS[type].map(f => f.si ? `<div data-si="${f.si}">${field(f, entry)}</div>` : field(f, entry)).join('')}`;
    function aPlat(type, entry, isNew) {
        // Une classe est rangée comme dans le SRD (proficiencies{}, equipment{},
        // spellcasting{}) ; le formulaire, lui, travaille à plat. Sans cette
        // remise à plat, rouvrir une classe pour la modifier reviendrait à vider
        // ses maîtrises et son équipement à l'enregistrement suivant.
        if (type === 'classes') flattenClass(entry);
        if (type === 'equipment') aplatirEquipement(entry);
        if (type === 'backgrounds') aplatirHistorique(entry);
        if (type === 'spells') rangerNiveaux(entry);
        if (type === 'feats' && (!isNew || entry.desc)) window.Dons.ranger(entry);
    }
    function openEditor(type, entry, isNew) {
        editing = { type, entry: JSON.parse(JSON.stringify(entry)), isNew };
        entry = editing.entry;
        aPlat(type, entry, isNew);
        touche = isNew && !!entry.name;                      // rempli par un collage ou une copie : déjà quelque chose à perdre
        const box = $('hb-editor');
        box.innerHTML = `
            <div class="hb-form" data-type="${type}">
                <h2 class="rg-titre">${isNew ? 'Créer ' + UN[type] : 'Modifier « ' + esc(entry.name) + ' »'}</h2>
                ${isNew && LECTURES[type] ? '<div class="hb-autre"><span>Tu as déjà son texte ? Les cases se remplissent toutes seules.</span><button type="button" class="bb-btn" data-hb="coller">Coller un texte</button></div>' : ''}
                ${!SOUS[type] ? '' : isNew ? sousContenu().html(type) : apres ? '' : '<div class="hb-field hb-large" id="hb-sous"></div>'}
                <div class="hb-corps">
                ${cases(type, entry, isNew)}
                <div class="hb-actions">
                    <button type="button" class="bb-btn bb-btn-plein" data-hb="save">Enregistrer</button>
                    <button type="button" class="bb-btn" data-hb="cancel">Annuler</button>
                    <span class="hb-msg" id="hb-msg"></span>
                </div>
                </div>
            </div>`;
        const coller = box.querySelector('.hb-autre [data-hb="coller"]'), futures = $('hb-futures');
        if (coller) coller.addEventListener('click', () => aller({ vue: 'coller' }));
        if (futures) sousContenu().brancher(futures);
        wireForm(box.querySelector('.hb-corps'), type);
        dessinerSous();
        montrer(true);
        allongerTout();
    }

    // « V, S, M (une pincée de soufre) » : trois cases à cocher et le matériel.
    const COMPOS = [['V', 'Verbale', 'il faut parler'], ['S', 'Somatique', 'il faut une main libre'], ['M', 'Matérielle', 'il faut un objet']];
    function lireCompo(texte) {
        const m = String(texte || '').trim().match(/^((?:[VSM]\b[\s,.;]*)*)\(?([\s\S]*?)\)?$/);
        return { lettres: m[1].match(/[VSM]/g) || [], materiel: m[2].trim() };
    }
    function ecrireCompo(bloc) {
        const materiel = bloc.querySelector('[data-materiel]').value.trim();
        const lettres = [...bloc.querySelectorAll('[data-lettre]:checked')].map(c => c.dataset.lettre);
        return lettres.join(', ') + (materiel && lettres.includes('M') ? ` (${materiel})` : '');
    }

    /** Une zone de texte aussi haute que son texte (jamais plus petite qu'au départ). */
    function allonger(el) {
        if (!el.offsetParent) return;                          // cachée : rien à mesurer
        const haut = window.scrollY;
        el.style.height = 'auto';
        if (el.scrollHeight > el.clientHeight) el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px';
        window.scrollTo(0, haut);                              // la page ne saute pas pendant qu'on écrit
    }
    const allongerTout = () => $('hb-editor')?.querySelectorAll('.hb-ta:not(#hb-colle)').forEach(allonger);

    function field(f, e) {
        const v = e[f.k];
        const lbl = `<label class="hb-lbl">${esc(f.label)}</label>`;
        const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
        let inner = '';
        switch (f.t) {
            case 'text':
                inner = `<input class="hb-in" data-k="${f.k}" value="${esc(v || '')}"${ph}>`; break;
            case 'compo': {
                const { lettres, materiel } = lireCompo(v);
                inner = `<div class="hb-compo" data-compo="${f.k}"><div class="hb-chips">` + COMPOS.map(([l, nom, aide]) =>
                    `<label class="hb-chip" title="${nom} : ${aide}"><input type="checkbox" data-lettre="${l}"${lettres.includes(l) || (l === 'M' && materiel) ? ' checked' : ''}> ${nom} (${l})</label>`).join('')
                    + `</div><input class="hb-in" data-materiel aria-label="Matériel nécessaire" value="${esc(materiel)}"${ph}></div>`; break;
            }
            case 'num':
                inner = `<input class="hb-in hb-num" type="number" data-k="${f.k}" value="${v == null ? '' : esc(v)}"`
                      + `${f.step ? ` step="${f.step}"` : ''}${f.min != null ? ` min="${f.min}"` : ''}`
                      + `${f.max != null ? ` max="${f.max}"` : ''}${ph}>`; break;
            case 'check':
                return `<div class="hb-field hb-inline"><label class="hb-check"><input type="checkbox" data-k="${f.k}"`
                     + `${v ? ' checked' : ''}> ${esc(f.label)}</label></div>`;
            case 'select': {
                const cur = v == null ? f.def : v;
                inner = `<select class="hb-in" data-k="${f.k}">`
                    + (f.free && cur && !f.opts.some(o => String(o[0]) === String(cur))
                        ? `<option value="${esc(cur)}" selected>${esc(cur)}</option>` : '')
                    + f.opts.map(o => `<option value="${esc(o[0])}"${String(o[0]) === String(cur) ? ' selected' : ''}>${esc(o[1])}</option>`).join('')
                    + '</select>'; break;
            }
            case 'tags':
                inner = `<input class="hb-in" data-k="${f.k}" data-join="1" value="${esc((v || []).join(', '))}"${ph}>`; break;
            case 'lines':
                inner = `<textarea class="hb-in hb-ta" rows="4" data-k="${f.k}" data-split="line"${ph}>${esc((v || []).join('\n'))}</textarea>`; break;
            case 'paras':
                inner = `<textarea class="hb-in hb-ta" rows="${f.rows || 4}" data-k="${f.k}" data-split="para"${ph}>${esc((v || []).join('\n\n'))}</textarea>`; break;
            case 'dessin':
                inner = `<input type="hidden" data-k="${f.k}" value="${esc(v || 'ouverture')}"><div class="hb-dessins" role="radiogroup" aria-label="${esc(f.label)}">${BOTTES.map(([id, nom]) =>
                    `<label title="${nom}"><input type="radio" name="hb-dessin" value="${id}" aria-label="${nom}"${id === (v || 'ouverture') ? ' checked' : ''}><img src="fiche/bottes/${id}.webp" alt="" width="512" height="512"></label>`).join('')}</div>`; break;
            case 'line':
                inner = `<textarea class="hb-in hb-ta" rows="2" data-k="${f.k}"${ph}>${esc(v || '')}</textarea>`; break;
            case 'abil':
                inner = `<div class="hb-abil">` + ABILITIES.map(a =>
                    `<label><span>${a[1]}</span><input type="number" class="hb-in hb-num" data-abil="${f.k}" data-a="${a[0]}" `
                    + `value="${(v && v[a[0]] != null) ? esc(v[a[0]]) : (f.bonus ? '' : 10)}"${f.bonus ? ' placeholder="0"' : ''}></label>`).join('')
                    + `</div>`; break;
            case 'saves':
                inner = `<div class="hb-chips">` + ABILITIES.map(a =>
                    `<label class="hb-chip"><input type="checkbox" data-save="${a[1]}"`
                    + `${(v || []).includes(a[1]) ? ' checked' : ''}> ${a[1]}</label>`).join('') + `</div>`; break;
            case 'scores':
                inner = `<div class="hb-chips">` + ABILITIES.map(a =>
                    `<label class="hb-chip"><input type="checkbox" data-score="${a[1]}"${(v || []).includes(a[1]) ? ' checked' : ''}> ${a[1]}</label>`).join('') + `</div>`; break;
            case 'skills':
                inner = `<div class="hb-chips">` + SKILLS.map(s =>
                    `<label class="hb-chip"><input type="checkbox" data-skill="${esc(s)}"`
                    + `${(v || []).includes(s) ? ' checked' : ''}> ${esc(s)}</label>`).join('') + `</div>`; break;
            case 'parent':
                inner = `<select class="hb-in" data-k="${f.k}" data-parent="${f.of}"><option value="">Chargement…</option></select>`; break;
            case 'named':
                return namedList(f, v || []);
            case 'choix':
                return champChoix(f, v || []);
            case 'paliers':
                return champPaliers(f, v || []);
            case 'levels':
                return `<div class="hb-field hb-levels-field" data-levels="1">${lbl}
                    <p class="hb-note">Les aptitudes se placent d'elles-mêmes à partir du niveau indiqué
                    sur chacune. Les emplacements de sort suivent le type de lanceur choisi plus haut.</p>
                    <div class="hb-cols">
                        <label class="hb-lbl-sm">Colonnes propres à la classe</label>
                        <input class="hb-in" data-k="_cols" value="${esc((e.level_columns || []).map(c => c.label).join(', '))}"
                               placeholder="Ex : Rages, Dégâts de rage">
                    </div>
                    <div class="hb-scroll" id="hb-levels-grid"></div></div>`;
            default:
                inner = '';
        }
        const large = ['compo', 'dessin', 'lines', 'paras', 'line', 'abil', 'saves', 'scores', 'skills'].includes(f.t);
        return `<div class="hb-field${large ? ' hb-large' : ''}">${lbl}${inner}</div>`;
    }

    // ---------- Un sort à plus haut niveau : un niveau, ce qu'il fait (sorts-niveaux.js) ----------
    const QUAND = [['+1', 'À chaque niveau de plus'], ['+2', 'Tous les 2 niveaux de plus'], ...Array.from({ length: 19 }, (_, i) => [i + 2, 'Niveau ' + (i + 2)]), ['', 'Sans niveau précis']];
    function champPaliers(f, l) {
        return `<div class="hb-field hb-large hb-paliers"><span class="hb-lbl">${esc(f.label)}</span>
            <p class="hb-note">Choisis un niveau et écris ce que le sort fait alors. Le joueur le verra au moment de le lancer, et ses dés suivront.</p>
            <div class="hb-paliers-lignes">${l.map(lignePalier).join('')}</div>
            <div class="hb-actes"><button type="button" class="bb-btn" data-hb="palier">Ajouter un niveau</button>
                <button type="button" class="bb-lien" data-hb="chercher-paliers">Chercher les niveaux dans la description</button></div>
        </div>`;
    }
    const lignePalier = (x) => `<div class="hb-palier"><select class="hb-in" data-pq aria-label="À quel niveau">${QUAND.map(([v, t]) => `<option value="${v}"${String(v) === String(x.quand) ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <textarea class="hb-in hb-ta" rows="1" data-pe aria-label="Ce que fait le sort" placeholder="10d6 dégâts de feu">${esc(x.effet || '')}</textarea>
        <button type="button" class="bb-lien" data-hb="sans-palier">Retirer</button></div>`;
    const lirePaliers = (box) => [...box.querySelectorAll('.hb-palier')].map(l => { const q = l.querySelector('[data-pq]').value; return { quand: /^\d/.test(q) ? Number(q) : q, effet: l.querySelector('[data-pe]').value.trim() }; }).filter(x => x.effet);
    /** Ne propose que les niveaux possibles : au-dessus de celui du sort, ou ceux du personnage pour un sort mineur. */
    function accorderPaliers(box) {
        const n = Number(box.querySelector('[data-k="level"]').value);
        box.querySelectorAll('[data-pq] option').forEach(o => { const v = o.value; o.hidden = o.disabled = !o.selected && (n ? /^\d/.test(v) && (v <= n || v > 9) : v[0] === '+'); });
    }
    function ajouterPaliers(box, l) {
        box.querySelector('.hb-paliers-lignes').insertAdjacentHTML('beforeend', l.map(lignePalier).join(''));
        accorderPaliers(box); allongerTout();
    }
    /** Sort de la description ce qui parle des niveaux, et le met en lignes. Rend ce qui a été trouvé. */
    function chercherPaliers(box) {
        const d = box.querySelector('[data-k="desc"]'), { reste, plus } = window.SortsNiveaux.extraire(d.value), l = window.SortsNiveaux.lire(plus, Number(box.querySelector('[data-k="level"]').value));
        if (!l.length) return 0;
        d.value = reste; ajouterPaliers(box, l);
        return l.length;
    }
    /** Un sort enregistré avant les lignes de niveaux : on les lit dans son texte, au besoin dans sa description. */
    function rangerNiveaux(e) {
        if (e.paliers) return;
        let plus = e.higher_levels || '';
        if (!plus) { const x = window.SortsNiveaux.extraire([e.desc || []].flat().join('\n\n')); plus = x.plus; if (plus) e.desc = x.reste.split(/\n{2,}/).filter(Boolean); }
        e.paliers = window.SortsNiveaux.lire(plus, e.level);
    }
    function brancherPaliers(box) {
        const form = box.closest('.hb-form');
        accorderPaliers(box);
        form.querySelector('[data-k="level"]').addEventListener('change', () => accorderPaliers(form));
        form.addEventListener('click', (e) => {
            const acte = (e.target.closest('[data-hb]') || { dataset: {} }).dataset.hb;
            if (acte === 'sans-palier') e.target.closest('.hb-palier').remove();
            if (acte === 'palier') {
                const n = Number(form.querySelector('[data-k="level"]').value), pris = lirePaliers(form).map(x => Number(x.quand)).filter(x => x > 1), dernier = Math.max(n || 4, ...pris);
                ajouterPaliers(form, [{ quand: pris.length || !n ? Math.min(n ? 9 : 17, dernier + (n || !pris.length ? 1 : 6)) : '+1' }]);
                form.querySelector('.hb-palier:last-child [data-pe]').focus();
            }
            if (acte === 'chercher-paliers') { const k = chercherPaliers(form); msg(k ? (k > 1 ? k + ' niveaux trouvés et rangés.' : 'Un niveau trouvé et rangé.') : 'Je ne trouve aucun niveau dans la description.', !k); }
        });
    }

    // ---------- Un don : ce que le joueur choisit en le prenant (dons.js) ----------
    function champChoix(f, l) {
        return `<div class="hb-field hb-large hb-choix"><span class="hb-lbl">${esc(f.label)}</span>
            <p class="hb-note">La fiche posera ces questions au joueur, puis se mettra à jour toute seule. Laisse « Parmi » vide pour qu’il choisisse librement.</p>
            <div class="hb-choix-lignes">${l.map(ligneChoix).join('')}</div>
            <div class="hb-actes"><button type="button" class="bb-btn" data-hb="choix">Ajouter un choix</button>
                <button type="button" class="bb-lien" data-hb="chercher-choix">Chercher les choix dans la description</button></div>
        </div>`;
    }
    const ligneChoix = (c) => `<div class="hb-un-choix"><label>Quoi<select class="hb-in" data-ct>${window.Dons.TYPES.map(([v, t]) => `<option value="${v}"${v === c.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
        <label><span data-combien>Combien</span><input class="hb-in" type="number" min="1" max="6" data-cn value="${esc(c.nombre || 1)}"></label>
        <label data-pour="sort">Niveau du sort<select class="hb-in" data-cv>${Array.from({ length: 10 }, (_, i) => `<option value="${i}"${i === (Number(c.niveau) || 0) ? ' selected' : ''}>${i || 'Mineur'}</option>`).join('')}</select></label>
        <label data-pour="autre">Son nom<input class="hb-in" data-cl value="${esc(c.nom || '')}" placeholder="Type de dégâts"></label>
        <label class="hb-parmi" data-pour="parmi">Parmi<input class="hb-in" data-cp value="${esc((c.parmi || []).join(', '))}" placeholder="Laisse vide : au choix"></label>
        <button type="button" class="bb-lien" data-hb="sans-choix">Retirer</button></div>`;
    const lireChoix = (box) => [...box.querySelectorAll('.hb-un-choix')].map(l => {
        const v = (s) => l.querySelector(s).value.trim(), type = v('[data-ct]'), c = { type, nombre: Math.max(1, Math.min(6, Number(v('[data-cn]')) || 1)), parmi: ['sort', 'compoutil'].includes(type) ? [] : v('[data-cp]').split(',').map(x => x.trim()).filter(Boolean) };
        if (type === 'autre') c.nom = v('[data-cl]');
        if (type === 'sort') c.niveau = Number(v('[data-cv]'));
        return c;
    });
    /** Chaque sorte de choix ne montre que ses cases. */
    function accorderChoix(box) {
        box.querySelectorAll('.hb-un-choix').forEach(l => {
            const t = l.querySelector('[data-ct]').value;
            l.querySelectorAll('[data-pour]').forEach(e => { e.hidden = e.dataset.pour === 'parmi' ? ['sort', 'compoutil'].includes(t) : e.dataset.pour !== t; });
            l.querySelector('[data-combien]').textContent = t.startsWith('carac') ? 'Points' : 'Combien';
        });
    }
    /** « (A) … ou (B) … » collé dans la case : une ligne par choix, et en dessous ce que le personnage recevra. */
    function brancherEquipement(box) {
        const E = window.EquipementDepart, champ = box.querySelector('[data-k="equipment_items"]'); if (!champ) return;
        champ.insertAdjacentHTML('afterend', '<div class="hb-recu hb-note" aria-live="polite"></div>');
        const recu = champ.nextElementSibling, voir = () => {
            const lots = E.options(champ.value.split('\n').filter(l => l.trim()));
            recu.innerHTML = lots.map(o => { const l = E.lire(o.parts, () => null);
                return `<p>${lots.length > 1 ? 'Choix ' + esc(o.key) : 'Reçu'} : ${esc([...l.objets.map(x => (x.qty > 1 ? x.qty + ' × ' : '') + x.label), ...Object.entries(l.pieces).map(([k, n]) => n + ' ' + k)].join(', '))}</p>`; }).join('');
        };
        champ.addEventListener('input', voir);
        champ.addEventListener('change', () => { champ.value = E.lignes(champ.value.split('\n')).join('\n'); allonger(champ); voir(); });
        voir();
    }
    function brancherChoix(box) {
        const form = box.closest('.hb-form'), lignesChoix = form.querySelector('.hb-choix-lignes'), poser = (l) => { lignesChoix.insertAdjacentHTML('beforeend', l.map(ligneChoix).join('')); accorderChoix(form); };
        const val = (k) => form.querySelector(`[data-k="${k}"]`).value, lus = () => window.Dons.lire({ name: val('name'), desc: val('desc').split('\n') });
        accorderChoix(form);
        form.addEventListener('change', (e) => {
            if (e.target.matches('[data-ct]')) accorderChoix(form);
            // Un texte vient d'être écrit et rien n'est encore réglé : on lit sa sorte et ses choix.
            const sorte = form.querySelector('[data-k="categorie"]');
            if (['desc', 'name', 'prerequisite'].includes(e.target.dataset.k) && !sorte.value) sorte.value = window.Dons.categorie({ name: val('name'), prerequisite: val('prerequisite'), desc: val('desc').split('\n'), edition: (form.querySelector('[name="hb-edition"]:checked') || {}).value });
            if (e.target.dataset.k === 'desc' && !lignesChoix.children.length) { const l = lus(); if (l.length) { poser(l); msg('J’ai trouvé ce qu’il faut choisir dans le texte. Vérifie en dessous.'); } }
        });
        form.addEventListener('click', (e) => {
            const acte = (e.target.closest('[data-hb]') || { dataset: {} }).dataset.hb;
            if (acte === 'sans-choix') e.target.closest('.hb-un-choix').remove();
            if (acte === 'choix') { poser([{ type: 'carac', nombre: 1 }]); lignesChoix.lastElementChild.querySelector('select').focus(); }
            if (acte === 'chercher-choix') { const l = lus(); if (l.length) { lignesChoix.innerHTML = ''; poser(l); } msg(l.length ? (l.length > 1 ? l.length + ' choix trouvés.' : 'Un choix trouvé.') : 'Je ne trouve aucun choix dans la description.', !l.length); }
        });
    }

    function namedList(f, items) {
        return `<div class="hb-field hb-named" data-named="${f.k}"${f.level ? ' data-level="1"' : ''}>
            <label class="hb-lbl">${esc(f.label)}</label>
            <div class="hb-named-rows">${items.map(it => namedRow(f, it)).join('')}</div>
            <button type="button" class="bb-lien" data-hb="add-named">Ajouter une ligne</button>
        </div>`;
    }

    function namedRow(f, it) {
        it = it || {};
        const text = Array.isArray(it.text) ? it.text.join('\n\n') : (it.text || '');
        return `<div class="hb-named-row">
            <div class="hb-named-head">
                <input class="hb-in hb-named-name" data-nk="name" value="${esc(it.name || '')}" placeholder="Nom">
                ${f.level ? `<label class="hb-au-niveau">Niveau <input class="hb-in hb-num hb-named-lvl" type="number" min="1" max="20" data-nk="level"
                    value="${it.level || ''}" placeholder="1"></label>` : ''}
                <button type="button" class="bb-lien" data-hb="del-named">Retirer</button>
            </div>
            <textarea class="hb-in hb-ta" rows="3" data-nk="text" placeholder="Description">${esc(text)}</textarea>
            ${f.k === 'traits' || f.k === 'features' ? '<div class="hb-recu hb-note" aria-live="polite"></div>' : ''}
        </div>`;
    }

    /** Sous chaque trait : ce que la fiche fera toute seule d'après son texte. Relu à chaque frappe. */
    function montrerCompris(row, classe) {
        const recu = row.querySelector('.hb-recu'); if (!recu || !window.CapacitesAuto) return;
        const val = (k) => row.querySelector(`[data-nk="${k}"]`).value, A = window.CapacitesAuto, l = A.dire(A.lire(val('name'), val('text').split('\n'), 20), classe);
        recu.innerHTML = l.length ? `<p>La fiche s’en occupe : ${esc(l.join(' ; '))}.</p>` : '';
    }

    /** Une sous-classe (ou une sous-race) lue dans le collage, pas encore enregistrée : son texte, et ce que la fiche fera seule. */
    function montrerTrouve(la, type, r) {
        const A = window.CapacitesAuto, compris = (r.traits || r.features).map(t => [t.name, A ? A.dire(A.lire(t.name, [t.text || []].flat(), 20), type === 'classes') : []]).filter(x => x[1].length);
        la.innerHTML = window.SRD.renderEntry(type, r)
            + (compris.length ? `<h4 class="rw-h">La fiche s’en occupe</h4>${compris.map(([nom, l]) => `<p><b>${esc(nom)}.</b> ${esc(l.join(' ; '))}.</p>`).join('')}` : '');
        // Suivre un lien ferait quitter la page, et perdre le collage : ici, ce sont de simples mots.
        la.querySelectorAll('a').forEach(a => a.replaceWith(...a.childNodes));
    }

    /** Un titre au-dessus des capacités de chaque niveau. `ranger` : après un changement de niveau, la capacité rejoint les siennes. */
    function titrerNiveaux(liste, ranger) {
        const boite = liste.querySelector('.hb-named-rows'), niveau = (r) => Math.min(Number(r.querySelector('[data-nk="level"]').value) || 99, 99);
        boite.querySelectorAll('.hb-niveau').forEach(t => t.remove());
        const rows = [...boite.children];
        if (ranger) rows.sort((a, b) => niveau(a) - niveau(b)).forEach(r => boite.append(r));
        rows.forEach((r, i) => { const n = niveau(r); if (!i || n !== niveau(rows[i - 1])) r.insertAdjacentHTML('beforebegin', `<h3 class="hb-niveau">${n === 99 ? 'Niveau à préciser' : 'Niveau ' + n}</h3>`); });
    }

    function wireForm(box, type) {
        box.querySelectorAll('.hb-named[data-level]').forEach(w => {
            titrerNiveaux(w, true);
            w.addEventListener('change', (e) => { if (e.target.dataset.nk === 'level') { titrerNiveaux(w, true); e.target.focus(); e.target.closest('.hb-named-row').scrollIntoView({ block: 'nearest' }); } });
        });
        box.querySelectorAll('[name="hb-dessin"]').forEach(r => r.addEventListener('change', () => { box.querySelector('[data-k="dessin"]').value = r.value; }));
        if (['races', 'subraces', 'classes', 'subclasses'].includes(type)) {
            const classe = /class/.test(type); box.querySelectorAll('.hb-named-row').forEach(r => montrerCompris(r, classe));
            box.querySelectorAll('.hb-named').forEach(w => w.addEventListener('input', (e) => { const r = e.target.closest('.hb-named-row'); if (r) montrerCompris(r, classe); }));
        }
        box.querySelectorAll('[data-hb]').forEach(b => b.addEventListener('click', (ev) => {
            const act = b.dataset.hb;
            if (act === 'save') { saveForm(box, type); return; }
            if (act === 'cancel') { annuler(type); return; }
            if (act === 'add-named') {
                const wrap = b.closest('.hb-named');
                const f = SCHEMAS[type].find(x => x.k === wrap.dataset.named) || {};
                wrap.querySelector('.hb-named-rows').insertAdjacentHTML('beforeend', namedRow(f, {}));
                wireNamedDeletes(wrap);
                if (f.level) titrerNiveaux(wrap);
                wrap.querySelector('.hb-named-row:last-child .hb-named-name')?.focus();
                refreshLevels(box, type);
                return;
            }
            if (act === 'del-named') {
                ev.preventDefault();
                const w = b.closest('.hb-named');
                b.closest('.hb-named-row').remove();
                if (w && w.dataset.level) titrerNiveaux(w);
                refreshLevels(box, type);
            }
        }));
        box.querySelectorAll('.hb-named').forEach(wireNamedDeletes);
        // Le matériel ne se demande que si la case M est cochée.
        box.querySelectorAll('[data-compo]').forEach(b => {
            const m = b.querySelector('[data-lettre="M"]'), champ = b.querySelector('[data-materiel]');
            const voir = () => { champ.hidden = !m.checked; };
            m.addEventListener('change', () => { voir(); if (m.checked) champ.focus(); });
            voir();
        });
        [box].forEach(form => {
            form.addEventListener('input', (e) => { if (e.target.matches('.hb-ta')) allonger(e.target); });
            form.addEventListener('change', (e) => { if (e.target.matches('[data-k="category"]')) allongerTout(); });
        });
        fillParents(box, type);
        if (type === 'spells') brancherPaliers(box);
        if (type === 'feats') brancherChoix(box);
        if (type === 'backgrounds' || type === 'classes') brancherEquipement(box);
        if (type === 'equipment') {
            const genre = box.querySelector('[data-k="category"]');
            const montrer = () => box.querySelectorAll('[data-si]').forEach(el => { el.hidden = el.dataset.si !== genre.value; });
            genre.addEventListener('change', montrer);
            montrer();
        }
        if (type === 'classes') {
            refreshLevels(box, type);
            box.addEventListener('input', (e) => {
                if (e.target.matches('[data-k="_cols"], [data-k="caster"], [data-nk="level"], [data-nk="name"]')) {
                    refreshLevels(box, type);
                }
            });
            box.addEventListener('change', (e) => {
                if (e.target.matches('[data-k="caster"]')) refreshLevels(box, type);
            });
        }
    }

    function wireNamedDeletes(wrap) {
        wrap.querySelectorAll('[data-hb="del-named"]').forEach(b => {
            if (b.dataset.wired) return;
            b.dataset.wired = '1';
            b.addEventListener('click', () => {
                const w = b.closest('.hb-named');               // null : le formulaire l'a déjà retirée
                b.closest('.hb-named-row').remove();
                if (w && w.dataset.level) { titrerNiveaux(w); refreshLevels(w.closest('.hb-corps') || w, currentType); }
            });
        });
    }

    /** Remplit les listes déroulantes « classe / race parente » (SRD + perso). */
    async function fillParents(box, type) {
        const sel = box.querySelector('[data-parent]');
        if (!sel) return;
        const cat = sel.dataset.parent === 'classes' ? 'classes' : 'races';
        let opts = [];
        try {
            const list = await window.SRD.category(cat);
            opts = list.map(e => [e.id, e.name + (e.source === 'perso' ? ' (perso)' : '')]);
        } catch (err) {
            opts = HB().list(cat).map(e => [e.id, e.name + ' (perso)']);
        }
        const cur = editing && editing.entry.parent;
        sel.innerHTML = '<option value="">— à choisir —</option>'
            + opts.map(o => `<option value="${esc(o[0])}"${o[0] === cur ? ' selected' : ''}>${esc(o[1])}</option>`).join('');
    }

    // ---------- Table de progression ----------
    async function slotsFor(caster) {
        return tableEmplacements(caster);
    }

    async function refreshLevels(box, type) {
        const grid = box.querySelector('#hb-levels-grid');
        if (!grid) return;
        const cols = parseCols(box);
        const feats = readNamed(box, 'features', true);
        const caster = box.querySelector('[data-k="caster"]')?.value || 'none';
        const model = await slotsFor(caster);
        const prev = editing && editing.entry.levels ? editing.entry.levels : [];
        const ranks = model
            ? [...new Set(model.flatMap(l => Object.keys(l.spell_slots || {})))].map(Number).sort((a, b) => a - b)
            : [];
        const pact = caster === 'pact' && model;

        const head = '<tr><th>Niv.</th><th>Maît.</th><th class="hb-col-feat">Aptitudes</th>'
            + cols.map(c => `<th>${esc(c.label)}</th>`).join('')
            + (caster !== 'none' ? '<th>Sorts mineurs</th><th>Sorts connus</th>' : '')
            + (pact ? '<th>Empl.</th><th>Rang</th>' : ranks.map(n => `<th>${n}</th>`).join(''))
            + '</tr>';

        const rows = [];
        for (let lv = 1; lv <= 20; lv++) {
            const old = prev.find(p => p.level === lv) || {};
            const m = model ? model.find(x => x.level === lv) : null;
            const names = feats.filter(f => Number(f.level) === lv).map(f => f.name).filter(Boolean);
            rows.push('<tr>'
                + `<td class="hb-lv">${lv}</td>`
                + `<td>+${Math.floor((lv - 1) / 4) + 2}</td>`
                + `<td class="hb-col-feat">${esc(names.join(', ')) || '—'}</td>`
                + cols.map(c => `<td><input class="hb-in hb-cell" data-lvcol="${esc(c.key)}" data-lv="${lv}"`
                    + ` value="${esc((old.class_specific || {})[c.key] ?? '')}"></td>`).join('')
                + (caster !== 'none'
                    ? `<td><input class="hb-in hb-cell" data-lvnum="cantrips_known" data-lv="${lv}" value="${esc(old.cantrips_known ?? (m ? m.cantrips_known ?? '' : ''))}"></td>`
                      + `<td><input class="hb-in hb-cell" data-lvnum="spells_known" data-lv="${lv}" value="${esc(old.spells_known ?? (m ? m.spells_known ?? '' : ''))}"></td>`
                    : '')
                + (pact
                    ? `<td class="hb-auto">${esc((m && m.class_specific && m.class_specific.spell_slots_count) ?? '—')}</td>`
                      + `<td class="hb-auto">${esc((m && m.class_specific && m.class_specific.slot_level) ?? '—')}</td>`
                    : ranks.map(n => `<td class="hb-auto">${esc((m && m.spell_slots && m.spell_slots[n]) ?? '—')}</td>`).join(''))
                + '</tr>');
        }
        grid.innerHTML = `<table class="hb-table"><thead>${head}</thead><tbody>${rows.join('')}</tbody></table>`;
    }

    function parseCols(box) {
        const raw = box.querySelector('[data-k="_cols"]')?.value || '';
        return raw.split(',').map(s => s.trim()).filter(Boolean).map(label => ({
            key: window.SRD.fold(label).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'col',
            label, field: 'class_specific'
        }));
    }

    function readNamed(box, key, withLevel) {
        const wrap = box.querySelector(`.hb-named[data-named="${key}"]`);
        if (!wrap) return [];
        return [...wrap.querySelectorAll('.hb-named-row')].map(r => {
            const name = r.querySelector('[data-nk="name"]').value.trim();
            const text = r.querySelector('[data-nk="text"]').value.trim();
            const out = { name, text: text ? text.split(/\n{2,}/).map(s => s.trim()).filter(Boolean) : [] };
            if (withLevel) {
                const lv = parseInt(r.querySelector('[data-nk="level"]')?.value, 10);
                if (lv >= 1 && lv <= 20) out.level = lv;
            }
            out.id = window.SRD.fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
            return out;
        }).filter(x => x.name);
    }

    // =====================================================
    // Enregistrement
    // =====================================================
    /** Lit les cases de `box` dans `out`. */
    function lireCases(box, type, out) {
        box.querySelectorAll('[data-k]').forEach(el => {
            const k = el.dataset.k;
            if (k.startsWith('_')) return;
            if (el.type === 'checkbox') { out[k] = el.checked; return; }
            let v = el.value;
            if (el.dataset.join) { out[k] = v.split(',').map(s => s.trim()).filter(Boolean); return; }
            if (el.dataset.split === 'line') { out[k] = v.split('\n').map(s => s.trim()).filter(Boolean); return; }
            if (el.dataset.split === 'para') { out[k] = v.split(/\n{2,}/).map(s => s.trim()).filter(Boolean); return; }
            if (el.type === 'number') { out[k] = v === '' ? null : Number(v); return; }
            out[k] = v.trim();
        });
        out.edition = (box.querySelector('[name="hb-edition"]:checked') || {}).value || '';
        if (type === 'masteries') out.edition = '2024';
        if (!out.edition) delete out.edition;
        box.querySelectorAll('[data-compo]').forEach(b => { out[b.dataset.compo] = ecrireCompo(b); });
        box.querySelectorAll('[data-abil]').forEach(el => {
            const k = el.dataset.abil;
            out[k] = out[k] || {};
            if (el.value !== '') out[k][el.dataset.a] = Number(el.value);
        });
        const saves = [...box.querySelectorAll('[data-save]:checked')].map(el => el.dataset.save);
        if (box.querySelector('[data-save]')) out.saves = saves;
        const skills = [...box.querySelectorAll('[data-skill]:checked')].map(el => el.dataset.skill);
        box.querySelectorAll('.hb-named').forEach(w => {
            const f = SCHEMAS[type].find(x => x.k === w.dataset.named) || {};
            out[w.dataset.named] = readNamed(box, w.dataset.named, !!f.level);
        });

        // Les <select> rendent toujours une chaîne : on rétablit les nombres,
        // sinon `hit_die` vaudrait "10" et les comparaisons numériques rateraient.
        SCHEMAS[type].filter(f => f.num).forEach(f => {
            if (out[f.k] !== '' && out[f.k] != null) out[f.k] = Number(out[f.k]);
        });
        return { saves, skills };
    }

    /** Les cases de `box`, rangées comme le fait le SRD, par-dessus `out`. */
    function composer(box, type, out) {
        const { saves, skills } = lireCases(box, type, out);
        if (!out.name) throw new Error('Il faut au moins un nom.');
        // Mises en forme propres à certains types : on range les champs comme
        // le fait le SRD, pour que renderEntry n'ait pas de cas particulier.
        if (type === 'spells') {
            out.paliers = lirePaliers(box);
            out.higher_levels = window.SortsNiveaux.texte(out.paliers);      // en texte aussi : les règles et les packs le lisent ainsi
        }
        if (type === 'feats') out.choix = lireChoix(box);
        if (type === 'equipment') {
            rangerEquipement(out);
        }
        if (type === 'monsters') {
            // Le FP sert aussi à trier et à filtrer (Forme sauvage) : il faut un nombre.
            const [a, b] = String(out.cr_display || '0').replace(',', '.').split('/');
            out.cr = (parseFloat(a) || 0) / (parseFloat(b) || 1);
            delete out.cr_text;
        }
        if (type === 'subclasses' || type === 'subraces') {
            if (!out.parent) throw new Error('Choisis d’abord le parent.');
            const sel = box.querySelector('[data-parent]');
            out.parent_name = sel.options[sel.selectedIndex].text.replace(/ \(perso\)$/, '');
        }
        if (type === 'classes') {
            out.proficiencies = {
                armor: out.armor || '', weapons: out.weapons || '', tools: out.tools || '',
                saves: saves,
                skills: { choose: out.skill_choose || 0, from: skills,
                          text: (out.skill_choose ? out.skill_choose + ' au choix' : '')
                                + (skills.length ? ' parmi : ' + skills.join(', ') : '') }
            };
            out.equipment = { intro: 'Vous débutez avec l’équipement suivant :',
                              items: out.equipment_items || [] };
            out.spellcasting = { type: out.caster || 'none', ability: out.cast_ability || '' };
            ['armor', 'weapons', 'tools', 'skill_choose', 'skill_from', 'equipment_items', 'cast_ability', 'saves']
                .forEach(k => delete out[k]);
            out.level_columns = parseCols(box);
            out.levels = collectLevels(box, out);
            delete out.caster;
        }
        if (type === 'backgrounds' && Array.isArray(out.skills)) {
            out.proficiencies = { skills: out.skills, tools: out.tools || '', languages: out.languages || '' };
            out.ability_scores = [...box.querySelectorAll('[data-score]:checked')].map(el => el.dataset.score);
            out.equipment = { items: out.equipment_items || [] };
            ['equipment_items', 'equipment_text'].forEach(k => delete out[k]);
        }
        return out;
    }
    /** Une création prête à enregistrer, à partir d'un texte lu, sans montrer le formulaire. */
    function fabriquer(type, lu) {
        const e = JSON.parse(JSON.stringify(lu)), form = document.createElement('div'), corps = document.createElement('div');
        form.className = 'hb-form'; form.dataset.type = type; corps.className = 'hb-corps'; form.append(corps);          // les cases cherchent leur formulaire
        aPlat(type, e, true);
        corps.innerHTML = cases(type, e, true);
        wireForm(corps, type);
        return composer(corps, type, e);
    }

    async function annuler(type) {
        if (touche && !await window.Dialogue.confirmer({ titre: 'Partir sans enregistrer ?', message: 'Ce que tu viens d’écrire sera perdu.', confirmer: 'Partir', annuler: 'Rester', danger: true })) return;
        quitter(type);
    }

    async function saveForm(box, type) {
        // On part de l'entrée d'origine : ce que le formulaire ne montre pas (sous-classes
        // d'une classe importée, don d'un historique…) ne doit pas se perdre.
        let out;
        try { out = composer(box, type, editing ? JSON.parse(JSON.stringify(editing.entry)) : {}); }
        catch (e) { msg(e.message, true); return; }
        const futures = editing && editing.isNew && $('hb-futures'), sous = futures ? sousContenu().tout(futures) : [];
        if (!sous) { msg(`Il manque un nom à ${UN[SOUS[type]]}.`, true); return; }

        try {
            const saved = HB().save(type, out);
            // Les sous-races et les sous-classes lues dans le même collage suivent leur race, leur classe.
            if (sous.length) document.getElementById('app-toast-undo')?.classList.remove('is-on');      // trop tard pour « Annuler » un retrait
            sous.forEach(({ type: t, r }) => {
                if (saved.edition) r.edition = saved.edition;
                HB().save(t, t === 'races' ? r : { ...r, parent: saved.id, parent_name: saved.name });
            });
            if (apres) { finir(saved); return; }
            const mere = (A().ici() || {}).mere;
            // Créé depuis une rubrique des règles : on y retourne, sur la nouvelle fiche.
            if (!mere) ranges.clear();
            mot = $('hb-mot').value = '';                // la création qu'on vient d'enregistrer doit se voir dans la liste
            if (retour && !mere) {
                const e = A().ici();
                if (e) await A().reculer(e.n - 1);
                const t = HB().TYPES.find(x => x.id === type) || {};
                retour = false;
                window.RulesPage.revenir(t.cat, t.parent ? out.parent : saved.id, saved.edition);
                if (window.showAppToast) window.showAppToast(`« ${saved.name} » enregistré.`, '#3d7a3d');
                return;
            }
            await quitter(type);
            if (window.showAppToast) window.showAppToast(`« ${saved.name} » enregistré.`, '#3d7a3d');
        } catch (e) {
            msg(e.message, true);
        }
    }

    /** Fabrique levels[] : le squelette officiel (maîtrise, emplacements) plus
     *  ce que l'utilisateur a saisi ; les aptitudes viennent de leur niveau. */
    function collectLevels(box, out) {
        const cols = out.level_columns || [];
        const feats = out.features || [];
        const caster = (out.spellcasting || {}).type;
        const model = tableEmplacements(caster);
        const levels = [];
        for (let lv = 1; lv <= 20; lv++) {
            const m = model ? model.find(x => x.level === lv) : null;
            const mine = feats.filter(f => Number(f.level) === lv);
            const row = {
                level: lv,
                prof_bonus: Math.floor((lv - 1) / 4) + 2,
                features: mine.map(f => f.id),
                feature_labels: mine.map(f => f.name)
            };
            const cs = {};
            cols.forEach(c => {
                const el = box.querySelector(`[data-lvcol="${c.key}"][data-lv="${lv}"]`);
                const v = el && el.value.trim();
                if (v) cs[c.key] = /^\d+$/.test(v) ? Number(v) : v;
            });
            if (caster && caster !== 'none') {
                ['cantrips_known', 'spells_known'].forEach(k => {
                    const el = box.querySelector(`[data-lvnum="${k}"][data-lv="${lv}"]`);
                    const v = el && el.value.trim();
                    if (v) row[k] = /^\d+$/.test(v) ? Number(v) : v;
                });
                if (m && m.spell_slots) row.spell_slots = Object.assign({}, m.spell_slots);
                if (m && m.class_specific && m.class_specific.spell_slots_count != null) {
                    cs.spell_slots_count = m.class_specific.spell_slots_count;
                    cs.slot_level = m.class_specific.slot_level;
                }
            }
            if (Object.keys(cs).length) row.class_specific = cs;
            levels.push(row);
        }
        return levels;
    }

    function msg(text, bad) {
        const el = $('hb-msg');
        if (!el) return;
        el.textContent = text;
        el.className = 'hb-msg' + (bad ? ' is-bad' : ' is-ok');
    }

    // =====================================================
    // Coller un texte : nettoyé, puis rangé dans les cases (coller-texte.js)
    // =====================================================
    function collerPropre(ev) {
        const el = ev.target;
        if (!ev.clipboardData || !el.matches || !el.matches('textarea, input:not([type]), input[type="text"]')) return;
        let t = window.CollerTexte.duPressePapiers(ev.clipboardData);
        if (!t) return;                                        // rien de lisible : le navigateur fait comme d'habitude
        if (el.tagName === 'INPUT') t = t.replace(/\s*\n\s*/g, ' ');
        // Une ligne vide sépare les paragraphes dans la description d'une entrée.
        else if (el.dataset.split === 'para' || el.dataset.nk === 'text') t = t.replace(/\n+/g, '\n\n');
        ev.preventDefault();
        // Cette commande garde l'annulation (Ctrl+Z), contrairement à une écriture directe.
        if (!document.execCommand('insertText', false, t)) {
            el.setRangeText(t, el.selectionStart, el.selectionEnd, 'end');
            el.dispatchEvent(new Event('input', { bubbles: true }));
        }
        // Un sort collé dans sa description : ses niveaux se rangent dans leurs lignes.
        const form = el.closest('.hb-form[data-type="spells"]');
        if (form && el.dataset.k === 'desc' && !lirePaliers(form).length && chercherPaliers(form)) msg('J’ai rangé les niveaux dans « À plus haut niveau ».');
    }

    // Les types que le site sait lire. `repere` : sans aucune de ces cases, ce n'est pas le bon texte.
    const LECTURES = {
        spells: { titre: 'Coller le texte d’un sort', lire: 'lireSort', repere: ['level', 'casting_time', 'duration'],
            aide: 'Copie un sort depuis une page ou un PDF, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un sort. Vérifie que tu as copié aussi le niveau, la portée et la durée.' },
        monsters: { titre: 'Coller le texte d’un monstre', lire: 'lireMonstre', repere: ['ac', 'hp', 'abilities'],
            aide: 'Copie un monstre depuis une page ou un PDF, de son nom jusqu’à sa dernière action, puis colle-le ici.',
            refus: 'Je ne reconnais pas un monstre. Vérifie que tu as copié aussi la classe d’armure et les points de vie.' },
        'classes': { titre: 'Coller le texte d’une classe', lire: 'lireClasse', repere: ['hit_die', 'saves', 'features'],
            aide: 'Copie toute la page d’une classe, avec sa table des niveaux et ses sous-classes, puis colle-la ici.',
            refus: 'Je ne reconnais pas une classe. Vérifie que tu as copié aussi le dé de vie, les maîtrises et les aptitudes.' },
        'subclasses': { titre: 'Coller le texte d’une sous-classe', lire: 'lireSousClasse', repere: ['features'],
            aide: 'Copie une seule sous-classe, de son nom jusqu’à sa dernière aptitude, puis colle-la ici.',
            refus: 'Je ne reconnais pas une sous-classe. Chaque aptitude doit avoir son titre sur une ligne à part.' },
        'races': { titre: 'Coller le texte d’une race', lire: 'lireRace', repere: ['speed', 'traits'],
            aide: 'Copie toute la page d’une race ou d’une espèce, avec ses sous-races et ses tableaux, puis colle-la ici.',
            refus: 'Je ne reconnais pas une race. Vérifie que tu as copié aussi la vitesse, la taille et les traits.' },
        'subraces': { titre: 'Coller le texte d’une sous-race', lire: 'lireSousRace', repere: ['traits'],
            aide: 'Copie une seule sous-race, de son nom jusqu’à son dernier trait, puis colle-la ici.',
            refus: 'Je ne reconnais pas une sous-race. Vérifie que tu as copié aussi ses traits.' },
        'backgrounds': { titre: 'Coller le texte d’un historique', lire: 'lireHistorique', repere: ['skills', 'equipment_items'],
            aide: 'Copie un historique, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un historique. Vérifie que tu as copié aussi les compétences et l’équipement.' },
        'feats': { titre: 'Coller le texte d’un don', lire: 'lireDon', repere: ['desc'],
            aide: 'Copie un don, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Il me faut le nom du don, puis sa description à la ligne.' },
        'magic-items': { titre: 'Coller le texte d’un objet magique', lire: 'lireObjetMagique', repere: ['type', 'rarity'],
            aide: 'Copie un objet magique, de son nom jusqu’à la fin de sa description, puis colle-le ici.',
            refus: 'Je ne reconnais pas un objet magique. Vérifie que tu as copié aussi la ligne du type et de la rareté.' },
        'equipment': { titre: 'Coller le texte d’un objet', lire: 'lireEquipement', repere: [],
            aide: 'Copie une arme, une armure ou un objet : sa fiche, ou sa ligne dans un tableau. Puis colle-le ici.',
            refus: 'Je ne trouve ni prix, ni poids, ni dégâts, ni description. Copie la ligne entière de l’objet.' },
        'masteries': { titre: 'Coller le texte d’une botte d’arme', lire: 'lireBotte', repere: ['desc'],
            aide: 'Copie une botte, de son nom jusqu’à la fin de son effet, puis colle-la ici.',
            refus: 'Il me faut le nom de la botte, puis son effet à la ligne.' },
        'conditions': { titre: 'Coller le texte d’un état', lire: 'lireEtat', repere: ['desc'],
            aide: 'Copie un état, de son nom jusqu’à son dernier effet, puis colle-le ici.',
            refus: 'Il me faut le nom de l’état, puis ses effets à la ligne.' }
    };

    function ouvrirCollage() {
        const type = currentType, L = LECTURES[type];
        editing = null;
        const box = $('hb-editor');
        box.innerHTML = `<div class="hb-form">
            <h2 class="rg-titre">${L.titre}</h2>
            <p class="hb-note">${L.aide}
            Les liens, les petits numéros et les tirets inutiles s’enlèvent tout seuls.
            ${DANS[type] || apres ? '' : 'Tu peux en coller plusieurs à la suite : je les sépare. Si je me trompe, mets une ligne « --- » entre deux fiches.'}</p>
            <div class="hb-autre"><span>Tu préfères tout écrire toi-même ?</span><button type="button" class="bb-btn" id="hb-colle-creer">Créer ${UN[type]}</button></div>
            <textarea class="hb-in hb-ta" id="hb-colle" rows="14" aria-label="Texte à coller"></textarea>
            <div class="hb-actions">
                <button type="button" class="bb-btn bb-btn-plein" id="hb-colle-ok">Remplir les cases</button>
                <button type="button" class="bb-btn" id="hb-colle-non">Annuler</button>
                <span class="hb-msg" id="hb-msg" aria-live="polite"></span>
            </div>
        </div>`;
        montrer(true);
        $('hb-colle-creer').addEventListener('click', () => aller({ vue: 'nouveau' }));
        $('hb-colle-non').addEventListener('click', () => quitter(type));
        $('hb-colle-ok').addEventListener('click', () => {
            const texte = $('hb-colle').value;
            if (!texte.trim()) { msg('Colle d’abord un texte.', true); return; }
            const lireUne = (t) => window.CollerTexte[L.lire](t), bonne = (l) => l.reconnu !== false && !(L.repere.length && L.repere.every(k => l.manque.some(m => m.k === k)));
            // Plusieurs fiches à la suite : on les relit toutes avant d'enregistrer.
            const parts = apres || DANS[type] ? [] : window.ContenuSoin.decouper(type, texte, t => bonne(lireUne(t)));
            if (parts.length > 1) { const lues = parts.map(lireUne).filter(bonne); if (lues.length > 1) { touche = false; E().lot(type, lues); window.scrollTo(0, 0); return; } }
            const lu = lireUne(texte), { entree, manque, note, reconnu } = lu, sousRaces = lu.sousRaces || lu.sousClasses || [];
            if (reconnu === false || (L.repere.length && L.repere.every(k => manque.some(m => m.k === k)))) {
                msg(L.refus, true);
                return;
            }
            const e = A().ici(), p = !apres && e && e.mere && HB().get(DANS[type], e.parent);
            if (p) Object.assign(entree, { parent: p.id }, entree.edition == null ? { edition: p.edition } : {});
            remplir(type, entree);
            const form = box.querySelector('.hb-form');
            form.querySelector('h2').insertAdjacentHTML('afterend', `<p class="hb-colle-bilan">${manque.length
                ? `Cases remplies. Je n’ai pas trouvé ${esc(manque.map(m => m.nom).join(', '))} : regarde les cases entourées.`
                : 'Toutes les cases sont remplies.'} ${note ? esc(note) + ' ' : ''}Relis avant d’enregistrer.</p>`);
            if (sousRaces.length) sousContenu().trouvees($('hb-futures'), sousRaces);
            const corps = form.querySelector('.hb-corps');
            manque.forEach(({ k }) => {
                const cases = { saves: '[data-save]', skills: '[data-skill]' }[k];
                const c = corps.querySelector(`[data-k="${k}"], [data-compo="${k}"], [data-abil="${k}"], [data-named="${k}"] .hb-add`)
                    || (cases && corps.querySelector(cases)?.closest('.hb-field')); if (!c) return;
                c.classList.add('hb-a-voir');
                ['input', 'change', 'click'].forEach(ev => c.addEventListener(ev, () => c.classList.remove('hb-a-voir'), { once: true }));
            });
        });
        $('hb-colle').focus({ preventScroll: true });
    }

    // =====================================================
    // Copier une entrée du SRD comme point de départ
    // =====================================================
    function openDuplicate() {
        const t = HB().TYPES.find(x => x.id === currentType) || {};
        const box = $('hb-editor');
        box.innerHTML = `<div class="hb-form">
            <h2 class="rg-titre">Partir d’un modèle</h2>
            <p class="hb-note">Choisis dans les ${PLURIEL[currentType].toLowerCase()} du site : le formulaire se remplit, et tu changes ce que tu veux. L’original ne bouge pas.</p>
            <div class="hb-field hb-large">
                <label class="hb-lbl" for="hb-dup-q">Son nom</label>
                <input type="search" class="hb-in" id="hb-dup-q" placeholder="Deux lettres suffisent" autocomplete="off">
            </div>
            <div id="hb-dup-res" class="hb-dup-res"></div>
            <div class="hb-actions"><button type="button" class="bb-btn" id="hb-dup-cancel">Annuler</button></div>
        </div>`;
        montrer(true);
        $('hb-dup-cancel').addEventListener('click', () => quitter(currentType));
        let token = 0;
        $('hb-dup-q').addEventListener('input', async (e) => {
            const q = e.target.value.trim();
            const mine = ++token;
            if (q.length < 2) { $('hb-dup-res').innerHTML = ''; return; }
            let res = [];
            try { res = await window.SRD.search(q, { limit: 40, category: t.cat }); }
            catch (err) { $('hb-dup-res').innerHTML = `<p>${esc(err.diagnostic || err.message)}</p>`; return; }
            if (mine !== token) return;
            const wanted = res.filter(r => !r.perso && matchesType(currentType, r));
            $('hb-dup-res').innerHTML = wanted.length
                ? `<ul class="rg-livres">${wanted.map(r => `<li><button type="button" data-id="${esc(r.id)}">${window.Icones.svg(currentType)}<strong>${esc(r.name)}</strong><span>${esc(r.subtitle)}</span></button></li>`).join('')}</ul>`
                : '<p>Aucun résultat.</p>';
            $('hb-dup-res').querySelectorAll('[data-id]').forEach(b =>
                b.addEventListener('click', () => duplicateFrom(t.cat, b.dataset.id)));
        });
        setTimeout(() => $('hb-dup-q').focus(), 50);
    }

    /** Sous-classes et sous-races partagent la catégorie de leur parent :
     *  on les distingue au sous-titre de l'index. */
    function matchesType(type, r) {
        const isSub = /^Sous-/.test(r.subtitle || '');
        if (type === 'subclasses' || type === 'subraces') return isSub;
        if (type === 'classes' || type === 'races') return !isSub;
        return true;
    }

    async function duplicateFrom(cat, id) {
        let src;
        try { src = await window.SRD.entry(cat, id); }
        catch (e) { msg(e.message, true); return; }
        if (!src) return;
        const copy = JSON.parse(JSON.stringify(src));
        delete copy.id; delete copy.source; delete copy._type; delete copy.edition;
        copy.name = (copy.name || '') + ' (variante)';
        // Les sous-entrées se créent séparément : on ne les recopie pas.
        delete copy.subclasses; delete copy.subraces;
        if (currentType === 'classes') flattenClass(copy);
        if (currentType === 'subclasses' || currentType === 'subraces') {
            copy.parent = src.parent || '';
            copy.parent_name = src.parent_name || '';
        }
        remplir(currentType, copy);
    }

    // ---------- Équipement : du formulaire (à plat, en français) aux données ----------
    // La fiche reconnaît une arme ou une armure à des mots-clés anglais communs aux
    // deux éditions ; on écrit en français, la traduction se fait ici.
    const enFrancais = (table, v) => (window.SRDAuto && window.SRDAuto[table][v]) || v;
    function enCle(table, texte) {
        const net = (s) => window.SRD.fold(String(s)).replace(/^(a|de|d)\s+|^d['’]/, '').replace(/s$/, '').trim();
        const hit = Object.entries((window.SRDAuto || {})[table] || {}).find(([k, fr]) => k === texte || net(fr) === net(texte));
        return hit ? hit[0] : texte;
    }
    function aplatirEquipement(e) {
        if (!e.category) e.category = e.damage ? 'weapon' : e.armor_class ? 'armor' : 'adventuring-gear';
        if (e.damage) { e.damage_dice = e.damage.dice; e.damage_type = enFrancais('DMG_FR', e.damage.type); }
        e.properties = (e.properties || []).map(p => enFrancais('PROP_FR', p));
        const portee = e.throw_range_m || e.range_m || {};
        e.range_normal = portee.normal; e.range_long = portee.long;
        e.ac_base = (e.armor_class || {}).base;
    }
    function rangerEquipement(o) {
        const arme = o.category === 'weapon', armure = o.category === 'armor';
        const { damage_dice, damage_type, range_normal, range_long, ac_base } = o;
        const props = (o.properties || []).map(p => enCle('PROP_FR', p));
        // Ce qui dépend du genre est refait de zéro, textes déjà rédigés compris.
        ['damage', 'range_m', 'throw_range_m', 'armor_class', 'armor_class_text', 'properties_text', 'mastery_name',
            'damage_dice', 'damage_type', 'range_normal', 'range_long', 'ac_base'].forEach(k => delete o[k]);
        if (arme) {
            o.properties = props;
            if (damage_dice) o.damage = { dice: damage_dice, type: enCle('DMG_FR', damage_type || '') };
            const portee = range_normal ? Object.assign({ normal: range_normal }, range_long ? { long: range_long } : {}) : null;
            // Une arme de corps à corps « lancer » garde son allonge ; sa portée est celle du jet.
            if (portee && props.includes('thrown') && o.weapon_range === 'Melee') { o.range_m = { normal: 1.5 }; o.throw_range_m = portee; }
            else if (portee) o.range_m = portee;
            const botte = [...BOTTES, ...HB().list('masteries').map(b => [b.id, b.name])].find(x => x[0] === o.mastery);
            if (botte) o.mastery_name = botte[1]; else delete o.mastery;
        } else ['weapon_category', 'weapon_range', 'versatile_damage', 'properties', 'mastery'].forEach(k => delete o[k]);
        if (armure) {
            const bouclier = o.armor_category === 'Shield';
            o.armor_class = { base: ac_base != null ? ac_base : (bouclier ? 2 : 10), dex_bonus: /Light|Medium/.test(o.armor_category) };
            if (o.armor_category === 'Medium') o.armor_class.max_bonus = 2;
        } else ['armor_category', 'str_minimum', 'stealth_disadvantage'].forEach(k => delete o[k]);
    }

    function aplatirHistorique(e) {
        const p = e.proficiencies || {};
        if (!e.skills) e.skills = p.skills || [];
        e.equipment_items = window.EquipementDepart.lignes((e.equipment || {}).items || e.equipment_text);
        if (!e.tools) e.tools = p.tools || '';
        if (!e.languages) e.languages = p.languages || '';
    }

    /** Remet les champs imbriqués du SRD à plat, comme les attend le formulaire. */
    function flattenClass(c) {
        const p = c.proficiencies || {};
        c.armor = p.armor || ''; c.weapons = p.weapons || ''; c.tools = p.tools || '';
        c.saves = p.saves || [];
        c.skill_choose = (p.skills || {}).choose || 0;
        c.skill_from = (p.skills || {}).from || [];
        c.equipment_items = window.EquipementDepart.lignes((c.equipment || {}).items);
        c.caster = (c.spellcasting || {}).type || 'none';
        c.cast_ability = (c.spellcasting || {}).ability || '';
    }

    // =====================================================
    /** `action` : 'nouveau', 'coller' ou 'modifier' (avec `id`), pour arriver droit au but.
     *  `options` : { parent, apres } — apres(entrée ou null) reprend la main quand le formulaire est fini. */
    function open(fromScreen, type, action, id, options) {
        build();
        apres = (options && options.apres) || null;
        document.body.classList.toggle('hb-seul', !!apres);
        lastScreen = fromScreen || 'rules-screen';
        window.navTo('homebrew-screen');
        document.dispatchEvent(new CustomEvent('contenu-ouvert'));
        // La page a été rechargée, ou son adresse ouverte directement : on reprend au même écran.
        const e = !apres && !type && !action && A().lue();
        if (e && A().ici()) { retour = false; afficher(A().ici()); return; }
        if (e) A().nettoyer();
        ranges.clear();
        const but = e || { type: type || currentType, vue: action || 'liste', id, parent: (options || {}).parent };
        retour = !!action;
        openType(but.type);
        if (e && e.vue !== 'liste') aller({ type: but.type, vue: 'liste' });
        aller(but);
        if (action === 'nouveau') $('hb-editor').querySelector('[data-k="name"]')?.focus({ preventScroll: true });
    }

    window.Homebrew = { open };
})();
