// =====================================================
// contenu-soin.js — prendre soin de « Mon contenu », sans rien afficher :
//   · la corbeille : une création supprimée se retrouve pendant 30 jours ;
//   · « À vérifier » : ce qui manque ou paraît mal collé ;
//   · le découpage d'un texte où plusieurs fiches se suivent.
// L'affichage est dans contenu-ecrans.js.
// =====================================================
(function () {
    'use strict';
    const HB = () => window.SRD.homebrew;
    const plat = (t) => window.SRD.fold(String(t || '')).trim();
    const lireCle = (k, vide) => { try { return JSON.parse(localStorage.getItem(k)) || vide; } catch (e) { return vide; } };
    const ecrireCle = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

    // ---------- La corbeille ----------
    const CLE = 'bb-corbeille', JOURS = 30, JOUR = 86400000;
    /** Ce qu'elle contient, le plus récent d'abord. Ce qui a plus de 30 jours en sort. */
    function corbeille() {
        const tout = lireCle(CLE, []), l = tout.filter(x => x && x.entree && Date.now() - x.le < JOURS * JOUR);
        if (l.length !== tout.length) ecrireCle(CLE, l);
        return l;
    }
    /** Supprime une création : elle passe à la corbeille. Mémoire pleine : les plus vieilles laissent leur place. */
    function jeter(type, entree) {
        let l = [{ type, entree, le: Date.now() }].concat(corbeille().filter(x => x.type !== type || x.entree.id !== entree.id));
        HB().remove(type, entree.id);
        while (l.length && !ecrireCle(CLE, l)) l = l.slice(0, -1);
    }
    const oublier = (type, id) => ecrireCle(CLE, corbeille().filter(x => x.type !== type || x.entree.id !== id));
    /** Remet une création à sa place, et la sort de la corbeille. */
    function reprendre(type, id, index) {
        const x = corbeille().find(x => x.type === type && x.entree.id === id);
        if (!x) return null;
        if (!HB().get(type, id)) HB().restore(type, x.entree, index == null ? 1e9 : index);
        oublier(type, id);
        return x.entree;
    }
    const reste = (x) => Math.max(1, Math.ceil(JOURS - (Date.now() - x.le) / JOUR));

    // ---------- À vérifier ----------
    const VU = 'bb-contenu-normal';                     // ce que le joueur a dit normal : { "type/id": "les raisons" }
    const vide = (t) => ![t || []].flat().some(x => String(x).trim());
    const memeEdition = (a, b) => !a.edition || !b.edition || a.edition === b.edition;
    function raisons(type, e, liste) {
        const r = [], sous = type === 'subclasses' || type === 'subraces', capacites = e.features || e.traits || [];
        if (/\?\?|\uFFFD/.test(JSON.stringify(e))) r.push('un signe illisible dans le texte');
        if (liste.some(x => x !== e && plat(x.name) === plat(e.name) && memeEdition(x, e) && (!sous || x.parent === e.parent))) r.push('une autre fiche porte le même nom');
        if (sous && (!e.parent || (HB().isPerso(e.parent) && !HB().get(type === 'subclasses' ? 'classes' : 'races', e.parent)))) r.push(type === 'subclasses' ? 'sa classe n’est pas dans ton contenu' : 'sa race n’est pas dans ton contenu');
        if (['spells', 'feats', 'magic-items', 'conditions', 'masteries'].includes(type) && vide(e.desc)) r.push('pas de description');
        if (type === 'spells') [['casting_time', 'temps d’incantation'], ['range', 'portée'], ['duration', 'durée']].forEach(([k, nom]) => { if (vide(e[k])) r.push('pas de ' + nom); });
        if (type === 'classes' && !e.hit_die) r.push('pas de dé de vie');
        if (type === 'races' && vide(e.speed)) r.push('pas de vitesse');
        if (type === 'backgrounds' && vide((e.proficiencies || {}).skills || e.skills)) r.push('pas de compétences');
        if (type === 'monsters') [['ac', 'classe d’armure'], ['hp', 'points de vie']].forEach(([k, nom]) => { if (!e[k]) r.push('pas de ' + nom); });
        if (['classes', 'subclasses', 'races', 'subraces'].includes(type) && !capacites.length) r.push(/class/.test(type) ? 'aucune aptitude' : 'aucun trait');
        // La table des niveaux répète des noms sans texte (« Expertise », « Capacité de sous-classe ») : rien ne manque.
        const racine = (n) => plat(n).replace(/\s*\(.*$|\s+\d+$/g, ''), dites = capacites.filter(c => !vide(c.text)).map(c => racine(c.name));
        const muette = capacites.filter(c => vide(c.text) && vide(c.desc) && !(c.options || []).length && !dites.includes(racine(c.name)) && !/sous-classe|amelioration|faveur epique/.test(plat(c.name)));
        if (muette.length) r.push(`« ${muette[0].name} » n’a pas de texte${muette.length > 1 ? ` (et ${muette.length - 1} autre${muette.length > 2 ? 's' : ''})` : ''}`);
        const haut = Math.max(0, ...capacites.map(c => Number(c.level) || 0));
        if (type === 'subclasses' && haut && haut < 10) r.push(`s’arrête au niveau ${haut} : la suite manque peut-être`);
        return r;
    }
    /** Tout ce qui mérite un coup d'œil : [{ type, e, raisons }]. */
    function aVerifier() {
        const vus = lireCle(VU, {}), out = [];
        HB().TYPES.forEach(({ id: type }) => {
            const liste = HB().list(type), noms = new Map();
            liste.forEach(e => { const k = plat(e.name); noms.set(k, (noms.get(k) || []).concat(e)); });
            liste.forEach(e => { const r = raisons(type, e, noms.get(plat(e.name))); if (r.length && vus[type + '/' + e.id] !== r.join()) out.push({ type, e, raisons: r }); });
        });
        return out;
    }
    const cestNormal = (type, id) => { const x = aVerifier().find(x => x.type === type && x.e.id === id); if (x) ecrireCle(VU, Object.assign(lireCle(VU, {}), { [type + '/' + id]: x.raisons.join() })); };

    // ---------- Plusieurs fiches dans un même texte ----------
    const ECOLE = 'abjuration|divination|enchantement|[ée]vocation|illusion|invocation|n[ée]cromancie|transmutation';
    // La ligne qui suit le nom d'une fiche. Le premier motif qui la trouve au moins deux fois l'emporte.
    const DEBUT = {
        spells: [new RegExp(`^(?=.{5,95}$)(?=.*(?:${ECOLE}))(?=.*(?:niveau|niv\\.?|mineur|tour de magie))(?:sorts?|niveau|niv|tour|${ECOLE})(?![\\p{L}]).*[^.]$`, 'iu')],
        feats: [/^(?:dons? (?:d[’'e] ?origines?|g[ée]n[ée]r|de styles? de combat|[ée]pique)|faveurs? [ée]piques?).{0,110}$/i, /^pr[ée]requis ?:/i],
        'magic-items': [/^(?:arme|armure|anneau|baguette|bâton|objet merveilleux|parchemin|potion|sceptre)(?![\p{L}])[^.]{0,90}(?:courante?|rare|légendaire|artefact|rareté)/iu],
        monsters: [/^(?=.{8,120}$)(?=.*,)(?=.*(?:loyale?|neutre|chaotique|align))(?=.*(?:\b(?:TP|TG|Gig|[PMG])\b|taille|petite?|moyen|grande?|gigantesque)).*[^.]$/i],
        backgrounds: [/^(?:valeurs? de )?caract[ée]ristiques? ?:/i, /^(?:ma[iî]trise des )?comp[ée]tences? ?:/i]
    };
    const TRAIT = /\n[ \t]*(?:-{3,}|={3,}|\*{3,}|_{3,})[ \t]*(?=\n)/;
    /** Coupe un texte en fiches. `bon(morceau)` dit si l'une d'elles se lit. Rend une seule part si tout ne fait qu'une fiche. */
    function decouper(type, texte, bon) {
        const t = '\n' + String(texte).replace(/\r\n?/g, '\n') + '\n', aLaMain = t.split(TRAIT).map(x => x.trim()).filter(Boolean);
        if (aLaMain.length > 1 && aLaMain.every(bon)) return aLaMain;
        const lignes = t.split('\n');
        for (const motif of DEBUT[type] || []) {
            const debuts = [];
            lignes.forEach((l, i) => {
                if (!motif.test(l.trim())) return;
                let n = i - 1;                               // le nom est la ligne d'avant, par-dessus son nom anglais entre crochets
                while (n >= 0 && (!lignes[n].trim() || /^[[(].*[\])]$/.test(lignes[n].trim()))) n--;
                const nom = n >= 0 ? lignes[n].trim() : '';
                if (nom && nom.length < 70 && !/[.;:]$/.test(nom) && n > (debuts.length ? debuts[debuts.length - 1] : -1)) debuts.push(n);
            });
            if (debuts.length > 1) return debuts.map((d, k) => lignes.slice(d, debuts[k + 1]).join('\n').trim());
        }
        return [String(texte)];
    }

    window.ContenuSoin = { corbeille, jeter, oublier, reprendre, reste, aVerifier, cestNormal, decouper };
})();
