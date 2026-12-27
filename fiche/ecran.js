// L'écran de la fiche : ce qui s'affiche. Les gestes sont dans gestes.js.
(function () {
    const { dessin, signe, val, metres } = M;
    const esc = M.esc = window.Outils.esc;
    const L = innerWidth > 960;
    const V = M.V = { ecran: 'fiche', toutes: new Set(), onglet: L ? 'combat' : 'perso', tableau: false, effets: true, fond: 0, modifier: false, choixEtats: false, etat: '', arranger: false, plateau: false, mode: 'normal', jets: [], dernier: null, avant: null, cherche: '', ouverts: new Set() };
    M.FONDS = ['cuir', 'carte', 'velin', 'bois', 'pierre', 'foret', 'nuit', 'braise', 'encre', ''];
    /** Le fond de page. En clair, les fonds sombres passent sous un voile de parchemin ; le cuir devient du vélin. */
    M.poserFond = () => {
        const clair = !document.body.classList.contains('theme-dark'), f = clair && !V.fond ? 'velin' : M.FONDS[V.fond], pale = f === 'velin' || f === 'carte';
        const voile = !clair ? 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,.3) 100%)' : pale ? 'radial-gradient(ellipse at center, rgba(146,104,52,.24) 40%, rgba(94,58,22,.42) 100%)' : 'radial-gradient(ellipse at center, rgba(214,188,142,.8) 40%, rgba(178,144,96,.84) 100%)';
        document.body.style.backgroundImage = f ? `${voile}, url("../IMG/fonds/${f}.webp")` : '';
    };

    // ---------- Petits morceaux ----------
    const bouton = M.bouton = (attr, texte, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${texte}</button>`;
    const bloc = M.bloc = (titre, contenu, action = '', cls = '') => `<section class="bloc ${cls}"><h2>${titre}</h2>${action ? `<span class="action">${action}</span>` : ''}${contenu}</section>`;
    /** Un chiffre : il lance les dés, ou s'ouvre pour être corrigé quand on modifie la fiche. */
    const chiffre = (cle, nom, dedans, cls = '', type = 'test') => V.modifier
        ? `<button type="button" class="${cls} a-changer" data-val="${esc(cle)}" data-nom="${esc(nom)}" aria-label="Modifier : ${esc(nom)}">${dedans}</button>`
        : type ? `<button type="button" class="${cls}" data-jet="${esc(nom)}" data-cle="${esc(cle)}" data-type="${type}">${dedans}</button>` : `<span class="${cls}">${dedans}</span>`;
    /** Le bouclier ouvre l'armure ; quand on modifie la fiche, il change le chiffre. */
    const ecu = (dedans) => V.modifier || V.lecture ? chiffre('ca', 'Classe d’armure', dedans, 'ca', '') : `<button type="button" class="ca" data-c="armure" title="Mon armure" aria-label="Classe d’armure ${val('ca').total} : voir mon armure">${dedans}</button>`;
    const etoile = (id, nom) => { const on = M.P.favoris.includes(id); return `<button type="button" class="fav${on ? ' on' : ''}" data-fav="${esc(id)}" aria-pressed="${on}" title="${on ? 'Retirer des favoris' : 'Garder sous la main'}" aria-label="${esc(nom)} : ${on ? 'retirer des favoris' : 'mettre en favori'}">${dessin(on ? 'etoile-pleine' : 'etoile')}</button>`; };
    const crayon = (liste, i, nom) => V.modifier ? `<button type="button" class="crayon" data-fiche="${liste}" data-i="${i}" aria-label="Modifier ${esc(nom)}">${dessin('crayon')}</button>` : '';
    const ronds = (type, i, max, libres, quoi) => `<span class="ronds">${Array.from({ length: max }, (_, j) => `<button type="button" class="rond${j < libres ? '' : ' pris'}" data-rond="${type}" data-i="${i}" data-j="${j}" aria-label="${esc(quoi)}, ${j < libres ? 'disponible' : 'dépensé'}"></button>`).join('')}</span>`;
    const compte = (attr, valeur, moins, plus) => `<span class="compte"><button type="button" ${attr} data-n="-1" aria-label="${moins}">−</button><span>${valeur}</span><button type="button" ${attr} data-n="1" aria-label="${plus}">+</button></span>`;
    const ajouter = (liste, mot = 'Ajouter') => bouton(`data-fiche="${liste}" data-i="-1"`, mot);
    const mesures = (cls = '') => `<div class="mesures ${cls}">${chiffre('init', 'Initiative', `<b>${signe(val('init').total)}</b><small>Initiative</small>`, 'lance')}${chiffre('vitesse', 'Vitesse', `<b>${metres(val('vitesse').total)}</b><small>Vitesse</small>`, '', '')}${chiffre('passive', 'Perception passive', `<b>${val('passive').total}</b><small>Percep. passive</small>`, '', '')}</div>`;

    // ---------- En haut, toujours visible ----------
    function bandeau() {
        const P = M.P, max = val('pvmax').total, pct = (n) => Math.max(0, Math.min(100, n / (max + P.temp) * 100)), mal = P.etats[0] && V.effets ? M.etat(P.etats[0]) : null;
        // Le niveau est un sceau de cire, à la suite de la classe : le toucher fait monter de niveau. Quand on ne peut pas monter, il s'écrit en toutes lettres.
        const monte = P.niveau < 20 && !P.forme && !V.modifier && !V.lecture, nomClasse = monte && !/\d/.test(P.classe) ? P.classe : M.direClasse(P), classe = [nomClasse, P.sousClasse].filter(Boolean).join(', ');
        const sceau = monte ? `<button type="button" class="monter" data-c="niveau" title="Monter au niveau ${P.niveau + 1}" aria-label="Niveau ${P.niveau}. Monter au niveau ${P.niveau + 1}"><span class="cire" aria-hidden="true"><i></i><b>${P.niveau}</b><b>${P.niveau + 1}</b></span></button>` : '';
        const identite = `<h1>${esc(P.nom)}</h1><div class="ma-classe"><p>${P.forme ? `${M.nomForme()} : ${esc(P.forme.bete.nom.toLowerCase())}` : esc(classe)}</p>${sceau}</div><p class="pale">${esc([P.espece, P.historique.toLowerCase()].filter(Boolean).join(', '))}</p>`;
        return `<header class="bandeau"><div class="coin"><button type="button" class="menu" data-fait="menu" aria-label="Menu">${dessin('menu')}</button><button type="button" class="menu maison" data-h="accueil" aria-label="Accueil" title="Accueil">${dessin('maison')}</button><button type="button" class="menu loupe" data-fait="chercher" aria-label="Chercher dans la fiche" title="Chercher">${dessin('loupe')}</button><button type="button" class="menu regles" data-fait="regles" aria-label="Règles du jeu" title="Règles du jeu">${dessin('livre')}</button></div>
            <div class="medaillon${P.conc && V.effets ? ' concentre' : ''}${P.etats.includes('Invisible') ? ' efface' : ''}"><button type="button" class="portrait" data-page="heros" aria-label="Voir le personnage" title="Voir le personnage"${mal ? ` style="--c:${esc(mal.couleur)}"` : ''}${P.forme ? ' data-bete="1"' : ''}>${P.forme ? dessin('etat-Patte') : M.portrait ? `<img src="${M.portrait}" alt="">` : esc(P.nom[0] || '?')}</button>${P.conc && V.effets ? `<svg class="runes" viewBox="0 0 1000 1000" aria-hidden="true"><path d="${M.ENCRE.runes}"/></svg>` : ''}
                <button type="button" class="inspi${P.insp ? ' on' : ''}" data-fait="insp" aria-pressed="${P.insp}" title="${P.insp ? 'Inspiration : prête. Touche pour la dépenser.' : 'Inspiration : pas en ce moment. Touche quand le MJ t’en donne une.'}" aria-label="Inspiration, ${P.insp ? 'prête' : 'pas en ce moment'}">${P.insp ? '' : dessin('etoile')}</button></div>
            ${V.modifier ? `<button type="button" class="qui a-changer" data-fait="identite" aria-label="Modifier l’identité">${identite}</button>` : `<div class="qui">${identite}</div>`}
            ${ecu(`<svg viewBox="0 0 41 47"><path class="dedans-ecu" d="M20.5 2C15 5 8 6 2.6 5C1.6 24 6 38 20.5 45C35 38 39.4 24 38.4 5C33 6 26 5 20.5 2Z"/><path transform="scale(.1)" d="${M.ENCRE.ecu}"/></svg><span><small>CA</small><b>${val('ca').total}</b></span>`)}
            <div class="vie${P.pv <= 0 && max > 0 ? ' mourant' : ''}"><div class="pv-ligne"><span><strong>${P.pv}</strong> / ${chiffre('pvmax', 'Points de vie maximum', max, 'max', '')} points de vie</span>${P.temp ? bouton('data-fait="oter-temp" title="Les retirer"', `+${P.temp} temporaires`, 'marque') : ''}${V.lecture ? '' : bouton('data-fait="regles"', 'Règles', 'bb-lien regles-tel')}</div>
                <div class="barre${P.pv <= max / 4 ? ' bas' : ''}"><i style="width:${pct(P.pv)}%"></i><u style="left:${pct(P.pv)}%;width:${pct(P.temp)}%"></u></div>
                <div class="pv-geste"><button type="button" class="moins" data-pv="-1">Dégâts</button><input id="montant" inputmode="numeric" aria-label="Combien : 5 soigne, -5 blesse" title="Entrée : 5 soigne, -5 blesse" placeholder="0" autocomplete="off" enterkeyhint="done"><button type="button" class="plus" data-pv="1">Soin</button><button type="button" class="temp" data-pv="temp" title="Points de vie temporaires">PV temp.</button></div></div>
            ${mesures()}
            ${bouton('data-fait="modifier"', `${dessin('crayon')}<span>${V.modifier ? 'J’ai fini' : 'Modifier'}</span>`, 'outil' + (V.modifier ? ' on' : ''))}</header>
            ${V.modifier ? `<div class="mode"><p>Tu modifies la fiche. Touche un chiffre en pointillés pour voir d’où il vient et le changer.</p>${bouton('data-fait="bonus"', 'Mes bonus', 'bb-btn')}${bouton('data-fait="niveau"', 'Monter de niveau', 'bb-btn')}${bouton('data-fait="modifier"', 'J’ai fini', 'bb-btn bb-btn-plein')}</div>` : ''}`;
    }
    function moment() {
        const P = M.P, jeton = (nom, icone, attr, cls, c) => `<button type="button" class="jeton ${cls}" ${attr}${c ? ` style="--c:${esc(c)}"` : ''}><i>${icone[0] === '<' ? icone : dessin(icone)}</i><span>${nom}</span></button>`, e = V.etat && M.etat(V.etat);
        const vignette = (nom, img, on, attr, aide, c) => `<button type="button" class="vignette${on ? ' on' : ''}" ${attr} aria-pressed="${on}" title="${esc(aide)}" style="--c:${esc(c)}">${img}<span>${esc(nom)}</span></button>`;
        const s = P.conc && P.sorts.find(x => x.nom === P.conc);
        return `<div class="frises" aria-hidden="true">${V.effets ? P.etats.slice(0, 3).map(M.effet).join('') : ''}</div><div class="moment">
            ${P.conc ? jeton(P.conc === 'Concentration' ? 'Concentration' : `<small>Concentration</small>${esc(P.conc)}`, 'concentration', `data-voir="conc" aria-expanded="${V.etat === 'conc'}"`, 'conc') : ''}
            ${P.forme ? jeton(`<small>${M.nomForme()}</small>${esc(P.forme.bete.nom)}`, 'etat-Patte', `data-voir="forme" aria-expanded="${V.etat === 'forme'}"`, 'mal', '#6f9a3e') : ''}
            ${P.epuise ? jeton(`<small>Épuisement</small>Niveau ${P.epuise}`, 'etat-Sablier', `data-voir="epuise" aria-expanded="${V.etat === 'epuise'}"`, 'mal', '#8a6d4c') : ''}
            ${P.etats.map(n => jeton(P.tours[n] ? `<small>${P.tours[n]} tour${P.tours[n] > 1 ? 's' : ''}</small>${esc(n)}` : esc(n), M.image(M.etat(n)), `data-voir="${esc(n)}" aria-expanded="${V.etat === n}"`, 'mal', M.etat(n).couleur)).join('')}
            ${Object.keys(P.tours).length ? bouton('data-tour="1" title="Enlève un tour à tout ce qui a une durée"', 'Tour suivant', 'bb-btn tour') : ''}
            ${jeton('Un état', 'plus', `data-fait="etats" aria-expanded="${V.choixEtats}"`, 'vide')}
            ${V.choixEtats ? `<div class="panneau planche"><h2>Qu’est-ce qui t’arrive ?</h2>${M.ETATS.concat(P.mesEtats).map(x => vignette(x.nom, M.image(x), P.etats.includes(x.nom), `data-etat="${esc(x.nom)}"`, x.regle, x.couleur)).join('')}${vignette('Concentration', dessin('concentration'), !!P.conc, 'data-fait="se-concentrer"', 'Tu tiens un sort, ou autre chose, sans sort précis.', '#5b98c0')}${vignette('Épuisement', dessin('etat-Sablier'), !!P.epuise, 'data-epuise="1"', 'Six niveaux, du simple coup de fatigue à la mort.', '#8a6d4c')}${vignette('Forme sauvage', dessin('etat-Patte'), P.forme?.genre === 'sauvage', 'data-mue="sauvage"', 'Le druide prend la forme d’une bête.', '#6f9a3e')}${vignette('Métamorphose', dessin('etat-Griffes'), P.forme?.genre === 'meta', 'data-mue="meta"', 'Un sort t’a changé en bête.', '#8263b5')}${vignette('Créer le mien', dessin('plus'), false, 'data-creer="-1"', 'Ton nom, ton image, ton effet', 'transparent')}</div>` : ''}
            ${e ? `<div class="panneau"><p>${esc(e.regle) || '<span class="pale">Pas de règle notée.</span>'}</p>${e.desav.length ? '<p class="pale">La fiche applique le désavantage toute seule quand tu lances les dés.</p>' : ''}${bouton(`data-etat="${esc(e.nom)}"`, 'C’est fini', 'bb-btn')}${P.mesEtats.includes(e) ? bouton(`data-creer="${P.mesEtats.indexOf(e)}"`, 'Le modifier') : ''}</div>` : ''}
            ${V.etat === 'epuise' ? `<div class="panneau"><p>${M.direEpuise()}</p>${compte('data-epuise-n="1"', 'Niveau ' + P.epuise, 'Un niveau de moins', 'Un niveau de plus')}</div>` : ''}
            ${V.etat === 'forme' && P.forme ? `<div class="panneau">${M.direForme()}</div>` : ''}
            ${V.etat === 'conc' && P.conc ? `<div class="panneau"><p>${s ? `Durée : ${esc(s.duree)}. ` : ''}Si tu prends des dégâts, tu fais une sauvegarde de Constitution pour ne pas perdre le sort.</p>${bouton('data-fait="conc"', P.conc === 'Concentration' ? 'Arrêter' : 'Arrêter le sort', 'bb-btn')}</div>` : ''}</div>`;
    }

    // À zéro point de vie : les jets contre la mort, à la place des réserves, tout en haut.
    function mort() {
        const P = M.P; if (P.pv > 0) return ''; if (val('pvmax').total <= 0) return `<section class="bloc mort"><h2>Tes points de vie</h2><p>Ta fiche ne les connaît pas encore.</p><div class="mort-ligne">${bouton('data-val="pvmax" data-nom="Points de vie maximum"', 'Les noter', 'bb-btn bb-btn-plein')}</div></section>`;
        const [ok, ko] = P.mort, trois = (n, k, mot) => `<span class="ronds">${[0, 1, 2].map(j => `<button type="button" class="rond ${k}${j < n ? '' : ' pris'}" data-mort="${k}" data-j="${j}" aria-label="${mot} ${j + 1}, ${j < n ? 'noté' : 'vide'}"></button>`).join('')}</span>`;
        return `<section class="bloc mort"><h2>${ko >= 3 ? 'C’est la fin' : ok >= 3 ? 'Ton état est stable' : 'Entre la vie et la mort'}</h2><p>${ko >= 3 ? 'Trois échecs. Ton personnage est mort, à moins qu’un sort ne le ramène.' : ok >= 3 ? 'Tu ne meurs plus, mais tu restes inconscient. Un soin te réveille.' : 'Au début de ton tour, lance un d20 : 10 ou plus, c’est un succès.'}</p>
            <div class="mort-ligne"><div><span>Succès</span>${trois(ok, 'ok', 'Succès')}</div><div><span>Échecs</span>${trois(ko, 'ko', 'Échec')}</div>${ok < 3 && ko < 3 ? bouton('data-mort="lancer"', 'Lancer le d20', 'bb-btn bb-btn-plein') : ''}</div></section>`;
    }

    // ---------- Caractéristiques ----------
    function scores() {
        const P = M.P, carac = ([k, nom, comps]) => {
            const jet = (n, cle, m, cls = '') => chiffre(cle, n, `<i class="${m ? 'oui' : ''}${m === 2 ? ' double' : ''}"></i><span>${signe(val(cle).total)}</span>${n.replace(/ \(.*/, '')}`, 'jet ' + cls, cls ? 'save:' + k : 'test');
            return `<section class="bloc carac"><h2>${nom}</h2><div class="tete">${chiffre('mod:' + k, nom, signe(val('mod:' + k).total), 'mod')}${dessin(k)}${V.modifier && !P.forme ? `<input class="score" type="number" min="1" max="30" data-score="${k}" value="${P.scores[k]}" aria-label="Score de ${nom}">` : `<span class="score">${M.score(k)}</span>`}</div>
                ${jet(`Sauvegarde (${nom})`, 'save:' + k, P.sauves[k], 'sauve')}${comps.map(c => jet(c, 'comp:' + c, P.comps[c])).join('')}</section>`;
        };
        return `<div class="page-scores">${mesures('petit')}<div class="scores"><div>${M.CARACS.slice(0, 3).map(carac).join('')}
            <section class="bloc carac"><h2>Maîtrise</h2><div class="maitrise"><span>Bonus</span>${chiffre('pb', 'Bonus de maîtrise', signe(val('pb').total), 'gros', '')}</div></section></div><div>${M.CARACS.slice(3).map(carac).join('')}</div></div>
            <div class="outil-petit">${bouton('data-fait="modifier"', V.modifier ? 'J’ai fini' : 'Modifier la fiche', 'bb-btn')}</div></div>`;
    }

    M.blocScores = scores;

    // ---------- Les lignes ----------
    const attaque = (a, i, fav) => `<div class="ligne attaque"${fav ? '' : ` data-glisse="ligne/attaques/${esc(a.nom)}" data-prise=".nom"`}><span class="nom">${esc(a.nom)}</span>${a.genre === 'save' ? `<span class="de sans-jet"><small>Sauvegarde</small> DD ${esc(a.dd) || '?'}</span>` : chiffre('toucher:' + i, a.nom + ', toucher', `<small>Toucher</small> ${signe(val('toucher:' + i).total)}`, 'de', 'attaque')}${!M.aDegats(a) ? '' : V.modifier ? chiffre('degats:' + i, a.nom + ', dégâts', `<small>Dégâts</small> ${esc(M.direDegats(a, i))}`, 'de') : `<button type="button" class="de" data-degats="${i}"><small>Dégâts</small> ${esc(M.direDegats(a, i))}</button>`}<span class="note pale">${esc(M.noteAttaque(a))}${M.puceBotte(a, i)}${a.mun || a.ammo !== '' ? `<span class="mun${M.munitions(a) ? '' : ' vide'}">${esc(a.mun) || 'Munitions'} : ${M.munitions(a)}</span>` : ''}</span>${+a.chargesMax ? `<span class="note pale">Charges ${compte(`data-charge="attaques/${i}"`, `${a.charges} / ${a.chargesMax}`, 'Dépenser une charge', 'Rendre une charge')}</span>` : ''}<span class="gestes">${crayon('attaques', i, a.nom)}${fav ? '' : etoile('attaques/' + a.nom, a.nom)}</span></div>`;
    const jauge = (c, i) => +c.max > 6 ? compte(`data-compte="${i}"`, `${c.actuel} / ${c.max}`, 'Dépenser un point', 'Rendre un point') : ronds('cap', i, +c.max, c.actuel, c.nom);
    const reserve = (c, i) => `<div class="ligne ressource"><span><span class="nom">${esc(c.nom)}</span><br><span class="pale">${c.repos ? 'revient au repos ' + c.repos : 'ne revient pas toute seule'}</span></span>${jauge(c, i)}</div>`;
    const emplacements = () => M.P.emp.map(([max, pris], i) => V.modifier ? `<label class="ligne ressource"><span class="nom">Sorts de niveau ${i + 1}</span><input class="score" type="number" min="0" max="20" data-emp-max="${i}" value="${max}" aria-label="Emplacements de niveau ${i + 1}"></label>` : !max ? '' : `<div class="ligne ressource"><span class="nom">Sorts de niveau ${i + 1}</span>${ronds('emp', i, max, max - pris, 'Emplacement de niveau ' + (i + 1))}</div>`).join('');
    const depli = (liste, x, i, tete, fin, dedans, cote = '') => { const cle = liste + '/' + x.nom; return `<div class="rang${cote ? ' a-points' : ''}" data-glisse="ligne/${esc(cle)}" data-prise="summary"><details data-cle="${esc(cle)}"${V.ouverts.has(cle) && !(V.enCartes && liste === 'sorts') ? ' open' : ''}><summary>${tete}<span class="fin pale">${fin}</span></summary><div class="dedans">${dedans}</div></details>${cote ? `<span class="points">${cote}</span>` : ''}<span class="gestes">${crayon(liste, i, x.nom)}${etoile(cle, x.nom)}</span></div>`; };
    const DEDANS = {
        sorts: (s) => `<p class="pale">${esc(s.temps)}, ${esc(s.portee.toLowerCase())}. Durée : ${esc(s.duree)}. Composantes : ${[s.v && 'verbal', s.s && 'somatique', s.m && 'matériel (' + esc(s.materiel) + ')'].filter(Boolean).join(', ') || 'aucune'}.</p><div class="actes-sort">${M.pret(s) ? bouton(`data-lancer="${esc(s.nom)}"`, 'Lancer ce sort', 'bb-btn') : `<p class="pale">Pas préparé aujourd’hui.</p>${bouton(`data-prete="${esc(s.nom)}"`, 'Le préparer', 'bb-btn')}`}${M.jetsSort(s)}</div><p class="recit">${M.relier(M.descSort(s), s.nom)}</p>${M.paliersSort(s)}`,
        capacites: (c, i, fav) => `<p class="recit">${M.relier(c.desc, c.nom) || '<span class="pale">Rien d’écrit.</span>'}</p>${fav && +c.max ? jauge(c, i) : ''}${M.jetsCapacite?.(c) || ''}${M.choixDon?.(c, i) || ''}`,
        objets: (o, i, fav) => `${o.image || o.photo ? `<div class="image son-image" style="--c:${esc(o.couleur || '#c9762f')}">${M.gravure(o)}</div>` : ''}${o.desc ? `<p class="recit">${M.relier(o.desc, o.nom)}</p>` : ''}${M.magieObjet(o)}${+o.chargesMax ? `<p class="pale">Charges ${compte(`data-charge="objets/${i}"`, `${o.charges} / ${o.chargesMax}`, 'Dépenser une charge', 'Rendre une charge')}</p>` : ''}${compte(`data-objet="${i}"`, o.qte, 'En retirer un', 'En ajouter un')}${fav ? '' : `<div class="pied-objet">${M.rangerDans(o, i)}${M.P.groupe && +o.qte ? bouton(`data-deposer="${i}"`, 'Mettre au butin…', 'discret') : ''}</div>`}`
    };
    // Ce qu'on lit sans ouvrir : le nom et ses marques, puis un mot à droite.
    const TETES = {
        sorts: (s) => `${M.carteSort(s)}<span class="nom${M.pret(s) ? '' : ' dort'}">${esc(s.nom)}</span>${marques(s)}${M.P.prepa.oui && +s.niveau && s.toujours ? '<span class="marque">toujours prêt</span>' : ''}`,
        capacites: (c) => `<span class="nom">${esc(c.nom)}</span>`,
        objets: (o) => `<span class="nom">${esc(o.nom)}</span>${o.harmo || /Harmonisée/.test(o.desc) ? '<span class="marque">harmonisée</span>' : ''}`
    };
    const FINS = { sorts: (s) => esc([s.temps, s.portee.toLowerCase()].filter(Boolean).join(', ')), capacites: (c) => +c.max && c.repos ? `repos ${c.repos}` : esc(M.motCapacite?.(c) || ''), objets: (o) => +o.qte !== 1 ? '× ' + o.qte : '' };
    M.dedans = (liste, x, i) => (liste === 'sorts' ? marques(x) : '') + DEDANS[liste](x, i, true);
    const marques = (s) => (s.conc ? '<span class="marque">concentration</span>' : '') + (s.rituel ? '<span class="marque">rituel</span>' : '');
    const capacites = (type) => M.P.capacites.map((c, i) => c.type === type ? depli('capacites', c, i, TETES.capacites(c), FINS.capacites(c), DEDANS.capacites(c, i), +c.max ? jauge(c, i) : '') : '').join('') || '<p class="pale">Rien ici pour l’instant.</p>';

    /** Les favoris : les attaques avec leurs dés, le reste comme dans le grimoire, en cartes ou en lignes à déplier. */
    const favoris = () => (M.P.forme ? `<article class="favori"><h3>${esc(M.P.forme.bete.nom)}</h3>${M.attaquesBete()}</article>` : '') + M.P.favoris.map(id => { const k = id.indexOf('/'), liste = id.slice(0, k), i = M.P[liste].findIndex(x => x.nom === id.slice(k + 1)), x = M.P[liste][i]; if (!x || (M.P.forme && liste === 'attaques')) return '';
        const debut = (cls, prise) => `<article class="favori${cls}" data-glisse="fav/${esc(id)}" data-prise="${prise}, .poignee" data-dit="${esc(x.nom)}"><span class="poignee" title="Glisser pour déplacer">${dessin('poignee')}</span>`;
        if (liste === 'attaques') return debut('', '.nom, .gravure-sort') + etoile(id, x.nom) + M.carteSort(x, 'Épée') + attaque(x, i, true) + '</article>';
        const image = !V.enCartes || liste === 'sorts' ? '' : liste === 'objets' ? `<span class="gravure-sort">${M.gravure(x)}</span>` : M.carteSort(x), points = liste === 'capacites' && +x.max;
        return `${debut(' rang' + (points ? ' a-points' : ''), 'summary')}<details data-cle="fav/${esc(id)}"${!V.enCartes && V.ouverts.has('fav/' + id) ? ' open' : ''}><summary>${image}${TETES[liste](x)}<span class="fin pale">${FINS[liste](x)}</span></summary><div class="dedans">${DEDANS[liste](x, i, liste === 'objets')}</div></details>${points ? `<span class="points">${jauge(x, i)}</span>` : ''}<span class="gestes">${etoile(id, x.nom)}</span></article>`; }).join('') || '<p>Glisse ici une attaque, un sort, une capacité ou un objet, ou touche « Choisir » : il restera à portée de main.</p>';
    const plume = (liste, i, nom) => `<button type="button" class="crayon" data-fiche="${liste}" data-i="${i}" aria-label="Modifier ${esc(nom)}">${dessin('crayon')}</button>`;
    const texte = (cle, titre) => bloc(titre, `<p class="recit">${esc(M.P[cle]) || '<span class="pale">Rien d’écrit.</span>'}</p>`, bouton(`data-texte="${cle}" data-titre="${titre}"`, 'Écrire'));

    /** Une longue liste : les trois premières lignes, puis un bouton pour tout voir. */
    const court = (cle, lignes, mot) => lignes.length <= 3 ? lignes.join('') : lignes.slice(0, V.toutes.has(cle) ? undefined : 3).join('') + bouton(`data-toutes="${cle}"`, V.toutes.has(cle) ? 'En voir moins' : `Voir ${mot} (${lignes.length})`, 'bb-lien voir-tout');
    // Chaque bloc de la fiche a un nom : les onglets, « Ma page » et le grand tableau piochent dedans.
    const BLOCS = M.BLOCS = {
        favoris: ['Sous la main', () => bloc('Sous la main', M.triFavoris(favoris()), bouton('data-p="favoris"', 'Choisir'), 'favoris')],
        attaques: ['Attaques', () => M.P.forme ? bloc('Attaques : ' + esc(M.P.forme.bete.nom.toLowerCase()), M.attaquesBete()) : bloc('Attaques', M.P.attaques.map((a, i) => attaque(a, i)).join('') + M.ramasser(), M.actionBottes() + ajouter('attaques'))],
        reserves: ['Mes réserves', () => bloc('Mes réserves', M.P.capacites.map((c, i) => +c.max ? reserve(c, i) : '').join('') + emplacements(), V.modifier ? ajouter('capacites') : '')],
        repos: ['Se reposer', () => bloc('Se reposer', `<div class="repos">${bouton('data-repos="court"', 'Repos court', 'bb-btn')}${bouton('data-repos="long"', 'Repos long', 'bb-btn')}</div><div class="ligne ressource"><span><span class="nom">Dés de vie</span><br><span class="pale">${M.direDesDeVie()}, au repos court</span></span>${ronds('dv', 0, M.P.dvMax, M.P.dvMax - M.P.dv, 'Dé de vie')}</div><p class="pale">Repos court : tu lances les dés de vie que tu veux pour te soigner. Repos long : tu récupères tes points de vie, tes réserves et ${M.edition === '5e' ? 'la moitié de tes dés de vie' : 'tous tes dés de vie'}.</p>`)],
        lancer: ['Lancer des sorts', () => bloc('Lancer des sorts', `<div class="chiffres"><span>Avec<b>${V.modifier ? `<button type="button" class="bb-lien" data-c="magie">${M.P.magie ? M.nomCarac(M.P.magie) : 'Choisir'}</button>` : M.P.magie ? M.nomCarac(M.P.magie) : 'Aucune'}</b></span>${chiffre('sortatt', 'Attaque de sort', `Attaque<b>${signe(val('sortatt').total)}</b>`, 'lance', 'attaque')}${chiffre('sortdd', 'DD de sauvegarde', `DD de sauvegarde<b>${val('sortdd').total}</b>`, '', '')}</div>${emplacements()}`)],
        grimoire: ['Mon grimoire', () => bloc('Mon grimoire', M.tetePrepa() + (M.P.sorts.length ? M.vueSorts() : '') + [...new Set(M.P.sorts.filter(M.sortVu).map(s => +s.niveau))].sort((a, b) => a - b).map(v => `<h3>${v ? 'Niveau ' + v : 'Sorts mineurs'}</h3><div class="sorts${V.enCartes ? ' en-cartes' : ''}">` + M.P.sorts.map((s, i) => +s.niveau === v && M.sortVu(s) ? depli('sorts', s, i, TETES.sorts(s), FINS.sorts(s), DEDANS.sorts(s)) : '').join('') + '</div>').join(''), ajouter('sorts', 'Ajouter un sort'))],
        classe: ['Capacités de classe', () => bloc('Capacités de classe', capacites('classe'), ajouter('capacites'))],
        traits: ['Traits', () => bloc(M.edition === '5.5e' ? 'Traits d’espèce' : 'Traits de race', capacites('espece'))],
        dons: ['Dons', () => bloc('Dons', capacites('don'), M.coteMJ ? '' : bouton('data-don="ajouter"', 'Ajouter'))],
        bonus: ['Mes bonus', () => bloc('Mes bonus', M.P.bonus.map((b, i) => `<label class="ligne ressource"><span><span class="nom">${esc(b.nom)}</span><br><span class="pale">${M.direBonus(b)}</span></span><input type="checkbox" data-bonus="${i}"${b.on ? ' checked' : ''} aria-label="${esc(b.nom)}"></label>`).join('') || '<p class="pale">Un pouvoir qui change plusieurs chiffres d’un coup se note ici.</p>', bouton('data-fait="bonus"', 'Régler'))],
        bourse: ['Ma bourse', () => bloc('Ma bourse', `<div class="pieces">${Object.entries(M.P.pieces).map(([n, q]) => `<div class="metal-de${q ? '' : ' zero'}">${M.piece(n)}<span class="combien"><b>${q}</b><small>${n.toLowerCase()}</small></span></div>`).join('')}</div>${M.mouvements()}`, bouton('data-fait="bourse"', V.modifier ? 'Corriger' : 'Payer ou recevoir'))],
        affaires: ['Mes affaires', () => { const q = V.cherche.toLowerCase(); return bloc('Mes affaires', `<div class="choix ajouts">${bouton('data-s="creer"', 'Créer un objet', 'bb-btn')}${bouton('data-s="piocher"', 'Prendre dans le jeu', 'bb-btn')}<input class="recherche" value="${esc(V.cherche)}" placeholder="Chercher dans tout le sac" aria-label="Chercher dans le sac"></div>${M.ongletsSac()}` + (M.P.objets.map((o, i) => (q ? o.nom.toLowerCase().includes(q) : M.auRayon(o)) ? depli('objets', o, i, TETES.objets(o), FINS.objets(o), DEDANS.objets(o, i)) : '').join('') || (q ? '<p>Rien de ce nom dans le sac.</p>' : '<p>Cet onglet est vide. Glisse un objet sur son nom pour le ranger ici.</p>'))); }],
        notes: ['Notes', () => texte('notes', 'Notes')], maitrises: ['Maîtrises et langues', () => texte('maitrises', 'Maîtrises et langues')],
        apparence: ['Apparence', () => texte('apparence', 'Apparence')], histoire: ['Histoire', () => texte('histoire', 'Histoire')],
        resistances: ['Résistances', () => texte('resistances', 'Résistances et immunités')],
        livre: ['Mon livre', () => M.blocLivre()],
        quetes: ['Quêtes', () => bloc('Quêtes', court('quetes', M.P.quetesListe.map((q, i) => i).sort((x, y) => M.P.quetesListe[x].fait - M.P.quetesListe[y].fait).map(i => { const q = M.P.quetesListe[i]; return `<div class="rang quete${q.fait ? ' faite' : ''}"><input type="checkbox" data-quete="${i}"${q.fait ? ' checked' : ''} aria-label="${esc(q.nom)} : terminée"><span class="milieu"><span class="nom">${esc(q.nom)}</span>${q.desc ? `<br><span class="pale">${esc(q.desc)}</span>` : ''}</span>${plume('quetesListe', i, q.nom)}</div>`; }), 'toutes les quêtes') || '<p class="pale">Aucune quête pour l’instant.</p>', ajouter('quetesListe'))],
        gens: ['Rencontres et lieux', () => bloc('Rencontres et lieux', court('gens', M.P.gens.map((g, i) => `<div class="rang quete"><span class="milieu"><span class="nom">${esc(g.nom)}</span> <span class="marque">${esc([g.type.toLowerCase(), g.plus].filter(Boolean).join(', '))}</span>${g.desc ? `<br><span class="pale">${esc(g.desc)}</span>` : ''}</span>${plume('gens', i, g.nom)}</div>`), 'tout le monde') || '<p class="pale">Personne pour l’instant.</p>', ajouter('gens'))],
        compagnons: ['Compagnons', () => bloc('Compagnons', M.P.compagnons.map((c, i) => `<article class="compagnon"><div class="tete"><h3>${esc(c.nom)}</h3><span class="pale">${esc(c.espece)}</span>${plume('compagnons', i, c.nom)}</div>
            <div class="chiffres"><span>CA<b>${c.ca}</b></span><span>Vitesse<b>${esc(c.vitesse)}</b></span></div>
            <div class="ligne ressource"><span class="nom">Points de vie</span>${compte(`data-compagnon="${i}"`, `${c.pv} / ${c.max}`, 'Il perd un point de vie', 'Il gagne un point de vie')}</div>
            <div class="choix">${M.attaquesCompagnon(c)}</div>${c.note ? `<p class="pale">${esc(c.note)}</p>` : ''}</article>`).join('') || '<p class="pale">Familier, monture, animal : choisis une bête du jeu, ou crée le tien.</p>', bouton('data-betes="compagnon"', 'Choisir une bête') + ajouter('compagnons', 'Créer'))],
        raccourcis: ['Mes jets tout prêts', () => bloc('Mes jets tout prêts', `<div class="choix">${M.P.raccourcis.map((r, i) => V.modifier ? `<button type="button" class="de a-changer" data-fiche="raccourcis" data-i="${i}">${esc(r.nom)}</button>` : `<button type="button" class="de" data-formule="${esc(r.formule)}" data-nom="${esc(r.nom)}"><small>${esc(r.nom)}</small> ${esc(r.formule)}</button>`).join('') || '<p class="pale">Un jet que tu fais souvent ? Garde-le ici.</p>'}</div>`, ajouter('raccourcis'))]
    };
    // Un onglet : des blocs sur toute la largeur, ou une colonne à gauche et une à droite.
    const ONGLETS = M.ONGLETS = { combat: ['attaques', ['reserves', 'raccourcis'], ['repos', 'bonus'], 'compagnons'], sorts: ['lancer', 'grimoire'], capacites: ['classe', ['traits'], ['dons', 'maitrises', 'resistances']], sac: ['bourse', 'affaires'], carnet: ['livre', ['quetes', 'notes'], ['gens']] };
    const b = (k) => BLOCS[k][1]();
    function page(k) {
        if (k === 'perso') return M.maPage(mesures('petit'));
        let h = '', duo = '';
        ONGLETS[k].forEach(x => { if (Array.isArray(x)) duo += `<div>${x.map(b).join('')}</div>`; else { if (duo) { h += `<div class="duo">${duo}</div>`; duo = ''; } h += b(x); } });
        return (k === 'groupe' ? M.teteGroupe() : '') + h + (duo ? `<div class="duo">${duo}</div>` : '');
    }
    function des() {
        return `<div class="des"><div>${V.plateau ? `<section class="plateau" aria-label="Lancer des dés"><h2>Lancer des dés</h2><div>${[['normal', 'Normal'], ['avantage', 'Avantage'], ['desavantage', 'Désavantage']].map(([v, n]) => `<button type="button" class="puce${V.mode === v ? ' on' : ''}" data-mode="${v}">${n}</button>`).join('')}</div><form id="formule"><input name="f" placeholder="2d6+3" aria-label="Écrire un jet, par exemple 2d6+3" autocomplete="off"><button class="bb-btn">Lancer</button></form><div>${[4, 6, 8, 10, 12, 20, 100].map(f => `<button type="button" class="de" data-de="${f}">d${f}</button>`).join('')}</div>${V.jets.length ? `<ol>${V.jets.slice(0, 3).map(j => `<li>${esc(j.nom)} : <b>${j.total}</b></li>`).join('')}</ol>` : '<p class="pale">Tes trois derniers jets s’écriront ici.</p>'}${V.mode === 'normal' ? '' : '<p class="pale">Un d20 roule en double. On garde le ' + (V.mode === 'avantage' ? 'plus haut' : 'plus bas') + '.</p>'}${bouton('data-jets="jets"', 'Historique et statistiques')}${bouton('data-mes-des="1"', 'Choisir mes dés')}</section>` : ''}
            ${M.notifs()}</div>
            <button type="button" class="des-ouvrir" data-fait="plateau" title="Glisse-le où tu veux" aria-label="${V.plateau ? 'Fermer les dés' : 'Lancer des dés'}">${dessin('d20')}${V.mode === 'normal' ? '' : `<span class="sens">${V.mode === 'avantage' ? 'Avantage' : 'Désav.'}</span>`}</button></div>`;
    }
    M.des = des;
    // Quand les points de vie bougent : la barre glisse, des feuilles montent (soin) ou des gouttes tombent (dégâts).
    let vus = null;
    function animerPV() {
        const P = M.P, max = val('pvmax').total, a = vus, vie = document.querySelector('.vie'); vus = { pv: P.pv, temp: P.temp, max };
        if (!a || a.max !== max || (a.pv === P.pv && a.temp === P.temp) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const part = (pv, temp, n) => Math.max(0, Math.min(100, n / (max + temp) * 100)), b = vie.querySelector('.barre'), i = b.querySelector('i'), u = b.querySelector('u'), diff = P.pv - a.pv, temp = P.temp - a.temp;
        const avant = [part(a.pv, a.temp, a.pv), part(a.pv, a.temp, a.temp)], apres = [part(P.pv, P.temp, P.pv), part(P.pv, P.temp, P.temp)];
        const poser = ([x, y]) => { i.style.width = x + '%'; u.style.left = x + '%'; u.style.width = y + '%'; };
        poser(avant); b.offsetWidth; b.classList.add('bouge'); poser(apres);
        if (diff < 0) b.insertAdjacentHTML('beforeend', `<s class="perte" style="left:${apres[0]}%;width:${Math.max(0, avant[0] - apres[0])}%"></s>`);
        const genre = diff < 0 || (!diff && temp < 0) ? 'moins' : diff > 0 ? 'plus' : 'temp', n = Math.abs(diff + (diff > 0 ? 0 : temp)) || Math.abs(temp), x0 = Math.min(avant[0], apres[0]), x1 = Math.max(avant[0], apres[0], genre === 'temp' ? apres[0] + apres[1] : 0);
        const trait = M.ENCRE[genre === 'moins' ? 'goutte' : genre === 'plus' ? 'feuille' : 'etoile'];
        vie.insertAdjacentHTML('beforeend', `<div class="envol ${genre}" aria-hidden="true"><b style="left:${(x0 + x1) / 2}%">${genre === 'moins' ? '−' : '+'}${n}</b>${Array.from({ length: 7 }, (_, k) => `<svg viewBox="0 0 100 100" style="left:${x0 + (x1 - x0) * (k + .5) / 7}%;--d:${(k * 37 % 7) * 55}ms;--t:${(k % 2 ? 1 : -1) * (8 + k * 5)}deg"><path d="${trait}"/></svg>`).join('')}</div>`);
        document.querySelector('.medaillon').classList.add('touche-' + genre);
        setTimeout(() => vie.querySelector('.envol')?.remove(), 1900);
    }
    // Les frises pendent juste sous le bandeau, dont la hauteur change avec l'écran.
    const mesurer = () => { const h = document.querySelector('.bandeau'); if (h) document.getElementById('fiche').style.setProperty('--haut', h.offsetHeight + 'px'); };
    M.mesurer = mesurer; addEventListener('resize', mesurer);
    M.dessiner = () => {
        if (V.ecran === 'accueil') return M.dessinerAccueil();
        if (V.mj) return M.P.groupe ? M.dessinerMJ() : M.dessinerTables();
        const f = document.getElementById('fiche'), onglets = [['scores', 'Scores'], ['combat', 'Combat'], ['sorts', 'Sorts'], ['capacites', 'Capacités'], ['sac', 'Sac'], ['carnet', 'Carnet'], ['heros', innerWidth <= 960 ? 'Perso' : 'Personnage'], ['groupe', 'Groupe'], ['perso', esc(M.P.page.nom) || 'Ma page']].filter(([k]) => k !== 'groupe' || M.P.groupe || M.ligne.connecte()); if (innerWidth <= 960) onglets.unshift(onglets.pop());      // sur téléphone, ta page vient en premier
       
        const montant = document.getElementById('montant')?.value || '';
        M.poserFond();
        f.dataset.onglet = V.onglet; f.className = 'bb' + (V.tableau ? ' tableau' : '') + (V.modifier ? ' modifie' : '') + ' en-groupe';
        const actif = V.onglet === 'scores' && innerWidth > 960 ? 'combat' : V.onglet;
        f.innerHTML = bandeau() + moment() + mort() + (V.tableau
            ? `<div class="colonnes grand"><div class="case">${scores()}</div>${Object.keys(BLOCS).filter(k => k !== 'favoris' && M.blocVu(k)).map(k => `<div class="case">${b(k)}</div>`).join('')}</div>`
            : `<div class="corps">${scores()}<main><div class="onglets" role="tablist">${onglets.map(([k, n]) => `<button type="button" role="tab" data-page="${k}" aria-selected="${V.onglet === k || actif === k}">${dessin(k)}<span>${n}</span>${k === 'groupe' && M.enAttente() ? `<b class="attente" aria-label="${M.enAttente()} en attente">${M.enAttente()}</b>` : ''}</button>`).join('')}</div>${actif === 'scores' ? '' : `<div class="page" role="tabpanel">${page(actif)}</div>`}</main><aside>${b('favoris')}</aside></div>`) + des();
        mesurer(); animerPV();
        if (montant) document.getElementById('montant').value = montant;
    };
})();
