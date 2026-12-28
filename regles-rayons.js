// =====================================================
// regles-rayons.js — comment se trient les monstres, les objets, les sorts…
//
// Un rayon décrit ses choix (« facettes »), ses façons de ranger et la ligne de résumé
// de chaque fiche. Une facette : { k, nom, forme: 'ronds' | 'mots', get(fiche) → une valeur
// ou plusieurs, dire(valeur), ordre, plus: true (rangée dans « Plus de choix ») }.
// Les données officielles gardent des mots anglais (« evocation »), les créations sont en
// français (« Évocation ») : `get` rend toujours le mot français, pour ne pas l'avoir deux fois.
// =====================================================
(function () {
    'use strict';
    const maj = (s) => s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '';
    // Le dessin de chaque don d'origine, pour les filtres des historiques.
    const DONS = { 'Initié à la magie': 'Arcanes', 'Façonneur': 'Outils', 'Musicien': 'Barde', 'Doué': 'Expertise', 'Vigilant': 'Perception', 'Guérisseur': 'Médecine', 'Robuste': 'Constitution', 'Chanceux': 'd12', 'Bagarreur de tavernes': 'Moine', 'Sauvagerie martiale': 'Barbare' };
    const ECOLES = { abjuration: 'Abjuration', conjuration: 'Invocation', divination: 'Divination', enchantment: 'Enchantement',
        evocation: 'Évocation', illusion: 'Illusion', necromancy: 'Nécromancie', transmutation: 'Transmutation' };
    const CLASSES = { barbarian: 'Barbare', bard: 'Barde', cleric: 'Clerc', druid: 'Druide', fighter: 'Guerrier', monk: 'Moine',
        paladin: 'Paladin', ranger: 'Rôdeur', rogue: 'Roublard', sorcerer: 'Ensorceleur', warlock: 'Occultiste', wizard: 'Magicien' };
    const TAILLES = { TP: 'Très petite', P: 'Petite', M: 'Moyenne', G: 'Grande', TG: 'Très grande', Gig: 'Gigantesque' };
    const EQUIP = { weapon: 'Armes', armor: 'Armures', 'adventuring-gear': 'Matériel d’aventurier', tools: 'Outils', 'mounts-and-vehicles': 'Montures et véhicules' };
    const RARETES = ['Courant', 'Peu courant', 'Rare', 'Très rare', 'Légendaire', 'Artefact', 'Variable'];
    const PRIX = ['Moins de 1 po', 'De 1 à 10 po', 'De 10 à 100 po', 'Plus de 100 po'];

    // ---------- Petites lectures ----------
    const fraction = (v) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' })[v] || String(v == null ? '' : v);
    /** « 5 pa » → 0,5 (en pièces d'or) ; null si le prix n'est pas un nombre. */
    function enPo(cout) {
        const m = String(cout || '').replace(/[\s\u00a0\u202f.](?=\d{3})/g, '').match(/([\d,.]+)\s*(pc|pa|pe|po|pp)/i);
        return m ? parseFloat(m[1].replace(',', '.')) * { pc: .01, pa: .1, pe: .5, po: 1, pp: 10 }[m[2].toLowerCase()] : null;
    }
    const tranche = (e) => { const p = enPo(e.cost); return p == null ? [] : PRIX[p < 1 ? 0 : p <= 10 ? 1 : p <= 100 ? 2 : 3]; };
    /** « peu courante (+1), rare (+2) » → les deux raretés, au masculin. */
    function raretes(e) {
        const mots = String(e.rarity || '').toLowerCase().replace(/courante/g, 'courant').match(/peu courant|courant|très rare|rare(?!té)|légendaire|artefact|variable/g) || [];
        return [...new Set(mots.map(maj))];
    }
    const puissance = (e) => { const c = Number(e.cr) || 0; return c <= 10 ? c : c <= 16 ? 11 : 17; };
    function temps(e) {
        const t = String(e.casting_time || '').toLowerCase();
        return !t ? [] : /bonus/.test(t) ? 'Une action bonus' : /réaction/.test(t) ? 'Une réaction' : /action/.test(t) ? 'Une action' : 'Plus de temps';
    }
    const genreMonstre = (e) => /^nuée/i.test(e.type || '') ? 'Nuée' : maj(String(e.type || '').split(/ \(|,/)[0].trim().toLowerCase());
    function dons(e) {
        const v = String(e.speed || '').toLowerCase(), l = [];
        if (/\bvol/.test(v)) l.push('Vole');
        if (/nage/.test(v)) l.push('Nage');
        if (/fouissement|creus/.test(v)) l.push('Creuse');
        if (/escalade/.test(v)) l.push('Grimpe');
        if ((e.legendary_actions || []).length) l.push('Légendaire');
        if ((e.traits || []).concat(e.actions || []).some(t => /^(incantation|sorts innés|incantation innée)/i.test(t.name || ''))) l.push('Lance des sorts');
        return l;
    }
    const degats = (e) => e.damage && e.damage.dice ? e.damage.dice : e.armor_class && e.armor_class.base ? 'CA ' + e.armor_class.base : '';

    // ---------- Les dons ---------- (dons.js lit leur sorte et leurs choix)
    const CARACS = ['Force', 'Dextérité', 'Constitution', 'Intelligence', 'Sagesse', 'Charisme'];
    const SORTES = window.Dons.CATEGORIES.map(c => c[1]).concat('Non précisée');
    const sorte = (e) => window.Dons.nommer(window.Dons.categorie(e)) || 'Non précisée';
    const lus = new WeakMap();
    const choixDe = (e) => { if (!lus.has(e)) lus.set(e, window.Dons.choix(e)); return lus.get(e); };
    /** Les caractéristiques qu'un don peut augmenter : les six s'il laisse choisir. */
    const augmente = (e) => choixDe(e).filter(c => c.type.startsWith('carac')).flatMap(c => (c.parmi || []).length ? CARACS.filter(x => c.parmi.includes(x)) : CARACS);
    const DONNE = [['Compétence', /^comp/], ['Expertise', /^(expertise|compmieux)$/], ['Sauvegarde', /^caracsauve$/], ['Sort', /^sort$/], ['Langue', /^langue$/], ['Outil', /outil$/], ['Autre choix', /^autre$/]];
    const donne = (e) => DONNE.filter(([, r]) => choixDe(e).some(c => r.test(c.type))).map(x => x[0]);
    const PREREQUIS = ['Sans prérequis', 'Niveau 4', 'Niveau 19', 'Savoir lancer des sorts', 'Caractéristique', 'Maîtrise', 'Autre'];
    function prerequis(e) {
        const p = String(e.prerequisite || '').toLowerCase(), l = [], n = p.match(/niv(?:eau|\.)?\s*(\d+)/);
        if (!p.trim() || /^(aucun|sans|[-–—])/.test(p.trim())) return 'Sans prérequis';
        if (n) l.push('Niveau ' + n[1]);
        if (/sorts?\b|incantation|magie/.test(p)) l.push('Savoir lancer des sorts');
        if (CARACS.some(c => p.includes(c.toLowerCase()))) l.push('Caractéristique');
        if (/maîtrise|formation/.test(p)) l.push('Maîtrise');
        return l.length ? l : 'Autre';
    }
    const competences = (e) => (e.proficiencies || {}).skills || e.skills || [];
    /** « Barbare (maison) » a le dessin du barbare. */
    const CLASSE_DE = (nom) => [...Object.values(CLASSES), 'Artificier'].find(c => String(nom || '').toLowerCase().includes(c.toLowerCase()));
    const magie = (e) => ({ full: 'Lanceur complet', half: 'Demi-lanceur', third: 'Tiers-lanceur', pact: 'Magie de pacte' })[(e.spellcasting || {}).type] || 'Sans magie';

    const nouvelle = () => window.SRD.getEdition() === '2024';      // la 5.5e dit « espèce », la 5e « race »
    const parNom = { nom: 'nom', val: e => e.name };
    const RAYONS = {
        monsters: {
            un: 'un monstre', plusieurs: 'monstres',
            facettes: [
                { k: 'fp', nom: 'Puissance', forme: 'ronds', get: puissance, num: true, dire: v => v === 11 ? '11 à 16' : v === 17 ? '17 et plus' : fraction(v), lire: v => 'Facteur de puissance ' + (v === 11 ? '11 à 16' : v === 17 ? '17 et plus' : fraction(v)) },
                { k: 'genre', nom: 'Genre', forme: 'mots', get: genreMonstre },
                { k: 'taille', nom: 'Taille', forme: 'mots', plus: true, ordre: Object.values(TAILLES), get: e => String(e.size || '').split(/\s+ou\s+/).map(s => TAILLES[s] || maj(s)) },
                { k: 'don', nom: 'Particularité', forme: 'mots', plus: true, get: dons }],
            ranger: [{ nom: 'puissance', val: e => Number(e.cr) || 0, titre: e => 'Puissance ' + fraction(Number(e.cr) || 0) }, parNom, { nom: 'genre', val: genreMonstre, titre: genreMonstre }],
            icone: e => [genreMonstre(e)],
            resume: e => [e.ac && 'CA ' + parseInt(e.ac, 10), e.hp && e.hp + ' PV', genreMonstre(e).toLowerCase()]
        },
        'magic-items': {
            un: 'un objet magique', plusieurs: 'objets magiques',
            facettes: [
                { k: 'rarete', nom: 'Rareté', forme: 'mots', ordre: RARETES, get: raretes },
                { k: 'genre', nom: 'Genre', forme: 'mots', get: e => String(e.type || '').split(' (')[0].trim() },
                { k: 'lien', nom: 'Harmonisation', forme: 'mots', get: e => e.attunement ? 'À harmoniser' : 'Sans harmonisation' }],
            ranger: [{ nom: 'rareté', val: e => { const i = RARETES.indexOf(raretes(e)[0]); return i < 0 ? 9 : i; }, titre: e => raretes(e)[0] || 'Rareté non précisée' }, parNom,
                { nom: 'genre', val: e => String(e.type || '').split(' (')[0], titre: e => String(e.type || 'Autres').split(' (')[0] }],
            icone: e => [String(e.type || '').split(' (')[0].trim(), raretes(e)[0]],
            resume: e => [e.type, e.attunement && 'à harmoniser']
        },
        equipment: {
            un: 'un objet', plusieurs: 'objets',
            facettes: [
                { k: 'genre', nom: 'Genre', forme: 'mots', ordre: Object.values(EQUIP), get: e => EQUIP[e.category] || maj(e.type || e.category) },
                { k: 'prix', nom: 'Prix', forme: 'mots', ordre: PRIX, get: tranche },
                { k: 'botte', nom: 'Botte', forme: 'mots', plus: true, get: e => e.category === 'weapon' && e.mastery_name || [] },
                { k: 'arme', nom: 'Pour les armes', forme: 'mots', plus: true, get: e => e.category !== 'weapon' ? [] : [e.weapon_category === 'Martial' ? 'De guerre' : 'Courante', e.weapon_range === 'Ranged' ? 'À distance' : 'Corps à corps'] }],
            ranger: [{ nom: 'genre', val: e => { const i = Object.keys(EQUIP).indexOf(e.category); return i < 0 ? 9 : i; }, titre: e => EQUIP[e.category] || maj(e.type) || 'Autres' }, parNom,
                { nom: 'prix', val: e => { const p = enPo(e.cost); return p == null ? 1e9 : p; }, titre: e => tranche(e).length ? tranche(e) : 'Prix non précisé' }],
            icone: e => [EQUIP[e.category]],
            resume: e => [degats(e), e.cost]
        },
        masteries: { un: 'une botte', plusieurs: 'bottes', edition: '2024',
            icone: e => [window.Icones.botte(e.id, e.dessin)],
            facettes: [{ k: 'quand', nom: 'Elle sert', forme: 'mots', get: e => ({ rate: 'Quand tu rates', toujours: 'À chaque attaque' })[e.quand] || 'Quand tu touches' }],
            resume: e => [(e.weapons || []).join(', ')] },
        spells: {
            un: 'un sort', plusieurs: 'sorts',
            facettes: [
                { k: 'niveau', nom: 'Niveau', forme: 'ronds', num: true, tous: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], get: e => Number(e.level) || 0, dire: v => v ? String(v) : 'M', lire: v => v ? 'Niveau ' + v : 'Sorts mineurs' },
                { k: 'classes', nom: 'Pour qui', forme: 'mots', get: e => (e.classes || []).map(c => CLASSES[c] || maj(c)) },
                { k: 'temps', nom: 'Se lance avec', forme: 'mots', plus: true, ordre: ['Une action', 'Une action bonus', 'Une réaction', 'Plus de temps'], get: temps },
                { k: 'ecole', nom: 'École', forme: 'mots', plus: true, get: e => ECOLES[e.school] || maj(e.school) },
                { k: 'special', nom: 'Particularité', forme: 'mots', plus: true, get: e => [e.concentration && 'Concentration', e.ritual && 'Rituel'].filter(Boolean) }],
            ranger: [{ nom: 'niveau', val: e => Number(e.level) || 0, titre: e => Number(e.level) ? 'Niveau ' + e.level : 'Sorts mineurs' }, parNom,
                { nom: 'école', val: e => ECOLES[e.school] || maj(e.school), titre: e => ECOLES[e.school] || maj(e.school) || 'Sans école' }],
            icone: e => [ECOLES[e.school] || maj(e.school)],
            resume: e => [e.casting_time, e.range, e.concentration && 'concentration', e.ritual && 'rituel'],
            perso: sortsDuPersonnage
        },
        classes: { un: 'une classe', plusieurs: 'classes', aussi: ['subclasses', 'une sous-classe'], icone: e => [CLASSE_DE(e.name) || 'classes'],
            facettes: [
                { k: 'magie', nom: 'Magie', forme: 'mots', get: magie },
                { k: 'de', nom: 'Dé de vie', forme: 'mots', get: e => e.hit_die ? 'd' + e.hit_die : [], ordre: ['d6', 'd8', 'd10', 'd12'] }],
            resume: e => [e.hit_die && 'dé de vie d' + e.hit_die] },
        races: { get un() { return nouvelle() ? 'une espèce' : 'une race'; }, get plusieurs() { return nouvelle() ? 'espèces' : 'races'; }, aussi: ['subraces', 'une sous-race'], icone: e => [window.Icones.espece(e.name)],
            facettes: [{ k: 'taille', nom: 'Taille', forme: 'mots', ordre: Object.values(TAILLES), get: e => TAILLES[e.size] || maj(e.size) }],
            resume: e => [TAILLES[e.size] || ''] },
        backgrounds: { un: 'un historique', plusieurs: 'historiques', icone: e => [competences(e)[0] || 'backgrounds'],
            facettes: [
                { k: 'comp', nom: 'Compétence', forme: 'mots', get: competences },
                { k: 'carac', nom: 'Augmente', forme: 'mots', ordre: CARACS, plus: true, get: e => e.ability_scores || [] },
                { k: 'don', nom: 'Donne le don', forme: 'mots', icone: don => DONS[don] || 'feats', plus: true, get: e => window.Dons.donne(e).replace(/\s*\(.*$/, '') }],
            resume: e => [competences(e).join(', ')] },
        feats: {
            un: 'un don', plusieurs: 'dons', icone: e => [sorte(e)],
            facettes: [
                { k: 'sorte', nom: 'Sorte', forme: 'mots', ordre: SORTES, get: sorte },
                { k: 'carac', nom: 'Augmente', forme: 'mots', ordre: CARACS, get: augmente },
                { k: 'donne', nom: 'À choisir', forme: 'mots', plus: true, ordre: DONNE.map(x => x[0]), get: donne },
                { k: 'prerequis', nom: 'Prérequis', forme: 'mots', plus: true, ordre: PREREQUIS, get: prerequis }],
            ranger: [{ nom: 'sorte', val: e => SORTES.indexOf(sorte(e)), titre: sorte }, parNom],
            resume: e => [e.prerequisite]
        }
    };
    Object.values(RAYONS).forEach(R => { R.facettes = R.facettes || []; R.ranger = R.ranger || [parNom]; });

    /** Le raccourci « Ceux que … peut lancer », pour le personnage ouvert ; null s'il n'y en a pas. */
    function sortsDuPersonnage(liste) {
        try {
            if (!localStorage.getItem('dnd-active-char') || !window.SheetApi || !window.Multiclasse) return null;
            const rangs = window.SheetApi.emplacements().filter(x => Number(x.max || x.total) > 0).map(x => Number(x.niveau || x.rang)).filter(Boolean);
            const connues = new Set(liste.flatMap(e => (e.classes || []).map(c => CLASSES[c] || maj(c))));
            const siennes = window.Multiclasse.liste().map(c => maj(c.nom || c.name || '')).filter(c => connues.has(c));
            if (!rangs.length || !siennes.length) return null;
            const max = Math.max(...rangs);
            return { nom: 'Ceux que ton personnage peut lancer', aide: `${siennes.join(', ')}, jusqu’au niveau ${max}`,
                choix: { classes: siennes, niveau: Array.from({ length: max + 1 }, (_, i) => i) } };
        } catch (e) { return null; }
    }

    /** Le dessin d'une fiche : celui qu'on a choisi, sinon celui de sa classe, de son espèce, de son école… '' s'il n'y en a pas. */
    function dessin(cat, e) {
        const R = RAYONS[cat], [nom, teinte] = R && R.icone ? R.icone(e) : [];
        return (e.icone && window.Icones.svg(e.icone, teinte || '')) || (nom && window.Icones.svg(nom, teinte)) || '';
    }

    window.ReglesRayons = { RAYONS, dessin, ORDRE: ['monsters', 'magic-items', 'equipment', 'masteries', 'spells', 'classes', 'races', 'backgrounds', 'feats'], fraction };
})();
