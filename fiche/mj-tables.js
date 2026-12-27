// « Mes tables » : le MJ peut mener plusieurs groupes. Il choisit sa table, en crée une, ou en supprime une.
// Les tables elles-mêmes sont lues et gardées dans table.js.
(function () {
    const { esc, V } = M, bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const aller = (id) => { window.FICHE.garder(); location.href = 'index.html?mj=1' + (id ? '&table=' + encodeURIComponent(id) : '&table='); };

    M.dessinerTables = () => {
        const f = document.getElementById('fiche'), L = M.tables(); document.title = 'Mes tables, Bones & Blades';
        const carte = (t) => `<article class="bloc une-table"><h2>${esc(t.nom)}</h2><p>${t.joueurs.length ? `${t.joueurs.length} joueur${t.joueurs.length > 1 ? 's' : ''} : ${esc(t.joueurs.map(j => j.nom).join(', '))}` : 'Personne pour l’instant'}</p><p class="pale">${t.seance ? esc(M.jourSeance(t.seance.quand)) : 'Pas encore de date'}, règles ${esc(t.edition)}</p>
            <p class="gestes-table">${bouton(`data-table="ouvrir" data-q="${esc(t.id)}" aria-label="Ouvrir ${esc(t.nom)}"`, 'Ouvrir', 'bb-btn bb-btn-plein')}${bouton(`data-table="supprimer" data-q="${esc(t.id)}" aria-label="Supprimer ${esc(t.nom)}"`, 'Supprimer', 'bb-lien danger')}</p></article>`;
        M.poserFond(); f.dataset.onglet = 'mj'; f.className = 'bb cote-mj';
        f.innerHTML = `<header class="bandeau"><div class="coin">${bouton('data-fait="menu" aria-label="Menu"', M.dessin('menu'), 'menu')}${bouton('data-h="accueil" aria-label="Mes personnages" title="Mes personnages"', M.dessin('maison'), 'menu maison')}</div><div class="qui"><h1>Mes tables</h1><p>Écran du MJ</p></div></header>
            <main class="mes-tables">${L.length ? '' : '<p>Une table, c’est un groupe de joueurs : leurs fiches, tes monstres, ton butin et tes notes. Tu peux en avoir plusieurs.</p>'}<div class="grille-tables">${L.map(carte).join('')}${M.tablesAilleurs()}</div><p class="nouvelle-table">${bouton('data-table="creer"', 'Créer une table', 'bb-btn' + (L.length ? '' : ' bb-btn-plein'))}</p></main>`;
        M.mesurer();
    };

    function creer() {
        const { champ } = M.outils;
        M.outils.ouvrir('Une nouvelle table', `${champ(['nom', 'Son nom', 'text', 'required maxlength="40" placeholder="Les compagnons du vendredi"'], { nom: '' })}${champ(['edition', 'Ses règles', 'choix', [['5e', '5e'], ['5.5e', '5.5e']]], { edition: M.edition })}`, {
            garder: 'Créer', valider: (r) => { const id = M.creerTable(r.nom.trim() || 'Ma table', r.edition); if (id) aller(id); } });
    }
    /** Elle emporte tout ce que le MJ y a préparé : on le dit avant, et rien ne part sans un oui. */
    function supprimer(id) {
        const t = M.tables().find(x => x.id === id); if (!t) return;
        M.outils.ouvrir('Supprimer cette table ?', `<p>« ${esc(t.nom)} » disparaît avec son combat, sa banque, son butin et ses notes. On ne peut pas revenir en arrière.${localStorage.getItem('dnd-ligne-mj_' + id) ? ' Elle quitte aussi Internet : tes joueurs ne la verront plus.' : ''}</p><p class="pale">Les fiches des personnages ne changent pas.</p>`, {
            garder: 'Supprimer', fermer: 'La garder', valider: () => { M.supprimerTable(id); M.outils.annoncer(`« ${t.nom} » est supprimée`, null, ''); } });
    }
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.table) return;
        if (d.table === 'liste') aller(''); else if (d.table === 'ouvrir') aller(d.q); else if (d.table === 'creer') creer(); else if (d.table === 'supprimer') supprimer(d.q || M.tableId());
    });
})();
