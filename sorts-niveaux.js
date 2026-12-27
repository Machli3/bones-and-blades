// =====================================================
// sorts-niveaux.js : ce qu'un sort gagne à plus haut niveau
//
// Un « palier » : { quand, effet }.
//   quand  '+1'  à chaque niveau de plus que celui du sort
//          '+2'  tous les deux niveaux de plus
//          5     à partir du niveau 5 (niveau du personnage pour un sort mineur)
//          ''    sans niveau précis
// Le site le garde aussi en texte (« Niveau 5 : 10d6 dégâts »), que ce module sait relire.
// Sert à « Mon contenu » (homebrew.js), à l'ancienne page (script.js) et à la fiche (fiche/sorts.js).
// =====================================================
(function () {
    'use strict';
    /** Sans accents ni majuscules, lettre pour lettre : une position trouvée ici vaut aussi dans le texte d'origine. */
    const plat = (t) => [...t].map(c => (c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')[0] || c).toLowerCase()).join('').replace(/[’`]/g, "'");
    const propre = (t) => { const s = t.replace(/^[\s.,;:)–—-]+|[\s,;:(–—-]+$/g, '').replace(/^(?:et|puis|ou|alors|and)\s+/i, '').trim(); return s && s[0].toUpperCase() + s.slice(1); };
    const TITRE = /(?:^|\n|\. ?)\s*(aux? niveaux? superieurs?|a plus haut niveau|(?:utiliser un )?emplacements? de (?:sort de )?niveaux? superieurs?|amelioration (?:du |de |de ce )?(?:sort mineur|tour de magie)|at higher levels?|using a higher-level spell slot|cantrip upgrade)\s*[.:]\s*/;
    const PAR = /(?:pour|a|par|de) chaque (?:tranche de |groupe de )?((?:deux|2) )?(?:niveaux?|emplacement)|par (?:tranche de )?((?:deux|2) )?niveaux?\b|tous les ((?:deux|2) )niveaux|for (?:each|every) (two )?(?:spell )?(?:slot )?levels?/;
    const RANG = '(?:emplacement(?: de sorts?)? (?:de |du )?|sort (?:de |du |au ))?(?:(?:a partir du |des le |au |du |de |le |les |aux |un )?niveaux? (\\d{1,2})|(?:au |du |le )?(\\d{1,2})(?:er|e|eme) niveau)(?: a \\d{1,2}| ou \\d{1,2}| et \\d{1,2}(?! *:))?(?: ou (?:plus|superieur)s?| et (?:plus|au-dela|superieur)s?)?';

    /** Sépare d'une description son passage « à plus haut niveau », ou les phrases qui en parlent sans titre : { reste, plus }. */
    function extraire(brut) {
        const texte = String(brut || '').normalize('NFC'), p = plat(texte), m = p.match(TITRE);
        if (m) return { reste: texte.slice(0, m.index + (p[m.index] === '.' ? 1 : 0)).trim(), plus: texte.slice(m.index + m[0].length).trim() };
        const l = phrases(texte).filter(s => { const q = plat(s); return /emplacements? (?:de sorts? )?(?:de |du )?(?:niveau|\d)|spell slot of/.test(q) && (PAR.test(q) || /superieur|\bplus\b|niveau \d/.test(q)) || PAR.test(q) && /niveaux? d'emplacement|au-dela d|au-dessus d|superieur a/.test(q) || /niveaux? \d+ \(\d*d\d+/.test(q); });
        return { reste: l.reduce((t, s) => t.replace(s, ''), texte).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), plus: l.join('\n') };
    }
    const phrases = (t) => t.split(/\n+|(?<=[.!?])\s+(?=[A-ZÉÈÀÂÊÎÔÛÇ«]|\d{1,2}(?:er|e) niveau)/).map(s => s.trim()).filter(Boolean);

    /** Les paliers écrits dans un texte. `niveau` : celui du sort. */
    function lire(texte, niveau) {
        const l = [];
        for (const s of phrases(String(texte || ''))) {
            const p = plat(s), avant = l[l.length - 1]; let m;
            if ((m = p.match(/^a plus haut niveau\s*[:.]\s*/))) { l.push({ quand: '', effet: propre(s.slice(m[0].length)) }); continue; }
            // Écrit par le site, ou par quelqu'un qui aime les listes : « Niveau 5 : … », « 5e niveau : … ».
            if ((m = p.match(/^(?:a )?chaque niveau (?:de plus|en plus|supplementaire)\s*:\s*/))) { l.push({ quand: '+1', effet: propre(s.slice(m[0].length)) }); continue; }
            if ((m = p.match(/^tous les (?:deux|2) niveaux(?: de plus)?\s*:\s*/))) { l.push({ quand: '+2', effet: propre(s.slice(m[0].length)) }); continue; }
            if ((m = p.match(/^[-•*]?\s*(?:(?:a partir du |au )?niveau (\d{1,2})|(\d{1,2})(?:er|e|eme)(?: niveau)?)(?: ou (?:plus|superieur))?(?: et (?:plus|\+))?\s*(?::|–|—| - )\s*/))) { l.push({ quand: +(m[1] || m[2]), effet: propre(s.slice(m[0].length)) }); continue; }
            // « … aux niveaux 5 (2d10), 11 (3d10) et 17 (4d10) »
            const listes = [...p.matchAll(/(\d{1,2})(?:er|e|eme)?(?: niveau)? \((\d*d\d+[^)]*)\)/g)];
            if (listes.length) { listes.forEach(x => { const de = x.index + x[0].indexOf('(') + 1; l.push({ quand: +x[1], effet: propre(s.slice(de, de + x[2].length)) }); }); continue; }
            // « … augmentent de 1d6 pour chaque niveau au-delà du 3e »
            if ((m = p.match(PAR))) {
                const deux = m.slice(1).some(Boolean); let d = 0, f = m.index;
                const intro = p.match(/^(?:lorsque|quand|si|en|when|if)\b.*?(?:emplacement|slot|niveau)[^,]*,\s*/); if (intro && intro[0].length < f) d = intro[0].length;
                let effet = propre(s.slice(d, f)); if (!effet) effet = propre(s.slice(f).replace(/^[^,:]*[,:]\s*/, ''));
                l.push({ quand: deux ? '+2' : '+1', effet: effet.replace(/\.$/, '') }); continue;
            }
            // « Avec un emplacement de niveau 5, … ; niveau 7 : … » : chaque niveau et ce qui le suit.
            const refs = [...p.matchAll(new RegExp(RANG, 'g'))].map(x => ({ n: +(x[1] || x[2]), i: x.index, f: x.index + x[0].length })).filter(r => niveau ? r.n > niveau && r.n < 10 : r.n > 1 && r.n < 21);
            if (!refs.length) { if (avant) avant.effet += (/[.!?]$/.test(avant.effet) ? ' ' : '. ') + s; else l.push({ quand: '', effet: propre(s) }); continue; }
            const tete = propre(s.slice(0, refs[0].i).replace(/(?:^|[\s,])(?:(?:si|lorsque|quand)\s[^,]*|avec(?: un)?|en utilisant(?: un)?|à partir d[ue]|au|dès le|un|with a|using a)\s*$/i, ''));
            refs.forEach((r, i) => { const reste = propre(s.slice(r.f, refs[i + 1] ? refs[i + 1].i : undefined).replace(/^\s*(?:\([^)]*\))?\s*[,:]?\s*/, '').replace(/[\s,;]*(?:et|ou|puis|avec(?: un)?|en utilisant(?: un)?|si (?:vous|tu) [^,.;]*|à partir d[ue]|au|un)\s*$/i, '')); l.push({ quand: r.n, effet: reste.length > 2 ? reste : tete }); });
        }
        return l.filter(x => x.effet).map(x => ({ quand: x.quand, effet: x.effet.trim() }));
    }
    const nommer = (q) => q === '' ? 'À plus haut niveau' : q === '+1' ? 'À chaque niveau de plus' : q === '+2' ? 'Tous les 2 niveaux de plus' : 'Niveau ' + q;
    const texte = (paliers) => (paliers || []).filter(x => x.effet).map(x => `${nommer(x.quand)} : ${x.effet.replace(/\s*\n\s*/g, ' ')}`).join('\n');

    // ---------- Le calcul au moment de lancer ----------
    const DES = /(\d*)d(\d+)/i;
    /** « 8d6 » et « 2d6 » font « 10d6 » ; des dés différents s'ajoutent à la suite. */
    function ajouter(formule, n, faces) {
        let fait = false; const f = String(formule).replace(/\s/g, '').replace(/(\d*)d(\d+)/gi, (tout, a, b) => { if (fait || +b !== +faces) return tout; fait = true; return (+a || 1) + n + 'd' + b; });
        return fait ? f : `${f}+${n}d${faces}`;
    }
    const enPlus = (e) => /^\+|\baugmente|supplementaire|\ben plus|\bde plus|\bajoute|increase|\bextra\b/.test(plat(e)) && !/\bpassent? a|\bdeviennent|\bdevient/.test(plat(e));
    /**
     * Un sort lancé à un niveau : ses dés, et ce qu'il gagne.
     * @param sort { niveau, degats, paliers }  @param rang niveau de l'emplacement, ou du personnage pour un sort mineur
     */
    function lancer(sort, rang) {
        const n = +sort.niveau || 0, plus = [], fixes = sort.paliers.filter(x => typeof x.quand === 'number' && x.quand <= rang).sort((a, b) => a.quand - b.quand);
        let degats = sort.degats || '', ajout = null;
        for (const x of fixes) {
            plus.push(`Niveau ${x.quand} : ${x.effet}`);
            const d = x.effet.match(DES); if (!d || !degats) continue;
            if (enPlus(x.effet)) ajout = d; else { ajout = null; degats = (x.effet.match(/\d*d\d+(?:\s*[+-]\s*\d+(?!d))?/i) || [''])[0].replace(/\s/g, ''); }
        }
        if (ajout) degats = ajouter(degats, +ajout[1] || 1, ajout[2]);
        for (const x of sort.paliers.filter(x => typeof x.quand === 'string')) {
            if (!x.quand) { if (n && rang > n) plus.push(x.effet); continue; }
            const fois = n ? Math.floor((rang - n) / +x.quand.slice(1)) : 0; if (fois < 1) continue;
            const d = x.effet.match(DES), compte = d && degats && /^[^,;.]{0,60}\.?$/.test(x.effet);      // « +1d6 dégâts » : déjà dans les dés
            if (!compte) plus.push(fois > 1 ? `${fois} fois : ${x.effet}` : x.effet);
            if (d && degats) degats = ajouter(degats, (+d[1] || 1) * fois, d[2]);
        }
        return { degats, plus };
    }

    /** Une création « sort » → la ligne que garde la fiche. */
    function versFiche(s) {
        const e = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), comp = String(s.components || ''), tete = comp.split('(')[0];
        const c = { v: /\bV\b/.test(tete), s: /\bS\b/.test(tete), m: /\bM\b/.test(tete), mat: (comp.match(/\(([^)]*)\)/) || [])[1] || '' }, desc = [s.desc || []].flat(), t = desc.join(' ');
        const plus = s.paliers && s.paliers.length ? texte(s.paliers) : s.higher_levels || '', dit = s.higher_levels || plus;
        const sauve = t.match(/jet de sauvegarde de (Force|Dextérité|Constitution|Intelligence|Sagesse|Charisme)/i);
        const a = t.match(/(\d+d\d+(?:\s*[+-]\s*\d+)?)\s+(?:points de )?dégâts\s+((?:de |d’|d')\s?\w+|\p{L}+s)/iu), b = !a && t.match(/dégâts\s+((?:de |d’|d')\p{L}+)[^.]*?(\d+d\d+)/iu), soin = !a && !b && t.match(/(?:points de vie|soigne)[^.]*?(\d+d\d+)|(\d+d\d+)[^.]*?points de vie/i);
        return {
            name: s.name || '', level: parseInt(s.level, 10) || 0, rituel: !!s.ritual, time: s.casting_time || '', range: s.range || '',
            duration: (s.concentration && !/concentration/i.test(s.duration || '') ? 'Concentration, ' : '') + (s.duration || ''), comp: c, notes: '', plus,
            desc: desc.map(p => `<p>${e(p)}</p>`).join('') + (dit ? `<p><strong>À plus haut niveau.</strong> ${e(dit).replace(/\n/g, '<br>')}</p>` : ''),
            mode: sauve ? 'save' : /attaque de sort|jet d[’']attaque/i.test(t) ? 'attack' : 'none', saveAbility: sauve ? sauve[1] : '',
            dmg: a ? a[1] : b ? b[2] : soin ? soin[1] || soin[2] : '', dmgType: a ? a[2].trim() : b ? b[1].trim() : ''
        };
    }
    window.SortsNiveaux = { lire, extraire, texte, nommer, lancer, versFiche };
})();
