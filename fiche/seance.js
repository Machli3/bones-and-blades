// La prochaine séance : le MJ la fixe, chacun la voit et peut la mettre dans son agenda, avec des rappels.
(function () {
    const { esc, V } = M, S = () => M.P.groupe?.seance, bouton = (attr, t, cls = 'bb-lien') => `<button type="button" class="${cls}" ${attr}>${t}</button>`;
    M.jourSeance = (d) => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + d.slice(11, 16).replace(':', ' h ').replace(/ 00$/, '');
    const deux = (n) => String(n).padStart(2, '0'), brut = (d) => `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}T${deux(d.getHours())}${deux(d.getMinutes())}00`;
    const bornes = () => { const a = new Date(S().quand), z = new Date(a.getTime() + (S().duree || 4) * 36e5); return [brut(a), brut(z)]; };
    const titre = () => 'Séance : ' + (V.mj ? M.tableMJ() : M.P.groupe.nom);
    M.blocSeance = () => { const s = S(); return `<p class="pale">${s ? esc(M.jourSeance(s.quand)) + (s.mot ? '<br>' + esc(s.mot) : '') : 'Pas encore de date'}</p>${s ? bouton('data-seance="agenda"', 'Mettre dans mon agenda') : ''}`; };

    /** Le fichier d'agenda, lu par Apple, Outlook et les autres. Les heures sont celles de l'appareil. */
    M.fichierAgenda = (rappels) => { const [a, z] = bornes(), net = (t) => String(t).replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
        return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bones and Blades//FR', 'BEGIN:VEVENT', `UID:seance-${a}@bones-and-blades`, `DTSTAMP:${brut(new Date())}`, `DTSTART:${a}`, `DTEND:${z}`, `SUMMARY:${net(titre())}`, ...(S().mot ? [`DESCRIPTION:${net(S().mot)}`] : []),
            ...rappels.flatMap(r => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${net(titre())}`, `TRIGGER:-${r}`, 'END:VALARM']), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n'); };
    function agenda() {
        const [a, z] = bornes(), lien = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(titre())}&dates=${a}/${z}`;
        M.outils.ouvrir('Mettre dans mon agenda', `<p>${esc(M.jourSeance(S().quand))}</p><h3>Me le rappeler</h3><label class="case-oui"><input type="checkbox" name="veille" checked>La veille</label><label class="case-oui"><input type="checkbox" name="heures" checked>Deux heures avant</label>
            <h3>Quel agenda ?</h3><div class="choix">${bouton('data-seance="fichier"', 'Téléphone, Apple, Outlook', 'bb-btn')}<a class="bb-btn" href="${lien}" target="_blank" rel="noopener">Google Agenda</a></div><p class="pale">Google Agenda met ses propres rappels, ceux que tu as réglés chez lui.</p>`, { garder: 'Fermer', fermer: '' });
    }
    function fixer() {
        const s = S() || { quand: '', duree: 4, mot: '' }, { champ } = M.outils;
        M.outils.ouvrir('Prochaine séance', `<div class="grille">${champ(['quand', 'Quel jour, à quelle heure', 'datetime-local'], s)}${champ(['duree', 'Combien d’heures', 'number', 'min="1" max="24"'], s)}</div>${champ(['mot', 'Un mot pour tes joueurs', 'text', 'maxlength="120" placeholder="On joue en vocal, amenez vos fiches"'], s)}<p class="pale">Tes joueurs seront prévenus. </p>`, { suite: S() ? bouton('data-seance="oter"', 'Enlever la date', 'bb-lien danger') : '', valider: (f) => {
            M.P.groupe.seance = f.quand ? { quand: f.quand, duree: +f.duree || 4, mot: f.mot.trim() } : null; M.outils.annoncer(f.quand ? 'Séance fixée' : 'Date effacée', null, f.quand ? M.jourSeance(f.quand) : '', M.outils.avantFen()); } });
    }
    document.addEventListener('click', (e) => {
        const d = e.target.closest('button')?.dataset; if (!d?.seance) return;
        if (d.seance === 'fixer') return fixer();
        if (d.seance === 'oter') { const a = M.outils.avantFen(); M.P.groupe.seance = null; M.outils.fermer(); M.outils.annoncer('Date enlevée', null, '', a); return M.dessiner(); }
        if (d.seance === 'vue') { V.seanceVue = S().quand; return M.dessiner(); }
        if (d.seance === 'agenda') { V.seanceVue = S().quand; M.dessiner(); return agenda(); }
        const f = document.querySelector('#fenetre form').elements, r = [f.veille.checked && 'P1D', f.heures.checked && 'PT2H'].filter(Boolean), a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([M.fichierAgenda(r)], { type: 'text/calendar' })); a.download = 'seance.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    });
})();
