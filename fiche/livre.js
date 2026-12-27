// Mon livre : un vrai livre à ouvrir, un chapitre par séance, et on écrit directement sur la page.
(function () {
    const { esc } = M, boite = document.getElementById('livre');
    let n = -1, avant = null;                              // le chapitre ouvert ; -1 : le sommaire
    M.blocLivre = () => { const L = M.P.livre, d = L[L.length - 1];
        return `<section class="bloc livre-bloc"><h2>Mon livre</h2><button type="button" class="couverture" data-livre="-1" aria-label="Ouvrir mon livre">${M.dessin('etat-Livre')}<b>${esc(M.P.nom)}</b><small>${L.length} chapitre${L.length > 1 ? 's' : ''}</small></button>
            <div><p>L’histoire de ton personnage, séance après séance.</p>${d ? `<p class="pale">Dernier chapitre : ${esc(d.titre)}.</p>` : ''}<div class="choix"><button type="button" class="bb-btn" data-livre="${d ? L.length - 1 : -1}">Reprendre la lecture</button><button type="button" class="bb-btn" data-livre="neuf">Écrire un chapitre</button></div></div></section>`; };

    const OUTILS = [['bold', '<b>G</b>', 'Gras'], ['italic', '<i>I</i>', 'Italique'], ['titre', 'Titre', 'Sous-titre'], ['insertUnorderedList', 'Liste', 'Liste']];
    function pages() {
        const L = M.P.livre, c = L[n];
        const sommaire = `<div class="feuille-g sommaire"><h2>Sommaire</h2>${L.length ? `<ol>${L.map((x, i) => `<li><button type="button" data-livre="${i}"${i === n ? ' aria-current="page"' : ''}><span>${esc(x.titre) || 'Sans titre'}</span><i></i><small>${esc(x.date)}</small></button></li>`).join('')}</ol>` : '<p>Les pages sont blanches. À toi d’écrire la première.</p>'}<button type="button" class="bb-btn" data-livre="neuf">Nouveau chapitre</button></div>`;
        const droite = c ? `<div class="feuille-d"><div class="entete"><input class="titre-ch" id="ch-titre" value="${esc(c.titre)}" placeholder="Titre du chapitre" aria-label="Titre du chapitre" maxlength="60"><input class="titre-ch" id="ch-date" value="${esc(c.date)}" placeholder="Séance, date…" aria-label="Séance ou date" maxlength="30"></div>
                <div class="outils-texte" role="toolbar" aria-label="Mise en forme">${OUTILS.map(([k, t, a]) => `<button type="button" data-forme="${k}" aria-label="${a}" title="${a}">${t}</button>`).join('')}<button type="button" class="jeter" data-livre="jeter">Arracher la page</button></div>
                <div id="ch-texte" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Le texte du chapitre" data-vide="Il était une fois…"></div></div>`
            : `<div class="feuille-d garde">${M.dessin('etat-Livre')}<h1>${esc(M.P.nom)}</h1><p>${esc(M.P.classe)}</p><p class="pale">Choisis un chapitre, ou commence le suivant.</p></div>`;
        boite.innerHTML = `<div class="livre${c ? ' lit' : ''}"><div class="scene"><div class="reliure">${sommaire}${droite}</div></div><nav><button type="button" class="bb-btn" data-livre="${n - 1}"${n < 0 ? ' disabled' : ''}>${n === 0 ? 'Sommaire' : 'Page d’avant'}</button><span class="annonce" id="livre-dit" role="status"></span><button type="button" class="bb-btn" data-livre="${n + 1}"${n >= L.length - 1 ? ' disabled' : ''}>Page d’après</button><button type="button" class="bb-btn bb-btn-plein" data-livre="fermer">Fermer le livre</button></nav></div>`;
        const t = document.getElementById('ch-texte'); if (t) t.innerHTML = c.texte;
    }
    function tourner(k, sens = k >= n ? 1 : -1) { const ancienne = M.livreAnime.copier(boite), saut = Math.abs(k - n); n = k; pages(); M.livreAnime.tourner(boite, ancienne, sens, saut); }
    function arracher() { const L = M.P.livre; avant = [n, L.splice(n, 1)[0]]; tourner(Math.min(n, L.length - 1), 1); document.getElementById('livre-dit').innerHTML = 'Page arrachée. <button type="button" class="bb-lien" data-livre="recoller">La recoller</button>'; }
    M.ouvrirLivre = (k) => { n = Math.min(k, M.P.livre.length - 1); pages(); if (!boite.open) { boite.showModal(); M.livreAnime.ouvrir(boite); } };
    let ferme = false;
    const fermer = async () => { if (ferme) return; ferme = true; await M.livreAnime.fermer(boite); ferme = false; boite.close(); M.dessiner(); };
    boite.addEventListener('cancel', (e) => { e.preventDefault(); fermer(); });
    M.fermerDehors(boite, fermer, () => boite.querySelector('.livre'));       // le texte s'enregistre en écrivant : rien à perdre
    boite.addEventListener('input', () => { const c = M.P.livre[n]; if (!c) return; c.titre = document.getElementById('ch-titre').value; c.date = document.getElementById('ch-date').value; c.texte = document.getElementById('ch-texte').innerHTML;
        const l = boite.querySelector('[aria-current] span'); if (l) l.textContent = c.titre || 'Sans titre'; });
    // Un texte collé arrive sans sa mise en forme d'origine : la page reste propre.
    boite.addEventListener('paste', (e) => { if (!e.target.closest('#ch-texte')) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    boite.addEventListener('mousedown', (e) => { if (e.target.closest('[data-forme]')) e.preventDefault(); });

    document.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; const { livre, forme } = b.dataset;
        if (forme) { document.getElementById('ch-texte').focus(); if (forme === 'titre') document.execCommand('formatBlock', false, document.queryCommandValue('formatBlock') === 'h3' ? 'p' : 'h3'); else document.execCommand(forme); return; }
        if (livre === undefined) return;
        const L = M.P.livre;
        if (livre === 'fermer') return fermer();
        if (livre === 'neuf') { L.push({ titre: '', date: 'Séance ' + (L.length + 1), texte: '' }); if (boite.open) tourner(L.length - 1); else M.ouvrirLivre(L.length - 1); document.getElementById('ch-titre').focus(); return; }
        if (livre === 'jeter') return M.outils.ouvrir('Arracher cette page ?', `<p>« ${esc(L[n].titre) || 'Sans titre'} » quitte le livre, avec tout son texte.</p>`, { garder: 'Arracher la page', valider: arracher });
        if (livre === 'recoller') { L.splice(avant[0], 0, avant[1]); return tourner(avant[0], -1); }
        if (boite.open) tourner(+livre); else M.ouvrirLivre(+livre);
    });
})();
