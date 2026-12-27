// niveau/ecran.js — La fenêtre de montée de niveau : ouverture, étapes, boutons.
(function () {
    const N = window.Niveau;
    const {
        lvupAbName, lvupNum, lvupSigned, buildLevelUpPlan, lvupChooseSubclass, lvupSteps, lvupSubclassHtml,
        lvupChoiceHtml, lvupFeatsHtml, lvupMarkup, lvupIssues, lvupAsiPicks, lvupSpellsIssue, lvupSpellsSetup,
        applyLevelUpPlan, escAb
    } = N;

    // ---------- Ce que tu gagnes : le récapitulatif vivant ----------

    function lvupGains(ov, plan) {
        const out = [{ label: `Niveau ${plan.to}` }];
        if (plan.prof.changed) out.push({ label: `Maîtrise +${plan.prof.to}` });

        const on = (key) => {
            const el = ov.querySelector(`.lvup-ck[data-ck="${key}"]`);
            return !el || el.checked;
        };
        if (on('hd')) out.push({ label: plan.desMelanges || (plan.die ? `${plan.hitDice.to}d${plan.die}` : 'Un dé de vie') });
        const hpVal = Math.max(0, parseInt(ov.querySelector('.lvup-hp-val')?.value, 10) || 0);
        if (plan.die && on('hp') && hpVal) out.push({ label: `+${hpVal} PV` });
        plan.slots.forEach(s => { if (on('slot' + s.rank)) out.push({ label: `${s.to} empl. niv. ${s.rank}` }); });
        if (plan.pact && on('pact')) out.push({ label: `Pacte : ${plan.pact.to} empl. niv. ${plan.pact.rank}` });

        if (plan.subclass && plan.subclass.chosen) {
            out.push({ label: plan.subclass.chosen.name });
        }
        plan.features.forEach(f => {
            if (!on(f.ckKey)) return;
            out.push({ label: f.name });
            if (!f.choice) return;
            f.choice.options.filter(o => f.choice.chosen.has(o.id))
                .forEach(o => out.push({ label: `${f.choice.name} : ${o.name}` }));
        });

        lvupAsiPicks(ov, plan).forEach(([ab, n]) => {
            const before = lvupNum('stat-' + ab) || 10;
            out.push({ label: `${lvupAbName(ab)} ${before} → ${Math.min(20, before + n)}` });
        });
        if (plan.asi && ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value === 'feat') {
            const fn = ov.querySelector('.lvup-feat-name')?.value.trim();
            if (fn) out.push({ label: `Don : ${fn}` });
        }

        if (plan.spells) {
            [...plan.spells.chosen].forEach(id => {
                const s = plan.spells.byId.get(id);
                if (s) out.push({ label: s.name });
            });
        }
        return out;
    }

    // ---------- Ouverture ----------

    function openLevelUpScreen(plan) {
        document.getElementById('levelup-plan')?.remove();
        plan.steps = lvupSteps(plan);

        const ov = document.createElement('div');
        ov.id = 'levelup-plan';
        ov.className = 'no-print bb';
        ov.setAttribute('role', 'dialog');
        ov.setAttribute('aria-modal', 'true');
        ov.setAttribute('aria-label', `Montée au niveau ${plan.to}`);
        ov.innerHTML = lvupMarkup(plan);
        document.body.appendChild(ov);

        const pageR = ov.querySelector('.lvup-page-r');
        const btnDone = ov.querySelector('[data-act="confirm"]');
        const btnAll = ov.querySelector('[data-act="all"]');
        const prevFocus = document.activeElement;
        let cur = 0;
        let renderSpells = null;

        const close = () => {
            ov.classList.add('is-closing');
            document.removeEventListener('keydown', onKey, true);
            setTimeout(() => ov.remove(), 220);
            try { prevFocus && prevFocus.focus(); } catch (e) {}
        };
        const onKey = (e) => {
            if (e.key === 'Escape') { e.stopPropagation(); close(); }
        };
        document.addEventListener('keydown', onKey, true);

        // --- Navigation ---
        const goStep = (i) => {
            cur = Math.max(0, Math.min(plan.steps.length - 1, i));
            const id = plan.steps[cur];
            ov.querySelectorAll('.lvup-step-panel').forEach(p =>
                p.classList.toggle('is-on', p.dataset.panel === id));
            pageR.scrollTop = 0;
            refresh();
        };

        // --- Points de vie : moyenne / dé lancé en 3D / manuel ---
        const hpMode = ov.querySelector('.lvup-hp-mode');
        const hpVal = ov.querySelector('.lvup-hp-val');
        const hpDetail = ov.querySelector('.lvup-hp-detail');
        // Le dé de vie roule pour de vrai, comme tous les autres jets de la
        // fiche : la 3D est un habillage, le résultat vient du tirage. Sans
        // moteur 3D disponible (hors ligne, téléphone modeste), le tirage
        // seul fait le travail — jamais d'attente ni d'échec visible.
        let hpRoule = false;
        const rollHp = async () => {
            if (hpRoule || !plan.die) return;
            hpRoule = true;
            const bouton = ov.querySelector('.lvup-hp-roll');
            if (bouton) { bouton.disabled = true; bouton.classList.add('is-rolling'); }
            // Depuis la nouvelle fiche, ce sont ses dés 3D qui roulent et qui donnent le nombre.
            const vrai = window.lancerDeFiche ? await window.lancerDeFiche(plan.die).catch(() => 0) : 0;
            const de = vrai || 1 + Math.floor(Math.random() * plan.die);
            // Les secrets réagissent dès le lancer, pas à la fin de l'animation
            // (même règle que le plateau de dés).
            document.dispatchEvent(new CustomEvent('des:lances', { detail: { nombre: 1 } }));
            hpMode.value = 'roll';
            hpVal.disabled = true;
            hpVal.value = Math.max(1, de + plan.hp.conMod);
            plan.hp.deLance = de;
            refreshHp(); refresh();
            if (bouton) { bouton.disabled = false; bouton.classList.remove('is-rolling'); }
            hpRoule = false;
        };
        const refreshHp = () => {
            if (!hpVal || !hpDetail) return;
            const v = Math.max(0, parseInt(hpVal.value, 10) || 0);
            const src = hpMode.value === 'average'
                ? `moyenne d${plan.die} ${lvupSigned(plan.hp.conMod)} CON`
                : (hpMode.value === 'roll'
                    ? `1d${plan.die}${plan.hp.deLance ? ' → ' + plan.hp.deLance : ' lancé'} ${lvupSigned(plan.hp.conMod)} CON`
                    : 'saisie manuelle');
            hpDetail.innerHTML = `+${v} PV (${escAb(src)}) — `
                + `${plan.hp.current} <span class="lvup-arrow">→</span> ${plan.hp.current + v}`;
        };

        // --- Aptitudes : le panneau se refait quand la sous-classe change ---
        const redrawFeats = () => {
            const panel = ov.querySelector('[data-panel="feats"]');
            if (panel) panel.innerHTML = lvupFeatsHtml(plan);
        };

        // --- Changer la classe qui monte ---
        // Tout dépend d'elle : aptitudes, sous-classe, sorts, dé de vie. On ne
        // rafistole pas le plan, on le refait — et rien n'a encore été écrit sur
        // la fiche, donc rien n'est perdu.
        let enRefonte = false;
        const cibleDepuis = (valeur) => {
            if (valeur !== 'new') {
                const c = plan.classes[parseInt(valeur, 10)];
                return c ? { id: c.id, nom: c.nom } : null;
            }
            const nom = String((ov.querySelector('.lvup-cl-nom') || {}).value || '').trim();
            return nom ? { nom, nouvelle: true } : null;
        };
        const changerClasse = async (valeur) => {
            if (enRefonte) return;
            const cible = cibleDepuis(valeur);
            // « Une nouvelle classe » sans nom : on ouvre juste la saisie.
            const zone = ov.querySelector('.lvup-cl-new');
            if (zone) zone.hidden = (valeur !== 'new');
            if (valeur === 'new' && !cible) {
                const champ = ov.querySelector('.lvup-cl-nom');
                if (champ) champ.focus();
                return;
            }
            if (!cible) return;
            const memeClasse = !cible.nouvelle && plan.entree && !plan.nouvelleClasse
                && (cible.id ? cible.id === plan.entree.id : cible.nom === plan.entree.nom);
            if (memeClasse) return;
            enRefonte = true;
            try {
                const neuf = await buildLevelUpPlan(plan.from, cible);
                close();
                openLevelUpScreen(neuf);
            } catch (err) {
                console.error('[montée de niveau] changement de classe', err);
                if (window.showAppToast) window.showAppToast('Impossible de changer de classe.', 'erreur');
                enRefonte = false;
            }
        };

        // --- Passer l'étape en cours ---
        // « Passer » ne saute pas le niveau : il renonce aux CHOIX de l'étape
        // (aptitudes décochées, caractéristique remise à plus tard, sorts
        // choisis au grimoire) et passe à la suivante. Rien n'est verrouillé :
        // on peut revenir en arrière par le fil d'étapes.
        const passerEtape = () => {
            const id = plan.steps[cur];
            const panneau = ov.querySelector(`[data-panel="${id}"]`);
            if (id === 'feats' && panneau) {
                panneau.querySelectorAll('.lvup-ck').forEach(ck => { ck.checked = false; });
            } else if (id === 'asi') {
                const later = ov.querySelector('input[name="lvup-asi-mode"][value="later"]');
                if (later) { later.checked = true; later.dispatchEvent(new Event('change', { bubbles: true })); }
            } else if (id === 'spells') {
                const later = ov.querySelector('.lvup-sp-later-ck');
                if (later && !later.checked) { later.checked = true; later.dispatchEvent(new Event('change', { bubbles: true })); }
            } else if (id === 'subclass' && plan.subclass && !plan.subclass.required) {
                lvupChooseSubclass(plan, null);
                const p = ov.querySelector('[data-panel="subclass"]');
                if (p) p.innerHTML = lvupSubclassHtml(plan);
                redrawFeats();
            }
            if (cur < plan.steps.length - 1) goStep(cur + 1);
            else refresh();
        };

        // --- La nouvelle classe : reconnue au fil de la frappe ---
        const champNouvelle = ov.querySelector('.lvup-cl-nom');
        if (champNouvelle) {
            let minuteur = null;
            const zonePrereq = ov.querySelector('.lvup-cl-prereq');
            const regarder = async () => {
                const nom = champNouvelle.value.trim();
                if (!zonePrereq) return;
                if (!nom) { zonePrereq.textContent = ''; return; }
                // Une classe de « Mon contenu », sinon une des douze du jeu, connues par leur nom.
                const cls = window.Multiclasse.trouverClasse(plan.catalogue, { nom }) || window.ClassesConnues.ecrire(nom);
                if (!cls.id) { zonePrereq.textContent = 'Ce nom n’est pas une classe du jeu : tu peux le garder quand même.'; return; }
                const manques = await window.Multiclasse.prerequisManquants(
                    plan.classes.concat([{ id: cls.id, nom: cls.name, niveau: 1 }]));
                zonePrereq.innerHTML = manques.length
                    ? manques.map(m => `<p class="lvup-cl-warn">⚠ ${escAb(m)}</p>`).join('')
                    : `<p class="lvup-cl-ok">✓ ${escAb(cls.name)}, dé de vie d${escAb(cls.hit_die || '?')}.</p>`;
            };
            champNouvelle.addEventListener('input', () => {
                clearTimeout(minuteur);
                minuteur = setTimeout(regarder, 250);
            });
            champNouvelle.addEventListener('change', () => changerClasse('new'));
            champNouvelle.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') { e.preventDefault(); changerClasse('new'); }
            });
            regarder();
        }

        // --- Le tour complet : fil d'étapes, gains, boutons ---
        const refresh = () => {
            const issues = lvupIssues(ov, plan);
            plan.steps.forEach((id, i) => {
                const btn = ov.querySelector(`.lvup-step[data-step="${id}"]`);
                if (!btn) return;
                const bad = !!issues[id];
                const state = bad ? 'warn' : (i === cur ? 'cur' : (i < cur ? 'done' : 'todo'));
                btn.dataset.state = state;
                btn.classList.toggle('is-cur', i === cur);
                btn.setAttribute('aria-current', i === cur ? 'step' : 'false');
                btn.title = bad ? issues[id] : '';
                const mark = btn.querySelector('.lvup-step-mark');
                if (mark) mark.textContent = i < cur && !bad ? '✓' : (bad && i !== cur ? '!' : String(i + 1));
            });

            const gains = lvupGains(ov, plan);
            ov.querySelectorAll('[data-gains] .lvup-gains-list').forEach(box => {
                box.innerHTML = gains.map(g =>
                    `<span class="lvup-gain">${escAb(g.label)}</span>`).join('');
            });

            const first = plan.steps.find(id => issues[id]);
            const blocked = !!first;
            [btnDone, btnAll].forEach(b => {
                if (!b) return;
                b.classList.toggle('is-blocked', blocked);
                b.setAttribute('aria-disabled', String(blocked));
                b.title = blocked ? issues[first] : '';
            });
            // Un seul gros bouton à la fois : « Continuer », puis « Terminer » au bout.
            const derniere = cur === plan.steps.length - 1;
            const btnNext = ov.querySelector('[data-act="next"]');
            const focusPerdu = derniere && document.activeElement === btnNext;
            ov.querySelector('[data-act="prev"]').hidden = (cur === 0);
            btnNext.hidden = derniere;
            btnDone.hidden = !derniere;
            btnAll.hidden = derniere;
            if (focusPerdu) btnDone.focus();
            // « Passer » n'a de sens que là où il y a un choix à renoncer :
            // ni sur le choix de classe, ni sur le récapitulatif.
            const skip = ov.querySelector('[data-act="skip"]');
            if (skip) {
                const id = plan.steps[cur];
                const renoncable = (id === 'feats' || id === 'asi' || id === 'spells'
                    || (id === 'subclass' && plan.subclass && !plan.subclass.required));
                skip.hidden = !renoncable;
            }
        };

        // --- Amélioration de caractéristique ---
        const asiPrev = ov.querySelector('.lvup-asi-preview');
        const refreshAsi = () => {
            if (!plan.asi) return;
            const mode = ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value || 'two';
            ov.querySelector('.lvup-asi-picks').dataset.mode = mode;
            const list = lvupAsiPicks(ov, plan);
            if (!list.length) {
                if (mode === 'feat') {
                    const fn = ov.querySelector('.lvup-feat-name').value.trim();
                    asiPrev.textContent = fn
                        ? `« ${fn} » sera ajouté au module « Capacités ».`
                        : 'Choisis un don dans la liste, ou tape son nom.';
                } else {
                    asiPrev.textContent = mode === 'later'
                        ? 'Rien ne sera modifié — un rappel restera après la montée.' : '';
                }
                asiPrev.classList.remove('is-capped');
                return;
            }
            let capped = false;
            asiPrev.innerHTML = list.map(([ab, n]) => {
                const before = lvupNum('stat-' + ab) || 10;
                const after = Math.min(20, before + n);
                if (after < before + n) capped = true;
                return `${escAb(lvupAbName(ab))} ${before} <span class="lvup-arrow">→</span> ${after}`;
            }).join(' · ') + (capped ? ' <b>· plafonné à 20</b>' : '');
            asiPrev.classList.toggle('is-capped', capped);
        };

        if (plan.asi) {
            // Le don : même autocomplétion que partout ailleurs. Elle
            // interroge les dons du SRD ET le contenu perso ; la saisie
            // libre reste possible pour un don du Manuel des Joueurs.
            const featName = ov.querySelector('.lvup-feat-name');
            const featDesc = ov.querySelector('.lvup-feat-desc');
            const liste = ov.querySelector('.lvup-feat-liste');
            if (liste) liste.addEventListener('change', () => {
                const d = N.lvupMesDons().find(x => x.id === liste.value);
                featName.value = d ? d.name : '';
                featDesc.value = d ? [d.desc || []].flat().join('\n\n') : '';
            });
            if (window.SRDAuto && featName) window.SRDAuto.attach(featName, {
                categories: ['feats'],
                onPick: (full) => {
                    const t = Array.isArray(full.desc) ? full.desc.join('\n\n')
                            : (full.desc || (Array.isArray(full.text) ? full.text.join('\n\n') : full.text) || '');
                    featDesc.value = t;
                    refreshAsi(); refresh();
                }
            });
        }

        const onChange = () => { if (renderSpells) renderSpells(); refreshAsi(); refresh(); };
        renderSpells = lvupSpellsSetup(ov, plan, onChange);

        // --- Un seul écouteur de clic pour tout le livre ---
        ov.addEventListener('click', (e) => {
            if (e.target === ov) return;            // le fond ne ferme pas : trop facile à perdre
            // Les renvois du SRD ne quittent pas la montée de niveau.
            if (e.target.closest('.rw-link')) { e.preventDefault(); return; }

            const step = e.target.closest('.lvup-step');
            if (step) { goStep(parseInt(step.dataset.i, 10) || 0); return; }

            const subCard = e.target.closest('.lvup-sub-card');
            if (subCard) {
                const sub = plan.subclass.list.find(s => s.id === subCard.dataset.sub);
                lvupChooseSubclass(plan, plan.subclass.chosen === sub ? null : sub);
                ov.querySelector('[data-panel="subclass"]').innerHTML = lvupSubclassHtml(plan);
                ov.querySelector('.lvup-sub').textContent = plan.className
                    + (plan.subName ? ' · ' + plan.subName : '');
                redrawFeats();
                refresh();
                return;
            }

            const optCard = e.target.closest('.lvup-opt-card');
            if (optCard) {
                const holder = optCard.closest('[data-choice]');
                const f = plan.features.find(x => x.ckKey === holder.dataset.choice);
                if (f && f.choice) {
                    const c = f.choice, id = optCard.dataset.opt;
                    if (c.chosen.has(id)) c.chosen.delete(id);
                    else if (c.chosen.size < c.count) c.chosen.add(id);
                    else if (c.count === 1) { c.chosen.clear(); c.chosen.add(id); }
                    holder.outerHTML = lvupChoiceHtml(f);
                }
                refresh();
                return;
            }

            if (e.target.closest('.lvup-hp-roll')) { rollHp(); return; }

            // --- Changer la classe qui monte : tout le plan est refait ---
            const clOpt = e.target.closest('.lvup-cl-opt');
            if (clOpt) {
                const radio = clOpt.querySelector('input[name="lvup-classe"]');
                if (radio) { radio.checked = true; changerClasse(radio.value); }
                return;
            }

            const btn = e.target.closest('.lvup-btn');
            if (!btn) return;
            const act = btn.dataset.act;
            if (act === 'cancel') { close(); return; }
            if (act === 'prev') { goStep(cur - 1); return; }
            if (act === 'next') { goStep(cur + 1); return; }
            if (act === 'skip') { passerEtape(); return; }

            if (act === 'all' || act === 'confirm') {
                // « Tout appliquer » prend les valeurs par défaut là où il y
                // en a : les sorts peuvent attendre le grimoire, pas l'ASI
                // ni la sous-classe, qui n'ont aucun défaut défendable.
                if (act === 'all') {
                    const later = ov.querySelector('.lvup-sp-later-ck');
                    if (later && !later.checked && lvupSpellsIssue(ov, plan)) {
                        later.checked = true;
                        onChange();
                    }
                }
                const issues = lvupIssues(ov, plan);
                const bad = plan.steps.find(id => issues[id]);
                if (bad) {
                    goStep(plan.steps.indexOf(bad));
                    const panel = ov.querySelector(`[data-panel="${bad}"]`);
                    if (panel) { panel.classList.remove('is-shaking'); void panel.offsetWidth; panel.classList.add('is-shaking'); }
                    return;
                }
                applyLevelUpPlan(plan, ov);
                close();
            }
        });

        // --- Les changements de champs repassent tous par le même point ---
        ov.addEventListener('change', (e) => {
            if (e.target === hpMode) {
                hpVal.disabled = (hpMode.value !== 'manual');
                if (hpMode.value === 'average') hpVal.value = plan.hp.value;
                if (hpMode.value === 'roll') rollHp();
                refreshHp();
            }
            if (e.target.name === 'lvup-asi-mode' && e.target.value === 'feat') {
                ov.querySelector('.lvup-feat-name')?.focus();
            }
            onChange();
        });
        ov.addEventListener('input', (e) => {
            if (e.target === hpVal) refreshHp();
            if (e.target.closest('.lvup-sp-search')) return;   // géré par le pas à pas des sorts
            onChange();
        });

        refreshHp();
        refreshAsi();
        goStep(0);
        ov.querySelector('.lvup-step')?.focus();
    }

    /** Ouvre la fenêtre pour passer au niveau suivant. */
    N.ouvrir = async (niveau, fiche) => { N.fiche = fiche; openLevelUpScreen(await buildLevelUpPlan(niveau)); };
})();
