// Préparer ses sorts : lesquels sont prêts aujourd'hui, et combien il en reste à choisir.
(function () {
    const { esc, V } = M;
    M.pret = (s) => !M.P.prepa.oui || !+s.niveau || !!s.toujours || !!s.prep;
    M.sortVu = (s) => V.tousSorts || M.pret(s);
    const compte = () => M.P.sorts.filter(s => +s.niveau && s.prep && !s.toujours).length;
    M.tetePrepa = () => {
        const P = M.P; if (!P.prepa.oui) return `<p class="prepa"><span class="pale">Tous tes sorts sont prêts.</span><button type="button" class="bb-lien" data-fait="preparer">Ma classe prépare ses sorts</button></p>`;
        const n = compte(), dort = P.sorts.filter(s => !M.pret(s)).length;
        return `<div class="prepa"><span><b class="${n > P.prepa.max ? 'trop' : ''}">${n} sur ${P.prepa.max}</b> préparés</span><button type="button" class="bb-btn" data-fait="preparer">Préparer mes sorts</button>${dort ? `<button type="button" class="bb-lien" data-tous-sorts="1">${V.tousSorts ? 'Cacher ceux qui ne sont pas prêts' : dort > 1 ? `Voir aussi les ${dort} autres` : 'Voir aussi l’autre'}</button>` : ''}</div>`;
    };
    M.ouvrirPrepa = () => {
        const { ouvrir, champ, annoncer, avantFen } = M.outils, P = M.P, niveaux = [...new Set(P.sorts.map(s => +s.niveau))].filter(Boolean).sort();
        const ligne = (s) => `<label class="sort-choix${s.toujours ? ' fixe' : ''}"><input type="checkbox" name="p-${P.sorts.indexOf(s)}"${s.prep || s.toujours ? ' checked' : ''}${s.toujours ? ' disabled' : ''}><span><span class="nom">${esc(s.nom)}</span>${s.conc ? '<span class="marque">concentration</span>' : ''}${s.rituel ? '<span class="marque">rituel</span>' : ''}${s.toujours ? '<span class="marque">toujours prêt</span>' : ''}<br><span class="pale">${esc(s.desc.split('. ')[0].replace(/\.$/, ''))}.</span></span></label>`;
        ouvrir('Préparer mes sorts', `<div class="prepa-tete" role="status"><b class="total" id="prepa-n"></b><p id="prepa-dit"></p></div>
            ${niveaux.map(v => `<h3>Niveau ${v}</h3><div class="sorts-choix">${P.sorts.filter(s => +s.niveau === v).map(ligne).join('')}</div>`).join('')}
            <h3>Réglages</h3><div class="grille">${champ(['max', 'Combien tu peux en préparer', 'number', 'min="0" max="40"'], P.prepa)}${champ(['oui', 'Ma classe prépare ses sorts', 'oui'], { oui: true })}</div>
            <p class="pale">${M.edition === '5e' ? 'Clercs, druides, magiciens et paladins préparent. Bardes, ensorceleurs, occultistes et rôdeurs ont toujours tous leurs sorts : décoche la case.' : 'Clercs, druides et magiciens changent tout après un repos long. Rôdeurs et paladins changent un seul sort par repos long.'}</p>`, {
            valider: (f) => { P.sorts.forEach((s, i) => { if (+s.niveau && !s.toujours) s.prep = !!f['p-' + i]; }); P.prepa = { oui: f.oui, max: Math.max(0, +f.max || 0) }; annoncer(f.oui ? 'Sorts préparés' : 'Tous tes sorts sont prêts', null, f.oui ? `${compte()} sur ${P.prepa.max}.` : '', avantFen()); } });
        const form = document.querySelector('#fenetre form'), voir = () => {
            const n = form.querySelectorAll('.sort-choix:not(.fixe) :checked').length, max = +form.elements.max.value || 0, r = max - n;
            document.getElementById('prepa-n').textContent = n; document.getElementById('prepa-dit').innerHTML = `préparés sur ${max}<br><span class="${r < 0 ? 'trop' : 'pale'}">${r > 1 ? `Encore ${r} à choisir.` : r === 1 ? 'Encore un à choisir.' : r === 0 ? 'Le compte est bon.' : `${-r} de trop : décoche-en, ou demande au MJ.`}</span>`;
        };
        form.oninput = voir; voir(); document.getElementById('fenetre').scrollTop = 0;
    };
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.tousSorts) { V.tousSorts = !V.tousSorts; M.dessiner(); }
        if (d.prete) { const avant = M.outils.copie(), s = M.P.sorts.find(x => x.nom === d.prete); s.prep = true; const n = compte(), max = M.P.prepa.max; M.outils.annoncer(`${s.nom} est prêt`, null, n > max ? `Attention : ${n} préparés sur ${max}.` : `${n} sur ${max}.`, avant); M.dessiner(); }
    });
})();
