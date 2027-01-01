// Le grimoire en cartes : chaque sort montre une gravure qui dit ce qu'il fait. Le choix liste ou cartes est gardé sur cet appareil.
(function () {
    const { V } = M, CLE = 'bb-sorts-cartes';
    try { V.enCartes = localStorage.getItem(CLE) !== 'non'; } catch { V.enCartes = true; }
    // La première ligne qui correspond gagne : d'abord le type de dégâts, puis ce que raconte le sort.
    const GRAVURES = [[/\bfeu\b|flamme|brûl/i, 'Flammes'], [/foudre|tonnerre|éclair/i, 'Éclair'], [/froid|glace|gel\b/i, 'Flocon'], [/poison|acide/i, 'Potion'], [/nécrotique|mort-vivant|cadavre/i, 'Crâne'],
        [/radiant|lumière|lumineu/i, 'Soleil'], [/psychique|charm|effray|esprit/i, 'Charmé'], [/soign|guéri|récupère|regagne/i, 'Feuille'], [/invisib|illusion/i, 'Invisible'], [/vole|voler|lévit|téléport/i, 'Ailes'],
        [/classe d.armure|\bCA\b|protèg|bouclier|résistance/i, 'Bouclier'], [/étoile|devin|détect|présage/i, 'Lune'], [/arme|lame|épée/i, 'Épée'], [/toile|entrav|racine/i, 'Toile'], [/force/i, 'Cible']];
    const gravure = (s, sinon) => (GRAVURES.find(([r]) => r.test(s.type)) || GRAVURES.find(([r]) => r.test(s.nom)) || GRAVURES.find(([r]) => r.test(s.desc)) || [0, sinon])[1];
    M.gravureSort = (s) => gravure(s, 'Livre');
    M.carteSort = (s, sinon = 'Livre') => V.enCartes ? `<span class="gravure-sort">${M.dessin('etat-' + gravure(s, sinon))}</span>` : '';
    M.vueSorts = () => `<div class="rayons-sac vue-sorts" role="group" aria-label="Voir mes sorts">${[['oui', 'En cartes'], ['', 'En liste']].map(([v, t]) => `<button type="button" class="puce${!!v === V.enCartes ? ' on' : ''}" data-vue-sorts="${v}" aria-pressed="${!!v === V.enCartes}">${t}</button>`).join('')}</div>`;
    /** Une carte s'ouvre dans une fenêtre : les autres ne bougent pas. « cle » : « sorts/Nom », « capacites/Nom », « objets/Nom ». */
    M.ouvrirCarte = (cle) => {
        const liste = cle.slice(0, cle.indexOf('/')), nom = cle.slice(liste.length + 1), i = M.P[liste].findIndex(x => x.nom === nom), x = M.P[liste][i]; if (!x) return;
        M.outils.ouvrir(M.esc(x.nom), `<div class="dans-carte" data-carte="${M.esc(cle)}">${M.dedans(liste, x, i)}</div>`, { garder: 'Fermer', fermer: '', suite: V.lecture ? '' : `<button type="button" class="bb-lien" data-fiche="${liste}" data-i="${i}">Modifier</button>` });
    };
    // Un jet, ou un sort qu'on prépare : la fenêtre se ferme d'abord, pour laisser voir les dés et le résultat.
    addEventListener('click', (e) => { if (e.target.closest?.('#fenetre .dans-carte :is([data-formule], [data-jet], [data-prete])')) M.outils.fermer(); }, true);
    // Une charge, un point ou une quantité changés dans la fenêtre : on y relit le nouveau compte.
    document.addEventListener('click', (e) => {
        const b = e.target.closest('#fenetre .dans-carte :is([data-charge], [data-compte], [data-rond], [data-objet])'); if (!b) return;
        const carte = b.closest('.dans-carte'), rang = [...carte.querySelectorAll('button')].indexOf(b);
        setTimeout(() => {
            const cle = carte.dataset.carte, liste = cle.slice(0, cle.indexOf('/')), i = M.P[liste].findIndex(x => x.nom === cle.slice(liste.length + 1)); if (!carte.isConnected || i < 0) return;
            carte.innerHTML = M.dedans(liste, M.P[liste][i], i); carte.querySelectorAll('button')[rang]?.focus();
        });
    });
    document.addEventListener('click', (e) => {
        const carte = e.target.closest('.en-cartes summary'); if (!carte || e.defaultPrevented) return;
        e.preventDefault(); M.ouvrirCarte(carte.closest('details').dataset.cle.replace(/^fav\//, ''));
    });
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-vue-sorts]'); if (!b) return;
        V.enCartes = !!b.dataset.vueSorts; try { localStorage.setItem(CLE, V.enCartes ? 'oui' : 'non'); } catch { /* navigation privée */ }
        M.dessiner(); document.querySelector('.sorts')?.classList.add('arrive');
    });
})();
