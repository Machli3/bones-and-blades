// Prendre un don : dans la liste de « Mon contenu », puis faire les choix qu'il demande (../dons.js les connaît). La fiche se met à jour toute seule.
(function () {
    const { esc, V, bouton } = M, D = window.Dons, F = window.FICHE, plat = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const edition = () => (M.edition === '5.5e' ? '2024' : '2014');
    const contenu = (k) => { try { const l = (JSON.parse(localStorage.getItem('dnd-homebrew')) || {})[k]; return Array.isArray(l) ? l.filter(x => x?.name) : []; } catch { return []; } };
    /** Ceux de cette édition d'abord. */
    const rangs = (k) => { const l = contenu(k), autre = (x) => !!x.edition && x.edition !== edition(); return l.sort((a, b) => autre(a) - autre(b) || a.name.localeCompare(b.name, 'fr')); };
    const texte = (d) => [D.ranger({ ...d, desc: [d.desc || []].flat() }).desc].flat().join('\n\n').replace(/<[^>]*>/g, '').trim();
    const carac = (nom) => D.CARACS.find(c => c[1] === nom)?.[0];
    const maximum = (d) => (D.categorie(d) === 'epique' ? 30 : 20);

    // ---------- Les cases à remplir ----------
    /** Les choix, une case par chose à choisir : [choix, numéro, nom de la case]. */
    const cases = (d) => D.choix(d).flatMap((c, i) => Array.from({ length: Math.max(1, Math.min(6, +c.nombre || 1)) }, (_, j) => [c, j, `don-${i}-${j}`]));
    function laCase([c, j, nom], d) {
        const P = M.P, n = +c.nombre || 1, rang = n > 1 ? ` (${j + 1} sur ${n})` : '', liste = (titre, l) => `<label class="champ">${titre}${rang}<select name="${nom}" required>${l.length === 1 ? '' : '<option value="">À choisir</option>'}${l.map(([v, t, non]) => `<option value="${esc(v)}"${non ? ' disabled' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
        const libre = (titre, exemple, propose = []) => `<label class="champ">${titre}${rang}<input name="${nom}" required autocomplete="off" placeholder="${esc(exemple)}"${propose.length ? ` list="l-${nom}"` : ''}></label>${propose.length ? `<datalist id="l-${nom}">${propose.map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}`;
        const parmi = (tout) => { const l = tout.filter(x => (c.parmi || []).some(y => plat(y) === plat(x))); return l.length ? l : tout; };
        if (c.type === 'carac' || c.type === 'caracsauve') return liste('Caractéristique, +1', parmi(D.CARACS.map(x => x[1])).map(x => { const s = P.scores[carac(x)], plein = s >= maximum(d); return [x, `${x} : ${s}${plein ? ', déjà au maximum' : ''}${c.type === 'caracsauve' && P.sauves[carac(x)] ? ', sauvegarde déjà maîtrisée' : ''}`, plein]; }));
        if (c.type === 'comp' || c.type === 'compmieux') return liste('Compétence', parmi(D.COMPS).map(x => { const m = P.comps[x] || 0; return [x, x + (m === 2 ? ', déjà en expertise' : m ? c.type === 'comp' ? ', déjà maîtrisée' : ' : expertise' : ''), m === 2 || (m && c.type === 'comp')]; }));
        if (c.type === 'expertise') return liste('Expertise', parmi(D.COMPS).map(x => { const m = P.comps[x] || 0; return [x, x + (m === 2 ? ', déjà en expertise' : m ? '' : ', pas encore maîtrisée'), m !== 1]; }));
        if (c.type === 'compoutil') return libre('Compétence ou outil', 'Perception, outils de voleur', D.COMPS.filter(x => !P.comps[x]));
        if (c.type === 'outil') return libre('Outil', 'outils de voleur', c.parmi);
        if (c.type === 'langue') return libre('Langue', 'elfique', c.parmi);
        if (c.don) return libre('Don', 'Son nom', rangs('feats').filter(x => D.categorie(x) === 'origine').map(x => x.name));
        if (c.type === 'sort') return libre(+c.niveau ? 'Sort de niveau ' + c.niveau : 'Sort mineur', 'Son nom', rangs('spells').filter(s => (+s.level || 0) === (+c.niveau || 0) && !P.sorts.some(x => x.nom === s.name)).map(s => s.name));
        return (c.parmi || []).length ? liste(esc(c.nom) || 'À choisir', c.parmi.map(x => [x, x])) : libre(esc(c.nom) || 'À choisir', 'Écris ton choix');
    }
    /** Le même choix fait deux fois ? Seule une caractéristique peut l'être (+2). */
    function souci(d, f) {
        const vus = {}; for (const [c, , nom] of cases(d)) {
            const v = plat(f[nom] || ''); if (!v) return 'Il reste un choix à faire.';
            if (!c.type.startsWith('carac')) { const k = c.type + (c.nom || '') + '/' + v; if (vus[k]) return `Tu as choisi « ${f[nom]} » deux fois.`; vus[k] = 1; }
            else { const s = M.P.scores[carac(f[nom])]; vus[v] = (vus[v] || 0) + 1; if (s + vus[v] > maximum(d)) return `${f[nom]} ne peut pas dépasser ${maximum(d)}.`; }
        }
        return '';
    }
    /** Écrit les choix sur la fiche ; rend ce qui a été fait, en mots. */
    function appliquer(d, f) {
        const P = M.P, dit = [], points = {}, ajoute = (k, v) => { P[k] = [String(P[k] || '').trim(), v].filter(Boolean).join(', '); }, avantCon = Math.floor((P.scores.con - 10) / 2);
        cases(d).forEach(([c, , nom]) => {
            const v = String(f[nom]).trim(), comp = D.COMPS.find(x => plat(x) === plat(v));
            if (c.type.startsWith('carac')) { const k = carac(v); P.scores[k] = Math.min(maximum(d), P.scores[k] + 1); points[v] = (points[v] || 0) + 1; if (c.type === 'caracsauve') { P.sauves[k] = 1; if (!dit.includes('sauvegarde de ' + v)) dit.push('sauvegarde de ' + v); } return; }
            if (c.type === 'expertise' || (c.type === 'compmieux' && P.comps[comp])) { P.comps[comp] = 2; dit.push(comp + ' en expertise'); }
            else if (c.type === 'comp' || c.type === 'compmieux' || (c.type === 'compoutil' && comp)) { P.comps[comp] = Math.max(1, P.comps[comp] || 0); dit.push(comp); }
            else if (c.type === 'outil' || c.type === 'compoutil') { ajoute('outils', v); dit.push(v); }
            else if (c.type === 'langue') { ajoute('langues', v); dit.push(v); }
            else if (c.type === 'sort') {
                const s = rangs('spells').find(x => plat(x.name) === plat(v) && (+x.level || 0) === (+c.niveau || 0)), deja = P.sorts.find(x => plat(x.nom) === plat(v));
                const x = deja || F.enLigne('sorts', window.SortsNiveaux.versFiche(s || { name: v, level: +c.niveau || 0, desc: [] })); x.toujours = true; if (!deja) P.sorts.push(x); dit.push('sort ' + x.nom);
            } else dit.push(`${(c.nom || 'choix').replace(/^Ton d/, 'd')} : ${v}`);
        });
        const hausses = Object.entries(points).map(([v, n]) => `${v} +${n}`), con = Math.floor((P.scores.con - 10) / 2) - avantCon;
        return { choisi: [...hausses, ...dit].join(', '), rappel: con > 0 ? `Ta Constitution monte : ajoute ${con * P.niveau} à tes points de vie maximum.` : '' };
    }

    // ---------- La fenêtre ----------
    /** i : le don déjà sur la fiche (montée de niveau, création) ; sans lui, on le prend. */
    function choisir(d, i = -1) {
        const l = cases(d), neuf = i < 0, change = !neuf && !!M.P.capacites[i].src?.choixFaits, avant0 = M.outils.copie(), deux = D.choix(d).some(c => c.type.startsWith('carac') && +c.nombre > 1);
        M.outils.ouvrir(esc(neuf ? d.name : M.P.capacites[i].nom), `<p class="pale">${esc([D.nommer(D.categorie(d)), d.prerequisite && 'Prérequis : ' + d.prerequisite].filter(Boolean).join('. '))}</p>
            ${l.length ? `<h3>${l.length > 1 ? 'Tes choix' : 'Ton choix'}</h3>${deux ? '<p class="pale">Choisis deux fois la même caractéristique pour lui donner +2.</p>' : ''}<div class="grille">${l.map(x => laCase(x, d)).join('')}</div>` : ''}<p id="souci" role="alert"></p>
            ${texte(d) ? `<h3>Ce qu’il fait</h3><p class="recit">${M.relier(texte(d), d.name)}</p>` : ''}`, {
            garder: neuf ? 'Prendre ce don' : 'Garder ces choix', fermer: neuf ? 'Annuler' : 'Plus tard', suite: neuf || change ? '' : `<button type="button" class="bb-lien danger" data-don-fait="${i}">C’est déjà fait</button>`,
            valider: (f) => {
                const non = souci(d, f); if (non) { document.getElementById('souci').textContent = non; return true; }
                const P = M.P, r = appliquer(d, f); if (neuf) { P.capacites.push({ nom: nomLibre(d.name), type: 'don', desc: texte(d), max: 0, actuel: 0, repos: '' }); i = P.capacites.length - 1; }
                const c = P.capacites[i]; if (!c.src) c.src = { name: '', type: 'feat', level: P.niveau, desc: '', pinned: false }; delete c.src.aChoisir; c.src.choixFaits = true;
                cases(d).forEach(([x, , k]) => M.choixRetenu(c, x, String(f[k]).trim()));
                if (r.choisi && !change) c.desc = `Choisi : ${r.choisi}.${c.desc ? '\n\n' + c.desc : ''}`;
                V.ouverts.add('capacites/' + c.nom); M.outils.annoncer(neuf ? `${c.nom} ajouté à tes dons` : c.nom, null, [r.choisi && r.choisi + '.', r.rappel].filter(Boolean).join(' '), avant0); setTimeout(M.demanderDons, 700);
            }
        });
    }
    /** Un don pris deux fois garde ses deux lignes : « Doué », puis « Doué (2) ». */
    const nomLibre = (nom) => { const pris = M.P.capacites.map(c => c.nom); let n = 1, x = nom; while (pris.includes(x)) x = `${nom} (${++n})`; return x; };

    /** Le don que donne un historique : son nom, celui de « Mon contenu » s'il y est, et s'il est déjà sur la fiche. */
    M.donDeHistorique = (h) => {
        const dit = D.donne(h); if (!dit) return null;
        const d = D.trouver(rangs('feats'), dit), precision = (dit.match(/\([^)]*\)/) || [''])[0], nom = d ? d.name + (precision && !d.name.includes('(') ? ' ' + precision : '') : dit;
        return { nom, d, deja: M.P.capacites.some(c => c.type === 'don' && (plat(c.nom) === plat(nom) || (d && !precision && D.trouver([d], c.nom)))) };
    };
    /** Il arrive dans les capacités ; ses choix sont demandés aussitôt après. */
    M.recevoirDon = ({ nom, d }, h) => {
        M.P.capacites.push({ nom, type: 'don', desc: d ? texte(d) : `Don accordé par l’historique ${h.name}.`, max: 0, actuel: 0, repos: '', src: { name: '', type: 'feat', level: M.P.niveau, desc: '', pinned: false, ...(d ? { aChoisir: true } : {}) } });
        V.ouverts.add('capacites/' + nom); setTimeout(M.demanderDons, 600);
    };

    M.prendreDon = () => {
        const l = rangs('feats'); if (!l.length) return M.outils.ouvrirFiche('capacites', -1, { type: 'don' });
        const groupes = [...D.CATEGORIES.filter(c => c[0] !== 'autre'), ['', 'Autres dons']].map(([k, t]) => [t, l.filter(d => { const c = D.categorie(d); return k ? c === k : !c || c === 'autre'; })]).filter(g => g[1].length);
        const pris = (d) => M.P.capacites.some(c => c.type === 'don' && D.trouver([d], c.nom)), ailleurs = (d) => d.edition && d.edition !== edition() && `écrit pour la ${d.edition === '2024' ? '5.5e' : '5e'}`;
        M.outils.ouvrir('Ajouter un don', `${l.length > 8 ? '<input type="search" id="quel-don" placeholder="Son nom" aria-label="Chercher un don" autocomplete="off">' : ''}
            ${groupes.map(([t, ds]) => `<section><h3>${t}</h3><div class="armes-sac">${ds.map(d => `<button type="button" class="arme-sac" data-prendre="${l.indexOf(d)}"><span><b>${esc(d.name)}</b><small>${esc([pris(d) && 'déjà pris', d.prerequisite, ailleurs(d)].filter(Boolean).join(', ')) || D.choix(d).map(D.dire).map(esc).join(' ; ')}</small></span></button>`).join('')}</div></section>`).join('')}
            <h3>Ou un autre</h3><div class="choix">${bouton('data-prendre="main"', 'Écrire le don moi-même', 'bb-btn')}</div>`, { garder: 'Fermer', fermer: '' });
        const corps = document.querySelector('#fenetre .corps-fen');
        corps.oninput = (e) => { if (e.target.id !== 'quel-don') return; const q = plat(e.target.value); corps.querySelectorAll('.arme-sac').forEach(b => { b.hidden = !plat(l[+b.dataset.prendre].name).includes(q); }); corps.querySelectorAll('section').forEach(s => { s.hidden = !s.querySelector('.arme-sac:not([hidden])'); }); };
        corps.onclick = (e) => { const k = e.target.closest('button')?.dataset.prendre; if (!k) return; e.stopPropagation(); if (k === 'main') M.outils.ouvrirFiche('capacites', -1, { type: 'don' }); else choisir(l[+k]); };
    };

    // ---------- Les dons déjà sur la fiche ----------
    M.mesDons = () => rangs('feats');
    const attend = (c) => { if (M.coteMJ) return null; if (c.type === 'espece') return M.choixTrait(c); if ( c.type !== 'don' || !c.src || c.src.choixFaits) return null; const d = D.trouver(rangs('feats'), c.nom); return d && D.choix(d).length ? d : null; };
    /** Le bouton sous un don dont les choix ne sont pas notés. */
    M.choixDon = (c, i) => (attend(c) ? `<p>${bouton(`data-choix-don="${i}"`, 'Faire ses choix', 'bb-btn')}</p>` : !M.coteMJ && M.choixTrait(c, true) ? `<p>${bouton(`data-choix-don="${i}"`, 'Changer ce choix', 'discret')}</p>` : '');
    let tour = 0;
    /** Un don tout juste reçu (niveau, création) demande ses choix sans attendre. */
    M.demanderDons = () => { clearTimeout(tour); if (M.coteMJ) return; const i = M.P.capacites.findIndex(c => c.src?.aChoisir && attend(c)); if (i < 0) return;
        if (document.querySelector('dialog[open]')) tour = setTimeout(M.demanderDons, 500);      // une autre fenêtre est ouverte (nouvelle carte…) : chacun son tour
        else { const d = attend(M.P.capacites[i]); delete M.P.capacites[i].src.aChoisir; choisir(d, i); } };
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.don === 'ajouter') return M.prendreDon();
        if (d.choixDon) { const c = M.P.capacites[+d.choixDon], x = c && (attend(c) || M.choixTrait(c, true)); if (x) choisir(x, +d.choixDon); }
        if (d.donFait) { const c = M.P.capacites[+d.donFait]; delete c.src.aChoisir; c.src.choixFaits = true; M.outils.fermer(); M.dessiner(); }
    });
})();
