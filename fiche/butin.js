// Le butin : ce qui est posé sur la table, et le sac de chacun. Prendre réserve ; les fiches ne bougent qu'à la validation du MJ.
(function () {
    const { esc, V } = M, G = () => M.P.groupe, PIECES = ['Platine', 'Or', 'Électrum', 'Argent', 'Cuivre'];
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const gens = M.gens = () => [...(M.coteMJ ? [] : ['moi']), ...G().allies.map(a => a.nom)];
    M.nomDe = (q) => q === 'moi' ? M.P.nom : q;
    const dit = (q) => q === 'moi' && !V.mj ? 'toi' : M.nomDe(q);
    const pris = (o, q) => (o.pris || {})[q] || 0, somme = (o) => Object.values(o.pris || {}).reduce((a, n) => a + n, 0);
    const dispute = (o) => somme(o) > o.qte, libre = (o) => Math.max(0, o.qte - somme(o));
    const vide = (b) => !b.objets.length && !M.direPieces(b.pieces);
    const fois = (n) => n > 1 ? ` <span class="fois">× ${n}</span>` : '';

    /** La part de chacun : ce qu'il a demandé, ou une part égale de ce qui reste. */
    M.partDe = (qui, fixes = G().butin.parts || {}) => {
        const b = G().butin; if (fixes[qui]) return fixes[qui];
        const autres = gens().filter(q => !fixes[q]).length, part = {};
        PIECES.forEach(k => { const reste = (b.pieces[k] || 0) - Object.values(fixes).reduce((a, p) => a + (p[k] || 0), 0), n = Math.floor(reste / autres); if (n > 0) part[k] = n; });
        return part;
    };
    /** Dès que le butin change, les accords donnés avant ne valent plus. */
    M.butinBouge = () => { G().butin.accords = {}; };
    M.mettreAuButin = (o, qte) => { const l = G().butin.objets, d = l.find(x => x.nom === o.nom); if (d) d.qte += qte; else l.push({ id: o.idButin || M.neufId(), nom: o.nom, qte, desc: o.desc || '', image: o.image, photo: o.photo, couleur: o.couleur, pris: {} }); M.butinBouge(); };

    /** Fait passer un exemplaire de « de » à « vers » : « table », « moi » ou le nom d'un allié. */
    function passer(i, de, vers) {
        const o = G().butin.objets[i]; if (!o || de === vers) return; const vole = M.voler(o.nom); o.pris = o.pris || {};
        if (de !== 'table') { if (--o.pris[de] <= 0) delete o.pris[de]; }
        if (vers !== 'table') { o.pris[vers] = Math.min(o.qte, pris(o, vers) + 1); if (V.mj) while (dispute(o)) { const q = Object.keys(o.pris).find(x => x !== vers); if (--o.pris[q] <= 0) delete o.pris[q]; } }      // le MJ tranche : celui qu'il choisit l'a
        M.butinBouge(); M.dessiner(); vole(vers);
    }
    M.DEPOT.butin = ([i, de], vers) => passer(+i, de, vers);

    // ---------- Ce qu'on voit ----------
    const surTable = (o, i) => { const n = libre(o); return n ? `<article class="chose" data-glisse="butin/${i}/table" data-chose="${esc(o.nom)}">${M.imageDe(o)}<h3>${esc(o.nom)}${fois(n)}</h3>${o.desc ? `<p class="pale">${esc(o.desc)}</p>` : ''}<div class="choix">${V.mj ? bouton(`data-b="a-qui" data-i="${i}"`, 'À qui ?', 'bb-btn') + bouton(`data-b="enlever" data-i="${i}" aria-label="Enlever ${esc(o.nom)}"`, 'Enlever') : bouton(`data-b="prendre" data-i="${i}" aria-label="Prendre ${esc(o.nom)}"`, 'Prendre', 'bb-btn')}</div></article>` : ''; };
    const autres = (o) => { const l = Object.entries(o.pris).filter(([q, n]) => q !== 'moi' && n); return l.length ? ' : ' + l.map(([q, n]) => `${esc(q)} en prend ${n}`).join(', ') : ''; };
    function dansMonSac(o, i) {
        const n = pris(o, 'moi'), deja = +(M.P.objets.find(x => x.nom === o.nom)?.qte || 0);
        return `<article class="prise${dispute(o) ? ' dispute' : ''}" data-glisse="butin/${i}/moi" data-chose="${esc(o.nom)}">${M.imageDe(o)}<div><h3>${esc(o.nom)}${fois(n)}</h3>${o.desc ? `<p>${esc(o.desc)}</p>` : ''}<p class="pale">${deja ? `Tu en as déjà ${deja}. Tu en auras ${deja + n}.` : 'Il ira dans ton sac.'}${o.qte > 1 ? ` Il y en a ${o.qte} en tout${autres(o)}.` : ''}</p></div>${bouton(`data-b="reposer" data-i="${i}" aria-label="Reposer ${esc(o.nom)}"`, 'Reposer')}</article>`;
    }
    const accord = (q) => G().butin.accords[q] ? '<span class="accord">d’accord</span>' : '';
    function sacDe(q) {
        const L = G().butin.objets.map((o, i) => [o, i]).filter(([o]) => pris(o, q)), part = M.pieces(M.partDe(q), 'petite-somme');
        return `<section class="sac-de" data-depot="${esc(q)}"><header><h3>${esc(M.nomDe(q))}</h3>${accord(q)}</header>${L.map(([o, i]) => `<div class="petite${dispute(o) ? ' dispute' : ''}" ${V.mj ? `data-glisse="butin/${i}/${esc(q)}"` : ''} data-chose="${esc(o.nom)}">${M.imageDe(o)}<span class="nom">${esc(o.nom)}${fois(pris(o, q))}</span>${V.mj ? bouton(`data-b="rendre" data-i="${i}" data-q="${esc(q)}" aria-label="Remettre ${esc(o.nom)} sur la table"`, 'Remettre') : !pris(o, 'moi') && !libre(o) ? bouton(`data-b="vouloir" data-i="${i}"`, 'Je le veux aussi') : ''}</div>`).join('') || '<p class="pale">Rien pour l’instant</p>'}${part || (V.mj && M.direPieces(G().butin.pieces)) ? `<div class="sa-part">${part || '<span class="pale">Pas de pièces</span>'}${V.mj ? bouton(`data-b="part" data-q="${esc(q)}"`, 'Changer') : ''}</div>` : ''}</section>`;
    }
    const conflits = () => G().butin.objets.map((o, i) => dispute(o) ? `<div class="conflit" role="status">${M.imageDe(o)}<p><b>${esc(o.nom)}</b><br>${esc(Object.keys(o.pris).map(dit).join(' et '))} ${V.mj || !pris(o, 'moi') ? 'le veulent' : 'le voulez'}.</p><div class="choix">${bouton(`data-b="des" data-i="${i}"`, 'Aux dés', 'bb-btn')}${V.mj ? bouton(`data-b="a-qui" data-i="${i}"`, 'Je décide') : pris(o, 'moi') ? bouton(`data-b="reposer" data-i="${i}"`, 'Je le laisse') : ''}</div></div>` : '').join('');
    const table = (mj) => { const b = G().butin, or = M.direPieces(b.pieces), L = b.objets.map(surTable).join(''); return `<div class="sur-table" data-depot="table"><h3 class="sous-titre">${mj ? 'Objets' : 'Sur la table'}</h3>${or && !mj ? `<div class="tas">${M.pieces(b.pieces, 'grande-somme')}<p class="pale">à partager entre ${gens().length} personnes</p></div>` : ''}<div class="choses">${L}</div>${L ? '' : `<p class="pale">${b.objets.length ? 'Tout est pris.' : 'Aucun objet.'}</p>`}</div>`; };

    M.BLOCS.butin = ['Butin commun', () => {
        const g = G(); if (!g) return ''; const b = g.butin;
        if (vide(b)) return '<section class="bloc butin"><h2>Butin commun</h2><p class="pale">Rien à partager. Quand le MJ pose un butin, il apparaît ici. Tu peux aussi y mettre un objet depuis ton sac.</p></section>';
        const part = M.pieces(M.partDe('moi')), miens = b.objets.map((o, i) => pris(o, 'moi') ? dansMonSac(o, i) : '').join(''), regler = b.objets.some(dispute), attend = g.allies.map(a => a.nom).filter(q => !b.accords[q]);
        return `<section class="bloc butin"><h2>Butin commun</h2>${conflits()}<div class="partage-butin">${table()}
            <div class="mon-sac" data-depot="moi"><h3 class="sous-titre">Mon sac</h3>${miens || '<p class="pale creux-sac">Glisse un objet ici, ou touche « Prendre ».</p>'}${M.direPieces(b.pieces) ? `<div class="ma-part"><p class="pale">${b.parts?.moi ? 'Ma part, à mon choix' : 'Ma part égale'}</p>${part || '<p>Pas de pièces</p>'}${bouton('data-b="part" data-q="moi"', 'Choisir mon montant')}</div>` : ''}
            <div class="fin-sac">${b.accords.moi ? `<p>Tu es d’accord. ${attend.length ? `On attend encore ${esc(attend.join(', '))}.` : 'Tout le monde a dit oui. Dès que le MJ valide, tout se range sur ta fiche.'}</p>${bouton('data-b="non"', 'Finalement, non', 'bb-btn')}` : `${bouton(`data-b="oui"${regler ? ' disabled' : ''}`, 'Je suis d’accord', 'bb-btn bb-btn-plein')}<p class="pale">${regler ? 'Il reste un objet à départager.' : 'Ta fiche ne change pas encore.'}</p>`}</div></div></div>
            <div class="sacs">${g.allies.map(a => sacDe(a.nom)).join('')}</div></section>`;
    }];

    /** Côté MJ : la table, le sac de chacun, et la validation quand il le décide. */
    M.butinMJ = () => {
        const b = G().butin, oui = gens().filter(q => b.accords[q]).length;
        const coffre = `<div class="coffre"><h3 class="sous-titre">Pièces</h3>${PIECES.map(k => { const n = b.pieces[k] || 0, nom = k.toLowerCase(); return `<div class="une-somme${n ? '' : ' vide'}">${M.piece(k)}<span class="nom">${k}</span>${bouton(`data-b="piece" data-k="${k}" data-n="-1" aria-label="Une pièce de moins, ${nom}"`, '−', 'plus-moins')}<input type="number" min="0" inputmode="numeric" value="${n}" data-coffre="${k}" aria-label="Pièces sur la table, ${nom}">${bouton(`data-b="piece" data-k="${k}" data-n="1" aria-label="Une pièce de plus, ${nom}"`, '+', 'plus-moins')}</div>`; }).join('')}<p class="pale">Écris le nombre, ou touche − et +.</p></div>`;
        return `<section class="bloc butin"><h2>Butin commun</h2><span class="action">${bouton('data-m="page" data-ou="banque"', 'Ajouter un objet')}</span>${conflits()}<div class="deux-cotes">${table(true)}${coffre}</div>${vide(b) ? '' : `<div class="sacs">${gens().map(sacDe).join('')}</div>
            <div class="fin-sac">${bouton('data-b="valider"', 'Valider le partage', 'bb-btn bb-btn-plein')}<p class="pale">${oui === gens().length ? 'Tout le monde est d’accord.' : `${oui ? `${oui} sur ${gens().length} d’accord` : 'Personne n’a encore dit oui'}. Tu peux valider quand même.`}</p></div>`}</section>`;
    };

    // ---------- Ce qu'on fait ----------
    /** Le MJ change les pièces posées. Si quelqu'un avait demandé plus que ce qu'il reste, les parts redeviennent égales. */
    function poserPieces(k, n) {
        const b = G().butin; b.pieces[k] = Math.max(0, Math.min(999999, Math.floor(n) || 0)); M.butinBouge();
        if (Object.values(b.parts || {}).reduce((t, p) => t + (p[k] || 0), 0) > b.pieces[k]) { b.parts = {}; M.outils.annoncer('Parts remises à égalité', null, 'Il n’y a plus assez de pièces pour les montants choisis.'); }
        M.dessiner();
    }
    document.addEventListener('change', (e) => { const k = e.target.dataset?.coffre; if (k) poserPieces(k, +e.target.value); });
    function auxDes(o) {
        if (M.geste({ des: o.id })) return M.outils.annoncer(o.nom, null, 'Les dés roulent pour toute la table…');
        const jets = Object.entries(o.pris).filter(x => x[1]).map(([q, n]) => ({ q, n, d: M.outils.de(20), egal: Math.random() })).sort((a, b) => b.d - a.d || b.egal - a.egal);
        let reste = o.qte; jets.forEach(j => { o.pris[j.q] = Math.min(j.n, reste); reste -= o.pris[j.q]; if (!o.pris[j.q]) delete o.pris[j.q]; });
        if (jets[0].q === 'moi') M.disputeGagnee();
        M.butinBouge(); G().butin.des = { n: M.neufId(), nom: o.nom, jets: jets.map(({ q, n, d }) => ({ q, n, d })) }; M.outils.annoncer(o.nom, null, jets.map(j => `${M.nomDe(j.q)} ${j.d}`).join(', ') + `. ${jets[0].q === 'moi' && !V.mj ? 'Il est pour toi.' : `Il va à ${M.nomDe(jets[0].q)}.`}`);
    }
    const aQui = (i) => { const o = G().butin.objets[i]; M.outils.ouvrir(esc(o.nom), `<h3>À qui ?</h3><div class="choix">${gens().map(q => `<label class="puce"><input type="radio" name="q" value="${esc(q)}" required>${esc(M.nomDe(q))}</label>`).join('')}</div>`, { garder: 'Donner', valider: (f) => { passer(i, 'table', f.q); } }); };

    /** Ceux qui ont dit oui reçoivent tout de suite. Les autres reçoivent une proposition : ils gardent le dernier mot sur leur fiche. */
    function partager(avant) {
        const b = G().butin, parts = Object.fromEntries(gens().map(q => [q, M.partDe(q)])), ok = { ...b.accords }, attend = [];
        gens().forEach(q => {
            const L = b.objets.filter(o => pris(o, q) && !dispute(o)), sous = M.direPieces(parts[q]);
            const statut = ok[q] ? 'accorde' : 'attente';      // il a déjà dit oui : sa fiche rangera tout, toute seule
            L.forEach(o => { const { pris: _, ...x } = o; G().envois.unshift({ a: q, id: M.neufId(), statut, x: { ...x, genre: 'objet', qte: pris(o, q) } }); });
            if (sous) G().envois.unshift({ a: q, id: M.neufId(), statut, x: { genre: 'argent', nom: 'Part du butin', desc: '', image: 'Bourse', couleur: '#d0a040', pieces: parts[q] } });
            if (!ok[q] && (L.length || sous)) attend.push(M.nomDe(q));
        });
        b.objets = b.objets.filter(o => { if (dispute(o)) return true; o.qte -= somme(o); o.pris = {}; return o.qte > 0; });
        Object.values(parts).forEach(p => Object.entries(p).forEach(([k, n]) => { b.pieces[k] -= n; })); b.parts = {}; b.accords = {};
        const reste = b.objets.length ? ' Ce qui n’est à personne reste sur la table.' : '';
        M.outils.annoncer('Butin partagé', null, (attend.length ? `À accepter sur leur fiche : ${attend.join(', ')}.` : 'Chaque part se range sur la fiche de son joueur.') + reste, avant);
    }
    /** Un objet du sac part sur la table : toujours après confirmation. */
    function deposer(i) {
        const P = M.P, o = P.objets[i];
        M.outils.ouvrir('Mettre au butin commun ?', `<p>${esc(o.nom)} quitte ton sac : tout le groupe pourra le prendre.</p>${+o.qte > 1 ? `<label class="champ">Combien, sur ${o.qte}<input type="number" name="n" min="1" max="${o.qte}" value="1"></label>` : ''}`, { garder: 'Mettre au butin', valider: (f) => {
            const n = Math.max(1, Math.min(+o.qte, +f.n || 1)); const idButin = M.neufId(), enLigne = M.geste({ depot: { id: idButin, nom: o.nom, qte: n, desc: o.desc || '', image: o.image, photo: M.ligne.refDe(o.photo), couleur: o.couleur } }); M.mettreAuButin({ ...o, idButin }, n); M.donAuGroupe(); o.qte = +o.qte - n;
            if (o.qte <= 0) { P.objets.splice(i, 1); P.favoris = P.favoris.filter(x => x !== 'objets/' + o.nom); }
            M.outils.annoncer(`${o.nom}${n > 1 ? ' × ' + n : ''} mis au butin commun`, null, '', enLigne ? null : M.outils.avantFen());
        } });
    }
    function valider() {
        const b = G().butin, non = gens().filter(q => !b.accords[q]), duel = b.objets.filter(dispute); if (!non.length && !duel.length) return partager(M.outils.copie());
        M.outils.ouvrir('Valider le partage ?', `${non.length ? `<p>${esc(non.map(M.nomDe).join(', '))} n’${non.length > 1 ? 'ont' : 'a'} pas encore dit oui. Tu peux valider : leur part leur est proposée, et ils l’acceptent sur leur fiche.</p>` : ''}${duel.length ? `<p>${esc(duel.map(o => o.nom).join(', '))} : ils sont encore plusieurs à le vouloir. Cet objet reste sur la table.</p>` : ''}`, { garder: 'Valider', valider: () => partager(M.outils.avantFen()) });
    }

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d || !G() || !(d.b || d.deposer)) return; const b = G().butin, avant = M.outils.copie(), i = +d.i;
        if (d.deposer) return deposer(+d.deposer);
        if (d.b === 'prendre' || d.b === 'vouloir') return passer(i, 'table', 'moi');
        if (d.b === 'reposer') return passer(i, 'moi', 'table');
        if (d.b === 'rendre') return passer(i, d.q, 'table');
        if (d.b === 'a-qui') return aQui(i);
        if (d.b === 'part') return M.choisirPart(d.q);
        if (d.b === 'valider') return valider();
        if (d.b === 'piece') return poserPieces(d.k, (b.pieces[d.k] || 0) + +d.n);
        if (d.b === 'des') auxDes(b.objets[i]);
        else if (d.b === 'non') b.accords = {};
        else if (d.b === 'oui') b.accords.moi = true;
        else if (d.b === 'enlever') { const [o] = b.objets.splice(i, 1); M.butinBouge(); M.outils.annoncer(`${o.nom} enlevé de la table`, null, '', avant); }
        M.dessiner();
    });
})();
