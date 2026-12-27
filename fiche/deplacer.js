// Le bouton des dés se prend et se glisse ailleurs ; lâché, il s'accroche à gauche ou à droite, au plus près. La place est retenue sur cet appareil.
(function () {
    const CLE = 'bb-place-des'; let place = null, p = null, coupe = false;       // place : le centre du bouton, en part de l'écran
    try { place = JSON.parse(localStorage.getItem(CLE)); } catch { /* place d'origine */ } if (place) place.x = place.x < .5 ? 0 : 1;
    const boite = () => document.querySelector('.des'), borne = (n, a, b) => Math.max(a, Math.min(b, n));
    /** Pose les dés à leur place. Le plateau et les notifications s'ouvrent du côté où il y a de l'espace. */
    function poser() {
        const d = boite(), b = d?.querySelector('.des-ouvrir'); if (!d || !b) return; const r = b.offsetWidth / 2 || 30;
        d.classList.toggle('a-gauche', !!place && place.x < .5); d.classList.toggle('en-haut', !!place && place.y < .45);
        if (!place) { d.style.cssText = ''; return; }
        // Accroché, il garde une petite marge ; en bas d'un téléphone, il reste au-dessus des onglets.
        const m = p?.bouge ? 4 : 14, bas = p?.bouge ? 4 : innerWidth <= 960 ? 82 : 14, l = document.documentElement.clientWidth, x = borne(place.x * l, r + m, l - r - m), y = borne(place.y * innerHeight, r + m, innerHeight - r - bas);
        d.style.cssText = `${place.x < .5 ? `left:${x - r}px;right:auto` : `right:${l - x - r}px;left:auto`};${place.y < .45 ? `top:${y - r}px;bottom:auto` : `bottom:${innerHeight - y - r}px;top:auto`}`;
    }
    /** Lâché : il glisse jusqu'au bord gauche ou droit, à la hauteur où on l'a laissé. */
    function accrocher() {
        const b = boite()?.querySelector('.des-ouvrir'); if (!b) return; const avant = b.getBoundingClientRect(); place.x = place.x < .5 ? 0 : 1;
        poser(); const r = b.getBoundingClientRect(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) b.animate([{ transform: `translate(${avant.x - r.x}px, ${avant.y - r.y}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, 1.25, .4, 1)' });
    }
    const dessiner = M.dessiner; M.dessiner = () => { dessiner(); poser(); }; addEventListener('resize', poser);
    document.addEventListener('pointerdown', (e) => { if (e.button || !e.target.closest('.des-ouvrir, .plateau h2')) return; const r = boite().querySelector('.des-ouvrir').getBoundingClientRect(); p = { x: e.clientX, y: e.clientY, dx: r.x + r.width / 2 - e.clientX, dy: r.y + r.height / 2 - e.clientY, id: e.pointerId }; });
    addEventListener('pointermove', (e) => {
        if (!p || e.pointerId !== p.id) return; if (!p.bouge && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 7) return;
        if (!p.bouge) { p.bouge = true; boite().classList.add('en-main-des'); } e.preventDefault();
        place = { x: borne((e.clientX + p.dx) / document.documentElement.clientWidth, 0, 1), y: borne((e.clientY + p.dy) / innerHeight, 0, 1) }; poser();
    }, { passive: false });
    const lacher = () => { if (!p) return; const bouge = p.bouge; p = null; if (!bouge) return; boite()?.classList.remove('en-main-des'); accrocher(); coupe = true; setTimeout(() => { coupe = false; }, 60); try { localStorage.setItem(CLE, JSON.stringify(place)); } catch { /* tant pis */ } };
    addEventListener('pointerup', lacher); addEventListener('pointercancel', lacher);
    addEventListener('click', (e) => { if (coupe) { e.preventDefault(); e.stopImmediatePropagation(); coupe = false; } }, true);
    // Deux clics dessus : il retourne dans son coin.
    document.addEventListener('dblclick', (e) => { if (!e.target.closest('.plateau h2')) return; place = null; localStorage.removeItem(CLE); poser(); });
    poser();
})();
