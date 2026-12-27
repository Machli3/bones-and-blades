// =====================================================
// classes-connues.js — les douze classes, en chiffres seulement.
// Le site ne fournit pas les classes : on peut écrire la sienne à la création,
// et si son nom est connu, la fiche sait déjà son dé de vie, sa magie et ses
// emplacements. Aucun texte de règle ici, juste de quoi calculer.
// =====================================================
(function () {
    'use strict';
    // identifiant: [noms, dé de vie, caractéristique de magie, sorte de magie]
    const CLASSES = {
        barbarian: [['Barbare'], 12], bard: [['Barde', 'Bardesse'], 8, 'Charisme', 'full'],
        cleric: [['Clerc', 'Prêtre', 'Prêtresse'], 8, 'Sagesse', 'full'], druid: [['Druide', 'Druidesse'], 8, 'Sagesse', 'full'],
        sorcerer: [['Ensorceleur', 'Ensorceleuse'], 6, 'Charisme', 'full'], fighter: [['Guerrier', 'Guerrière'], 10],
        wizard: [['Magicien', 'Magicienne'], 6, 'Intelligence', 'full'], monk: [['Moine', 'Moniale'], 8],
        warlock: [['Occultiste', 'Sorcier', 'Sorcière'], 8, 'Charisme', 'pact'], paladin: [['Paladin', 'Paladine'], 10, 'Charisme', 'half'],
        ranger: [['Rôdeur', 'Rôdeuse'], 10, 'Sagesse', 'half'], rogue: [['Roublard', 'Roublarde', 'Voleur'], 8]
    };
    // Emplacements d'un lanceur complet : une ligne par niveau, un chiffre par rang de sort.
    const EMPLACEMENTS = ['2', '3', '42', '43', '432', '433', '4331', '4332', '43331', '43332', '433321', '433321', '4333211',
        '4333211', '43332111', '43332111', '433321111', '433331111', '433332111', '433332211'];
    const plat = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

    /** Une classe écrite à la main, avec ce qu'on en sait. de : le dé de vie choisi, s'il l'a été. */
    function ecrire(nom, de) {
        nom = String(nom || '').trim();
        if (!nom) return null;
        nom = nom[0].toUpperCase() + nom.slice(1);
        const [id, faits] = Object.entries(CLASSES).find(([, c]) => c[0].some(n => plat(n) === plat(nom))) || ['', []];
        return { ecrite: true, id, name: nom, hit_die: Number(de) || faits[1] || 8, subclasses: [], proficiencies: {},
                 spellcasting: faits[2] ? { ability: faits[2], type: faits[3] } : {} };
    }
    /** Emplacements de sorts au niveau demandé : { rang: nombre }, ou null sans magie. */
    function emplacements(classe, niveau, regles2024) {
        const sorte = (classe.spellcasting || {}).type;
        if (!sorte || (sorte === 'half' && niveau < 2 && !regles2024)) return null;
        if (sorte === 'pact') {
            const nombre = niveau < 2 ? 1 : niveau < 11 ? 2 : niveau < 17 ? 3 : 4;
            return { [Math.min(5, Math.ceil(niveau / 2))]: { total: nombre, pacte: true } };
        }
        const ligne = EMPLACEMENTS[(sorte === 'half' ? Math.ceil(niveau / 2) : niveau) - 1];
        return Object.fromEntries([...ligne].map((n, i) => [i + 1, Number(n)]));
    }
    /** Combien d'Expertises la classe a reçues à ce niveau. */
    function expertises(id, niveau, regles2024) {
        const paliers = { rogue: [1, 6], bard: regles2024 ? [2, 9] : [3, 10] }[id] || [];
        const n = paliers.filter(p => niveau >= p).length * 2;
        return id === 'ranger' && regles2024 ? (niveau >= 2 ? 1 : 0) + (niveau >= 9 ? 2 : 0) : n;
    }
    window.ClassesConnues = { ecrire, emplacements, expertises, noms: Object.values(CLASSES).map(c => c[0][0]) };
})();
