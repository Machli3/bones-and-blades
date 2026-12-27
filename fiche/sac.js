// Le sac : ses onglets (à personnaliser), créer un objet, en prendre un dans le jeu. Et le choix d'une image, partagé avec la banque du MJ.
(function () {
    const { esc, V } = M, D_ABORD = ['Coffre', 'Potion', 'Anneau', 'Parchemin', 'Bourse', 'Clé', 'Épée', 'Bouclier', 'Livre'];      // les plus utiles pour un objet
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    V.rayon = '';                                  // l'onglet ouvert ; vide : tout le sac

    /** Couleur, dessin ou photo d'un objet. « html » va dans la fenêtre, puis « brancher » la rend vivante. */
    M.choixImage = (x) => {
        let photo = x.photo || ''; const teinte = x.couleur || M.COULEURS[1];
        const html = `<div class="avec-apercu"><div id="apercu-mj"></div><div><div class="couleurs">${M.COULEURS.map((c, k) => `<label class="choix-image pot"><input type="radio" name="couleur" value="${c}"${c === teinte ? ' checked' : ''}><i style="background:${c}"></i><span class="lu">Couleur ${k + 1}</span></label>`).join('')}</div><p class="importer"><label class="bb-btn">Importer mon image<input type="file" accept="image/*" id="photo-mj"></label></p><p class="pale" id="photo-dit"></p></div></div>
            <div class="banque">${[...new Set([...D_ABORD, ...Object.keys(M.ENCRE_ETATS)])].map(k => `<label class="choix-image"><input type="radio" name="image" value="${esc(k)}"${!photo && x.image === k ? ' checked' : ''}>${M.dessin('etat-' + k)}<span class="lu">${esc(k)}</span></label>`).join('')}</div>`;
        const brancher = (form) => {
            const dit = document.getElementById('photo-dit');
            const voir = () => { const v = new FormData(form); form.style.setProperty('--c', v.get('couleur')); document.getElementById('apercu-mj').innerHTML = M.imageDe({ image: v.get('image') || x.image, photo, couleur: v.get('couleur') }); dit.textContent = photo ? 'C’est ton image qui sert. La couleur ne la change pas.' : ''; };
            form.addEventListener('change', (e) => { if (e.target.name === 'image') photo = ''; if (e.target.name === 'image' || e.target.name === 'couleur') voir(); });
            document.getElementById('photo-mj').onchange = async (e) => { e.stopPropagation(); if (!e.target.files[0]) return; try { photo = await M.reduireImage(e.target.files[0]); form.querySelectorAll('[name=image]').forEach(r => { r.checked = false; }); voir(); } catch (err) { dit.textContent = 'Cette image ne s’ouvre pas. Essaie un fichier JPG ou PNG.'; } };
            voir();
        };
        return { html, brancher, photo: () => photo };
    };

    // ---------- Les onglets du sac ----------
    M.ongletsSac = () => {
        const P = M.P, combien = (r) => P.objets.filter(o => !r || o.rayon === r).length; if (V.rayon && !P.rayons.includes(V.rayon)) V.rayon = '';
        return `<div class="rayons-sac" role="group" aria-label="Onglets du sac">${['', ...P.rayons].map((r, i) => `<button type="button" class="puce${V.rayon === r ? ' on' : ''}" data-s="rayon" data-i="${i - 1}" data-depot="${i - 1}" data-recoit="ligne" aria-pressed="${V.rayon === r}">${esc(r) || 'Tout'} <small class="pale">${combien(r)}</small></button>`).join('')}${bouton('data-s="regler" title="Ajouter, renommer, ranger"', M.dessin('crayon') + 'Régler les onglets', 'regler')}</div>`;
    };
    M.auRayon = (o) => !V.rayon || o.rayon === V.rayon;
    M.rangerDans = (o, i) => `<label class="range-dans">Onglet<select data-range-objet="${i}">${['', ...M.P.rayons].map(r => `<option value="${esc(r)}"${(o.rayon || '') === r ? ' selected' : ''}>${esc(r) || 'Aucun'}</option>`).join('')}</select></label>`;
    // Glisser un objet sur un onglet le range dedans ; sur « Tout », il n'est plus dans aucun.
    M.DEPOT.ligne = (morceaux, ou) => {
        if (morceaux[0] !== 'objets') return; const o = M.P.objets.find(x => x.nom === morceaux.slice(1).join('/')), r = M.P.rayons[+ou] || '', avant = M.outils.copie();
        if (!o || (o.rayon || '') === r) return; o.rayon = r; M.outils.annoncer(r ? `${o.nom} rangé dans ${r}` : `${o.nom} n’est plus dans un onglet`, null, '', avant); M.dessiner();
    };
    function regler() {
        const l = M.P.rayons.map(r => ({ nom: r, ancien: r }));
        M.outils.ouvrir('Les onglets du sac', '<div id="mes-rayons"></div>', { valider: () => {
            const noms = []; l.forEach(r => { r.nom = r.nom.trim(); if (r.nom && !noms.includes(r.nom)) noms.push(r.nom); });
            M.P.objets.forEach(o => { const r = l.find(x => x.ancien && x.ancien === o.rayon); o.rayon = r && r.nom ? r.nom : ''; }); const ici = l.find(x => x.ancien === V.rayon); V.rayon = ici ? ici.nom : ''; M.P.rayons = noms;
        } });
        const zone = document.getElementById('mes-rayons');
        const voir = () => { zone.innerHTML = l.map((r, i) => `<div class="un-rayon"><input value="${esc(r.nom)}" maxlength="24" data-i="${i}" placeholder="Son nom" aria-label="Nom de l’onglet ${i + 1}"><span class="gestes"><button type="button" data-k="haut" data-i="${i}" aria-label="Monter"${i ? '' : ' disabled'}>↑</button><button type="button" data-k="bas" data-i="${i}" aria-label="Descendre"${i < l.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-k="oter" data-i="${i}" aria-label="Enlever cet onglet">×</button></span></div>`).join('') + bouton('data-k="neuf"', 'Ajouter un onglet', 'bb-btn') + '<p class="pale">Enlever un onglet ne jette rien : ses objets restent dans « Tout ».</p>'; };
        zone.oninput = (e) => { l[+e.target.dataset.i].nom = e.target.value; };
        zone.onkeydown = (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); };
        zone.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); const i = +b.dataset.i, k = b.dataset.k;
            if (k === 'neuf') l.push({ nom: '', ancien: '' }); if (k === 'oter') l.splice(i, 1); if (k === 'haut') l.splice(i - 1, 0, l.splice(i, 1)[0]); if (k === 'bas') l.splice(i + 1, 0, l.splice(i, 1)[0]); voir(); if (k === 'neuf') zone.querySelectorAll('input')[l.length - 1].focus(); };
        voir();
    }

    // ---------- Créer un objet, ou en prendre un dans le jeu ----------
    M.ouvrirObjet = (i) => {
        const { ouvrir, champ, annoncer, avantFen } = M.outils, x = i < 0 ? { nom: '', qte: 1, desc: '', rayon: V.rayon } : M.P.objets[i], ancien = x.nom, choix = M.choixImage(Object.assign({}, x, { image: x.image || 'Coffre' })), en = x.image || x.photo;
        ouvrir(i < 0 ? 'Créer un objet' : 'Modifier cet objet', `${i < 0 ? '' : `<p>${bouton(`data-refaire="objet" data-i="${i}"`, 'Magie, pouvoirs et charges', 'bb-btn')}</p>`}<div class="grille">${champ(['nom', 'Nom', 'text', 'required maxlength="60"'], x)}${champ(['qte', 'Combien', 'number', 'min="0"'], x)}${champ(['rayon', 'Onglet', 'choix', [['', 'Aucun'], ...M.P.rayons.map(r => [esc(r), esc(r)])]], x)}${champ(['desc', 'Description', 'long'], x)}</div>
            <label class="case-oui"><input type="checkbox" name="imager"${en ? ' checked' : ''}>Lui donner une image</label><div id="son-image"${en ? '' : ' hidden'}>${choix.html}</div>`, {
            garder: i < 0 ? 'Mettre dans mon sac' : 'Garder', suite: i < 0 ? '' : bouton(`data-supprimer="objets" data-i="${i}"`, 'Supprimer', 'bb-lien danger'),
            valider: (f) => {
                Object.assign(x, { nom: f.nom.trim(), qte: Math.max(0, +f.qte || 0), rayon: f.rayon, desc: f.desc.trim(), image: f.imager ? f.image || x.image || 'Coffre' : '', photo: f.imager ? choix.photo() : '', couleur: f.couleur });
                if (i < 0) { M.P.objets.unshift(x); V.ouverts.add('objets/' + x.nom); } else M.P.favoris = M.P.favoris.map(id => id === 'objets/' + ancien ? 'objets/' + x.nom : id);
                annoncer(i < 0 ? `${x.nom} est dans ton sac` : `${x.nom} modifié`, null, '', avantFen());
            } });
        const form = document.querySelector('#fenetre form'); choix.brancher(form); form.elements.imager.onchange = (e) => { document.getElementById('son-image').hidden = !e.target.checked; }; document.getElementById('fenetre').scrollTop = 0;
    };
    const DANS_SAC = { dans: 'Dans ton sac', a: (nom) => M.P.objets.some(o => o.nom === nom), mettre: (o) => { const d = M.P.objets.find(x => x.nom === o.nom); if (d) return d.qte = +d.qte + 1; M.P.objets.unshift({ nom: o.nom, qte: 1, desc: o.desc, image: o.image, couleur: o.couleur, rayon: V.rayon }); return 1; } };

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.s) return;
        if (d.s === 'regler') return regler(); if (d.s === 'creer') return M.creer({ onglet: V.rayon }); if (d.s === 'piocher') return M.piocher(DANS_SAC);
        if (d.s === 'rayon') { V.rayon = M.P.rayons[+d.i] || ''; V.cherche = ''; M.dessiner(); }
    });
    document.addEventListener('change', (e) => { const i = e.target.dataset.rangeObjet; if (i === undefined) return; M.P.objets[+i].rayon = e.target.value; M.dessiner(); });
})();
