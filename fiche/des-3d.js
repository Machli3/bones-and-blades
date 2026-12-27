// Les dés du site, en 3D. On retient le clic, les dés roulent, puis la fiche reçoit les nombres qu'ils montrent.
// Si la 3D manque ou traîne, la fiche tire les nombres toute seule : un jet n'est jamais bloqué.
(function () {
    const { V } = M, ici = new URL('des3d/', document.baseURI).href, attendre = (ms) => new Promise(r => setTimeout(r, ms));
    const COULEURS = { noir: ['Noir', '#2b2623'], rouge: ['Rouge', '#a3222b'], bleu: ['Bleu', '#2a4fa0'], vert: ['Vert', '#1f7a4d'], violet: ['Violet', '#6a3796'], ivoire: ['Ivoire', '#e6dabb'] };
    const JEUX = { grimoire: ['Le Grimoire', 1], cartographe: ['Le Cartographe', 1], sceau: ['Le Sceau', 1], relieur: ['Le Relieur', 1], obsidienne: ['L’Obsidienne'], laiton: ['Le Laiton'], os: ['L’Os'], pierre: ['La Pierre levée'], bois: ['L’Olivier'], verre: ['Le Verre'] };
    const QUALITES = { auto: 'Automatique', complet: 'Beaux dés', leger: 'Dés légers', sans: 'Sans 3D' };
    const FACES = [4, 6, 8, 10, 12, 20, 100], TROP = 12;                 // au-delà de douze dés, on ne lit plus rien à l'écran

    // ---------- Ce qu'on a choisi ----------
    let choix = { jeu: 'grimoire', couleur: 'noir', qualite: 'auto' };
    try { const g = JSON.parse(localStorage.getItem('bb-mes-des')); if (g && JEUX[g.jeu] && COULEURS[g.couleur] && QUALITES[g.qualite]) choix = g; } catch { /* rien de gardé */ }
    const theme = (c = choix) => JEUX[c.jeu][1] ? `${c.jeu}-${c.couleur}` : c.jeu;
    /** Automatique : dés légers sur téléphone et petit ordinateur, et pas de 3D si l'appareil demande moins d'animations. */
    function deviner() {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return 'sans';
        const n = navigator, telephone = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
        return telephone || n.connection?.saveData || (n.deviceMemory || 8) <= 4 || (n.hardwareConcurrency || 8) <= 4 ? 'leger' : 'complet';
    }
    const EN_LIGNE = false; if (EN_LIGNE) Object.assign(choix, { jeu: 'grimoire', couleur: 'noir' });
    const qualite = (c = choix) => { const q = c.qualite === 'auto' ? deviner() : c.qualite; return EN_LIGNE && q === 'complet' ? 'leger' : q; };

    // ---------- Le plateau transparent, posé par-dessus la page ----------
    let boite = null, version = '', prets = new Map(), panne = 0;
    function plateau() {
        document.getElementById('table-des')?.remove();
        const t = document.createElement('div'); t.id = 'table-des'; t.setAttribute('aria-hidden', 'true'); document.body.append(t); return t;
    }
    /** Prépare le moteur et le jeu voulu. Les deux dossiers d'un jeu : le d20, puis les six autres dés. */
    function preparer(c = choix) {
        const q = qualite(c), nom = theme(c); if (q === 'sans' || panne > 1) return Promise.reject(new Error('sans 3D'));
        if (!boite || version !== q) {                                    // les deux versions ne se mélangent pas : on repart d'un plateau neuf
            version = q; prets = new Map(); plateau();
            const tous = Object.keys(JEUX).flatMap(j => JEUX[j][1] ? Object.keys(COULEURS).map(x => `${j}-${x}`) : [j]).flatMap(n => [n, n + '-des']);
            boite = import(ici + 'dice-box/dice-box.es.js').then(async (m) => {
                const b = new m.default({ container: '#table-des', assetPath: 'dice-box/assets/', origin: ici, theme: nom, preloadThemes: [nom + '-des'], scale: innerWidth < 768 ? 4.2 : 7, gravity: 2, throwForce: 6, externalThemes: Object.fromEntries(tous.map(n => [n, `${ici}themes/${q}/${n}`])) });
                await b.init(); return b;
            });
            const essai = boite; essai.catch(() => { panne++; if (boite === essai) boite = null; });
        }
        const b = boite;
        if (!prets.has(nom)) prets.set(nom, b.then(async (x) => { await x.loadTheme(nom); await x.loadTheme(nom + '-des'); return x; }));
        return prets.get(nom);
    }

    // ---------- Lancer ----------
    let tour = 0, presser = null, ranger = 0;
    /** Fait rouler ces dés et rend leurs nombres, dans le même ordre. Rend null si la 3D n'a pas pu servir. */
    async function rouler(faces, c = choix) {
        const moi = ++tour, stop = new Promise(r => { presser = () => r(null); });
        const b = await Promise.race([preparer(c).catch(() => null), attendre(4000), stop]); if (!b || moi !== tour) { presser = null; return null; }
        const t = document.getElementById('table-des'); clearTimeout(ranger); t.classList.remove('fini'); document.body.classList.add('des-sur-table');
        // Une fenêtre est ouverte : les dés roulent par-dessus. Sinon, ils passent sous la notification, pour qu'on lise le résultat.
        const fenetre = !!document.querySelector('dialog[open]'); t.popover = null; if (fenetre && t.showPopover) { t.popover = 'manual'; t.showPopover(); }
        const r = await Promise.race([b.roll(faces.map(f => ({ qty: 1, sides: f, theme: theme(c) }))).then(() => b.getRollResults().map(g => g.value)).catch(() => null), attendre(8000), stop]);
        presser = null;
        const bon = r && r.length === faces.length && r.every((n, i) => n >= 1 && n <= faces[i]);
        const fermer = () => { t.classList.add('fini'); document.body.classList.remove('des-sur-table'); ranger = setTimeout(() => b.clear(), 450); };
        if (bon) ranger = setTimeout(fermer, 2600); else fermer();
        return bon ? r : null;
    }

    // ---------- Quels dés pour ce bouton ? ----------
    const formule = (f) => [...String(f).toLowerCase().replace(/\s/g, '').matchAll(/(\d*)d(\d+)/g)].flatMap(([, n, x]) => Array(Math.min(+n || 1, TROP + 1)).fill(+x));
    const d20 = (cle, type, force) => M.outils.sens(cle, type, force) ? [20, 20] : [20];
    function pour(d) {
        if (d.jet) return M.aDesMunitions(d.cle, d.type) ? d20(d.cle, d.type) : [];
        if (d.fait === 'relancer') { const r = V.dernier?.relance; return r ? d20(r[1], r[2], true) : []; }
        if (d.beteToucher) return d20(0, 'attaque');
        if (d.compagnonToucher || d.mort === 'lancer') return [20];
        if (d.dv === 'lancer') return [+d.de || M.P.dvDe];
        if (d.de) return libre('1d' + d.de);
        if (d.degats) return formule(M.P.attaques[+d.degats].de + '+' + M.P.attaques[+d.degats].autres);
        return d.formule ? libre(d.formule) : [];
    }
    /** Un jet écrit : en avantage ou désavantage, son unique d20 roule en double. */
    const libre = (f) => { const l = formule(f), i = l.indexOf(20); if (V.mode !== 'normal' && l.filter(x => x === 20).length === 1) l.splice(i, 0, 20); return l; };
    let rejoue = false, occupe = false;
    /** Retient le geste, fait rouler les dés, puis refait le geste avec leurs nombres. */
    async function retenir(e, faces, refaire) {
        if (!faces.length || faces.length > TROP || faces.some(f => !FACES.includes(f)) || qualite() === 'sans' || panne > 1) return;
        e.preventDefault(); e.stopImmediatePropagation();
        if (occupe) return presser?.();                                   // un second clic : pressé, on veut le résultat tout de suite
        occupe = true; document.body.classList.add('ca-roule'); const r = await rouler(faces); document.body.classList.remove('ca-roule'); occupe = false;
        M.outils.donner(faces.map((f, i) => [f, r ? r[i] : 0]).filter(x => x[1]));
        rejoue = true; try { refaire(); } finally { rejoue = false; M.outils.donner([]); }
    }
    document.addEventListener('click', (e) => {
        if (rejoue) return; const b = e.target.closest('button'); if (!b || b.disabled || V.lecture) return;
        const copie = b.outerHTML;                                        // la page a pu se redessiner pendant que ça roulait
        retenir(e, pour(b.dataset), () => { const x = b.isConnected ? b : [...document.querySelectorAll('button')].find(y => y.outerHTML === copie); x?.click(); });
    }, true);
    document.addEventListener('submit', (e) => {
        if (rejoue || e.target.id !== 'formule') return; const f = new FormData(e.target).get('f');
        retenir(e, libre(f), () => { const x = document.getElementById('formule'); if (!x) return; x.elements.f.value = f; x.requestSubmit(); });
    }, true);

    // ---------- Choisir ses dés ----------
    M.choisirDes = () => {
        const radio = (nom, v, dedans, cls) => `<label class="${cls}"><input type="radio" name="${nom}" value="${v}"${choix[nom] === v ? ' checked' : ''}${EN_LIGNE && nom === 'jeu' && v !== 'grimoire' ? ' disabled' : ''}>${dedans}</label>`;
        M.outils.ouvrir('Mes dés', `<div class="mes-des">${Object.entries(JEUX).map(([k, [n]]) => radio('jeu', k, `<img alt="" width="200" height="200" data-de-jeu="${k}"><span>${n}</span>`, 'un-jeu')).join('')}</div>
            <div id="ses-couleurs"><h3>Couleur</h3><div class="couleurs-des">${Object.entries(COULEURS).map(([k, [n, c]]) => radio('couleur', k, `<i style="background:${c}"></i><span>${n}</span>`, 'une-couleur')).join('')}</div></div>
            <h3>Qualité</h3><div class="choix">${Object.entries(QUALITES).map(([k, n]) => radio('qualite', k, n, 'puce')).join('')}</div><p class="pale" id="dit-qualite"></p>
            <h3>Le résultat s’affiche sur</h3><div class="choix-dessin">${Object.entries(M.DESSINS).map(([k, n]) => `<label><input type="radio" name="dessin" value="${k}"${M.dessinJet() === k ? ' checked' : ''}><img alt="" width="80" height="80" src="gravures/${k === 'aquarelle' ? 'aquarelle-d20' : k}.webp"><span>${n}</span></label>`).join('')}</div>`,
            { garder: 'Garder ces dés', suite: '<button type="button" class="bb-btn" id="essayer-des">Lancer pour voir</button>', valider: (f) => { M.dessinJet(f.dessin); choix = { jeu: f.jeu, couleur: f.couleur, qualite: f.qualite }; try { localStorage.setItem('bb-mes-des', JSON.stringify(choix)); } catch { /* tant pis */ } if (qualite() !== 'sans') preparer().catch(() => {}); } });
        const form = document.querySelector('#fenetre form'), lu = () => Object.fromEntries(new FormData(form)), bouton = document.getElementById('essayer-des');
        const voir = () => {
            const c = lu(), q = qualite(c);
            form.querySelectorAll('[data-de-jeu]').forEach(i => { const s = `des3d/apercus/${theme({ jeu: i.dataset.deJeu, couleur: c.couleur })}.webp`; if (i.getAttribute('src') !== s) i.src = s; });
            document.getElementById('ses-couleurs').classList.toggle('eteint', !JEUX[c.jeu][1] || EN_LIGNE);
            document.getElementById('dit-qualite').textContent = { auto: `Sur cet appareil : ${QUALITES[q].toLowerCase()}.`, complet: 'Les plus détaillés, pour un ordinateur ou un téléphone récent.', leger: 'Plus simples, pour les téléphones et les petits ordinateurs.', sans: 'Le résultat s’affiche tout de suite, sans dés à l’écran.' }[c.qualite] + (EN_LIGNE ? ' En ligne, seul le Grimoire noir en version légère se lance : les autres sont sur ton ordinateur.' : '');
            bouton.disabled = q === 'sans';
        };
        form.addEventListener('change', voir); voir();
        bouton.onclick = async () => { if (occupe) return; occupe = true; bouton.disabled = true; const r = await rouler([20, 6], lu()); occupe = false; if (bouton.isConnected) { voir(); if (!r) document.getElementById('dit-qualite').textContent = 'Les dés 3D ne marchent pas sur cet appareil. Les jets se feront sans eux.'; } };
    };
    document.addEventListener('click', (e) => { if (e.target.closest('[data-mes-des]')) M.choisirDes(); });
    /** Le moteur se charge une fois la fiche en place : il occupe la page un instant, et cacherait les animations d'ouverture. */
    let prevu = false;
    M.chaufferDes = () => { if (prevu || V.ecran === 'accueil' || qualite() === 'sans') return; prevu = true; setTimeout(() => (window.requestIdleCallback || setTimeout)(() => preparer().catch(() => {}), { timeout: 3000 }), 2200); };
    const dessiner = M.dessiner; M.dessiner = () => { dessiner(); M.chaufferDes(); };
    M.rouler = (faces) => rouler(faces);
    M.etatDes = () => ({ choix, qualite: qualite(), panne, version });
})();
