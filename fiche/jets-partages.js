// Les jets partagés : à une table en ligne, chacun choisit qui voit ses dés. La base (docs/base-4-jets.sql) ne donne à chacun que ce qu'il a le droit de voir.
// Un jet partagé arrive dans la pile des notifications des autres, et reste dans la liste « Les jets de la table ».
(function () {
    const F = window.FICHE, { V, esc, bloc, ligne: X } = M;
    const CHOIX = M.coteMJ ? [['tous', 'Toute la table', 'Tes joueurs voient tes jets.'], ['personne', 'Personne', 'Tes jets restent derrière l’écran.']]
        : [['tous', 'Tout le monde', 'Tes alliés et ton MJ voient tes jets.'], ['joueurs', 'Les joueurs', 'Tes alliés voient tes jets, pas ton MJ.'], ['mj', 'Le MJ', 'Ton MJ voit tes jets, pas tes alliés.'], ['personne', 'Personne', 'Tes jets restent sur ta fiche.']];
    const cle = () => 'bb-jets-pour_' + (M.coteMJ ? 'mj' : F.id), DEPART = M.coteMJ ? 'personne' : 'tous';
    const pour = () => { const v = localStorage.getItem(cle()); return CHOIX.some(c => c[0] === v) ? v : DEPART; };
    const table = () => M.coteMJ ? M.ligneMJ.id() : M.ligneJoueur.id(), perso = () => M.coteMJ ? null : F.id;
    let ici = '', dernier = null, recus = [], frais = [], enCours = false, encore = false, ferme = false;       // ferme : la base ne connaît pas encore les jets
    const suivre = () => { const t = table() || ''; if (t !== ici) { ici = t; dernier = null; recus = []; frais = []; } return ici; };
    const ranger = (j) => { recus.unshift(j); recus.length = Math.min(recus.length, 12); };
    const propre = (j) => ({ id: +j.id || 0, nom: String(j.nom || '').slice(0, 80), quoi: String(j.quoi || '').slice(0, 80), total: +j.total || 0, detail: String(j.detail || '').slice(0, 160), naturel: +j.naturel || 0, pour: j.pour, quand: Date.parse(j.quand) || Date.now() });

    // ---------- Envoyer ----------
    const noterJet = M.noterJet;
    M.noterJet = (j) => {
        noterJet(j); const p = pour(); if (p === 'personne' || ferme || V.lecture || !Number.isFinite(+j.total) || !suivre() || !X.connecte()) return;
        const jet = { quoi: String(j.nom || 'Jet').slice(0, 80), total: Math.round(+j.total), detail: String(j.detail || '').slice(0, 160), naturel: j.naturel === 20 || j.naturel === 1 ? j.naturel : 0 };
        X.appel('groupe_jet', { p_id: ici, p_perso: perso(), p_jet: jet, p_pour: p }).then(() => { ranger({ ...jet, nom: 'Toi', quand: Date.now() }); rafraichir(); }).catch(souci);
    };
    const souci = (e) => { if (e.code === 'PAS_PRETE') { ferme = true; rafraichir(); } else if (!e.code) console.error('[jets]', e); };

    // ---------- Recevoir ----------
    M.releverJets = async () => {
        if (ferme || !suivre() || !X.connecte()) return; if (enCours) { encore = true; return; } enCours = true; const la = ici;
        try {
            do {
                encore = false; const r = await X.appel('groupe_jets_lire', { p_id: la, p_perso: perso(), p_apres: dernier }); if (la !== ici) return;
                const l = (r.jets || []).map(propre), premier = dernier === null; dernier = +r.dernier || 0; if (!l.length) continue;
                l.forEach(ranger); if (!premier) l.slice(-4).forEach(montrer); rafraichir();
            } while (encore);
        } catch (e) { souci(e); } finally { enCours = false; }
    };
    function montrer(j) { const n = { cle: 'jet-table' + j.id, jet: j }; frais.push(n); setTimeout(() => oter(n), 9000); }
    function oter(n) { if (document.querySelector('.pile-notifs')?.matches(':hover')) return void setTimeout(() => oter(n), 1500); frais = frais.filter(x => x !== n); refaire(); }
    const notifs = M.annonces;
    M.annonces = () => [...notifs(), ...(V.lecture ? [] : frais.map(({ cle: c, jet: j }) => ({ cle: c, cls: 'resultat jet-table' + (j.naturel === 20 ? ' vingt' : j.naturel === 1 ? ' un' : ''), image: `<b class="total-jet">${j.total}</b>`, marque: esc(j.nom) + (j.pour === 'mj' ? ', pour toi seul' : ''),
        corps: `<div class="nom-notif">${esc(j.quoi)}</div>${j.naturel ? `<strong class="titre-notif">${j.naturel} naturel${j.naturel === 20 ? ' !' : ''}</strong>` : ''}<span class="pale">${esc(j.detail)}</span>` })))];
    /** Refait seulement la pile : rien ne bouge sous les doigts. On attend la fin des dés qui roulent. */
    function refaire() {
        if (document.body.classList.contains('ca-roule')) return void setTimeout(refaire, 500);
        const p = document.querySelector('.pile-notifs'), html = M.notifs(); if (p) p.outerHTML = html; else document.querySelector('.des > div')?.insertAdjacentHTML('beforeend', html); M.montrerNotifs();
    }
    function rafraichir() { const l = document.querySelector('.jets-table'); if (l) l.outerHTML = contenu(); refaire(); }

    // ---------- Choisir qui voit, et relire ----------
    const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
    function contenu() {
        suivre(); const p = pour(), actif = CHOIX.find(c => c[0] === p);
        return `<div class="jets-table">${!ici ? '<p class="pale">Pour partager les jets, il faut une table en ligne.</p>' : ferme ? '<p class="pale">Le partage des jets n’est pas encore ouvert sur ce site.</p>'
            : `<p class="qui-voit" id="qui-voit">Qui voit mes jets ?</p><div class="choix" role="radiogroup" aria-labelledby="qui-voit">${CHOIX.map(([v, t]) => `<button type="button" role="radio" class="puce${v === p ? ' on' : ''}" aria-checked="${v === p}" data-jets-pour="${v}">${t}</button>`).join('')}</div><p class="pale">${actif[2]}</p>
            ${recus.length ? `<ol class="histo">${recus.map(j => `<li class="${j.naturel === 20 ? 'vingt' : j.naturel === 1 ? 'un' : ''}"><b>${j.total}</b><span><span class="nom">${esc(j.nom)}</span><br><span class="pale">${esc(j.quoi)}</span></span><small class="pale">${heure(j.quand)}</small></li>`).join('')}</ol>` : '<p class="pale">Les prochains jets partagés s’écriront ici.</p>'}`}</div>`;
    }
    M.jetsTable = contenu;
    M.BLOCS.jetsTable = ['Les jets de la table', () => M.P.groupe ? bloc('Les jets de la table', contenu()) : ''];
    const vu = M.blocVu; M.blocVu = (k) => k === 'jetsTable' ? !!M.P.groupe : vu(k);
    document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-jets-pour]'); if (!b) return; localStorage.setItem(cle(), b.dataset.jetsPour); rafraichir();
        document.querySelector(`[data-jets-pour="${b.dataset.jetsPour}"]`)?.focus({ preventScroll: true });
    });
})();
