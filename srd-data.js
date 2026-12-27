// =====================================================
// SRD — accès aux règles (chargement à la demande + cache hors ligne)
//
// Rien n'est téléchargé au démarrage du site. L'index de recherche (~320 Ko)
// n'arrive qu'à la première recherche ; une fiche complète (ex. les 317
// monstres) qu'à la première consultation de sa catégorie. Tout ce qui a été
// chargé une fois reste disponible hors connexion via l'API Cache.
//
// Données : SRD 5.1 (édition 2014) et SRD 5.2.1 (édition 2024), versions
// françaises officielles de Wizards of the Coast, sous licence CC-BY-4.0.
// La 2024 est régénérée par tools/srd/build_2024.py.
//
// Le CONTENU PERSONNEL (§ « Contenu personnel » plus bas) se greffe ici, et
// nulle part ailleurs : index(), category() et entry() renvoient les entrées
// du joueur mêlées à celles du SRD, avec la même forme. La page Règles, la
// loupe et l'autocomplétion en profitent sans une ligne de code spécifique.
// =====================================================
(function () {
    'use strict';

    const CACHE_NAME = 'srd-data-v4';
    // L'ancienne réserve hors connexion contenait encore les classes et les sorts.
    try { if ('caches' in window) ['srd-data-v1', 'srd-data-v2', 'srd-data-v3'].forEach(n => caches.delete(n).catch(() => {})); } catch (e) {}

    // Le site livre les règles, les états, l'équipement, les objets magiques et les monstres
    // du document officiel gratuit (SRD). Le reste vient des joueurs (« Mon contenu ») :
    // pour ces catégories, aucun fichier à télécharger.
    const APPORTE_PAR_LES_JOUEURS = new Set(['classes', 'races', 'backgrounds', 'feats', 'spells']);
    const memory = new Map();          // url -> données déjà analysées
    const inflight = new Map();        // url -> promesse en cours (évite les doublons)

    // L'édition choisie sur la page Règles vaut pour tout le site (loupe de la
    // fiche, autocomplétion, montée de niveau) : on la relit dès le chargement,
    // sinon ces écrans garderaient l'édition par défaut tant que la page Règles
    // n'est pas ouverte. Par défaut : 2024, les règles de la fiche imprimable et
    // des bottes d'arme. Un joueur qui a choisi 2014 le garde.
    const EDITIONS = ['2014', '2024'];
    let edition = '2024';
    try {
        const saved = localStorage.getItem('dnd-srd-edition');
        if (EDITIONS.includes(saved)) edition = saved;
    } catch (e) {}
    let lang = 'fr';
    const base = () => `data/srd/${edition}/${lang}/`;

    async function fromCache(url) {
        if (!('caches' in window)) return null;
        try {
            const c = await caches.open(CACHE_NAME);
            const r = await c.match(url);
            return r ? await r.json() : null;
        } catch (e) { return null; }
    }

    async function toCache(url, response) {
        if (!('caches' in window)) return;
        try { (await caches.open(CACHE_NAME)).put(url, response); } catch (e) {}
    }

    // Réseau d'abord, cache en secours : les données sont figées, mais on veut
    // profiter d'une mise à jour du fichier sans vider le cache à la main.
    function load(url) {
        if (memory.has(url)) return Promise.resolve(memory.get(url));
        if (inflight.has(url)) return inflight.get(url);

        const p = (async () => {
            try {
                const res = await fetch(url, { cache: 'no-cache' });
                if (!res.ok) throw new Error('HTTP ' + res.status);
                toCache(url, res.clone());
                const data = await res.json();
                memory.set(url, data);
                return data;
            } catch (err) {
                const cached = await fromCache(url);
                if (cached) { memory.set(url, cached); return cached; }
                // Message actionnable : un « 404 » brut ne dit pas quoi corriger.
                const e = new Error(err.message);
                e.url = url;
                e.diagnostic = /404/.test(err.message)
                    ? `Le fichier « ${url} » est introuvable sur le serveur.
`
                      + `Le dossier data/ n'a probablement pas été téléversé avec le site : `
                      + `vérifie qu'il est bien présent à côté d'index.html.`
                    : (location.protocol === 'file:'
                        ? `Le site est ouvert en file:// — le navigateur y bloque le chargement des données. `
                          + `Lance serve.ps1 puis ouvre http://localhost:8123.`
                        : `Impossible de charger « ${url} » (${err.message}).`);
                throw e;
            } finally {
                inflight.delete(url);
            }
        })();
        inflight.set(url, p);
        return p;
    }

    const fold = (s) => String(s || '').normalize('NFD')
        .replace(/[̀-ͯ]/g, '').toLowerCase();

    const CATEGORIES = [
        { id: 'spells',      label: 'Sorts',           icon: '✨' },
        { id: 'monsters',    label: 'Monstres',        icon: '🐉' },
        { id: 'magic-items', label: 'Objets magiques', icon: '💎' },
        { id: 'equipment',   label: 'Équipement',      icon: '🎒' },
        { id: 'masteries',   label: 'Bottes d’armes',  icon: '⚔️' },
        { id: 'rules',       label: 'Règles',          icon: '📖' },
        { id: 'classes',     label: 'Classes',         icon: '⚔️' },
        { id: 'races',       label: 'Races',           icon: '🧝' },
        { id: 'conditions',  label: 'États',           icon: '🌀' },
        { id: 'backgrounds', label: 'Historiques',     icon: '📜' },
        { id: 'feats',       label: 'Dons',            icon: '⭐' }
    ];
    const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
    // La 2024 parle d'« espèces » là où la 2014 parlait de « races ».
    const LABEL_2024 = { races: 'Espèces' };
    const categoryLabel = (id) => (edition === '2024' && LABEL_2024[id])
        || (CAT_BY_ID[id] || {}).label || id;

    // =====================================================
    // Contenu personnel (« homebrew »)
    //
    // Vit dans le navigateur et le compte du joueur, JAMAIS dans data/ : le SRD
    // ne publie qu'une sous-classe par classe, un historique et un don, le reste
    // appartient au Manuel des Joueurs et n'est pas redistribuable. Chacun
    // saisit ici ce qu'il possède, pour sa table.
    //
    // Stockage : clé globale `dnd-homebrew`, partagée par tous les personnages
    // du compte. Hors de `memory`, que setEdition/setLang vident.
    // =====================================================
    const HB_KEY = 'dnd-homebrew';
    const HB_PREFIX = 'perso-';

    // Chaque type d'entrée créable, et la catégorie SRD dans laquelle il se fond.
    const HOMEBREW_TYPES = [
        { id: 'classes',     cat: 'classes',     label: 'Classe',        icon: '⚔️' },
        { id: 'subclasses',  cat: 'classes',     label: 'Sous-classe',   icon: '⚔️', parent: 'classes' },
        { id: 'races',       cat: 'races',       label: 'Race',          icon: '🧝' },
        { id: 'subraces',    cat: 'races',       label: 'Sous-race',     icon: '🧝', parent: 'races' },
        { id: 'backgrounds', cat: 'backgrounds', label: 'Historique',    icon: '📜' },
        { id: 'feats',       cat: 'feats',       label: 'Don',           icon: '⭐' },
        { id: 'spells',      cat: 'spells',      label: 'Sort',          icon: '✨' },
        { id: 'magic-items', cat: 'magic-items', label: 'Objet magique', icon: '💎' },
        { id: 'equipment',   cat: 'equipment',   label: 'Équipement',    icon: '🎒' },
        { id: 'masteries',   cat: 'masteries',   label: 'Botte d’arme',  icon: '⚔️' },
        { id: 'monsters',    cat: 'monsters',    label: 'Monstre',       icon: '🐉' },
        { id: 'conditions',  cat: 'conditions',  label: 'État',          icon: '🌀' }
    ];
    const HB_BY_TYPE = Object.fromEntries(HOMEBREW_TYPES.map(t => [t.id, t]));
    // Types dont les entrées s'affichent d'elles-mêmes dans une catégorie
    // (les sous-classes et sous-races, elles, vivent dans leur parent).
    const HB_MAIN = HOMEBREW_TYPES.filter(t => !t.parent);
    const HB_SUB = HOMEBREW_TYPES.filter(t => t.parent);

    let hb = null;

    /** Ce qu'un collage laisse de travers : « Amis|Faux amis » (deux noms), « ??de » (un signe perdu). */
    function hbPropre(e) {
        if (!e || typeof e !== 'object') return e;
        const t = JSON.stringify(e);
        if (t.includes('??')) e = JSON.parse(t.replace(/(^|[ "’'(])\?\?(?=\p{L})/gu, '$1'));
        const noms = String(e.name || '').split('|').map(x => x.trim()).filter(Boolean);
        return noms.length > 1 ? Object.assign({}, e, { name: noms[0], autre_nom: noms.slice(1).join(' ou ') }) : e;
    }

    function hbAll() {
        if (hb) return hb;
        let raw = null;
        try { raw = JSON.parse(localStorage.getItem(HB_KEY) || 'null'); } catch (e) { raw = null; }
        hb = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
        HOMEBREW_TYPES.forEach(t => { hb[t.id] = Array.isArray(hb[t.id]) ? hb[t.id].map(hbPropre) : []; });
        return hb;
    }

    function hbPersist() {
        try {
            localStorage.setItem(HB_KEY, JSON.stringify(hbAll()));
        } catch (e) {
            if (window.DBQuota) window.DBQuota();
            throw new Error('Mémoire du navigateur pleine : le contenu n’a pas pu être enregistré.');
        }
        document.dispatchEvent(new CustomEvent('srd-homebrew-change'));
    }

    // Une autre fenêtre a changé « Mon contenu » : notre copie en mémoire ne vaut plus.
    window.addEventListener('storage', (e) => {
        if (e.key !== HB_KEY) return;
        hb = null;
        document.dispatchEvent(new CustomEvent('srd-homebrew-change'));
    });

    function hbSlug(name) {
        const s = fold(name).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        return s || 'entree';
    }

    /** Identifiant unique, toujours préfixé : aucune collision possible avec le SRD. */
    function hbNewId(type, name) {
        const list = hbAll()[type] || [];
        const root = HB_PREFIX + hbSlug(name);
        let id = root, n = 2;
        while (list.some(e => e.id === id)) id = root + '-' + (n++);
        return id;
    }

    /** Une création vaut pour une édition ; sans précision (anciennes créations), pour les deux. */
    const hbIci = (e) => !e.edition || e.edition === edition;

    const isHb = (id) => String(id || '').startsWith(HB_PREFIX);

    /** Sous-titre affiché dans les listes et la recherche. */
    function hbSubtitle(type, e) {
        const t = HB_BY_TYPE[type] || {};
        if (t.parent) return `${t.label} · ${e.parent_name || '?'}`;
        if (type === 'spells') {
            const lv = Number(e.level) || 0;
            return (lv ? `Sort de niveau ${lv}` : 'Sort mineur') + (e.school ? ` · ${e.school}` : '');
        }
        if (type === 'monsters') return [e.size, e.type].filter(Boolean).join(' ') || 'Monstre';
        if (type === 'magic-items') return [e.type, e.rarity].filter(Boolean).join(' · ') || 'Objet magique';
        if (type === 'equipment') return e.type || 'Équipement';
        if (type === 'feats') return window.Dons.nommer(window.Dons.categorie(e)) || 'Don';
        return t.label || '';
    }

    function hbSnippet(e) {
        const src = Array.isArray(e.desc) ? e.desc.join(' ')
                  : (e.desc || (Array.isArray(e.text) ? e.text.join(' ') : e.text) || '');
        return String(src).slice(0, 110);
    }

    /** Entrées perso à la forme compacte de l'index — `f` est obligatoire,
     *  une entrée sans lui serait invisible à la recherche. */
    function hbIndexEntries() {
        const all = hbAll(), out = [];
        HOMEBREW_TYPES.forEach(t => {
            (all[t.id] || []).filter(hbIci).forEach(e => {
                const s = hbSubtitle(t.id, e);
                out.push({ i: e.id, n: e.name, c: t.cat, s, t: hbSnippet(e),
                           f: fold([e.name, e.autre_nom, s].filter(Boolean).join(' ')), p: 1, ...(e.autre_nom ? { a: e.autre_nom } : {}), ...(t.parent ? { sous: 1 } : {}) });
            });
        });
        return out;
    }

    /** Sous-classes / sous-races rattachées à une entrée. Le lien se fait par
     *  identifiant ; si le parent d'origine n'existe pas ici (ancienne classe du site,
     *  fichier venu d'ailleurs), on se rabat sur son nom. */
    function hbChildrenOf(cat, parentId, parentName) {
        const sub = HB_SUB.find(t => t.cat === cat);
        if (!sub) return [];
        const parents = new Set(HOMEBREW_TYPES.filter(t => t.cat === cat && !t.parent)
            .flatMap(t => (hbAll()[t.id] || []).map(e => e.id)));
        const nom = fold(parentName || '');
        return (hbAll()[sub.id] || []).filter(e => hbIci(e) && (e.parent === parentId
            || (!!nom && !parents.has(e.parent) && fold(e.parent_name || '') === nom)));
    }

    /** Greffe les enfants perso sur une entrée du SRD, sans toucher au cache. */
    function withHbChildren(cat, e) {
        if (!e) return e;
        const kids = hbChildrenOf(cat, e.id, e.name);
        if (!kids.length) return e;
        const key = cat === 'races' ? 'subraces' : 'subclasses';
        return Object.assign({}, e, { [key]: (e[key] || []).concat(kids) });
    }

    function hbFind(cat, id) {
        const all = hbAll();
        for (const t of HOMEBREW_TYPES) {
            if (t.cat !== cat) continue;
            const hit = (all[t.id] || []).find(e => e.id === id);
            if (hit) return Object.assign({}, hit, { source: 'perso', _type: t.id });
        }
        return null;
    }

    const HOMEBREW = {
        TYPES: HOMEBREW_TYPES,
        all: () => hbAll(),
        list: (type) => (hbAll()[type] || []).slice(),
        get: (type, id) => (hbAll()[type] || []).find(e => e.id === id) || null,
        newId: hbNewId,
        isPerso: isHb,
        subtitle: hbSubtitle,
        /** Crée ou remplace une entrée. Renvoie l'entrée enregistrée. */
        save(type, entry) {
            if (!HB_BY_TYPE[type]) throw new Error('Type inconnu : ' + type);
            const list = hbAll()[type];
            const e = hbPropre(Object.assign({}, entry, { source: 'perso' }));
            if (!e.name || !String(e.name).trim()) throw new Error('Il faut au moins un nom.');
            e.name = String(e.name).trim();
            if (!e.id) e.id = hbNewId(type, e.name);
            e.modifie = new Date().toISOString();            // pour ranger par date dans « Mon contenu »
            const i = list.findIndex(x => x.id === e.id);
            // L'autre nom n'a sa case que dans le formulaire des sorts : ailleurs, on le garde.
            if (i >= 0 && type !== 'spells' && list[i].autre_nom && !e.autre_nom) e.autre_nom = list[i].autre_nom;
            if (i >= 0) list[i] = e; else list.push(e);
            hbPersist();
            return e;
        },
        remove(type, id) {
            const list = hbAll()[type];
            const i = list.findIndex(e => e.id === id);
            if (i < 0) return null;
            const [gone] = list.splice(i, 1);
            hbPersist();
            return gone;
        },
        /** Oublie la copie en mémoire et relit le navigateur (contenu-compte.js). */
        relire(sansLeDire) {
            hb = null;
            if (!sansLeDire) document.dispatchEvent(new CustomEvent('srd-homebrew-change'));
        },
        /** Plusieurs changements d'un coup : [{ type, id, entree }], sans entrée = à retirer, sans id = nouvelle. */
        appliquer(changements) {
            changements.forEach(({ type, id, entree }) => {
                if (!HB_BY_TYPE[type]) return;
                const list = hbAll()[type], i = list.findIndex(x => x.id === id);
                if (!entree) { if (i >= 0) list.splice(i, 1); return; }
                const e = Object.assign({}, hbPropre(entree), { source: 'perso', id: id || hbNewId(type, entree.name) });
                if (i >= 0) list[i] = e; else list.push(e);
            });
            try { hbPersist(); } catch (e) { hb = null; throw e; }
        },
        /** Réinsère une entrée supprimée à sa place (annulation). */
        restore(type, entry, index) {
            const list = hbAll()[type];
            list.splice(Math.max(0, Math.min(index, list.length)), 0, entry);
            hbPersist();
        },
        indexOf(type, id) {
            return (hbAll()[type] || []).findIndex(e => e.id === id);
        },
        count() {
            return HOMEBREW_TYPES.reduce((n, t) => n + (hbAll()[t.id] || []).length, 0);
        },
        exportText() {
            return JSON.stringify({
                format: 'bones-and-blades/homebrew', version: 1,
                exported: new Date().toISOString(),
                content: hbAll()
            }, null, 1);
        },
        /** Import d'un fichier exporté. `mode` : 'merge' (défaut) ou 'replace' ;
         *  `ed` : l'édition donnée aux entrées qui n'en ont pas.
         *  Renvoie le nombre d'entrées ajoutées / remplacées. */
        importText(text, mode, ed) {
            let data;
            try { data = JSON.parse(text); }
            catch (e) { throw new Error('Ce fichier n’est pas du JSON valide.'); }
            const content = (data && data.content) || data;
            if (!content || typeof content !== 'object') throw new Error('Fichier illisible.');
            const known = HOMEBREW_TYPES.filter(t => Array.isArray(content[t.id]));
            if (!known.length) throw new Error('Aucun contenu personnel reconnu dans ce fichier.');
            if (mode === 'replace') { hb = null; hbAll(); HOMEBREW_TYPES.forEach(t => { hb[t.id] = []; }); }
            let added = 0, replaced = 0;
            known.forEach(t => {
                const list = hbAll()[t.id];
                content[t.id].forEach(raw => {
                    if (!raw || !raw.name) return;
                    const e = Object.assign({}, raw, { source: 'perso' });
                    if (ed && !e.edition) e.edition = ed;
                    if (!isHb(e.id)) e.id = hbNewId(t.id, e.name);
                    const i = list.findIndex(x => x.id === e.id);
                    if (i >= 0) { list[i] = e; replaced++; } else { list.push(e); added++; }
                });
            });
            hbPersist();
            return { added, replaced };
        }
    };

    // =====================================================
    // Lecture — SRD + contenu personnel
    // =====================================================

    /** Recherche dans l'index léger. Retourne au plus `limit` résultats,
     *  les correspondances en début de nom d'abord. */
    async function search(query, opts) {
        const o = opts || {};
        const q = fold(query).trim();
        if (q.length < 2) return [];
        const idx = await index();
        const cat = o.category;
        const out = [];
        for (const e of idx) {
            if (cat && e.c !== cat) continue;
            const pos = e.f.indexOf(q);
            if (pos === -1) continue;
            out.push({ entry: e, rank: pos === 0 ? 0 : (e.f[pos - 1] === ' ' ? 1 : 2) });
            if (out.length > 600) break;
        }
        out.sort((a, b) => a.rank - b.rank || a.entry.n.localeCompare(b.entry.n, 'fr'));
        return out.slice(0, o.limit || 40).map(r => decorate(r.entry));
    }

    function decorate(e) {
        const c = CAT_BY_ID[e.c] || { label: e.c, icon: '📄' };
        return { id: e.i, name: e.n, category: e.c, categoryLabel: categoryLabel(e.c) || c.label,
                 icon: c.icon, subtitle: e.s || '', snippet: e.t || '',
                 perso: !!e.p };
    }

    let lastIndex = null;              // dernier index chargé, pour les liens croisés

    async function index() {
        const srd = (await load(base() + 'index.json')).entries;
        lastIndex = srd;
        lecteur = undefined;            // l'index a pu changer d'édition
        return srd.concat(hbIndexEntries());
    }

    /** Fiche complète d'une catégorie (télécharge le fichier une seule fois). */
    async function category(cat) {
        // Les bottes d'armes n'existent qu'en 5.5e.
        const d = APPORTE_PAR_LES_JOUEURS.has(cat) || (cat === 'masteries' && edition === '2014') ? {} : await load(base() + cat + '.json');
        const srd = d.entries || d.sections || [];
        if (cat === 'rules') return srd;
        const mine = HB_MAIN.filter(t => t.cat === cat)
            .flatMap(t => (hbAll()[t.id] || []).filter(hbIci).map(e => withHbChildren(cat, Object.assign({}, e, { source: 'perso' }))));
        return srd.map(e => withHbChildren(cat, e)).concat(mine);
    }

    /** Une entrée complète, par catégorie + identifiant.
     *  Le contenu personnel est consulté en premier : ses identifiants sont
     *  préfixés, il n'y a donc jamais d'ambiguïté. */
    async function entry(cat, id) {
        const mine = hbFind(cat, id);
        if (mine) {
            if (mine._type === 'classes' || mine._type === 'races') return withHbChildren(cat, mine);
            return mine;
        }
        const list = await category(cat);
        if (cat === 'rules') {
            let found = null;
            (function walk(nodes) {
                for (const n of nodes) {
                    if (found) return;
                    if (n.id === id) { found = n; return; }
                    walk(n.children || []);
                }
            })(list);
            return found;
        }
        const direct = list.find(e => e.id === id);
        if (direct) return direct;
        // sous-classes et sous-races vivent dans leur parent
        for (const e of list) {
            const sub = (e.subclasses || []).find(s => s.id === id)
                     || (e.subraces || []).find(s => s.id === id);
            if (sub) return Object.assign({}, sub, { parent: e.id, parent_name: e.name });
        }
        return null;
    }

    // ---------- Progression : ce qui se débloque à quel niveau ----------
    // Utilisé par l'assistant de création et par le bouton de montée de niveau.
    // Ces deux-là ne doivent RIEN savoir de la provenance des données : une
    // classe créée dans l'éditeur se comporte exactement comme une officielle,
    // parce qu'elle a la même forme.

    /** Retrouve une classe d'après le texte libre saisi sur la fiche
     *  (« Guerrier », « Guerrier 3 / Roublard 2 »…). SRD et perso confondus. */
    async function classByName(name) {
        const q = fold(name).trim();
        if (!q) return null;
        let list;
        try { list = await category('classes'); } catch (e) { return null; }
        let best = null, bestLen = 0;
        for (const c of list) {
            const f = fold(c.name);
            if (f && q.includes(f) && f.length > bestLen) { best = c; bestLen = f.length; }
        }
        return best;
    }

    /** Sous-classe d'une classe donnée, d'après le texte saisi. */
    function subclassByName(cls, name) {
        const q = fold(name).trim();
        if (!cls || !q) return null;
        let best = null, bestLen = 0;
        for (const s of (cls.subclasses || [])) {
            const f = fold(s.name);
            if (f && (q.includes(f) || f.includes(q)) && f.length > bestLen) { best = s; bestLen = f.length; }
        }
        return best;
    }

    /** Ce que la classe apporte à un niveau donné : ligne de la table de
     *  progression + aptitudes résolues (nom et texte complets). */
    function levelInfo(cls, level, subclass) {
        if (!cls) return null;
        const lv = Number(level) || 1;
        const row = (cls.levels || []).find(r => r.level === lv) || null;
        const byId = new Map((cls.features || []).map(f => [f.id, f]));
        const seen = new Set();
        const features = [];
        // D'abord les aptitudes nommées par la table (elles sont dans l'ordre),
        // puis celles qui portent simplement `level` — une classe perso peut
        // n'avoir que ça.
        (row ? row.features || [] : []).forEach((id, i) => {
            // Deux aptitudes maison du même nom partagent leur identifiant : celle du
            // niveau demandé passe d'abord.
            const f = (cls.features || []).find(x => x.id === id && Number(x.level) === lv) || byId.get(id);
            const label = (row.feature_labels || [])[i] || (f && f.name) || id;
            if (seen.has(label)) return;
            seen.add(label);
            features.push({ name: label, text: f ? f.text : [], id, from: cls.name,
                            options: (f && f.options) || null });
        });
        (cls.features || []).forEach(f => {
            const hit = (f.levels || (f.level ? [f.level] : [])).includes(lv);
            if (!hit || seen.has(f.name)) return;
            seen.add(f.name);
            features.push({ name: f.name, text: f.text, id: f.id, from: cls.name,
                            options: f.options || null });
        });
        (subclass ? subclass.features || [] : []).forEach(f => {
            if (Number(f.level) !== lv) return;
            features.push({ name: f.name, text: f.text, id: f.id, from: subclass.name,
                            subclass: true, options: f.options || null });
        });
        return {
            level: lv,
            prof_bonus: row && row.prof_bonus != null ? row.prof_bonus : Math.floor((lv - 1) / 4) + 2,
            spell_slots: (row && row.spell_slots) || null,
            class_specific: (row && row.class_specific) || null,
            cantrips_known: row ? row.cantrips_known : undefined,
            spells_known: row ? row.spells_known : undefined,
            features
        };
    }

    /** Les sorts qu'une classe peut apprendre, jusqu'à un rang donné.
     *  L'identifiant est le même des deux côtés (« wizard ») : chaque sort
     *  déclare les listes auxquelles il appartient. Un sort perso qui ne
     *  déclare aucune classe est toujours proposé — son auteur est le seul à
     *  savoir à qui il appartient, on ne le lui cache pas. */
    async function spellsForClass(classId, maxRank) {
        if (!classId) return [];
        const max = (maxRank == null) ? 9 : Number(maxRank);
        let list;
        try { list = await category('spells'); } catch (e) { return []; }
        // Un sort maison range souvent la classe par son NOM (« Magicien »), les règles
        // par son identifiant (« wizard ») : on accepte les deux.
        let nom = '';
        try { nom = fold(((await category('classes')).find(c => c.id === classId) || {}).name || ''); } catch (e) {}
        return list
            .filter(s => {
                if ((Number(s.level) || 0) > max) return false;
                const cl = s.classes;
                if (!Array.isArray(cl) || !cl.length) return s.source === 'perso';
                return cl.some(x => x === classId || (!!nom && fold(x) === nom));
            })
            .sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0)
                         || String(a.name || '').localeCompare(String(b.name || ''), 'fr'));
    }

    // ---------- Rendu d'une entrée, formaté par catégorie ----------
    // Vit ici (et non dans script.js) pour être disponible sur les trois écrans :
    // accueil, page Règles et fiche de personnage.
    const esc = window.Outils.esc;

    // ---------- Liens croisés ----------
    // Un sort cité dans une aptitude, un état cité dans l'action d'un monstre :
    // le nom devient cliquable vers sa fiche. La détection se fait sur l'index
    // déjà chargé — jamais de requête réseau au moment du rendu, et si l'index
    // n'est pas là, le texte reste simplement du texte.
    // Ce qui compte comme une citation : voir liens-textes.js.
    const LIES = ['spells', 'feats', 'conditions', 'magic-items', 'equipment', 'classes', 'races', 'backgrounds', 'monsters'];
    let lecteur;                                   // undefined : à construire

    function construireLecteur() {
        // L'index n'a pas encore servi : on le charge en tâche de fond, le prochain rendu
        // aura tous ses liens. En attendant, « Mon contenu » est déjà là.
        if (!lastIndex) index().then(() => document.dispatchEvent(new CustomEvent('srd:noms'))).catch(() => {});
        const noms = hbIndexEntries().concat(lastIndex || []).filter(e => LIES.includes(e.c)).flatMap(e => [e.n].concat(e.a ? e.a.split(' ou ') : []).map(nom => ({ cat: e.c, id: e.i, nom })));
        lecteur = window.LiensTextes.lecteur(noms);
    }
    /** Un texte brut en HTML, les noms reconnus en liens. `quoi` : la catégorie, quand on la sait (le don d'un historique). */
    function relier(s, quoi) {
        const t = String(s == null ? '' : s);
        if (!t || t.length > 20000) return esc(t);
        if (!lecteur) construireLecteur();
        return window.LiensTextes.relier(t, lecteur(t, { sauf: renderSkipNom, quoi }).filter(l => l.id !== renderSkipId), esc,
            (l, dit) => `<a href="${esc(versFiche(l.cat, l.id))}" class="rw-link rw-xref" data-cat="${l.cat}" data-id="${esc(l.id)}">${dit}</a>`);
    }

    /** L'adresse d'une fiche : un clic l'ouvre sur place, la molette dans un nouvel onglet. */
    const versFiche = (cat, id) => window.Adresses ? window.Adresses.lien(window.Adresses.fiche(cat, id, edition)) : '#';
    let renderSkipId = null, renderSkipNom = '';   // une fiche ne se cite pas elle-même
    const txt = (s) => relier(s);

    // Un texte collé n'a plus ses mises en forme : on retrouve ses petits titres. « Vitesse d'escalade. Vous… » en tête d'un
    // paragraphe, ou « Sort accéléré » seul sur sa ligne avant un texte. Une vraie phrase courte (« Vous volez. ») n'en est pas un.
    let colle = false;                              // la fiche en cours est une création
    const PHRASE = /^(?:vous|il|elle|ils|elles|on|ce|cette|cet|ces|si|quand|lorsque|votre|vos|choisissez|lancez|ajoutez|consultez)(?![\p{L}’'-])|(?<![\p{L}-])(?:vous|demeure|animent|est|sont|a|ont|peut|peuvent|pouvez|devez|doit|êtes|avez|gagnez|subit)(?![\p{L}’'-])/iu;
    const petit = (t) => t.split(/\s+/).length <= 7 && !PHRASE.test(t);
    function paragraphe(t, suite, debut = '') {
        const s = String(t == null ? '' : t).trim();
        if (colle && !debut) {
            if (/^VOIR TOU(?:TE)?S LES /.test(s)) return '';          // un bouton du site d'où vient le texte
            const m = s.match(/^(\p{Lu}[^.:!?|•]{1,48})\.\s+(?=[\p{Lu}«])/u);
            if (m && petit(m[1])) return `<p><b class="rw-petit">${esc(m[1])}.</b> ${txt(s.slice(m[0].length))}</p>`;
            if (/^\p{Lu}[^.:;!?|•]{1,44}$/u.test(s) && petit(s) && String(suite || '').length > 45) return `<h6 class="rw-petit-titre">${esc(s)}</h6>`;
        }
        return `<p>${debut}${txt(t)}</p>`;
    }
    const P = (arr) => (Array.isArray(arr) ? arr : (arr ? [arr] : []))
        .some(t => String(t).includes('|')) ? morceaux(arr) : [arr || []].flat().map((t, i, l) => paragraphe(t, l[i + 1])).join('');
    /** Des paragraphes et les tableaux collés dedans (« Airain | Feu »). `debut` : ce qui ouvre le premier paragraphe. */
    const morceaux = (arr, debut = '') => { let d = debut; const h = window.LiensTextes.blocs(arr).filter(b => b.texte == null || b.texte.trim()).map((b, i, l) => { const x = d; d = ''; return b.texte != null ? paragraphe(b.texte, (l[i + 1] || {}).texte, x) : (x ? `<p>${x}</p>` : '') + TABLE({ title: b.titre, headers: b.tete, rows: b.lignes }); }).join(''); return d ? `<p>${d}</p>` + h : h; };
    // Règles 2024 : paragraphes et tableaux ({table: {title, headers, rows}}).
    // Une ligne d'un seul élément est un intertitre de groupe (« Armures légères »).
    const TABLE = (t) => {
        const heads = t.headers || [];
        const width = Math.max(heads.length, ...(t.rows || []).map(r => r.length), 1);
        return `<div class="rw-scroll"><table class="rw-table">`
            + (t.title ? `<caption>${esc(t.title)}</caption>` : '')
            + (heads.length ? `<thead><tr>${heads.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>` : '')
            + `<tbody>${(t.rows || []).map(r => (r.length === 1 && width > 1)
                ? `<tr><td class="rw-tgroup" colspan="${width}">${txt(r[0])}</td></tr>`
                : `<tr>${r.map(c => `<td>${txt(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    const BLOCKS = (arr) => (Array.isArray(arr) ? arr : (arr ? [arr] : []))
        .map(b => (b && typeof b === 'object' && b.table) ? TABLE(b.table) : `<p>${txt(b)}</p>`).join('');
    // Les données gardent les identifiants anglais ; l'affichage est français.
    const dmgFr = (t) => (window.SRDAuto && window.SRDAuto.DMG_FR[t]) || t;
    const propFr = (p) => (window.SRDAuto && window.SRDAuto.PROP_FR[p]) || p;
    const meters = (n) => String(n).replace('.', ',') + ' m';
    // Les lignes de caractéristiques restent du texte brut : « vision dans le
    // noir 18 m » est un sens, pas le sort du même nom.
    const KV = (label, val) => val ? `<p><b>${label} :</b> ${esc(String(val).replace(/[,;\s]+$/, ''))}</p>` : '';
    const nomme = (nom, t) => ([t || ''].flat().some(l => String(l).includes('|')) ? morceaux(t, nom) : `<p>${nom}${txt(Array.isArray(t) ? t.join(' ') : t)}</p>`);
    /** Les capacités d'une classe : un titre par niveau, puis chaque capacité avec son nom sur sa ligne. */
    const PAR_NIVEAU = (list, title) => {
        const rang = (x) => Number(x.level) || 99;
        let avant = null;
        return (title ? `<h4 class="rw-h">${title}</h4>` : '') + list.slice().sort((a, b) => rang(a) - rang(b)).map(x => {
            const n = rang(x), haut = n === avant ? '' : `<h4 class="rw-niveau">${n === 99 ? 'Sans niveau précis' : 'Niveau ' + n}</h4>`;
            avant = n;
            return `${haut}<div class="rw-apt"><h5>${esc(x.name)}</h5>${P(x.text)}${x.options && x.options.length ? NAMED(x.options) : ''}</div>`;
        }).join('');
    };
    const NAMED = (list, title) => (list && list.length && list.some(x => x.level)) ? PAR_NIVEAU(list, title) : (list && list.length)
        ? (title ? `<h4 class="rw-h">${title}</h4>` : '') + list.map(x =>
            nomme(`<b>${esc(x.name)}${x.level ? ` <span class="rw-lvl">niv. ${esc(x.level)}</span>` : ''}.</b> `, x.text)
            + (x.options && x.options.length
                ? `<div class="rw-opts">${x.options.map(o =>
                    `<p><i>${esc(o.name)}.</i> ${txt(Array.isArray(o.text) ? o.text.join(' ') : o.text)}</p>`).join('')}</div>`
                : '')).join('')
        : '';

    // ---------- Table de progression d'une classe ----------
    // Le SRD la donne en tête de chaque classe ; c'est elle qui dit ce qu'on
    // gagne à quel niveau. Même rendu pour une classe officielle et une classe
    // créée dans l'éditeur : la forme des données est la même.
    function levelTable(e) {
        const rows = e.levels || [];
        if (!rows.length) return '';
        const extra = e.level_columns || [];
        const slotRanks = [...new Set(rows.flatMap(r => Object.keys(r.spell_slots || {})))]
            .map(Number).sort((a, b) => a - b);
        const cell = (v) => (v === 0 || v) ? esc(v) : '—';
        const head = ['<th>Niveau</th>', '<th>Maîtrise</th>', '<th class="rw-col-feat">Aptitudes</th>']
            .concat(extra.map(c => `<th>${esc(c.label)}</th>`))
            .concat(slotRanks.length
                ? [`<th class="rw-slots-head" colspan="${slotRanks.length}">Emplacements par niveau de sort</th>`]
                : []);
        const sub = slotRanks.length
            ? `<tr><th colspan="${3 + extra.length}"></th>`
              + slotRanks.map(n => `<th>${n}<sup>${n === 1 ? 'er' : 'e'}</sup></th>`).join('') + '</tr>'
            : '';
        const body = rows.map(r => '<tr>'
            + `<td class="rw-lv">${esc(r.level)}</td>`
            + `<td>+${esc(r.prof_bonus == null ? Math.floor((r.level - 1) / 4) + 2 : r.prof_bonus)}</td>`
            + `<td class="rw-col-feat">${esc((r.feature_labels || []).join(', ')) || '—'}</td>`
            + extra.map(c => `<td>${cell(c.field === 'class_specific'
                ? (r.class_specific || {})[c.key] : r[c.key])}</td>`).join('')
            + slotRanks.map(n => `<td>${cell((r.spell_slots || {})[n])}</td>`).join('')
            + '</tr>').join('');
        return '<h4 class="rw-h">Progression</h4>'
            + `<div class="rw-scroll"><table class="rw-table rw-levels">`
            + `<thead><tr>${head.join('')}</tr>${sub}</thead><tbody>${body}</tbody></table></div>`;
    }

    function classHeader(e) {
        const p = e.proficiencies || {};
        const eq = e.equipment || {};
        const sk = p.skills;
        const cast = { full: 'lanceur de sorts complet', half: 'demi-lanceur de sorts',
                       pact: 'magie de pacte', third: 'tiers-lanceur de sorts' }[(e.spellcasting || {}).type];
        return KV('Caractéristique principale', e.primary_ability)
             + (e.hit_die ? KV('Dé de vie', 'd' + e.hit_die + (e.hp && e.hp.level1 ? ` · PV au niveau 1 : ${e.hp.level1}` : '')) : '')
             + (p.saves && p.saves.length ? KV('Jets de sauvegarde', p.saves.join(', ')) : '')
             + KV('Armures', p.armor) + KV('Armes', p.weapons) + KV('Outils', p.tools)
             + (sk ? KV('Compétences', sk.text || (sk.from || []).join(', ')) : '')
             + (cast ? KV('Magie', cast + ((e.spellcasting || {}).ability ? ` · ${e.spellcasting.ability}` : '')) : '')
             + ((eq.items || []).length
                ? `<h4 class="rw-h">Équipement de départ</h4>`
                  + (eq.intro ? `<p>${txt(eq.intro)}</p>` : '')
                  + `<ul class="rw-list">${eq.items.map(i => `<li>${txt(i)}</li>`).join('')}</ul>`
                : '');
    }

    function renderEntry(cat, e) {
        if (!e) return '<p>Entrée introuvable.</p>';
        renderSkipId = e.id || null; renderSkipNom = e.name || '';
        try {
            colle = e.source === 'perso' || !!e._type;
            return (e.prerequisite ? `<p><b>Prérequis :</b> ${txt(e.prerequisite)}</p>` : '')
                 + renderBody(cat, e);
        } finally { renderSkipId = null; renderSkipNom = ''; colle = false; }
    }

    // ---------- Les bottes d'armes (5.5e) ----------
    const QUAND_BOTTE = { touche: 'quand ton coup touche', rate: 'quand ton coup rate', toujours: 'à chaque attaque avec cette arme' };
    const BOTTES_PEINTES = ['coup_double', 'ecorchure', 'enchainement', 'ouverture', 'poussee', 'ralentissement', 'renversement', 'sape'];
    /** Les huit du jeu ont leur dessin ; les tiennes reprennent celui qu'on a choisi. */
    const dessinBotte = (e) => [e.id, e.dessin].find(x => BOTTES_PEINTES.includes(x)) || 'ouverture';
    /** Ses armes, et celles de « Mon contenu » qui l'ont prise. */
    const armesDeBotte = (e) => [...new Set((e.weapons || []).concat(['equipment', 'magic-items'].flatMap(t => hbAll()[t]).filter(x => x.mastery === e.id && (!x.edition || x.edition === '2024')).map(x => x.name)))];
    function botteDe(e) {
        const m = e.mastery && (hbAll().masteries.find(x => x.id === e.mastery) || { name: isHb(e.mastery) ? '' : e.mastery_name });
        return m && m.name ? `<p><b>Botte d’arme :</b> <a href="${esc(versFiche('masteries', e.mastery))}" class="rw-link" data-cat="masteries" data-id="${esc(e.mastery)}">${esc(m.name)}</a></p>` : '';
    }

    /** La ligne « Don général » que le collage garde en tête du texte : la catégorie le dit déjà. */
    const SORTE_DE_DON = /^(?:dons?(?: d[’'e] ?origines?| g[ée]n[ée]r(?:al|aux)| de styles? de combat| [ée]piques?)?|faveurs? [ée]piques?|styles? de combat)(?: ?\(.*\))?\.?$/i;

    /** Une classe : l'essentiel d'abord, des raccourcis vers ses parties, son histoire repliée. */
    function renderClasse(e) {
        const subs = e.subclasses || [], histoire = P(e.desc);
        const parties = [['Progression', levelTable(e)], ['Aptitudes', NAMED(e.features, (e.features || []).length ? 'Aptitudes' : '')],
            ['Sous-classes', subs.length ? '<h4 class="rw-h">Sous-classes</h4>' + subs.map(s => `<p><a href="${esc(versFiche('classes', s.id))}" class="rw-link" data-cat="classes" data-id="${esc(s.id)}">${esc(s.name)}</a></p>`).join('') : '']].filter(p => p[1]);
        return classHeader(e) + (parties.length > 1 ? `<div class="rw-vers" role="group" aria-label="Aller à">${parties.map(p => `<button type="button" data-vers="${p[0]}">${p[0]}</button>`).join('')}</div>` : '')
            + (histoire.length > 500 ? `<details class="rw-histoire"><summary>Description</summary>${histoire}</details>` : histoire)
            + parties.map(p => `<div class="rw-partie" data-partie="${p[0]}">${p[1]}</div>`).join('');
    }
    document.addEventListener('click', (ev) => {
        const b = ev.target.closest && ev.target.closest('[data-vers]'), p = b && b.closest('.rw-vers').parentElement.querySelector(`:scope > [data-partie="${b.dataset.vers}"]`);
        if (p) p.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });

    /** La taille, la vitesse et le type d'une espèce sont parfois aussi des traits : une seule fois suffit, la plus complète. */
    function renderRace(e) {
        const TAILLE = { TP: 'Très petite', P: 'Petite', M: 'Moyenne', G: 'Grande', TG: 'Très grande' }, reste = [], lu = {};
        (e.traits || []).forEach(t => {
            const k = fold(t.name || '').trim(), l = [t.text || []].flat().filter(x => !/caractéristiques suivantes/i.test(x));
            if (e.source === 'perso' && /^(taille|vitesse|type de creature)$/.test(k) && l.length === 1 && l[0].length < 200) lu[k] = l[0].replace(/^(TP|TG|P|M|G)(?= |$|,)/, (x) => TAILLE[x]).replace(/ ou (P|M|G)(?= |$|,)/, (x, y) => ' ou ' + TAILLE[y].toLowerCase());
            else reste.push(t);
        });
        const subs = e.subraces || [];
        return KV('Type de créature', lu['type de creature'] || e.creature_type) + KV('Vitesse', lu.vitesse || e.speed) + KV('Taille', lu.taille || e.size)
             + KV('Langues', e.languages) + KV('Bonus de caractéristiques', abilityBonusText(e)) + P(e.desc) + NAMED(reste, reste.length ? 'Traits' : '') + NAMED(e.features, (e.features || []).length ? 'Aptitudes' : '')
             + (subs.length ? '<h4 class="rw-h">Sous-races</h4>' + subs.map(s => `<p><a href="${esc(versFiche('races', s.id))}" class="rw-link" data-cat="races" data-id="${esc(s.id)}">${esc(s.name)}</a></p>`).join('') : '');
    }

    function renderBody(cat, e) {
        if (cat === 'spells') {
            return KV('Temps d’incantation', e.casting_time) + KV('Portée', e.range)
                 + KV('Composantes', e.components) + KV('Durée', e.duration)
                 + '<hr class="rw-sep">' + P(e.desc)
                 + (e.higher_levels ? `<p><b>À plus haut niveau.</b> ${txt(e.higher_levels).replace(/\n/g, '<br>')}</p>` : '');
        }
        if (cat === 'monsters') {
            const ab = e.abilities || {};
            const m = (v) => { const x = Math.floor((v - 10) / 2); return `${v} (${x >= 0 ? '+' : ''}${x})`; };
            const stats = ['str', 'dex', 'con', 'int', 'wis', 'cha'].map((k, i) =>
                `<span class="rw-ab"><b>${['FOR','DEX','CON','INT','SAG','CHA'][i]}</b>${m(ab[k] || 10)}</span>`).join('');
            return KV('Classe d’armure', e.ac + (e.ac_desc ? ` (${e.ac_desc})` : ''))
                 + KV('Initiative', e.initiative)
                 + KV('Points de vie', `${e.hp}${e.hp_roll ? ` (${e.hp_roll})` : ''}`) + KV('Vitesse', e.speed)
                 + `<div class="rw-abs">${stats}</div>`
                 + KV('Jets de sauvegarde', e.saves) + KV('Compétences', e.skills)
                 + KV('Vulnérabilités', e.vulnerabilities) + KV('Résistances', e.resistances)
                 + KV('Immunités', e.immunities) + KV('Immunités (états)', e.condition_immunities)
                 + KV('Équipement', e.gear)
                 + KV('Sens', e.senses) + KV('Langues', e.languages)
                 // 2024 : « 13 (10 000 PX, ou 11 500 dans son antre ; BM +5) », tel quel.
                 + KV('Facteur de puissance', e.cr_text || `${e.cr_display || e.cr}${e.xp ? ` (${e.xp} PX)` : ''}`)
                 + NAMED(e.traits, e.cr_text ? 'Traits' : '') + NAMED(e.actions, 'Actions')
                 + NAMED(e.bonus_actions, 'Actions bonus')
                 + NAMED(e.reactions, 'Réactions')
                 + (e.legendary_intro ? `<h4 class="rw-h">Actions légendaires</h4><p>${txt(e.legendary_intro)}</p>` : '')
                 + NAMED(e.legendary_actions, e.legendary_intro ? '' : 'Actions légendaires')
                 + (e.desc && e.desc.length ? '<hr class="rw-sep">' + P(e.desc) : '');
        }
        if (cat === 'magic-items') {
            return KV('Type', e.type) + KV('Rareté', e.rarity)
                 + (e.attunement ? `<p><b>Harmonisation requise</b>${e.attunement_note ? ' ' + esc(e.attunement_note) : ''}</p>` : '')
                 + (e.damage ? KV('Dégâts', `${e.damage.dice}${e.magic_bonus ? '+' + e.magic_bonus : ''} ${dmgFr(e.damage.type)}`
                     + (e.bonus_damage || []).map(d => ` + ${d.dice} ${dmgFr(d.type)}`).join('')) : '')
                 + (e.damage && e.magic_bonus ? KV('Pour toucher', '+' + e.magic_bonus) : '')
                 + (e.armor_class ? KV('CA', (e.armor_category === 'Shield' ? '+' : '') + (e.armor_class.base + (e.magic_bonus || 0)) + (e.armor_class.dex_bonus ? ' + mod. Dex' : '')) : '')
                 + (e.chargesMax ? KV('Charges', String(e.chargesMax)) : '')
                 + '<hr class="rw-sep">' + P(e.desc)
                 + NAMED((e.powers || []).map(p => ({ name: p.name + (p.chargesMax ? ` (${p.chargesMax} fois)` : ''), text: p.text })), 'Pouvoirs');
        }
        if (cat === 'equipment') {
            return KV('Prix', e.cost) + (e.weight_kg != null ? KV('Poids', String(e.weight_kg).replace('.', ',') + ' kg') : '')
                 + (e.damage ? KV('Dégâts', `${e.damage.dice} ${dmgFr(e.damage.type)}`) : '')
                 + (e.versatile_damage ? KV('Polyvalente', e.versatile_damage) : '')
                 + (e.armor_class ? KV('CA', e.armor_class_text
                     || e.armor_class.base + (e.armor_class.dex_bonus ? ' + mod. Dex' : '')) : '')
                 + (e.str_minimum ? KV('Force minimale', e.str_minimum) : '')
                 + (e.stealth_disadvantage ? '<p><b>Désavantage en Discrétion</b></p>' : '')
                 + (e.range_m ? KV('Portée', meters(e.range_m.normal) + (e.range_m.long ? ' / ' + meters(e.range_m.long) : '')) : '')
                 + (e.properties_text ? KV('Propriétés', e.properties_text)
                     : (e.properties && e.properties.length ? KV('Propriétés', e.properties.map(propFr).join(', ')) : ''))
                 + botteDe(e)
                 + KV('Capacité de charge', e.capacity) + KV('Vitesse', e.speed)
                 + P(e.desc);
        }
        if (cat === 'masteries') {
            return `<div class="rw-botte"><img src="fiche/bottes/${esc(dessinBotte(e))}.webp" alt="" width="512" height="512"><div>`
                 + KV('Quand', QUAND_BOTTE[e.quand] || QUAND_BOTTE.touche) + P(e.desc) + KV('Armes', armesDeBotte(e).join(', ')) + '</div></div>';
        }
        if (cat === 'classes') return renderClasse(e);
        if (cat === 'races') return renderRace(e);
        if (cat === 'rules') {
            return BLOCKS(e.content)
                 + ((e.children || []).length ? '<h4 class="rw-h">Sections</h4>'
                     + e.children.map(c => `<p><a href="${esc(versFiche('rules', c.id))}" class="rw-link" data-cat="rules" data-id="${esc(c.id)}">${esc(c.name)}</a></p>`).join('') : '');
        }
        if (cat === 'conditions' && e.table) {
            return P(e.desc) + '<table class="rw-table"><tr>'
                 + e.table.headers.map(h => `<th>${esc(h)}</th>`).join('') + '</tr>'
                 + e.table.rows.map(r => '<tr>' + r.map(c => `<td>${esc(c)}</td>`).join('') + '</tr>').join('')
                 + '</table>';
        }
        if (cat === 'backgrounds' && e.source === 'perso') {
            const p = e.proficiencies || {}, objets = window.EquipementDepart.lignes((e.equipment || {}).items || e.equipment_text);
            return KV('Caractéristiques', (e.ability_scores || []).join(', ')) + (e.feat ? `<p><b>Don :</b> ${relier(e.feat, 'feats')}</p>` : '')
                 + KV('Compétences', (p.skills || e.skills || []).join(', ')) + KV('Outils', p.tools || e.tools) + KV('Langues', p.languages || e.languages)
                 + (objets.length ? `<h4 class="rw-h">Équipement de départ</h4><ul class="rw-list">${objets.map(i => `<li>${txt(i)}</li>`).join('')}</ul>` : '')
                 + P(e.desc);
        }
        if (cat === 'feats' && e.source === 'perso') {
            const D = window.Dons;
            return KV('Catégorie', D.nommer(D.categorie(e))) + KV('À choisir', D.choix(e).map(D.dire).join(' ; ')) + P([e.desc || []].flat().filter((t, i) => i > 1 || !SORTE_DE_DON.test(String(t).trim())));
        }
        return P(e.desc || e.content) + NAMED(e.traits, (e.traits || []).length ? 'Traits' : '');
    }

    const ABILITY_LABELS = { str: 'Force', dex: 'Dextérité', con: 'Constitution',
                             int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme' };

    function abilityBonusText(e) {
        const b = e.ability_bonuses;
        if (!b) return '';
        return Object.keys(b).filter(k => b[k])
            .map(k => `${ABILITY_LABELS[k] || k} ${b[k] > 0 ? '+' : ''}${b[k]}`).join(', ');
    }

    window.SRD = {

        search, index, category, entry, fold, renderEntry, esc, dessinBotte,
        classByName, subclassByName, levelInfo, spellsForClass,
        homebrew: HOMEBREW,

        setEdition: (e) => { edition = e; memory.clear(); lastIndex = null; lecteur = undefined; },

        getEdition: () => edition,

        categoryLabel,
        // Le TEXTE de l'attribution appartient à edition.js : il est recopié mot
        // pour mot du document officiel et sert partout (loupe, page Règles,
        // impression, mentions légales). Repli sur la forme courte si le module
        // n'est pas là (page réduite, test isolé).
        get attribution() {
            if (window.Edition && typeof window.Edition.attribution === 'function') return window.Edition.attribution(edition);
            return `SRD ${edition === '2024' ? '5.2.1' : '5.1'} (Wizards of the Coast) — CC-BY-4.0`;
        }
    };
})();
