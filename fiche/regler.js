// Les capacités se règlent toutes seules : ../capacites-auto.js lit leur texte, ici on remplit la fiche.
// Utilisations et repos, résistances, compétences, maîtrises, sorts… Chaque capacité retient ce qu'elle a donné (src.auto) :
// ce que le joueur a changé à la main n'est jamais repris, et ce qui dépend du niveau suit le niveau.
(function () {
    const { esc, V } = M, A = window.CapacitesAuto, F = window.FICHE, cle = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const edition = () => (M.edition === '5.5e' ? '2024' : '2014'), mod = (k) => Math.floor((M.P.scores[k] - 10) / 2), pb = () => 2 + Math.floor((M.P.niveau - 1) / 4);
    const miens = () => { try { return (JSON.parse(localStorage.getItem('dnd-homebrew')) || {}).spells || []; } catch { return []; } };

    // ---------- Lire, une seule fois par texte ----------
    const lus = new Map();
    const lire = M.lireCapacite = (c) => { const o = c.src?.auto?.option || '', k = [c.nom, M.P.niveau, o, c.desc].join('\u0000'); if (!lus.has(k)) { if (lus.size > 400) lus.clear(); lus.set(k, A.lire(c.nom, c.desc, M.P.niveau, o)); } return lus.get(k); };
    /** Le choix (le dragon…) dont dépend cette capacité : le sien, celui du trait qu'elle cite, ou le seul qui existe. */
    function option(c) {
        if (lire(c).option) return lire(c); const l = M.P.capacites.filter(x => x !== c && x.src?.auto?.option && lire(x).option?.type);
        const x = l.find(y => cle(c.desc).includes(cle(y.nom))) || (l.length === 1 ? l[0] : null); return x ? lire(x) : null;
    }
    const combien = (f) => f.n || Math.max(1, f.pb ? pb() : mod(f.mod));

    // ---------- Ce qu'une capacité donne : ajouter (vrai si ça manquait), retirer ----------
    const liste = (t) => String(t || '').split(/[,;]/).map(x => x.trim()).filter(Boolean);
    const texte = (o, k, dit) => ({ mettre: (v) => { const l = liste(o()[k]); if (l.some(x => cle(x) === cle(v))) return false; o()[k] = [...l, v].join(', '); return true; }, oter: (v) => { o()[k] = liste(o()[k]).filter(x => cle(x) !== cle(v)).join(', '); }, dit });
    const DONS = {
        resist: texte(() => M.P.res, 'resist', (v) => 'résistance : ' + v), immune: texte(() => M.P.res, 'immune', (v) => 'immunité : ' + v), outils: texte(() => M.P, 'outils', (v) => v),
        comp: { mettre: (v) => { if (M.P.comps[v]) return false; M.P.comps[v] = 1; return true; }, oter: (v) => { if (M.P.comps[v] === 1) M.P.comps[v] = 0; }, dit: (v) => v },
        mait: { mettre: (v) => { if (M.P.mait[v]) return false; M.P.mait[v] = true; return true; }, oter: (v) => { M.P.mait[v] = false; }, dit: (v) => F.MAITRISES[v].toLowerCase() },
        vitesse: { mettre: (v, c) => { const avant = M.P.base.vitesse ?? 9; if (M.P.unite === 'ft' || avant >= +v) return false; c.src.auto.vitesse = avant; M.P.base.vitesse = +v; return true; }, oter: (v, c) => { if (M.P.base.vitesse === +v) M.P.base.vitesse = c.src.auto.vitesse ?? 9; }, dit: (v) => `vitesse de ${v.replace('.', ',')} m` },
        plus: { mettre: (v, c) => { if (M.P.unite === 'ft' || M.P.bonus.some(b => b.nom === c.nom)) return false; M.P.bonus.push({ nom: c.nom, cibles: ['vitesse'], valeur: +v, on: true }); return true; }, oter: (v, c) => { M.P.bonus = M.P.bonus.filter(b => b.nom !== c.nom); }, dit: (v) => `vitesse + ${v.replace('.', ',')} m` },
        magie: { mettre: (v) => { if (M.P.magie) return false; M.P.magie = v; return true; }, oter: (v) => { if (M.P.magie === v) M.P.magie = ''; }, dit: (v) => 'incantation : ' + M.nomCarac(v) },
        sort: { mettre: (v) => { if (M.P.sorts.some(s => cle(s.nom) === cle(v))) return false; const s = miens().find(x => x.name === v); if (!s) return false; const x = F.enLigne('sorts', window.SortsNiveaux.versFiche(s)); x.toujours = true; M.P.sorts.push(x); return true; }, oter: (v) => { M.P.sorts = M.P.sorts.filter(s => cle(s.nom) !== cle(v)); }, dit: (v) => 'sort ' + v }
    };
    /** Les sorts de « Mon contenu » cités dans les phrases qui en donnent. */
    function sorts(r) {
        if (!r.textes.length) return []; const l = miens().filter(s => s?.name && (!s.edition || s.edition === edition())); if (!l.length) return [];
        const trouve = window.LiensTextes.lecteur(l.map((s, i) => ({ cat: 'spells', id: i, nom: s.name })));
        return [...new Set(r.textes.flatMap(t => trouve(t, { quoi: 'spells' })).map(x => l[x.id].name))];
    }
    function voulu(c, r) {
        const o = option(c), resist = r.resist.concat(r.resistDe && !r.resist.length && o?.option?.type ? [o.option.type] : []);
        return [...resist.map(v => ['resist', v]), ...r.immune.map(v => ['immune', v]), ...r.comps.map(v => ['comp', v]), ...(r.armures || []).map(v => ['mait', v]), ...(r.outils || []).map(v => ['outils', v]),
            ...(c.type === 'espece' && r.vitesse ? [['vitesse', String(r.vitesse)]] : []), ...(c.type === 'espece' && r.vitessePlus ? [['plus', String(r.vitessePlus)]] : []), ...(r.magie ? [['magie', r.magie]] : []), ...sorts(r).map(v => ['sort', v])];
    }

    /** Une capacité, remise d'accord avec son texte. Rend ce qui a changé, en mots. */
    function suivre(c) {
        const r = lire(c), dit = [], a = c.src.auto || (c.src.auto = { mis: {} }), P = M.P; a.mis = a.mis || {};
        const max = r.fois ? combien(r.fois) : 0;
        if (max && a.max !== max) {
            if (a.max == null ? !+c.max : +c.max === a.max) {
                const avant = +c.max || 0; c.actuel = avant ? Math.max(0, Math.min(max, +c.actuel + max - avant)) : max; c.max = max; dit.push(`${max} utilisation${max > 1 ? 's' : ''}${avant ? '' : ', repos ' + r.repos}`);
                if (!avant) { c.repos = r.repos; if (r.courtRend) a.courtRend = r.courtRend; }
            }
            a.max = max;
        }
        const veut = voulu(c, r), cles = veut.map(x => x.join('/'));
        Object.keys(a.mis).filter(k => !cles.includes(k) && !k.startsWith('sort/')).forEach(k => { retirer(c, k); delete a.mis[k]; });
        veut.forEach(([k, v]) => { const id = k + '/' + v; if (id in a.mis) return; a.mis[id] = DONS[k].mettre(v, c) ? 1 : 0; if (a.mis[id]) dit.push(DONS[k].dit(v)); });
        // Un point de vie par niveau : seulement pour un trait reçu ici, les autres l'ont déjà compté.
        if (r.pv && (c.src.neuf || a.pv)) { const n = P.niveau - (a.pv || 0); if (n > 0) { P.base.pvmax = (+P.base.pvmax || 0) + n; P.pv += n; a.pv = P.niveau; dit.push(`+ ${n} PV maximum`); } }
        // Les choix : demandés d'eux-mêmes pour un trait qui arrive, ou quand une résistance en dépend.
        if (c.type === 'espece' && !a.vu) { a.vu = true; if (r.choix.some(x => !x.option || !a.option) && !c.src.choixFaits && (c.src.neuf || r.choix.some(x => x.option))) c.src.aChoisir = true; }
        delete c.src.neuf; return dit;
    }
    function retirer(c, id) { if (!c.src.auto.mis[id]) return; const i = id.indexOf('/'); DONS[id.slice(0, i)].oter(id.slice(i + 1), c); }
    /** Une capacité s'en va : ce qu'elle avait donné part avec elle, sauf si une autre le donne aussi. */
    M.oublierCapacite = (c) => {
        const a = c.src?.auto; if (!a) return; const ailleurs = M.P.capacites.filter(x => x !== c && x.src?.auto?.mis);
        Object.keys(a.mis || {}).forEach(id => { const x = a.mis[id] && ailleurs.find(y => id in y.src.auto.mis); if (x) x.src.auto.mis[id] = 1; else retirer(c, id); });
        if (a.pv) { M.P.base.pvmax -= a.pv; M.P.pv = Math.max(1, M.P.pv - a.pv); }
    };

    let vu = null;      // le dernier message déjà affiché
    /** Toute la fiche. La première fois qu'une capacité est lue, un mot le dit, et « Annuler » rend tout comme avant. */
    M.regler = () => {
        const P = M.P; if (M.coteMJ || V.mj || V.lecture || V.ecran === 'accueil' || !P?.capacites) return;
        const l = P.capacites.filter(c => !c.seule && c.desc); if (!l.length) return;
        const avant = M.outils.copie(), dits = [];
        l.forEach(c => { if (!c.src) c.src = { name: '', type: 'class', level: '', desc: '', pinned: false }; const d = suivre(c); if (d.length) dits.push(`${c.nom} (${d.join(', ')})`); });
        if (!dits.length) return;
        const texteDit = dits.slice(0, 4).join(', ') + (dits.length > 4 ? `, et ${dits.length - 4} autres` : '') + '.';
        // Un geste vient de se faire (une espèce prise, un choix) : c'est lui qu'« Annuler » défait, en entier.
        if (V.avant && V.dernier && V.dernier !== vu) { V.dernier.detail = [V.dernier.detail, texteDit].filter(Boolean).join(' '); return; }
        // « Annuler » : la fiche d'avant, mais ces capacités sont lues, pour ne pas tout remettre aussitôt.
        const a = JSON.parse(avant); a.capacites.forEach((c, i) => {
            const s = P.capacites[i].src, vieux = c.src?.auto || {}; if (!s?.auto) return; c.src = JSON.parse(JSON.stringify(s));
            Object.keys(c.src.auto.mis).forEach(k => { c.src.auto.mis[k] = vieux.mis?.[k] || 0; }); if (!vieux.pv) delete c.src.auto.pv;
        });
        M.outils.annoncer('Réglé d’après le texte', null, texteDit, JSON.stringify(a));
    };
    const dessiner = M.dessiner; M.dessiner = () => { M.regler(); vu = V.dernier; dessiner(); };

    // ---------- Les choix d'un trait : la même fenêtre que pour un don (dons.js) ----------
    /** Ce que ce trait laisse choisir, sous la forme d'un don. `encore` : changer un choix déjà fait. */
    M.choixTrait = (c, encore) => {
        if (c.type !== 'espece' || !c.desc || !c.src) return null; const r = lire(c); let l = r.choix.filter(x => encore || !x.option || !c.src.auto?.option);      // le lignage a pu être pris à la création
        // Le trait dépend d'un dragon, et aucun trait ne laisse le choisir : c'est lui qui le demande.
        if (r.resistDe && !l.some(x => x.option) && !option(c) && /draconi|dragon/.test(cle(c.desc)) && !M.P.capacites.some(x => x !== c && x.type === 'espece' && lire(x).options.length)) l = [{ type: 'autre', nom: 'Ton dragon', nombre: 1, parmi: A.DRAGONS.map(A.direOption), option: true }, ...l];
        if (c.src.choixFaits) l = encore ? l.filter(x => x.option) : []; return l.length ? { name: c.nom, desc: c.desc, choix: l, trait: true } : null;
    };
    /** Un choix vient d'être fait : on retient l'option, et tout ce qui en dépend se remplit au prochain dessin. */
    M.choixRetenu = (c, x, v) => {
        const a = c.src.auto || (c.src.auto = { mis: {} });
        if (x.option) { if (a.option) c.desc = c.desc.replace(a.option, () => v); a.option = v; }
        if (x.magie) { const k = window.Dons.CARACS.find(y => y[1] === v)?.[0]; if (k && !M.P.magie) M.P.magie = k; }
        if (x.don) M.recevoirDon({ nom: v, d: window.Dons.trouver(M.mesDons(), v) }, { name: c.nom });
    };

    // ---------- À l'écran ----------
    /** Sous le texte : la sauvegarde à annoncer, et les dés à lancer. */
    M.jetsCapacite = (c) => {
        if (!c.desc) return ''; const r = lire(c), o = option(c), sauve = r.sauve || (r.dd && o?.sauve) || '', type = r.desType || (r.desDe && o?.option?.type) || '', des = r.desPb ? `${pb()}d${r.desPb}` : r.lancer ? r.des : '';
        const p = r.dd ? `<p class="pale">Sauvegarde${sauve ? ' de ' + M.nomCarac(sauve) : ''}, DD ${8 + pb() + mod(r.dd)}.</p>` : '';
        return p + (des ? `<div class="choix"><button type="button" class="de" data-formule="${des}" data-nom="${esc(c.nom)}"><small>${r.soin ? 'Soins' : 'Dégâts'}</small> ${des}${type ? ' ' + esc(type) : ''}</button></div>` : '');
    };
    /** Le mot à droite du nom : « feu », « 18 m ». */
    M.motCapacite = (c) => { if (c.type !== 'espece' || !c.desc) return ''; const r = lire(c), o = option(c); return r.option ? r.option.nom : r.resist.concat(r.immune, r.resistDe && o?.option?.type || []).join(', ') || (r.vision ? String(r.vision).replace('.', ',') + ' m' : ''); };
})();
