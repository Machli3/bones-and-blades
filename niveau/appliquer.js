// niveau/appliquer.js — Écrire le niveau sur la fiche (le seul endroit qui le fait), puis fêter ça.
(function () {
    const N = window.Niveau;
    const {
        lvupAbName, lvupInt, spPlural, lvupAsiPicks, lvupReadSpells, lvupWriteSpells, escAb
    } = N;

    // ---------- Application (le seul endroit qui écrit sur la fiche) ----------

    async function applyLevelUpPlan(plan, ov) {
        const on = (key) => {
            const el = ov.querySelector(`.lvup-ck[data-ck="${key}"]`);
            return !el || el.checked;
        };
        const fire = (el, types) => types.forEach(t => el.dispatchEvent(new Event(t, { bubbles: true })));

        // 1. Les classes. C'est la classe choisie à l'étape « Classe » qui
        //    gagne le niveau ; `Multiclasse.definir` remet ensuite la fiche
        //    d'accord avec elle (champ Classe, champ Niveau, sous-classe).
        //    Une fiche à classe unique qui reste telle quelle n'écrit rien de
        //    plus qu'avant : la clé `dnd-classes` naît au premier vrai besoin.
        const lvlEl = document.getElementById('char-level');
        let classesEcrites = false;
        if (plan.entree && plan.entree.nom && (plan.multi || window.Multiclasse)) {
            // Les classes migrées d'un champ texte n'ont pas d'identifiant :
            // le catalogue est là, on en profite pour le leur donner.
            const suite = plan.classes.map(c => {
                const copie = Object.assign({}, c);
                if (!copie.id && window.Multiclasse.trouverClasse) {
                    const trouve = window.Multiclasse.trouverClasse(plan.catalogue, copie);
                    if (trouve) copie.id = trouve.id;
                }
                return copie;
            });
            if (plan.nouvelleClasse) {
                suite.push({ id: (plan.cls && plan.cls.id) || null, nom: plan.entree.nom,
                             niveau: 1, sousClasse: plan.subName || '' });
            } else {
                const i = suite.findIndex(c => (plan.entree.id && c.id === plan.entree.id) || c.nom === plan.entree.nom);
                if (i !== -1) {
                    suite[i].niveau = plan.classeNiveau.to;
                    if (plan.subName) suite[i].sousClasse = plan.subName;
                    if (plan.cls && !suite[i].id) suite[i].id = plan.cls.id;
                }
            }
            // On n'enregistre la liste que si elle apporte quelque chose :
            // un multiclassage, ou une liste déjà enregistrée qu'il faut suivre.
            if (suite.length > 1 || window.Multiclasse.enregistree()) {
                classesEcrites = window.Multiclasse.definir(suite);
            }
        }
        // Niveau du personnage — le listener de #char-level recalcule la
        // maîtrise et met à jour la liste des personnages.
        if (!classesEcrites) {
            lvlEl.value = plan.to;
            fire(lvlEl, ['input']);
        }

        // 2. Maîtrise : la table de la classe l'emporte sur la formule
        //    standard pour une classe unique (une classe perso peut avoir sa
        //    propre progression) ; multiclassé, c'est le niveau total qui
        //    commande, et le plan l'a déjà tranché.
        const profEl = document.getElementById('prof-bonus');
        if (profEl && String(profEl.value) !== String(plan.prof.to)) {
            profEl.value = plan.prof.to;
            fire(profEl, ['input']);
        }

        // 3. Dés de vie. La taille ne change que si les classes s'accordent —
        //    sinon le plan a déjà prévenu, et la saisie du joueur est respectée.
        if (on('hd')) {
            const hdMaxEl = document.getElementById('hd-max');
            if (hdMaxEl) { hdMaxEl.value = plan.hitDice.to; fire(hdMaxEl, ['input']); }
            const hdSizeEl = document.getElementById('hd-size');
            if (plan.die && !plan.desMelanges && hdSizeEl && hdSizeEl.value !== String(plan.die)
                && [...hdSizeEl.options].some(o => o.value === String(plan.die))) {
                hdSizeEl.value = String(plan.die);
                fire(hdSizeEl, ['change']);
            }
        }

        // 4. Points de vie. Les PV actuels suivent le gain : monter de
        //    niveau ne soigne pas, mais ne doit pas laisser le personnage
        //    artificiellement blessé.
        let hpAdded = 0;
        if (plan.die && on('hp')) {
            const v = Math.max(0, parseInt(ov.querySelector('.lvup-hp-val')?.value, 10) || 0);
            if (v) {
                const hpMaxEl = document.getElementById('hp-max');
                if (hpMaxEl) {
                    hpMaxEl.value = (parseInt(hpMaxEl.value, 10) || 0) + v;
                    fire(hpMaxEl, ['input']);
                }
                const hpCurEl = document.getElementById('hp-current');
                if (hpCurEl && String(hpCurEl.value).trim() !== '') {
                    hpCurEl.value = (parseInt(hpCurEl.value, 10) || 0) + v;
                    fire(hpCurEl, ['input']);
                }
                hpAdded = v;
            }
        }

        // 5. Emplacements de sorts.
        const slotMap = {};
        plan.slots.forEach(s => { if (on('slot' + s.rank)) slotMap[s.rank] = s.to; });
        if (plan.pact && on('pact')) {
            // On garde la marque « pacte » (elle commande le repos court), sauf si ce rang mêle des emplacements ordinaires.
            const deja = N.fiche.spellSlotsData[plan.pact.rank - 1] || {}, mele = !!slotMap[plan.pact.rank] || (deja.total > 0 && !deja.pacte);
            const total = Math.max(plan.pact.to, slotMap[plan.pact.rank] || 0);
            slotMap[plan.pact.rank] = mele ? total : { total, pacte: true };
            if (plan.pact.clear) slotMap[plan.pact.clear] = { total: 0, pacte: false };
        }
        if (Object.keys(slotMap).length && window.SheetApi) window.SheetApi.setSpellSlots(slotMap);

        // 6. Sous-classe choisie à l'écran. Elle appartient à la classe qui
        //    vient de monter : sur une fiche multiclassée elle va dans SON
        //    entrée, et le champ « Sous-classe » de la fiche, qui n'a qu'une
        //    ligne, reste celui de la classe principale.
        let subDone = '';
        if (plan.subclass && plan.subclass.chosen) {
            const name = plan.subclass.chosen.name || '';
            if (name) {
                subDone = name;
                if (classesEcrites) {
                    const suite = window.Multiclasse.liste();
                    const i = suite.findIndex(c => (plan.entree.id && c.id === plan.entree.id) || c.nom === plan.entree.nom);
                    if (i !== -1 && suite[i].sousClasse !== name) {
                        suite[i].sousClasse = name;
                        window.Multiclasse.definir(suite);
                    }
                } else {
                    const subEl = document.getElementById('char-subclass');
                    if (subEl && subEl.value.trim() !== name) {
                        subEl.value = name;
                        fire(subEl, ['input', 'change']);
                    } else subDone = '';
                }
            }
        }

        // 7. Aptitudes → module « Capacités ».
        const kept = plan.features.filter(f => on(f.ckKey));
        // Le « Niv. N » d'une capacité parle du niveau DE SA CLASSE : sur une
        // fiche multiclassée, « Niv. 3 » de roublard n'est pas le niveau 7 du héros.
        const nivTrait = plan.multi ? plan.classeNiveau.to : plan.to;
        if (kept.length) addFeaturesAsTraits(kept, nivTrait);

        // 8. Les options choisies dans une aptitude : « Style de combat :
        //    Défense » entre comme une capacité à part entière.
        const optDone = [];
        kept.forEach(f => {
            if (!f.choice) return;
            f.choice.options.filter(o => f.choice.chosen.has(o.id)).forEach(o => {
                const label = `${f.choice.name} : ${o.name}`;
                if (window.SheetApi) window.SheetApi.addTraits([{
                    name: label, type: 'class', level: nivTrait, desc: o.text
                }]);
                optDone.push(label);
            });
        });

        // 9. Amélioration de caractéristique.
        const asiDone = [];
        lvupAsiPicks(ov, plan).forEach(([ab, n]) => {
            const el = document.getElementById('stat-' + ab);
            if (!el) return;
            const before = parseInt(el.value, 10) || 10;
            const after = Math.min(20, before + n);
            if (after === before) return;
            el.value = after;
            fire(el, ['input', 'change']);
            asiDone.push(`${lvupAbName(ab)} ${before} → ${after}`);
        });
        N.fiche.updateStatsAndSkills();

        // 10. Le don, s'il remplace l'amélioration de caractéristique.
        //    Il part dans « Capacités » avec le type « feat », comme s'il
        //    avait été saisi à la main dans le module.
        let featDone = '';
        if (plan.asi && ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value === 'feat') {
            let name = ov.querySelector('.lvup-feat-name').value.trim();
            // Un don repris une deuxième fois garde ses deux lignes : « Doué », puis « Doué (2) ».
            const nom = name, pris = N.fiche.traits.map(t => t.name);
            for (let n = 2; name && pris.includes(name); n++) name = `${nom} (${n})`;
            if (name && window.SheetApi) {
                window.SheetApi.addTraits([{
                    name, type: 'feat', level: plan.to, aChoisir: true,
                    desc: ov.querySelector('.lvup-feat-desc').value.trim()
                }]);
                featDone = name;
            }
        }

        // 11. Sorts choisis à l'écran. Le choix est figé MAINTENANT, avant
        //     toute attente : l'écran se referme pendant l'écriture.
        const spellPick = lvupReadSpells(ov, plan);

        const spellsDone = await lvupWriteSpells(spellPick);

        // Ce qu'il reste à faire à la main.
        const rappels = [];
        if (subDone) rappels.push(`Sous-classe : ${subDone}`);
        if (hpAdded) rappels.push(`PV max +${hpAdded}`);
        else rappels.push('Augmente tes PV max (dé de vie + mod. de Constitution)');
        optDone.forEach(o => rappels.push(o));
        if (asiDone.length) rappels.push(asiDone.join(' · '));
        else if (featDone) rappels.push(`Don : ${featDone}`);
        else if (plan.asi) rappels.push('Amélioration de caractéristique ou don : à choisir');
        plan.columns.forEach(c => rappels.push(`${c.label} : ${c.to}`));
        if (!plan.cls) rappels.push('Note tes nouvelles aptitudes sur la fiche');
        if (plan.cls && !plan.features.length && !plan.asi) {
            rappels.push('Aucune aptitude à ce niveau — profite de la marge');
        }

        // Sorts : ce qui vient d'être inscrit, et ce qui manque encore. Le
        // compte est refait sur la fiche telle qu'elle est MAINTENANT, pas
        // sur celle d'avant la montée.
        let spellsFx = null;
        if (plan.spells) {
            const inf = plan.info;
            const have0 = N.fiche.spells.filter(s => (parseInt(s.level, 10) || 0) === 0).length;
            const m0 = (inf && inf.cantrips_known != null)
                ? Math.max(0, lvupInt(inf.cantrips_known) - have0) : 0;
            const mN = (inf && inf.spells_known != null)
                ? Math.max(0, lvupInt(inf.spells_known) - (N.fiche.spells.length - have0)) : 0;

            if (spellsDone.removed) rappels.push(`« ${spellsDone.removed} » rendu à l’oubli`);
            if (spellsDone.added) rappels.push(`${spPlural(spellsDone.added, 'sort inscrit', 'sorts inscrits')} au grimoire`);

            const manque = [];
            if (m0) manque.push(spPlural(m0, 'sort mineur', 'sorts mineurs'));
            if (mN) manque.push(spPlural(mN, 'sort', 'sorts'));
            // Le grimoire s'ouvre au rang utile : celui qui manque, sinon
            // celui qui vient de se débloquer.
            if (manque.length) {
                rappels.push(`Il manque encore ${manque.join(' et ')}`);
                spellsFx = { label: `Choisir mes sorts (${m0 + mN})`, rank: m0 ? 0 : plan.spells.rank };
            } else if (!spellsDone.added) {
                spellsFx = { label: 'Ouvrir le grimoire',
                             rank: plan.spells.newRank || plan.spells.rank };
            }
        }

        showLevelUpFx({
            level: plan.to,
            className: plan.className,
            prof: String(plan.prof.to),
            hitDice: plan.desMelanges || (plan.die ? `${plan.hitDice.to}d${plan.die}` : ''),
            todo: rappels,
            gained: kept
                .concat(optDone.map(o => ({ name: o, from: 'choix', subclass: false })))
                .concat(spellsDone.names.map(n => ({ name: n, from: 'sort', subclass: false })))
                .concat(featDone ? [{ name: featDone, from: 'don', subclass: false }] : []),
            onAdd: null,
            spells: spellsFx
        });
    }


    /** Verse des aptitudes de classe dans le module « Capacités » de la fiche.
     *  Les doublons sont ignorés : monter deux fois au même niveau après un
     *  retour en arrière ne duplique rien. */
    function addFeaturesAsTraits(list, level) {
        let added = 0;
        list.forEach(f => {
            const desc = Array.isArray(f.text) ? f.text.join('\n\n') : (f.text || '');
            // Une aptitude qui s'améliore (Inspiration bardique…) revient plusieurs fois
            // dans les règles avec le même texte : une seule ligne suffit sur la fiche.
            if (N.fiche.traits.some(t => t.name === f.name && ((t.level || 0) === level || (t.desc || '') === desc))) return;
            N.fiche.traits.push({
                name: f.name, type: 'class', level: level,
                desc,
                pinned: false
            });
            added++;
        });
        if (!added) {
            if (window.showAppToast) window.showAppToast('Ces aptitudes sont déjà sur la fiche.', '#8a6320');
            return;
        }
        N.fiche.setStore('dnd-traits', N.fiche.traits);
        
        if (window.showAppToast) window.showAppToast(added > 1 ? `${added} capacités ajoutées à la fiche.` : 'Une capacité ajoutée à la fiche.', '#3d7a3d');
    }

    // Célébration plein écran. Remplace l'alerte système : monter de niveau
    // mérite mieux qu'une boîte de dialogue grise.
    function showLevelUpFx(info) {
        document.getElementById('levelup-fx')?.remove();
        const ov = document.createElement('div');
        ov.id = 'levelup-fx'; ov.className = 'no-print bb';
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-label', 'Montée de niveau ' + info.level);

        const embers = Array.from({ length: 14 }, (_, i) =>
            `<span class="lvfx-ember" style="left:${6 + Math.random() * 88}%;`
            + `animation-delay:${(Math.random() * 2.2).toFixed(2)}s;`
            + `animation-duration:${(1.8 + Math.random() * 1.4).toFixed(2)}s"></span>`).join('');

        const stats = [
            `<span class="lvfx-stat">Maîtrise +${escAb(info.prof)}</span>`,
            info.hitDice ? `<span class="lvfx-stat">Dés de vie ${escAb(info.hitDice)}</span>` : ''
        ].join('');

        // Aptitudes gagnées : lues dans la table de progression de la classe
        // (SRD ou perso). Sans elles, la carte se contente des rappels.
        const gained = info.gained || [];
        const gainedHtml = gained.length
            ? `<div class="lvfx-gained"><div class="bb-soustitre">Tu gagnes</div>`
              + gained.map(f => `<span class="lvfx-feat">${escAb(f.name)}`
                  + `${f.subclass ? ` <i>(${escAb(f.from)})</i>` : ''}</span>`).join('')
              + (info.onAdd ? `<button type="button" class="lvfx-add bb-btn">Ajouter à ma fiche</button>` : '')
              + `</div>`
            : '';

        ov.innerHTML = embers + `<div class="lvfx-card bb-cadre bb-fenetre">
            <div class="bb-titre">Niveau supérieur</div>
            <div class="lvfx-number bb-rond">${info.level}</div>
            ${info.className ? `<div class="lvfx-class">${escAb(info.className)}</div>` : ''}
            <div class="lvfx-stats">${stats}</div>
            ${gainedHtml}
            <ul class="lvfx-todo">${info.todo.map(t => `<li>${escAb(t)}</li>`).join('')}</ul>
            ${info.spells ? `<button type="button" class="lvfx-close lvfx-grim bb-btn bb-btn-plein">${escAb(info.spells.label)}</button>` : ''}
            <button type="button" class="lvfx-close ${info.spells ? 'bb-lien' : 'bb-btn bb-btn-plein'}">Continuer l’aventure</button>
        </div>`;

        const close = () => {
            ov.classList.add('is-closing');
            setTimeout(() => ov.remove(), 280);
            document.removeEventListener('keydown', onKey);
        };
        const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') close(); };
        ov.addEventListener('click', (e) => {
            // « Ouvrir le grimoire » est pris avant, par fiche/invite.js.
            // Tout autre clic ferme la carte — sauf celui qui verse les aptitudes.
            const add = e.target.closest('.lvfx-add');
            if (!add) { close(); return; }
            e.stopPropagation();
            add.disabled = true;
            add.textContent = '✓ Ajouté';
            if (info.onAdd) info.onAdd();
        });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(ov);
        ov.querySelector('.lvfx-close')?.focus();
    }

    Object.assign(N, {
        applyLevelUpPlan
    });
})();
