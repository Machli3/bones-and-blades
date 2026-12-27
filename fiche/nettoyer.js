// Ce que la nouvelle fiche est seule à garder (« dnd-fiche ») peut venir d'un fichier importé ou de la fiche d'un joueur en ligne.
// On n'en reprend que ce qui a la bonne forme : une donnée abîmée ou piégée est laissée de côté, sans bloquer la page.
(function () {
    const objet = (x) => !!x && typeof x === 'object' && !Array.isArray(x), O = (x) => objet(x) ? x : {}, liste = (x) => Array.isArray(x) ? x : [], mot = (x, n = 20000) => typeof x === 'string' ? x.slice(0, n) : typeof x === 'number' ? String(x) : '', mots = (x) => liste(x).filter(t => typeof t === 'string');
    const nb = (x, d = 0) => x !== '' && x != null && typeof x !== 'object' && Number.isFinite(+x) ? +x : d;
    /** Un objet { nom: valeur } : on garde les entrées dont la valeur passe. */
    const par = (x, f) => Object.fromEntries(Object.entries(O(x)).filter(([k]) => k !== '__proto__').map(([k, v]) => [k, f(v)]).filter(e => e[1] !== undefined));
    const chiffre = (v) => { const n = nb(v, NaN); return Number.isNaN(n) ? undefined : n; };
    const couleur = (c, d) => /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : d, photo = (p) => /^data:image\/[a-z+]+;base64,[\w+/=]+$/.test(p || '') ? p : '';
    const PIECES = ['Platine', 'Or', 'Électrum', 'Argent', 'Cuivre'], VALEUR = /^(demi|pb|mod:(str|dex|con|int|wis|cha))$/;
    const dessinConnu = (n) => typeof n === 'string' && (Object.hasOwn(M.ENCRE_ETATS, n) || Object.hasOwn(M.ENCRE, 'etat-' + n));
    const chose = (x) => ({ image: dessinConnu(x.image) ? x.image : undefined, photo: photo(x.photo) || undefined, couleur: couleur(x.couleur, undefined) });

    /** Une forme de bête : on reprend la bête du jeu qui porte ce nom, jamais celle du fichier. */
    function forme(f) {
        if (!objet(f) || !objet(f.bete) || !['sauvage', 'meta'].includes(f.genre) || !['pv', 'temp', 'temp-sort'].includes(f.mode)) return null;
        const autre = M.edition === '5e' ? '5.5e' : '5e', L = [...M.BETES[M.edition], ...M.BETES[autre]].filter(b => b.nom === f.bete.nom), bete = L.find(b => b.pv === f.bete.pv && b.ca === f.bete.ca) || L[0]; if (!bete) return null;
        return { genre: f.genre, mode: f.mode, bete, prises: mots(f.prises), avant: nb(f.avant), niveau: nb(f.niveau), lune: f.lune === true };
    }
    function page(p) {
        if (!objet(p) || !Array.isArray(p.cols)) return null; const vus = new Set();
        return { nom: mot(p.nom, 40), cols: [0, 1].map(i => mots(p.cols[i]).filter(k => /^[a-z]+$/.test(k) && !(k in {}) && !vus.has(k) && vus.add(k))) };
    }
    M.nettoyerFiche = (x) => {
        const X = O(x), jeu = page(X.page), prepa = objet(X.prepa) ? { oui: !!X.prepa.oui, max: Math.max(0, nb(X.prepa.max)) } : undefined;
        return {
            favoris: mots(X.favoris).filter(k => /^(attaques|sorts|capacites|objets)\//.test(k)), page: jeu || undefined, prepa, forme: forme(X.forme), formePv: X.formePv == null ? null : nb(X.formePv), sceaux: X.sceaux,
            bonus: liste(X.bonus).filter(objet).map(b => ({ nom: mot(b.nom, 200), cibles: mots(b.cibles), valeur: VALEUR.test(b.valeur) ? b.valeur : nb(b.valeur), on: !!b.on })),
            mesEtats: par(X.mesEtats, (e) => objet(e) ? { regle: mot(e.regle), desav: mots(e.desav), couleur: couleur(e.couleur, '#d0a040'), motif: Object.hasOwn(M.EFFETS, e.motif || '') ? e.motif : '', image: dessinConnu(e.image) ? e.image : 'Soleil', photo: photo(e.photo), duree: nb(e.duree) || '' } : undefined),
            tours: par(X.tours, chiffre), tirees: par(X.tirees, chiffre), plus: par(X.plus, chiffre), fixe: par(X.fixe, chiffre), ordreEtats: mots(X.ordreEtats), toujours: mots(X.toujours), bottes: Array.isArray(X.bottes) ? mots(X.bottes).map(t => t.slice(0, 200)) : undefined, objets: par(X.objets, (o) => objet(o) ? chose(o) : undefined),
            docs: liste(X.docs).filter(objet).map(d => ({ nom: mot(d.nom, 200), desc: mot(d.desc), ...chose(d) })),
            mouvements: liste(X.mouvements).filter(objet).map(m => ({ quoi: mot(m.quoi, 200), pieces: Object.fromEntries(PIECES.filter(k => nb(O(m.pieces)[k])).map(k => [k, nb(m.pieces[k])])) }))
        };
    };
})();
