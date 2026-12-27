// Les calculs : chaque chiffre de la fiche sait dire d'où il vient, et tout peut se corriger.
(function () {
    const CARACS = M.CARACS = [['str', 'Force', ['Athlétisme']], ['dex', 'Dextérité', ['Acrobaties', 'Discrétion', 'Escamotage']], ['con', 'Constitution', []],
        ['int', 'Intelligence', ['Arcanes', 'Histoire', 'Investigation', 'Nature', 'Religion']], ['wis', 'Sagesse', ['Dressage', 'Intuition', 'Médecine', 'Perception', 'Survie']], ['cha', 'Charisme', ['Intimidation', 'Persuasion', 'Représentation', 'Tromperie']]];
    const nomCarac = M.nomCarac = (k) => CARACS.find(c => c[0] === k)[1];
    const caracDe = (comp) => CARACS.find(c => c[2].includes(comp))[0];

    // À quoi un bonus peut s'ajouter, et combien il peut valoir.
    M.CIBLES = [['comp0', 'Compétences non maîtrisées'], ['comp', 'Toutes les compétences'], ['test', 'Tests de caractéristique'], ['save', 'Toutes les sauvegardes'], ['toucher', 'Attaques'], ['distance', 'Attaques à distance'], ['degats', 'Dégâts des armes'], ['sorts', 'Attaque et DD des sorts'], ['ca', 'Classe d’armure'], ['init', 'Initiative'], ['vitesse', 'Vitesse, en mètres']];
    M.VALEURS = () => [['demi', 'La moitié de ma maîtrise'], ['pb', 'Ma maîtrise']].concat(CARACS.map(c => ['mod:' + c[0], 'Mon modificateur de ' + c[1]]));
    M.PRETS = (edition) => [
        { nom: 'Touche-à-tout', qui: 'Barde', cibles: edition === '5e' ? ['comp0', 'test', 'init'] : ['comp0'], valeur: 'demi' },
        { nom: 'Aura de protection', qui: 'Paladin', cibles: ['save'], valeur: 'mod:cha' },
        { nom: 'Anneau de protection', qui: 'Objet magique', cibles: ['ca', 'save'], valeur: 1 },
        { nom: 'Style de défense', qui: 'Style de combat', cibles: ['ca'], valeur: 1 },
        { nom: 'Vigilant', qui: 'Don', cibles: ['init'], valeur: edition === '5e' ? 5 : 'pb' }
    ];

    // Transformé, une partie des caractéristiques est celle de la bête (betes.js).
    const bete = (k) => M.P.forme && M.P.forme.prises.includes(k) ? M.P.forme.bete : null;
    M.score = (k) => bete(k) ? bete(k).scores[k] : M.P.scores[k];
    const mod = (k) => Math.floor((M.score(k) - 10) / 2);
    const combien = M.combien = (v) => v === 'demi' ? Math.floor(M.val('pb').total / 2) : v === 'pb' ? M.val('pb').total : String(v).startsWith('mod:') ? mod(v.slice(4)) : +v || 0;

    const ent = (v, d = 0) => { const n = parseInt(v, 10); return isNaN(n) ? d : n; };
    // ---------- Les armes : quelle caractéristique, quelle allonge ----------
    M.genreArme = (a) => a.arme || (/lanc/i.test(a.props) ? 'thrown' : /munition|portée/i.test(a.props) || /\d\s*\/\s*\d/.test(a.portee) ? 'ranged' : 'melee');
    /** La caractéristique d'une attaque, ou rien si le joueur a écrit ses chiffres à la main. */
    M.caracArme = (a) => { const mieux = mod('dex') >= mod('str') ? 'dex' : 'str'; return a.carac === 'str' || a.carac === 'dex' ? a.carac : a.carac === 'best' ? mieux : a.carac !== 'auto' ? '' : /finesse/i.test(a.props) ? mieux : M.genreArme(a) === 'ranged' ? 'dex' : 'str'; };
    /** La classe d'armure, d'après les armures portées (« Mon armure »). */
    function armure(parts) {
        const d = M.P.armure, l = d.armors || [], corps = l.find(a => a.equipped && a.kind !== 'shield'), bouclier = l.find(a => a.equipped && a.kind === 'shield'), dex = mod('dex');
        if (corps) { parts.push([corps.name || 'Armure', ent(corps.base, 10)]); if (corps.kind === 'light') parts.push(['Dextérité', dex]); if (corps.kind === 'medium') { const max = corps.dexMax === '' || corps.dexMax == null ? 2 : ent(corps.dexMax, 2); parts.push([`Dextérité, ${max} au plus`, Math.min(dex, max)]); } if (corps.isMagic && ent(corps.magic)) parts.push(['Magie de l’armure', ent(corps.magic)]); }
        else { parts.push(['Sans armure', d.unarmored === 'custom' ? ent(d.customBase, 10) : 10], ['Dextérité', dex]); if (d.unarmored === 'barbarian') parts.push(['Constitution', mod('con')]); if (d.unarmored === 'monk' && !bouclier) parts.push(['Sagesse', mod('wis')]); if (d.unarmored === 'sorcerer' || (d.unarmored === 'bard' && !bouclier)) parts.push(['Charisme', mod('cha')]); }
        if (bouclier) parts.push([bouclier.name || 'Bouclier', ent(bouclier.base, 2) + (bouclier.isMagic ? ent(bouclier.magic) : 0)]);
        [d.misc || []].flat().filter(Boolean).forEach(m => { if (ent(m.value)) parts.push([m.label || 'Bonus', ent(m.value)]); });
    }
    /** Ce que « Mes bonus » et « Ajouter ou retirer » apportent à une case. */
    const CIBLE = { ca: ['ca'], vitesse: ['vitesse'], pvmax: [] };
    M.apport = (cle) => M.P.bonus.filter(b => b.on && b.cibles.some(c => CIBLE[cle].includes(c))).reduce((t, b) => t + combien(b.valeur), +M.P.plus[cle] || 0);

    /** La valeur d'une case de la fiche : { total, parts: [[pourquoi, combien], …] }. */
    M.val = (cle) => {
        const P = M.P, [genre, quoi] = cle.split(':'), parts = [], forme = P.forme, seul = forme && forme.genre === 'meta'; let cibles = [];
        if (genre === 'mod') { parts.push([nomCarac(quoi) + ' de ' + M.score(quoi), mod(quoi)]); cibles = ['test']; }
        if (genre === 'pb') parts.push(['Niveau ' + P.niveau, 2 + Math.floor((P.niveau - 1) / 4)]);
        if (genre === 'save') { parts.push([nomCarac(quoi), mod(quoi)]); if (P.sauves[quoi] && !seul) parts.push([P.sauves[quoi] === 2 ? 'Maîtrise doublée' : 'Maîtrise', M.val('pb').total * P.sauves[quoi]]); cibles = ['save']; }
        if (genre === 'comp') { const m = seul ? 0 : P.comps[quoi] || 0, c = caracDe(quoi); parts.push([nomCarac(c), mod(c)]); if (m) parts.push([m === 2 ? 'Maîtrise doublée' : 'Maîtrise', M.val('pb').total * m]); cibles = m ? ['comp'] : ['comp', 'comp0']; const n = forme?.bete.comps[quoi]; if (n > parts.reduce((s, p) => s + p[1], 0)) { parts.length = 0; parts.push([forme.bete.nom, n]); } }
        if (genre === 'init') { parts.push(['Dextérité', mod('dex')]); cibles = ['init']; }
        if (genre === 'ca') { if (forme?.lune && 13 + mod('wis') > forme.bete.ca) parts.push(['Druide de la Lune', 13], [nomCarac('wis'), mod('wis')]); else if (forme) parts.push([forme.bete.nom, forme.bete.ca]); else { if (P.armure.auto) armure(parts); else if (P.base.ca == null) parts.push(['Sans armure', 10], ['Dextérité', mod('dex')]); else parts.push(['Écrite sur la fiche', P.base.ca]); cibles = ['ca']; } }
        if (genre === 'passive') parts.push(['Base', 10], ['Perception', M.val('comp:Perception').total]);
        if (genre === 'vitesse') { const pied = P.unite === 'ft' ? 10 / 3 : 1, base = forme ? parseFloat(forme.bete.vitesse.replace(',', '.')) * pied || 0 : P.base.vitesse ?? 9 * pied; parts.push([forme ? forme.bete.nom : 'Vitesse de départ', base]); cibles = ['vitesse']; if (P.epuise) parts.push(M.edition === '5e' ? ['Épuisement', P.epuise >= 5 ? -base : P.epuise >= 2 ? -base / 2 : 0] : ['Épuisement', -1.5 * pied * P.epuise]); }
        if (genre === 'pvmax') { parts.push(forme?.mode === 'pv' ? [forme.bete.nom, forme.bete.pv] : ['Points de vie de départ', P.base.pvmax]); if (M.edition === '5e' && P.epuise >= 4) parts.push(['Épuisement', -Math.ceil(parts[0][1] / 2)]); }
        if (genre === 'sortatt' || genre === 'sortdd') { if (genre === 'sortdd') parts.push(['Base', 8]); if (P.magie) parts.push([nomCarac(P.magie), mod(P.magie)]); parts.push(['Maîtrise', M.val('pb').total]); cibles = ['sorts']; }
        if (genre === 'toucher' || genre === 'degats') {
            const a = P.attaques[+quoi], k = M.caracArme(a), t = genre === 'toucher'; cibles = t ? (M.genreArme(a) === 'ranged' ? ['toucher', 'distance'] : ['toucher']) : ['degats'];
            if (k) { parts.push([nomCarac(k), mod(k)]); if (t && !a.sansMaitrise) parts.push(['Maîtrise', M.val('pb').total]); const b = +(t ? a.bonus : a.bonusD) || 0; if (b) parts.push(['L’arme', b]); if (!t && /[+-]\s*\d+\s*$/.test(a.de)) parts.length = 0; }      // des dégâts écrits « 1d8+3 » ont déjà leur bonus
            else if (t) parts.push(['Écrit sur la fiche', parseInt(String(a.main).replace('−', '-').match(/[+-]?\d+/) || 0, 10)]);
        }
        P.bonus.forEach(b => { if (b.on && b.cibles.some(c => cibles.includes(c))) parts.push([b.nom, combien(b.valeur)]); });
        const plus = +P.plus[cle] || 0; if (plus) parts.push(['Ton ajout', plus]);
        const total = P.fixe[cle] !== undefined && P.fixe[cle] !== '' ? +P.fixe[cle] : parts.reduce((s, p) => s + p[1], 0);
        return { total: genre === 'vitesse' ? Math.max(0, total) : total, parts, fixe: P.fixe[cle] !== undefined && P.fixe[cle] !== '' };
    };
    M.signe = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
    M.metres = (n) => M.P.unite === 'ft' ? Math.round(n) + ' pieds' : String(n.toFixed(2)).replace('.', ',').replace(/,00$/, '') + ' m';
    /** « Guerrier 3 / Roublard 2 » se suffit ; « Guerrier » tout seul reçoit son niveau. */
    M.direClasse = (P) => /\d/.test(P.classe) ? P.classe : P.classe ? `${P.classe} niveau ${P.niveau}` : `Niveau ${P.niveau}`;
})();
