// Le grimoire en cartes : chaque sort montre une gravure qui dit ce qu'il fait. Le choix liste ou cartes est gardé sur cet appareil.
(function () {
    const { V } = M, CLE = 'bb-sorts-cartes';
    try { V.enCartes = localStorage.getItem(CLE) !== 'non'; } catch { V.enCartes = true; }
    // La première ligne qui correspond gagne : d'abord le type de dégâts, puis ce que raconte le sort.
    const GRAVURES = [[/\bfeu\b|flamme|brûl/i, 'Flammes'], [/foudre|tonnerre|éclair/i, 'Éclair'], [/froid|glace|gel\b/i, 'Flocon'], [/poison|acide/i, 'Potion'], [/nécrotique|mort-vivant|cadavre/i, 'Crâne'],
        [/radiant|lumière|lumineu/i, 'Soleil'], [/psychique|charm|effray|esprit/i, 'Charmé'], [/soign|guéri|récupère|regagne/i, 'Feuille'], [/invisib|illusion/i, 'Invisible'], [/vole|voler|lévit|téléport/i, 'Ailes'],
        [/classe d.armure|\bCA\b|protèg|bouclier|résistance/i, 'Bouclier'], [/étoile|devin|détect|présage/i, 'Lune'], [/arme|lame|épée/i, 'Épée'], [/toile|entrav|racine/i, 'Toile'], [/force/i, 'Cible']];
    const gravure = (s) => (GRAVURES.find(([r]) => r.test(s.type)) || GRAVURES.find(([r]) => r.test(s.nom)) || GRAVURES.find(([r]) => r.test(s.desc)) || [0, 'Livre'])[1];
    M.carteSort = (s) => V.enCartes ? `<span class="gravure-sort">${M.dessin('etat-' + gravure(s))}</span>` : '';
    M.vueSorts = () => `<div class="rayons-sac vue-sorts" role="group" aria-label="Voir mes sorts">${[['oui', 'En cartes'], ['', 'En liste']].map(([v, t]) => `<button type="button" class="puce${!!v === V.enCartes ? ' on' : ''}" data-vue-sorts="${v}" aria-pressed="${!!v === V.enCartes}">${t}</button>`).join('')}</div>`;
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-vue-sorts]'); if (!b) return;
        V.enCartes = !!b.dataset.vueSorts; try { localStorage.setItem(CLE, V.enCartes ? 'oui' : 'non'); } catch { /* navigation privée */ }
        M.dessiner(); document.querySelector('.sorts')?.classList.add('arrive');
    });
})();
