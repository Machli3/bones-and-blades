// L'onglet « Personnage » : la photo, qui il est, les langues qu'il parle. Son apparence et son histoire viennent aussi ici.
(function () {
    const { esc, V, dessin } = M, F = window.FICHE, ouvrir = (...a) => M.outils.ouvrir(...a), champ = (...a) => M.outils.champ(...a);
    const bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const bloc = (titre, contenu, action = '', cls = '') => `<section class="bloc ${cls}"><h2>${titre}</h2>${action ? `<span class="action">${action}</span>` : ''}${contenu}</section>`;

    // ---------- Qui il est ----------
    M.BLOCS.identite = ['Mon personnage', () => {
        const P = M.P, l = [[M.edition === '5.5e' ? 'Espèce' : 'Race', P.espece], ['Historique', P.historique], ['Alignement', P.alignement], ['Taille', P.taille], ['Expérience', +P.xp ? P.xp : '']].filter(x => x[1]);
        return bloc('Mon personnage', `<div class="grand-portrait"><button type="button" class="la-photo" data-x="photo" aria-label="${M.portrait ? 'Changer la photo' : 'Mettre une photo'}">${M.portrait ? `<img src="${M.portrait}" alt="">` : `<span class="initiale">${esc(P.nom[0] || '?')}</span>`}<span class="dit-photo">${dessin('crayon')}${M.portrait ? 'Changer la photo' : 'Mettre une photo'}</span></button>
            <div><h3>${esc(P.nom)}</h3><p>${esc(M.direClasse(P))}</p>${l.length ? `<dl>${l.map(([t, v]) => `<div><dt>${t}</dt> <dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}</div></div>`, bouton('data-fait="identite"', 'Modifier'));
    }];

    // ---------- Les langues ----------
    const LANGUES = ['Commun', 'Elfique', 'Nain', 'Halfelin', 'Gnome', 'Orc', 'Gobelin', 'Géant', 'Draconique', 'Céleste', 'Infernal', 'Abyssal', 'Primordial', 'Sylvestre', 'Profond', 'Langue des signes'];
    const plat = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const lues = () => String(M.P.langues || '').split(/[,;\n]| et /).map(x => x.trim()).filter(Boolean);
    M.BLOCS.langues = ['Langues', () => bloc('Langues', lues().length ? `<ul class="mes-langues">${lues().map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="pale">Quelles langues parle ton personnage ?</p>', bouton('data-x="langues"', 'Choisir'))];
    function langues() {
        const L = lues(), jeu = LANGUES.map(plat), a = (n) => L.some(x => plat(x) === plat(n)), autres = L.filter(x => !jeu.includes(plat(x)));
        ouvrir('Langues', `<p>Coche celles que ton personnage parle.</p><div class="cocher">${LANGUES.map((n, i) => champ(['l-' + i, n, 'oui'], { ['l-' + i]: a(n) })).join('')}</div>${champ(['autres', 'D’autres langues', 'text', 'placeholder="Argot des voleurs, druidique"'], { autres: autres.join(', ') })}`, {
            valider: (f) => { const n = [...LANGUES.filter((_, i) => f['l-' + i]), ...f.autres.split(',').map(x => x.trim()).filter(Boolean)]; if (n.join() !== L.join()) M.P.langues = n.join(', '); } });
    }

    // ---------- La photo : on la choisit, on la place dans le cadre ----------
    const COTE = 512; let I = null;
    function placer() {
        const c = document.getElementById('cadre-photo'); if (!c) return; const x = c.getContext('2d'); x.fillStyle = '#1a1410'; x.fillRect(0, 0, COTE, COTE); if (!I.img) return;
        const z = Math.max(COTE / I.img.width, COTE / I.img.height) * I.zoom, l = I.img.width * z, h = I.img.height * z, mx = (l - COTE) / 2, my = (h - COTE) / 2; I.x = Math.max(-mx, Math.min(mx, I.x)); I.y = Math.max(-my, Math.min(my, I.y));
        x.drawImage(I.img, (COTE - l) / 2 + I.x, (COTE - h) / 2 + I.y, l, h);
    }
    async function charger(fichier, neuve) {
        const dit = document.getElementById('dit-cadre');
        try { const img = await createImageBitmap(fichier); if (!document.getElementById('cadre-photo')) return; Object.assign(I, { img, zoom: 1, x: 0, y: 0, neuve, change: neuve, oter: false }); } catch { dit.textContent = 'Cette image ne s’ouvre pas. Essaie un fichier JPG ou PNG.'; return; }
        montrerCadre(); placer();
    }
    function montrerCadre() {
        const d = document.getElementById('atelier-photo'), plein = !!I.img; d.querySelector('.cadre').hidden = !plein; d.querySelector('[data-x="oter-photo"]').hidden = !plein;
        document.getElementById('dit-cadre').textContent = plein ? 'Glisse l’image pour la placer.' : I.oter ? 'La photo partira quand tu toucheras « Garder ».' : 'Choisis une image sur ton appareil : une photo ou un dessin.'; if (plein) d.querySelector('[type=range]').value = I.zoom * 100;
    }
    /** Le portrait est écrit tout de suite, là où l'ancienne fiche le lit aussi. */
    function garderPhoto() {
        // L'accueil gardait un décor peint avec l'ancienne photo : on l'oublie, il montrera la nouvelle.
        if (I.oter || (I.img && I.change)) window.Coffre?.effacer('vignettes', F.id).catch(() => {});
        if (I.oter) { F.ecrire('dnd-avatar', ''); localStorage.removeItem(F.id + '_dnd-avatar-src'); M.portrait = ''; return; }
        if (!I.img || !I.change) return;
        placer(); const image = document.getElementById('cadre-photo').toDataURL('image/jpeg', .86); if (!F.ecrire('dnd-avatar', image)) return; M.portrait = image;
        // L'image d'origine reste sur cet appareil, pour pouvoir la recadrer plus tard.
        if (I.neuve) try { const z = Math.min(1, 700 / Math.max(I.img.width, I.img.height)), t = document.createElement('canvas'); t.width = Math.round(I.img.width * z); t.height = Math.round(I.img.height * z); t.getContext('2d').drawImage(I.img, 0, 0, t.width, t.height); localStorage.setItem(F.id + '_dnd-avatar-src', t.toDataURL('image/jpeg', .82)); } catch { localStorage.removeItem(F.id + '_dnd-avatar-src'); }
        M.noterPhoto(true);
    }
    async function photo() {
        I = { img: null, zoom: 1, x: 0, y: 0 };
        ouvrir('Sa photo', `<div id="atelier-photo"><p id="dit-cadre" role="status"></p><div class="cadre" hidden><canvas id="cadre-photo" width="${COTE}" height="${COTE}" tabindex="0" aria-label="L’image dans son cadre. Glisse-la, ou déplace-la avec les flèches."></canvas><label class="champ">Plus près<input type="range" min="100" max="400" value="100"></label></div>
            <div class="choix"><label class="bb-btn">Choisir une image<input type="file" accept="image/*" class="lu"></label>${bouton('data-x="oter-photo"', 'Enlever la photo', 'bb-lien danger')}</div></div>`, { valider: garderPhoto });
        montrerCadre(); const d = document.getElementById('atelier-photo'), c = document.getElementById('cadre-photo'); let tient = null;
        d.querySelector('[type=file]').onchange = (e) => { if (e.target.files[0]) charger(e.target.files[0], true); };
        d.querySelector('[type=range]').oninput = (e) => { const z = e.target.value / 100; I.x *= z / I.zoom; I.y *= z / I.zoom; I.zoom = z; I.change = true; placer(); };
        c.onpointerdown = (e) => { tient = [e.clientX, e.clientY]; c.setPointerCapture(e.pointerId); };
        c.onpointermove = (e) => { if (!tient) return; const k = COTE / c.getBoundingClientRect().width; I.x += (e.clientX - tient[0]) * k; I.y += (e.clientY - tient[1]) * k; tient = [e.clientX, e.clientY]; I.change = true; placer(); };
        c.onpointerup = c.onpointercancel = () => { tient = null; };
        c.onkeydown = (e) => { const s = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] }[e.key]; if (!s) return; e.preventDefault(); I.x += s[0]; I.y += s[1]; I.change = true; placer(); };
        if (M.portrait) { const s = localStorage.getItem(F.id + '_dnd-avatar-src'); charger(await (await fetch(/^data:image\//.test(s || '') ? s : M.portrait)).blob(), false); }
    }

    document.addEventListener('click', (e) => {
        const x = e.target.closest('[data-x]')?.dataset.x; if (x === 'langues') langues(); if (x === 'photo') photo();
        if (x === 'oter-photo') { I.img = null; I.oter = true; montrerCadre(); }
    });

    // ---------- Ranger les blocs ----------
    M.ONGLETS.heros = [['identite', 'langues'], ['apparence', 'histoire'], 'arcanes'];
})();
