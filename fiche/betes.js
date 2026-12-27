// Les bêtes du jeu : en faire un compagnon, ou en prendre la forme (Forme sauvage, Métamorphose).
(function () {
    const { esc, V, signe } = M, plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const TOUT = ['str', 'dex', 'con', 'int', 'wis', 'cha'], vole = (b) => /\bvol\b/i.test(b.vitesse), nage = (b) => /\bnage\b/i.test(b.vitesse);
    M.nomForme = () => M.P.forme.genre === 'meta' ? 'Métamorphose' : 'Forme sauvage';

    /** La liste des bêtes, à chercher. « tete » : ce qui la précède ; « filtre » dit lesquelles sont permises. */
    function choisir(titre, tete, filtre, prendre) {
        const L = M.BETES[M.edition]; M.outils.ouvrir(titre, `${tete}<input id="quelle-bete" type="search" placeholder="Loup, ours, chouette…" aria-label="Chercher une bête" autocomplete="off"><div id="betes"></div><p class="pale licence">Bêtes du SRD ${M.edition === '5e' ? '5.1' : '5.2.1'}, © Wizards of the Coast LLC, licence CC-BY-4.0.</p>`, { garder: 'Fermer', fermer: '' });
        const c = document.getElementById('quelle-bete'), voir = () => { const q = plat(c.value.trim()), r = L.filter(b => filtre(b) && plat(b.nom).includes(q));
            document.getElementById('betes').innerHTML = r.map(b => `<button type="button" class="bete" data-bete="${L.indexOf(b)}"><span class="nom">${esc(b.nom)}</span><span class="pale">Puissance ${b.fpd}, CA ${b.ca}, ${b.pv} PV, ${esc(b.vitesse)}</span></button>`).join('') || '<p class="pale">Aucune bête de ce nom ici.</p>'; };
        document.getElementById('betes').onclick = (e) => { const b = e.target.closest('.bete'); if (b) prendre(L[+b.dataset.bete]); };
        document.querySelector('#fenetre form').oninput = voir; c.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); document.querySelector('.bete')?.click(); } }; voir(); if (innerWidth > 960) c.focus();
    }
    M.choisirBete = choisir;
    const nombre = (nom) => +document.querySelector(`#fenetre [name=${nom}]`)?.value || 0;

    // ---------- Compagnon ----------
    const compagnon = () => choisir('Choisir une bête', '', () => true, (b) => {
        const a = b.attaques.find(x => x.toucher != null && x.de) || {}; M.outils.fermer();
        M.outils.ouvrirFiche('compagnons', -1, { nom: '', espece: b.nom, ca: b.ca, max: b.pv, vitesse: b.vitesse, toucher: a.toucher || 0, de: a.de || '', note: b.traits.map(([n, t]) => `${n} : ${t}`).join('\n') });
        document.querySelector('#fenetre [name=nom]').focus();
    });

    // ---------- Se transformer ----------
    // Le niveau de druide, qu'il soit écrit (« Druide 4 / Clerc 1 ») ou non (« Druide », niveau 4).
    const niveauDruide = (P) => !/druide/i.test(P.classe) ? 0 : +(P.classe.match(/druide(?: 20[12]4)?\D*?\b(\d{1,2})\b/i) || [])[1] || (/\b\d{1,2}\b/.test(P.classe) ? 0 : P.niveau);
    const estLune = () => !!document.querySelector('#fenetre [name=lune]')?.checked;
    /** Les utilisations de Forme sauvage. Un druide qui n'a pas encore son compteur le reçoit : 2, puis en 5.5e 3 au niveau 6 et 4 au niveau 17. */
    const compteur = () => M.P.capacites.find(c => /^formes? sauvages?\s*(\(.*)?$/i.test(c.nom));
    function preparerCompteur(v) {
        let c = compteur(); if (+c?.max || v < 2) return +c?.max ? c : null;
        const vieux = M.edition === '5e', max = vieux || v < 6 ? 2 : v < 17 ? 3 : 4;
        if (!c) M.P.capacites.push(c = { nom: 'Forme sauvage', type: 'classe', desc: '', src: null, res: null, rang: 1e6, seule: true });
        // 5e : tout revient au repos court. 5.5e : une au repos court, toutes au repos long.
        c.max = c.actuel = max; c.repos = vieux ? 'court' : 'court ou long';
        if (!c.res) c.res = { name: c.nom, max: 0, used: [], regenMode: 'long', shortType: vieux ? 'all' : 'fixed', shortAmount: 1, longType: 'all', longAmount: 1, trait: c.seule ? '' : c.nom };
        return c;
    }
    function limite(genre) {
        if (genre === 'meta') return () => { const v = nombre('niv'); return (b) => b.fp <= v; };
        return () => { const v = nombre('niv'), vieux = M.edition === '5e', lune = estLune() && v >= (vieux ? 2 : 3), fp = lune ? Math.max(1, Math.floor(v / 3)) : v >= 8 ? 1 : v >= 4 ? .5 : v >= 2 ? .25 : -1; return (b) => b.fp <= fp && (v >= 8 || !vole(b)) && (M.edition !== '5e' || v >= 4 || !nage(b)); };
    }
    function transformer(genre) {
        const P = M.P, meta = genre === 'meta', druide = niveauDruide(P), permis = limite(genre), deja = !meta && compteur(), reste = +deja?.max ? `<p class="pale">${+deja.actuel ? `Il te reste ${deja.actuel} utilisation${deja.actuel > 1 ? 's' : ''} sur ${deja.max}.` : 'Tu n’as plus d’utilisation. Tu peux quand même te transformer, si ton MJ est d’accord.'}</p>` : '';
        choisir(meta ? 'Métamorphose' : 'Forme sauvage', `<p>${meta ? 'Le sort te change en bête. Sa puissance ne dépasse pas ton niveau.' : 'Tu gardes ton Intelligence, ta Sagesse et ton Charisme. Le reste devient celui de la bête.'}</p>${M.outils.champ(['niv', meta ? 'Niveau de la cible' : 'Niveau de druide', 'number', 'min="1" max="20"'], { niv: meta ? P.niveau : druide || 2 })}${meta ? '' : M.outils.champ(['lune', 'Druide de la Lune', 'oui'], { lune: /\blune\b/i.test(P.sousClasse + ' ' + P.classe) }) + reste}${meta || druide ? '' : `<p class="pale">${esc(P.nom)} n’est pas druide : change le niveau pour essayer.</p>`}`, (b) => permis()(b), (b) => {
            const avant = M.outils.avantFen(), v = nombre('niv'), mode = M.edition === '5e' ? 'pv' : meta ? 'temp-sort' : 'temp', lune = mode === 'temp' && v >= 3 && estLune(), gagne = lune ? 3 * v : v;
            // En 5e, le druide de niveau 20 se transforme autant qu'il veut.
            const c = !meta && !(M.edition === '5e' && v >= 20) && (druide ? preparerCompteur(druide) : +deja?.max && deja); if (c && +c.actuel) c.actuel--; const compte = c ? ` Forme sauvage : ${c.actuel} sur ${c.max}.` : '';
            M.P.forme = { genre, mode, bete: b, prises: meta ? TOUT : ['str', 'dex', 'con'], avant: P.pv, niveau: v, lune };
            if (mode === 'pv') P.pv = b.pv; else P.temp = mode === 'temp' ? Math.max(P.temp, gagne) : b.pv;
            V.choixEtats = false; V.etat = ''; M.outils.fermer(); M.outils.annoncer(`Te voilà : ${b.nom.toLowerCase()}`, null, (mode === 'pv' ? `Tu prends ses ${b.pv} points de vie.` : `Tu as ${P.temp} points de vie temporaires.`) + compte, avant); M.dessiner();
        });
    }
    /** Revenir à soi. « trop » : les dégâts qui dépassent, en 5e. */
    M.finForme = (trop = 0) => { const P = M.P, F = P.forme; if (!F) return; if (F.mode === 'pv') P.pv = Math.max(0, F.avant - trop); if (F.mode === 'temp-sort') P.temp = 0; P.forme = null; if (V.etat === 'forme') V.etat = ''; };
    M.formeTouchee = (trop) => { const P = M.P, F = P.forme; if (!F || !(F.mode === 'temp-sort' ? P.temp <= 0 : P.pv <= 0)) return ''; M.finForme(trop); return `Tu reprends ta forme${trop && F.mode === 'pv' ? `, avec ${trop} dégâts en trop` : ''}.`; };
    M.direForme = () => { const F = M.P.forme, b = F.bete;
        return `<div class="forme"><p>${F.mode === 'pv' ? `À zéro point de vie, tu reprends ta forme avec tes ${F.avant} points de vie, moins les dégâts en trop.` : F.mode === 'temp' ? 'Tu gardes tes points de vie. La forme cesse si tu ne peux plus agir.' : 'La forme cesse quand tu n’as plus de points de vie temporaires.'} Tu ne lances pas de sort.</p><p class="pale">Vitesse : ${esc(b.vitesse)}.${b.sens ? ` Sens : ${esc(b.sens)}.` : ''}</p>${b.traits.map(([n, t]) => `<p><b>${esc(n)}.</b> ${esc(t)}</p>`).join('')}<button type="button" class="bb-btn" data-mue="fin">Reprendre ma forme</button></div>`; };
    M.attaquesBete = () => M.P.forme.bete.attaques.map((a, i) => `<div class="ligne attaque de-bete"><span class="nom">${esc(a.nom)}</span>${a.toucher != null ? `<button type="button" class="de" data-bete-toucher="${i}"><small>Toucher</small> ${signe(a.toucher)}</button>` : ''}${a.de ? `<button type="button" class="de" data-formule="${a.de}" data-nom="${esc(a.nom)}, dégâts"><small>Dégâts</small> ${a.de.replace(/([+-])/, ' $1 ')}</button>` : ''}<span class="note pale">${esc(a.texte)}</span></div>`).join('') || '<p class="pale">Cette bête n’attaque pas.</p>';

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.betes) return compagnon();
        if (d.mue) { if (d.mue !== 'fin' && !M.P.forme) return transformer(d.mue); const avant = M.outils.copie(); M.finForme(); V.choixEtats = false; V.etat = ''; M.outils.annoncer('Tu reprends ta forme', null, '', avant); M.dessiner(); }
        if (d.beteToucher) { const a = M.P.forme.bete.attaques[+d.beteToucher]; M.outils.jet(a.nom + ', toucher', a.toucher, 'attaque'); M.dessiner(); }
    });
})();
