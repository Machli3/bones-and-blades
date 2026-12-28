// =====================================================
// contenu-ecrans.js — les écrans de « Mon contenu » autour du formulaire :
// lire une fiche, la corbeille, « À vérifier », les filtres d'une liste, plusieurs fiches collées d'un coup.
// Les données viennent de contenu-soin.js ; homebrew.js prête ses outils et reste maître de la navigation.
// =====================================================
(function () {
    'use strict';
    const { esc } = window.Outils, S = window.ContenuSoin, HB = () => window.SRD.homebrew;
    const ED = { 2014: '5e', 2024: '5.5e' };

    window.ContenuEcrans = function (outils) {
        const { boite, aller, quitter, dessinDe, lignes, enfants, remplir, fabriquer, relire, montrerTrouve, SOUS, UN, PLURIEL } = outils;
        const catDe = (type) => (HB().TYPES.find(t => t.id === type) || {}).cat;
        const dire = (t) => window.showAppToast && window.showAppToast(t, '#3d7a3d');
        const nomme = (e) => esc(e.name) + (e.autre_nom ? ` <small class="rg-ou">ou ${esc(e.autre_nom)}</small>` : '');

        // ---------- Lire ----------
        let lue = null;
        function lire(type, e) {
            lue = { type, e };
            const sous = SOUS[type], filles = sous ? enfants(type, e.id) : [], mere = e.parent_name && `${type === 'subclasses' ? 'Classe' : 'Race'} : ${e.parent_name}`;
            boite().innerHTML = `<article class="hb-lecture"><div class="hb-lecture-haut"><button type="button" class="cd-bouton" data-lue="dessin" aria-label="Changer son dessin" title="Changer son dessin">${dessinDe(type, e)}</button><div><h2 class="rg-titre">${nomme(e)}</h2>
                <p class="hb-note">${esc([type.startsWith('sub') ? mere : HB().subtitle(type, e), ED[e.edition] || '5e et 5.5e'].filter(Boolean).join(', '))}</p></div></div>
                <div class="rg-actions"><button type="button" class="bb-btn bb-btn-plein" data-lue="modifier">Modifier</button><button type="button" class="bb-btn" data-lue="dupliquer">Dupliquer</button><button type="button" class="bb-lien" data-lue="jeter">Supprimer</button></div>
                <div class="rg-detail">${window.SRD.renderEntry(catDe(type), Object.assign({}, e, { source: 'perso' }))}</div>
                ${sous ? `<section><h3 class="hb-ailleurs">${PLURIEL[sous]}</h3>${filles.length ? lignes(sous, filles) : ''}<div class="rg-actions"><button type="button" class="bb-btn" data-lue="fille">Créer ${UN[sous]}</button></div></section>` : ''}</article>`;
        }
        /** Supprime, avec quelques secondes pour annuler ; ensuite, la corbeille la garde 30 jours. */
        function jeter(type, e, apres) {
            const index = HB().indexOf(type, e.id);
            S.jeter(type, e);
            if (apres) apres();
            const annuler = () => { S.reprendre(type, e.id, index); relire(); };
            if (window.showUndoToast) window.showUndoToast(`« ${e.name} » est dans la corbeille.`, annuler);
        }
        function clicLecture(ev) {
            const l = ev.target.closest('.rw-link[data-id]');
            if (l && !window.Adresses.ailleurs(ev)) {                       // un lien du texte : une création se lit ici, le reste dans les règles
                ev.preventDefault();
                const t = HB().TYPES.find(t => t.cat === l.dataset.cat && HB().get(t.id, l.dataset.id));
                if (t) aller({ type: t.id, vue: 'lire', id: l.dataset.id }); else window.RulesPage.open('homebrew-screen', l.dataset.cat, l.dataset.id);
                return true;
            }
            const b = ev.target.closest('[data-lue]'); if (!b || !lue) return false;
            const { type, e } = lue;
            if (b.dataset.lue === 'dessin') {
                const k = type === 'masteries' ? 'dessin' : 'icone', sans = Object.assign({}, e, { [k]: '' });
                window.ChoixDessin.ouvrir({ actuel: (k === 'dessin' && e.dessin ? window.Icones.botte(e.id, e.dessin) : e[k]) || '', auto: dessinDe(type, sans) }).then(v => {
                    if (v == null) return;
                    const neuf = HB().save(type, Object.assign({}, e, { [k]: v }));
                    lire(type, neuf); boite().querySelector('[data-lue="dessin"]').focus({ preventScroll: true });
                });
            } else if (b.dataset.lue === 'modifier') aller({ type, vue: 'modifier', id: e.id });
            else if (b.dataset.lue === 'fille') aller({ type: SOUS[type], vue: 'nouveau', parent: e.id });
            else if (b.dataset.lue === 'jeter') jeter(type, e, () => quitter(type));
            else {
                const copie = JSON.parse(JSON.stringify(e));
                delete copie.id; delete copie.modifie;
                copie.name += ' (copie)';
                remplir(type, copie);
            }
            return true;
        }

        // ---------- La corbeille et « À vérifier » ----------
        const retour = (type) => `<div class="hb-actions"><button type="button" class="bb-btn" data-soin="fermer" data-type="${type}">Revenir à la liste</button></div>`;
        function corbeille(type) {
            const l = S.corbeille();
            boite().innerHTML = `<h2 class="rg-titre">Corbeille</h2><p class="hb-note">Ce que tu supprimes reste ici 30 jours, sur cet appareil.</p>${l.length ? `<ul class="rg-livres hb-lignes">${l.map(x =>
                `<li><div class="hb-ligne">${dessinDe(x.type, x.entree)}<strong>${nomme(x.entree)}</strong><span>${esc(PLURIEL[x.type])}, encore ${S.reste(x)} jour${S.reste(x) > 1 ? 's' : ''}</span></div>
                <button type="button" class="bb-btn" data-soin="reprendre" data-type="${x.type}" data-id="${esc(x.entree.id)}">Remettre</button><button type="button" class="bb-lien" data-soin="oublier" data-type="${x.type}" data-id="${esc(x.entree.id)}">Effacer</button></li>`).join('')}</ul>` : '<p class="hb-rien">La corbeille est vide.</p>'}${retour(type)}`;
        }
        /** Chaque rubrique ne montre que ses fiches ; les sous-classes vont avec les classes, les sous-espèces avec les espèces. */
        const famille = (type) => (HB().TYPES.find(t => t.id === type) || {}).parent || type;
        const aVerifier = (type) => S.aVerifier().filter(x => famille(x.type) === famille(type));
        function verifier(type) {
            const l = aVerifier(type);
            boite().innerHTML = `<h2 class="rg-titre">À vérifier : ${esc(PLURIEL[famille(type)].toLowerCase())}</h2><p class="hb-note">${l.length ? 'Ce qui paraît incomplet ou mal collé. Si une fiche est bien comme ça, dis-le : elle ne reviendra plus ici.' : 'Tout est en ordre.'}</p>${l.length ? `<ul class="rg-livres hb-lignes">${l.map(({ type: t, e, raisons }) =>
                `<li><a href="${esc(window.Adresses.contenu({ type: t, vue: 'modifier', id: e.id }))}" data-soin="ouvrir" data-type="${t}" data-id="${esc(e.id)}">${dessinDe(t, e)}<strong>${nomme(e)}</strong><span>${esc(raisons.join(' ; '))}</span></a>
                <button type="button" class="bb-lien" data-soin="normal" data-type="${t}" data-id="${esc(e.id)}">C’est normal</button></li>`).join('')}</ul>` : ''}${retour(type)}`;
        }
        async function clicSoin(ev) {
            const b = ev.target.closest('[data-soin]'); if (!b || window.Adresses.ailleurs(ev)) return;
            ev.preventDefault();
            const { soin, type, id } = b.dataset;
            if (soin === 'fermer') return quitter(type);
            if (soin === 'ouvrir') return aller({ type, vue: 'modifier', id });
            if (soin === 'normal') { S.cestNormal(type, id); verifier(type); }
            if (soin === 'reprendre') { const e = S.reprendre(type, id); corbeille(type); if (e) dire(`« ${e.name} » est de retour.`); }
            if (soin === 'oublier') {
                const x = S.corbeille().find(x => x.type === type && x.entree.id === id);
                if (x && await window.Dialogue.confirmer({ titre: 'Effacer pour de bon ?', message: `« ${x.entree.name} » ne pourra plus être retrouvé.`, confirmer: 'Effacer', danger: true })) { S.oublier(type, id); corbeille(type); }
            }
        }
        /** Sous la recherche : les deux portes, quand il y a quelque chose derrière. */
        function portes(el, type) {
            const v = aVerifier(type).length, c = S.corbeille().length;
            el.innerHTML = (v ? `<button type="button" class="bb-lien" data-porte="verifier">À vérifier (${v})</button>` : '') + (c ? `<button type="button" class="bb-lien" data-porte="corbeille">Corbeille (${c})</button>` : '');
            el.hidden = !v && !c;
        }

        // ---------- Les filtres d'une liste ---------- (les mêmes choix que dans les règles)
        const choix = {};                                         // type → { facette: valeur }
        const plus = {};                                          // type → « Plus de choix » ouvert
        const EDITION = { k: 'edition', nom: 'Règles', get: e => e.edition ? ED[e.edition] : ['5e', '5.5e'] };
        const facettes = (type) => [...((window.ReglesRayons.RAYONS[type] || {}).facettes || []), EDITION];
        const valeurs = (f, e) => [].concat(f.get(e)).filter(v => v !== '' && v != null);
        const passe = (type, e) => { const c = choix[type]; return !c || facettes(type).every(f => c[f.k] == null || valeurs(f, e).some(v => String(v) === c[f.k])); };
        const combien = (type) => Object.keys(choix[type] || {}).length;
        function filtres(el, type) {
            const l = HB().list(type), c = choix[type] || {};
            const cases = l.length < 6 ? [] : facettes(type).map(f => {
                const rang = (v) => { const i = f.ordre ? f.ordre.indexOf(v) : -1; return i < 0 ? 99 : i; };
                return [f, [...new Set(l.flatMap(e => valeurs(f, e)))].sort((a, b) => f.num ? a - b : rang(a) - rang(b) || String(a).localeCompare(String(b), 'fr'))];
            }).filter(([f, v]) => v.length > 1 || c[f.k] != null);
            const n = combien(type), ouvert = el.classList.contains('is-ouvert'), loin = (f) => f.plus || f === EDITION, devant = cases.filter(([f]) => !loin(f)), derriere = cases.filter(([f]) => loin(f));
            const compte = (f, v) => l.filter(e => valeurs(f, e).some(x => x === v) && facettes(type).every(g => g === f || c[g.k] == null || valeurs(g, e).some(x => String(x) === c[g.k]))).length;
            const rangee = ([f, vals]) => `<div class="rg-facette" role="group" aria-label="${esc(f.nom)}"><span class="rg-fnom">${esc(f.nom)}</span><div class="rg-choix">${vals.map(v => {
                const on = c[f.k] === String(v), dit = String(f.dire ? f.dire(v) : v), rond = f.forme === 'ronds' && dit.length < 4, ico = window.Icones.svg(f.icone ? f.icone(v) : v), combien = compte(f, v);
                return `<button type="button" class="${rond ? 'rg-rond' : ico ? 'rg-mot rg-tuile' : 'rg-mot'}" data-k="${f.k}" data-v="${esc(v)}" aria-pressed="${on}"${!combien && !on ? ' disabled' : ''}${f.lire ? ` aria-label="${esc(f.lire(v))}"` : ''}>${rond ? '' : ico}<span>${esc(dit)}</span>${rond ? '' : `<small>${combien}</small>`}</button>`;
            }).join('')}</div></div>`;
            el.hidden = !cases.length;
            el.innerHTML = `<button type="button" class="bb-btn hb-filtrer" data-filtre="ouvrir" aria-expanded="${ouvert}">${ouvert ? 'Cacher les filtres' : 'Filtrer' + (n ? ` (${n})` : '')}</button>`
                + devant.map(rangee).join('') + (plus[type] ? derriere.map(rangee).join('') : '')
                + `<div class="rg-bilan">${derriere.length ? `<button type="button" class="bb-lien" data-filtre="plus" aria-expanded="${!!plus[type]}">${plus[type] ? 'Moins de choix' : 'Plus de choix'}</button>` : ''}${n ? '<button type="button" class="bb-lien" data-filtre="effacer">Tout effacer</button>' : ''}</div>`;
        }
        function brancherFiltres(el, type, redessiner) {
            el.addEventListener('click', (ev) => {
                const b = ev.target.closest('button'); if (!b) return;
                const { filtre, k, v } = b.dataset, c = choix[type()] || (choix[type()] = {});
                if (filtre === 'effacer') delete choix[type()];
                else if (filtre === 'plus') plus[type()] = !plus[type()];
                else if (filtre) el.classList.toggle('is-ouvert');
                else if (c[k] === v) delete c[k]; else c[k] = v;             // un deuxième clic enlève le filtre
                redessiner();
                const suite = k ? [...el.querySelectorAll('[data-k]')].find(x => x.dataset.k === k && x.dataset.v === v) : el.querySelector(`[data-filtre="${filtre}"]`);
                if (suite) suite.focus({ preventScroll: true });
            });
        }

        // ---------- Plusieurs fiches collées d'un coup ----------
        /** `lues` : [{ entree, manque }]. On les relit, on décoche celles dont on ne veut pas, on enregistre. */
        function lot(type, lues) {
            const deja = (e) => HB().list(type).some(x => window.SRD.fold(x.name) === window.SRD.fold(e.name || ''));
            boite().innerHTML = `<div class="hb-lot"><h2 class="rg-titre">${lues.length} fiches trouvées</h2><p class="hb-note">Lis celles que tu veux, décoche les autres. Rien n’est enregistré pour l’instant.</p>
                <ul class="rg-livres hb-lignes">${lues.map(({ entree: e, manque }, i) => { const la = deja(e); return `<li><label class="hb-ligne"><input type="checkbox" data-i="${i}"${la || !e.name ? '' : ' checked'}${e.name ? '' : ' disabled'}>${dessinDe(type, e)}<strong>${esc(e.name || 'Sans nom')}</strong>
                    <span>${esc([la && 'tu l’as déjà', HB().subtitle(type, e), manque.length && 'pas trouvé : ' + manque.map(m => m.nom).join(', ')].filter(Boolean).join(' ; '))}</span></label><button type="button" class="bb-lien" data-tout="${i}" aria-expanded="false">Tout lire</button><div class="rg-detail" hidden></div></li>`; }).join('')}</ul>
                <div class="hb-actions"><button type="button" class="bb-btn bb-btn-plein" data-lot="ok"></button><button type="button" class="bb-btn" data-lot="non">Annuler</button><span class="hb-msg" role="status"></span></div></div>`;
            const box = boite().querySelector('.hb-lot'), ok = box.querySelector('[data-lot="ok"]'), prises = () => [...box.querySelectorAll('input:checked')].map(c => lues[+c.dataset.i].entree);
            const compter = () => { const n = prises().length; ok.disabled = !n; ok.textContent = n > 1 ? `Enregistrer les ${n} fiches` : n ? 'Enregistrer la fiche' : 'Rien de coché'; };
            compter();
            box.addEventListener('change', compter);
            box.addEventListener('click', (ev) => {
                const b = ev.target.closest('button'); if (!b) return;
                if (b.dataset.tout) {
                    const d = b.nextElementSibling, e = lues[+b.dataset.tout].entree;
                    if (!d.childElementCount) { d.innerHTML = window.SRD.renderEntry(catDe(type), Object.assign({}, e, { source: 'perso' })); d.querySelectorAll('a').forEach(a => a.replaceWith(...a.childNodes)); }
                    d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden));
                } else if (b.dataset.lot === 'non') quitter(type);
                else if (b.dataset.lot === 'ok') {
                    try {
                        const quand = new Date().toISOString(), avant = new Set(HB().list(type).map(e => e.id)), faites = prises().map(e => Object.assign(fabriquer(type, e), { modifie: quand }));
                        HB().appliquer(faites.map(entree => ({ type, id: null, entree })));
                        const neuves = HB().list(type).filter(e => !avant.has(e.id)).map(e => e.id);
                        quitter(type, true);
                        window.showUndoToast?.(`${faites.length} fiches enregistrées.`, () => HB().appliquer(neuves.map(id => ({ type, id, entree: null }))));
                    } catch (e) { const m = box.querySelector('.hb-msg'); m.textContent = e.message; m.className = 'hb-msg is-bad'; }
                }
            });
        }

        return { lire, jeter, clicLecture, corbeille, verifier, clicSoin, portes, filtres, brancherFiltres, passe, combien, lot };
    };
})();
