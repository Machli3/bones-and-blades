// =====================================================
// equipement-depart.js — lire « Choisissez A ou B : (A) robe, parchemin (10 feuilles), 8 po ; ou (B) 50 po ».
// Le collage, la création de personnage et la fiche s'en servent : un seul endroit pour découper
// les choix, compter les objets et trouver les pièces. La page des règles aussi.
// =====================================================
(function () {
    'use strict';
    /** Pour comparer deux noms : sans accents, sans parenthèses, sans pluriel. */
    const cle = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/’/g, "'")
        .replace(/\s*\(.*?\)/g, '').trim().replace(/([a-z]{2})(?:s|x)(?=[\s,-]|$)/g, '$1');
    const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    const PIECES = '(pc|pa|pe|po|pp)';
    const REPERE = /\(([A-Z])\)\s*/;                          // « (A) »
    const UNITES = 'feuilles?|flasques?|fioles?|flacons?|bouteilles?|jours?|morceaux?|bâtons?|bâtonnets?|pièces?|unités?|exemplaires?|doses?|utilisations?';

    /** Une ligne ou plusieurs → une ligne par choix : ["(A) robe et 8 po", "(B) 50 po"]. */
    function lignes(items) {
        return [].concat(items || []).flatMap(t => {
            // « A) » et « Option A : » valent « (A) ».
            const s = String(t).replace(/(^|[\s;,:])(?:option|choix)\s+([A-Z])\s*[:.)]\s*/gi, (_, a, l) => `${a}(${l.toUpperCase()}) `).replace(/(^|[\s;,:])([A-Z])\)\s*/g, '$1($2) ')
                .replace(/\(([a-e])\)/g, (_, l) => `(${l.toUpperCase()})`);
            if (!REPERE.test(s)) return [s.trim()];
            return s.split(/(?=\([A-Z]\))/).filter(p => /^\([A-Z]\)/.test(p)).map(p => p.trim().replace(/[\s;,.]*(?:\s(?:ou|or))?[\s;,.]*$/, ''));
        }).filter(Boolean);
    }
    /** Coupe aux virgules et au dernier « et », jamais à l'intérieur d'une parenthèse. */
    function couper(texte) {
        const abri = [], s = String(texte).replace(/\([^)]*\)/g, (m) => `\u0001${abri.push(m) - 1}\u0002`);
        return s.replace(/\s+et\s+(?=[^,;]*$)/, ', ').split(/\s*[,;+]\s+|\s*[;+]\s*/)
            .map(x => x.replace(/\u0001(\d+)\u0002/g, (_, i) => abri[i]).trim().replace(/\.$/, '').replace(/^(?:et\s+)?(?:une?|des|du|de la|de l[’']|le|la|les)\s+/i, '')).filter(Boolean);
    }
    /** Les choix : [{ key: 'A', text, parts: ['robe', …] }]. */
    const options = (items) => lignes(items).map((l, i) => {
        const m = l.match(/^\(([A-Z])\)\s*(.*)$/s), text = m ? m[2] : l;
        return { key: m ? m[1] : String.fromCharCode(65 + i), text, parts: couper(text) };
    });
    /** « bourse contenant 15 po » → la bourse et ses pièces ; « parchemin (10 feuilles) » → 10 parchemins. trouver(nom) rend l'objet du jeu, ou null. */
    function lire(parts, trouver) {
        const objets = [], pieces = {}, payer = (n, p) => { const k = p.toLowerCase(); pieces[k] = (pieces[k] || 0) + parseInt(n.replace(/\D/g, ''), 10); };
        parts.forEach(t => {
            const seul = t.match(new RegExp(`^(\\d[\\d\\s\\u00a0\\u202f]*)\\s*${PIECES}$`, 'i'));
            if (seul) return payer(seul[1], seul[2]);
            const dans = t.match(new RegExp(`^(.*?)\\s*(?:contenant|avec|\\()\\s*(\\d[\\d\\s\\u00a0\\u202f]*)\\s*${PIECES}\\)?$`, 'i'));
            if (dans) { payer(dans[2], dans[3]); t = dans[1].trim(); if (!t) return; }
            const q = t.match(/^(\d+)\s+(.+)$/), paquet = !q && t.match(new RegExp(`^(.*?)\\s*\\((\\d+)(?:\\s+(?:${UNITES}))?\\)$`, 'i'));
            const nom = q ? q[2] : paquet ? paquet[1] : t;
            objets.push({ label: maj(nom), qty: q ? +q[1] || 1 : paquet ? +paquet[2] || 1 : 1, srd: trouver(nom) || null });
        });
        return { objets, pieces };
    }
    /** Le poids d'un seul : « Flèches (20) » pèse pour vingt. */
    const lot = (nom) => +(String(nom || '').match(/\((\d+)\)$/) || [])[1] || 1;

    window.EquipementDepart = { cle, lignes, options, lire, lot };
})();
