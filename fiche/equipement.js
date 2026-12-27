// Ce que donne l'historique : son don (dons.js) et son équipement, les choix A et B lus dans « Mon contenu » (../equipement-depart.js), puis rangés dans le sac et la bourse.
(function () {
    const { esc, V } = M, E = window.EquipementDepart, PIECE = { pc: 'Cuivre', pa: 'Argent', pe: 'Électrum', po: 'Or', pp: 'Platine' };
    const miens = () => { try { const l = (JSON.parse(localStorage.getItem('dnd-homebrew')) || {}).backgrounds; return Array.isArray(l) ? l.filter(x => x?.name) : []; } catch { return []; } };
    const edition = () => (M.edition === '5.5e' ? '2024' : '2014');
    const choixDe = (h) => E.options(h.equipment?.items || h.equipment_items || h.equipment_text);
    /** L'historique de ce nom qui donne quelque chose, celui de cette édition d'abord. */
    M.historiqueConnu = (nom) => { const l = miens().filter(h => nom && E.cle(h.name) === E.cle(nom) && (choixDe(h).length || window.Dons.donne(h))); return l.find(h => !h.edition || h.edition === edition()) || l[0] || null; };
    M.listeHistoriques = () => `<datalist id="mes-historiques">${miens().map(h => `<option value="${esc(h.name)}">`).join('')}</datalist>`;

    M.equiperHistorique = async (nom) => {
        const h = M.historiqueConnu(nom); if (!h || M.coteMJ) return;
        const jeu = await M.equipementDuJeu(), images = [...M.MES_OBJETS, ...M.OBJETS[M.edition]], trouver = (n) => jeu.find(x => E.cle(x.name) === E.cle(n)), dansSac = (n) => M.P.objets.find(o => E.cle(o.nom) === E.cle(n));
        const lots = choixDe(h).map(o => ({ key: o.key, ...E.lire(o.parts, trouver) }));
        const dire = (l) => `<ul>${l.objets.map(o => { const d = dansSac(o.label); return `<li>${o.qty > 1 ? o.qty + ' × ' : ''}${esc(o.label)}${d ? ` <span class="pale">(tu en as déjà ${+d.qte || 1})</span>` : ''}</li>`; }).join('')}${Object.entries(l.pieces).map(([k, n]) => `<li>${n} ${k}</li>`).join('')}</ul>`;
        const avant = M.outils.copie(), don = M.donDeHistorique(h);
        const leDon = !don ? '' : `<h3>Son don</h3>${don.deja ? `<p>${esc(don.nom)} <span class="pale">(tu l’as déjà)</span></p>` : `<label class="lot"><input type="checkbox" name="don" checked><span><b>${esc(don.nom)}</b><br><span class="pale">${don.d ? 'Il ira dans tes capacités, avec sa description.' : 'Il n’est pas dans « Mon contenu » : seul son nom sera noté.'}</span></span></label>`}`;
        if (don && lots.length) lots.push({ key: '', objets: [], pieces: {} });      // le don sans l'équipement
        M.outils.ouvrir('Ce que donne ton historique', `<p class="pale">L’historique ${esc(h.name)}. L’équipement va dans ton sac et ta bourse.</p>${leDon}${don && lots.length ? '<h3>Son équipement</h3>' : ''}<div class="lots">${lots.map((l, i) => `<label class="lot"><input type="radio" name="lot" value="${i}"${i ? '' : ' checked'}><span><b>${!l.objets.length && !Object.keys(l.pieces).length ? 'Pas d’équipement' : l.key && lots.length > 1 ? 'Choix ' + l.key : 'Tu reçois'}</b>${dire(l)}</span></label>`).join('')}</div>`, {
            garder: don ? 'Prendre' : 'Tout prendre', fermer: 'Ne rien prendre',
            valider: (f) => {
                const l = lots[+f.lot || 0] || { objets: [], pieces: {} }, P = M.P, neuf = !!f.don && !don.deja;
                if (neuf) M.recevoirDon(don, h);
                if (!neuf && !l.objets.length && !Object.keys(l.pieces).length) return;
                l.objets.forEach(o => {
                    const deja = dansSac(o.label), im = o.srd && images.find(x => x.nom === o.srd.name), lot = E.lot(o.srd?.name);
                    if (deja) deja.qte = (+deja.qte || 0) + o.qty;
                    else P.objets.push({ nom: o.label, qte: o.qty, desc: im?.desc || [o.srd?.desc || []].flat().join('\n\n'), poids: o.srd?.weight_kg ? +(o.srd.weight_kg / lot).toFixed(3) : '', image: im?.image, couleur: im?.couleur, rayon: '' });
                    if (o.srd?.damage && !P.attaques.some(a => E.cle(a.nom) === E.cle(o.label))) P.attaques.push(M.attaqueDe(o.srd, o.label));
                });
                Object.entries(l.pieces).forEach(([k, n]) => { P.pieces[PIECE[k]] = (+P.pieces[PIECE[k]] || 0) + n; });
                const sommes = Object.entries(l.pieces).map(([k, n]) => `${n} ${k}`).join(', ');
                M.outils.annoncer(neuf ? 'Don reçu' : 'Équipement reçu', null, [neuf && `${don.nom} dans tes capacités`, l.objets.length && `${l.objets.length} objet${l.objets.length > 1 ? 's' : ''} dans ton sac`, sommes && `${sommes} dans ta bourse`].filter(Boolean).join(', ') + '.', avant);
            }
        });
    };
    document.addEventListener('click', (e) => { if (e.target.closest('[data-equiper]')) M.equiperHistorique(document.querySelector('#fenetre [name="historique"]')?.value || M.P.historique); });
})();
