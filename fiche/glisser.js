// Glisser-déposer, à la souris comme au doigt. data-glisse="genre/…" se prend ; data-depot="…" reçoit.
// data-tri="genre/liste" se range : ce qu'on lâche se pose avant ou après un voisin. data-recoit="genre" accepte aussi un autre genre.
// data-prise="h2" : on n'attrape que par là. Au doigt, on attrape par l'image ou la poignée : le reste de la page continue de défiler.
(function () {
    M.DEPOT = {};                                  // genre → (morceaux, où) => ce qu'on fait
    M.TRI = {};                                    // genre → (quoi, liste, avantQuoi ou null, genre de ce qu'on pose)
    let p = null, quai = null, coupeClic = false;
    const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Un objet qui change de place y va en glissant. À appeler avant de redessiner ; renvoie la suite à lancer après. */
    M.voler = (nom) => {
        const cle = CSS.escape(nom), avant = document.querySelector(`[data-chose="${cle}"]`)?.getBoundingClientRect();
        return (zone) => { const el = document.querySelector(`[data-depot="${CSS.escape(zone)}"] [data-chose="${cle}"]`); if (!el || !avant || calme()) return; const r = el.getBoundingClientRect(); el.animate([{ transform: `translate(${avant.left - r.left}px, ${avant.top - r.top}px)`, opacity: .6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    };
    const convient = (el) => el.dataset.recoit ? el.dataset.recoit === p.genre : !el.dataset.tri && p.genre !== 'ligne' && !M.TRI[p.genre];
    const trie = (el) => el.dataset.tri.split('/')[0] === p.genre || el.dataset.recoit === p.genre;
    const suite = (quoi) => quoi.slice(quoi.indexOf('/') + 1);
    /** Dans une liste à ranger : le voisin devant lequel on se poserait. */
    function place(liste) {
        const l = [...liste.children].filter(e => e.dataset.glisse && e !== p.source), rang = liste.dataset.axe === 'x';
        return l.find(e => { const r = e.getBoundingClientRect(); return rang ? p.y < r.bottom && (p.y < r.top || p.x < r.left + r.width / 2) : p.y < r.top + r.height / 2; }) || null;
    }
    const accepte = (el) => el && convient(el) && !(p.source && el.contains(p.source) && el.dataset.depot === p.de);
    const dessous = (x, y) => { const el = document.elementsFromPoint(x, y).map(e => e.closest('[data-depot]')).find(e => e && convient(e)); return accepte(el) ? el : null; };

    function commencer() {
        const vu = (e) => e.getClientRects().length;      // rien ne peut le recevoir à l'écran : on ne le décolle pas
        if (![...document.querySelectorAll('[data-tri]')].some(e => vu(e) && trie(e)) && ![...document.querySelectorAll('[data-depot]')].some(e => vu(e) && convient(e)) && !(M.V.mj && innerWidth <= 960)) { p = null; return; }
        const r = p.source.getBoundingClientRect(); p.dx = Math.min(p.x - r.left, 60); p.dy = Math.min(p.y - r.top, 50);
        p.copie = document.createElement('div'); p.copie.className = 'bb en-main'; p.copie.innerHTML = (p.source.querySelector('.image')?.outerHTML || '') + `<span>${p.source.dataset.dit ? M.esc(p.source.dataset.dit) : p.source.querySelector('h3, .nom')?.innerHTML || ''}</span>`;
        document.body.append(p.copie); p.source.classList.add('parti'); document.body.classList.add('glisse'); document.body.dataset.g = p.genre;
        // Petit écran : les personnes ne sont pas toutes visibles, on les montre en haut le temps du geste.
        if (innerWidth <= 960 && M.V.mj && !M.TRI[p.genre]) { quai = document.createElement('div'); quai.className = 'bb quai'; quai.innerHTML = [...M.gens().map(q => [q, M.nomDe(q)]), ['table', 'Butin commun']].map(([k, n]) => `<div data-depot="${M.esc(k)}">${M.esc(n)}</div>`).join(''); document.body.append(quai); }
        bouger();
    }
    function bouger() {
        p.copie.style.transform = `translate(${p.x - p.dx}px, ${p.y - p.dy}px) rotate(-2deg)`; const c = dessous(p.x, p.y);
        const l = document.elementsFromPoint(p.x, p.y).map(e => e.closest('[data-tri]')).find(e => e && trie(e)) || null, v = l && place(l);
        if (l !== p.liste || v !== p.voisin) { p.liste?.classList.remove('fin'); p.voisin?.classList.remove('avant'); p.liste = l; p.voisin = v; if (v) v.classList.add('avant'); else l?.classList.add('fin'); }
        if (c !== p.cible) { p.cible?.classList.remove('vise'); c?.classList.add('vise'); p.cible = c; }
    }
    function defiler() { if (!p?.copie) return; const haut = document.querySelector('.bandeau')?.offsetHeight || 0, bord = 70, v = p.y < haut + bord && !quai ? -9 : p.y > innerHeight - bord - (innerWidth <= 960 ? 60 : 0) ? 9 : 0; if (v) { scrollBy(0, v); bouger(); } p.boucle = requestAnimationFrame(defiler); }
    function finir(poser) {
        if (!p) return; const f = p; p = null; cancelAnimationFrame(f.boucle); f.copie?.remove(); quai?.remove(); quai = null; f.source.classList.remove('parti'); f.cible?.classList.remove('vise'); document.body.classList.remove('glisse'); delete document.body.dataset.g; f.liste?.classList.remove('fin'); f.voisin?.classList.remove('avant');
        if (!f.copie) return; coupeClic = true; setTimeout(() => { coupeClic = false; }, 60);
        if (poser && f.liste) return M.TRI[f.liste.dataset.tri.split('/')[0]](suite(f.quoi), suite(f.liste.dataset.tri), f.voisin ? suite(f.voisin.dataset.glisse) : null, f.genre);
        if (poser && f.cible) { const [genre, ...reste] = f.quoi.split('/'); M.DEPOT[genre]?.(reste, f.cible.dataset.depot); }
    }
    document.addEventListener('pointerdown', (e) => {
        const s = e.target.closest('[data-glisse]'); if (!s || p || e.button || e.target.closest('button, a, input, select, textarea, [contenteditable]') || (e.pointerType !== 'mouse' && !e.target.closest('.image, .poignee')) || (s.dataset.prise && !e.target.closest(s.dataset.prise))) return;
        p = { source: s, quoi: s.dataset.glisse, genre: s.dataset.glisse.split('/')[0], de: s.closest('[data-depot]')?.dataset.depot, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, id: e.pointerId }; if (e.pointerType === 'mouse') e.preventDefault();
    });
    document.addEventListener('pointermove', (e) => { if (!p || e.pointerId !== p.id) return; p.x = e.clientX; p.y = e.clientY; if (!p.copie) { if (Math.hypot(p.x - p.x0, p.y - p.y0) < 7) return; commencer(); if (p) defiler(); } else bouger(); });
    document.addEventListener('pointerup', (e) => { if (p && e.pointerId === p.id) finir(true); });
    document.addEventListener('pointercancel', () => finir(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && p?.copie) finir(false); });
    document.addEventListener('click', (e) => { if (coupeClic) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
})();
