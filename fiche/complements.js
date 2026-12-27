// Ce que la vraie fiche a en plus de la maquette : attaques et sorts complets, repos selon les réglages, armure, notes, maîtrises, menu et options.
(function () {
    const { esc, V, signe, val, bouton } = M, F = window.FICHE;
    const bloc = (titre, contenu, action = '') => `<section class="bloc"><h2>${titre}</h2>${action ? `<span class="action">${action}</span>` : ''}${contenu}</section>`;
    const ent = (v, d = 0) => { const n = parseInt(v, 10); return isNaN(n) ? d : n; };

    // ---------- Attaques et sorts ----------
    M.aDegats = (a) => /\d/.test(a.de + a.autres);
    M.direDegats = (a, i) => { const p = val('degats:' + i).total; return [a.de + (p ? ' ' + signe(p) : ''), ...a.autres.split(/[,;]/).map(x => x.trim()).filter(Boolean)].filter(Boolean).join(' + '); };
    M.noteAttaque = (a) => [a.type, a.portee, a.props.toLowerCase(), a.genre === 'save' && a.sauve ? 'sauvegarde : ' + (M.CARACS.find(c => c[0] === a.sauve)?.[1] || a.sauve) : ''].filter(Boolean).join(', ');
    /** Lance tous les dés d'une attaque : les siens, puis ses dégâts en plus. */
    M.lancerDegats = (i, sans) => {
        const a = M.P.attaques[i], v = sans ? M.sansModificateur(a, val('degats:' + i)) : val('degats:' + i), f = a.de.replace(/\s/g, '').toLowerCase().match(/^(\d*)d(\d+)([+-]\d+)?$/), des = f ? Array.from({ length: Math.min(100, +f[1] || 1) }, () => M.outils.de(+f[2])) : [], fixe = f ? +f[3] || 0 : ent(a.de);
        const parts = [...(fixe ? [['Dégâts fixes', fixe]] : []), ...(v.fixe ? [['Total imposé', v.total]] : v.parts)], dit = [`${des.join(' + ')}${fixe ? ' ' + signe(fixe) : ''}${v.total ? ' ' + signe(v.total) : ''} ${a.type}`.trim()];
        a.autres.split(/[,;]/).forEach(x => { const m = x.trim().match(/^(\d*)d(\d+)([+-]\d+)?\s*(.*)$/i); if (!m) { const n = x.trim().match(/^(\d+)\s*(.*)$/); if (n) { parts.push([n[2] || 'En plus', +n[1]]); dit.push(`${n[1]} ${n[2]}`); } return; } const l = Array.from({ length: Math.min(100, +m[1] || 1) }, () => M.outils.de(+m[2])), t = l.reduce((s, n) => s + n, +m[3] || 0); parts.push([m[4] || 'En plus', t]); dit.push(`${l.join(' + ')}${m[3] ? ' ' + m[3] : ''} ${m[4]}`.trim()); });
        const total = Math.max(0, des.reduce((s, n) => s + n, 0) + parts.reduce((s, p) => s + p[1], 0));
        M.outils.annoncer(a.nom + ', dégâts', total, dit.join(', ')); Object.assign(V.dernier, { faces: f ? +f[2] : 0, des, parts });
    };
    M.jetsSort = (s) => { const l = [], { degats, mot } = M.desSort(s);
        if (s.genre === 'attack') l.push(`<button type="button" class="de" data-jet="${esc(s.nom)}, toucher" data-cle="sortatt" data-type="attaque"><small>Toucher</small> ${signe(val('sortatt').total)}</button>`);
        if (/\d/.test(degats)) l.push(`<button type="button" class="de" data-formule="${esc(degats)}" data-nom="${esc(s.nom)}"><small>${s.type ? 'Dégâts' : 'Effet'}${mot}</small> ${esc(degats)} ${esc(s.type)}</button>`);
        return `${s.genre === 'save' && s.sauve ? `<p class="pale">Sauvegarde de ${M.CARACS.find(c => c[0] === s.sauve)?.[1] || esc(s.sauve)}, DD ${val('sortdd').total}.</p>` : ''}${l.length ? `<div class="choix">${l.join('')}</div>` : ''}`; };
    M.attaquesCompagnon = (c) => { const l = [c.src?.attacks || []].flat(); l[0] = Object.assign({}, l[0], { bonus: c.toucher, dmg: c.de }); if (!c.de && !+c.toucher && l.length < 2) return '';
        return l.map((a, j) => { const nom = `${c.nom}, ${String(a.name || 'attaque').toLowerCase()}`, b = ent(String(a.bonus).replace('−', '-')); return `${l.length > 1 ? `<span class="nom">${esc(a.name || 'Attaque')}</span>` : ''}<button type="button" class="de" data-formule="1d20${b < 0 ? b : '+' + b}" data-attaque="1" data-nom="${esc(nom)}"><small>Toucher</small> ${signe(b)}</button>${/\d/.test(a.dmg || '') ? `<button type="button" class="de" data-formule="${esc(a.dmg)}" data-nom="${esc(nom)}, dégâts"><small>Dégâts</small> ${esc(a.dmg)}</button>` : ''}`; }).join(''); };

    // ---------- Se reposer : chaque réserve revient selon ses propres réglages ----------
    M.recuperer = (repos) => {
        const P = M.P, court = repos === 'court', dit = [];
        const combien = (s, mode, max) => { const c = court || mode === 'court', t = c ? s?.shortType : s?.longType; return !t || t === 'all' ? max : ent(c ? s.shortAmount : s.longAmount, 1); };
        P.capacites.forEach(c => { if (!+c.max || !c.repos || (court && c.repos === 'long')) return; const a = c.actuel; c.actuel = Math.min(c.max, a + (court && c.repos === 'court ou long' && +c.src?.auto?.courtRend || combien(c.res, c.repos, c.max))); if (c.actuel > a) dit.push(c.nom); });
        P.emp.forEach((x, i) => { const s = P.empSrc[i], m = s.regenMode || 'long'; if (!x[1] || m === 'none' || (court && m !== 'short_long')) return; x[1] = Math.max(0, x[1] - combien(s, m === 'short_long' ? 'court ou long' : 'long', x[0])); if (!dit.includes('emplacements de sorts')) dit.push('emplacements de sorts'); });
        [...P.objets, ...P.attaques].forEach(o => { if (!+o.chargesMax || !o.recharge || (court && o.recharge !== 'court') || +o.charges >= +o.chargesMax) return; const m = String(o.src?.rechargeDice || '').replace(/\s/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$/i), n = m ? Array.from({ length: +m[1] || 1 }, () => 1 + Math.floor(Math.random() * +m[2])).reduce((s, y) => s + y, +m[3] || 0) : ent(o.src?.rechargeDice, +o.chargesMax) || +o.chargesMax; o.charges = Math.min(+o.chargesMax, +o.charges + n); dit.push(o.nom); });
        return dit.length ? `De retour : ${dit.slice(0, 4).join(', ')}${dit.length > 4 ? `, et ${dit.length - 4} autres` : ''}.` : '';
    };

    // ---------- Les blocs qui changent ----------
    const B = M.BLOCS;
    B.notes = ['Notes', () => bloc('Notes', M.P.notesListe.map((n, i) => `<div class="rang quete"><span class="milieu"><span class="nom">${esc(n.nom)}</span>${n.desc ? `<br><span class="pale recit">${esc(n.desc)}</span>` : ''}</span><button type="button" class="crayon" data-fiche="notesListe" data-i="${i}" aria-label="Modifier ${esc(n.nom)}">${M.dessin('crayon')}</button></div>`).join('') || '<p class="pale">Aucune note pour l’instant.</p>', bouton('data-fiche="notesListe" data-i="-1"', 'Ajouter'))];
    const vide = (t) => esc(t) || '<span class="pale">rien de noté</span>';
    B.maitrises = ['Maîtrises', () => { const P = M.P, l = Object.entries(F.MAITRISES).filter(([k]) => P.mait[k]).map(x => x[1].toLowerCase()); return bloc('Maîtrises', `<p>Armes et armures : ${vide(l.join(', '))}</p><p>Outils : ${vide(P.outils)}</p>`, bouton('data-c="maitrises"', 'Écrire')); }];
    B.resistances = ['Résistances', () => { const r = M.P.res; return bloc('Résistances et immunités', [['resist', 'Résistances'], ['immune', 'Immunités'], ['vulnerable', 'Vulnérabilités']].filter(([k]) => r[k]).map(([k, t]) => `<p>${t} : ${esc(r[k])}</p>`).join('') || '<p class="pale">Rien d’écrit.</p>', bouton('data-c="resistances"', 'Écrire')); }];

    // ---------- Mon armure ----------
    const GENRES = [['light', 'Légère'], ['medium', 'Intermédiaire'], ['heavy', 'Lourde'], ['shield', 'Bouclier']];
    const SANS = [['base', 'Rien de spécial'], ['barbarian', 'Défense du barbare'], ['monk', 'Défense du moine'], ['sorcerer', 'Dextérité et Charisme'], ['bard', 'Dextérité et Charisme, sans bouclier'], ['custom', 'Une autre base']];
    // Nom, genre, classe d'armure, dextérité au plus, force demandée, gêne la discrétion : les armures du SRD.
    const JEU = [['Matelassée', 'light', 11, null, 0, 1], ['Cuir', 'light', 11], ['Cuir clouté', 'light', 12], ['Peaux', 'medium', 12, 2], ['Chemise de mailles', 'medium', 13, 2], ['Écailles', 'medium', 14, 2, 0, 1], ['Cuirasse', 'medium', 14, 2], ['Demi-plate', 'medium', 15, 2, 0, 1], ['Broigne', 'heavy', 14, null, 0, 1], ['Cotte de mailles', 'heavy', 16, null, 13, 1], ['Clibanion', 'heavy', 17, null, 15, 1], ['Harnois', 'heavy', 18, null, 15, 1], ['Bouclier', 'shield', 2]];
    function armure(garde) {
        const { ouvrir, champ, rouvrir } = M.outils, P = M.P, d = P.armure = Object.assign({ unarmored: 'base', customBase: 13, misc: [], armors: [] }, P.armure); const l = d.armors = d.armors || [];
        ouvrir('Mon armure', `<div class="repos-tete"><b class="total">${val('ca').total}</b><p>de classe d’armure<br><span class="pale">${esc(val('ca').parts.map(([t, n], i) => `${t} ${i ? signe(n) : n}`).join(', '))}</span></p></div>
            <label class="case-oui"><input type="checkbox" data-ca="auto"${d.auto ? ' checked' : ''}>La fiche calcule ma classe d’armure</label>
            ${l.map((a, i) => `<div class="ligne range"><span><span class="nom">${esc(a.name) || 'Armure'}</span><br><span class="pale">${(GENRES.find(g => g[0] === a.kind) || ['', ''])[1]}, ${a.kind === 'shield' ? '+' : ''}${ent(a.base)}${a.isMagic && ent(a.magic) ? `, magie ${signe(ent(a.magic))}` : ''}</span></span><span class="gestes"><label class="case-oui"><input type="checkbox" data-ca="${i}"${a.equipped ? ' checked' : ''}>Portée</label><button type="button" data-ca-oter="${i}" aria-label="Enlever ${esc(a.name)}">×</button></span></div>`).join('') || '<p class="pale">Aucune armure notée.</p>'}
            <h3>En ajouter une</h3><div class="choix">${JEU.map((a, i) => `<button type="button" class="puce" data-ca-jeu="${i}">${a[0]}</button>`).join('')}</div>
            <div class="grille">${champ(['ca-nom', 'Ou la tienne : son nom'], {})}${champ(['ca-genre', 'Son genre', 'choix', GENRES], {})}${champ(['ca-base', 'Sa classe d’armure', 'number', 'min="0"'], {})}${champ(['ca-magie', 'Bonus magique', 'number'], {})}</div>${bouton('data-ca-jeu="mienne"', 'Ajouter la mienne', 'bb-btn')}
            <h3>Sans armure</h3><div class="grille">${champ(['ca-sans', 'Ma défense', 'choix', SANS], { 'ca-sans': d.unarmored })}${d.unarmored === 'custom' ? champ(['ca-libre', 'Sa base', 'number'], { 'ca-libre': d.customBase }) : ''}</div>`, { garder: 'Terminé', fermer: 'Tout annuler' });
        if (garde) rouvrir(garde); M.dessiner();
    }
    const refaire = () => armure(M.outils.avantFen());
    function porter(a, oui) { const l = M.P.armure.armors; if (oui) l.forEach(x => { if ((x.kind === 'shield') === (a.kind === 'shield')) x.equipped = false; }); a.equipped = oui; }

    // ---------- Quitter la fiche, imprimer, exporter ---------- (le menu est dans menu.js)
    const partir = (ou) => { F.garder(); location.href = ou; };
    M.dessinerAccueil = () => { localStorage.removeItem('dnd-active-char'); partir('../index.html'); };

    const C = {
        accueil: () => M.dessinerAccueil(), niveau: () => M.atelier('niveau'),
        papier: () => M.atelier('imprimer'), cartes: () => M.atelier('cartes'), exporter: () => M.atelier('exporter'), importer: () => M.atelier('importer'), armure: () => { const g = document.getElementById('fenetre').open && document.getElementById('calcul') ? M.outils.avantFen() : ''; armure(g); },
        secours: () => { const c = F.copie(); M.outils.ouvrir('Revenir à la copie de secours ?', `<p>Ce personnage redevient comme il était le ${new Date(c.jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}, avant ta première modification ici. Ce que tu as changé depuis est perdu.</p>`, { garder: 'Revenir à cette copie', valider: () => setTimeout(F.restaurer) }); },
        magie: () => M.outils.ouvrir('Mes sorts se lancent avec', M.outils.champ(['magie', 'Caractéristique', 'choix', [['', 'Aucune'], ...M.CARACS.map(c => [c[0], c[1]])]], M.P), { valider: (f) => { M.P.magie = f.magie; if (f.magie) { delete M.P.fixe.sortdd; delete M.P.fixe.sortatt; } } }),
        maitrises: () => M.outils.ouvrir('Maîtrises', `<div class="cocher">${Object.entries(F.MAITRISES).map(([k, t]) => M.outils.champ(['m-' + k, t, 'oui'], { ['m-' + k]: M.P.mait[k] })).join('')}</div>${M.outils.champ(['outils', 'Outils', 'long'], M.P)}`, { valider: (f) => { Object.keys(F.MAITRISES).forEach(k => { M.P.mait[k] = f['m-' + k]; }); M.P.outils = f.outils; } }),
        resistances: () => M.outils.ouvrir('Résistances et immunités', [['resist', 'Résistances'], ['immune', 'Immunités'], ['vulnerable', 'Vulnérabilités']].map(([k, t]) => M.outils.champ([k, t, 'text', 'placeholder="feu, froid, contondant"'], M.P.res)).join(''), { valider: (f) => { Object.assign(M.P.res, f); } })
    };
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d) return;
        if (d.h === 'accueil') return M.dessinerAccueil(); if (d.c) return C[d.c]?.();
        if (d.caOter) { M.P.armure.armors.splice(+d.caOter, 1); return refaire(); }
        if (d.caJeu) {
            const f = new FormData(document.querySelector('#fenetre form')), m = d.caJeu === 'mienne', a = m ? [f.get('ca-nom').trim(), f.get('ca-genre'), ent(f.get('ca-base'), f.get('ca-genre') === 'shield' ? 2 : 11), f.get('ca-genre') === 'medium' ? 2 : null] : JEU[+d.caJeu], magie = m ? ent(f.get('ca-magie')) : 0;
            const x = { id: 'arm-' + Date.now().toString(36), name: a[0] || 'Mon armure', kind: a[1], base: a[2], dexMax: a[3] ?? null, isMagic: !!magie, magic: magie, equipped: false, strMin: a[4] || 0, stealthDis: !!a[5] }; M.P.armure.armors.push(x); M.P.armure.auto = true; porter(x, true); return refaire();
        }
    });
    document.addEventListener('change', (e) => {
        const k = e.target.dataset?.ca, n = e.target.name, d = M.P.armure; if (k === 'auto') d.auto = e.target.checked; else if (k !== undefined) { porter(d.armors[+k], e.target.checked); d.auto = true; } else if (n === 'ca-sans') d.unarmored = e.target.value; else if (n === 'ca-libre') d.customBase = ent(e.target.value, 10); else return;
        refaire();
    });

    // ---------- Ouvrir la fiche ----------
    const dessiner = M.dessiner; M.dessiner = () => { dessiner(); F.bientot(); };
    M.demarrer = () => {
        M.appliquerReglages(); if (M.coteMJ) return M.demarrerMJ(); if (!F.ouvrir()) { location.replace('../index.html'); return; }
        // L'accueil propose de reprendre le dernier personnage ouvert.
        try { const m = JSON.parse(localStorage.getItem('dnd-char-meta') || '{}') || {}; m[F.id] = Object.assign({}, m[F.id], { lastOpened: Date.now() }); localStorage.setItem('dnd-char-meta', JSON.stringify(m)); } catch { /* tant pis */ }
        localStorage.setItem('dnd-active-char', F.id); document.title = `${M.P.nom}, Bones & Blades`; V.jets = M.H.jets.slice(0, 3); M.dessiner(); M.reprendre(); M.H.jets.length || (V.jets = []); setTimeout(M.demanderDons, 900);
    };
})();
