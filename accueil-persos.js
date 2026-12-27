// L'accueil : la carte « Reprendre » et les petites aides des cartes de personnages.
// La liste, le tri, la copie et la corbeille restent dans script.js.
(function () {
    const TEINTES = [['#2f5d46', '#14261d'], ['#5b2f78', '#1c1029'], ['#7c3427', '#2a110d'], ['#2f5478', '#101c29'], ['#7a5a24', '#2b1e0b'], ['#3c4650', '#15191d']];
    const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const lire = (id, k) => { const v = localStorage.getItem(id + '_' + k); return v && v !== 'undefined' ? v : ''; };
    const liste = (id, k) => { try { const l = JSON.parse(lire(id, k)); return Array.isArray(l) ? l : []; } catch { return []; } };
    /** « Guerrier 3 / Magicien 2 » se suffit ; « Guerrier » tout seul reçoit son niveau. */
    const classe = (c) => /\d/.test(c.class || '') ? c.class : c.class ? `${c.class} niveau ${c.level || 1}` : `Niveau ${c.level || 1}`;
    /** Chaque personnage garde toujours la même couleur de carte. */
    function teinter(face, id) { const t = TEINTES[[...String(id)].reduce((s, x) => (s * 31 + x.charCodeAt(0)) >>> 0, 7) % TEINTES.length]; face.style.setProperty('--f1', t[0]); face.style.setProperty('--f2', t[1]); }

    /** Le dernier personnage ouvert, en grand : ses points de vie et son dernier chapitre. */
    function reprendre(persos, meta) {
        const boite = document.getElementById('home-reprise'); if (!boite) return;
        const c = persos.filter(x => meta[x.id]?.lastOpened).sort((a, b) => meta[b.id].lastOpened - meta[a.id].lastOpened)[0]; boite.hidden = !c; if (!c) return;
        const pv = parseInt(lire(c.id, 'dnd-sheet-hp-current'), 10) || 0, max = parseInt(lire(c.id, 'dnd-sheet-hp-max'), 10) || 0, livre = liste(c.id, 'dnd-journal'), chapitre = livre[livre.length - 1], portrait = lire(c.id, 'dnd-avatar');
        boite.innerHTML = `<h2>Reprendre</h2><div class="face"><span class="ovale">${portrait ? '' : esc((c.name || '?').trim()[0]?.toUpperCase())}</span></div>
            <div><h3>${esc(c.name)}</h3><p>${esc(classe(c))}</p>
            ${max ? `<div class="barre${pv <= max / 4 ? ' bas' : ''}"><i style="width:${Math.max(0, Math.min(100, pv / max * 100))}%"></i></div><p>${pv} / ${max} points de vie</p>` : ''}
            ${chapitre?.title ? `<p class="pale">Dernier chapitre : ${esc(chapitre.title)}</p>` : ''}
            <p class="choix"><button type="button" class="bb-btn bb-btn-plein">Ouvrir sa fiche</button></p></div>`;
        teinter(boite.querySelector('.face'), c.id); if (portrait) boite.querySelector('.ovale').style.backgroundImage = `url("${portrait}")`;
        const ouvrir = () => [...document.querySelectorAll('#character-list .heros')].find(x => x.dataset.id === c.id)?.click();
        boite.querySelector('button').onclick = ouvrir; boite.querySelector('.face').onclick = ouvrir;
    }
    document.addEventListener('click', (e) => { if (e.target.closest('[data-contenu]')) window.Homebrew.open('home-screen'); });
    window.AccueilPersos = { classe, teinter, reprendre };
})();
