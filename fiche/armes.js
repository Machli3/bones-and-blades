// Les armes : ajouter une attaque depuis le sac, et ouvrir le créateur d'objet (../createur-objet.js), pas à pas, avec la magie et les pouvoirs.
(function () {
    const { esc, V } = M, F = window.FICHE, bouton = (attr, t, cls = 'bb-btn') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const plat = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’]/g, "'").toLowerCase().trim();
    const BLESSURE = { acid: 'acide', bludgeoning: 'contondants', cold: 'de froid', fire: 'de feu', force: 'de force', lightning: 'de foudre', necrotic: 'nécrotiques', piercing: 'perforants', poison: 'de poison', psychic: 'psychiques', radiant: 'radiants', slashing: 'tranchants', thunder: 'de tonnerre' };
    const PROPRIETE = { ammunition: 'munitions', finesse: 'finesse', heavy: 'lourde', light: 'légère', loading: 'rechargement', reach: 'allonge', special: 'spéciale', thrown: 'lancer', 'two-handed': 'à deux mains', versatile: 'polyvalente' };

    // ---------- Les armes connues : celles du jeu, et celles de « Mon contenu » ----------
    const deja = {};
    /** Tout l'équipement du jeu et le tien, avec son poids et ses dégâts. */
    M.equipementDuJeu = async () => {
        const ed = M.edition === '5.5e' ? '2024' : '2014';
        if (!deja[ed]) try { const d = await (await fetch(`../data/srd/${ed}/fr/equipment.json`)).json(); deja[ed] = d.entries; } catch { return miens(); }
        return [...miens(), ...deja[ed]];
    };
    const armesConnues = async () => (await M.equipementDuJeu()).filter(x => x.damage?.dice);
    function miens() { try { const h = JSON.parse(localStorage.getItem('dnd-homebrew')) || {}; return ['magic-items', 'equipment'].flatMap(k => h[k] || []).filter(x => x?.name); } catch { return []; } }
    /** L'arme que nomme un objet : « Épée longue +1 de l'aube » est une épée longue. Le nom le plus long gagne. */
    function reconnaitre(nom, connues) { const n = ` ${plat(nom)} `; return connues.filter(w => { const p = n.indexOf(plat(w.name)); return p > 0 && !/[a-z]/.test(n[p - 1]) && /^(s?)([^a-z]|$)/.test(n.slice(p + plat(w.name).length)); }).sort((a, b) => b.name.length - a.name.length)[0]; }

    /** Une arme connue devient une ligne d'attaque, comme le site les garde. */
    function enAttaque(w, o) {
        const props = w.properties || [], jet = w.throw_range_m, loin = w.weapon_range === 'Ranged', p = jet || (loin ? w.range_m : null), plus = +w.magic_bonus || +(o.nom.match(/\+\s*([1-3])(?!\d)/) || [])[1] || 0;
        const versatile = w.versatile_damage ? ` (${w.versatile_damage})` : '';
        return { name: o.nom, category: 'Général', mode: 'attack', autoAbility: 'auto', wtype: loin ? 'ranged' : jet ? 'thrown' : 'melee', dmg: w.damage.dice || '', dmgType: BLESSURE[w.damage.type] || w.damage.type || '', dmg2: w.versatile_damage || '',
            props: [...props, ...(jet && !props.includes('thrown') ? ['thrown'] : [])].map(k => (PROPRIETE[k] || k) + (k === 'versatile' ? versatile : '')).join(', '), range: p?.normal ? `${jet ? 'jet ' : ''}${p.normal}${p.long ? '/' + p.long : ''} m` : props.includes('reach') ? 'allonge 3 m' : '',
            hitExtra: plus ? '+' + plus : '', dmgExtra: plus ? '+' + plus : '', damages: (w.bonus_damage || []).map(d => ({ dice: d.dice, type: BLESSURE[d.type] || d.type })), abilities: [], masteries: w.mastery ? [w.mastery] : [], rarity: w.rarity || o.src?.rarity || '', notes: '', desc: '' };
    }
    /** Ses flèches ou ses carreaux, s'il y en a dans le sac. */
    const munitions = (nom) => { const m = [[/arbalete/, /carreau/], [/\barc\b/, /fleche/], [/fronde/, /bille|balle/], [/sarbacane/, /aiguille/]].find(x => x[0].test(plat(nom))); return m && M.P.objets.find(o => m[1].test(plat(o.nom)))?.nom || ''; };
    const dire = (a) => [[a.dmg + (a.dmgExtra || ''), a.dmgType].filter(Boolean).join(' '), ...(a.damages || []).map(d => `${d.dice} ${d.type}`)].filter(Boolean).join(' + ');

    M.reconnaitreArme = reconnaitre;
    M.attaqueDe = (w, nom) => F.enLigne('attaques', enAttaque(w, { nom }));

    // ---------- Ajouter une attaque ----------
    M.choisirAttaque = async () => {
        const connues = await armesConnues(), P = M.P, prises = new Set(P.attaques.map(a => a.nom));
        const armes = [], autres = []; P.objets.forEach((o, i) => { if (prises.has(o.nom)) return; const w = o.src?.arme ? null : reconnaitre(o.nom, connues), a = o.src?.arme ? Object.assign({}, o.src.arme, { name: o.nom }) : w && enAttaque(w, o); if (a) armes.push([o, a, w]); else autres.push([o, i]); });
        M.outils.ouvrir('Ajouter une attaque', `<h3>Avec une arme de mon sac</h3>${armes.length ? `<div class="armes-sac">${armes.map(([o, a], k) => `<button type="button" class="arme-sac" data-arme="${k}">${M.imageDe({ image: o.image || 'Épée', photo: o.photo, couleur: o.couleur || '#5b98c0' })}<span><b>${esc(o.nom)}</b><small>${esc(dire(a))}</small></span></button>`).join('')}</div>` : `<p class="pale">${P.attaques.length && P.objets.length ? 'Aucune autre arme dans ton sac.' : 'Aucune arme reconnue dans ton sac pour l’instant.'}</p>`}
            ${autres.length ? `<details class="autres-objets"><summary>Un autre objet de mon sac</summary><p class="pale">La fiche ne connaît pas ses dégâts : tu les écriras.</p><div class="choix">${autres.map(([o, i]) => `<button type="button" class="puce" data-frapper="${i}">${esc(o.nom)}</button>`).join('')}</div></details>` : ''}
            <h3>Ou autre chose</h3><div class="choix">${bouton('data-arme="creer"', 'Créer une arme')}${bouton('data-arme="main"', 'Écrire l’attaque moi-même')}</div>`, { garder: 'Fermer', fermer: '' });
        const fen = document.getElementById('fenetre');
        fen.querySelector('.corps-fen').onclick = (e) => {
            const d = e.target.closest('button')?.dataset; if (!d) return; e.stopPropagation(); const avant = M.outils.avantFen();
            if (d.arme === 'creer') return M.creer({ genre: 'arme' }); if (d.arme === 'main') return M.outils.ouvrirFiche('attaques', -1);
            if (d.frapper) return M.outils.ouvrirFiche('attaques', -1, { nom: M.P.objets[+d.frapper].nom });
            const [o, a, w] = armes[+d.arme], x = F.enLigne('attaques', a); if (w) x.mun = munitions(w.name); M.P.attaques.push(x); M.outils.fermer(); M.outils.annoncer(`${o.nom} est dans tes attaques`, null, dire(a), avant); M.dessiner();
        };
    };

    // ---------- Le créateur, pas à pas ----------
    /** op : { genre, onglet } pour un objet neuf ; { attaque: i } ou { objet: i } pour en modifier un. L'arme du sac et son attaque avancent ensemble. */
    M.creer = (op = {}) => {
        const P = M.P, q = Object.assign({}, op); if (q.objet !== undefined && P.objets[q.objet].src?.arme) { const j = P.attaques.findIndex(a => a.nom === P.objets[q.objet].nom); if (j >= 0) q.attaque = j; }
        else if (q.attaque !== undefined) { const j = P.objets.findIndex(o => o.src?.arme && o.nom === P.attaques[q.attaque].nom); if (j >= 0) q.objet = j; }
        M.outils.fermer(); M.atelier('creer', undefined, q);
    };
    const IMAGES = { arme: ['Épée', '#5b98c0'], armure: ['Bouclier', '#5b98c0'], bouclier: ['Bouclier', '#5b98c0'], porte: ['Anneau', '#c9762f'], potion: ['Potion', '#a5423a'], parchemin: ['Parchemin', '#c9762f'], baguette: ['Coffre', '#8263b5'], objet: ['Coffre', '#c9762f'] };
    const RARETE = { 'peu courant': '#6f9a3e', rare: '#5b98c0', 'très rare': '#8263b5', 'légendaire': '#d0a040', artefact: '#a5423a' };
    /** Le créateur a fini : l'objet reçoit un dessin, teinté selon sa rareté. Le joueur peut le changer ensuite. */
    M.apresCreation = (c) => {
        const o = M.P.objets.find(x => x.nom === c.nom); if (o && !o.image && !o.photo) { const [i, couleur] = IMAGES[c.genre] || IMAGES.objet; o.image = i; o.couleur = RARETE[o.src?.rarity] || couleur; }
        if (o && !c.ancien) M.P.objets.unshift(...M.P.objets.splice(M.P.objets.indexOf(o), 1));       // le nouveau, en haut du sac
        if (o) V.ouverts.add('objets/' + o.nom); if (c.ancien && c.ancien !== c.nom) M.P.favoris = M.P.favoris.map(id => ['objets/', 'attaques/'].map(p => id === p + c.ancien ? p + c.nom : '').find(Boolean) || id);
        M.outils.annoncer(c.ancien ? `${c.nom} modifié` : `${c.nom} est prêt`, null, `Il est ${c.ou}.`);
    };

    // ---------- Ce qu'un objet a de magique, sous sa description ----------
    const REVIENT = { short: 'après un repos court', long: 'après un repos long', dawn: 'à l’aube' };
    M.magieObjet = (o) => { const s = o.src || {}, l = [s.rarity && 'Objet ' + s.rarity, s.attunement && (o.harmo ? 'tu y es lié' : 'il faut s’y lier')].filter(Boolean).join(', '), a = s.arme;
        return `${a ? `<p>Dégâts : ${esc(dire(a))}</p>` : ''}${l ? `<p class="pale">${esc(l)}</p>` : ''}${[s.abilities || []].flat().filter(p => p?.name).map(p => `<p class="recit"><b>${esc(p.name)}</b>${p.chargesMax ? ` <span class="pale">(${esc(p.chargesMax)} fois${REVIENT[p.recharge] ? ', ' + REVIENT[p.recharge] : ''})</span>` : ''}${p.desc ? ` : ${M.relier(p.desc)}` : ''}</p>`).join('')}`; };
    document.addEventListener('click', (e) => { const d = e.target.closest('button')?.dataset; if (d?.refaire) M.creer({ [d.refaire]: +d.i }); });
})();
