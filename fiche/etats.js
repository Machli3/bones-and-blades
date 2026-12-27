// Les états : ceux du jeu, ceux qu'on invente (image, effet, durée), l'épuisement et les jets contre la mort.
(function () {
    const { esc, V } = M;
    const COULEURS = M.COULEURS = ['#a5423a', '#c9762f', '#d0a040', '#6f9a3e', '#3f8f7a', '#5b98c0', '#5f6fb0', '#8263b5', '#c25a78', '#8a7a68'];

    /** Met ou retire un état. Certains font perdre la concentration. */
    M.basculer = (nom) => {
        const P = M.P, avant = M.outils.copie();
        if (P.etats.includes(nom)) { P.etats = P.etats.filter(x => x !== nom); delete P.tours[nom]; return; }
        P.etats.unshift(nom); const e = M.etat(nom); if (e.duree) P.tours[nom] = +e.duree; if (P.forme?.mode === 'temp' && M.COUPENT.includes(nom)) M.finForme();
        if (P.conc && M.COUPENT.includes(nom)) { P.conc = ''; M.outils.annoncer('Concentration perdue', null, `${nom} : tu ne peux plus te concentrer.`, avant); }
    };
    M.direEpuise = () => M.edition === '5e'
        ? ['', 'Désavantage aux tests de caractéristique.', 'En plus, ta vitesse est divisée par deux.', 'En plus, désavantage aux attaques et aux sauvegardes.', 'En plus, tes points de vie maximum sont divisés par deux.', 'En plus, ta vitesse tombe à zéro.', 'Au sixième niveau, c’est la mort.'][M.P.epuise]
        : M.P.epuise >= 6 ? 'Au sixième niveau, c’est la mort.' : `Tu retires ${2 * M.P.epuise} à tous tes d20 et ${String(1.5 * M.P.epuise).replace('.', ',')} m à ta vitesse. La fiche le fait toute seule.`;

    // Tomber à zéro, se relever.
    M.tomber = (avant) => { const P = M.P; if (P.pv > 0) return; if (avant > 0) { V.etat = ''; V.choixEtats = false; P.mort = [0, 0]; P.conc = ''; if (!P.etats.includes('Inconscient')) P.etats.unshift('Inconscient'); } else P.mort[1] = Math.min(3, P.mort[1] + 1); };
    M.relever = () => { const P = M.P; if (P.mort[0] || P.mort[1] || P.etats.includes('Inconscient')) { P.etats = P.etats.filter(e => e !== 'Inconscient'); P.mort = [0, 0]; } };
    function jetMort() {
        const P = M.P, avant = M.outils.copie(), x = M.outils.de(20);
        if (x === 20) { P.pv = 1; M.relever(); return M.outils.annoncer('Jet contre la mort', 20, 'Tu te réveilles avec 1 point de vie !', avant), Object.assign(V.dernier, { naturel: 20, faces: 20, des: [20] }); }
        if (x >= 10) P.mort[0]++; else P.mort[1] = Math.min(3, P.mort[1] + (x === 1 ? 2 : 1));
        M.outils.annoncer('Jet contre la mort', x, x >= 10 ? 'Succès' : x === 1 ? 'Deux échecs d’un coup' : 'Échec', avant); Object.assign(V.dernier, { naturel: x, faces: 20, des: [x] });
    }

    // ---------- Créer son état ----------
    let E = null;
    function creer(i) {
        const P = M.P; E = Object.assign({ nom: '', regle: '', desav: [], couleur: COULEURS[0], motif: 'flammes', image: 'Flammes', photo: '', duree: '' }, i < 0 ? {} : P.mesEtats[i]);
        const { ouvrir, champ } = M.outils, choix = (nom, valeur, texte, coche, cls = '') => `<label class="choix-image ${cls}"><input type="radio" name="${nom}" value="${esc(valeur)}"${coche ? ' checked' : ''}>${texte}</label>`;
        ouvrir(i < 0 ? 'Mon état' : 'Modifier mon état', `<div class="apercu" id="apercu" aria-hidden="true"></div>
            <div class="grille">${champ(['nom', 'Son nom', 'text', 'required maxlength="28" placeholder="Béni par la lune"'], E)}${champ(['regle', 'Ce qu’il te fait', 'long'], E)}${champ(['duree', 'Il dure combien de tours ?', 'number', 'min="0" placeholder="Vide : tant que tu veux"'], E)}</div>
            <h3>Son image</h3><div class="banque">${Object.keys(M.ENCRE_ETATS).map(k => choix('image', k, `${M.dessin('etat-' + k)}<span class="lu">${esc(k)}</span>`, !E.photo && k === E.image)).join('')}</div>
            <p class="importer"><label class="bb-btn">Importer mon image<input type="file" accept="image/*" id="photo-etat"></label><span class="pale" id="photo-dit">${E.photo ? 'C’est ton image qui sert.' : 'Une photo ou un dessin à toi.'}</span></p>
            <h3>Sa couleur</h3><div class="couleurs">${COULEURS.map((c, k) => choix('couleur', c, `<i style="background:${c}"></i><span class="lu">Couleur ${k + 1}</span>`, c === E.couleur, 'pot')).join('')}</div>
            <h3>Son effet, en haut de la fiche</h3><div class="effets-banque">${Object.entries(M.EFFETS).map(([k, n]) => choix('motif', k, `${M.effet({ motif: k, couleur: 'var(--c)' }) || '<div class="frise"></div>'}<span>${n}</span>`, k === E.motif)).join('')}</div>
            <fieldset><legend>Il donne un désavantage à</legend>${[['attaque', 'Mes attaques'], ['test', 'Mes tests'], ['save', 'Mes sauvegardes']].map(([v, t]) => `<label class="case-oui"><input type="checkbox" name="d-${v}"${E.desav.includes(v) ? ' checked' : ''}>${t}</label>`).join('')}</fieldset><p id="souci" role="alert"></p>`, {
            garder: i < 0 ? 'Créer et l’ajouter' : 'Garder', suite: i < 0 ? '' : `<button type="button" class="bb-lien danger" data-oublier="${i}">Supprimer</button>`,
            valider: () => {
                lire(); const autre = M.etat(E.nom), ancien = i < 0 ? '' : P.mesEtats[i].nom;
                if ((autre && E.nom !== ancien) || !E.nom) { document.getElementById('souci').textContent = E.nom ? 'Un état porte déjà ce nom.' : 'Donne-lui un nom.'; return true; }
                if (i < 0) { P.mesEtats.push(E); M.basculer(E.nom); }
                else { P.mesEtats[i] = E; P.etats = P.etats.map(n => n === ancien ? E.nom : n); delete P.tours[ancien]; if (E.duree && P.etats.includes(E.nom)) P.tours[E.nom] = +E.duree; }
                V.choixEtats = false; V.etat = '';
            }
        });
        const fen = document.getElementById('fenetre'); fen.classList.add('large');
        const form = fen.querySelector('form'); form.oninput = (e) => { if (e.target.name === 'image') { E.photo = ''; document.getElementById('photo-dit').textContent = 'Une photo ou un dessin à toi.'; } if (e.target.type !== 'file') { lire(); montrer(); } };
        document.getElementById('photo-etat').onchange = importer; montrer(); fen.scrollTop = 0;
    }
    function lire() {
        const f = new FormData(document.querySelector('#fenetre form'));
        Object.assign(E, { nom: f.get('nom').trim(), regle: f.get('regle').trim(), duree: +f.get('duree') || '', couleur: f.get('couleur'), motif: f.get('motif') || '', image: f.get('image') || E.image, desav: ['attaque', 'test', 'save'].filter(k => f.get('d-' + k)) });
    }
    function montrer() {
        const a = document.getElementById('apercu'); a.style.setProperty('--c', E.couleur); document.querySelector('#fenetre form').style.setProperty('--c', E.couleur);
        a.innerHTML = `${M.effet(E)}<span class="jeton"><i>${M.image(E)}</i><span>${E.duree ? `<small>${E.duree} tour${E.duree > 1 ? 's' : ''}</small>` : ''}${esc(E.nom) || 'Son nom'}</span></span>`;
    }
    /** L'image importée est recadrée en carré et réduite : elle reste légère. */
    M.reduireImage = async (fichier, l = 200, h = 200) => {
        const img = await createImageBitmap(fichier), z = Math.max(l / img.width, h / img.height), t = document.createElement('canvas'); t.width = l; t.height = h;
        t.getContext('2d').drawImage(img, (l - img.width * z) / 2, (h - img.height * z) / 2, img.width * z, img.height * z); return t.toDataURL('image/webp', .85);
    };
    async function importer(e) {
        const fichier = e.target.files[0], dit = document.getElementById('photo-dit'); if (!fichier) return;
        try {
            E.photo = await M.reduireImage(fichier);
            document.querySelectorAll('#fenetre [name=image]').forEach(x => { x.checked = false; }); dit.textContent = 'C’est ton image qui sert.'; montrer();
        } catch (err) { dit.textContent = 'Cette image ne s’ouvre pas. Essaie un fichier JPG ou PNG.'; }
    }
    document.getElementById('fenetre').addEventListener('close', (e) => e.target.classList.remove('large'));

    document.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return; const d = b.dataset, P = M.P;
        if (d.creer) return creer(+d.creer);
        if (d.oublier) { const avant = M.outils.avantFen(), [x] = P.mesEtats.splice(+d.oublier, 1); P.etats = P.etats.filter(n => n !== x.nom); delete P.tours[x.nom]; V.etat = ''; M.outils.fermer(); M.outils.annoncer(`${x.nom} supprimé`, null, '', avant); }
        else if (d.epuise) { if (P.epuise) V.etat = 'epuise'; else { P.epuise = 1; V.etat = 'epuise'; } V.choixEtats = false; }
        else if (d.epuiseN) { P.epuise = Math.max(0, Math.min(6, P.epuise + +d.n)); if (!P.epuise) V.etat = ''; }
        else if (d.tour) {
            const avant = M.outils.copie(), finis = []; Object.keys(P.tours).forEach(n => { if (--P.tours[n] <= 0) { delete P.tours[n]; P.etats = P.etats.filter(x => x !== n); finis.push(n); } });
            M.outils.annoncer('Tour suivant', null, finis.length ? 'Terminé : ' + finis.join(', ') + '.' : '', avant);
        }
        else if (d.mort === 'lancer') jetMort();
        else if (d.mort) { const k = d.mort === 'ok' ? 0 : 1, j = +d.j; P.mort[k] = j < P.mort[k] ? j : j + 1; }
        else return;
        M.dessiner();
    });
})();
