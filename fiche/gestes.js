// Les gestes de la fiche : clics, dés et fenêtres pour tout corriger. L'enregistrement est dans donnees.js.
(function () {
    const { esc, signe, val, V } = M;
    let donnes = [];                               // les nombres montrés par les dés 3D, à prendre avant de tirer au hasard
    const auHasard = (n) => { const t = new Uint32Array(1), haut = Math.floor(2 ** 32 / n) * n; do crypto.getRandomValues(t); while (t[0] >= haut); return 1 + t[0] % n; };      // chaque face a exactement la même chance
    const de = (n) => { const i = donnes.findIndex(x => x[0] === n), r = i < 0 ? auHasard(n) : donnes.splice(i, 1)[0][1]; M.noterDe?.(n, r); return r; };
    const copie = () => JSON.stringify(M.P);
    const chercher = (liste, v) => (liste.find(x => x[0] === v) || ['', ''])[1];

    // ---------- Les dés ----------
    let minuteur = 0;                              // le résultat s'efface tout seul ; il reste dans la liste des jets
    function annoncer(nom, total, detail, avant, relance) {
        const finir = () => { if (!M.rangerNotif()) minuteur = setTimeout(finir, 1500); };      // on attend si la souris est dessus
        clearTimeout(minuteur); minuteur = setTimeout(finir, avant || relance ? 10000 : 6000);
        const jet = V.dernier = { nom, total, detail, relance }; V.avant = avant || null; if (total != null) { V.jets.unshift(jet); setTimeout(() => { M.noterJet?.(jet); M.montrerJet?.(jet); }); } return jet;
    }
    /** type : « attaque », « test » ou « save:dex ». Les états donnent leur désavantage tout seuls. sens : 1 avantage, -1 désavantage. */
    function avantageDe(type, force) {
        const sauve = type.startsWith('save');
        const gene = M.P.etats.filter(e => M.etat(e).desav.some(x => x === type || (x === 'save' && sauve)));
        if (M.edition === '5e' && M.P.epuise >= (type === 'test' ? 1 : 3)) gene.push('épuisement');
        let sens = (V.mode === 'avantage' || force ? 1 : 0) - (V.mode === 'desavantage' || gene.length ? 1 : 0);
        if (type === 'attaque' && M.P.etats.includes('Invisible')) sens = Math.min(1, sens + 1);
        return { sens, gene };
    }
    function lancerD20(nom, cle, type, force) {
        const fatigue = M.edition === '5e' ? 0 : -2 * M.P.epuise, v = typeof cle === 'number' ? { total: cle, parts: [['Bonus', cle]] } : val(cle), n = v.total + fatigue, { sens, gene } = avantageDe(type, force);
        const a = de(20), b = sens ? de(20) : a, r = sens > 0 ? Math.max(a, b) : sens < 0 ? Math.min(a, b) : a;
        const pourquoi = sens > 0 ? ', avantage' : sens < 0 ? `, désavantage${gene.length ? ' (' + gene.join(', ') + ')' : ''}` : '';
        annoncer(nom, r + n, `${sens ? `${a} et ${b}` : r} ${signe(n)}${fatigue ? ` (dont ${signe(fatigue)} d’épuisement)` : ''}${pourquoi}`, null, force ? null : [nom, cle, type]); Object.assign(V.dernier, { naturel: r, attaque: type === 'attaque', faces: 20, des: [r], ecarte: sens ? a + b - r : null, parts: [...(v.fixe ? [['Total imposé', v.total]] : v.parts), ['Épuisement', fatigue]] });
        if (type === 'attaque') M.botteApres(nom, String(cle)); return r + n;
    }

    // ---------- Les fenêtres ----------
    const fen = document.getElementById('fenetre'); let fini = null, avantFen = '';
    function ouvrir(titre, corps, { valider, garder = 'Garder', fermer = 'Annuler', suite } = {}) {
        if (!fen.open) window.FICHE.garder();           // ce qui précède est à l'abri, même si la page se ferme pendant la fenêtre
        avantFen = copie(); touche = false; fini = valider || (() => {}); sansRetour = !fermer; fen.dataset.garde = sansRetour ? '1' : '';
        fen.innerHTML = `<form method="dialog"><h2>${titre}</h2><div class="corps-fen">${corps}</div><p class="valider">${suite || ''}<button type="button" class="bb-lien" data-fen="annuler">${fermer}</button><button type="submit" class="bb-btn bb-btn-plein">${garder}</button></p></form>`;
        if (!fen.open) fen.showModal();
    }
    let touche = false;                             // quelque chose y a été rempli
    let sansRetour = false;                         // la fenêtre n'a qu'un bouton « Fermer » : la quitter avec Échap garde ce qu'on y a fait
    function annulerFen() { if (!sansRetour) M.P = JSON.parse(avantFen); fen.close(); M.dessiner(); }
    fen.addEventListener('submit', (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); fen.querySelectorAll('input[type=checkbox][name]').forEach(c => { f[c.name] = c.checked; }); const rester = fini(f) === true; if (!rester) fen.close(); M.dessiner(); });
    fen.addEventListener('cancel', (e) => { e.preventDefault(); annulerFen(); });
    ['input', 'change'].forEach(x => fen.addEventListener(x, () => { touche = true; }));
    // Un clic à côté ferme. Si tu as commencé à remplir, on ne jette rien : la fenêtre montre ses boutons.
    M.fermerDehors(fen, () => {
        if (sansRetour || !(touche || copie() !== avantFen)) return annulerFen();
        const p = fen.querySelector('.valider'); if (!p.querySelector('.reste')) p.insertAdjacentHTML('afterbegin', '<span class="reste" role="status">Tu as changé quelque chose : tu le gardes ?</span>');
        p.scrollIntoView({ block: 'nearest' }); p.classList.remove('rappel'); void p.offsetWidth; p.classList.add('rappel');
    });
    const champ = ([nom, titre, genre = 'text', opt], x) => genre === 'long' ? `<label class="champ">${titre}<textarea name="${nom}" rows="5">${esc(x[nom])}</textarea></label>`
        : genre === 'choix' ? `<label class="champ">${titre}<select name="${nom}">${opt.map(([v, t]) => `<option value="${v}"${String(x[nom] ?? '') === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
        : genre === 'oui' ? `<label class="case-oui"><input type="checkbox" name="${nom}"${x[nom] ? ' checked' : ''}>${titre}</label>`
        : `<label class="champ">${titre}<input name="${nom}" type="${genre}" value="${esc(x[nom])}"${opt ? ' ' + opt : ''}></label>`;

    // D'où vient ce chiffre ? On le corrige et la fiche bouge en direct derrière.
    function ouvrirValeur(cle, nom) {
        const [genre, quoi] = cle.split(':'), P = M.P, depart = P.forme ? '' : { pvmax: 'Points de vie de départ', vitesse: 'Vitesse de départ', ca: P.armure.auto ? '' : 'Classe d’armure' }[genre];
        const maitrise = genre === 'comp' ? `<h3>Maîtrise</h3><div class="choix">${[[0, 'Non'], [1, 'Oui'], [2, 'Doublée']].map(([v, t]) => `<label class="puce"><input type="radio" name="maitrise" value="${v}"${(P.comps[quoi] || 0) === v ? ' checked' : ''}>${t}</label>`).join('')}</div>`
            : genre === 'save' ? `<label class="case-oui"><input type="checkbox" name="maitrise"${P.sauves[quoi] ? ' checked' : ''}>Je la maîtrise</label>` : depart ? `<label class="champ">${depart}<input type="number" name="base" step="any" value="${P.base[genre] ?? ''}"></label>` : genre === 'ca' ? '<p><button type="button" class="bb-btn" data-c="armure">Mon armure</button></p>' : genre === 'pb' ? `<label class="champ">Niveau du personnage<input type="number" name="niveau" min="1" max="20" value="${P.niveau}"></label>` : '';
        ouvrir(esc(nom), `<div id="calcul"></div>${maitrise}<label class="champ">Ajouter ou retirer<input type="number" name="plus" value="${P.plus[cle] || ''}" placeholder="0"></label>
            <label class="champ"${['pvmax', 'vitesse', 'ca'].includes(genre) ? ' hidden' : ''}>Imposer le total<input type="number" name="fixe" step="any" value="${P.fixe[cle] ?? ''}" placeholder="Laisse vide : la fiche calcule"></label><p class="pale">Un pouvoir change plusieurs chiffres à la fois ? Note-le une seule fois dans <button type="button" class="bb-lien" data-fait="bonus">Mes bonus</button></p>${genre === 'ca' && depart ? '<p><button type="button" class="bb-btn" data-c="armure">La calculer avec mon armure</button></p>' : ''}`);
        const montrer = () => { const v = val(cle); const el = document.getElementById('calcul'); el.innerHTML = `<b class="total">${['ca', 'vitesse', 'passive', 'pvmax', 'sortdd'].includes(genre) ? String(v.total).replace('.', ',') : signe(v.total)}</b><ul>${v.fixe ? '<li>Total imposé par toi</li>' : v.parts.map(([t, n]) => `<li><span>${esc(t)}</span><span>${['Base', 'Sans armure', 'Écrite sur la fiche', 'Vitesse de départ', 'Points de vie de départ'].includes(t) ? String(n).replace('.', ',') : signe(n)}</span></li>`).join('')}</ul>`; M.rouler(el); };
        montrer(); const premiers = genre === 'pvmax' && val(cle).total <= 0;      // jamais notés : le personnage commence en pleine forme
        fen.querySelector('form').oninput = () => {
            const f = new FormData(fen.querySelector('form')), m = f.get('maitrise');
            if (depart) M.P.base[genre] = f.get('base') === '' && genre !== 'pvmax' ? null : +f.get('base') || 0; if (genre === 'comp') M.P.comps[quoi] = +m; if (genre === 'save') M.P.sauves[quoi] = m ? 1 : 0; if (genre === 'pb') M.P.niveau = Math.max(1, Math.min(20, +f.get('niveau') || 1));
            M.P.plus[cle] = f.get('plus'); if (f.get('fixe') === '') delete M.P.fixe[cle]; else M.P.fixe[cle] = f.get('fixe'); if (premiers) M.P.pv = Math.max(0, val(cle).total);
            montrer(); M.dessiner();
        };
    }

    // Mes bonus : un pouvoir noté une fois, appliqué partout.
    M.direBonus = (b) => `${typeof b.valeur === 'number' || !isNaN(b.valeur) ? signe(+b.valeur) : chercher(M.VALEURS(), b.valeur) + ` (${signe(M.combien(b.valeur))})`} : ${b.cibles.map(c => chercher(M.CIBLES, c).toLowerCase()).join(', ')}`;
    function ouvrirBonus() {
        const prets = M.PRETS(M.edition).filter(p => !M.P.bonus.some(b => b.nom === p.nom));
        ouvrir('Mes bonus', `<p>Note ici un pouvoir qui change plusieurs chiffres. La fiche l’ajoute partout où il faut.</p>
            ${M.P.bonus.map((b, i) => `<div class="ligne range"><span><span class="nom">${esc(b.nom)}</span><br><span class="pale">${M.direBonus(b)}</span></span><span class="gestes"><input type="checkbox" data-bonus="${i}"${b.on ? ' checked' : ''} aria-label="${esc(b.nom)} : actif"><button type="button" data-oter-bonus="${i}" aria-label="Supprimer ${esc(b.nom)}">×</button></span></div>`).join('')}
            ${prets.length ? `<h3>Déjà prêts</h3><div class="choix">${prets.map(p => `<button type="button" class="puce" data-pret="${esc(p.nom)}"><span>${esc(p.nom)} <small class="pale">${p.qui}</small></span></button>`).join('')}</div>` : ''}
            <h3>Le mien</h3>${champ(['nom', 'Son nom', 'text', 'placeholder="Bénédiction du vieux chêne"'], {})}
            ${champ(['combien', 'Combien', 'choix', [['', 'Un nombre'], ...M.VALEURS()]], {})}${champ(['nombre', 'Le nombre', 'number', 'placeholder="1, ou −2 pour un malus"'], {})}
            <fieldset><legend>Il s’ajoute à</legend>${M.CIBLES.map(([v, t]) => `<label class="case-oui"><input type="checkbox" name="c-${v}">${t}</label>`).join('')}</fieldset><p id="souci" role="alert"></p>
            <button type="button" class="bb-btn" data-fait="ajouter-bonus">Ajouter ce bonus</button>`, { garder: 'Terminé', fermer: 'Tout annuler' });
        fen.querySelector('form').onchange = (e) => { if (e.target.name === 'combien') fen.querySelector('[name=nombre]').closest('label').hidden = !!e.target.value; };
    }
    function rouvrirBonus() { const g = avantFen; ouvrirBonus(); avantFen = g; M.dessiner(); }

    // Repos court : on lance les dés de vie qu'on veut, un par un, ou on note le résultat d'un vrai dé.
    let R = null;
    function ouvrirRepos() {
        R = { pv: M.P.pv, dv: M.P.dv, jets: [] };
        ouvrir('Repos court', '<div id="dv"></div>', { garder: 'Finir le repos', valider: () => {
            const gagne = M.P.pv - R.pv; const rendu = M.recuperer('court');
            annoncer('Repos court terminé', null, [gagne ? `${gagne} points de vie récupérés.` : '', rendu].filter(Boolean).join(' '), avantFen);
        } });
        compterRepos();
    }
    function compterRepos() {
        const P = M.P, con = val('mod:con').total, max = val('pvmax').total;
        P.dv = R.dv + R.jets.length; P.pv = Math.min(max, R.pv + R.jets.reduce((t, x) => t + x.gain, 0)); M.dessiner();
        const reste = Math.max(0, P.dvMax - P.dv), plein = P.pv >= max, des = M.desDeVie(), grand = des[0][0];
        document.getElementById('dv').innerHTML = `<div class="repos-tete"><b class="total">${P.pv}</b><p>points de vie sur ${max}<br><span class="pale">Il te reste ${reste} dé${reste > 1 ? 's' : ''} de vie sur ${P.dvMax}. Chaque dé rend ${des.length > 1 ? 'son résultat' : '1d' + grand} ${signe(con)} (Constitution).${des.length > 1 ? ` Au total : ${M.direDesDeVie()}.` : ''}</span></p></div>
            <div class="dv-gestes">${des.map(([d]) => `<button type="button" class="bb-btn" data-dv="lancer" data-de="${d}"${reste && !plein ? '' : ' disabled'}>${des.length > 1 ? `Lancer un d${d}` : 'Lancer un dé de vie'}</button>`).join('')}<span class="ou">ou</span><label>Mon vrai dé<input id="vrai-de" type="number" min="1" max="${grand}" placeholder="1 à ${grand}"${reste && !plein ? '' : ' disabled'}></label><button type="button" class="bb-lien" data-dv="noter"${reste && !plein ? '' : ' disabled'}>Compter</button></div>
            ${R.jets.length ? `<ul class="dv-jets">${R.jets.map((x, i) => `<li><span>Dé ${i + 1} : <b>${x.de}</b> ${signe(con)}, soit ${x.gain} points de vie</span><button type="button" data-dv-oter="${i}" aria-label="Reprendre le dé ${i + 1}">×</button></li>`).join('')}</ul>` : '<p class="pale">Tu peux aussi finir le repos sans lancer de dé.</p>'}
            ${plein ? '<p>Tu es en pleine forme.</p>' : reste ? '' : '<p>Tu n’as plus de dé de vie. Ils reviennent au repos long.</p>'}`;
    }
    const compterDe = (n) => { R.jets.push({ de: n, gain: Math.max(M.edition === '5e' ? 0 : 1, n + val('mod:con').total) }); compterRepos(); };

    const REPOS = [['', 'Jamais toutes seules'], ['court', 'Repos court'], ['long', 'Repos long'], ['court ou long', 'Les deux, selon ses réglages']];
    const CHARGES = [['chargesMax', 'Charges (0 : aucune)', 'number', 'min="0"'], ['recharge', 'Elles reviennent', 'choix', [['', 'Jamais toutes seules'], ['court', 'Au repos court'], ['long', 'Au repos long'], ['aube', 'À l’aube']]]];
    const FICHES = {
        attaques: ['cette attaque', 'Une attaque', () => [['nom', 'Nom', 'text', 'required'], ['carac', 'Toucher et dégâts', 'choix', [['auto', 'La fiche calcule'], ['str', 'Avec la Force'], ['dex', 'Avec la Dextérité'], ['best', 'Avec la meilleure des deux'], ['manual', 'J’écris les chiffres']]], ['main', 'Toucher, si tu l’écris', 'text', 'placeholder="+5"'], ['de', 'Dégâts', 'text', 'placeholder="1d8"'], ['type', 'Type de dégâts'], ['autres', 'Autres dégâts', 'text', 'placeholder="1d6 feu, 1d4 froid"'], ['bonus', 'Bonus au toucher', 'number'], ['bonusD', 'Bonus aux dégâts', 'number'], ['portee', 'Portée'], ['props', 'Propriétés', 'text', 'placeholder="Finesse, légère"'], ['arme', 'Elle s’utilise', 'choix', [['', 'La fiche devine'], ['melee', 'Au corps à corps'], ['ranged', 'À distance'], ['thrown', 'En la lançant']]], ['mun', 'Ses munitions, dans le sac', 'choix', [['', 'Aucune'], ...M.P.objets.map(o => [esc(o.nom), esc(o.nom)])]], ['genre', 'Pour toucher', 'choix', [['attack', 'Tu lances un d20'], ['save', 'La cible fait une sauvegarde']]], ['dd', 'DD de la sauvegarde'], ...CHARGES, ['sansMaitrise', 'Je ne maîtrise pas cette arme', 'oui'], ...(M.edition === '5.5e' ? [['botte', 'Sa botte', 'choix', [['', 'Celle de l’arme, si elle en a une'], ...Object.entries(M.BOTTES).map(([k, b]) => [esc(k), esc(b.nom)])]]] : []), ['desc', 'À retenir', 'long']], { carac: 'auto', main: '', genre: 'attack', dd: '', sauve: '', bonus: 0, bonusD: 0, de: '1d6', type: 'tranchants', autres: '', portee: '', props: '', arme: '', mun: '', munId: '', ammo: '', charges: 0, chargesMax: 0, recharge: '', botte: '', desc: '' }],
        sorts: ['ce sort', 'Un sort', () => [['nom', 'Nom', 'text', 'required'], ['niveau', 'Niveau', 'choix', Array.from({ length: 10 }, (_, i) => [i, i ? 'Niveau ' + i : 'Sort mineur'])], ['temps', 'Temps d’incantation'], ['portee', 'Portée'], ['duree', 'Durée'], ['v', 'Verbal', 'oui'], ['s', 'Somatique', 'oui'], ['m', 'Matériel', 'oui'], ['materiel', 'Quel matériel'], ['conc', 'Concentration', 'oui'], ['rituel', 'Rituel', 'oui'], ['toujours', 'Toujours préparé', 'oui'], ['genre', 'Il touche', 'choix', [['', 'Sans jet'], ['attack', 'Avec un jet d’attaque'], ['save', 'Si la cible rate sa sauvegarde']]], ['sauve', 'Sauvegarde de la cible', 'choix', [['', 'Aucune'], ...M.CARACS.map(c => [c[0], c[1]])]], ['degats', 'Dégâts ou soins', 'text', 'placeholder="8d6"'], ['type', 'Type de dégâts'], ['desc', 'Ce qu’il fait', 'long'], ['plus', 'À plus haut niveau : une ligne par niveau, comme « Niveau 5 : 10d6 »', 'long']], { plus: '', genre: '', sauve: '', degats: '', type: '', materiel: '', niveau: 1, temps: '1 action', portee: '9 m', duree: 'instantanée', desc: '' }],
        capacites: ['cette capacité', 'Une capacité', () => [['nom', 'Nom', 'text', 'required'], ['type', 'Où la ranger', 'choix', [['classe', 'Capacités de classe'], ['espece', 'Traits'], ['don', 'Dons']]], ['desc', 'Ce qu’elle fait', 'long'], ['max', 'Utilisations (0 : sans limite)', 'number', 'min="0"'], ['repos', 'Elles reviennent au', 'choix', REPOS]], { type: 'classe', max: 0, repos: '', desc: '' }],
        quetesListe: ['cette quête', 'Une quête', () => [['nom', 'Nom', 'text', 'required'], ['desc', 'Ce qu’on sait', 'long'], ['fait', 'Terminée', 'oui']], { desc: '', fait: false }],
        gens: ['cette fiche', 'Une rencontre ou un lieu', () => [['nom', 'Nom', 'text', 'required'], ['type', 'C’est', 'choix', [['Personnage', 'Un personnage'], ['Lieu', 'Un lieu']]], ['desc', 'Ce que tu en sais', 'long']], { type: 'Personnage', desc: '' }],
        notesListe: ['cette note', 'Une note', () => [['nom', 'Titre', 'text', 'required'], ['desc', 'Ta note', 'long']], { desc: '' }],
        compagnons: ['ce compagnon', 'Un compagnon', () => [['nom', 'Nom', 'text', 'required'], ['espece', 'Animal ou créature'], ['ca', 'Classe d’armure', 'number'], ['max', 'Points de vie maximum', 'number', 'min="1"'], ['vitesse', 'Vitesse'], ['toucher', 'Bonus pour toucher', 'number'], ['de', 'Dégâts', 'text', 'placeholder="2d4+2"'], ['note', 'À retenir', 'long']], { ca: 12, max: 10, vitesse: '9 m', toucher: 3, de: '1d6+1', note: '' }],
        raccourcis: ['ce jet', 'Un jet tout prêt', () => [['nom', 'Nom', 'text', 'required'], ['formule', 'Le jet', 'text', 'placeholder="2d6+3" pattern="[0-9dD+ \\-]+" required']], { formule: '' }]
    };
    function ouvrirFiche(liste, i, depart) {
        const [ce, un, champs, vide] = FICHES[liste], x = i < 0 ? Object.assign({}, vide, depart) : M.P[liste][i];
        ouvrir(i < 0 ? un : 'Modifier ' + ce, `${liste === 'attaques' && i >= 0 ? `<p><button type="button" class="bb-btn" data-refaire="attaque" data-i="${i}">Modifier pas à pas, avec la magie</button></p>` : ''}<div class="grille">${champs().map(c => champ(c, x)).join('')}</div>`, {
            suite: i < 0 ? '' : `<button type="button" class="bb-lien danger" data-supprimer="${liste}" data-i="${i}">Supprimer</button>`,
            valider: (f) => { ['max', 'qte', 'niveau', 'bonus', 'bonusD', 'ca', 'toucher', 'chargesMax'].forEach(k => { if (k in f) f[k] = +f[k] || 0; }); const ancien = i < 0 ? '' : liste + '/' + x.nom; const neuf = Object.assign(i < 0 ? {} : x, f);
                if (liste === 'compagnons') neuf.pv = i < 0 ? neuf.max : Math.min(neuf.pv, neuf.max);
                if ('chargesMax' in f) neuf.charges = i < 0 ? neuf.chargesMax : Math.min(neuf.charges || neuf.chargesMax, neuf.chargesMax);
                if (liste === 'capacites') neuf.actuel = i < 0 ? neuf.max : Math.min(neuf.actuel, neuf.max);
                if (i < 0) M.P[liste].push(neuf); else M.P.favoris = M.P.favoris.map(id => id === ancien ? liste + '/' + neuf.nom : id);
                annoncer(i < 0 ? `${neuf.nom} ajouté à la fiche` : `${neuf.nom} modifié`, null, '', avantFen); } });
    }

    M.outils = { ouvrir, ouvrirFiche, jet: lancerD20, sens: (cle, type, force) => avantageDe(type, force).sens, donner: (l) => { donnes = l; }, champ, annoncer, copie, de, rouvrir: (g) => { avantFen = g; }, fermer: () => fen.close(), avantFen: () => avantFen };

    // ---------- Les clics ----------
    const FAIT = {
        menu: () => M.ouvrirMenu(),
        insp: () => { M.P.insp = !M.P.insp; annoncer(M.P.insp ? 'Inspiration gagnée' : 'Inspiration dépensée', null, M.P.insp ? 'Après un jet, un bouton te proposera de relancer.' : ''); },
        'se-concentrer': () => { const a = copie(); if (!M.P.conc && M.P.etats.some(e => M.COUPENT.includes(e))) return annoncer('Impossible de te concentrer', null, 'Tu ne peux pas agir pour l’instant.'); M.P.conc = M.P.conc ? '' : 'Concentration'; V.choixEtats = false; V.etat = ''; annoncer(M.P.conc ? 'Tu te concentres' : 'Concentration terminée', null, '', a); },
        niveau: () => M.atelier('niveau'),
        etats: () => { V.choixEtats = !V.choixEtats; V.etat = ''; },
        conc: () => { M.P.conc = ''; V.etat = ''; },
        modifier: () => { V.modifier = !V.modifier; },
        'effacer-jets': () => { V.jets = []; V.dernier = null; },
        plateau: () => { V.plateau = !V.plateau; },
        arranger: () => { V.arranger = !V.arranger; scrollTo(0, 0); },
        annuler: () => { if (V.avant) { M.P = JSON.parse(V.avant); annoncer('Annulé', null, ''); } },
        relancer: () => { const [n, c, t] = V.dernier.relance; M.P.insp = false; lancerD20(n + ', relancé', c, t, true); },
        'oter-temp': () => { const a = copie(); M.P.temp = 0; annoncer('PV temporaires retirés', null, '', a); },
        chercher: () => M.ouvrirRecherche(), regles: () => M.partir('regles'),
        bonus: () => ouvrirBonus(),
        identite: () => ouvrir('Qui est-ce ?', `<div class="grille">${[['nom', 'Nom', 'text', 'required'], ['classe', 'Classe'], ['sousClasse', 'Sous-classe'], ['espece', M.edition === '5.5e' ? 'Espèce' : 'Race', 'text', 'list="mes-especes" autocomplete="off"'], ['historique', 'Historique', 'text', 'list="mes-historiques" autocomplete="off"'], ['niveau', 'Niveau total', 'number', 'min="1" max="20"'], ['xp', 'Expérience', 'number', 'min="0"'], ['alignement', 'Alignement'], ['taille', 'Taille'], ['dvMax', 'Dés de vie', 'number', 'min="1" max="20"'], ['dvDe', 'Type de dé de vie', 'choix', [[6, 'd6'], [8, 'd8'], [10, 'd10'], [12, 'd12']]]].map(c => champ(c, M.P)).join('')}</div>${M.listeHistoriques()}${M.listeEspeces()}`, { suite: (M.especeConnue(M.P.espece) ? `<button type="button" class="bb-lien" data-espece="1">Recevoir les traits de ${M.edition === '5.5e' ? 'l’espèce' : 'la race'}</button>` : '') + (M.historiqueConnu(M.P.historique) ? '<button type="button" class="bb-lien" data-equiper="1">Recevoir ce que donne l’historique</button>' : ''), valider: (f) => { const neuf = f.historique !== M.P.historique && f.historique, vieille = M.P.espece, espece = f.espece !== vieille && M.especeConnue(f.espece); if (espece) setTimeout(() => M.prendreEspece(f.espece, vieille)); else if (neuf) setTimeout(() => M.equiperHistorique(neuf)); ['niveau', 'dvMax', 'dvDe'].forEach(k => { f[k] = +f[k] || 1; }); if (f.niveau !== M.P.niveau && f.dvMax === M.P.dvMax && M.P.dvMax === M.P.niveau) f.dvMax = f.niveau; Object.assign(M.P, f); } }),
        bourse: () => V.modifier ? ouvrir('Ma bourse', `<div class="grille">${Object.entries(M.P.pieces).map(([n, q]) => champ([n, n, 'number', 'min="0"'], { [n]: q })).join('')}</div>`, { valider: (f) => { Object.keys(f).forEach(k => { M.P.pieces[k] = +f[k] || 0; }); } }) : M.ouvrirBourse(),
        'ajouter-bonus': () => {
            const f = new FormData(fen.querySelector('form')), nom = f.get('nom').trim(), cibles = M.CIBLES.map(c => c[0]).filter(c => f.get('c-' + c)), valeur = f.get('combien') || +f.get('nombre');
            const souci = !nom ? 'Donne-lui un nom.' : !valeur ? 'Dis combien il ajoute.' : !cibles.length ? 'Coche au moins une chose à changer.' : '';
            if (souci) { document.getElementById('souci').textContent = souci; return; }
            M.P.bonus.push({ nom, cibles, valeur, on: true }); rouvrirBonus();
        }
    };
    document.addEventListener('click', (e) => {
        const essai = e.target.closest('[data-essai]');
        if (essai) { const q = essai.dataset.essai;
            if (q === 'theme') document.body.classList.toggle('theme-dark'); if (q === 'vue') V.tableau = !V.tableau; if (q === 'effets') V.effets = !V.effets; if (q === 'fond') V.fond = (V.fond + 1) % M.FONDS.length;
            if (q === 'edition') M.edition = M.edition === '5e' ? '5.5e' : '5e'; M.dessiner(); return; }
        const b = e.target.closest('button'); if (!b || b.type === 'submit') return;
        const d = b.dataset, P = M.P, avant = copie();
        if (d.fen) return annulerFen();
        if (d.dv === 'lancer') return compterDe(de(+d.de || P.dvDe));
        if (d.dv === 'noter') { const c = document.getElementById('vrai-de'), n = +c.value; if (n >= 1 && n <= M.desDeVie()[0][0]) compterDe(n); else c.focus(); return; }
        if (d.dvOter) { R.jets.splice(+d.dvOter, 1); return compterRepos(); }
        if (d.pret) { P.bonus.push(Object.assign({ on: true }, M.PRETS(M.edition).find(p => p.nom === d.pret))); return rouvrirBonus(); }
        if (d.oterBonus) { P.bonus.splice(+d.oterBonus, 1); return rouvrirBonus(); }
        if (d.supprimer) { const [x] = P[d.supprimer].splice(+d.i, 1); if (d.supprimer === 'capacites') M.oublierCapacite(x); P.favoris = P.favoris.filter(f => f !== d.supprimer + '/' + x.nom); fen.close(); annoncer(`${x.nom} supprimé`, null, '', avantFen); return M.dessiner(); }
        if (d.val) return ouvrirValeur(d.val, d.nom);
        if (d.fiche === 'objets') return M.ouvrirObjet(+d.i);
        if (d.fiche === 'attaques' && +d.i < 0) return M.choisirAttaque();
        if (d.fiche === 'sorts' && +d.i < 0) return M.choisirSort();
        if (d.fiche) return ouvrirFiche(d.fiche, +d.i);
        if (d.texte) return ouvrir(d.titre, `<textarea name="t" rows="10" aria-label="${d.titre}">${esc(P[d.texte])}</textarea>`, { valider: (f) => { P[d.texte] = f.t; } });
        if (d.page) { V.onglet = d.page; V.choixEtats = false; V.etat = ''; V.arranger = false; scrollTo(0, 0); }
        else if (d.jet) { const fin = M.tirer(d.cle, d.type); if (fin === false) return M.dessiner(); lancerD20(d.jet, d.cle, d.type); if (fin) V.dernier.detail += fin; }
        else if (d.de) M.lancerFormule('1d' + d.de, '1d' + d.de);
        else if (d.degats) M.lancerDegats(+d.degats, 'sans' in d);
        else if (d.charge) { const [l, i] = d.charge.split('/'), o = P[l][+i]; o.charges = Math.max(0, Math.min(+o.chargesMax, +o.charges + +d.n)); }
        else if (d.pv) {
            // Case vide : un seul point. Sinon le nombre écrit, et c'est le bouton qui décide du sens.
            const m = document.getElementById('montant'), vide = !m.value.trim(), n = vide ? (d.pv === 'temp' ? P.temp + 1 : 1) : Math.abs(lireMontant()), max = val('pvmax').total; if (!n) { m.focus(); m.classList.remove('appel'); void m.offsetWidth; m.classList.add('appel'); return; } m.value = ''; let fini2 = '';
            // Les points de vie temporaires ne s'ajoutent pas entre eux : on garde le plus grand nombre.
            if (d.pv === 'temp') { const garde = P.temp >= n; if (!garde) P.temp = n; annoncer(garde ? `Tu gardes tes ${P.temp} PV temporaires` : `${n} PV temporaire${n > 1 ? 's' : ''}`, null, garde ? 'Ils ne s’ajoutent pas : le plus grand nombre compte.' : 'Les dégâts les enlèvent en premier.', avant); return M.dessiner(); }
            if (d.pv === '1') P.pv = Math.min(max, P.pv + n); else { const F = P.forme, t = Math.min(P.temp, n), a = P.pv; P.temp -= t; P.pv = Math.max(0, P.pv - (n - t)); fini2 = M.formeTouchee(Math.max(0, n - t - a)); if (n > t) M.tomber(F && F.mode === 'pv' && fini2 ? F.avant : a); }
            if (d.pv === '1') M.relever();
            annoncer(d.pv === '1' ? `Soin de ${n}` : n > 1 ? `${n} dégâts reçus` : '1 dégât reçu', null, P.pv <= 0 && d.pv === '-1' ? 'Tu tombes à terre, inconscient.' : fini2 ? fini2 : P.conc && d.pv === '-1' ? `Concentration : sauvegarde DD ${Math.max(10, Math.floor(n / 2))}` : '', avant);
            if (P.conc && d.pv === '-1') V.dernier.jet = ['Concentration (DD ' + Math.max(10, Math.floor(n / 2)) + ')', 'save:con', 'save:con'];
        }
        else if (d.rond) { const i = +d.i, j = +d.j; if (d.rond === 'dv') P.dv += j < P.dvMax - P.dv ? 1 : -1; else if (d.rond === 'cap') { const c = P.capacites[i]; c.actuel += j < c.actuel ? -1 : 1; } else { const [max, pris] = P.emp[i]; P.emp[i][1] = pris + (j < max - pris ? 1 : -1); } }
        else if (d.compte) { const c = P.capacites[+d.compte]; c.actuel = Math.max(0, Math.min(c.max, c.actuel + +d.n)); }
        else if (d.objet) { const o = P.objets[+d.objet]; o.qte = Math.max(0, +o.qte + +d.n); }
        else if (d.fav) P.favoris = P.favoris.includes(d.fav) ? P.favoris.filter(x => x !== d.fav) : P.favoris.concat(d.fav);
        else if (d.voir) { V.etat = V.etat === d.voir ? '' : d.voir; V.choixEtats = false; }
        else if (d.etat) { M.basculer(d.etat); V.choixEtats = false; V.etat = ''; }
        else if (d.toutes) V.toutes[V.toutes.has(d.toutes) ? 'delete' : 'add'](d.toutes);
        else if (d.repos === 'court') return ouvrirRepos();
        else if (d.repos) {
            if (P.pv < 1) { annoncer('Repos long impossible', null, 'Il faut au moins 1 point de vie pour se reposer.'); return M.dessiner(); }
            M.finForme(); const rendu = M.recuperer('long');
            P.epuise = Math.max(0, P.epuise - 1); M.relever(); P.pv = val('pvmax').total; P.temp = 0; P.dv = M.edition === '5e' ? Math.max(0, P.dv - Math.max(1, Math.floor(P.dvMax / 2))) : 0;
            annoncer(`Repos ${d.repos} terminé`, null, rendu, avant); V.dernier.gestes = [P.prepa.oui && ['data-fait="preparer"', 'Préparer mes sorts'], M.actionBottes() && ['data-bottes="1"', 'Changer mes bottes']];
        }
        else if (d.lancer) {
            if (P.forme) { annoncer('Pas de sort sous cette forme', null, 'Reprends d’abord ta forme.'); return M.dessiner(); }
            return M.lancerSort(d.lancer);
        }
        else if (d.mode) V.mode = d.mode;
        else if (d.fait === 'preparer') return M.ouvrirPrepa();
        else if (d.formule) M.lancerFormule(d.nom, d.formule, 'attaque' in d);
        else if (d.compagnon) { const c = P.compagnons[+d.compagnon]; c.pv = Math.max(0, Math.min(c.max, c.pv + +d.n)); }
        else if (d.compagnonToucher) { const c = P.compagnons[+d.compagnonToucher], x = de(20); annoncer(c.nom + ', toucher', x + +c.toucher, `${x} ${signe(+c.toucher)}`); Object.assign(V.dernier, { naturel: x, attaque: true, faces: 20, des: [x], parts: [['Bonus', +c.toucher]] }); }
        else if (FAIT[d.fait]) { FAIT[d.fait](); if (['menu', 'chercher', 'regles', 'bonus', 'identite', 'bourse', 'ajouter-bonus'].includes(d.fait)) return; }
        else return;
        M.dessiner();
    });
    document.addEventListener('toggle', (e) => { const c = e.target.dataset && e.target.dataset.cle; if (c) V.ouverts[e.target.open ? 'add' : 'delete'](c); }, true);
    document.addEventListener('input', (e) => {
        if (e.target.id === 'nom-page') { M.P.page.nom = e.target.value; const o = document.querySelector('[data-page="perso"] span'); if (o) o.textContent = e.target.value || 'Ma page'; }
        if (!e.target.classList.contains('recherche')) return;
        V.cherche = e.target.value; M.dessiner(); const c = document.querySelector('.recherche'); c.focus(); c.setSelectionRange(99, 99);
    });
    // Entrée dans la case des points de vie : « 5 » ou « +5 » soigne, « -5 » blesse.
    const lireMontant = () => parseInt(document.getElementById('montant').value.replace(/[−–—]/g, '-').replace(/\s/g, ''), 10) || 0;
    document.addEventListener('keydown', (e) => {
        if (e.target.id !== 'montant') { if (e.key === '/' && !V.mj && V.ecran === 'fiche' && !e.target.closest('input, textarea, select, [contenteditable], dialog')) { e.preventDefault(); FAIT.chercher(); } return; }
        if (e.key === 'Escape') e.target.value = '';
        if (e.key !== 'Enter') return;
        e.preventDefault(); if (!e.target.value.trim()) return; document.querySelector(`[data-pv="${lireMontant() < 0 ? '-1' : '1'}"]`).click(); document.getElementById('montant').focus({ preventScroll: true });
    });
    document.addEventListener('submit', (e) => { if (e.target.id !== 'formule') return; e.preventDefault(); const f = new FormData(e.target).get('f'); M.lancerFormule('Jet libre', f); M.dessiner(); const c = document.querySelector('#formule input'); c.value = f; c.focus(); });
    document.addEventListener('change', (e) => {
        if (e.target.dataset.quete) { M.P.quetesListe[+e.target.dataset.quete].fait = e.target.checked; return M.dessiner(); }
        const { score, bonus, empMax } = e.target.dataset;
        if (empMax) { const x = M.P.emp[+empMax]; x[0] = Math.max(0, Math.min(20, +e.target.value || 0)); x[1] = Math.min(x[1], x[0]); M.dessiner(); }
        if (score) { M.P.scores[score] = Math.max(1, Math.min(30, +e.target.value || 10)); M.dessiner(); }
        if (bonus) { M.P.bonus[+bonus].on = e.target.checked; M.dessiner(); }
    });
    // « Scores » n'est un onglet que sur petit écran.
    matchMedia('(min-width: 961px)').addEventListener('change', () => M.dessiner());
    M.demarrer();
})();
