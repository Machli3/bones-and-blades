// Changer d'espèce sur la fiche : ses traits écrits dans « Mon contenu » remplacent ceux de l'ancienne, puis regler.js en tire le reste.
(function () {
    const { esc, V } = M, cle = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'").toLowerCase().trim();
    const contenu = (k) => { try { const l = (JSON.parse(localStorage.getItem('dnd-homebrew')) || {})[k]; return Array.isArray(l) ? l.filter(x => x?.name) : []; } catch { return []; } };
    const edition = () => (M.edition === '5.5e' ? '2024' : '2014'), dIci = (l) => l.find(x => !x.edition || x.edition === edition()) || l[0] || null;
    // Déjà dans les cases de la fiche : pas besoin d'un trait.
    const GENERIQUES = /^(age|alignement|(categorie de )?taille|vitesse|langues?|type de creature|sous-races?|(augmentation|amelioration)s? de(s)? (valeurs? de )?caracteristiques?)$/;
    const mot = () => (M.edition === '5.5e' ? 'espèce' : 'race');
    /** « Elfe (Haut-elfe) » → les fiches de l'elfe et du haut-elfe. */
    const fiches = (nom) => {
        const m = String(nom || '').match(/^(.+?)\s*\((.+)\)\s*$/), par = (k, n) => dIci(contenu(k).filter(x => cle(x.name) === cle(n))), sous = par('subraces', m ? m[2] : nom);
        const parente = sous && dIci(contenu('races').filter(x => x.id && x.id === sous.parent || cle(x.name) === cle(sous.parent_name || sous.parent)));
        return [...new Set([(m && par('races', m[1])) || par('races', nom) || parente, sous].filter(Boolean))];
    };
    const traits = (l) => l.flatMap(x => (x.traits || []).filter(t => t?.name && !GENERIQUES.test(cle(t.name))));
    M.especeConnue = (nom) => traits(fiches(nom)).length > 0;
    M.listeEspeces = () => `<datalist id="mes-especes">${[...contenu('races'), ...contenu('subraces')].map(r => `<option value="${esc(r.name)}">`).join('')}</datalist>`;

    M.prendreEspece = (nom, ancienne = '') => {
        const l = fiches(nom), T = traits(l); if (!T.length || M.coteMJ) return;
        const vieux = ancienne && cle(ancienne) !== cle(nom) ? traits(fiches(ancienne)).map(t => cle(t.name)) : [], part = (c) => c.type === 'espece' && vieux.includes(cle(c.nom));
        const reste = M.P.capacites.filter(c => !part(c)), neufs = T.filter(t => !reste.some(c => cle(c.nom) === cle(t.name))), partent = M.P.capacites.filter(part), vitesse = l.map(x => parseFloat(String(x.speed || '').replace(',', '.'))).filter(Boolean).pop(), taille = l.map(x => x.size).filter(Boolean).pop();
        if (!neufs.length && !partent.length) return; const avant = M.outils.copie(), noms = (x) => `<ul>${x.map(n => `<li>${esc(n)}</li>`).join('')}</ul>`;
        M.outils.ouvrir(`Ce que donne ton ${mot()}`.replace('ton race', 'ta race'), `${neufs.length ? `<h3>${esc(l.map(x => x.name).join(', '))} te donne</h3>${noms(neufs.map(t => t.name))}` : ''}${partent.length ? `<h3>${esc(ancienne)} s’en va avec</h3>${noms(partent.map(c => c.nom))}` : ''}`, {
            garder: 'Prendre', fermer: 'Ne rien changer',
            valider: () => {
                const P = M.P; P.capacites.filter(part).forEach(c => { M.oublierCapacite(c); P.capacites.splice(P.capacites.indexOf(c), 1); P.favoris = P.favoris.filter(f => f !== 'capacites/' + c.nom); });
                if (vitesse && P.unite !== 'ft') P.base.vitesse = vitesse; if (taille) P.taille = { moyenne: 'M', petite: 'P' }[cle(taille)] || String(taille);
                const langues = l.map(x => x.languages).filter(x => typeof x === 'string' && x.trim()).join(', '); if (langues && !String(P.langues || '').trim()) P.langues = langues;
                neufs.forEach(t => P.capacites.push({ nom: t.name, type: 'espece', desc: [t.text || t.desc || []].flat().join('\n\n').replace(/<[^>]*>/g, ''), max: 0, actuel: 0, repos: '', src: { name: '', type: 'race', level: 0, desc: '', pinned: false, neuf: true } }));
                M.outils.annoncer('Traits reçus', null, neufs.map(t => t.name).join(', ') + '.', avant); setTimeout(M.demanderDons, 600);
            }
        });
    };
    document.addEventListener('click', (e) => { if (e.target.closest('[data-espece]')) M.prendreEspece(document.querySelector('#fenetre [name="espece"]')?.value || M.P.espece); });
})();
