// =====================================================
// foundry-export.js — une fiche → un personnage Foundry VTT
//
// Vérifié avec Foundry 14.371 et le système D&D 5e (« dnd5e ») 6.0.3.
// Depuis sa version 4, ce système range les jets dans des « activités » :
// attaquer, faire sauvegarder, soigner… Sans activité, une arme ou un sort
// arrive dans Foundry mais ne lance rien.
//
// Règle suivie partout : les chiffres de Foundry doivent être ceux de la
// fiche. Ce qui n'a pas d'équivalent est annoncé dans « lost », jamais perdu
// en silence.
// =====================================================
(function () {
    'use strict';

    const CARACS = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
    // Compétence de la fiche → [abréviation Foundry, caractéristique]. Sans la
    // caractéristique, Foundry compte TOUTES les compétences sur la Dextérité.
    const COMPS = {
        athletics: ['ath', 'str'], acrobatics: ['acr', 'dex'], sleight: ['slt', 'dex'], stealth: ['ste', 'dex'],
        arcana: ['arc', 'int'], history: ['his', 'int'], investigation: ['inv', 'int'], nature: ['nat', 'int'], religion: ['rel', 'int'],
        animal: ['ani', 'wis'], insight: ['ins', 'wis'], medicine: ['med', 'wis'], perception: ['prc', 'wis'], survival: ['sur', 'wis'],
        deception: ['dec', 'cha'], intimidation: ['itm', 'cha'], performance: ['prf', 'cha'], persuasion: ['per', 'cha']
    };
    const TAILLES = { 'très petite': 'tiny', petite: 'sm', moyenne: 'med', grande: 'lg', 'très grande': 'huge', gigantesque: 'grg' };

    const str = (v) => (v == null ? '' : String(v)).trim();
    const ent = (v, d = 0) => { const n = parseInt(str(v).replace('−', '-'), 10); return Number.isFinite(n) ? n : d; };
    const dec = (v) => { const m = str(v).match(/\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
    const plat = (s) => str(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const slug = (s) => plat(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'sans-nom';
    const esc = (s) => str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = (s) => { const t = str(s); return !t ? '' : /<[a-z][\s\S]*>/i.test(t) ? t : t.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join(''); };
    const desc = (s) => ({ value: html(s), chat: '' });
    const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const liste = (v) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
    const lire = (d, cle) => { try { return JSON.parse(d[cle]); } catch (e) { return null; } };
    const modDe = (score) => Math.floor((score - 10) / 2);
    const signe = (n) => (n < 0 ? String(n) : '+' + n);

    // ---------- Traduire les mots ----------
    const TYPES = [[/feu|fire/, 'fire'], [/froid|cold/, 'cold'], [/foudre|electri|lightning/, 'lightning'], [/tonnerre|thunder/, 'thunder'], [/acid/, 'acid'], [/poison/, 'poison'],
        [/psychi/, 'psychic'], [/necro/, 'necrotic'], [/radian|lumineu/, 'radiant'], [/force/, 'force'], [/tranch|slash/, 'slashing'], [/perfor|pierc/, 'piercing'], [/contond|bludg/, 'bludgeoning'], [/soin|heal/, 'healing']];
    const typesDe = (mot) => { const t = TYPES.find(x => x[0].test(plat(mot))); return t ? [t[1]] : []; };
    const caracDe = (mot) => ({ for: 'str', str: 'str', dex: 'dex', con: 'con', int: 'int', sag: 'wis', wis: 'wis', cha: 'cha' })[plat(mot).slice(0, 3)] || '';
    const PROPS = [[/finesse/, 'fin'], [/leger/, 'lgt'], [/lourd/, 'hvy'], [/allonge/, 'rch'], [/deux mains/, 'two'], [/lanc/, 'thr'], [/polyvalent/, 'ver'], [/munition/, 'amm'], [/chargement/, 'lod']];
    const RARETES = [[/peu/, 'uncommon'], [/tres rare/, 'veryRare'], [/rare/, 'rare'], [/legend/, 'legendary'], [/artef/, 'artifact'], [/commun|courant/, 'common']];
    const rarete = (mot) => (RARETES.find(x => x[0].test(plat(mot))) || [])[1] || '';
    const unite = (mot) => (/\b(ft|pieds?)\b/.test(plat(mot)) ? 'ft' : /\bkm\b|kilom/.test(plat(mot)) ? 'km' : 'm');

    /** « 1d8+3 » → les cases de Foundry. Une formule plus compliquée est gardée telle quelle. */
    function degats(formule, type) {
        const f = plat(formule).replace(/−/g, '-').replace(/\s+/g, ''), m = f.match(/^(\d*)d(\d+)([+-]\d+)?$/), types = typesDe(type);
        const vide = { number: null, denomination: null, bonus: '', types, custom: { enabled: false, formula: '' }, scaling: { mode: '', number: null, formula: '' } };
        if (m) return Object.assign(vide, { number: +m[1] || 1, denomination: +m[2], bonus: (m[3] || '').replace(/^\+/, '') });
        return Object.assign(vide, { custom: { enabled: !!f, formula: f } });
    }
    const estDes = (f) => /^[\dd+\-*/()\s−]+$/i.test(str(f)) && /\d/.test(str(f));

    function temps(mot) {
        const t = plat(mot), n = ent((t.match(/\d+/) || [1])[0], 1);
        if (/bonus/.test(t)) return { type: 'bonus', value: null, condition: '' };
        if (/reaction/.test(t)) return { type: 'reaction', value: null, condition: (str(mot).split(/,(.+)/)[1] || '').trim() };
        if (/minute|\bmin\b/.test(t)) return { type: 'minute', value: n, condition: '' };
        if (/heure/.test(t)) return { type: 'hour', value: n, condition: '' };
        if (!t || /action/.test(t)) return { type: 'action', value: null, condition: '' };
        return { type: 'special', value: null, condition: str(mot) };
    }
    function duree(mot) {
        const t = plat(mot), v = (units) => ({ value: str((t.match(/\d+/) || [1])[0]), units, special: '' });
        if (!t || /instant/.test(t)) return { value: '', units: 'inst', special: '' };
        if (/dissip/.test(t)) return { value: '', units: /declench/.test(t) ? 'dstr' : 'disp', special: '' };
        for (const [r, u] of [[/round/, 'round'], [/tour/, 'turn'], [/minute/, 'minute'], [/heure/, 'hour'], [/jour/, 'day']]) if (r.test(t)) return v(u);
        return { value: '', units: 'spec', special: str(mot) };
    }
    function portee(mot) {
        const t = plat(mot), n = dec(t);
        if (!t) return { value: '', units: 'spec', special: '' };
        if (/personn|soi/.test(t)) return { value: '', units: 'self', special: str(mot) };
        if (/contact|toucher/.test(t)) return { value: '', units: 'touch', special: '' };
        if (/illimit/.test(t)) return { value: '', units: 'any', special: '' };
        return n != null && /\d\s*(m|metres?|km|kilometres?|ft|pieds?)\b/.test(t) ? { value: String(n), units: unite(t), special: '' } : { value: '', units: 'spec', special: str(mot) };
    }
    const RECHARGES = { short: ['sr'], short_long: ['sr'], long: ['lr'], dawn: ['dawn'] };
    const charges = (max, reste, quand) => ({ max: String(max), spent: Math.max(0, max - reste), recovery: (RECHARGES[quand] || []).map(period => ({ period, type: 'recoverAll', formula: '' })) });

    // ---------- Les activités ----------
    const ID = 'bonesblades';                                  // 11 lettres + 5 chiffres = les 16 caractères voulus par Foundry
    const activite = (type, plus) => ({ [ID + '00000']: Object.assign({ _id: ID + '00000', type, activation: { type: 'action', value: null, condition: '', override: false } }, plus) });
    const depense = { targets: [{ type: 'itemUses', target: '', value: '1', scaling: { mode: '', formula: '' } }], scaling: { allowed: false, max: '' }, spellSlot: true };

    // ---------- « Mes bonus » ----------
    const formule = (v) => (v === 'demi' ? 'floor(@prof / 2)' : v === 'pb' ? '@prof' : /^mod:/.test(str(v)) ? `@abilities.${str(v).slice(4)}.mod` : ent(v) ? String(ent(v)) : '');
    const somme = (l) => l.map(str).filter(x => x && x !== '0').join(' + ').replace(/\+ -/g, '- ');

    // ---------- Les objets ----------
    /** La caractéristique d'une attaque, comme sur la fiche ; rien si les chiffres sont écrits à la main. */
    function caracArme(a, P) {
        const p = plat(a.props), genre = a.wtype || (/lanc/.test(p) ? 'thrown' : /munition|portee/.test(p) || /\d\s*\/\s*\d/.test(str(a.range)) ? 'ranged' : 'melee');
        const mieux = P.abilities.dex >= P.abilities.str ? 'dex' : 'str', c = a.autoAbility || 'manual';
        return { genre, carac: c === 'str' || c === 'dex' ? c : c === 'best' ? mieux : c !== 'auto' ? '' : /finesse/.test(p) ? mieux : genre === 'ranged' ? 'dex' : 'str' };
    }

    function arme(a, i, P, X) {
        const { genre, carac } = caracArme(a, P), props = PROPS.filter(x => x[0].test(plat(a.props))).map(x => x[1]), dist = genre === 'ranged';
        if (genre === 'thrown' && !props.includes('thr')) props.push('thr');
        const deux = str(a.dmg2) || (plat(a.props).match(/polyvalent[^(]*\((\d*d\d+)/) || [])[1] || ''; if (deux && !props.includes('ver')) props.push('ver');
        const autres = Array.isArray(a.damages) && a.damages.length ? a.damages.filter(d => d && d.dice).map(d => [d.dice, d.type]) : a.bonusDmg ? [[a.bonusDmg, a.bonusDmgType]] : [];
        const plus = (cle) => ent(X.plus[cle + ':' + i]), fixe = (cle) => X.fixe[cle + ':' + i], actifs = (cibles) => X.bonus.filter(b => cibles.some(c => b.cibles.includes(c))).map(b => formule(b.valeur));
        // Des dégâts écrits « 1d8+3 » ont déjà leur bonus : Foundry ne doit pas rajouter la caractéristique.
        const complet = !carac || /[+\-−]\s*\d+\s*$/.test(str(a.dmg)), sauve = a.mode === 'save', parts = autres.map(d => degats(d[0], d[1]));
        const base = degats(estDes(a.dmg) ? a.dmg : '', a.dmgType), bonusD = fixe('degats') != null ? '' : somme([complet ? '' : ent(a.dmgExtra), plus('degats')]);
        const imposes = fixe('degats') != null; if (bonusD) base.bonus = somme([base.bonus, bonusD]);
        if (imposes) base.bonus = String(ent(fixe('degats')));
        const seuls = sauve || complet || imposes, touche = {};
        if (fixe('toucher') != null) Object.assign(touche, { flat: true, bonus: signe(ent(fixe('toucher'))) });
        else if (!carac) Object.assign(touche, { flat: true, bonus: somme([ent((str(a.bonus).match(/[+\-−]?\d+/) || [0])[0]), plus('toucher'), ...actifs(dist ? ['toucher', 'distance'] : ['toucher'])]) || '0' });
        else Object.assign(touche, { flat: false, bonus: somme([ent(a.hitExtra), plus('toucher')]) });

        const utilise = ent(a.chargesMax) > 0, commun = utilise ? { consumption: depense } : {}, seuil = ent(a.crit, 20);
        const jets = { includeBase: !seuls, parts: (seuls && str(a.dmg) ? [base] : []).concat(parts) };
        const activites = sauve
            ? activite('save', { ...commun, damage: { onSave: 'half', parts: jets.parts }, save: { ability: caracDe(a.saveAbility) ? [caracDe(a.saveAbility)] : [], dc: ent(a.saveDC) ? { calculation: '', formula: String(ent(a.saveDC)) } : { calculation: 'spellcasting', formula: '' } } })
            : activite('attack', { ...commun, attack: { ability: carac || '', ...touche, critical: { threshold: seuil < 20 && seuil > 1 ? seuil : null }, type: { value: dist ? 'ranged' : 'melee', classification: 'weapon' } }, damage: jets });
        const loin = str(a.range).match(/(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/), n = dec(a.range), notes = [!estDes(a.dmg) && str(a.dmg) && 'Dégâts : ' + a.dmg, str(a.range) && 'Portée : ' + a.range, str(a.props) && 'Propriétés : ' + a.props].filter(Boolean);
        return {
            name: str(a.name) || 'Attaque', type: 'weapon',
            system: {
                description: { value: (notes.length ? `<p><em>${esc(notes.join(' · '))}</em></p>` : '') + html([a.desc, a.notes].map(str).filter(Boolean).join('\n\n')), chat: '' },
                quantity: 1, weight: { value: 0, units: 'kg' }, equipped: a.equipped !== false, identified: true,
                // La maîtrise est dite ici : la fiche ne sait pas toujours si l'arme est courante ou de guerre.
                proficient: a.noProf ? 0 : 1, type: { value: dist ? 'simpleR' : 'simpleM', baseItem: '' }, properties: props,
                damage: { base, versatile: Object.assign(degats(deux, a.dmgType), deux && bonusD ? { bonus: bonusD } : {}) },
                range: loin ? { value: dec(loin[1]), long: dec(loin[2]), reach: null, units: unite(a.range) } : dist ? { value: n, long: null, reach: null, units: unite(a.range) } : { value: null, long: null, reach: sauve ? null : n, units: unite(a.range) },
                attunement: a.reqAttune ? 'required' : '', attuned: !!a.isAttuned, rarity: rarete(a.rarity),
                uses: utilise ? charges(ent(a.chargesMax), ent(a.charges), a.recharge) : { max: '', spent: 0, recovery: [] },
                activities: activites
            }
        };
    }

    function sort(s, X, sansPrepa) {
        const c = objet(s.comp), niveau = ent(s.level), conc = /concentration/i.test(str(s.duration)), t = temps(s.time), p = portee(s.range), prepare = X.toujours.includes(str(s.name)) ? 2 : s.prepared || sansPrepa || !niveau ? 1 : 0;
        const props = [[c.v, 'vocal'], [c.s, 'somatic'], [c.m, 'material'], [conc, 'concentration'], [s.rituel || /rituel/.test(plat(s.time)), 'ritual']].filter(x => x[0]).map(x => x[1]);
        const texte = plat(str(s.desc).replace(/<[^>]+>/g, ' ')), soigne = typesDe(s.dmgType)[0] === 'healing' || (!s.dmgType && /(recupere|regagne|rend)[^.]*points? de vie/.test(texte));
        const des = estDes(s.dmg) ? [degats(s.dmg, s.dmgType)] : [], mode = s.mode === 'attack' || s.mode === 'save' ? s.mode : des.length ? (soigne ? 'heal' : 'damage') : 'utility';
        const acts = {
            attack: () => activite('attack', { activation: t, attack: { ability: '', bonus: '', flat: false, critical: { threshold: null }, type: { value: p.units === 'touch' ? 'melee' : 'ranged', classification: 'spell' } }, damage: { includeBase: true, parts: des } }),
            save: () => activite('save', { activation: t, damage: { onSave: niveau || /moitie/.test(texte) ? 'half' : 'none', parts: des }, save: { ability: caracDe(s.saveAbility) ? [caracDe(s.saveAbility)] : [], dc: { calculation: 'spellcasting', formula: '' } } }),
            heal: () => activite('heal', { activation: t, healing: Object.assign(des[0] || {}, { types: ['healing'] }) }),
            damage: () => activite('damage', { activation: t, damage: { parts: des } }),
            utility: () => activite('utility', { activation: t })
        };
        return {
            name: str(s.name) || 'Sort', type: 'spell',
            system: {
                description: desc([s.desc, s.notes && esc(s.notes)].map(str).filter(Boolean).join('\n\n')), level: Math.min(9, Math.max(0, niveau)), school: '',
                materials: { value: str(c.mat), consumed: false, cost: 0, supply: 0 }, properties: props,
                method: 'spell', prepared: prepare, activation: t, duration: duree(str(s.duration).replace(/^concentration\s*[,:]?\s*/i, '')), range: p, activities: acts[mode]()
            }
        };
    }

    function affaire(o, munitions) {
        const max = ent(o.chargesMax), mun = !!o.id && munitions.includes(o.id), porte = max || o.equipped || o.attuned, prix = str(o.value).match(/(\d+)\s*(pc|pa|pe|po|pp)?/i);
        return {
            name: str(o.name) || 'Objet', type: mun ? 'consumable' : porte ? 'equipment' : 'loot',
            system: Object.assign({
                description: desc([o.desc, o.notes].map(str).filter(Boolean).join('\n\n')), quantity: o.qty == null || o.qty === '' ? 1 : Math.max(0, ent(o.qty)),
                weight: { value: dec(o.weight) || 0, units: /lb|livre/i.test(str(o.weight)) ? 'lb' : 'kg' }, rarity: rarete(o.rarity), identified: true,
                price: { value: prix ? +prix[1] : 0, denomination: { pc: 'cp', pa: 'sp', pe: 'ep', po: 'gp', pp: 'pp' }[prix && str(prix[2]).toLowerCase()] || 'gp' }
            }, mun ? { type: { value: 'ammo', subtype: '' } } : porte ? { type: { value: 'trinket', baseItem: '' }, equipped: !!o.equipped, attunement: o.attuned ? 'required' : '', attuned: !!o.attuned,
                uses: max ? charges(max, ent(o.charges), o.recharge) : { max: '', spent: 0, recovery: [] }, activities: max ? activite('utility', { consumption: depense }) : {} } : { type: { value: 'gear', subtype: '' } })
        };
    }

    const ARMURES = { light: 'light', medium: 'medium', heavy: 'heavy', shield: 'shield' };
    const armure = (a) => ({ name: str(a.name) || (a.kind === 'shield' ? 'Bouclier' : 'Armure'), type: 'equipment', system: { description: desc(''), quantity: 1, weight: { value: 0, units: 'kg' }, identified: true, equipped: !!a.equipped, proficient: 1, type: { value: ARMURES[a.kind] || 'light', baseItem: '' },
        properties: a.isMagic ? ['mgc'] : [], armor: { value: ent(a.base, a.kind === 'shield' ? 2 : 10), magicalBonus: a.isMagic && ent(a.magic) ? String(ent(a.magic)) : '', dex: a.kind === 'medium' ? ent(a.dexMax, 2) : null } } });

    /** Une capacité, et sa réserve d'utilisations si elle en a une. */
    function capacite(t, r) {
        const max = r ? ent(r.max) : 0, pris = max && Array.isArray(r.used) ? r.used.slice(0, max).filter(Boolean).length : 0;
        return { name: str((t || r).name) || 'Capacité', type: 'feat', system: { description: desc(t && t.desc), type: { value: { race: 'race', feat: 'feat' }[t && t.type] || 'class', subtype: '' }, requirements: t && ent(t.level) ? 'Niveau ' + ent(t.level) : '',
            uses: max ? charges(max, max - pris, r.regenMode || 'long') : { max: '', spent: 0, recovery: [] }, activities: max ? activite('utility', { activation: { type: 'special', value: null, condition: '', override: false }, consumption: depense }) : {} } };
    }

    /** Les classes : la liste du multiclassage, « Guerrier 3 / Roublard 2 », ou la classe toute seule. */
    function classes(P, d) {
        let l = liste(lire(d, 'dnd-classes')).map(c => ({ nom: str(c.nom), niveau: ent(c.niveau), sous: str(c.sousClasse) })).filter(c => c.nom && c.niveau > 0);
        if (!l.length) { const m = str(P.className).split(/[/,+]/).map(x => x.trim().match(/^(.*\D)\s*(\d+)$/)); if (m.length > 1 && m.every(Boolean)) l = m.map(x => ({ nom: x[1].trim(), niveau: +x[2], sous: '' })); }
        if (l.length < 2 || l.reduce((t, c) => t + c.niveau, 0) !== P.level) l = [{ nom: l.length === 1 ? l[0].nom : str(P.className) || 'Classe', niveau: P.level, sous: '' }];
        if (!l.some(c => c.sous)) l[0].sous = str(P.subclass);
        const connues = (window.SRD && window.SRD.homebrew && window.SRD.homebrew.all().classes) || [], de = (nom) => { const c = connues.find(x => plat(x.name) === plat(nom)); return c ? ent(c.hit_die || c.hitDie || c.hd) : 0; };
        const toutes = l.length > 1 && l.every(c => de(c.nom)); let reste = P.hitDice.spent; return l.map((c, i) => { const spent = Math.min(reste, c.niveau); reste -= spent; return { ...c, spent, de: toutes ? de(c.nom) : ent((str(P.hitDice.size).match(/\d+/) || [8])[0], 8), id: ID + String(10 + i).padStart(5, '0') }; });
    }

    // ---------- La marque de chaque objet ----------
    // Le module Foundry (dossier foundry/) s'en sert pour retrouver un objet d'un export à l'autre (« cle »)
    // et savoir s'il a changé sur la fiche (« empreinte », sans compter ce qui se dépense en jouant).
    const FAMILLES = { weapon: 'arme', spell: 'sort', feat: 'capacite', class: 'classe', subclass: 'sous-classe', race: 'race', background: 'historique' };
    function empreinte(texte) {
        let a = 0xdeadbeef, b = 0x41c6ce57;
        for (let i = 0; i < texte.length; i++) { const c = texte.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
        return (a >>> 0).toString(36) + (b >>> 0).toString(36);
    }
    function marquer(items) {
        const vus = {};
        items.forEach(o => {
            const base = (FAMILLES[o.type] || 'objet') + '/' + slug(o.name), n = vus[base] = (vus[base] || 0) + 1;
            o.flags = { 'bones-and-blades': { cle: base + '/' + n, empreinte: empreinte(JSON.stringify([o.name, o.type, o.system], (k, v) => (k === 'spent' ? undefined : v))) } };
        });
    }

    // ---------- Le personnage ----------
    /** P : la fiche lue par sheetView (sheet-io.js) ; d : le stockage brut de cette fiche. */
    function versFoundry(P, d) {
        const t = (id) => str(d['dnd-sheet-' + id]), oui = (id) => /^(true|1|on)$/.test(t(id)), brut = objet(lire(d, 'dnd-fiche')), lost = [], items = [];
        const X = { plus: objet(brut.plus), fixe: objet(brut.fixe), toujours: Array.isArray(brut.toujours) ? brut.toujours : [], bonus: liste(brut.bonus).filter(b => b.on && Array.isArray(b.cibles)) };
        const pb = 2 + Math.floor((P.level - 1) / 4), mod = (k) => modDe(P.abilities[k]), nb = (n, un, des) => `${n} ${n > 1 ? des : un}`;

        const cl = classes(P, d), race = ID + '00020', origine = ID + '00021';
        cl.forEach((c, i) => {
            items.push({ _id: c.id, name: c.nom, type: 'class', system: { description: desc(''), identifier: slug(c.nom), levels: c.niveau, hd: { denomination: 'd' + c.de, spent: c.spent, additional: '' } } });
            if (c.sous) items.push({ name: c.sous, type: 'subclass', system: { description: desc(''), identifier: slug(c.sous), classIdentifier: slug(c.nom) } });
        });
        if (P.race) items.push({ _id: race, name: P.race, type: 'race', system: { description: desc(''), identifier: slug(P.race) } });
        if (P.background) items.push({ _id: origine, name: P.background, type: 'background', system: { description: desc(''), identifier: slug(P.background) } });

        const sorts = liste(P.spells), niv = sorts.filter(s => ent(s.level)), prets = niv.filter(s => s.prepared).length, prepa = brut.prepa ? !!brut.prepa.oui : prets > 0;
        sorts.forEach(s => items.push(sort(s, X, !prepa)));
        const attaques = liste(P.attacks), munitions = attaques.map(a => a.ammoItem).filter(Boolean);
        attaques.forEach((a, i) => items.push(arme(a, i, P, X)));
        liste(objet(lire(d, 'dnd-armor')).armors).forEach(a => items.push(armure(a)));
        liste(P.inventory).forEach(o => items.push(affaire(o, munitions)));
        const reserves = liste(P.feats).slice();
        liste(P.traits).forEach(x => { const i = reserves.findIndex(r => r.trait === x.name || r.name === x.name); items.push(capacite(x, i < 0 ? null : reserves.splice(i, 1)[0])); });
        reserves.forEach(r => items.push(capacite(null, r)));

        // « Mes bonus » : Foundry a une case pour presque tous.
        const pour = (c) => somme(X.bonus.filter(b => b.cibles.includes(c)).map(b => formule(b.valeur)));
        const comp0 = pour('comp0');      // « Touche-à-tout » : écrit compétence par compétence, car l'option de Foundry dépend de ses réglages
        if (pour('test')) lost.push('ton bonus aux tests de caractéristique sans compétence');

        const abilities = {}, skills = {}, spells = {};
        CARACS.forEach(k => { abilities[k] = { value: P.abilities[k], proficient: P.saves[k] ? 1 : 0, bonuses: { check: '', save: somme([ent(t('skill-bonus-save-' + k)), P.saves[k] === 2 ? '@prof' : '']) } }; });
        Object.entries(COMPS).forEach(([k, [abr, carac]]) => { const m = Math.max(0, Math.min(2, P.skills[k] || 0)); const plus = somme([ent(t('skill-bonus-' + k)), m ? '' : comp0]); skills[abr] = { value: m, ability: carac, bonuses: { check: plus, passive: '' }, roll: { bonus: plus } }; });      // « bonuses » : version 5 ; « roll » : version 6
        liste(P.slots).forEach((s, i) => { const max = ent(s.total); if (max > 0 && i < 9) spells['spell' + (i + 1)] = { value: Math.max(0, max - (Array.isArray(s.used) ? s.used.slice(0, max).filter(Boolean).length : 0)), override: max }; });

        // Initiative et magie : la fiche a le total, on ne transmet que l'écart avec ce que Foundry calcule seul.
        const ecart = (total, calcule) => (str(total) === '' ? '' : somme([ent(total) - calcule])), carac = caracDe(P.spellcasting);
        const magieAtt = carac ? ecart(P.spellAttack, pb + mod(carac)) : '', magieDd = carac ? ecart(P.spellDc, 8 + pb + mod(carac)) : '';

        const coche = (paires) => paires.filter(x => oui(x[0])).map(x => x[1]);
        const compte = (l) => [1, 2, 3].filter(i => oui('death-' + l + i)).length;
        if (P.avatar) lost.push('le portrait, sauf avec le module Bones & Blades pour Foundry');
        if (t('prof-tools')) lost.push('les maîtrises d’outils (' + t('prof-tools') + ')');
        if (Object.keys(d).some(k => /^dnd-sheet-cond-/.test(k) && /^(true|1|on)$/.test(str(d[k])))) lost.push('les états en cours');
        if (P.profBonus && P.profBonus !== pb) lost.push(`ton bonus de maîtrise de ${signe(P.profBonus)} : Foundry le calcule d’après le niveau (${signe(pb)})`);
        if (liste(P.companions).length) lost.push(nb(P.companions.length, 'compagnon', 'compagnons') + ' : dans Foundry, chacun est un personnage à part');
        if (liste(P.journal).length) lost.push('le journal de bord');
        if (niv.some(s => str(s.dmg))) lost.push('les dégâts en plus quand un sort est lancé à un niveau supérieur : ils restent écrits dans sa description');
        if (cl.length > 1 && P.hitDice.spent) lost.push('la classe d’où viennent tes dés de vie dépensés : vérifie-les');

        marquer(items);
        const actor = {
            name: P.name, type: 'character',
            prototypeToken: { name: P.name, actorLink: true, disposition: 1, sight: { enabled: true } },      // le jeton d'un joueur suit sa fiche, et voit
            system: {
                abilities, skills, spells, currency: P.coins,
                attributes: {
                    ac: str(P.ac) === '' ? { calc: 'default' } : { flat: ent(P.ac), calc: 'flat', formula: '' },
                    hp: { value: P.hp.value, max: P.hp.max || null, temp: P.hp.temp || null, tempmax: null },
                    init: { ability: '', bonus: ecart(t('initiative'), mod('dex')) },
                    movement: { walk: dec(P.speed) == null ? null : String(dec(P.speed)), units: unite(P.speed), hover: false },
                    spellcasting: carac, death: { success: compte('s'), failure: compte('f') },
                    exhaustion: Math.max(0, Math.min(6, ent(t('exhaustion-level')))), inspiration: oui('heroic-inspiration')
                },
                bonuses: {
                    abilities: { check: '', save: pour('save'), skill: pour('comp') }, spell: { dc: magieDd },
                    mwak: { attack: pour('toucher'), damage: pour('degats') }, rwak: { attack: somme([pour('toucher'), pour('distance')]), damage: pour('degats') },
                    msak: { attack: magieAtt, damage: '' }, rsak: { attack: magieAtt, damage: '' }
                },
                details: { biography: { value: html(P.backstory), public: '' }, alignment: P.alignment, xp: { value: Math.max(0, P.xp) }, appearance: P.appearance, originalClass: cl[0].id, race: P.race ? race : null, background: P.background ? origine : null },
                traits: {
                    size: TAILLES[str(P.size).toLowerCase()] || 'med', languages: { value: [], custom: P.languages },
                    dr: { value: [], custom: P.resist }, di: { value: [], custom: P.immune }, dv: { value: [], custom: P.vulnerable },
                    armorProf: { value: coche([['prof-armor-light', 'lgt'], ['prof-armor-med', 'med'], ['prof-armor-heavy', 'hvy'], ['prof-armor-shield', 'shl']]), custom: '' },
                    weaponProf: { value: coche([['prof-weapon-simple', 'sim'], ['prof-weapon-martial', 'mar']]), custom: '' }
                }
            },
            items, effects: [],
            flags: { 'bones-and-blades': { format: 'bones-and-blades/foundry', version: 3, exported: new Date().toISOString() } },
            // Lu par le module seulement : Foundry ignore ce qu'il ne connaît pas.
            ...(/^"?data:image\//.test(str(P.avatar)) ? { bonesblades: { portrait: str(P.avatar).replace(/^"|"$/g, '') } } : {})
        };
        return { actor, lost };
    }

    window.FoundryExport = { versFoundry };
})();
