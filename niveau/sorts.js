// niveau/sorts.js — Les sorts gagnés au niveau : combien, les tuiles à choisir, l'échange, l'inscription au grimoire.
(function () {
    const N = window.Niveau;
    const {
        SP_SCHOOL_FR, spRankLabel, spPlural, escAb
    } = N;

    // ---------- Sorts : quota, tuiles, lecture, échange ----------

    const spIsCantrip = (sp, id) => (parseInt((sp.byId.get(id) || {}).level, 10) || 0) === 0;
    const spPicked = (sp, cantrips) => [...sp.chosen].filter(id => spIsCantrip(sp, id) === cantrips).length;
    const spSwapOn = (ov) => !!ov.querySelector('.lvup-sp-swap-on')?.checked;
    const spLater = (ov) => !!ov.querySelector('.lvup-sp-later-ck')?.checked;
    // Rendre un sort connu libère une place : c'est un échange, pas une perte.
    const spNeedN = (sp, ov) => sp.need + (spSwapOn(ov) ? 1 : 0);

    function lvupSpellsIssue(ov, plan) {
        const sp = plan.spells;
        if (!sp || !sp.catalog.length) return '';
        if (spLater(ov)) return '';
        if (spSwapOn(ov) && !(parseInt(ov.querySelector('.lvup-sp-swap-pick')?.value, 10) >= 0)) {
            return 'Dis quel sort tu rends avant d’en prendre un autre.';
        }
        const lv0 = spPicked(sp, true);
        const lvN = spPicked(sp, false);
        const need = spNeedN(sp, ov);
        const manque = [];
        if (sp.cantripsUp > lv0) manque.push(spPlural(sp.cantripsUp - lv0, 'sort mineur', 'sorts mineurs'));
        if (need > lvN) manque.push(spPlural(need - lvN, 'sort', 'sorts'));
        if (manque.length) return `Il te reste ${manque.join(' et ')} à choisir.`;
        if (sp.cantripsUp && lv0 > sp.cantripsUp) return 'Trop de sorts mineurs choisis.';
        if (need && lvN > need) return 'Trop de sorts choisis.';
        return '';
    }

    /** Le choix figé au moment de valider : identifiants et sort rendu. */
    function lvupReadSpells(ov, plan) {
        const sp = plan.spells;
        if (!sp || !sp.chosen.size) return null;
        const idx = spSwapOn(ov)
            ? parseInt(ov.querySelector('.lvup-sp-swap-pick').value, 10) : -1;
        return { ids: [...sp.chosen], swap: (idx >= 0 ? idx : -1) };
    }

    /** Inscrit les sorts choisis dans le grimoire. Le sort rendu part en
     *  premier : son indice vient de la liste d'avant l'ajout. */
    async function lvupWriteSpells(pick) {
        if (!pick) return { added: 0, removed: '', names: [] };
        let removed = '';
        if (pick.swap >= 0 && N.fiche.spells[pick.swap]) {
            removed = N.fiche.spells[pick.swap].name || '';
            N.fiche.spells.splice(pick.swap, 1);
        }
        let added = 0;
        const names = [];
        for (const id of pick.ids) {
            let full = null;
            try { full = await window.SRD.entry('spells', id); } catch (e) {}
            if (!full) continue;
            const f = window.srdSpellToSheet(full);
            // Un sort déjà inscrit ne l'est pas deux fois.
            if (N.fiche.spells.some(s => window.SRD.fold(s.name || '') === window.SRD.fold(f.name))) continue;
            N.fiche.spells.push(Object.assign(f, { prepared: true, pinned: false }));
            names.push(f.name);
            added++;
        }
        if (added || removed) { N.fiche.setStore('dnd-spells', N.fiche.spells);  }
        return { added, removed, names };
    }

    /** Une tuile de sort : lisible avant d'être prise. */
    function lvupTileHtml(sp, s, openId, locked) {
        const on = sp.chosen.has(s.id);
        // Quota atteint : la tuile reste LISIBLE, elle n'est plus prenable.
        const off = !on && !s.known && locked;
        const marks = [s.concentration ? '<span class="lvup-tile-m" title="Concentration">C</span>' : '',
                       s.ritual ? '<span class="lvup-tile-m" title="Rituel">R</span>' : ''].join('');
        return `<button type="button" class="lvup-tile bb-carte${on ? ' is-on' : ''}${s.known ? ' is-known' : ''}`
             + `${off ? ' is-locked' : ''}${s.id === openId ? ' is-open' : ''}" data-sp="${escAb(s.id)}"
                    aria-pressed="${on}"${s.known ? ' title="Déjà dans ton grimoire"'
                        : (off ? ' title="Ton quota est atteint — décoche un sort pour en changer"' : '')}>
                <span class="lvup-tile-top">
                    <span class="lvup-tile-school">${escAb(SP_SCHOOL_FR[s.school] || s.school || '')}</span>
                    <span class="lvup-tile-lv">${s.level ? 'niv. ' + s.level : 'mineur'}</span>
                </span>
                <span class="lvup-tile-name">${escAb(s.name)}</span>
                <span class="lvup-tile-bot">${marks}${s.known
                    ? '<span class="lvup-tile-known">déjà connu</span>' : ''}</span>
            </button>`;
    }

    function lvupSpellsSetup(ov, plan, onChange) {
        const sp = plan.spells;
        const step = ov.querySelector('[data-panel="spells"]');
        if (!sp || !step) return null;
        const grid = step.querySelector('.lvup-sp-grid');
        const countEl = step.querySelector('.lvup-sp-count');
        const searchEl = step.querySelector('.lvup-sp-search');
        const readEl = step.querySelector('.lvup-sp-read');
        const swapPick = step.querySelector('.lvup-sp-swap-pick');
        if (!grid) return null;

        // On ouvre sur le rang qui vient de se débloquer : c'est celui que
        // le joueur est venu voir.
        let rank = sp.newRank || (sp.cantripsUp ? 0 : sp.rank);
        if (!sp.ranks.includes(rank)) rank = sp.ranks[sp.ranks.length - 1];
        let openId = null;

        const full = (lv) => {
            const q = lv === 0 ? sp.cantripsUp : spNeedN(sp, ov);
            return q > 0 && spPicked(sp, lv === 0) >= q;
        };

        const renderRead = () => {
            const s = openId && sp.byId.get(openId);
            if (!s) { readEl.hidden = true; readEl.innerHTML = ''; return; }
            const on = sp.chosen.has(s.id);
            const act = s.known
                ? '<span class="lvup-read-known">Déjà dans ton grimoire</span>'
                : `<button type="button" class="lvup-mini lvup-read-take bb-btn" data-sp="${escAb(s.id)}">`
                  + `${on ? '✓ Choisi — retirer' : 'Apprendre ce sort'}</button>`;
            readEl.hidden = false;
            readEl.innerHTML = `<div class="lvup-read-head">
                    <b>${escAb(s.name)}</b>
                    <span class="lvup-read-sub">${escAb(spRankLabel(parseInt(s.level, 10) || 0))}
                        · ${escAb(SP_SCHOOL_FR[s.school] || s.school || '')}
                        ${window.Edition ? window.Edition.badge(window.SRD.getEdition()) : ''}</span>
                    <span class="lvup-read-act">${act}
                        <button type="button" class="lvup-mini lvup-read-close bb-lien">Fermer</button>
                    </span>
                </div>
                <div class="rw-body lvup-read-body">${window.SRD.renderEntry('spells', s)}
                    ${window.Edition ? `<p class="rw-attrib">${window.Edition.attributionHtml(window.SRD.getEdition())}</p>` : ''}</div>`;
        };

        const render = () => {
            const q = window.SRD.fold(searchEl.value.trim());
            const items = sp.catalog.filter(s => (parseInt(s.level, 10) || 0) === rank
                && (!q || window.SRD.fold(s.name || '').includes(q)));
            const scroll = grid.scrollTop;
            const locked = full(rank);
            grid.innerHTML = items.length
                ? items.map(s => lvupTileHtml(sp, s, openId, locked)).join('')
                : '<p class="lvup-sp-empty">Aucun sort ne correspond.</p>';
            grid.scrollTop = scroll;

            step.querySelectorAll('.lvup-sp-tab').forEach(t =>
                t.classList.toggle('is-on', (parseInt(t.dataset.rank, 10) || 0) === rank));

            const parts = [];
            if (sp.cantripsUp) parts.push(`Mineurs ${spPicked(sp, true)}/${sp.cantripsUp}`);
            if (spNeedN(sp, ov)) parts.push(`Sorts ${spPicked(sp, false)}/${spNeedN(sp, ov)}`);
            if (!parts.length) parts.push(sp.chosen.size
                ? `${spPlural(sp.chosen.size, 'sort choisi', 'sorts choisis')}`
                : 'Autant que tu veux, ou aucun');
            countEl.textContent = parts.join(' · ');
            countEl.classList.toggle('is-done', !lvupSpellsIssue(ov, plan));
            renderRead();
        };

        const toggle = (id) => {
            const s = sp.byId.get(id);
            if (!s || s.known) return;
            if (sp.chosen.has(id)) sp.chosen.delete(id);
            else {
                if (full(parseInt(s.level, 10) || 0)) return;
                sp.chosen.add(id);
            }
            onChange();
        };

        step.addEventListener('click', (e) => {
            const tab = e.target.closest('.lvup-sp-tab');
            if (tab) { e.preventDefault(); rank = parseInt(tab.dataset.rank, 10) || 0; openId = null; render(); return; }
            if (e.target.closest('.lvup-read-close')) { openId = null; render(); return; }
            const take = e.target.closest('.lvup-read-take');
            if (take) { toggle(take.dataset.sp); return; }
            const tile = e.target.closest('.lvup-tile');
            if (!tile) return;
            // Premier clic : on lit. Deuxième clic sur la même tuile : on prend.
            if (openId !== tile.dataset.sp) {
                openId = tile.dataset.sp;
                render();
                readEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                return;
            }
            toggle(tile.dataset.sp);
        });

        step.addEventListener('change', (e) => {
            if (e.target.closest('.lvup-sp-swap')) {
                if (!spSwapOn(ov) && swapPick) swapPick.value = '-1';
                // Décocher l'échange reprend la place qu'il donnait.
                if (sp.need > 0 || spSwapOn(ov)) {
                    const q = spNeedN(sp, ov);
                    while (spPicked(sp, false) > q) {
                        const last = [...sp.chosen].reverse().find(id => !spIsCantrip(sp, id));
                        if (!last) break;
                        sp.chosen.delete(last);
                    }
                }
            }
            onChange();
        });

        searchEl.addEventListener('input', render);
        render();
        return render;
    }

    Object.assign(N, {
        lvupSpellsIssue, lvupReadSpells, lvupWriteSpells, lvupSpellsSetup
    });
})();
