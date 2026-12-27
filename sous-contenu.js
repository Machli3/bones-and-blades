// =====================================================
// sous-contenu.js : les sous-classes d'une classe qu'on est en train de créer
// (et les sous-races d'une race). Trouvées dans un texte collé, collées une à une
// ou écrites à la main, elles ont les mêmes cases que la classe, et
// s'enregistrent en même temps qu'elle.
//
// Un bloc par sous-classe : son nom, « Tout lire », « Modifier », « Retirer ».
// homebrew.js prête ses outils de formulaire (`outils`).
// =====================================================
(function () {
    'use strict';
    const { esc } = window.Outils;

    window.SousContenu = function (outils) {
        const { field, wireForm, lireCases, montrerTrouve, allongerTout, SCHEMAS, SOUS, UN, PLURIEL, LECTURES } = outils;
        const blocs = new WeakMap();                              // bloc → { type, r } : ce qui a été lu, avant toute retouche
        const cap = (r) => (r.traits || r.features || []).map(t => t.name).filter(n => n && !/^augmentation de/i.test(n)).join(', ');

        /** Le cadre, en haut du formulaire d'une nouvelle classe. */
        const html = (type) => `<section class="hb-field hb-large hb-futures" id="hb-futures" data-mere="${type}">
            <h3 class="hb-lbl">${PLURIEL[SOUS[type]]}</h3>
            <p class="hb-note" data-dit></p><div class="hb-futures-liste"></div>
            <div class="hb-futures-colle" hidden><textarea class="hb-in" rows="8" aria-label="Texte à coller" placeholder="Colle ici ${UN[SOUS[type]]}, de son nom jusqu’à la fin."></textarea>
                <div class="rg-actions"><button type="button" class="bb-btn" data-futur="lire">Ajouter</button><button type="button" class="bb-lien" data-futur="fermer">Annuler</button><span class="hb-msg" role="status"></span></div></div>
            <div class="rg-actions" data-boutons><button type="button" class="bb-btn" data-futur="nouveau">Créer ${UN[SOUS[type]]}</button><button type="button" class="bb-lien" data-futur="coller">Coller un texte</button></div></section>`;

        function dire(cadre, trouvees) {
            const n = cadre.querySelectorAll('.hb-futur').length, noms = PLURIEL[SOUS[cadre.dataset.mere]].toLowerCase();
            cadre.querySelector('[data-dit]').textContent = trouvees ? 'Trouvées dans ton texte. Tu peux les lire et les modifier ici ; elles s’enregistrent en même temps.'
                : n ? 'Elles s’enregistrent en même temps.' : `Si tu veux, ajoute ses ${noms} tout de suite. Tu pourras aussi le faire plus tard.`;
        }
        const titrer = (bloc, r) => {
            bloc.querySelector('strong').textContent = r.name || 'Sans nom';
            bloc.querySelector('.hb-futur-tete .hb-note').textContent = (r.speed && blocs.get(bloc).type === 'races' ? 'Une race à part. ' : '') + cap(r);
        };
        /** Ce que contient un bloc maintenant, retouches comprises. */
        function lire(bloc) {
            const { type, r } = blocs.get(bloc), corps = bloc.querySelector('.hb-futur-corps'), out = JSON.parse(JSON.stringify(r));
            if (corps.childElementCount) lireCases(corps, type, out);
            return out;
        }
        function montrer(bloc, quoi) {
            const vue = bloc.querySelector('.rg-detail'), corps = bloc.querySelector('.hb-futur-corps'), { type, r } = blocs.get(bloc);
            const cible = quoi === 'lire' ? vue : corps, ouvrir = cible.hidden;
            if (ouvrir && quoi === 'lire') montrerTrouve(vue, /class/.test(type) ? 'classes' : 'races', lire(bloc));
            if (ouvrir && quoi === 'modifier' && !corps.childElementCount) {
                corps.innerHTML = `<div class="hb-field hb-large"><label class="hb-lbl">Nom</label><input class="hb-in" data-k="name" value="${esc(r.name || '')}" placeholder="Son nom"></div>`
                    + SCHEMAS[type].filter(f => f.t !== 'parent').map(f => field(f, r)).join('');
                wireForm(corps, type);
                ['input', 'click'].forEach(e => corps.addEventListener(e, () => titrer(bloc, lire(bloc))));
            }
            vue.hidden = !(ouvrir && quoi === 'lire');
            corps.hidden = !(ouvrir && quoi === 'modifier');
            bloc.querySelectorAll('[data-futur="lire-tout"], [data-futur="modifier"]').forEach(b => b.setAttribute('aria-expanded', String(!(b.dataset.futur === 'modifier' ? corps : vue).hidden)));
            if (!ouvrir) return;
            allongerTout();
            window.Arrivees.deplier(cible);
        }
        function ajouter(cadre, r, ouvert) {
            const type = r.speed && cadre.dataset.mere === 'races' ? 'races' : SOUS[cadre.dataset.mere], bloc = document.createElement('div');
            bloc.className = 'hb-futur';
            bloc.innerHTML = `<div class="hb-futur-tete"><div><strong></strong><span class="hb-note"></span></div>
                <button type="button" class="bb-lien" data-futur="lire-tout" aria-expanded="false">Tout lire</button><button type="button" class="bb-lien" data-futur="modifier" aria-expanded="false">Modifier</button><button type="button" class="bb-lien" data-futur="retirer">Retirer</button></div>
                <div class="rg-detail" hidden></div><div class="hb-futur-corps" hidden></div>`;
            blocs.set(bloc, { type, r });
            titrer(bloc, r);
            cadre.querySelector('.hb-futures-liste').append(bloc);
            if (ouvert) { montrer(bloc, 'modifier'); bloc.querySelector('[data-k="name"]').focus({ preventScroll: true }); bloc.scrollIntoView({ block: 'nearest' }); }
            return bloc;
        }
        function retirer(cadre, bloc) {
            const apres = bloc.nextSibling, liste = bloc.parentNode, nom = lire(bloc).name || 'Sans nom';
            bloc.remove(); dire(cadre);
            if (window.showUndoToast) window.showUndoToast(`« ${nom} » retirée.`, () => { liste.insertBefore(bloc, apres && apres.parentNode === liste ? apres : null); dire(cadre); });
        }
        function lireColle(cadre) {
            const zone = cadre.querySelector('.hb-futures-colle'), dit = zone.querySelector('.hb-msg'), t = zone.querySelector('textarea'), L = LECTURES[SOUS[cadre.dataset.mere]];
            const lu = t.value.trim() ? window.CollerTexte[L.lire](t.value) : null;
            if (!lu || lu.reconnu === false || L.repere.every(k => lu.manque.some(m => m.k === k))) { dit.textContent = lu ? L.refus : 'Colle d’abord un texte.'; dit.className = 'hb-msg is-bad'; return; }
            dit.textContent = ''; t.value = '';
            ouvrirColle(cadre, false);
            ajouter(cadre, lu.entree, true);
            dire(cadre);
        }
        function ouvrirColle(cadre, oui) {
            cadre.querySelector('.hb-futures-colle').hidden = !oui;
            cadre.querySelector('[data-boutons]').hidden = oui;
            if (oui) cadre.querySelector('.hb-futures-colle textarea').focus();
        }
        function brancher(cadre) {
            dire(cadre);
            cadre.addEventListener('click', (e) => {
                const b = e.target.closest('[data-futur]'); if (!b) return;
                const bloc = b.closest('.hb-futur'), quoi = b.dataset.futur;
                if (quoi === 'nouveau') { ajouter(cadre, { name: '' }, true); dire(cadre); }
                else if (quoi === 'coller' || quoi === 'fermer') ouvrirColle(cadre, quoi === 'coller');
                else if (quoi === 'lire') lireColle(cadre);
                else if (quoi === 'lire-tout') montrer(bloc, 'lire');
                else if (quoi === 'modifier') montrer(bloc, 'modifier');
                else if (quoi === 'retirer') retirer(cadre, bloc);
            });
        }
        return {
            html, brancher,
            trouvees(cadre, liste) { liste.forEach(r => ajouter(cadre, r)); dire(cadre, true); },
            /** Tout ce qu'il faut enregistrer : [{ type, r }]. Un bloc laissé vide est ignoré ; un bloc rempli mais sans nom s'ouvre, et rend null. */
            tout(cadre) {
                const out = [];
                for (const bloc of cadre.querySelectorAll('.hb-futur')) {
                    const r = lire(bloc);
                    if (r.name) { out.push({ type: blocs.get(bloc).type, r }); continue; }
                    if (!cap(r) && !(r.desc || []).length) continue;
                    if (bloc.querySelector('.hb-futur-corps').hidden) montrer(bloc, 'modifier');
                    bloc.querySelector('[data-k="name"]').focus();
                    return null;
                }
                return out;
            }
        };
    };
})();
