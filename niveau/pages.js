// niveau/pages.js — Les pages du livre de montée de niveau, et ce qui manque encore pour valider.
(function () {
    const N = window.Niveau;
    const {
        LVUP_ABILITIES, lvupNum, spRankLabel, spPlural, LVUP_STEP_NAMES, lvupSpellsIssue, escAb
    } = N;

    function lvupSteps(plan) {
        // La classe qui monte vient en premier : c'est elle qui commande tout
        // le reste. Une fiche sans aucune classe reconnue saute l'étape.
        const ids = (plan.classes && plan.classes.length && plan.classes[0].nom)
            ? ['classe', 'recap'] : ['recap'];
        if (plan.subclass) ids.push('subclass');
        if (plan.features.length || plan.subclass) ids.push('feats');
        if (plan.asi) ids.push('asi');
        if (plan.spells) ids.push('spells');
        return ids;
    }

    // ---------- Étape 0 : quelle classe monte ? ----------
    // C'est ici que naît un multiclassage. Le panneau ne décide rien : il
    // désigne la classe, et tout le plan est reconstruit à partir d'elle.

    function lvupClasseHtml(plan) {
        const choisie = (c) => plan.entree && !plan.nouvelleClasse
            && (plan.entree.id ? plan.entree.id === c.id : plan.entree.nom === c.nom);
        const lignes = plan.classes.map((c, i) => `
            <label class="lvup-cl-opt">
                <input type="radio" name="lvup-classe" value="${i}"${choisie(c) ? ' checked' : ''}>
                <span class="lvup-cl-carte bb-carte">
                    <b>${escAb(c.nom)}</b>
                    <i>niveau ${c.niveau} <span class="lvup-arrow">→</span> ${c.niveau + 1}${c.sousClasse ? ' · ' + escAb(c.sousClasse) : ''}</i>
                </span>
            </label>`).join('');
        const place = plan.classes.length < 6;
        const nouvelle = place ? `
            <label class="lvup-cl-opt">
                <input type="radio" name="lvup-classe" value="new"${plan.nouvelleClasse ? ' checked' : ''}>
                <span class="lvup-cl-carte bb-carte">
                    <b>Une nouvelle classe</b>
                    <i>Commencer un multiclassage — tu ne reçois qu’une partie de ses maîtrises</i>
                </span>
            </label>
            <div class="lvup-cl-new"${plan.nouvelleClasse ? '' : ' hidden'}>
                <input type="text" class="lvup-cl-nom" list="lvup-cl-dl" autocomplete="off"
                       placeholder="Laquelle ? (tape pour chercher)" aria-label="Nom de la nouvelle classe"
                       value="${escAb(plan.nouvelleClasse ? (plan.entree.nom || '') : '')}">
                <datalist id="lvup-cl-dl">${plan.catalogue
                    .filter(c => !plan.classes.some(x => x.nom === c.name))
                    .map(c => `<option value="${escAb(c.name)}"></option>`).join('')}</datalist>
                <div class="lvup-cl-prereq" role="status"></div>
            </div>` : `<p class="lvup-step-note">Six classes, c’est déjà beaucoup.</p>`;

        return `<h3 class="lvup-step-title bb-titre">Quelle classe monte ?</h3>
            <p class="lvup-step-note">Niveau de personnage ${plan.from}
                <span class="lvup-arrow">→</span> ${plan.to}. Un seul de tes niveaux de classe augmente.</p>
            <div class="lvup-cl-list">${lignes}${nouvelle}</div>`;
    }

    // ---------- Briques de rendu ----------

    function lvupRow(o) {
        const id = 'lvup-ck-' + o.key;
        let mark;
        if (o.kind === 'info') mark = '<span class="lvup-ck-fix is-info" aria-hidden="true">ℹ</span>';
        else if (o.kind === 'fixed') mark = '<span class="lvup-ck-fix" aria-hidden="true">✓</span>';
        else mark = `<input type="checkbox" id="${id}" class="lvup-ck" data-ck="${o.key}" checked>`;
        const txtTag = (o.kind === 'info' || o.kind === 'fixed') ? 'div' : 'label';
        const txtAttr = txtTag === 'label' ? ` for="${id}"` : '';
        return `<div class="lvup-row${o.kind ? ' is-' + o.kind : ''}">${mark}`
             + `<${txtTag} class="lvup-txt"${txtAttr}><b>${o.title}</b>`
             + `${o.detail ? `<i>${o.detail}</i>` : ''}${o.extra || ''}</${txtTag}>`
             + `${o.ctl || ''}</div>`;
    }

    const lvupFeatText = (f) => Array.isArray(f.text) ? f.text : (f.text ? [String(f.text)] : []);

    /** Le texte d'une aptitude, replié. Les options d'un vrai choix sont
     *  montrées ailleurs (en cartes) : on ne les répète pas ici. */
    function lvupFeatBody(f, withOptions) {
        const paras = lvupFeatText(f).map(p => `<p>${escAb(p)}</p>`).join('');
        const opts = (withOptions && Array.isArray(f.options) ? f.options : [])
            .map(o => `<p><i>${escAb(o.name)}.</i> `
                    + `${escAb((Array.isArray(o.text) ? o.text : [o.text || '']).join(' '))}</p>`).join('');
        if (!paras && !opts) return '';
        return `<details class="lvup-feat"><summary>Lire le texte</summary>${paras}${opts}</details>`;
    }

    // ---------- Étape 1 : récapitulatif ----------

    function lvupRecapHtml(plan) {
        const rows = [];

        rows.push(lvupRow({
            key: 'level', kind: 'fixed',
            // Multiclassé, deux niveaux montent en même temps : celui de la
            // classe (qui donne les aptitudes) et celui du personnage.
            title: plan.multi
                ? `${escAb(plan.className)} ${plan.classeNiveau.from} <span class="lvup-arrow">→</span> ${plan.classeNiveau.to}`
                : `Niveau ${plan.from} <span class="lvup-arrow">→</span> ${plan.to}`,
            detail: plan.multi
                ? `Personnage niveau ${plan.from} → ${plan.to}` + (plan.subName ? ' · ' + escAb(plan.subName) : '')
                : plan.className
                ? escAb(plan.className) + (plan.subName ? ' · ' + escAb(plan.subName) : '')
                : 'Classe non renseignée sur la fiche'
        }));

        if (plan.prof.changed) rows.push(lvupRow({
            key: 'prof', kind: 'fixed',
            title: `Bonus de maîtrise +${plan.prof.from} <span class="lvup-arrow">→</span> +${plan.prof.to}`
        }));

        rows.push(lvupRow({
            key: 'hd', title: 'Dé de vie supplémentaire',
            // Multiclassé, la réserve mélange les tailles : on annonce la
            // répartition réelle plutôt qu'un « 5d8 » qui n'existe nulle part.
            detail: plan.desMelanges
                ? `+1d${plan.die} — réserve : ${escAb(plan.desMelanges)}`
                : (plan.die
                    ? plan.desMelanges || `${plan.hitDice.from}d${plan.die} <span class="lvup-arrow">→</span> ${plan.hitDice.to}d${plan.die}`
                    : `${plan.hitDice.from} <span class="lvup-arrow">→</span> ${plan.hitDice.to} dés`)
        }));

        if (plan.die) rows.push(lvupRow({
            key: 'hp', title: 'Points de vie maximum',
            detail: '<span class="lvup-hp-detail"></span>',
            ctl: `<span class="lvup-ctl">
                    <select class="lvup-hp-mode" aria-label="Mode de calcul des PV">
                        <option value="average">Moyenne</option>
                        <option value="roll">Dé lancé</option>
                        <option value="manual">Manuel</option>
                    </select>
                    <input type="number" class="lvup-hp-val" min="0" max="99"
                           value="${plan.hp.value}" aria-label="PV gagnés" disabled>
                    <button type="button" class="lvup-mini lvup-hp-roll bb-btn"
                            title="Lancer 1d${plan.die}">Lancer</button>
                  </span>`
        }));

        plan.slots.forEach(s => rows.push(lvupRow({
            key: 'slot' + s.rank,
            title: `Emplacements de sorts de niveau ${s.rank}`,
            detail: `${s.from} <span class="lvup-arrow">→</span> ${s.to}`
        })));

        if (plan.pact) rows.push(lvupRow({
            key: 'pact',
            title: `Magie de pacte : ${plan.pact.count} emplacement(s) de niveau ${plan.pact.rank}`,
            detail: `${plan.pact.from} <span class="lvup-arrow">→</span> ${plan.pact.to}`
                  + (plan.pact.clear
                     ? ` · remplace les ${plan.pact.cleared} emplacement(s) de niveau ${plan.pact.clear}`
                     : '')
        }));

        plan.columns.forEach((c, i) => rows.push(lvupRow({
            key: 'col' + i, kind: 'info',
            title: `${escAb(c.label)} : ${escAb(c.from == null ? '—' : c.from)} `
                 + `<span class="lvup-arrow">→</span> ${escAb(c.to)}`,
            detail: 'Table de progression — à reporter toi-même'
        })));

        const warn = plan.warnings.length
            ? `<div class="lvup-warns">${plan.warnings.map(w => `<p>${escAb(w)}</p>`).join('')}</div>`
            : '';

        return `<h3 class="lvup-step-title bb-titre">Ce que le niveau apporte</h3>${warn}${rows.join('')}`;
    }

    // ---------- Étape 2 : sous-classe ----------

    function lvupSubclassHtml(plan) {
        const st = plan.subclass;
        const chosenId = st.chosen && st.chosen.id;
        const cards = st.list.map(s => {
            const feats = (s.features || []).slice()
                .sort((a, b) => (Number(a.level) || 0) - (Number(b.level) || 0));
            // On coupe AVANT d'échapper : tronquer « &amp; » en plein milieu
            // afficherait le code de l'entité.
            const raw = String((s.desc || [])[0] || '');
            const intro = raw.length > 320 ? raw.slice(0, 320).replace(/\s+\S*$/, '') + '…' : raw;
            return `<button type="button" class="lvup-card bb-carte lvup-sub-card${s.id === chosenId ? ' is-on' : ''}"
                            data-sub="${escAb(s.id)}" aria-pressed="${s.id === chosenId}">
                <span class="lvup-card-name">${escAb(s.name)}${s.source === 'perso'
                    ? ' <span class="lvup-perso">perso</span>' : ''}</span>
                <span class="lvup-card-text">${escAb(intro)}</span>
                ${feats.length ? `<span class="lvup-card-more">
                    <span class="lvup-card-more-head">Ce qu’elle donne</span>
                    ${feats.map(f => `<span class="lvup-card-feat"><b>niv. ${escAb(f.level)}</b> ${escAb(f.name)}</span>`).join('')}
                </span>` : ''}
            </button>`;
        }).join('');

        return `<h3 class="lvup-step-title bb-titre">${st.late ? 'Ta sous-classe n’est pas renseignée' : 'Choisis ta voie'}</h3>
            <p class="lvup-step-note">${st.late
                ? `Ta classe choisit sa sous-classe au niveau ${st.at} et la fiche n’en porte aucune. `
                  + `Tu peux la renseigner ici — ou fermer, rien n’est obligatoire.`
                : `C’est au niveau ${st.at} que ta classe se spécialise. Le choix s’écrit sur la fiche `
                  + `et vaut pour toutes les montées suivantes.`}</p>
            <div class="lvup-cards">${cards}</div>
            <p class="lvup-step-note lvup-lic">Il en manque une ? Ajoute-la dans <b>Mon contenu</b>, elle apparaîtra ici.</p>`;
    }

    // ---------- Étape 3 : aptitudes ----------

    function lvupChoiceHtml(f) {
        const c = f.choice;
        const left = c.count - c.chosen.size;
        return `<div class="lvup-choice" data-choice="${escAb(f.ckKey)}">
            <div class="lvup-choice-head">
                <b>${escAb(c.name)}</b>
                <span class="lvup-choice-count${left <= 0 ? ' is-done' : ''}">
                    ${c.chosen.size}/${c.count} choisi${c.count > 1 ? 's' : ''}</span>
            </div>
            ${c.required ? '' : '<p class="lvup-step-note">Ces options ne sont peut-être pas un vrai choix : '
                + 'prends-en si ta table le veut, rien n’est bloqué.</p>'}
            <div class="lvup-cards">${c.options.map(o => `
                <button type="button" class="lvup-card bb-carte lvup-opt-card${c.chosen.has(o.id) ? ' is-on' : ''}${o.taken ? ' is-taken' : ''}"
                        data-opt="${escAb(o.id)}" aria-pressed="${c.chosen.has(o.id)}"
                        ${o.taken ? 'disabled title="Déjà sur ta fiche"' : ''}>
                    <span class="lvup-card-name">${escAb(o.name)}${o.taken ? ' <span class="lvup-perso">déjà pris</span>' : ''}</span>
                    <span class="lvup-card-text">${escAb(o.text)}</span>
                </button>`).join('')}</div>
        </div>`;
    }

    function lvupFeatsHtml(plan) {
        plan.features.forEach((f, i) => { f.ckKey = 'feat' + i; });
        if (!plan.features.length) {
            return `<h3 class="lvup-step-title bb-titre">Aptitudes</h3>
                <p class="lvup-step-note">Aucune aptitude à ce niveau${plan.subclass && !plan.subclass.chosen
                    ? ' — choisis d’abord ta sous-classe, elle en apporte peut-être.' : '. Profite de la marge.'}</p>`;
        }
        const body = plan.features.map(f => {
            const row = lvupRow({
                key: f.ckKey,
                title: escAb(f.name) + (f.subclass ? ` <span class="lvup-src">(${escAb(f.from)})</span>` : ''),
                detail: 'Ajoutée au module « Capacités »',
                extra: lvupFeatBody(f, !f.choice)
            });
            return row + (f.choice ? lvupChoiceHtml(f) : '');
        }).join('');
        return `<h3 class="lvup-step-title bb-titre">Ce que tu apprends</h3>${body}`;
    }

    // ---------- Étape 4 : caractéristique ou don ----------

    /** Tes dons de « Mon contenu », rangés par sorte. */
    function lvupMesDons() {
        const ed = window.SRD.getEdition();
        return window.SRD.homebrew.list('feats').filter(d => !d.edition || d.edition === ed).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    function lvupListeDons() {
        const D = window.Dons, dons = lvupMesDons();
        if (!dons.length) return '';
        const sorte = (d) => D.nommer(D.categorie(d)) || 'Autre don';
        return `<select class="lvup-feat-liste" aria-label="Choisir dans mes dons"><option value="">Choisir dans mes dons</option>${D.CATEGORIES.map(([, t]) => {
            const l = dons.filter(d => sorte(d) === t);
            return l.length ? `<optgroup label="${t}">${l.map(d => `<option value="${escAb(d.id)}">${escAb(d.name)}</option>`).join('')}</optgroup>` : '';
        }).join('')}</select>`;
    }

    function lvupAsiHtml(plan) {
        const opts = () => '<option value="">— choisir —</option>'
            + LVUP_ABILITIES.map(([k, n]) =>
                `<option value="${k}">${n} (${lvupNum('stat-' + k) || 10})</option>`).join('');
        return `<h3 class="lvup-step-title bb-titre">${escAb(plan.asi.name || 'Amélioration de caractéristique')}</h3>
        <p class="lvup-step-note">Un choix à faire : personne ne peut le deviner à ta place.</p>
        <div class="lvup-asi">
            <div class="lvup-asi-modes">
                <label><input type="radio" name="lvup-asi-mode" value="two" checked> +1 à deux caractéristiques</label>
                <label><input type="radio" name="lvup-asi-mode" value="one"> +2 à une seule</label>
                <label><input type="radio" name="lvup-asi-mode" value="feat"> Un don</label>
                <label><input type="radio" name="lvup-asi-mode" value="later"> Plus tard</label>
            </div>
            <div class="lvup-asi-picks" data-mode="two">
                <select class="lvup-asi-a" aria-label="Première caractéristique">${opts()}</select>
                <select class="lvup-asi-b" aria-label="Seconde caractéristique">${opts()}</select>
                <select class="lvup-asi-one" aria-label="Caractéristique à +2">${opts()}</select>
            </div>
            <div class="lvup-feat-pick">
                ${lvupListeDons()}
                <input type="text" class="lvup-feat-name" placeholder="Nom du don — tape pour chercher"
                       aria-label="Nom du don">
                <textarea class="lvup-feat-desc" rows="3"
                          placeholder="Ce que le don apporte (rempli tout seul si tu le choisis dans la liste)."
                          aria-label="Description du don"></textarea>
                <div class="lvup-feat-note">La liste vient de « Mon contenu ». Tu peux aussi taper simplement le nom. Si ce don laisse un choix, la fiche te le demandera juste après.</div>
            </div>
            <div class="lvup-asi-preview" role="status"></div>
        </div>`;
    }

    // ---------- Étape 5 : sorts ----------

    function lvupSpellsHtml(plan) {
        const sp = plan.spells;
        const bits = [];
        if (sp.cantripsUp) bits.push(spPlural(sp.cantripsUp, 'sort mineur', 'sorts mineurs') + ' de plus');
        if (sp.need) bits.push(sp.kind === 'book'
            ? spPlural(sp.need, 'sort à copier', 'sorts à copier') + ' dans le grimoire'
            : spPlural(sp.need, 'nouveau sort', 'nouveaux sorts'));
        if (sp.newRank) bits.push(`accès aux sorts de niveau ${sp.newRank}`);
        const head = bits.length ? bits.join(' · ') : 'De nouveaux emplacements s’ouvrent';
        const note = sp.kind === 'prepared'
            ? 'Ta classe prépare ses sorts dans toute sa liste : prends ceux que tu veux avoir sous la main.'
            : '';

        if (!sp.catalog.length) {
            return `<h3 class="lvup-step-title bb-titre">Sorts</h3>
                <p class="lvup-step-note">${escAb(head)}. Aucun sort à te proposer ici —
                le grimoire s’ouvrira à la fin.</p>`;
        }

        const tabs = sp.ranks.map(r =>
            `<button type="button" class="lvup-sp-tab bb-lien" data-rank="${r}">${escAb(spRankLabel(r))}</button>`).join('');
        const swap = (sp.canSwap && sp.mine.length) ? `
            <div class="lvup-sp-swap">
                <label><input type="checkbox" class="lvup-sp-swap-on"> Remplacer un sort que je connais</label>
                <select class="lvup-sp-swap-pick" aria-label="Sort rendu">
                    <option value="-1">— lequel ? —</option>
                    ${sp.mine.map(m => `<option value="${m.i}">${escAb(m.name)} · ${escAb(m.level ? 'niv. ' + m.level : 'mineur')}</option>`).join('')}
                </select>
            </div>` : '';

        return `<div class="lvup-sp-head">
                <h3 class="lvup-step-title bb-titre">Sorts</h3>
                <div class="lvup-sp-count" role="status"></div>
            </div>
            <p class="lvup-step-note">${escAb(head)}${note ? ' — ' + escAb(note) : ''}</p>
            <div class="lvup-sp-tabs">${tabs}</div>
            <input type="search" class="lvup-sp-search" placeholder="Chercher un sort…"
                   aria-label="Chercher un sort">
            <div class="lvup-sp-read bb-cadre" hidden></div>
            <div class="lvup-sp-grid"></div>
            ${swap}
            <label class="lvup-sp-later"><input type="checkbox" class="lvup-sp-later-ck">
                Je choisirai plus tard, dans le grimoire</label>`;
    }

    // ---------- Le livre ----------

    function lvupGainsBoxHtml(fold) {
        const inner = `<div class="lvup-gains-list"></div>`;
        return fold
            ? `<details class="lvup-gains lvup-gains-fold" data-gains>
                   <summary class="lvup-gains-head bb-soustitre">Ce que tu gagnes</summary>${inner}</details>`
            : `<div class="lvup-gains lvup-gains-cote" data-gains>
                   <div class="lvup-gains-head bb-soustitre">Ce que tu gagnes</div>${inner}</div>`;
    }

    function lvupMarkup(plan) {
        const rail = plan.steps.map((id, i) =>
            `<button type="button" class="lvup-step" data-step="${id}" data-i="${i}">
                <span class="lvup-step-mark" aria-hidden="true">${i + 1}</span>
                <span class="lvup-step-name">${escAb(LVUP_STEP_NAMES[id] || id)}</span>
             </button>`).join('');

        const panels = plan.steps.map(id =>
            `<section class="lvup-step-panel" data-panel="${id}"
                      aria-label="${escAb(LVUP_STEP_NAMES[id] || id)}">${lvupStepHtml(plan, id)}</section>`).join('');

        return `<div class="lvup-book bb-cadre bb-fenetre" role="document">
            <header class="lvup-tete">
                <div class="lvup-big bb-rond">${plan.to}</div>
                <div class="lvup-qui">
                    <div class="lvup-kicker">Montée de niveau</div>
                    <div class="lvup-sub">${plan.multi
                        ? escAb(plan.className) + ' ' + plan.classeNiveau.to + (plan.subName ? ' · ' + escAb(plan.subName) : '')
                        : plan.className
                        ? escAb(plan.className) + (plan.subName ? ' · ' + escAb(plan.subName) : '')
                        : 'Personnage'}</div>
                </div>
                <nav class="lvup-rail" aria-label="Étapes de la montée">${rail}</nav>
            </header>
            <div class="lvup-page-r">
                ${panels}
                ${lvupGainsBoxHtml(true)}
            </div>
            ${lvupGainsBoxHtml(false)}
            <footer class="lvup-foot">
                <button type="button" class="lvup-btn bb-lien" data-act="cancel">Annuler</button>
                <button type="button" class="lvup-btn bb-lien" data-act="all"
                        title="Prendre les choix par défaut et finir tout de suite">Tout appliquer d’un coup</button>
                <span class="lvup-foot-end">
                    <button type="button" class="lvup-btn bb-lien" data-act="skip"
                            title="Renoncer aux choix de cette étape et passer à la suivante">Passer</button>
                    <button type="button" class="lvup-btn bb-btn" data-act="prev">Retour</button>
                    <button type="button" class="lvup-btn bb-btn bb-btn-plein" data-act="next">Continuer</button>
                    <button type="button" class="lvup-btn bb-btn bb-btn-plein" data-act="confirm">Terminer la montée</button>
                </span>
            </footer>
        </div>`;
    }

    function lvupStepHtml(plan, id) {
        if (id === 'classe') return lvupClasseHtml(plan);
        if (id === 'recap') return lvupRecapHtml(plan);
        if (id === 'subclass') return lvupSubclassHtml(plan);
        if (id === 'feats') return lvupFeatsHtml(plan);
        if (id === 'asi') return lvupAsiHtml(plan);
        if (id === 'spells') return lvupSpellsHtml(plan);
        return '';
    }

    // ---------- Ce qui manque encore ----------

    /** Ce qui empêche d'appliquer, par étape. Objet vide = tout est décidé. */
    function lvupIssues(ov, plan) {
        const out = {};
        if (plan.subclass && plan.subclass.required && !plan.subclass.chosen) {
            out.subclass = 'Choisis ta sous-classe : elle décide de tes aptitudes.';
        }
        const c = plan.features.map(f => f.choice)
            .find(x => x && x.required && x.chosen.size < x.count);
        if (c) {
            out.feats = `« ${c.name} » : il reste ${spPlural(c.count - c.chosen.size, 'option', 'options')} à choisir.`;
        }
        const a = lvupAsiIssue(ov, plan);
        if (a) out.asi = a;
        const s = lvupSpellsIssue(ov, plan);
        if (s) out.spells = s;
        return out;
    }

    /** Ce qui manque pour l'amélioration de caractéristique, ou ''. */
    function lvupAsiIssue(ov, plan) {
        if (!plan.asi) return '';
        const mode = ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value || 'later';
        if (mode === 'later') return '';
        if (mode === 'feat') {
            return ov.querySelector('.lvup-feat-name')?.value.trim()
                ? '' : 'Donne le nom du don que tu prends.';
        }
        if (mode === 'one') {
            return ov.querySelector('.lvup-asi-one')?.value
                ? '' : 'Choisis la caractéristique à augmenter de 2.';
        }
        const a = ov.querySelector('.lvup-asi-a')?.value;
        const b = ov.querySelector('.lvup-asi-b')?.value;
        if (!a || !b) return 'Choisis les deux caractéristiques à augmenter de 1.';
        if (a === b) return 'Deux caractéristiques différentes — pour +2 sur la même, prends l’autre option.';
        return '';
    }

    function lvupAsiPicks(ov, plan) {
        if (!plan.asi) return [];
        const mode = ov.querySelector('input[name="lvup-asi-mode"]:checked')?.value || 'later';
        if (mode === 'later' || mode === 'feat') return [];
        if (mode === 'one') {
            const o = ov.querySelector('.lvup-asi-one')?.value;
            return o ? [[o, 2]] : [];
        }
        const a = ov.querySelector('.lvup-asi-a')?.value;
        const b = ov.querySelector('.lvup-asi-b')?.value;
        const out = [];
        if (a) out.push([a, 1]);
        if (b && b !== a) out.push([b, 1]);
        return out;
    }

    Object.assign(N, {
        lvupSteps, lvupSubclassHtml, lvupChoiceHtml, lvupFeatsHtml, lvupMarkup, lvupIssues, lvupAsiPicks, lvupMesDons
    });
})();
