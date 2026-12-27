// Les notifications : toutes au même endroit, en pile à côté du dé. La plus récente devant, les autres au survol (ou au toucher).
(function () {
    const { esc, V } = M, bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    const arrivees = new Map(); const connues = new Set(); let rang = 0;
    const carte = (n, devant, autres) => `<div class="notif${n.cls ? ' ' + n.cls : ''}${devant ? '' : ' derriere'}" data-notif="${esc(n.cle)}" role="status">${n.image || ''}<div class="dit">${n.marque ? `<span class="marque">${n.marque}</span>` : ''}${n.corps}<div class="choix">${n.choix || ''}</div></div>${devant && autres ? `<button type="button" class="combien-notifs" data-pile="1" aria-expanded="${!!V.pile}" aria-label="Voir les ${autres + 1} notifications">+${autres}</button>` : ''}</div>`;
    /** Le résultat d'un dé, ou ce qui vient d'être fait. */
    function resultat() {
        const d = V.dernier; if (!d) return []; d.cle = d.cle || 'fait' + ++rang;
        const jet = d.total != null, titre = d.naturel === 20 ? (d.attaque ? 'Coup critique !' : '20 naturel !') : d.naturel === 1 ? (d.attaque ? 'Échec critique' : '1 naturel') : '';
        return [{ cle: d.cle, cls: 'resultat' + (d.naturel === 20 ? ' vingt' : d.naturel === 1 ? ' un' : ''), image: jet ? `<b class="total-jet">${d.total}</b>` : '', corps: `<div class="nom-notif">${esc(d.nom)}</div>${titre ? `<strong class="titre-notif">${titre}</strong>` : ''}<span class="pale">${esc(d.detail || '')}</span>`,
            choix: (V.avant ? bouton('data-fait="annuler"', 'Annuler') : '') + (d.gestes || [d.geste]).filter(Boolean).map(g => bouton(g[0], g[1])).join('') + (d.jet ? bouton(`data-jet="${d.jet[0]}" data-cle="${d.jet[1]}" data-type="${d.jet[2]}"`, 'Lancer la sauvegarde') : '') + (d.relance && M.P.insp ? bouton('data-fait="relancer"', 'Relancer avec l’inspiration') : '') }];
    }
    M.notifs = () => {
        const L = [...M.annonces(), ...resultat()];
        L.forEach(n => { if (!arrivees.has(n.cle)) arrivees.set(n.cle, ++rang); });
        L.sort((a, b) => arrivees.get(b.cle) - arrivees.get(a.cle)); if (L.length < 2) V.pile = false;
        return L.length && !V.plateau ? `<div class="pile-notifs${V.pile ? ' ouverte' : ''}" data-n="${Math.min(3, L.length)}">${L.map((n, i) => carte(n, !i, L.length - 1)).join('')}</div>` : '';
    };
    /** Une nouvelle venue arrive par la droite. Les autres ne bougent pas. */
    M.montrerNotifs = () => {
        const la = [...document.querySelectorAll('[data-notif]')], calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
        la.forEach(x => { if (!connues.has(x.dataset.notif) && !calme) x.animate([{ opacity: 0, transform: 'translateX(2.5rem)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.2,.4,1)' }); });
        la.forEach(x => connues.add(x.dataset.notif));
    };
    /** Le temps est passé : le résultat s'en va, sauf si on est en train de le lire. */
    M.rangerNotif = () => { const p = document.querySelector('.pile-notifs'); if (p?.matches(':hover') || document.body.classList.contains('ca-roule')) return false; V.dernier = null; if (p) { p.outerHTML = M.notifs(); M.montrerNotifs(); } return true; };
    document.addEventListener('click', (e) => { if (!e.target.closest('[data-pile]')) return; V.pile = !V.pile; const p = document.querySelector('.pile-notifs'); p.classList.toggle('ouverte', V.pile); });
})();
