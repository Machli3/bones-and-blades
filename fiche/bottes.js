// Les bottes d'armes (5.5e) : ce que chaque arme sait faire de plus, celles que le personnage connaît, et leur effet chiffré après l'attaque.
// Une botte s'apprend par type d'arme : « Épée longue » vaut pour toutes tes épées longues, magiques ou non. Gardé dans P.bottes.
(function () {
    const { esc, V, bouton } = M, plat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").toLowerCase().trim();
    const m3 = () => M.P.unite === 'ft' ? '10 pieds' : '3 m', m1 = () => M.P.unite === 'ft' ? '5 pieds' : '1,50 m', cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

    // Chaque botte : son nom, si elle part d'une attaque ratée, et son effet (c : les chiffres de l'arme).
    const OFFICIELLES = {
        coup_double: { nom: 'Coup double', toujours: true, court: 'ta deuxième attaque légère est comprise', effet: () => 'l’attaque en plus de tes armes légères se fait dans la même action. Ton action bonus reste libre. Une fois par tour.' },
        ecorchure: { nom: 'Écorchure', rate: true, court: 'elle blesse même quand tu rates', effet: (c) => c.mod > 0 ? `la cible subit quand même ${c.mod} dégât${c.mod > 1 ? 's' : ''} ${c.type}`.trim() + '.' : `rien de plus : ton modificateur de ${c.carac} n’est pas positif.` },
        enchainement: { nom: 'Enchaînement', court: 'un coup touche, tu en frappes une deuxième', effet: () => `attaque une deuxième créature, à ${m1()} de la première et à ta portée. Une fois par tour.` },
        ouverture: { nom: 'Ouverture', court: 'avantage à ta prochaine attaque', effet: () => 'si elle est blessée, tu as l’avantage à ta prochaine attaque contre elle, jusqu’à la fin de ton prochain tour.' },
        poussee: { nom: 'Poussée', court: 'la cible recule', effet: () => `tu peux repousser la cible de ${m3()} tout droit, si elle est de taille Grande ou plus petite.` },
        ralentissement: { nom: 'Ralentissement', court: 'la cible va moins vite', effet: () => `si elle est blessée, la cible perd ${m3()} de vitesse jusqu’au début de ton prochain tour.` },
        renversement: { nom: 'Renversement', court: 'la cible peut tomber à terre', effet: (c) => `la cible fait une sauvegarde de Constitution, DD ${c.dd}. Si elle la rate, elle tombe à terre.` },
        sape: { nom: 'Sape', court: 'la cible attaque moins bien', effet: () => 'la cible a un désavantage à sa prochaine attaque, avant le début de ton prochain tour.' }
    };
    /** Celles du jeu, puis les tiennes (« Mon contenu »), relues seulement quand elles changent. */
    let brut = null, BOTTES = OFFICIELLES, connues = [];
    function relire() {
        const x = localStorage.getItem('dnd-homebrew') || ''; if (x === brut) return; brut = x; let h = {}; try { h = JSON.parse(x) || {}; } catch { /* rien */ }
        const l = (k) => (Array.isArray(h[k]) ? h[k] : []).filter(e => e?.name && typeof e.name === 'string'), miennes = l('masteries').filter(e => e.id && !Object.hasOwn(OFFICIELLES, e.id));
        BOTTES = Object.assign({}, OFFICIELLES, Object.fromEntries(miennes.map(e => {
            const texte = [e.desc || []].flat().join(' ').trim() || 'Son effet n’est pas encore écrit', phrase = texte.split(/(?<=[.!?]) /)[0];
            // Une sauvegarde sans chiffre : la fiche ajoute son DD.
            return [e.id, { nom: e.name, rate: e.quand === 'rate', toujours: e.quand === 'toujours', dessin: e.dessin, court: phrase.length > 80 ? phrase.slice(0, 78).replace(/\s\S*$/, '') + '…' : phrase.replace(/\.$/, ''),
                effet: (c) => (e.quand === 'toujours' ? texte : texte.charAt(0).toLowerCase() + texte.slice(1)) + (/sauvegarde/i.test(texte) && !/\bDD ?\d/.test(texte) ? ` (DD ${c.dd})` : '') }];
        })));
        connues = [...['equipment', 'magic-items'].flatMap(l).filter(e => Object.hasOwn(BOTTES, e.mastery || '') && (!e.edition || e.edition === '2024')).map(e => ({ name: e.name, botte: e.mastery })),
            ...miennes.flatMap(e => [e.weapons || []].flat().filter(n => typeof n === 'string' && n.trim()).map(n => ({ name: n, botte: e.id, mienne: true }))), ...ARMES];
    }
    Object.defineProperty(M, 'BOTTES', { get: () => { relire(); return BOTTES; } });
    const connue = (k) => { relire(); return Object.hasOwn(BOTTES, k || '') ? k : ''; }, image = (k, cls = '') => `<img class="peinture-botte${cls}" src="bottes/${[k, BOTTES[k].dessin].find(x => Object.hasOwn(OFFICIELLES, x || '')) || 'ouverture'}.webp" alt="" width="512" height="512">`;
    // Les armes du jeu et leur botte (data/srd/2024/fr/equipment.json) : écrites ici pour marcher tout de suite, même hors ligne.
    const ARMES = Object.entries({
        ouverture: 'Arbalète de poing|Arc court|Épée courte|Fléchette|Hachette|Pistolet|Rapière|Sarbacane', ralentissement: 'Arbalète légère|Arc long|Fouet|Fronde|Gourdin|Javeline|Mousquet',
        poussee: 'Arbalète lourde|Marteau de guerre|Massue|Pique', renversement: 'Bâton de combat|Hache d’armes|Lance d’arçon|Maillet d’armes|Trident', coup_double: 'Cimeterre|Dague|Marteau léger|Serpe',
        ecorchure: 'Coutille|Épée à deux mains', sape: 'Épée longue|Fléau d’armes|Lance|Masse d’armes|Morgenstern|Pic de guerre', enchainement: 'Hache à deux mains|Hallebarde'
    }).flatMap(([botte, l]) => l.split('|').map(name => ({ name, botte })));
    /** Celles du jeu, celles de « Mon contenu » qui ont une botte, et celles que nomment tes propres bottes. */
    const armes = () => { relire(); return connues; };

    /** Le type d'une arme et sa botte. Donnée par ta propre botte, elle remplace celle du jeu. « Épée longue +1 » est une épée longue ; une botte choisie à la main passe avant celle du type. */
    function typeDe(nom, choisie, l = armes()) { const w = M.reconnaitreArme(nom, l), duJeu = w?.mienne && ARMES.find(x => plat(x.name) === plat(w.name))?.botte === choisie, botte = (!duJeu && connue(choisie)) || w?.botte || ''; return botte ? { type: w ? w.name : nom, botte } : null; }
    const deAttaque = (a) => typeDe(a.nom, a.botte), sait = (type) => (M.P.bottes || []).some(t => plat(t) === plat(type));

    // ---------- Combien de bottes ? Lu dans les capacités ----------
    const NOMBRE = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6 };
    function combien() {
        if (M.edition !== '5.5e') return 0; const prises = [];
        return M.P.capacites.reduce((n, c) => {
            const t = plat(c.desc), m = t.match(/\bbottes?\b[^.]{0,60}?(?:\bd'|\bde |\bdes )(une?|deux|trois|quatre|cinq|six) (?:types? d'|autres? types? d')?armes?\b/), nom = /^bottes? d'armes?\b/.test(plat(c.nom)); if (!m && !nom) return n;
            return n + (M.colonneDe(c, 'botte', prises) || (m ? NOMBRE[m[1]] : 2));
        }, 0);
    }
    /** « Botte tactique » (guerrier) : les bottes qu'on peut prendre à la place de celle de l'arme. */
    const echanges = () => { const c = M.P.capacites.map(x => plat(x.desc).match(/remplacer (?:cette|la|sa|votre) botte par ([^.]*)/)).find(Boolean); return c ? Object.keys(OFFICIELLES).filter(k => c[1].includes(plat(BOTTES[k].nom))) : []; };

    // ---------- Ses chiffres ----------
    function chiffres(a) {
        const k = M.caracArme(a) || M.caracArme(Object.assign({}, a, { carac: 'auto' })), mod = Math.floor((M.score(k) - 10) / 2);
        return { mod, dd: 8 + mod + M.val('pb').total, type: a.type, carac: M.nomCarac(k) };
    }
    const quand = (k) => BOTTES[k].toujours ? '' : BOTTES[k].rate ? 'Si tu rates : ' : 'Si tu touches : ', dire = (k, a) => { const t = BOTTES[k].effet(chiffres(a)); return quand(k) ? quand(k) + t : cap(t); };

    // ---------- Sur la ligne d'attaque ----------
    M.puceBotte = (a, i) => {
        if (M.edition !== '5.5e' || a.genre === 'save') return ''; const b = deAttaque(a); if (!b) return ''; const oui = sait(b.type); if (!oui && !combien()) return '';
        return `<button type="button" class="botte${oui ? '' : ' fermee'}" data-botte="${i}" title="${oui ? esc(BOTTES[b.botte].court) : 'Tu ne connais pas encore cette botte'}">Botte : ${esc(BOTTES[b.botte].nom)}</button>`;
    };
    /** À côté de « Ajouter » : combien il en reste à choisir. */
    M.actionBottes = () => { if (M.edition !== '5.5e') return ''; const n = combien(), reste = n - (M.P.bottes || []).length; return n || M.P.bottes?.length ? bouton('data-bottes="1"', reste > 0 ? `Bottes : ${n - reste} / ${n}` : 'Mes bottes') : ''; };

    // ---------- Après le jet d'attaque ----------
    const DEUX = ', deuxième créature';
    M.botteApres = (nom, cle) => {
        const i = /^toucher:\d+$/.test(cle) ? +cle.slice(8) : -1, a = M.P.attaques[i], d = V.dernier; if (!a || M.edition !== '5.5e') return;
        if (nom.includes(DEUX)) { if (d.naturel !== 1 && M.aDegats(a)) d.gestes = [[`data-degats="${i}" data-sans="1"`, 'Ses dégâts']]; return; }
        const b = deAttaque(a); if (b && sait(b.type)) d.botte = { i, k: b.botte, siennes: [b.botte, ...echanges().filter(k => k !== b.botte)] };
    };
    /** Dans la notification : l'effet avec ses chiffres, et le bouton qui va avec. Un 1 ou un 20 naturel a déjà décidé. */
    M.notifBotte = (d) => {
        const x = d.botte, a = x && M.P.attaques[x.i]; if (!a || !connue(x.k)) return ''; const B = BOTTES[x.k], perdue = B.rate ? d.naturel === 20 : d.naturel === 1 && !B.toujours, c = chiffres(a);
        const geste = perdue ? '' : x.k === 'ecorchure' && c.mod > 0 ? bouton(`data-ecorche="${x.i}"`, `Raté : ${c.mod} dégât${c.mod > 1 ? 's' : ''}`) : x.k === 'enchainement' ? bouton(`data-jet="${esc(a.nom + DEUX)}" data-cle="toucher:${x.i}" data-type="attaque"`, 'Attaquer la deuxième') : '';
        const autres = d.naturel === 1 ? [] : x.siennes.filter(k => k !== x.k);
        return perdue && !autres.length ? '' : `<div class="notif-botte">${image(x.k)}<div><b>${esc(B.nom)}</b><span>${perdue ? 'Pas cette fois : ton coup a touché.' : esc(dire(x.k, a))}</span>${geste}${autres.length ? `<small class="pale">À la place : ${autres.map(k => bouton(`data-echange="${k}"`, esc(BOTTES[k].nom))).join(' ')}</small>` : ''}</div></div>`;
    };
    /** Les dégâts sur la deuxième créature : sans le modificateur, sauf s'il est négatif. */
    M.sansModificateur = (a, v) => { const k = M.caracArme(a), p = v.parts.find(x => k && x[0] === M.nomCarac(k)); return v.fixe || !p || p[1] <= 0 ? v : { total: v.total - p[1], parts: v.parts.filter(x => x !== p) }; };

    // ---------- Une botte, en grand ----------
    function ouvrir(i) {
        const a = M.P.attaques[i], b = deAttaque(a); if (!b) return; const oui = sait(b.type);
        M.outils.ouvrir(esc(BOTTES[b.botte].nom), `<div class="une-botte${oui ? '' : ' fermee'}">${image(b.botte)}<p>${esc(dire(b.botte, a))}</p></div><p class="pale">${oui ? `Tu connais la botte de cette arme : ${esc(b.type)}.` : `Tu ne connais pas encore la botte de cette arme : ${esc(b.type)}.`}${echanges().length && oui ? ' Avec ta botte tactique, tu peux en prendre une autre à la place, après ton jet.' : ''}</p>`,
            { garder: 'Fermer', fermer: '', suite: bouton('data-bottes="1"', 'Choisir mes bottes') });
    }

    // ---------- Choisir ses armes ----------
    function mesTypes(l) {
        const P = M.P, t = new Map(), poser = (x) => { if (x && !t.has(plat(x.type))) t.set(plat(x.type), x); };
        P.attaques.filter(a => a.genre !== 'save').forEach(a => poser(typeDe(a.nom, a.botte, l))); P.objets.forEach(o => poser(typeDe(o.nom, o.src?.arme?.masteries?.[0], l))); return t;
    }
    let ouvertes = false;
    function peindre() {
        const l = armes(), n = combien(), siennes = M.P.bottes || [], t = mesTypes(l); siennes.forEach(nom => { if (!t.has(plat(nom))) t.set(plat(nom), { type: nom, botte: l.find(w => plat(w.name) === plat(nom))?.botte || '' }); });
        const reste = n - siennes.length, carte = (x) => { const on = sait(x.type); return `<button type="button" class="carte-botte${on ? ' on' : ''}" data-apprendre="${esc(x.type)}" aria-pressed="${on}"${!on && reste <= 0 ? ' disabled' : ''}>${x.botte ? image(x.botte) : ''}<span><b>${esc(x.type)}</b><small>${x.botte ? esc(`${BOTTES[x.botte].nom} : ${BOTTES[x.botte].court}`) : 'Cette arme n’a plus de botte'}</small></span></button>`; };
        const vues = new Set(t.keys()), autres = l.filter(w => !vues.has(plat(w.name)) && vues.add(plat(w.name))).sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(w => ({ type: w.name, botte: w.botte }));
        const boite = document.getElementById('mes-bottes'), haut = boite.closest('.corps-fen')?.scrollTop;
        boite.innerHTML = `<p class="compte-bottes" role="status"><b>${siennes.length} / ${n}</b> ${reste > 0 ? `Touche ${reste === 1 ? 'une arme' : `${reste} armes`} pour ${reste === 1 ? 'en apprendre la botte' : 'apprendre leurs bottes'}.` : reste < 0 ? `C’est ${-reste} de trop pour ton niveau : touche une arme pour la retirer.` : 'Tout est choisi. Pour changer, touche d’abord une arme choisie.'}</p>
            <h3>Mes armes</h3>${t.size ? `<div class="cartes-bottes">${[...t.values()].map(carte).join('')}</div>` : '<p class="pale">Aucune arme à botte dans tes attaques ni dans ton sac.</p>'}
            <details${ouvertes || !t.size ? ' open' : ''}><summary>Toutes les autres armes</summary><div class="cartes-bottes">${autres.map(carte).join('')}</div></details><p class="pale">D’après les règles, on change d’armes à la fin d’un repos long.</p>`;
        boite.querySelector('details').ontoggle = (e) => { ouvertes = e.target.open; }; if (haut) boite.closest('.corps-fen').scrollTop = haut;
    }
    M.choisirBottes = () => { ouvertes = false; M.outils.ouvrir('Mes bottes d’armes', '<div id="mes-bottes"></div>', { garder: 'Terminé', fermer: '' }); peindre(); };

    // Les dessins, chargés d'avance quand la page se repose : seulement pour un personnage qui a des bottes.
    let charges = false;
    const charger = () => { if (charges || !M.actionBottes()) return; charges = true; (window.requestIdleCallback || setTimeout)(() => Object.keys(OFFICIELLES).forEach(k => { new Image().src = `bottes/${k}.webp`; }), { timeout: 3000 }); };

    // La première fois, si les armes du personnage tiennent toutes dans ce qu'il a le droit de connaître, il n'y a rien à choisir.
    const dessiner = M.dessiner;
    M.dessiner = () => {
        const P = M.P; if (P?.capacites && M.edition === '5.5e' && !P.bottes && !M.coteMJ && !V.mj && !V.lecture && V.ecran !== 'accueil' && !document.querySelector('dialog[open]')) { const t = combien() ? [...mesTypes(armes()).values()] : []; if (t.length && t.length <= combien()) { const avant = M.outils.copie(); P.bottes = t.map(x => x.type); if (!V.dernier) { const a = JSON.parse(avant); a.bottes = []; M.outils.annoncer(t.length > 1 ? 'Tes bottes sont prêtes' : 'Ta botte est prête', null, t.map(x => `${x.type} (${BOTTES[x.botte].nom})`).join(', ') + '.', JSON.stringify(a)); } } }
        dessiner(); if (P?.capacites && V.ecran !== 'accueil' && !V.mj) charger();
    };
    document.addEventListener('click', (e) => {
        const b = e.target.closest('button'), d = b?.dataset; if (!d || V.lecture) return;
        if (d.botte) return ouvrir(+d.botte); if (d.bottes) return M.choisirBottes();
        if (d.apprendre) { const l = M.P.bottes || []; M.P.bottes = sait(d.apprendre) ? l.filter(t => plat(t) !== plat(d.apprendre)) : [...l, d.apprendre]; peindre(); [...document.querySelectorAll('[data-apprendre]')].find(x => x.dataset.apprendre === d.apprendre)?.focus({ preventScroll: true }); return M.dessiner(); }
        if (d.echange && V.dernier?.botte) { V.dernier.botte.k = d.echange; return M.dessiner(); }
        if (d.ecorche) { const a = M.P.attaques[+d.ecorche], c = chiffres(a); M.outils.annoncer(a.nom + ', écorchure', c.mod, `${c.type}. Ton coup rate, mais blesse quand même.`.replace(/^\. /, '')); Object.assign(V.dernier, { faces: 0, des: [c.mod], parts: [] }); M.dessiner(); }
    });
})();
