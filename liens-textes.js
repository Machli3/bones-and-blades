// =====================================================
// liens-textes.js — retrouver dans un texte les sorts, dons, états, objets… que le site connaît.
//
// Un nom en plusieurs mots (« boule de feu ») ou un état (« paralysée ») se reconnaît tout seul.
// Un nom d'un seul mot (« bouclier », « chance ») est d'abord un mot courant : il lui faut un indice.
//   « le sort bouclier », « les sorts bouclier, lumière et sommeil », « le don Chance », « Bouclier » entre guillemets,
//   ou une majuscule au milieu d'une phrase.
// Sert à srd-data.js (règles, création) et à fiche/liens.js.
// =====================================================
(function () {
    'use strict';
    const MOT = /[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+(?:-[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9]+)*/g;
    // Le premier l'emporte quand deux fiches ont le même nom.
    const ORDRE = ['conditions', 'spells', 'feats', 'magic-items', 'equipment', 'classes', 'races', 'backgrounds', 'monsters'];
    // Des noms en plusieurs mots qui se disent aussi sans parler du sort ou du don.
    const VAGUES = new Set(['vision dans le noir', 'arme magique', 'objet magique', 'armure magique', 'aide', 'don général', 'style de combat']);
    const sansAccent = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    /** Un mot, sans accord : « Paralysées » → « paralysé ». Les accents comptent (« charme » n'est pas « charmé »), sauf sur l'initiale. */
    function racine(mot) {
        let m = mot.toLowerCase().replace(/œ/g, 'oe');
        m = sansAccent(m[0]) + m.slice(1);
        return m.length < 4 ? m : m.replace(/ée?s?$/, 'é').replace(/[sx]$/, '');
    }
    const mots = (s) => [...String(s).matchAll(MOT)].map(m => ({ r: racine(m[0]), d: m.index, f: m.index + m[0].length }));

    // Ce qui, juste avant un nom, dit de quoi l'on parle.
    const LIAISON = "(?:\\s+(?:mineurs?|rituels?|suivants?|comme|de|du|des|d|le|la|les|l|un|une|niveau|\\d+(?:er|e)?|appeles?|nommes?|parmi|et|ou))*[\\s'’:«\"“(]*$";
    const INDICES = [
        ['spells', new RegExp('\\b(?:sorts?|sortileges?|tours? de magie)' + LIAISON)],
        ['spells', /\b(?:lance[rz]?|lancent|lancant|incante[rz]?)\s+(?:(?:le|la|les)\s+|l['’])?[«"“]?\s*$/],
        ['feats', new RegExp("\\bdons?(?:\\s+(?:d['’]origine|general|epique))?" + LIAISON)],
        ['conditions', new RegExp("\\betats?" + LIAISON)],
        ['classes', new RegExp('\\b(?:sous-)?classes?' + LIAISON)],
        ['classes', /\bsorts?\s+(?:de|du|des)\s+(?:(?:la|le)\s+)?$/],
        ['races', new RegExp('\\b(?:especes?|races?)' + LIAISON)],
        ['backgrounds', new RegExp('\\bhistoriques?' + LIAISON)],
        ['monsters', new RegExp('\\b(?:profils?|bloc de (?:jeu|statistiques))' + LIAISON)],
        ['magic-items', new RegExp('\\bobjets? magiques?' + LIAISON)]
    ];
    const indices = (avant) => { const a = sansAccent(avant.slice(-70)).toLowerCase().split(/[.!?;\n]/).pop(); return INDICES.filter(([, r]) => r.test(a)).map(x => x[0]); };
    const ENTRE = /^\s*(?:\([^)]*\)\s*)?(?:,|;|\/|•|\bet\b|\bou\b|,\s*(?:et|ou)\b)\s*(?:(?:le|la|les|de|du|des)\s+|[ld]['’]\s*)?$/;

    /** entrees : [{ cat, id, nom }]. Rend un lecteur : lire(texte, { sauf, quoi }) → [{ d, f, cat, id, nom }], dans l'ordre. */
    function lecteur(entrees) {
        const parMot = new Map();
        entrees.forEach(e => {
            const nom = String(e.nom || '').replace(/\s*\([^)]*\)/g, '').trim(), m = mots(nom);
            if (!m.length || nom.length < 3 || m.length > 12 || /[,:;/]/.test(nom)) return;
            const cle = m.map(x => x.r).join(' '), l = parMot.get(m[0].r) || parMot.set(m[0].r, new Map()).get(m[0].r);
            const x = l.get(cle) || l.set(cle, { n: m.length, cle, vague: VAGUES.has(nom.toLowerCase()), fiches: [] }).get(cle);
            if (!x.fiches.some(y => y.cat === e.cat)) x.fiches.push({ cat: e.cat, id: e.id, nom });
        });
        const listes = new Map([...parMot].map(([k, l]) => [k, [...l.values()].sort((a, b) => b.n - a.n)]));

        return function lire(texte, { sauf = '', quoi = '' } = {}) {
            const t = String(texte), m = mots(t), vus = [], sien = mots(String(sauf).replace(/\s*\([^)]*\)/g, '')).map(x => x.r).join(' ');
            for (let i = 0; i < m.length; i++) {
                const x = (listes.get(m[i].r) || []).find(x => {
                    if (i + x.n > m.length || m.slice(i, i + x.n).map(y => y.r).join(' ') !== x.cle) return false;
                    for (let k = i + 1; k < i + x.n; k++) if (!/^[\s'’\u00a0]+$/.test(t.slice(m[k - 1].f, m[k].d))) return false;
                    return true;
                });
                if (!x) continue;
                // « une Lumière vive », « la lumière du jour » : c'est l'éclairage, pas le sort Lumière.
                if (x.cle === 'lumière' && /^\s+(?:vive|faible|naturelle|du (?:jour|soleil)|solaire)/i.test(t.slice(m[i].f))) continue;
                const d = m[i].d, f = m[i + x.n - 1].f, avant = t.slice(0, d), dits = quoi ? [quoi] : indices(avant), cats = x.fiches.map(y => y.cat);
                const cite = /[«"“]\s*$/.test(avant) && /^\s*[»"”]/.test(t.slice(f)), majuscule = /^[A-ZÀ-ÖØ-ÞŒ]/.test(t[d]) && /[a-zà-öø-ÿ,'’]\s*$/.test(avant);
                const dit = dits.find(c => cats.includes(c));
                // Seul, sûr : un état, ou un nom en plusieurs mots.
                const sur = !!dit || cite || (cats.includes('conditions') && t.slice(d, f).length >= 5) || ((x.n > 1 || (cats.includes('spells') && x.cle.includes('-'))) && !x.vague)
                    || (majuscule && !x.vague && cats.some(c => c === 'spells' || c === 'feats' || c === 'classes' || c === 'races' || c === 'backgrounds'));
                vus.push({ d, f, x, dit, sur, cats });
                i += x.n - 1;
            }
            // Une liste de sorts se tient : « bouclier, lumière et sommeil ». Un seul sûr, ou trois d'affilée, et tous le sont.
            for (let i = 0; i < vus.length;) {
                let j = i + 1;
                const c = vus[i].cats.includes('spells') ? 'spells' : vus[i].cats.includes('feats') ? 'feats' : '';
                while (c && j < vus.length && vus[j].cats.includes(c) && ENTRE.test(t.slice(vus[j - 1].f, vus[j].d))) j++;
                const suite = vus.slice(i, j);
                if (c && suite.length > 1 && (suite.length > 2 || suite.some(v => v.dit === c || (v.sur && v.x.n > 1)))) suite.forEach(v => { v.sur = true; v.dit = c; });
                i = j;
            }
            const deja = new Set();
            return vus.filter(v => v.sur && v.x.cle !== sien).map(v => {
                const e = v.x.fiches.find(y => y.cat === v.dit) || ORDRE.map(c => v.x.fiches.find(y => y.cat === c)).find(Boolean) || v.x.fiches[0];
                return { d: v.d, f: v.f, cat: e.cat, id: e.id, nom: e.nom };
            }).filter(l => { const k = l.cat + '/' + l.id; return !deja.has(k) && deja.add(k); });      // une fois par paragraphe suffit
        };
    }
    /** Le texte en HTML sûr, chaque nom reconnu passé à lien(l, texteEchappe). */
    function relier(texte, liens, esc, lien) {
        let p = 0, h = '';
        liens.forEach(l => { h += esc(texte.slice(p, l.d)) + lien(l, esc(texte.slice(l.d, l.f))); p = l.f; });
        return h + esc(texte.slice(p));
    }
    window.LiensTextes = { lecteur, relier };
})();
