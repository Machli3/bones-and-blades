// La banque du MJ : des objets, de l'argent et des documents préparés à l'avance, créés, copiés ou pris dans le jeu. Il les donne ; le joueur accepte ou refuse.
(function () {
    const { esc, V } = M, G = () => M.P.groupe, PIECES = ['Platine', 'Or', 'Argent', 'Cuivre'], plat = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const DIT = { attente: 'en attente', accepte: 'accepté', refuse: 'refusé', depose: 'sur la table', accorde: 'se range sur sa fiche' };

    const carte = (x, i) => `<article class="chose" data-glisse="banque/${i}" data-chose="${esc(x.nom)}">${M.imageDe(x)}<span class="marque">${M.GENRES[x.genre]}</span><h3>${esc(x.nom)}${x.qte > 1 ? ` <span class="fois">× ${x.qte}</span>` : ''}</h3>${x.genre === 'argent' ? M.pieces(x.pieces, 'petite-somme') : ''}${x.desc ? `<p class="pale">${esc(x.desc)}</p>` : ''}${x.secret ? `<p class="secret"><b>Pour toi seul :</b> ${esc(x.secret)}</p>` : ''}<div class="choix">${bouton(`data-m="donner" data-i="${i}" aria-label="Donner ${esc(x.nom)}"`, 'Donner', 'bb-btn')}${bouton(`data-m="changer" data-i="${i}" aria-label="Modifier ${esc(x.nom)}"`, 'Modifier')}</div></article>`;
    M.banqueMJ = () => { const g = G(), L = M.P.banque;
        return `<section class="bloc"><h2>Ma banque</h2><div class="choix sens">${bouton('data-m="creer"', 'Créer', 'bb-btn bb-btn-plein')}${bouton('data-m="piocher"', 'Prendre dans le jeu', 'bb-btn')}</div>${L.length ? `<p class="pale">Glisse une carte sur un joueur ou sur le butin commun, ou touche « Donner ».</p><div class="choses">${L.map(carte).join('')}</div>` : '<p class="pale">Prépare ici ce que tu donneras pendant la partie.</p>'}</section>
            <section class="bloc"><h2>Ce que j’ai donné</h2>${g.envois.map((e, n) => `<div class="ligne ressource"><span><span class="nom">${esc(e.x.nom)}</span><br><span class="pale">${e.a === 'table' ? 'au butin commun' : 'à ' + esc(M.nomDe(e.a))}</span></span><span class="suivi-don">${e.statut === 'attente' && M.joueur(e.a)?.genre !== 'ici' ? bouton(`data-m="remis" data-i="${n}" aria-label="${esc(e.x.nom)} : c’est remis"`, 'C’est remis') : ''}<span class="marque ${e.statut}">${DIT[e.statut]}</span></span></div>`).join('') || '<p class="pale">Rien pour l’instant.</p>'}</section>`; };

    // ---------- Créer, modifier, copier ----------
    function preparer(i) {
        const { ouvrir, champ, annoncer, avantFen } = M.outils, x = i < 0 ? { genre: 'objet', image: 'Coffre', couleur: M.COULEURS[1], qte: 1 } : M.P.banque[i], choix = M.choixImage(x);
        ouvrir(i < 0 ? 'Créer' : 'Modifier', `<div class="choix sens">${Object.entries(M.GENRES).map(([k, t]) => `<label class="puce"><input type="radio" name="genre" value="${k}"${x.genre === k ? ' checked' : ''}>${t}</label>`).join('')}</div>
            <div class="grille"><div>${champ(['nom', 'Son nom', 'text', 'maxlength="60"'], x)}</div><div data-pour="objet">${champ(['qte', 'Combien', 'number', 'min="1"'], x)}</div></div>
            <div class="monnaie" data-pour="argent">${PIECES.map(k => champ([k, k, 'number', 'min="0" placeholder="0"'], x.pieces || {})).join('')}</div>
            ${champ(['desc', 'Ce que le joueur lira', 'long'], x)}${champ(['secret', 'Secret, pour toi seul', 'long'], x)}
            <h3>Son image</h3>${choix.html}<p id="souci" role="alert"></p>`, {
            garder: i < 0 ? 'Mettre dans ma banque' : 'Garder', suite: i < 0 ? '' : bouton(`data-m="copier" data-i="${i}"`, 'En faire une copie') + bouton(`data-m="jeter" data-i="${i}"`, 'Supprimer', 'bb-lien danger'),
            valider: (f) => {
                const dit = (t) => { document.getElementById('souci').textContent = t; return true; }, pieces = {}; PIECES.forEach(k => { if (+f[k] > 0) pieces[k] = Math.floor(+f[k]); });
                const nom = f.nom.trim() || (f.genre === 'argent' ? 'Une bourse' : ''); if (!nom) return dit('Donne-lui un nom.'); if (f.genre === 'argent' && !Object.keys(pieces).length) return dit('Écris un montant.');
                const neuf = { genre: f.genre, nom, desc: f.desc.trim(), secret: f.secret.trim(), image: f.image || x.image, photo: choix.photo(), couleur: f.couleur, qte: f.genre === 'objet' ? Math.max(1, +f.qte || 1) : 1, pieces: f.genre === 'argent' ? pieces : {} };
                if (i < 0) M.P.banque.unshift(neuf); else M.P.banque[i] = neuf; annoncer(i < 0 ? `${nom} est dans ta banque` : `${nom} modifié`, null, '', avantFen());
            } });
        const fen = document.getElementById('fenetre'), form = fen.querySelector('form'); fen.classList.add('large');
        const voir = () => form.querySelectorAll('[data-pour]').forEach(z => { z.hidden = z.dataset.pour !== form.elements.genre.value; });
        form.addEventListener('change', voir); choix.brancher(form);
        voir(); fen.scrollTop = 0;
    }

    // ---------- Prendre dans le jeu ----------
    const RAYONS = [['', 'Tout'], ['materiel', 'Matériel'], ['arme', 'Armes'], ['armure', 'Armures'], ['potion', 'Potions'], ['magique', 'Magiques'], ['mien', 'Mes créations']];
    /** cible : { dans, a(nom), mettre(objet) → combien, il y en a maintenant }. */
    M.piocher = (cible) => {
        const L = [...M.MES_OBJETS.map(o => ({ ...o, rayon: 'mien', sous: 'ta création' })), ...M.OBJETS[M.edition]]; let combien = 40;
        M.outils.ouvrir('Prendre dans le jeu', `<input id="quel-objet" type="search" placeholder="Potion, corde, épée…" aria-label="Chercher un objet" autocomplete="off"><div class="choix rayons">${RAYONS.map(([k, t], n) => `<label class="puce"><input type="radio" name="rayon" value="${k}"${n ? '' : ' checked'}>${t}</label>`).join('')}</div><div id="objets-jeu"></div><p class="pale licence">Objets du SRD ${M.edition === '5e' ? '5.1' : '5.2.1'}, © Wizards of the Coast LLC, licence CC-BY-4.0.</p>`, { garder: 'J’ai fini', fermer: '' });
        const fen = document.getElementById('fenetre'), form = fen.querySelector('form'), zone = document.getElementById('objets-jeu'), c = document.getElementById('quel-objet'); fen.classList.add('large');
        const voir = () => { const q = plat(c.value.trim()), rayon = form.elements.rayon.value, r = L.filter(o => (!rayon || (rayon === 'magique' ? o.magique : o.rayon === rayon)) && plat(o.nom).includes(q)); r.sort((a, b) => plat(b.nom).startsWith(q) - plat(a.nom).startsWith(q));
            zone.innerHTML = r.slice(0, combien).map(o => { const la = cible.a(o.nom); return `<details class="du-jeu"><summary>${M.imageDe(o)}<span class="nom">${esc(o.nom)}</span><span class="pale">${esc(o.sous)}</span></summary><p>${esc(o.desc) || 'Pas de description dans les règles libres.'}</p></details>${bouton(`data-m="ajouter" data-i="${L.indexOf(o)}" aria-label="${la ? 'Encore un : ' : 'Ajouter '}${esc(o.nom)}"`, la ? cible.dans : 'Ajouter', la ? 'bb-lien' : 'bb-btn')}`; }).join('') + (r.length > combien ? bouton('data-m="plus"', `Voir la suite (${r.length - combien})`, 'bb-lien suite') : '') || '<p class="pale">Rien de ce nom ici.</p>'; };
        zone.onclick = (e) => { const b = e.target.closest('[data-m]'); if (!b) return; e.stopPropagation(); if (b.dataset.m === 'plus') { combien += 60; return voir(); }
            const n = cible.mettre(L[+b.dataset.i]); b.textContent = n > 1 ? `× ${n} ${cible.dans.toLowerCase()}` : cible.dans; b.className = 'bb-lien'; };
        form.oninput = () => { combien = 40; voir(); zone.scrollTop = 0; }; c.onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); }; voir(); if (innerWidth > 960) c.focus();
    };
    const DANS_BANQUE = { dans: 'Dans ta banque', a: (nom) => M.P.banque.some(x => x.nom === nom), mettre: (o) => { const d = M.P.banque.find(x => x.nom === o.nom); if (d) return ++d.qte; M.P.banque.unshift({ genre: 'objet', nom: o.nom, desc: o.desc, secret: '', image: o.image, photo: '', couleur: o.couleur, qte: 1, pieces: {} }); return 1; } };

    // ---------- Donner ----------
    const sans = ({ secret, ...x }) => JSON.parse(JSON.stringify(x));      // le secret ne part jamais
    function envoyer(x, vers) {
        const g = G(), part = sans(x);
        if (vers !== 'table') return g.envois.unshift({ a: vers, id: M.neufId(), statut: 'attente', x: part });
        if (x.genre === 'argent') { Object.entries(x.pieces).forEach(([k, n]) => { g.butin.pieces[k] = (g.butin.pieces[k] || 0) + n; }); M.butinBouge(); } else M.mettreAuButin(part, x.qte);
        g.envois.unshift({ a: 'table', id: M.neufId(), statut: 'depose', x: part });
    }
    const direA = (vers) => vers === 'table' ? 'le butin commun' : M.nomDe(vers);
    M.DEPOT.banque = ([i], vers) => {
        const x = M.P.banque[+i], avant = M.outils.copie(); if (x.genre === 'document' && vers === 'table') { M.outils.annoncer('Un document se donne à quelqu’un', null, 'Glisse-le sur un joueur.'); return M.dessiner(); }
        envoyer(x, vers); M.outils.annoncer(`${x.nom}, pour ${direA(vers)}`, null, vers === 'table' ? 'C’est sur la table.' : 'Le joueur accepte ou refuse.', avant); M.dessiner();
    };
    function donner(i) {
        const x = M.P.banque[i], ou = [...M.gens(), ...(x.genre === 'document' ? [] : ['table'])]; if (!ou.length) { M.outils.annoncer('Personne à la table', null, 'Ajoute d’abord un joueur.'); return M.dessiner(); }
        M.outils.ouvrir(`Donner : ${esc(x.nom)}`, `<h3>À qui ?</h3>${ou.map(q => `<label class="case-oui"><input type="checkbox" name="a-${esc(q)}">${q === 'table' ? 'Au butin commun' : esc(M.nomDe(q))}</label>`).join('')}<label class="case-oui"><input type="checkbox" name="garder" checked>Le garder aussi dans ma banque</label><p class="pale">Le joueur accepte ou refuse. ${x.secret ? 'Ton secret ne part pas.' : ''}</p><p id="souci" role="alert"></p>`, {
            garder: 'Donner', valider: (f) => {
                const a = ou.filter(q => f['a-' + q]); if (!a.length) { document.getElementById('souci').textContent = 'Choisis au moins une personne.'; return true; }
                a.forEach(q => envoyer(x, q)); if (!f.garder) M.P.banque.splice(i, 1);
                M.outils.annoncer(`${x.nom}, pour ${a.map(direA).join(', ')}`, null, '', M.outils.avantFen());
            } });
    }

    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.m) return; const i = +d.i;
        if (d.m === 'creer') return preparer(-1); if (d.m === 'changer') return preparer(i); if (d.m === 'piocher') return M.piocher(DANS_BANQUE); if (d.m === 'donner') return donner(i);
        if (d.m === 'remis') { const e = G().envois[i]; e.statut = 'accepte'; M.outils.annoncer(`${e.x.nom} : c’est noté`, null, '', M.outils.copie()); return M.dessiner(); }
        if (d.m === 'copier') { const x = JSON.parse(JSON.stringify(M.P.banque[i])); M.outils.fermer(); x.nom += ', copie'; M.P.banque.splice(i + 1, 0, x); M.dessiner(); return preparer(i + 1); }
        if (d.m === 'jeter') { const a = M.outils.avantFen(), [x] = M.P.banque.splice(i, 1); M.outils.fermer(); M.outils.annoncer(`${x.nom} supprimé`, null, '', a); M.dessiner(); }
    });
})();
