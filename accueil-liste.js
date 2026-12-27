// accueil-liste.js — l'accueil : la liste des personnages (cartes, tri, archives, copie, corbeille).
// script.js l'appelle quand aucune fiche n'est ouverte. fiches.liste : les personnages, partagés avec script.js.
window.demarrerAccueil = function (DB, fiches) {
    // ===== ACCUEIL : liste des personnages (archivage, duplication, tri) =====
    // NOTE : l'archivage et l'ordre personnalisé sont stockés LOCALEMENT (dnd-char-meta).
    // La table Supabase `characters` n'expose que id/name/level/class — pas de colonne
    // dédiée — donc ces préférences ne suivent pas d'un appareil à l'autre.
    const CHAR_META_KEY = 'dnd-char-meta';
    const CHAR_SORT_KEY = 'dnd-char-sort';
    let charMeta = (() => { try { const o = JSON.parse(DB.get(CHAR_META_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; } catch (e) { return {}; } })();
    function saveCharMeta() { DB.set(CHAR_META_KEY, JSON.stringify(charMeta)); }
    function metaOf(id) { if (!charMeta[id]) charMeta[id] = {}; return charMeta[id]; }
    // Échappement local : escAb() n'existe que dans la branche « fiche » de ce fichier.
    const escChar = window.Outils.esc;
    // Un seul menu ouvert à la fois ; un clic ailleurs ou Échap le referme.
    function closeCharMenus() {
        document.querySelectorAll('.heros.is-menu-open').forEach(c => c.classList.remove('is-menu-open'));
        document.querySelectorAll('.char-menu.is-open').forEach(m => {
            m.classList.remove('is-open');
            const b = m.querySelector('.char-menu-btn'); if (b) b.setAttribute('aria-expanded', 'false');
        });
    }
    document.addEventListener('click', closeCharMenus);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCharMenus(); });
    // Pousse archivage / ordre vers Supabase quand les colonnes existent (voir « Archivage et ordre des personnages.sql »).
    // Sans la migration, l'appel est ignoré et tout reste local — aucun échec visible.
    function syncCharMetaCloud(id) {
        if (!window.SupaAuth || !window.SupaAuth.saveCharacterMeta) return;
        const m = metaOf(id);
        window.SupaAuth.saveCharacterMeta(id, { archived: !!m.archived, sort_order: m.order == null ? null : m.order });
    }
    // Reprend l'archivage / l'ordre venus du cloud, quand la migration a été appliquée.
    function hydrateCharMetaFromCloud(list) {
        if (!window.SupaAuth || !window.SupaAuth.charMetaColumns) return;
        list.forEach(c => {
            if (c.archived != null) metaOf(c.id).archived = !!c.archived;
            if (c.sort_order != null) metaOf(c.id).order = c.sort_order;
        });
        saveCharMeta();
    }

    function showArchivedChars() { const c = document.getElementById('char-show-archived'); return !!(c && c.checked); }

    function sortedCharacters(mode) {
        const arr = fiches.liste.slice();
        const byName = (a, b) => (a.name || '').localeCompare(b.name || '', 'fr', { sensitivity: 'base' });
        if (mode === 'name') arr.sort(byName);
        else if (mode === 'level') arr.sort((a, b) => (b.level || 1) - (a.level || 1) || byName(a, b));
        else if (mode === 'recent') arr.sort((a, b) => (metaOf(b.id).lastOpened || 0) - (metaOf(a.id).lastOpened || 0));
        else if (mode === 'custom') arr.sort((a, b) => {
            const oa = metaOf(a.id).order, ob = metaOf(b.id).order;
            return (oa == null ? 1e9 : oa) - (ob == null ? 1e9 : ob);
        });
        // 'created' (défaut) : on garde l'ordre naturel de dnd-character-list
        return arr;
    }

    // Fige l'ordre affiché comme ordre personnalisé, pour que les flèches partent du visuel courant.
    function seedCustomOrder(list) { list.forEach((c, i) => { metaOf(c.id).order = i; }); saveCharMeta(); }

    function moveCharacter(id, dir) {
        const mode = DB.get(CHAR_SORT_KEY) || 'created';
        const visible = sortedCharacters(mode).filter(c => showArchivedChars() || !metaOf(c.id).archived);
        const i = visible.findIndex(c => c.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= visible.length) return;
        seedCustomOrder(visible);                                 // fige l'ordre courant…
        const a = metaOf(visible[i].id), b = metaOf(visible[j].id);
        const tmp = a.order; a.order = b.order; b.order = tmp;     // …puis échange les deux voisins
        syncCharMetaCloud(visible[i].id); syncCharMetaCloud(visible[j].id);
        saveCharMeta();
        // Réordonner à la main bascule forcément en mode « personnalisé »
        const sel = document.getElementById('char-sort-select');
        if (sel && sel.value !== 'custom') { sel.value = 'custom'; }
        DB.set(CHAR_SORT_KEY, 'custom');
        renderCharacterList();
    }

    async function duplicateCharacter(src) {
        const newName = (src.name || 'Personnage') + ' (copie)';
        let newId;
        if (window.SupaAuth?.currentUser) {
            const created = await window.SupaAuth.createCharacter(newName);
            if (!created) { window.Dialogue.informer({ titre: 'Duplication impossible', message: 'La copie n’a pas pu être créée. Réessaie dans un instant.', type: 'erreur' }); return; }
            newId = created.id;
            const data = await window.SupaAuth.loadCharacterData(src.id);
            const entries = Object.entries(data).map(([key, value]) => ({ key, value }));
            // Le nom stocké dans la fiche doit suivre la copie, pas rester celui de l'original.
            const iName = entries.findIndex(e => e.key === 'dnd-sheet-char-name');
            if (iName >= 0) entries[iName].value = newName;
            else entries.push({ key: 'dnd-sheet-char-name', value: newName });
            try { await window.SupaAuth.saveKeys(newId, entries); } catch (e) { console.warn('duplicateCharacter:', e); }
            entries.forEach(({ key, value }) => DB.set(newId + '_' + key, value));
            try { await window.SupaAuth.updateCharacterMeta(newId, { level: src.level || 1, class: src.class || '' }); } catch (e) {}
        } else {
            newId = 'char_' + Date.now();
            DB.keys().forEach(k => {
                if (!k.startsWith(src.id + '_')) return;
                DB.set(newId + '_' + k.slice(src.id.length + 1), DB.get(k));
            });
            DB.set(newId + '_dnd-sheet-char-name', newName);
        }
        fiches.liste.push({ id: newId, name: newName, level: src.level || 1, class: src.class || '' });
        DB.set('dnd-character-list', JSON.stringify(fiches.liste));
        if (metaOf(src.id).archived) metaOf(newId).archived = true;   // la copie d'un archivé reste archivée
        saveCharMeta();
        renderCharacterList();
        if (window.showAppToast) window.showAppToast('« ' + newName + ' » créé');
    }

    // ===== SUPPRIMER UN PERSONNAGE, ET LA CORBEILLE (LOT 6.1) =====
    // C'est la BASE qui tranche (docs/corbeille.sql) : avec le droit à la
    // corbeille, le personnage y dort 30 jours, restaurable ; sans lui, la
    // suppression est définitive — on fait alors retaper son nom. Un
    // personnage seulement local (sans compte) suit ce second chemin.
    const nomAffiche = (c) => String((c && c.name) || '').trim() || 'Sans nom';

    /** Retire un personnage de l'accueil. `donnees` : efface aussi sa fiche locale et sa file d'envoi. */
    function oublierPersonnage(id, donnees) {
        fiches.liste = fiches.liste.filter(char => char.id !== id);
        DB.set('dnd-character-list', JSON.stringify(fiches.liste));
        if (!donnees) return;
        DB.keys().forEach(k => { if (k.startsWith(id + '_')) DB.remove(k); });
        // Une file d'envoi orpheline relancerait l'envoi, sans fin, vers un personnage disparu.
        DB.remove('dnd-file-sync_' + id);
        delete charMeta[id]; saveCharMeta();
    }
    const confirmerDefinitif = (nom) => window.Dialogue.confirmer({
        titre: 'Supprimer ce personnage ?', danger: true, icone: '🗑', confirmer: 'Supprimer définitivement',
        message: `« ${nom} » et toute sa fiche seront effacés. C’est sans retour en arrière.`,
        saisie: { attendu: nom, etiquette: 'Retape son nom pour confirmer' }
    });
    const signalerPanne = () => window.Dialogue.informer({
        titre: 'Suppression impossible', type: 'erreur',
        message: 'Le serveur ne répond pas : rien n’a été supprimé. Vérifie ta connexion, puis réessaie.'
    });

    async function supprimerPersonnage(c) {
        const nom = nomAffiche(c);
        const auth = window.SupaAuth;
        const connecte = !!(auth && auth.currentUser);
        const corbeille = connecte && auth.corbeilleDisponible !== false;
        const ok = corbeille
            ? await window.Dialogue.confirmer({
                titre: 'Mettre à la corbeille ?', icone: '🗑', confirmer: 'Mettre à la corbeille',
                message: `« ${nom} » quitte ta liste et reste 30 jours dans la corbeille, en bas de l’accueil. Tu peux le restaurer jusque-là.`
            })
            : await confirmerDefinitif(nom);
        if (!ok) return;
        if (!connecte) {
            oublierPersonnage(c.id, true);
            renderCharacterList();
            window.showAppToast(`🗑 « ${nom} » a été supprimé`, 'info');
            return;
        }
        // Ce qui attend encore part d'abord : la corbeille garde la dernière version.
        if (window.SyncQueue) await window.SyncQueue.quitter();
        let issue;
        try { issue = await auth.mettreALaCorbeille(c.id); }
        catch (e) { signalerPanne(); return; }
        if (issue === 'corbeille') {
            oublierPersonnage(c.id, false);
            // La fiche locale n'est gardée que si des modifications attendent encore le réseau.
            const reste = window.SyncQueue ? Object.keys(window.SyncQueue.attente(c.id)).length : 0;
            if (!reste) DB.keys().forEach(k => { if (k.startsWith(c.id + '_')) DB.remove(k); });
            renderCharacterList();
            majCorbeille();
            window.showAppToast(`🗑 « ${nom} » est dans la corbeille pour 30 jours`, 'info');
            return;
        }
        if (issue !== 'introuvable') {
            // Le serveur ne reconnaît pas le droit (ou la migration manque) : suppression définitive.
            if (corbeille && !await confirmerDefinitif(nom)) return;
            if (!await auth.deleteCharacter(c.id)) { signalerPanne(); return; }
        }
        oublierPersonnage(c.id, true);
        renderCharacterList();
        window.showAppToast(`🗑 « ${nom} » a été supprimé`, 'info');
    }

    let jetonCorbeille = 0;
    const joursRestants = (iso) => Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
    /** La section « Corbeille » de l'accueil : invisible tant qu'elle est vide. */
    async function majCorbeille() {
        const boite = document.getElementById('home-corbeille');
        const auth = window.SupaAuth;
        if (!boite) return;
        if (!auth || !auth.currentUser || !auth.chargerCorbeille) { boite.hidden = true; return; }
        const jeton = ++jetonCorbeille;
        let liste;
        try { liste = await auth.chargerCorbeille(); }
        catch (e) { return; }                       // hors ligne : l'affichage précédent reste
        if (jeton !== jetonCorbeille) return;
        const ul = boite.querySelector('.corb-liste');
        if (!liste || !liste.length) { boite.hidden = true; if (ul) ul.innerHTML = ''; return; }
        boite.hidden = false;
        const nb = boite.querySelector('.corb-nb');
        if (nb) nb.textContent = '(' + liste.length + ')';
        ul.innerHTML = '';
        liste.forEach(c => {
            const nom = nomAffiche(c);
            const j = joursRestants(c.purge_at);
            const quand = j <= 0 ? 'effacé définitivement aujourd’hui' : j === 1 ? 'effacé définitivement demain' : `effacé définitivement dans ${j} jours`;
            const li = document.createElement('li');
            li.className = 'corb-ligne';
            li.innerHTML = `<div class="corb-info"><b class="corb-nom">${escChar(nom)}</b>`
                + `<small>${escChar(window.AccueilPersos.classe(c))}, ${quand}</small></div>`
                + `<div class="corb-actions"><button type="button" class="bb-btn corb-restaurer">Le reprendre</button>`
                + `<button type="button" class="bb-lien corb-effacer">Supprimer définitivement</button></div>`;
            const restaurer = li.querySelector('.corb-restaurer'), effacer = li.querySelector('.corb-effacer');
            restaurer.setAttribute('aria-label', 'Restaurer ' + nom);
            effacer.setAttribute('aria-label', 'Supprimer définitivement ' + nom);
            restaurer.addEventListener('click', () => restaurerPersonnage(c));
            effacer.addEventListener('click', () => effacerDeLaCorbeille(c));
            ul.appendChild(li);
        });
    }

    async function restaurerPersonnage(c) {
        const auth = window.SupaAuth, nom = nomAffiche(c);
        let issue;
        try { issue = await auth.restaurerPersonnage(c.id); }
        catch (e) {
            window.Dialogue.informer({ titre: 'Restauration impossible', type: 'erreur', message: 'Le serveur ne répond pas. Vérifie ta connexion, puis réessaie.' });
            return;
        }
        if (issue === 'quota') {
            window.Dialogue.informer({
                titre: 'Maximum de fiches synchronisées', icone: '☁',
                message: `La base en ligne refuse une fiche de plus. Supprime d’abord un autre personnage pour faire de la place.`
            });
            return;
        }
        if (issue === 'restaure') {
            window.showAppToast(`↩ « ${nom} » est de retour`, 'reussite');
            // La liste et la fiche reviennent du cloud, comme à la connexion.
            if (window.loadUserDataIntoLocalStorage) await window.loadUserDataIntoLocalStorage(auth.currentUser.id);
        }
        majCorbeille();
    }

    async function effacerDeLaCorbeille(c) {
        const nom = nomAffiche(c);
        if (!await confirmerDefinitif(nom)) return;
        let issue;
        try { issue = await window.SupaAuth.supprimerDefinitivement(c.id); }
        catch (e) { signalerPanne(); return; }
        if (issue === 'supprime' || issue === 'introuvable') {
            oublierPersonnage(c.id, true);
            window.showAppToast(`🗑 « ${nom} » a été supprimé définitivement`, 'info');
        }
        majCorbeille();
    }

    // ===== CARTES DE L'ACCUEIL (LOT 6.3 / 6.4) =====
    // Le style de carte de héros choisi (une vignette mise en cache par la
    // fiche, dans le coffre de l'appareil), la dernière ouverture, et le
    // compte à rebours de la prochaine séance.
    const formatRelatif = (() => { try { return new Intl.RelativeTimeFormat('fr', { numeric: 'auto' }); } catch (e) { return null; } })();
    function ouvertIlYa(ts) {
        if (!ts || !formatRelatif) return '';
        const ecart = Date.now() - ts;
        if (ecart < 60000) return 'ouvert à l’instant';
        if (ecart < 3600000) return 'ouvert ' + formatRelatif.format(-Math.round(ecart / 60000), 'minute');
        const a = new Date(), b = new Date(ts);
        const jours = Math.round((new Date(a.getFullYear(), a.getMonth(), a.getDate()) - new Date(b.getFullYear(), b.getMonth(), b.getDate())) / 86400000);
        if (jours <= 0) return 'ouvert ' + formatRelatif.format(-Math.round(ecart / 3600000), 'hour');
        if (jours < 45) return jours === 1 ? 'ouvert hier' : 'ouvert il y a ' + jours + ' jours';
        return 'ouvert ' + formatRelatif.format(-Math.round(jours / 30), 'month');
    }

    function ouvrirSeance(c) {
        window.charger('seance').then(() => window.Seance.editer(c.id, nomAffiche(c)))
            .then(change => { if (change) renderCharacterList(); })
            .catch(err => window.showAppToast('⚠️ ' + err.message, 'erreur'));
    }

    let jetonCartes = 0, minuteurSeances = null;
    function habillerCartes(liste) {
        const jeton = ++jetonCartes;
        const listDiv = document.getElementById('character-list');
        const carte = (id) => listDiv ? [...listDiv.querySelectorAll('.heros')].find(x => x.dataset.id === id) : null;
        if (!window.charger) return;

        clearInterval(minuteurSeances); minuteurSeances = null;
        const avecSeance = liste.filter(c => { const b = DB.get(c.id + '_dnd-seance'); return b && b !== 'undefined'; });
        if (!avecSeance.length) return;
        window.charger('seance').then(() => {
            if (jeton !== jetonCartes) return;
            const peindre = () => avecSeance.forEach(c => {
                const el = carte(c.id);
                const badge = el && el.querySelector('.char-seance');
                if (!badge) return;
                const l = window.Seance.libelle(window.Seance.lire(c.id));
                badge.hidden = !l;
                badge.textContent = l ? 'Séance ' + l.court : '';
                badge.title = l ? l.long : '';
                el.classList.toggle('seance-proche', !!(l && (l.enCours || l.jours <= 1)));
            });
            peindre();
            // Le compte à rebours avance tant que l'accueil est affiché.
            minuteurSeances = setInterval(() => {
                const accueil = document.getElementById('home-screen');
                if (jeton === jetonCartes && accueil && !accueil.classList.contains('hidden')) peindre();
            }, 60000);
        }).catch(() => {});
    }

    // La tuile « Créer un personnage » vit dans la galerie, après la dernière carte.
    // On garde l'élément lui-même : son écouteur de clic le suit d'un rendu à l'autre.
    let tuileCreer = null;
    function renderCharacterList() {
        const listDiv = document.getElementById('character-list');
        if (!listDiv) return;
        tuileCreer = tuileCreer || document.getElementById('btn-create-char');
        const mode = DB.get(CHAR_SORT_KEY) || 'created';
        const sel = document.getElementById('char-sort-select'); if (sel) sel.value = mode;

        const all = sortedCharacters(mode);
        const archivedCount = all.filter(c => metaOf(c.id).archived).length;
        const visible = all.filter(c => showArchivedChars() || !metaOf(c.id).archived);

        // La case « afficher les archivés » ne sert à rien tant qu'aucun perso ne l'est.
        const wrap = document.getElementById('char-show-archived-wrap');
        if (wrap) wrap.classList.toggle('hidden', archivedCount === 0);
        const cnt = document.getElementById('char-archived-count');
        if (cnt) cnt.textContent = archivedCount ? ' (' + archivedCount + ')' : '';

        listDiv.innerHTML = '';
        window.AccueilPersos.reprendre(fiches.liste.filter(c => !metaOf(c.id).archived), charMeta);
        if (!visible.length) {
            listDiv.innerHTML = fiches.liste.length
                ? "<p class='char-list-vide'>Tous tes personnages sont rangés.</p>"
                : "<p class='char-list-vide'>Aucun héros pour l’instant. Crée le premier !</p>";
            if (tuileCreer) listDiv.appendChild(tuileCreer);
            return;
        }
        // Glisser une fiche la range : on fige l'ordre affiché puis on
        // réécrit les rangs. Comme les flèches, ça bascule en mode
        // « personnalisé », sinon le tri d'origine reprendrait la main.
        if (window.DragSort) window.DragSort.enable(listDiv, {
            itemSel: '.heros',
            axe: 'x',                  // la galerie des héros est une grille : avant ou après se lit à l'horizontale
            onDrop(de, vers) {
                const ordre = sortedCharacters(DB.get(CHAR_SORT_KEY) || 'created')
                    .filter(c => showArchivedChars() || !metaOf(c.id).archived);
                window.DragSort.move(ordre, de, vers);
                seedCustomOrder(ordre);
                ordre.forEach(c => syncCharMetaCloud(c.id));
                const sel = document.getElementById('char-sort-select');
                if (sel) sel.value = 'custom';
                DB.set(CHAR_SORT_KEY, 'custom');
                renderCharacterList();
                if (window.showAppToast) window.showAppToast('Ordre des personnages enregistré');
            }
        });

        visible.forEach((c, idx) => {
            const archived = !!metaOf(c.id).archived;
            const card = document.createElement('div');
            card.className = 'heros' + (archived ? ' range-heros' : '');
            card.dataset.id = c.id;
            // Au clavier aussi : Tab pour atteindre la carte, Entrée pour ouvrir le héros.
            card.tabIndex = 0;
            card.setAttribute('role', 'group');
            card.setAttribute('aria-label', (c.name || 'Personnage') + ' — Entrée pour ouvrir');
            // Vignette du perso : l'avatar est stocké sous `{charId}_dnd-avatar`
            // (chargé en localStorage pour local ET Supabase → dispo dès l'accueil).
            const avatarSrc = DB.get(c.id + '_dnd-avatar');
            const thumb = document.createElement('div'); thumb.className = 'ovale';
            if (avatarSrc && avatarSrc !== 'undefined') { thumb.style.backgroundImage = `url("${avatarSrc}")`; }
            else { thumb.textContent = (c.name || '?').trim().charAt(0).toUpperCase() || '?'; }

            const info = document.createElement('div'); info.className = 'son-nom';
            info.innerHTML = `<h3>${escChar(c.name)}</h3>`
                + `<p>${escChar(window.AccueilPersos.classe(c))}</p>`
                + `<p class="pale">${archived ? 'rangé' : escChar(ouvertIlYa(metaOf(c.id).lastOpened)) || 'pas encore ouvert'}</p><p class="char-seance" hidden></p>`;

            const openChar = () => {
                metaOf(c.id).lastOpened = Date.now(); saveCharMeta();
                DB.set('dnd-active-char', c.id);
                // L'envoi d'abord : sinon le cloud, relu juste après, pourrait
                // renvoyer une version plus ancienne que ce qui attend ici.
                const preparer = async () => {
                    if (window.SyncQueue) await window.SyncQueue.quitter();
                    if (window.SupaAuth?.currentUser && window.loadCharacterDataIntoLocalStorage) { await window.loadCharacterDataIntoLocalStorage(c.id); }
                };
                // Le livre s'ouvre pendant ce temps : plus de page blanche (LOT 6.2).
                if (window.Demarrage) window.Demarrage.aller(c.id, preparer, true);
                else preparer().then(() => location.reload());
            };
            // La carte entière ouvre le personnage : ouvrir = 1 clic.
            card.onclick = openChar;
            card.addEventListener('keydown', (e) => {
                if (e.target !== card || (e.key !== 'Enter' && e.key !== ' ')) return;
                e.preventDefault();
                openChar();
            });

            const actions = document.createElement('div'); actions.className = 'char-actions';

            // Les flèches n'apparaissent qu'en mode « Ordre personnalisé » : ailleurs
            // elles n'auraient aucun sens, et elles encombraient la carte pour rien.
            if (mode === 'custom') {
                const arrow = (label, title, dir, disabled) => {
                    const b = document.createElement('button');
                    b.type = 'button'; b.className = 'char-act char-act-move';
                    b.innerHTML = label; b.title = title; b.disabled = disabled;
                    b.onclick = (e) => { e.stopPropagation(); moveCharacter(c.id, dir); };
                    return b;
                };
                actions.appendChild(arrow('◀', 'Avancer dans la liste', -1, idx === 0));
                actions.appendChild(arrow('▶', 'Reculer dans la liste', 1, idx === visible.length - 1));
            }

            // Tout le reste tient derrière un seul bouton « ⋯ » : la carte reste lisible,
            // et chaque action se fait en 2 clics.
            const menuWrap = document.createElement('div'); menuWrap.className = 'char-menu';
            const menuBtn = document.createElement('button');
            menuBtn.type = 'button'; menuBtn.className = 'char-act char-menu-btn';
            menuBtn.innerHTML = '···'; menuBtn.title = 'Que faire de ce personnage'; menuBtn.setAttribute('aria-label', 'Que faire de ' + (c.name || 'ce personnage')); menuBtn.setAttribute('aria-haspopup', 'true'); menuBtn.setAttribute('aria-expanded', 'false');
            const menu = document.createElement('div'); menu.className = 'char-menu-pop';

            const addItem = (label, fn, cls) => {
                const b = document.createElement('button');
                b.type = 'button'; b.className = 'char-menu-item' + (cls ? ' ' + cls : '');
                b.textContent = label;
                b.onclick = (e) => { e.stopPropagation(); closeCharMenus(); fn(); };
                menu.appendChild(b);
            };
            addItem('En faire une copie', () => duplicateCharacter(c));
            addItem('Noter la prochaine séance', () => ouvrirSeance(c));
            addItem(archived ? 'Le remettre avec les autres' : 'Le ranger, sans le supprimer', () => {
                metaOf(c.id).archived = !archived; saveCharMeta(); syncCharMetaCloud(c.id); renderCharacterList();
            });
            addItem('Supprimer', () => supprimerPersonnage(c), 'is-danger');

            menuBtn.onclick = (e) => {
                e.stopPropagation();
                const wasOpen = menuWrap.classList.contains('is-open');
                closeCharMenus();
                if (!wasOpen) { menuWrap.classList.add('is-open'); card.classList.add('is-menu-open'); menuBtn.setAttribute('aria-expanded', 'true'); }
            };
            menuWrap.appendChild(menuBtn); menuWrap.appendChild(menu);
            actions.appendChild(menuWrap);

            // La face de la carte : la vignette du style de héros choisi, sinon le portrait dans un cadre.
            const face = document.createElement('div'); face.className = 'face'; window.AccueilPersos.teinter(face, c.id);
            face.appendChild(thumb);
            card.appendChild(face); card.appendChild(info); card.appendChild(actions);
            listDiv.appendChild(card);
        });
        if (tuileCreer) listDiv.appendChild(tuileCreer);
        habillerCartes(visible);
    }

    const charSortSelect = document.getElementById('char-sort-select');
    if (charSortSelect) charSortSelect.addEventListener('change', (e) => { DB.set(CHAR_SORT_KEY, e.target.value); renderCharacterList(); });
    const charShowArchived = document.getElementById('char-show-archived');
    if (charShowArchived) charShowArchived.addEventListener('change', renderCharacterList);
    renderCharacterList();
    // auth.js appelle ce hook après avoir chargé la liste des persos depuis le cloud.
    // Il y était invoqué mais n'était défini nulle part : la liste ne se rafraîchissait
    // donc jamais après connexion (il fallait recharger la page à la main).
    window.renderHomeScreen = () => {
        try {
            const raw = DB.get('dnd-character-list');
            const parsed = (raw && raw !== 'undefined') ? JSON.parse(raw) : [];
            if (Array.isArray(parsed)) { fiches.liste = parsed; hydrateCharMetaFromCloud(parsed); }
        } catch (e) {}
        renderCharacterList();
        majCorbeille();
    };
};
