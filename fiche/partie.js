// Le mode partie : la fiche en grand pendant qu'on joue. Les points de vie, la CA, les attaques, les caractéristiques, ce qui se dépense ;
// en bas, ses favoris et ce qu'on vient d'utiliser. Le reste est caché, rien n'est perdu.
// Mêmes boutons que la fiche : les gestes (gestes.js) marchent sans rien changer.
(function () {
    const { V, esc, dessin } = M, F = window.FICHE, CLE = 'bb-partie', LISTES = ['sorts', 'capacites', 'objets'];
    try { V.partie = sessionStorage.getItem(CLE) === F.id; } catch { V.partie = false; }          // une page rechargée en pleine partie y revient
    const permis = () => V.partie && V.ecran === 'fiche' && !V.mj && !V.lecture && !M.coteMJ;

    // ---------- Ce qu'on vient d'utiliser ----------
    const cleRecents = () => 'bb-recents-' + F.id;
    const recents = () => { try { return JSON.parse(localStorage.getItem(cleRecents())) || []; } catch { return []; } };
    const existe = (id) => { const k = id.indexOf('/'); return LISTES.includes(id.slice(0, k)) && M.P[id.slice(0, k)].some(x => x.nom === id.slice(k + 1)); };
    function noter(id) {
        if (!existe(id) || V.lecture || M.coteMJ) return;
        try { localStorage.setItem(cleRecents(), JSON.stringify([id, ...recents().filter(x => x !== id)].slice(0, 8))); } catch { /* mémoire pleine */ }
    }
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-lancer], [data-partie-ouvre], .dans-carte [data-jet], .dans-carte [data-formule], [data-rond="cap"], [data-compte]'); if (!b) return;
        const d = b.dataset, c = b.closest('.dans-carte');
        noter(d.lancer ? 'sorts/' + d.lancer : d.partieOuvre || (c ? c.dataset.carte : 'capacites/' + (M.P.capacites[+(d.compte ?? d.i)] || {}).nom));
    }, true);

    // ---------- L'écran ----------
    const puce = (id, marque) => `<button type="button" data-partie-ouvre="${esc(id)}">${marque}<span>${esc(id.slice(id.indexOf('/') + 1))}</span></button>`;
    function barre() {
        const favs = M.P.favoris.filter(existe), derniers = recents().filter(id => existe(id) && !favs.includes(id)).slice(0, 5);
        return `<nav class="partie-bas" aria-label="Sous la main"><button type="button" class="sorts vers-stats" data-partie="stats">${dessin('d20')}<span>Compétences</span></button>${M.P.sorts.length ? `<button type="button" class="sorts" data-partie="sorts">${dessin('sorts')}<span>Mes sorts</span></button>` : ''}
            ${favs.map(id => puce(id, dessin('etoile-pleine'))).join('')}${derniers.map(id => puce(id, '')).join('')}
            ${favs.length + derniers.length ? '' : '<p>Tes favoris se rangent ici.</p>'}</nav>`;
    }
    function monter() {
        const f = document.getElementById('fiche'), bloc = (k) => M.BLOCS[k][1](), reste = M.P.emp.some(e => e[0]) || M.P.capacites.some(c => +c.max);
        f.querySelector('.corps')?.remove(); f.querySelector('.colonnes')?.remove();
        f.querySelector('.bandeau .coin').innerHTML = `<button type="button" class="bb-btn" data-partie="fin">Fiche entière</button>`;
        const des = f.querySelector('.des'), corps = document.createElement('main');
        corps.className = 'partie-corps';
        corps.innerHTML = `<div>${bloc('attaques')}</div><div class="partie-stats" id="partie-stats">${M.blocScores()}</div><div>${reste ? bloc('reserves') : ''}${M.P.raccourcis.length ? bloc('raccourcis') : ''}${M.P.compagnons.length ? bloc('compagnons') : ''}${bloc('repos')}</div>`;
        if (des) f.insertBefore(corps, des); else f.append(corps);
        f.insertAdjacentHTML('beforeend', barre());
    }
    const dessiner = M.dessiner;
    M.dessiner = () => {
        const oui = permis(), x = oui ? document.querySelector('.partie-bas')?.scrollLeft || 0 : 0;
        if (oui) Object.assign(V, { modifier: false, arranger: false, tableau: false });
        dessiner(); document.body.classList.toggle('en-partie', oui);
        if (!oui) {
            // La porte d'entrée, au bout de la ligne des états : au même endroit sur ordinateur et sur téléphone.
            if (V.ecran === 'fiche' && !V.mj && !V.lecture && !M.coteMJ && !V.modifier) document.querySelector('#fiche .moment')?.insertAdjacentHTML('beforeend', `<button type="button" class="jeton partie-lancer" data-partie="debut" title="En grand, avec seulement ce qui sert pendant la partie">${window.Icones.menu('partie')}<span>Mode partie</span></button>`);
            return;
        }
        monter(); M.mesurer(); document.querySelector('.partie-bas').scrollLeft = x;
    };

    // ---------- Entrer, sortir ----------
    let veille = null;                                      // l'écran du téléphone reste allumé pendant la partie
    const rester = async () => { try { veille = await navigator.wakeLock?.request('screen'); } catch { /* refusé : tant pis */ } };
    M.modePartie = (oui) => {
        V.partie = oui; try { if (oui) sessionStorage.setItem(CLE, F.id); else sessionStorage.removeItem(CLE); } catch { /* navigation privée */ }
        if (oui) { document.documentElement.requestFullscreen?.().catch(() => {}); rester(); }
        else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); veille?.release?.().catch(() => {}); veille = null; }
        scrollTo(0, 0); M.dessiner();
    };
    document.addEventListener('visibilitychange', () => { if (!document.hidden && permis()) rester(); });
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-partie], [data-partie-ouvre]'); if (!b) return; const d = b.dataset;
        if (d.partieOuvre) { M.outils.fermer(); return M.ouvrirCarte(d.partieOuvre); }
        if (d.partie === 'debut' || d.partie === 'fin') return M.modePartie(d.partie === 'debut');
        if (d.partie === 'stats') return document.getElementById('partie-stats').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        const rangs = [...new Set(M.P.sorts.filter(M.pret).map(s => +s.niveau))].sort((a, z) => a - z);
        M.outils.ouvrir('Mes sorts', `<div class="partie-sorts">${rangs.map(n => `<h3>${n ? 'Niveau ' + n : 'Sorts mineurs'}</h3>${M.P.sorts.filter(s => +s.niveau === n && M.pret(s)).map(s => `<button type="button" class="trouve-sort" data-partie-ouvre="${esc('sorts/' + s.nom)}"><span class="nom">${esc(s.nom)}</span><span class="pale">${esc(s.temps)}</span></button>`).join('')}`).join('') || '<p class="pale">Aucun sort préparé.</p>'}</div>`, { garder: 'Fermer', fermer: '' });
    });
})();
