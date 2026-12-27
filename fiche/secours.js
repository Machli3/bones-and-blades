// La copie de secours : chaque jour, la fiche garde le personnage tel qu'il était avant le premier changement.
// Ici on compare cette copie avec la fiche d'aujourd'hui, puis on choisit de revenir en arrière ou non.
(function () {
    const F = window.FICHE, { esc } = M;
    const LISTES = [['attaques', 'Attaques'], ['sorts', 'Sorts'], ['capacites', 'Capacités'], ['objets', 'Équipement'], ['compagnons', 'Compagnons'], ['quetes', 'Quêtes'], ['notes', 'Notes'], ['gens', 'Personnes et lieux']];
    const signe = (n) => (n < 0 ? '−' : '+') + Math.abs(n), texte = (x) => String(x ?? '').trim() || 'rien';

    /** Ce qu'on compare, écrit comme on le lit sur la fiche. */
    function photo() {
        const P = M.P, v = (k) => { try { return M.val(k).total; } catch { return '?'; } }, un = {}, listes = {};
        Object.assign(un, { Nom: P.nom, Classe: [M.direClasse(P), P.sousClasse].filter(Boolean).join(', '), Espèce: P.espece, Historique: P.historique, 'Points de vie': `${P.pv} / ${v('pvmax')}`, 'Points de vie temporaires': P.temp || 0, 'Classe d’armure': v('ca'), Vitesse: v('vitesse'), Expérience: P.xp,
            'Dés de vie dépensés': P.dv, États: P.etats.join(', '), Épuisement: P.epuise, Inspiration: P.insp ? 'prête' : 'non', Bourse: M.direPieces(P.pieces), Langues: P.langues, Outils: P.outils, 'Emplacements de sorts pris': P.emp.map(([max, pris], i) => max && pris ? `niveau ${i + 1} : ${pris}` : '').filter(Boolean).join(', ') });
        M.CARACS.forEach(([k, nom]) => { un[nom] = P.scores[k]; });
        LISTES.forEach(([k, nom]) => { const m = new Map(); (P[k] || []).forEach(x => { const { src, res, rang, ...reste } = x; m.set(x.nom, { qte: k === 'objets' ? +x.qte || 0 : null, tout: JSON.stringify(reste) }); }); listes[nom] = m; });
        return { un, listes };
    }
    /** Le personnage de la copie, lu à côté : la fiche ouverte n'est pas touchée. */
    function ancienne(c) { const rendre = F.emprunter({ genre: 'fichier', data: c.cles }); if (!rendre) return null; try { return photo(); } finally { rendre(); } }
    function comparer(avant, la) {
        const L = Object.keys(la.un).filter(k => texte(avant.un[k]) !== texte(la.un[k])).map(k => [k, texte(avant.un[k]), texte(la.un[k])]);
        Object.entries(la.listes).forEach(([nom, m]) => {
            const a = avant.listes[nom], plus = [...m.keys()].filter(n => !a.has(n)), moins = [...a.keys()].filter(n => !m.has(n)), change = [...m].filter(([n, x]) => a.has(n) && a.get(n).tout !== x.tout).map(([n, x]) => x.qte !== a.get(n).qte ? `${n} (${signe(x.qte - a.get(n).qte)})` : n);
            const dit = [[plus, 'Ajouté'], [moins, 'Enlevé'], [change, 'Modifié']].filter(([l]) => l.length).map(([l, t]) => `${t} : ${l.slice(0, 12).join(', ')}${l.length > 12 ? ` et ${l.length - 12} autres` : ''}`);
            if (dit.length) L.push([nom, null, dit]);
        });
        return L;
    }
    function ouvrir() {
        const c = F.copie(); if (!c) return; F.garder();
        const avant = ancienne(c), jour = new Date(c.jour).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }), L = avant ? comparer(avant, photo()) : [];
        const lignes = L.map(([k, a, b]) => `<li><b>${esc(k)}</b>${a === null ? b.map(x => `<span>${esc(x)}</span>`).join('') : `<span class="avant-apres"><span>${esc(a)}</span><i aria-label="devenu"></i><span>${esc(b)}</span></span>`}</li>`).join('');
        const corps = `<p>La copie date du ${jour}, avant ton premier changement de ce jour-là.</p>${!avant ? '<p class="pale">La comparaison n’a pas pu se faire.</p>' : L.length ? `<h3>Ce qui a changé depuis</h3><p class="pale">À gauche la copie, à droite ta fiche d’aujourd’hui.</p><ul class="compare-copie">${lignes}</ul>` : '<p>Rien d’important n’a changé depuis : ta fiche et la copie se ressemblent.</p>'}`;
        M.outils.ouvrir('Copie de secours', corps + (L.length || !avant ? '<p>Si tu reviens à la copie, tous ces changements sont perdus.</p>' : ''), L.length || !avant ? { garder: 'Revenir à la copie', fermer: 'Garder ma fiche', valider: () => setTimeout(F.restaurer) } : { garder: 'Fermer', fermer: '' });
    }
    document.addEventListener('click', (e) => { if (e.target.closest('[data-c="secours"]')) ouvrir(); });
})();
