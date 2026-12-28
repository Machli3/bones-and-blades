// =====================================================
// choix-dessin.js — choisir le petit dessin d'une création de « Mon contenu ».
// `ChoixDessin.ouvrir({ actuel, auto })` rend le nom du dessin choisi, '' pour le dessin automatique, null si on annule.
// `ChoixDessin.champ(cle, valeur, dessin, auto)` rend la case du formulaire ; elle se débrouille ensuite toute seule.
// =====================================================
(function () {
    'use strict';
    const { esc } = window.Outils, I = window.Icones;
    // Les dessins, rangés pour qu'on trouve vite. Chacun n'apparaît qu'une fois.
    const RANGS = [
        ['Classes', ['Barbare', 'Barde', 'Clerc', 'Druide', 'Guerrier', 'Moine', 'Paladin', 'Rôdeur', 'Roublard', 'Ensorceleur', 'Occultiste', 'Magicien', 'Artificier']],
        ['Espèces', ['Humain', 'Elfe', 'Nain', 'Halfelin', 'Drakéide', 'Gnome', 'Orc', 'Tieffelin', 'Aasimar', 'Goliath', 'subraces']],
        ['Créatures', ['Dragon', 'Bête', 'Monstruosité', 'Fiélon', 'Mort-vivant', 'Élémentaire', 'Plante', 'Fée', 'Céleste', 'Nuée', 'Aberration', 'Vase']],
        ['Armes et objets', ['Arme', 'Armure', 'masteries', 'Potion', 'Parchemin', 'Anneau', 'Baguette', 'Bâton', 'Sceptre', 'Objet merveilleux', 'Matériel d’aventurier', 'Outils', 'Montures et véhicules', 'Plus de 100 po', 'Rare', 'Légendaire', 'Artefact']],
        ['Magie', ['Abjuration', 'Divination', 'Transmutation', 'Invocation', 'Enchantement', 'Illusion', 'Concentration', 'Arcanes', 'Lanceur complet', 'Demi-lanceur', 'Tiers-lanceur', 'Magie de pacte', 'Une action bonus', 'conditions']],
        ['Combat', ['Coup double', 'Écorchure', 'Enchaînement', 'Ouverture', 'Poussée', 'Ralentissement', 'Renversement', 'Sape', 'Une action', 'Une réaction', 'Quand tu touches', 'Quand tu rates', 'À chaque attaque']],
        ['Talents', ['Force', 'Dextérité', 'Constitution', 'Intelligence', 'Sagesse', 'Charisme', 'Athlétisme', 'Acrobaties', 'Discrétion', 'Escamotage', 'Histoire', 'Investigation', 'Nature', 'Religion', 'Intuition', 'Médecine', 'Perception', 'Survie', 'Intimidation', 'Persuasion', 'Représentation', 'Tromperie']],
        ['Autres', ['feats', 'Don d’origine', 'Faveur épique', 'Compétence', 'Expertise', 'Langue', 'Vole', 'Nage', 'd8', 'd12']]
    ];
    const DITS = { subraces: 'Deux silhouettes', masteries: 'Lames croisées', conditions: 'Spirale', feats: 'Étoile', Rare: 'Gemme', 'Plus de 100 po': 'Bourse', Artefact: 'Œil dans un triangle', 'Légendaire': 'Gemme rayonnante' };
    const dire = (n) => DITS[n] || n;

    /** `auto` : le dessin que le site met tout seul, déjà prêt à montrer. */
    function ouvrir({ actuel = '', auto = '' }) {
        return window.Dialogue.fenetre({
            titre: 'Choisis son dessin', large: true, confirmer: 'Prendre ce dessin', annule: null,
            corps() {
                const d = document.createElement('div'); d.className = 'cd'; let vus = new Set();
                const case_ = (v, svg, nom) => `<label title="${esc(nom)}"><input type="radio" name="cd" value="${esc(v)}" aria-label="${esc(nom)}"${v === actuel ? ' checked' : ''}>${svg}</label>`;
                d.innerHTML = `<div class="cd-auto">${case_('', auto, 'Le dessin du site')}<span>Le dessin du site<small>Il suit le nom et le genre de ta création.</small></span></div>`
                    + RANGS.map(([titre, noms]) => `<h3>${titre}</h3><div class="cd-rang" role="radiogroup" aria-label="${titre}">${noms.map(n => { const s = I.svg(n, ''); if (!s || vus.has(s)) return ''; vus.add(s); return case_(n, s, dire(n)); }).join('')}</div>`).join('');
                setTimeout(() => d.querySelector(':checked')?.scrollIntoView({ block: 'center' }), 60);
                return d;
            },
            resultat: () => { const c = document.querySelector('.cd input:checked'); return c ? c.value : ''; }
        });
    }
    const champ = (cle, valeur, dessin, auto) => `<div class="hb-field hb-large cd-champ"><span class="hb-lbl">Son dessin</span><input type="hidden" data-k="${cle}" value="${esc(valeur || '')}"><template>${auto}</template>
        <button type="button" class="cd-bouton" data-choix-dessin>${dessin}<span>Changer</span></button></div>`;
    document.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-choix-dessin]'); if (!b) return;
        const boite = b.closest('.cd-champ'), cle = boite.querySelector('[data-k]'), auto = boite.querySelector('template').innerHTML, v = await ouvrir({ actuel: cle.value, auto });
        if (v === null || v === undefined) return;
        cle.value = v; cle.dispatchEvent(new Event('input', { bubbles: true })); b.querySelector('svg').outerHTML = I.svg(v, '') || auto; b.focus();
    });
    window.ChoixDessin = { ouvrir, champ };
})();
