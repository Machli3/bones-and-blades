// Le résultat d'un dé, en grand : un sceau de cire (ou un dé, ou un parchemin) montre d'abord le nombre du dé, puis chaque bonus vole dedans et le fait monter.
// Un 20 naturel : le dé est en or et un soleil d'almanach se lève derrière. Un 1 naturel : le dé se fend et tombe en morceaux.
// Les dessins (dossier gravures/) sont fabriqués par tools/dessiner-des.py.
(function () {
    const { esc, V } = M, calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches, attendre = (ms) => new Promise(r => setTimeout(r, ms));
    let la = null;
    // Où se trouve la face qui porte le nombre, et la taille du chiffre (en part du dé).
    const FACE = { 4: [.5, .59, .26], 6: [.62, .6, .27], 8: [.5, .5, .27], 10: [.5, .53, .2], 12: [.5, .49, .26], 20: [.5, .51, .22] }, MILIEU = [.5, .5, .3];
    M.DESSINS = { sceau: 'Sceau de cire', aquarelle: 'Dé à l’aquarelle', parchemin: 'Parchemin' };
    const CLE = 'bb-dessin-jet', style = () => { const s = localStorage.getItem(CLE); return M.DESSINS[s] ? s : 'sceau'; };
    M.dessinJet = (s) => { if (s) localStorage.setItem(CLE, s); return style(); };
    const image = (nom) => `url("gravures/${nom}.webp")`;
    const hasard = (g) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

    // ---------- Le dé qui casse ----------
    /** Une ligne brisée entre deux points, comme une vraie fente. */
    function fente(a, b, h, n = 5) {
        const l = []; for (let i = 1; i < n; i++) { const t = i / n, e = (h() - .5) * .075; l.push([a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) * e * 2, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) * e * 2]); } return [a, ...l, b];
    }
    /** Découpe le dé : un morceau au centre, qui garde le nombre, et six autour. */
    function morceaux(graine) {
        const h = hasard(graine), n = 6, centre = [], loin = [], rayons = [], tour = [];
        for (let i = 0; i < n; i++) { const a = (i + h() * .55) / n * 2 * Math.PI - .4, r = .27 + h() * .09; centre.push([.5 + Math.cos(a) * r, .52 + Math.sin(a) * r]); loin.push([.5 + Math.cos(a + (h() - .5) * .5) * .8, .5 + Math.sin(a + (h() - .5) * .5) * .8]); }
        for (let i = 0; i < n; i++) { rayons.push(fente(centre[i], loin[i], h)); tour.push(fente(centre[i], centre[(i + 1) % n], h, 4)); }
        const poly = (l) => `polygon(${l.map(([x, y]) => `${(x * 100).toFixed(1)}% ${(y * 100).toFixed(1)}%`).join(',')})`, trace = (l) => 'M' + l.map(([x, y]) => `${(x * 100).toFixed(1)} ${(y * 100).toFixed(1)}`).join('L');
        const autour = rayons.map((r, i) => { const s = rayons[(i + 1) % n], a = Math.atan2(centre[i][1] + centre[(i + 1) % n][1] - 1.04, centre[i][0] + centre[(i + 1) % n][0] - 1); return { forme: poly([...r, ...s.slice().reverse(), ...tour[i].slice(1, -1).reverse()]), a, h: h() }; });
        return { coeur: poly(tour.flatMap(t => t.slice(0, -1))), autour, fentes: [...tour, ...rayons].map(trace) };
    }
    function casse() {
        const m = morceaux(Math.floor(Math.random() * 1e6) + 1), k = document.createElement('div'); k.className = 'casse';
        k.innerHTML = m.autour.map(p => { const x = Math.cos(p.a), y = Math.sin(p.a); return `<i class="morceau" style="clip-path:${p.forme};--x:${(x * 2.2).toFixed(2)}%;--y:${(y * 2.2 + .6).toFixed(2)}%;--fx:${(x * (22 + p.h * 26)).toFixed(0)}%;--fy:${(75 + p.h * 40).toFixed(0)}%;--r:${(x * 30 + (p.h - .5) * 40).toFixed(0)}deg;--d:${(p.h * .28).toFixed(2)}s"></i>`; }).join('')
            + `<i class="coeur" style="clip-path:${m.coeur}"></i><svg class="fentes" viewBox="0 0 100 100">${m.fentes.map((d, i) => `<path pathLength="1" style="--i:${i}" d="${d}"/>`).join('')}</svg>`
            + Array.from({ length: 14 }, () => { const a = Math.random() * 6.28; return `<i class="miette" style="--x:${(Math.cos(a) * (6 + Math.random() * 8)).toFixed(1)}rem;--y:${(Math.random() * -4).toFixed(1)}rem;--t:${(Math.random() * 500 - 250).toFixed(0)}deg;--g:${(.25 + Math.random() * .4).toFixed(2)}rem;--d:${(Math.random() * .2).toFixed(2)}s"></i>`; }).join('');
        return k.outerHTML;
    }
    const etoiles = () => Array.from({ length: 9 }, (_, i) => { const a = i / 9 * 6.28 + Math.random() * .4, r = 11 + Math.random() * 6; return `<svg class="etincelle" viewBox="0 0 100 100" style="--x:${(Math.cos(a) * r).toFixed(1)}rem;--y:${(Math.sin(a) * r).toFixed(1)}rem;--t:${(Math.random() * 160 - 80).toFixed(0)}deg;--g:${(1 + Math.random() * 1.1).toFixed(2)}rem;--d:${(Math.random() * .2).toFixed(2)}s"><path d="${M.ENCRE['etoile-pleine']}"/></svg>`; }).join('');

    // ---------- Ranger ----------
    const enlever = (x) => { if (!x) return; if (la === x) la = null; x.remove(); if (!la) document.body.classList.remove('jet-en-cours'); };
    /** Le total rejoint la notification, qui le garde. */
    function partir(x) {
        if (!x || x.parti) return; x.parti = true; document.body.classList.remove('jet-en-cours'); if (calme()) return enlever(x);
        const but = document.querySelector('.notif.resultat:not(.derriere) .total-jet'), g = x.querySelector('.gros-jet'); g.textContent = x.total;
        const de = g.getBoundingClientRect(), a = but?.getBoundingClientRect();
        x.querySelectorAll('.halo, .soleil, .de-grave, .casse, .ecarte, .bonus-jet, .nom-jet, .titre-jet, .etincelle').forEach(y => y.animate([{ opacity: 0 }], { duration: 200, fill: 'forwards' }));
        const vers = a?.width ? `translate(${a.x + a.width / 2 - de.x - de.width / 2}px, ${a.y + a.height / 2 - de.y - de.height / 2}px) scale(${(a.height / de.height).toFixed(2)})` : 'scale(.8)';
        g.getAnimations().forEach(n => n.cancel());
        g.animate([{ transform: 'none', opacity: 1 }, { transform: vers, opacity: a?.width ? .9 : 0 }], { duration: a?.width ? 340 : 200, easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'forwards' }).finished.then(() => { enlever(x); but?.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' }); }, () => enlever(x));
    }

    // ---------- Montrer ----------
    /** j : { nom, total, naturel, attaque, faces, des: [nombres gardés], ecarte, parts: [[pourquoi, combien]] } */
    M.montrerJet = async (j) => {
        enlever(la); const des = j.des?.length ? j.des : [j.total], faces = FACE[j.faces] ? j.faces : j.faces === 100 ? 10 : 20, cls = j.naturel === 20 ? 'vingt' : j.naturel === 1 ? 'un' : '';
        const seul = des.length > 6, depart = seul ? des.reduce((a, b) => a + b, 0) : des[0];                  // une poignée de dés : on part de leur somme
        const ajouts = [...(seul ? [] : des.slice(1).map(n => [`d${j.faces}`, n])), ...(j.parts || [])].filter(p => p[1]);
        const titre = cls === 'vingt' ? (j.attaque ? 'Coup critique !' : '20 naturel !') : cls === 'un' ? (j.attaque ? 'Échec critique' : '1 naturel') : '';
        const st = style(), [fx, fy, taille] = st === 'aquarelle' ? FACE[faces] : MILIEU, metal = { vingt: '-or', un: '-sang' }[cls] || '', fond = image(st === 'aquarelle' ? `aquarelle-d${faces}${faces === 20 ? metal : ''}` : st + metal), dit = (n) => (n > 0 ? '+' : '−') + String(Math.abs(n)).replace('.', ',');
        const x = la = document.createElement('div'); x.className = `grand-jet en-${st}` + (cls ? ' ' + cls : ''); x.total = j.total; x.setAttribute('aria-hidden', 'true');      // la notification, elle, est lue à voix haute
        x.style.cssText = `--fond-de:${fond};--fx:${fx * 100}%;--fy:${fy * 100}%;--chiffre-jet:${taille}`;
        x.innerHTML = `<div class="scene-jet"><i class="halo"></i><span class="nom-jet">${esc(j.nom)}</span><div class="le-de">${cls === 'vingt' ? '<i class="soleil"></i>' : ''}${j.ecarte != null ? `<div class="ecarte"><b>${j.ecarte}</b></div>` : ''}${cls === 'un' && !calme() ? casse() : '<i class="de-grave"></i>'}<b class="gros-jet">${calme() ? j.total : depart}</b>${cls === 'vingt' ? etoiles() : ''}</div>
            <div class="bonus-jet">${ajouts.map(([t, n]) => `<span><b>${dit(n)}</b> ${esc(t)}</span>`).join('')}</div>${titre ? `<strong class="titre-jet">${titre}</strong>` : ''}</div>`;
        document.body.append(x); document.body.classList.add('jet-en-cours'); if (document.querySelector('dialog[open]') && x.showPopover) { x.popover = 'manual'; x.showPopover(); }
        if (calme()) { await attendre(1700); return partir(x); }
        const ici = () => la === x && !x.parti, gros = x.querySelector('.gros-jet'), pas = Math.max(190, Math.min(400, 1500 / (ajouts.length || 1))); let n = depart;
        await attendre(cls ? 1150 : 620);
        for (const [i, mot] of [...x.querySelectorAll('.bonus-jet span')].entries()) {
            if (!ici()) return; const a = mot.getBoundingClientRect(), b = gros.getBoundingClientRect();
            mot.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(.35rem) scale(1.08)', opacity: 1, offset: .25 }, { transform: `translate(${b.x + b.width / 2 - a.x - a.width / 2}px, ${b.y + b.height / 2 - a.y - a.height / 2}px) scale(.35)`, opacity: .2 }], { duration: 300, easing: 'cubic-bezier(.5, 0, .7, .6)', fill: 'forwards' });
            await attendre(270); if (!ici()) return; n += ajouts[i][1]; gros.textContent = i === ajouts.length - 1 ? j.total : Math.round(n * 100) / 100;
            gros.animate([{ transform: 'scale(1.38)' }, { transform: 'scale(.95)', offset: .6 }, { transform: 'none' }], { duration: 240, easing: 'ease-out' }); await attendre(pas - 190);
        }
        gros.textContent = j.total; await attendre(cls ? 1300 : ajouts.length ? 850 : 650); if (ici()) partir(x);
    };
    // Pressé ? Un clic ou une touche, et il va se ranger.
    ['pointerdown', 'keydown'].forEach(t => document.addEventListener(t, () => partir(la), true));
    // Les gravures sont chargées d'avance, quand la page se repose : le premier jet les a déjà.
    (window.requestIdleCallback || setTimeout)(() => [...(style() === 'aquarelle' ? ['aquarelle-d20', 'aquarelle-d20-or', 'aquarelle-d20-sang', 'aquarelle-d6', 'aquarelle-d8'] : ['', '-or', '-sang'].map(m => style() + m)), 'soleil'].forEach(n => { new Image().src = `gravures/${n}.webp`; }), { timeout: 4000 });
})();
