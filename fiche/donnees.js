// Le pont entre les personnages enregistrés par le site et la nouvelle fiche.
// lire() fabrique M.P à partir des clés du navigateur (« <id>_dnd-… »). garder() fait le chemin inverse.
// Deux règles pour ne jamais abîmer un personnage :
//   1. chaque ligne garde son original (« src ») : ce que la nouvelle fiche ne connaît pas ressort tel quel ;
//   2. on compare ce qu'on écrirait maintenant avec ce qu'on aurait écrit en ouvrant : seul ce qui a changé est écrit.
(function () {
    const F = window.FICHE = { id: new URLSearchParams(location.search).has('mj') ? '' : new URLSearchParams(location.search).get('perso') || localStorage.getItem('dnd-active-char') || '', source: null };      // source : les clés d'une fiche exportée, lue sans l'installer
    const brut = (k) => F.source ? F.source[k] ?? null : localStorage.getItem(`${F.id}_${k}`), txt = (k) => brut('dnd-sheet-' + k) ?? '', oui = (k) => txt(k) === 'true';
    const json = (k) => { const v = brut(k); if (v == null || v === '' || v === 'undefined') return null; try { return JSON.parse(v); } catch { return v; } };
    const objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x), liste = (k, trous) => { const v = json(k); return !Array.isArray(v) ? [] : trous ? v.map(x => objet(x) ? x : {}) : v.filter(objet); };
    const cases = (x) => Array.isArray(x.used) ? x.used : [], armure = (a) => objet(a) ? { ...a, armors: Array.isArray(a.armors) ? a.armors.filter(objet) : [], misc: Array.isArray(a.misc) ? a.misc.filter(objet) : [] } : {};
    const ent = (v, d = 0) => { const n = parseInt(v, 10); return isNaN(n) ? d : n; }, mod = (n) => { const m = String(n ?? '').match(/[+-]?\d+/); return m ? +m[0] : 0; };
    const neufId = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), mot = (v) => v == null || v === '-' ? '' : String(v);

    // ---------- Textes mis en forme ----------
    const BALISES = ['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'H1', 'H2', 'H3', 'UL', 'OL', 'LI', 'BLOCKQUOTE'];
    /** Ne garde que la mise en forme simple : ni script, ni lien caché, ni style. */
    function propre(html) {
        const doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
        doc.querySelectorAll('script, style, iframe, object, template').forEach(x => x.remove());
        [...doc.body.querySelectorAll('*')].reverse().forEach(x => { if (BALISES.includes(x.tagName)) [...x.attributes].forEach(a => x.removeAttribute(a.name)); else x.replaceWith(...x.childNodes); });
        return doc.body.innerHTML;
    }
    /** Une description mise en forme devient du texte simple, avec ses retours à la ligne. */
    function simple(html) {
        const s = String(html || ''); if (!/<[a-z/]|&[a-z#0-9]+;/i.test(s)) return s;
        const doc = new DOMParser().parseFromString(s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d|div|tr)>/gi, '\n</$1>').replace(/<li[^>]*>/gi, '<li>• '), 'text/html'); doc.querySelectorAll('script, style').forEach(x => x.remove());
        return doc.body.textContent.replace(/\n{3,}/g, '\n\n').trim();
    }
    const enHtml = (t) => String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
    F.propre = propre;

    // ---------- Les lignes : attaques, sorts, objets… ----------
    // lire : l'original → la ligne de la fiche. ecrire : pour chaque champ changé, comment le ranger dans l'original.
    const degatsPlus = (a) => Array.isArray(a.damages) && a.damages.length ? a.damages.filter(d => d && d.dice) : a.bonusDmg ? [{ dice: a.bonusDmg, type: a.bonusDmgType || '' }] : [];
    const met = (k) => (o, v) => { o[k] = v; }, nb = (k) => (o, v) => { o[k] = +v || 0; };
    const REGEN = { short: 'court', long: 'long', short_long: 'court ou long', none: '' }, NEGER = { court: 'short', long: 'long', 'court ou long': 'short_long', '': 'none' };
    const RECHARGE = { none: '', short: 'court', long: 'long', dawn: 'aube' }, NECHARGE = { '': 'none', court: 'short', long: 'long', aube: 'dawn' };
    const L = {
        attaques: { cle: 'dnd-attacks', neuf: () => ({ name: '', category: 'Général', mode: 'attack', autoAbility: 'auto', props: '', range: '', dmg: '', dmgType: '', hitExtra: '', dmgExtra: '', damages: [], abilities: [], masteries: [] }),
            lire: (a) => ({ nom: mot(a.name) || 'Sans nom', carac: a.autoAbility || 'manual', main: mot(a.bonus), genre: a.mode === 'save' ? 'save' : 'attack', dd: mot(a.saveDC), sauve: mot(a.saveAbility), de: mot(a.dmg), type: mot(a.dmgType), autres: degatsPlus(a).map(d => `${d.dice} ${d.type || ''}`.trim()).join(', '),
                bonus: mod(a.hitExtra), bonusD: mod(a.dmgExtra), portee: mot(a.range), props: mot(a.props), arme: a.wtype || '', sansMaitrise: !!a.noProf, munId: a.ammoItem || '', ammo: a.ammo === 0 || a.ammo ? ent(a.ammo) : '', charges: ent(a.charges), chargesMax: ent(a.chargesMax), recharge: RECHARGE[a.recharge] || '', botte: mot([a.masteries].flat()[0]), desc: simple(a.desc || a.notes) }),
            ecrire: { nom: met('name'), botte: (o, v) => { o.masteries = v ? [v] : []; }, carac: met('autoAbility'), main: met('bonus'), genre: met('mode'), dd: met('saveDC'), sauve: met('saveAbility'), de: met('dmg'), type: met('dmgType'), bonus: (o, v) => { o.hitExtra = v ? String(v) : ''; }, bonusD: (o, v) => { o.dmgExtra = v ? String(v) : ''; }, portee: met('range'), props: met('props'), arme: met('wtype'), sansMaitrise: met('noProf'), munId: met('ammoItem'), ammo: met('ammo'), charges: nb('charges'), chargesMax: nb('chargesMax'), recharge: (o, v) => { o.recharge = NECHARGE[v] || 'none'; }, desc: (o, v) => { if (o.desc) o.desc = v; else o.notes = v; },
                autres: (o, v) => { o.damages = v.split(/[,;]/).map(x => x.trim().match(/^(\S*\d*d\d+\S*|\d+)\s*(.*)$/i)).filter(Boolean).map(m => ({ dice: m[1], type: m[2] })); o.bonusDmg = ''; o.bonusDmgType = ''; } } },
        sorts: { cle: 'dnd-spells', neuf: () => ({ name: '', level: 0, comp: {}, prepared: false, pinned: false }),
            lire: (s) => { const c = s.comp || {}, d = mot(s.duration); return { nom: mot(s.name) || 'Sans nom', niveau: ent(s.level), temps: mot(s.time), portee: mot(s.range), duree: d.replace(/^concentration\s*[,:]?\s*/i, ''), v: !!c.v, s: !!c.s, m: !!c.m, materiel: mot(c.mat), desc: simple(s.desc), conc: /concentration/i.test(d), rituel: !!s.rituel, prep: !!s.prepared, genre: s.mode || '', sauve: mot(s.saveAbility), degats: mot(s.dmg), type: mot(s.dmgType), plus: mot(s.plus) }; },
            ecrire: { nom: met('name'), niveau: nb('level'), temps: met('time'), portee: met('range'), desc: (o, v) => { o.desc = enHtml(v); }, rituel: met('rituel'), prep: met('prepared'), genre: met('mode'), sauve: met('saveAbility'), degats: met('dmg'), type: met('dmgType'), plus: met('plus') },
            apres: (o, x, lu) => { if (['v', 's', 'm', 'materiel'].some(k => x[k] !== lu[k])) o.comp = Object.assign({}, o.comp, { v: !!x.v, s: !!x.s, m: !!x.m, mat: x.materiel || '' }); if (x.duree !== lu.duree || !!x.conc !== !!lu.conc) o.duration = (x.conc ? 'Concentration, ' : '') + x.duree; } },
        objets: { cle: 'dnd-inventory', neuf: () => ({ id: neufId('inv'), name: '', qty: 1, weight: '-', category: 'Général', pinned: false }),
            lire: (o) => ({ nom: mot(o.name) || 'Sans nom', qte: o.qty == null || o.qty === '' ? 1 : ent(o.qty), desc: simple(o.desc), rayon: o.category && o.category !== 'Général' ? o.category : '', poids: mot(o.weight), porte: !!o.equipped, harmo: !!o.attuned, charges: ent(o.charges), chargesMax: ent(o.chargesMax), recharge: RECHARGE[o.recharge] || '' }),
            ecrire: { nom: met('name'), qte: nb('qty'), desc: met('desc'), rayon: (o, v) => { o.category = v || 'Général'; }, poids: met('weight'), porte: met('equipped'), harmo: met('attuned'), charges: nb('charges'), chargesMax: nb('chargesMax'), recharge: (o, v) => { o.recharge = NECHARGE[v] || 'none'; } } },
        quetesListe: { cle: 'dnd-quests', ancien: ['quest-log', 'Quêtes en cours'], neuf: () => ({ id: neufId('n'), title: '', body: '', done: false }), lire: (q) => ({ nom: mot(q.title) || 'Sans titre', desc: mot(q.body), fait: !!q.done }), ecrire: { nom: met('title'), desc: met('body'), fait: met('done') } },
        notesListe: { cle: 'dnd-quick-notes', ancien: ['quick-note', 'Note'], neuf: () => ({ id: neufId('n'), title: '', body: '' }), lire: (q) => ({ nom: mot(q.title) || 'Sans titre', desc: mot(q.body) }), ecrire: { nom: met('title'), desc: met('body') } },
        raccourcis: { cle: 'dnd-macros', neuf: () => ({ id: neufId('m'), name: '', formula: '' }), lire: (m) => ({ nom: mot(m.name) || 'Sans nom', formule: mot(m.formula) }), ecrire: { nom: met('name'), formule: met('formula') } },
        livre: { cle: 'dnd-journal', neuf: () => ({ title: '', content: '' }), lire: (j) => ({ titre: mot(j.title), date: mot(j.date), texte: propre(j.content) }), ecrire: { titre: met('title'), date: met('date'), texte: (o, v) => { o.content = propre(v); } } },
        compagnons: { cle: 'dnd-companions', neuf: () => ({ id: neufId('c'), type: 'familier', stats: { for: 10, dex: 10, con: 10, int: 10, sag: 10, cha: 10 }, attacks: [], hpTemp: 0, init: '', collapsed: false }),
            lire: (c) => { const a = (c.attacks || [])[0] || {}; return { nom: mot(c.name) || 'Sans nom', espece: c.espece ?? ({ familier: 'Familier', bete: 'Compagnon animal', monture: 'Monture', invocation: 'Invocation', allie: 'Allié' }[c.type] || ''), ca: ent(c.ac), pv: ent(c.hp), max: ent(c.hpMax), vitesse: mot(c.speed), toucher: mod(a.bonus), de: mot(a.dmg), note: mot(c.notes) }; },
            ecrire: { nom: met('name'), espece: met('espece'), ca: nb('ac'), pv: nb('hp'), max: nb('hpMax'), vitesse: met('speed'), note: met('notes') },
            apres: (o, x, lu) => { if (+x.toucher === +lu.toucher && x.de === lu.de) return; o.attacks = [o.attacks || []].flat().map(a => Object.assign({}, a)); if (!o.attacks[0]) o.attacks[0] = { id: 'a1', name: 'Attaque' }; o.attacks[0].bonus = (x.toucher >= 0 ? '+' : '') + x.toucher; o.attacks[0].dmg = x.de; } }
    };
    const GENS = {
        Personnage: { cle: 'dnd-npcs', neuf: () => ({ id: neufId('n'), title: '', body: '' }), plus: (n) => [{ allie: 'allié', neutre: 'neutre', hostile: 'hostile' }[n.attitude], n.faction, n.rencontreLieu].filter(Boolean).join(', ') },
        Lieu: { cle: 'dnd-lieux', neuf: () => ({ id: neufId('l'), title: '', body: '' }), plus: (n) => [n.type, n.region].filter(Boolean).join(', ') }
    };
    const LGENS = { lire: (n) => ({ nom: mot(n.title) || 'Sans nom', desc: mot(n.body) }), ecrire: { nom: met('title'), desc: met('body') } };
    const pareil = (a, b) => a === b || String(a ?? '') === String(b ?? '');
    /** Une ligne de la fiche → son original, avec seulement ce qui a changé. */
    function versSite(x, c, neuf = c.neuf) {
        if (!x.src) x.src = neuf(); const o = Object.assign({}, x.src), lu = c.lire(x.src);
        Object.entries(c.ecrire).forEach(([k, f]) => { if (!pareil(x[k], lu[k])) f(o, x[k] ?? ''); }); c.apres?.(o, x, lu); return o;
    }
    const versFiche = (c) => (src) => Object.assign(c.lire(src), { src });
    /** Une ligne telle que le site la garde → la ligne de la fiche. */
    F.enLigne = (k, src) => versFiche(L[k])(src);

    // Une capacité de la nouvelle fiche réunit un trait (son texte) et une réserve (ses utilisations), qui étaient séparés.
    const CAP = { cle: 'dnd-traits', lire: (t) => ({ nom: mot(t.name) || 'Sans nom', type: { race: 'espece', feat: 'don' }[t.type] || 'classe', desc: simple(t.desc) }), ecrire: { nom: met('name'), type: (o, v) => { o.type = { espece: 'race', don: 'feat' }[v] || 'class'; }, desc: (o, v) => { o.desc = enHtml(v); } } };
    const RES = { lire: (a) => { const max = ent(a.max); return { max, actuel: Math.max(0, max - cases(a).filter(Boolean).length), repos: REGEN[a.regenMode || 'long'] ?? 'long' }; },
        ecrire: { max: nb('max'), repos: (o, v) => { o.regenMode = NEGER[v] ?? 'long'; } }, apres: (o, x, lu) => { if (+x.actuel !== lu.actuel || +x.max !== lu.max) o.used = Array.from({ length: +x.max }, (_, i) => i >= +x.actuel); } };
    function lireCapacites() {
        const T = liste('dnd-traits'), A = liste('dnd-abilities').map((a, i) => ({ a, i, pris: false })), l = T.map(t => { const r = A.find(x => !x.pris && (x.a.trait === t.name || x.a.name === t.name)); if (r) r.pris = true; return Object.assign(CAP.lire(t), r ? RES.lire(r.a) : { max: 0, actuel: 0, repos: '' }, { src: t, res: r?.a || null, rang: r ? r.i : 1e6 }); });
        A.filter(x => !x.pris).forEach(x => l.push(Object.assign({ nom: mot(x.a.name) || 'Sans nom', type: 'classe', desc: '' }, RES.lire(x.a), { src: null, res: x.a, rang: x.i, seule: true }))); return l;
    }
    function ecrireCapacites(P) {
        const T = [], A = [];
        P.capacites.forEach(c => {
            if (c.seule && (c.desc || c.type !== 'classe')) c.seule = false;      // on lui a écrit un texte : elle devient un vrai trait
            if (!c.seule) { if (!c.src) c.src = { name: '', type: 'class', level: '', desc: '', pinned: false }; T.push(versSite(c, CAP)); }
            if (c.res || +c.max) { if (!c.res) { c.res = { name: c.nom, max: 0, used: [], regenMode: 'long', shortType: 'all', shortAmount: 1, longType: 'all', longAmount: 1, trait: c.seule ? '' : c.nom }; c.rang = 1e6; }
                const o = versSite({ src: c.res, max: c.max, actuel: c.actuel, repos: c.repos }, RES), ancien = c.seule ? c.res.name : c.src.name;
                if (c.nom !== (mot(ancien) || 'Sans nom')) { if (o.name === ancien) o.name = c.nom; if (o.trait === ancien) o.trait = c.nom; } if (c.seule && mot(o.name) !== c.nom && c.nom !== 'Sans nom') o.name = c.nom; A.push([c.rang ?? 1e6, o]); }
        });
        return [T, A.sort((x, y) => x[0] - y[0]).map(x => x[1])];
    }

    // ---------- Les cases simples ----------
    const CARACS = ['str', 'dex', 'con', 'int', 'wis', 'cha'], PIECES = { Cuivre: 'pc', Argent: 'pa', 'Électrum': 'pe', Or: 'po', Platine: 'pp' };
    const COMPS = F.COMPS = { 'Athlétisme': 'athletics', 'Acrobaties': 'acrobatics', 'Escamotage': 'sleight', 'Discrétion': 'stealth', Arcanes: 'arcana', Histoire: 'history', Investigation: 'investigation', Nature: 'nature', Religion: 'religion', Dressage: 'animal', Intuition: 'insight', 'Médecine': 'medicine', Perception: 'perception', Survie: 'survival', Tromperie: 'deception', Intimidation: 'intimidation', 'Représentation': 'performance', Persuasion: 'persuasion' };
    const ETATS = { blind: 'Aveuglé', charm: 'Charmé', deaf: 'Assourdi', fright: 'Effrayé', grap: 'Agrippé', pois: 'Empoisonné', prone: 'À terre', restr: 'Entravé', stun: 'Étourdi', uncon: 'Inconscient', invis: 'Invisible', para: 'Paralysé', petri: 'Pétrifié', incap: 'Incapable d’agir' };
    const MAITRISES = F.MAITRISES = { 'armor-light': 'Armures légères', 'armor-med': 'Armures intermédiaires', 'armor-heavy': 'Armures lourdes', 'armor-shield': 'Boucliers', 'weapon-simple': 'Armes courantes', 'weapon-martial': 'Armes de guerre', 'weapon-other': 'Autres armes' };
    const nombre = (t) => { const m = String(t).match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
    const EXTRA = ['favoris', 'page', 'bonus', 'mesEtats', 'tours', 'prepa', 'tirees', 'docs', 'mouvements', 'forme', 'ordreEtats', 'sceaux', 'bottes'];

    F.lire = () => {
        if (!F.id || !(brut('dnd-sheet-char-name') != null || JSON.parse(localStorage.getItem('dnd-character-list') || '[]').some(c => c.id === F.id))) return false;
        M.edition = (F.source ? String(json('dnd-edition')) : window.Edition && Edition.du(F.id)) === '2024' ? '5.5e' : '5e';
        const X = M.nettoyerFiche(json('dnd-fiche')), moi = JSON.parse(localStorage.getItem('dnd-character-list') || '[]').find(c => c.id === F.id) || {}, niveau = Math.max(1, Math.min(20, ent(txt('char-level') || moi.level, 1)));
        const P = M.P = {
            nom: txt('char-name') || moi.name || 'Sans nom', classe: txt('char-class') || moi.class || '', sousClasse: txt('char-subclass'), espece: txt('char-race'), historique: txt('char-background'), alignement: txt('char-alignment'), taille: txt('char-size'), niveau, xp: txt('char-xp') || '0',
            scores: Object.fromEntries(CARACS.map(k => [k, ent(txt('stat-' + k), 8) || 10])), sauves: {}, comps: {}, plus: {}, fixe: Object.assign({}, X.fixe), bonus: X.bonus || [], base: {},
            pv: ent(txt('hp-current')), temp: ent(txt('hp-temp')), dv: ent(txt('hd-spent')), dvMax: ent(txt('hd-max'), niveau) || niveau, dvDe: ent(txt('hd-size'), 8) || 8, epuise: Math.min(6, ent(txt('exhaustion-level'))), insp: oui('heroic-inspiration'), mort: ['s', 'f'].map(k => [1, 2, 3].filter(i => oui('death-' + k + i)).length),
            magie: CARACS.includes(txt('spellcasting-ability')) ? txt('spellcasting-ability') : '', pieces: Object.fromEntries(Object.entries(PIECES).map(([n, k]) => [n, ent(txt('coin-' + k))])), apparence: txt('char-appearance'), histoire: txt('char-backstory'), langues: txt('char-languages'), outils: txt('prof-tools'),
            res: { resist: txt('dmg-resist'), immune: txt('dmg-immune'), vulnerable: txt('dmg-vulnerable') }, mait: Object.fromEntries(Object.keys(MAITRISES).map(k => [k, oui('prof-' + k)])), armure: armure(json('dnd-armor')), groupe: null, banque: [],
            rayons: [json('dnd-inv-categories')].flat().filter(x => typeof x === 'string' && x !== 'Général'), capacites: lireCapacites(), favoris: X.favoris || [], page: X.page || { nom: 'Ma page', cols: [['favoris', 'reserves'], ['attaques', 'repos']] }, tours: X.tours || {}, bottes: X.bottes, prepa: X.prepa, tirees: X.tirees || {}, docs: X.docs || [], mouvements: X.mouvements || [], forme: X.forme || null, sceaux: M.lireSceaux(X.sceaux)
        };
        Object.entries(L).forEach(([k, c]) => { P[k] = liste(c.cle).map(versFiche(c)); if (c.ancien && brut(c.cle) == null && txt(c.ancien[0]).trim()) P[k] = [versFiche(c)({ id: 'ancien', title: c.ancien[1], body: txt(c.ancien[0]) })]; });
        P.gens = Object.entries(GENS).flatMap(([type, c]) => liste(c.cle).map(src => Object.assign(LGENS.lire(src), { type, src, plus: c.plus(src) })));
        P.attaques.forEach(a => { a.mun = P.objets.find(o => o.src.id && o.src.id === a.munId)?.nom || ''; });
        // Ce que l'ancienne fiche ne sait pas garder sur ses lignes : images des objets, sorts toujours prêts.
        P.objets.forEach(o => Object.assign(o, X.objets?.[o.nom])); P.sorts.forEach(s => { if (X.toujours?.includes(s.nom)) s.toujours = true; });
        CARACS.forEach(k => { P.sauves[k] = ent(txt('prof-save-' + k)); const n = ent(txt('skill-bonus-save-' + k)); if (n) P.plus['save:' + k] = n; });
        Object.entries(COMPS).forEach(([n, k]) => { P.comps[n] = ent(txt('prof-' + k)); const b = ent(txt('skill-bonus-' + k)); if (b) P.plus['comp:' + n] = b; });
        Object.assign(P.plus, X.plus);
        const E = Array.from({ length: 9 }, (_, i) => liste('dnd-spell-slots', true)[i] || {}); P.empSrc = E; P.emp = E.map(e => { const t = ent(e.total); return [t, cases(e).slice(0, t).filter(Boolean).length]; });
        // Les états : ceux du jeu sont des cases, ceux du joueur une liste.
        const perso = liste('dnd-custom-conditions'); P.mesEtats = perso.map(e => Object.assign({ nom: mot(e.name), regle: mot(e.desc), desav: [], couleur: '#d0a040', motif: '', image: 'Soleil', photo: '', duree: '' }, X.mesEtats?.[e.name], { src: e })); P.mesEtats.forEach(e => { if (!M.ENCRE_ETATS[e.image]) e.image = 'Soleil'; });
        const actifs = [...Object.entries(ETATS).filter(([k]) => oui('cond-' + k)).map(x => x[1]), ...perso.filter(e => e.active).map(e => mot(e.name))], o = X.ordreEtats || []; P.etats = [...o.filter(n => actifs.includes(n)), ...actifs.filter(n => !o.includes(n))];
        const c = json('dnd-concentration-spell'), tient = json('dnd-is-concentrating') === true || oui('is-concentrating'); P.conc = tient || c ? mot(typeof c === 'string' ? c : c?.name || c?.nom) || 'Concentration' : '';
        if (!P.prepa) { const n = P.sorts.filter(s => s.niveau && s.prep).length; P.prepa = { oui: n > 0 && n < P.sorts.filter(s => s.niveau).length, max: n }; }
        // Les totaux que le joueur a écrits lui-même. On retire ce que « Mes bonus » ajoute déjà, pour ne pas compter deux fois.
        delete P.fixe.pb; const pb = ent(txt('prof-bonus'), 0); if (pb && pb !== 2 + Math.floor((niveau - 1) / 4)) P.fixe.pb = pb;
        if (brut('dnd-sheet-initiative-bonus') != null) P.plus.init = ent(txt('initiative-bonus')) || ''; else if (txt('initiative') !== '') P.plus.init = mod(txt('initiative')) - Math.floor((P.scores.dex - 10) / 2) || '';
        if (txt('passive-perception-auto') === 'false' && txt('passive-perception') !== '') P.fixe.passive = ent(txt('passive-perception')); else delete P.fixe.passive;
        if (!P.magie) [['sortdd', 'spell-save-dc'], ['sortatt', 'spell-attack-bonus']].forEach(([k, id]) => { if (txt(id) !== '') P.fixe[k] = mod(txt(id)); });
        const vit = txt('speed'); P.unite = /\b(ft|pieds?)\b/i.test(vit) ? 'ft' : 'm';
        P.base = { pvmax: ent(txt('hp-max')) - M.apport('pvmax'), vitesse: nombre(vit) == null ? null : nombre(vit) - M.apport('vitesse'), ca: txt('armor-class') === '' ? null : ent(txt('armor-class')) - M.apport('ca') };
        if (P.forme?.mode === 'pv' && X.formePv != null) { P.forme.avant = P.pv; P.pv = X.formePv; }
        M.portrait = (() => { const v = brut('dnd-avatar') || ''; const s = v.replace(/^"|"$/g, ''); return /^data:image\/(png|jpe?g|webp|gif);/.test(s) ? s : ''; })();
        M.lireAlbum(json(F.ALBUM)); return true;
    };

    /** Tout ce que la fiche écrirait, clé par clé. */
    function tout() {
        const P = M.P, o = {}, S = (k, v) => { o['dnd-sheet-' + k] = String(v ?? ''); }, J = (k, v) => { o[k] = JSON.stringify(v); }, F0 = P.forme, e0 = P.epuise;
        P.forme = null; P.epuise = 0; const v = (k) => M.val(k).total; let calc; try { calc = { pb: v('pb'), ca: v('ca'), init: v('init'), passive: v('passive'), vitesse: v('vitesse'), pvmax: v('pvmax'), dd: v('sortdd'), att: v('sortatt') }; } finally { P.forme = F0; P.epuise = e0; }
        S('char-name', P.nom); S('char-class', P.classe); S('char-subclass', P.sousClasse); S('char-race', P.espece); S('char-background', P.historique); S('char-alignment', P.alignement); S('char-size', P.taille); S('char-level', P.niveau); S('char-xp', P.xp); S('char-appearance', P.apparence); S('char-backstory', P.histoire); S('char-languages', P.langues); S('prof-tools', P.outils);
        CARACS.forEach(k => { S('stat-' + k, P.scores[k]); S('prof-save-' + k, P.sauves[k] || 0); S('skill-bonus-save-' + k, +P.plus['save:' + k] || 0); });
        Object.entries(COMPS).forEach(([n, k]) => { S('prof-' + k, P.comps[n] || 0); S('skill-bonus-' + k, +P.plus['comp:' + n] || 0); });
        S('hp-current', P.forme?.mode === 'pv' ? P.forme.avant : P.pv); S('hp-temp', P.temp); S('hp-max', calc.pvmax); S('hd-spent', P.dv); S('hd-max', P.dvMax); S('hd-size', P.dvDe); S('exhaustion-level', P.epuise); S('heroic-inspiration', !!P.insp);
        ['s', 'f'].forEach((k, j) => [1, 2, 3].forEach(i => S('death-' + k + i, i <= P.mort[j])));
        S('prof-bonus', calc.pb); S('initiative-bonus', +P.plus.init || 0); S('initiative', calc.init); S('passive-perception', calc.passive); S('passive-perception-auto', P.fixe.passive === undefined || P.fixe.passive === ''); S('armor-class', calc.ca); S('speed', `${String(calc.vitesse).replace('.', ',')} ${P.unite}`);
        S('spellcasting-ability', P.magie); S('spell-save-dc', calc.dd); S('spell-attack-bonus', calc.att); if (P.magie) S('spell-modifier', Math.floor((P.scores[P.magie] - 10) / 2));
        Object.entries(PIECES).forEach(([n, k]) => S('coin-' + k, P.pieces[n])); Object.entries(P.res).forEach(([k, x]) => S('dmg-' + k, x)); Object.entries(P.mait).forEach(([k, x]) => S('prof-' + k, !!x)); S('has-shield', !!(P.armure.armors || []).find(a => a.equipped && a.kind === 'shield'));
        Object.entries(ETATS).forEach(([k, n]) => S('cond-' + k, P.etats.includes(n)));
        P.attaques.forEach(a => { const ob = P.objets.find(x => x.nom === a.mun); if (ob && !ob.src) ob.src = L.objets.neuf(); if (ob && !ob.src.id) ob.src.id = neufId('inv'); a.munId = ob ? ob.src.id : a.mun ? a.munId : ''; });
        Object.entries(L).forEach(([k, c]) => J(c.cle, P[k].map(x => versSite(x, c)))); Object.entries(GENS).forEach(([t, c]) => J(c.cle, P.gens.filter(g => (g.type === 'Lieu') === (t === 'Lieu')).map(g => versSite(g, LGENS, c.neuf))));
        const [T, A] = ecrireCapacites(P); J('dnd-traits', T); J('dnd-abilities', A); J('dnd-inv-categories', P.rayons); J('dnd-armor', P.armure); J('dnd-edition', M.edition === '5.5e' ? '2024' : '2014');
        J('dnd-spell-slots', P.emp.map(([max, pris], i) => { const s = P.empSrc[i], a = cases(s).slice(0, max).filter(Boolean).length; return max === ent(s.total) && pris === a ? s : Object.assign({ regenMode: 'long', shortType: 'all', shortAmount: 1, longType: 'all', longAmount: 1, pacte: false }, s, { total: max, used: Array.from({ length: max }, (_, j) => j >= max - pris) }); }));
        J('dnd-custom-conditions', P.mesEtats.map(e => Object.assign({}, e.src, { name: e.nom, desc: e.regle, active: P.etats.includes(e.nom) }))); J('dnd-is-concentrating', !!P.conc); S('is-concentrating', !!P.conc); J('dnd-concentration-spell', P.conc === 'Concentration' ? '' : P.conc);
        // Ce que la nouvelle fiche est seule à savoir.
        const X = {}; EXTRA.forEach(k => { X[k] = P[k]; }); X.ordreEtats = P.etats; X.mesEtats = Object.fromEntries(P.mesEtats.map(({ nom, src, ...e }) => [nom, e])); X.objets = Object.fromEntries(P.objets.filter(x => x.image || x.photo).map(x => [x.nom, { image: x.image, photo: x.photo, couleur: x.couleur }])); X.toujours = P.sorts.filter(s => s.toujours).map(s => s.nom);
        const deja = /^(save|comp):|^init$/; X.plus = Object.fromEntries(Object.entries(P.plus).filter(([k, x]) => !deja.test(k) && +x)); X.fixe = Object.fromEntries(Object.entries(P.fixe).filter(([k, x]) => x !== '' && !['pb', 'passive'].includes(k) && (P.magie || !k.startsWith('sort')))); if (P.forme?.mode === 'pv') X.formePv = P.pv;
        J('dnd-fiche', X); J(F.ALBUM, M.frapper(calc)); return o;
    }

    // ---------- Écrire ----------
    let vu = null, minuteur = 0; F.dit = '';
    /** L'album des arcanes. Son nom contient « portraits » : comme les images, il reste hors de la copie de secours. */
    F.ALBUM = 'dnd-album-portraits';
    const compte = () => Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k));
    /** Un compte est connecté : la clé rejoint la file d'envoi du site (auth.js), qui partira vers le cloud à la prochaine ouverture de l'accueil. */
    function file(cles) { if (!compte()) return; const k = 'dnd-file-sync_' + F.id; let o = {}; try { o = JSON.parse(localStorage.getItem(k)) || {}; } catch { /* file vide */ } Object.assign(o, cles); localStorage.setItem(k, JSON.stringify(o)); }
    /** Une fois par jour, avant la première écriture : une copie complète du personnage, sur cet appareil. */
    function secours() {
        const k = 'bb-secours_' + F.id, jour = new Date().toDateString(); try { if (JSON.parse(localStorage.getItem(k))?.jour === jour) return; } catch { /* pas encore de copie */ }
        const cles = {}; Object.keys(localStorage).filter(x => x.startsWith(F.id + '_') && !/avatar|portraits|custom-background/.test(x)).forEach(x => { cles[x.slice(F.id.length + 1)] = localStorage.getItem(x); }); localStorage.setItem(k, JSON.stringify({ jour, cles }));
    }
    /** Une fenêtre avec « Annuler » est ouverte : on n'écrit rien tant qu'elle n'est pas validée. */
    const fenetreOuverte = () => { const f = document.getElementById('fenetre'); return f.open && !f.dataset.garde; };
    F.garder = () => {
        clearTimeout(minuteur); minuteur = 0; if (!vu || F.pause || M.V.lecture || fenetreOuverte()) return;
        const la = tout(), change = Object.keys(la).filter(k => la[k] !== vu[k]); if (!change.some(k => k !== F.ALBUM)) return;      // la carte seule attend le prochain vrai changement
        try {
            secours(); const cles = {}; change.forEach(k => { localStorage.setItem(`${F.id}_${k}`, la[k]); cles[k] = la[k]; }); file(cles);
            if (['char-name', 'char-class', 'char-level'].some(k => change.includes('dnd-sheet-' + k))) { const l = JSON.parse(localStorage.getItem('dnd-character-list') || '[]'), c = l.find(x => x.id === F.id); if (c) { Object.assign(c, { name: M.P.nom, class: M.P.classe, level: M.P.niveau }); localStorage.setItem('dnd-character-list', JSON.stringify(l)); } }
            vu = la; F.dernier = change; F.dit = '';
        } catch (e) { console.error('[fiche] écriture impossible', e); if (!F.dit) { F.dit = 'plein'; M.outils.annoncer('Rien n’a été enregistré', null, 'La mémoire du navigateur est pleine. Allège une image, puis réessaie.'); M.dessiner(); } }
    };
    /** Écrit une seule clé, tout de suite : la photo, ou l'album quand une carte arrive. */
    F.ecrire = (k, v) => { if (M.V.lecture) return false; try { localStorage.setItem(`${F.id}_${k}`, v); file({ [k]: v }); if (vu && k in vu) vu[k] = v; return true; } catch { M.outils.annoncer('La photo n’a pas été gardée', null, 'La mémoire du navigateur est pleine. Essaie une image plus légère.'); return false; } };
    F.bientot = () => { if (!minuteur) minuteur = setTimeout(F.garder, 350); };
    F.ouvrir = () => { if (!F.lire()) return false; const album = brut(F.ALBUM); vu = tout(); vu[F.ALBUM] = album; M.noterPhoto(); return true; };
    F.copie = () => { try { return JSON.parse(localStorage.getItem('bb-secours_' + F.id)); } catch { return null; } };
    F.restaurer = () => { const c = F.copie(); if (!c) return; Object.keys(localStorage).filter(x => x.startsWith(F.id + '_') && !/avatar|portraits|custom-background/.test(x) && !(x.slice(F.id.length + 1) in c.cles)).forEach(x => localStorage.removeItem(x)); Object.entries(c.cles).forEach(([k, v]) => localStorage.setItem(`${F.id}_${k}`, v)); file(c.cles); vu = null; location.reload(); };
    // L'ancienne fiche, ouverte dans un autre onglet, vient d'écrire : on relit.
    addEventListener('storage', (e) => { if (!vu || F.pause || !e.key?.startsWith(F.id + '_') || document.querySelector('dialog[open]')) return; clearTimeout(F.relit); F.relit = setTimeout(() => { F.ouvrir(); M.dessiner(); }, 200); });
    addEventListener('pagehide', F.garder); document.addEventListener('visibilitychange', () => { if (document.hidden) F.garder(); }); document.addEventListener('input', F.bientot);
})();
