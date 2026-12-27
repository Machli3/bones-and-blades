// L'histoire des dés : les 25 derniers jets, et combien de fois chaque face est sortie.
(function () {
    const { esc, V } = M, CLE = 'bb-jets_' + (new URLSearchParams(location.search).has('mj') ? 'mj' : new URLSearchParams(location.search).get('perso') || localStorage.getItem('dnd-active-char') || ''), MAX = 25;
    const H = M.H = { jets: [], stats: {} };                       // stats : { 20: { 1: 3, 2: 5, … }, 6: … }
    M.garderJets = () => { try { localStorage.setItem(CLE, JSON.stringify(H)); } catch { /* tant pis */ } };
    try { Object.assign(H, JSON.parse(localStorage.getItem(CLE)) || {}); } catch { /* rien de gardé */ }

    let tires = [];                                                // les nombres sortis depuis le dernier jet annoncé
    M.noterDe = (faces, n) => { tires.push([faces, n]); };
    /** À chaque jet annoncé : une ligne de plus, et les faces comptées. */
    M.noterJet = (j) => {
        const l = tires; tires = []; if (!l.length) return;
        l.forEach(([f, n]) => { const s = H.stats[f] = H.stats[f] || {}; s[n] = (s[n] || 0) + 1; });
        H.jets.unshift({ nom: j.nom, total: j.total, detail: j.detail || '', naturel: j.naturel, quand: Date.now() }); H.jets.length = Math.min(H.jets.length, MAX); M.garderJets();
    };

    const heure = (t) => { const d = new Date(t); return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }); };
    const liste = () => H.jets.length ? `<ol class="histo">${H.jets.map(j => `<li class="${j.naturel === 20 ? 'vingt' : j.naturel === 1 ? 'un' : ''}"><b>${j.total}</b><span><span class="nom">${esc(j.nom)}</span><br><span class="pale">${esc(j.detail)}</span></span><small class="pale">${heure(j.quand)}</small></li>`).join('')}</ol>` : '<p class="pale">Aucun jet pour l’instant. Lance un dé, il s’écrira ici.</p>';
    function stats(f) {
        const s = H.stats[f] || {}, l = Object.entries(s).map(([n, c]) => [+n, c]), total = l.reduce((t, x) => t + x[1], 0); if (!total) return '<p class="pale">Ce dé n’a pas encore roulé.</p>';
        const haut = Math.max(...l.map(x => x[1])), moyenne = l.reduce((t, [n, c]) => t + n * c, 0) / total, vus = f === 100 ? l.map(x => x[0]).sort((a, b) => b - a) : Array.from({ length: f }, (_, i) => f - i);
        return `<p class="resume-des"><span><b>${total}</b> lancer${total > 1 ? 's' : ''}</span><span><b>${moyenne.toFixed(1).replace('.', ',')}</b> de moyenne <span class="pale">(${String((f + 1) / 2).replace('.', ',')} attendu)</span></span></p>
            <div class="barres-des">${vus.map(n => `<div class="${n === 1 ? 'bas' : ''}"><b>${n}</b><i style="width:${(s[n] || 0) / haut * 100}%"></i><span class="pale">${s[n] || 0} fois</span></div>`).join('')}</div>`;
    }
    M.ouvrirJets = (page = 'jets', f = 20) => {
        const faces = [20, 4, 6, 8, 10, 12, 100].filter(x => x === 20 || H.stats[x]), b = (attr, t, on) => `<button type="button" class="puce${on ? ' on' : ''}" ${attr}>${t}</button>`;
        M.outils.ouvrir('Mes jets', `<div class="choix">${b('data-jets="jets"', 'Les derniers', page === 'jets')}${b('data-jets="stats"', 'Mes statistiques', page === 'stats')}</div>${page === 'jets' ? liste() : `<div class="choix">${faces.map(x => b(`data-jets="stats" data-faces="${x}"`, 'd' + x, x === f)).join('')}</div>${stats(f)}`}`,
            { garder: 'Fermer', fermer: '', suite: H.jets.length || Object.keys(H.stats).length ? '<button type="button" class="bb-lien danger" data-jets="vider">Tout remettre à zéro</button>' : '' });
    };
    let sur = 0;
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-jets]'); if (!b) return; const d = b.dataset;
        if (d.jets !== 'vider') return M.ouvrirJets(d.jets, +d.faces || 20);
        if (Date.now() - sur > 4000) { sur = Date.now(); b.textContent = 'Sûr ? Touche encore pour effacer'; return; }
        sur = 0; H.jets = []; H.stats = {}; V.jets = []; M.garderJets(); M.ouvrirJets();
    });
})();
