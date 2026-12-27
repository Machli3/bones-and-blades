// Le livre qui bouge. Une feuille est découpée en bandes verticales accrochées l'une à l'autre : en les pliant un peu
// chacune, le papier se courbe. Le doigt tire d'abord le bord, le reste suit, puis la page retombe.
// Tout est fait en « transform » et en « opacity » : c'est la carte graphique qui travaille, même un petit PC suit.
(function () {
    const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const PETIT = (navigator.hardwareConcurrency || 8) <= 4, IMAGES = 24;
    const el = (cls, dans) => { const d = document.createElement('div'); d.className = cls; if (dans) d.append(...[].concat(dans)); return d; };
    const visible = (r, cote) => { const p = r.querySelector('.feuille-' + cote); return p && p.offsetParent ? p : r.querySelector('.feuille-d').offsetParent ? r.querySelector('.feuille-d') : r.querySelector('.feuille-g'); };

    /** Une image figée d'une page, sans identifiants ni champs actifs. */
    function figer(page) {
        const c = page.cloneNode(true); c.style.display = page.classList.contains('garde') ? 'grid' : page.classList.contains('feuille-d') ? 'flex' : 'block'; c.dataset.haut = page.scrollTop;
        c.querySelectorAll('[id]').forEach(x => { x.classList.add('fige-' + x.id); x.removeAttribute('id'); x.removeAttribute('contenteditable'); });
        return c;
    }

    // ---------- Une feuille souple ----------
    /** devant et dos : une page figée, ou rien (papier blanc). l : largeur en pixels. z : hauteur dans la pile. */
    function feuille(l, z, devant, dos, n = PETIT ? 6 : 12) {
        const pas = Math.ceil(l / n), bandes = []; let parent = null;
        for (let i = 0; i < n; i++) {
            const large = Math.min(pas, l - i * pas), b = el('bande'); b.style.cssText = `left:${i ? pas : 0}px;width:${large}px`;
            const cote = (page, cls, decale) => { const p = page ? page.cloneNode(true) : el('blanche'); p.style.width = l + 'px'; p.style.left = -decale + 'px'; const f = el('papier ' + cls, [p, el('ombre ombre-debut'), el('ombre ombre-fin')]); return f; };
            b.append(cote(devant, 'recto', i * pas), cote(dos, 'verso', l - i * pas - large)); bandes.push(b); if (parent) parent.append(b); parent = b;
        }
        const f = el('feuille-souple', bandes[0]); f.bandes = bandes; f.z = z; return f;
    }
    const doux = (t) => t * t * t * (t * (6 * t - 15) + 10);
    /** Tourne la feuille. sens 1 : de droite à gauche ; -1 : l'inverse. courbe : combien le papier plie, en degrés. */
    function tournerFeuille(f, sens, duree, delai = 0, courbe = 78) {
        const n = f.bandes.length, regle = { duration: duree, delay: delai, fill: 'both', easing: 'linear' }, temps = Array.from({ length: IMAGES + 1 }, (_, i) => i / IMAGES);
        const racine = (t) => -180 * (sens > 0 ? doux(t) : 1 - doux(t)), pli = (t) => -sens * courbe * Math.sin(2 * Math.PI * t) * (1 - .25 * t) / (n - 1);
        let fin;
        f.bandes.forEach((b, i) => {
            const a = b.animate(temps.map(t => ({ transform: i ? `rotateY(${pli(t).toFixed(2)}deg)` : `rotateY(${racine(t).toFixed(2)}deg) translateZ(${f.z}px)` })), regle); if (!i) fin = a.finished;
            // La lumière vient d'en haut : le papier qui se dresse s'assombrit. L'ombre est calculée au bord des bandes, puis fondue de l'une à l'autre.
            const penche = (t, bord) => Math.min(180, Math.max(0, -(racine(t) + pli(t) * Math.min(n - 1, Math.max(0, bord - .5)))));
            const noircir = (cote, bord, force, creux) => { b.querySelector(`:scope > ${cote} > .ombre-${bord > i ? 'fin' : 'debut'}`).animate(temps.map(t => ({ opacity: (force * Math.pow(Math.min(1, creux(penche(t, bord)) / 90), 1.3)).toFixed(3) })), regle); };
            [i, i + 1].forEach(k => { noircir('.recto', k, .5, x => x); noircir('.verso', k, .4, x => 180 - x); });
        });
        return fin;
    }
    /** L'ombre que la feuille jette sur les deux pages pendant qu'elle passe. */
    function ombrer(f, duree, sens, delai = 0) {
        ['d', 'g'].forEach((c, i) => { const o = el('portee portee-' + c); f.prepend(o); const pic = (sens > 0) === !i ? .3 : .7; o.animate([{ opacity: 0 }, { opacity: .85, offset: pic }, { opacity: 0 }], { duration: duree, delay: delai, fill: 'both', easing: 'ease-in-out' }); });
    }
    function poser(boite, choses) {
        const f = el('feuillets', choses); f.setAttribute('aria-hidden', 'true'); f.inert = true; boite.querySelector('.feuillets')?.remove(); boite.querySelector('.scene').append(f);
        f.querySelectorAll('[data-haut]').forEach(x => { x.scrollTop = x.dataset.haut; }); return f;
    }
    const largeur = (boite) => { const r = boite.querySelector('.reliure'), p = visible(r, 'd'); return Math.round(p.getBoundingClientRect().width); };

    // ---------- Ouvrir et fermer ----------
    const couverture = () => { const v = el('plat'), d = el('plat-face plat-devant'), i = el('plat-face plat-dedans', el('blanche')); d.innerHTML = `${M.dessin('etat-Livre')}<b>${M.esc(M.P.nom)}</b><span>${M.P.livre.length} chapitre${M.P.livre.length > 1 ? 's' : ''}</span>`; v.append(d, i); return v; };
    const FEUILLES = PETIT ? 2 : 4;
    function pile(boite) {
        const r = boite.querySelector('.reliure'), l = largeur(boite), gauche = figer(visible(r, 'g'));
        return { plat: couverture(), feuilles: Array.from({ length: FEUILLES }, (_, i) => feuille(l, FEUILLES - i, null, i === FEUILLES - 1 ? gauche : null, i === FEUILLES - 1 ? undefined : PETIT ? 4 : 7)) };
    }
    // Livre fermé, la couverture est au milieu de l'écran ; ouvert, c'est la reliure. Fermé, il est posé un peu de biais.
    const couche = () => `perspective(1600px) translateX(${innerWidth > 820 ? '-25%' : '0%'})`;
    const pose = () => `${couche()} scale(.62) rotateX(38deg) rotateZ(-7deg)`, leve = () => `${couche()} scale(.93) rotateX(8deg) rotateZ(-1deg)`, OUVERT = 'perspective(1600px) translateX(0) scale(1) rotateX(0deg) rotateZ(0deg)';
    async function ouvrir(boite) {
        if (calme()) return;
        const scene = boite.querySelector('.scene'), r = scene.querySelector('.reliure'), p = pile(boite), f = poser(boite, [el('tranche'), ...p.feuilles.slice().reverse(), p.plat]); r.classList.add('moitie');
        boite.querySelector('nav').animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 2000 });
        scene.animate([{ opacity: 0, transform: pose(), easing: 'ease-out' }, { opacity: 1, transform: pose(), offset: .12, easing: 'ease-in-out' }, { transform: leve(), offset: .42, easing: 'ease-in-out' }, { transform: OUVERT }], { duration: 1750 });
        f.querySelector('.tranche').animate([{ opacity: 1 }, { opacity: 1, offset: .5 }, { opacity: 0 }], { duration: 1500, fill: 'both' });
        // La couverture est rigide : elle part lentement, bascule, et rebondit à peine en se posant.
        p.plat.animate([{ transform: 'rotateY(0deg) translateZ(6px)', easing: 'cubic-bezier(.5, 0, .3, 1)' }, { transform: 'rotateY(-180deg) translateZ(6px)', offset: .84, easing: 'ease-out' }, { transform: 'rotateY(-176.5deg) translateZ(6px)', offset: .92, easing: 'ease-in' }, { transform: 'rotateY(-180deg) translateZ(6px)' }], { duration: 1050, delay: 420, fill: 'both' });
        try { await Promise.all(p.feuilles.map((x, i) => tournerFeuille(x, 1, 780, 800 + i * 130, 60 + i * 9))); } catch (e) { /* le livre a été redessiné entre-temps */ }
        f.remove(); r.classList.remove('moitie');
    }
    async function fermer(boite) {
        if (calme()) return;
        const scene = boite.querySelector('.scene'), r = scene.querySelector('.reliure'), p = pile(boite), f = poser(boite, [el('tranche'), ...p.feuilles.slice().reverse(), p.plat]); r.classList.add('moitie');
        boite.querySelector('nav').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' });
        scene.animate([{ transform: OUVERT, easing: 'ease-in-out' }, { opacity: 1, transform: leve(), offset: .6, easing: 'ease-in-out' }, { opacity: 1, transform: pose(), offset: .88 }, { opacity: 0, transform: pose() }], { duration: 1500, fill: 'forwards' });
        f.querySelector('.tranche').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 300, fill: 'both' });
        p.feuilles.slice().reverse().forEach((x, i) => { tournerFeuille(x, -1, 560, i * 80, 55).catch(() => {}); });
        p.plat.animate([{ transform: 'rotateY(-180deg) translateZ(6px)', easing: 'cubic-bezier(.6, 0, .5, 1)' }, { transform: 'rotateY(0deg) translateZ(6px)' }], { duration: 700, delay: 300, fill: 'both' });
        await new Promise(o => setTimeout(o, 1480));
    }

    // ---------- Tourner une page ----------
    /** L'ancienne page, gardée le temps de tourner. */
    const copier = (boite) => { const r = boite.querySelector('.reliure'); return calme() || !r ? null : { g: figer(visible(r, 'g')), d: figer(visible(r, 'd')) }; };
    /** saut : de combien de chapitres on avance ; plusieurs feuilles filent alors l'une après l'autre. */
    async function tourner(boite, ancien, sens, saut = 1) {
        if (!ancien) return;
        const r = boite.querySelector('.reliure'), l = largeur(boite), g = figer(visible(r, 'g')), d = figer(visible(r, 'd')), n = Math.min(PETIT ? 2 : 3, Math.max(1, saut)), duree = n > 1 ? 640 : 820, L = [];
        for (let i = 0; i < n; i++) L.push(sens > 0 ? feuille(l, n - i, i ? null : ancien.d, i === n - 1 ? g : null) : feuille(l, i + 1, i === n - 1 ? d : null, i ? null : ancien.g));
        const dessous = []; if (sens < 0) { const x = el('dessous', ancien.d); x.style.width = l + 'px'; dessous.push(x); }
        const f = poser(boite, [...dessous, ...(sens > 0 ? L.slice().reverse() : L)]); ombrer(f, duree + (n - 1) * 130, sens);
        try { await Promise.all(L.map((x, i) => tournerFeuille(x, sens, duree, i * 130))); } catch (e) { /* page déjà tournée */ }
        f.remove();
    }
    M.livreAnime = { ouvrir, fermer, copier, tourner };
})();
